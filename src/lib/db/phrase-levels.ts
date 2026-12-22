// Phrase level persistence (database/phrase_levels.sql).
//
// Framework-free like the other db modules, and free of runtime imports from
// `@/lib/llm` (the start route is in the Next bundle). A phrase needs a level
// when its `cefr_level` is null; there is no separate "done" marker, so phrases
// added later or skipped by the model are picked up by the next backfill.
import type { SupabaseClient } from "@supabase/supabase-js";

import { fetchAll } from "@/lib/db/fetch-all";
import { EPISODE_EMBED, episodeLabel, type EpisodeEmbed } from "@/lib/db/phrase-review";
import { toTargetLanguage, type TargetLanguage } from "@/lib/i18n/languages";
import type { CefrLevel } from "@/lib/phrase-levels/cefr";

/** Name the missing migration instead of a raw "column does not exist". */
function levelsDbError(action: string, message: string): Error {
  const missingColumn =
    message.includes("cefr_level") && /does not exist|schema cache/.test(message);
  return new Error(
    missingColumn
      ? "Phrase levels aren't set up yet: apply database/phrase_levels.sql"
      : `${action}: ${message}`
  );
}

export interface UnlevelledPhrase {
  id: string;
  phrase: string;
  translation: string;
}

/** An extraction's phrases that have no level yet, in subtitle order. */
export async function getUnlevelledPhrases(
  client: SupabaseClient,
  extractionId: string
): Promise<UnlevelledPhrase[]> {
  try {
    return await fetchAll<UnlevelledPhrase>((from, to) =>
      client
        .from("extracted_phrases")
        .select("id, phrase, translation")
        .eq("extraction_id", extractionId)
        .is("cefr_level", null)
        .order("position_in_content", { ascending: true })
        .order("id")
        .range(from, to)
    );
  } catch (err) {
    throw levelsDbError(
      "Failed to load phrases to level",
      err instanceof Error ? err.message : String(err)
    );
  }
}

/** Store phrase ids grouped by level. Returns how many phrases got one. */
export async function savePhraseLevels(
  client: SupabaseClient,
  idsByLevel: ReadonlyMap<CefrLevel, string[]>
): Promise<number> {
  let saved = 0;
  for (const [level, ids] of idsByLevel) {
    const { error } = await client
      .from("extracted_phrases")
      .update({ cefr_level: level })
      .in("id", ids);
    if (error) throw levelsDbError("Failed to save phrase levels", error.message);
    saved += ids.length;
  }
  return saved;
}

export interface ExtractionToLevel {
  id: string;
  label: string;
}

/** Every episode extraction with at least one phrase without a level. */
export async function getUnlevelledExtractions(
  client: SupabaseClient
): Promise<ExtractionToLevel[]> {
  try {
    const rows = await fetchAll<{ id: string; episode: EpisodeEmbed }>(
      (from, to) =>
        client
          .from("phrase_extractions")
          .select(`id, ${EPISODE_EMBED}, extracted_phrases!inner(id)`)
          .not("episode_id", "is", null)
          .is("extracted_phrases.cefr_level", null)
          .limit(1, { referencedTable: "extracted_phrases" })
          .order("id")
          .range(from, to) as unknown as PromiseLike<{
          data: { id: string; episode: EpisodeEmbed }[] | null;
          error: { message: string } | null;
        }>
    );
    return rows
      .map((row) => ({ id: row.id, label: episodeLabel(row.episode) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  } catch (err) {
    throw levelsDbError(
      "Failed to find phrases to level",
      err instanceof Error ? err.message : String(err)
    );
  }
}

/** An extraction's label and language for the worker; null if it's gone. */
export async function getExtractionInfo(
  client: SupabaseClient,
  extractionId: string
): Promise<{ label: string; language: TargetLanguage } | null> {
  const { data, error } = await client
    .from("phrase_extractions")
    .select(`language, ${EPISODE_EMBED}`)
    .eq("id", extractionId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load extraction: ${error.message}`);
  if (!data) return null;
  const row = data as unknown as { language: string | null; episode: EpisodeEmbed };
  return {
    label: episodeLabel(row.episode),
    language: toTargetLanguage(row.language),
  };
}
