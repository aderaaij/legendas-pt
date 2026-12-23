import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import { useAuthedFetch } from "@/hooks/useAuthedFetch";
import { getUserSeriesRequests } from "@/lib/db/series-requests";
import { parseSeriesUrl } from "@/lib/sources/series-url";
import type { SeriesRequest, SubmitResult } from "@/types/series-request";

/** "error": the request itself failed (offline, signed out, server trouble). */
export type SubmitOutcome = SubmitResult | { status: "error" };

/**
 * Submits series requests and lists the signed-in user's earlier ones.
 * `?url=` fills in the address (the browser extension links here with it); it
 * must pass the same check as a submitted one, and is never sent by itself.
 */
export function useSeriesRequests(userId: string) {
  const prefilled = parseSeriesUrl(useSearchParams().get("url"))?.url ?? "";
  const authedFetch = useAuthedFetch();
  const [url, setUrl] = useState(prefilled);
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<SubmitOutcome | null>(null);
  const [requests, setRequests] = useState<SeriesRequest[]>([]);

  const refresh = useCallback(async () => {
    try {
      setRequests(await getUserSeriesRequests(userId));
    } catch (error) {
      // The list is an extra: without it the form still works.
      console.error(error);
    }
  }, [userId]);

  useEffect(() => {
    (async () => {
      await refresh();
    })();
  }, [refresh]);

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setOutcome(null);
    try {
      const res = await authedFetch("/api/series-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data: Partial<SubmitResult> = await res.json();
      if (!data.status) throw new Error(`Request failed (${res.status})`);
      setOutcome(data as SubmitResult);
      if (data.status === "created") {
        setUrl("");
        await refresh();
      }
    } catch (error) {
      console.error(error);
      setOutcome({ status: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return { url, setUrl, submitting, outcome, submit, requests };
}
