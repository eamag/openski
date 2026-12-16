import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'bun:test';
import { createRouteTracker } from './analytics.ts';
import { Resort } from '#lib/resort/model.ts';
import { nodesOverlap, placeKey, placeNodes, type Place } from '#lib/resort/places.ts';
import type { ResortData } from '#lib/resort/types.ts';

function recordAttempts() {
	const events: {
		event: string;
		resort: string;
		detail?: string;
		v1?: number;
		v2?: number;
		v3?: number;
	}[] = [];
	const track = createRouteTracker((event, fields) => events.push({ event, ...fields }));
	return { track, events, names: () => events.map((e) => e.event) };
}

const a = {
	resort: 'soelden',
	key: 'a',
	fromKind: 'me',
	toKind: 'piste',
	maxDifficulty: 'advanced'
};
const b = { ...a, key: 'b' };
const success = { time: 604.4, length: 4120.6, steps: [{}, {}, {}] };

describe('planner analytics', () => {
	test('a rerender or a later change in route time is silent', () => {
		const { track, names } = recordAttempts();
		track(a, success);
		track(a, { ...success, time: 720 });
		expect(names()).toEqual(['route_started', 'route_calculated']);
	});
	test('A success, B failure, A success each produce a start and an outcome', () => {
		const { track, names } = recordAttempts();
		track(a, success);
		track(b, null);
		track(a, success);
		expect(names()).toEqual([
			'route_started',
			'route_calculated',
			'route_started',
			'route_failed',
			'route_started',
			'route_calculated'
		]);
	});
	test('a status refresh cannot replace a failure with a success', () => {
		const { track, names } = recordAttempts();
		track(a, null);
		track(a, success);
		expect(names()).toEqual(['route_started', 'route_failed']);
	});
	test('a status refresh cannot replace a success with a failure', () => {
		const { track, names } = recordAttempts();
		track(a, success);
		track(a, null);
		expect(names()).toEqual(['route_started', 'route_calculated']);
	});
	test('clearing permits a repeat of the same route', () => {
		const { track, names } = recordAttempts();
		track(a, success);
		track(null, null);
		track(a, success);
		expect(names()).toEqual([
			'route_started',
			'route_calculated',
			'route_started',
			'route_calculated'
		]);
	});
	test('an incomplete attempt emits nothing even with a previous result', () => {
		const { track, events } = recordAttempts();
		track(null, success);
		track({ ...a, key: '' }, null);
		expect(events).toEqual([]);
	});
	test('a difficulty change starts a new attempt with the new preference', () => {
		const { track, events } = recordAttempts();
		track(a, success);
		track({ ...a, key: 'a:easy', maxDifficulty: 'easy' }, null);
		expect(events[2]).toEqual({
			event: 'route_started',
			resort: a.resort,
			detail: 'me->piste|easy'
		});
		expect(events[3].event).toBe('route_failed');
	});
	test('failed route includes a reason', () => {
		const { track, events } = recordAttempts();
		track(a, null);
		expect(events[1]).toEqual({ event: 'route_failed', resort: 'soelden', detail: 'no_route' });
	});
	test('calculated route retains the start details and metrics', () => {
		const { track, events } = recordAttempts();
		track(a, success);
		const common = { resort: 'soelden', detail: 'me->piste|advanced' };
		expect(events).toEqual([
			{ event: 'route_started', ...common },
			{ event: 'route_calculated', ...common, v1: 604, v2: 4121, v3: 3 }
		]);
	});
});

describe('nodesOverlap', () => {
	test('shared node counts as overlap', () => {
		expect(nodesOverlap([290], [0, 290, 356])).toBe(true);
	});

	test('disjoint node sets do not overlap', () => {
		expect(nodesOverlap([1, 2], [3, 4])).toBe(false);
	});

	test('unresolved endpoints never overlap', () => {
		expect(nodesOverlap([], [1])).toBe(false);
		expect(nodesOverlap([1], [])).toBe(false);
		expect(nodesOverlap([], [])).toBe(false);
	});
});

describe('planner overlap regression (Sölden)', () => {
	test('Hainbachkar top station and piste 13 share a node but not a place key', () => {
		const data = JSON.parse(
			readFileSync(`${import.meta.dir}/../../static/data/soelden.json`, 'utf8')
		) as ResortData;
		const resort = new Resort(data);

		const lift = resort.data.lifts.findIndex((l) => l.name.includes('Hainbachkar'));
		expect(lift).toBeGreaterThanOrEqual(0);
		const piste = resort.data.pistes.findIndex((p) => p.ref === '13');
		expect(piste).toBeGreaterThanOrEqual(0);

		const from: Place = {
			kind: 'station',
			lift,
			station: resort.data.lifts[lift].stations.length - 1
		};
		const to: Place = { kind: 'piste', index: piste };
		const fromNodes = placeNodes(resort, from, 'from');
		const toNodes = placeNodes(resort, to, 'to');

		// Different place keys, yet the same graph node: the search is skipped, so this
		// must never be recorded as a started or failed attempt.
		expect(placeKey(from)).not.toBe(placeKey(to));
		expect(nodesOverlap(fromNodes, toNodes)).toBe(true);
	});
});
