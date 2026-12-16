import { describe, expect, test } from 'bun:test';
import { LIFT_POINTS, peopleNear } from './lift-points.ts';
import { detailTiles, mergeDetail } from './panorama.ts';
import type { PanoramaDetail } from './types.ts';

const frame = { date: '2026-11-15', time: '11:30' };
const detail: PanoramaDetail = {
	width: 1200,
	height: 600,
	box: [400, 200, 800, 400],
	tile: [400, 300],
	resolution: 'full'
};

describe('Panomax detail tiles', () => {
	test('only requests intersecting tiles, with column before row and the exact capture time', () => {
		const prefix = 'https://panodata.panomax.com/cams/123/2026/11/15/11-30-00_full_';
		expect(detailTiles('123', frame, detail)).toEqual([
			{ url: prefix + '1_0.jpg', x: 0, y: -200 },
			{ url: prefix + '1_1.jpg', x: 0, y: 100 }
		]);
	});

	test('the two Tiefenbach lift views share a tile, with different offsets', () => {
		const [first, second] = LIFT_POINTS['195'].map((p) => detailTiles('195', frame, p.detail!));
		expect(first).toEqual([
			{
				url: 'https://panodata.panomax.com/cams/195/2026/11/15/11-30-00_h2800_8_1.jpg',
				x: -422,
				y: -350
			}
		]);
		expect(second[0]).toEqual({ url: first[0].url, x: -1222, y: -450 });
		expect(second[1].url).toEndWith('h2800_9_1.jpg');
	});

	test('every fixed lift fits its panorama and has a bounded tile set', () => {
		for (const [id, points] of Object.entries(LIFT_POINTS))
			for (const point of points) {
				const d = point.detail!;
				const parts = detailTiles(id, frame, d);
				expect(parts.length).toBeGreaterThan(0);
				expect(parts.length).toBeLessThanOrEqual(4);
				expect(d.box[0]).toBeGreaterThanOrEqual(0);
				expect(d.box[1]).toBeGreaterThanOrEqual(0);
				expect(d.box[2]).toBeLessThanOrEqual(d.width);
				expect(d.box[3]).toBeLessThanOrEqual(d.height);
			}
	});

	test('ignores invalid tile sizes', () => {
		expect(detailTiles('123', frame, { ...detail, tile: [0, 0] })).toEqual([]);
	});
});

describe('mergeDetail', () => {
	test('replaces detections inside the crop, keeps other people and excludes padded pixels', () => {
		const external = { x: 10, y: 12, w: 5, h: 10, score: 0.7 };
		const duplicate = { x: 145, y: 72, w: 10, h: 16, score: 0.7 };
		const person = { x: 180, y: 88, w: 40, h: 24, score: 0.9 };
		const padding = { ...person, x: -50 };
		expect(mergeDetail([external, duplicate], [person, padding], [300, 150], detail)).toEqual([
			external,
			{ x: 145, y: 72, w: 10, h: 6, score: 0.9 }
		]);
	});
	test('positions a skier from the close-up at the correct lift in the overview', () => {
		const [first, second] = LIFT_POINTS['195'];
		const skier = { x: 240, y: 130, w: 20, h: 40, score: 0.8 };
		const size: [number, number] = [2048, 356];
		const detections = mergeDetail([], [skier], size, first.detail!);
		expect(peopleNear(detections, size, first)).toBe(1);
		expect(peopleNear(detections, size, second)).toBe(0);
	});
});
