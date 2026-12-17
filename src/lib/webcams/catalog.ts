import type { PanoramaDetail } from '../queues/types.ts';

/** Limit model work per check and the number of camera rows in a snapshot. */
export const PEOPLE_COUNT_CAMERA_LIMIT = 8;
export const MAX_CAMERA_NAME_LENGTH = 120;

export interface ConfirmedLiftView {
	liftOsm: string | null;
	liftName: string | null;
	box: PanoramaDetail['box'];
	width: number;
	height: number;
	panorama?: Pick<PanoramaDetail, 'tile' | 'resolution' | 'upscale'>;
}

export interface Webcam {
	confirmed?: ConfirmedLiftView[];
	osm: string;
	name: string;
	lat: number;
	lon: number;
	direction: number | null;
	fov: number | null;
	url: string;
	provider: string | null;
	cameraId?: string | null;
	imageUrl: string | null;
}

export const isWeb = (href: string | null): href is string =>
	!!href && /^https?:\/\/[^\s/]/i.test(href);
export const isLocated = (w: Webcam) =>
	isWeb(w.url) && Number.isFinite(w.lat) && Number.isFinite(w.lon);

// The importer assigns a provider only for recognized hosts. Links to other
// pages can still be opened on the map, but cannot be resolved as images.
export function canCount(w: Webcam): boolean {
	return (
		isLocated(w) &&
		(isWeb(w.imageUrl) || (!!w.provider && w.provider !== 'direct' && w.url.startsWith('https://')))
	);
}

export function sameCamera(a: Webcam, b: Webcam): boolean {
	if (
		a.provider &&
		a.provider !== 'other' &&
		a.provider === b.provider &&
		a.cameraId &&
		a.cameraId === b.cameraId
	)
		return true;
	return !!a.url && !!b.url && a.url.replace(/\/+$/, '') === b.url.replace(/\/+$/, '');
}

export function mergeCameras(imported: Webcam[], saved: Webcam[]): Webcam[] {
	const result = imported.filter(isLocated);
	for (const cam of saved.filter(isLocated)) {
		const match = result.findIndex((w) => sameCamera(w, cam));
		if (match < 0) result.push(cam);
		else {
			const existing = result[match];
			const best = isWeb(existing.imageUrl) ? existing : cam;
			result[match] = {
				...best,
				osm: existing.osm,
				confirmed: cam.confirmed ?? existing.confirmed
			};
		}
	}
	return result;
}

/**
 * In-app correction task: the contribute page resolves the replacement link and
 * saves it as a contributed webcam, so the fix never leaves openski. The broken
 * camera's link, position, name and view ride along as presets for that flow.
 */
export function webcamCorrectionPath(cam: Webcam, resortId: string): string {
	const query = new URLSearchParams({ resort: resortId });
	if (isWeb(cam.url)) query.set('fix', cam.url);
	if (Number.isFinite(cam.lat) && cam.lat >= -90 && cam.lat <= 90)
		query.set('lat', String(cam.lat));
	if (Number.isFinite(cam.lon) && cam.lon >= -180 && cam.lon <= 180)
		query.set('lon', String(cam.lon));
	if (cam.name.trim()) query.set('name', cam.name.trim().slice(0, MAX_CAMERA_NAME_LENGTH));
	if (cam.direction != null && cam.direction >= 0 && cam.direction < 360)
		query.set('direction', String(Math.round(cam.direction)));
	if (cam.fov != null && cam.fov > 0 && cam.fov < 360)
		query.set('fov', String(Math.round(cam.fov)));
	return `/contribute/webcam?${query}`;
}
