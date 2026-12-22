import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  checkSamples,
  parseRtpProgram,
  pickSamples,
  probeSeries,
  rtpPageHasSubtitle,
} from "./probe";
import { parseSeriesUrl } from "./series-url";

// Shapes taken from real RTP Play pages (December 2026).
const EXAMPLE_PLAYER = `/*
  var player1 = new RTPPlayer({
    seekBarThumbnailsLoc: '//cdn-images.rtp.pt/x_preview.vtt',
  });
*/`;
const player = (config: string) =>
  `<script>${EXAMPLE_PLAYER} var player1 = new RTPPlayer({ id: "player_prog", ${config}
    seekBarThumbnailsLoc: '//cdn-images.rtp.pt/multimedia/p1_preview.vtt', });</script>`;
const WITH_SUBTITLE = player(
  "vtt: [['PT','Português adaptado','https://cdn-ondemand.rtp.pt/nas2.share/legendas/video/web/p1/a.vtt']],"
);
const WITHOUT_SUBTITLE = player("");
const article = (id: string) =>
  `<article class="col-xs-12 episode-article">
    <a href="/play/p1/${id}/a-serie" title="x" class="episode-item ">x</a></article>`;
const PROGRAM = `<title>A Série &amp; Tal -  RTP Play</title>
  <a href="/play/p1/e9/a-serie">Trailer 1</a><a href="/play/p2/e8/outra">2</a>
  ${article("e1")}${article("e2")}${article("e3")}${article("e4")}`;

const realFetch = globalThis.fetch;
const realError = console.error;
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
});

/** Serve `pages` by URL (404 otherwise) and record what was requested. */
function stubFetch(pages: Record<string, string | (() => Response)>) {
  const requested: string[] = [];
  console.error = () => {};
  globalThis.fetch = async (input) => {
    const url = String(input);
    requested.push(url);
    const page = pages[url];
    if (page === undefined) return new Response("", { status: 404 });
    return typeof page === "string" ? new Response(page) : page();
  };
  return requested;
}

const RTP = "https://www.rtp.pt/play/p1";
const probe = (url: string) => probeSeries(parseSeriesUrl(url)!);

test("subtitle tracks are told apart from thumbnails and the example player", () => {
  assert.equal(rtpPageHasSubtitle(WITH_SUBTITLE), "yes");
  assert.equal(rtpPageHasSubtitle(WITHOUT_SUBTITLE), "no");
  assert.equal(rtpPageHasSubtitle(`<script>${EXAMPLE_PLAYER}</script>`), "unknown");
  assert.equal(rtpPageHasSubtitle(player("vtt: loadTracks(),")), "unknown");
});

test("only the program's own listed episodes count", () => {
  assert.deepEqual(parseRtpProgram(PROGRAM, "p1"), {
    title: "A Série & Tal",
    slug: "a-serie",
    episodeIds: ["e1", "e2", "e3", "e4"],
  });
});

test("samples are few, spread out and start with the user's episode", () => {
  assert.deepEqual(pickSamples(["a", "b", "c", "d", "e"]), ["a", "c", "e"]);
  assert.deepEqual(pickSamples(["a", "b", "c", "d", "e"], "d"), ["d", "a", "c"]);
  assert.deepEqual(pickSamples(["a"]), ["a"]);
  assert.deepEqual(pickSamples([]), []);
});

test("a failed check is never taken for missing subtitles", async () => {
  console.error = () => {};
  const check = async (id: string) => {
    if (id === "broken") throw new Error("timeout");
    return id as "yes" | "no" | "unknown";
  };
  assert.equal(await checkSamples(["no", "yes"], check), "subtitles");
  assert.equal(await checkSamples(["broken", "yes"], check), "subtitles");
  assert.equal(await checkSamples(["no", "no"], check), "no_subtitles");
  assert.equal(await checkSamples(["no", "broken"], check), "could_not_check");
  assert.equal(await checkSamples([], check), "could_not_check");
});

