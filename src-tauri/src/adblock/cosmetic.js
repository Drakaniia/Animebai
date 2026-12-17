(() => {
  // Cosmetic filtering for embed frames: EasyList/uBlock hide rules served as CSS by the native
  // engine. The host is answered by the request interceptor and never reaches the network.
  if (window === window.top || window.__animebaiCosmetic) return;
  window.__animebaiCosmetic = true;
  if (location.protocol !== "https:" && location.protocol !== "http:") return;

  const BASE = "https://animebai-adblock.invalid/";
  const MAX_QUERY = 6000;
  const page = encodeURIComponent(location.href);
  const seen = new Set();
  let pending = [];
  let timer = 0;
  let started = false;

  const addSheet = (path, query) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `${BASE}${path}?url=${page}${query}`;
    (document.head || document.documentElement).appendChild(link);
  };

  // Generic rules are keyed by class and id, so send each new one once, in batches.
  const flush = () => {
    timer = 0;
    while (pending.length) {
      let query = "";
      while (pending.length && query.length < MAX_QUERY) query += pending.shift();
      addSheet("generic", query);
    }
  };

  const queue = (kind, name) => {
    if (!name || seen.has(kind + name)) return;
    seen.add(kind + name);
    pending.push(`&${kind}=${encodeURIComponent(name)}`);
    if (!timer) timer = setTimeout(flush, 100);
  };

  // getAttribute, not el.id: a form with an <input name="id"> shadows the id property.
  const collectOne = (el) => {
    queue("i", el.getAttribute("id"));
    for (const name of (el.getAttribute("class") || "").split(/\s+/)) queue("c", name);
  };

  const collect = (node) => {
    if (node.nodeType !== 1) return;
    collectOne(node);
    for (const el of node.querySelectorAll("[id],[class]")) collectOne(el);
  };

  const start = () => {
    if (started || !document.documentElement) return;
    started = true;
    addSheet("page", "");
    collect(document.documentElement);
  };

  new MutationObserver((records) => {
    start();
    for (const record of records) {
      if (record.type === "attributes") collectOne(record.target);
      else for (const node of record.addedNodes) collect(node);
    }
  }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "id"] });
  start();
})();
