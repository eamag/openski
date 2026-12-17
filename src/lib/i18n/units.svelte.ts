import { readStored, writeStored } from '#lib/browser-storage.ts';
import { detectUnitSystem, setUnitSystemSource, type UnitSystem } from './intl.ts';

/** What the skier picked: follow the phone, or one system everywhere. */
export type UnitsChoice = 'auto' | UnitSystem;

const KEY = 'units';

function storedChoice(): UnitsChoice {
	const stored = readStored(KEY);
	return stored === 'metric' || stored === 'imperial' ? stored : 'auto';
}

class UnitsState {
	choice = $state<UnitsChoice>(storedChoice());
	/** The system this phone asks for, read once at startup. */
	phone = $state<UnitSystem>('metric');

	/** Runs before the first render, from `hooks.client.ts`. */
	init(languageTags?: readonly string[]): void {
		if (typeof navigator !== 'undefined')
			this.phone = detectUnitSystem(languageTags ?? navigator.languages);
		// The formatters read through this getter, so every number on screen follows a change here.
		setUnitSystemSource(() => this.system);
	}

	get system(): UnitSystem {
		return this.choice === 'auto' ? this.phone : this.choice;
	}

	set(choice: UnitsChoice): void {
		this.choice = choice;
		writeStored(KEY, choice === 'auto' ? null : choice);
	}
}

export const units = new UnitsState();
