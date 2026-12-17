import type { ClientInit } from '@sveltejs/kit/hooks';
import { initLocale } from '#lib/i18n/index.ts';
import { units } from '#lib/i18n/units.svelte.ts';

export const init: ClientInit = async () => {
	units.init();
	await initLocale();
};
