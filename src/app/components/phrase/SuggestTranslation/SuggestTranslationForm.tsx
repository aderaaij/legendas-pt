"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";

import { fieldInputClassName, fieldInputStyle } from "@/app/components/ui/FormField";
import { useLanguage } from "@/hooks/useLanguage";
import {
  MAX_NOTE_LENGTH,
  MAX_SUGGESTION_LENGTH,
  type SuggestionErrorKey,
} from "@/utils/phraseSuggestions";

interface SuggestTranslationFormProps {
  /** Resolves to why the suggestion was refused, or null once stored. */
  onSubmit: (suggested: string, note: string) => Promise<SuggestionErrorKey | null>;
}

/** A better translation plus an optional note. */
export function SuggestTranslationForm({ onSubmit }: SuggestTranslationFormProps) {
  const { t } = useLanguage();
  const id = useId();
  const [suggested, setSuggested] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<SuggestionErrorKey | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      setError(await onSubmit(suggested, note));
    } catch {
      setError("failed");
    } finally {
      setSubmitting(false);
    }
  };

  const labelClass = "mb-1 block text-sm font-medium";
  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4">
      <div>
        <label htmlFor={`${id}-text`} className={labelClass} style={{ color: "var(--muted)" }}>
          {t.suggestions.textLabel}
        </label>
        <textarea
          id={`${id}-text`}
          lang="en"
          rows={2}
          required
          maxLength={MAX_SUGGESTION_LENGTH}
          value={suggested}
          onChange={(event) => setSuggested(event.target.value)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={fieldInputClassName}
          style={fieldInputStyle}
        />
      </div>
      <div>
        <label htmlFor={`${id}-note`} className={labelClass} style={{ color: "var(--muted)" }}>
          {t.suggestions.noteLabel}
        </label>
        <textarea
          id={`${id}-note`}
          rows={2}
          maxLength={MAX_NOTE_LENGTH}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t.suggestions.notePlaceholder}
          className={fieldInputClassName}
          style={fieldInputStyle}
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm" style={{ color: "var(--accent2)" }}>
          {t.suggestions.errors[error]}
        </p>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-2 font-medium disabled:opacity-50"
        style={{ background: "var(--accent)", color: "#fff" }}
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {submitting ? t.suggestions.submitting : t.suggestions.submit}
      </button>
    </form>
  );
}
