import { describe, expect, test } from 'bun:test';
import { canCount, mergeCameras, webcamCorrectionPath, type Webcam } from './catalog.ts';

const camera = (overrides: Partial<Webcam> = {}): Webcam => ({
	osm: 'N1000',
	name: 'Bergstation',
	lat: 46.5611,
	lon: 9.8335,
	direction: null,
	fov: null,
	url: 'https://www.example-ski.ch/webcams/bergstation',
	provider: null,
	cameraId: null,
	imageUrl: null,
	...overrides
});

describe('canCount', () => {
	test('counts a camera with a resolved picture URL', () => {
		expect(canCount(camera({ imageUrl: 'https://media.example-ski.ch/bergstation.jpg' }))).toBe(
			true
		);
	});

	test('counts a recognized provider on an https page', () => {
		expect(
			canCount(
				camera({ provider: 'feratel', cameraId: '4321', url: 'https://www.feratel.com/cam/4321' })
			)
		).toBe(true);
	});

	test('rejects a bare map page link', () => {
		expect(canCount(camera())).toBe(false);
	});

	test('rejects the direct provider even over https', () => {
		expect(canCount(camera({ provider: 'direct' }))).toBe(false);
	});

	test('rejects cameras without a usable link or location', () => {
		expect(canCount(camera({ imageUrl: 'https://media.example-ski.ch/cam.jpg', url: '' }))).toBe(
			false
		);
		expect(
			canCount(camera({ imageUrl: 'https://media.example-ski.ch/cam.jpg', lat: Number.NaN }))
		).toBe(false);
	});
});

describe('mergeCameras', () => {
	test('merges a saved twin by provider id and retains the imported osm id', () => {
		const imported = camera({
			provider: 'feratel',
			cameraId: '4321',
			url: 'https://www.feratel.com/cam/4321'
		});
		const saved = camera({
			osm: 'N2000',
			provider: 'feratel',
			cameraId: '4321',
			url: 'https://media.feratel.com/cams/4321',
			imageUrl: 'https://media.feratel.com/cams/4321.jpg'
		});
		const merged = mergeCameras([imported], [saved]);
		expect(merged).toHaveLength(1);
		expect(merged[0].osm).toBe('N1000');
		expect(merged[0].url).toBe('https://media.feratel.com/cams/4321');
		expect(merged[0].imageUrl).toBe('https://media.feratel.com/cams/4321.jpg');
	});

	test('keeps the imported picture URL when the saved twin also has one', () => {
		const imported = camera({
			provider: 'panomax',
			cameraId: '77',
			url: 'https://www.panomax.com/project/bergstation',
			imageUrl: 'https://www.panomax.com/project/bergstation/live.jpg'
		});
		const saved = camera({
			osm: 'N2000',
			provider: 'panomax',
			cameraId: '77',
			url: 'https://www.panomax.com/cam/77',
			imageUrl: 'https://static.panomax.com/77/live.jpg'
		});
		const merged = mergeCameras([imported], [saved]);
		expect(merged).toHaveLength(1);
		expect(merged[0].osm).toBe('N1000');
		expect(merged[0].imageUrl).toBe('https://www.panomax.com/project/bergstation/live.jpg');
	});

	test('matches page URLs across trailing slashes', () => {
		const imported = camera({ osm: 'N1000' });
		const saved = camera({
			osm: 'N2000',
			url: 'https://www.example-ski.ch/webcams/bergstation/'
		});
		const merged = mergeCameras([imported], [saved]);
		expect(merged).toHaveLength(1);
		expect(merged[0].osm).toBe('N1000');
		expect(merged[0].url).toBe('https://www.example-ski.ch/webcams/bergstation/');
	});

	test('appends contributed cameras that no imported webcam matches', () => {
		const imported = camera({ provider: 'feratel', cameraId: '4321' });
		const contributed = camera({
			osm: 'N3000',
			name: 'Dorfplatz',
			url: 'https://www.dorfplatz.example/webcams'
		});
		const merged = mergeCameras([imported], [contributed]);
		expect(merged).toHaveLength(2);
		expect(merged.map((w) => w.osm)).toEqual(['N1000', 'N3000']);
		expect(canCount(merged[1])).toBe(false);
	});

	test('collapses duplicate saved entries into a single camera', () => {
		const first = camera({ osm: 'N2000' });
		const second = camera({
			osm: 'N2001',
			imageUrl: 'https://media.example-ski.ch/bergstation.jpg'
		});
		const merged = mergeCameras([], [first, second]);
		expect(merged).toHaveLength(1);
		expect(merged[0].osm).toBe('N2000');
		expect(merged[0].imageUrl).toBe('https://media.example-ski.ch/bergstation.jpg');
	});

	test('keeps the first saved picture when a duplicate has none', () => {
		const first = camera({
			osm: 'N2000',
			imageUrl: 'https://media.example-ski.ch/bergstation.jpg'
		});
		const second = camera({ osm: 'N2001', name: 'Bergstation ( Kopie )' });
		const merged = mergeCameras([], [first, second]);
		expect(merged).toHaveLength(1);
		expect(merged[0].osm).toBe('N2000');
		expect(merged[0].name).toBe('Bergstation');
		expect(merged[0].imageUrl).toBe('https://media.example-ski.ch/bergstation.jpg');
	});
});

test('corrections open the in-app contribute flow with the broken camera as presets', () => {
	const path = webcamCorrectionPath(
		camera({ osm: 'node/123', direction: 123.4, fov: 88.6 }),
		'some-resort'
	);
	const url = new URL(path, 'https://openski.org');
	expect(url.pathname).toBe('/contribute/webcam');
	expect(url.searchParams.get('resort')).toBe('some-resort');
	expect(url.searchParams.get('fix')).toBe('https://www.example-ski.ch/webcams/bergstation');
	expect(url.searchParams.get('lat')).toBe('46.5611');
	expect(url.searchParams.get('lon')).toBe('9.8335');
	expect(url.searchParams.get('name')).toBe('Bergstation');
	expect(url.searchParams.get('direction')).toBe('123');
	expect(url.searchParams.get('fov')).toBe('89');
});

test('corrections omit unusable preset values', () => {
	const path = webcamCorrectionPath(
		camera({ url: '', lat: Number.NaN, lon: 999, name: '  ', direction: 360, fov: 0 }),
		'some-resort'
	);
	const url = new URL(path, 'https://openski.org');
	expect(url.pathname).toBe('/contribute/webcam');
	expect([...url.searchParams.keys()]).toEqual(['resort']);
});
