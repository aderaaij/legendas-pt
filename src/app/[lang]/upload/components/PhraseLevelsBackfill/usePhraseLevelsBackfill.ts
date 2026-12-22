import { useCallback, useEffect, useState } from "react";

import { useAuthedFetch } from "@/hooks/useAuthedFetch";

interface StartResponse {
  jobId: string | null;
  count: number;
  error?: string;
}

/** Counts episodes with unlevelled phrases and enqueues a job that levels them. */
export function usePhraseLevelsBackfill() {
  const authedFetch = useAuthedFetch();
  const [unlevelledCount, setUnlevelledCount] = useState<number | null>(null);
  const [starting, setStarting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const post = useCallback(
    async (dryRun: boolean): Promise<StartResponse> => {
      const res = await authedFetch("/api/phrase-levels/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun }),
      });
      const data: StartResponse = await res.json();
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      return data;
    },
    [authedFetch]
  );

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setUnlevelledCount((await post(true)).count);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to count episodes");
    }
  }, [post]);

  useEffect(() => {
    (async () => {
      await refresh();
    })();
  }, [refresh]);

  const start = useCallback(async () => {
    try {
      setStarting(true);
      setError(null);
      setMessage(null);
      const { jobId, count } = await post(false);
      setMessage(
        jobId
          ? `Queued phrase levels for ${count} episode${count === 1 ? "" : "s"}.`
          : "Every phrase has a level."
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to queue the job");
    } finally {
      setStarting(false);
    }
  }, [post, refresh]);

  return { unlevelledCount, starting, message, error, start, refresh };
}
