import assert from "node:assert/strict";
import { test } from "node:test";

import { backoffDelay, progressFields, summarizeUnits } from "./util";

test("backoff stays within a ceiling that doubles per attempt, up to the cap", () => {
  for (const [attempt, ceiling] of [[0, 2000], [1, 4000], [3, 16000], [10, 30000]]) {
    for (let i = 0; i < 50; i++) {
      const delay = backoffDelay(attempt, 2000, 30000);
      assert.ok(delay >= 0 && delay < ceiling, `attempt ${attempt}: ${delay}`);
    }
  }
});

test("job progress counts finished units, including skipped and failed ones", () => {
  const summary = summarizeUnits(
    {
      a: { status: "success" },
      b: { status: "skipped" },
      c: { status: "no_subtitle" },
    },
    4
  );
  assert.deepEqual(progressFields(summary), {
    completed_episodes: 2,
    failed_episodes: 1,
    progress: 75,
  });
});

test("a job with nothing to do is complete", () => {
  assert.equal(progressFields(summarizeUnits({}, 0)).progress, 100);
});
