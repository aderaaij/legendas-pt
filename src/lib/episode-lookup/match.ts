import { episodeMarker, isEpisodeMarker } from "@/lib/sources/episode-marker";
import { parseSeriesUrl } from "@/lib/sources/series-url";
import type { RtpLink } from "@/types/database";

import type { LookupQuery } from "./params";

export interface EpisodeCandidate {
  id: string;
  season: number | null;
  episode_number: number | null;
  title: string | null;
  /** Holds the import's marker with the broadcaster's episode id, unless TVDB replaced it. */
  description: string | null;
}

const only = <T>(values: Iterable<T>): T | undefined => {
  const distinct = [...new Set(values)];
  return distinct.length === 1 ? distinct[0] : undefined;
};

/** The season of the page that is open, if that's certain. */
function seasonOf(
  query: LookupQuery,
  links: RtpLink[],
  episodes: EpisodeCandidate[]
): number | undefined {
  // RTVE has one program for all seasons, so our link's season says nothing about the page.
  if (query.source === "rtve") return query.season;

  // RTP has a program per season.
  const keyed = links.map((link) => ({
    key: parseSeriesUrl(link.url)?.key,
    season: link.season,
  }));
  const linked = keyed
    .filter((link) => link.key === query.key)
    .map((link) => link.season)
    .filter((season) => season != null);

  if (query.season !== undefined) {
    // The page and our own link must not contradict each other.
    return linked.length === 0 || linked.includes(query.season) ? query.season : undefined;
  }
  if (linked.length > 0) return only(linked);
  // An unlabelled link says enough only if there is nothing to confuse it with.
  return keyed.length === 1
    ? (only(episodes.map((episode) => episode.season)) ?? undefined)
    : undefined;
}

/**
 * The show's episode that the visitor has open: by the broadcaster's episode id, else by
 * season and number. Undefined when in doubt; the wrong episode's phrases are
 * worse than none.
 */
export function matchEpisode(
  query: LookupQuery,
  links: RtpLink[],
  episodes: EpisodeCandidate[]
): EpisodeCandidate | undefined {
  if (query.episodeId) {
    const marker = episodeMarker(query.source, query.episodeId);
    const marked = episodes.filter((episode) => episode.description === marker);
    if (marked.length > 0) return only(marked);
  }

  if (query.number === undefined) return undefined;
  const season = seasonOf(query, links, episodes);
  if (season === undefined) return undefined;
  const match = only(
    episodes.filter(
      (episode) => episode.season === season && episode.episode_number === query.number
    )
  );
  // Known to be another of the broadcaster's episodes: the numbering doesn't line up.
  if (query.episodeId && isEpisodeMarker(query.source, match?.description)) return undefined;
  return match;
}
