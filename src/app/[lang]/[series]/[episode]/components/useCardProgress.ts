import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/hooks/useAuth";
import { studyService } from "@/lib/study-service";
import type { CardStudy } from "@/types/spaced-repetition";
import {
  mergeCardStudies,
  progressByPhrase,
  type CardProgress,
} from "@/utils/cardProgress";

const EMPTY_PROGRESS: Map<string, CardProgress> = new Map();

/**
 * The signed-in user's study progress per phrase. Loaded once per phrase list;
 * after that each saved review is passed to `recordStudy`, so the cards follow
 * a study session however it ends — also when the last save finishes after the
 * modal has closed.
 */
export function useCardProgress(phraseIds: string[]) {
  const { user } = useAuth();
  // The id, not the object: AuthContext hands out a new user object on every
  // auth event.
  const userId = user?.id;
  const [studies, setStudies] = useState<Map<string, CardStudy>>(new Map());

  const idsKey = phraseIds.join(",");

  useEffect(() => {
    if (!userId || phraseIds.length === 0) return;
    let cancelled = false;
    (async () => {
      try {
        const loaded = await studyService.getCardStudies(userId, phraseIds);
        if (!cancelled) setStudies((current) => mergeCardStudies(current, loaded));
      } catch (error) {
        console.error("Error fetching card progress:", error);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, idsKey]);

  const recordStudy = useCallback((study: CardStudy) => {
    setStudies((current) => mergeCardStudies(current, [study]));
  }, []);

  const progress = useMemo(
    () => (userId ? progressByPhrase(studies.values(), userId) : EMPTY_PROGRESS),
    [studies, userId]
  );

  const getProgressForPhrase = useCallback(
    (phraseId: string): CardProgress | null => progress.get(phraseId) ?? null,
    [progress]
  );

  return { getProgressForPhrase, recordStudy };
}
