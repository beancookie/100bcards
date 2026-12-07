/* Headless smoke test for the web build and the Capacitor web assets.
 * Run with: npm run smoke
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { createStaticServer } from './serve.mjs';
import { projectRoot } from './project.mjs';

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

    const nativeBridge = await page.evaluate(() => Boolean(window.__100bNative));
    if (nativeBridge) throw Error('native bridge should stay idle on the web');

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
