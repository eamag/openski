<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { formatDuration, formatMinutes, formatPercent, t } from '#lib/i18n/index.ts';
	import { frameRange, parseFrame } from '#lib/queues/pictures.ts';
	import type { Resort } from '#lib/resort/model.ts';
	import { queues as liveQueues, QueueState } from '#lib/state/queues.svelte.ts';
	import { webcams } from '#lib/state/webcams.svelte.ts';
	import { PEOPLE_COUNT_CAMERA_LIMIT } from '#lib/webcams/catalog.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import QueueProof from '#lib/ui/QueueProof.svelte';

	let { resort }: { resort: Resort } = $props();
	const QUEUE_REFRESH_INTERVAL_MS = 10 * 60_000;
	const replay = $derived(parseFrame(page.url.searchParams.get('queues')));
	// A dated link has its own results and proof URLs. It never writes the live cache.
	const queues = $derived(replay ? new QueueState(replay) : liveQueues);
	const requested = $derived(page.url.searchParams.get('camera'));
	const cameras = $derived(queues.ordered(requested));
	const liftNames = $derived(new Map(resort.data.lifts.map((l) => [l.id, l.name])));
	let expandedCameraId = $state<string | null>(null);

	$effect(() => {
		const id = resort.id;
		const state = queues;
		untrack(() => {
			void webcams.load(id);
			void state.init();
		});
		return () => {
			if (state !== liveQueues) state.reset();
		};
	});

	const frameTimes = $derived(frameRange(Object.values(queues.readings).map((r) => r.frame)));

	$effect(() => {
		if (queues.phase !== 'idle' || !cameras.length || (!queues.enabled && !replay)) return;
		if (queues.attempted && Date.now() - queues.attempted < QUEUE_REFRESH_INTERVAL_MS) return;
		const preferred = requested;
		untrack(() => void queues.check(preferred));
	});
</script>

{#if webcams.loading}
	<p class="pt-8 text-center text-sm text-ink-soft">{t.common.loading}</p>
{:else if !cameras.length}
	<p class="pt-8 text-center text-sm text-ink-soft">
		{replay ? t.now.noArchive : queues.cameras.length ? t.now.noCountable : t.now.noWebcams}
	</p>
{:else}
	{#if replay}
		<p class="mt-3 text-sm font-medium">{t.now.archived(replay.date, replay.time)}</p>
	{/if}
	<div class="mt-3 rounded-3xl bg-surface-2 p-3">
		{#if queues.phase === 'model'}
			<p class="text-sm font-medium">
				{t.now.gettingCounter(formatPercent(queues.progress))}
			</p>
			<div class="mt-2 h-1 overflow-hidden rounded-full bg-line">
				<div
					class="h-full rounded-full bg-accent transition-[width]"
					style:width="{queues.progress * 100}%"
				></div>
			</div>
		{:else if queues.phase !== 'idle'}
			<p class="tabular flex items-center gap-2 text-sm font-medium">
				<span class="size-2 animate-pulse rounded-full bg-accent"></span>
				{queues.phase === 'looking'
					? t.now.lookingForPictures
					: t.now.countingPeople(queues.counted, queues.total)}
			</p>
		{:else}
			<div class="flex items-center gap-3">
				<p class="min-w-0 flex-1 text-[13px] leading-snug text-ink-soft">
					{#if queues.checked && frameTimes}
						<b class="tabular font-semibold text-ink">{t.now.picturesFromTitle(frameTimes)}</b>
						{t.now.picturesFromDesc}
					{:else}
						<b class="font-semibold text-ink">
							{t.now.countPeopleTitle(Math.min(cameras.length, PEOPLE_COUNT_CAMERA_LIMIT))}
						</b>
						{t.now.countPeopleDesc}
					{/if}
				</p>
				<button
					class="flex h-10 shrink-0 items-center gap-1.5 rounded-2xl bg-accent px-3.5 text-sm font-semibold text-accent-ink"
					onclick={() => queues.check(requested)}
				>
					<Icon name="users" size={16} />
					{queues.checked ? t.now.checkAgain : t.now.check}
				</button>
			</div>
		{/if}
		{#if queues.error}
			<p class="mt-2 text-xs text-bad" role="alert">{queues.error}</p>
		{/if}
	</div>

	<ul class="mt-1">
		{#each cameras as camera (camera.osm)}
			{@const r = queues.readings[camera.osm]}
			{@const isProofExpanded = !!r && expandedCameraId === camera.osm}
			<li class="border-t border-line first:border-t-0">
				<button
					class="flex w-full items-center gap-3 py-2.5 text-left"
					aria-expanded={r ? isProofExpanded : undefined}
					disabled={!r && queues.phase !== 'idle'}
					onclick={() => {
						expandedCameraId = isProofExpanded ? null : camera.osm;
						if (!r) void queues.check(camera.osm);
					}}
				>
					<span
						class="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-ink-soft"
					>
						<Icon name="camera" size={17} />
					</span>
					<span class="min-w-0 flex-1">
						<span class="block truncate text-[15px] font-medium">
							{camera.name || t.now.webcam}
						</span>
						<span class="tabular block truncate text-xs text-ink-soft">
							{#if r}
								{t.now.inView(t.now.peopleCount(r.people), r.frame.time)}
							{:else if queues.failed.includes(camera.osm)}
								{t.now.noPictureFromCamera(camera.name)}
							{:else}
								{t.now.notCountedYet}
							{/if}
						</span>
					</span>
					{#if r}
						<span
							class="tabular shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold"
						>
							{t.now.peopleCount(r.people)}
						</span>
						<span
							class="shrink-0 text-ink-soft transition-transform {isProofExpanded
								? 'rotate-90'
								: ''}"
						>
							<Icon name="chevron" size={16} />
						</span>
					{:else if queues.phase === 'idle'}
						<span class="text-xs font-medium text-accent">{t.now.check}</span>
					{/if}
				</button>
				{#each r?.lifts ?? [] as lift (lift.liftId)}
					<p class="mb-1 ml-11 text-xs text-ink-soft">
						{liftNames.get(lift.liftId)}{t.common.separator}{t.now.nearLift(
							t.now.peopleCount(lift.people),
							lift.waitS < 60 ? `<${formatMinutes(1)}` : formatDuration(lift.waitS)
						)}
					</p>
				{/each}
				{#if r && isProofExpanded}
					<QueueProof reading={r} {camera} crop={queues.crops[camera.osm]} />
				{/if}
			</li>
		{/each}
	</ul>

	{#if cameras.length > PEOPLE_COUNT_CAMERA_LIMIT}
		<p class="mt-2 text-[11px] leading-relaxed text-ink-soft">
			{t.now.countLimitNote(PEOPLE_COUNT_CAMERA_LIMIT, cameras.length)}
		</p>
	{/if}
	<p class="mt-2 text-[11px] leading-relaxed text-ink-soft">
		{t.now.peopleDisclaimer}
	</p>
{/if}
{#if !webcams.loading}
	<a
		href={resolve(`/contribute/webcam?resort=${resort.id}`)}
		class="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-line text-sm font-medium"
	>
		<Icon name="camera" size={17} />
		{t.now.addWebcam}
	</a>
{/if}
