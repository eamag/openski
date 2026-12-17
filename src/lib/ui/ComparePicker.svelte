<script lang="ts">
	import { formatMeters, formatUnit, t } from '#lib/i18n/index.ts';
	import type { CatalogResort } from '#lib/resort/catalog.ts';
	import { catalogVertical } from '#lib/resort/catalog-view.ts';
	import Icon from './Icon.svelte';

	let {
		label,
		resorts,
		value,
		onPick
	}: {
		label: string;
		resorts: readonly CatalogResort[];
		value: string;
		onPick: (id: string) => void;
	} = $props();

	const MAX_MATCHES = 6;

	let query = $state('');

	const chosen = $derived(resorts.find((resort) => resort.id === value) ?? null);
	const matches = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return [];
		return resorts
			.filter((resort) => resort.name.toLowerCase().includes(q) || resort.id.includes(q))
			.sort((a, b) => b.km - a.km)
			.slice(0, MAX_MATCHES);
	});

	function pick(id: string) {
		query = '';
		onPick(id);
	}
</script>

{#if chosen}
	<div class="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 px-3.5 py-3">
		<div class="min-w-0 flex-1">
			<p class="truncate text-[15px] font-semibold text-ink">{chosen.name}</p>
			<p class="tabular text-xs text-ink-soft">
				{chosen.country}{t.common.separator}{formatUnit(chosen.km, 'kilometer')}
				{t.common.separator}{formatMeters(catalogVertical(chosen))}
			</p>
		</div>
		<button
			type="button"
			class="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-ink-soft"
			onclick={() => onPick('')}
			aria-label="{t.resorts.compare.clear}: {chosen.name}"
		>
			<Icon name="x" size={15} />
		</button>
	</div>
{:else}
	<label class="flex items-center gap-2 rounded-2xl border border-line bg-surface-2 px-3.5">
		<span class="text-ink-soft"><Icon name="search" size={16} /></span>
		<input
			type="search"
			class="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-soft focus:outline-none"
			placeholder={t.resorts.compare.searchPlaceholder}
			bind:value={query}
			aria-label={label}
		/>
	</label>
	{#if query.trim()}
		{#if matches.length}
			<ul class="mt-1 flex flex-col">
				{#each matches as resort (resort.id)}
					<li>
						<button
							type="button"
							class="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-2"
							onclick={() => pick(resort.id)}
						>
							<span class="min-w-0 flex-1 truncate text-sm text-ink">{resort.name}</span>
							<span class="shrink-0 text-[11px] font-medium text-ink-soft">
								{resort.country}{t.common.separator}{formatUnit(resort.km, 'kilometer')}
							</span>
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="mt-2 px-2 text-xs text-ink-soft">{t.resorts.compare.noMatches(query)}</p>
		{/if}
	{/if}
{/if}
