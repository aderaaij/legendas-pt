const PANEL_ID = 'cena-companion';

// In the language of the series, like the site itself.
const PANEL_TEXTS = {
  pt: {
    hide: 'Esconder o painel da CENA',
    show: 'Mostrar o painel da CENA',
    loading: 'A carregar…',
    failed: 'Não foi possível ligar à CENA.',
    retry: 'Tentar novamente',
    episode: ({ season, number }) => `Temporada ${season}, Episódio ${number}`,
    study: 'Estudar na CENA',
    essentials: 'Essenciais',
    phrases: 'Frases',
    noPhrases: 'Este episódio ainda não tem frases extraídas.',
    waiting: 'Liga as legendas no leitor para realçar as frases quando se ouvem.',
    watching: 'As frases ficam realçadas quando aparecem nas legendas.',
    heard: 'Ouviu-se agora',
    inLibrary: 'Esta série está na CENA.',
    unknownEpisode: 'Esta série está na CENA, mas não conseguimos identificar este episódio.',
    openSeries: 'Ver os episódios',
    notInLibrary: 'Esta série ainda não está na CENA.',
    request: 'Pedir esta série',
  },
  es: {
    hide: 'Ocultar el panel de CENA',
    show: 'Mostrar el panel de CENA',
    loading: 'Cargando…',
    failed: 'No se ha podido conectar con CENA.',
    retry: 'Volver a intentarlo',
    episode: ({ season, number }) => `Temporada ${season}, episodio ${number}`,
    study: 'Estudiar en CENA',
    essentials: 'Esenciales',
    phrases: 'Frases',
    noPhrases: 'Este episodio aún no tiene frases extraídas.',
    waiting: 'Activa los subtítulos en español en el reproductor para resaltar las frases cuando se oyen.',
    watching: 'Las frases se resaltan cuando aparecen en los subtítulos en español.',
    heard: 'Se acaba de oír',
    inLibrary: 'Esta serie está en CENA.',
    unknownEpisode: 'Esta serie está en CENA, pero no hemos podido identificar este episodio.',
    openSeries: 'Ver los episodios',
    notInLibrary: 'Esta serie aún no está en CENA.',
    request: 'Pedir esta serie',
  },
};

const PANEL_TEXT = PANEL_TEXTS[SITE.language];
const PANEL_LOCALE = { pt: 'pt-PT', es: 'es-ES' }[SITE.language];

const PANEL_STYLE = `
  :host { all: initial; color-scheme: light dark; }
  * { box-sizing: border-box; margin: 0; }
  [hidden] { display: none !important; }
  .panel {
    --bg: #fff; --text: #1a1a1f; --muted: #5a5a65; --border: #d9d9df; --accent: #c20710; --lit: #ffeebd; --bar: #a86f00;
    background: var(--bg); border: 1px solid var(--border); border-radius: 10px; color: var(--text);
    display: flex; flex-direction: column; font: 15px/1.4 system-ui, sans-serif; max-height: 70vh; overflow: hidden;
  }
  @media (prefers-color-scheme: dark) {
    .panel { --bg: #16161c; --text: #f4f4f6; --muted: #a9a9b4; --border: #34343f; --accent: #ff7078; --lit: #453a17; --bar: #f5c451; }
  }
  @media (min-width: 992px) {
    :host(:not([data-floating])) .panel { inset: 0; max-height: none; position: absolute; }
    :host([data-collapsed]:not([data-floating])) .panel { bottom: auto; }
    :host([data-collapsed]:not([data-floating])) .toggle { padding: 14px 0; writing-mode: vertical-rl; }
  }
  header { align-items: center; display: flex; flex: none; }
  .toggle { align-items: center; background: none; border: 0; color: var(--accent); cursor: pointer; display: flex;
    font: 800 15px/1 system-ui, sans-serif; gap: 8px; justify-content: space-between; letter-spacing: .06em; padding: 14px; width: 100%; }
  .toggle::after { content: '−'; font-size: 18px; }
  .toggle[aria-expanded='false']::after { content: '+'; }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: -3px; }
  .body { display: flex; flex-direction: column; min-height: 0; }
  .top { border-bottom: 1px solid var(--border); flex: none; padding: 0 14px 12px; }
  h2 { font-size: 16px; font-weight: 700; }
  h3 { color: var(--muted); font-size: 13px; font-weight: 700; padding: 14px 14px 6px; }
  .muted { color: var(--muted); font-size: 13px; }
  .message { padding: 0 14px 12px; }
  .action { background: none; border: 0; color: var(--accent); cursor: pointer; display: inline-block; font: 600 14px/1.4 system-ui, sans-serif;
    padding: 6px 0; text-align: left; text-decoration: underline; }
  .heard { background: var(--lit); border-bottom: 1px solid var(--border); flex: none; max-height: 40%; overflow: auto; padding: 8px 14px; }
  .heard h3 { padding: 0 0 2px; }
  .list { flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain; }
  ul { list-style: none; padding: 0; }
  .list li { border-left: 4px solid transparent; padding: 7px 14px 7px 10px; }
  .list li.lit { background: var(--lit); border-left-color: var(--bar); }
  .phrase { font-weight: 600; overflow-wrap: anywhere; }
  .translation { color: var(--muted); font-size: 14px; overflow-wrap: anywhere; }
  .lit .translation, .heard .translation, .heard h3 { color: var(--text); }
`;

