"use client";

import { Loader2, RefreshCw, Signal } from "lucide-react";

import JobStatusBanner from "@/app/components/common/JobStatusBanner";

import { usePhraseLevelsBackfill } from "./usePhraseLevelsBackfill";

/** Admin: give every phrase that has no CEFR level one. */
export default function PhraseLevelsBackfill() {
  const { unlevelledCount, starting, message, error, start, refresh } =
    usePhraseLevelsBackfill();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <JobStatusBanner />

      <div
        className="rounded-[var(--radius-lg)] p-6"
        style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}
      >
        <p className="mb-4 text-sm" style={{ color: "var(--muted)" }}>
          Gives every phrase a CEFR level (A1–C2) so learners can filter an
          episode&apos;s phrases by level. New imports are levelled
          automatically; this levels the phrases that have none, such as those
          extracted earlier or added by hand. Existing levels are kept.
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <div className="text-sm">
            {unlevelledCount == null ? (
              <span style={{ color: "var(--muted)" }}>Counting episodes…</span>
            ) : (
              <>
                <span className="font-display text-2xl" style={{ color: "var(--gold)" }}>
                  {unlevelledCount}
                </span>{" "}
                <span style={{ color: "var(--muted)" }}>
                  episode{unlevelledCount === 1 ? "" : "s"} with phrases
                  that have no level
                </span>
              </>
            )}
          </div>
          <div className="flex-1" />
          <button
            onClick={refresh}
            className="grid h-9 w-9 place-items-center rounded-lg"
            style={{ border: "1px solid var(--border2)", color: "var(--muted)" }}
            aria-label="Recount"
            title="Recount"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            onClick={start}
            disabled={starting || !unlevelledCount}
            className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            style={{ background: "var(--accent)" }}
          >
            {starting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Signal className="h-4 w-4" />
            )}
            Level all phrases
          </button>
        </div>

        {message && (
          <p role="status" className="mt-4 text-sm" style={{ color: "var(--green)" }}>
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 text-sm" style={{ color: "var(--accent2)" }}>
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
