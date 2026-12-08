#!/usr/bin/env node
/* Verify src/data/cards.bin against the authoring sources.
 *
 * Run with: node scripts/check-cards.mjs
 * Exits nonzero on the first structural mismatch, after printing a summary.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { projectRoot } from './project.mjs';
import { openPack } from '../src/data/pack.js';
import {
  HISTORICAL_ROWS_ALL,
  RETIRED_HISTORICAL_IDS,
  HISTORICAL_FAME_ORDER_ALL,
  HISTORICAL_OCCUPATIONS,
  HISTORICAL_PROFILES,
  HISTORICAL_TALENT_FIXES,
  HISTORICAL_WISH_FIXES,
  HISTORICAL_WISH_REPLACEMENTS,
  HISTORICAL_EDITORIAL_TALENTS,
  EXTRA_ROWS,
  EXTRA_OCCUPATIONS,
  CBDB_ROWS as cbdbRows,
} from './sources.mjs';

const wikiPath = join(projectRoot, 'data-src', 'world_people.jsonl');
const wikiRows = existsSync(wikiPath)
  ? readFileSync(wikiPath, 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line))
  : [];
const bytes = readFileSync(join(projectRoot, 'src', 'data', 'cards.bin'));
const pack = openPack(bytes);

let failures = 0;
function fail(message) {
  if (failures < 20) console.error(`FAIL ${message}`);
  failures++;
}
function same(a, b) {
  return a === b || (a === null || a === undefined) && (b === null || b === undefined);
}
function eqRow(label, expected, actual) {
  for (let i = 0; i < 23; i++) {
    if (i === 13 || i === 15) continue; // fixed zero / talents compared separately
    if (!same(expected(i), actual[i])) {
      fail(`${label} field ${i}: expected ${JSON.stringify(expected(i))}, got ${JSON.stringify(actual[i])}`);
      return;
    }
  }
}
function eqTalents(label, expected, actual) {
  if (!Array.isArray(expected) || !Array.isArray(actual) || expected.length !== actual.length) {
    fail(`${label} talents length: expected ${expected?.length}, got ${actual?.length}`);
    return;
  }
  for (let i = 0; i < expected.length; i++) {
    const a = expected[i];
    const b = actual[i];
    if (!Array.isArray(b) || a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2]) {
      fail(`${label} talent ${i}: expected ${JSON.stringify(a)}, got ${JSON.stringify(b)}`);
      return;
    }
  }
}

// ---- counts --------------------------------------------------------------
if (pack.total !== HISTORICAL_ROWS_ALL.length + EXTRA_ROWS.length + cbdbRows.length + wikiRows.length) {
  fail(`total ${pack.total}`);
}
if (pack.worldCount !== HISTORICAL_ROWS_ALL.length + EXTRA_ROWS.length) fail(`world ${pack.worldCount}`);
if (pack.cbdbCount !== cbdbRows.length) fail(`cbdb ${pack.cbdbCount}`);
if (pack.wikiCount !== wikiRows.length) fail(`wiki ${pack.wikiCount}`);

// ---- curated rows --------------------------------------------------------
const curated = [
  ...HISTORICAL_ROWS_ALL.map(row => ({ row, occupation: HISTORICAL_OCCUPATIONS.get(row[0]) ?? null })),
  ...EXTRA_ROWS.map(row => ({ row, occupation: EXTRA_OCCUPATIONS.get(row[0]) ?? null })),
];
const worldRows = pack.worldRows();
if (worldRows.length !== curated.length) fail(`curated count ${worldRows.length}`);
curated.forEach(({ row, occupation }, index) => {
  const actual = worldRows[index];
  eqRow(`world ${index}`, i => {
    if (i === 20) return row[20] ?? null;
    if (i === 21) return row[21];
    if (i === 22) return occupation;
    if (i === 19) return row[19] ?? null;
    return row[i];
  }, actual);
  eqTalents(`world ${index}`, row[15] ?? [], actual[15]);
  if (actual[13] !== 0) fail(`world ${index} reserved column`);
});

// ---- CBDB rows -----------------------------------------------------------
for (const row of cbdbRows) {
  const actual = pack.rowOf(row[0]);
  if (!actual) {
    fail(`missing cbdb ${row[0]}`);
    continue;
  }
  eqRow(`cbdb ${row[0]}`, i => {
    if (i === 21) return row[21];
    return row[i] ?? null;
  }, actual);
  if (actual[15].length !== 0) fail(`cbdb ${row[0]} talents`);
}

// ---- Wikipedia rows ------------------------------------------------------
for (const row of wikiRows) {
  const actual = pack.rowOf(row[0]);
  if (!actual) {
    fail(`missing wiki ${row[0]}`);
    continue;
  }
  eqRow(`wiki ${row[0]}`, i => row[i] ?? null, actual);
  if (actual[15].length !== 0) fail(`wiki ${row[0]} talents`);
}

// ---- lists ---------------------------------------------------------------
function eqIds(label, expected, actual) {
  if (!Array.isArray(actual) || expected.length !== actual.length) {
    fail(`${label} length: expected ${expected.length}, got ${actual?.length}`);
    return;
  }
  for (let i = 0; i < expected.length; i++) {
    if (expected[i] !== actual[i]) {
      fail(`${label} ${i}: expected ${expected[i]}, got ${actual[i]}`);
      return;
    }
  }
}
eqIds('fame', HISTORICAL_FAME_ORDER_ALL, pack.fameOrder());
eqIds('retired', RETIRED_HISTORICAL_IDS, pack.retired());

// ---- documents -----------------------------------------------------------
const doc = pack.doc();
const expectedDoc = {
  version: 2,
  counts: {
    world: HISTORICAL_ROWS_ALL.length,
    extras: EXTRA_ROWS.length,
    cbdb: cbdbRows.length,
    wiki: wikiRows.length,
    total: pack.total,
  },
  profiles: HISTORICAL_PROFILES,
  talentFixes: HISTORICAL_TALENT_FIXES,
  wishFixes: HISTORICAL_WISH_FIXES,
  wishReplacements: HISTORICAL_WISH_REPLACEMENTS,
  editorialTalents: HISTORICAL_EDITORIAL_TALENTS,
};
for (const key of ['version', 'counts', 'profiles', 'talentFixes', 'wishFixes', 'wishReplacements', 'editorialTalents']) {
  if (JSON.stringify(doc[key]) !== JSON.stringify(expectedDoc[key])) fail(`doc.${key}`);
}
if (!Array.isArray(doc.sources) || doc.sources.length !== 4) fail('doc.sources');
if (!Array.isArray(doc.sources) || doc.sources.map(source => source.key).join(',') !== 'pantheon,cbdb,wikipedia,wikidata') fail('doc.sources keys');
if (doc.wikiSelection && doc.wikiSelection.diedBefore !== 1900) fail('doc.wikiSelection');

// ---- traditional names ---------------------------------------------------
// CBDB reuses some simplified names with different traditional forms; the
// original Map kept the last row, so check the same final value.
const expectedHant = new Map(cbdbRows.map(row => [row[1], row[20]]));
for (const [simplified, traditional] of expectedHant) {
  if (pack.hantOf(simplified) !== traditional) {
    fail(`hant ${simplified} -> expected ${traditional}, got ${pack.hantOf(simplified)}`);
    break;
  }
  if (!pack.isHantName(traditional)) {
    fail(`hant name set missing ${traditional}`);
    break;
  }
}

// ---- CBDB tiers ----------------------------------------------------------
for (let tier = 1; tier <= 3; tier++) {
  const expectedCount = cbdbRows.filter(row => row[21] === tier).length;
  if (pack.cbdbTierCount(tier) !== expectedCount) {
    fail(`tier ${tier} count: expected ${expectedCount}, got ${pack.cbdbTierCount(tier)}`);
  }
  const sample = pack.cbdbRowAt(tier, 0);
  if (!sample || sample[21] !== tier) fail(`tier ${tier} sample`);
}
if (pack.cbdbTierCount(0) !== 0 || pack.cbdbTierCount(4) !== 0) fail('empty tier');

// ---- Wikipedia tiers -----------------------------------------------------
for (let tier = 1; tier <= 3; tier++) {
  const expectedCount = wikiRows.filter(row => row[21] === tier).length;
  if (pack.wikiTierCount(tier) !== expectedCount) {
    fail(`wiki tier ${tier} count: expected ${expectedCount}, got ${pack.wikiTierCount(tier)}`);
  }
  const sample = pack.wikiRowAt(tier, 0);
  if (expectedCount && (!sample || sample[21] !== tier)) fail(`wiki tier ${tier} sample`);
}
if (pack.wikiTierCount(0) !== 0 || pack.wikiTierCount(4) !== 0) fail('wiki empty tier');

// ---- uniqueness ----------------------------------------------------------
const ids = new Set();
for (const row of worldRows) ids.add(row[0]);
for (const row of cbdbRows) ids.add(row[0]);
for (const row of wikiRows) ids.add(row[0]);
if (ids.size !== pack.total) fail(`id uniqueness: ${ids.size} vs ${pack.total}`);

if (failures) {
  console.error(`${failures} failure(s).`);
  process.exitCode = 1;
} else {
  console.log(`ok cards.bin: ${pack.total} cards, ${pack.worldCount} curated, ${pack.cbdbCount} CBDB, ${pack.wikiCount} Wikipedia`);
  console.log(`   size ${(bytes.length / 1024 / 1024).toFixed(2)} MiB`);
}
