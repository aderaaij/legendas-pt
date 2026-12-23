import assert from 'node:assert/strict';
import { test } from 'node:test';

import rtve from './rtve.js';

// Shapes taken from real RTVE Play pages (December 2026).
const EPISODE = '/play/videos/isabel/isabel-capitulo-1/1522659/';
const PROGRAM = '/play/videos/isabel/';
const organization = { '@type': 'NewsMediaOrganization', name: 'RTVE' };
const episode = ({ path = EPISODE, season = 'Temporada 1', number = 1, genre = 'Series' } = {}) => ({
  '@type': 'TVEpisode', episodeNumber: number, name: 'Episodio 1', url: `https://www.rtve.es${path}`,
  partOfSeason: { '@type': 'TVSeason', name: season },
  partOfSeries: { '@type': 'TVSeries', name: 'Isabel', genre },
});
const read = (pathname, ...items) =>
  rtve.readRtvePage(
    { querySelectorAll: () => items.map((item) => ({ textContent: typeof item === 'string' ? item : JSON.stringify(item) })) },
    { origin: 'https://www.rtve.es', pathname },
  );

test('an episode page gives its address, season and number', () => {
  assert.deepEqual(read(EPISODE, organization, '{ broken', episode()), {
    url: `https://www.rtve.es${EPISODE}`, hasEpisode: true, episode: '1', season: '1', isSeries: true,
  });
});

test('a number without a season, or the other way round, is left out', () => {
  for (const details of [{ season: undefined }, { season: 'Especiales' }, { number: null }, { number: 1.5 }]) {
    const page = read(EPISODE, { ...episode(), ...('number' in details ? { episodeNumber: details.number } : { partOfSeason: { name: details.season } }) });
    assert.deepEqual([page.season, page.episode, page.isSeries], [null, null, true]);
  }
});

test('details of another video, or none, are left out', () => {
  for (const items of [[episode({ path: '/play/videos/isabel/isabel-capitulo-2/1525296/' })], [organization], []]) {
    assert.deepEqual(read(EPISODE, ...items), {
      url: `https://www.rtve.es${EPISODE}`, hasEpisode: true, episode: null, season: null, isSeries: false,
    });
  }
});

test('only the genre "Series" is a series', () => {
  assert.equal(read(EPISODE, episode({ genre: 'Información y actualidad' })).isSeries, false);
  const program = read(PROGRAM, { '@type': 'TVSeries', name: 'Isabel', genre: 'Series' });
  assert.deepEqual([program.isSeries, program.hasEpisode], [true, false]);
  assert.equal(read(PROGRAM, { '@type': 'TVSeries', genre: 'Información y actualidad' }).isSeries, false);
});

test('other pages are not read', () => {
  for (const pathname of ['/play/videos/', '/play/videos/directo/la-1/', '/play/videos/isabel/x/123/', '/play/videos/isabel/x/1522659/y/', '/noticias/']) {
    assert.equal(read(pathname, episode()), null, pathname);
  }
});
