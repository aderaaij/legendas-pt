import { useCallback, useMemo, useState } from "react";

import type { ExtractedPhrase } from "@/lib/supabase";
import { filterByLevel, levelOptions, type LevelKey } from "@/lib/phrase-levels/cefr";

/** The episode page's CEFR filter: its options, the selection and its effect. */
export function useLevelFilter(phrases: ExtractedPhrase[]) {
  const [selected, setSelected] = useState<ReadonlySet<LevelKey>>(new Set());
  const options = useMemo(() => levelOptions(phrases), [phrases]);
  const levelPhrases = useMemo(
    () => filterByLevel(phrases, selected),
    [phrases, selected]
  );

  const toggle = useCallback((key: LevelKey) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }, []);
  const clear = useCallback(() => setSelected(new Set()), []);

  return { options, selected, levelPhrases, toggle, clear };
}
