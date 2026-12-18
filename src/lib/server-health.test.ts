import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { nextFallbackSource, ServerHealthTracker } from "./server-health.ts";
import type { StreamSource } from "./types.ts";

function makeSource(id: string, providerId = id): StreamSource {
  return {
    id,
    label: id,
    provider: providerId,
    providerId,
    url: `https://example.com/${id}.m3u8`,
    kind: "hls",
  };
}

describe("server health tracker", () => {
  it("prioritizes the last healthy server and demotes failed servers", () => {
    const tracker = new ServerHealthTracker();
    const a = makeSource("a");
    const b = makeSource("b");
    const c = makeSource("c");

    tracker.markFailed(a);
    tracker.markHealthy(c);

    assert.deepEqual(
      tracker.order([a, b, c]).map((s) => s.id),
      ["c", "b", "a"],
    );
  });

  it("clears lastHealthy if that server later fails and restores on recovery", () => {
    const tracker = new ServerHealthTracker();
    const a = makeSource("a");
    const b = makeSource("b");

    tracker.markHealthy(a);
    assert.equal(tracker.lastHealthyKey, "a");

    tracker.markFailed(a);
    assert.equal(tracker.lastHealthyKey, null);
    assert.deepEqual(
      tracker.order([a, b]).map((s) => s.id),
      ["b", "a"],
    );

    tracker.markHealthy(a);
    assert.equal(tracker.lastHealthyKey, "a");
    assert.deepEqual(
      tracker.order([b, a]).map((s) => s.id),
      ["a", "b"],
    );
  });

  it("selects each untried fallback source once and returns null when exhausted", () => {
    const sources = [makeSource("a"), makeSource("b"), makeSource("c")];
    const tried = new Set<string>(["a"]);

    const second = nextFallbackSource(sources, tried);
    assert.equal(second?.id, "b");
    tried.add("b");

    const third = nextFallbackSource(sources, tried);
    assert.equal(third?.id, "c");
    tried.add("c");

    assert.equal(nextFallbackSource(sources, tried), null);
  });
});
