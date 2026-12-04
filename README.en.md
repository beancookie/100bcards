# 1 in 100 Billion · Community Edition

[简体中文](README.md) | English

A browser card-drawing game about people from across human history.

[Play online](https://qiyongzheng.github.io/100bcards/)

The original *1 in 100 Billion* was created by independent developer 神户小德（双双最乖） and hosted at `100bcards.com`. The original website has closed. This community edition preserves and improves a previously saved copy of the game code, keeping the game itself available for community maintenance.

## Screenshots

| Pack opening | Character profile |
| :---: | :---: |
| ![Home: level, basic packs, and pack inventory](docs/screenshots/home.png) | ![Character profile: background, wish, attributes, and talents](docs/screenshots/character.png) |

| Collection | Pack market |
| :---: | :---: |
| ![Collection: character cards, rarity filters, and favorites](docs/screenshots/collection.png) | ![Market: free packs and pack shelves](docs/screenshots/market.png) |

## Run locally

Requires Node.js 22 or later and its bundled npm.

Run from the project root:

```bash
npm run dev
```

Open <http://127.0.0.1:5173> in a browser. Refresh the page after changing the source; no build is needed. The game uses ES modules, so access it over HTTP rather than opening `index.html` directly.

## Build and deploy

```bash
npm run build
npm run preview
```

| Command | Purpose |
| --- | --- |
| `npm run build` | Copies runtime files to `dist/`, replacing any existing `dist/` directory |
| `npm run preview` | Serves the built site at <http://127.0.0.1:4173>; build first |

GitHub Pages publishes from the root of the `main` branch and updates automatically after a push.

For other static hosts, upload the contents of `dist/` and keep the directory structure intact. No backend is required. Relative asset paths support deployment at either a domain root or a repository subpath. The host must serve `index.html` as the entry page and return a JavaScript MIME type for `.js` files.

## Saves

Progress is stored in the current browser's `localStorage`. No login is required, and cloud sync is not provided. Clearing site data, using private browsing, or switching browsers may leave progress unavailable.

Each save keeps the previous valid save as a backup. If the primary save cannot be read, the game attempts to restore the backup and retains the damaged original. If recovery fails, automatic writes stop to protect the original data. You can then import a backup through **Save data**.

Use **Save data → Export save** to copy a save code or download it as a `.txt` file. Save codes encode progress as a single string with a checksum and use compression when the browser supports it. Restore progress with **Paste save code** or **Import save**. Previously exported JSON saves remain supported.

A different domain, protocol, or port uses separate browser storage, so this edition cannot directly read saves from the original site. If you have an exported save file, import it in the game. Importing replaces current progress; export a backup first.

## Project structure

```text
index.html              Page structure and resource entry point
src/
  main.js               Game startup
  game.js               Character generation, draws, save validation, rendering, and UI
  game/                 Pack and level rules, saves, audio, collection queries, and dialog gestures
  data/                 Character, name, and generation data
  i18n/                 On-demand language catalogs and render-time translation helpers
  styles/               Game and theme styles
assets/fonts/           WOFF fonts and license information
scripts/                Local server and build scripts
```

Theme styles load after the game styles. Character data and source notes are in `src/data/history.js`. Language catalogs load on demand and are reused during the current page session. Non-Chinese languages also load English as a fallback for missing translations.
