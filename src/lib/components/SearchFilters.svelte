<script lang="ts">
  import ChannelRow from "#lib/components/ChannelRow.svelte";
  import Menu from "#lib/components/ui/Menu.svelte";
  import Segmented from "#lib/components/ui/Segmented.svelte";
  import {
    COMMON_GENRES,
    MIN_RATING_OPTIONS,
    ORIGIN_COUNTRIES,
    type PeriodKey,
    type RuntimeKey,
    type SortKey,
  } from "#lib/anilist";
  import type { MediaType } from "#lib/types";

  const SORTS = [
    { label: "Most Popular", value: "popular" },
    { label: "Most Viewed", value: "views" },
    { label: "Top Rated", value: "rating" },
  ];
  const RUNTIMES: Array<{ label: string; value: RuntimeKey }> = [
    { label: "Any Length", value: "all" },
    { label: "Under 15m", value: "short" },
    { label: "15–30m", value: "medium" },
    { label: "30m+", value: "long" },
  ];
  const PERIODS = [
    { label: "All Time", value: "all" },
    { label: "This Week", value: "week" },
    { label: "This Month", value: "month" },
    { label: "This Year", value: "year" },
  ];
  const MONTHS = [
    { label: "All Months", value: "" },
    { label: "January", value: "1" },
    { label: "February", value: "2" },
    { label: "March", value: "3" },
    { label: "April", value: "4" },
    { label: "May", value: "5" },
    { label: "June", value: "6" },
    { label: "July", value: "7" },
    { label: "August", value: "8" },
    { label: "September", value: "9" },
    { label: "October", value: "10" },
    { label: "November", value: "11" },
    { label: "December", value: "12" },
  ];

  let {
    query = $bindable(),
    mediaType = $bindable(),
    genreId = $bindable(),
    country = $bindable(),
    minRating = $bindable(),
    runtime = $bindable(),
    year = $bindable(),
    month = $bindable(),
    sort = $bindable(),
    period = $bindable(),
    companyIds = $bindable(),
    hasPerson,
    personName,
    onClearPerson,
  }: {
    query: string;
    mediaType: "all" | MediaType;
    genreId: number | undefined;
    country: string;
    minRating: number | undefined;
    runtime: RuntimeKey;
    year: string;
    month: number | undefined;
    sort: SortKey;
    period: PeriodKey;
    companyIds: number[];
    hasPerson: boolean;
    personName: string;
    onClearPerson: () => void;
  } = $props();

  let showMore = $state(false);
  const queryActive = $derived(Boolean(query.trim()));
  const discoverDisabled = $derived(queryActive || hasPerson);
  const extraActiveCount = $derived(
    (minRating ? 1 : 0) + (runtime !== "all" && !discoverDisabled ? 1 : 0),
  );
</script>

