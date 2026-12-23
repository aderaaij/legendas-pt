import assert from "node:assert/strict";
import { test } from "node:test";

import { parseSeriesUrl } from "./series-url";

const key = (url: string) => parseSeriesUrl(url)?.key;

test("RTP series and episode URLs reduce to the same series", () => {
  const variants = [
    "https://www.rtp.pt/play/p14147/o-americano",
    "https://rtp.pt/play/p14147/o-americano/",
    "https://WWW.RTP.PT/play/P14147/O-Americano?utm_source=x#top",
    "  https://www.rtp.pt/play/p14147/e812786/o-americano ",
  ];
  for (const url of variants) {
    const target = parseSeriesUrl(url);
    assert.equal(target?.key, "rtp:p14147", url);
    assert.equal(target?.url, "https://www.rtp.pt/play/p14147/o-americano", url);
  }
  assert.equal(parseSeriesUrl(variants[3])?.episodeId, "e812786");
});

test("RTVE program and episode URLs reduce to the program slug", () => {
  assert.equal(key("https://www.rtve.es/play/videos/la-promesa/"), "rtve:la-promesa");
  assert.equal(key("https://rtve.es/play/videos/La-Promesa"), "rtve:la-promesa");
  const episode = parseSeriesUrl(
    "https://www.rtve.es/play/videos/la-promesa/temporada-5-episodio-974/17368642/"
  );
  assert.equal(episode?.key, "rtve:la-promesa");
  assert.equal(episode?.url, "https://www.rtve.es/play/videos/la-promesa/");
  assert.equal(episode?.episodeId, "17368642");
});

test("RTVE short links have no key until they are looked up", () => {
  assert.deepEqual(parseSeriesUrl("https://www.rtve.es/pr/169690/"), {
    source: "rtve",
    url: "https://www.rtve.es/pr/169690/",
    key: null,
    programId: "169690",
  });
  assert.equal(parseSeriesUrl("https://www.rtve.es/v/17368642/")?.key, null);
});

test("anything that isn't exactly the broadcaster over https is refused", () => {
  const path = "/play/p14147/o-americano";
  for (const url of [
    `http://www.rtp.pt${path}`,
    `https://www.rtp.pt.evil.com${path}`,
    `https://evilrtp.pt${path}`,
    `https://evil.rtp.pt${path}`,
    `https://www.rtp.pt.${path}`,
    `https://www.rtp.pt:8443${path}`,
    `https://user:pass@www.rtp.pt${path}`,
    `https://www.rtp.pt@evil.com${path}`,
    `https://evil.com\\@www.rtp.pt${path}`,
    `https://evil.com/?u=https://www.rtp.pt${path}`,
    `https://127.0.0.1${path}`,
    `file:///play/p14147/o-americano`,
    "https://www.rtp.pt/play/p14147/../../admin",
    "https://www.rtp.pt/play/p14147",
    "https://www.rtp.pt/x/play/p14147/o-americano",
    "https://www.rtp.pt/play/p14147/a%2Fb",
    "https://www.rtve.es/play/videos/",
    "https://www.rtve.es/noticias/videos/algo/",
    "https://www.rtve.es/play/p14147/o-americano",
    `https://www.rtp.pt${path}?${"x".repeat(600)}`,
    "constructor",
    "",
  ]) {
    assert.equal(parseSeriesUrl(url), null, url);
  }
  assert.equal(parseSeriesUrl(undefined), null);
  assert.equal(parseSeriesUrl({ url: path }), null);
});
