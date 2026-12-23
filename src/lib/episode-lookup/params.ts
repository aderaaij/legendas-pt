import { parseSeriesUrl } from "@/lib/sources/series-url";
import type { EpisodeLookupError } from "@/types/episode-lookup";

export interface LookupQuery {
  /** Identifies the program, e.g. "rtp:p14147". */
  key: string;
  /** Clean program address, rebuilt from the ids in the given one. */
  seriesUrl: string;
  /** RTP's episode id ("e812786"), when the address has one. */
  episodeId?: string;
  /** As shown on the page the visitor has open. */
  season?: number;
  number?: number;
}

const SMALL_NUMBER = /^\d{1,4}$/;

/** Validate the query string of a lookup. RTP Play addresses only. */
export function parseLookupQuery(
  params: URLSearchParams
): LookupQuery | { error: EpisodeLookupError["error"] } {
  const target = parseSeriesUrl(params.get("url"));
  if (target?.source !== "rtp" || !target.key) return { error: "invalid_url" };

  const season = params.get("season");
  const number = params.get("episode");
  for (const value of [season, number]) {
    if (value !== null && !SMALL_NUMBER.test(value)) return { error: "invalid_parameter" };
  }
  return {
    key: target.key,
    seriesUrl: target.url,
    episodeId: target.episodeId,
    season: season === null ? undefined : Number(season),
    number: number === null ? undefined : Number(number),
  };
}
