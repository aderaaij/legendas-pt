# CENA for RTP Play

A small Chrome extension. On an RTP Play episode that is in CENA, it lists the
episode's essentials and phrases, with translations, beside the player. When a
listed phrase appears in the subtitles on screen, it lights up. For a series that
isn't in CENA it links to the request form, filled in.

Plain JavaScript, no build step, no permissions beyond `https://www.rtp.pt/play/*`.

## Load it

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and pick this folder.
3. Open an episode on RTP Play and turn on the subtitles in RTP's player.

After changing a file, press the reload button on the extension's card, then
reload the RTP page.

**With a local app:** set `CENA_ORIGIN` in `config.js` to `http://localhost:3001`
(don't commit that). Chrome asks whether RTP may reach devices on your local
network; allow it, or the panel says it can't connect to CENA.

## What it reads and sends

- **Reads**, only on `https://www.rtp.pt/play/*`: the page's address, the season
  and episode number, whether it is a series, and the subtitles RTP's player shows.
- **Sends** to CENA (`GET /api/episode-lookup`): the page's address without query
  string, plus season and episode number. Every program and episode page you open
  is looked up, also those CENA doesn't have. No cookies or account go along, but
  as with any request, CENA's host sees your IP address and may log the request.
- **Subtitles stay in the browser.** They are compared in memory, the last two at
  most, and never stored, logged or sent. The extension stores nothing and has no
  analytics.

## Files

- `config.js`: where CENA runs
- `rtp.js`: everything that depends on RTP's pages; look here first when RTP changes something
- `match.js`: finding phrases in subtitles
- `panel.js`: the panel and its texts
- `content.js`: puts it together
- `layout.css`: makes room beside the player

They share one global scope, in the order `manifest.json` lists them. A name used
in another file must also be listed in `eslint.config.mjs`. The tests
(`*.test.mjs`) run with `npm test` in the repository root.

## Known limits

- Highlighting needs RTP's subtitles to be on. Without them you still get the list.
- A phrase has to be on screen as it is listed, in one caption or two in a row.
  Essentials in dictionary form ("estar farto de") don't light up when the
  subtitles conjugate them ("estou farto de").
- The panel isn't visible in full screen.
- If CENA isn't sure which episode a page is, it links to the series instead.
- It opens expanded on each page: remembering would need a storage permission.
- Tested in Chrome only. RTVE Play isn't supported.
