import { SERIES_SOURCES, type SeriesSourceId } from "./meta";

/**
 * The text an import leaves in `episodes.description` to recognise the source's
 * episode later. TVDB data can overwrite it, so it may be missing.
 */
export function episodeMarker(source: SeriesSourceId, episodeId: string): string {
  return `${SERIES_SOURCES[source].label} Episode ID: ${episodeId}`;
}

/** Whether `description` is a marker of `source`, for whichever episode. */
export function isEpisodeMarker(
  source: SeriesSourceId,
  description: string | null | undefined
): boolean {
  return !!description?.startsWith(episodeMarker(source, ""));
}
