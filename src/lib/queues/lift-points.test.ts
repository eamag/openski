import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'bun:test';
import { countableCameras, peopleNear, pointsForCamera, type LiftPoint } from './lift-points.ts';
import type { Detection } from './types.ts';
import {
	PEOPLE_COUNT_CAMERA_LIMIT,
	mergeCameras,
	type ConfirmedLiftView,
	type Webcam
} from '#lib/webcams/catalog.ts';
import soeldenWebcams from '../../../static/data/soelden-webcams.json';

function cam(overrides: Partial<Webcam>): Webcam {
	return {
		osm: 'n1',
		name: '',
		lat: 47,
		lon: 13,
		direction: null,
		fov: null,
		url: 'https://www.panomax.com/195',
		provider: 'panomax',
		imageUrl: 'https://panodata.panomax.com/cams/195/recent_default.jpg',
		...overrides
	};
}

function det(cx: number, cy: number): Detection {
	// Centre at the given fractions of a 1000x500 picture.
	return { x: cx * 1000 - 5, y: cy * 500 - 10, w: 10, h: 20, score: 0.9 };
}

const point: LiftPoint = { liftId: 'l1', x: 0.5, y: 0.5, rx: 0.04, ry: 0.1 };

describe('peopleNear', () => {
	test('counts detections inside the ellipse only', () => {
		const detections = [
			det(0.5, 0.5),
			det(0.54, 0.5),
			det(0.5, 0.62),
			det(0.9, 0.5),
			det(0.56, 0.68)
		];
		expect(peopleNear(detections, [1000, 500], point)).toBe(3);
	});

	test('empty picture and degenerate size count nobody', () => {
		expect(peopleNear([], [1000, 500], point)).toBe(0);
		expect(peopleNear([det(0.5, 0.5)], [0, 0], point)).toBe(0);
	});
});

const view: ConfirmedLiftView = {
	liftOsm: 'way/42',
	liftName: 'Talbahn',
	box: [10, 10, 30, 30],
	width: 100,
	height: 200
};

describe('pointsForCamera', () => {
	test('keeps confirmed lift geometry when the map uses the imported picture', () => {
		const imported = cam({ provider: 'feratel', imageUrl: 'https://example.org/camera.jpg' });
		const [merged] = mergeCameras(
			[imported],
			[{ ...imported, osm: 'contrib/1', imageUrl: null, confirmed: [view] }]
		);
		expect(merged.imageUrl).toBe(imported.imageUrl);
		expect(pointsForCamera(merged)).toEqual([{ liftId: 'l42', x: 0.2, y: 0.1, rx: 0.1, ry: 0.05 }]);
	});

	test('uses a unique name fallback and prefers an explicit way for ambiguous names', () => {
		const lifts = new Map([['l43', { id: 'l43', name: 'Talbahn' }]]);
		const named = cam({ provider: 'other', confirmed: [{ ...view, liftOsm: null }] });
		expect(pointsForCamera(named, lifts).map((p) => p.liftId)).toEqual(['l43']);
		lifts.set('l42', { id: 'l42', name: 'Talbahn' });
		expect(pointsForCamera(named, lifts)).toEqual([]);
		const explicit = { ...named, osm: 'contrib/2', confirmed: [view] };
		expect(pointsForCamera(explicit, lifts).map((p) => p.liftId)).toEqual(['l42']);
		expect(countableCameras([named, explicit], lifts, false)[0]).toBe(explicit);
	});

	test('matches cameras by Panomax id from the image URL', () => {
		expect(pointsForCamera(cam({})).map((p) => p.liftId)).toEqual(['l28523287', 'l28523289']);
	});

	test('unknown Panomax camera and non-Panomax providers have no points', () => {
		expect(
			pointsForCamera(cam({ imageUrl: 'https://panodata.panomax.com/cams/999/recent_default.jpg' }))
		).toEqual([]);
		expect(
			pointsForCamera(cam({ provider: 'feratel', imageUrl: 'https://example.com/x.jpg' }))
		).toEqual([]);
	});
});

/** The published Sölden camera list, including the five restored still-image webcams. */
const soeldenCams: Webcam[] = soeldenWebcams;

const { lifts }: { lifts: { id: string; name: string }[] } = JSON.parse(
	readFileSync(`${import.meta.dir}/../../../static/data/soelden.json`, 'utf8')
);
const soeldenLifts = new Map(lifts.map((lift) => [lift.id, lift]));

describe('countableCameras', () => {
	test('uncountable cameras never consume the counting budget', () => {
		const pageOnly = (osm: string) => cam({ osm, provider: null, imageUrl: null });
		const cameras = [
			...Array.from({ length: PEOPLE_COUNT_CAMERA_LIMIT }, (_, i) =>
				pageOnly(`node/page-only-${i}`)
			),
			cam({ osm: 'node/counted-1' }),
			cam({ osm: 'node/counted-2' })
		];
		const selected = countableCameras(cameras, new Map(), false).slice(
			0,
			PEOPLE_COUNT_CAMERA_LIMIT
		);
		expect(selected.map((c) => c.osm)).toEqual(['node/counted-1', 'node/counted-2']);
	});

	test('moves a preferred camera from after the first eight to the front', () => {
		const preferred = 'verified/giggijoch-feratel';
		expect(soeldenCams.findIndex((c) => c.osm === preferred)).toBeGreaterThanOrEqual(
			PEOPLE_COUNT_CAMERA_LIMIT
		);
		const ordered = countableCameras(soeldenCams, soeldenLifts, false, preferred);
		expect(ordered[0]?.osm).toBe(preferred);
	});

	test("sorts cameras covering this resort's lifts first", () => {
		// Camera 161 has points, but for another resort's lifts.
		const otherResort = cam({
			osm: 'node/other-resort',
			url: 'https://www.panomax.com/161',
			cameraId: '161',
			imageUrl: 'https://panodata.panomax.com/cams/161/recent_default.jpg'
		});
		const ids = countableCameras([...soeldenCams, otherResort], soeldenLifts, false).map(
			(c) => c.osm
		);
		expect(ids.slice(0, 4)).toEqual([
			'node/1077729695', // Schwarzkogl Talstation
			'node/1686452518', // Rettenbachgletscher Talstation
			'node/11842234844', // Gaislachkogl Mittelstation
			'node/11842242336' // Tiefenbachgletscher Talstation
		]);
		// Camera 161 must not outrank this resort's unlinked cameras, e.g. Hochsölden.
		expect(ids.indexOf('node/other-resort')).toBeGreaterThan(ids.indexOf('node/5536233321'));
	});

	test('archive view keeps only valid Panomax entries', () => {
		const noId = cam({ osm: 'node/panomax-without-id', imageUrl: null, cameraId: 'ort' });
		const ids = countableCameras([...soeldenCams, noId], new Map(), true).map((c) => c.osm);
		expect(ids).toEqual([
			'node/1077729695',
			'node/1686452518',
			'node/5536233321',
			'node/11842158201',
			'node/11842225219',
			'node/11842234844',
			'node/11842237109',
			'node/11842242336'
		]);
	});
});
