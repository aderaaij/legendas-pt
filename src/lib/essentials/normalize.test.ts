import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeExpression } from "./normalize";

const pt = (expression: string) => normalizeExpression(expression, "pt");

test("spellings of the same expression share a key", () => {
  const key = pt("dar com alguém");
  for (const variant of ["Dar com alguém.", "dar com (alguém)", "  dar  com alguém… ", "«dar com alguém»"]) {
    assert.equal(pt(variant), key, variant);
  }
  assert.equal(pt("cansado(a)"), pt("cansado"));
  assert.equal(pt("cansado/a"), pt("cansado"));
  assert.equal(normalizeExpression("¡Venga ya!", "es"), "venga ya");
});

test("accents separate different words", () => {
  assert.notEqual(pt("avó"), pt("avô"));
  assert.notEqual(pt("pais"), pt("país"));
  assert.notEqual(pt("esta"), pt("está"));
});

test("composed and decomposed accents are the same key", () => {
  assert.equal(pt("avó".normalize("NFD")), pt("avó"));
});

test("hyphens and apostrophes inside a word are kept", () => {
  assert.equal(pt("Guarda-chuva"), "guarda-chuva");
  assert.equal(pt("copo d'água"), "copo d'água");
});

test("the key is safe inside a PostgREST in.(…) filter", () => {
  assert.doesNotMatch(pt('a "b" \\ (c) [d]'), /["\\()[\]]/);
});
