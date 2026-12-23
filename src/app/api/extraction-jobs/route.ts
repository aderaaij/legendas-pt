import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { PhraseExtractionService } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);

    // Runs as the caller, so RLS on extraction_jobs applies. Pass this client to
    // every query: the shared one has no session on the server and sees no rows.
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      }
    );

    // Verify the user is authenticated
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Invalid authentication' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get('jobId');
    const activeOnly = searchParams.get('activeOnly') === 'true';

    if (jobId) {
      // Get specific job
      const job = await PhraseExtractionService.getExtractionJob(jobId, supabase);
      if (!job) {
        return NextResponse.json(
          { error: 'Job not found' },
          { status: 404 }
        );
      }

      // Verify user owns this job
      if (job.user_id !== user.id) {
        return NextResponse.json(
          { error: 'Unauthorized' },
          { status: 403 }
        );
      }

      return NextResponse.json({ job });
    } else if (activeOnly) {
      // Get active jobs for user
      const jobs = await PhraseExtractionService.getActiveExtractionJobs(user.id, supabase);
      return NextResponse.json({ jobs });
    } else {
      // Get all jobs for user
      const jobs = await PhraseExtractionService.getUserExtractionJobs(user.id, 10, supabase);
      return NextResponse.json({ jobs });
    }
  } catch (error) {
    console.error('Error in extraction-jobs API:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);

    // Runs as the caller, so RLS on extraction_jobs applies. Pass this client to
    // every query: the shared one has no session on the server and sees no rows.
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      }
    );

    // Verify the user is authenticated
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Invalid authentication' },
        { status: 401 }
      );
    }

    const { action, jobId } = await request.json();

    if (action === 'cancel' && jobId) {
      // Cancel a job
      const job = await PhraseExtractionService.getExtractionJob(jobId, supabase);
      if (!job) {
        return NextResponse.json(
          { error: 'Job not found' },
          { status: 404 }
        );
      }

      // Verify user owns this job
      if (job.user_id !== user.id) {
        return NextResponse.json(
          { error: 'Unauthorized' },
          { status: 403 }
        );
      }

      // Only allow cancelling jobs that haven't reached a terminal state.
      if (!['queued', 'pending', 'running'].includes(job.status)) {
        return NextResponse.json(
          { error: 'Cannot cancel job with status: ' + job.status },
          { status: 400 }
        );
      }

      const cancelledJob = await PhraseExtractionService.cancelExtractionJob(jobId, supabase);
      return NextResponse.json({ job: cancelledJob });
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Error in extraction-jobs API:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}