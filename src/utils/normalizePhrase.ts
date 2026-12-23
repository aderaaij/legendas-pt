/**
 * Loose form of a phrase for finding duplicates: case, punctuation and extra
 * spaces don't matter. Accents do — avó/avô and esta/está are different words,
 * and merging a duplicate group deletes all but one of its phrases.
 */
export function normalizePhrase(phrase: string): string {
  return phrase
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}
