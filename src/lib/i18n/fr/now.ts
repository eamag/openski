import type { Messages } from '../en/index.ts';
import { plural } from '../intl.ts';

export const now: Messages['now'] = {
	peopleOnWebcams: 'Personnes sur les webcams',
	tabs: {
		pistes: 'Pistes',
		lifts: 'Webcams'
	},
	compass: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'],
	windSpeed: (speed: string) => `vent ${speed}`,
	windUpTop: (speed: string, dir: string) => `vent au sommet ${speed} ${dir}`,
	snowing: 'chutes de neige',
	weatherSummary: (highTemp: string, highEle: string, lowTemp: string) =>
		`${highTemp} à ${highEle}, ${lowTemp} en vallée`,
	peopleCount: (count: number) => plural(count, { one: '# personne', other: '# personnes' }),
	makingSnapshot: 'Génération de l’instantané…',
	askAi: 'Demander à une IA quoi skier aujourd’hui',
	aiPrompt: (resortName: string, url: string, preference: string, hasCounts: boolean) =>
		`Je skie à ${resortName} aujourd'hui. Cette page montre le domaine en direct\u00A0: les remontées et pistes ` +
		`ouvertes, la neige, la lumière et le vent sur chaque piste heure par heure${hasCounts ? ', et les personnes comptées sur les webcams' : ''}\u00A0: ${url}\n\n` +
		`Consulte-la et suggère-moi quoi skier pour le reste de la journée${preference}. ` +
		`Associe à chaque piste et remontée mentionnée son lien depuis cette page.`,
	aiFilterPreference: (label: string) => ` (j’aime les pistes ${label.toLowerCase()}s)`,
	copiedPrompt: 'Copié\u00A0: collez-le dans le chat de votre choix.',
	openPrompt: 'Ouvrir dans un chat IA\u00A0:',
	aiPromptHint: 'L’IA lit l’instantané et répond avec des liens renvoyant ici.',
	snapshotError: (message: string) => `Impossible de générer l’instantané (${message}).`,
	noConnection: 'pas de connexion',
	calculatingConditions: 'Calcul du soleil, de la neige et du vent pour chaque piste…',
	bestAllDay: 'le meilleur toute la journée',
	bestTimeRange: (from: number, to: number) => `meilleur ${from}:00–${to}:00`,
	factors: {
		snow: 'Neige',
		light: 'Lumière',
		wind: 'Vent'
	},
	windWord: {
		calm: 'Calme',
		breezy: 'Brise',
		windy: 'Venteux',
		stormy: 'Tempétueux'
	},
	routeHere: 'Itinéraire jusqu’ici',
	scoreAria: (scoreWord: string, score: number) => `${scoreWord}, ${score} sur 100`,
	allClosedToday: 'Toutes les pistes de cette couleur sont fermées aujourd’hui.',
	noPistesOfColour: 'Aucune piste de cette couleur.',
	pistesReportedClosed: (count: number) =>
		plural(count, {
			one: '# piste signalée fermée aujourd’hui par le domaine est exclue.',
			other: '# pistes signalées fermées aujourd’hui par le domaine sont exclues.'
		}),
	disclaimer:
		'Estimation basée sur les prévisions météo, la trajectoire du soleil et le relief. Elle exclut ce que le domaine annonce fermé, mais ne sait pas ce qui a été fraîchement damé.',
	weatherDataBy: 'Données météo par',
	noWebcams: 'Aucune webcam configurée pour ce domaine pour l’instant',
	addWebcam: 'Ajouter une webcam',
	webcam: 'Webcam',
	notCountedYet: 'Pas encore compté',
	gettingCounter: (percent: string) => `Téléchargement du détecteur de personnes… ${percent}`,
	lookingForPictures: 'Recherche des dernières images webcam…',
	countingPeople: (done: number, total: number) =>
		`Comptage des personnes… ${done} sur ${total} caméras`,
	picturesFromTitle: (times: string) => `Images webcam de ${times}.`,
	picturesFromDesc: 'Touchez un comptage pour voir l’image correspondante.',
	countPeopleTitle: (count: number) =>
		plural(count, {
			one: 'Compter les personnes sur # webcam.',
			other: 'Compter les personnes sur # webcams.'
		}),
	countPeopleDesc:
		'Fonctionne sur votre téléphone. Chaque vérification télécharge les dernières images webcam et compte toutes les personnes visibles dans l’image entière\u00A0; la première télécharge aussi le détecteur de personnes de 15\u00A0Mo.',
	archived: (date: string, time: string) => `Images du ${date} à ${time}`,
	noArchive: 'Aucune webcam ne propose d’archives ici.',
	noCountable:
		'Ces webcams sont accessibles sur la carte. Le compteur ne peut pas lire leurs images.',
	nearLift: (people: string, wait: string) => `${people} à proximité · attente estimée ${wait}`,
	countLimitNote: (limit: number, total: number) =>
		`Chaque vérification couvre jusqu’à ${limit} caméras sur ${total}. Touchez une caméra sans comptage pour l’inclure dans la prochaine vérification.`,
	check: 'Vérifier',
	checkAgain: 'Vérifier à nouveau',
	inView: (people: string, time: string) => `${people} en vue · ${time}`,
	noPictureFromCamera: (cameraName: string) => `Aucune image de la caméra ${cameraName}`,
	peopleDisclaimer:
		'Le total couvre toute l’image. L’attente est estimée à partir des personnes proches de l’embarquement. La neige, le brouillard et la distance peuvent masquer des personnes.'
};
