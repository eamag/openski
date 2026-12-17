import type { Messages } from '../en/index.ts';
import { formatUnit, plural } from '../intl.ts';

export const resorts: Messages['resorts'] = {
	tagline: 'Schneeverhältnisse & Personen auf Webcams',
	backToMap: 'Zurück zur Karte',
	searchPlaceholder: '4.000 Skigebiete nach Namen suchen…',
	searchAria: 'Skigebiete suchen',
	clearSearchAria: 'Suche löschen',
	loading: 'Skigebiete werden geladen…',
	loadError:
		'Die Liste der Skigebiete konnte nicht geladen werden. Verbindung prüfen und erneut versuchen.',
	searchResultsHeading: (count: string) => `Suchergebnisse (${count})`,
	noMatches: (query: string) => `Keine Skigebiete passend zu „${query}“ gefunden`,
	noMapYet: 'Noch keine Karte',
	lastOpened: 'Zuletzt geöffnet',
	openMap: 'Karte öffnen',
	allResortsHeading: (count: string) => `Alle Skigebietskarten (${count})`,
	filteredHeading: (count: string) => `Passende Skigebiete (${count})`,
	noFilterMatches: 'Kein Skigebiet passt zu diesen Filtern.',
	filters: 'Filter',
	sort: 'Sortieren',
	sortOption: {
		size: 'Größte zuerst',
		vertical: 'Meiste Höhendifferenz',
		lifts: 'Meiste Lifte',
		name: 'Name, A–Z'
	},
	country: 'Land',
	countryAll: 'Alle Länder',
	terrain: 'Pistenschwierigkeit',
	clearFilters: 'Filter zurücksetzen',
	compareCta: 'Zwei Skigebiete vergleichen',
	compareHint: 'Größe, Höhendifferenz und Pistenmix nebeneinander',
	compare: {
		title: 'Skigebiete vergleichen',
		back: 'Zurück zur Liste',
		hint: 'Zwei Skigebiete wählen und Größe, Höhendifferenz und Pistenmix nebeneinander sehen.',
		first: 'Erstes Skigebiet',
		second: 'Zweites Skigebiet',
		searchPlaceholder: '4.000 Skigebiete suchen…',
		clear: 'Entfernen',
		noMatches: (query: string) => `Kein Skigebiet passend zu „${query}“ gefunden`,
		pistes: 'Pisten',
		vertical: 'Höhendifferenz',
		highest: 'Höchster Punkt',
		lowest: 'Tiefster Punkt',
		lifts: 'Lifte'
	},
	showMoreResorts: (remaining: string) => `Mehr anzeigen (noch ${remaining})`,
	liftCount: (count: number) => plural(count, { one: '# Lift', other: '# Lifte' }),
	pistesKm: (km: number) => `${formatUnit(km, 'kilometer')} Pisten`,
	pisteKmByColourAria: (breakdown: string) => `Pistenlänge nach Farbe: ${breakdown}`
};
