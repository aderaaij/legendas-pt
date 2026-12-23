import { supabase } from "@/lib/supabase-client";
import { DEFAULT_LANGUAGE, type TargetLanguage } from "@/lib/i18n/languages";
import { MAX_SEARCH_LENGTH, containsFilter } from "@/utils/phraseSearch";

/** Most results a search shows; one more is fetched to know if there are more. */
const SEARCH_RESULT_LIMIT = 50;

/** One match, as returned by `search_phrases()` (database/phrase_search.sql). */
export interface PhraseSearchResult {
  id: string;
  phrase: string;
  translation: string;
  show_name: string;
  season: number | null;
  episode_number: number | null;
  episode_title: string | null;
}

export interface PhraseSearchPage {
  results: PhraseSearchResult[];
  hasMore: boolean;
}

// PostgREST's "no such function": the migration has not been applied yet.
const FUNCTION_NOT_FOUND = "PGRST202";
let functionMissing = false;

/**
 * Phrases containing `query` (in either language) from shows in `language`,
 * best matches first. Throws on failure or abort.
 */
export async function searchPhrases(
  query: string,
  language: TargetLanguage,
  signal: AbortSignal
): Promise<PhraseSearchPage> {
  const term = query.trim().slice(0, MAX_SEARCH_LENGTH);

  if (!functionMissing) {
    const { data, error } = await supabase
      .rpc(
        "search_phrases",
        {
          p_query: term,
          p_language: language,
          p_limit: SEARCH_RESULT_LIMIT + 1,
        },
        { get: true }
      )
      .abortSignal(signal);
    if (!error) return toPage((data ?? []) as PhraseSearchResult[]);
    if (error.code !== FUNCTION_NOT_FOUND) throw new Error(error.message);
    functionMissing = true;
  }

  return toPage(await searchWithoutFunction(term, language, signal));
}

function toPage(rows: PhraseSearchResult[]): PhraseSearchPage {
  return {
    results: rows.slice(0, SEARCH_RESULT_LIMIT),
    hasMore: rows.length > SEARCH_RESULT_LIMIT,
  };
}

// Embeds are to-one here; the untyped client would infer arrays.
interface FallbackRow {
  id: string;
  phrase: string;
  translation: string;
  phrase_extractions: {
    shows: { name: string };
    episodes: {
      season: number | null;
      episode_number: number | null;
      title: string | null;
    } | null;
  };
}

/** Accent-sensitive and unranked, for a database without `search_phrases()`. */
async function searchWithoutFunction(
  term: string,
  language: TargetLanguage,
  signal: AbortSignal
): Promise<PhraseSearchResult[]> {
  const ofLanguage =
    language === DEFAULT_LANGUAGE
      ? `language.is.null,language.eq.${language}`
      : `language.eq.${language}`;

  const { data, error } = await supabase
    .from("extracted_phrases")
    .select(
      `id, phrase, translation,
       phrase_extractions!inner(
         shows!inner(name),
         episodes(season, episode_number, title)
       )`
    )
    .or(containsFilter(["phrase", "translation"], term))
    .or(ofLanguage, { referencedTable: "phrase_extractions.shows" })
    .order("phrase")
    .order("id")
    .limit(SEARCH_RESULT_LIMIT + 1)
    .abortSignal(signal)
    .overrideTypes<FallbackRow[], { merge: false }>();
  if (error) throw new Error(error.message);

  return data.map(({ id, phrase, translation, phrase_extractions }) => ({
    id,
    phrase,
    translation,
    show_name: phrase_extractions.shows.name,
    season: phrase_extractions.episodes?.season ?? null,
    episode_number: phrase_extractions.episodes?.episode_number ?? null,
    episode_title: phrase_extractions.episodes?.title ?? null,
  }));
}
