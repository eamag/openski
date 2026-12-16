import { resortDisplayName } from '#lib/page-titles.ts';
import type { CatalogResort } from '#lib/resort/catalog.ts';
import type { Difficulty } from '#lib/resort/types.ts';
import { FEEDS } from '#lib/status/feeds.ts';

export { resortDisplayName };

export function countryName(code: string): string {
	try {
		return new Intl.DisplayNames(['en'], { type: 'region' }).of(code.toUpperCase()) ?? code;
	} catch {
		return code;
	}
}

export const escapeHtml = (text: string): string =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const kmText = (value: number): string => `${Number(value.toFixed(1))}`;

const DIFFICULTY_ORDER: Difficulty[] = [
	'novice',
	'easy',
	'intermediate',
	'advanced',
	'expert',
	'freeride',
	'unknown'
];

/**
 * Facts block served in the first HTML of a resort's /about and /now pages.
 * Only claims a live feature the resort actually has: a feed in FEEDS, or
 * countable webcams (`countableWebcams`), whose pictures are counted for
 * people in the app. Plain webcam page links (`webcams`) make no such claim.
 */
export function resortSummaryHtml(resort: CatalogResort, page: string): string | undefined {
	if (page !== 'about' && page !== 'now') return undefined;
	const name = resortDisplayName(resort.name);
	const [lowest, highest] = resort.ele;
	const lines = [
		`<h1>${escapeHtml(name)}</h1>`,
		`<p>${escapeHtml(countryName(resort.country))} · ${lowest}–${highest} m · ${kmText(resort.km)} km of pistes · ${resort.lifts} lifts</p>`
	];
	if (page === 'about') {
		const entries = DIFFICULTY_ORDER.flatMap((key) => {
			const value = resort.pisteKm?.[key];
			return value && value > 0 ? [`${key} ${kmText(value)} km`] : [];
		});
		if (entries.length) {
			lines.push(`<p>Piste kilometres by difficulty: ${entries.join(', ')}.</p>`);
		}
	} else {
		lines.push(`<p>Hour-by-hour snow forecast for ${lowest}–${highest} m.</p>`);
		if (FEEDS[resort.id]) {
			lines.push('<p>Live lift status is shown in the app when the resort publishes a report.</p>');
		} else {
			lines.push(
				`<p>No live lift report for this resort.${
					resort.web
						? ` See <a href="${escapeHtml(resort.web)}">the official resort website</a> for current lift operations.`
						: ''
				}</p>`
			);
		}
		if (resort.countableWebcams) {
			lines.push('<p>People counted on webcams are shown in the app.</p>');
		}
	}
	lines.push(
		`<p><a href="/${escapeHtml(resort.id)}">Piste map</a> · <a href="/${escapeHtml(resort.id)}/route">Plan a route</a> · <a href="/resorts">All ski areas</a></p>`
	);
	return lines.join('');
}
