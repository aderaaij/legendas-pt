import assert from "node:assert/strict";
import { test } from "node:test";

import { createGroundingCheck } from "./grounding";

const isGrounded = createGroundingCheck(
  "Vamos lá, pega nas tuas coisas! Ele deu com a porta fechada. Não faço a mínima ideia..."
);

test("accepts a real line whose expression is in dictionary form", () => {
  assert.ok(isGrounded({ example: "Pega nas tuas coisas!", expression: "pegar em (algo)" }));
});

test("ignores accents, case and punctuation when looking up the line", () => {
  assert.ok(
    isGrounded({ example: "nao faço a minima ideia", expression: "não fazer a mínima ideia" })
  );
});

test("rejects a line that isn't in the episode", () => {
  assert.equal(
    isGrounded({ example: "Pega no telefone!", expression: "pegar em (algo)" }),
    false
  );
});

test("rejects a line that only matches part of a word", () => {
  assert.equal(isGrounded({ example: "tuas cois", expression: "coisa" }), false);
});

test("rejects an expression unrelated to its line", () => {
  assert.equal(
    isGrounded({ example: "Pega nas tuas coisas!", expression: "estar farto" }),
    false
  );
});

test("a placeholder alone doesn't ground an expression", () => {
  const check = createGroundingCheck("Alguém bateu à porta.");
  assert.equal(
    check({ example: "Alguém bateu à porta.", expression: "gozar com alguém" }),
    false
  );
});

test("keeps expressions made only of short words, which can't be compared", () => {
  assert.ok(isGrounded({ example: "Ele deu com a porta fechada", expression: "dar com" }));
});

test("rejects an empty example", () => {
  assert.equal(isGrounded({ example: "...", expression: "dar com" }), false);
});
