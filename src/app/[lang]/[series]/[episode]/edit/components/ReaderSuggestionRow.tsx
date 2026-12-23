import { Check, Loader2, X } from "lucide-react";

import type { EpisodeSuggestion } from "@/lib/db/phrase-suggestions";
import { suggestionDrift, type SuggestionDrift } from "@/utils/phraseSuggestions";

const DRIFT_NOTES: Record<Exclude<SuggestionDrift, "none">, string> = {
  deleted: "This phrase no longer exists, so there is nothing to update.",
  applied: "The phrase already has this translation.",
  changed: "The phrase was edited after this was suggested.",
};

interface ReaderSuggestionRowProps {
  suggestion: EpisodeSuggestion;
  busy: boolean;
  /** Another decision is being saved. */
  disabled: boolean;
  onAccept: (suggestion: EpisodeSuggestion) => void;
  onReject: (suggestion: EpisodeSuggestion) => void;
}

/** One reader suggestion: current vs suggested, their note, and the decision. */
export default function ReaderSuggestionRow({
  suggestion,
  busy,
  disabled,
  onAccept,
  onReject,
}: ReaderSuggestionRowProps) {
  const { phrase, status } = suggestion;
  const pending = status === "pending";
  const drift = pending ? suggestionDrift(suggestion) : "none";
  // Decided rows show what the suggestion was up against at the time.
  const showSnapshot = !pending || drift === "changed" || drift === "deleted";
  return (
    <li
      className="rounded-lg px-4 py-3 [overflow-wrap:anywhere]"
      style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}
    >
      <p className="font-bold">{phrase?.phrase ?? suggestion.original_phrase}</p>
      <dl className="mt-2 grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1 text-sm">
        {showSnapshot && (
          <>
            <dt style={{ color: "var(--faint)" }}>Was</dt>
            <dd style={{ color: "var(--muted)" }}>
              {phrase && phrase.phrase !== suggestion.original_phrase &&
                `${suggestion.original_phrase} — `}
              {suggestion.original_translation}
            </dd>
          </>
        )}
        {pending && phrase && (
          <>
            <dt style={{ color: "var(--faint)" }}>Current</dt>
            <dd style={{ color: "var(--muted)" }}>{phrase.translation}</dd>
          </>
        )}
        <dt style={{ color: "var(--faint)" }}>Suggested</dt>
        <dd>{suggestion.suggested_translation}</dd>
      </dl>
      {suggestion.note && (
        <p className="mt-2 text-xs italic" style={{ color: "var(--faint)" }}>
          Reader&apos;s note: {suggestion.note}
        </p>
      )}
      {drift !== "none" && (
        <p className="mt-2 text-xs" style={{ color: "var(--gold)" }}>
          {DRIFT_NOTES[drift]}
        </p>
      )}

      <div className="mt-3 flex items-center gap-2">
        {pending ? (
          <>
            {phrase && (
              <button
                onClick={() => onAccept(suggestion)}
                disabled={disabled}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm disabled:opacity-50"
                style={{ background: "var(--accent)", color: "#fff" }}
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {drift === "applied" ? "Mark accepted" : "Use suggestion"}
              </button>
            )}
            <button
              onClick={() => onReject(suggestion)}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm disabled:opacity-50"
              style={{ border: "1px solid var(--border2)", color: "var(--muted)" }}
            >
              <X className="h-4 w-4" />
              {phrase ? "Keep current" : "Dismiss"}
            </button>
          </>
        ) : (
          <span
            className="text-xs font-medium"
            style={{ color: status === "accepted" ? "var(--green)" : "var(--faint)" }}
          >
            {status === "accepted" ? "Suggestion used" : "Not used"}
          </span>
        )}
      </div>
    </li>
  );
}
