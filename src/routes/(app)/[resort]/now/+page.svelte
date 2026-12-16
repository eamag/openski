<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { scoreColor, scoreWord, type PisteConditions } from '#lib/conditions/model.ts';
	import { describeCode } from '#lib/conditions/weather.ts';
	import {
		formatMeters,
		formatTemperature,
		formatUnit,
		formatWeekday,
		t
	} from '#lib/i18n/index.ts';
	import { DIFFICULTY_RANK } from '#lib/resort/types.ts';
	import { getNowFilterLevels } from '#lib/resort/difficulty.ts';
	import { app } from '#lib/state/app.svelte.ts';
	import { conditions, DAY_END, DAY_START } from '#lib/state/conditions.svelte.ts';
	import type { SnapshotInput } from '#lib/snapshot.ts';
	import { queues } from '#lib/state/queues.svelte.ts';
	import { frameAt } from '#lib/queues/pictures.ts';
	import { MAX_CAMERA_NAME_LENGTH } from '#lib/webcams/catalog.ts';
	import { route } from '#lib/state/route.svelte.ts';
	import { status } from '#lib/state/status.svelte.ts';
	import HourStrip from '#lib/ui/HourStrip.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import PisteBadge from '#lib/ui/PisteBadge.svelte';
	import WebcamCounts from './WebcamCounts.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';

	type Level = 'all' | 'easy' | 'intermediate' | 'advanced';
	const isLiftsTabRequested =
		page.url.searchParams.get('tab') === 'lifts' || page.url.searchParams.has('queues');
	let tab = $state<'pistes' | 'lifts'>(isLiftsTabRequested ? 'lifts' : 'pistes');
	let level = $state<Level>('all');
	const filterLevels = $derived(getNowFilterLevels(app.country));
	const activeFilterLabel = $derived(filterLevels.find((f) => f.id === level)?.label ?? level);

	const resort = $derived(app.resort);
	const forecast = $derived(conditions.forecast);
	const hour = $derived(conditions.hour);

	$effect(() => {
		ask = { state: 'idle' };
		if (resort) untrack(() => void conditions.load());
	});

	const days = $derived.by(() => {
		if (!forecast || !resort) return [];
		const firstHourOfEachDay = forecast.hours.filter(
			(h, i) => i === 0 || forecast.hours[i - 1].day !== h.day
		);
		return firstHourOfEachDay.map((h) => ({
			day: h.day,
			label:
				h.day === 0
					? t.common.today
					: h.day === 1
						? t.common.tomorrow
						: formatWeekday(h.t, 'short', resort.data.timezone)
		}));
	});

	const cells = $derived(
		forecast && hour
			? forecast.hours.flatMap((h, index) =>
					h.day === hour.day ? [{ index, hour: h.hour, score: h.score }] : []
				)
			: []
	);

	function pickDay(day: number) {
		if (!forecast || !hour) return;
		let closest = -1;
		forecast.hours.forEach((h, i) => {
			if (h.day !== day) return;
			const distance = Math.abs(h.hour - hour.hour);
			if (closest < 0 || distance < Math.abs(forecast.hours[closest].hour - hour.hour)) closest = i;
		});
		if (closest >= 0) conditions.select(closest);
	}

	const compass = (deg: number) => t.now.compass[Math.round(deg / 45) % 8];

	const inLevel = (rank: number) =>
		level === 'all' ||
		(level === 'easy' ? rank <= 1 : level === 'intermediate' ? rank === 2 : rank >= 3);

	const rows = $derived(
		(resort?.data.pistes ?? [])
			.map((piste, index) => ({ piste, index, c: conditions.pistes[index] }))
			.filter(
				(x): x is typeof x & { c: PisteConditions } =>
					!!x.c &&
					x.piste.counted &&
					inLevel(DIFFICULTY_RANK[x.piste.difficulty]) &&
					status.pistes[x.index] !== false
			)
			.sort(
				(a, b) =>
					b.c.score - a.c.score ||
					a.piste.ref.localeCompare(b.piste.ref, undefined, { numeric: true })
			)
	);

	const closedHidden = $derived(
		(resort?.data.pistes ?? []).filter(
			(p, i) => p.counted && inLevel(DIFFICULTY_RANK[p.difficulty]) && status.pistes[i] === false
		).length
	);

	const facts = (c: PisteConditions) =>
		[
			t.conditions.surface[c.surface],
			t.conditions.light[c.lightKind],
			c.windKmh >= 20 ? t.now.windSpeed(formatUnit(c.windKmh, 'kilometer-per-hour')) : null
		]
			.filter(Boolean)
			.join(t.common.separator);

	const picked = $derived.by(() => {
		const sel = app.selection;
		if (!resort || !hour || sel?.kind !== 'piste') return null;
		const c = conditions.pistes[sel.index];
		if (!c) return null;
		const day = conditions.pisteDay(sel.index, hour.day);
		const max = Math.max(...day.map((d) => d.score ?? 0));
		const good = day.filter((d) => (d.score ?? 0) >= max - 4);
		return {
			index: sel.index,
			piste: resort.data.pistes[sel.index],
			c,
			day,
			best: good.length
				? {
						from: good[0].hour,
						to: good[good.length - 1].hour + 1,
						all: good.length === day.length
					}
				: null
		};
	});

	function routeTo(index: number) {
		route.to = { kind: 'piste', index };
		app.selection = null;
		void goto(resolve('/(app)/[resort]/route', { resort: page.params.resort ?? app.lastResort }));
	}

	let ask = $state<{
		state: 'idle' | 'busy' | 'done' | 'error';
		prompt?: string;
		url?: string;
		copied?: boolean;
		message?: string;
	}>({ state: 'idle' });

	function snapshotInput(): SnapshotInput | null {
		if (!resort || !forecast || !hour) return null;
		queues.expire();
		const cameras = Object.values(queues.readings).map(({ name, people, frame }) => ({
			name: name.trim().slice(0, MAX_CAMERA_NAME_LENGTH) || t.now.webcam,
			people,
			frame: frame.time
		}));
		const day = forecast.hours.flatMap((h, k) =>
			h.day === hour.day && h.hour >= DAY_START && h.hour <= DAY_END ? [{ h, k }] : []
		);
		if (!day.length) return null;
		const now = Math.max(
			0,
			day.findIndex(({ k }) => k === conditions.index)
		);
		return {
			resort: resort.id,
			...frameAt(new Date(), resort.data.timezone),
			...(cameras.length ? { cameras } : {}),
			level,
			now,
			hours: day.map(({ h }) => ({
				hour: h.hour,
				score: h.score,
				low: h.low,
				high: h.high,
				windDir: h.windDir,
				cloud: h.cloud,
				snowfall: h.snowfall,
				code: h.code
			})),
			pistes: resort.data.pistes.flatMap((p, i) => {
				const c = conditions.pistes[i];
				if (!p.counted || !c) return [];
				const scores = new Map(conditions.pisteDay(i, hour.day).map((d) => [d.index, d.score]));
				return [
					{
						i,
						open: status.pistes[i] ?? null,
						score: c.score,
						surface: c.surface,
						light: c.lightKind,
						windKmh: c.windKmh,
						temp: c.temp,
						day: day.map(({ k }) => scores.get(k) ?? null)
					}
				];
			}),
			lifts: resort.data.lifts.map((l, i) => {
				const q = queues.byLift[l.id];
				return {
					i,
					open: status.lifts[i] ?? null,
					...(q ? { people: q.people, waitS: q.waitS, frame: q.frame.time } : {})
				};
			})
		};
	}

	async function askAi() {
		const input = snapshotInput();
		if (!input || !resort) return;
		const origin = resort;
		const preference = level === 'all' ? '' : t.now.aiFilterPreference(activeFilterLabel);
		ask = { state: 'busy' };
		try {
			const res = await fetch('/api/snapshot', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(input)
			});
			const body = (await res.json().catch(() => null)) as {
				url?: string;
				message?: string;
			} | null;
			if (resort !== origin) return;
			if (!res.ok || !body?.url) throw new Error(body?.message ?? `error ${res.status}`);
			const prompt = t.now.aiPrompt(
				resort.data.name,
				body.url,
				preference,
				!!input.cameras?.length
			);
			const copied =
				(await navigator.clipboard?.writeText(prompt).then(
					() => true,
					() => false
				)) ?? false;
			if (resort === origin) ask = { state: 'done', prompt, url: body.url, copied };
		} catch (err) {
			if (resort !== origin) return;
			ask = {
				state: 'error',
				message: err instanceof TypeError ? t.now.noConnection : (err as Error).message
			};
		}
	}

	function windDescription(kmh: number): string {
		if (kmh < 12) return t.now.windWord.calm;
		if (kmh < 28) return t.now.windWord.breezy;
		if (kmh < 50) return t.now.windWord.windy;
		return t.now.windWord.stormy;
	}
