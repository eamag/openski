import { describe, expect, test } from 'bun:test';
import type { ResortData } from '#lib/resort/types.ts';
import { now as de } from '#lib/i18n/de/now.ts';
import { now as en } from '#lib/i18n/en/now.ts';
import { now as fr } from '#lib/i18n/fr/now.ts';
import { parseSnapshot, renderSnapshot } from './snapshot.ts';

const data: ResortData = {
	id: 'testival',
	name: 'Testival',
	version: '1',
	timezone: 'Europe/Vienna',
	bbox: [10.9, 46.9, 11.2, 47.1],
	center: [11, 47],
	nodes: [],
	edges: [],
	pistes: [
		{
			id: 'piste-a',
			ref: '1',
			title: 'Broad',
			difficulty: 'easy',
			length: 1200,
			top: 2400,
			bottom: 1300,
			label: [11, 47],
			counted: true
		}
	],
	lifts: [
		{
			id: 'lift-a',
			name: 'Gondola',
			type: 'gondola',
			duration: 300,
			length: 2000,
			bottom: 1300,
			top: 2400,
			stations: [0, 1],
			coords: [
				[11, 47],
				[11, 47]
			]
		},
		{
			id: 'lift-b',
			name: 'Chair',
			type: 'chair_lift',
			duration: 300,
			length: 1000,
			bottom: 1300,
			top: 1800,
			stations: [0, 1],
			coords: [
				[11, 47],
				[11, 47]
			]
		}
	],
	areas: [],
	pois: [],
	attribution: 'Test fixtures'
};

function body(patch: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		resort: 'testival',
		date: '2026-12-16',
		time: '10:00',
		level: 'all',
		hours: [
			{
				hour: 10,
				score: 80,
				low: { ele: 1300, temp: -2, wind: 5 },
				high: { ele: 2400, temp: -8, wind: 15 },
				windDir: 315,
				cloud: 30,
				snowfall: 0,
				code: 0
			}
		],
		now: 0,
		pistes: [],
		lifts: [],
		...patch
	};
}

const report = (b: Record<string, unknown>) =>
	renderSnapshot(data, parseSnapshot(b, data), 'https://openski.org');

describe('parseSnapshot cameras', () => {
	test('reads whole-image camera counts and trims names', () => {
		const s = parseSnapshot(
			body({ cameras: [{ name: ' Giggijoch ', people: 43, frame: '14:20' }] }),
			data
		);
		expect(s.cameras).toEqual([{ name: 'Giggijoch', people: 43, frame: '14:20' }]);
	});

	test('leaves cameras out when none were sent', () => {
		expect(parseSnapshot(body(), data).cameras).toBeUndefined();
		expect(parseSnapshot(body({ cameras: [] }), data).cameras).toEqual([]);
	});

	test('accepts at most eight cameras', () => {
		const eight = Array.from({ length: 8 }, () => ({ name: 'Cam', people: 1 }));
		expect(parseSnapshot(body({ cameras: eight }), data).cameras).toHaveLength(8);
		expect(() =>
			parseSnapshot(body({ cameras: [...eight, { name: 'Ninth', people: 1 }] }), data)
		).toThrow();
	});

	test('limits camera names to 120 non-blank characters', () => {
		const name = 'a'.repeat(120);
		expect(parseSnapshot(body({ cameras: [{ name, people: 1 }] }), data).cameras).toEqual([
			{ name, people: 1 }
		]);
		for (const bad of ['a'.repeat(121), '   ', ''])
			expect(() => parseSnapshot(body({ cameras: [{ name: bad, people: 1 }] }), data)).toThrow();
		expect(() => parseSnapshot(body({ cameras: [{ people: 1 }] }), data)).toThrow();
	});

	test('requires a whole people count', () => {
		for (const bad of [-1, 5001, 2.5, '3', null, undefined])
			expect(() =>
				parseSnapshot(body({ cameras: [{ name: 'Cam', people: bad }] }), data)
			).toThrow();
		const s = parseSnapshot(
			body({
				cameras: [
					{ name: 'Empty', people: 0 },
					{ name: 'Full', people: 5000 }
				]
			}),
			data
		);
		expect(s.cameras).toEqual([
			{ name: 'Empty', people: 0 },
			{ name: 'Full', people: 5000 }
		]);
	});

	test('validates the HH:MM frame', () => {
		for (const bad of ['9:30', '14-20', '24:00', '14:60', 1420, null])
			expect(() =>
				parseSnapshot(body({ cameras: [{ name: 'Cam', people: 1, frame: bad }] }), data)
			).toThrow();
		const s = parseSnapshot(body({ cameras: [{ name: 'Cam', people: 1 }] }), data);
		expect(s.cameras).toEqual([{ name: 'Cam', people: 1 }]);
	});

	test('rejects cameras that are not a list of objects', () => {
		for (const bad of ['no', null, 3, { name: 'Cam', people: 1 }, ['no']])
			expect(() => parseSnapshot(body({ cameras: bad }), data)).toThrow();
	});
});

