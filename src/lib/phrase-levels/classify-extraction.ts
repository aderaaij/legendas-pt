/**
 * Give an extraction's phrases a CEFR level: the worker's single entry point,
 * shared by the series import, manual upload and the backfill job. Holds the LLM
 * call, so it must only be imported by the worker.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { getUnlevelledPhrases, savePhraseLevels } from "@/lib/db/phrase-levels";
import type { TargetLanguage } from "@/lib/i18n/languages";
import { classifyLevels } from "@/lib/llm/classify-levels";
import { groupAnswers, toBatches } from "./batches";

/**
 * Levels only phrases without one, and saves after each batch, so a retry
 * continues where a failure stopped. Returns how many phrases got a level.
 * Throws on any failure; a missing migration fails before the first LLM call.
 */
export async function classifyExtraction(
  client: SupabaseClient,
  { extractionId, language }: { extractionId: string; language: TargetLanguage },
  classify: typeof classifyLevels = classifyLevels
): Promise<number> {
  const phrases = await getUnlevelledPhrases(client, extractionId);
  let saved = 0;
  for (const batch of toBatches(phrases)) {
    const idsByLevel = groupAnswers(batch, await classify(batch, language));
    if (idsByLevel.size === 0) throw new Error("The model returned no usable levels");
    saved += await savePhraseLevels(client, idsByLevel);
  }
  return saved;
}
