#!/usr/bin/env node
/* Copy the static game (index.html, src/ and assets/) into the extension's
 * media folder so the packaged VSIX is self-contained. No bundler is used: the
 * webview loads the same ES modules the web build serves.
 *
 * Run manually with `npm run sync`, or automatically through the
 * `vscode:prepublish` hook when packaging the VSIX.
 */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const extensionRoot = resolve(here, '..');
const projectRoot = resolve(extensionRoot, '..', '..');
const target = join(extensionRoot, 'media', 'game');

const copies = ['index.html', 'src', 'assets'];
for (const name of copies) {
  const source = join(projectRoot, name);
  if (!existsSync(source)) {
    console.error(`missing ${source}; run the script from the repository checkout`);
    process.exit(1);
  }
}

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const name of copies) {
  cpSync(join(projectRoot, name), join(target, name), { recursive: true });
}

const pack = join(target, 'src', 'data', 'cards.bin');
if (!existsSync(pack)) {
  console.error(`missing ${pack}; rebuild the card data first (npm run data:build)`);
  process.exit(1);
}

console.log(`synced game assets to ${target}`);
