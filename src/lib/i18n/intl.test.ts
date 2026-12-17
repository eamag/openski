import { afterEach, beforeEach, expect, test } from 'bun:test';
import {
	detectUnitSystem,
	formatDistance,
	formatMeters,
	formatTemperature,
	formatUnit,
	formatUnitNumber,
	setActiveLocale,
	setUnitSystemSource,
	unitSymbol,
	type UnitSystem
} from './intl.ts';

function showIn(system: UnitSystem): void {
	setUnitSystemSource(() => system);
}

beforeEach(() => setActiveLocale('en', ['en-US']));
afterEach(() => showIn('metric'));

test('metric stays metric', () => {
	expect(formatMeters(2340)).toBe('2,340 m');
	expect(formatUnit(7.5, 'kilometer', 1)).toBe('7.5 km');
	expect(formatTemperature(0)).toBe('0°C');
});

test('imperial converts heights, distances, speeds and temperatures', () => {
	showIn('imperial');
	expect(formatMeters(2340)).toBe('7,677 ft');
	expect(formatUnit(7.5, 'kilometer', 1)).toBe('4.7 mi');
	expect(formatUnit(20, 'kilometer-per-hour')).toBe('12 mph');
	expect(formatTemperature(0)).toBe('32°F');
	expect(formatUnitNumber(10, 'kilometer', 1)).toBe('6.2');
	expect(formatUnitNumber(100, 'meter')).toBe('328');
	expect(formatUnitNumber(36, 'kilometer-per-hour')).toBe('22');
});

test('distances switch to feet under a mile and to miles above it', () => {
	expect(formatDistance(450)).toBe('450 m');
	showIn('imperial');
	expect(formatDistance(450)).toBe('1,480 ft');
	expect(formatDistance(2500)).toBe('1.6 mi');
	expect(formatDistance(20_000)).toBe('12 mi');
});

test('unit symbols follow the system, for layouts that set the number apart', () => {
	expect(unitSymbol('meter')).toBe('m');
	showIn('imperial');
	expect(unitSymbol('meter')).toBe('ft');
	expect(unitSymbol('kilometer')).toBe('mi');
	expect(unitSymbol('kilometer-per-hour')).toBe('mph');
	expect(unitSymbol('degree')).toBe('deg');
});

test('angles and plain numbers keep their unit', () => {
	showIn('imperial');
	expect(formatUnit(28, 'degree')).toBe('28 deg');
	expect(formatUnit(45, 'minute')).toBe('45 min');
});

test('the phone’s region picks the system', () => {
	expect(detectUnitSystem(['en-US', 'en'])).toBe('imperial');
	expect(detectUnitSystem(['en'])).toBe('imperial');
	expect(detectUnitSystem(['en-GB'])).toBe('metric');
	expect(detectUnitSystem(['de-CH', 'en-US'])).toBe('metric');
	expect(detectUnitSystem([])).toBe('metric');
});