test("RTP series: subtitles, none, and could not check", async () => {
  const requested = stubFetch({ [`${RTP}/x`]: PROGRAM, [`${RTP}/e1/a-serie`]: WITH_SUBTITLE });
  assert.deepEqual(await probe(`${RTP}/x`), {
    outcome: "subtitles",
    // The page's slug, not the pasted one.
    series: { key: "rtp:p1", url: `${RTP}/a-serie`, title: "A Série & Tal" },
  });
  assert.equal(requested.length, 2);

  const none = Object.fromEntries(
    ["e1", "e3", "e4"].map((id) => [`${RTP}/${id}/a-serie`, WITHOUT_SUBTITLE])
  );
  const all = stubFetch({ [`${RTP}/x`]: PROGRAM, ...none });
  assert.equal((await probe(`${RTP}/x`)).outcome, "no_subtitles");
  assert.equal(all.length, 4);

  stubFetch({ [`${RTP}/x`]: PROGRAM, [`${RTP}/e1/a-serie`]: WITHOUT_SUBTITLE });
  assert.equal((await probe(`${RTP}/x`)).outcome, "could_not_check");

  stubFetch({ [`${RTP}/x`]: () => new Response("", { status: 503 }) });
  assert.equal((await probe(`${RTP}/x`)).outcome, "could_not_check");

  stubFetch({});
  assert.equal((await probe(`${RTP}/x`)).outcome, "not_found");
});

test("redirects are followed within the broadcaster only", async () => {
  const redirect = (location: string) => () =>
    new Response(null, { status: 302, headers: { location } });

  const inside = stubFetch({ [`${RTP}/x`]: redirect("/play/p1/a-serie") });
  assert.equal((await probe(`${RTP}/x`)).outcome, "not_found");
  assert.deepEqual(inside, [`${RTP}/x`, `${RTP}/a-serie`]);

  for (const target of [
    "http://169.254.169.254/latest/meta-data/",
    "https://www.rtp.pt.evil.com/",
    "http://www.rtp.pt/play/p1/x",
    "https://www.rtve.es/",
  ]) {
    const requested = stubFetch({ [`${RTP}/x`]: redirect(target) });
    assert.equal((await probe(`${RTP}/x`)).outcome, "could_not_check", target);
    assert.deepEqual(requested, [`${RTP}/x`], target);
  }

  const loop = stubFetch({ [`${RTP}/x`]: redirect(`${RTP}/x`) });
  assert.equal((await probe(`${RTP}/x`)).outcome, "could_not_check");
  assert.equal(loop.length, 4);
});

test("RTVE: a short link resolves to the program; only Spanish tracks count", async () => {
  const api = "https://www.rtve.es/api";
  const items = (...list: unknown[]) => JSON.stringify({ page: { items: list } });
  const pages = {
    [`${api}/programas/7.json`]: items({
      name: "La Serie",
      htmlUrl: "https://www.rtve.es/play/videos/la-serie/",
    }),
    [`${api}/programas/7/videos.json?type=39816&size=20`]: items({ id: "11" }, { id: "12" }),
    [`${api}/videos/11/subtitulos.json`]: items({ lang: "ca", src: "x" }),
    [`${api}/videos/12/subtitulos.json`]: items(),
  };
  const series = {
    key: "rtve:la-serie",
    url: "https://www.rtve.es/play/videos/la-serie/",
    title: "La Serie",
  };
  stubFetch(pages);
  assert.deepEqual(await probe("https://www.rtve.es/pr/7/"), {
    outcome: "no_subtitles",
    series,
  });

  stubFetch({
    ...pages,
    [`${api}/videos/12/subtitulos.json`]: items({ lang: "es", src: "x" }),
  });
  assert.deepEqual(await probe("https://www.rtve.es/pr/7/"), {
    outcome: "subtitles",
    series,
  });
});
