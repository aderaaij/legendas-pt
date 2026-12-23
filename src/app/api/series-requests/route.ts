import { NextRequest, NextResponse } from "next/server";

import { createRequestStore } from "@/lib/series-requests/store";
import { submitSeriesRequest } from "@/lib/series-requests/submit";
import { probeSeries } from "@/lib/sources/probe";
import { createServiceClient, requireUser } from "@/lib/supabase-admin";
import type { SubmitResult } from "@/types/series-request";

// The probe gives up after 30 s; the rest is a few database calls.
export const maxDuration = 60;

const HTTP_STATUS: Record<SubmitResult["status"], number> = {
  created: 201,
  invalid_url: 400,
  not_found: 404,
  in_library: 409,
  already_requested: 409,
  no_subtitles: 422,
  rate_limited: 429,
  too_many_open: 429,
  could_not_check: 502,
};

/**
 * Request a series (any signed-in user). Validates the URL and checks for
 * subtitles right away; the answer is a `SubmitResult`. Never starts an import.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request.headers.get("authorization"));
  if ("error" in auth) {
    return NextResponse.json(
      { error: auth.error.message },
      { status: auth.error.status }
    );
  }

  const body = await request.json().catch(() => null);
  try {
    const result = await submitSeriesRequest(
      createRequestStore(createServiceClient()),
      probeSeries,
      auth.user.id,
      body?.url
    );
    return NextResponse.json(result, { status: HTTP_STATUS[result.status] });
  } catch (error) {
    // Database trouble, including a missing migration. Details stay in the log.
    console.error("series-requests error:", error);
    return NextResponse.json(
      { error: "Series requests are unavailable" },
      { status: 503 }
    );
  }
}