describe('parseSnapshot times and indices', () => {
	const hour = (h: number) => ({
		hour: h,
		score: 80,
		low: { ele: 1300, temp: -2, wind: 5 },
		high: { ele: 2400, temp: -8, wind: 15 },
		windDir: 315,
		cloud: 30,
		snowfall: 0,
		code: 0
	});

	test('rejects an invalid snapshot time', () => {
		for (const bad of ['9:00', '10:5', '10-00', '24:00', '10:60', 1000, null])
			expect(() => parseSnapshot(body({ time: bad }), data)).toThrow();
		expect(parseSnapshot(body({ time: '00:00' }), data).time).toBe('00:00');
		expect(parseSnapshot(body({ time: '23:59' }), data).time).toBe('23:59');
	});

	test('rejects fractional and out-of-range indices', () => {
		const hours = [hour(10), hour(11)];
		expect(() => parseSnapshot(body({ hours, now: 0.5 }), data)).toThrow();
		expect(() => parseSnapshot(body({ hours, now: 2 }), data)).toThrow();
		expect(parseSnapshot(body({ hours, now: 1 }), data).now).toBe(1);
		expect(() => parseSnapshot(body({ lifts: [{ i: 0.5, open: true }] }), data)).toThrow();
		expect(() => parseSnapshot(body({ lifts: [{ i: 2, open: true }] }), data)).toThrow();
		expect(parseSnapshot(body({ lifts: [{ i: 1, open: true }] }), data).lifts).toEqual([
			{ i: 1, open: true }
		]);
	});
});

