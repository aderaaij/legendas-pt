import assert from "node:assert/strict";
import { describe, test } from "node:test";

import type { StudyRating } from "@/types/spaced-repetition";
import { scheduleReview, type FsrsProgress } from "./fsrs";

const NOW = new Date("2026-01-01T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const [AGAIN, HARD, GOOD, EASY] = [1, 2, 3, 4] as const;

/** Rate a card repeatedly, each time exactly when it falls due. */
function study(ratings: StudyRating[], start: FsrsProgress | null = null) {
  let progress = start;
  for (const rating of ratings) {
    const at: Date = progress ? new Date(progress.due_date) : NOW;
    // Through JSON, as if saved to and read back from the database.
    progress = JSON.parse(JSON.stringify(scheduleReview(progress, rating, at)));
  }
  return progress as Required<FsrsProgress>;
}

const waitMs = (p: Required<FsrsProgress>) =>
  new Date(p.due_date).getTime() - new Date(p.last_review!).getTime();

describe("scheduleReview", () => {
  test("a new card rated Good comes back the same day, still Learning", () => {
    const first = scheduleReview(null, GOOD, NOW);
    assert.equal(first.state, "Learning");
    assert.equal(first.reps, 1);
    assert.equal(first.last_rating, GOOD);
    assert.equal(first.last_review, NOW.toISOString());
    assert.ok(waitMs(first) > 0 && waitMs(first) < DAY_MS);
  });

  test("Good twice graduates the card to Review", () => {
    const graduated = study([GOOD, GOOD]);
    assert.equal(graduated.state, "Review");
    assert.ok(waitMs(graduated) >= DAY_MS);
  });

  test("intervals grow with each successful review", () => {
    const intervals = [2, 3, 4, 5].map((n) => waitMs(study(Array(n).fill(GOOD))));
    assert.deepEqual(intervals, [...intervals].sort((a, b) => a - b));
    assert.equal(new Set(intervals).size, intervals.length);
  });

  test("a better rating is never scheduled sooner", () => {
    const card = study([GOOD, GOOD, GOOD]);
    const [again, hard, good, easy] = [AGAIN, HARD, GOOD, EASY].map((r) =>
      waitMs(study([r], card))
    );
    assert.ok(again < hard && hard < good && good < easy);
  });

  test("forgetting a Review card counts a lapse and relearns it", () => {
    const card = study([GOOD, GOOD, GOOD]);
    const forgotten = study([AGAIN], card);
    assert.equal(forgotten.state, "Relearning");
    assert.equal(forgotten.lapses, card.lapses + 1);
    assert.ok(forgotten.stability < card.stability);
  });

  test("accepts numeric columns returned as strings", () => {
    const card = study([GOOD, GOOD]);
    const at = new Date(card.due_date);
    const asStrings = {
      ...card,
      stability: String(card.stability),
      difficulty: String(card.difficulty),
    } as unknown as FsrsProgress;
    assert.deepEqual(scheduleReview(asStrings, GOOD, at), scheduleReview(card, GOOD, at));
  });

  test("accepts rows saved before learning_steps existed", () => {
    const legacy = {
      ...study([GOOD, GOOD]),
      learning_steps: null,
    } as unknown as FsrsProgress;
    const next = scheduleReview(legacy, GOOD, new Date(legacy.due_date));
    assert.equal(next.state, "Review");
    assert.ok(Number.isFinite(next.stability));
  });
});
