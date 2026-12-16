import { describe, expect, test } from 'bun:test';
import type { Lift } from '../resort/types.ts';
import type { ResortStatus } from './intermaps.ts';
import { matchStatus } from './match.ts';
import { parseSkiamadePages, skiamadeAreaFromUrl, skiamadeUrl } from './skiamade.ts';

function liftRow(name: string, state: string, icon = 'icon-chair'): string {
	return `<tr><td class="live-infos-table__name">${name}</td><td>#state-${state}</td><td class="${icon}"></td></tr>`;
}

function pageHtml(...rows: string[]): string {
	return `<table>${rows.join('')}</table>`;
}

function resortLift(id: string, name: string, type: Lift['type']): Lift {
	return {
		id,
		name,
		type,
		duration: 200,
		length: 400,
		bottom: 0,
		top: 200,
		stations: [],
		coords: []
	};
}

describe('skiamadeAreaFromUrl', () => {
	test('uses segment before facilities', () => {
		expect(skiamadeAreaFromUrl(skiamadeUrl('hochkoenig/dienten/facilities'))).toBe('dienten');
		expect(skiamadeAreaFromUrl(skiamadeUrl('schladming-dachstein/galsterberg/facilities'))).toBe(
			'galsterberg'
		);
		expect(skiamadeAreaFromUrl(skiamadeUrl('gastein/schlossalm/facilities-stubnerkogel'))).toBe(
			'stubnerkogel'
		);
		expect(skiamadeAreaFromUrl(skiamadeUrl('gastein/schlossalm/facilities-angertal'))).toBe(
			'angertal'
		);
		expect(skiamadeAreaFromUrl(skiamadeUrl('gastein/schlossalm/facilities-schlossalm'))).toBe(
			'schlossalm'
		);
	});
});

describe('parseSkiamadePages', () => {
	test('valid page plus unreadable page returns lifts and gap', () => {
		const result = parseSkiamadePages([
			{ area: 'wagrain', html: pageHtml(liftRow('Griessenkogel', 'opened')) },
			{ area: 'dienten', html: '<html>no lifts here</html>' }
		]);
		expect(result.lifts).toEqual([{ name: 'Griessenkogel', kind: 'chair', open: true }]);
		expect(result.gaps).toEqual([{ area: 'dienten', reason: 'unreadable' }]);
	});

	test('unavailable fetch plus valid page returns lifts', () => {
		const result = parseSkiamadePages([
			{ area: 'galsterberg', reason: 'unavailable' },
			{ area: 'wagrain', html: pageHtml(liftRow('Griessenkogel', 'closed')) }
		]);
		expect(result.lifts).toHaveLength(1);
		expect(result.gaps).toEqual([{ area: 'galsterberg', reason: 'unavailable' }]);
	});

	test('all pages failed or unreadable throws', () => {
		expect(() =>
			parseSkiamadePages([
				{ area: 'a', reason: 'unavailable' },
				{ area: 'b', html: '<p>empty</p>' }
			])
		).toThrow('unexpected status format');
		expect(() => parseSkiamadePages([{ area: 'only', html: '<p>no table rows</p>' }])).toThrow(
			'unexpected status format'
		);
	});

	test('duplicate lift names from distinct areas stay distinct', () => {
		const result = parseSkiamadePages([
			{ area: 'first', html: pageHtml(liftRow('Shared Lift', 'opened')) },
			{ area: 'second', html: pageHtml(liftRow('Shared Lift', 'closed')) }
		]);
		expect(result.lifts).toEqual([
			{ name: 'Shared Lift', kind: 'chair', open: true },
			{ name: 'Shared Lift', kind: 'chair', open: false }
		]);
		expect(result.gaps).toBeUndefined();
	});

	test('conflicting rows on one page stay unknown', () => {
		const result = parseSkiamadePages([
			{
				area: 'planai',
				html: pageHtml(liftRow('Planai 1', 'opened'), liftRow('Planai 1', 'closed'))
			}
		]);
		expect(matchStatus([resortLift('p1', 'Planai 1', 'chair_lift')], [], result).lifts).toEqual([
			null
		]);
	});

	test('single area with only failed page throws', () => {
		expect(() => parseSkiamadePages([{ area: 'sportgastein', reason: 'unavailable' }])).toThrow(
			'unexpected status format'
		);
	});
});

