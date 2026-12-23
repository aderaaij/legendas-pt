import assert from "node:assert/strict";
import { test } from "node:test";

import { containsFilter, isSearchable } from "./phraseSearch";

test("isSearchable needs two letters or digits", () => {
  for (const query of ["já", "já".normalize("NFD"), "no", "10%", " a b "]) {
    assert.equal(isSearchable(query), true, query);
  }
  for (const query of ["", "   ", "a", "é", "é".normalize("NFD"), "%%%", "_*,()", "¿?"]) {
    assert.equal(isSearchable(query), false, query);
  }
});

test("containsFilter searches every column", () => {
  assert.equal(
    containsFilter(["phrase", "translation"], "não sei"),
    'phrase.ilike."%não sei%",translation.ilike."%não sei%"'
  );
});

test("containsFilter keeps filter syntax inside the quoted value", () => {
  assert.equal(
    containsFilter(["phrase"], "a,b).or(id.not.is.null"),
    'phrase.ilike."%a,b).or(id.not.is.null%"'
  );
  // A quote cannot close the value.
  assert.equal(containsFilter(["phrase"], 'a",b'), 'phrase.ilike."%a\\",b%"');
});

test("containsFilter escapes wildcards for LIKE, then for PostgREST", () => {
  assert.equal(containsFilter(["phrase"], "100%"), 'phrase.ilike."%100\\\\%%"');
  assert.equal(containsFilter(["phrase"], "a_b"), 'phrase.ilike."%a\\\\_b%"');
  assert.equal(containsFilter(["phrase"], "a\\b"), 'phrase.ilike."%a\\\\\\\\b%"');
  assert.equal(containsFilter(["phrase"], "a*b"), 'phrase.ilike."%a_b%"');
});
