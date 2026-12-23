import type { SeriesSourceId } from "@/lib/sources/meta";
import { parseSeriesUrl } from "@/lib/sources/series-url";
import type { EpisodeLookupError } from "@/types/episode-lookup";

export interface LookupQuery {
  source: SeriesSourceId;
  /** Identifies the program, e.g. "rtp:p14147" or "rtve:isabel". */
  key: string;
  /** Clean program address, rebuilt from the ids in the given one. */
  seriesUrl: string;
  /** The broadcaster's episode id ("e812786", "1522659"), when the address has one. */
  episodeId?: string;
  /** As shown on the page the visitor has open. */
  season?: number;
  number?: number;
}

const SMALL_NUMBER = /^\d{1,4}$/;

/**
 * Validate the query string of a lookup: an RTP Play or RTVE Play address. RTVE's
 * short links (/v/, /pr/) don't say which program they are, so they don't count.
 */
export function parseLookupQuery(
  params: URLSearchParams
): LookupQuery | { error: EpisodeLookupError["error"] } {
  const target = parseSeriesUrl(params.get("url"));
  if (!target?.key) return { error: "invalid_url" };

  const season = params.get("season");
  const number = params.get("episode");
  for (const value of [season, number]) {
    if (value !== null && !SMALL_NUMBER.test(value)) return { error: "invalid_parameter" };
  }
  return {
    source: target.source,
    key: target.key,
    seriesUrl: target.url,
    episodeId: target.episodeId,
    season: season === null ? undefined : Number(season),
    number: number === null ? undefined : Number(number),
  };
}
