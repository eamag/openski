import type { LiftKind, ResortStatus, StatusGap } from './intermaps.ts';

export const skiamadeUrl = (path: string) => `https://www.skiamade.com/en/ski-areas/${path}`;

const PAGES = {
	flachau: '12-peaks-ski-region/flachau/facilities',
	wagrain: '12-peaks-ski-region/wagrain/facilities',
	stJohann: '12-peaks-ski-region/stjohann/facilities',
	zauchensee: '12-peaks-ski-region/zauchensee-flachauwinkl/facilities',
	flachauwinkl: '12-peaks-ski-region/flachauwinkl-kleinarl/facilities',
	radstadt: '12-peaks-ski-region/radstadt-altenmarkt/facilities',
	eben: '12-peaks-ski-region/eben/facilities',
	filzmoos: '12-peaks-ski-region/filzmoos/facilities',
	planai: 'schladming-dachstein/planai/facilities',
	hochwurzen: 'schladming-dachstein/hochwurzen/facilities',
	hauserKaibling: 'schladming-dachstein/hauser-kaibling/facilities',
	reiteralm: 'schladming-dachstein/reiteralm/facilities',
	fageralm: 'schladming-dachstein/fageralm/facilities',
	galsterberg: 'schladming-dachstein/galsterberg/facilities',
	ramsau: 'schladming-dachstein/ramsau/facilities',
	dachsteinGletscher: 'schladming-dachstein/dachstein-gletscher/facilities',
	schlossalm: 'gastein/schlossalm/facilities-schlossalm',
	stubnerkogel: 'gastein/schlossalm/facilities-stubnerkogel',
	angertal: 'gastein/schlossalm/facilities-angertal',
	sportgastein: 'gastein/sportgastein/facilities',
	dorfgastein: 'gastein/dorfgastein/facilities',
	mariaAlm: 'hochkoenig/maria-alm/facilities',
	dienten: 'hochkoenig/dienten/facilities',
	muehlbach: 'hochkoenig/muehlbach/facilities',
	grossarl: 'grossarltal/grossarl/facilities'
} as const;

type Page = keyof typeof PAGES;

export const SKIAMADE_PAGES: string[] = Object.values(PAGES).map(skiamadeUrl);
export const skiamadeUrls = (...pages: Page[]): string[] => pages.map((p) => skiamadeUrl(PAGES[p]));

/** Area slug: the suffix of `facilities-stubnerkogel`, otherwise the segment before `facilities`. */
export function skiamadeAreaFromUrl(url: string): string {
	const parts = new URL(url).pathname.split('/').filter(Boolean);
	const facilitiesIdx = parts.findIndex((p) => p === 'facilities' || p.startsWith('facilities-'));
	if (facilitiesIdx < 0) return parts[parts.length - 1] ?? 'unknown';
	const part = parts[facilitiesIdx] ?? '';
	if (part.startsWith('facilities-')) return part.slice('facilities-'.length);
	return parts[facilitiesIdx - 1] ?? 'unknown';
}

function decode(s: string): string {
	return s
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
		.replace(/&([a-zA-Z])(?:acute|grave|circ|uml|tilde|cedil|ring);/g, '$1')
		.trim();
}

function liftKind(row: string): LiftKind {
	const icon = row.match(/icon-([a-z0-9-]+)/)?.[1] ?? '';
	if (/cablecar|gondola|funitel/.test(icon)) return 'gondola';
	if (/chair/.test(icon)) return 'chair';
	if (/t-bar|ski-lift|teller|drag|tow|magic/.test(icon)) return 'drag';
	return 'other';
}

function parseSkiamadeLifts(html: string): ResortStatus['lifts'] {
	const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/g) ?? [];
	const lifts: ResortStatus['lifts'] = [];
	const seen = new Set<string>();
	for (const row of rows) {
		const name = decode(row.match(/live-infos-table__name"[^>]*>\s*([^<]+?)\s*</)?.[1] ?? '');
		const state = row.match(/#state-([\w-]+)/)?.[1];
		if (
			!name ||
			(state !== 'open' && state !== 'opened' && state !== 'closed' && state !== 'preparation')
		)
			continue;
		const open = state === 'open' || state === 'opened';
		// Repeated markup is common. Keep opposing reports for the matcher.
		const key = `${name}/${open}`;
		if (seen.has(key)) continue;
		seen.add(key);
		lifts.push({ name, kind: liftKind(row), open });
	}
	return lifts;
}

export function parseSkiamade(html: string): ResortStatus {
	const lifts = parseSkiamadeLifts(html);
	if (!lifts.length) throw new Error('unexpected status format');
	return { at: new Date().toISOString(), lifts, pistes: [] };
}

export type SkiamadePageInput =
	{ area: string; html: string } | { area: string; reason: 'unavailable' };

export function parseSkiamadePages(inputs: SkiamadePageInput[]): ResortStatus {
	const gaps: StatusGap[] = [];
	// Keep each area's reports so the matcher can withhold conflicting states.
	const lifts: ResortStatus['lifts'] = [];
	for (const input of inputs) {
		if ('reason' in input) {
			gaps.push({ area: input.area, reason: input.reason });
			continue;
		}
		const pageLifts = parseSkiamadeLifts(input.html);
		if (!pageLifts.length) {
			gaps.push({ area: input.area, reason: 'unreadable' });
			continue;
		}
		lifts.push(...pageLifts);
	}
	if (!lifts.length) throw new Error('unexpected status format');
	return {
		at: new Date().toISOString(),
		lifts,
		pistes: [],
		...(gaps.length ? { gaps } : {})
	};
}
