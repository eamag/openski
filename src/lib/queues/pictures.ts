import type { Webcam } from '#lib/webcams/catalog.ts';

export interface Frame {
	date: string;
	time: string;
}

export function frameAt(when: Date, timezone: string): Frame {
	const format = new Intl.DateTimeFormat('en-CA', {
		timeZone: timezone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23'
	});
	const p = Object.fromEntries(format.formatToParts(when).map((part) => [part.type, part.value]));
	return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Show resort-local times in capture order, including batches spanning midnight. */
export function frameRange(frames: Frame[]): string | null {
	if (!frames.length) return null;
	const times = frames.map(({ date, time }) => `${date}T${time}`).sort();
	const first = times[0].slice(-5);
	const last = times[times.length - 1].slice(-5);
	return first === last ? first : `${first}–${last}`;
}

export function parseFrame(value: string | null): Frame | undefined {
	const match = value?.match(/^(\d{4}-\d{2}-\d{2})T([01]\d:[0-5]\d|2[0-3]:[0-5]\d)$/);
	if (!match) return;
	const date = new Date(value + 'Z');
	if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 16) !== value) return;
	return { date: match[1], time: match[2] };
}

export function recent(frame: Frame, now: Frame, minutes = 60) {
	const time = (f: Frame) => Date.parse(`${f.date}T${f.time}Z`);
	const age = time(now) - time(frame);
	return age >= 0 && age <= minutes * 60_000;
}

export function panomaxId(cam: Webcam) {
	if (cam.provider !== 'panomax') return;
	return (
		cam.imageUrl?.match(/^https:\/\/panodata\.panomax\.com\/cams\/(\d+)\//)?.[1] ??
		(cam.cameraId && /^\d+$/.test(cam.cameraId) ? cam.cameraId : undefined)
	);
}

export function archiveUrl(id: string, frame: Frame, size = 'default') {
	return `https://panodata.panomax.com/cams/${id}/${frame.date.replaceAll('-', '/')}/${frame.time.replace(':', '-')}-00_${size}.jpg`;
}

/** A dated image stays tied to its capture even if the server regenerates it later. */
export function imageFrame(url: string, recorded: string | null, timezone: string): Frame | null {
	const dated = url.match(/\/(\d{4})[/-](\d{2})[/-](\d{2})\/(\d{2})-(\d{2})\b/);
	if (dated)
		return parseFrame(`${dated[1]}-${dated[2]}-${dated[3]}T${dated[4]}:${dated[5]}`) ?? null;
	// Panomax supplies the camera's local wall clock without an offset.
	if (recorded && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(recorded))
		return parseFrame(recorded.slice(0, 16).replace(' ', 'T')) ?? null;
	const when = recorded ? Date.parse(recorded) : NaN;
	return Number.isFinite(when) ? frameAt(new Date(when), timezone) : null;
}