<header class="filters-bar">
  <div class="search-line">
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
    </svg>
    <input
      type="search"
      name="q"
      autocomplete="off"
      class="search-input"
      bind:value={query}
      placeholder="Search titles, AniList ID, or mal:16498…"
      aria-label="Search titles, AniList ID, or MAL ID"
    />
  </div>

  <div class="filter-row">
    <Segmented
      label="Media type"
      bind:value={mediaType}
      options={[
        { label: "All", value: "all" },
        { label: "Series", value: "tv" },
        { label: "Movies", value: "movie" },
      ]}
    />

    <Menu
      label="Filter by genre"
      selected={String(genreId ?? "")}
      items={[{ label: "All Genres", value: "" }, ...COMMON_GENRES.map((g) => ({ label: g.name, value: String(g.id) }))]}
      onselect={(v) => (genreId = v ? Number(v) : undefined)}
    >{COMMON_GENRES.find((g) => g.id === genreId)?.name ?? "All Genres"}</Menu>

    <Menu
      label="Filter by country"
      selected={country}
      disabled={discoverDisabled}
      items={[{ label: "All Countries", value: "" }, ...ORIGIN_COUNTRIES.map((c) => ({ label: c.name, value: c.code }))]}
      onselect={(v) => (country = v)}
    >{discoverDisabled ? "All Countries" : (ORIGIN_COUNTRIES.find((c) => c.code === country)?.name ?? "All Countries")}</Menu>

    <Menu
      label="Sort by"
      selected={sort}
      disabled={discoverDisabled}
      items={SORTS}
      onselect={(v) => (sort = v === "rating" || v === "views" ? v : "popular")}
    >{discoverDisabled ? "Most Popular" : SORTS.find((s) => s.value === sort)?.label}</Menu>

    <Menu
      label="Release period"
      selected={period}
      disabled={discoverDisabled}
      items={PERIODS}
      onselect={(v) => {
        period = v === "week" || v === "month" || v === "year" ? v : "all";
        if (period !== "all") {
          year = "";
          month = undefined;
        }
      }}
    >{discoverDisabled ? "All Time" : PERIODS.find((o) => o.value === period)?.label}</Menu>

    <Menu
      label="Release month"
      selected={String(month ?? "")}
      disabled={discoverDisabled}
      items={MONTHS}
      onselect={(v) => {
        const n = v ? Number(v) : 0;
        month = Number.isInteger(n) && n >= 1 && n <= 12 ? n : undefined;
        if (month) period = "all";
      }}
    >{discoverDisabled ? "All Months" : (MONTHS.find((m) => m.value === String(month ?? ""))?.label ?? "All Months")}</Menu>

    <input
      type="text"
      name="year"
      autocomplete="off"
      class="year-input"
      inputmode="numeric"
      maxlength="4"
      placeholder="Year"
      disabled={discoverDisabled}
      value={year}
      oninput={(e) => {
        year = e.currentTarget.value;
        if (/^\d{4}$/.test(year.trim())) period = "all";
      }}
      aria-label="Release year"
    />

    <button
      type="button"
      class="btn btn-secondary more-toggle"
      aria-expanded={showMore}
      onclick={() => (showMore = !showMore)}
    >
      More filters
      {#if extraActiveCount > 0}
        <span class="more-badge">{extraActiveCount}</span>
      {/if}
    </button>

    {#if hasPerson}
      <button
        type="button"
        class="person-chip"
        aria-label={`Clear person filter: ${personName || "Person"}`}
        onclick={onClearPerson}
      >
        {personName || "Person"} <span aria-hidden="true">×</span>
      </button>
    {/if}
  </div>

  {#if showMore}
    <div class="filter-row filter-row--more">
      <Menu
        label="Minimum score"
        selected={String(minRating ?? "")}
        items={[{ label: "Any Score", value: "" }, ...MIN_RATING_OPTIONS.map((r) => ({ label: `${r}+ ★`, value: String(r) }))]}
        onselect={(v) => (minRating = v ? Number(v) : undefined)}
      >{minRating ? `${minRating}+ ★` : "Any Score"}</Menu>

      <Menu
        label="Filter by episode length"
        selected={runtime}
        disabled={discoverDisabled}
        items={RUNTIMES}
        onselect={(v) => (runtime = v === "short" || v === "medium" || v === "long" ? v : "all")}
      >{discoverDisabled ? "Any Length" : (RUNTIMES.find((r) => r.value === runtime)?.label ?? "Any Length")}</Menu>
    </div>
  {/if}
  <ChannelRow bind:companyIds />
</header>

<style>
  .filters-bar {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    margin-bottom: 1.75rem;
  }

  .search-line {
    display: flex;
    align-items: center;
    gap: 12px;
    border-bottom: 1px solid var(--border-strong);
    padding-bottom: 0.7rem;
    color: var(--text-muted);
    transition: border-color 160ms ease, box-shadow 160ms ease;
  }

  .search-line:focus-within {
    border-bottom-color: var(--cyan);
    box-shadow: 0 2px 0 0 var(--cyan);
  }

  .search-input {
    width: 100%;
    border: 0;
    outline: none;
    background: transparent;
    color: var(--text);
    font-size: 1.15rem;
  }

  .search-input::placeholder { color: var(--text-muted); }

  .filter-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.25rem;
    align-items: center;
  }

  .filter-row--more {
    padding-top: 0.75rem;
    border-top: 1px solid var(--border);
  }

  .more-toggle {
    font-size: 0.84rem;
  }

  .more-badge {
    display: inline-grid;
    place-items: center;
    min-width: 1.2rem;
    height: 1.2rem;
    padding: 0 0.3rem;
    border-radius: 999px;
    background: var(--accent);
    color: #fff;
    font-size: 0.72rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .person-chip {
    border: 1px solid rgba(0, 207, 255, 0.45);
    background: rgba(91, 124, 255, 0.16);
    color: var(--text);
    border-radius: 999px;
    padding: 0.35rem 0.75rem;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease, transform 100ms ease;
  }

  .person-chip:active { transform: scale(0.97); }

  @media (hover: hover) and (pointer: fine) {
    .person-chip:hover {
      background: rgba(91, 124, 255, 0.28);
      border-color: var(--cyan);
    }
  }

  .year-input {
    width: 92px;
    height: 36px;
    padding: 0 0.75rem;
    border-radius: 4px;
    border: 1px solid var(--border);
    background: var(--bg-panel);
    font-size: 0.84rem;
  }


  @media (max-width: 600px) {
    .search-input { font-size: 1rem; min-height: 44px; }
    .year-input { width: 84px; height: 44px; font-size: 1rem; }
  }
</style>
