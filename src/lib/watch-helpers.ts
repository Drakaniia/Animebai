import { fetchAniZip, tmdbMapping } from "#lib/anilist";
import type { DownloadItem } from "#lib/downloads.svelte";
import { prioritizeDefaultServer, resolveAllStreams } from "#lib/providers";
import { sessionServerHealth } from "#lib/server-health";
import type { Episode, MediaDetail, SourceProvider, StreamSource } from "#lib/types";

/** Servers confirmed to play, best first. Everything else keeps its list order after these. */
const AUTO_SERVER_ORDER = [
  "builtin-vidnest-pahe", "builtin-vidnest-tmdb", "builtin-kuroko", "builtin-vidnest", "builtin-vidnest-dub",
];

export function buildDownloadItem(
  detail: MediaDetail | null,
  mediaId: number,
  selectedSeason: number,
  selectedEpisode: number,
  episodes: Episode[],
  currentEpisodeIndex: number,
): DownloadItem | undefined {
  if (!detail || detail.id !== mediaId) return undefined;
  if (detail.mediaType === "movie") {
    const year = detail.releaseDate?.slice(0, 4);
    return {
      key: `movie-${detail.id}`,
      title: detail.title,
      fileName: year ? `${detail.title} (${year})` : detail.title,
      mediaType: "movie",
      tmdbId: detail.id,
      durationSeconds: detail.runtime ? detail.runtime * 60 : undefined,
    };
  }
  const code = `S${String(selectedSeason).padStart(2, "0")}E${String(selectedEpisode).padStart(2, "0")}`;
  const name = episodes[currentEpisodeIndex]?.name;
  const runtime = episodes[currentEpisodeIndex]?.runtime ?? detail.runtime;
  return {
    key: `tv-${detail.id}-s${selectedSeason}e${selectedEpisode}`,
    title: `${detail.title} ${code}`,
    fileName: name ? `${detail.title} ${code} - ${name}` : `${detail.title} ${code}`,
    mediaType: "tv",
    tmdbId: detail.id,
    season: selectedSeason,
    episode: selectedEpisode,
    durationSeconds: runtime ? runtime * 60 : undefined,
  };
}

export async function loadOrderedStreams(opts: {
  detail: MediaDetail;
  season: number;
  episode: number;
  providers: SourceProvider[];
  useProxy: boolean;
  defaultServerId: string;
  party: boolean;
}): Promise<{ streams: StreamSource[]; errors: Array<{ provider: string; message: string }> }> {
  const { detail: d, season, episode, providers, useProxy, defaultServerId, party } = opts;
  const needsMapping = providers.some((p) => p.enabled &&
    (d.mediaType === "tv" ? p.tvUrl || p.url : p.url).includes("{mappedTmdbId}"));
  // Share the episode list request. Cap the wait for optional metadata.
  const data = needsMapping ? await Promise.race([
    fetchAniZip(d.id),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
  ]) : null;
  const res = await resolveAllStreams(
    providers,
    {
      tmdbId: d.id,
      mapped: tmdbMapping(data, d.id, d.mediaType, episode),
      imdbId: d.imdbId,
      malId: d.malId,
      mediaType: d.mediaType,
      title: d.title,
      season: d.mediaType === "tv" ? season : undefined,
      episode: d.mediaType === "tv" ? episode : undefined,
    },
    useProxy,
  );
  // Auto: embed pages are JS shells, so an HTML probe can't tell if the video plays and favours dead-but-fast hosts.
  // Use a fixed known-good order instead (stable for the rest); a pinned server still goes first.
  const auto = [...AUTO_SERVER_ORDER].reverse().reduce(prioritizeDefaultServer, res.streams);
  const preferred = prioritizeDefaultServer(auto, defaultServerId);
  const ordered = party
    ? [...preferred.filter((s) => s.kind !== "embed"), ...preferred.filter((s) => s.kind === "embed")]
    : preferred;
  const streams = sessionServerHealth.order(ordered);
  return { streams, errors: res.errors };
}
