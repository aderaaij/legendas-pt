// Everything that depends on RTP Play's pages is in this file. When a page changes, fix it here.
const RTP_SELECTORS = {
  playerRow: '.player_media_container',
  player: '.player_media',
  // RTP's player draws the subtitles here as ordinary elements.
  captions: '.rmp-cc-area',
};

// /play/{program}/{slug} or /play/{program}/{episode}/{slug}; live channels and the rest don't match.
const RTP_PATH = /^\/play\/p\d{1,9}\/(?:e(\d{1,9})\/)?[a-z0-9_-]+\/?$/i;

/** What the page says about itself; null when it isn't a program or episode page. */
function readRtpPage(doc, { origin, pathname }) {
  const path = pathname.match(RTP_PATH);
  if (!path) return null;
  const page = { url: origin + pathname, hasEpisode: Boolean(path[1]), episode: null, season: null, isSeries: false };

  const scripts = [...doc.querySelectorAll('script:not([src])')].map((s) => s.textContent);
  const player = scripts.find((s) => s.includes('new RTPPlayer('));
  // Every page also carries a commented-out example player.
  const details = player ? readPlayerDetails(player.replace(/\/\*[\s\S]*?\*\//g, '')) : null;
  if (details && details.episodeId === path[1]) {
    page.episode = details.episode;
    page.season = details.season;
    page.isSeries = details.isSeries;
  }
  // Program pages have no player, but they do give a genre.
  if (!details) page.isSeries = scripts.some((s) => /"genre"\s*:\s*"Ficção"/.test(s));
  return page;
}

/** The numbers in the player's `metadata`, read as text: the page's variables are out of reach. */
function readPlayerDetails(script) {
  const start = script.lastIndexOf('metadata:');
  if (start < 0) return null;
  const metadata = script.slice(start, start + 3000);
  const field = (group, name) =>
    metadata.match(new RegExp(`\\b${group}:\\s*\\{[\\s\\S]{0,800}?\\b${name}:\\s*"([^"]*)"`))?.[1] ?? '';
  const number = (value) => (/^\d{1,4}$/.test(value) ? value : null);
  return {
    episodeId: field('episode', 'id'),
    episode: number(field('episode', 'number')),
    // Usually empty; later seasons are programs of their own, called "…, temporada 2".
    season: number(field('season', 'number')) ?? field('program', 'title').match(/\btemporada\s+(\d{1,2})\b/i)?.[1] ?? null,
    isSeries: field('program', 'isSerie') === '1',
  };
}

/** The player and the row it sits in, or null on a page without one. */
function findRtpPlayer(doc) {
  const player = doc.querySelector(RTP_SELECTORS.player);
  const row = player?.closest(RTP_SELECTORS.playerRow);
  return row ? { player, row } : null;
}

/** What content.js and panel.js need to know about a site; rtve.js has the same. */
const SITE = {
  language: 'pt',
  readPage: readRtpPage,
  findPlayer: findRtpPlayer,
  watchCaptions: (player, onCaption) => watchCaptions(player, RTP_SELECTORS.captions, onCaption),
};

if (typeof module !== 'undefined') module.exports = { readRtpPage };
