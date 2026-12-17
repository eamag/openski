import type { Messages } from '../en/index.ts';

export const lifts: Messages['lifts'] = {
	type: {
		cable_car: 'Seilbahn',
		gondola: 'Kabinenbahn',
		mixed_lift: 'Kombibahn',
		chair_lift: 'Sessellift',
		't-bar': 'Bügellift',
		'j-bar': 'Einerbügel',
		platter: 'Tellerlift',
		drag_lift: 'Schlepplift',
		rope_tow: 'Seillift',
		magic_carpet: 'Förderband'
	},
	/** "8-seat chairlift"; `typeName` is one of `type` above. */
	detail: {
		open: 'Liftdetails',
		back: 'Zurück zur Karte',
		vertical: 'Höhendifferenz',
		rideTime: 'Fahrzeit',
		speed: 'Geschwindigkeit',
		capacity: 'Kapazität',
		stations: 'Stationen',
		showOnMap: 'Auf der Karte zeigen',
		count: (position: number, total: number) => `Lift ${position} von ${total}`,
		notFound: 'Dieser Lift ist auf dieser Karte nicht vorhanden.'
	},
	withSeats: (seats: number, typeName: string) => `${seats}er-${typeName}`
};
