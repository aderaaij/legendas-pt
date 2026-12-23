import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  TARGET_LANGUAGES,
  isTargetLanguage,
  toTargetLanguage,
} from "./languages";

test("only exact target-language codes are accepted", () => {
  for (const code of TARGET_LANGUAGES) assert.ok(isTargetLanguage(code));
  // The value comes from a cookie or a URL segment, so it can be anything.
  for (const value of ["en", "PT", "pt-PT", "", "constructor", null, undefined, 1, ["pt"]]) {
    assert.equal(isTargetLanguage(value), false, String(value));
  }
});

test("unknown or missing stored values fall back to Portuguese", () => {
  assert.equal(toTargetLanguage("es"), "es");
  assert.equal(toTargetLanguage(null), "pt");
  assert.equal(toTargetLanguage("fr"), DEFAULT_LANGUAGE);
});

test("the varieties taught are European Portuguese and Spanish from Spain", () => {
  assert.equal(LANGUAGES.pt.locale, "pt-PT");
  assert.equal(LANGUAGES.es.locale, "es-ES");
});
