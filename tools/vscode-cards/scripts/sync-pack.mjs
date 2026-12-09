#!/usr/bin/env node
/* Copy the browser's cards.bin reader into the extension unchanged.
 *
 * The extension is packaged on its own, so it cannot import ../../../src/data/pack.js.
 * Keep the two copies byte-identical; test/model.test.mjs fails if they drift.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../../../src/data/pack.js', import.meta.url));
const target = fileURLToPath(new URL('../lib/pack.mjs', import.meta.url));
const text = readFileSync(source, 'utf8');
writeFileSync(target, text);
console.log(`copied ${source} -> ${target}`);
