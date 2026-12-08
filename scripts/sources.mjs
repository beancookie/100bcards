#!/usr/bin/env node
/* Read the authoring data sources under data-src/.
 *
 * Row collections use JSONL (one JSON array per line); the small side tables
 * that describe those rows live in matching *.meta.json files. Both the binary
 * packer and the pack checker read through this module so they cannot drift.
 */
import { join } from 'node:path';
import { readJson, readJsonLines } from './lib.mjs';
import { projectRoot } from './project.mjs';

function sourcePath(name) {
  return join(projectRoot, 'data-src', name);
}

const historyMeta = readJson(sourcePath('history.meta.json'), {});
const extrasMeta = readJson(sourcePath('extras.meta.json'), {});

export const HISTORICAL_ROWS_ALL = readJsonLines(sourcePath('history.jsonl'));
export const RETIRED_HISTORICAL_IDS = historyMeta.retiredIds ?? [];
export const HISTORICAL_FAME_ORDER_ALL = historyMeta.fameOrder ?? [];
export const HISTORICAL_OCCUPATION_NAMES = historyMeta.occupationNames ?? [];
export const HISTORICAL_OCCUPATION_CODES_ALL = historyMeta.occupationCodes ?? [];
export const HISTORICAL_PROFILES = historyMeta.profiles ?? {};
export const HISTORICAL_TALENT_FIXES = historyMeta.talentFixes ?? {};
export const HISTORICAL_WISH_FIXES = historyMeta.wishFixes ?? {};
export const HISTORICAL_WISH_REPLACEMENTS = historyMeta.wishReplacements ?? {};
export const HISTORICAL_EDITORIAL_TALENTS = historyMeta.editorialTalents ?? {};
export const HISTORICAL_OCCUPATIONS = new Map(
  HISTORICAL_ROWS_ALL.map((row, index) => [row[0], HISTORICAL_OCCUPATION_NAMES[HISTORICAL_OCCUPATION_CODES_ALL[index]]]),
);

export const EXTRA_ROWS = readJsonLines(sourcePath('extras.jsonl'));
export const EXTRA_OCCUPATIONS = new Map(
  Object.entries(extrasMeta.occupations ?? {}).map(([id, occupation]) => [Number(id), occupation]),
);

export const CBDB_ROWS = readJsonLines(sourcePath('cbdb.jsonl'));
