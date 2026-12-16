import { describe, expect, test } from 'bun:test';
import { resortHeading, resortTitle } from '#lib/page-titles.ts';
import type { CatalogResort } from '#lib/resort/catalog.ts';
import { resortDisplayName, resortSummaryHtml } from './resort-summary.ts';

function resort(patch: Partial<CatalogResort> = {}): CatalogResort {
	return {
		id: 'laax',
		name: 'Laax',
		country: 'CH',
		center: [9.26, 46.8],
		bbox: [9.1, 46.7, 9.4, 46.9],
		ele: [1082, 2974],
		lifts: 37,
		km: 152.2,
		pisteKm: { easy: 57.4, intermediate: 53.1, advanced: 11.9 },
		built: true,
		web: 'https://www.laax.com/',
		osk: 'laax.osm',
		...patch
	};
}

describe('resortDisplayName', () => {
	test('strips a trailing Wikidata id', () => {
		expect(resortDisplayName('Ski Santa Fe, Santa Fe, Q38555')).toBe('Ski Santa Fe, Santa Fe');
		expect(resortDisplayName('Laax')).toBe('Laax');
		expect(resortDisplayName('Qanat Bakîch, Qanat Bakish')).toBe('Qanat Bakîch, Qanat Bakish');
	});
});

describe('resortSummaryHtml', () => {
	test('about page has facts, piste kilometres and planner links', () => {
		const html = resortSummaryHtml(
			resort({ id: 'ski-santa-fe', name: 'Ski Santa Fe, Santa Fe, Q38555', country: 'US' }),
			'about'
		);
		expect(html).toContain('<h1>Ski Santa Fe, Santa Fe</h1>');
		expect(html).toContain('United States');
		expect(html).toContain('easy 57.4 km');
		expect(html).toContain('href="/ski-santa-fe/route"');
		expect(html).not.toContain('Q38555');
	});

	test('now page without a feed says no live report, links the official site, and claims people counting', () => {
		// deer-valley-resort is not in FEEDS but has countable webcams in the catalogue.
		const html = resortSummaryHtml(
			resort({
				id: 'deer-valley-resort',
				web: 'https://www.deervalley.com/',
				webcams: 11,
				countableWebcams: true
			}),
			'now'
		);
		expect(html).toContain('Hour-by-hour snow forecast for 1082–2974 m.');
		expect(html).toContain('No live lift report for this resort.');
		expect(html).toContain('href="https://www.deervalley.com/"');
		expect(html).toContain('People counted on webcams are shown in the app.');
		// The catalogue's webcam count includes cameras whose provider has removed them,
		// so the summary does not claim a camera count.
		expect(html).not.toContain('cameras on the map');
		expect(html).not.toContain('Live lift status is shown');
		expect(html).not.toContain('Lift queues counted');
	});

	test('now page with a feed claims live status only', () => {
		const html = resortSummaryHtml(
			resort({ id: 'ski-amade', webcams: 54, countableWebcams: true, web: undefined }),
			'now'
		);
		expect(html).toContain('Live lift status is shown');
		expect(html).toContain('People counted on webcams are shown in the app.');
		expect(html).not.toContain('Lift queues counted');
		expect(html).not.toContain('No live lift report');
		expect(html).not.toContain('cameras on the map');
	});

	test('now page with no map webcams makes no people-count claim', () => {
		const html = resortSummaryHtml(resort({ id: 'queue-cam-resort' }), 'now');
		expect(html).toContain('No live lift report for this resort.');
		expect(html).not.toContain('People counted on webcams');
	});

	test('now page with only plain webcam page links makes no people-count claim', () => {
		// Plain page links are shown on the map but cannot be counted, so the
		// raw webcam count alone must not produce a people-counting claim.
		for (const countableWebcams of [undefined, false] as const) {
			const html = resortSummaryHtml(
				resort({ id: 'plain-links-resort', webcams: 9, countableWebcams }),
				'now'
			);
			expect(html).toContain('Hour-by-hour snow forecast for 1082–2974 m.');
			expect(html).not.toContain('People counted on webcams');
			// The plain links to the map and route planner are still served.
			expect(html).toContain('href="/plain-links-resort"');
			expect(html).toContain('href="/plain-links-resort/route"');
			expect(html).toContain('href="/resorts"');
		}
	});

	test('other pages have no summary block', () => {
		expect(resortSummaryHtml(resort(), '')).toBeUndefined();
		expect(resortSummaryHtml(resort(), 'route')).toBeUndefined();
	});
});

describe('resort titles', () => {
	test('strip a trailing Wikidata id shared with the client', () => {
		const titled = { name: 'Ski Santa Fe, Santa Fe, Q38555' };
		expect(resortHeading(titled, '')).toBe('Ski Santa Fe, Santa Fe piste map and snow conditions');
		expect(resortTitle(titled, 'about')).toBe(
			'Ski Santa Fe, Santa Fe ski area: pistes, lifts and piste maps · openski.org'
		);
		expect(resortHeading(titled, 'unknown-page')).toBe('Ski Santa Fe, Santa Fe');
	});

	test('claim people counted on webcams only when countable', () => {
		expect(resortTitle({ name: 'Laax', countableWebcams: true }, '')).toContain(
			'people counted on webcams'
		);
		expect(resortTitle({ name: 'Laax', countableWebcams: true }, 'now')).toContain(
			'people counted on webcams today'
		);
		for (const countableWebcams of [undefined, false] as const) {
			expect(resortTitle({ name: 'Laax', countableWebcams }, '')).not.toContain(
				'people counted on webcams'
			);
			expect(resortTitle({ name: 'Laax', countableWebcams }, 'now')).not.toContain(
				'people counted on webcams'
			);
		}
	});
});
