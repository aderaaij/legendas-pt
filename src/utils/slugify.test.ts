import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  episodeCode,
  episodeSlugPart,
  generateShowSlug,
  normalizeShowName,
  parseShowSlug,
} from "./slugify";

// Slugs are public URLs: a change here breaks existing links.
describe("generateShowSlug", () => {
  const cases: [name: string, slug: string][] = [
    ["O Americano", "o-americano"],
    ["Pôr do Sol", "por-do-sol"],
    ["Águila Roja", "aguila-roja"],
    ["Cuéntame cómo pasó", "cuentame-como-paso"],
    ["Coração à Mão", "coracao-a-mao"],
    ["  ¿Qué?  ¡Año Nuevo!  ", "que-ano-nuevo"],
    ["Sul - Norte", "sul-norte"],
  ];
  for (const [name, slug] of cases) {
    test(`${JSON.stringify(name)} → ${slug}`, () => {
      assert.equal(generateShowSlug(name), slug);
    });
  }

  test("appends the zero-padded season and episode", () => {
    assert.equal(generateShowSlug("Ruído", 1, 2), "ruido-s01e02");
    assert.equal(generateShowSlug("Ruído", 12), "ruido-s12");
  });
});

describe("parseShowSlug", () => {
  test("splits the season and episode off the name", () => {
    assert.deepEqual(parseShowSlug("por-do-sol-s01e12"), {
      showName: "Por Do Sol",
      season: 1,
      episodeNumber: 12,
    });
    assert.deepEqual(parseShowSlug("por-do-sol-s02"), {
      showName: "Por Do Sol",
      season: 2,
      episodeNumber: undefined,
    });
  });

  test("leaves a plain show slug alone", () => {
    const parsed = parseShowSlug("o-americano");
    assert.equal(parsed.showName, "O Americano");
    assert.equal(parsed.season, undefined);
  });
});

test("a show can be found again from its own slug", () => {
  for (const name of ["Pôr do Sol", "Cuéntame cómo pasó", "Daqui Houve Resistência"]) {
    const { showName } = parseShowSlug(generateShowSlug(name));
    assert.equal(normalizeShowName(showName), normalizeShowName(name));
  }
});

test("normalizeShowName ignores accents, case, punctuation and extra spaces", () => {
  assert.equal(
    normalizeShowName(" CUÉNTAME  cómo pasó! "),
    normalizeShowName("Cuentame como paso")
  );
});

test("episode codes are zero-padded and default to zero", () => {
  assert.equal(episodeCode(1, 2), "S01E02");
  assert.equal(episodeCode(), "S00E00");
  assert.equal(episodeSlugPart(10, 123), "s10e123");
});
