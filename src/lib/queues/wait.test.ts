import { describe, expect, test } from 'bun:test';
import type { Lift } from '../resort/types.ts';
import { queueLevel, throughput, waitSeconds } from './wait.ts';

function lift(type: Lift['type'], extra: Partial<Lift> = {}): Lift {
	return {
		id: 'l1',
		name: 'Lift',
		type,
		duration: 200,
		length: 400,
		bottom: 0,
		top: 1,
		stations: [],
		coords: [],
		...extra
	};
}

describe('waitSeconds', () => {
	test('zero people means no wait', () => {
		expect(waitSeconds(lift('chair_lift'), 0)).toBe(0);
	});

	test('uses stated capacity when present', () => {
		// 90 people in a packed crowd counts as 126 after the occlusion factor.
		expect(waitSeconds(lift('chair_lift', { capacity: 1800 }), 90)).toBe(252);
	});

	test('chairlift throughput scales with seats and is capped', () => {
		expect(throughput(lift('chair_lift', { occupancy: 4 }))).toBe(1600);
		expect(throughput(lift('chair_lift', { occupancy: 12 }))).toBe(3200);
	});

	test('gondola and cable car throughput', () => {
		expect(throughput(lift('gondola', { occupancy: 8 }))).toBe(2560);
		expect(throughput(lift('cable_car'))).toBe(900);
		expect(throughput(lift('drag_lift'))).toBe(1000);
	});

	test('packed crowds are inflated for occlusion', () => {
		const small = waitSeconds(lift('chair_lift', { capacity: 3600 }), 12);
		const packed = waitSeconds(lift('chair_lift', { capacity: 3600 }), 13);
		expect(packed).toBeGreaterThan(small * 1.4);
	});
});

describe('queueLevel', () => {
	test('thresholds', () => {
		expect(queueLevel(0)).toBe('none');
		expect(queueLevel(4)).toBe('none');
		expect(queueLevel(5)).toBe('short');
		expect(queueLevel(15)).toBe('short');
		expect(queueLevel(16)).toBe('queue');
		expect(queueLevel(40)).toBe('queue');
		expect(queueLevel(41)).toBe('long');
	});
});
