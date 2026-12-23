import assert from "node:assert/strict";
import { test } from "node:test";

import {
  cleanSuggestionText,
  groupByEpisode,
  MAX_NOTE_LENGTH,
  MAX_SUGGESTION_LENGTH,
  suggestionDrift,
  suggestionErrorKey,
  validateSuggestion,
} from "./phraseSuggestions";

test("cleanSuggestionText collapses whitespace and drops invisible characters", () => {
  assert.equal(cleanSuggestionText("  what's \n\t up \u{202E}abc\u{200B} "), "what's up abc");
  assert.equal(cleanSuggestionText("\u{200B} \u{2066}"), "");
});

test("validateSuggestion refuses empty, too long and unchanged text", () => {
  assert.equal(validateSuggestion(" \u{200B} ", "", "Hi"), "empty");
  assert.equal(validateSuggestion("a".repeat(MAX_SUGGESTION_LENGTH + 1), "", "Hi"), "tooLong");
  assert.equal(validateSuggestion("Hey", "n".repeat(MAX_NOTE_LENGTH + 1), "Hi"), "tooLong");
  assert.equal(validateSuggestion(" Hi ", "", "Hi "), "unchanged");
  assert.equal(validateSuggestion("a".repeat(MAX_SUGGESTION_LENGTH), "", "Hi"), null);
  assert.equal(validateSuggestion("hi", "case matters", "Hi"), null);
});

test("suggestionErrorKey maps database errors", () => {
  assert.equal(suggestionErrorKey({ code: "23505", message: "duplicate key" }), "alreadyOpen");
  assert.equal(suggestionErrorKey({ code: "23514", message: "check" }), "tooLong");
  assert.equal(suggestionErrorKey({ code: "P0001", message: "suggestion_limit" }), "limit");
  assert.equal(suggestionErrorKey({ code: "P0001", message: "suggestion_unchanged" }), "unchanged");
  assert.equal(
    suggestionErrorKey({ code: "P0001", message: "suggestion_phrase_missing" }),
    "phraseMissing"
  );
  assert.equal(suggestionErrorKey({ message: "Failed to fetch" }), "failed");
});

test("suggestionDrift compares the phrase with the snapshot", () => {
  const base = {
    original_phrase: "Fixe!",
    original_translation: "Fixed!",
    suggested_translation: "Cool!",
  };
  const drift = (phrase: { phrase: string; translation: string } | null) =>
    suggestionDrift({ ...base, phrase });
  assert.equal(drift({ phrase: "Fixe!", translation: "Fixed!" }), "none");
  assert.equal(drift(null), "deleted");
  assert.equal(drift({ phrase: "Fixe!", translation: "Cool!" }), "applied");
  assert.equal(drift({ phrase: "Fixe!", translation: "Nice!" }), "changed");
  assert.equal(drift({ phrase: "Que fixe!", translation: "Fixed!" }), "changed");
});

test("groupByEpisode counts per episode, most first", () => {
  const rows = ["a", "b", "b"].map((id) => ({ episode_id: id, episode: id.toUpperCase() }));
  assert.deepEqual(groupByEpisode(rows), [
    { episodeId: "b", episode: "B", count: 2 },
    { episodeId: "a", episode: "A", count: 1 },
  ]);
});
