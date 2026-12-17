import { expect, test } from 'bun:test';
import type { CatalogResort } from './catalog.ts';
import {
	catalogVertical,
	colourKm,
	countryTotals,
	FILTER_COLOURS,
	filterCatalog,
	hasFilter,
	pisteBreakdown,
	sortCatalog
} from './catalog-view.ts';

function resort(over: Partial<CatalogResort> & { id: string; name: string }): CatalogResort {
	return {
		country: 'AT',
		center: [0, 0],
		bbox: [0, 0, 0, 0],
		ele: [1000, 2000],
		lifts: 10,
		km: 10,
		built: true,
		osk: 'x',
		...over
	};
}

const soelden = resort({
	id: 'soelden',
	name: 'Sölden',
	km: 143,
	lifts: 30,
	ele: [1350, 3340],
	pisteKm: { easy: 60, intermediate: 60, advanced: 20, expert: 3 }
});
const stAnton = resort({
	id: 'st-anton',
	name: 'St. Anton',
	country: 'AT',
	km: 300,
	lifts: 90,
	ele: [1300, 2811],
	pisteKm: { novice: 20, easy: 100, intermediate: 150, advanced: 30 }
});
const vail = resort({
	id: 'vail',
	name: 'Vail',
	country: 'US',
	km: 234,
	lifts: 31,
	ele: [2475, 3527],
	pisteKm: { novice: 40, easy: 90, intermediate: 60, advanced: 44 }
});
const catalogue = [soelden, stAnton, vail];

test('expert runs count as advanced', () => {
	expect(colourKm(soelden, 'advanced')).toBe(23);
	expect(colourKm(soelden, 'novice')).toBe(0);
	expect(colourKm(resort({ id: 'x', name: 'X' }), 'easy')).toBe(0);
});

test('the vertical is the top minus the bottom', () => {
	expect(catalogVertical(soelden)).toBe(1990);
});

test('the breakdown drops colours a resort has no runs in', () => {
	expect(pisteBreakdown(soelden).map((slice) => slice.key)).toEqual([
		'easy',
		'intermediate',
		'advanced'
	]);
});

test('filters combine country and colours with any-of', () => {
	expect(filterCatalog(catalogue, { colours: [] }).length).toBe(3);
	expect(hasFilter({ colours: [] })).toBe(false);
	expect(filterCatalog(catalogue, { country: 'AT', colours: [] }).map((r) => r.id)).toEqual([
		'soelden',
		'st-anton'
	]);
	expect(filterCatalog(catalogue, { colours: ['novice'] }).map((r) => r.id)).toEqual([
		'st-anton',
		'vail'
	]);
	expect(filterCatalog(catalogue, { country: 'US', colours: ['novice'] }).map((r) => r.id)).toEqual(
		['vail']
	);
	expect(filterCatalog(catalogue, { country: 'US', colours: FILTER_COLOURS.slice(1) })).toEqual([
		vail
	]);
});

test('sorting puts the biggest first and breaks ties by name', () => {
	expect(sortCatalog(catalogue, 'size').map((r) => r.id)).toEqual(['st-anton', 'vail', 'soelden']);
	expect(sortCatalog(catalogue, 'vertical').map((r) => r.id)).toEqual([
		'soelden',
		'st-anton',
		'vail'
	]);
	expect(sortCatalog(catalogue, 'lifts').map((r) => r.id)).toEqual(['st-anton', 'vail', 'soelden']);
	expect(sortCatalog(catalogue, 'name').map((r) => r.id)).toEqual(['soelden', 'st-anton', 'vail']);
	const tie = [
		resort({ id: 'b', name: 'Beta', km: 10 }),
		resort({ id: 'a', name: 'Alpha', km: 10 })
	];
	expect(sortCatalog(tie, 'size').map((r) => r.id)).toEqual(['a', 'b']);
});

test('countries come out with the most piste first', () => {
	expect(countryTotals(catalogue)).toEqual([
		{ country: 'AT', count: 2, km: 443 },
		{ country: 'US', count: 1, km: 234 }
	]);
});
