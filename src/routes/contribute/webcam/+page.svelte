<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { ResortData } from '#lib/resort/types.ts';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { MAX_CAMERA_NAME_LENGTH } from '#lib/webcams/catalog.ts';
	import type { ResolvedWebcam } from '#lib/webcams/types.ts';
	import { app } from '#lib/state/app.svelte.ts';
	import { webcams } from '#lib/state/webcams.svelte.ts';
	import { loadCatalog } from '#lib/state/catalog.ts';
	import { formatMeters, formatUnit, t } from '#lib/i18n/index.ts';
	import WebcamMap from './WebcamMap.svelte';

	interface ResortCatalogItem {
		id: string;
		name: string;
	}

	interface SavedWebcam {
		id: string;
		pageUrl: string;
		provider: string;
		name: string;
		mine: boolean;
	}

	let me = $state<{ id: string; name: string; image: string | null } | null>(null);
	let accountState = $state<'loading' | 'ready' | 'off' | 'error'>('loading');
	let deleting = $state<string | null>(null);
	let resortError = $state(false);
	let saved = $state<SavedWebcam[]>([]);
	let savedError = $state<string | null>(null);
	let loadingSaved = $state(false);
	let saving = $state(false);
	let saveMessage = $state<{ ok: boolean; text: string } | null>(null);
	let savedRequest = 0;
	let resortRequest = 0;
	let resolveRequest = 0;

	let selectedResortId = $state(page.url.searchParams.get('resort') || app.lastResort);
	let resort = $state<ResortData | null>(null);
	let catalog = $state<ResortCatalogItem[]>([]);

	let inputUrl = $state(page.url.searchParams.get('url') ?? '');
	let resolving = $state(false);
	let resolveError = $state<string | null>(null);
	let resolved = $state<ResolvedWebcam | null>(null);

	// Correction task from a broken webcam card: the old camera's link, position,
	// name and view, used as fallbacks when the replacement page reports none.
	function presetNumber(key: string, min: number, max: number): number | null {
		const raw = page.url.searchParams.get(key);
		if (raw === null || raw.trim() === '') return null;
		const value = Number(raw);
		return Number.isFinite(value) && value >= min && value <= max ? value : null;
	}
	const presetLat = presetNumber('lat', -90, 90);
	const presetLon = presetNumber('lon', -180, 180);
	const presetFixRaw = page.url.searchParams.get('fix') ?? '';
	const presetFixUrl = /^https:\/\//i.test(presetFixRaw) ? presetFixRaw : '';
	const presetName = (page.url.searchParams.get('name') ?? '').slice(0, MAX_CAMERA_NAME_LENGTH);
	const presetDirection = presetNumber('direction', 0, 359);
	const presetFov = presetNumber('fov', 1, 359);

	let cameraName = $state(presetName);
	let cameraLat = $state(presetLat ?? 0);
	let cameraLon = $state(presetLon ?? 0);
	let cameraElevation = $state<number | null>(null);
	let viewingDirection = $state(0);
	let is360 = $state(false);

	async function loadResort(resortId: string) {
		const request = ++resortRequest;
		resort = null;
		resortError = false;
		void loadSaved(resortId);
		try {
			const res = await fetch(`/data/${resortId}.json`);
			const data = res.ok ? ((await res.json()) as ResortData) : null;
			if (request !== resortRequest) return;
			resort = data;
			resortError = !data;
		} catch {
			if (request === resortRequest) resortError = true;
		}
	}

	async function loadMe() {
		try {
			const res = await fetch('/api/me');
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const data = (await res.json()) as { user: typeof me; authConfigured: boolean };
			me = data.user;
			accountState = data.authConfigured === false ? 'off' : 'ready';
		} catch {
			me = null;
			accountState = 'error';
		}
	}

	async function loadSaved(resortId: string) {
		const request = ++savedRequest;
		loadingSaved = true;
		savedError = null;
		try {
			const res = await fetch(`/api/contrib/webcams?resort=${encodeURIComponent(resortId)}`);
			const data = (await res.json().catch(() => ({}))) as {
				webcams?: SavedWebcam[];
				message?: string;
			};
			if (request !== savedRequest) return;
			if (!res.ok) throw new Error(data.message || t.contribute.errorStatus(res.status));
			saved = data.webcams ?? [];
		} catch (err) {
			if (request !== savedRequest) return;
			saved = [];
			savedError = err instanceof Error ? err.message : String(err);
		} finally {
			if (request === savedRequest) loadingSaved = false;
		}
	}

	async function resolveUrl(urlToResolve: string) {
		if (!resort || saving || resolving) return;
		const request = ++resolveRequest;
		const target = urlToResolve.trim();
		const resortId = selectedResortId;
		const stale = () =>
			request !== resolveRequest || inputUrl.trim() !== target || selectedResortId !== resortId;
		resolving = true;
		resolveError = null;
		resolved = null;

		try {
			const res = await fetch(`/api/webcam-resolve?url=${encodeURIComponent(target)}`);
			if (stale()) return;
			const data = (await res.json()) as { message?: string } & Partial<ResolvedWebcam>;
			if (stale()) return;

			if (!res.ok) {
				resolveError = data.message || t.contribute.url.pageDidNotAnswer(res.status);
				return;
			}

			resolved = data as ResolvedWebcam;

			cameraName = resolved.name || presetName;
			if (resolved.position) {
				cameraLat = resolved.position.lat;
				cameraLon = resolved.position.lon;
			} else if (presetLat !== null && presetLon !== null) {
				cameraLat = presetLat;
				cameraLon = presetLon;
			} else {
				cameraLat = resort.center[1];
				cameraLon = resort.center[0];
			}
			cameraElevation = resolved.elevation;
			viewingDirection = resolved.viewingDirection ?? presetDirection ?? 0;
			is360 =
				resolved.panorama && (resolved.fieldOfView === 360 || resolved.viewingDirection == null);

			saveMessage = null;
		} catch (err) {
			if (stale()) return;
			resolveError = err instanceof Error ? err.message : String(err);
		} finally {
			if (request === resolveRequest) resolving = false;
		}
	}

	function invalidateResolved() {
		resolveRequest++;
		resolving = false;
		resolved = null;
		resolveError = null;
		saveMessage = null;
	}

	async function saveWebcam() {
		if (!resolved || !resort || saving || saveMessage?.ok) return;
		const targetResort = selectedResortId;
		const request = resolveRequest;
		saving = true;
		saveMessage = null;
		try {
			const res = await fetch('/api/contrib/webcams', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					resort: selectedResortId,
					pageUrl: inputUrl.trim(),
					name: cameraName,
					lat: cameraLat,
					lon: cameraLon,
					elevation: cameraElevation,
					direction: is360 ? (resolved.viewingDirection ?? null) : viewingDirection,
					fov: is360
						? 360
						: resolved.fieldOfView && resolved.fieldOfView < 360
							? resolved.fieldOfView
							: presetFov
				})
			});
			const data = (await res.json().catch(() => ({}))) as { message?: string; id?: string };
			if (res.ok) await refreshLists(targetResort);
			if (request !== resolveRequest) return;
			if (!res.ok) {
				saveMessage = { ok: false, text: data.message || t.contribute.save.failed(res.status) };
				return;
			}
			saveMessage = { ok: true, text: t.contribute.save.savedAndPublished };
		} catch (err) {
			if (request !== resolveRequest) return;
			saveMessage = { ok: false, text: err instanceof Error ? err.message : String(err) };
		} finally {
			saving = false;
		}
	}

	async function refreshLists(id: string) {
		await Promise.all([webcams.refresh(id), id === selectedResortId && loadSaved(id)]);
	}

	async function deleteSaved(w: SavedWebcam) {
		if (deleting || !confirm(t.contribute.saved.confirmDelete(w.name))) return;
		const targetResort = selectedResortId;
		deleting = w.id;
		savedError = null;
		try {
			const res = await fetch(`/api/contrib/webcams/${w.id}`, { method: 'DELETE' });
			if (!res.ok) {
				const data = (await res.json().catch(() => ({}))) as { message?: string };
				throw new Error(data.message || t.contribute.errorStatus(res.status));
			}
			if (targetResort === selectedResortId) saveMessage = null;
			await refreshLists(targetResort);
		} catch (err) {
			if (targetResort === selectedResortId)
				savedError = err instanceof Error ? err.message : String(err);
		} finally {
			deleting = null;
		}
	}

	let resortQuery = $state('');
	let resortSearchOpen = $state(false);
	const resortMatches = $derived.by(() => {
		const q = resortQuery.trim().toLowerCase();
		if (!q) return [];
		return catalog.filter((r) => r.name.toLowerCase().includes(q) || r.id.includes(q)).slice(0, 8);
	});
	const resortName = $derived(
		catalog.find((r) => r.id === selectedResortId)?.name ?? selectedResortId
	);
	const signInHref = $derived.by(() => {
		const query = new SvelteURLSearchParams();
		query.set('resort', selectedResortId);
		if (inputUrl.trim()) query.set('url', inputUrl.trim());
		// Keep the correction-task presets across the sign-in round-trip.
		for (const key of ['fix', 'lat', 'lon', 'name', 'direction', 'fov']) {
			const value = page.url.searchParams.get(key);
			if (value) query.set(key, value);
		}
		return resolve(
			`/login?next=${encodeURIComponent(`${resolve('/contribute/webcam')}?${query}`)}`
		);
	});

	function chooseResort(id: string) {
		invalidateResolved();
		saved = [];
		selectedResortId = id;
		resortQuery = '';
		resortSearchOpen = false;
		void loadResort(id);
		const query = new SvelteURLSearchParams(page.url.search);
		query.set('resort', id);
		// Presets describe a camera in the previous resort; drop them on a manual switch.
		for (const key of ['fix', 'lat', 'lon', 'name', 'direction', 'fov']) query.delete(key);
		void goto(resolve(`/contribute/webcam?${query}${page.url.hash}`), {
			replace: true,
			reset: false
		});
	}

	onMount(async () => {
		void loadMe();
		void loadCatalog(true).then((list) => {
			catalog = (list ?? []).filter((r) => r.built).map(({ id, name }) => ({ id, name }));
		});
		const initial = selectedResortId;
		await loadResort(initial);
		if (resort && initial === selectedResortId && inputUrl && !resolveRequest)
			void resolveUrl(inputUrl);
	});