describe('renderSnapshot', () => {
	test('renders the report without webcam claims when nothing was counted', () => {
		const md = report(
			body({
				pistes: [
					{
						i: 0,
						open: true,
						score: 70,
						surface: 'packed',
						light: 'sun',
						windKmh: 10,
						temp: -5,
						day: [70]
					}
				],
				lifts: [{ i: 0, open: true }]
			})
		);
		expect(md).toContain('# Testival at 10:00 on 2026-12-16');
		expect(md).toContain('## Pistes not reported closed');
		expect(md).toContain('1 · Broad');
		expect(md).toContain('| Lift | Open | Link |');
		expect(md).not.toContain('webcam');
		expect(md).not.toContain('counted');
	});

	test('renders whole-image counts in their own section', () => {
		const md = report(body({ cameras: [{ name: 'Giggijoch', people: 43, frame: '14:20' }] }));
		expect(md).toContain('people were counted in whole webcam pictures');
		expect(md).toContain('## Webcam counts');
		expect(md).toContain("not any single lift's queue");
		expect(md).toContain('| Webcam | People in view | Picture time |');
		// A GFM table cannot interrupt a paragraph, so the note needs a blank line before the table.
		const lines = md.split('\n');
		const note = lines.findIndex((l) => l.endsWith('queue.'));
		expect(lines[note + 1]).toBe('');
		expect(lines[note + 2]).toBe('| Webcam | People in view | Picture time |');
		expect(md).toContain('| Giggijoch | 43 | 14:20 |');
	});

	test('handles an empty camera list like a missing one', () => {
		const md = report(body({ cameras: [] }));
		expect(md).not.toContain('## Webcam counts');
		expect(md).not.toContain('webcam');
	});

	test('keeps lift wait estimates separate from whole-image counts', () => {
		const md = report(
			body({
				lifts: [
					{ i: 0, open: true, people: 5, waitS: 200, frame: '14:20' },
					{ i: 1, open: null }
				],
				cameras: [{ name: 'Giggijoch', people: 43, frame: '14:21' }]
			})
		);
		expect(md).toContain('some lift waits were estimated from webcams');
		expect(md).toContain('| Lift | Open | Estimated queue | Link |');
		expect(md).toContain('| Gondola | yes | 5 people, about 3 min (14:20) |');
		expect(md).toContain('| Chair | not reported | not counted |');
		expect(md).toContain('| Giggijoch | 43 | 14:21 |');
	});

	test('omits the queue column when no lift was counted', () => {
		const md = report(
			body({
				lifts: [
					{ i: 0, open: true },
					{ i: 1, open: false }
				]
			})
		);
		expect(md).toContain('| Lift | Open | Link |');
		expect(md).not.toContain('Estimated queue');
		expect(md).not.toContain('not counted');
	});

	test('still shows a legacy wait that came without a people count', () => {
		const md = report(
			body({
				lifts: [
					{ i: 0, open: true, waitS: 200 },
					{ i: 1, open: true, waitS: 60 }
				]
			})
		);
		expect(md).toContain('some lift waits were estimated from webcams');
		expect(md).toContain('| Lift | Open | Estimated queue | Link |');
		expect(md).toContain('| Gondola | yes | about 3 min |');
		expect(md).toContain('| Chair | yes | under 2 min |');
		expect(md).not.toContain('people were counted in whole webcam pictures');
		expect(md).not.toContain('## Webcam counts');
	});

	test('escapes camera names that would break the table or inject markdown', () => {
		const md = report(
			body({ cameras: [{ name: 'Bad | [x](https://evil.example) <b>', people: 3 }] })
		);
		expect(md).toContain('## Webcam counts');
		expect(md).not.toContain('[x](https://evil.example)');
		expect(md).toContain('Bad \\| \\[x\\](https://evil.example) \\<b>');
	});

	test('marks unknown picture times only when some picture time is known', () => {
		const known = report(
			body({
				cameras: [
					{ name: 'A', people: 1, frame: '09:15' },
					{ name: 'B', people: 2 }
				]
			})
		);
		expect(known).toContain('| Webcam | People in view | Picture time |');
		expect(known).toContain('| B | 2 | unknown |');
		const none = report(body({ cameras: [{ name: 'A', people: 1 }] }));
		expect(none).toContain('| Webcam | People in view |');
		expect(none).not.toContain('Picture time');
		expect(none).not.toContain('unknown');
	});
});

describe('now page AI prompt', () => {
	// The now page passes !!input.cameras?.length as hasCounts.
	const hasCounts = (b: Record<string, unknown>) => !!parseSnapshot(b, data).cameras?.length;

	test('mentions webcam counts only when the snapshot has them', () => {
		const counted = body({ cameras: [{ name: 'Giggijoch', people: 43 }] });
		const locales: [typeof en.aiPrompt, string][] = [
			[en.aiPrompt, ', and people counted on webcams'],
			[de.aiPrompt, ' sowie auf Webcams gezählte Personen'],
			[fr.aiPrompt, ', et les personnes comptées sur les webcams']
		];
		for (const [aiPrompt, counts] of locales) {
			const withCounts = aiPrompt(
				'Testival',
				'https://openski.org/testival/now',
				'',
				hasCounts(counted)
			);
			expect(withCounts).toContain(counts);
			for (const b of [body(), body({ cameras: [] })]) {
				const without = aiPrompt('Testival', 'https://openski.org/testival/now', '', hasCounts(b));
				expect(without).not.toContain(counts);
				expect(without).not.toMatch(/webcam/i);
			}
		}
	});
});
