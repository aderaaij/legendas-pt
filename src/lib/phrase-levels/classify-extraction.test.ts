import assert from "node:assert/strict";
import { before, test } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { LevelAnswer } from "./batches";

// The db layer builds the shared Supabase client on import; nothing connects.
let classifyExtraction: typeof import("./classify-extraction").classifyExtraction;
before(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://localhost";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "test";
  ({ classifyExtraction } = await import("./classify-extraction"));
});

/** Just enough of the query builder for loading and updating phrase levels. */
function fakeClient(count: number, loadError?: string) {
  const levels = new Map<string, string>();
  const phrases = Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    phrase: `frase ${i}`,
    translation: `phrase ${i}`,
  }));
  const query = {
    select: () => query,
    eq: () => query,
    is: () => query,
    order: () => query,
    range: async (from: number, to: number) =>
      loadError
        ? { data: null, error: { message: loadError } }
        : {
            data: phrases.filter((p) => !levels.has(p.id)).slice(from, to + 1),
            error: null,
          },
    update: ({ cefr_level }: { cefr_level: string }) => ({
      in: async (_column: string, ids: string[]) => {
        ids.forEach((id) => levels.set(id, cefr_level));
        return { error: null };
      },
    }),
  };
  return { client: { from: () => query } as unknown as SupabaseClient, levels };
}

const input = { extractionId: "x", language: "pt" as const };
const allB1 = async (batch: unknown[]): Promise<LevelAnswer[]> =>
  batch.map((_, i) => ({ id: i + 1, level: "B1" }));

test("levels every phrase, a batch at a time", async () => {
  const { client, levels } = fakeClient(230);
  const sizes: number[] = [];
  const saved = await classifyExtraction(client, input, (batch) => {
    sizes.push(batch.length);
    return allB1(batch);
  });
  assert.deepEqual(sizes, [100, 100, 30]);
  assert.equal(saved, 230);
  assert.equal(levels.size, 230);
});

test("a retry continues after the batches already saved", async () => {
  const { client, levels } = fakeClient(150);
  let calls = 0;
  const failSecond = (batch: unknown[]) => {
    if (++calls === 2) throw new Error("rate limited");
    return allB1(batch);
  };
  await assert.rejects(classifyExtraction(client, input, failSecond), /rate limited/);
  assert.equal(levels.size, 100);
  assert.equal(await classifyExtraction(client, input, allB1), 50);
});

test("no usable answer is an error, no phrases isn't", async () => {
  await assert.rejects(
    classifyExtraction(fakeClient(3).client, input, async () => [{ id: 9, level: "A1" }]),
    /no usable levels/
  );
  assert.equal(await classifyExtraction(fakeClient(0).client, input, allB1), 0);
});

test("a missing migration fails before the model is called", async () => {
  const { client } = fakeClient(3, "column extracted_phrases.cefr_level does not exist");
  await assert.rejects(
    classifyExtraction(client, input, async () => assert.fail("model was called")),
    /database\/phrase_levels\.sql/
  );
});
