const LOOKUP_TIMEOUT_MS = 15000;

/** Asks CENA about this page. This is the only thing the extension ever sends. */
async function lookUp(page, signal) {
  const url = new URL('/api/episode-lookup', CENA_ORIGIN);
  url.searchParams.set('url', page.url);
  if (page.season) url.searchParams.set('season', page.season);
  if (page.episode) url.searchParams.set('episode', page.episode);
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.any([signal, AbortSignal.timeout(LOOKUP_TIMEOUT_MS)]),
  });
  if (!response.ok) throw new Error(`CENA answered ${response.status}`);
  return response.json();
}

/** Puts the panel beside the player, or in a corner of a page without one. Returns a function that undoes it. */
function placePanel(host, video) {
  // Left behind when the extension was reloaded.
  document.getElementById(PANEL_ID)?.remove();
  if (!video) {
    host.dataset.floating = '';
    document.body.append(host);
    return () => host.remove();
  }
  video.row.dataset.cena = 'row';
  video.player.dataset.cena = 'player';
  video.player.after(host);
  resizePlayer();
  return () => {
    host.remove();
    delete video.row.dataset.cena;
    delete video.player.dataset.cena;
    resizePlayer();
  };
}

/** RTP's player only measures its space again when the window is resized. */
function resizePlayer() {
  window.dispatchEvent(new Event('resize'));
}

/** Shows the panel for the page now open. Returns a function that takes everything away again. */
function openCompanion() {
  const page = SITE.readPage(document, location);
  if (!page) return () => {};
  const video = SITE.findPlayer(document);
  const leaving = new AbortController();
  const cleanups = [() => leaving.abort()];
  const panel = createPanel({ onToggle: () => { if (video) resizePlayer(); } });
  let placed = false;
  const place = () => {
    if (placed) return;
    placed = true;
    cleanups.push(placePanel(panel.host, video));
  };

  const showEpisode = (answer) => {
    // The two lists have ids of their own, so say which list an id is from.
    const essentials = answer.essentials.map((e) => ({ id: `e:${e.id}`, list: 'essentials', text: e.expression, translation: e.translation }));
    const phrases = answer.phrases.map((p) => ({ id: `p:${p.id}`, list: 'phrases', text: p.phrase, translation: p.translation }));
    const view = panel.showEpisode(answer, [
      { title: PANEL_TEXT.essentials, items: essentials },
      { title: PANEL_TEXT.phrases, items: phrases },
    ]);
    if (!video) return;
    const match = createMatcher([...essentials, ...phrases]);
    cleanups.push(SITE.watchCaptions(video.player, (caption) => {
      view.captionsFound();
      view.highlight(match(caption));
    }));
  };

  const load = async () => {
    panel.showLoading();
    try {
      const answer = await lookUp(page, leaving.signal);
      if (leaving.signal.aborted) return;
      if (answer.status === 'episode') showEpisode(answer);
      else if (answer.status === 'series') panel.showSeries(answer.show, page.hasEpisode);
      // The news and the like can't be requested, so stay out of the way there.
      else if (page.isSeries) panel.showNotInLibrary(answer.requestPath);
      else return;
    } catch {
      // Without knowing whether CENA has anything, only a series is worth a message.
      if (leaving.signal.aborted || !page.isSeries) return;
      panel.showFailure(load);
    }
    place();
  };
  load();

  return () => { for (const cleanup of cleanups) cleanup(); };
}

// Both sites load a new page for each episode. In case one stops doing so, start again when the address changes.
let openPath = location.pathname;
let closeCompanion = openCompanion();
setInterval(() => {
  if (location.pathname === openPath) return;
  openPath = location.pathname;
  closeCompanion();
  closeCompanion = openCompanion();
}, 1000);
