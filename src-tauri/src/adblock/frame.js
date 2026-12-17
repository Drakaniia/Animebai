(() => {
  // Embed players often overflow their frame by a few pixels, which draws scrollbars over the
  // video controls. Hide them in subframes only; the frame itself can still scroll.
  if (window === window.top || window.__animebaiFrameStyle) return;
  window.__animebaiFrameStyle = true;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync("*{scrollbar-width:none!important}::-webkit-scrollbar{display:none!important}");
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
})();
