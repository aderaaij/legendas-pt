import type { SeriesSourceId } from "@/lib/sources/meta";

/** See database/series_requests.sql for what each status means. */
export type SeriesRequestStatus =
  | "checking"
  | "open"
  | "no_subtitles"
  | "failed"
  | "added"
  | "dismissed";

export interface SeriesRequest {
  id: string;
  status: SeriesRequestStatus;
  source: SeriesSourceId;
  url: string;
  title: string | null;
  created_at: string;
}

/** Outcome of submitting a request; the UI has one message per value. */
export type SubmitResult =
  | { status: "created"; title: string }
  | { status: "in_library"; show: { name: string; slug: string } }
  | {
      status:
        | "invalid_url"
        | "already_requested"
        | "no_subtitles"
        | "not_found"
        | "could_not_check"
        | "rate_limited"
        | "too_many_open";
    };