describe('parseSkiamadePages lift states', () => {
	test('reads the open, closed and preparation states the site publishes', () => {
		const result = parseSkiamadePages([
			{
				area: 'planai',
				html: pageHtml(
					liftRow('Planai 1', 'opened'),
					liftRow('Planai 2', 'closed'),
					liftRow('Planai 3', 'preparation')
				)
			}
		]);
		expect(result.lifts).toEqual([
			{ name: 'Planai 1', kind: 'chair', open: true },
			{ name: 'Planai 2', kind: 'chair', open: false },
			{ name: 'Planai 3', kind: 'chair', open: false }
		]);
	});

	test('skips unrecognized states instead of reporting them closed', () => {
		const result = parseSkiamadePages([
			{
				area: 'planai',
				html: pageHtml(
					liftRow('Planai 1', 'opened'),
					liftRow('Planai 2', 'unknown'),
					liftRow('Planai 3', 'open-soon')
				)
			}
		]);
		expect(result.lifts).toEqual([{ name: 'Planai 1', kind: 'chair', open: true }]);
	});
});

describe('skiamade statuses through the real matcher', () => {
	const matchLifts = (status: ResortStatus, lifts: Lift[]) => matchStatus(lifts, [], status).lifts;

	test('conflicting same-name reports from distinct areas stay unknown', () => {
		const status = parseSkiamadePages([
			{ area: 'wagrain', html: pageHtml(liftRow('Übungslift', 'opened', 'icon-t-bar')) },
			{ area: 'flachau', html: pageHtml(liftRow('Übungslift', 'closed', 'icon-t-bar')) }
		]);
		const mine = [
			resortLift('p1', 'Übungslift', 'platter'),
			resortLift('p2', 'Übungslift', 'platter')
		];
		expect(matchLifts(status, mine)).toEqual([null, null]);
	});

	test('agreeing same-name reports from distinct areas apply to both lifts', () => {
		const status = parseSkiamadePages([
			{ area: 'wagrain', html: pageHtml(liftRow('Übungslift', 'opened', 'icon-t-bar')) },
			{ area: 'flachau', html: pageHtml(liftRow('Übungslift', 'opened', 'icon-t-bar')) }
		]);
		const mine = [
			resortLift('p1', 'Übungslift', 'platter'),
			resortLift('p2', 'Übungslift', 'platter')
		];
		expect(matchLifts(status, mine)).toEqual([true, true]);
	});

	test('a lift with an unrecognized feed state stays unknown, not closed', () => {
		const status = parseSkiamadePages([
			{
				area: 'planai',
				html: pageHtml(
					liftRow('Planai 1', 'opened'),
					liftRow('Planai 2', 'unknown'),
					liftRow('Planai 3', 'open-soon')
				)
			}
		]);
		const mine = [
			resortLift('p1', 'Planai 1', 'chair_lift'),
			resortLift('p2', 'Planai 2', 'chair_lift')
		];
		expect(matchLifts(status, mine)).toEqual([true, null]);
	});

	test('a missing area cannot inherit the status of a different lift with the same name', () => {
		const status = parseSkiamadePages([
			{
				area: 'wagrain',
				html: pageHtml(liftRow('Übungslift', 'open'), liftRow('Flying Mozart', 'closed'))
			},
			{ area: 'flachau', reason: 'unavailable' }
		]);
		expect(
			matchLifts(status, [
				resortLift('p1', 'Übungslift', 'chair_lift'),
				resortLift('p2', 'Übungslift', 'chair_lift'),
				resortLift('p3', 'Flying Mozart', 'chair_lift')
			])
		).toEqual([null, null, false]);
	});

	test('a single report still applies to same-name lifts when nothing conflicts', () => {
		const status = parseSkiamadePages([
			{ area: 'wagrain', html: pageHtml(liftRow('Übungslift', 'closed', 'icon-t-bar')) }
		]);
		const mine = [
			resortLift('p1', 'Übungslift', 'platter'),
			resortLift('p2', 'Übungslift', 'platter')
		];
		expect(matchLifts(status, mine)).toEqual([false, false]);
	});
});
