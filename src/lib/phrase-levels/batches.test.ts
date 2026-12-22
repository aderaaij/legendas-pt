import assert from "node:assert/strict";
import { test } from "node:test";

import { groupAnswers, toBatches } from "./batches";

const batch = [{ id: "p1" }, { id: "p2" }, { id: "p3" }];

test("toBatches keeps order and puts the remainder last", () => {
  assert.deepEqual(toBatches([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(toBatches([1, 2], 2), [[1, 2]]);
  assert.deepEqual(toBatches([], 2), []);
});

test("answers map from 1-based numbers to phrase ids, grouped by level", () => {
  const grouped = groupAnswers(batch, [
    { id: 3, level: "A2" },
    { id: 1, level: "B1" },
    { id: 2, level: "A2" },
  ]);
  assert.deepEqual([...grouped], [
    ["A2", ["p3", "p2"]],
    ["B1", ["p1"]],
  ]);
});

test("unknown numbers are ignored", () => {
  const grouped = groupAnswers(batch, [
    { id: 0, level: "A1" },
    { id: 4, level: "A1" },
    { id: -1, level: "A1" },
    { id: 1.5, level: "A1" },
    { id: 2, level: "C1" },
  ]);
  assert.deepEqual([...grouped], [["C1", ["p2"]]]);
});

test("the first answer for a phrase wins", () => {
  const grouped = groupAnswers(batch, [
    { id: 1, level: "A1" },
    { id: 1, level: "C2" },
  ]);
  assert.deepEqual([...grouped], [["A1", ["p1"]]]);
});

test("skipped phrases are absent", () => {
  assert.equal(groupAnswers(batch, []).size, 0);
});
