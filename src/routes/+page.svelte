<script lang="ts">
  import ChannelRow from "#lib/components/ChannelRow.svelte";
  import HeroBanner from "#lib/components/HeroBanner.svelte";
  import MediaCard from "#lib/components/MediaCard.svelte";
  import MediaRow from "#lib/components/MediaRow.svelte";
  import UpcomingRow from "#lib/components/UpcomingRow.svelte";
  import { appStore } from "#lib/state.svelte";
  import { formatProgressSubtitle } from "#lib/storage";
  import { fetchHomeCatalog, type HomeCatalog } from "#lib/anilist";

  let catalog = $state<HomeCatalog | null>(null);
  let loading = $state(true);
  let error = $state("");

  $effect(() => {
    let cancelled = false;
    loading = true;
    error = "";

    fetchHomeCatalog()
      .then((data) => {
        if (cancelled) return;
        catalog = data;
      })
      .catch((err) => {
        if (cancelled) return;
        error = err instanceof Error ? err.message : "Failed to load catalog";
      })
      .finally(() => {
        if (!cancelled) loading = false;
      });

    return () => {
      cancelled = true;
    };
  });
</script>

{#if loading && !catalog}
  <div class="loading-hero" role="status" aria-live="polite">
    <div class="loading-pulse">Loading showcase...</div>
  </div>
{:else if error}
  <div class="container error-wrap">
    <div class="empty-state">
      <h2>Could not load catalog</h2>
      <p>{error}</p>
      <button type="button" class="btn btn-primary" onclick={() => location.reload()}>
        Retry
      </button>
    </div>
  </div>
{:else if catalog}
  <HeroBanner items={catalog.heroMovies} tvItems={catalog.heroTv} />

  <section class="of-browse-rails">
    {#if appStore.progress.length > 0}
      <div class="of-browse-rail">
        <div class="of-browse-rail__head">
          <h2 class="continue-title">CONTINUE WATCHING</h2>
        </div>
        <div class="continue-grid">
          {#each appStore.progress as entry (`${entry.mediaType}-${entry.id}`)}
            <div class="continue-card">
              <MediaCard
                item={{
                  id: entry.id,
                  mediaType: entry.mediaType,
                  title: entry.title,
                  overview: "",
                  posterPath: entry.posterPath,
                  backdropPath: entry.backdropPath,
                  releaseDate: "",
                  voteAverage: 0,
                  genreIds: [],
                }}
                progressRatio={entry.duration > 0 ? entry.position / entry.duration : 0}
                subtitle={formatProgressSubtitle(entry)}
                href={`/watch?type=${entry.mediaType}&id=${entry.id}${
                  entry.season ? `&s=${entry.season}&e=${entry.episode ?? 1}` : ""
                }`}
              />
              <button
                type="button"
                class="continue-dismiss"
                aria-label={`Remove ${entry.title} from Continue Watching`}
                onclick={() => appStore.removeProgress(entry.id, entry.mediaType)}
              >
                ×
              </button>
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <ChannelRow home />

    <UpcomingRow title="Coming Soon" items={catalog.upcoming} />

    {#each catalog.rows as row (row.title)}
      <MediaRow title={row.title} items={row.items} ranked={Boolean(row.ranked)} />
    {/each}

    {#if catalog.rows.length === 0 && catalog.hero.length === 0}
      <div class="empty-state">
        <h2>No titles available</h2>
        <p>Check your network connection, then reload. AniList may be rate-limiting; wait a minute.</p>
      </div>
    {/if}
  </section>
{/if}

<style>
  .loading-hero {
    min-height: 75vh;
    display: grid;
    place-items: center;
    color: var(--text-muted);
    letter-spacing: 0.12em;
    text-transform: uppercase;
    font-size: 0.8rem;
  }

  .error-wrap {
    padding-top: calc(var(--nav-height) + 2rem);
  }

  .of-browse-rails {
    position: relative;
    z-index: 8;
    margin-top: -36px;
    padding-inline: var(--rail-pad);
  }



  .continue-title {
    margin: 0 0 0.75rem;
    color: var(--text);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.105em;
    text-transform: uppercase;
  }

  .continue-grid {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: calc((100% - 40px) / 5);
    gap: 10px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .continue-grid::-webkit-scrollbar {
    display: none;
  }

  .continue-card {
    position: relative;
  }

  .continue-dismiss {
    position: absolute;
    top: 6px;
    right: 40px;
    z-index: 12;
    width: 24px;
    height: 24px;
    border: 0;
    border-radius: 999px;
    background: rgba(5, 8, 17, 0.72);
    color: rgba(255, 255, 255, 0.85);
    font-size: 0.95rem;
    line-height: 1;
    display: grid;
    place-items: center;
    cursor: pointer;
    opacity: 0;
    transition: opacity 160ms ease, background-color 160ms ease;
  }

  .continue-card:hover .continue-dismiss,
  .continue-card:focus-within .continue-dismiss,
  .continue-dismiss:focus-visible {
    opacity: 1;
  }

  .continue-dismiss:hover {
    background: rgba(229, 57, 53, 0.85);
    color: #fff;
  }

  @media (pointer: coarse) {
    .continue-dismiss {
      opacity: 0.9;
      width: 32px;
      height: 32px;
      right: 44px;
    }
  }

  @media (max-width: 1180px) {
    .continue-grid {
      grid-auto-columns: calc((100% - 30px) / 4);
    }
  }

  @media (max-width: 880px) {
    .continue-grid {
      grid-auto-columns: calc((100% - 20px) / 3);
    }
  }

  @media (max-width: 600px) {
    .of-browse-rails {
      margin-top: -18px;
    }

    .continue-grid {
      grid-auto-columns: calc((100% - 10px) / 2);
    }
  }
</style>
