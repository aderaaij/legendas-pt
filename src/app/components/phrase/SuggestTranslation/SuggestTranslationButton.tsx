"use client";

import { MessageSquareCheck, MessageSquarePlus } from "lucide-react";

import { useLanguage } from "@/hooks/useLanguage";

interface SuggestTranslationButtonProps {
  phrase: string;
  /** The user already has an open suggestion for this phrase. */
  sent: boolean;
  size?: number;
  /** Gets the button, so focus can return to it. */
  onClick: (button: HTMLElement) => void;
}

/** Opens the suggestion form (or the user's open suggestion) from a phrase card. */
export function SuggestTranslationButton({
  phrase,
  sent,
  size = 16,
  onClick,
}: SuggestTranslationButtonProps) {
  const { t } = useLanguage();
  const label = sent ? t.suggestions.viewOwn : t.suggestions.button;
  const Icon = sent ? MessageSquareCheck : MessageSquarePlus;
  return (
    <button
      type="button"
      onClick={(event) => onClick(event.currentTarget)}
      className="-m-1 p-1 transition-opacity hover:opacity-80"
      style={{ color: sent ? "var(--green)" : "var(--muted)" }}
      title={label}
      aria-label={`${label}: ${phrase}`}
    >
      <Icon size={size} aria-hidden />
    </button>
  );
}
