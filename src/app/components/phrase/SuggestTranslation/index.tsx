"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import ModalBase from "@/app/components/ui/ModalBase";
import { useLanguage } from "@/hooks/useLanguage";
import type { OwnSuggestion } from "@/lib/db/phrase-suggestions";
import type { ExtractedPhrase } from "@/lib/supabase";
import type { SuggestionErrorKey } from "@/utils/phraseSuggestions";

import { SuggestTranslationForm } from "./SuggestTranslationForm";

interface SuggestTranslationModalProps {
  /** The phrase to suggest a translation for; null = closed. */
  phrase: ExtractedPhrase | null;
  /** The user's open suggestion for it, shown instead of the form. */
  sent: OwnSuggestion | undefined;
  onSubmit: (
    phrase: ExtractedPhrase,
    suggested: string,
    note: string
  ) => Promise<SuggestionErrorKey | null>;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

/** Suggest a better translation, or look back at the one you already sent. */
export function SuggestTranslationModal({
  phrase,
  sent,
  onSubmit,
  onClose,
  onCloseAutoFocus,
}: SuggestTranslationModalProps) {
  const { t } = useLanguage();
  return (
    <ModalBase
      isOpen={phrase !== null}
      onClose={onClose}
      onCloseAutoFocus={onCloseAutoFocus}
      contentClassName="max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg p-6"
    >
      {phrase && (
        <>
          <div className="mb-4 flex items-start justify-between gap-4">
            <Dialog.Title className="text-xl font-bold" style={{ color: "var(--text)" }}>
              {t.suggestions.title}
            </Dialog.Title>
            <Dialog.Close
              className="transition-opacity hover:opacity-80"
              style={{ color: "var(--muted)" }}
              aria-label={t.common.close}
            >
              <X size={20} aria-hidden />
            </Dialog.Close>
          </div>

          <Dialog.Description asChild>
            <div className="text-sm [overflow-wrap:anywhere]">
              <p className="font-bold" style={{ color: "var(--text)" }}>
                {phrase.phrase}
              </p>
              <p className="mt-1" style={{ color: "var(--muted)" }}>
                {t.suggestions.current}: {phrase.translation}
              </p>
            </div>
          </Dialog.Description>

          <div aria-live="polite">
            {sent && (
              <div
                className="mt-4 rounded-lg p-4 text-sm [overflow-wrap:anywhere]"
                style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}
              >
                <p style={{ color: "var(--green)" }}>{t.suggestions.sent}</p>
                <p className="mt-2 font-bold" style={{ color: "var(--text)" }}>
                  {sent.suggested_translation}
                </p>
                {sent.note && (
                  <p className="mt-1" style={{ color: "var(--muted)" }}>
                    {sent.note}
                  </p>
                )}
              </div>
            )}
          </div>
          {!sent && (
            <SuggestTranslationForm
              key={phrase.id}
              onSubmit={(suggested, note) => onSubmit(phrase, suggested, note)}
            />
          )}
        </>
      )}
    </ModalBase>
  );
}
