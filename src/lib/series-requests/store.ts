import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";

import type { RequestStore } from "./submit";

const REJECTION_TTL_MS = 24 * 60 * 60 * 1000;
const UNIQUE_VIOLATION = "23505";

function assertOk(error: PostgrestError | null, action: string) {
  if (error) throw new Error(`Failed to ${action}: ${error.message}`);
}

/** SERVER-ONLY: `client` must be the service-role client (users can't write). */
export function createRequestStore(client: SupabaseClient): RequestStore {
  const hasRequest = async (key: string, status: string, since?: Date) => {
    let query = client
      .from("series_requests")
      .select("id")
      .eq("series_key", key)
      .eq("status", status);
    if (since) query = query.gt("created_at", since.toISOString());
    const { data, error } = await query.limit(1);
    assertOk(error, "look up requests");
    return !!data?.length;
  };

  return {
    async listShows() {
      const { data, error } = await client
        .from("shows")
        .select("name, language, rtp_links");
      assertOk(error, "list shows");
      return data ?? [];
    },

    hasOpenRequest: (key) => hasRequest(key, "open"),

    wasJustRejected: (key) =>
      hasRequest(key, "no_subtitles", new Date(Date.now() - REJECTION_TTL_MS)),

    async claim(userId, target) {
      const { data, error } = await client.rpc("claim_series_request", {
        p_user_id: userId,
        p_source: target.source,
        p_url: target.url,
      });
      assertOk(error, "register the request");
      return data;
    },

    async finish(id, status, series) {
      const { error } = await client
        .from("series_requests")
        .update({
          status,
          ...(series && {
            series_key: series.key,
            url: series.url,
            title: series.title,
          }),
        })
        .eq("id", id)
        .eq("status", "checking");
      if (error?.code === UNIQUE_VIOLATION) return "duplicate";
      assertOk(error, "save the request");
      return "saved";
    },
  };
}
