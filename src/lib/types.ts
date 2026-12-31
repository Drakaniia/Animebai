export type MediaType = "movie" | "tv";

export type QualityStatus = "hd" | "cam" | null;

export type StreamKind = "hls" | "mp4" | "embed";

export type ProviderType =
  | "stremio"
  | "jellyfin"
  | "embed-template"
  | "direct-json";

export interface Genre {
  id: number;
  name: string;
}

export interface MediaItem {
  id: number;
  mediaType: MediaType;
  title: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  voteAverage: number;
  genreIds: number[];
  quality?: QualityStatus;
  /** YouTube key; AniList ships it with list results, so the hero needs no extra request. */
  trailerKey?: string | null;
}

export interface CastMember {
  id: number;
  voiceActorId?: number | null;
  name: string;
  character: string;
  profilePath: string | null;
}

export interface CrewMember {
  id: number;
  name: string;
  role: string;
  profilePath: string | null;
}

export interface StudioSummary {
  id: number;
  name: string;
}

export interface PersonDetail {
  id: number;
  name: string;
  nativeName?: string | null;
  biography: string;
  profilePath: string | null;
  knownFor: string;
  birthday: string | null;
  placeOfBirth: string | null;
  credits: MediaItem[];
}

export interface SeasonSummary {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airDate: string | null;
  posterPath: string | null;
}

export interface Episode {
  id: number;
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  overview: string;
  stillPath: string | null;
  runtime: number | null;
  airDate: string | null;
  voteAverage: number;
}

export interface SubtitleTrack {
  label: string;
  lang: string;
  url: string;
  /** Fetched by Animebai from OpenSubtitles rather than supplied by the stream server. */
  online?: boolean;
  /** Marks the default track for offline downloads and initial playback. */
  default?: boolean;
}

export interface StreamSource {
  id: string;
  label: string;
  provider: string;
  providerId?: string;
  url: string;
  kind: StreamKind;
  quality?: string;
  headers?: Record<string, string>;
  subtitles?: SubtitleTrack[];
}

export interface RelatedMedia extends MediaItem {
  relation: string;
}

export interface MediaDetail extends MediaItem {
  tagline: string;
  runtime: number | null;
  status: string;
  genres: Genre[];
  imdbId: string | null;
  malId: number | null;
  originCountry?: string | null;
  certification?: string | null;
  studios?: StudioSummary[];
  crew?: CrewMember[];
  cast: CastMember[];
  trailerKey: string | null;
  seasons: SeasonSummary[];
  relations: RelatedMedia[];
  recommendations: MediaItem[];
}

export interface SourceProvider {
  id: string;
  name: string;
  type: ProviderType;
  url: string;
  tvUrl?: string;
  apiKey?: string;
  enabled: boolean;
  headers?: Record<string, string>;
}

export interface WatchProgress {
  id: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  position: number;
  duration: number;
  season?: number;
  episode?: number;
  updatedAt: number;
}

export type DownloadQualityPref = "ask" | "best" | "1080" | "720" | "480";

/** Highest resolution adaptive streams start at; "auto" lets the player pick freely. */
export type PlaybackQualityPref = "auto" | "1080" | "720" | "480";

/** Behavior when playback enters an AniSkip intro or outro segment. */
export type SkipMode = "manual" | "auto" | "off";

export type UpcomingReleaseKind = "cinema" | "digital" | "tv";

export interface UpcomingReminder {
  id: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  releaseKind: UpcomingReleaseKind;
  airingAt?: number;
  nextEpisode?: number;
  addedAt: number;
}

export interface AppSettings {
  useRustProxy: boolean;
  adblockEnabled: boolean;
  showServerPicker: boolean;
  defaultServerId?: string;
  defaultDownloadQuality?: DownloadQualityPref;
  defaultPlaybackQuality?: PlaybackQualityPref;
  /** OpenSubtitles language code auto-loaded on playback; "off" turns auto-load off. */
  subtitleLanguage?: string;
  /** Show the CC toggle and subtitle dropdown under the player. Defaults to on. */
  showSubtitleControls?: boolean;
  /** Couch/HTPC mode on desktop: D-pad navigation, fullscreen and larger UI. Always on for Android TV. */
  tvMode?: boolean;
  /** Auto-play the muted YouTube trailer in the home hero. Defaults to on. */
  autoplayTrailers?: boolean;
  /** Intro skip behavior (AniSkip). Defaults to "manual". */
  skipIntroMode?: SkipMode;
  /** Outro skip behavior (AniSkip). Defaults to "manual". */
  skipOutroMode?: SkipMode;
  /** Auto-advance to the next episode with a countdown. Defaults to on. */
  autoNextEpisode?: boolean;
  /** ISO 3166-1 alpha-2 region code for upcoming release preferences. Defaults to "PH". */
  region?: string;
  providers: SourceProvider[];
}

export interface TmdbMapping {
  id: number;
  season?: number;
  episode?: number;
}

export interface StreamResolveContext {
  mapped?: TmdbMapping;
  /** AniList id (field name kept from the TMDB era; `{tmdbId}` and `{anilistId}` both expand to it). */
  tmdbId: number;
  imdbId: string | null;
  malId?: number | null;
  mediaType: MediaType;
  title: string;
  season?: number;
  episode?: number;
}
