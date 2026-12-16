import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { and, asc, eq, getTableColumns, inArray, notExists, or, sql } from 'drizzle-orm';
import type { CameraSource } from '#lib/queues/types.ts';
import { readJsonBody } from '#lib/server/body.ts';
import { findResort } from '#lib/server/catalog.ts';
import { getDb } from '#lib/server/db/index.ts';
import { enforce } from '#lib/server/rate-limit.ts';
import { queueRegion, webcam } from '#lib/server/db/schema.ts';
import { MAX_CAMERA_NAME_LENGTH, type Webcam } from '#lib/webcams/catalog.ts';
import type { ResolvedWebcam } from '#lib/webcams/types.ts';
import type { RequestHandler } from './$types';

type WebcamRow = typeof webcam.$inferSelect;

export const _WRITE_LIMIT = { requests: 20, windowMs: 60_000 };
const RESORT_VICINITY_MARGIN_DEG = 0.2;
const MAX_RESOLVE_ATTEMPTS = 3;
const MIN_ELEVATION_METERS = -500;
const MAX_ELEVATION_METERS = 9000;
const MIN_DIRECTION_DEGREES = 0;
const MAX_DIRECTION_DEGREES = 360;
const MIN_FOV_DEGREES = 1;
const MAX_FOV_DEGREES = 360;

export function _database() {
	const d1 = (env as Partial<Env>).DB;
	if (!d1) error(503, 'Accounts are not set up on this deployment.');
	return getDb(d1);
}

const isObject = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

function optionalInt(value: unknown, name: string, min: number, max: number): number | null {
	if (value === undefined || value === null) return null;
	if (typeof value !== 'number' || !Number.isFinite(value)) error(422, `${name} must be a number`);
	const n = Math.round(value);
	if (n < min || n > max) error(422, `${name} must be between ${min} and ${max}`);
	return n;
}

export function _webcamJson(row: WebcamRow, userId?: string) {
	return {
		id: row.id,
		resort: row.resort,
		pageUrl: row.pageUrl,
		provider: row.provider,
		cameraId: row.cameraId,
		name: row.name,
		lat: row.lat,
		lon: row.lon,
		elevation: row.elevation,
		direction: row.direction,
		fov: row.fov,
		source: row.source,
		osmNode: row.osmNode,
		mine: userId !== undefined && row.createdBy === userId,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt
	};
}

export const GET: RequestHandler = async ({ url, locals }) => {
	const resort = url.searchParams.get('resort') ?? '';
	if (!/^[a-z0-9-]+$/.test(resort)) error(400, 'resort must be a resort slug');
	const db = _database();

	if (url.searchParams.has('map')) {
		// A camera with no confirmed lift views is still useful on the map and for whole-frame counts.
		const rows = await db
			.select({
				camera: webcam,
				view: {
					box: queueRegion.box,
					upscale: queueRegion.upscale,
					liftOsm: queueRegion.liftOsm,
					liftName: queueRegion.liftName
				}
			})
			.from(webcam)
			.leftJoin(
				queueRegion,
				and(eq(webcam.id, queueRegion.webcamId), eq(queueRegion.status, 'confirmed'))
			)
			.where(eq(webcam.resort, resort))
			.orderBy(asc(webcam.createdAt), asc(webcam.id), asc(queueRegion.id));
		const cameras = new Map<string, Webcam>();
		for (const { camera, view } of rows) {
			const { id, name, pageUrl, provider, cameraId, lat, lon, direction, fov, resolved, source } =
				camera;
			let cam = cameras.get(id);
			if (!cam) {
				cam = {
					osm: `contrib/${id}`,
					name,
					url: pageUrl,
					provider,
					cameraId,
					lat,
					lon,
					direction,
					fov,
					imageUrl: resolved.imageUrl
				};
				cameras.set(id, cam);
			}
			if (view?.liftOsm || view?.liftName) {
				const { upscale, ...lift } = view;
				(cam.confirmed ??= []).push(
					source.kind === 'panomax'
						? {
								...lift,
								...source.composite,
								panorama: {
									resolution: source.resolution,
									tile: [source.tile.width, source.tile.height],
									upscale
								}
							}
						: { ...lift, width: source.width, height: source.height }
				);
			}
		}
		return json([...cameras.values()], { headers: { 'cache-control': 'no-store' } });
	}
	const rows = await db
		.select()
		.from(webcam)
		.where(eq(webcam.resort, resort))
		.orderBy(asc(webcam.createdAt), asc(webcam.id));
	return json(
		{ webcams: rows.map((w) => _webcamJson(w, locals.user?.id)) },
		{ headers: { 'cache-control': 'private, no-store' } }
	);
};

function sourceFrom(resolved: ResolvedWebcam): CameraSource {
	if (resolved.provider === 'panomax') {
		const layout = resolved.tileLayout;
		if (!layout) error(502, 'Panomax did not say how this panorama is tiled; try again later.');
		return {
			kind: 'panomax',
			panomaxId: Number.parseInt(resolved.cameraId, 10),
			resolution: 'full',
			tile: {
				width: layout.tileWidth,
				height: layout.tileHeight,
				rows: layout.rows,
				cols: layout.cols
			},
			composite: { width: layout.compositeWidth, height: layout.compositeHeight }
		};
	}
	if (!(resolved.width > 0 && resolved.height > 0))
		error(502, 'The webcam did not report its picture size.');
	return {
		kind: 'still',
		url: resolved.imageUrl,
		width: resolved.width,
		height: resolved.height,
		proxy: resolved.cors !== '*',
		rotates: false
	};
}

