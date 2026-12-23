// Everything that depends on RTVE Play's pages is in this file and rtve.css. When a page changes, fix it here.
const RTVE_SELECTORS = {
  playerRow: '.mainElem',
  player: '.mediaBox',
  // The player itself, inside the box above. Program pages don't have it.
  video: '#tVP',
  // RTVE's player draws each subtitle language in an element of its own; the others would be no use here.
  captions: '.theoplayer-webvtt-texttrack-es',
};

// /play/videos/{program}/ or /play/videos/{program}/{episode-slug}/{video}/; the short /v/ and /pr/ links redirect here.
const RTVE_PATH = /^\/play\/videos\/[a-z0-9_-]+\/?(?:[^/]+\/(\d{5,12})\/?)?$/i;

/** What the page says about itself; null when it isn't a program or episode page. */
function readRtvePage(doc, { origin, pathname }) {
  const path = pathname.match(RTVE_PATH);
  if (!path) return null;
  const videoId = path[1];
  const page = { url: origin + pathname, hasEpisode: Boolean(videoId), episode: null, season: null, isSeries: false };

  const items = [...doc.querySelectorAll('script[type="application/ld+json"]')].map(readJson);
  const about = items.find((item) => item?.['@type'] === (videoId ? 'TVEpisode' : 'TVSeries'));
  // The numbers must be those of the video in the address.
  if (!about || (videoId && !String(about.url).includes(`/${videoId}/`))) return page;
  if (videoId) {
    // Both or neither: seasons share one program here, so an episode number alone says nothing.
    const season = String(about.partOfSeason?.name).match(/^Temporada (\d{1,2})$/i)?.[1];
    const episode = String(about.episodeNumber).match(/^\d{1,4}$/)?.[0];
    if (season && episode) Object.assign(page, { season, episode });
  }
  // The news is a "TVSeries" too; only the genre tells.
  page.isSeries = (videoId ? about.partOfSeries : about)?.genre === 'Series';
  return page;
}

function readJson(script) {
  try {
    return JSON.parse(script.textContent);
  } catch {
    return null;
  }
}

/** The player and the row it sits in, or null on a page without one. */
function findRtvePlayer(doc) {
  const player = doc.querySelector(RTVE_SELECTORS.video)?.closest(RTVE_SELECTORS.player);
  const row = player?.closest(RTVE_SELECTORS.playerRow);
  return row ? { player, row } : null;
}

/** What content.js and panel.js need to know about a site; rtp.js has the same. */
const SITE = {
  language: 'es',
  readPage: readRtvePage,
  findPlayer: findRtvePlayer,
  watchCaptions: (player, onCaption) => watchCaptions(player, RTVE_SELECTORS.captions, onCaption),
};

if (typeof module !== 'undefined') module.exports = { readRtvePage };
