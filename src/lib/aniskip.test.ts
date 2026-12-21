import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { activeSkipSegment, clearSkipCache, fetchSkipTimes, parseAniSkipResponse } from "./aniskip.ts";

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
});
