/* Runtime entry point for the card data.
 *
 * src/data/cards.bin is the committed custom binary. It holds the curated
 * world-history rows, the three hand-written extras, the CBDB rows, the
 * English Wikipedia people rows, the fame and retired lists, and the curation
 * documents. This module decodes the curated rows eagerly and leaves the CBDB
 * and Wikipedia pools lazy.
 *
 * initCatalog() must run before ./game.js is imported.
 */
import { openPack } from './pack.js';

export let HISTORICAL_ROWS_ALL = [];
export let RETIRED_HISTORICAL_IDS = [];
export let HISTORICAL_FAME_ORDER_ALL = [];
export let HISTORICAL_OCCUPATIONS = new Map();
export let HISTORICAL_PROFILES = {};
export let HISTORICAL_TALENT_FIXES = {};
export let HISTORICAL_WISH_FIXES = {};
export let HISTORICAL_WISH_REPLACEMENTS = {};
export let HISTORICAL_EDITORIAL_TALENTS = {};

let pack = null;

export async function initCatalog(url = new URL('./cards.bin', import.meta.url)) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`cards.bin: HTTP ${response.status}`);
  pack = openPack(await response.arrayBuffer());

  HISTORICAL_ROWS_ALL = pack.worldRows();
  RETIRED_HISTORICAL_IDS = pack.retired();
  HISTORICAL_FAME_ORDER_ALL = pack.fameOrder();
  HISTORICAL_OCCUPATIONS = new Map(HISTORICAL_ROWS_ALL.map(row => [row[0], row[22]]));

  const doc = pack.doc();
  HISTORICAL_PROFILES = doc.profiles ?? {};
  HISTORICAL_TALENT_FIXES = doc.talentFixes ?? {};
  HISTORICAL_WISH_FIXES = doc.wishFixes ?? {};
  HISTORICAL_WISH_REPLACEMENTS = doc.wishReplacements ?? {};
  HISTORICAL_EDITORIAL_TALENTS = doc.editorialTalents ?? {};

  return pack;
}

export function historicalRow(id) {
  return pack ? pack.rowOf(id) : undefined;
}

export function hasHistoricalRow(id) {
  return pack ? pack.hasId(id) : false;
}

export function cbdbTierCount(tier) {
  return pack ? pack.cbdbTierCount(tier) : 0;
}

export function cbdbRowAt(tier, index) {
  return pack ? pack.cbdbRowAt(tier, index) : undefined;
}

export function wikiTierCount(tier) {
  return pack ? pack.wikiTierCount(tier) : 0;
}

export function wikiRowAt(tier, index) {
  return pack ? pack.wikiRowAt(tier, index) : undefined;
}

export function hantOf(name) {
  return pack ? pack.hantOf(name) : undefined;
}

export function isHantName(name) {
  return pack ? pack.isHantName(name) : false;
}

// Per-source profiles, kept separate so each source shows its own fields.
export function cbdbProfileOf(id) {
  return pack ? pack.cbdbProfileById(id) : null;
}

export function wikiProfileOf(id) {
  return pack ? pack.wikiProfileById(id) : null;
}
