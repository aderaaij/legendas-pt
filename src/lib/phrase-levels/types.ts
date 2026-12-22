/**
 * Shapes for a `phrase_levels` job: give the phrases of a list of extractions a
 * CEFR level. Like the other job types, the plan and live per-extraction state
 * live in `extraction_jobs.results`.
 */
import type { ImportSummary } from "@/lib/series-import/types";

export interface PhraseLevelsPlan {
  /** Extractions with unlevelled phrases, in order. */
  extractionIds: string[];
}

export interface LevelItemState {
  /** `skipped` = the extraction no longer exists. */
  status: "success" | "skipped" | "failed";
  label?: string;
  /** Phrases that got a level. */
  count?: number;
  error?: string;
}

export interface PhraseLevelsResults {
  plan: PhraseLevelsPlan;
  /** Finished extractions, keyed by extraction id (absent = not processed yet). */
  extractions: Record<string, LevelItemState>;
  /** Same keys as a series import so `JobStatusBanner` renders it as-is. */
  summary: ImportSummary;
}
