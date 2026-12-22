import { supabase } from "@/lib/supabase-client";
import type { SeriesRequest, SeriesRequestStatus } from "@/types/series-request";

// Reads and admin updates run as the signed-in user, under the table's RLS.
// Creating a request goes through POST /api/series-requests.

const COLUMNS = "id, status, source, url, title, created_at";

/** The user's requests that were accepted for review, newest first. */
export async function getUserSeriesRequests(userId: string): Promise<SeriesRequest[]> {
  const { data, error } = await supabase
    .from("series_requests")
    .select(COLUMNS)
    .eq("user_id", userId)
    .in("status", ["open", "added", "dismissed"])
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(`Failed to get series requests: ${error.message}`);
  return data as SeriesRequest[];
}

/** Admin: everything waiting for a decision, oldest first. */
export async function getOpenSeriesRequests(): Promise<SeriesRequest[]> {
  const { data, error } = await supabase
    .from("series_requests")
    .select(COLUMNS)
    .eq("status", "open")
    .order("created_at")
    .limit(100);
  if (error) throw new Error(`Failed to get series requests: ${error.message}`);
  return data as SeriesRequest[];
}

/** Admin: take an open request off the list. */
export async function closeSeriesRequest(
  id: string,
  status: Extract<SeriesRequestStatus, "added" | "dismissed">
): Promise<void> {
  const { error } = await supabase
    .from("series_requests")
    .update({ status })
    .eq("id", id)
    .eq("status", "open");
  if (error) throw new Error(`Failed to update the request: ${error.message}`);
}
