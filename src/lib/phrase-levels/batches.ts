/**
 * The pure steps around the level classifier: split phrases into batches, map
 * the model's numbered answers back to phrases, and group them for saving.
 */
import type { CefrLevel } from "./cefr";

/** Phrases per model call: enough to compare against each other, short output. */
export const LEVEL_BATCH_SIZE = 100;

export function toBatches<T>(items: readonly T[], size = LEVEL_BATCH_SIZE): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }
  return batches;
}

/** One answer from the model; `id` is the phrase's 1-based number in the batch. */
export interface LevelAnswer {
  id: number;
  level: CefrLevel;
}

/**
 * Phrase ids per level, for one update per level. Answers whose number isn't in
 * the batch are ignored, and so is a second answer for the same phrase. Phrases
 * the model skipped are simply absent: they keep no level and the next backfill
 * picks them up.
 */
export function groupAnswers(
  batch: readonly { id: string }[],
  answers: readonly LevelAnswer[]
): Map<CefrLevel, string[]> {
  const byLevel = new Map<CefrLevel, string[]>();
  const seen = new Set<string>();
  for (const { id, level } of answers) {
    const phrase = batch[id - 1];
    if (!phrase || seen.has(phrase.id)) continue;
    seen.add(phrase.id);
    byLevel.set(level, [...(byLevel.get(level) ?? []), phrase.id]);
  }
  return byLevel;
}
