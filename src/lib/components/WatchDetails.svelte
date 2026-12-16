<script lang="ts">
  import { mediaImage } from "#lib/anilist";
  import { ANIME_SITES } from "#lib/default-providers";
  import { isTauriRuntime } from "#lib/proxy";
  import type { MediaDetail } from "#lib/types";

  let { detail }: { detail: MediaDetail } = $props();

  const siteLinks = $derived(
    ANIME_SITES.map((site) => ({
      name: site.name,
      url: site.searchUrl.replace("{query}", encodeURIComponent(detail.title)),
    })),
  );

  // Tauri webviews ignore target=_blank; hand the URL to the system browser instead.
  async function openSite(event: MouseEvent, url: string) {
    if (!isTauriRuntime()) return;
    event.preventDefault();
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
  }
</script>

<section id="details" class="details-card">
  {#if mediaImage(detail.posterPath)}
    <img
      class="detail-poster"
      src={mediaImage(detail.posterPath)}
      alt={detail.title}
      width="150"
      height="225"
    />
  {/if}
  <div class="detail-copy">
    <div class="meta-pills">
      {#if detail.voteAverage > 0}
        <span class="pill gold">★ {detail.voteAverage.toFixed(1)}</span>
      {/if}
      {#if detail.releaseDate}
        <span class="pill">{detail.releaseDate.slice(0, 4)}</span>
      {/if}
      {#if detail.runtime}
        <span class="pill">{detail.runtime} min</span>
      {/if}
      {#if detail.imdbId}
        <span class="pill">{detail.imdbId}</span>
      {/if}
      {#each detail.genres as genre (genre.id)}
        <span class="pill">{genre.name}</span>
      {/each}
    </div>

    {#if detail.tagline}
      <p class="tagline">{detail.tagline}</p>
    {/if}
    <p class="overview">{detail.overview}</p>

    <div class="site-links">
      <span>Search on</span>
      {#each siteLinks as site (site.name)}
        <a class="pill" href={site.url} target="_blank" rel="noopener noreferrer" onclick={(e) => openSite(e, site.url)}>
          {site.name} ↗
        </a>
      {/each}
    </div>
  </div>
</section>

{#if detail.cast.length > 0}
  <section class="cast-section">
    <h2>CAST</h2>
    <div class="cast-strip">
      {#each detail.cast as person (person.id)}
        <div class="cast-card">
          <div class="avatar">
            {#if mediaImage(person.profilePath)}
              <img src={mediaImage(person.profilePath)} alt={person.name} width="112" height="112" loading="lazy" />
            {:else}
              <span>{person.name.slice(0, 2).toUpperCase()}</span>
            {/if}
          </div>
          <strong>{person.name}</strong>
          <small>{person.character}</small>
        </div>
      {/each}
    </div>
  </section>
{/if}

<style>
  .details-card {
    margin-top: 1.75rem;
    padding: 1.25rem;
    border-radius: var(--radius-lg);
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    display: flex;
    gap: 1.25rem;
  }

  .detail-poster {
    width: 150px;
    aspect-ratio: 2 / 3;
    border-radius: var(--radius-md);
    object-fit: cover;
    flex-shrink: 0;
  }

  .meta-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    margin-bottom: 0.75rem;
  }

  .pill.gold { color: var(--gold); }

  .site-links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.75rem;
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .site-links a {
    text-decoration: none;
    color: inherit;
  }

  .site-links a:hover {
    color: var(--text);
  }

  .tagline {
    margin: 0 0 0.5rem;
    font-style: italic;
    color: var(--text-muted);
  }

  .overview {
    margin: 0;
    color: var(--text-secondary);
  }

  .cast-section { margin-top: 2rem; }

  .cast-section h2 {
    margin: 0 0 0.85rem;
    font-size: 1.2rem;
  }

  .cast-strip {
    display: flex;
    gap: 0.85rem;
    overflow-x: auto;
    padding-bottom: 0.4rem;
    scrollbar-width: none;
  }

  .cast-strip::-webkit-scrollbar { display: none; }

  .cast-card {
    flex: 0 0 112px;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-size: 0.8rem;
  }

  .avatar {
    width: 112px;
    aspect-ratio: 1;
    border-radius: var(--radius-md);
    overflow: hidden;
    background: var(--bg-card);
    border: 1px solid var(--border);
    display: grid;
    place-items: center;
    font-weight: 700;
    color: var(--text-muted);
  }

  .avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .cast-card small {
    color: var(--text-muted);
    font-size: 0.74rem;
  }

  @media (max-width: 680px) {
    .details-card {
      flex-direction: column;
      padding: 1rem;
      gap: 0.9rem;
    }

    .detail-poster { width: 110px; }
    .cast-card { flex: 0 0 92px; }
    .avatar { width: 92px; }
  }
</style>
