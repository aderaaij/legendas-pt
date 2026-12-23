import { findShowByKey, type LibraryEntry } from "@/lib/series-requests/library";
import type {
  EpisodeLookupResult,
  LookupEssential,
  LookupPhrase,
} from "@/types/episode-lookup";
import { episodeSlugPart, generateShowSlug } from "@/utils/slugify";

import { matchEpisode, type EpisodeCandidate } from "./match";
import type { LookupQuery } from "./params";

/** What a lookup reads from the database (implemented in ./store.ts). */
export interface LookupStore<Show extends LibraryEntry = LibraryEntry> {
  listShows(): Promise<Show[]>;
  listEpisodes(show: Show): Promise<EpisodeCandidate[]>;
  listEssentials(episodeId: string): Promise<LookupEssential[]>;
  listPhrases(episodeId: string): Promise<LookupPhrase[]>;
}

/** What we have for the RTP or RTVE page a visitor has open. Never contacts either. */
export async function lookupEpisode<Show extends LibraryEntry>(
  store: LookupStore<Show>,
  query: LookupQuery
): Promise<EpisodeLookupResult> {
  const show = findShowByKey(await store.listShows(), query.key) as Show | undefined;
  if (!show) {
    return {
      status: "none",
      requestPath: `/request?url=${encodeURIComponent(query.seriesUrl)}`,
    };
  }

  const path = `/${generateShowSlug(show.name)}`;
  const found = { name: show.name, path };
  const episode = matchEpisode(query, show.rtp_links ?? [], await store.listEpisodes(show));
  // An episode without a number has no page to link to.
  if (!episode || episode.season == null || episode.episode_number == null) {
    return { status: "series", show: found };
  }

  const [essentials, phrases] = await Promise.all([
    store.listEssentials(episode.id),
    store.listPhrases(episode.id),
  ]);
  return {
    status: "episode",
    show: found,
    episode: {
      season: episode.season,
      number: episode.episode_number,
      title: episode.title,
      path: `${path}/${episodeSlugPart(episode.season, episode.episode_number)}`,
    },
    essentials,
    phrases,
  };
}
