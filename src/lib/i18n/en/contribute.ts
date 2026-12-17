import { formatNumber, formatUnit } from '../intl.ts';

export const contribute = {
	title: 'Add a webcam',
	pageTitle: 'Add a webcam · openski.org',
	backToMap: '← Map',
	resortSearchLabel: 'Resort',
	resortPlaceholder: (name: string) => `Resort: ${name}`,
	errorStatus: (status: number) => `error ${formatNumber(status)}`,
	account: {
		checking: 'Checking sign-in…',
		notConfigured: 'Accounts are not set up on this deployment.',
		signedInAs: 'Signed in as',
		logOut: 'Log out',
		notSignedIn: 'Not signed in.',
		signInWithOsm: 'Sign in with OpenStreetMap'
	},
	saved: {
		title: (resortName: string) => `Saved webcams: ${resortName}`,
		empty: 'Nothing saved for this resort yet.',
		yours: '· yours',
		confirmDelete: (name: string) => `Delete "${name}"?`
	},
	url: {
		title: 'Paste the webcam page address',
		placeholder: 'https://...panomax.com/..., roundshot.com, skaping.com',
		reading: 'Reading the page…',
		read: 'Read the page',
		currentLink: 'Current link:',
		errorTitle: 'Could not read that page',
		pageDidNotAnswer: (status: number) => `The page did not answer (error ${formatNumber(status)}).`
	},
	position: {
		title: 'Where the camera is',
		provider: 'Provider',
		picture: 'Picture',
		dimensions: (w: number, h: number) => `${formatNumber(w)} × ${formatNumber(h)} px`,
		elevation: 'Elevation',
		cameraName: 'Camera name',
		resortMap: (name: string) => `Resort Map (${name})`,
		coords: (lat: number, lon: number) =>
			`lat: ${formatNumber(lat, 5)}, lon: ${formatNumber(lon, 5)}`,
		is360: 'The camera turns all the way round (360°)',
		direction: 'Which way it looks',
		cardinal: {
			north: 'N',
			east: 'E',
			south: 'S',
			west: 'W'
		},
		compassButton: (dir: string, deg: number) => `${dir} (${formatUnit(deg, 'degree')})`
	},
	map: {
		instruction: 'Tap the map or drag the marker to set the camera position.',
		gestureHint: 'One finger / wheel scrolls the page; two fingers (or Ctrl + wheel) pan the map.',
		recenterTitle: 'Center on camera',
		recenter: 'Recenter'
	},
	save: {
		titleCamera: 'Save the camera',
		saving: 'Saving…',
		saveCamera: 'Save webcam',
		signInBefore: '',
		signInLink: 'Sign in with OpenStreetMap',
		signInAfter: ' to save this camera.',
		noAccount: 'Saving needs an account, which this deployment does not have.',
		failed: (status: number) => `Saving failed (error ${formatNumber(status)}).`,
		savedAndPublished: 'Camera saved and published.'
	}
};
