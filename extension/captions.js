// Reading the subtitles a player draws in the page. Which elements those are is up to rtp.js and rtve.js.

/** Calls `onCaption` with the text in `selector` each time it changes. Returns a stop function. */
function watchCaptions(player, selector, onCaption) {
  let areas = [];
  let shown = '';
  const read = () => {
    const text = areas.map(visibleText).filter(Boolean).join(' ');
    if (text === shown) return;
    shown = text;
    if (text) onCaption(text);
  };
  const areaObserver = new MutationObserver(read);
  // The player creates the areas when it has loaded the subtitles, and may replace them.
  const findAreas = () => {
    const found = [...player.querySelectorAll(selector)];
    if (found.length === areas.length && found.every((area, i) => area === areas[i])) return;
    areaObserver.disconnect();
    areas = found;
    for (const area of areas) areaObserver.observe(area, { childList: true, subtree: true, characterData: true });
    if (areas.length > 0) read();
  };
  const playerObserver = new MutationObserver(findAreas);
  playerObserver.observe(player, { childList: true, subtree: true });
  findAreas();
  return () => { areaObserver.disconnect(); playerObserver.disconnect(); };
}

/** Text of an element with a space between its parts, so lines don't run into each other. */
function visibleText(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const parts = [];
  while (walker.nextNode()) parts.push(walker.currentNode.data);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