/** Text always goes in as text, never as HTML. */
function makeElement(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
}

/** A link to a page on CENA; nothing at all for a path that would lead elsewhere. */
function makeCenaLink(path, label) {
  const url = URL.canParse(path, CENA_ORIGIN) ? new URL(path, CENA_ORIGIN) : null;
  if (url?.origin !== new URL(CENA_ORIGIN).origin) return '';
  return makeElement('a', { className: 'action', href: url.href, target: '_blank', rel: 'noopener noreferrer' }, label);
}

function makeEntry({ text, translation }, tag) {
  return makeElement(tag, {},
    makeElement('p', { className: 'phrase', lang: PANEL_LOCALE }, text),
    makeElement('p', { className: 'translation', lang: 'en' }, translation));
}

/** The panel, in a shadow root so the site's styles stay out. Put `host` in the page and call one of the show functions. */
function createPanel({ onToggle }) {
  const host = makeElement('div', { id: PANEL_ID });
  const shadow = host.attachShadow({ mode: 'open' });
  const toggle = makeElement('button', { type: 'button', className: 'toggle' }, 'CENA');
  const body = makeElement('div', { className: 'body', id: 'body' });
  toggle.setAttribute('aria-controls', 'body');
  shadow.append(
    makeElement('style', {}, PANEL_STYLE),
    makeElement('section', { className: 'panel', lang: PANEL_LOCALE, ariaLabel: 'CENA' }, makeElement('header', {}, toggle), body));

  const setCollapsed = (collapsed) => {
    body.hidden = collapsed;
    host.toggleAttribute('data-collapsed', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.ariaLabel = toggle.title = collapsed ? PANEL_TEXT.show : PANEL_TEXT.hide;
  };
  setCollapsed(false);
  toggle.addEventListener('click', () => { setCollapsed(!body.hidden); onToggle(); });
  // Typing in the panel must not work the player's keyboard shortcuts.
  for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, (event) => event.stopPropagation());

  const showMessage = (message, action = '') =>
    body.replaceChildren(makeElement('div', { className: 'message' }, makeElement('p', {}, message), action));

  return {
    host,
    showLoading: () => showMessage(PANEL_TEXT.loading),
    showFailure(onRetry) {
      const retry = makeElement('button', { type: 'button', className: 'action' }, PANEL_TEXT.retry);
      retry.addEventListener('click', onRetry);
      showMessage(PANEL_TEXT.failed, retry);
    },
    showNotInLibrary: (requestPath) => showMessage(PANEL_TEXT.notInLibrary, makeCenaLink(requestPath, PANEL_TEXT.request)),
    showSeries: (show, hasEpisode) =>
      showMessage(hasEpisode ? PANEL_TEXT.unknownEpisode : PANEL_TEXT.inLibrary, makeCenaLink(show.path, PANEL_TEXT.openSeries)),

    /** `sections` are { title, items: [{ id, text, translation }] }. Returns what to call as captions come in. */
    showEpisode({ show, episode }, sections) {
      const rows = new Map();
      const entries = new Map();
      const list = makeElement('div', { className: 'list', tabIndex: 0, role: 'region', ariaLabel: PANEL_TEXT.phrases });
      for (const { title, items } of sections) {
        if (items.length === 0) continue;
        const ul = makeElement('ul');
        for (const item of items) {
          const row = makeEntry(item, 'li');
          rows.set(item.id, row);
          entries.set(item.id, item);
          ul.append(row);
        }
        list.append(makeElement('h3', {}, `${title} (${items.length})`), ul);
      }

      const hint = makeElement('p', { className: 'muted', hidden: rows.size === 0 }, PANEL_TEXT.waiting);
      const heardEntries = makeElement('div');
      const heard = makeElement('div', { className: 'heard', hidden: true }, makeElement('h3', {}, PANEL_TEXT.heard), heardEntries);
      body.replaceChildren(
        makeElement('div', { className: 'top' },
          makeElement('h2', {}, show.name),
          makeElement('p', { className: 'muted' }, PANEL_TEXT.episode(episode)),
          makeCenaLink(episode.path, PANEL_TEXT.study),
          hint),
        heard,
        rows.size > 0 ? list : makeElement('p', { className: 'message' }, PANEL_TEXT.noPhrases));

      let lit = [];
      return {
        captionsFound() { hint.textContent = PANEL_TEXT.watching; },
        highlight(ids) {
          for (const id of lit) rows.get(id).classList.remove('lit');
          for (const id of ids) rows.get(id).classList.add('lit');
          lit = ids;
          // Keep the last ones up when nothing new is heard: there is a translation to read.
          if (ids.length === 0) return;
          heardEntries.replaceChildren(...ids.slice(0, 3).map((id) => makeEntry(entries.get(id), 'div')));
          heard.hidden = false;
        },
      };
    },
  };
}
