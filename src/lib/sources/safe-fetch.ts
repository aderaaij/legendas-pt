/**
 * GET a page from one broadcaster on behalf of an untrusted user. Redirects are
 * followed by hand so every hop is checked against the exact-host allowlist (a
 * redirect must not take us to another host), and both time and size are bounded.
 */
import type { SeriesSourceId } from "./meta";
import { strictSourceForUrl } from "./series-url";

const REQUEST_TIMEOUT_MS = 7_000;
const MAX_REDIRECTS = 3;
const MAX_BYTES = 4_000_000;

/** The broadcaster says this page doesn't exist (as opposed to any other failure). */
export class PageNotFoundError extends Error {}

async function readCapped(response: Response): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > MAX_BYTES) {
      await reader.cancel();
      throw new Error("Response too large");
    }
    text += decoder.decode(value, { stream: true });
  }
}

export async function fetchFromSource(
  source: SeriesSourceId,
  startUrl: string,
  signal: AbortSignal
): Promise<{ url: string; text: string }> {
  let url = new URL(startUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (strictSourceForUrl(url) !== source) {
      throw new Error(`Refusing to fetch from ${url.host}`);
    }
    const response = await fetch(url, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
    });
    if (response.ok) return { url: url.href, text: await readCapped(response) };

    await response.body?.cancel();
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    if (response.status === 404 || response.status === 410) {
      throw new PageNotFoundError(`${url.pathname}: ${response.status}`);
    }
    throw new Error(`${url.pathname}: ${response.status}`);
  }
  throw new Error("Too many redirects");
}
