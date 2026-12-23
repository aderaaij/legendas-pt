import { toTargetLanguage } from "@/lib/i18n/languages";
import { SERIES_SOURCES } from "@/lib/sources/meta";
import { parseSeriesUrl, type SeriesTarget } from "@/lib/sources/series-url";
import type { Show } from "@/types/database";
import { normalizeShowName } from "@/utils/slugify";

export type LibraryEntry = Pick<Show, "name" | "language" | "rtp_links">;

/** The show whose watch links include the series identified by `key`. */
export function findShowByKey(
  shows: LibraryEntry[],
  key: string
): LibraryEntry | undefined {
  return shows.find((show) =>
    show.rtp_links?.some((link) => parseSeriesUrl(link.url)?.key === key)
  );
}

/**
 * Same name and language, for shows without watch links (added by hand, or
 * before links were recorded). A later RTP season ("…, temporada 2") is its own
 * program and may be missing from the show, so it doesn't match on name.
 */
export function findShowByTitle(
  shows: LibraryEntry[],
  title: string,
  source: SeriesTarget["source"]
): LibraryEntry | undefined {
  const { language } = SERIES_SOURCES[source];
  const name = normalizeShowName(title.replace(/,?\s*temporada\s*1$/i, ""));
  return shows.find(
    (show) =>
      !show.rtp_links?.length &&
      toTargetLanguage(show.language) === language &&
      normalizeShowName(show.name) === name
  );
}
