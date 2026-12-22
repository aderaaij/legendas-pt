"use client";

import { MessageSquarePlus, RefreshCw } from "lucide-react";

import type { EpisodeSuggestion } from "@/lib/db/phrase-suggestions";

import ReaderSuggestionRow from "./ReaderSuggestionRow";

interface ReaderSuggestionsSectionProps {
  suggestions: EpisodeSuggestion[];
  error: string | null;
  busyId: string | null;
  onAccept: (suggestion: EpisodeSuggestion) => void;
  onReject: (suggestion: EpisodeSuggestion) => void;
  onReload: () => void;
}

/** The "Reader suggestions" card: translations that users proposed. */
export default function ReaderSuggestionsSection({
  suggestions,
  error,
  busyId,
  onAccept,
  onReject,
  onReload,
}: ReaderSuggestionsSectionProps) {
  const pending = suggestions.filter((suggestion) => suggestion.status === "pending");
  const decided = suggestions.filter((suggestion) => suggestion.status !== "pending");
  const renderRow = (suggestion: EpisodeSuggestion) => (
    <ReaderSuggestionRow
      key={suggestion.id}
      suggestion={suggestion}
      busy={busyId === suggestion.id}
      disabled={busyId !== null}
      onAccept={onAccept}
      onReject={onReject}
    />
  );

  return (
    <div
      className="mb-8 rounded-[var(--radius-lg)] p-6"
      style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
    >
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <MessageSquarePlus className="h-6 w-6" style={{ color: "var(--muted)" }} />
        <h2 className="text-2xl font-semibold" style={{ color: "var(--text)" }}>
          Reader suggestions
        </h2>
        {pending.length > 0 && (
          <span
            className="rounded-full px-3 py-1 text-sm font-medium"
            style={{ background: "rgba(245,196,81,.15)", color: "var(--gold)" }}
          >
            {pending.length} to check
          </span>
        )}
        <div className="flex-1" />
        <button
          onClick={onReload}
          className="grid h-9 w-9 place-items-center rounded-lg"
          style={{ border: "1px solid var(--border2)", color: "var(--muted)" }}
          aria-label="Reload reader suggestions"
          title="Reload"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      <p className="mb-6 text-sm" style={{ color: "var(--muted)" }}>
        Translations that signed-in users proposed on the episode page. Nothing
        changes until you decide.
      </p>

      {error && (
        <p role="alert" className="mb-4 text-sm" style={{ color: "var(--accent2)" }}>
          {error}
        </p>
      )}

      {pending.length > 0 ? (
        <ul className="space-y-2">{pending.map(renderRow)}</ul>
      ) : (
        !error && (
          <p className="text-sm" style={{ color: "var(--faint)" }}>
            Nothing to check.
          </p>
        )
      )}

      {decided.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm" style={{ color: "var(--muted)" }}>
            {decided.length} already decided
          </summary>
          <ul className="mt-2 space-y-2">{decided.map(renderRow)}</ul>
        </details>
      )}
    </div>
  );
}
