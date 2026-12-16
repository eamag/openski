import { canCount, type Webcam } from '#lib/webcams/catalog.ts';
import { panomaxId } from './pictures.ts';
import type { Detection, PanoramaDetail } from './types.ts';

/** Centre and elliptical radii of a lift queue, as fractions of the picture dimensions. */
export interface LiftPoint {
	liftId: string;
	x: number;
	y: number;
	rx: number;
	ry: number;
	detail?: PanoramaDetail;
}

function pointFromBox(
	liftId: string,
	[x0, y0, x1, y1]: PanoramaDetail['box'],
	width: number,
	height: number
): LiftPoint {
	return {
		liftId,
		x: (x0 + x1) / (2 * width),
		y: (y0 + y1) / (2 * height),
		rx: (x1 - x0) / (2 * width),
		ry: (y1 - y0) / (2 * height)
	};
}

// Keep the native crop and its detector settings. A skier may be only a few pixels
// tall in the overview. Both the overview and the tiles use the same field of view.
function panorama(
	resolution: string,
	[width, height]: [number, number],
	tile: [number, number],
	...views: (Pick<PanoramaDetail, 'box' | 'upscale' | 'blur'> & { liftId: string })[]
): LiftPoint[] {
	return views.map(({ liftId, ...view }) => ({
		...pointFromBox(liftId, view.box, width, height),
		detail: { width, height, tile, resolution, ...view }
	}));
}

// Keyed by Panomax camera ID because resorts can share the same lift.
export const LIFT_POINTS: Record<string, LiftPoint[]> = {
	'161': panorama(
		'full',
		[15704, 2048],
		[1963, 2048],
		{ liftId: 'l25558709', box: [9600, 1250, 10700, 1650] },
		{ liftId: 'l46766437', box: [11150, 1200, 12000, 1520] }
	),
	'195': panorama(
		'h2800',
		[16095, 2800],
		[1341, 1400],
		{ liftId: 'l28523287', box: [11150, 1750, 11650, 2050], upscale: 2 },
		{ liftId: 'l28523289', box: [11950, 1850, 12350, 2080], upscale: 2 }
	),
	'196': panorama(
		'h2800',
		[19030, 2800],
		[1359, 1400],
		{ liftId: 'l30247784', box: [9900, 2020, 10350, 2260], upscale: 2 },
		{ liftId: 'l28523290', box: [17600, 1460, 18350, 1780], upscale: 2 },
		{ liftId: 'l978725447', box: [13150, 1850, 13750, 2150], upscale: 2 }
	),
	'1653': panorama('full', [15680, 2048], [1960, 2048], {
		liftId: 'l66087775',
		box: [2700, 1250, 3700, 1480]
	}),
	'1984': panorama('full', [10752, 2048], [1344, 2048], {
		liftId: 'l48660487',
		box: [3300, 1500, 5800, 2048]
	}),
	'3976': panorama(
		'full',
		[8192, 1728],
		[1024, 1728],
		{ liftId: 'l31990048', box: [5450, 880, 6150, 1260] },
		{ liftId: 'l31990050', box: [6550, 950, 7450, 1320] }
	),
	'4587': panorama('full', [8192, 1728], [1024, 1728], {
		liftId: 'l145920932',
		box: [3050, 1420, 3500, 1728]
	}),
	'5647': panorama('h2800', [18788, 2800], [1342, 1400], {
		liftId: 'l23740872',
		box: [1265, 1785, 1585, 2005]
	}),
	'6657': panorama('h2800', [13353, 2800], [1335, 1400], {
		liftId: 'l33181584',
		box: [1450, 250, 2250, 750]
	}),
	'6666': panorama('h2800', [13616, 2800], [1361, 1400], {
		liftId: 'l30247788',
		box: [9750, 850, 10550, 1450]
	}),
	'8053': panorama('full', [8192, 1728], [1024, 1728], {
		liftId: 'l29202499',
		box: [4580, 1380, 5300, 1728]
	}),
	'8188': panorama('h2800', [15624, 2800], [1302, 1400], {
		liftId: 'l39207822',
		box: [11600, 2320, 12420, 2640],
		upscale: 2,
		blur: 2
	}),
	'8418': panorama('full', [8192, 1728], [1024, 1728], {
		liftId: 'l32654791',
		box: [6650, 1300, 7500, 1640],
		blur: 6
	}),
	'11119': panorama(
		'h2800',
		[15972, 2800],
		[1331, 1400],
		{ liftId: 'l28850835', box: [2650, 2000, 3650, 2750] },
		{ liftId: 'l406747475', box: [6750, 2000, 8300, 2800] },
		{ liftId: 'l201499608', box: [7300, 1500, 8600, 1780], upscale: 2 }
	),
	'11813': panorama('h2800', [15852, 2800], [1321, 1400], {
		liftId: 'l1445714808',
		box: [160, 1500, 1560, 2040],
		blur: 4
	})
};

/** Radii are enlarged a little so a person standing at the old region's edge still counts. */
const RADIUS_FACTOR = 1.25;

type ResortLifts = ReadonlyMap<string, { id: string; name: string }>;

export function pointsForCamera(cam: Webcam, lifts?: ResortLifts): LiftPoint[] {
	const id = panomaxId(cam);
	const fixed = id ? (LIFT_POINTS[id] ?? []) : [];
	if (!cam.confirmed?.length) return fixed;
	const points = [...fixed];
	for (const view of cam.confirmed) {
		const { liftOsm, liftName, box, width, height } = view;
		const way = liftOsm?.match(/^way\/(\d+)$/)?.[1];
		let liftId = way ? `l${way}` : null;
		if (lifts && liftName && (!liftId || !lifts.has(liftId))) {
			const named = [...lifts.values()].filter((lift) => lift.name === liftName);
			liftId = named.length === 1 ? named[0].id : null;
		}
		if (!liftId || points.some((p) => p.liftId === liftId) || !width || !height) continue;
		const point = pointFromBox(liftId, box, width, height);
		if (id && view.panorama) point.detail = { box, width, height, ...view.panorama };
		points.push(point);
	}
	return points;
}

/** People whose detection centre falls inside the point's ellipse. */
export function peopleNear(
	detections: Detection[],
	size: [number, number],
	point: LiftPoint
): number {
	const [width, height] = size;
	if (!width || !height) return 0;
	const rx = Math.max(point.rx * RADIUS_FACTOR, 0.01);
	const ry = Math.max(point.ry * RADIUS_FACTOR, 0.03);
	let people = 0;
	for (const d of detections) {
		const dx = ((d.x + d.w / 2) / width - point.x) / rx;
		const dy = ((d.y + d.h / 2) / height - point.y) / ry;
		if (dx * dx + dy * dy <= 1) people++;
	}
	return people;
}

/** The requested camera goes first, then cameras covering lifts at this resort. */
export function countableCameras(
	cameras: Webcam[],
	lifts: ResortLifts,
	archive: boolean,
	preferred?: string | null
): Webcam[] {
	const priority = (cam: Webcam) =>
		cam.osm === preferred
			? 2
			: Number(pointsForCamera(cam, lifts).some((point) => lifts.has(point.liftId)));
	return cameras
		.filter((cam) => canCount(cam) && (!archive || panomaxId(cam)))
		.sort((a, b) => priority(b) - priority(a));
}
