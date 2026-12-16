import { LIGHTS, SURFACES } from '#lib/conditions/model.ts';

export interface SnapshotWeather {
	ele: number;
	temp: number;
	wind: number;
}

export interface SnapshotInput {
	resort: string;
	date: string;
	time: string;
	/** OSM grade words, so the text means the same in every region. */
	level: 'all' | 'easy' | 'intermediate' | 'advanced';
	hours: SnapshotHour[];
	now: number;
	pistes: SnapshotPiste[];
	lifts: SnapshotLift[];
	/** Webcam people counts, sent only when the rider ran the counter. */
	cameras?: SnapshotCamera[];
}

/** Everyone visible in one whole webcam picture, not any single lift's queue. */
export interface SnapshotCamera {
	name: string;
	people: number;
	/** HH:MM the counted picture was taken. */
	frame?: string;
}

export interface SnapshotHour {
	hour: number;
	score: number;
	low: SnapshotWeather;
	high: SnapshotWeather;
	windDir: number;
	cloud: number;
	snowfall: number;
	code: number;
}

export interface SnapshotPiste {
	i: number;
	open: boolean | null;
	score: number;
	surface: (typeof SURFACES)[number];
	light: (typeof LIGHTS)[number];
	windKmh: number;
	temp: number;
	day: (number | null)[];
}

export interface SnapshotLift {
	i: number;
	open: boolean | null;
	people?: number;
	waitS?: number;
	frame?: string;
}
