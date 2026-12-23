import assert from "node:assert/strict";
import { test } from "node:test";

import type { LibraryEntry } from "@/lib/series-requests/library";

import { lookupEpisode, type LookupStore } from "./lookup";

const essentials = [{ id: "e", expression: "estar farto de", translation: "to be fed up with" }];
const phrases = [{ id: "p", phrase: "Estou farto disto", translation: "I'm fed up with this" }];
const show: LibraryEntry = {
  name: "A Série é Boa!",
  rtp_links: [{ url: "https://www.rtp.pt/play/p1/a-serie", season: 1 }],
};
const store: LookupStore = {
  listShows: async () => [show],
  listEpisodes: async () => [
    { id: "x", season: 1, episode_number: 2, title: "Dois", description: "RTP Episode ID: e2" },
    { id: "y", season: null, episode_number: null, title: null, description: "RTP Episode ID: e3" },
  ],
  listEssentials: async (id) => (id === "x" ? essentials : []),
  listPhrases: async (id) => (id === "x" ? phrases : []),
};
const lookup = (key: string, episodeId?: string) =>
  lookupEpisode(store, { source: "rtp", key, episodeId, seriesUrl: "https://www.rtp.pt/play/p9/outra" });

test("a known episode comes with its page, essentials and phrases", async () => {
  assert.deepEqual(await lookup("rtp:p1", "e2"), {
    status: "episode",
    show: { name: "A Série é Boa!", path: "/a-serie-e-boa" },
    episode: { season: 1, number: 2, title: "Dois", path: "/a-serie-e-boa/s01e02" },
    essentials,
    phrases,
  });
});

test("an unknown or unnumbered episode of a known series gives the series only", async () => {
  const series = { status: "series", show: { name: "A Série é Boa!", path: "/a-serie-e-boa" } };
  assert.deepEqual(await lookup("rtp:p1", "e9"), series);
  assert.deepEqual(await lookup("rtp:p1", "e3"), series);
});

test("an unknown series gives a prefilled request form", async () => {
  assert.deepEqual(await lookup("rtp:p9", "e2"), {
    status: "none",
    requestPath: "/request?url=https%3A%2F%2Fwww.rtp.pt%2Fplay%2Fp9%2Foutra",
  });
});
