import type { Messages } from '../en/index.ts';

/** Browser tab titles. The server writes the English ones into the page for search engines. */
export const titles: Messages['titles'] = {
	home: 'OpenSki · Skikarten auf Basis von OpenStreetMap',
	resorts: 'Skigebiete',
	compare: 'Skigebiete vergleichen',
	resortMap: (name: string, hasWebcams: boolean) =>
		hasWebcams
			? `${name} Pistenplan, Schneeverhältnisse und auf Webcams gezählte Personen`
			: `${name} Pistenplan und Schneeverhältnisse`,
	resortNow: (name: string, hasWebcams: boolean) =>
		hasWebcams
			? `${name} Schneeverhältnisse und auf Webcams gezählte Personen heute`
			: `${name} Schneeverhältnisse heute`,
	resortRoute: (name: string) => `${name} Routenplaner für Ski und Snowboard`,
	resortAbout: (name: string) => `Skigebiet ${name}: Pisten, Lifte und Pistenpläne`,
	resortTrack: (name: string) => `Einen Skitag in ${name} aufzeichnen`,
	resortProgress: (name: string) => `Gefahrene Pisten in ${name}`,
	resortEdit: (name: string) => `Die Karte von ${name} auf OpenStreetMap verbessern`,
	resortQuestions: (name: string) => `Fragen zur Karte von ${name} beantworten`
};
