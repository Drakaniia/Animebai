import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { FEATURED_STUDIOS, getStudios, mergeSearchItems, readCompanyIds, searchOrDiscover, searchStudios } from "./anilist.ts";

const anime = (id: number, popularity: number) => ({
  id, popularity, title: { english: `Anime ${id}` }, type: "ANIME", format: "TV",
  isAdult: false, genres: ["Action"], startDate: { year: 2024, month: 2, day: 1 },
});

describe("studio discovery", () => {
  it("bundles 15 logos and reads both old and multi-studio links", () => {
    assert.equal(FEATURED_STUDIOS.length, 15);
    for (const studio of FEATURED_STUDIOS) {
      assert.ok(existsSync(new URL(`../../static${studio.logo}`, import.meta.url)), studio.name);
    }
    assert.deepEqual(readCompanyIds(new URLSearchParams("company=569&channel=MAPPA")), [569]);
    const params = new URLSearchParams("company=569&company=858&company=569&company=0&company=-2&company=no");
    assert.deepEqual(readCompanyIds(params), [569, 858]);
  });

  it("searches animation studios only and restores selected names by ID", async (t) => {
    const studio = { id: 6145, name: "Science SARU", isAnimationStudio: true };
    t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
      const { variables } = JSON.parse(String(init.body));
      if (variables.ids) {
        assert.deepEqual(variables.ids, [6145]);
        return Response.json({ data: { Page: { studios: [studio] } } });
      }
      assert.deepEqual(variables, { search: "Science", page: 2 });
      const studios = [studio, { id: 99, name: "Publisher", isAnimationStudio: false }];
      return Response.json({ data: { Page: { studios, pageInfo: { hasNextPage: true } } } });
    });
    assert.deepEqual(await searchStudios("Science", 2), { studios: [studio], hasMore: true });
    assert.deepEqual(await getStudios([6145]), [studio]);
  });

  it("combines main credits with genre, date and format filters and merges ranked co-productions once", async (t) => {
    t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
      const { query, variables } = JSON.parse(String(init.body));
      assert.match(query, /media\(isMain: true/);
      assert.deepEqual(variables.ids, [569, 858]);
      const studios = [
        { media: { pageInfo: { hasNextPage: false }, nodes: [
          anime(1, 10), { ...anime(2, 20), format: "MOVIE" }, { ...anime(3, 30), isAdult: true },
          { ...anime(4, 40), startDate: { year: 2024, month: 3, day: 1 } },
        ] } },
        { media: { pageInfo: { hasNextPage: true }, nodes: [
          anime(1, 10), anime(5, 50), { ...anime(6, 60), genres: ["Comedy"] },
        ] } },
      ];
      return Response.json({ data: { Page: { studios } } });
    });
    const opts = { query: "", companyIds: [569, 858], genreId: 1, year: "2024", month: 2 };
    const series = await searchOrDiscover({ ...opts, mediaType: "tv" });
    const movies = await searchOrDiscover({ ...opts, mediaType: "movie" });
    assert.ok(series.hasMore);
    assert.deepEqual(series.items.map((item) => item.id), [5, 1]);
    assert.deepEqual(movies.items.map((item) => item.id), [2]);
    const merged = mergeSearchItems([...series.items, ...movies.items, ...series.items]);
    assert.deepEqual(merged.map((item) => item.id), [5, 2, 1]);
  });

  it("keeps title search relevance and matches any selected main studio", async (t) => {
    t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
      const { query, variables } = JSON.parse(String(init.body));
      assert.match(query, /studios\(isMain: true\)/);
      assert.equal(variables.search, "Titan");
      assert.deepEqual(variables.sort, ["SEARCH_MATCH"]);
      const media = [858, 21, 569].map((id) => ({ ...anime(id, id), studios: { nodes: [{ id }] } }));
      return Response.json({ data: { Page: { media, pageInfo: { hasNextPage: false } } } });
    });
    const result = await searchOrDiscover({ query: "Titan", mediaType: "all", companyIds: [569, 858] });
    assert.deepEqual(result.items.map((item) => item.id), [858, 569]);
  });
});