</script>

{#if resort}
	<Sheet tall collapsible>
		<div class="flex items-center gap-2">
			<div class="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto min-[380px]:gap-1.5">
				{#if tab === 'lifts'}
					<h1 class="flex h-8 items-center text-[17px] font-semibold">{t.now.peopleOnWebcams}</h1>
				{/if}
				{#each tab === 'pistes' ? days : [] as d (d.day)}
					<button
						class="h-8 shrink-0 rounded-full px-2.5 text-[13px] font-medium min-[380px]:px-3 {hour?.day ===
						d.day
							? 'bg-ink text-surface'
							: 'bg-surface-2 text-ink-soft'}"
						aria-pressed={hour?.day === d.day}
						onclick={() => pickDay(d.day)}
					>
						{d.label}
					</button>
				{/each}
			</div>
			<div class="flex shrink-0 rounded-full bg-surface-2 p-0.5">
				{#each ['pistes', 'lifts'] as const as currentTab (currentTab)}
					<button
						class="h-8 rounded-full px-2.5 text-[13px] font-medium capitalize min-[380px]:px-3.5 {tab ===
						currentTab
							? 'bg-surface shadow-sm'
							: 'text-ink-soft'}"
						aria-pressed={tab === currentTab}
						onclick={() => (tab = currentTab)}
					>
						{t.now.tabs[currentTab]}
					</button>
				{/each}
			</div>
		</div>

		{#if tab !== 'lifts' && forecast && hour}
			<div class="mt-3">
				<HourStrip {cells} selected={conditions.index} onselect={(i) => conditions.select(i)} />
			</div>
			<p class="tabular mt-2.5 text-[13px] leading-snug text-ink-soft">
				<b class="font-semibold text-ink">
					{hour.hour}:00{t.common.separator}{describeCode(hour.code)}
				</b>{t.common.separator}{t.now.weatherSummary(
					formatTemperature(hour.high.temp),
					formatMeters(hour.high.ele),
					formatTemperature(hour.low.temp)
				)}{t.common.separator}{t.now.windUpTop(
					formatUnit(hour.high.wind, 'kilometer-per-hour'),
					compass(hour.windDir)
				)}
				{#if hour.snowfall >= 0.1}{t.common.separator}{t.now.snowing}{/if}
			</p>
			<button
				class="mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-surface-2 text-sm font-medium disabled:opacity-60"
				onclick={askAi}
				disabled={ask.state === 'busy'}
			>
				<Icon name="sparkle" size={16} />
				{ask.state === 'busy' ? t.now.makingSnapshot : t.now.askAi}
			</button>
			{#if ask.state === 'done' && ask.prompt}
				<div class="mt-2 rounded-2xl border border-line p-3 text-xs leading-snug">
					<p class="font-medium text-ink">
						{ask.copied ? t.now.copiedPrompt : t.now.openPrompt}
						{t.now.aiPromptHint}
					</p>
					<div class="mt-2 grid grid-cols-2 gap-2">
						<a
							class="flex h-10 items-center justify-center rounded-xl bg-accent font-semibold text-accent-ink"
							href={`https://chatgpt.com/?q=${encodeURIComponent(ask.prompt)}`}
							target="_blank"
							rel="external noopener noreferrer"
						>
							ChatGPT
						</a>
						<a
							class="flex h-10 items-center justify-center rounded-xl bg-accent font-semibold text-accent-ink"
							href={`https://claude.ai/new?q=${encodeURIComponent(ask.prompt)}`}
							target="_blank"
							rel="external noopener noreferrer"
						>
							Claude
						</a>
					</div>
					<a
						class="mt-2 block truncate text-ink-soft underline"
						href={ask.url}
						target="_blank"
						rel="external noreferrer"
					>
						{ask.url}
					</a>
				</div>
			{:else if ask.state === 'error'}
				<p class="mt-2 text-xs text-bad" role="alert">
					{t.now.snapshotError(ask.message ?? '')}
				</p>
			{/if}
		{:else if tab !== 'lifts' && conditions.error}
			<p class="mt-3 rounded-2xl bg-surface-2 px-3 py-3 text-sm text-ink-soft" role="alert">
				{conditions.error}
				<button class="ml-1 font-medium text-accent" onclick={() => conditions.load(true)}>
					{t.common.retry}
				</button>
			</p>
		{:else if tab !== 'lifts'}
			<div class="mt-3 h-12 animate-pulse rounded-2xl bg-surface-2"></div>
			<p class="mt-2.5 text-[13px] text-ink-soft">
				{t.now.calculatingConditions}
			</p>
		{/if}

		{#if tab === 'pistes'}
			{#if picked}
				{@const { piste, c } = picked}
				<div class="mt-3 rounded-3xl border border-line p-3">
					<div class="flex items-center gap-3">
						<PisteBadge difficulty={piste.difficulty} label={piste.ref} size={38} />
						<div class="min-w-0 flex-1">
							<h2 class="truncate text-[15px] leading-tight font-semibold">
								{piste.title ?? resort.pisteName(piste)}
							</h2>
							<p class="tabular text-xs text-ink-soft">
								{formatTemperature(c.temp)}{t.common.separator}{t.now.windSpeed(
									formatUnit(c.windKmh, 'kilometer-per-hour')
								)}
								{#if picked.best}
									{t.common.separator}{picked.best.all
										? t.now.bestAllDay
										: t.now.bestTimeRange(picked.best.from, picked.best.to)}
								{/if}
							</p>
						</div>
						<span
							class="tabular grid h-9 min-w-9 place-items-center rounded-full px-2 text-sm font-bold text-white"
							style:background={scoreColor(c.score)}
						>
							{c.score}
						</span>
						<button
							class="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-ink-soft"
							onclick={() => (app.selection = null)}
							aria-label={t.common.close}
						>
							<Icon name="x" size={16} />
						</button>
					</div>
					<div class="mt-3">
						<HourStrip
							cells={picked.day}
							selected={conditions.index}
							compact
							onselect={(i) => conditions.select(i)}
						/>
					</div>
					<dl class="mt-3 grid grid-cols-3 gap-2">
						{#each [[t.now.factors.snow, t.conditions.surface[c.surface], c.snow, 'snow'], [t.now.factors.light, t.conditions.light[c.lightKind], c.light, 'eye'], [t.now.factors.wind, windDescription(c.windKmh), c.wind, 'wind']] as const as [factorName, word, value, icon] (factorName)}
							<div class="rounded-2xl bg-surface-2 px-2.5 py-2">
								<dt class="flex items-center gap-1 text-[11px] text-ink-soft">
									<Icon name={icon} size={12} />{factorName}
								</dt>
								<dd class="mt-0.5 truncate text-[13px] font-semibold">{word}</dd>
								<div class="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
									<div
										class="h-full rounded-full"
										style:width="{value}%"
										style:background={scoreColor(value)}
									></div>
								</div>
							</div>
						{/each}
					</dl>
					<button
						class="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-sm font-semibold text-accent-ink"
						onclick={() => routeTo(picked.index)}
					>
						<Icon name="route" size={16} />
						{t.now.routeHere}
					</button>
				</div>
			{/if}

			{#if forecast && hour}
				<div class="mt-3 flex items-center gap-0.5">
					{#each filterLevels as opt (opt.id)}
						<button
							class="flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium {level ===
							opt.id
								? 'bg-surface-2 text-ink'
								: 'text-ink-soft'}"
							aria-pressed={level === opt.id}
							onclick={() => (level = opt.id)}
						>
							{#if opt.colorKey}
								<span class="size-2.5 rounded-full" style:background="var(--piste-{opt.colorKey})"
								></span>
							{/if}
							{opt.label}
						</button>
					{/each}
					<span class="ml-auto flex shrink-0 items-center gap-1.5 text-[11px] text-ink-soft">
						{t.conditions.score.poor}
						<span
							class="h-1.5 w-9 rounded-full"
							style:background="linear-gradient(90deg, {[10, 45, 65, 85, 100]
								.map(scoreColor)
								.join(', ')})"
						></span>
						{t.conditions.score.great}
					</span>
				</div>
				<ul class="mt-1">
					{#each rows as { piste, index, c } (piste.id)}
						{@const on = app.selection?.kind === 'piste' && app.selection.index === index}
						<li class="border-t border-line first:border-t-0">
							<button
								class="flex w-full items-center gap-3 py-2 text-left"
								aria-pressed={on}
								onclick={() => (app.selection = on ? null : { kind: 'piste', index })}
							>
								<PisteBadge difficulty={piste.difficulty} label={piste.ref} size={32} />
								<span class="min-w-0 flex-1">
									<span class="block truncate text-[15px] font-medium">
										{piste.title ?? resort.pisteName(piste)}
									</span>
									<span class="block truncate text-xs text-ink-soft">{facts(c)}</span>
								</span>
								<span
									class="tabular grid h-7 min-w-9 shrink-0 place-items-center rounded-full px-2 text-[13px] font-bold text-white"
									style:background={scoreColor(c.score)}
									aria-label={t.now.scoreAria(scoreWord(c.score), c.score)}
								>
									{c.score}
								</span>
							</button>
						</li>
					{:else}
						<li class="py-4 text-sm text-ink-soft">
							{closedHidden ? t.now.allClosedToday : t.now.noPistesOfColour}
						</li>
					{/each}
				</ul>
				{#if closedHidden}
					<p class="mt-2 text-xs text-ink-soft">
						{t.now.pistesReportedClosed(closedHidden)}
					</p>
				{/if}
				<p class="mt-2 text-[11px] leading-relaxed text-ink-soft">
					{t.now.disclaimer}
				</p>
				<p class="mt-1 text-[11px] text-ink-soft">
					{t.now.weatherDataBy}
					<a
						href="https://open-meteo.com/"
						target="_blank"
						rel="external noreferrer"
						class="underline"
					>
						Open-Meteo.com
					</a>.
				</p>
			{/if}
		{:else}
			{#key resort.id}
				<WebcamCounts {resort} />
			{/key}
		{/if}
	</Sheet>
{/if}
