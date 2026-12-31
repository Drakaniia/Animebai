import type {
  CastMember,
  CrewMember,
  Episode,
  Genre,
  MediaDetail,
  MediaItem,
  MediaType,
  PersonDetail,
  RelatedMedia,
  StudioSummary,
  TmdbMapping,
} from "./types.ts";
import { nextSeasonInfo, toIsoDate, type UpcomingItem } from "./upcoming.ts";

const ANILIST_URL = "https://graphql.anilist.co";

/** AniList genres are strings; ids here are local indexes so the numeric genre filter/URL keep working. */
export const COMMON_GENRES: Genre[] = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Ecchi",
  "Fantasy",
  "Horror",
  "Mahou Shoujo",
  "Mecha",
  "Music",
  "Mystery",
  "Psychological",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
].map((name, i) => ({ id: i + 1, name }));

const GENRE_ID = new Map(COMMON_GENRES.map((g) => [g.name, g.id]));
const GENRE_NAME = new Map(COMMON_GENRES.map((g) => [g.id, g.name]));

export function genreNames(ids: number[], limit = 3): string[] {
  return [...new Set(ids.map((id) => GENRE_NAME.get(id)).filter((n): n is string => !!n))].slice(0, limit);
}

export interface ChannelItem {
  id: string;
  name: string;
  /** AniList studio id. */
  companyId: number;
  logoPath: string | null;
  monogram: string;
}

export const EXPLORE_CHANNELS: ChannelItem[] = [
  { id: "mappa", name: "MAPPA", companyId: 569, logoPath: "/channels/mappa.png", monogram: "MAPPA" },
  { id: "ufotable", name: "ufotable", companyId: 43, logoPath: "/channels/ufotable.png", monogram: "ufo" },
  { id: "kyoani", name: "Kyoto Animation", companyId: 2, logoPath: "/channels/kyoani.png", monogram: "KyoAni" },
  { id: "wit", name: "WIT Studio", companyId: 858, logoPath: "/channels/wit.png", monogram: "WIT" },
  { id: "bones", name: "Bones", companyId: 4, logoPath: "/channels/bones.png", monogram: "BONES" },
  { id: "madhouse", name: "Madhouse", companyId: 11, logoPath: "/channels/madhouse.png", monogram: "MAD" },
  { id: "production-ig", name: "Production I.G", companyId: 10, logoPath: "/channels/production-ig.png", monogram: "I.G" },
  { id: "cloverworks", name: "CloverWorks", companyId: 6222, logoPath: "/channels/cloverworks.png", monogram: "CW" },
  { id: "a1", name: "A-1 Pictures", companyId: 561, logoPath: "/channels/a1.png", monogram: "A-1" },
  { id: "toei", name: "Toei Animation", companyId: 18, logoPath: "/channels/toei.png", monogram: "TOEI" },
  { id: "trigger", name: "Trigger", companyId: 803, logoPath: "/channels/trigger.png", monogram: "TRIGGER" },
  { id: "ghibli", name: "Studio Ghibli", companyId: 21, logoPath: "/channels/ghibli.png", monogram: "Ghibli" },
  { id: "shaft", name: "Shaft", companyId: 44, logoPath: "/channels/shaft.png", monogram: "SHAFT" },
  { id: "pierrot", name: "Studio Pierrot", companyId: 1, logoPath: "/channels/pierrot.jpg", monogram: "Pierrot" },
  { id: "david", name: "David Production", companyId: 287, logoPath: "/channels/david.png", monogram: "DP" },
];

export type SortKey = "popular" | "views" | "rating";
export type PeriodKey = "all" | "week" | "month" | "year";
export type RuntimeKey = "all" | "short" | "medium" | "long";

export const ORIGIN_COUNTRIES = [
  { code: "JP", name: "Japan" },
  { code: "CN", name: "China" },
  { code: "KR", name: "South Korea" },
  { code: "TW", name: "Taiwan" },
  { code: "US", name: "United States" },
] as const;

export const VALID_COUNTRIES = new Set<string>(ORIGIN_COUNTRIES.map((c) => c.code));

export function countryLabel(code: string): string {
  const upper = code.trim().toUpperCase();
  return ORIGIN_COUNTRIES.find((c) => c.code === upper)?.name ?? upper;
}

export const MIN_RATING_OPTIONS = [6, 7, 8, 9] as const;

export interface SearchFilterOptions {
  query: string;
  mediaType: "all" | MediaType;
  genreId?: number;
  country?: string;
  minRating?: number;
  runtime?: RuntimeKey;
  personId?: number;
  year?: string;
  month?: number;
  companyIds?: number[];
  sort?: SortKey;
  period?: PeriodKey;
}

/** Parses direct AniList/MAL IDs or URLs (e.g. "16498", "mal:16498", "al:16498", or anime URLs). */
export function parseIdQuery(query: string): { source: "anilist" | "mal" | "auto"; id: number } | null {
  const trimmed = query.trim();
  if (!trimmed) return null;
  const prefixed = /^(mal|al|anilist):(\d+)$/i.exec(trimmed);
  if (prefixed) {
    const id = Number(prefixed[2]);
    return Number.isSafeInteger(id) && id > 0 ? { source: prefixed[1].toLowerCase() === "mal" ? "mal" : "anilist", id } : null;
  }
  const alUrl = /anilist\.co\/anime\/(\d+)/i.exec(trimmed);
  if (alUrl) {
    const id = Number(alUrl[1]);
    return Number.isSafeInteger(id) && id > 0 ? { source: "anilist", id } : null;
  }
  const malUrl = /myanimelist\.net\/anime\/(\d+)/i.exec(trimmed);
  if (malUrl) {
    const id = Number(malUrl[1]);
    return Number.isSafeInteger(id) && id > 0 ? { source: "mal", id } : null;
  }
  if (/^\d{1,8}$/.test(trimmed)) {
    const id = Number(trimmed);
    return Number.isSafeInteger(id) && id > 0 ? { source: "auto", id } : null;
  }
  return null;
}

