import { t } from './i18n/index.ts';

export const SITE_NAME = 'openski.org';

export const homeTitle = () => t.titles.home;
export const resortsTitle = () => `${t.titles.resorts} · ${SITE_NAME}`;
export const compareTitle = () => `${t.titles.compare} · ${SITE_NAME}`;

/** Display name without a trailing Wikidata id such as ", Q38555". Shared by client titles and server metadata. */
export function resortDisplayName(name: string): string {
	return name.replace(/,\s*Q\d+\s*$/, '').trim();
}

export interface TitledResort {
	name: string;
	/** True when the catalogue has picture URLs the app can count people on; a raw webcam count is not enough. */
	countableWebcams?: boolean;
}

const RESORT_PAGE_TITLES: Record<string, (resort: TitledResort) => string> = {
	'': ({ name, countableWebcams }) => t.titles.resortMap(name, !!countableWebcams),
	now: ({ name, countableWebcams }) => t.titles.resortNow(name, !!countableWebcams),
	route: ({ name }) => t.titles.resortRoute(name),
	about: ({ name }) => t.titles.resortAbout(name),
	track: ({ name }) => t.titles.resortTrack(name),
	progress: ({ name }) => t.titles.resortProgress(name),
	edit: ({ name }) => t.titles.resortEdit(name),
	questions: ({ name }) => t.titles.resortQuestions(name)
};

export function resortHeading(resort: TitledResort, page: string): string {
	const titled = { ...resort, name: resortDisplayName(resort.name) };
	return RESORT_PAGE_TITLES[page]?.(titled) ?? titled.name;
}

export function resortTitle(resort: TitledResort, page: string): string {
	return `${resortHeading(resort, page)} · ${SITE_NAME}`;
}

export function resortPageFromRouteId(routeId: string | null): string {
	return routeId?.split('/[resort]/')[1] ?? '';
}
