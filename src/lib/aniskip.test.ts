import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  activeSkipSegment,
  clearSkipCache,
  fetchSkipTimes,
  isOutroNearEnd,
  parseAniSkipResponse,
} from "./aniskip.ts";

describe("aniskip", () => {
  it("parses valid op and ed intervals and drops invalid ones", () => {
    const parsed = parseAniSkipResponse({
      found: true,
      results: [
        { skipType: "op", interval: { startTime: 85.2, endTime: 175.4 } },
        { skipType: "ed", interval: { startTime: 1320, endTime: 1310 } },
        { skipType: "ed", interval: { startTime: 1320, endTime: 1410 } },
        { skipType: "recap", interval: { startTime: 0, endTime: 30 } },
      ],
    });
    assert.deepEqual(parsed.op, { start: 85.2, end: 175.4 });
    assert.deepEqual(parsed.ed, { start: 1320, end: 1410 });
  });

  it("returns empty skip times on malformed payloads", () => {
    assert.deepEqual(parseAniSkipResponse(null), { op: null, ed: null });
    assert.deepEqual(parseAniSkipResponse({ found: false, results: [] }), { op: null, ed: null });
  });

  it("identifies the active intro or outro segment", () => {
    const times = { op: { start: 10, end: 100 }, ed: { start: 1200, end: 1290 } };
    assert.equal(activeSkipSegment(times, 9.9), null);
    assert.deepEqual(activeSkipSegment(times, 10), { kind: "op", interval: times.op });
    assert.equal(activeSkipSegment(times, 99.8), null);
    assert.deepEqual(activeSkipSegment(times, 1250), { kind: "ed", interval: times.ed });
    assert.equal(activeSkipSegment(times, 1290), null);
  });

  it("caches fetched results per malId and episode and handles failures safely", async () => {
    clearSkipCache();
    let calls = 0;
    const fetcher = async () => {
      calls++;
      return JSON.stringify({
        found: true,
        results: [{ skipType: "op", interval: { startTime: 5, endTime: 95 } }],
      });
    };

    const first = await fetchSkipTimes({ malId: 123, episode: 1 }, false, fetcher);
    const second = await fetchSkipTimes({ malId: 123, episode: 1 }, false, fetcher);
    assert.equal(calls, 1);
    assert.deepEqual(first, second);

    const failed = await fetchSkipTimes({ malId: 999, episode: 1 }, false, async () => {
      throw new Error("HTTP 404");
    });
    assert.deepEqual(failed, { op: null, ed: null });
  });

  it("passes rounded episodeLength, caches by length, and caches 404 misses", async () => {
    clearSkipCache();
    const urls: string[] = [];
    const fetcher = async (url: string) => {
      urls.push(url);
      if (url.includes("/888/")) throw new Error("HTTP 404");
      return JSON.stringify({
        found: true,
        results: [{ skipType: "op", interval: { startTime: 5, endTime: 95 } }],
      });
    };

    await fetchSkipTimes({ malId: 123, episode: 1, episodeLength: 0 }, false, fetcher);
    await fetchSkipTimes({ malId: 123, episode: 1, episodeLength: 1420.4 }, false, fetcher);
    await fetchSkipTimes({ malId: 123, episode: 1, episodeLength: 1420 }, false, fetcher);
    assert.equal(urls.length, 2);
    assert.match(urls[0], /episodeLength=0$/);
    assert.match(urls[1], /episodeLength=1420$/);

    await fetchSkipTimes({ malId: 888, episode: 1 }, false, fetcher);
    await fetchSkipTimes({ malId: 888, episode: 1 }, false, fetcher);
    assert.equal(urls.filter((u) => u.includes("/888/")).length, 1);

    let transientCalls = 0;
    const flaky = async () => {
      transientCalls++;
      throw new Error("network timeout");
    };
    await fetchSkipTimes({ malId: 777, episode: 1 }, false, flaky);
    await fetchSkipTimes({ malId: 777, episode: 1 }, false, flaky);
    assert.equal(transientCalls, 2);
  });

  it("detects when an outro runs to the end of the episode", () => {
    assert.equal(isOutroNearEnd({ start: 1320, end: 1418 }, 1420), true);
    assert.equal(isOutroNearEnd({ start: 1320, end: 1415 }, 1420), true);
    assert.equal(isOutroNearEnd({ start: 1320, end: 1390 }, 1420), false);
    assert.equal(isOutroNearEnd({ start: 1320, end: 1418 }, undefined), false);
    assert.equal(isOutroNearEnd({ start: 1320, end: 1418 }, 0), false);
  });
});
