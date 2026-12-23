// Finds the listed phrases in the subtitles. No page access here, so it can be tested on its own.

/** Older captions than this don't continue in the next one (a pause, or the viewer skipped). */
const CAPTION_GAP_MS = 8000;

/** " lower case words ": no accents, case or punctuation, padded so a match is on whole words. */
function foldText(text) {
  const words = text.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu);
  return words ? ` ${words.join(' ')} ` : '';
}

/**
 * `items` are { id, text, list }. The returned function takes the caption now on screen and gives the
 * ids of the items heard in it, longest first, including one that began in the caption before.
 * It remembers those two captions and nothing else.
 */
function createMatcher(items) {
  const listed = items
    .map(({ id, text, list }) => ({ id, list, folded: foldText(text) }))
    .filter(({ folded }) => folded)
    .sort((a, b) => b.folded.length - a.folded.length);
  let previous = '';
  let previousAt = -Infinity;

  return (caption, now = Date.now()) => {
    const current = foldText(caption);
    if (!current) return [];
    const before = now - previousAt <= CAPTION_GAP_MS ? previous : '';
    // Both are padded, so trimming one side leaves a single space at the seam.
    const joined = before.trimEnd() + current;
    previous = current;
    previousAt = now;
    const heard = listed.filter(({ folded }) =>
      current.includes(folded) || (joined.includes(folded) && !before.includes(folded)));
    // "Espera" (wait) is not what "à tua espera" (waiting for you) says: the longer one of a list wins.
    return heard
      .filter((item) => !heard.some((other) =>
        other.list === item.list && other.folded !== item.folded && other.folded.includes(item.folded)))
      .map(({ id }) => id);
  };
}

if (typeof module !== 'undefined') module.exports = { foldText, createMatcher };
