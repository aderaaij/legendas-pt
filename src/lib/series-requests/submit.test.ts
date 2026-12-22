import assert from "node:assert/strict";
import { test } from "node:test";

import type { ProbeResult } from "@/lib/sources/probe";

import type { LibraryEntry } from "./library";
import { submitSeriesRequest, type RequestStore } from "./submit";

const URL = "https://www.rtp.pt/play/p1/a-serie";
const series = { key: "rtp:p1", url: URL, title: "A Série" };
const WITH_SUBTITLES: ProbeResult = { outcome: "subtitles", series };

function setup({
  shows = [] as LibraryEntry[],
  probed = WITH_SUBTITLES,
  store = {} as Partial<RequestStore>,
} = {}) {
  const calls: string[] = [];
  const fake: RequestStore = {
    listShows: async () => shows,
    hasOpenRequest: async () => false,
    wasJustRejected: async () => false,
    claim: async () => {
      calls.push("claim");
      return { id: "1" };
    },
    finish: async (_id, status) => {
      calls.push(`finish:${status}`);
      return "saved";
    },
    ...store,
  };
  const probe = async () => {
    calls.push("probe");
    return probed;
  };
  const submit = (url: unknown = URL) => submitSeriesRequest(fake, probe, "user", url);
  return { submit, calls };
}

test("a series with subtitles is stored, after claiming the attempt", async () => {
  const { submit, calls } = setup();
  assert.deepEqual(await submit(), { status: "created", title: "A Série" });
  assert.deepEqual(calls, ["claim", "probe", "finish:open"]);
});

test("limits stop the request before anything is fetched", async () => {
  for (const [limit, status] of [
    ["rate", "rate_limited"],
    ["open", "too_many_open"],
  ] as const) {
    const { submit, calls } = setup({ store: { claim: async () => ({ limit }) } });
    assert.deepEqual(await submit(), { status });
    assert.deepEqual(calls, []);
  }
});

test("known answers cost neither an attempt nor a fetch", async () => {
  const linked = { name: "A Série", rtp_links: [{ url: `${URL}?x=1` }] };
  const cases = [
    [setup(), "https://evil.example/play/p1/x", "invalid_url"],
    [setup({ shows: [linked] }), URL, "in_library"],
    [setup({ store: { hasOpenRequest: async () => true } }), URL, "already_requested"],
    [setup({ store: { wasJustRejected: async () => true } }), URL, "no_subtitles"],
  ] as const;
  for (const [{ submit, calls }, url, status] of cases) {
    assert.equal((await submit(url)).status, status);
    assert.deepEqual(calls, []);
  }
});

test("only a sure 'no subtitles' is recorded as a rejection", async () => {
  const none = setup({ probed: { outcome: "no_subtitles", series } });
  assert.equal((await none.submit()).status, "no_subtitles");
  assert.deepEqual(none.calls, ["claim", "probe", "finish:no_subtitles"]);

  for (const outcome of ["could_not_check", "not_found"] as const) {
    const { submit, calls } = setup({ probed: { outcome } });
    assert.equal((await submit()).status, outcome);
    assert.deepEqual(calls, ["claim", "probe", "finish:failed"]);
  }
});

test("a show without links is recognised by name and language", async () => {
  const status = async (show: LibraryEntry, title = "A Série, temporada 1") =>
    (
      await setup({
        shows: [show],
        probed: { outcome: "subtitles", series: { ...series, title } },
      }).submit()
    ).status;
  assert.equal(await status({ name: "A série" }), "in_library");
  assert.equal(await status({ name: "A Série", language: "es" }), "created");
  assert.equal(await status({ name: "A Série" }, "A Série, temporada 2"), "created");
  assert.equal(
    await status({ name: "A Série", rtp_links: [{ url: "https://www.rtp.pt/play/p2/x" }] }),
    "created"
  );
});

test("losing a race to another request reports it as already requested", async () => {
  const finished: string[] = [];
  const { submit } = setup({
    store: {
      finish: async (_id, status) => {
        finished.push(status);
        return status === "open" ? "duplicate" : "saved";
      },
    },
  });
  assert.deepEqual(await submit(), { status: "already_requested" });
  assert.deepEqual(finished, ["open", "failed"]);
});
