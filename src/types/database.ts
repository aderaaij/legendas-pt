// Database schema types for Supabase tables.
import type { TargetLanguage } from "@/lib/i18n/languages";
import type { CefrLevel } from "@/lib/phrase-levels/cefr";

// One RTP "programa" page for a show. A show can have several (one per season),
// because RTP often gives each season its own program id. `season` is optional:
// import-derived links carry it (for "· T1 / · T2" labels), a fallback link may not.
export interface RtpLink {
  url: string;
  season?: number;
}

export interface Show {
  id: string;
  name: string;
  source: string;
  description?: string;
  genre?: string;
  language?: string;
  watch_url?: string;
  // Per-season RTP program links (see database/add_rtp_links.sql).
  rtp_links?: RtpLink[];
  // TVDB fields
  tvdb_id?: number;
  tvdb_slug?: string;
  overview?: string;
  first_aired?: string;
  network?: string;
  status?: string;
  poster_url?: string;
  genres?: string[];
  rating?: number;
  tvdb_confidence?: number;
  created_at: string;
  updated_at: string;
}

export interface Episode {
  id: string;
  show_id: string;
  season?: number;
  episode_number?: number;
  title?: string;
  air_date?: string;
  duration_minutes?: number;
  description?: string;
  // TVDB fields
  tvdb_id?: number;
  overview?: string;
  aired?: string;
  runtime?: number;
  episode_image?: string;
  // Episode Essentials (database/essentials.sql)
  essentials_generated_at?: string | null;
  essentials_params?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface PhraseExtraction {
  id: string;
  content_hash: string;
  content_preview?: string;
  content_length: number;
  // Full raw subtitle text (with timestamps), kept so extractions can be re-run
  // without re-scraping. Nullable: rows created before this column / preview-only.
  content_full?: string;
  show_id?: string;
  episode_id?: string;
  source: string;
  capture_timestamp: string;
  language: string;
  max_phrases: number;
  total_phrases_found: number;
  was_truncated: boolean;
  extraction_params?: Record<string, unknown>;
  processing_time_ms?: number;
  api_cost_estimate?: number;
  /** When the translation review last ran; null = never reviewed. */
  reviewed_at?: string | null;
  review_params?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface ExtractedPhrase {
  id: string;
  extraction_id: string;
  phrase: string;
  translation: string;
  context?: string;
  confidence_score?: number;
  position_in_content?: number;
  start_time?: string;
  end_time?: string;
  speaker?: string;
  matched_confidence?: number;
  /** Translation review (see database/phrase_review.sql). */
  review_translation?: string | null;
  review_issue?: string | null;
  review_status?: ReviewStatus | null;
  /** CEFR level (see database/phrase_levels.sql); null = not levelled yet. */
  cefr_level?: CefrLevel | null;
  created_at: string;
}

export type ReviewStatus = "pending" | "accepted" | "rejected";

/** A reader's proposed translation (see database/phrase_suggestions.sql). */
export interface PhraseSuggestion {
  id: string;
  user_id: string;
  /** Null once the phrase has been deleted. */
  phrase_id: string | null;
  episode_id: string;
  /** The phrase as it was when the suggestion was made. */
  original_phrase: string;
  original_translation: string;
  suggested_translation: string;
  note: string | null;
  status: ReviewStatus;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export type ExtractionJobType =
  | "rtp_series"
  | "manual_upload"
  | "essentials_backfill"
  | "phrase_review"
  | "phrase_levels";

export interface ExtractionJob {
  id: string;
  user_id: string;
  job_type: ExtractionJobType;
  status: "queued" | "pending" | "running" | "completed" | "failed" | "cancelled";
  progress: number; // 0-100
  total_episodes: number;
  completed_episodes: number;
  failed_episodes: number;
  series_title?: string;
  series_url?: string;
  current_episode?: string;
  error_message?: string;
  results?: {
    summary?: {
      total?: number;
      successful?: number;
      failed?: number;
      alreadyExists?: number;
      noSubtitle?: number;
    };
    [key: string]: unknown;
  };
  created_at: string;
  updated_at: string;
  completed_at?: string;
}

// A show enriched with both extraction stats and full show metadata, used by
// the CENA library/home view (hero blurb, genres, year, etc).
export interface LibraryShow {
  id: string;
  name: string;
  source: string;
  language: TargetLanguage;
  extractionCount: number;
  totalPhrases: number;
  lastExtraction: string;
  network?: string;
  rating?: number;
  poster_url?: string;
  tvdb_confidence?: number;
  // enriched from the full show record
  overview?: string;
  description?: string;
  first_aired?: string;
  genre?: string;
  genres?: string[];
  status?: string;
  watch_url?: string;
  rtp_links?: RtpLink[];
}
