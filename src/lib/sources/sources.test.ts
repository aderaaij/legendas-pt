import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { seriesSourceForUrl } from "./index";
import { SERIES_SOURCES, sourceIdForUrl } from "./meta";

describe("sourceIdForUrl", () => {
  test("recognises each broadcaster by hostname", () => {
    assert.equal(sourceIdForUrl("https://www.rtp.pt/play/p14147/o-americano"), "rtp");
    assert.equal(sourceIdForUrl("https://rtp.pt/play/p14147/o-americano"), "rtp");
    assert.equal(sourceIdForUrl("  https://WWW.RTVE.ES/play/videos/isabel/ "), "rtve");
  });

  test("rejects lookalike hosts and other sites", () => {
    for (const url of [
      "https://notrtp.pt/play/p1/x",
      "https://rtp.pt.example.com/play/p1/x",
      "https://example.com/?next=https://www.rtp.pt/play/p1/x",
      "https://www.rtp.pt@example.com/play/p1/x",
      "www.rtp.pt/play/p1/x",
      "",
    ]) {
      assert.equal(sourceIdForUrl(url), null, url);
    }
  });
});

describe("seriesSourceForUrl", () => {
  const idFor = (url: string) => seriesSourceForUrl(url)?.meta.id ?? null;

  test("accepts the example URL shown for every source", () => {
    for (const source of Object.values(SERIES_SOURCES)) {
      assert.equal(idFor(source.exampleUrl), source.id);
    }
  });

  test("accepts RTVE program, short and episode links", () => {
    for (const url of [
      "https://www.rtve.es/play/videos/isabel/",
      "https://www.rtve.es/pr/12345/",
      "https://www.rtve.es/v/1234567/",
      "https://www.rtve.es/play/videos/isabel/capitulo-1/1234567/",
    ]) {
      assert.equal(idFor(url), "rtve", url);
    }
  });

  test("rejects pages on a known host that aren't a series", () => {
    for (const url of [
      "https://www.rtp.pt/noticias/",
      "https://www.rtve.es/noticias/",
      "https://example.com/play/p14147/o-americano",
      "not a url",
    ]) {
      assert.equal(idFor(url), null, url);
    }
  });
});
