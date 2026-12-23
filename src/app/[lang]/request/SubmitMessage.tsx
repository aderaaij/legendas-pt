import Link from "next/link";

import { useLanguage } from "@/hooks/useLanguage";

import type { SubmitOutcome } from "./useSeriesRequests";

const COLORS: Partial<Record<SubmitOutcome["status"], string>> = {
  created: "var(--green)",
  in_library: "var(--green)",
  already_requested: "var(--gold)",
  could_not_check: "var(--gold)",
};

/** What came of the last submission, in the UI language. */
export function SubmitMessage({ outcome }: { outcome: SubmitOutcome }) {
  const { t } = useLanguage();
  const { results } = t.requests;

  return (
    <p className="text-sm" style={{ color: COLORS[outcome.status] ?? "var(--accent2)" }}>
      {outcome.status === "created" && results.created(outcome.title)}
      {outcome.status === "in_library" && (
        <>
          {results.in_library}{" "}
          <Link href={`/${outcome.show.slug}`} className="font-semibold underline">
            {outcome.show.name}
          </Link>
        </>
      )}
      {outcome.status !== "created" &&
        outcome.status !== "in_library" &&
        results[outcome.status]}
    </p>
  );
}