</script>

<svelte:head>
	<title>{t.contribute.pageTitle}</title>
</svelte:head>

<div
	class="wc fixed inset-0 overflow-x-hidden overflow-y-auto overscroll-contain bg-surface pb-24 font-sans text-ink"
>
	<header class="border-b border-line bg-surface px-4 py-3">
		<div class="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
			<div class="flex min-w-0 items-center gap-2">
				<a
					href={resolve('/(app)/[resort]', { resort: selectedResortId })}
					class="flex h-10 items-center text-sm font-medium text-ink-soft hover:text-ink"
				>
					{t.contribute.backToMap}
				</a>
				<span class="text-line">/</span>
				<h1 class="truncate text-base font-semibold text-ink">{t.contribute.title}</h1>
			</div>

			<div class="relative w-full sm:w-72">
				<label for="resort-search" class="sr-only">{t.contribute.resortSearchLabel}</label>
				<input
					id="resort-search"
					type="search"
					autocomplete="off"
					bind:value={resortQuery}
					onfocus={() => (resortSearchOpen = true)}
					onblur={() => setTimeout(() => (resortSearchOpen = false), 150)}
					placeholder={t.contribute.resortPlaceholder(resortName)}
					class="w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink placeholder:text-ink focus:ring-1 focus:ring-accent focus:outline-none"
				/>
				{#if resortSearchOpen && resortMatches.length}
					<ul
						class="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-line bg-surface shadow-lg"
					>
						{#each resortMatches as r (r.id)}
							<li>
								<button
									type="button"
									class="block w-full truncate px-3 text-left text-sm hover:bg-surface-2"
									onclick={() => chooseResort(r.id)}
								>
									{r.name}
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>

			<div class="flex w-full items-center gap-2 text-xs sm:order-last sm:w-auto">
				{#if accountState === 'loading'}
					<span class="text-ink-soft">{t.contribute.account.checking}</span>
				{:else if accountState === 'error'}
					<button type="button" onclick={loadMe}>
						{t.common.somethingWentWrong} · {t.common.retry}
					</button>
				{:else if accountState === 'off'}
					<span class="text-ink-soft">{t.contribute.account.notConfigured}</span>
				{:else if me}
					{#if me.image}
						<img src={me.image} alt="" class="h-6 w-6 rounded-full border border-line" />
					{/if}
					<span class="text-ink-soft">
						{t.contribute.account.signedInAs} <strong class="text-ink">{me.name}</strong>
					</span>
					<form method="POST" action="/logout?next=/contribute/webcam">
						<button
							type="submit"
							class="rounded-lg border border-line bg-surface-2 px-2.5 py-1 font-medium text-ink hover:bg-surface"
						>
							{t.contribute.account.logOut}
						</button>
					</form>
				{:else}
					<span class="text-ink-soft">{t.contribute.account.notSignedIn}</span>
					<a
						href={signInHref}
						class="rounded-lg bg-accent px-2.5 py-1 font-semibold text-accent-ink hover:opacity-90"
					>
						{t.contribute.account.signInWithOsm}
					</a>
				{/if}
			</div>
		</div>
	</header>

	<main class="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
		<section class="space-y-3 rounded-2xl border border-line bg-surface-2/60 p-4 shadow-sm sm:p-5">
			<h2 class="text-sm font-semibold tracking-wider text-ink uppercase">
				{t.contribute.saved.title(resortName)}
			</h2>
			{#if savedError}
				<p class="text-xs text-bad">{savedError}</p>
			{:else if loadingSaved && !saved.length}
				<p class="text-xs text-ink-soft">{t.common.loading}</p>
			{:else if !saved.length}
				<p class="text-xs text-ink-soft">{t.contribute.saved.empty}</p>
			{/if}
			<ul class="space-y-2">
				{#each saved as w (w.id)}
					<li
						class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3 text-xs"
					>
						<div class="min-w-0">
							<a
								href={w.pageUrl}
								target="_blank"
								rel="external noreferrer"
								class="font-semibold text-ink hover:underline"
							>
								{w.name}
							</a>
							<span class="text-ink-soft">
								· {w.provider}{w.mine ? t.contribute.saved.yours : ''}
							</span>
						</div>
						{#if w.mine}
							<button
								type="button"
								disabled={!!deleting}
								onclick={() => deleteSaved(w)}
								class="font-medium text-bad hover:underline"
							>
								{t.common.delete}
							</button>
						{/if}
					</li>
				{/each}
			</ul>
		</section>

		<section class="space-y-4 rounded-2xl border border-line bg-surface-2/60 p-4 shadow-sm sm:p-5">
			<div class="flex items-center justify-between gap-2">
				<h2 class="flex items-center gap-2 text-sm font-semibold tracking-wider text-ink uppercase">
					<span
						class="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-ink"
					>
						1
					</span>
					{t.contribute.url.title}
				</h2>
			</div>

			<form
				onsubmit={(e) => {
					e.preventDefault();
					resolveUrl(inputUrl);
				}}
				class="flex flex-col gap-2 sm:flex-row"
			>
				<input
					type="url"
					bind:value={inputUrl}
					disabled={saving}
					oninput={invalidateResolved}
					placeholder={t.contribute.url.placeholder}
					required
					class="flex-1 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-soft focus:ring-2 focus:ring-accent focus:outline-none"
				/>
				<button
					type="submit"
					disabled={!resort || saving || resolving || !inputUrl.trim()}
					class="flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition hover:opacity-90 active:scale-95 disabled:opacity-50"
				>
					{#if resolving}
						<svg class="h-4 w-4 animate-spin" viewBox="0 0 24 24">
							<circle
								class="opacity-25"
								cx="12"
								cy="12"
								r="10"
								stroke="currentColor"
								stroke-width="4"
								fill="none"
							/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
						</svg>
						{t.contribute.url.reading}
					{:else}
						{t.contribute.url.read}
					{/if}
				</button>
			</form>

			{#if presetFixUrl}
				<p class="text-xs break-words text-ink-soft">
					{t.contribute.url.currentLink}
					<a
						href={presetFixUrl}
						target="_blank"
						rel="external noopener noreferrer"
						class="underline"
					>
						{presetFixUrl}
					</a>
				</p>
			{/if}

			{#if resortError}
				<p role="alert" class="text-xs text-bad">
					{t.map.unavailable}
					<button type="button" onclick={() => loadResort(selectedResortId)}>
						{t.common.retry}
					</button>
				</p>
			{:else if resolveError}
				<div class="space-y-1 rounded-xl border border-bad/30 bg-bad/10 p-3.5 text-xs text-bad">
					<p class="flex items-center gap-1.5 font-semibold">
						<svg
							class="h-4 w-4"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
						>
							<circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line
								x1="12"
								y1="16"
								x2="12.01"
								y2="16"
							/>
						</svg>
						{t.contribute.url.errorTitle}
					</p>
					<p>{resolveError}</p>
				</div>
			{/if}
		</section>

		{#if resolved}
			<section
				class="space-y-4 rounded-2xl border border-line bg-surface-2/60 p-4 shadow-sm sm:p-5"
			>
				<h2 class="flex items-center gap-2 text-sm font-semibold tracking-wider text-ink uppercase">
					<span
						class="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-ink"
					>
						2
					</span>
					{t.contribute.position.title}
				</h2>

				<div class="grid grid-cols-3 gap-2.5 text-xs">
					<div class="rounded-xl border border-line bg-surface p-2.5">
						<span class="block text-[10px] text-ink-soft uppercase">
							{t.contribute.position.provider}
						</span>
						<span class="font-semibold text-ink capitalize">{resolved.provider}</span>
					</div>
					<div class="rounded-xl border border-line bg-surface p-2.5">
						<span class="block text-[10px] text-ink-soft uppercase">
							{t.contribute.position.picture}
						</span>
						<span class="font-semibold text-ink">
							{t.contribute.position.dimensions(resolved.width, resolved.height)}
						</span>
					</div>
					<div class="rounded-xl border border-line bg-surface p-2.5">
						<span class="block text-[10px] text-ink-soft uppercase">
							{t.contribute.position.elevation}
						</span>
						<span class="font-semibold text-ink">
							{cameraElevation != null ? formatMeters(cameraElevation) : t.common.unknown}
						</span>
					</div>
				</div>

				<div class="text-xs">
					<label for="cam-name" class="mb-1 block font-medium text-ink-soft">
						{t.contribute.position.cameraName}
					</label>
					<input
						id="cam-name"
						type="text"
						bind:value={cameraName}
						maxlength={MAX_CAMERA_NAME_LENGTH}
						class="w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink focus:ring-1 focus:ring-accent focus:outline-none"
					/>
				</div>

				{#if resort}
					<div class="space-y-2">
						<div class="flex items-center justify-between text-xs">
							<span class="font-medium text-ink-soft">
								{t.contribute.position.resortMap(resort.name)}
							</span>
							<span class="font-mono text-ink-soft">
								{t.contribute.position.coords(cameraLat, cameraLon)}
							</span>
						</div>

						<WebcamMap
							{resort}
							bind:lat={cameraLat}
							bind:lon={cameraLon}
							bind:direction={viewingDirection}
							bind:is360
						/>
					</div>
				{/if}

				<div class="space-y-3 rounded-xl border border-line bg-surface p-3.5">
					<div class="flex flex-wrap items-center justify-between gap-3 text-xs">
						<label class="flex cursor-pointer items-center gap-2 font-medium text-ink">
							<input
								type="checkbox"
								bind:checked={is360}
								class="h-4 w-4 rounded border-line text-accent focus:ring-accent"
							/>
							<span>{t.contribute.position.is360}</span>
						</label>
					</div>

					{#if !is360}
						<div class="space-y-2">
							<div class="flex items-center justify-between text-xs">
								<label for="direction-slider" class="font-medium text-ink">
									{t.contribute.position.direction}
								</label>
								<span class="font-semibold text-accent">
									{formatUnit(viewingDirection, 'degree')}
								</span>
							</div>
							<input
								id="direction-slider"
								type="range"
								min="0"
								max="359"
								bind:value={viewingDirection}
								class="w-full accent-violet-600"
							/>
							<div class="flex gap-2">
								{#each [{ l: 'north', a: 0 }, { l: 'east', a: 90 }, { l: 'south', a: 180 }, { l: 'west', a: 270 }] as const as dir (dir.l)}
									<button
										type="button"
										onclick={() => (viewingDirection = dir.a)}
										class="flex-1 rounded border border-line bg-surface-2 py-1 text-xs text-ink hover:bg-surface"
									>
										{t.contribute.position.compassButton(
											t.contribute.position.cardinal[dir.l],
											dir.a
										)}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			</section>

			<section
				class="space-y-3 rounded-2xl border border-line bg-surface-2/60 p-4 shadow-sm sm:p-5"
			>
				<h2 class="flex items-center gap-2 text-sm font-semibold tracking-wider text-ink uppercase">
					<span
						class="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-ink"
					>
						3
					</span>
					{t.contribute.save.titleCamera}
				</h2>
				{#if me}
					<div class="flex flex-wrap items-center gap-3">
						<button
							type="button"
							onclick={saveWebcam}
							disabled={saving || saveMessage?.ok}
							class="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition hover:opacity-90 active:scale-95 disabled:opacity-50"
						>
							{#if saving}
								{t.contribute.save.saving}
							{:else}
								{t.contribute.save.saveCamera}
							{/if}
						</button>
					</div>
				{:else if accountState === 'ready'}
					<p class="text-xs text-ink-soft">
						{t.contribute.save.signInBefore}<a
							href={signInHref}
							class="font-medium text-accent hover:underline"
						>
							{t.contribute.save.signInLink}
						</a>{t.contribute.save.signInAfter}
					</p>
				{:else if accountState === 'off'}
					<p class="text-xs text-ink-soft">
						{t.contribute.save.noAccount}
					</p>
				{/if}
				{#if saveMessage}
					<p class="text-xs font-medium {saveMessage.ok ? 'text-good' : 'text-bad'}" role="status">
						{saveMessage.text}
					</p>
				{/if}
			</section>
		{/if}
	</main>
</div>

<style>
	.wc :global(button),
	.wc :global(a[href]),
	.wc :global(input),
	.wc :global(select) {
		min-height: 40px;
		min-width: 40px;
	}
	.wc :global(a[href]) {
		display: inline-flex;
		align-items: center;
	}
	.wc :global(input[type='range']) {
		min-width: 0;
	}
	.wc :global(input[type='checkbox']) {
		width: 40px;
		height: 40px;
	}
</style>
