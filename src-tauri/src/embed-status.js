// Tauri runs this inside the player. A successful iframe load can still show a missing episode.
(() => {
  if (window === window.top || window.parent !== window.top || location.protocol !== "https:") return;

  const errors = [
    /\b(video|episode|file|stream|source|content|media|movie|title|player) (is |was )?(currently )?(not available|not found|unavailable|removed|deleted|cannot be played|could not be loaded)\b/i,
    /\bno (playable |video )?(sources?|streams?|servers?|videos?) (found|available)\b/i,
    /\b(error: failed to fetch|error code: 404|404 not found|we can't find the file|stream-source-unavailable)\b/i,
  ];
  let pending = false;
  let timer;
  let lastProgressAt = 0;
  let overlayState = null;
  let overlayEl = null;

  function activeVideo() {
    const videos = [...document.querySelectorAll("video")].filter(v => v.clientWidth && v.clientHeight);
    return videos.find(v => !v.error && v.readyState >= 1) || videos[0] || null;
  }

  function isVideo(el) {
    if (!el) return false;
    return typeof HTMLVideoElement === "function" ? el instanceof HTMLVideoElement : el.tagName === "VIDEO";
  }

  function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(el.isContentEditable);
  }

  function postProgress(v, force) {
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0 || !Number.isFinite(v.currentTime)) return;
    const now = Date.now();
    if (!force && now - lastProgressAt < 250) return;
    lastProgressAt = now;
    window.parent.postMessage({
      type: "EMBED_PROGRESS",
      currentTime: v.currentTime,
      duration: v.duration,
      paused: Boolean(v.paused),
    }, "*");
  }

  function makeBtn(label, primary, action) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    btn.style.cssText = primary
      ? "min-height:36px;padding:0.45rem 0.9rem;border-radius:6px;border:1px solid transparent;background:rgba(255,255,255,0.94);color:#0b0f1a;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer;"
      : "min-height:36px;padding:0.45rem 0.9rem;border-radius:6px;border:1px solid rgba(255,255,255,0.3);background:rgba(10,12,18,0.84);color:#fff;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer;";
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.parent.postMessage({ type: "ANIMEBAI_OVERLAY_ACTION", action }, "*");
    });
    return btn;
  }

  function renderOverlay() {
    if (typeof document.createElement !== "function") return;
    const fsEl = document.fullscreenElement;
    const host = fsEl && fsEl.tagName !== "VIDEO" && typeof fsEl.appendChild === "function" ? fsEl : null;
    if (!host || !overlayState || !overlayState.label) {
      if (overlayEl && overlayEl.parentNode) overlayEl.parentNode.removeChild(overlayEl);
      overlayEl = null;
      return;
    }
    if (!overlayEl) {
      overlayEl = document.createElement("div");
      overlayEl.id = "__animebai-fs-skip";
    }
    overlayEl.style.cssText = "position:fixed;right:3%;bottom:14%;z-index:2147483647;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;pointer-events:auto;";
    while (overlayEl.firstChild) overlayEl.removeChild(overlayEl.firstChild);
    if (overlayState.status) {
      const span = document.createElement("span");
      span.textContent = overlayState.status;
      span.style.cssText = "padding:0.45rem 0.75rem;border-radius:6px;background:rgba(10,12,18,0.85);border:1px solid rgba(255,255,255,0.22);color:#fff;font:600 14px/1.2 system-ui,sans-serif;";
      overlayEl.appendChild(span);
    }
    if (overlayState.secondaryLabel && overlayState.secondaryAction) {
      overlayEl.appendChild(makeBtn(overlayState.secondaryLabel, false, overlayState.secondaryAction));
    }
    overlayEl.appendChild(makeBtn(overlayState.label, true, overlayState.action));
    if (overlayEl.parentNode !== host) host.appendChild(overlayEl);
  }

  function check() {
    const videos = [...document.querySelectorAll("video")].filter(v => v.clientWidth && v.clientHeight);
    if (videos.some(v => !v.error && v.readyState >= 2)) {
      pending = false;
      return;
    }
    const text = document.body?.innerText.trim().replace(/\s+/g, " ") ?? "";
    const failed = videos.some(v => v.error && v.error.code !== 1) ||
      (text.length < 1000 && errors.some(pattern => pattern.test(text)));
    // Give the provider time to recover from a transient media error.
    if (failed && pending) {
      clearInterval(timer);
      window.parent.postMessage({ type: "EMBED_PLAYBACK_FAILED" }, "*");
    }
    pending = failed;
  }

  function monitor() {
    clearInterval(timer);
    pending = false;
    timer = setInterval(check, 1500);
  }
  document.addEventListener("playing", (event) => {
    if (isVideo(event.target) && event.target.clientWidth) {
      clearInterval(timer);
      window.parent.postMessage({ type: "EMBED_PLAYING" }, "*");
      postProgress(event.target, true);
    }
  }, true);
  document.addEventListener("timeupdate", (event) => {
    if (isVideo(event.target) && event.target.clientWidth) postProgress(event.target, false);
  }, true);
  for (const name of ["seeked", "durationchange", "play", "pause"]) {
    document.addEventListener(name, (event) => {
      if (isVideo(event.target) && event.target.clientWidth) postProgress(event.target, true);
    }, true);
  }
  document.addEventListener("ended", (event) => {
    if (isVideo(event.target) && event.target.clientWidth) {
      postProgress(event.target, true);
      window.parent.postMessage({ type: "EMBED_ENDED" }, "*");
    }
  }, true);
  document.addEventListener("error", (event) => {
    if (isVideo(event.target)) monitor();
  }, true);
  document.addEventListener("fullscreenchange", () => {
    window.parent.postMessage({ type: "EMBED_FULLSCREEN", active: Boolean(document.fullscreenElement) }, "*");
    renderOverlay();
  }, true);
  document.addEventListener("keydown", (event) => {
    if ((event.key !== "s" && event.key !== "S") || event.ctrlKey || event.altKey || event.metaKey) return;
    if (isTypingTarget(event.target)) return;
    window.parent.postMessage({ type: "EMBED_SKIP_KEY" }, "*");
  });
  if (typeof window.addEventListener === "function") {
    window.addEventListener("message", (event) => {
      if (event.source !== window.parent || !event.data || typeof event.data !== "object") return;
      if (event.data.type === "ANIMEBAI_SEEK" && Number.isFinite(event.data.time)) {
        const v = activeVideo();
        if (!v) return;
        const max = Number.isFinite(v.duration) && v.duration > 0 ? Math.max(0, v.duration - 0.1) : Infinity;
        v.currentTime = Math.max(0, Math.min(max, event.data.time));
        postProgress(v, true);
      } else if (event.data.type === "ANIMEBAI_OVERLAY") {
        overlayState = event.data.state && typeof event.data.state === "object" ? event.data.state : null;
        renderOverlay();
      }
    });
  }
  monitor();
})();
