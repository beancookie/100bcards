#!/usr/bin/env node
/* Smoke test for the viewer model against the committed cards.bin.
 *
 * Run from this folder: npm test
 * It also checks that lib/pack.mjs is still an exact copy of src/data/pack.js.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { openPack } from '../lib/pack.mjs';

const require = createRequire(import.meta.url);
const { CardsModel } = require('../lib/model.js');

const packPath = fileURLToPath(new URL('../../../src/data/cards.bin', import.meta.url));
const canonicalPath = fileURLToPath(new URL('../../../src/data/pack.js', import.meta.url));
const copyPath = fileURLToPath(new URL('../lib/pack.mjs', import.meta.url));

assert.equal(readFileSync(copyPath, 'utf8'), readFileSync(canonicalPath, 'utf8'), 'lib/pack.mjs has drifted from src/data/pack.js');

const pack = openPack(readFileSync(packPath));
const model = new CardsModel(pack);

assert.match(pack.meta.version >= 1 ? 'ok' : 'bad', /ok/);
assert.equal(model.summary().total, pack.total);
assert.equal(model.summary().curated + model.summary().extras, pack.worldCount);
assert.equal(model.summary().curated + model.summary().extras + pack.cbdbCount + pack.wikiCount, pack.total);
assert.equal(model.query({ limit: 1 }).total, pack.total);

const kim = model.query({ q: '\u91d1\u6b63\u65e5', limit: 5 });
assert.ok(kim.total >= 1, 'expected 金正日 in the card index');
assert.ok(kim.rows.every(row => row.name === '\u91d1\u6b63\u65e5'));
const detail = model.detail(kim.rows[0].seq);
assert.ok(detail);
assert.equal(detail.raw.id, kim.rows[0].id);
assert.ok(detail.fields.length >= 20);
assert.ok(Array.isArray(detail.talents));

const page = model.query({ pool: 'cbdb', sort: 'name', dir: 'desc', limit: 20, offset: 40 });
assert.equal(page.rows.length, 20);
assert.ok(page.rows.every(row => row.source === 'cbdb'));

const female = model.query({ pool: 'wiki', female: 'female', limit: 10 });
assert.ok(female.total > 0);
assert.ok(female.rows.every(row => row.female));

const id = model.query({ q: String(kim.rows[0].id), limit: 10 });
assert.ok(id.rows.some(row => row.id === kim.rows[0].id));

const facets = model.facets();
assert.ok(facets.countries.length > 100);
assert.ok(facets.regions.includes('\u6b27\u6d32'));
assert.ok(facets.dynasties.length > 0, 'expected CBDB dynasties in the facets');
assert.ok(model.metadata().doc);

const cbdbDetail = model.detail(page.rows[0].seq);
assert.ok(cbdbDetail.profile.cbdb, 'expected a CBDB profile block');
assert.equal(cbdbDetail.profile.wiki, null);
const wikiDetail = model.detail(female.rows[0].seq);
assert.ok(wikiDetail.profile.wiki, 'expected a Wikipedia profile block');
assert.equal(wikiDetail.profile.cbdb, null);
assert.ok(model.query({ dynasty: facets.dynasties[0], limit: 5 }).total > 0);

console.log(`model ok: ${pack.total.toLocaleString('en-US')} cards, ${facets.countries.length} countries, ${facets.occupations.length} occupations`);
