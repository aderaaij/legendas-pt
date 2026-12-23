import { NextResponse, type NextRequest } from "next/server";

import { lookupEpisode } from "@/lib/episode-lookup/lookup";
import { parseLookupQuery } from "@/lib/episode-lookup/params";
import { createLookupStore } from "@/lib/episode-lookup/store";
import { supabase } from "@/lib/supabase-client";
import type { EpisodeLookupError, EpisodeLookupResult } from "@/types/episode-lookup";

// Any site may read this: it is public data and never depends on who asks.
const CORS = { "Access-Control-Allow-Origin": "*" };
const CACHE_SECONDS = 300;

const answer = (body: EpisodeLookupResult) =>
  NextResponse.json(body, {
    headers: {
      ...CORS,
      "Cache-Control": `public, max-age=${CACHE_SECONDS}, s-maxage=${CACHE_SECONDS}`,
    },
  });

const failure = (error: EpisodeLookupError["error"], status: number) =>
  NextResponse.json({ error } satisfies EpisodeLookupError, {
    status,
    headers: { ...CORS, "Cache-Control": "no-store" },
  });

/**
 * What we have for an RTP Play or RTVE Play address: `?url=`, plus optionally the `season`
 * and `episode` numbers the page shows. Public; used by the browser extension.
 */
export async function GET(request: NextRequest) {
  const query = parseLookupQuery(request.nextUrl.searchParams);
  if ("error" in query) return failure(query.error, 400);

  try {
    return answer(await lookupEpisode(createLookupStore(supabase), query));
  } catch (error) {
    // Not the address: it says what someone is watching.
    console.error("episode-lookup error:", error instanceof Error ? error.message : "unknown");
    return failure("unavailable", 503);
  }
}
