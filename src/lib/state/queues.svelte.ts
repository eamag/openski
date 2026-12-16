import { get, set } from 'idb-keyval';
import { asset, resolve } from '$app/paths';
import { readStored, readStoredJson, writeStored } from '#lib/browser-storage.ts';
import { t } from '#lib/i18n/index.ts';
import { countableCameras, peopleNear, pointsForCamera } from '#lib/queues/lift-points.ts';
import {
	archiveUrl,
	frameAt,
	imageFrame,
	panomaxId,
	recent,
	type Frame
} from '#lib/queues/pictures.ts';
import type { Detector } from '#lib/queues/detect.ts';
import { detectPicture } from '#lib/queues/panorama.ts';
import type { Detection } from '#lib/queues/types.ts';
import { waitSeconds } from '#lib/queues/wait.ts';
import { PEOPLE_COUNT_CAMERA_LIMIT } from '#lib/webcams/catalog.ts';
import type { Lift } from '#lib/resort/types.ts';
import { app } from './app.svelte.ts';
import { pictureCandidates, webcams, type Webcam } from './webcams.svelte.ts';

export interface LiftReading {
	liftId: string;
	people: number;
	waitS: number;
}

export interface CameraReading {
	cameraId: string;
	name: string;
	pageUrl: string;
	/** Everyone visible in the whole picture. */
	people: number;
	/** People near each lift watch point in this picture, with its estimated wait. */
	lifts: LiftReading[];
	frame: Frame;
	detections: Detection[];
	size: [number, number];
	sources: string[];
}

const OPT_IN = 'queues-enabled';
const SAVED = 'people-counts-last-v2';
const CROPS = (resort: string) => `people-crops:${resort}`;
const FRESH_FOR = 30 * 60_000;
/** A picture older than this does not count as the resort right now. */
const LIVE_FRAME_MINUTES = 60;
const PROOF_WIDTH = 1400;
const MODEL = 'models/yolo11n.onnx';
const FETCH_TIMEOUT_MS = 15_000;

const COUNT_WIDTH_PX = 2048;

const round1 = (n: number) => Math.round(n * 10) / 10;

interface FetchedPicture {
	blob: Blob;
	lastModified: string | null;
}

async function fetchBytes(url: string): Promise<FetchedPicture | null> {
	const res = await fetch(url, {
		cache: 'no-store',
		signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
	});
	if (!res.ok) return null;
	return { blob: await res.blob(), lastModified: res.headers.get('last-modified') };
}

/** Direct first (CORS-permitting), then through the picture proxy so the canvas stays readable. */
async function fetchPicture(url: string): Promise<FetchedPicture | null> {
	const direct = await fetchBytes(url).catch(() => null);
	if (direct) return direct;
	const proxy = `${resolve('/api/webcam-resolve/picture')}?url=${encodeURIComponent(url)}`;
	return fetchBytes(proxy).catch(() => null);
}

export class QueueState {
	constructor(readonly archive?: Frame) {}

	cameras = $derived(webcams.cams);
	private liftsById = $derived(new Map(app.resort?.data.lifts.map((lift) => [lift.id, lift])));
	ordered(preferred?: string | null) {
		return countableCameras(this.cameras, this.liftsById, !!this.archive, preferred);
	}
	private results = $state.raw<Record<string, CameraReading>>({});
	// Deleted contributions must disappear from both the planner and snapshots.
	readings = $derived.by(() => {
		if (!webcams.loaded || webcams.loading) return this.results;
		const ids = new Set(this.cameras.map((cam) => cam.osm));
		return Object.fromEntries(Object.entries(this.results).filter(([id]) => ids.has(id)));
	});
	crops = $state.raw<Record<string, string>>({});
	phase = $state<'idle' | 'looking' | 'model' | 'counting'>('idle');
	progress = $state(0);
	counted = $state(0);
	total = $state(0);
	error = $state<string | null>(null);
	failed = $state.raw<string[]>([]);
	checked = $state<number | null>(null);
	attempted = $state<number | null>(null);
	enabled = $state(false);

	private loadedFor: string | null = null;
	private loading: Promise<void> | null = null;
	/** Incremented whenever the resort or run changes, so late results from an old run are dropped. */
	private run = 0;

	/** Busiest reading per lift across every counted camera. */
	byLift = $derived.by(() => {
		const out: Record<string, LiftReading & { frame: Frame }> = {};
		for (const r of Object.values(this.readings)) {
			for (const l of r.lifts) {
				if (!out[l.liftId] || l.people > out[l.liftId].people)
					out[l.liftId] = { ...l, frame: r.frame };
			}
		}
		return out;
	});

