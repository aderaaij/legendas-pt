import assert from "node:assert/strict";
import { test } from "node:test";

import { parseLookupQuery } from "./params";

const URL_ = "https://www.rtp.pt/play/p14147/e812786/o-americano";
const parse = (params: Record<string, string>) =>
  parseLookupQuery(new URLSearchParams(params));

test("an episode address gives the program, the episode id and the page's numbers", () => {
  assert.deepEqual(parse({ url: URL_, season: "2", episode: "1" }), {
    key: "rtp:p14147",
    seriesUrl: "https://www.rtp.pt/play/p14147/o-americano",
    episodeId: "e812786",
    season: 2,
    number: 1,
  });
});

test("only RTP Play series addresses are accepted", () => {
  assert.deepEqual(parse({}), { error: "invalid_url" });
  for (const url of [
    "",
    "https://www.rtp.pt/play/direto/rtp1",
    "https://www.rtp.pt.evil.example/play/p1/e2/x",
    "http://www.rtp.pt/play/p1/e2/x",
    "https://www.rtve.es/play/videos/isabel/",
    "https://www.rtve.es/v/17368642/",
    "javascript:alert(1)",
    `${URL_}'),id.not.is.null`,
    `${URL_}?${"x".repeat(600)}`,
  ]) {
    assert.deepEqual(parse({ url }), { error: "invalid_url" }, url);
  }
});

test("season and episode must be small whole numbers", () => {
  for (const value of ["", "-1", "1.5", "1e3", " 1", "12345", "1,2", "NaN"]) {
    assert.deepEqual(parse({ url: URL_, episode: value }), { error: "invalid_parameter" }, value);
    assert.deepEqual(parse({ url: URL_, season: value }), { error: "invalid_parameter" }, value);
  }
});
