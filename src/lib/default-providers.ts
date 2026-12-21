import type { SourceProvider } from "./types.ts";

/**
 * Anime embed servers keyed by AniList (`{anilistId}`) or MyAnimeList (`{malId}`) id.
 * Movies have no episodes on these hosts; AniList/MAL list them as episode 1.
 */
export const DEFAULT_PROVIDERS: readonly SourceProvider[] = [
  {
    id: "builtin-megaplay",
    name: "Server 1 · MegaPlay (Sub)",
    type: "embed-template",
    url: "https://megaplay.buzz/stream/ani/{anilistId}/1/sub",
    tvUrl: "https://megaplay.buzz/stream/ani/{anilistId}/{episode}/sub",
    enabled: true,
  },
  {
    id: "builtin-megaplay-dub",
    name: "Server 2 · MegaPlay (Dub)",
    type: "embed-template",
    url: "https://megaplay.buzz/stream/ani/{anilistId}/1/dub",
    tvUrl: "https://megaplay.buzz/stream/ani/{anilistId}/{episode}/dub",
    enabled: true,
  },
  {
    id: "builtin-megaplay-mal",
    name: "Server 3 · MegaPlay MAL (Sub)",
    type: "embed-template",
    url: "https://megaplay.buzz/stream/mal/{malId}/1/sub",
    tvUrl: "https://megaplay.buzz/stream/mal/{malId}/{episode}/sub",
    enabled: true,
  },
  {
    id: "builtin-vidlink",
    name: "Server 4 · VidLink (Sub)",
    type: "embed-template",
    url: "https://vidlink.pro/anime/{malId}/1/sub?fallback=true",
    tvUrl: "https://vidlink.pro/anime/{malId}/{episode}/sub?fallback=true",
    enabled: true,
  },
  {
    id: "builtin-vidlink-dub",
    name: "Server 5 · VidLink (Dub)",
    type: "embed-template",
    url: "https://vidlink.pro/anime/{malId}/1/dub?fallback=true",
    tvUrl: "https://vidlink.pro/anime/{malId}/{episode}/dub?fallback=true",
    enabled: true,
  },
  {
    id: "builtin-vidnest",
    name: "Server 6 · VidNest (Sub)",
    type: "embed-template",
    url: "https://vidnest.fun/anime/{anilistId}/1/sub",
    tvUrl: "https://vidnest.fun/anime/{anilistId}/{episode}/sub",
    enabled: true,
  },
  {
    id: "builtin-vidnest-dub",
    name: "Server 7 · VidNest (Dub)",
    type: "embed-template",
    url: "https://vidnest.fun/anime/{anilistId}/1/dub",
    tvUrl: "https://vidnest.fun/anime/{anilistId}/{episode}/dub",
    enabled: true,
  },
  {
    id: "builtin-vidnest-pahe",
    name: "Server 8 · VidNest AnimePahe",
    type: "embed-template",
    url: "https://vidnest.fun/animepahe/{anilistId}/1/sub",
    tvUrl: "https://vidnest.fun/animepahe/{anilistId}/{episode}/sub",
    enabled: true,
  },
  {
    id: "builtin-anihoshi",
    name: "Server 9 · Anihoshi (Sub)",
    type: "embed-template",
    url: "https://play.anihoshi.tv/embed/anilist/{anilistId}/1/sub",
    tvUrl: "https://play.anihoshi.tv/embed/anilist/{anilistId}/{episode}/sub",
    enabled: true,
  },
  {
    id: "builtin-anihoshi-dub",
    name: "Server 10 · Anihoshi (Dub)",
    type: "embed-template",
    url: "https://play.anihoshi.tv/embed/anilist/{anilistId}/1/dub",
    tvUrl: "https://play.anihoshi.tv/embed/anilist/{anilistId}/{episode}/dub",
    enabled: true,
  },
  {
    id: "builtin-kuroko",
    name: "Server 11 · Kuroko (Sub)",
    type: "embed-template",
    url: "https://kuroko.cc/embed/ani/{anilistId}/1/sub",
    tvUrl: "https://kuroko.cc/embed/ani/{anilistId}/{episode}/sub",
    enabled: true,
  },
  {
    id: "builtin-kuroko-dub",
    name: "Server 12 · Kuroko (Dub)",
    type: "embed-template",
    url: "https://kuroko.cc/embed/ani/{anilistId}/1/dub",
    tvUrl: "https://kuroko.cc/embed/ani/{anilistId}/{episode}/dub",
    enabled: true,
  },
  {
    id: "builtin-vidhawk",
    name: "Server 13 · VidHawk (Sub)",
    type: "embed-template",
    url: "https://vidhawk.buzz/embed/ani/{anilistId}/1/sub",
    tvUrl: "https://vidhawk.buzz/embed/ani/{anilistId}/{episode}/sub",
    enabled: true,
  },
  {
    id: "builtin-vidhawk-dub",
    name: "Server 14 · VidHawk (Dub)",
    type: "embed-template",
    url: "https://vidhawk.buzz/embed/ani/{anilistId}/1/dub",
    tvUrl: "https://vidhawk.buzz/embed/ani/{anilistId}/{episode}/dub",
    enabled: true,
  },
  {
    id: "builtin-vidnest-tmdb",
    name: "Server 15 · VidNest (TMDB)",
    type: "embed-template",
    url: "https://vidnest.fun/movie/{mappedTmdbId}",
    tvUrl: "https://vidnest.fun/tv/{mappedTmdbId}/{mappedSeason}/{mappedEpisode}",
    enabled: true,
  },
  {
    id: "builtin-vidzee-tmdb",
    name: "Server 16 · VidZee (TMDB)",
    type: "embed-template",
    url: "https://player.vidzee.wtf/embed/movie/{mappedTmdbId}",
    tvUrl: "https://player.vidzee.wtf/embed/tv/{mappedTmdbId}/{mappedSeason}/{mappedEpisode}",
    enabled: true,
  },
  {
    id: "builtin-vidrock-tmdb",
    name: "Server 17 · VidRock (TMDB)",
    type: "embed-template",
    url: "https://vidrock.net/movie/{mappedTmdbId}",
    tvUrl: "https://vidrock.net/tv/{mappedTmdbId}/{mappedSeason}/{mappedEpisode}",
    enabled: true,
  },
];

export const DEFAULT_SERVER_ID = "builtin-vidnest-pahe";

/** Full anime sites: none take AniList ids, so the watch page links to their search. */
export const ANIME_SITES: ReadonlyArray<{ name: string; searchUrl: string }> = [
  { name: "AnimeKai", searchUrl: "https://animekai.be/browse?keyword={query}" },
  { name: "HiAnime", searchUrl: "https://hianime.win/search?keyword={query}" },
  { name: "AnimeWave", searchUrl: "https://animewave.to/filter?keyword={query}" },
  { name: "Over9000", searchUrl: "https://over9000.stream/search.php?q={query}" },
  { name: "Miruro", searchUrl: "https://miruro.ro/?s={query}" },
];
