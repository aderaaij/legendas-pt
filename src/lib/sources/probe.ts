/**
 * Quick look at a series for the request form: what it's called and whether it
 * has subtitles. Unlike the scrapers' `scrapeSeries`/`scrapeEpisodeSubtitle`
 * (which page through every episode, and for RTP return null both for "no
 * subtitle" and for a failed request) this makes a handful of bounded requests,
 * samples a few episodes, and only answers "no_subtitles" when it is sure.
 */
import { SERIES_SOURCES } from "./meta";
import { fetchFromSource, PageNotFoundError } from "./safe-fetch";
import { parseSeriesUrl, rtpProgramUrl, type SeriesTarget } from "./series-url";

const MAX_SAMPLES = 3;
/** Budget for the whole probe; the route's maxDuration leaves room on top. */
const PROBE_TIMEOUT_MS = 30_000;
const MAX_TITLE_LENGTH = 200;

export interface ProbedSeries {
  key: string;
  /** Canonical program page, ready for the series importer. */
  url: string;
  title: string;
}

export type ProbeResult =
  | { outcome: "subtitles" | "no_subtitles"; series: ProbedSeries }
  /** No such page, or no episodes on it. */
  | { outcome: "not_found" }
  | { outcome: "could_not_check" };

type EpisodeCheck = "yes" | "no" | "unknown";

/** First, middle and last, with the episode the user pointed at in front. */
export function pickSamples(ids: string[], preferred?: string): string[] {
  const spread = [ids[0], ids[Math.floor(ids.length / 2)], ids[ids.length - 1]];
  const candidates = [preferred, ...spread].filter((id) => id !== undefined);
  return [...new Set(candidates)].slice(0, MAX_SAMPLES);
}

/** Check episodes one by one; one with subtitles is enough. */
export async function checkSamples(
  ids: string[],
  check: (id: string) => Promise<EpisodeCheck>
): Promise<"subtitles" | "no_subtitles" | "could_not_check"> {
  let unsure = ids.length === 0;
  for (const id of ids) {
    const result = await check(id).catch((error): EpisodeCheck => {
      console.error(`Subtitle check failed for episode ${id}:`, error);
      return "unknown";
    });
    if (result === "yes") return "subtitles";
    if (result === "unknown") unsure = true;
  }
  return unsure ? "could_not_check" : "no_subtitles";
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
};

function cleanTitle(raw: string): string {
  return raw
    .replace(/&(?:#(\d{1,5})|(amp|quot|apos|lt|gt));/g, (_, code, name) =>
      code ? String.fromCharCode(Number(code)) : ENTITIES[name]
    )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TITLE_LENGTH);
}

// --- RTP: program and episode pages are HTML --------------------------------

/** Title, slug and the episodes of `programId` in a program page's episode list. */
export function parseRtpProgram(html: string, programId: string) {
  const title = cleanTitle(html.match(/<title>([^<]+)<\/title>/)?.[1] ?? "")
    .replace(/\s*-\s*RTP Play$/, "");
  // Only the episode list: the page also links the trailer (no subtitles) and
  // other programs.
  const articles =
    html.match(/<article[^>]*episode-article[^>]*>[\s\S]*?<\/article>/g) ?? [];
  const link = new RegExp(`href="/play/${programId}/(e\\d+)/([a-z0-9_-]+)"`, "i");
  const links = articles
    .map((article) => article.match(link))
    .filter((match) => match !== null);
  return {
    title,
    slug: links[0]?.[2],
    episodeIds: [...new Set(links.map((match) => match[1]))],
  };
}

