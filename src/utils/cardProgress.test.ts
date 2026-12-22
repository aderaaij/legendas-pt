import assert from "node:assert/strict";
import { test } from "node:test";

import type { CardStudy } from "@/types/spaced-repetition";
import {
  isLearned,
  mergeCardStudies,
  progressByPhrase,
  progressPercentage,
} from "./cardProgress";

const study = (overrides: Partial<CardStudy> = {}): CardStudy => ({
  id: "row",
  user_id: "user",
  phrase_id: "phrase",
  study_direction: "pt-en",
  due_date: "2026-01-01T00:00:00Z",
  stability: 0,
  difficulty: 0,
  elapsed_days: 0,
  scheduled_days: 0,
  reps: 0,
  lapses: 0,
  state: "New",
  learning_steps: 0,
  last_review: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

test("progressPercentage combines stability, reviews, state and lapses", () => {
  assert.equal(progressPercentage(study()), 0);
  assert.equal(
    progressPercentage(study({ state: "Learning", stability: 5, reps: 1 })),
    38
  );
  assert.equal(
    progressPercentage(study({ state: "Review", stability: 50, reps: 50 })),
    100
  );
  assert.equal(progressPercentage(study({ state: "Relearning", lapses: 9 })), 0);
});

test("isLearned needs Review state, stability and three reviews", () => {
  const learned = study({ state: "Review", stability: 2, reps: 3 });
  assert.equal(isLearned(learned), true);
  assert.equal(isLearned({ ...learned, state: "Relearning" }), false);
  assert.equal(isLearned({ ...learned, stability: 1.9 }), false);
  assert.equal(isLearned({ ...learned, reps: 2 }), false);
});

test("the direction reviewed last is shown, in any row order", () => {
  const recognition = study({ state: "Review", last_review: "2026-01-02T00:00:00Z" });
  const production = study({
    study_direction: "en-pt",
    state: "Learning",
    // Later in absolute time, though it sorts first as a string.
    last_review: "2026-01-01T23:30:00-05:00",
  });
  for (const rows of [
    [recognition, production],
    [production, recognition],
  ]) {
    assert.equal(progressByPhrase(rows, "user").get("phrase")?.state, "Learning");
  }
});

test("on a tie recognition is shown, in any row order", () => {
  const recognition = study({ state: "Review" });
  const production = study({ study_direction: "en-pt", state: "Learning" });
  for (const rows of [
    [recognition, production],
    [production, recognition],
  ]) {
    assert.equal(progressByPhrase(rows, "user").get("phrase")?.state, "Review");
  }
});

test("another user's rows are ignored", () => {
  assert.equal(progressByPhrase([study({ user_id: "other" })], "user").size, 0);
});

test("a load that finishes late doesn't undo a newer review", () => {
  const before = study({ reps: 1 });
  const after = study({ reps: 2, last_review: "2026-01-03T00:00:00Z" });
  const reviewed = mergeCardStudies(new Map(), [after]);
  const loaded = mergeCardStudies(reviewed, [
    before,
    study({ study_direction: "en-pt" }),
  ]);
  assert.equal(loaded.size, 2);
  assert.equal(loaded.get("user:phrase:pt-en")?.reps, 2);
  assert.equal(reviewed.size, 1);
});
