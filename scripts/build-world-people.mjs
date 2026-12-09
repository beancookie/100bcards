#!/usr/bin/env node
/* Build data-src/world_people.jsonl from the English Wikipedia people dump.
 *
 * The dump (datasets/english_wikipedia_people_*.ndjson) is a local research
 * source and is not committed. This script streams it, keeps deceased people
 * who died before a cutoff and have a Wikidata QID, a parseable birth/death
 * year and a substantial article, and writes compact 23-column card rows for
 * scripts/pack-cards.mjs.
 *
 * Selection defaults:
 *   - person article with an infobox and a Wikidata QID
 *   - both birth and death years parseable, 0 <= age <= 122
 *   - death year < 1900
 *   - number_of_characters >= 2000
 *   - one row per QID, skipping QIDs already curated in data-src/history.jsonl
 *     and data-src/extras.jsonl
 *   - China (CN/TW/HK/MO) skipped by default so the CBDB set does not duplicate it
 *
 * Output:
 *   data-src/world_people.jsonl       one JSON array per line, same row schema
 *   data-src/world_people.meta.json   selection rules, input stats and counts
 *
 * Usage:
 *   node scripts/build-world-people.mjs
 *   node scripts/build-world-people.mjs --max-lines 20000 --dry-run
 *   node scripts/build-world-people.mjs --input datasets/english_wikipedia_people_0.ndjson --limit 100
 *
 * Source: English Wikipedia. License: CC BY-SA 3.0.
 * Wikidata identifiers are CC0.
 */
import { createReadStream, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { decode } from 'he';

import { CATEGORY, compareText, parseArgs, pythonRound, readJsonLines, truncate } from './lib.mjs';
import { projectRoot } from './project.mjs';
import { CITY_COUNTRY, COUNTRY_GROUPS, DEMONYMS, ROLE_RULES } from './world-data.mjs';

const DEFAULT_GLOB = join(projectRoot, 'datasets', 'english_wikipedia_people_*.ndjson');
const DEFAULT_OUT = join(projectRoot, 'data-src', 'world_people.jsonl');
const DEFAULT_META = join(projectRoot, 'data-src', 'world_people.meta.json');

// New ids sit above every existing block (world rows < ~140B, CBDB 90B,
// Buffett 100B+1) so they can never collide with a save or archive code.
const WIKI_ID_BASE = 200_000_000_000;

const REGIONS = new Set(['东非', '西亚', '南亚', '东亚', '欧洲', '北非', '美洲', '东南亚', '大洋洲', '西非']);

const BORN_FIELDS = new Set(['born', 'date of birth', 'birth date', 'birthday']);
const DIED_FIELDS = new Set(['died', 'date of death', 'death date', 'deathday']);
const OCC_FIELDS = new Set(['occupation', 'occupation(s)', 'profession', 'professions']);
const GENDER_FIELDS = new Set(['gender', 'sex']);
const BIRTH_NAME_FIELDS = new Set(['birth name', 'birth_name', 'birthname', 'birth name(s)']);
const NATIVE_NAME_FIELDS = new Set(['native name', 'native_name', 'nativename', 'native name(s)']);

const MONTHS = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
};
const MONTH_NAMES =
  'January|February|March|April|May|June|July|August|September|October|November|December|' +
  'Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';

