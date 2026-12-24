<script lang="ts">
  import { episodeRanges, mediaImage } from "#lib/anilist";
  import Sheet from "#lib/components/ui/Sheet.svelte";
  import type { Episode, SeasonSummary } from "#lib/types";

  let {
    seasons,
    selectedSeason,
    selectedEpisode,
    episodes,
    fallbackImage = null,
    loading,
    error,
    onSelect,
  }: {
    seasons: SeasonSummary[];
    selectedSeason: number;
    selectedEpisode: number;
    episodes: Episode[];
    fallbackImage?: string | null;
    loading: boolean;
    error: string;
    onSelect: (season: number, episode: number) => void;
  } = $props();

  const CHUNK_SIZE = 50;
  let modalOpen = $state(false);
  let manualRange = $state<number | "all" | null>(null);
  let brokenStills = $state<Record<number, boolean>>({});
  let brokenFallback = $state(false);

  const ranges = $derived(episodeRanges(episodes.length, CHUNK_SIZE));
  const defaultRangeIndex = $derived(
    ranges.length > 0 ? Math.min(ranges.length - 1, Math.floor(Math.max(0, selectedEpisode - 1) / CHUNK_SIZE)) : 0,
  );
  const activeRange = $derived(manualRange === "all" ? "all" : (manualRange ?? defaultRangeIndex));
  const visibleEpisodes = $derived.by(() => {
    if (ranges.length === 0 || (activeRange === "all" && modalOpen)) return episodes;
    const idx = activeRange === "all" ? defaultRangeIndex : Math.min(ranges.length - 1, activeRange);
    const range = ranges[idx];
    return episodes.slice(range.start - 1, range.end);
  });

  $effect(() => {
    episodes;
    manualRange = null;
    brokenStills = {};
  });

  $effect(() => {
    fallbackImage;
    brokenFallback = false;
  });

  function pickEpisode(epNumber: number) {
    onSelect(selectedSeason, epNumber);
    modalOpen = false;
  }
</script>

{#snippet rangeBar(allowAll: boolean)}
  {#if ranges.length > 0}
    <div class="range-pills" role="tablist" aria-label="Episode ranges">
      {#each ranges as r, idx (r.label)}
        <button
          type="button"
          class:active={activeRange === idx}
          onclick={() => (manualRange = idx)}
        >
          {r.label}
        </button>
      {/each}
      {#if allowAll}
        <button
          type="button"
          class:active={activeRange === "all"}
          onclick={() => (manualRange = "all")}
        >
          All
        </button>
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet episodeGrid(list: Episode[])}
  <div class="episode-grid">
    {#each list as ep (ep.id)}
      <button
        type="button"
        class="ep-card"
        class:active={ep.episodeNumber === selectedEpisode}
        onclick={() => pickEpisode(ep.episodeNumber)}
      >
        <div class="ep-still">
          {#if mediaImage(ep.stillPath) && !brokenStills[ep.id]}
            <img
              src={mediaImage(ep.stillPath)}
              alt=""
              width="112"
              height="63"
              loading="lazy"
              onerror={() => (brokenStills[ep.id] = true)}
            />
          {:else if fallbackImage && !brokenFallback}
            <img
              src={fallbackImage}
              alt=""
              width="112"
              height="63"
              loading="lazy"
              onerror={() => (brokenFallback = true)}
            />
          {:else}
            <span>E{ep.episodeNumber}</span>
          {/if}
        </div>
        <div class="ep-info">
          <strong>{ep.episodeNumber}. {ep.name}</strong>
          {#if ep.runtime}
            <small>{ep.runtime}m</small>
          {/if}
          <p class:muted-desc={!ep.overview}>{ep.overview || "No episode description available."}</p>
        </div>
      </button>
    {/each}
  </div>
{/snippet}

<section class="episodes-section">
  <div class="season-bar">
    <h2>EPISODES</h2>
    <div class="season-actions">
      <div class="season-pills">
        {#each seasons as season (season.seasonNumber)}
          <button
            type="button"
            class:active={selectedSeason === season.seasonNumber}
            onclick={() => onSelect(season.seasonNumber, 1)}
          >
            {season.name}
          </button>
        {/each}
      </div>
      {#if !loading && !error && episodes.length > 0}
        <button
          type="button"
          class="view-all-btn"
          onclick={() => (modalOpen = true)}
        >
          View all ({episodes.length})
        </button>
      {/if}
    </div>
  </div>

  {#if loading}
    <p class="muted" role="status" aria-live="polite">Loading episodes...</p>
  {:else if error}
    <div class="empty-state">
      <p>{error}</p>
    </div>
  {:else if episodes.length > 0}
    {@render rangeBar(false)}
    <div class="episodes-scroll">
      {@render episodeGrid(visibleEpisodes)}
    </div>
  {/if}
</section>

<Sheet bind:open={modalOpen} title="Episodes ({episodes.length})" wide>
  {@render rangeBar(true)}
  {@render episodeGrid(visibleEpisodes)}
</Sheet>

<style>
  .episodes-section { margin-top: 1.75rem; }

  .muted {
    color: var(--text-muted);
    padding-block: 2rem;
    text-align: center;
  }

  .season-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 0.9rem;
  }

  .season-bar h2 {
    margin: 0;
    font-size: 1.2rem;
  }

  .season-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  .season-pills,
  .range-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .range-pills {
    margin-bottom: 0.75rem;
  }

  .season-pills button,
  .range-pills button,
  .view-all-btn {
    padding: 0.38rem 0.78rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--bg-elevated);
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  .view-all-btn:hover {
    color: var(--text);
    border-color: var(--border-strong);
  }

  .season-pills button.active,
  .range-pills button.active {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
  }

  .episodes-scroll {
    max-height: 360px;
    overflow-y: auto;
    padding-right: 0.25rem;
    overscroll-behavior: contain;
  }

  .episode-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 0.75rem;
  }

  .ep-card {
    display: flex;
    gap: 0.75rem;
    text-align: left;
    padding: 0.65rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border);
    background: var(--bg-elevated);
  }

  .ep-card.active {
    border-color: var(--accent);
    background: rgba(91, 124, 255, 0.14);
  }

  .ep-still {
    flex: 0 0 112px;
    aspect-ratio: 16 / 9;
    border-radius: 8px;
    overflow: hidden;
    background: var(--bg-card);
    display: grid;
    place-items: center;
    font-weight: 700;
    color: var(--text-muted);
  }

  .ep-still img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .ep-info {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .ep-info strong { font-size: 0.88rem; }
  .ep-info small { font-size: 0.74rem; color: var(--text-muted); }

  .ep-info p {
    margin: 0;
    font-size: 0.78rem;
    color: var(--text-muted);
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .ep-info p.muted-desc {
    opacity: 0.7;
    font-style: italic;
  }

  @media (max-width: 680px) {
    .episode-grid { grid-template-columns: 1fr; }
    .ep-still { flex: 0 0 100px; }
    .season-pills button,
    .range-pills button,
    .view-all-btn {
      min-height: 44px;
      display: inline-flex;
      align-items: center;
    }
  }
</style>
