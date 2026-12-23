import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  matchPhrasesToTimestamps,
  parseSRT,
  parseSRTWithTimestamps,
  parseVTT,
  parseVTTWithTimestamps,
} from "./subtitleUtils";

const VTT = `WEBVTT

NOTE exported by the broadcaster

1
00:00:01.000 --> 00:00:02.500 line:85%
<c.vtt_cyan>Bom dia,</c>
<i>avó.</i>

00:00:03.000 --> 00:00:04.000
HOMEM: Está&nbsp;tudo bem?
`;

const SRT = `1
00:00:01,000 --> 00:00:02,500
Bom dia,
avó.

2
00:00:03,000 --> 00:00:04,000
HOMEM: Está tudo bem?
`;

describe("parseVTTWithTimestamps", () => {
  test("joins a cue's lines, strips markup and ignores everything outside cues", () => {
    const [first, ...rest] = parseVTTWithTimestamps(VTT);
    assert.equal(first.text, "Bom dia, avó.");
    assert.equal(first.startTime, "00:00:01.000");
    assert.equal(first.endTime, "00:00:02.500");
    assert.equal(rest.length, 1);
  });

  test("splits off the speaker and decodes entities", () => {
    const cue = parseVTTWithTimestamps(VTT)[1];
    assert.equal(cue.speaker, "HOMEM");
    assert.equal(cue.text, "Está tudo bem?");
  });

  test("handles CRLF files and a last cue without a trailing newline", () => {
    const cues = parseVTTWithTimestamps(VTT.trimEnd().replace(/\n/g, "\r\n"));
    assert.deepEqual(
      cues.map((c) => c.text),
      ["Bom dia, avó.", "Está tudo bem?"]
    );
  });

  test("drops cues with no text left", () => {
    const vtt = "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<i></i>\n";
    assert.deepEqual(parseVTTWithTimestamps(vtt), []);
  });
});

describe("parseSRTWithTimestamps", () => {
  test("reads blocks in order, with dot-separated milliseconds like VTT", () => {
    const blocks = parseSRTWithTimestamps(SRT);
    assert.deepEqual(
      blocks.map(({ text, startTime, endTime, speaker }) => ({
        text,
        startTime,
        endTime,
        speaker,
      })),
      [
        {
          text: "Bom dia, avó.",
          startTime: "00:00:01.000",
          endTime: "00:00:02.500",
          speaker: undefined,
        },
        {
          text: "Está tudo bem?",
          startTime: "00:00:03.000",
          endTime: "00:00:04.000",
          speaker: "HOMEM",
        },
      ]
    );
  });

  test("handles CRLF files", () => {
    const blocks = parseSRTWithTimestamps(SRT.replace(/\n/g, "\r\n"));
    assert.deepEqual(
      blocks.map((b) => b.text),
      ["Bom dia, avó.", "Está tudo bem?"]
    );
  });
});

describe("plain-text parsing", () => {
  test("keeps only the spoken lines", () => {
    assert.equal(parseSRT(SRT), "Bom dia, avó. HOMEM: Está tudo bem?");
    assert.equal(
      parseVTT("WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\nOlá.\nAdeus.\n"),
      "Olá. Adeus."
    );
  });
});

describe("matchPhrasesToTimestamps", () => {
  const blocks = parseSRTWithTimestamps(SRT);
  const match = (phrase: string) =>
    matchPhrasesToTimestamps([{ phrase, translation: "…" }], blocks)[0];

  test("finds the block containing the phrase, ignoring case", () => {
    const result = match("está TUDO bem?");
    assert.equal(result.startTime, "00:00:03.000");
    assert.equal(result.speaker, "HOMEM");
    assert.equal(result.matchedConfidence, 1);
  });

  test("keeps an unmatched phrase, without a timestamp", () => {
    const result = match("nunca mais voltei");
    assert.equal(result.phrase, "nunca mais voltei");
    assert.equal(result.startTime, undefined);
    assert.equal(result.matchedConfidence, 0);
  });
});