/** Matches valid IMDb title IDs (e.g. tt2560140). */
export function isValidImdbId(value: string | null | undefined): value is string {
  return typeof value === "string" && /^tt\d{6,10}$/i.test(value.trim());
}

/** Parses AniZip episode rating strings into a 0–10 score, or 0 when missing/invalid. */
export function parseEpisodeRating(value: unknown): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 && n <= 10 ? n : 0;
}

export interface HomeCatalog {
  hero: MediaItem[];
  heroMovies: MediaItem[];
  heroTv: MediaItem[];
  upcoming: UpcomingItem[];
  rows: Array<{ title: string; items: MediaItem[]; ranked?: boolean }>;
}

/** AniList images are absolute URLs already; this only normalizes empty values. */
export function mediaImage(path: string | null | undefined): string | null {
  return path || null;
}

export function dedupeMedia(items: MediaItem[]): MediaItem[] {
  return items.filter(
    (item, i, all) => all.findIndex((x) => x.id === item.id && x.mediaType === item.mediaType) === i,
  );
}

async function anilist<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(ANILIST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    // AniList 400/500s on explicit nulls (date operators, list args); omit unset variables instead.
    body: JSON.stringify({ query, variables: Object.fromEntries(Object.entries(variables).filter(([, v]) => v != null)) }),
  });
  if (res.status === 429) throw new Error("AniList rate limit reached. Try again in a minute.");
  const body = (await res.json().catch(() => null)) as { data?: T; errors?: Array<{ message: string }> } | null;
  if (!res.ok || !body?.data) {
    throw new Error(body?.errors?.[0]?.message ?? `AniList request failed (${res.status})`);
  }
  return body.data;
}

interface FuzzyDate {
  year: number | null;
  month: number | null;
  day: number | null;
}

interface RawMedia {
  id: number;
  idMal: number | null;
  format: string | null;
  title: { english: string | null; romaji: string | null; native: string | null };
  description: string | null;
  coverImage: { extraLarge: string | null } | null;
  bannerImage: string | null;
  startDate: FuzzyDate | null;
  averageScore: number | null;
  genres: string[] | null;
  trailer: Trailer;
  studios?: { nodes: { id: number }[] };
}

type Trailer = { id: string; site: string } | null;

const CARD_FIELDS = `id idMal format title { english romaji native } description(asHtml: false)
  coverImage { extraLarge } bannerImage startDate { year month day } averageScore genres trailer { id site }`;

function youtubeKey(trailer: Trailer): string | null {
  return trailer?.site === "youtube" ? trailer.id.trim() : null;
}

