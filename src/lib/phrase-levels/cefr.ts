/**
 * CEFR levels and the episode page's level filter. Pure and UI-safe.
 */
export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

export type CefrLevel = (typeof CEFR_LEVELS)[number];

/** A filter choice: a level, or `none` for phrases that have no level (yet). */
export type LevelKey = CefrLevel | "none";

interface Levelled {
  /** Absent until database/phrase_levels.sql has been applied. */
  cefr_level?: CefrLevel | null;
}

const levelKey = (phrase: Levelled): LevelKey => phrase.cefr_level ?? "none";

export interface LevelOption {
  key: LevelKey;
  count: number;
}

/**
 * The choices worth offering for these phrases: the levels that occur, easiest
 * first, then `none` when some phrases lack one. Empty when no phrase has a
 * level, which means there is nothing to filter by.
 */
export function levelOptions(phrases: readonly Levelled[]): LevelOption[] {
  const counts = new Map<LevelKey, number>();
  for (const phrase of phrases) {
    const key = levelKey(phrase);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const levels = CEFR_LEVELS.filter((level) => counts.has(level));
  if (levels.length === 0) return [];
  const keys: LevelKey[] = counts.has("none") ? [...levels, "none"] : levels;
  return keys.map((key) => ({ key, count: counts.get(key)! }));
}

/** Phrases matching any selected key; an empty selection keeps them all. */
export function filterByLevel<T extends Levelled>(
  phrases: T[],
  selected: ReadonlySet<LevelKey>
): T[] {
  if (selected.size === 0) return phrases;
  return phrases.filter((phrase) => selected.has(levelKey(phrase)));
}
