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
const query = { source: "rtp" as const, key: "rtp:p1", seriesUrl: "https://www.rtp.pt/play/p1/a-serie" };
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

test("RTVE: the video id decides, never the link's season", () => {
  const links = [{ url: "https://www.rtve.es/play/videos/isabel/", season: 1 }];
  const marked = (id: string, season: number, number: number, videoId: string) => ({
    ...episode(id, season, number),
    description: `RTVE Episode ID: ${videoId}`,
  });
  const rtve = (
    extra: { episodeId?: string; season?: number; number?: number },
    episodes: EpisodeCandidate[]
  ) =>
    matchEpisode(
      { source: "rtve", key: "rtve:isabel", seriesUrl: links[0].url, ...extra },
      links,
      episodes
    )?.id;

  const imported = [marked("s1", 1, 3, "1531390"), marked("s1b", 1, 4, "1538906")];
  assert.equal(rtve({ episodeId: "1531390" }, imported), "s1");
  // Season 2's third episode, not imported: with or without the page's season.
  assert.equal(rtve({ episodeId: "2000000", number: 3 }, imported), undefined);
  assert.equal(rtve({ episodeId: "2000000", season: 2, number: 3 }, imported), undefined);
  assert.equal(rtve({ episodeId: "2000000", season: 1, number: 3 }, imported), undefined);

  // Markers overwritten by TVDB: the page has to state both numbers.
  const unmarked = [episode("a", 1, 3), episode("b", 2, 3)];
  assert.equal(rtve({ episodeId: "2000000", number: 3 }, unmarked), undefined);
  assert.equal(rtve({ episodeId: "2000000", number: 3 }, [unmarked[0]]), undefined);
  assert.equal(rtve({ episodeId: "2000000", season: 2, number: 3 }, unmarked), "b");
  assert.equal(rtve({ episodeId: "2000000", season: 2, number: 3 }, [unmarked[0]]), undefined);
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