/** Whether an RTP episode page's player has a Portuguese subtitle track. */
export function rtpPageHasSubtitle(html: string): EpisodeCheck {
  // Every page carries a commented-out example player; don't let it count.
  const live = html.replace(/\/\*[\s\S]*?\*\//g, "");
  if (
    /\bvtt:\s*\[\s*\[\s*['"]PT['"][^\]]*\.vtt['"]/.test(live) ||
    /https:\/\/cdn-ondemand\.rtp\.pt\/nas2\.share\/legendas\/video\/web\/[^"'\s]+\.vtt/.test(live)
  ) {
    return "yes";
  }
  // Sure only if there is a player and it lists no tracks: an unavailable
  // episode or a changed page says nothing about subtitles.
  const hasPlayer = /new\s+RTPPlayer\s*\(\s*\{/.test(live);
  return hasPlayer && !/\bvtt:/.test(live) ? "no" : "unknown";
}

async function probeRtp(target: SeriesTarget, signal: AbortSignal): Promise<ProbeResult> {
  const page = await fetchFromSource("rtp", target.url, signal);
  const programId = target.key!.slice("rtp:".length);
  const { title, slug, episodeIds } = parseRtpProgram(page.text, programId);
  if (!title || !slug || episodeIds.length === 0) return { outcome: "not_found" };

  const outcome = await checkSamples(
    pickSamples(episodeIds, target.episodeId),
    async (id) => {
      const url = `https://www.rtp.pt/play/${programId}/${id}/${slug}`;
      return rtpPageHasSubtitle((await fetchFromSource("rtp", url, signal)).text);
    }
  );
  if (outcome === "could_not_check") return { outcome };
  // RTP serves a program under any slug, so take the page's own.
  const url = rtpProgramUrl(programId, slug.toLowerCase());
  return { outcome, series: { key: target.key!, url, title } };
}

// --- RTVE: public JSON API ----------------------------------------------------

async function probeRtve(target: SeriesTarget, signal: AbortSignal): Promise<ProbeResult> {
  const getItems = async (path: string): Promise<Record<string, unknown>[]> => {
    const { text } = await fetchFromSource("rtve", `https://www.rtve.es/api${path}`, signal);
    const items = JSON.parse(text)?.page?.items;
    if (!Array.isArray(items)) throw new Error(`Unexpected RTVE response for ${path}`);
    return items;
  };

  let programId: unknown = target.programId;
  if (target.episodeId) {
    const [video] = await getItems(`/videos/${target.episodeId}.json`);
    programId = (video?.programInfo as { id?: unknown } | undefined)?.id;
  } else if (!programId) {
    const { text } = await fetchFromSource("rtve", target.url, signal);
    programId = text.match(/"pageID":"(\d+)"/)?.[1];
  }
  if (!/^\d{1,12}$/.test(String(programId))) return { outcome: "not_found" };

  const [program] = await getItems(`/programas/${programId}.json`);
  const canonical = parseSeriesUrl(program?.htmlUrl);
  const title = typeof program?.name === "string" ? cleanTitle(program.name) : "";
  if (canonical?.source !== "rtve" || !canonical.key || !title) {
    return { outcome: "not_found" };
  }

  // Newest full episodes (type 39816, as in ./rtve.ts), whatever the season.
  const videos = await getItems(`/programas/${programId}/videos.json?type=39816&size=20`);
  const ids = videos.map((v) => String(v.id)).filter((id) => /^\d{1,12}$/.test(id));
  if (ids.length === 0) return { outcome: "not_found" };

  const outcome = await checkSamples(pickSamples(ids, target.episodeId), async (id) => {
    const tracks = await getItems(`/videos/${id}/subtitulos.json`);
    return tracks.some((t) => t.lang === SERIES_SOURCES.rtve.language) ? "yes" : "no";
  });
  if (outcome === "could_not_check") return { outcome };
  return { outcome, series: { key: canonical.key, url: canonical.url, title } };
}

export async function probeSeries(target: SeriesTarget): Promise<ProbeResult> {
  const signal = AbortSignal.timeout(PROBE_TIMEOUT_MS);
  try {
    return await (target.source === "rtp" ? probeRtp : probeRtve)(target, signal);
  } catch (error) {
    if (error instanceof PageNotFoundError) return { outcome: "not_found" };
    console.error("Series probe failed:", error);
    return { outcome: "could_not_check" };
  }
}
