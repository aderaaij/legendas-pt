import { useCallback, useEffect, useState } from "react";

import {
  getEpisodeSuggestions,
  resolveSuggestion,
  type EpisodeSuggestion,
} from "@/lib/db/phrase-suggestions";
import { updatePhrase } from "@/lib/db/phrases";

/**
 * Admin view of an episode's reader suggestions: accepting swaps in the
 * suggested translation, rejecting keeps the current one. `onAccepted` runs
 * after a translation changed, so other cards can refresh.
 */
export function useReaderSuggestions(
  episodeId: string | undefined,
  onAccepted: () => void
) {
  const [suggestions, setSuggestions] = useState<EpisodeSuggestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!episodeId) return [];
    const fresh = await getEpisodeSuggestions(episodeId);
    setSuggestions(fresh);
    return fresh;
  }, [episodeId]);

  const reload = useCallback(async () => {
    try {
      await load();
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load the suggestions");
    }
  }, [load]);

  useEffect(() => {
    (async () => {
      await reload();
    })();
  }, [reload]);

  const decide = useCallback(
    async (suggestion: EpisodeSuggestion, accept: boolean) => {
      try {
        setBusyId(suggestion.id);
        setError(null);
        if (accept) {
          // The phrase may have been edited or deleted since this page loaded:
          // only overwrite the translation the admin is looking at.
          const fresh = (await load()).find((s) => s.id === suggestion.id);
          if (fresh?.status !== "pending") {
            throw new Error("This suggestion was already decided.");
          }
          if (
            !fresh.phrase_id ||
            fresh.phrase?.phrase !== suggestion.phrase?.phrase ||
            fresh.phrase?.translation !== suggestion.phrase?.translation
          ) {
            throw new Error("The phrase changed since this page loaded. Check it and decide again.");
          }
          // Translation first: if the second step fails the suggestion stays
          // open and accepting it again is harmless.
          await updatePhrase(fresh.phrase_id, {
            translation: fresh.suggested_translation,
          });
          onAccepted();
        }
        await resolveSuggestion(suggestion.id, accept ? "accepted" : "rejected");
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save the decision");
      } finally {
        setBusyId(null);
      }
    },
    [load, onAccepted]
  );

  const accept = useCallback((s: EpisodeSuggestion) => decide(s, true), [decide]);
  const reject = useCallback((s: EpisodeSuggestion) => decide(s, false), [decide]);

  return { suggestions, error, busyId, reload, accept, reject };
}
