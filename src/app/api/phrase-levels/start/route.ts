import { NextRequest, NextResponse } from "next/server";

import { PhraseExtractionService } from "@/lib/supabase";
import type { ExtractionJob } from "@/lib/supabase";
import { createServiceClient, requireAdmin } from "@/lib/supabase-admin";
import { getUnlevelledExtractions } from "@/lib/db/phrase-levels";
import type { PhraseLevelsResults } from "@/lib/phrase-levels/types";

// Enqueue only — pick the extractions and create a job. No LLM work here.
export const maxDuration = 60;

interface StartBody {
  /** Only count the episodes; don't enqueue. */
  dryRun?: boolean;
}

/** Queue a job that levels every episode phrase without a CEFR level. */
export async function POST(request: NextRequest) {
  try {
    const { dryRun }: StartBody = await request.json();

    const auth = await requireAdmin(request.headers.get("authorization"));
    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    const supabase = createServiceClient();
    const extractions = await getUnlevelledExtractions(supabase);

    if (dryRun || extractions.length === 0) {
      return NextResponse.json({ jobId: null, count: extractions.length });
    }

    // One at a time: a second job would plan the same phrases again.
    const { data: active, error: activeError } = await supabase
      .from("extraction_jobs")
      .select("id")
      .eq("job_type", "phrase_levels")
      .in("status", ["queued", "pending", "running"])
      .limit(1);
    if (activeError) throw new Error(activeError.message);
    if (active?.length) {
      return NextResponse.json(
        { error: "A phrase level job is already running" },
        { status: 409 }
      );
    }

    const job = await PhraseExtractionService.createExtractionJob(
      auth.user.id,
      "phrase_levels",
      "Phrase levels · all without a level",
      undefined,
      extractions.length,
      supabase
    );

    const results: PhraseLevelsResults = {
      plan: { extractionIds: extractions.map((extraction) => extraction.id) },
      extractions: {},
      summary: {
        total: extractions.length,
        successful: 0,
        failed: 0,
        alreadyExists: 0,
        noSubtitle: 0,
      },
    };

    // Enqueue: mark 'queued' and return. The worker claims it and does the work.
    await PhraseExtractionService.updateExtractionJob(
      job.id,
      {
        status: "queued",
        progress: 0,
        results: results as unknown as ExtractionJob["results"],
      },
      supabase
    );

    return NextResponse.json({ jobId: job.id, count: extractions.length });
  } catch (error) {
    console.error("phrase-levels/start error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
