import { describe, expect, test } from 'bun:test';
import { windowStarts } from './detect.ts';

const WINDOW = 640;
const STEP = Math.floor(WINDOW * (1 - 0.2));

function legacyWindowStarts(length: number): number[] {
	const starts: number[] = [];
	let offset = 0;
	while (offset + WINDOW <= length) {
		starts.push(offset);
		offset += STEP;
	}
	if (starts.length === 0 || starts[starts.length - 1] + WINDOW < length) {
		starts.push(Math.max(0, length - WINDOW));
	}
	return Array.from(new Set(starts)).sort((a, b) => a - b);
}

describe('windowStarts', () => {
	test('matches legacy window starts for every dimension up to 16,384', () => {
		for (let length = 1; length <= 16384; length++) {
			expect(windowStarts(length, WINDOW, STEP)).toEqual(legacyWindowStarts(length));
		}
	});
});
