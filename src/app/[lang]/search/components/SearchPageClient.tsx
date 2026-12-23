"use client";

import { Search } from "lucide-react";

import { useLanguage } from "@/hooks/useLanguage";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { MAX_SEARCH_LENGTH } from "@/utils/phraseSearch";
import { usePhraseSearch, type SearchState } from "../usePhraseSearch";
import { SearchResultCard } from "./SearchResultCard";

function statusMessage(
  state: SearchState,
  query: string,
  t: Dictionary["search"]
): string {
  if (state.status !== "done") return t[state.status];
  const { results, hasMore } = state.page;
  if (results.length === 0) return t.empty(query);
  return hasMore ? t.capped(results.length) : t.resultCount(results.length);
}

export default function SearchPageClient() {
  const { t } = useLanguage();
  const { input, setInput, query, state, submit, retry } = usePhraseSearch();
  const loading = state.status === "loading";
  const failed = state.status === "error";

  return (
    <>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="flex items-center gap-3 rounded-[var(--radius)] px-4 focus-within:outline-2 focus-within:outline-[var(--accent)]"
        style={{ background: "var(--surface)", border: "1px solid var(--border2)" }}
      >
        <Search
          aria-hidden
          className="h-[18px] w-[18px] shrink-0"
          style={{ color: "var(--muted)" }}
        />
        <input
          type="search"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          aria-label={t.search.label}
          placeholder={t.search.placeholder}
          maxLength={MAX_SEARCH_LENGTH}
          autoFocus={!input}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          className="w-full min-w-0 bg-transparent py-3 text-base outline-none"
          style={{ color: "var(--text)" }}
        />
      </form>

      <p
        role="status"
        className="my-4 text-[13.5px]"
        style={{ color: failed ? "var(--accent2)" : "var(--muted)" }}
      >
        {statusMessage(state, query, t.search)}
      </p>
      {failed && (
        <button
          type="button"
          onClick={retry}
          className="text-sm font-semibold underline hover:no-underline"
          style={{ color: "var(--text)" }}
        >
          {t.common.retry}
        </button>
      )}

      {state.page && state.page.results.length > 0 && (
        <ul
          aria-busy={loading}
          className="grid gap-3 transition-opacity"
          style={{ opacity: loading ? 0.5 : 1 }}
        >
          {state.page.results.map((result) => (
            <li key={result.id}>
              <SearchResultCard result={result} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