	/** Live waits for routing, only for lifts with a recent picture-based estimate. */
	liftWait = $derived.by((): ((lift: number) => number | undefined) | undefined => {
		const resort = app.resort;
		const byLift = this.byLift;
		if (this.archive || !resort || !Object.keys(byLift).length) return undefined;
		return (lift) => {
			const r = byLift[resort.data.lifts[lift].id];
			return r ? Math.max(30, r.waitS) : undefined;
		};
	});

	reset(): void {
		this.run++;
		this.results = {};
		this.setCrops({});
		this.checked = null;
		this.attempted = null;
		this.error = null;
		this.failed = [];
		this.progress = 0;
		this.counted = 0;
		this.total = 0;
		this.phase = 'idle';
		this.loadedFor = null;
		this.loading = null;
	}

	init(): Promise<void> {
		const resort = app.resort;
		if (!resort) return Promise.resolve();
		if (this.loadedFor !== resort.id) {
			this.reset();
			this.loadedFor = resort.id;
			this.loading = this.load(resort.id);
		} else this.expire();
		return this.loading ?? Promise.resolve();
	}

	private live(run: number, resortId: string): boolean {
		return run === this.run && this.loadedFor === resortId && app.resort?.id === resortId;
	}

	private async load(id: string): Promise<void> {
		if (this.archive) return;
		const run = this.run;
		this.enabled = readStored(OPT_IN) === '1';
		const saved = readStoredJson<{
			resort: string;
			checked: number;
			readings: Record<string, CameraReading>;
		} | null>(SAVED, null);
		if (saved?.resort !== id || !Number.isFinite(saved.checked) || !saved.readings) return;
		this.results = saved.readings;
		this.checked = saved.checked;
		this.expire();
		if (!this.checked) return;
		this.attempted = this.checked;
		const proof = await get<{ checked: number; blobs: Record<string, Blob> }>(CROPS(id)).catch(
			() => undefined
		);
		if (!this.live(run, id) || proof?.checked !== this.checked) return;
		this.setCrops(proof.blobs);
	}

	/** A tab may stay open well beyond the lifetime of the last check or its pictures. */
	expire(): void {
		if (this.archive || this.checked == null || !app.resort) return;
		const age = Date.now() - this.checked;
		const now = frameAt(new Date(), app.resort.data.timezone);
		const entries = Object.entries(this.results);
		const fresh = entries.filter(
			([id, r]) =>
				age >= 0 &&
				age < FRESH_FOR &&
				r?.cameraId === id &&
				r.size &&
				Array.isArray(r.lifts) &&
				r.frame &&
				recent(r.frame, now, LIVE_FRAME_MINUTES)
		);
		if (!fresh.length) this.checked = null;
		if (fresh.length === entries.length) return;
		this.results = Object.fromEntries(fresh);
		this.pruneCrops();
	}

	private pruneCrops() {
		this.crops = Object.fromEntries(
			Object.entries(this.crops).filter(([id, url]) => {
				if (this.results[id]) return true;
				URL.revokeObjectURL(url);
				return false;
			})
		);
	}

	private setCrops(blobs: Record<string, Blob>) {
		for (const url of Object.values(this.crops)) URL.revokeObjectURL(url);
		this.crops = Object.fromEntries(
			Object.entries(blobs)
				.filter(([id, blob]) => this.results[id] && blob instanceof Blob)
				.map(([id, blob]) => [id, URL.createObjectURL(blob)])
		);
	}

