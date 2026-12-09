# Starry Hours of Humanity · Community Edition

[简体中文](README.md) | English

A browser card-drawing game about people from across human history.

[Play online](https://beancookie.github.io/100bcards/)

The original *1 in 100 Billion* was created by independent developer 神户小德（双双最乖） and hosted at `100bcards.com`. The original website has closed. This community edition preserves and improves a previously saved copy of the game code, keeping the game itself available for community maintenance.

## Screenshots

| Pack opening | Character profile |
| :---: | :---: |
| ![Home: level, basic packs, and pack inventory](https://raw.githubusercontent.com/beancookie/100bcards/main/docs/screenshots/home.png) | ![Character profile: background, wish, attributes, and talents](https://raw.githubusercontent.com/beancookie/100bcards/main/docs/screenshots/character.png) |

| Collection | Pack market |
| :---: | :---: |
| ![Collection: character cards, rarity filters, and favorites](https://raw.githubusercontent.com/beancookie/100bcards/main/docs/screenshots/collection.png) | ![Market: free packs and pack shelves](https://raw.githubusercontent.com/beancookie/100bcards/main/docs/screenshots/market.png) |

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

## Mobile (Capacitor)

The game ships to Android and iOS through [Capacitor](https://capacitorjs.com/) without changing the web build. Native projects live in `android/` and `ios/`; `npm run build:native` writes the web assets to `dist-native/`.

Requirements: Node.js 22+, JDK 21, Android Studio with Android SDK 36 for Android, and macOS with Xcode 16 (iOS 15.4 deployment target) for iOS.

```bash
npm run build:native      # write dist-native/
npm run android:apk       # sync and build a debug APK
npx cap open android      # open the Android project
npx cap open ios          # open the Xcode project (macOS only)
```

| Command | Purpose |
| --- | --- |
| `npm run sync:android` | Build the web assets and sync them into the Android project |
| `npm run sync:ios` | Build the web assets and sync them into the iOS project |
| `npm run android:apk` | Sync and build an installable debug APK |
| `npm run android:release` | Build a release APK (signing config required) |
| `npm run android:aab` | Build the Google Play App Bundle |
| `npm run smoke` | Headless browser smoke test for the source and Capacitor assets |

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk` and can be installed directly on a phone. The build script picks a JDK between 17 and 24 (preferring 21) and reads the Android SDK path from `android/local.properties`.

### Automatic Android builds on GitHub

Push a `v*` tag or run the **Android APK** workflow manually to build an APK. The APK is uploaded as a workflow artifact, and tag builds also attach it to the matching GitHub Release.

- Without signing secrets, the workflow publishes an installable debug APK.
- To publish a signed release APK, add these repository secrets:
  - `ANDROID_KEYSTORE_BASE64`: base64-encoded keystore file
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`

For a local signed build, set `ANDROID_KEYSTORE_FILE` (path to the keystore) and the password variables above, then run `npm run android:release`. The workflow lives in `.github/workflows/android-apk.yml`.

App icons and splash screens are committed in `assets/` and the native projects; replace the matching images if the design changes.

Native behaviour:

- Saves keep using `localStorage` and are mirrored to `local-storage.json` in the app data directory, then restored on launch so a WebView storage sweep cannot destroy progress. Local saves use a compact custom encoding (`100B1S2.<checksum>.<payload>`) that packs collected `id:age` keys to roughly a fifth of the former JSON size; legacy JSON saves migrate automatically on the first save, but older clients cannot read the new format. Cross-device migration still uses the standard `100B1` save code.
- Sharing card images and exporting save files use the system share sheet; copying save codes uses the native clipboard.
- The Android back button closes dialogs and the level-up window first, returns to the home screen, then exits.
- Opening a pack triggers a haptic tap.

Add store icons, screenshots, a privacy policy, and published draw rates before shipping. Publishing to app stores in mainland China also requires a game licence (版号) and software copyright registration.

## Saves

Progress is stored in the current browser's `localStorage`. No login is required, and cloud sync is not provided. Clearing site data, using private browsing, or switching browsers may leave progress unavailable.

Each save keeps the previous valid save as a backup. If the primary save cannot be read, the game attempts to restore the backup and retains the damaged original. If recovery fails, automatic writes stop to protect the original data. You can then import a backup through **Save data**.

Use **Save data → Export save** to copy a save code or download it as a `.txt` file. Save codes encode progress as a single string with a checksum and use compression when the browser supports it. Restore progress with **Paste save code** or **Import save**. Previously exported JSON saves remain supported.

A different domain, protocol, or port uses separate browser storage, so this edition cannot directly read saves from the original site. If you have an exported save file, import it in the game. Importing replaces current progress; export a backup first.

## Project structure

```text
index.html              Page structure and resource entry point
capacitor.config.json   Capacitor app configuration
src/
  main.js               Game startup
  game.js               Character generation, draws, save validation, rendering, and UI
  game/                 Pack and level rules, saves, audio, collection queries, and dialog gestures
  data/                 Card binary, its reader, names, and generation data
  i18n/                 On-demand language catalogs and render-time translation helpers
  native/               Capacitor bridge and web-safe helpers
  styles/               Game and theme styles
android/                Android native project
ios/                    iOS native project
assets/                 Fonts, app icon, and splash screens
docs/                   Screenshots used by the README
data-src/               Generated authoring sources (not shipped)
datasets/               Raw datasets (not shipped)
scripts/                Server, build, data generation, and smoke test scripts
tools/                  VS Code extensions: the cards.bin viewer and the playable game panel
```

Theme styles load after the game styles. Character cards are decoded at startup from `src/data/cards.bin`, a small custom binary with an offset index: the curated world-history rows and curation overlays decode immediately, while the CBDB and Wikipedia pools stay lazy until drawn or viewed. Authoring sources and rebuild notes live in `data-src/README.md`. Language catalogs load on demand and are reused during the current page session. Non-Chinese languages also load English as a fallback for missing translations.

## VS Code extensions

Two independent extensions live under `tools/`, both reading the same `src/data/cards.bin`:

- `tools/vscode-cards`: a read-only viewer. Open any file named `cards.bin` (or run **100B Cards: Open cards.bin Viewer**) to filter by source, merit, country/region, region, and dynasty, and to inspect card details plus separate CBDB / Wikipedia profile blocks.
- `tools/vscode-game`: a playable panel. Run **100B Cards: Play** to open the same static game as the web build; saves are mirrored into extension storage and survive a window reload, while card images and save files are exported through VS Code save dialogs.

Package either one from its own directory with `npx @vscode/vsce package`, then install it with `code --install-extension <file>.vsix`; development, test, and sync commands are documented in each `README.md`.

## Data sources

Cards are packed into `src/data/cards.bin` from the sources in `data-src/`. Chinese historical cards are derived from the **China Biographical Database Project (CBDB)** at Harvard University and are used under CC BY-NC-SA 4.0; OpenCC generates the simplified and traditional name forms at build time. World-history selections come from **Pantheon 2.0** and are used under CC BY-SA 4.0. Additional deceased figures come from the **English Wikipedia People Dataset** (CC BY-SA 3.0) with Wikidata identifiers (CC0); they form a separate lazy R/SR/SSR pool that appears in about 5–10% of ordinary, regional, and themed pack draws and never enters the famous or UR pools. Attribution and license notes are embedded in the binary's metadata section. Binary v3 also carries independent CBDB and Wikipedia profile sections (older readers ignore them); the in-game "person archive" dialog and the VS Code viewer present each source separately and never merge their fields.

The raw datasets are large and are not committed. Keep them in `datasets/`: `cbdb.db` (the CBDB SQLite snapshot) and `english_wikipedia_people_0.ndjson` … `english_wikipedia_people_3.ndjson` (the English Wikipedia People Dataset). The folder layout is documented in `datasets/README.md`. To rebuild, run:

```bash
npm run data:cbdb   # only when the CBDB snapshot changes
npm run data:wiki
npm run data:build
npm run data:check
```

`build-cbdb.mjs` keeps people with complete birth and death years, an office record, a death year no later than 1912, and a recorded hometown, then removes duplicates and writes `data-src/cbdb.jsonl`. `build-world-people.mjs` streams the English Wikipedia People Dataset, keeps deceased people who died before 1900, have an article of at least 2,000 characters, and have parseable birth and death years and an age of at most 122, deduplicates by Wikidata QID, skips curated Chinese figures, and writes `data-src/world_people.jsonl` plus metadata. `pack-cards.mjs` merges the world-history rows, the three hand-written figures, the CBDB rows, and the Wikipedia rows into `src/data/cards.bin`; `check-cards.mjs` verifies every field with the same reader the browser uses. The data scripts run on Node alone (built-in `node:sqlite` and `opencc-js`), with no Python step. If you redistribute the derived data, preserve the attribution and share it under the same license.
