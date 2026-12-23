import type { ProbedSeries, ProbeResult } from "@/lib/sources/probe";
import { parseSeriesUrl, type SeriesTarget } from "@/lib/sources/series-url";
import type { SubmitResult } from "@/types/series-request";
import { generateShowSlug } from "@/utils/slugify";

import { findShowByKey, findShowByTitle, type LibraryEntry } from "./library";

/** What submitting needs from the database (implemented in ./store.ts). */
export interface RequestStore {
  listShows(): Promise<LibraryEntry[]>;
  hasOpenRequest(key: string): Promise<boolean>;
  /** Rejected for lack of subtitles so recently that checking again is pointless. */
  wasJustRejected(key: string): Promise<boolean>;
  /** Enforce the user's limits and register the attempt. */
  claim(
    userId: string,
    target: SeriesTarget
  ): Promise<{ id: string } | { limit: "rate" | "open" }>;
  /** Record a claimed attempt's outcome. "duplicate": someone else's request won. */
  finish(
    id: string,
    status: "open" | "no_subtitles" | "failed",
    series?: ProbedSeries
  ): Promise<"saved" | "duplicate">;
}

const inLibrary = ({ name }: LibraryEntry): SubmitResult => ({
  status: "in_library",
  show: { name, slug: generateShowSlug(name) },
});

/**
 * Validate a pasted URL and store it as an open request. Answers from the
 * database when it can; otherwise the attempt is claimed (which enforces the
 * per-user limits) BEFORE `probe` sends anything to the broadcaster. Only
 * stores the request: importing stays an admin's decision.
 */
export async function submitSeriesRequest(
  store: RequestStore,
  probe: (target: SeriesTarget) => Promise<ProbeResult>,
  userId: string,
  input: unknown
): Promise<SubmitResult> {
  const target = parseSeriesUrl(input);
  if (!target) return { status: "invalid_url" };

  const shows = await store.listShows();
  if (target.key) {
    const show = findShowByKey(shows, target.key);
    if (show) return inLibrary(show);
    if (await store.hasOpenRequest(target.key)) return { status: "already_requested" };
    if (await store.wasJustRejected(target.key)) return { status: "no_subtitles" };
  }

  const claim = await store.claim(userId, target);
  if ("limit" in claim) {
    return { status: claim.limit === "rate" ? "rate_limited" : "too_many_open" };
  }

  const result = await probe(target);
  if (result.outcome === "not_found" || result.outcome === "could_not_check") {
    await store.finish(claim.id, "failed");
    return { status: result.outcome };
  }

  const { series } = result;
  // Again, now that the canonical URL and title are known.
  const show =
    findShowByKey(shows, series.key) ??
    findShowByTitle(shows, series.title, target.source);
  if (show) {
    await store.finish(claim.id, "failed");
    return inLibrary(show);
  }
  if (result.outcome === "no_subtitles") {
    await store.finish(claim.id, "no_subtitles", series);
    return { status: "no_subtitles" };
  }
  if ((await store.finish(claim.id, "open", series)) === "duplicate") {
    await store.finish(claim.id, "failed");
    return { status: "already_requested" };
  }
  return { status: "created", title: series.title };
}
