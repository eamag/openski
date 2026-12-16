import type { Detector } from './detect.ts';
import type { LiftPoint } from './lift-points.ts';
import { archiveUrl, type Frame } from './pictures.ts';
import type { Detection, PanoramaDetail } from './types.ts';

export function detailTiles(id: string, frame: Frame, detail: PanoramaDetail) {
	const {
		box: [x0, y0, x1, y1],
		tile: [tw, th],
		resolution
	} = detail;
	const tiles: { url: string; x: number; y: number }[] = [];
	const validX = tw > 0 && x0 >= 0 && x0 < x1 && x1 <= detail.width;
	const validY = th > 0 && y0 >= 0 && y0 < y1 && y1 <= detail.height;
	if (!validX || !validY) return tiles;
	for (let row = Math.floor(y0 / th); row * th < y1; row++) {
		for (let col = Math.floor(x0 / tw); col * tw < x1; col++) {
			tiles.push({
				url: archiveUrl(id, frame, `${resolution}_${col}_${row}`),
				x: col * tw - x0,
				y: row * th - y0
			});
		}
	}
	return tiles;
}

/** Replace the corresponding area in the overview, so one skier never counts in both passes. */
export function mergeDetail(
	overview: Detection[],
	closeUp: Detection[],
	size: [number, number],
	detail: PanoramaDetail
): Detection[] {
	const {
		box: [x0, y0, x1, y1],
		width,
		height
	} = detail;
	const sx = size[0] / width;
	const sy = size[1] / height;
	const merged = overview.filter((d) => {
		const x = (d.x + d.w / 2) / sx;
		const y = (d.y + d.h / 2) / sy;
		return x < x0 || x >= x1 || y < y0 || y >= y1;
	});
	for (const d of closeUp) {
		const x = d.x + d.w / 2;
		const y = d.y + d.h / 2;
		// The detector pads small inputs to the model window.
		if (x < 0 || y < 0 || x >= x1 - x0 || y >= y1 - y0) continue;
		merged.push({
			x: (d.x + x0) * sx,
			y: (d.y + y0) * sy,
			w: d.w * sx,
			h: d.h * sy,
			score: d.score
		});
	}
	return merged;
}

/** Refine only known lift entrances. Adjacent lifts often use the same tile. */
export async function detectPicture(
	image: OffscreenCanvas,
	detector: Detector,
	points: LiftPoint[],
	id: string | undefined,
	frame: Frame,
	fetchPicture: (url: string) => Promise<{ blob: Blob } | null>
) {
	let detections = await detector.detect(image, 1, 0);
	const sources = new Set<string>();
	const missing = new Set<string>();
	const tiles = new Map<string, ImageBitmap>();
	async function readTile(url: string) {
		const cached = tiles.get(url);
		if (cached) return cached;
		const picture = await fetchPicture(url);
		if (!picture) throw new Error('Missing panorama tile');
		const tile = await createImageBitmap(picture.blob);
		tiles.set(url, tile);
		return tile;
	}
	try {
		for (const { detail, liftId } of points) {
			if (!id || !detail) continue;
			const [x0, y0, x1, y1] = detail.box;
			try {
				const parts = detailTiles(id, frame, detail);
				if (!parts.length) throw new Error('Invalid panorama crop');
				const crop = new OffscreenCanvas(x1 - x0, y1 - y0);
				const ctx = crop.getContext('2d');
				if (!ctx) throw new Error('Cannot draw panorama crop');
				for (const { url, x, y } of parts) ctx.drawImage(await readTile(url), x, y);
				const closeUp = await detector.detect(crop, detail.upscale, detail.blur);
				detections = mergeDetail(detections, closeUp, [image.width, image.height], detail);
				for (const part of parts) sources.add(part.url);
			} catch {
				// Keep the overview. This particular lift has no reliable wait estimate.
				missing.add(liftId);
			}
		}
	} finally {
		for (const tile of tiles.values()) tile.close();
	}
	return { detections, sources, missing };
}
