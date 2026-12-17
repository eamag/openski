import type { CatalogResort } from './catalog.ts';
import { getCatalogPisteColours } from './difficulty.ts';

/** The colours the catalogue counts; expert runs fold into advanced, as they do in the resort stats. */
export type CatalogColour = ReturnType<typeof getCatalogPisteColours>[number]['key'];

/** The colours the filter offers: the four signs a skier looks for. */
export const FILTER_COLOURS = ['novice', 'easy', 'intermediate', 'advanced'] as const;
export type FilterColour = (typeof FILTER_COLOURS)[number];

export const catalogVertical = (resort: CatalogResort): number => resort.ele[1] - resort.ele[0];

/** Kilometres of piste in one colour, with expert runs counted as advanced. */
export function colourKm(resort: CatalogResort, colour: CatalogColour): number {
	const km = resort.pisteKm;
	if (!km) return 0;
	return colour === 'advanced' ? (km.advanced ?? 0) + (km.expert ?? 0) : (km[colour] ?? 0);
}

export interface ColourSlice {
	key: CatalogColour;
	label: string;
	color: string;
	km: number;
}

/** The colours a resort has runs in, ready for a bar or a list. */
export function pisteBreakdown(resort: CatalogResort, dark = false): ColourSlice[] {
	return getCatalogPisteColours(resort.country, dark)
		.map((colour) => ({ ...colour, km: colourKm(resort, colour.key) }))
		.filter((colour) => colour.km > 0);
}

export function breakdownTotal(slices: readonly ColourSlice[]): number {
	return slices.reduce((sum, slice) => sum + slice.km, 0);
}

export type CatalogSort = 'size' | 'vertical' | 'lifts' | 'name';

export const CATALOG_SORTS: readonly CatalogSort[] = ['size', 'vertical', 'lifts', 'name'];

export interface CatalogFilter {
	country?: string;
	/** Areas with at least one run in any of these colours. */
	colours: readonly CatalogColour[];
}

export const hasFilter = (filter: CatalogFilter): boolean =>
	!!filter.country || filter.colours.length > 0;

export function filterCatalog(
	resorts: readonly CatalogResort[],
	filter: CatalogFilter
): CatalogResort[] {
	if (!hasFilter(filter)) return [...resorts];
	return resorts.filter((resort) => {
		if (filter.country && resort.country !== filter.country) return false;
		if (!filter.colours.length) return true;
		return filter.colours.some((colour) => colourKm(resort, colour) > 0);
	});
}

const byName = (a: CatalogResort, b: CatalogResort) => a.name.localeCompare(b.name);

const SORT_VALUE: Record<Exclude<CatalogSort, 'name'>, (resort: CatalogResort) => number> = {
	size: (resort) => resort.km,
	vertical: catalogVertical,
	lifts: (resort) => resort.lifts
};

/** Largest, highest or busiest first; `name` alphabetically. Ties go alphabetically. */
export function sortCatalog(resorts: readonly CatalogResort[], sort: CatalogSort): CatalogResort[] {
	const sorted = [...resorts];
	if (sort === 'name') return sorted.sort(byName);
	const value = SORT_VALUE[sort];
	return sorted.sort((a, b) => value(b) - value(a) || byName(a, b));
}

export interface CountryTotal {
	country: string;
	count: number;
	km: number;
}

/** The countries in the catalogue, the most piste first, for the country filter. */
export function countryTotals(resorts: readonly CatalogResort[]): CountryTotal[] {
	const totals = new Map<string, CountryTotal>();
	for (const resort of resorts) {
		if (!resort.country) continue;
		const total = totals.get(resort.country) ?? { country: resort.country, count: 0, km: 0 };
		total.count++;
		total.km += resort.km;
		totals.set(resort.country, total);
	}
	return [...totals.values()].sort((a, b) => b.km - a.km);
}
