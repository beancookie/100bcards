/* Headless smoke test for the web build and the Capacitor web assets.
 * Run with: npm run smoke
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { createStaticServer } from './serve.mjs';
import { projectRoot } from './project.mjs';
import { decodeSave, encodeSave } from '../src/game/save-codec.js';

const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const executablePath = candidates.find(path => existsSync(path));
if (!executablePath) {
  console.error('No Chrome/Edge binary found. Set CHROME_PATH.');
  process.exit(1);
}

const roots = [
  { name: 'source', root: projectRoot },
  { name: 'capacitor', root: join(projectRoot, 'dist-native') },
];

const wikiMetaPath = join(projectRoot, 'data-src', 'world_people.meta.json');
const expectedWiki = existsSync(wikiMetaPath)
  ? (JSON.parse(readFileSync(wikiMetaPath, 'utf8')).output ?? 0)
  : 0;

let failed = false;

for (const target of roots) {
  if (!existsSync(target.root)) {
    console.error(`Skip ${target.name}: missing ${target.root}`);
    failed = true;
    continue;
  }
  const server = createStaticServer(target.root);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const browser = await puppeteer.launch({
    executablePath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  const errors = [];
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('requestfailed', request => errors.push(`request: ${request.url()} ${request.failure()?.errorText}`));

  try {
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle0', timeout: 60_000 });
    await page.waitForFunction(() => document.body.dataset.screen === 'home', { timeout: 30_000 });

    const title = await page.$eval('#gameTitle', node => node.textContent.trim());
    if (!title) throw Error('game title is empty');

    const packLoaded = await page.evaluate(() => performance
      .getEntriesByType('resource')
      .some(entry => entry.name.endsWith('/data/cards.bin')));
    if (!packLoaded) throw Error('cards.bin was not loaded at startup');

    const header = await page.evaluate(async () => {
      const response = await fetch('src/data/cards.bin');
      const buffer = await response.arrayBuffer();
      const view = new DataView(buffer);
      return {
        version: view.getUint16(4, true),
        total: view.getUint32(8, true),
        world: view.getUint32(12, true),
        cbdb: view.getUint32(16, true),
        wiki: view.getUint32(28, true),
      };
    });
    if (header.version !== 3) throw Error(`cards.bin version ${header.version}, expected 3`);
    if (!header.total) throw Error('cards.bin has no cards');
    if (header.wiki !== expectedWiki) throw Error(`wiki count ${header.wiki} != ${expectedWiki}`);

    // v3 keeps CBDB and Wikipedia profiles in separate optional sections.
    const profiles = await page.evaluate(async () => {
      const response = await fetch('src/data/cards.bin');
      const buffer = await response.arrayBuffer();
      const { openPack } = await import('./src/data/pack.js');
      const pack = openPack(new Uint8Array(buffer));
      const cbdb = pack.cbdbProfile(pack.worldCount);
      const wiki = pack.wikiProfile(pack.worldCount + pack.cbdbCount);
      return {
        hasCbdb: pack.hasCbdbProfiles(),
        hasWiki: pack.hasWikiProfiles(),
        cbdb: cbdb ? Object.keys(cbdb).sort() : null,
        wiki: wiki ? Object.keys(wiki).sort() : null,
      };
    });
    if (!profiles.hasCbdb) throw Error('CBDB profile section is missing');
    if (!profiles.hasWiki) throw Error('Wikipedia profile section is missing');
    for (const key of ['dynasty', 'exam', 'zi', 'hao', 'shi', 'note', 'age', 'coords', 'links']) {
      if (!profiles.cbdb?.includes(key)) throw Error(`CBDB profile lost ${key}`);
    }
    for (const key of ['pageid', 'birthName', 'nativeName', 'description', 'links']) {
      if (!profiles.wiki?.includes(key)) throw Error(`Wikipedia profile lost ${key}`);
    }

    const nativeBridge = await page.evaluate(() => Boolean(window.__100bNative));
    if (nativeBridge) throw Error('native bridge should stay idle on the web');

    // The compact save must load, and a legacy save must migrate on the next write.
    const packedKeys = ['12345:100', '67890:240', '424242:1463'];
    const packedSave = encodeSave({ keys: packedKeys, draws: 3 });
    await page.evaluate(text => {
      localStorage.setItem('human-archive-pixel-2', text);
      localStorage.removeItem('human-archive-pixel-2-backup');
      localStorage.removeItem('human-archive-pixel-2-damaged');
    }, packedSave);
    await page.reload({ waitUntil: 'networkidle0', timeout: 60_000 });
    await page.waitForFunction(() => document.body.dataset.screen === 'home', { timeout: 30_000 });
    const archiveVisible = await page.$eval('#archiveButton', node => !node.hidden);
    if (!archiveVisible) throw Error('the compact save was not loaded');

    const legacyKeys = ['12345:100', '67890:240'];
    await page.evaluate(text => {
      localStorage.setItem('human-archive-pixel-2', text);
      localStorage.removeItem('human-archive-pixel-2-backup');
    }, JSON.stringify({ keys: legacyKeys, draws: 3 }));
    await page.reload({ waitUntil: 'networkidle0', timeout: 60_000 });
    await page.waitForFunction(() => document.body.dataset.screen === 'home', { timeout: 30_000 });
    await page.evaluate(() => document.querySelector('#soundButton').click());
    await page.waitForFunction(
      () => localStorage.getItem('human-archive-pixel-2')?.startsWith('100B1S2.'),
      { timeout: 5_000 },
    );
    const migrated = decodeSave(await page.evaluate(() => localStorage.getItem('human-archive-pixel-2')));
    if (migrated.keys.join(',') !== legacyKeys.join(',')) throw Error('legacy save migration lost keys');

    // The Android back gesture must close the language sheet instead of leaving it open.
    await page.click('#langButton');
    await page.waitForFunction(() => document.querySelector('#dialog').open, { timeout: 5_000 });
    await page.evaluate(() => dispatchEvent(new CustomEvent('native-back')));
    await page.waitForFunction(() => !document.querySelector('#dialog').open, { timeout: 5_000 });

    // Switching to a long-word language exercises the RTL/word-fit paths.
    await page.click('#langButton');
    await page.waitForFunction(() => document.querySelector('#dialog').open, { timeout: 5_000 });
    await page.click('[data-lang="ar"]');
    await page.waitForFunction(() => document.documentElement.lang === 'ar', { timeout: 15_000 });
    await page.evaluate(() => dispatchEvent(new CustomEvent('native-back')));
    await page.waitForFunction(() => !document.querySelector('#dialog').open, { timeout: 5_000 });
  } catch (error) {
    errors.push(error.message);
  }

  await browser.close();
  await new Promise(resolve => server.close(resolve));

  if (errors.length) {
    failed = true;
    console.error(`FAIL ${target.name}`);
    for (const error of errors) console.error(`  ${error}`);
  } else {
    console.log(`ok ${target.name}`);
  }
}

process.exitCode = failed ? 1 : 0;
