import type { SupabaseClient } from "@supabase/supabase-js";

import { fetchAll } from "@/lib/db/fetch-all";
import type { LibraryEntry } from "@/lib/series-requests/library";
import type { LookupPhrase } from "@/types/episode-lookup";

import type { LookupStore } from "./lookup";
import type { EpisodeCandidate } from "./match";

interface ShowRow extends LibraryEntry {
  id: string;
}

interface EssentialRow {
  translation: string;
  // To-one; the untyped client would infer an array.
  essential: { id: string; expression: string; translation: string } | null;
}

/**
 * `client` must be the public (anon) client: the answer goes to anyone. Name
 * every column, so nothing that shouldn't be public slips in; the subtitle
 * columns of `phrase_extractions` are off limits.
 */
export function createLookupStore(client: SupabaseClient): LookupStore<ShowRow> {
  return {
    listShows: () =>
      fetchAll<ShowRow>((from, to) =>
        client.from("shows").select("id, name, language, rtp_links").order("id").range(from, to)
      ),

    listEpisodes: (show) =>
      fetchAll<EpisodeCandidate>((from, to) =>
        client
          .from("episodes")
          .select("id, season, episode_number, title, description")
          .eq("show_id", show.id)
          .order("id")
          .range(from, to)
      ),

    async listEssentials(episodeId) {
      const { data, error } = await client
        .from("episode_essentials")
        .select("translation, essential:essentials(id, expression, translation)")
        .eq("episode_id", episodeId)
        .order("rank")
        .overrideTypes<EssentialRow[], { merge: false }>();
      if (error) throw new Error(error.message);
      return data.flatMap(({ translation, essential }) =>
        essential
          ? [
              {
                id: essential.id,
                expression: essential.expression,
                translation: translation || essential.translation,
              },
            ]
          : []
      );
    },

    async listPhrases(episodeId) {
      const { data: extractions, error } = await client
        .from("phrase_extractions")
        .select("id")
        .eq("episode_id", episodeId);
      if (error) throw new Error(error.message);
      if (extractions.length === 0) return [];
      return fetchAll<LookupPhrase>((from, to) =>
        client
          .from("extracted_phrases")
          .select("id, phrase, translation")
          .in("extraction_id", extractions.map(({ id }) => id))
          .order("extraction_id")
          .order("position_in_content")
          .order("id")
          .range(from, to)
      );
    },
  };
}
