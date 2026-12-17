<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { ResolvedPathname } from '$app/types';
	import { formatMeters, formatNumber, formatUnit, t } from '#lib/i18n/index.ts';
	import type { CatalogResort } from '#lib/resort/catalog.ts';
	import {
		breakdownTotal,
		catalogVertical,
		colourKm,
		FILTER_COLOURS,
		pisteBreakdown,
		type ColourSlice
	} from '#lib/resort/catalog-view.ts';
	import { getPisteColors } from '#lib/resort/difficulty.ts';
	import { loadCatalog } from '#lib/state/catalog.ts';
	import { theme as appearance } from '#lib/state/theme.svelte.ts';
	import ComparePicker from '#lib/ui/ComparePicker.svelte';
	import Icon from '#lib/ui/Icon.svelte';

	interface CompareRow {
		label: string;
		left: string;
		right: string;
		/** Mark the bigger number, which only means something for size and height. */
		emphasis: 'larger' | 'none';
		leftWins: boolean;
		rightWins: boolean;
		dot?: string;
	}

	let resorts = $state.raw<CatalogResort[]>([]);
	let loading = $state(true);
	let failed = $state(false);
	let first = $state(page.url.searchParams.get('a') ?? '');
	let second = $state(page.url.searchParams.get('b') ?? '');

	onMount(async () => {
		const catalog = await loadCatalog(true);
		if (catalog) resorts = catalog.filter((resort) => resort.built);
		else failed = true;
		loading = false;
	});

	const a = $derived(resorts.find((resort) => resort.id === first) ?? null);
	const b = $derived(resorts.find((resort) => resort.id === second) ?? null);
	const chipColors = $derived(getPisteColors(undefined, appearance.dark));

	// Keep the address bar shareable: /compare?a=soelden&b=st-anton-am-arlberg
	$effect(() => {
		const query = new URLSearchParams();
		if (first) query.set('a', first);
		if (second) query.set('b', second);
		const search = query.toString();
		const path = resolve('/(app)/compare');
		// `resolve()` handles the base path; the type can't say so once a query is appended.
		const href = (search ? `${path}?${search}` : path) as ResolvedPathname;
		// A shallow navigation keeps the comparison in the address bar without a reload, and
		// untracked state keeps this effect from reacting to the navigation it just made.
		untrack(() => void goto(href, { shallow: true, replace: true, state: page.state }));
	});

	function slices(resort: CatalogResort): ColourSlice[] {
		return pisteBreakdown(resort, appearance.dark);
	}

	const rows = $derived.by<CompareRow[]>(() => {
		if (!a || !b) return [];
		const km = (value: number) => formatUnit(value, 'kilometer');
		const height = (value: number) => formatMeters(value);
		const row = (
			label: string,
			left: number,
			right: number,
			format: (value: number) => string,
			emphasis: 'larger' | 'none' = 'larger',
			dot?: string
		): CompareRow => ({
			label,
			left: format(left),
			right: format(right),
			emphasis,
			leftWins: left > right,
			rightWins: right > left,
			dot
		});

		const list: CompareRow[] = [
			row(t.resorts.compare.pistes, a.km, b.km, km),
			row(t.resorts.compare.vertical, catalogVertical(a), catalogVertical(b), height),
			row(t.resorts.compare.highest, a.ele[1], b.ele[1], height),
			row(t.resorts.compare.lowest, a.ele[0], b.ele[0], height, 'none'),
			row(t.resorts.compare.lifts, a.lifts, b.lifts, (value) => formatNumber(value))
		];
		for (const colour of FILTER_COLOURS) {
			const left = colourKm(a, colour);
			const right = colourKm(b, colour);
			// A colour neither area really has would only print "0 km" twice.
			if (Math.round(left) === 0 && Math.round(right) === 0) continue;
			list.push(row(t.difficulty.grade[colour], left, right, km, 'larger', chipColors[colour]));
		}
		return list;
	});
</script>

