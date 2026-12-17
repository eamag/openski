import type { Messages } from '../en/index.ts';
import { formatUnit, plural } from '../intl.ts';

export const resorts: Messages['resorts'] = {
	tagline: 'État des pistes et personnes sur les webcams',
	backToMap: 'Retour au plan',
	searchPlaceholder: 'Rechercher parmi 4\u00A0000 domaines skiables…',
	searchAria: 'Rechercher un domaine skiable',
	clearSearchAria: 'Effacer la recherche',
	loading: 'Chargement des domaines skiables…',
	loadError:
		'La liste des domaines skiables n’a pas pu être chargée. Vérifiez votre connexion et réessayez.',
	searchResultsHeading: (count: string) => `Résultats de recherche (${count})`,
	noMatches: (query: string) => `Aucun domaine skiable trouvé pour «\u00A0${query}\u00A0»`,
	noMapYet: 'Pas encore de plan',
	lastOpened: 'Dernière ouverture',
	openMap: 'Ouvrir le plan',
	allResortsHeading: (count: string) => `Tous les plans des domaines (${count})`,
	filteredHeading: (count: string) => `Domaines correspondants (${count})`,
	noFilterMatches: 'Aucun domaine ne correspond à ces filtres.',
	filters: 'Filtres',
	sort: 'Trier',
	sortOption: {
		size: 'Les plus grands',
		vertical: 'Plus fort dénivelé',
		lifts: 'Plus de remontées',
		name: 'Nom, A–Z'
	},
	country: 'Pays',
	countryAll: 'Tous les pays',
	terrain: 'Difficulté des pistes',
	clearFilters: 'Effacer les filtres',
	compareCta: 'Comparer deux domaines',
	compareHint: 'Taille, dénivelé et répartition des pistes côte à côte',
	compare: {
		title: 'Comparer des domaines',
		back: 'Retour à la liste',
		hint: 'Choisissez deux domaines pour comparer taille, dénivelé et pistes côte à côte.',
		first: 'Premier domaine',
		second: 'Second domaine',
		searchPlaceholder: 'Rechercher parmi 4\u00A0000 domaines…',
		clear: 'Retirer',
		noMatches: (query: string) => `Aucun domaine trouvé pour «\u00A0${query}\u00A0»`,
		pistes: 'Pistes',
		vertical: 'Dénivelé',
		highest: 'Point le plus haut',
		lowest: 'Point le plus bas',
		lifts: 'Remontées'
	},
	showMoreResorts: (remaining: string) => `Afficher plus (${remaining} restants)`,
	liftCount: (count: number) => plural(count, { one: '# remontée', other: '# remontées' }),
	pistesKm: (km: number) => `${formatUnit(km, 'kilometer')} de pistes`,
	pisteKmByColourAria: (breakdown: string) => `Longueur des pistes par couleur\u00A0: ${breakdown}`
};
