<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { liftIcon, liftTypeLabel } from '#lib/format.ts';
	import {
		formatDistance,
		formatDuration,
		formatMeters,
		formatPercent,
		formatSpeed,
		formatUnit,
		t
	} from '#lib/i18n/index.ts';
	import { degrees } from '#lib/resort/profile.ts';
	import { app } from '#lib/state/app.svelte.ts';
	import { route } from '#lib/state/route.svelte.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';

	const resort = $derived(app.resort);
	const index = $derived(Number(page.params.index));
	const lift = $derived(resort?.data.lifts[index] ?? null);
	const liftCount = $derived(resort?.data.lifts.length ?? 0);

	/** The line a cabin or chair travels: longer than the length on the map. */
	const line = $derived(lift ? Math.hypot(lift.length, lift.top - lift.bottom) : 0);
	const slope = $derived.by(() => {
		if (!lift?.length) return null;
		const pct = ((lift.top - lift.bottom) / lift.length) * 100;
		return t.place.slope(formatPercent(pct / 100), formatUnit(Math.round(degrees(pct)), 'degree'));
	});

	function backToMap() {
		void goto(resolve('/(app)/[resort]', { resort: page.params.resort ?? '' }));
	}

	function showOnMap() {
		app.selection = { kind: 'lift', index };
		backToMap();
	}

	function routeHere() {
		route.to = { kind: 'station', lift: index, station: 0 };
		app.selection = null;
		void goto(resolve('/(app)/[resort]/route', { resort: page.params.resort ?? '' }));
	}
</script>

<svelte:head>
	<title>{lift ? `${lift.name} · ${resort?.data.name ?? ''}` : (resort?.data.name ?? '')}</title>
</svelte:head>

{#if lift}
	<Sheet tall>
		<div class="flex items-start gap-3">
			<span class="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-surface">
				<Icon name={liftIcon(lift.type)} size={24} />
			</span>
			<div class="min-w-0 flex-1">
				<h1 class="truncate text-lg leading-tight font-semibold">{lift.name}</h1>
				<p class="text-sm text-ink-soft">
					{liftTypeLabel(lift)}{#if lift.ref}{t.common.separator}{lift.ref}{/if}
				</p>
			</div>
			<button
				type="button"
				class="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-ink-soft"
				onclick={backToMap}
				aria-label={t.lifts.detail.back}
			>
				<Icon name="x" size={18} />
			</button>
		</div>

		<dl class="mt-3 grid grid-cols-2 gap-2">
			<div class="rounded-2xl bg-surface-2 px-3 py-2">
				<dt class="text-[11px] text-ink-soft">{t.lifts.detail.vertical}</dt>
				<dd class="tabular text-[15px] font-semibold">
					{t.place.up(formatMeters(lift.top - lift.bottom))}
				</dd>
			</div>
			<div class="rounded-2xl bg-surface-2 px-3 py-2">
				<dt class="text-[11px] text-ink-soft">{t.place.length}</dt>
				<dd class="tabular text-[15px] font-semibold">{formatDistance(line)}</dd>
			</div>
			<div class="rounded-2xl bg-surface-2 px-3 py-2">
				<dt class="text-[11px] text-ink-soft">{t.lifts.detail.rideTime}</dt>
				<dd class="tabular text-[15px] font-semibold">{formatDuration(lift.duration)}</dd>
			</div>
			<div class="rounded-2xl bg-surface-2 px-3 py-2">
				<dt class="text-[11px] text-ink-soft">{t.lifts.detail.speed}</dt>
				<dd class="tabular text-[15px] font-semibold">
					{#if lift.duration}{formatSpeed(line / lift.duration)}{:else}–{/if}
				</dd>
			</div>
			<div class="rounded-2xl bg-surface-2 px-3 py-2">
				<dt class="text-[11px] text-ink-soft">{t.place.averageSlope}</dt>
				<dd class="tabular text-[15px] font-semibold">{slope ?? '–'}</dd>
			</div>
			{#if lift.capacity}
				<div class="rounded-2xl bg-surface-2 px-3 py-2">
					<dt class="text-[11px] text-ink-soft">{t.lifts.detail.capacity}</dt>
					<dd class="tabular text-[15px] font-semibold">{t.place.capacity(lift.capacity)}</dd>
				</div>
			{/if}
			<div class="col-span-2 rounded-2xl bg-surface-2 px-3 py-2">
				<dt class="text-[11px] text-ink-soft">{t.lifts.detail.stations}</dt>
				<dd class="tabular text-[15px] font-semibold">
					{formatMeters(lift.bottom)} → {formatMeters(lift.top)}
				</dd>
			</div>
		</dl>

		{#if lift.bubble || lift.heated}
			<p class="mt-2 flex flex-wrap gap-1.5">
				{#if lift.bubble}
					<span class="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium">
						{t.place.bubble}
					</span>
				{/if}
				{#if lift.heated}
					<span class="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium">
						{t.place.heatedSeats}
					</span>
				{/if}
			</p>
		{/if}

		<div class="mt-4 flex gap-2">
			<button
				type="button"
				class="h-11 flex-1 rounded-2xl bg-accent text-sm font-semibold text-accent-ink"
				onclick={routeHere}
			>
				{t.place.routeHere}
			</button>
			<button
				type="button"
				class="h-11 flex-1 rounded-2xl border border-line bg-surface-2 text-sm font-medium text-ink"
				onclick={showOnMap}
			>
				{t.lifts.detail.showOnMap}
			</button>
		</div>

		<p class="mt-3 px-1 text-xs text-ink-soft">{t.lifts.detail.count(index + 1, liftCount)}</p>
	</Sheet>
{:else}
	<Sheet>
		<div class="flex items-center justify-between gap-3">
			<p class="text-sm text-ink-soft">{t.lifts.detail.notFound}</p>
			<button
				type="button"
				class="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-ink-soft"
				onclick={backToMap}
				aria-label={t.common.close}
			>
				<Icon name="x" size={18} />
			</button>
		</div>
	</Sheet>
{/if}
