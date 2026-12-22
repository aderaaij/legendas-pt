import assert from "node:assert/strict";
import { test } from "node:test";

import { filterByLevel, levelOptions, type CefrLevel, type LevelKey } from "./cefr";

const phrase = (id: string, cefr_level?: CefrLevel | null) => ({ id, cefr_level });
const ids = (phrases: { id: string }[]) => phrases.map((p) => p.id);
const select = (...keys: LevelKey[]) => new Set(keys);

const mixed = [
  phrase("a", "B2"),
  phrase("b", null),
  phrase("c", "A1"),
  phrase("d", "B2"),
  phrase("e"), // column missing: migration not applied
];

test("options list the levels that occur, easiest first, then none", () => {
  assert.deepEqual(levelOptions(mixed), [
    { key: "A1", count: 1 },
    { key: "B2", count: 2 },
    { key: "none", count: 2 },
  ]);
});

test("none is only offered when some phrases lack a level", () => {
  assert.deepEqual(levelOptions([phrase("a", "C1")]), [{ key: "C1", count: 1 }]);
});

test("there are no options when no phrase has a level", () => {
  assert.deepEqual(levelOptions([phrase("a", null), phrase("b")]), []);
  assert.deepEqual(levelOptions([]), []);
});

test("an empty selection keeps every phrase, levelled or not", () => {
  assert.equal(filterByLevel(mixed, select()), mixed);
});

test("selecting levels hides other levels and phrases without one", () => {
  assert.deepEqual(ids(filterByLevel(mixed, select("B2"))), ["a", "d"]);
  assert.deepEqual(ids(filterByLevel(mixed, select("A1", "B2"))), ["a", "c", "d"]);
  assert.deepEqual(filterByLevel(mixed, select("C2")), []);
});

test("none selects phrases with a null or absent level, alone or combined", () => {
  assert.deepEqual(ids(filterByLevel(mixed, select("none"))), ["b", "e"]);
  assert.deepEqual(ids(filterByLevel(mixed, select("none", "A1"))), ["b", "c", "e"]);
});
