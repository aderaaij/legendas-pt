import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { levelsSchema, resolveLevelsSelection } from "./classify-levels";
import { UnknownProviderError } from "./providers";
import { DEFAULT_MODELS } from "./types";

beforeEach(() => {
  for (const key of ["LEVELS_LLM_PROVIDER", "LEVELS_LLM_MODEL", "LLM_PROVIDER", "LLM_MODEL"]) {
    delete process.env[key];
  }
});

test("defaults to the cheap extraction model, ignoring LLM_MODEL", () => {
  process.env.LLM_MODEL = "some-expensive-model";
  assert.deepEqual(resolveLevelsSelection(), {
    provider: "openai",
    model: DEFAULT_MODELS.openai,
    effort: "low",
  });
});

test("follows LLM_PROVIDER, and LEVELS_LLM_* override it", () => {
  process.env.LLM_PROVIDER = "anthropic";
  assert.equal(resolveLevelsSelection().model, DEFAULT_MODELS.anthropic);

  process.env.LEVELS_LLM_PROVIDER = "google";
  process.env.LEVELS_LLM_MODEL = "custom";
  assert.deepEqual(resolveLevelsSelection(), { provider: "google", model: "custom" });
});

test("an unknown provider is rejected", () => {
  process.env.LEVELS_LLM_PROVIDER = "nope";
  assert.throws(resolveLevelsSelection, UnknownProviderError);
});

test("the schema accepts the six levels and nothing else", () => {
  const parse = (level: unknown, id: unknown = 1) =>
    levelsSchema.safeParse({ levels: [{ id, level }] }).success;
  for (const level of ["A1", "A2", "B1", "B2", "C1", "C2"]) assert.ok(parse(level));
  for (const level of ["b1", "A0", "B1+", "", null, undefined]) assert.ok(!parse(level));
  assert.ok(!parse("A1", "1"));
  assert.ok(!levelsSchema.safeParse({}).success);
});
