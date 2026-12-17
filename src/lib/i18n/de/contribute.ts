import type { Messages } from '../en/index.ts';
import { formatNumber, formatUnit } from '../intl.ts';

export const contribute: Messages['contribute'] = {
	title: 'Webcam hinzufügen',
	pageTitle: 'Webcam hinzufügen · openski.org',
	backToMap: '← Karte',
	resortSearchLabel: 'Skigebiet',
	resortPlaceholder: (name: string) => `Skigebiet: ${name}`,
	errorStatus: (status: number) => `Fehler ${formatNumber(status)}`,
	account: {
		checking: 'Anmeldung wird geprüft…',
		notConfigured: 'Auf dieser Instanz sind keine Benutzerkonten eingerichtet.',
		signedInAs: 'Angemeldet als',
		logOut: 'Abmelden',
		notSignedIn: 'Nicht angemeldet.',
		signInWithOsm: 'Mit OpenStreetMap anmelden'
	},
	saved: {
		title: (resortName: string) => `Gespeicherte Webcams: ${resortName}`,
		empty: 'Für dieses Skigebiet ist noch nichts gespeichert.',

		yours: '· deine',

		confirmDelete: (name: string) => `„${name}“ löschen?`
	},
	url: {
		title: 'Webcam-Adresse einfügen',
		placeholder: 'https://...panomax.com/..., roundshot.com, skaping.com',
		reading: 'Seite wird geladen…',
		read: 'Seite laden',
		currentLink: 'Aktueller Link:',
		errorTitle: 'Seite konnte nicht geladen werden',
		pageDidNotAnswer: (status: number) =>
			`Die Seite hat nicht geantwortet (Fehler ${formatNumber(status)}).`
	},

	position: {
		title: 'Kamerastandort',
		provider: 'Anbieter',
		picture: 'Bild',
		dimensions: (w: number, h: number) => `${formatNumber(w)} × ${formatNumber(h)} px`,
		elevation: 'Höhe',
		cameraName: 'Kameraname',
		resortMap: (name: string) => `Skigebietskarte (${name})`,
		coords: (lat: number, lon: number) =>
			`Breite: ${formatNumber(lat, 5)}, Länge: ${formatNumber(lon, 5)}`,
		is360: 'Die Kamera dreht sich um 360°',
		direction: 'Blickrichtung',
		cardinal: {
			north: 'N',
			east: 'O',
			south: 'S',
			west: 'W'
		},
		compassButton: (dir: string, deg: number) => `${dir} (${formatUnit(deg, 'degree')})`
	},
	map: {
		instruction:
			'Tippe auf die Karte oder ziehe die Markierung, um den Kamerastandort festzulegen.',
		gestureHint:
			'Ein Finger / Mausrad scrollt die Seite; zwei Finger (oder Strg + Mausrad) bewegen die Karte.',
		recenterTitle: 'Auf Kamera zentrieren',
		recenter: 'Zentrieren'
	},

	save: {
		titleCamera: 'Kamera speichern',
		saving: 'Wird gespeichert…',

		saveCamera: 'Webcam speichern',
		signInBefore: '',
		signInLink: 'Mit OpenStreetMap anmelden',
		signInAfter: ', um diese Kamera zu speichern.',
		noAccount:
			'Zum Speichern ist ein Benutzerkonto erforderlich, das auf dieser Instanz nicht eingerichtet ist.',
		failed: (status: number) => `Speichern fehlgeschlagen (Fehler ${formatNumber(status)}).`,
		savedAndPublished: 'Kamera gespeichert und veröffentlicht.'
	}
};
