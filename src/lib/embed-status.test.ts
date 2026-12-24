import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { runInNewContext } from "node:vm";

const script = readFileSync(new URL("../../src-tauri/src/embed-status.js", import.meta.url), "utf8");

function player() {
  const messages: string[] = [];
  const parent = { postMessage: (data: { type: string }) => messages.push(data.type) };
  const body = { innerText: "" };
  const video = { clientWidth: 640, clientHeight: 360, readyState: 0, error: null as { code: number } | null };
  let tick = () => {};
  runInNewContext(script, {
    window: { top: parent, parent },
    location: { protocol: "https:" },
    document: { body, querySelectorAll: () => [video], addEventListener() {} },
    setInterval(callback: () => void) { tick = callback; },
    clearInterval() { tick = () => {}; },
  });
  return { video, messages, check(text: string) { body.innerText = text; tick(); } };
}

it("reports a persistent missing video once, even after a successful page load", () => {
  for (const text of ["Video not available", "404\nNot Found", "Error: Failed to fetch", "Content unavailable"]) {
    const p = player();
    p.check(text);
    assert.deepEqual(p.messages, []);
    p.check(text);
    p.check(text);
    assert.deepEqual(p.messages, ["EMBED_PLAYBACK_FAILED"]);
  }
});

it("leaves click-to-play, transient failures and buffered video alone", () => {
  const p = player();
  p.check("Video unavailable");
  p.check("Click to play");
  p.check("Click to play");
  p.video.readyState = 3;
  p.check("Video unavailable");
  p.check("Video unavailable");
  assert.deepEqual(p.messages, []);
  p.video.error = { code: 4 };
  p.check("");
  p.check("");
  assert.deepEqual(p.messages, ["EMBED_PLAYBACK_FAILED"]);
});

it("bridges progress, ended, skip hotkey, and seek commands for embeds", () => {
  const posted: Array<Record<string, unknown>> = [];
  const docListeners = new Map<string, Array<(e: unknown) => void>>();
  const winListeners = new Map<string, Array<(e: unknown) => void>>();
  const parent = { postMessage: (data: Record<string, unknown>) => posted.push({ ...data }) };
  const video = {
    tagName: "VIDEO",
    clientWidth: 640,
    clientHeight: 360,
    readyState: 2,
    error: null,
    currentTime: 10,
    duration: 1420,
    paused: false,
  };
  const win = {
    top: parent,
    parent,
    addEventListener(name: string, fn: (e: unknown) => void) {
      winListeners.set(name, [...(winListeners.get(name) ?? []), fn]);
    },
  };
  runInNewContext(script, {
    window: win,
    location: { protocol: "https:" },
    document: {
      body: { innerText: "" },
      fullscreenElement: null,
      querySelectorAll: () => [video],
      addEventListener(name: string, fn: (e: unknown) => void) {
        docListeners.set(name, [...(docListeners.get(name) ?? []), fn]);
      },
    },
    setInterval() {},
    clearInterval() {},
  });

  const emitDoc = (name: string, event: Record<string, unknown>) => {
    for (const fn of docListeners.get(name) ?? []) fn(event);
  };
  const emitWin = (name: string, event: Record<string, unknown>) => {
    for (const fn of winListeners.get(name) ?? []) fn(event);
  };

  emitDoc("playing", { target: video });
  assert.deepEqual(posted[0], { type: "EMBED_PLAYING" });
  assert.deepEqual(posted[1], { type: "EMBED_PROGRESS", currentTime: 10, duration: 1420, paused: false });

  emitWin("message", { source: {}, data: { type: "ANIMEBAI_SEEK", time: 90 } });
  assert.equal(video.currentTime, 10);

  emitWin("message", { source: parent, data: { type: "ANIMEBAI_SEEK", time: 9999 } });
  assert.equal(video.currentTime, 1419.9);
  assert.equal(posted.at(-1)?.type, "EMBED_PROGRESS");
  assert.equal(posted.at(-1)?.currentTime, 1419.9);

  emitDoc("keydown", { key: "s", target: { tagName: "INPUT" } });
  assert.equal(posted.some((m) => m.type === "EMBED_SKIP_KEY"), false);
  emitDoc("keydown", { key: "s", target: { tagName: "DIV" } });
  assert.equal(posted.at(-1)?.type, "EMBED_SKIP_KEY");

  emitDoc("ended", { target: video });
  assert.equal(posted.at(-1)?.type, "EMBED_ENDED");
});
