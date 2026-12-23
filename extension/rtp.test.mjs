import assert from 'node:assert/strict';
import { test } from 'node:test';

import rtp from './rtp.js';

// Shapes taken from real RTP Play pages (December 2026).
const player = ({ id = '812786', title = 'Quem Gasta {tudo}', program = 'O Americano', season = '', isSerie = '1' } = {}) => `
  /* var player1 = new RTPPlayer({ metadata: { episode: { id: "1", number: "99" } } }); */
  var player1 = new RTPPlayer({ id: "player_prog", metadata: { id: "1289580",
    program: { id: "14147", title: "${program}", isSerie: "${isSerie}", },
    episode: { id: "${id}", title: "${title}", number: "1", part: "0", },
    season: { number: "${season}", }, channel: { id: "5" } } });`;
const read = (pathname, ...scripts) =>
  rtp.readRtpPage(
    { querySelectorAll: () => scripts.map((textContent) => ({ textContent })) },
    { origin: 'https://www.rtp.pt', pathname },
  );
const EPISODE = '/play/p14147/e812786/o-americano';

test('an episode page gives its address and number', () => {
  assert.deepEqual(read(EPISODE, 'var x;', player()), {
    url: `https://www.rtp.pt${EPISODE}`, hasEpisode: true, episode: '1', season: null, isSeries: true,
  });
});

test('the season comes from its field or the program title', () => {
  assert.equal(read(EPISODE, player({ season: '3' })).season, '3');
  assert.equal(read(EPISODE, player({ program: 'Pôr do Sol, temporada 2' })).season, '2');
  assert.equal(read(EPISODE, player({ title: 'A temporada 7' })).season, null);
});

test('details of another episode, or none, are left out', () => {
  for (const script of [player({ id: '999' }), 'new RTPPlayer({})']) {
    assert.deepEqual(read(EPISODE, script), {
      url: `https://www.rtp.pt${EPISODE}`, hasEpisode: true, episode: null, season: null, isSeries: false,
    });
  }
});

test('a program page is a series when its genre is fiction', () => {
  assert.equal(read('/play/p14147/o-americano', '{ "genre":"Ficção" }').isSeries, true);
  assert.equal(read('/play/p14147/o-americano', '{ "genre":"Informação" }').isSeries, false);
  assert.equal(read('/play/p14147/o-americano').hasEpisode, false);
});

test('other pages are not read', () => {
  for (const pathname of ['/play/', '/play/direto/rtp1', '/play/pesquisa', '/play/p1', '/play/p1/e2/x/y']) {
    assert.equal(read(pathname, player()), null, pathname);
  }
});
