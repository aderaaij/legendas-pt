/** Shortest searchable term, in letters/digits ("já" is a word worth finding). */
const MIN_SEARCH_LENGTH = 2;
export const MAX_SEARCH_LENGTH = 100;

/**
 * Whether a query has enough letters or digits to search for. Mirrors the
 * check in `search_phrases()` (database/phrase_search.sql), which ignores
 * accents and punctuation.
 */
export function isSearchable(query: string): boolean {
  const folded = query
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  return folded.length >= MIN_SEARCH_LENGTH;
}

/**
 * A PostgREST `or=` filter matching the literal `query` anywhere in one of the
 * columns. User input passes through two syntaxes, each needing its own escape:
 * LIKE (`\ % _`) and PostgREST's double-quoted value (`\ "`), whose quotes make
 * commas, dots and parentheses literal. PostgREST also reads `*` as `%` with no
 * way to escape it, so that becomes `_` (any one character).
 */
export function containsFilter(columns: string[], query: string): string {
  const like = query.replace(/[\\%_]/g, "\\$&").replace(/\*/g, "_");
  const value = `%${like}%`.replace(/[\\"]/g, "\\$&");
  return columns.map((column) => `${column}.ilike."${value}"`).join(",");
}
