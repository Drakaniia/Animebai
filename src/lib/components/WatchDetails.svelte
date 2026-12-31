<script lang="ts">
  import { countryLabel, isValidImdbId, mediaImage, VALID_COUNTRIES } from "#lib/anilist";
  import { ANIME_SITES } from "#lib/default-providers";
  import { isTauriRuntime } from "#lib/proxy";
  import type { MediaDetail } from "#lib/types";

  let {
    detail,
    imdbId = null,
    certification = null,
  }: {
    detail: MediaDetail;
    imdbId?: string | null;
    certification?: string | null;
  } = $props();

  const effectiveImdb = $derived(imdbId ?? detail.imdbId);
  const effectiveCert = $derived(certification ?? detail.certification ?? null);
  const imdbHref = $derived(
    isValidImdbId(effectiveImdb) ? `https://www.imdb.com/title/${effectiveImdb.trim()}/` : null,
  );
  const anilistHref = $derived(`https://anilist.co/anime/${detail.id}`);
  const malHref = $derived(detail.malId ? `https://myanimelist.net/anime/${detail.malId}` : null);
  const personHref = (id: number, name: string) =>
    `/search?person=${id}&personName=${encodeURIComponent(name)}`;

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
      {#if effectiveCert}
        <span class="pill cert">{effectiveCert}</span>
      {/if}
      {#if imdbHref}
        <a
          class="pill imdb-link"
          href={imdbHref}
          target="_blank"
          rel="noopener noreferrer"
          title={effectiveImdb ?? undefined}
          aria-label={`Open ${detail.title} on IMDb (${effectiveImdb})`}
          onclick={(e) => openSite(e, imdbHref)}
        >IMDb ↗</a>
      {:else if effectiveImdb}
        <span class="pill">{effectiveImdb}</span>
      {/if}
      {#each detail.genres as genre (genre.id)}
        <a class="pill link" href={`/search?type=${detail.mediaType}&genre=${genre.id}`}>{genre.name}</a>
      {/each}
      {#if detail.originCountry}
        {#if VALID_COUNTRIES.has(detail.originCountry)}
          <a class="pill link" href={`/search?country=${detail.originCountry}`}>{countryLabel(detail.originCountry)}</a>
        {:else}
          <span class="pill">{detail.originCountry}</span>
        {/if}
      {/if}
    </div>

    {#if detail.tagline}
      <p class="tagline">{detail.tagline}</p>
    {/if}
    <p class="overview">{detail.overview}</p>

    {#if (detail.crew ?? []).length > 0}
      <div class="meta-line">
        <span class="meta-label">Creators &amp; Staff</span>
        <div class="meta-links">
          {#each detail.crew ?? [] as member (member.id)}
            <a class="inline-link" href={personHref(member.id, member.name)}>
              {member.name} <small>({member.role})</small>
            </a>
          {/each}
        </div>
      </div>
    {/if}

    {#if (detail.studios ?? []).length > 0}
      <div class="meta-line">
        <span class="meta-label">Studios</span>
        <div class="meta-links">
          {#each detail.studios ?? [] as studio (studio.id)}
            <a class="pill link" href={`/search?company=${studio.id}`}>{studio.name}</a>
          {/each}
        </div>
      </div>
    {/if}

    <div class="site-links">
      <span>Links</span>
      <a class="pill link" href={anilistHref} target="_blank" rel="noopener noreferrer" onclick={(e) => openSite(e, anilistHref)}>
        AniList ↗
      </a>
      {#if malHref}
        <a class="pill link" href={malHref} target="_blank" rel="noopener noreferrer" onclick={(e) => openSite(e, malHref)}>
          MAL ↗
        </a>
      {/if}
      {#each siteLinks as site (site.name)}
        <a class="pill link" href={site.url} target="_blank" rel="noopener noreferrer" onclick={(e) => openSite(e, site.url)}>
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
        {#if person.voiceActorId}
          <a class="cast-card" href={personHref(person.voiceActorId, person.name)}>
            <div class="avatar">
              {#if mediaImage(person.profilePath)}
                <img src={mediaImage(person.profilePath)} alt={person.name} width="112" height="112" loading="lazy" />
              {:else}
                <span>{person.name.slice(0, 2).toUpperCase()}</span>
              {/if}
            </div>
            <strong>{person.name}</strong>
            <small>{person.character}</small>
          </a>
        {:else}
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
        {/if}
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

  .pill.gold {
    color: var(--gold);
    font-variant-numeric: tabular-nums;
  }

  .pill.cert {
    border-color: var(--border-strong);
    color: var(--text);
    font-weight: 700;
  }

  .pill.imdb-link {
    background: #f5c518;
    border-color: #f5c518;
    color: #111;
    font-weight: 800;
    text-decoration: none;
    transition: filter 140ms ease;
  }

  .pill.imdb-link:hover { filter: brightness(1.06); }

  .pill.link {
    text-decoration: none;
    color: var(--text-secondary);
    transition: border-color 140ms ease, color 140ms ease;
  }

  .pill.link:hover {
    border-color: var(--cyan);
    color: var(--text);
  }

  .meta-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem 0.75rem;
    margin-top: 0.85rem;
    font-size: 0.82rem;
  }

  .meta-label {
    color: var(--text-muted);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 0.7rem;
  }

  .meta-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 0.75rem;
    align-items: center;
  }

  .inline-link {
    color: var(--text);
    text-decoration: underline;
    text-decoration-color: rgba(148, 163, 184, 0.45);
    text-underline-offset: 3px;
    font-weight: 600;
    transition: color 140ms ease, text-decoration-color 140ms ease;
  }

  .inline-link small {
    color: var(--text-muted);
    font-weight: 400;
  }

  .inline-link:hover {
    color: var(--cyan);
    text-decoration-color: var(--cyan);
  }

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
    padding: 4px 4px 0.4rem;
    margin: -4px -4px 0;
    scrollbar-width: none;
  }

  .cast-strip::-webkit-scrollbar { display: none; }

  .cast-card {
    flex: 0 0 112px;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-size: 0.8rem;
    color: inherit;
    text-decoration: none;
  }

  .cast-card strong {
    overflow-wrap: break-word;
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    transition: color 140ms ease;
  }

  a.cast-card:hover strong { color: var(--cyan); }
  a.cast-card:hover .avatar { border-color: var(--cyan); }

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
    transition: border-color 140ms ease;
  }

  .avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 20%;
  }

  .cast-card small {
    color: var(--text-muted);
    font-size: 0.74rem;
    overflow-wrap: break-word;
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  @media (max-width: 680px) {
    .details-card {
      flex-direction: column;
      padding: 1rem;
      gap: 0.9rem;
    }

    .detail-poster { width: 110px; }
    .pill.link, .pill.imdb-link { min-height: 44px; display: inline-flex; align-items: center; padding-inline: 0.8rem; }
    .inline-link { min-height: 44px; display: inline-flex; align-items: center; gap: 0.25rem; }
    .cast-card { flex: 0 0 92px; }
    .avatar { width: 92px; }
  }
</style>
