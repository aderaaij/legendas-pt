/**
 * Strict parsing of series URLs pasted by untrusted users. Stricter than
 * `sourceIdForUrl` + `isValidUrl` (which accept any subdomain, any scheme and,
 * for RTP, any path containing /play/…; fine for admins): exact hosts, https,
 * whole-path patterns. Callers fetch and store `url`, which is rebuilt from the
 * matched ids, never the pasted string.
 */
import type { SeriesSourceId } from "./meta";

const HOSTS: Record<string, SeriesSourceId> = {
  "www.rtp.pt": "rtp",
  "rtp.pt": "rtp",
  "www.rtve.es": "rtve",
  "rtve.es": "rtve",
};

const MAX_URL_LENGTH = 500;

const SLUG = "([a-z0-9][a-z0-9_-]{0,119})";
// /play/{program}/{slug} or /play/{program}/{episode}/{slug}
const RTP_PATH = new RegExp(`^/play/(p\\d{1,9})/(?:(e\\d{1,9})/)?${SLUG}/?$`, "i");
// /play/videos/{program}/{episode-slug}/{video}/ or the short /v/{video}/
const RTVE_VIDEO_PATH = new RegExp(
  `^/(?:v|play/videos/${SLUG}/[^/]{1,200})/(\\d{5,12})/?$`,
  "i"
);
const RTVE_PROGRAM_ID_PATH = /^\/pr\/(\d{1,12})\/?$/;
const RTVE_PROGRAM_PATH = new RegExp(`^/play/videos/${SLUG}/?$`, "i");

export interface SeriesTarget {
  source: SeriesSourceId;
  /** Clean URL of the page the user pointed at. */
  url: string;
  /** Identifies the series; null when only the broadcaster can tell (short links). */
  key: string | null;
  /** The source's episode id, when the URL was an episode's. */
  episodeId?: string;
  /** RTVE program id, from a short /pr/ link. */
  programId?: string;
}

/** The source served by exactly this https URL's host, or null. */
export function strictSourceForUrl(url: URL): SeriesSourceId | null {
  if (url.protocol !== "https:" || url.port || url.username || url.password) {
    return null;
  }
  return Object.hasOwn(HOSTS, url.hostname) ? HOSTS[url.hostname] : null;
}

export function rtpProgramUrl(programId: string, slug: string): string {
  return `https://www.rtp.pt/play/${programId}/${slug}`;
}

function parseRtpPath(pathname: string): SeriesTarget | null {
  const match = pathname.toLowerCase().match(RTP_PATH);
  if (!match) return null;
  const [, programId, episodeId, slug] = match;
  return {
    source: "rtp",
    url: rtpProgramUrl(programId, slug),
    key: `rtp:${programId}`,
    episodeId,
  };
}

function parseRtvePath(pathname: string): SeriesTarget | null {
  const program = pathname.match(RTVE_PROGRAM_PATH);
  const video = pathname.match(RTVE_VIDEO_PATH);
  const slug = (program?.[1] ?? video?.[1])?.toLowerCase();
  if (slug) {
    return {
      source: "rtve",
      url: `https://www.rtve.es/play/videos/${slug}/`,
      key: `rtve:${slug}`,
      episodeId: video?.[2],
    };
  }
  if (video) {
    return {
      source: "rtve",
      url: `https://www.rtve.es/v/${video[2]}/`,
      key: null,
      episodeId: video[2],
    };
  }
  const programId = pathname.match(RTVE_PROGRAM_ID_PATH)?.[1];
  if (!programId) return null;
  return {
    source: "rtve",
    url: `https://www.rtve.es/pr/${programId}/`,
    key: null,
    programId,
  };
}

/** Parse a pasted RTP Play / RTVE Play series or episode URL; null if it isn't one. */
export function parseSeriesUrl(input: unknown): SeriesTarget | null {
  if (typeof input !== "string" || input.length > MAX_URL_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  switch (strictSourceForUrl(url)) {
    case "rtp":
      return parseRtpPath(url.pathname);
    case "rtve":
      return parseRtvePath(url.pathname);
    default:
      return null;
  }
}
