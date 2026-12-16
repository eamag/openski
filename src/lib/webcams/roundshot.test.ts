import { describe, expect, test } from 'bun:test';
import { roundshotAdapter } from './roundshot.ts';

const notFound = (): Response => new Response('Camera does not exist', { status: 404 });

const asFetch = (
	f: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
): typeof fetch => f as unknown as typeof fetch;

function jsonResponse(body: object): Response {
	return new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'content-type': 'application/json' }
	});
}

describe('roundshotAdapter', () => {
	test('resolves from settings and structure when the camera publishes metadata', async () => {
		const fetchFn = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
			const url = typeof _input === 'string' ? _input : _input.toString();
			if (url.endsWith('settings.json'))
				return jsonResponse({ id: 45, name: 'Crap Sogn Gion', interval: 600000 });
			if (url.endsWith('structure.json'))
				return jsonResponse({
					camera: 'Crap Sogn Gion',
					images: [
						{
							datetime: 1765000000,
							tile: { w: 512, h: 512 },
							structure: {
								full: {
									w: 8192,
									h: 1728,
									x: 16,
									y: 4,
									url_full: 'https://storage4.roundshot.com/abc/2026-12-14/16-30-00/x_full.jpg',
									url_tile: 'https://storage4.roundshot.com/abc/tiles/{y}/{x}.jpg'
								}
							}
						}
					]
				});
			if (init?.method === 'HEAD')
				return new Response(null, { status: 200, headers: { 'access-control-allow-origin': '*' } });
			return notFound();
		};

		const resolved = await roundshotAdapter.resolve(
			new URL('https://backend.roundshot.com/cams/45/full'),
			asFetch(fetchFn)
		);
		expect(resolved.imageUrl).toContain('x_full.jpg');
		expect(resolved.cameraId).toBe('45');
		expect(resolved.width).toBe(8192);
		expect(resolved.cors).toBe('*');
	});

	test('falls back to the redirecting backend URLs when metadata is gone', async () => {
		const seen: string[] = [];
		// Minimal JPEG header: SOI, SOF0 (height 1728, width 8192), EOI.
		const jpeg = new Uint8Array([
			0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x06, 0xc0, 0x20, 0x00, 0x03, 0xff, 0xd9
		]);
		const fetchFn = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
			const url = typeof _input === 'string' ? _input : _input.toString();
			seen.push(`${init?.method ?? 'GET'} ${url}`);
			if (url.endsWith('settings.json') || url.endsWith('structure.json')) return notFound();
			if (init?.method === 'HEAD')
				return new Response(null, { status: 200, headers: { 'access-control-allow-origin': '*' } });
			if (url.endsWith('/cams/45/full')) return new Response(jpeg, { status: 200 });
			return notFound();
		};

		const resolved = await roundshotAdapter.resolve(
			new URL('https://backend.roundshot.com/cams/45/full'),
			asFetch(fetchFn)
		);
		expect(resolved.provider).toBe('roundshot');
		expect(resolved.cameraId).toBe('45');
		expect(resolved.imageUrl).toBe('https://backend.roundshot.com/cams/45/quarter');
		expect(resolved.fullImageUrl).toBe('https://backend.roundshot.com/cams/45/full');
		expect(resolved.panorama).toBe(true);
		expect(resolved.width).toBe(8192);
		expect(resolved.height).toBe(1728);
		expect(seen).toContain('HEAD https://backend.roundshot.com/cams/45/quarter');
	});

	test('throws when a non-backend camera has no metadata', async () => {
		const fetchFn = async (): Promise<Response> => notFound();
		await expect(
			roundshotAdapter.resolve(
				new URL('https://kachelmannwetter.roundshot.com/sattel/'),
				asFetch(fetchFn)
			)
		).rejects.toThrow(
			'Failed to load Roundshot metadata from https://kachelmannwetter.roundshot.com/sattel/'
		);
	});

	test('throws when the backend camera probe fails', async () => {
		const fetchFn = async (): Promise<Response> => notFound();
		await expect(
			roundshotAdapter.resolve(
				new URL('https://backend.roundshot.com/cam/46/full'),
				asFetch(fetchFn)
			)
		).rejects.toThrow('Failed to load Roundshot metadata from https://backend.roundshot.com/cam/');
	});
});
