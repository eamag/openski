import { describe, expect, test } from 'bun:test';
import {
	archiveUrl,
	frameAt,
	frameRange,
	imageFrame,
	panomaxId,
	parseFrame,
	recent
} from './pictures.ts';
import type { Webcam } from '#lib/webcams/catalog.ts';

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
		imageUrl: null,
		...overrides
	};
}

test('frame ranges sort by day as well as time and collapse repeated frames', () => {
	const late = { date: '2026-12-15', time: '23:55' };
	const early = { date: '2026-12-16', time: '00:05' };
	expect(frameRange([])).toBeNull();
	expect(frameRange([late, late])).toBe('23:55');
	expect(frameRange([early, late])).toBe('23:55–00:05');
});

describe('frameAt', () => {
	test('formats date and HH:MM time in the resort timezone', () => {
		expect(frameAt(new Date('2026-12-15T08:05:00Z'), 'Europe/Zurich')).toEqual({
			date: '2026-12-15',
			time: '09:05'
		});
	});

	test('rolls over to the next day after midnight', () => {
		expect(frameAt(new Date('2026-12-15T23:05:00Z'), 'Europe/Zurich')).toEqual({
			date: '2026-12-16',
			time: '00:05'
		});
	});

	test('handles negative offsets and summer time', () => {
		expect(frameAt(new Date('2026-12-15T15:00:00Z'), 'America/New_York')).toEqual({
			date: '2026-12-15',
			time: '10:00'
		});
		expect(frameAt(new Date('2026-07-15T10:00:00Z'), 'Europe/Zurich').time).toBe('12:00');
	});
});

describe('parseFrame', () => {
	test('accepts a well-formed UTC frame', () => {
		expect(parseFrame('2026-12-15T09:05')).toEqual({ date: '2026-12-15', time: '09:05' });
	});

	test('rejects malformed times, separators and null', () => {
		expect(parseFrame('2026-12-15T24:00')).toBeUndefined();
		expect(parseFrame('2026-12-15T23:60')).toBeUndefined();
		expect(parseFrame('2026-12-15 09:05')).toBeUndefined();
		expect(parseFrame(null)).toBeUndefined();
	});

	test('rejects calendar dates that Date would roll over', () => {
		expect(parseFrame('2026-02-30T09:05')).toBeUndefined();
		expect(parseFrame('2027-02-29T09:05')).toBeUndefined();
		expect(parseFrame('2024-02-29T09:05')).toEqual({ date: '2024-02-29', time: '09:05' });
	});
});

describe('imageFrame', () => {
	test('keeps the dated path even when Last-Modified is newer', () => {
		expect(
			imageFrame(
				'https://panodata.panomax.com/cams/1/2026/12/15/09-05-00_default.jpg',
				'2026-12-16T09:05:00Z',
				'Europe/Zurich'
			)
		).toEqual({ date: '2026-12-15', time: '09:05' });
	});

	test('accepts dashed dated paths without a Last-Modified', () => {
		expect(imageFrame('https://example.com/2026-12-15/09-05.jpg', null, 'Europe/Zurich')).toEqual({
			date: '2026-12-15',
			time: '09:05'
		});
	});

	test('returns null when undated and Last-Modified is missing or unknown', () => {
		expect(imageFrame('https://example.com/latest.jpg', null, 'Europe/Zurich')).toBeNull();
		expect(imageFrame('https://example.com/latest.jpg', 'yesterday', 'Europe/Zurich')).toBeNull();
	});

	test('converts an offset timestamp to resort-local time', () => {
		expect(
			imageFrame('https://example.com/latest.jpg', '2026-12-15T08:05:00Z', 'Europe/Zurich')
		).toEqual({
			date: '2026-12-15',
			time: '09:05'
		});
	});

	test('reads a wall-clock Last-Modified as-is', () => {
		expect(
			imageFrame('https://example.com/latest.jpg', '2026-12-15 09:05:30', 'Europe/Zurich')
		).toEqual({
			date: '2026-12-15',
			time: '09:05'
		});
	});
});

describe('recent', () => {
	test('accepts frames up to the hourly boundary', () => {
		expect(
			recent({ date: '2026-12-15', time: '09:05' }, { date: '2026-12-15', time: '10:00' })
		).toBe(true);
		expect(
			recent({ date: '2026-12-15', time: '09:00' }, { date: '2026-12-15', time: '10:00' })
		).toBe(true);
	});

	test('compares across midnight', () => {
		expect(
			recent({ date: '2026-12-15', time: '23:30' }, { date: '2026-12-16', time: '00:15' })
		).toBe(true);
		expect(
			recent({ date: '2026-12-15', time: '23:30' }, { date: '2026-12-16', time: '00:35' })
		).toBe(false);
	});

	test('rejects stale and future frames', () => {
		expect(
			recent({ date: '2026-12-15', time: '08:00' }, { date: '2026-12-15', time: '10:00' })
		).toBe(false);
		expect(
			recent({ date: '2026-12-15', time: '10:30' }, { date: '2026-12-15', time: '10:00' })
		).toBe(false);
	});

	test('honours a custom window', () => {
		expect(
			recent({ date: '2026-12-15', time: '08:00' }, { date: '2026-12-15', time: '10:00' }, 120)
		).toBe(true);
	});
});

describe('panomaxId', () => {
	test('extracts the id from the cam image url', () => {
		expect(
			panomaxId(cam({ imageUrl: 'https://panodata.panomax.com/cams/123/recent_default.jpg' }))
		).toBe('123');
	});

	test('falls back to a numeric cameraId and rejects other values', () => {
		expect(panomaxId(cam({ imageUrl: 'https://example.com/x.jpg', cameraId: '77' }))).toBe('77');
		expect(panomaxId(cam({ cameraId: 'web-77' }))).toBeUndefined();
		expect(panomaxId(cam({}))).toBeUndefined();
	});

	test('returns nothing for other providers', () => {
		expect(
			panomaxId(cam({ provider: 'feratel', imageUrl: 'https://example.com/x.jpg', cameraId: '77' }))
		).toBeUndefined();
	});
});

describe('archiveUrl', () => {
	test('builds the dated archive url', () => {
		expect(archiveUrl('123', { date: '2026-12-15', time: '09:05' })).toBe(
			'https://panodata.panomax.com/cams/123/2026/12/15/09-05-00_default.jpg'
		);
	});
});