	async check(preferred?: string | null): Promise<void> {
		const resort = app.resort;
		if (!resort || this.phase !== 'idle') return;
		const initialized = this.init();
		const run = this.run;
		const current = () => this.live(run, resort.id);
		this.phase = 'looking';
		await Promise.all([initialized, webcams.load(resort.id)]);
		if (!current()) return;
		this.attempted = Date.now();
		this.error = null;
		this.failed = [];
		const selected = this.ordered(preferred).slice(0, PEOPLE_COUNT_CAMERA_LIMIT);
		if (!navigator.onLine || !selected.length) {
			this.phase = 'idle';
			this.error = navigator.onLine ? t.queues.error.noWebcamList : t.queues.error.needsConnection;
			return;
		}
		if (!this.archive) {
			this.enabled = true;
			writeStored(OPT_IN, '1');
		}
		let detector: Detector | null = null;
		try {
			const { loadDetector } = await import('#lib/queues/detect.ts');
			if (!current()) return;
			this.phase = 'model';
			this.progress = 0;
			detector = await loadDetector(asset(MODEL as never), (share) => {
				if (current()) this.progress = share;
			});
			if (!current()) return;

			const timezone = resort.data.timezone;
			this.counted = 0;
			this.total = selected.length;
			this.phase = 'counting';

			const next: Record<string, CameraReading> = {};
			const blobs: Record<string, Blob> = {};
			const failed: string[] = [];
			for (const cam of selected) {
				if (!current()) return;
				try {
					const { reading, image } = await this.countCamera(
						cam,
						detector,
						timezone,
						this.liftsById
					);
					if (!current()) return;
					const proof = await proofBlob(image).catch(() => null);
					if (!current()) return;
					next[cam.osm] = reading;
					if (proof) blobs[cam.osm] = proof;
				} catch {
					failed.push(cam.osm);
				}
				if (current()) this.counted++;
			}
			if (!current()) return;
			this.failed = failed;
			if (!Object.keys(next).length) throw new Error(t.queues.error.noWebcamImages);
			// Replace the batch together. A failed JPEG must never show a previous picture.
			this.results = next;
			this.setCrops(blobs);
			if (failed.length)
				this.error = t.queues.error.camerasFailed(failed.length, selected.length, !!this.archive);
			this.checked = Date.now();
			if (this.archive) return;
			this.expire();
			const checked = this.checked;
			writeStored(SAVED, JSON.stringify({ resort: resort.id, checked, readings: this.results }));
			void set(CROPS(resort.id), { checked, blobs }).catch(() => undefined);
		} catch (err) {
			if (current()) {
				this.error = (err as Error).message || t.queues.error.checkFailed;
			}
		} finally {
			if (current()) this.phase = 'idle';
			await detector?.release().catch(() => undefined);
		}
	}

	private async countCamera(
		cam: Webcam,
		detector: Detector,
		timezone: string,
		liftsById: Map<string, Lift>
	): Promise<{ reading: CameraReading; image: OffscreenCanvas }> {
		const id = panomaxId(cam);
		const points = pointsForCamera(cam, liftsById).filter((p) => liftsById.has(p.liftId));
		const { urls, captured } =
			this.archive && id
				? { urls: [archiveUrl(id, this.archive)], captured: null }
				: await pictureCandidates(
						cam,
						points.some((p) => p.detail)
					);
		for (const url of urls) {
			const fetched = await fetchPicture(url);
			if (!fetched) continue;
			const frame = this.archive ?? imageFrame(url, captured ?? fetched.lastModified, timezone);
			if (
				!frame ||
				(!this.archive && !recent(frame, frameAt(new Date(), timezone), LIVE_FRAME_MINUTES))
			)
				continue;
			const bitmap = await createImageBitmap(fetched.blob).catch(() => null);
			if (!bitmap) continue;
			try {
				const scale = Math.min(1, COUNT_WIDTH_PX / bitmap.width);
				const image = new OffscreenCanvas(
					Math.max(1, Math.round(bitmap.width * scale)),
					Math.max(1, Math.round(bitmap.height * scale))
				);
				const ctx = image.getContext('2d', { willReadFrequently: true });
				if (!ctx) throw new Error(t.queues.error.cannotDrawOffscreen);
				ctx.drawImage(bitmap, 0, 0, image.width, image.height);
				const { detections, sources, missing } = await detectPicture(
					image,
					detector,
					points,
					id,
					frame,
					fetchPicture
				);
				const lifts: LiftReading[] = points.flatMap((point) => {
					const lift = liftsById.get(point.liftId);
					// A missing detail view must not turn a tiny overview into a zero wait.
					if (!lift || missing.has(point.liftId)) return [];
					const people = peopleNear(detections, [image.width, image.height], point);
					return [{ liftId: point.liftId, people, waitS: waitSeconds(lift, people) }];
				});
				return {
					reading: {
						cameraId: cam.osm,
						name: cam.name,
						pageUrl: cam.url,
						people: detections.length,
						lifts,
						frame,
						detections: detections.map((d) => ({
							x: round1(d.x),
							y: round1(d.y),
							w: round1(d.w),
							h: round1(d.h),
							score: Math.round(d.score * 100) / 100
						})),
						size: [image.width, image.height],
						sources: [url, ...sources]
					},
					image
				};
			} finally {
				bitmap.close();
			}
		}
		throw new Error(t.queues.error.webcamsNotAnswering);
	}
}

async function proofBlob(image: OffscreenCanvas): Promise<Blob> {
	if (image.width <= PROOF_WIDTH) return image.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
	const scale = PROOF_WIDTH / image.width;
	const small = new OffscreenCanvas(PROOF_WIDTH, Math.round(image.height * scale));
	const ctx = small.getContext('2d');
	if (!ctx) throw new Error(t.queues.error.cannotDrawOffscreen);
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(image, 0, 0, small.width, small.height);
	return small.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
}

export const queues = new QueueState();
