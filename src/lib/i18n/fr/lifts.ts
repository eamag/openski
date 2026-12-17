import type { Messages } from '../en/index.ts';

export const lifts: Messages['lifts'] = {
	type: {
		cable_car: 'Téléphérique',
		gondola: 'Télécabine',
		mixed_lift: 'Télémix',
		chair_lift: 'Télésiège',
		't-bar': 'Téléski à archets',
		'j-bar': 'Téléski à archet simple',
		platter: 'Téléski à perches',
		drag_lift: 'Téléski',
		rope_tow: 'Fil-neige',
		magic_carpet: 'Tapis roulant'
	},
	detail: {
		open: 'Détails de la remontée',
		back: 'Retour au plan',
		vertical: 'Dénivelé',
		rideTime: 'Durée du trajet',
		speed: 'Vitesse',
		capacity: 'Capacité',
		stations: 'Gares',
		showOnMap: 'Voir sur le plan',
		count: (position: number, total: number) => `Remontée ${position} sur ${total}`,
		notFound: 'Cette remontée n’est pas sur ce plan.'
	},
	withSeats: (seats: number, typeName: string) =>
		`${typeName} ${seats}\u00A0place${seats > 1 ? 's' : ''}`
};
