import { useCallback, useEffect, useState } from "react";

import { getOpenSuggestionEpisodes } from "@/lib/db/phrase-suggestions";
import { groupByEpisode } from "@/utils/phraseSuggestions";

type OpenRow = Awaited<ReturnType<typeof getOpenSuggestionEpisodes>>[number];

/** Episodes with open reader suggestions; null while loading. */
export function useOpenSuggestions() {
  const [episodes, setEpisodes] = useState<ReturnType<
    typeof groupByEpisode<OpenRow["episode"]>
  > | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setEpisodes(groupByEpisode(await getOpenSuggestionEpisodes()));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load the suggestions");
    }
  }, []);

  useEffect(() => {
    (async () => {
      await refresh();
    })();
  }, [refresh]);

  return { episodes, error, refresh };
}
