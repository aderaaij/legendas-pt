import { useCallback, useEffect, useState } from "react";

import { closeSeriesRequest, getOpenSeriesRequests } from "@/lib/db/series-requests";
import type { SeriesRequest } from "@/types/series-request";

/** The requests waiting for an admin, and closing them. */
export function useOpenSeriesRequests() {
  const [requests, setRequests] = useState<SeriesRequest[] | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setRequests(await getOpenSeriesRequests());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load requests");
    }
  }, []);

  useEffect(() => {
    (async () => {
      await refresh();
    })();
  }, [refresh]);

  const close = async (id: string, status: "added" | "dismissed") => {
    setClosingId(id);
    try {
      await closeSeriesRequest(id, status);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update the request");
    } finally {
      setClosingId(null);
    }
  };

  return { requests, closingId, error, close };
}
