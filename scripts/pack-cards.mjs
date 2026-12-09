#!/usr/bin/env node
/* Build src/data/cards.bin from the authoring sources.
 *
 * Sources:
 *   data-src/history.jsonl       curated world-history rows (ids pre-encoded by __u)
 *   data-src/history.meta.json   fame order, retired ids, profiles and overrides
 *   data-src/extras.jsonl        the three hand-written rows
 *   data-src/extras.meta.json    their occupations
 *   data-src/cbdb.jsonl          generated CBDB rows
 *   data-src/world_people.jsonl  generated English Wikipedia people rows
 *
 * Run with: node scripts/pack-cards.mjs
 * The output is deterministic: rows keep their source order and the string
 * pool is filled in first-seen order.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { projectRoot } from './project.mjs';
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

const MAGIC = 0x31434231; // "1BC1" little-endian
const VERSION = 3;
const HEADER_SIZE = 32;
const DIRECTORY_ENTRY = 16;
const CARD_SIZE = 64;
const TALT_SIZE = 8;
const CBDB_PROFILE_SIZE = 48;
const WIKI_PROFILE_SIZE = 16;
const NONE_U32 = 0xffffffff;
const NONE_U16 = 0xffff;
const NONE_U8 = 0xff;
const NONE_I32 = -0x80000000;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes, start, end) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function writeU64(buffer, at, value) {
  const hi = Math.floor(value / 4294967296);
  const lo = value - hi * 4294967296;
  buffer.writeUInt32LE(lo, at);
  buffer.writeUInt32LE(hi, at + 4);
}

const wikiPath = join(projectRoot, 'data-src', 'world_people.jsonl');
const wikiRows = existsSync(wikiPath)
  ? readFileSync(wikiPath, 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line))
  : [];
const wikiMetaPath = join(projectRoot, 'data-src', 'world_people.meta.json');
const wikiMeta = existsSync(wikiMetaPath) ? JSON.parse(readFileSync(wikiMetaPath, 'utf8')) : null;

// Optional per-source profile extensions. They are written by the two build
// scripts next to their card rows and stay independent of each other.
function readProfiles(name) {
  const path = join(projectRoot, 'data-src', name);
  if (!existsSync(path)) return new Map();
  const map = new Map();
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const entry = JSON.parse(line);
    if (!Array.isArray(entry) || entry.length !== 2) throw new Error(`${name}: expected [cardId, profile]`);
    const id = Number(entry[0]);
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error(`${name}: bad card id ${entry[0]}`);
    if (map.has(id)) throw new Error(`${name}: duplicate card id ${id}`);
    map.set(id, entry[1] && typeof entry[1] === 'object' ? entry[1] : {});
  }
  return map;
}
const cbdbProfiles = readProfiles('profiles_cbdb.jsonl');
const wikiProfiles = readProfiles('profiles_wiki.jsonl');

for (const row of wikiRows) {
  if (!Array.isArray(row) || row.length !== 23) throw new Error(`wiki row shape: ${row?.[0]}`);
  if (row[0] < 200_000_000_000) throw new Error(`wiki id out of range: ${row[0]}`);
  if (!(row[21] >= 1 && row[21] <= 3)) throw new Error(`wiki merit out of range: ${row[0]} -> ${row[21]}`);
}
const wikiSorted = [...wikiRows].sort((a, b) => a[21] - b[21] || a[0] - b[0]);

const cards = [];
for (const row of HISTORICAL_ROWS_ALL) {
  cards.push({ row, source: 0, occupation: HISTORICAL_OCCUPATIONS.get(row[0]) ?? null });
}
for (const row of EXTRA_ROWS) {
  cards.push({ row, source: 2, occupation: EXTRA_OCCUPATIONS.get(row[0]) ?? null });
}
const cbdbSorted = [...cbdbRows].sort((a, b) => a[21] - b[21]);
for (const row of cbdbSorted) {
  if (!(row[21] >= 1 && row[21] <= 3)) throw new Error(`CBDB merit out of range: ${row[0]} -> ${row[21]}`);
  cards.push({ row, source: 1, occupation: row[22] ?? null });
}
for (const row of wikiSorted) {
  cards.push({ row, source: 3, occupation: row[22] ?? null });
}
const worldCount = HISTORICAL_ROWS_ALL.length + EXTRA_ROWS.length;
const cbdbStart = worldCount;
const wikiStart = worldCount + cbdbRows.length;
const wikiCount = wikiSorted.length;
if (cards.length !== worldCount + cbdbRows.length + wikiCount) throw new Error('card count mismatch');

// ---- string pool ---------------------------------------------------------
const strings = [];
const stringIndex = new Map();
function intern(value) {
  if (value === null || value === undefined) return NONE_U32;
  let index = stringIndex.get(value);
  if (index === undefined) {
    index = strings.length;
    strings.push(value);
    stringIndex.set(value, index);
  }
  return index;
}
intern(''); // index 0 is the empty string

// ---- dictionaries --------------------------------------------------------
const countries = [];
const countryIndex = new Map();
const regions = [];
const regionIndex = new Map();
const occupations = [];
const occupationIndex = new Map();
const dynasties = [];
const dynastyIndex = new Map();
const examKinds = [];
const examKindIndex = new Map();
function dict(table, tableIndex, value) {
  if (value === null || value === undefined) return NONE_U16;
  let index = tableIndex.get(value);
  if (index === undefined) {
    index = table.length;
    table.push(value);
    tableIndex.set(value, index);
  }
  intern(value);
  return index;
}

// ---- rows ----------------------------------------------------------------
const talentEntries = [];
const records = cards.map(({ row, source, occupation }) => {
  const talents = Array.isArray(row[15]) ? row[15] : [];
  const talentOffset = talentEntries.length;
  for (const [ability, rank, tier] of talents) talentEntries.push([ability, rank, tier]);
  return {
    id: row[0],
    source,
    name: intern(row[1]),
    category: row[2],
    title: intern(row[3]),
    birthMonth: row[4],
    birthDetail: row[5] ?? 0,
    birthDay: row[6] ?? 0,
    deathMonth: row[7] ?? NONE_I32,
    deathDetail: row[8] ?? 0,
    place: intern(row[9]),
    region: dict(regions, regionIndex, row[10]),
    country: dict(countries, countryIndex, row[11]),
    female: row[12] ? 1 : 0,
    qid: intern(row[14]),
    original: intern(row[16]),
    looks: row[17] ?? NONE_U8,
    happy: row[18] ?? NONE_U8,
    deathDay: row[19] ?? NONE_U8,
    hant: intern(row[20]),
    merit: row[21] ?? 0,
    occupation: dict(occupations, occupationIndex, occupation),
    talentOffset,
    talentCount: talents.length,
  };
});

// ---- profile extensions --------------------------------------------------
// CBDB and Wikipedia profiles are independent: each file only fills its own
// section, and a missing file simply means that source has no extra data.
const cbdbIds = new Set(cbdbSorted.map(row => row[0]));
const wikiIds = new Set(wikiSorted.map(row => row[0]));
for (const id of cbdbProfiles.keys()) {
  if (!cbdbIds.has(id)) throw new Error(`profiles_cbdb.jsonl: unknown card ${id}`);
}
for (const id of wikiProfiles.keys()) {
  if (!wikiIds.has(id)) throw new Error(`profiles_wiki.jsonl: unknown card ${id}`);
}

const profileText = value => (typeof value === 'string' && value.trim() ? value : null);

function profileCoords(id, value) {
  if (value === null || value === undefined) return null;
  if (!Array.isArray(value) || value.length !== 2) throw new Error(`profiles: ${id} has bad coords`);
  const [lat, lon] = value.map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error(`profiles: ${id} has bad coords`);
  if (!(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180)) throw new Error(`profiles: ${id} has out-of-range coords`);
  if (lat === 0 && lon === 0) return null;
  return [Math.round(lat * 100000), Math.round(lon * 100000)];
}

const cbdbProfileData = cbdbSorted.map(row => {
  const profile = cbdbProfiles.get(row[0]);
  if (!profile) return null;
  const exam = profile.exam && typeof profile.exam === 'object' ? profile.exam : null;
  const year = Number(exam?.year);
  const rank = profileText(exam?.rank);
  if (rank && rank.length > 40) throw new Error(`profiles_cbdb.jsonl: ${row[0]} has a long exam rank`);
  const note = profileText(profile.note);
  if (note && note.length > 1200) throw new Error(`profiles_cbdb.jsonl: ${row[0]} has a long note`);
  const age = Number(profile.age);
  const ctext = Number(profile.ctext);
  const ihp = Number(profile.ihp);
  const coords = profileCoords(row[0], profile.coords);
  return {
    dynasty: dict(dynasties, dynastyIndex, profileText(profile.dynasty)),
    examKind: dict(examKinds, examKindIndex, profileText(exam?.kind)),
    examYear: Number.isInteger(year) && year >= 1 && year <= 1912 ? year : 0,
    rank: intern(rank),
    age: Number.isInteger(age) && age >= 1 && age <= 120 ? age : 0,
    zi: intern(profileText(profile.zi)),
    hao: intern(profileText(profile.hao)),
    shi: intern(profileText(profile.shi)),
    note: intern(note),
    lat: coords ? coords[0] : NONE_I32,
    lon: coords ? coords[1] : NONE_I32,
    ctext: Number.isInteger(ctext) && ctext > 0 ? ctext : NONE_U32,
    ihp: Number.isInteger(ihp) && ihp > 0 ? ihp : NONE_U32,
  };
});

const wikiProfileData = wikiSorted.map(row => {
  const profile = wikiProfiles.get(row[0]);
  if (!profile) return null;
  const page = Number(profile.page);
  return {
    page: Number.isInteger(page) && page > 0 ? page : 0,
    birthName: intern(profileText(profile.birthName)),
    nativeName: intern(profileText(profile.nativeName)),
    description: intern(profileText(profile.description)),
  };
});

// ---- sections ------------------------------------------------------------
const strBlob = Buffer.concat(strings.map(value => Buffer.from(value, 'utf8')));
const strOffsets = [];
let blobLength = 0;
for (const value of strings) {
  strOffsets.push(blobLength);
  blobLength += Buffer.byteLength(value, 'utf8');
}
strOffsets.push(blobLength);
const strSection = Buffer.alloc(4 + strOffsets.length * 4 + strBlob.length);
strSection.writeUInt32LE(strings.length, 0);
strOffsets.forEach((offset, index) => strSection.writeUInt32LE(offset, 4 + index * 4));
strBlob.copy(strSection, 4 + strOffsets.length * 4);

// Fixed-size profile records. Missing values use the same sentinels as CARD.
const cbdbProfileSection = cbdbProfileData.length
  ? Buffer.alloc(cbdbProfileData.length * CBDB_PROFILE_SIZE)
  : null;
if (cbdbProfileSection) {
  cbdbProfileData.forEach((profile, index) => {
    const at = index * CBDB_PROFILE_SIZE;
    cbdbProfileSection.writeUInt16LE(profile ? profile.dynasty : NONE_U16, at);
    cbdbProfileSection.writeUInt16LE(profile ? profile.examKind : NONE_U16, at + 2);
    cbdbProfileSection.writeUInt16LE(profile ? profile.examYear : 0, at + 4);
    cbdbProfileSection.writeUInt8(profile ? profile.age : 0, at + 6);
    cbdbProfileSection.writeUInt8(0, at + 7);
    cbdbProfileSection.writeUInt32LE(profile ? profile.rank : NONE_U32, at + 8);
    cbdbProfileSection.writeUInt32LE(profile ? profile.zi : NONE_U32, at + 12);
    cbdbProfileSection.writeUInt32LE(profile ? profile.hao : NONE_U32, at + 16);
    cbdbProfileSection.writeUInt32LE(profile ? profile.shi : NONE_U32, at + 20);
    cbdbProfileSection.writeUInt32LE(profile ? profile.note : NONE_U32, at + 24);
    cbdbProfileSection.writeInt32LE(profile ? profile.lat : NONE_I32, at + 28);
    cbdbProfileSection.writeInt32LE(profile ? profile.lon : NONE_I32, at + 32);
    cbdbProfileSection.writeUInt32LE(profile ? profile.ctext : NONE_U32, at + 36);
    cbdbProfileSection.writeUInt32LE(profile ? profile.ihp : NONE_U32, at + 40);
    cbdbProfileSection.writeUInt32LE(0, at + 44);
  });
}

const wikiProfileSection = wikiProfileData.length
  ? Buffer.alloc(wikiProfileData.length * WIKI_PROFILE_SIZE)
  : null;
if (wikiProfileSection) {
  wikiProfileData.forEach((profile, index) => {
    const at = index * WIKI_PROFILE_SIZE;
    wikiProfileSection.writeUInt32LE(profile ? profile.page : 0, at);
    wikiProfileSection.writeUInt32LE(profile ? profile.birthName : NONE_U32, at + 4);
    wikiProfileSection.writeUInt32LE(profile ? profile.nativeName : NONE_U32, at + 8);
    wikiProfileSection.writeUInt32LE(profile ? profile.description : NONE_U32, at + 12);
  });
}

function encodeDict(table) {
  const buffer = Buffer.alloc(4 + table.length * 4);
  buffer.writeUInt32LE(table.length, 0);
  table.forEach((value, index) => buffer.writeUInt32LE(stringIndex.get(value), 4 + index * 4));
  return buffer;
}
const dictParts = [
  encodeDict(countries),
  encodeDict(regions),
  encodeDict(occupations),
  encodeDict(dynasties),
  encodeDict(examKinds),
];
const dictSection = Buffer.concat(dictParts);

const cardSection = Buffer.alloc(records.length * CARD_SIZE);
records.forEach((record, seq) => {
  const at = seq * CARD_SIZE;
  writeU64(cardSection, at, record.id);
  cardSection.writeUInt8(record.source, at + 8);
  cardSection.writeUInt8(record.category, at + 9);
  cardSection.writeUInt8(record.female, at + 10);
  cardSection.writeUInt8(record.merit, at + 11);
  cardSection.writeInt32LE(record.birthMonth, at + 12);
  cardSection.writeInt32LE(record.deathMonth, at + 16);
  cardSection.writeUInt8(record.birthDetail, at + 20);
  cardSection.writeUInt8(record.deathDetail, at + 21);
  cardSection.writeUInt8(record.birthDay, at + 22);
  cardSection.writeUInt8(record.deathDay, at + 23);
  cardSection.writeUInt8(record.looks, at + 24);
  cardSection.writeUInt8(record.happy, at + 25);
  cardSection.writeUInt32LE(record.name, at + 28);
  cardSection.writeUInt32LE(record.title, at + 32);
  cardSection.writeUInt32LE(record.place, at + 36);
  cardSection.writeUInt32LE(record.qid, at + 40);
  cardSection.writeUInt32LE(record.original, at + 44);
  cardSection.writeUInt32LE(record.hant, at + 48);
  cardSection.writeUInt32LE(record.talentOffset, at + 52);
  cardSection.writeUInt16LE(record.country, at + 56);
  cardSection.writeUInt16LE(record.region, at + 58);
  cardSection.writeUInt16LE(record.occupation, at + 60);
  cardSection.writeUInt16LE(record.talentCount, at + 62);
});

const talentSection = Buffer.alloc(talentEntries.length * TALT_SIZE);
talentEntries.forEach(([ability, rank, tier], index) => {
  const at = index * TALT_SIZE;
  talentSection.writeUInt16LE(ability, at);
  talentSection.writeUInt8(tier, at + 2);
  talentSection.writeUInt32LE(rank, at + 4);
});

const hantPairs = cbdbRows.map(row => [intern(row[1]), intern(row[20])]);
const hantSection = Buffer.alloc(4 + hantPairs.length * 8);
hantSection.writeUInt32LE(hantPairs.length, 0);
hantPairs.forEach(([simplified, traditional], index) => {
  hantSection.writeUInt32LE(simplified, 4 + index * 8);
  hantSection.writeUInt32LE(traditional, 4 + index * 8 + 4);
});

const idOrder = records.map((_, seq) => seq).sort((a, b) => records[a].id - records[b].id);
const idSection = Buffer.alloc(4 + idOrder.length * 12);
idSection.writeUInt32LE(idOrder.length, 0);
idOrder.forEach((seq, index) => {
  const at = 4 + index * 12;
  writeU64(idSection, at, records[seq].id);
  idSection.writeUInt32LE(seq, at + 8);
});

function tierRanges(start, end) {
  const entries = Array.from({ length: 5 }, () => [0, 0]);
  let cursor = start;
  for (let tier = 0; tier < 5; tier++) {
    let count = 0;
    while (cursor + count < end && records[cursor + count].merit === tier) count++;
    entries[tier] = [cursor, count];
    cursor += count;
  }
  return entries;
}
function encodeTierRanges(entries) {
  const section = Buffer.alloc(4 + entries.length * 8);
  section.writeUInt32LE(entries.length, 0);
  entries.forEach(([start, count], index) => {
    section.writeUInt32LE(start, 4 + index * 8);
    section.writeUInt32LE(count, 4 + index * 8 + 4);
  });
  return section;
}
const tierEntries = tierRanges(cbdbStart, wikiStart);
const tierSection = encodeTierRanges(tierEntries);
const wikiTierEntries = tierRanges(wikiStart, records.length);
const wikiTierSection = encodeTierRanges(wikiTierEntries);

function encodeIds(ids) {
  const buffer = Buffer.alloc(4 + ids.length * 8);
  buffer.writeUInt32LE(ids.length, 0);
  ids.forEach((id, index) => writeU64(buffer, 4 + index * 8, id));
  return buffer;
}
const fameSection = encodeIds(HISTORICAL_FAME_ORDER_ALL);
const retiredSection = encodeIds(RETIRED_HISTORICAL_IDS);

const docObject = {
  version: 3,
  counts: {
    world: HISTORICAL_ROWS_ALL.length,
    extras: EXTRA_ROWS.length,
    cbdb: cbdbRows.length,
    wiki: wikiCount,
    total: records.length,
  },
  sources: [
    {
      key: 'pantheon',
      name: 'Pantheon 2.0 (Datawheel)',
      license: 'CC BY-SA 4.0',
      url: 'https://pantheon.world/data',
    },
    {
      key: 'cbdb',
      name: 'China Biographical Database Project (CBDB), Harvard University',
      license: 'CC BY-NC-SA 4.0',
      url: 'https://projects.iq.harvard.edu/cbdb',
    },
    {
      key: 'wikipedia',
      name: 'English Wikipedia People Dataset',
      license: 'CC BY-SA 3.0',
      url: 'https://en.wikipedia.org/wiki/Wikipedia:Database_download',
    },
    {
      key: 'wikidata',
      name: 'Wikidata',
      license: 'CC0 1.0',
      url: 'https://www.wikidata.org',
    },
  ],
  wikiSelection: wikiMeta ? {
    diedBefore: wikiMeta.selection?.diedBefore,
    minCharacters: wikiMeta.selection?.minCharacters,
    maxAge: wikiMeta.selection?.maxAge,
    includeChina: wikiMeta.selection?.includeChina,
    dedupe: wikiMeta.selection?.dedupe,
    merit: wikiMeta.selection?.merit,
    meritThresholds: wikiMeta.meritThresholds,
  } : null,
  // Each source keeps its own profile fields; there is no merged record.
  profileSources: {
    cbdb: cbdbProfileSection ? {
      section: 'CXPR',
      file: 'profiles_cbdb.jsonl',
      count: cbdbProfileData.length,
      fields: ['dynasty', 'exam{kind,year,rank}', 'zi', 'hao', 'shi', 'age', 'coords[lat,lon]', 'ctext', 'ihp', 'note'],
    } : null,
    wikipedia: wikiProfileSection ? {
      section: 'WXPR',
      file: 'profiles_wiki.jsonl',
      count: wikiProfileData.length,
      fields: ['page', 'birthName', 'nativeName', 'description'],
    } : null,
  },
  profiles: HISTORICAL_PROFILES,
  talentFixes: HISTORICAL_TALENT_FIXES,
  wishFixes: HISTORICAL_WISH_FIXES,
  wishReplacements: HISTORICAL_WISH_REPLACEMENTS,
  editorialTalents: HISTORICAL_EDITORIAL_TALENTS,
};
const docBytes = Buffer.from(JSON.stringify(docObject), 'utf8');
const docSection = Buffer.alloc(4 + docBytes.length);
docSection.writeUInt32LE(docBytes.length, 0);
docBytes.copy(docSection, 4);

const sectionList = [
  ['STR0', strSection, strings.length],
  ['DICT', dictSection, 0],
  ['CARD', cardSection, records.length],
  ['TALT', talentSection, talentEntries.length],
  ['HANT', hantSection, hantPairs.length],
  ['IDIX', idSection, idOrder.length],
  ['TIER', tierSection, tierEntries.length],
  ['WTIR', wikiTierSection, wikiTierEntries.length],
  ...(cbdbProfileSection ? [['CXPR', cbdbProfileSection, cbdbProfileData.length]] : []),
  ...(wikiProfileSection ? [['WXPR', wikiProfileSection, wikiProfileData.length]] : []),
  ['FAME', fameSection, HISTORICAL_FAME_ORDER_ALL.length],
  ['RETR', retiredSection, RETIRED_HISTORICAL_IDS.length],
  ['DOC0', docSection, 1],
];

const directoryEnd = HEADER_SIZE + sectionList.length * DIRECTORY_ENTRY;
const layout = [];
let offset = directoryEnd;
for (const [id, buffer, count] of sectionList) {
  offset = (offset + 3) & ~3;
  layout.push({ id, offset, length: buffer.length, count });
  offset += buffer.length;
}
const output = Buffer.alloc(offset);
output.writeUInt32LE(MAGIC, 0);
output.writeUInt16LE(VERSION, 4);
output.writeUInt16LE(0, 6);
output.writeUInt32LE(records.length, 8);
output.writeUInt32LE(worldCount, 12);
output.writeUInt32LE(cbdbRows.length, 16);
output.writeUInt16LE(sectionList.length, 20);
output.writeUInt16LE(0, 22);
output.writeUInt32LE(0, 24);
output.writeUInt32LE(wikiCount, 28);
layout.forEach((entry, index) => {
  const at = HEADER_SIZE + index * DIRECTORY_ENTRY;
  output.write(entry.id, at, 'ascii');
  output.writeUInt32LE(entry.offset, at + 4);
  output.writeUInt32LE(entry.length, at + 8);
  output.writeUInt32LE(entry.count, at + 12);
});
sectionList.forEach(([, buffer], index) => buffer.copy(output, layout[index].offset));
output.writeUInt32LE(crc32(output, directoryEnd, output.length), 24);

const outPath = join(projectRoot, 'src', 'data', 'cards.bin');
writeFileSync(outPath, output);

console.log(`cards: ${records.length} (world ${HISTORICAL_ROWS_ALL.length}, extras ${EXTRA_ROWS.length}, cbdb ${cbdbRows.length}, wiki ${wikiCount})`);
console.log(`strings: ${strings.length} (${(strBlob.length / 1024).toFixed(1)} KiB)`);
console.log(`talents: ${talentEntries.length}, hant pairs: ${hantPairs.length}`);
if (cbdbProfileSection) console.log(`cbdb profiles: ${cbdbProfileData.length}`);
if (wikiProfileSection) console.log(`wiki profiles: ${wikiProfileData.length}`);
console.log(`cbdb merit 1/2/3: ${tierEntries[1][1]}/${tierEntries[2][1]}/${tierEntries[3][1]}`);
if (wikiCount) console.log(`wiki merit 1/2/3: ${wikiTierEntries[1][1]}/${wikiTierEntries[2][1]}/${wikiTierEntries[3][1]}`);
console.log(`wrote ${outPath} (${(output.length / 1024 / 1024).toFixed(2)} MiB)`);