export const POST: RequestHandler = async ({ request, locals, fetch }) => {
	const user = locals.user;
	if (!user) error(401, 'Sign in with OpenStreetMap to save a webcam.');
	enforce(request, 'contrib-write', _WRITE_LIMIT.requests, _WRITE_LIMIT.windowMs);

	const body: unknown = await readJsonBody(request);
	if (!isObject(body)) error(400, 'The body must be a JSON object.');

	const { resort, pageUrl } = body;
	if (typeof resort !== 'string' || !/^[a-z0-9-]+$/.test(resort))
		error(422, 'resort must be a resort slug');
	if (typeof pageUrl !== 'string') error(422, 'pageUrl must be a web address');
	let page: URL;
	try {
		page = new URL(pageUrl);
	} catch {
		error(422, 'pageUrl must be a web address');
	}
	if (page.protocol !== 'https:') error(422, 'pageUrl must be an https address');

	const { lat, lon } = body;
	if (typeof lat !== 'number' || !(lat >= -90 && lat <= 90)) error(422, 'lat must be a latitude');
	if (typeof lon !== 'number' || !(lon >= -180 && lon <= 180))
		error(422, 'lon must be a longitude');

	const entry = findResort(resort);
	if (!entry?.built) error(422, `Unknown resort "${resort}"`);
	const [west, south, east, north] = entry.bbox;
	if (
		lat < south - RESORT_VICINITY_MARGIN_DEG ||
		lat > north + RESORT_VICINITY_MARGIN_DEG ||
		lon < west - RESORT_VICINITY_MARGIN_DEG ||
		lon > east + RESORT_VICINITY_MARGIN_DEG
	)
		error(422, `The camera position is not near ${resort}`);

	let resolveRes: Response;
	for (let attempt = 1; ; attempt++) {
		resolveRes = await fetch(`/api/webcam-resolve?url=${encodeURIComponent(page.href)}`);
		if (resolveRes.status < 500 || attempt === MAX_RESOLVE_ATTEMPTS) break;
	}
	if (!resolveRes.ok) {
		const detail = ((await resolveRes.json().catch(() => null)) as { message?: string } | null)
			?.message;
		error(
			resolveRes.status === 429
				? 429
				: resolveRes.status === 400 || resolveRes.status === 422
					? 422
					: 502,
			detail ?? 'The webcam page could not be read.'
		);
	}
	const resolved = (await resolveRes.json()) as ResolvedWebcam;
	const source = sourceFrom(resolved);

	const elevation = body.elevation === undefined ? resolved.elevation : body.elevation;
	const direction = body.direction === undefined ? resolved.viewingDirection : body.direction;
	const fov = body.fov === undefined ? resolved.fieldOfView : body.fov;
	const requestedName = typeof body.name === 'string' ? body.name.trim() : '';

	const pageUrlToSave =
		resolved.provider === 'other' ? page.href : resolved.canonicalPageUrl || page.href;
	const db = _database();
	const sameCamera =
		resolved.provider === 'other'
			? undefined
			: and(eq(webcam.provider, resolved.provider), eq(webcam.cameraId, resolved.cameraId));
	const duplicate = db
		.select({ id: webcam.id })
		.from(webcam)
		.where(or(inArray(webcam.pageUrl, [...new Set([page.href, pageUrlToSave])]), sameCamera))
		.limit(1);
	const id = crypto.randomUUID();
	const now = new Date();
	const row: WebcamRow = {
		id,
		resort,
		pageUrl: pageUrlToSave,
		provider: resolved.provider,
		cameraId: resolved.cameraId,
		name: (
			requestedName ||
			resolved.name.trim() ||
			`${resolved.provider} ${resolved.cameraId}`
		).slice(0, MAX_CAMERA_NAME_LENGTH),
		lat,
		lon,
		elevation: optionalInt(elevation, 'elevation', MIN_ELEVATION_METERS, MAX_ELEVATION_METERS),
		direction: optionalInt(direction, 'direction', MIN_DIRECTION_DEGREES, MAX_DIRECTION_DEGREES),
		fov: optionalInt(fov, 'fov', MIN_FOV_DEGREES, MAX_FOV_DEGREES),
		resolved,
		source,
		osmNode: null,
		createdBy: user.id,
		createdAt: now,
		updatedAt: now
	};
	// Check the URL and provider identity inside the same SQLite statement as
	// the insert. Two different URLs may resolve to the very same camera.
	const values = Object.entries(getTableColumns(webcam)).map(([key, column]) =>
		sql.param(row[key as keyof WebcamRow], column)
	);
	const [created] = await db
		.insert(webcam)
		.select(sql`select ${sql.join(values, sql`, `)} where ${notExists(duplicate)}`)
		.returning({ id: webcam.id });
	if (!created) {
		const [existing] = await duplicate;
		return json(
			{ message: 'This webcam page is already saved.', id: existing?.id },
			{ status: 409 }
		);
	}

	return json(_webcamJson(row, user.id), { status: 201 });
};
