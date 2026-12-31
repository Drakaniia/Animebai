import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildEpisodes,
  countryLabel,
  dateRange,
  episodeCount,
  episodeRanges,
  EXPLORE_CHANNELS,
  imdbIdFromAniZip,
  isValidImdbId,
  mapCrew,
  mapMedia,
  mapRelations,
  mergeEpisodeFallback,
  parseEpisodeRating,
  parseIdQuery,
  resolveEpisodeCount,
  stripHtml,
} from "./anilist.ts";

describe("anilist mapping", () => {
  it("maps format to media type and prefers the English title", () => {
    const base = {
      id: 16498, idMal: 16498, title: { english: "Attack on Titan", romaji: "Shingeki no Kyojin", native: null },
      description: "Eren <i>Yeager</i>&#039;s story.<br>Part 1", coverImage: { extraLarge: "https://img/c.jpg" },
      bannerImage: null, startDate: { year: 2013, month: 4, day: null }, averageScore: 85,
      genres: ["Action", "Drama", "Unknown"], trailer: { id: "abc", site: "youtube" },
    };
    const tv = mapMedia({ ...base, format: "TV" });
    assert.equal(tv.mediaType, "tv");
    assert.equal(tv.title, "Attack on Titan");
    assert.equal(tv.overview, "Eren Yeager's story.\nPart 1");
    assert.equal(tv.releaseDate, "2013-04-01");
    assert.equal(tv.voteAverage, 8.5);
    assert.equal(tv.genreIds.length, 2);
    assert.equal(tv.trailerKey, "abc");
    const movie = mapMedia({ ...base, format: "MOVIE", title: { english: null, romaji: "Kimi no Na wa.", native: null }, trailer: null });
    assert.equal(movie.mediaType, "movie");
    assert.equal(movie.title, "Kimi no Na wa.");
    assert.equal(movie.trailerKey, null);
  });

  it("decodes entities without double-unescaping", () => {
    assert.equal(stripHtml("a &amp;quot; b"), "a &quot; b");
  });

  it("counts aired episodes for airing shows and 1 for movies", () => {
    assert.equal(episodeCount({ format: "MOVIE", episodes: null, nextAiringEpisode: null, streamingEpisodes: [] }), 1);
    assert.equal(episodeCount({ format: "TV", episodes: 24, nextAiringEpisode: { episode: 8 }, streamingEpisodes: [] }), 7);
    assert.equal(episodeCount({ format: "TV", episodes: 25, nextAiringEpisode: null, streamingEpisodes: [] }), 25);
    assert.equal(episodeCount({ format: "ONA", episodes: null, nextAiringEpisode: null, streamingEpisodes: null }), 1);
  });

  it("skips Jikan for movies, airing shows and titles without a MAL id", async () => {
    const base = { episodes: null, streamingEpisodes: null };
    assert.equal(await resolveEpisodeCount({ ...base, format: "MOVIE", nextAiringEpisode: null, idMal: 1 }), 1);
    assert.equal(await resolveEpisodeCount({ ...base, format: "TV", nextAiringEpisode: { episode: 5 }, idMal: 1 }), 4);
    assert.equal(await resolveEpisodeCount({ ...base, format: "TV", nextAiringEpisode: null, idMal: null }), 1);
  });

  it("titles episodes from AniList streaming entries and fills the rest", () => {
    const eps = buildEpisodes(3, [{ title: "Episode 2 - That Day", thumbnail: "t2.jpg" }], 24);
    assert.deepEqual(eps.map((e) => e.name), ["Episode 1", "That Day", "Episode 3"]);
    assert.equal(eps[1].stillPath, "t2.jpg");
    assert.equal(eps[2].episodeNumber, 3);
  });

  it("enriches missing episode thumbnails, titles, and overviews from AniZip while preferring AniList", () => {
    const eps = buildEpisodes(
      3,
      [{ title: "Episode 1 - AniList Title", thumbnail: "al1.jpg" }],
      null,
      {
        "1": { title: { en: "AniZip Title 1" }, image: "az1.jpg", overview: "Ep 1 desc", runtime: 24 },
        "2": { title: { "x-jat": "Romaji Title 2" }, image: "az2.jpg", summary: "Ep 2 summary", length: 23, airdate: "2020-01-08" },
      },
    );
    assert.equal(eps[0].name, "AniList Title");
    assert.equal(eps[0].stillPath, "al1.jpg");
    assert.equal(eps[0].overview, "Ep 1 desc");
    assert.equal(eps[0].runtime, 24);
    assert.equal(eps[1].name, "Romaji Title 2");
    assert.equal(eps[1].stillPath, "az2.jpg");
    assert.equal(eps[1].overview, "Ep 2 summary");
    assert.equal(eps[1].runtime, 23);
    assert.equal(eps[1].airDate, "2020-01-08");
    assert.equal(eps[2].name, "Episode 3");
    assert.equal(eps[2].stillPath, null);
  });

  it("uses split-season metadata when AniList returns the entire series", () => {
    const streaming = [1, 2, 3].map(n => ({ title: "Episode " + n + " - Original season", thumbnail: "wrong.jpg" }));
    const episodes = buildEpisodes(2, streaming, 24, {
      "2": { seasonNumber: 3, episodeNumber: 14, title: { en: "Thunder Spears" }, image: "correct.jpg" },
    });
    assert.equal(episodes[1].name, "Thunder Spears");
    assert.equal(episodes[1].stillPath, "correct.jpg");
    assert.equal(episodes[1].episodeNumber, 2);
  });

  it("builds exclusive FuzzyDateInt ranges for month, year and period filters", () => {
    const now = new Date("2026-12-16T00:00:00Z");
    assert.deepEqual(dateRange({ query: "", mediaType: "all", year: "2024", month: 2 }, now), { from: 20240200, to: 20240232 });
    assert.deepEqual(dateRange({ query: "", mediaType: "all", month: 3 }, now), { from: 20260300, to: 20260332 });
    assert.deepEqual(dateRange({ query: "", mediaType: "all", year: "2023" }, now), { from: 20230000, to: 20240000 });
    assert.deepEqual(dateRange({ query: "", mediaType: "all", period: "week" }, now), { from: 20261209 });
    assert.deepEqual(dateRange({ query: "", mediaType: "all", period: "all" }, now), {});
  });

  it("defines studio channels with unique AniList ids", () => {
    assert.ok(EXPLORE_CHANNELS.length > 0);
    assert.equal(new Set(EXPLORE_CHANNELS.map((c) => c.companyId)).size, EXPLORE_CHANNELS.length);
  });

  it("filters anime relations, orders prequel/sequel first, and deduplicates by id", () => {
    const node = (id: number, type: string, format = "TV") => ({
      type,
      id,
      idMal: null,
      format,
      title: { english: `Title ${id}`, romaji: null, native: null },
      description: null,
      coverImage: null,
      bannerImage: null,
      startDate: null,
      averageScore: null,
      genres: null,
      trailer: null,
    });
    const out = mapRelations([
      { relationType: "ADAPTATION", node: node(1, "MANGA") },
      { relationType: "SIDE_STORY", node: node(2, "ANIME", "MOVIE") },
      { relationType: "SEQUEL", node: node(3, "ANIME") },
      { relationType: "PREQUEL", node: node(4, "ANIME") },
      { relationType: "OTHER", node: node(3, "ANIME") },
      { relationType: "CHARACTER", node: node(5, "ANIME") },
    ]);
    assert.deepEqual(
      out.map((r) => [r.id, r.relation, r.mediaType]),
      [
        [4, "Prequel", "tv"],
        [3, "Sequel", "tv"],
        [2, "Side Story", "movie"],
      ],
    );
  });

  it("merges Kitsu fallback metadata only for missing episode fields", () => {
    const base = buildEpisodes(
      3,
      [{ title: "Episode 1 - Existing Title", thumbnail: "al1.jpg" }],
      null,
      { "1": { overview: "Existing desc" } },
    );
    const merged = mergeEpisodeFallback(base, {
      "1": { title: { en: "Kitsu Title 1" }, image: "k1.jpg", overview: "Kitsu desc 1", runtime: 24 },
      "2": { title: { en: "Kitsu Title 2" }, image: "k2.jpg", overview: "Kitsu desc 2", runtime: 23, airdate: "2024-01-02" },
    });
    assert.equal(merged[0].name, "Existing Title");
    assert.equal(merged[0].stillPath, "al1.jpg");
    assert.equal(merged[0].overview, "Existing desc");
    assert.equal(merged[0].runtime, 24);
    assert.equal(merged[1].name, "Kitsu Title 2");
    assert.equal(merged[1].stillPath, "k2.jpg");
    assert.equal(merged[1].overview, "Kitsu desc 2");
    assert.equal(merged[1].runtime, 23);
    assert.equal(merged[1].airDate, "2024-01-02");
    assert.equal(merged[2].name, "Episode 3");
    assert.equal(merged[2].stillPath, null);
    assert.equal(merged[2].overview, "");
  });

  it("chunks episode ranges only when count exceeds chunk size", () => {
    assert.deepEqual(episodeRanges(50), []);
    assert.deepEqual(episodeRanges(120), [
      { start: 1, end: 50, label: "1–50" },
      { start: 51, end: 100, label: "51–100" },
      { start: 101, end: 120, label: "101–120" },
    ]);
  });

  it("parses direct AniList/MAL IDs and anime URLs", () => {
    assert.deepEqual(parseIdQuery("16498"), { source: "auto", id: 16498 });
    assert.deepEqual(parseIdQuery("mal:5114"), { source: "mal", id: 5114 });
    assert.deepEqual(parseIdQuery("al:21"), { source: "anilist", id: 21 });
    assert.deepEqual(parseIdQuery("https://anilist.co/anime/154587/Frieren"), { source: "anilist", id: 154587 });
    assert.deepEqual(parseIdQuery("https://myanimelist.net/anime/52991/Sousou_no_Frieren"), { source: "mal", id: 52991 });
    assert.equal(parseIdQuery("Attack on Titan"), null);
    assert.equal(parseIdQuery("mal:0"), null);
  });

  it("validates IMDb IDs and parses AniZip episode ratings", () => {
    assert.equal(isValidImdbId("tt2560140"), true);
    assert.equal(isValidImdbId("bad"), false);
    assert.equal(imdbIdFromAniZip({ mappings: { imdb_id: "tt2560140" } }), "tt2560140");
    assert.equal(imdbIdFromAniZip({ mappings: { imdb_id: "invalid" } }), null);
    assert.equal(parseEpisodeRating("8.19"), 8.19);
    assert.equal(parseEpisodeRating(9.5), 9.5);
    assert.equal(parseEpisodeRating("0"), 0);
    assert.equal(parseEpisodeRating("11"), 0);
    assert.equal(parseEpisodeRating(null), 0);
    const eps = buildEpisodes(1, null, 24, { "1": { rating: "8.75" } });
    assert.equal(eps[0].voteAverage, 8.75);
  });

  it("deduplicates key anime staff roles and formats origin country labels", () => {
    const crew = mapCrew([
      { role: "Original Creator", node: { id: 1, name: { full: "Hajime Isayama" }, image: null } },
      { role: "Director (eps 1-12)", node: { id: 2, name: { full: "Tetsurou Araki" }, image: { medium: "img.jpg" } } },
      { role: "Series Composition", node: { id: 2, name: { full: "Tetsurou Araki" }, image: { medium: "img.jpg" } } },
      { role: "Theme Song Performance", node: { id: 3, name: { full: "Singer" }, image: null } },
      { role: "Music", node: { id: 4, name: { full: "Hiroyuki Sawano" }, image: null } },
    ]);
    assert.deepEqual(
      crew.map((c) => [c.id, c.name, c.role]),
      [
        [1, "Hajime Isayama", "Original Creator"],
        [2, "Tetsurou Araki", "Director / Series Composition"],
        [4, "Hiroyuki Sawano", "Music"],
      ],
    );
    assert.equal(countryLabel("jp"), "Japan");
    assert.equal(countryLabel("CN"), "China");
    assert.equal(countryLabel("FR"), "FR");
  });
});
