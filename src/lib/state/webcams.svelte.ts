import { asset, resolve } from '$app/paths';
import { t } from '#lib/i18n/index.ts';
import { canCount, isWeb, mergeCameras, type Webcam } from '#lib/webcams/catalog.ts';
import { archiveUrl, panomaxId, parseFrame } from '#lib/queues/pictures.ts';
import type { ResolvedWebcam } from '#lib/webcams/types.ts';
import { catalogResort } from './catalog.ts';

export type { Webcam };

const PROVIDER_LABEL: Record<string, string> = {
	panomax: 'Panomax',
	feratel: 'Feratel',
	roundshot: 'Roundshot',
	skaping: 'Skaping',
	'foto-webcam': 'foto-webcam.eu',
	tirol: 'Land Tirol',
	'webcam-hd': 'webcam-hd.com'
};

export function providerLabel(cam: Webcam): string {
	return (
		PROVIDER_LABEL[cam.provider ?? ''] ??
		cam.url.match(/^https?:\/\/(?:www\.)?([^/:?#]+)/i)?.[1] ??
		t.webcams.webcam
	);
}

function cameraLabel(cam: Webcam) {
	if (cam.name) return cam.name;
	const id = cam.url.match(/\/cams?\/([^/?#]+)/)?.[1];
	return id ? `${providerLabel(cam)} ${id}` : providerLabel(cam);
}

export const isHeavy = (cam: Webcam) =>
	!cam.provider || !PROVIDER_LABEL[cam.provider] || cam.provider === 'feratel';

export async function pictureCandidates(cam: Webcam, datedPanorama = false) {
	let url = cam.imageUrl;
	let captured: string | null = null;
	if (!canCount(cam)) return { urls: [], captured };
	const id = datedPanorama && panomaxId(cam);
	if (id || !isWeb(url) || cam.provider === 'roundshot' || cam.provider === 'skaping') {
		const fresh = await fetch(
			`${resolve('/api/webcam-resolve')}?url=${encodeURIComponent(cam.url)}`,
			{
				signal: AbortSignal.timeout(8000)
			}
		)
			.then((res) => (res.ok ? (res.json() as Promise<ResolvedWebcam>) : null))
			.catch(() => null);
		// Request the same capture minute for the overview and its high-resolution tiles.
		// If the dated picture is absent, use the live image's own Last-Modified time.
		if (id && isWeb(url)) {
			const frame =
				fresh?.cameraId === id
					? parseFrame(fresh.newestPictureTime?.slice(0, 16).replace(' ', 'T') ?? null)
					: undefined;
			return { urls: frame ? [archiveUrl(id, frame), url] : [url], captured: null };
		}
		// Static URLs for timestamped providers can be months old.
		if (!fresh || !isWeb(fresh.imageUrl)) return { urls: [], captured };
		url = fresh.imageUrl;
		captured = fresh.newestPictureTime;
	}
	if (cam.provider === 'roundshot') {
		const base = url.replace(/_(full\d?|half|quarter)\.jpg$/, '');
		if (base !== url) return { urls: [`${base}_quarter.jpg`, `${base}_half.jpg`], captured };
	}
	return { urls: [url], captured };
}

async function readList(url: string): Promise<Webcam[]> {
	const list = await fetch(url, { signal: AbortSignal.timeout(10_000) })
		.then((res) => (res.ok ? res.json() : []))
		.catch(() => []);
	return Array.isArray(list) ? list : [];
}

class WebcamState {
	cams = $state.raw<Webcam[]>([]);
	selected = $state.raw<Webcam | null>(null);
	loading = $state(false);
	private loadedFor = $state<string | null>(null);
	loaded = $derived(this.loadedFor !== null);
	private pending = Promise.resolve();
	private request = 0;

	load(id: string | null): Promise<void> {
		if (id === this.loadedFor) return this.pending;
		this.loadedFor = id;
		this.cams = [];
		this.selected = null;
		if (id) return this.refresh(id);
		this.loading = false;
		this.pending = Promise.resolve();
		return this.pending;
	}

	refresh(id: string): Promise<void> {
		if (this.loadedFor !== id) return Promise.resolve();
		this.loading = true;
		this.pending = this.fetchCameras(id, ++this.request);
		return this.pending;
	}

	private async fetchCameras(id: string, request: number) {
		const [imported, saved] = await Promise.all([
			catalogResort(id).then((entry) =>
				entry?.webcams ? readList(asset(`data/${id}-webcams.json` as never)) : []
			),
			readList(`${resolve('/api/contrib/webcams')}?map&resort=${encodeURIComponent(id)}`)
		]);
		if (request !== this.request || this.loadedFor !== id) return;
		this.cams = mergeCameras(imported, saved).map((cam) => ({ ...cam, name: cameraLabel(cam) }));
		this.loading = false;
		if (this.selected) this.selected = this.byOsm(this.selected.osm) ?? null;
	}

	byOsm(osm: string) {
		return this.cams.find((c) => c.osm === osm);
	}
}

export const webcams = new WebcamState();
