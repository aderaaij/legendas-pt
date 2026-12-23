import assert from "node:assert/strict";
import { test } from "node:test";

import { matchEpisode, type EpisodeCandidate } from "./match";

const link = (program: string, season?: number) => ({
  url: `https://www.rtp.pt/play/${program}/a-serie`,
  season,
});
const episode = (id: string, season: number, number: number, rtpId?: string): EpisodeCandidate => ({
  id,
  season,
  episode_number: number,
  title: null,
  description: rtpId ? `RTP Episode ID: ${rtpId}` : "A TVDB summary",
});
const query = { key: "rtp:p1", seriesUrl: "https://www.rtp.pt/play/p1/a-serie" };
const match = (
  extra: { episodeId?: string; season?: number; number?: number },
  links: ReturnType<typeof link>[],
  episodes: EpisodeCandidate[]
) => matchEpisode({ ...query, ...extra }, links, episodes)?.id;

test("RTP's episode id decides, whatever the numbers say", () => {
  const episodes = [episode("a", 1, 1, "e10"), episode("b", 1, 2, "e1")];
  assert.equal(match({ episodeId: "e1", season: 1, number: 1 }, [link("p1", 1)], episodes), "b");
  assert.equal(match({ episodeId: "e10" }, [link("p1", 1)], episodes), "a");
});

test("an id on two episodes is no answer", () => {
  const episodes = [episode("a", 1, 1, "e1"), episode("b", 1, 2, "e1")];
  assert.equal(match({ episodeId: "e1", number: 1 }, [link("p1", 1)], episodes), undefined);
});

test("without the id, the program's season and the number decide", () => {
  const episodes = [episode("s1", 1, 3), episode("s2", 2, 3)];
  const links = [link("p1", 2), link("p2", 1)];
  assert.equal(match({ episodeId: "e1", number: 3 }, links, episodes), "s2");
  assert.equal(match({ number: 3 }, links, episodes), "s2");
  assert.equal(match({ number: 4 }, links, episodes), undefined);
  assert.equal(match({ episodeId: "e1" }, links, episodes), undefined);
});

test("contradictions are not resolved by guessing", () => {
  const links = [link("p1", 1)];
  // The page says season 2, our link says 1.
  const seasons = [episode("s1", 1, 3), episode("s2", 2, 3)];
  assert.equal(match({ season: 2, number: 3 }, links, seasons), undefined);
  // The numbered episode is known to be another RTP episode.
  assert.equal(match({ episodeId: "e1", number: 3 }, links, [episode("a", 1, 3, "e9")]), undefined);
  // Two rows for the same number.
  assert.equal(match({ number: 3 }, links, [episode("a", 1, 3), episode("b", 1, 3)]), undefined);
});

test("a link without a season counts only when there is one season to choose from", () => {
  const one = [episode("a", 1, 1), episode("b", 1, 2)];
  assert.equal(match({ number: 2 }, [link("p1")], one), "b");
  assert.equal(match({ number: 2 }, [link("p1"), link("p2")], one), undefined);
  assert.equal(match({ season: 2, number: 2 }, [link("p1")], one), undefined);

  const two = [...one, episode("c", 2, 2)];
  assert.equal(match({ number: 2 }, [link("p1")], two), undefined);
  assert.equal(match({ season: 2, number: 2 }, [link("p1")], two), "c");
});
