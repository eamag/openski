import { plural } from '../intl.ts';

export const now = {
	peopleOnWebcams: 'People on webcams',
	tabs: {
		pistes: 'Pistes',
		lifts: 'Webcams'
	},
	compass: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
	windSpeed: (speed: string) => `${speed} wind`,
	windUpTop: (speed: string, dir: string) => `wind up top ${speed} ${dir}`,
	snowing: 'snowing',
	weatherSummary: (highTemp: string, highEle: string, lowTemp: string) =>
		`${highTemp} at ${highEle}, ${lowTemp} in the valley`,
	peopleCount: (count: number) => plural(count, { one: '# person', other: '# people' }),
	makingSnapshot: 'Making a snapshot…',
	askAi: 'Ask an AI what to ski today',
	aiPrompt: (resortName: string, url: string, preference: string, hasCounts: boolean) =>
		`I'm skiing in ${resortName} today. This page shows the resort right now: which lifts and pistes ` +
		`are open, snow, light and wind on every piste hour by hour${hasCounts ? ', and people counted on webcams' : ''}: ${url}\n\n` +
		`Read it and suggest what I should ski for the rest of the day${preference}. ` +
		`Link every piste and lift you mention with its link from that page.`,
	aiFilterPreference: (label: string) => ` (I like ${label.toLowerCase()} pistes)`,
	copiedPrompt: 'Copied: paste it into any AI chat.',
	openPrompt: 'Open it in an AI chat:',
	aiPromptHint: 'It reads the snapshot and answers with links back here.',
	snapshotError: (message: string) => `Could not make the snapshot (${message}).`,
	noConnection: 'no connection',
	calculatingConditions: 'Working out sun, snow and wind for every piste…',
	bestAllDay: 'best all day',
	bestTimeRange: (from: number, to: number) => `best ${from}:00–${to}:00`,
	factors: {
		snow: 'Snow',
		light: 'Light',
		wind: 'Wind'
	},
	windWord: {
		calm: 'Calm',
		breezy: 'Breezy',
		windy: 'Windy',
		stormy: 'Stormy'
	},
	routeHere: 'Route here',
	scoreAria: (scoreWord: string, score: number) => `${scoreWord}, ${score} out of 100`,
	allClosedToday: 'Every piste of this colour is closed today.',
	noPistesOfColour: 'No pistes of this colour.',
	pistesReportedClosed: (count: number) =>
		plural(count, {
			one: '# piste the resort reports closed today is left out.',
			other: '# pistes the resort reports closed today are left out.'
		}),
	disclaimer:
		"An estimate from the weather forecast, the sun's path and the shape of the terrain. It leaves out what the resort reports closed, but does not know what was freshly groomed.",
	weatherDataBy: 'Weather data by',
	noWebcams: 'No webcams are set up for this resort yet',
	addWebcam: 'Add a webcam',
	webcam: 'Webcam',
	notCountedYet: 'Not counted yet',
	gettingCounter: (percent: string) => `Getting the people counter… ${percent}`,
	lookingForPictures: 'Looking for the newest webcam pictures…',
	countingPeople: (done: number, total: number) => `Counting people… ${done} of ${total} cameras`,
	picturesFromTitle: (times: string) => `Webcam pictures from ${times}.`,
	picturesFromDesc: 'Tap a count to see the picture it came from.',
	countPeopleTitle: (count: number) =>
		plural(count, {
			one: 'Count the people on # webcam.',
			other: 'Count the people on # webcams.'
		}),
	countPeopleDesc:
		'Runs on your phone. Each check downloads the newest webcam pictures and counts everyone visible in each picture; the first one also gets the 15 MB people counter.',
	archived: (date: string, time: string) => `Archived pictures from ${date} at ${time}`,
	noArchive: 'No archived webcams are available here.',
	noCountable:
		'You can open these webcams on the map. They do not provide pictures the counter can read.',
	nearLift: (people: string, wait: string) => `${people} nearby · estimated wait ${wait}`,
	countLimitNote: (limit: number, total: number) =>
		`Each check covers up to ${limit} of ${total} cameras. Tap an uncounted camera to include it in the next check.`,
	check: 'Check',
	checkAgain: 'Check again',
	inView: (people: string, time: string) => `${people} in view · ${time}`,
	noPictureFromCamera: (cameraName: string) => `No picture from the ${cameraName} camera`,
	peopleDisclaimer:
		'The total covers the whole picture. Lift estimates use only people near the boarding area. Snow, fog and distance can hide people.'
};
