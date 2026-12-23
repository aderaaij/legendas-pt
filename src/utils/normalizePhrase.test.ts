import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizePhrase } from "./normalizePhrase";

test("phrases that differ only by an accent are not duplicates", () => {
  for (const [a, b] of [
    ["avó", "avô"],
    ["Ela esta aqui", "Ela está aqui"],
    ["os pais", "o país"],
    ["el papa", "el papá"],
    ["un ano", "un año"],
  ]) {
    assert.notEqual(normalizePhrase(a), normalizePhrase(b), `${a} / ${b}`);
  }
});

test("keeps accented letters", () => {
  assert.equal(normalizePhrase("Não, a ação já começou!"), "não a ação já começou");
});

test("case, punctuation and spacing don't matter", () => {
  const key = normalizePhrase("não faço ideia");
  for (const variant of ["Não faço ideia.", "NÃO FAÇO  IDEIA!", "— «Não faço ideia…»"]) {
    assert.equal(normalizePhrase(variant), key, variant);
  }
  assert.equal(normalizePhrase("¿Qué pasa?"), normalizePhrase("qué pasa"));
});

test("composed and decomposed accents are the same phrase", () => {
  assert.equal(normalizePhrase("avó".normalize("NFD")), normalizePhrase("avó"));
});
