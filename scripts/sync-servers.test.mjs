import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appendProvidersToSource,
  checkServerHealth,
  dedupeAgainstOpenPrs,
  extractCandidates,
  extractTemplatesFromText,
  parseExistingProviders,
} from "./sync-servers.mjs";

const SAMPLE_FILE = `import type { SourceProvider } from "./types.ts";

export const DEFAULT_PROVIDERS: readonly SourceProvider[] = [
  {
    id: "builtin-megaplay",
    name: "Server 1 · MegaPlay (Sub)",
    type: "embed-template",
    url: "https://megaplay.buzz/stream/ani/{anilistId}/1/sub",
    tvUrl: "https://megaplay.buzz/stream/ani/{anilistId}/{episode}/sub",
    enabled: true,
  },
];
`;

describe("sync-servers", () => {
  it("parses existing IDs, URLs, and max server number", () => {
    const parsed = parseExistingProviders(SAMPLE_FILE);
    assert.ok(parsed.ids.has("builtin-megaplay"));
    assert.ok(parsed.urls.has("megaplay.buzz/stream/ani/{anilistid}/1/sub"));
    assert.equal(parsed.maxServerNum, 1);
  });

  it("extracts candidates from target-keyed or flat feeds", () => {
    const keyed = extractCandidates(
      { animebai: [{ name: "NewAni", url: "https://newani.example/ani/{anilistId}/1/sub" }] },
      "animebai",
    );
    assert.equal(keyed.length, 1);
    assert.equal(keyed[0].id, "builtin-newani");
    assert.equal(keyed[0].label, "NewAni");

    const invalid = extractCandidates([{ name: "Bad", url: "ftp://nope.example" }], "animebai");
    assert.equal(invalid.length, 0);
  });

  it("extracts anime templates from community docs", () => {
    const md = "Sub: https://anihost.example/stream/ani/${anilist_id}/${ep}/sub";
    const found = extractTemplatesFromText(md, "animebai");
    assert.equal(found.length, 1);
    assert.equal(found[0].url, "https://anihost.example/stream/ani/{anilistId}/1/sub");
    assert.equal(found[0].tvUrl, "https://anihost.example/stream/ani/{anilistId}/{episode}/sub");
    assert.equal(found[0].label, "Anihost (Sub)");
  });

  it("dedupes candidates already mentioned in open PRs", () => {
    const candidates = [
      { id: "builtin-alpha", label: "Alpha", url: "https://alpha.example/ani/{anilistId}" },
      { id: "builtin-beta", label: "Beta", url: "https://beta.example/ani/{anilistId}" },
    ];
    const filtered = dedupeAgainstOpenPrs(candidates, [
      { title: "chore: add player server builtin-alpha", body: "" },
    ]);
    assert.deepEqual(filtered.map((c) => c.id), ["builtin-beta"]);
  });

  it("enforces strict HTTP 200 + player marker health check", async () => {
    const cand = { id: "builtin-x", label: "X", url: "https://x.example/ani/{anilistId}/1/sub" };
    const ok = await checkServerHealth(cand, { anilistId: 199 }, async () => new Response("<html><video/></html>", { status: 200 }));
    assert.equal(ok.ok, true);

    const noPlayer = await checkServerHealth(cand, { anilistId: 199 }, async () => new Response("<html><body>Hello</body></html>", { status: 200 }));
    assert.equal(noPlayer.ok, false);

    const redirect = await checkServerHealth(cand, { anilistId: 199 }, async () => new Response("<html><video/></html>", { status: 302 }));
    assert.equal(redirect.ok, false);

    const parked = await checkServerHealth(cand, { anilistId: 199 }, async () => new Response("This domain for sale <video/>", { status: 200 }));
    assert.equal(parked.ok, false);
  });

  it("appends new providers using repo format", () => {
    const next = appendProvidersToSource(
      SAMPLE_FILE,
      [{ id: "builtin-newani", label: "NewAni (Sub)", url: "https://newani.example/ani/{anilistId}/1/sub" }],
      1,
    );
    assert.match(next, /id: "builtin-newani"/);
    assert.match(next, /name: "Server 2 · NewAni \(Sub\)"/);
    assert.match(next, /enabled: true,/);
    assert.ok(next.trimEnd().endsWith("];"));
  });
});
