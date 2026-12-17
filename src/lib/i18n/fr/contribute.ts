import type { Messages } from '../en/index.ts';
import { formatNumber, formatUnit } from '../intl.ts';

export const contribute: Messages['contribute'] = {
	title: 'Ajouter une webcam',
	pageTitle: 'Ajouter une webcam · openski.org',
	backToMap: '← Plan',
	resortSearchLabel: 'Domaine',
	resortPlaceholder: (name: string) => `Domaine\u00A0: ${name}`,
	errorStatus: (status: number) => `erreur ${formatNumber(status)}`,
	account: {
		checking: 'Vérification de la connexion…',
		notConfigured: 'Les comptes ne sont pas configurés sur ce déploiement.',
		signedInAs: 'Connecté en tant que',
		logOut: 'Se déconnecter',
		notSignedIn: 'Non connecté.',
		signInWithOsm: 'Se connecter avec OpenStreetMap'
	},
	saved: {
		title: (resortName: string) => `Webcams enregistrées\u00A0: ${resortName}`,
		empty: 'Rien d’enregistré pour ce domaine pour l’instant.',

		yours: '· les vôtres',

		confirmDelete: (name: string) => `Supprimer « ${name} » ?`
	},
	url: {
		title: 'Collez l’adresse de la page webcam',
		placeholder: 'https://...panomax.com/..., roundshot.com, skaping.com',
		reading: 'Lecture de la page…',
		read: 'Lire la page',
		currentLink: 'Lien actuel :',
		errorTitle: 'Impossible de lire cette page',
		pageDidNotAnswer: (status: number) =>
			`La page n’a pas répondu (erreur ${formatNumber(status)}).`
	},

	position: {
		title: 'Emplacement de la caméra',
		provider: 'Fournisseur',
		picture: 'Image',
		dimensions: (w: number, h: number) => `${formatNumber(w)} × ${formatNumber(h)}\u00A0px`,
		elevation: 'Altitude',
		cameraName: 'Nom de la caméra',
		resortMap: (name: string) => `Plan du domaine (${name})`,
		coords: (lat: number, lon: number) =>
			`lat\u00A0: ${formatNumber(lat, 5)}, lon\u00A0: ${formatNumber(lon, 5)}`,
		is360: 'La caméra effectue un tour complet (360°)',
		direction: 'Orientation de la vue',
		cardinal: {
			north: 'N',
			east: 'E',
			south: 'S',
			west: 'O'
		},
		compassButton: (dir: string, deg: number) => `${dir} (${formatUnit(deg, 'degree')})`
	},
	map: {
		instruction: 'Touchez la carte ou déplacez le repère pour positionner la caméra.',
		gestureHint:
			'Un doigt / molette fait défiler la page\u00A0; deux doigts (ou Ctrl + molette) déplacent la carte.',
		recenterTitle: 'Centrer sur la caméra',
		recenter: 'Recentrer'
	},

	save: {
		titleCamera: 'Enregistrer la caméra',
		saving: 'Enregistrement…',

		saveCamera: 'Enregistrer la webcam',
		signInBefore: '',
		signInLink: 'Connectez-vous avec OpenStreetMap',
		signInAfter: ' pour enregistrer cette caméra.',
		noAccount: 'L’enregistrement nécessite un compte, absent de ce déploiement.',
		failed: (status: number) => `Échec de l’enregistrement (erreur ${formatNumber(status)}).`,
		savedAndPublished: 'Caméra enregistrée et publiée.'
	}
};
