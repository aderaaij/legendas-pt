import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import { useLanguage } from "@/hooks/useLanguage";
import { searchPhrases, type PhraseSearchPage } from "@/lib/db/phrase-search";
import { isSearchable } from "@/utils/phraseSearch";

const DEBOUNCE_MS = 300;

/** What a finished search left behind; `page` is null when it failed. */
interface Settled {
  key: string;
  page: PhraseSearchPage | null;
}

export type SearchState =
  | { status: "idle" | "tooShort" | "error"; page: null }
  /** `page` holds the previous results, if any, until the new ones arrive. */
  | { status: "loading"; page: PhraseSearchPage | null }
  | { status: "done"; page: PhraseSearchPage };

/**
 * Search-as-you-type for the /search page. The input updates at once; the
 * search and the `?q=` in the URL follow after a pause in typing (or on
 * `submit`). A new search aborts the one before it.
 */
export function usePhraseSearch() {
  const { lang } = useLanguage();
  const urlQuery = useSearchParams().get("q") ?? "";
  const [input, setInput] = useState(urlQuery);
  const [query, setQuery] = useState(urlQuery.trim());
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled | null>(null);

  // Follow URL changes made elsewhere (back/forward, the nav link). Our own
  // writes below already match `query`.
  const [seenUrlQuery, setSeenUrlQuery] = useState(urlQuery);
  if (urlQuery !== seenUrlQuery) {
    setSeenUrlQuery(urlQuery);
    if (urlQuery.trim() !== query) {
      setInput(urlQuery);
      setQuery(urlQuery.trim());
    }
  }

  const commit = (value: string) => {
    const next = value.trim();
    if (next === query) return;
    setQuery(next);
    // Not router.replace(): the page itself doesn't depend on the query.
    window.history.replaceState(
      null,
      "",
      next ? `/search?q=${encodeURIComponent(next)}` : "/search"
    );
  };

  useEffect(() => {
    const timer = setTimeout(() => commit(input), DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // Only typing restarts the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  const searchable = isSearchable(query);
  const key = `${lang}:${attempt}:${query}`;

  useEffect(() => {
    if (!searchable) return;
    const controller = new AbortController();
    (async () => {
      let page: PhraseSearchPage | null = null;
      try {
        page = await searchPhrases(query, lang, controller.signal);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Phrase search failed:", error);
        }
      }
      if (!controller.signal.aborted) setSettled({ key, page });
    })();
    return () => controller.abort();
  }, [key, query, lang, searchable]);

  return {
    input,
    setInput,
    query,
    state: toState(query, searchable, settled, key),
    submit: () => commit(input),
    retry: () => setAttempt((n) => n + 1),
  };
}

function toState(
  query: string,
  searchable: boolean,
  settled: Settled | null,
  key: string
): SearchState {
  if (!query) return { status: "idle", page: null };
  if (!searchable) return { status: "tooShort", page: null };
  if (settled?.key !== key) {
    return { status: "loading", page: settled?.page ?? null };
  }
  return settled.page
    ? { status: "done", page: settled.page }
    : { status: "error", page: null };
}