export function stripHtml(text: string | null | undefined): string {
  return (text ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function fuzzyToIso(d: FuzzyDate | null | undefined): string {
  if (!d?.year) return "";
  const pad = (n: number | null) => String(n ?? 1).padStart(2, "0");
  return `${d.year}-${pad(d.month)}-${pad(d.day)}`;
}

export function mapMedia(raw: RawMedia): MediaItem {
  return {
    id: raw.id,
    mediaType: raw.format === "MOVIE" ? "movie" : "tv",
    title: raw.title.english || raw.title.romaji || raw.title.native || "Untitled",
    overview: stripHtml(raw.description),
    posterPath: raw.coverImage?.extraLarge ?? null,
    backdropPath: raw.bannerImage ?? null,
    releaseDate: fuzzyToIso(raw.startDate),
    voteAverage: raw.averageScore ? raw.averageScore / 10 : 0,
    genreIds: (raw.genres ?? []).map((g) => GENRE_ID.get(g)).filter((id): id is number => !!id),
    trailerKey: youtubeKey(raw.trailer),
  };
}

const mapAll = (list: RawMedia[] | undefined) => dedupeMedia((list ?? []).map(mapMedia));

function currentSeason(now: Date): { season: string; year: number } {
  const seasons = ["WINTER", "SPRING", "SUMMER", "FALL"];
  return { season: seasons[Math.floor(now.getUTCMonth() / 3)], year: now.getUTCFullYear() };
}

export async function fetchHomeCatalog(now = new Date()): Promise<HomeCatalog> {
  // One aliased request: AniList rate-limits per request, not per field.
  const list = (alias: string, args: string, perPage = 20) =>
    `${alias}: Page(perPage: ${perPage}) { media(type: ANIME, isAdult: false, ${args}) { ${CARD_FIELDS} } }`;
  const data = await anilist<Record<string, { media: RawMedia[] }>>(
    `query ($season: MediaSeason, $year: Int) {
      ${list("trending", "sort: TRENDING_DESC, format_not: MOVIE")}
      ${list("trendingMovies", "sort: TRENDING_DESC, format: MOVIE", 10)}
      ${list("season", "sort: POPULARITY_DESC, season: $season, seasonYear: $year")}
      ${list("popular", "sort: POPULARITY_DESC")}
      ${list("top", "sort: SCORE_DESC", 10)}
      ${list("movies", "sort: SCORE_DESC, format: MOVIE", 10)}
      ${list("upcoming", "sort: POPULARITY_DESC, status: NOT_YET_RELEASED", 14)}
    }`,
    currentSeason(now),
  );
  const withArt = (items: MediaItem[]) => items.filter((i) => i.backdropPath || i.posterPath).slice(0, 10);
  const heroTv = withArt(mapAll(data.trending?.media));
  const heroMovies = withArt(mapAll(data.trendingMovies?.media));
  const upcoming: UpcomingItem[] = mapAll(data.upcoming?.media).map((item) => ({
    ...item,
    releaseKind: item.mediaType === "movie" ? "cinema" : "tv",
  }));
  return {
    hero: heroTv.length > 0 ? heroTv : heroMovies,
    heroMovies,
    heroTv,
    upcoming,
    rows: [
      { title: "Trending Now", items: mapAll(data.trending?.media) },
      { title: "Popular This Season", items: mapAll(data.season?.media) },
      { title: "All-Time Popular", items: mapAll(data.popular?.media) },
      { title: "Top Rated Anime", items: mapAll(data.top?.media), ranked: true },
      { title: "Top Rated Movies", items: mapAll(data.movies?.media), ranked: true },
    ],
  };
}

export async function fetchUpcomingCatalog(
  now = new Date(),
): Promise<{ items: UpcomingItem[]; airing: UpcomingItem[] }> {
  const next = nextSeasonInfo(now);
  const fromSec = Math.floor(now.getTime() / 1000);
  const toSec = fromSec + 7 * 86_400;
  const list = (alias: string, args: string, perPage = 24) =>
    `${alias}: Page(perPage: ${perPage}) { media(type: ANIME, isAdult: false, ${args}) { ${CARD_FIELDS} } }`;

  const data = await anilist<{
    upcomingMovies?: { media: RawMedia[] };
    upcomingTv?: { media: RawMedia[] };
    nextSeason?: { media: RawMedia[] };
    airing?: { airingSchedules: Array<{ episode: number; airingAt: number; media: RawMedia | null }> };
  }>(
    `query ($nextSeason: MediaSeason, $nextYear: Int, $fromSec: Int, $toSec: Int) {
      ${list("upcomingMovies", "status: NOT_YET_RELEASED, format: MOVIE, sort: POPULARITY_DESC", 20)}
      ${list("upcomingTv", "status: NOT_YET_RELEASED, format_not: MOVIE, sort: POPULARITY_DESC", 24)}
      ${list("nextSeason", "season: $nextSeason, seasonYear: $nextYear, sort: POPULARITY_DESC", 24)}
      airing: Page(perPage: 40) {
        airingSchedules(airingAt_greater: $fromSec, airingAt_lesser: $toSec, sort: TIME) {
          episode airingAt media { ${CARD_FIELDS} isAdult type }
        }
      }
    }`,
    { nextSeason: next.season, nextYear: next.year, fromSec, toSec },
  );

  const toUpcoming = (rawList: RawMedia[] | undefined): UpcomingItem[] =>
    mapAll(rawList).map((item) => ({
      ...item,
      releaseKind: item.mediaType === "movie" ? "cinema" : "tv",
    }));

  const seen = new Set<string>();
  const items: UpcomingItem[] = [];
  for (const item of [
    ...toUpcoming(data.upcomingMovies?.media),
    ...toUpcoming(data.upcomingTv?.media),
    ...toUpcoming(data.nextSeason?.media),
  ]) {
    const key = `${item.mediaType}:${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }

  const airing: UpcomingItem[] = [];
  for (const slot of data.airing?.airingSchedules ?? []) {
    const m = slot.media as (RawMedia & { isAdult?: boolean; type?: string }) | null;
    if (!m || m.isAdult || (m.type && m.type !== "ANIME")) continue;
    const mapped = mapMedia(m);
    airing.push({
      ...mapped,
      releaseDate: toIsoDate(new Date(slot.airingAt * 1000)),
      releaseKind: mapped.mediaType === "movie" ? "cinema" : "tv",
      airingAt: slot.airingAt,
      nextEpisode: slot.episode,
    });
  }

  return { items, airing };
}

interface RawRelationEdge {
  relationType: string | null;
  node: (RawMedia & { type?: string | null }) | null;
}

interface RawStaffEdge {
  role: string | null;
  node: { id: number; name: { full: string }; image: { medium: string | null } | null } | null;
}

interface RawDetail extends RawMedia {
  episodes: number | null;
  duration: number | null;
  status: string | null;
  countryOfOrigin: string | null;
  nextAiringEpisode: { episode: number } | null;
  streamingEpisodes: Array<{ title: string | null; thumbnail: string | null }> | null;
  studios?: { nodes: StudioSummary[] };
  staff: { edges: RawStaffEdge[] } | null;
  characters: {
    edges: Array<{
      node: { id: number; name: { full: string }; image: { medium: string | null } | null };
      voiceActors: Array<{ id: number; name: { full: string }; image: { medium: string | null } | null }>;
    }>;
  } | null;
  relations: { edges: RawRelationEdge[] } | null;
  recommendations: { nodes: Array<{ mediaRecommendation: RawMedia | null }> } | null;
}

const KEY_STAFF_ROLES = /^(original creator|director|chief director|series composition|script|character design|music|art director)\b/i;

/** Deduplicates key anime staff credits, combining roles per person up to 6 entries. */
export function mapCrew(edges: RawStaffEdge[] | null | undefined): CrewMember[] {
  const byId = new Map<number, CrewMember>();
  for (const edge of edges ?? []) {
    const node = edge.node;
    const role = (edge.role ?? "").replace(/\s*\([^)]*\)\s*/g, "").trim();
    if (!node || !role || !KEY_STAFF_ROLES.test(role)) continue;
    const existing = byId.get(node.id);
    if (existing) {
      if (!existing.role.split(" / ").includes(role)) existing.role = `${existing.role} / ${role}`;
    } else if (byId.size < 6) {
      byId.set(node.id, {
        id: node.id,
        name: node.name.full,
        role,
        profilePath: node.image?.medium ?? null,
      });
    }
  }
  return [...byId.values()];
}

const RELATION_LABELS: Record<string, string> = {
  PREQUEL: "Prequel",
  SEQUEL: "Sequel",
  PARENT: "Parent Story",
  SIDE_STORY: "Side Story",
  SPIN_OFF: "Spin-Off",
  ALTERNATIVE: "Alternative",
  SUMMARY: "Summary",
  COMPILATION: "Compilation",
  CONTAINS: "Contains",
  OTHER: "Related",
};
const RELATION_ORDER = Object.keys(RELATION_LABELS);

/** Filters AniList relation edges to anime entries, sorted with prequels/sequels first and deduplicated by id. */
export function mapRelations(edges: RawRelationEdge[] | null | undefined): RelatedMedia[] {
  const valid = (edges ?? []).filter(
    (e): e is { relationType: string; node: RawMedia & { type: string } } =>
      !!e.node && e.node.type === "ANIME" && !!e.relationType && e.relationType in RELATION_LABELS,
  );
  valid.sort((a, b) => RELATION_ORDER.indexOf(a.relationType) - RELATION_ORDER.indexOf(b.relationType));
  const seen = new Set<number>();
  const out: RelatedMedia[] = [];
  for (const edge of valid) {
    if (seen.has(edge.node.id)) continue;
    seen.add(edge.node.id);
    out.push({ ...mapMedia(edge.node), relation: RELATION_LABELS[edge.relationType] });
  }
  return out;
}

const DETAIL_QUERY = `query ($id: Int) { Media(id: $id, type: ANIME) {
  ${CARD_FIELDS} episodes duration status countryOfOrigin nextAiringEpisode { episode }
  studios(isMain: true) { nodes { id name } }
  staff(sort: [RELEVANCE, ID], perPage: 16) {
    edges { role node { id name { full } image { medium } } }
  }
  streamingEpisodes { title thumbnail }
  characters(sort: [ROLE, RELEVANCE, ID], perPage: 12) {
    edges { node { id name { full } image { medium } } voiceActors(language: JAPANESE, sort: [RELEVANCE, ID]) { id name { full } image { medium } } }
  }
  relations { edges { relationType(version: 2) node {
    type id format title { english romaji native } coverImage { extraLarge } bannerImage startDate { year month day } averageScore genres
  } } }
  recommendations(sort: RATING_DESC, perPage: 12) { nodes { mediaRecommendation {
    id format title { english romaji native } coverImage { extraLarge } bannerImage startDate { year month day } averageScore genres
  } } }
} }`;

// Detail and episode list come from the same AniList record; share one request per title.
const detailCache = new Map<number, Promise<RawDetail>>();

function fetchRawDetail(id: number): Promise<RawDetail> {
  let pending = detailCache.get(id);
  if (!pending) {
    pending = anilist<{ Media: RawDetail }>(DETAIL_QUERY, { id }).then((d) => d.Media);
    pending.catch(() => detailCache.delete(id));
    detailCache.set(id, pending);
  }
  return pending;
}

/** Warms the detail cache so the watch page opens without waiting on AniList. */
export function prefetchMediaDetail(id: number): void {
  if (id > 0) fetchRawDetail(id).catch(() => {});
}

/** Aired/known episode count: finished shows report `episodes`, airing ones only the next episode number. */
export function episodeCount(raw: Pick<RawDetail, "format" | "episodes" | "nextAiringEpisode" | "streamingEpisodes">): number {
  if (raw.format === "MOVIE") return 1;
  if (raw.nextAiringEpisode) return Math.max(1, raw.nextAiringEpisode.episode - 1);
  return raw.episodes || raw.streamingEpisodes?.length || 1;
}

const JIKAN_URL = "https://api.jikan.moe/v4/anime/";
const jikanCache = new Map<number, Promise<number | null>>();
const ANIZIP_URL = "https://api.ani.zip/mappings?anilist_id=";
const KITSU_URL = "https://kitsu.io/api/edge";
// shortcut: caps Kitsu fallback at 200 episodes (10 pages × 20) to avoid stalling long-runners; upgrade to lazy per-range fetch if needed.
const MAX_KITSU_PAGES = 10;
export interface AniZipData {
  mappings?: { anilist_id?: number; themoviedb_id?: string | number; kitsu_id?: string | number; imdb_id?: string | null; type?: string };
  episodes?: Record<string, AniZipEpisode>;
}

const anizipCache = new Map<number, Promise<AniZipData | null>>();
const kitsuCache = new Map<number, Promise<Record<string, AniZipEpisode> | null>>();
const kitsuRatingCache = new Map<number, Promise<string | null>>();

export interface AniZipEpisode {
  seasonNumber?: number;
  episodeNumber?: number;
  title?: Record<string, string | undefined>;
  overview?: string;
  summary?: string;
  image?: string;
  runtime?: number;
  length?: number;
  airDate?: string;
  airdate?: string;
  rating?: string | number | null;
}

/** MyAnimeList's total episode count via Jikan; null when unknown or the request fails. */
function fetchJikanEpisodes(malId: number): Promise<number | null> {
  let pending = jikanCache.get(malId);
  if (!pending) {
    // Jikan is slow and rate-limited; never let it stall the episode list. Failures aren't cached so a later visit retries.
    pending = fetch(`${JIKAN_URL}${malId}`, { signal: AbortSignal.timeout(5000) })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: { data?: { episodes?: number | null } } | null) => body?.data?.episodes ?? null)
      .catch(() => {
        jikanCache.delete(malId);
        return null;
      });
    jikanCache.set(malId, pending);
  }
  return pending;
}

/** Per-episode metadata (thumbnails, titles, overviews) from AniZip; null on failure so AniList data still renders. */
export function fetchAniZip(anilistId: number): Promise<AniZipData | null> {
  let pending = anizipCache.get(anilistId);
  if (!pending) {
    pending = fetch(`${ANIZIP_URL}${anilistId}`, { signal: AbortSignal.timeout(5000) })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .catch(() => {
        anizipCache.delete(anilistId);
        return null;
      });
    anizipCache.set(anilistId, pending);
  }
  return pending;
}

/** Split AniList entries can start midway through a TV season. Never guess missing coordinates. */
export function tmdbMapping(
  data: AniZipData | null, anilistId: number, type: MediaType, episode: number,
): TmdbMapping | undefined {
  const ids = data?.mappings;
  const id = Number(ids?.themoviedb_id);
  if (ids?.anilist_id !== anilistId || !Number.isSafeInteger(id) || id <= 0) return;
  if (type === "movie") return ids.type === "MOVIE" ? { id } : undefined;
  if (ids.type !== "TV") return;
  const ep = data?.episodes?.[String(episode)];
  const season = ep?.seasonNumber;
  const number = ep?.episodeNumber;
  if (!season || !Number.isSafeInteger(season) || season < 1) return;
  if (!number || !Number.isSafeInteger(number) || number < 1) return;
  return { id, season, episode: number };
}

/**
 * Hybrid count: AniList often lacks or under-reports episodes for finished long-runners, so take the larger of
 * AniList and MAL. Airing shows keep AniList's aired count since MAL's total includes unaired episodes.
 */
export async function resolveEpisodeCount(raw: Parameters<typeof episodeCount>[0] & { idMal: number | null }): Promise<number> {
  const base = episodeCount(raw);
  if (raw.format === "MOVIE" || raw.nextAiringEpisode || !raw.idMal) return base;
  return Math.max(base, (await fetchJikanEpisodes(raw.idMal)) ?? 0);
}

function titleCase(value: string | null): string {
  return (value ?? "").toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

/** Extracts a validated IMDb title ID from AniZip mappings when present. */
export function imdbIdFromAniZip(data: AniZipData | null): string | null {
  const id = data?.mappings?.imdb_id?.trim();
  return isValidImdbId(id) ? id : null;
}

/** Age rating (G/PG/R/R18) from Kitsu using a known Kitsu ID; null on failure. */
export function fetchKitsuAgeRating(kitsuId: string | number | undefined): Promise<string | null> {
  const id = Number(kitsuId);
  if (!Number.isSafeInteger(id) || id <= 0) return Promise.resolve(null);
  let pending = kitsuRatingCache.get(id);
  if (!pending) {
    pending = fetch(`${KITSU_URL}/anime/${id}?fields[anime]=ageRating`, { signal: AbortSignal.timeout(5000) })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: { data?: { attributes?: { ageRating?: string | null } } } | null) => {
        const rating = body?.data?.attributes?.ageRating?.trim();
        return rating || null;
      })
      .catch(() => {
        kitsuRatingCache.delete(id);
        return null;
      });
    kitsuRatingCache.set(id, pending);
  }
  return pending;
}

export async function fetchMediaDetail(id: number): Promise<MediaDetail> {
  const raw = await fetchRawDetail(id);
  const item = mapMedia(raw);
  // Sync AniList count only: the Jikan lookup would delay the title and video. The episode list resolves it separately.
  const epCount = episodeCount(raw);
  const cast: CastMember[] = (raw.characters?.edges ?? []).map((e) => ({
    id: e.node.id,
    voiceActorId: e.voiceActors[0]?.id ?? null,
    name: e.voiceActors[0]?.name.full ?? e.node.name.full,
    character: e.node.name.full,
    profilePath: e.node.image?.medium ?? null,
  }));
  const studios = (raw.studios?.nodes ?? []).slice(0, 6).map((s) => ({ id: s.id, name: s.name }));
  return {
    ...item,
    tagline: raw.title.native && raw.title.native !== item.title ? raw.title.native : "",
    runtime: raw.duration,
    status: titleCase(raw.status),
    genres: item.genreIds.map((gid) => ({ id: gid, name: GENRE_NAME.get(gid) ?? "" })),
    trailerKey: item.trailerKey ?? null,
    imdbId: null,
    malId: raw.idMal,
    originCountry: raw.countryOfOrigin?.trim().toUpperCase() || null,
    studios,
    crew: mapCrew(raw.staff?.edges),
    cast,
    seasons:
      item.mediaType === "tv"
        ? [{ seasonNumber: 1, name: "Episodes", episodeCount: epCount, airDate: item.releaseDate || null, posterPath: item.posterPath }]
        : [],
    relations: mapRelations(raw.relations?.edges),
    recommendations: mapAll(
      (raw.recommendations?.nodes ?? []).map((n) => n.mediaRecommendation).filter((m): m is RawMedia => !!m),
    ),
  };
}

/** Builds 1..N episodes, merging AniList `streamingEpisodes` with optional AniZip metadata. */
export function buildEpisodes(
  count: number,
  streaming: RawDetail["streamingEpisodes"],
  runtime: number | null,
  anizip: Record<string, AniZipEpisode> | null = null,
): Episode[] {
  const known = new Map<number, { name: string; still: string | null }>();
  for (const ep of streaming ?? []) {
    const match = /^Episode\s+(\d+)\s*-\s*(.*)$/i.exec(ep.title ?? "");
    if (match) known.set(Number(match[1]), { name: match[2].trim(), still: ep.thumbnail });
  }
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const az = anizip?.[String(n)];
    // Some split seasons receive the original show's entire streaming list from AniList.
    const al = known.size > count && az?.episodeNumber && az.episodeNumber !== n ? undefined : known.get(n);
    const azTitle = az?.title?.en?.trim() || az?.title?.["x-jat"]?.trim() || az?.title?.ja?.trim() || "";
    return {
      id: n,
      seasonNumber: 1,
      episodeNumber: n,
      name: al?.name || azTitle || `Episode ${n}`,
      overview: (az?.overview || az?.summary || "").trim(),
      stillPath: al?.still || az?.image || null,
      runtime: runtime ?? az?.runtime ?? az?.length ?? null,
      airDate: az?.airDate || az?.airdate || null,
      voteAverage: parseEpisodeRating(az?.rating),
    };
  });
}

export interface EpisodeRange {
  start: number;
  end: number;
  label: string;
}

/** Splits 1..total into chunks of `size` (only when `total > size`) for long-running anime jump pills. */
export function episodeRanges(total: number, size = 50): EpisodeRange[] {
  if (total <= size || size <= 0) return [];
  const ranges: EpisodeRange[] = [];
  for (let start = 1; start <= total; start += size) {
    const end = Math.min(total, start + size - 1);
    ranges.push({ start, end, label: `${start}–${end}` });
  }
  return ranges;
}

interface KitsuEpisodeNode {
  attributes?: {
    number?: number | null;
    canonicalTitle?: string | null;
    titles?: Record<string, string | undefined>;
    synopsis?: string | null;
    description?: string | null;
    thumbnail?: { original?: string | null; large?: string | null; medium?: string | null } | null;
    length?: number | null;
    airdate?: string | null;
  };
}

/** Per-episode fallback metadata from Kitsu via AniList ID mapping; null on failure so AniList/AniZip still render. */
export function fetchKitsuEpisodes(
  anilistId: number,
  knownKitsuId?: string | number,
  maxEpisodes = 200,
): Promise<Record<string, AniZipEpisode> | null> {
  let pending = kitsuCache.get(anilistId);
  if (!pending) {
    pending = (async () => {
      let kitsuId = knownKitsuId != null && Number(knownKitsuId) > 0 ? String(knownKitsuId) : "";
      if (!kitsuId) {
        const res = await fetch(
          `${KITSU_URL}/mappings?filter[externalSite]=anilist/anime&filter[externalId]=${anilistId}&include=item`,
          { signal: AbortSignal.timeout(5000) },
        );
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { data?: Array<{ relationships?: { item?: { data?: { id?: string } } } }> };
        kitsuId = body.data?.[0]?.relationships?.item?.data?.id ?? "";
      }
      if (!kitsuId) return null;

      const map: Record<string, AniZipEpisode> = {};
      const pageLimit = Math.min(MAX_KITSU_PAGES, Math.max(1, Math.ceil(maxEpisodes / 20)));
      let url: string | null = `${KITSU_URL}/anime/${kitsuId}/episodes?page[limit]=20&sort=number`;
      for (let page = 0; url && page < pageLimit; page++) {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { data?: KitsuEpisodeNode[]; links?: { next?: string | null } };
        for (const node of body.data ?? []) {
          const a = node.attributes;
          if (!a?.number) continue;
          map[String(a.number)] = {
            title: { en: a.canonicalTitle || a.titles?.en || a.titles?.en_jp || a.titles?.ja_jp },
            overview: (a.synopsis || a.description || "").trim() || undefined,
            image: a.thumbnail?.original || a.thumbnail?.large || a.thumbnail?.medium || undefined,
            runtime: a.length ?? undefined,
            airdate: a.airdate ?? undefined,
          };
        }
        url = body.links?.next ?? null;
      }
      return Object.keys(map).length > 0 ? map : null;
    })().catch(() => {
      kitsuCache.delete(anilistId);
      return null;
    });
    kitsuCache.set(anilistId, pending);
  }
  return pending;
}

/** Fills missing episode fields (title, overview, still, runtime, airDate) from a fallback map without overwriting existing data. */
export function mergeEpisodeFallback(
  episodes: Episode[],
  fallback: Record<string, AniZipEpisode> | null | undefined,
): Episode[] {
  if (!fallback) return episodes;
  return episodes.map((ep) => {
    const fb = fallback[String(ep.episodeNumber)];
    if (!fb) return ep;
    const fbTitle = fb.title?.en?.trim() || fb.title?.["x-jat"]?.trim() || fb.title?.ja?.trim() || "";
    const hasCustomName = ep.name !== `Episode ${ep.episodeNumber}`;
    return {
      ...ep,
      name: hasCustomName ? ep.name : fbTitle || ep.name,
      overview: ep.overview || (fb.overview || fb.summary || "").trim(),
      stillPath: ep.stillPath || fb.image || null,
      runtime: ep.runtime ?? fb.runtime ?? fb.length ?? null,
      airDate: ep.airDate || fb.airDate || fb.airdate || null,
    };
  });
}

export async function fetchSeasonEpisodes(id: number): Promise<Episode[]> {
  const raw = await fetchRawDetail(id);
  const [count, anizip] = await Promise.all([
    resolveEpisodeCount(raw),
    raw.format === "MOVIE" ? Promise.resolve(null) : fetchAniZip(id),
  ]);
  const episodes = buildEpisodes(count, raw.streamingEpisodes, raw.duration, anizip?.episodes);
  if (raw.format === "MOVIE" || episodes.every((ep) => ep.stillPath && ep.overview)) return episodes;
  const kitsu = await fetchKitsuEpisodes(id, anizip?.mappings?.kitsu_id, count);
  return mergeEpisodeFallback(episodes, kitsu);
}

const SORTS: Record<SortKey, string> = { popular: "POPULARITY_DESC", views: "TRENDING_DESC", rating: "SCORE_DESC" };
const TV_FORMATS = ["TV", "TV_SHORT", "ONA", "OVA", "SPECIAL"];
const PER_PAGE = 24;

/** AniList FuzzyDateInt (YYYYMMDD) range for the year/month/period filters; bounds are exclusive. */
export function dateRange(opts: SearchFilterOptions, now = new Date()): { from?: number; to?: number } {
  const year = opts.year && /^\d{4}$/.test(opts.year) ? Number(opts.year) : undefined;
  if (opts.month) {
    const y = year ?? now.getUTCFullYear();
    return { from: y * 10000 + opts.month * 100, to: y * 10000 + opts.month * 100 + 32 };
  }
  if (year) return { from: year * 10000, to: (year + 1) * 10000 };
  const days = { week: 7, month: 30, year: 365 }[opts.period as Exclude<PeriodKey, "all">];
  if (!days) return {};
  const since = new Date(now.getTime() - days * 86_400_000);
  return { from: since.getUTCFullYear() * 10000 + (since.getUTCMonth() + 1) * 100 + since.getUTCDate() };
}

export function readCompanyIds(params: Pick<URLSearchParams, "getAll">): number[] {
  const ids = params.getAll("company").map(Number).filter((id) => Number.isInteger(id) && id > 0 && id <= 2147483647);
  return [...new Set(ids)];
}

export interface Studio {
  id: number;
  name: string;
  logo?: string | null;
}

export const FEATURED_STUDIOS: Studio[] = EXPLORE_CHANNELS.map(({ companyId, name, logoPath }) => ({
  id: companyId, name, logo: logoPath,
}));

export async function searchStudios(query: string, page = 1) {
  const data = await anilist<{
    Page: { pageInfo: { hasNextPage: boolean }; studios: (Studio & { isAnimationStudio: boolean })[] };
  }>(
    `query ($search: String!, $page: Int!) {
      Page(page: $page, perPage: 25) { pageInfo { hasNextPage }
        studios(search: $search) { id name isAnimationStudio }
      }
    }`,
    { search: query, page },
  );
  return {
    studios: data.Page.studios.filter((s) => s.isAnimationStudio),
    hasMore: data.Page.pageInfo.hasNextPage,
  };
}

export async function getStudios(ids: number[]) {
  const data = await anilist<{ Page: { studios: Studio[] } }>(
    `query ($ids: [Int]) { Page(perPage: 25) { studios(id_in: $ids) { id name } } }`,
    { ids },
  );
  return data.Page.studios;
}

const staffCache = new Map<number, Promise<PersonDetail | null>>();

interface RawStaffMediaNode extends RawMedia {
  type?: string;
  isAdult?: boolean;
}

/** Fetches an AniList Staff/VA profile and deduplicated anime credits; cached per ID. */
export function fetchPersonDetail(id: number): Promise<PersonDetail | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return Promise.resolve(null);
  let pending = staffCache.get(id);
  if (!pending) {
    pending = anilist<{
      Staff: {
        id: number;
        name: { full: string; native: string | null };
        description: string | null;
        image: { large: string | null } | null;
        primaryOccupations: string[] | null;
        dateOfBirth: FuzzyDate | null;
        homeTown: string | null;
        staffMedia: { nodes: RawStaffMediaNode[] } | null;
        characterMedia: { nodes: RawStaffMediaNode[] } | null;
      } | null;
    }>(
      `query ($id: Int) {
        Staff(id: $id) {
          id name { full native } description(asHtml: false) image { large }
          primaryOccupations dateOfBirth { year month day } homeTown
          staffMedia(sort: POPULARITY_DESC, page: 1, perPage: 24) { nodes { ${CARD_FIELDS} type isAdult } }
          characterMedia(sort: POPULARITY_DESC, page: 1, perPage: 24) { nodes { ${CARD_FIELDS} type isAdult } }
        }
      }`,
      { id },
    )
      .then((d) => {
        const s = d.Staff;
        if (!s) return null;
        const nodes = [...(s.characterMedia?.nodes ?? []), ...(s.staffMedia?.nodes ?? [])].filter(
          (m) => m && !m.isAdult && (!m.type || m.type === "ANIME"),
        );
        return {
          id: s.id,
          name: s.name.full,
          nativeName: s.name.native,
          biography: stripHtml(s.description),
          profilePath: s.image?.large ?? null,
          knownFor: (s.primaryOccupations ?? []).join(", "),
          birthday: fuzzyToIso(s.dateOfBirth) || null,
          placeOfBirth: s.homeTown?.trim() || null,
          credits: mapAll(nodes),
        };
      })
      .catch(() => {
        staffCache.delete(id);
        return null;
      });
    staffCache.set(id, pending);
  }
  return pending;
}

type StudioMedia = RawMedia & {
  type: string;
  isAdult: boolean;
  popularity: number;
  trending: number;
  countryOfOrigin: string | null;
  duration: number | null;
};

// Each studio has its own sorted connection. Keep the combined list ordered after loading more.
export type SearchItem = MediaItem & { studioRank?: number };

export function mergeSearchItems(items: SearchItem[]): SearchItem[] {
  const unique = [...new Map(items.map((item) => [item.id, item])).values()];
  if (unique[0]?.studioRank !== undefined) {
    unique.sort((a, b) => (b.studioRank ?? 0) - (a.studioRank ?? 0));
  }
  return unique;
}

function runtimeBounds(runtime: RuntimeKey | undefined): { minDur?: number; maxDur?: number } {
  if (runtime === "short") return { maxDur: 15 };
  if (runtime === "medium") return { minDur: 14, maxDur: 31 };
  if (runtime === "long") return { minDur: 29 };
  return {};
}

function matchesRuntime(duration: number | null | undefined, runtime: RuntimeKey | undefined): boolean {
  if (!runtime || runtime === "all") return true;
  const d = duration ?? 0;
  if (d <= 0) return false;
  if (runtime === "short") return d < 15;
  if (runtime === "medium") return d >= 15 && d <= 30;
  return d >= 30;
}

async function discoverStudios(ids: number[], opts: SearchFilterOptions, page: number, sort: string) {
  type CreditList = { media: { pageInfo: { hasNextPage: boolean }; nodes: StudioMedia[] } };
  const { from, to } = dateRange(opts);
  const country = opts.country?.trim().toUpperCase() || undefined;
  const filtered = opts.mediaType !== "all" || opts.genreId || from || to || country || opts.minRating || (opts.runtime && opts.runtime !== "all");
  const items: SearchItem[] = [];
  let hasMore = false;
  // AniList caps Page.studios at 25. Batch selections and keep each response small.
  for (let index = 0; index < ids.length; index += 25) {
    const group = ids.slice(index, index + 25);
    const data = await anilist<{ Page: { studios: CreditList[] } }>(
      `query ($ids: [Int], $page: Int, $size: Int, $sort: [MediaSort]) {
        Page(perPage: 25) { studios(id_in: $ids) {
          media(isMain: true, sort: $sort, page: $page, perPage: $size) {
            pageInfo { hasNextPage }
            nodes { ${CARD_FIELDS} type isAdult popularity trending countryOfOrigin duration }
          }
        } }
      }`,
      {
        ids: group,
        page,
        size: Math.min(PER_PAGE, Math.ceil((filtered ? 96 : PER_PAGE) / group.length)),
        sort: [sort, "ID"],
      },
    );
    for (const { media } of data.Page.studios) {
      hasMore ||= media.pageInfo.hasNextPage;
      for (const raw of media.nodes) {
        if (raw.type !== "ANIME" || raw.isAdult) continue;
        if (opts.mediaType === "movie" && raw.format !== "MOVIE") continue;
        if (opts.mediaType === "tv" && !TV_FORMATS.includes(raw.format ?? "")) continue;
        if (country && raw.countryOfOrigin?.toUpperCase() !== country) continue;
        if (opts.minRating && ((raw.averageScore ?? 0) / 10) < opts.minRating) continue;
        if (!matchesRuntime(raw.duration, opts.runtime)) continue;
        const item = mapMedia(raw);
        if (opts.genreId && !item.genreIds.includes(opts.genreId)) continue;
        const date = raw.startDate;
        const start = (date?.year ?? 0) * 10000 + (date?.month ?? 0) * 100 + (date?.day ?? 0);
        if ((from && start <= from) || (to && start >= to)) continue;
        const rank = opts.sort === "views" ? raw.trending : opts.sort === "rating" ? raw.averageScore : raw.popularity;
        items.push({ ...item, studioRank: rank ?? 0 });
      }
    }
  }
  return { items: mergeSearchItems(items), hasMore };
}

async function lookupMediaById(target: { source: "anilist" | "mal" | "auto"; id: number }): Promise<SearchItem[]> {
  const fetchOne = async (by: "id" | "idMal"): Promise<RawMedia | null> => {
    try {
      const data = await anilist<{ Media: RawMedia | null }>(
        `query ($id: Int) { Media(${by}: $id, type: ANIME, isAdult: false) { ${CARD_FIELDS} } }`,
        { id: target.id },
      );
      return data.Media;
    } catch {
      return null;
    }
  };
  if (target.source === "mal") {
    const found = await fetchOne("idMal");
    return found ? [mapMedia(found)] : [];
  }
  if (target.source === "anilist") {
    const found = await fetchOne("id");
    return found ? [mapMedia(found)] : [];
  }
  const [byAl, byMal] = await Promise.all([fetchOne("id"), fetchOne("idMal")]);
  return mapAll([byAl, byMal].filter((m): m is RawMedia => !!m));
}

export async function searchOrDiscover(
  opts: SearchFilterOptions,
  page = 1,
): Promise<{ items: SearchItem[]; hasMore: boolean }> {
  type PageResult = { pageInfo: { hasNextPage: boolean }; media: RawMedia[] };
  const sort = SORTS[opts.sort ?? "popular"];
  const country = opts.country?.trim().toUpperCase() || undefined;

  if (opts.personId) {
    const person = await fetchPersonDetail(opts.personId);
    let credits = person?.credits ?? [];
    if (opts.mediaType !== "all") credits = credits.filter((i) => i.mediaType === opts.mediaType);
    if (opts.genreId) credits = credits.filter((i) => i.genreIds.includes(opts.genreId!));
    if (opts.minRating) credits = credits.filter((i) => i.voteAverage >= opts.minRating!);
    return { items: credits, hasMore: false };
  }

  const q = opts.query.trim();
  const idLookup = q ? parseIdQuery(q) : null;
  if (idLookup) {
    const items = await lookupMediaById(idLookup);
    return { items, hasMore: false };
  }

  const studioIds = opts.companyIds ?? [];
  if (studioIds.length && !q) {
    return discoverStudios(studioIds, opts, page, sort);
  }

  const { from, to } = dateRange(opts);
  const { minDur, maxDur } = runtimeBounds(opts.runtime);
  const minScore = opts.minRating && opts.minRating > 0 ? Math.max(0, Math.round(opts.minRating * 10) - 1) : undefined;
  const data = await anilist<{ Page: PageResult }>(
    `query ($page: Int, $search: String, $genre: String, $country: CountryCode, $minScore: Int, $minDur: Int, $maxDur: Int, $format: [MediaFormat], $sort: [MediaSort], $from: FuzzyDateInt, $to: FuzzyDateInt) {
      Page(page: $page, perPage: ${PER_PAGE}) { pageInfo { hasNextPage }
        media(type: ANIME, isAdult: false, search: $search, genre: $genre, countryOfOrigin: $country,
          averageScore_greater: $minScore, duration_greater: $minDur, duration_lesser: $maxDur,
          format_in: $format, sort: $sort, startDate_greater: $from, startDate_lesser: $to) { ${CARD_FIELDS} ${studioIds.length ? "studios(isMain: true) { nodes { id } }" : ""} }
      }
    }`,
    {
      page,
      search: q || null,
      genre: opts.genreId ? GENRE_NAME.get(opts.genreId) ?? null : null,
      country: country && VALID_COUNTRIES.has(country) ? country : null,
      minScore,
      minDur,
      maxDur,
      format: opts.mediaType === "movie" ? ["MOVIE"] : opts.mediaType === "tv" ? TV_FORMATS : null,
      sort: q ? ["SEARCH_MATCH"] : [sort],
      from,
      to,
    },
  );
  const media = studioIds.length
    ? data.Page.media.filter((item) => item.studios?.nodes.some((s) => studioIds.includes(s.id)))
    : data.Page.media;
  return { items: mapAll(media), hasMore: data.Page.pageInfo.hasNextPage };
}
