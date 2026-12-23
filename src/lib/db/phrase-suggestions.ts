// Reader translation suggestions (database/phrase_suggestions.sql). Row-level
// security decides who may do what; accepting one is a plain `updatePhrase`
// (lib/db/phrases.ts) followed by `resolveSuggestion`.
import { supabase } from "@/lib/supabase-client";
import type { PhraseSuggestion } from "@/types/database";
import { suggestionErrorKey, type SuggestionErrorKey } from "@/utils/phraseSuggestions";

import { fetchAll } from "./fetch-all";
import { EPISODE_EMBED, type EpisodeEmbed } from "./phrase-review";

/** A readable error for the admin pages, also before the migration has run. */
function adminError(error: { code?: string; message: string }): Error {
  return new Error(
    error.code === "PGRST205" || error.code === "42P01"
      ? "Reader suggestions are not set up yet: apply database/phrase_suggestions.sql."
      : error.message
  );
}

export type OwnSuggestion = Pick<
  PhraseSuggestion,
  "phrase_id" | "suggested_translation" | "note"
>;

/** A user's open suggestions on one episode. Throws if the table is missing. */
export async function getOwnOpenSuggestions(
  userId: string,
  episodeId: string
): Promise<OwnSuggestion[]> {
  const { data, error } = await supabase
    .from("phrase_suggestions")
    .select("phrase_id, suggested_translation, note")
    .eq("user_id", userId) // admins can read everyone's
    .eq("episode_id", episodeId)
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** Send a suggestion as the signed-in user. */
export async function createSuggestion(
  phraseId: string,
  suggestedTranslation: string,
  note: string
): Promise<{ suggestion: OwnSuggestion } | { error: SuggestionErrorKey }> {
  const { data, error } = await supabase
    .from("phrase_suggestions")
    .insert({
      phrase_id: phraseId,
      suggested_translation: suggestedTranslation,
      note: note || null,
    })
    .select("phrase_id, suggested_translation, note")
    .single();
  return error ? { error: suggestionErrorKey(error) } : { suggestion: data };
}

export type EpisodeSuggestion = Omit<PhraseSuggestion, "user_id" | "resolved_by"> & {
  /** The phrase as it is now; null once deleted. */
  phrase: { phrase: string; translation: string } | null;
};

/** Every suggestion on an episode, oldest first (admin). */
export async function getEpisodeSuggestions(
  episodeId: string
): Promise<EpisodeSuggestion[]> {
  const { data, error } = await supabase
    .from("phrase_suggestions")
    .select(
      "id, phrase_id, episode_id, original_phrase, original_translation, suggested_translation, note, status, resolved_at, created_at, phrase:extracted_phrases(phrase, translation)"
    )
    .eq("episode_id", episodeId)
    .order("created_at", { ascending: true });
  if (error) throw adminError(error);
  // To-one embed: a single object at runtime, typed as an array by supabase-js.
  return (data ?? []) as unknown as EpisodeSuggestion[];
}

/** Record the decision on a pending suggestion (admin). */
export async function resolveSuggestion(
  id: string,
  status: "accepted" | "rejected"
): Promise<void> {
  const { data, error } = await supabase
    .from("phrase_suggestions")
    .update({ status })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  if (error) throw adminError(error);
  if (!data?.length) throw new Error("This suggestion was already decided. Reload to see it.");
}

/** Every open suggestion with its episode, for the list on /upload (admin). */
export async function getOpenSuggestionEpisodes(): Promise<
  { episode_id: string; episode: EpisodeEmbed }[]
> {
  return fetchAll(async (from, to) => {
    const { data, error } = await supabase
      .from("phrase_suggestions")
      .select(`episode_id, ${EPISODE_EMBED}`)
      .eq("status", "pending")
      .order("id")
      .range(from, to);
    if (error) throw adminError(error);
    return {
      data: data as unknown as { episode_id: string; episode: EpisodeEmbed }[],
      error: null,
    };
  });
}
