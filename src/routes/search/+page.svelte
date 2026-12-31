<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import MediaCard from "#lib/components/MediaCard.svelte";
  import SearchFilters from "#lib/components/SearchFilters.svelte";
  import {
    fetchPersonDetail,
    mediaImage,
    mergeSearchItems,
    MIN_RATING_OPTIONS,
    readCompanyIds,
    type RuntimeKey,
    type SearchItem,
    searchOrDiscover,
    type PeriodKey,
    type SearchFilterOptions,
    type SortKey,
    VALID_COUNTRIES,
  } from "#lib/anilist";
  import type { MediaType, PersonDetail } from "#lib/types";

  const VALID_RATINGS = new Set<number>(MIN_RATING_OPTIONS);

  function parseIntParam(raw: string | null): number | undefined {
    if (!raw) return undefined;
    const n = Number(raw);
    return Number.isInteger(n) && n > 0 ? n : undefined;
  }

  function parseMonthParam(raw: string | null): number | undefined {
    const n = parseIntParam(raw);
    return n && n >= 1 && n <= 12 ? n : undefined;
  }

  function parseTypeParam(raw: string | null): "all" | MediaType {
    return raw === "movie" || raw === "tv" ? raw : "all";
  }

  function parseSortParam(raw: string | null): SortKey {
    return raw === "rating" || raw === "views" ? raw : "popular";
  }

  function parsePeriodParam(raw: string | null): PeriodKey {
    return raw === "week" || raw === "month" || raw === "year" ? raw : "all";
  }

  function parseCountryParam(raw: string | null): string {
    const upper = (raw ?? "").trim().toUpperCase();
    return VALID_COUNTRIES.has(upper) ? upper : "";
  }

  function parseMinRatingParam(raw: string | null): number | undefined {
    const n = parseIntParam(raw);
    return n && VALID_RATINGS.has(n) ? n : undefined;
  }

  function parseRuntimeParam(raw: string | null): RuntimeKey {
    return raw === "short" || raw === "medium" || raw === "long" ? raw : "all";
  }

  function formatBirthday(iso: string | null): string {
    if (!iso) return "";
    const parts = iso.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
      new Date(parts[0], parts[1] - 1, parts[2]),
    );
  }

  // Restoring N pages fires N requests (2N for "All"), so cap what the URL can ask for.
  function parsePageParam(raw: string | null): number {
    return Math.min(parseIntParam(raw) ?? 1, 20);
  }

  let query = $state(page.url.searchParams.get("q") ?? "");
  let mediaType = $state<"all" | MediaType>(parseTypeParam(page.url.searchParams.get("type")));
  let genreId = $state<number | undefined>(parseIntParam(page.url.searchParams.get("genre")));
  let country = $state(parseCountryParam(page.url.searchParams.get("country")));
  let minRating = $state<number | undefined>(parseMinRatingParam(page.url.searchParams.get("rating")));
  let runtime = $state<RuntimeKey>(parseRuntimeParam(page.url.searchParams.get("runtime")));
  let personId = $state<number | undefined>(parseIntParam(page.url.searchParams.get("person")));
  let personName = $state(page.url.searchParams.get("personName") ?? "");
  let personDetail = $state<PersonDetail | null>(null);
  let bioExpanded = $state(false);
  let year = $state(page.url.searchParams.get("year") ?? "");
  let month = $state<number | undefined>(parseMonthParam(page.url.searchParams.get("month")));
  let companyIds = $state(readCompanyIds(page.url.searchParams));
  let sort = $state<SortKey>(parseSortParam(page.url.searchParams.get("sort")));
  let period = $state<PeriodKey>(parsePeriodParam(page.url.searchParams.get("period")));

  let results = $state<SearchItem[]>([]);
  let loading = $state(false);
  let error = $state("");
  let pageCount = $state(1);
  let hasMore = $state(false);
  let loadingMore = $state(false);
  let loadMoreError = $state("");

  let lastUrlSearch = page.url.search;
  // Pages to load on the next full fetch; only a URL (initial or Back) asks for more than 1.
  let restorePages = parsePageParam(page.url.searchParams.get("page"));
  let fetchToken = 0;
  let lastRequest: SearchFilterOptions | undefined;

  async function loadMore() {
    if (!lastRequest || loadingMore) return;
    const opts = lastRequest;
    const token = fetchToken;
    const next = pageCount + 1;
    loadingMore = true;
    loadMoreError = "";
    try {
      const res = await searchOrDiscover(opts, next);
      if (token !== fetchToken) return;
      results = mergeSearchItems([...results, ...res.items]);
      hasMore = res.hasMore;
      pageCount = next;
      const params = new URLSearchParams(page.url.search);
      params.set("page", String(next));
      lastUrlSearch = `?${params}`;
      goto(`/search${lastUrlSearch}`, { replace: true, reset: false });
    } catch (err) {
      if (token === fetchToken) loadMoreError = err instanceof Error ? err.message : "Load failed";
    } finally {
      if (token === fetchToken) loadingMore = false;
    }
  }

  $effect(() => {
    const currentSearch = page.url.search;
    if (currentSearch === lastUrlSearch) return;
    lastUrlSearch = currentSearch;

    const params = page.url.searchParams;
    query = params.get("q") ?? "";
    mediaType = parseTypeParam(params.get("type"));
    genreId = parseIntParam(params.get("genre"));
    country = parseCountryParam(params.get("country"));
    minRating = parseMinRatingParam(params.get("rating"));
    runtime = parseRuntimeParam(params.get("runtime"));
    personId = parseIntParam(params.get("person"));
    personName = params.get("personName") ?? "";
    year = params.get("year") ?? "";
    month = parseMonthParam(params.get("month"));
    companyIds = readCompanyIds(params);
    sort = parseSortParam(params.get("sort"));
    period = parsePeriodParam(params.get("period"));
    restorePages = parsePageParam(params.get("page"));
  });

  $effect(() => {
    const pid = personId;
    personDetail = null;
    bioExpanded = false;
    if (!pid) return;
    let cancelled = false;
    fetchPersonDetail(pid)
      .then((info) => {
        if (!cancelled) personDetail = info;
      })
      .catch(() => {
        if (!cancelled) personDetail = null;
      });
    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    const currentQuery = query;
    const currentType = mediaType;
    const currentGenre = genreId;
    const currentCountry = country;
    const currentMinRating = minRating;
    const currentRuntime = runtime;
    const currentPersonId = personId;
    const currentPersonName = personName;
    const currentYear = year.trim();
    const currentMonth = month;
    const currentCompanies = companyIds;
    const currentSort = sort;
    const currentPeriod = period;

    fetchToken++;
    loadingMore = false;
    let cancelled = false;
    loading = true;
    error = "";

    const timer = setTimeout(() => {
      // Keep active filters in the URL so Back from /watch restores this search.
      const validYear = /^\d{4}$/.test(currentYear) ? currentYear : undefined;
      const params = new URLSearchParams(page.url.search);
      if (currentQuery.trim()) params.set("q", currentQuery.trim());
      else params.delete("q");
      if (currentType !== "all") params.set("type", currentType);
      else params.delete("type");
      if (currentGenre) params.set("genre", String(currentGenre));
      else params.delete("genre");
      if (currentCountry) params.set("country", currentCountry);
      else params.delete("country");
      if (currentMinRating) params.set("rating", String(currentMinRating));
      else params.delete("rating");
      if (currentRuntime !== "all") params.set("runtime", currentRuntime);
      else params.delete("runtime");
      if (currentPersonId) {
        params.set("person", String(currentPersonId));
        if (currentPersonName) params.set("personName", currentPersonName);
        else params.delete("personName");
      } else {
        params.delete("person");
        params.delete("personName");
      }
      if (validYear) params.set("year", validYear);
      else params.delete("year");
      if (currentMonth) params.set("month", String(currentMonth));
      else params.delete("month");
      params.delete("provider");
      params.delete("company");
      for (const id of currentCompanies) params.append("company", String(id));
      params.delete("channel");
      if (currentSort !== "popular") params.set("sort", currentSort);
      else params.delete("sort");
      if (currentPeriod !== "all") params.set("period", currentPeriod);
      else params.delete("period");
      params.delete("hd");
      const pages = restorePages;
      restorePages = 1;
      if (pages > 1) params.set("page", String(pages));
      else params.delete("page");
      const qs = params.toString();
      if (qs !== page.url.search.slice(1)) {
        lastUrlSearch = qs ? `?${qs}` : "";
        goto(`/search${lastUrlSearch}`, { replace: true, reset: false });
      }
      const opts: SearchFilterOptions = {
        query: currentQuery,
        mediaType: currentType,
        genreId: currentGenre,
        country: currentCountry || undefined,
        minRating: currentMinRating,
        runtime: currentRuntime !== "all" ? currentRuntime : undefined,
        personId: currentPersonId,
        year: validYear,
        month: currentMonth,
        companyIds: currentCompanies,
        sort: currentSort,
        period: currentPeriod,
      };
      lastRequest = opts;
      loadMoreError = "";
      Promise.all(Array.from({ length: pages }, (_, i) => searchOrDiscover(opts, i + 1)))
        .then((all) => {
          if (cancelled) return;
          results = mergeSearchItems(all.flatMap((res) => res.items));
          hasMore = all[all.length - 1].hasMore;
          pageCount = pages;
        })
        .catch((err) => {
          if (cancelled) return;
          error = err instanceof Error ? err.message : "Search failed";
        })
        .finally(() => {
          if (!cancelled) loading = false;
        });
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  });
</script>

<div class="explore-page">
  <SearchFilters
    bind:query
    bind:mediaType
    bind:genreId
    bind:country
    bind:minRating
    bind:runtime
    bind:year
    bind:month
    bind:sort
    bind:period
    bind:companyIds
    hasPerson={Boolean(personId)}
    personName={personDetail?.name || personName}
    onClearPerson={() => {
      personId = undefined;
      personName = "";
      personDetail = null;
    }}
  />

  {#if personId}
    {@const displayName = personDetail?.name || personName || "Person"}
    {@const avatarUrl = personDetail ? mediaImage(personDetail.profilePath) : null}
    <section class="person-card">
      {#if avatarUrl}
        <img
          class="person-avatar"
          src={avatarUrl}
          alt={displayName}
          width="88"
          height="88"
          loading="lazy"
          decoding="async"
        />
      {:else}
        <div class="person-avatar-fallback" aria-hidden="true">
          {displayName.slice(0, 2).toUpperCase()}
        </div>
      {/if}
      <div class="person-copy">
        <h1>
          {displayName}
          {#if personDetail?.nativeName && personDetail.nativeName !== displayName}
            <span class="person-native">{personDetail.nativeName}</span>
          {/if}
        </h1>
        {#if personDetail}
          {@const meta = [personDetail.knownFor, formatBirthday(personDetail.birthday), personDetail.placeOfBirth]
            .filter(Boolean)
            .join(" · ")}
          {#if meta}
            <p class="person-meta">{meta}</p>
          {/if}
          {#if personDetail.biography}
            <p class="person-bio" class:is-expanded={bioExpanded}>{personDetail.biography}</p>
            {#if personDetail.biography.length > 220}
              <button
                type="button"
                class="bio-toggle"
                aria-expanded={bioExpanded}
                onclick={() => (bioExpanded = !bioExpanded)}
              >
                {bioExpanded ? "Show less" : "Read more"}
              </button>
            {/if}
          {/if}
        {:else}
          <p class="person-meta" role="status" aria-live="polite">Loading profile…</p>
        {/if}
      </div>
    </section>
  {/if}

  {#if error}
    <div class="empty-state">
      <h3>Search unavailable</h3>
      <p>{error}</p>
    </div>
  {:else if loading && results.length === 0}
    <p class="status" role="status" aria-live="polite">Searching...</p>
  {:else if results.length === 0}
    <div class="empty-state">
      <h3>{hasMore ? "No matches on these pages" : "No matching titles"}</h3>
      <p>{hasMore ? "Load more titles or adjust your filters." : "Try a different search term or clear one of your filters."}</p>
    </div>
  {:else}
    <div class="grid" aria-busy={loading}>
      {#each results as item (`${item.mediaType}-${item.id}`)}
        <MediaCard {item} />
      {/each}
    </div>
  {/if}
  {#if hasMore && !error}
    <div class="load-more">
      <button type="button" class="btn btn-secondary" onclick={loadMore} disabled={loading || loadingMore}>
        {loadingMore ? "Loading..." : "Load more"}
      </button>
      {#if loadMoreError}<p class="load-more-error" role="alert">{loadMoreError}</p>{/if}
    </div>
  {/if}
</div>

<style>
  .explore-page { padding: 1.4rem var(--rail-pad) 2rem; }

  .person-card {
    display: flex;
    gap: 1rem;
    align-items: flex-start;
    padding: 1rem 1.2rem;
    margin-bottom: 1.5rem;
    border-radius: var(--radius-lg);
    background: var(--bg-elevated);
    border: 1px solid var(--border);
  }

  .person-avatar {
    width: 88px;
    height: 88px;
    border-radius: var(--radius-md);
    object-fit: cover;
    object-position: center 20%;
    flex-shrink: 0;
  }

  .person-avatar-fallback {
    width: 88px;
    height: 88px;
    border-radius: var(--radius-md);
    background: var(--bg-card);
    border: 1px solid var(--border);
    display: grid;
    place-items: center;
    font-weight: 700;
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .person-copy { min-width: 0; }
  .person-copy h1 {
    margin: 0;
    font-size: 1.35rem;
    overflow-wrap: break-word;
    text-wrap: balance;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.45rem;
  }

  .person-native {
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--text-muted);
  }

  .person-meta { margin: 0.25rem 0 0.5rem; font-size: 0.8rem; color: var(--text-muted); }

  .person-bio {
    margin: 0;
    font-size: 0.86rem;
    color: var(--text-secondary);
    display: -webkit-box;
    line-clamp: 3;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .person-bio.is-expanded {
    display: block;
    line-clamp: unset;
    -webkit-line-clamp: unset;
    overflow: visible;
  }

  .bio-toggle {
    margin-top: 0.35rem;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--cyan);
    font-size: 0.8rem;
    font-weight: 600;
    transition: opacity 140ms ease;
  }

  @media (hover: hover) and (pointer: fine) {
    .bio-toggle:hover { opacity: 0.82; }
  }

  .load-more {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6rem;
    margin-top: 2rem;
  }

  .load-more-error { color: var(--text-muted); font-size: 0.85rem; }

  .status {
    color: var(--text-muted);
    padding-block: 3rem;
    text-align: center;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    font-size: 0.8rem;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10px;
  }

  .grid[aria-busy="true"] {
    opacity: 0.5;
    transition: opacity 160ms ease 300ms;
  }

  @media (max-width: 1180px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  @media (max-width: 880px) { .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  @media (max-width: 600px) {
    .explore-page { padding: 1rem var(--rail-pad) 1.5rem; }
    .person-card { padding: 0.85rem; gap: 0.75rem; }
    .person-avatar, .person-avatar-fallback { width: 64px; height: 64px; }
    .bio-toggle { min-height: 44px; display: inline-flex; align-items: center; }
    .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
