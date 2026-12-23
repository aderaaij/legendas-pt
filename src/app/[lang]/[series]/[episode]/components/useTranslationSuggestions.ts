import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/hooks/useAuth";
import {
  createSuggestion,
  getOwnOpenSuggestions,
  type OwnSuggestion,
} from "@/lib/db/phrase-suggestions";
import type { ExtractedPhrase } from "@/lib/supabase";
import {
  cleanSuggestionText,
  validateSuggestion,
  type SuggestionErrorKey,
} from "@/utils/phraseSuggestions";

/**
 * The signed-in user's open translation suggestions on this episode, and
 * sending new ones. `available` stays false when signed out, or when the
 * suggestions can't be loaded (e.g. the migration has not been applied).
 */
export function useTranslationSuggestions(episodeId: string) {
  const { user } = useAuth();
  const userId = user?.id;
  const [loaded, setLoaded] = useState<{ userId: string; open: OwnSuggestion[] } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getOwnOpenSuggestions(userId, episodeId)
      .then((open) => {
        if (!cancelled) setLoaded({ userId, open });
      })
      .catch((err) => console.warn("Translation suggestions unavailable:", err));
    return () => {
      cancelled = true;
    };
  }, [userId, episodeId]);

  const own = loaded && loaded.userId === userId ? loaded.open : null;

  /** Send a suggestion; resolves to why it was refused, or null once stored. */
  const submit = useCallback(
    async (
      phrase: ExtractedPhrase,
      suggested: string,
      note: string
    ): Promise<SuggestionErrorKey | null> => {
      const invalid = validateSuggestion(suggested, note, phrase.translation);
      if (invalid) return invalid;
      const result = await createSuggestion(
        phrase.id,
        cleanSuggestionText(suggested),
        cleanSuggestionText(note)
      );
      if ("error" in result) return result.error;
      setLoaded((current) =>
        current && { ...current, open: [...current.open, result.suggestion] }
      );
      return null;
    },
    []
  );

  return {
    available: own !== null,
    suggestionFor: (phraseId: string) => own?.find((s) => s.phrase_id === phraseId),
    submit,
  };
}
