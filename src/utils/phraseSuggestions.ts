// Pure rules for reader translation suggestions (database/phrase_suggestions.sql).
// The database enforces them; these give the form and the admin card the same
// answers without a round trip.

/** Mirror the CHECK constraints on phrase_suggestions. */
export const MAX_SUGGESTION_LENGTH = 300;
export const MAX_NOTE_LENGTH = 500;

/** Zero-width and text-direction characters (the insert trigger strips them too). */
const INVISIBLE =
  /[\u{200B}-\u{200F}\u{202A}-\u{202E}\u{2060}-\u{2069}\u{FEFF}]/gu;

/** One line of visible text. */
export function cleanSuggestionText(text: string): string {
  return text.replace(INVISIBLE, "").replace(/\s+/g, " ").trim();
}

/** Why a suggestion was refused; keys of `t.suggestions.errors`. */
export type SuggestionErrorKey =
  | "empty"
  | "tooLong"
  | "unchanged"
  | "alreadyOpen"
  | "limit"
  | "phraseMissing"
  | "failed";

/** Check a suggestion before sending it; null = fine. */
export function validateSuggestion(
  suggested: string,
  note: string,
  currentTranslation: string
): SuggestionErrorKey | null {
  const text = cleanSuggestionText(suggested);
  if (!text) return "empty";
  if (
    text.length > MAX_SUGGESTION_LENGTH ||
    cleanSuggestionText(note).length > MAX_NOTE_LENGTH
  ) {
    return "tooLong";
  }
  if (text === currentTranslation.trim()) return "unchanged";
  return null;
}

/** Translate a refused insert into something the form can explain. */
export function suggestionErrorKey(error: {
  code?: string;
  message: string;
}): SuggestionErrorKey {
  if (error.code === "23505") return "alreadyOpen"; // the one-open-per-phrase index
  if (error.code === "23514") return "tooLong"; // a length check
  if (error.message.includes("suggestion_limit")) return "limit";
  if (error.message.includes("suggestion_unchanged")) return "unchanged";
  if (error.message.includes("suggestion_phrase_missing")) return "phraseMissing";
  return "failed";
}

/**
 * How the phrase compares to when the suggestion was made:
 * - `deleted`: gone (removed, or replaced by a re-extraction), nothing to apply to
 * - `applied`: it already has the suggested translation
 * - `changed`: its text or translation was edited in the meantime
 */
export type SuggestionDrift = "none" | "deleted" | "applied" | "changed";

export function suggestionDrift(suggestion: {
  original_phrase: string;
  original_translation: string;
  suggested_translation: string;
  phrase: { phrase: string; translation: string } | null;
}): SuggestionDrift {
  const { phrase } = suggestion;
  if (!phrase) return "deleted";
  if (phrase.translation.trim() === suggestion.suggested_translation) return "applied";
  return phrase.phrase === suggestion.original_phrase &&
    phrase.translation === suggestion.original_translation
    ? "none"
    : "changed";
}

/** Count open suggestions per episode, most first. */
export function groupByEpisode<E>(
  rows: { episode_id: string; episode: E }[]
): { episodeId: string; episode: E; count: number }[] {
  const groups = new Map<string, { episodeId: string; episode: E; count: number }>();
  for (const { episode_id: episodeId, episode } of rows) {
    const group = groups.get(episodeId);
    if (group) group.count += 1;
    else groups.set(episodeId, { episodeId, episode, count: 1 });
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}
