import { canCount, type Webcam } from '../src/lib/webcams/catalog.ts';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import type { TerrainData } from '../src/lib/conditions/terrain-types.ts';
import type { Catalog } from '../src/lib/resort/catalog.ts';
import type { ResortData } from '../src/lib/resort/types.ts';

export const CATALOG_PATH = 'static/data/resorts.json';

function readData<T>(file: string): T | undefined {
	try {
		return JSON.parse(readFileSync(`static/data/${file}.json`, 'utf8')) as T;
	} catch {
		return undefined;
	}
}

export function hasBuiltResort(id: string): boolean {
	const resort = readData<ResortData>(id);
	if (!resort?.version || (!resort.lifts?.length && !resort.pistes?.length)) return false;
	const hasMatchingTerrainVersion =
		readData<TerrainData>(`${id}-terrain`)?.version === resort.version;
	return hasMatchingTerrainVersion;
}

export function webcamStats(id: string) {
	const list = readData<Webcam[]>(`${id}-webcams`);
	return Array.isArray(list) && list.length
		? { webcams: list.length, ...(list.some(canCount) ? { countableWebcams: true } : {}) }
		: {};
}

export function syncCatalogFiles(id?: string): void {
	const catalogue = JSON.parse(readFileSync(CATALOG_PATH, 'utf8')) as Catalog;
	const before = JSON.stringify(catalogue.resorts);
	for (const resort of catalogue.resorts) {
		if (id && resort.id !== id) continue;
		resort.built = hasBuiltResort(resort.id);
		const stats = webcamStats(resort.id);
		if (stats.webcams) resort.webcams = stats.webcams;
		else delete resort.webcams;
		if (stats.countableWebcams) resort.countableWebcams = true;
		else delete resort.countableWebcams;
	}
	const hasCatalogChanged = JSON.stringify(catalogue.resorts) !== before;
	if (!hasCatalogChanged) return;
	catalogue.built = new Date().toISOString();
	const temporaryPath = `${CATALOG_PATH}.${process.pid}.tmp`;
	writeFileSync(temporaryPath, JSON.stringify(catalogue));
	renameSync(temporaryPath, CATALOG_PATH);
	console.log(`Updated ${CATALOG_PATH}`);
}

if (import.meta.main) syncCatalogFiles();