{#snippet columnHeader(resort: CatalogResort)}
	{@const parts = slices(resort)}
	{@const sum = breakdownTotal(parts) || 1}
	<a href={resolve('/(app)/[resort]', { resort: resort.id })} class="min-w-0 text-right">
		<span class="line-clamp-2 block text-[12px] leading-tight font-semibold text-ink">
			{resort.name}
		</span>
		<span class="block text-[11px] font-medium text-ink-soft">{resort.country}</span>
		<span class="mt-1 flex h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
			{#each parts as slice (slice.key)}
				<span style:width="{(slice.km / sum) * 100}%" style:background={slice.color}></span>
			{/each}
		</span>
	</a>
{/snippet}

<svelte:head>
	<title>{t.resorts.compare.title} · openski.org</title>
</svelte:head>

<div class="fixed inset-0 flex flex-col overflow-hidden bg-surface">
	<header
		class="flex shrink-0 items-center gap-3 border-b border-line bg-surface px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-3"
	>
		<a
			href={resolve('/(app)/resorts')}
			class="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-ink"
			aria-label={t.resorts.compare.back}
		>
			<span class="rotate-180"><Icon name="chevron" size={16} /></span>
		</a>
		<div class="min-w-0 flex-1">
			<h1 class="truncate text-lg font-bold tracking-tight text-ink">
				{t.resorts.compare.title}
			</h1>
			<p class="truncate text-xs text-ink-soft">{t.resorts.compare.hint}</p>
		</div>
	</header>

	<main
		class="min-h-0 flex-1 overflow-y-auto px-4 py-4 pb-[calc(env(safe-area-inset-bottom)+2rem)]"
	>
		{#if loading}
			<div class="flex flex-col items-center justify-center py-16 text-center text-ink-soft">
				<span
					class="mb-3 size-6 animate-spin rounded-full border-2 border-accent border-t-transparent"
				></span>
				<p class="text-sm font-medium">{t.resorts.loading}</p>
			</div>
		{:else if failed}
			<div class="rounded-2xl bg-bad/15 p-4 text-center text-sm text-bad">
				{t.resorts.loadError}
			</div>
		{:else}
			<div class="flex flex-col gap-2">
				<div>
					<p class="mb-1 px-1 text-[11px] font-semibold tracking-wide text-ink-soft uppercase">
						{t.resorts.compare.first}
					</p>
					<ComparePicker
						label={t.resorts.compare.first}
						{resorts}
						value={first}
						onPick={(id) => (first = id)}
					/>
				</div>
				<div>
					<p class="mb-1 px-1 text-[11px] font-semibold tracking-wide text-ink-soft uppercase">
						{t.resorts.compare.second}
					</p>
					<ComparePicker
						label={t.resorts.compare.second}
						{resorts}
						value={second}
						onPick={(id) => (second = id)}
					/>
				</div>
			</div>

			{#if a && b}
				<div class="mt-4 overflow-hidden rounded-2xl border border-line">
					<div class="grid grid-cols-[1fr_5rem_5rem] items-end gap-2 bg-surface-2 px-3 py-2.5">
						<span></span>
						{@render columnHeader(a)}
						{@render columnHeader(b)}
					</div>
					<div class="px-3 pb-1">
						{#each rows as row (row.label)}
							<div
								class="grid grid-cols-[1fr_5rem_5rem] items-center gap-2 border-t border-line py-2 text-[13px]"
							>
								<span class="flex min-w-0 items-center gap-1.5 text-ink-soft">
									{#if row.dot}
										<span class="size-2 shrink-0 rounded-full" style:background={row.dot}></span>
									{/if}
									<span class="truncate">{row.label}</span>
								</span>
								<span
									class="tabular text-right {row.emphasis === 'larger' && row.leftWins
										? 'font-semibold text-ink'
										: 'text-ink-soft'}"
								>
									{row.left}
								</span>
								<span
									class="tabular text-right {row.emphasis === 'larger' && row.rightWins
										? 'font-semibold text-ink'
										: 'text-ink-soft'}"
								>
									{row.right}
								</span>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		{/if}
	</main>
</div>
