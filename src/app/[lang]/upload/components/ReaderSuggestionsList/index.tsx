"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";

import { episodeLabel } from "@/lib/db/phrase-review";
import { episodeSlugPart, generateShowSlug } from "@/utils/slugify";

import { useOpenSuggestions } from "./useOpenSuggestions";

/** Admin: which episodes have reader suggestions waiting, linking to each. */
export default function ReaderSuggestionsList() {
  const { episodes, error, refresh } = useOpenSuggestions();

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex items-start gap-4">
        <p className="flex-1 text-sm" style={{ color: "var(--muted)" }}>
          Better translations proposed by signed-in users. Accept or reject them
          on the episode&apos;s edit page.
        </p>
        <button
          onClick={refresh}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
          style={{ border: "1px solid var(--border2)", color: "var(--muted)" }}
          aria-label="Reload suggestions"
          title="Reload"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {error ? (
        <p role="alert" className="text-sm" style={{ color: "var(--accent2)" }}>
          {error}
        </p>
      ) : episodes == null ? (
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Loading suggestions…
        </p>
      ) : episodes.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--faint)" }}>
          No open suggestions.
        </p>
      ) : (
        <ul className="space-y-2">
          {episodes.map(({ episodeId, episode, count }) => (
            <li key={episodeId}>
              <Link
                href={`/${generateShowSlug(episode?.show?.name ?? "")}/${episodeSlugPart(
                  episode?.season ?? undefined,
                  episode?.episode_number ?? undefined
                )}/edit`}
                className="flex items-center justify-between gap-4 rounded-lg px-4 py-3 transition-opacity hover:opacity-80"
                style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}
              >
                <span className="font-bold">{episodeLabel(episode)}</span>
                <span
                  className="shrink-0 rounded-full px-3 py-1 text-sm font-medium"
                  style={{ background: "rgba(245,196,81,.15)", color: "var(--gold)" }}
                >
                  {count} to check
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