const DATE_DMY_SRC = String.raw`(?<!\d)(\d{1,2})(?:st|nd|rd|th)?\s+(${MONTH_NAMES})\s+(\d{1,4})(?!\d)`;
const DATE_MDY_SRC = String.raw`\b(${MONTH_NAMES})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{1,4})(?!\d)`;
const DATE_MY_SRC = String.raw`\b(${MONTH_NAMES})\s+(\d{1,4})(?:st|nd|rd|th)?(?!\d)`;
const DATE_DMY = new RegExp(DATE_DMY_SRC, 'gi');
const DATE_MDY = new RegExp(DATE_MDY_SRC, 'gi');
const DATE_MY = new RegExp(DATE_MY_SRC, 'gi');
const DATE_DMY_ONE = new RegExp(DATE_DMY_SRC, 'i');
const DATE_MDY_ONE = new RegExp(DATE_MDY_SRC, 'i');
const DATE_MY_ONE = new RegExp(DATE_MY_SRC, 'i');
const PAREN_RE = /\([^()]*\)/g;
const MONTH_RE = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${MONTH_NAMES})(?![\\p{L}\\p{N}_])`, 'giu');
const BCE_RE = /(?<![\p{L}\p{N}_])(?:BCE|BC)(?![\p{L}\p{N}_])/iu;
const CE_RE = /(?<![\p{L}\p{N}_])(?:CE|AD)(?![\p{L}\p{N}_])/iu;
const AH_RE = /(?<![\p{L}\p{N}_])AH(?![\p{L}\p{N}_])/u;
const FL_RE = /(?<![\p{L}\p{N}_])(?:fl\.?|floruit)(?![\p{L}\p{N}_])/iu;
const AGE_RE = /\b(?:aged?|age)\s+\d{1,3}(?:\s*[-\u2013\u2014]\s*\d{1,3})?/gi;
const NUMBER_RE = /(?<!\d)(\d{1,4})(?!\d)/g;
const FICTIONAL_RE = /\bfictional\b/i;
// Topic articles ("John the Baptist in Islam", "Death of ...") share a person's
// QID-adjacent subject but are not biographies; skip them by title.
const TOPIC_RE =
  /\b(in (islam|judaism|christianity|hinduism|buddhism|sikhism|art|literature|popular culture|fiction|film|music|mythology|the bible|the quran)|(islamic|jewish|christian|buddhist|hindu) view|depictions? of|cultural depictions?|legacy of|reception of|list of|timeline of|history of|death of|assassination of|burial of)\b/i;
const NON_PERSON_TYPE =
  /\b(settlement|building|film|album|song|company|organisation|organization|species|taxon|event|election|office|military conflict|battle|ship|aircraft|road|station|university|school|church building|museum|river|mountain)\b/i;

const TRIM_PUNCTUATION = /^[ ,;.~–—-]+|[ ,;.~–—-]+$/g;

const CODE_GROUP = new Map(COUNTRY_GROUPS.map(([code, region, display]) => [code, { region, display }]));
const COUNTRY_KEYS = [];
for (const [code, region, display, keys] of COUNTRY_GROUPS) {
  for (const key of keys) COUNTRY_KEYS.push([key.toLowerCase(), code, region, display]);
}
for (const [word, code] of Object.entries(DEMONYMS)) {
  const group = CODE_GROUP.get(code);
  if (group) COUNTRY_KEYS.push([word, code, group.region, group.display]);
}
for (const [city, code] of Object.entries(CITY_COUNTRY)) {
  const group = CODE_GROUP.get(code);
  if (group) COUNTRY_KEYS.push([city, code, group.region, group.display]);
}
COUNTRY_KEYS.sort((left, right) => right[0].length - left[0].length);

const CITY_KEYS = new Set(Object.keys(CITY_COUNTRY));
const US_ALIASES = new Set(['u s', 'usa', 'us', 'united states', 'united states of america']);
const UK_ALIASES = new Set(['uk', 'u k', 'united kingdom', 'great britain', 'britain']);

// Lowercase words only, so multi-word country names match by tokens.
function phrase(text) {
  return text
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Present-day country names outrank demonyms, historical polities and city
// names, so "Korçë, Albania, then Ottoman Empire" becomes Albania and
// "Bombay, British India" becomes India. Major historical cities still beat a
// trailing polity, so "Athens, Ottoman Empire" becomes Greece.
const PHRASE_INDEX = new Map();
let MAX_PHRASE = 0;
for (const key of COUNTRY_KEYS) {
  const [word, code, region, display] = key;
  const normalized = phrase(word);
  if (!normalized) continue;
  MAX_PHRASE = Math.max(MAX_PHRASE, normalized.split(' ').length);
  const priority =
    US_ALIASES.has(normalized) || UK_ALIASES.has(normalized)
      ? 2
      : normalized === phrase(display) || CITY_KEYS.has(normalized)
        ? 2
        : 1;
  if (!PHRASE_INDEX.has(normalized)) PHRASE_INDEX.set(normalized, [code, region, display, priority]);
}
MAX_PHRASE = Math.min(MAX_PHRASE, 6);

function cleanText(value) {
  if (value === null || value === undefined) return '';
  let text = Array.isArray(value) ? value.map(String).join(' ') : String(value);
  text = decode(text)
    .replace(/\u00a0/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
  return text.trim();
}

function removeParentheses(text) {
  let previous;
  do {
    previous = text;
    text = text.replace(PAREN_RE, ' ');
  } while (previous !== text);
  return text;
}

function walkInfobox(node, out) {
  if (Array.isArray(node)) {
    for (const item of node) walkInfobox(item, out);
    return;
  }
  if (!node || typeof node !== 'object') return;
  if (typeof node.name === 'string' && typeof node.type === 'string') out.push(node);
  for (const value of Object.values(node)) {
    if (value && typeof value === 'object') walkInfobox(value, out);
  }
}

function firstField(info, names) {
  for (const node of info) {
    if (node.type === 'field' && names.has(String(node.name ?? '').trim().toLowerCase())) return node;
  }
  return null;
}

function fieldText(node) {
  if (!node) return '';
  return cleanText(node.value ?? node.values);
}

function parseDate(value) {
  let text = cleanText(value);
  if (!text) return [null, null, null];
  text = removeParentheses(text);
  text = text.replace(AGE_RE, ' ').replace(/\s+/g, ' ').trim();
  if (!text || FL_RE.test(text)) return [null, null, null];
  if (AH_RE.test(text) && !CE_RE.test(text)) return [null, null, null];

  let year = null;
  let month = null;
  let day = null;

  for (const [pattern, kind] of [
    [DATE_DMY_ONE, 'dmy'],
    [DATE_MDY_ONE, 'mdy'],
    [DATE_MY_ONE, 'my'],
  ]) {
    const match = pattern.exec(text);
    if (!match) continue;
    let monthName;
    let yearText;
    if (kind === 'dmy') {
      day = match[1];
      monthName = match[2];
      yearText = match[3];
    } else if (kind === 'mdy') {
      monthName = match[1];
      day = match[2];
      yearText = match[3];
    } else {
      monthName = match[1];
      yearText = match[2];
    }
    year = Number(yearText);
    const lower = monthName.toLowerCase();
    month = MONTHS[lower.slice(0, 3)] ?? MONTHS[lower] ?? null;
    if (day !== null) {
      day = Number(day);
      if (!(day >= 1 && day <= 31)) day = null;
    }
    break;
  }

  if (year === null) {
    const numbers = [...text.matchAll(NUMBER_RE)].map((match) => Number(match[1]));
    let candidates;
    if (BCE_RE.test(text)) candidates = numbers.filter((number) => number >= 1 && number <= 9999);
    else if (CE_RE.test(text)) candidates = numbers.filter((number) => number >= 1 && number <= 2026);
    else candidates = numbers.filter((number) => number >= 100 && number <= 2026);
    if (candidates.length) year = candidates[0];
  }

  if (year === null) return [null, null, null];

  if (BCE_RE.test(text)) {
    if (month === null) {
      const monthMatch = text.match(MONTH_RE);
      if (monthMatch) {
        const lower = monthMatch[0].toLowerCase();
        month = MONTHS[lower.slice(0, 3)] ?? MONTHS[lower] ?? null;
      }
    }
    year = 1 - year;
  } else if (!(year >= 1 && year <= 2026)) {
    return [null, null, null];
  }

  if (!(year >= -10000 && year <= 2026)) return [null, null, null];
  return [year, month, day];
}

function trimPunctuation(text) {
  return text.replace(TRIM_PUNCTUATION, '');
}

function stripNamePrefix(place, name) {
  if (!place || !name) return place;
  const placeTokens = phrase(place).split(' ').filter(Boolean);
  const nameTokens = phrase(name).split(' ').filter(Boolean);
  if (!placeTokens.length || !nameTokens.length) return place;
  if (placeTokens.length < nameTokens.length && nameTokens.slice(0, placeTokens.length).join(' ') === placeTokens.join(' ')) {
    // The "place" is just a fragment of the person's name.
    return '';
  }
  let remove = 0;
  if (placeTokens.slice(0, nameTokens.length).join(' ') === nameTokens.join(' ')) {
    remove = nameTokens.length;
  } else if (nameTokens.length >= 2) {
    // "Edward Fenwick Tattnall" for a person recorded as "Edward F. Tattnall"
    for (let index = 1; index < Math.min(4, placeTokens.length); index += 1) {
      if (placeTokens[0] === nameTokens[0] && placeTokens[index] === nameTokens[nameTokens.length - 1]) {
        remove = index + 1;
        break;
      }
    }
  } else if (nameTokens.length === 1 && placeTokens[0] === nameTokens[0]) {
    remove = 1;
  }
  if (!remove) return place;
  const matches = [...place.matchAll(/[A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*/g)];
  if (matches.length < remove) return place;
  const match = matches[remove - 1];
  return place.slice(match.index + match[0].length).replace(/^[ ,;.\-–—]+/, '');
}

function parsePlace(value, name = '') {
  let text = cleanText(value);
  text = removeParentheses(text);
  text = text.replace(AGE_RE, ' ');
  text = text.replace(DATE_DMY, ' ').replace(DATE_MDY, ' ').replace(DATE_MY, ' ');
  text = text.replace(MONTH_RE, ' ');
  // "c.890s"/"C. 376" marks an approximate date; only strip it before a
  // number or at the start ("C. Madrid") so initials like "D. C." survive.
  text = text.replace(/(?<![\p{L}\p{N}_])c\.(?=\s*\d)/giu, ' ');
  text = text.replace(/^c\.(?=\s|$)\s*/iu, '');
  text = text.replace(/(?<![\p{L}\p{N}_])(?:circa|ca\.?|c(?![\p{L}\p{N}_.])|born|baptised|baptized|aged?|age)(?![\p{L}\p{N}_])/giu, ' ');
  text = text.replace(/(?<![\p{L}\p{N}_])(?:after|before|between|from|until|since|about|around|near)(?![\p{L}\p{N}_])/giu, ' ');
  text = text.replace(/(?<![\p{L}\p{N}_])(?:B\.\s?C\.\s?E?\.?|C\.\s?E\.?)/gi, ' ');
  text = text.replace(/(?<![\p{L}\p{N}_])(?:BCE|BC|CE|AD|AH|A\.\s?H\.?)(?![\p{L}\p{N}_])/giu, ' ');
  // Infobox fragments often leave separators behind ("A.H. = Kufa", "/ /").
  text = text.replace(/\s*[=\/\\|]\s*/g, ' ');
  text = text.replace(/\b[AB]\.[CD]\.?/gi, ' ');
  text = text.replace(/\b\d{1,4}(?:st|nd|rd|th)\b/gi, ' ');
  text = text.replace(/\b\d{1,4}(?:st|nd|rd|th)?\s+(?:century|centuries|millennium|millennia)\b/gi, ' ');
  text = text.replace(/\b(?:century|centuries|millennium|millennia|unknown|disputed|probably|possibly|perhaps|maybe|traditionally)\b/gi, ' ');
  text = text.replace(/\b\d{1,4}\b/g, ' ');
  text = text.replace(/\b\d{3,4}s\b/g, ' ');
  text = text.replace(/(?<![A-Za-z])\.(?![A-Za-z])/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  text = trimPunctuation(text);
  text = stripNamePrefix(text, name);
  text = text.replace(/^(?:(?:on|or|at|in|of|the|and|then|now|later)(?![\p{L}\p{N}_])[\s,;.\-–—]*)+/iu, '');
  text = text.replace(/(?:[\s,;.\-–—]+(?:on|or|at|in|of|the|and|then|now|later)(?![\p{L}\p{N}_]))+\s*$/iu, '');
  text = trimPunctuation(text);
  if (Array.from(text).length > 120) text = `${truncate(text, 117).trimEnd()}...`;
  // Drop fragments that are only punctuation, dates, or era markers.
  if (!/\p{L}/u.test(text)) return '';
  return text;
}

function findCountry(...texts) {
  for (const text of texts) {
    if (!text) continue;
    const words = phrase(text).split(' ').filter(Boolean);
    const length = words.length;
    let best = null;
    let bestHit = null;
    for (let size = Math.min(MAX_PHRASE, length); size > 0; size -= 1) {
      for (let start = 0; start <= length - size; start += 1) {
        const hit = PHRASE_INDEX.get(words.slice(start, start + size).join(' '));
        if (!hit) continue;
        const score = [hit[3], start + size, size];
        const better =
          !best ||
          score[0] > best[0] ||
          (score[0] === best[0] && (score[1] > best[1] || (score[1] === best[1] && score[2] > best[2])));
        if (better) {
          best = score;
          bestHit = hit;
        }
      }
    }
    if (bestHit) return [bestHit[0], bestHit[1], bestHit[2]];
  }
  return [null, null, null];
}

function classify(text) {
  for (const [pattern, category, title, occupation] of ROLE_RULES) {
    if (pattern.test(text)) return [category, title, occupation];
  }
  return [CATEGORY.OTHER, '', null];
}

function looksFemale(text, info) {
  if (/\b(female|woman|actress|queen|empress|princess|nun|abbess|saintess)\b/i.test(text)) return 1;
  const gender = firstField(info, GENDER_FIELDS);
  if (gender && /\bfemale\b/i.test(fieldText(gender))) return 1;
  return 0;
}

function cleanName(value) {
  let name = cleanText(value);
  name = name.replace(/\s*\([^()]*\)\s*$/, '');
  name = name.replace(/\s+/g, ' ').replace(/^[ ,;.]+|[ ,;.]+$/g, '');
  return name;
}

// A compact name variant for the Wikipedia profile; rejects replacement
// characters so a broken dump row never ships.
function cleanProfileName(value) {
  const text = cleanText(value).replace(/\s+/g, ' ').trim();
  if (!text || text.includes('\ufffd')) return null;
  return text.length > 120 ? `${text.slice(0, 119)}…` : text;
}

function curatedQids() {
  const qids = new Set();
  for (const filename of ['history.jsonl', 'extras.jsonl']) {
    for (const row of readJsonLines(join(projectRoot, 'data-src', filename))) {
      const qid = Array.isArray(row) && row.length > 14 ? row[14] : null;
      if (typeof qid === 'string' && /^Q\d+$/i.test(qid)) qids.add(qid.toUpperCase());
    }
  }
  return qids;
}

function processRecord(record, { beforeYear, minChars, maxAge, includeCn, skipQids }) {
  const entity = record.main_entity && typeof record.main_entity === 'object' ? record.main_entity : {};
  let qid = typeof entity.identifier === 'string' ? entity.identifier : null;
  if (!qid || !/^Q\d+$/.test(qid)) return [null, 'no_qid'];
  qid = qid.toUpperCase();
  if (skipQids.has(qid)) return [null, 'curated_qid'];

  const info = [];
  walkInfobox(record.infobox || [], info);
  let typeName = '';
  for (const node of info) {
    if (node.type === 'infobox') {
      typeName = cleanText(node.name);
      break;
    }
  }
  if (typeName && NON_PERSON_TYPE.test(typeName)) return [null, 'non_person_type'];

  const born = firstField(info, BORN_FIELDS);
  const died = firstField(info, DIED_FIELDS);
  if (!born || !died) return [null, 'no_born_died'];
  const [birthYear, birthMonth, birthDay] = parseDate(fieldText(born));
  const [deathYear, deathMonth, deathDay] = parseDate(fieldText(died));
  if (birthYear === null || deathYear === null) return [null, 'unparsed_date'];
  const age = deathYear - birthYear;
  if (age < 0 || age > maxAge) return [null, 'bad_age'];
  if (deathYear >= beforeYear) return [null, 'after_cutoff'];

  const version = record.version && typeof record.version === 'object' ? record.version : {};
  let chars = record.number_of_characters;
  if (typeof chars !== 'number') chars = version.number_of_characters;
  if (typeof chars !== 'number') chars = version.size && typeof version.size === 'object' ? version.size.value : undefined;
  chars = Number(chars || 0);
  if (chars < minChars) return [null, 'short_article'];

  const description = cleanText(record.description);
  if (FICTIONAL_RE.test(description)) return [null, 'fictional'];
  const birthName = cleanProfileName(fieldText(firstField(info, BIRTH_NAME_FIELDS)));
  const nativeName = cleanProfileName(fieldText(firstField(info, NATIVE_NAME_FIELDS)));
  const page = Number(record.identifier);

  const name = cleanName(record.name);
  if (!name || name.includes('\ufffd')) return [null, 'bad_name'];
  if (TOPIC_RE.test(name) || TOPIC_RE.test(description)) return [null, 'topic_article'];

  const placeText = parsePlace(fieldText(born), name);
  const occupationText = fieldText(firstField(info, OCC_FIELDS));
  const categoriesText = (Array.isArray(record.categories) ? record.categories : [])
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .map((item) => cleanText(item.name))
    .join(' ');
  const [country, region, display] = findCountry(placeText, description, categoriesText);
  if (region === null) return [null, 'no_region'];
  if (!includeCn && ['CN', 'TW', 'HK', 'MO'].includes(country)) return [null, 'china'];

  let [category, title, occupation] = classify([description, occupationText, name].filter(Boolean).join(' '));
  if (!title) title = description.replace(/\s*\([^()]*\)\s*$/, '').trim();
  if (!title) title = '历史人物';
  title = truncate(title, 80);

  let place = placeText || display || region;
  if (Array.from(place.trim()).length < 3) place = display || region;
  if (Array.from(place).length > 120) place = `${truncate(place, 117).trimEnd()}...`;

  const birthMonthIndex = birthMonth && birthMonth >= 1 && birthMonth <= 12 ? birthMonth - 1 : 6;
  const deathMonthIndex = deathMonth && deathMonth >= 1 && deathMonth <= 12 ? deathMonth - 1 : 6;
  const birthMonthValue = birthYear * 12 + birthMonthIndex;
  const deathMonthValue = deathYear * 12 + deathMonthIndex;

  const cardId = WIKI_ID_BASE + Number(qid.slice(1));
  const female = looksFemale([description, occupationText, categoriesText].filter(Boolean).join(' '), info);
  const row = [
    cardId,
    name,
    category,
    title,
    birthMonthValue,
    birthMonth || 0,
    birthDay || 0, // the schema uses 0 for an unknown birth day
    deathMonthValue,
    deathMonth || 0,
    place,
    region,
    country,
    female,
    0,
    qid,
    [],
    name,
    null,
    null,
    deathDay,
    null,
    0, // merit is filled after the full candidate set is known
    occupation,
  ];
  return [
    {
      row,
      qid,
      chars,
      birthYear,
      deathYear,
      region,
      category,
      page: Number.isInteger(page) && page > 0 ? page : 0,
      description: description.length > 160 ? `${description.slice(0, 159)}…` : description,
      birthName,
      nativeName,
    },
    null,
  ];
}

function validateRow(row) {
  if (row.length !== 23) throw new Error(`row length ${row.length}`);
  if (!Number.isInteger(row[0])) throw new Error('id');
  if (typeof row[1] !== 'string' || !row[1]) throw new Error('name');
  if (!(row[2] >= 0 && row[2] <= 6)) throw new Error('category');
  if (typeof row[3] !== 'string' || !row[3]) throw new Error('title');
  for (const index of [4, 7]) {
    if (!Number.isInteger(row[index])) throw new Error(`month value ${index}`);
    if (!(row[index] >= -130000 && row[index] <= 30000)) throw new Error(`month range ${index}`);
  }
  for (const index of [5, 8]) {
    if (!Number.isInteger(row[index]) || !(row[index] >= 0 && row[index] <= 12)) throw new Error(`month detail ${index}`);
  }
  if (row[6] !== null && row[6] !== 0 && !(Number.isInteger(row[6]) && row[6] >= 1 && row[6] <= 31)) {
    throw new Error('birth day');
  }
  if (row[19] !== null && !(Number.isInteger(row[19]) && row[19] >= 1 && row[19] <= 31)) {
    throw new Error('death day');
  }
  if (typeof row[9] !== 'string' || !row[9]) throw new Error('place');
  if (!REGIONS.has(row[10])) throw new Error('region');
  if (row[11] !== null && typeof row[11] !== 'string') throw new Error('country');
  if (row[12] !== 0 && row[12] !== 1) throw new Error('female');
  if (row[13] !== 0) throw new Error('reserved');
  if (typeof row[14] !== 'string' || !/^Q\d+$/.test(row[14])) throw new Error('qid');
  if (!Array.isArray(row[15]) || row[15].length !== 0) throw new Error('talents');
  if (typeof row[16] !== 'string' || !row[16]) throw new Error('original');
  if (row[20] !== null) throw new Error('hant');
  if (!Number.isInteger(row[21]) || row[21] < 1 || row[21] > 3) throw new Error('merit');
  if (row[22] !== null && typeof row[22] !== 'string') throw new Error('occupation');
}

function expandGlob(pattern) {
  if (!pattern.includes('*') && !pattern.includes('?')) return existsSync(pattern) ? [pattern] : [];
  const directory = dirname(pattern);
  if (!existsSync(directory)) return [];
  const expression = basename(pattern)
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  const matcher = new RegExp(`^${expression}$`);
  return readdirSync(directory)
    .filter((name) => matcher.test(name))
    .map((name) => join(directory, name))
    .sort();
}

function sortedObject(map, numeric = false) {
  const entries = [...map.entries()];
  entries.sort((left, right) => (numeric ? left[0] - right[0] : compareText(String(left[0]), String(right[0]))));
  return Object.fromEntries(entries);
}

function bump(counter, key) {
  counter.set(key, (counter.get(key) || 0) + 1);
}

async function main() {
  const args = parseArgs(process.argv.slice(2), {
    booleans: ['includeCn', 'dryRun', 'quiet'],
    numbers: ['before', 'minChars', 'maxAge', 'maxLines', 'limit'],
  });
  const input = args.input ?? DEFAULT_GLOB;
  const beforeYear = args.before ?? 1900;
  const minChars = args.minChars ?? 2000;
  const maxAge = args.maxAge ?? 122;
  const outputPath = args.out ?? DEFAULT_OUT;
  const metaPath = args.meta ?? DEFAULT_META;

  const files = expandGlob(input);
  if (!files.length) {
    console.error(`no input files match ${input}`);
    process.exitCode = 1;
    return;
  }

  const skipQids = curatedQids();
  if (args.skipQidsFile) {
    if (!existsSync(args.skipQidsFile)) {
      console.error(`missing skip file ${args.skipQidsFile}`);
      process.exitCode = 1;
      return;
    }
    for (const line of readFileSync(args.skipQidsFile, 'utf8').split('\n')) {
      const value = line.trim();
      if (/^Q\d+$/i.test(value)) skipQids.add(value.toUpperCase());
    }
  }

  const best = new Map();
  const skipped = new Map();
  const inputStats = [];
  let totalLines = 0;
  const started = Date.now();

  for (const filename of files) {
    const fileStarted = Date.now();
    let lines = 0;
    const reader = createInterface({
      input: createReadStream(filename, { encoding: 'utf8' }),
      crlfDelay: Infinity,
    });
    for await (const raw of reader) {
      lines += 1;
      totalLines += 1;
      if (args.maxLines && lines > args.maxLines) break;
      const line = raw.trim();
      if (!line) continue;
      let record;
      try {
        record = JSON.parse(line);
      } catch {
        bump(skipped, 'json_error');
        continue;
      }
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        bump(skipped, 'not_object');
        continue;
      }
      const [candidate, reason] = processRecord(record, {
        beforeYear,
        minChars,
        maxAge,
        includeCn: Boolean(args.includeCn),
        skipQids,
      });
      if (reason) {
        bump(skipped, reason);
        continue;
      }
      if (!candidate) {
        bump(skipped, 'unknown');
        continue;
      }
      const previous = best.get(candidate.qid);
      if (!previous || candidate.chars > previous.chars) best.set(candidate.qid, candidate);
      else bump(skipped, 'duplicate_qid');
      if (!args.quiet && totalLines % 100000 === 0) {
        const rate = totalLines / Math.max(0.001, (Date.now() - started) / 1000);
        console.error(`  scanned ${totalLines.toLocaleString('en-US')} lines, kept ${best.size.toLocaleString('en-US')}, ${Math.round(rate).toLocaleString('en-US')} lines/s`);
      }
    }
    inputStats.push({
      file: basename(filename),
      bytes: statSync(filename).size,
      lines,
      seconds: Math.round((Date.now() - fileStarted) / 100) / 10,
    });
    if (!args.quiet) console.error(`  ${basename(filename)}: ${lines.toLocaleString('en-US')} lines, kept ${best.size.toLocaleString('en-US')}`);
  }

  let candidates = [...best.values()];
  if (!candidates.length) {
    console.error('no candidates matched the selection rules');
    process.exitCode = 1;
    return;
  }

  // Merit follows article size: top 5% SSR, next 20% SR, rest R.
  candidates.sort((left, right) => right.chars - left.chars);
  const total = candidates.length;
  const ssrCount = Math.max(1, pythonRound(total * 0.05));
  const srCount = Math.max(1, pythonRound(total * 0.2));
  const ssrCut = candidates[ssrCount - 1].chars;
  const srCut = candidates[Math.min(total - 1, ssrCount + srCount - 1)].chars;
  for (const item of candidates) {
    item.merit = item.chars >= ssrCut ? 3 : item.chars >= srCut ? 2 : 1;
    item.row[21] = item.merit;
  }

  candidates.sort(
    (left, right) =>
      left.merit - right.merit || left.deathYear - right.deathYear || compareText(left.qid, right.qid),
  );
  if (args.limit) candidates = candidates.slice(0, args.limit);

  const rows = candidates.map((item) => item.row);
  for (const row of rows) validateRow(row);
  if (new Set(rows.map((row) => row[0])).size !== rows.length) {
    console.error('duplicate card id');
    process.exitCode = 1;
    return;
  }

  // Per-person Wikipedia profile: page id, name variants and the raw English
  // short description. It is stored separately from the card row.
  const profilePath = join(dirname(outputPath), 'profiles_wiki.jsonl');
  const profileRows = candidates.map((item) => {
    const profile = {};
    if (item.page) profile.page = item.page;
    if (item.birthName) profile.birthName = item.birthName;
    if (item.nativeName) profile.nativeName = item.nativeName;
    if (item.description) profile.description = item.description;
    return [item.row[0], profile];
  });
  const profileCoverage = {
    page: profileRows.filter(([, profile]) => profile.page).length,
    birthName: profileRows.filter(([, profile]) => profile.birthName).length,
    nativeName: profileRows.filter(([, profile]) => profile.nativeName).length,
    description: profileRows.filter(([, profile]) => profile.description).length,
  };

  const merits = new Map();
  const regions = new Map();
  const categories = new Map();
  const centuries = new Map();
  for (const item of candidates) {
    bump(merits, item.merit);
    bump(regions, item.region);
    bump(categories, item.category);
    bump(centuries, Math.floor(item.deathYear / 100) * 100);
  }

  const meta = {
    version: 1,
    source: 'English Wikipedia People Dataset (datasets/english_wikipedia_people_*.ndjson)',
    license: 'CC BY-SA 3.0',
    wikidata: 'CC0 1.0',
    idBase: WIKI_ID_BASE,
    selection: {
      diedBefore: beforeYear,
      minCharacters: minChars,
      maxAge,
      includeChina: Boolean(args.includeCn),
      dedupe: 'wikidata QID',
      skipCuratedQids: true,
      merit: 'article characters: top 5% = 3, next 20% = 2, rest = 1',
    },
    input: inputStats,
    lines: totalLines,
    output: candidates.length,
    meritThresholds: {
      ssrCharacters: ssrCut,
      srCharacters: srCut,
      ssrCount: merits.get(3) || 0,
      srCount: merits.get(2) || 0,
      rCount: merits.get(1) || 0,
    },
    merits: sortedObject(merits, true),
    regions: sortedObject(regions),
    categories: sortedObject(categories, true),
    centuries: sortedObject(centuries, true),
    skipped: sortedObject(skipped),
    profiles: {
      format: 'wiki-profiles-v1',
      file: basename(profilePath),
      rowCount: profileRows.length,
      fields: {
        page: 'MediaWiki page id (en.wikipedia.org/?curid=)',
        birthName: 'infobox birth name',
        nativeName: 'infobox native name',
        description: 'raw English short description, capped at 160 characters',
      },
      coverage: profileCoverage,
    },
  };

  if (!args.dryRun) {
    writeFileSync(outputPath, rows.map((row) => `${JSON.stringify(row)}\n`).join(''));
    writeFileSync(profilePath, profileRows.map((row) => `${JSON.stringify(row)}\n`).join(''));
    writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`);
  }

  if (!args.quiet) {
    const seconds = Math.round((Date.now() - started) / 1000);
    console.log(
      `kept ${rows.length.toLocaleString('en-US')} people ` +
        `(SSR ${(merits.get(3) || 0).toLocaleString('en-US')}, SR ${(merits.get(2) || 0).toLocaleString('en-US')}, R ${(merits.get(1) || 0).toLocaleString('en-US')}) ` +
        `from ${totalLines.toLocaleString('en-US')} lines in ${seconds.toLocaleString('en-US')}s`,
    );
    console.log(`skipped: ${JSON.stringify(sortedObject(skipped))}`);
    if (!args.dryRun) {
      console.log(`wrote ${outputPath} (${(statSync(outputPath).size / 1024 / 1024).toFixed(2)} MiB)`);
      console.log(`wrote ${profilePath} (${(statSync(profilePath).size / 1024 / 1024).toFixed(2)} MiB)`);
      console.log(`profile coverage: ${JSON.stringify(profileCoverage)}`);
      console.log(`wrote ${metaPath}`);
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
