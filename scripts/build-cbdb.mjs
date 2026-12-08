#!/usr/bin/env node
/* Build data-src/cbdb.jsonl from the China Biographical Database (CBDB).
 *
 * The 2.7 GB CBDB SQLite file (datasets/cbdb.db) is a local research source and
 * is not committed. This script selects a high-quality slice of CBDB people who
 * have an office record, complete birth/death years and a hometown, converts
 * names and titles to Simplified Chinese with OpenCC, and writes one JSON row
 * per line. The binary packer (scripts/pack-cards.mjs) folds them into
 * src/data/cards.bin.
 *
 * Output:
 *   data-src/cbdb.jsonl       one JSON array per line, same row schema
 *   data-src/cbdb.meta.json   selection rules, input stats and counts
 *
 * Usage:
 *   node scripts/build-cbdb.mjs
 *   node scripts/build-cbdb.mjs --db datasets/cbdb.db --out data-src/cbdb.jsonl
 *   node scripts/pack-cards.mjs
 *
 * Source: China Biographical Database Project (CBDB), Harvard University.
 * License: CC BY-NC-SA 4.0. https://creativecommons.org/licenses/by-nc-sa/4.0/
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Converter } from 'opencc-js';

import { CATEGORY, compareText, isHanCharacter, parseArgs, readJsonLines, writeJsonLines } from './lib.mjs';
import { projectRoot } from './project.mjs';

const DEFAULT_DB = join(projectRoot, 'datasets', 'cbdb.db');
const DEFAULT_OUT = join(projectRoot, 'data-src', 'cbdb.jsonl');
const DEFAULT_META = join(projectRoot, 'data-src', 'cbdb.meta.json');

// Game ids for CBDB rows follow the historical-id convention used by
// data-src/history.jsonl: they sit inside the 1..TOTAL ticket range so saves and
// archive codes stay compatible, but stay below the retired-id block that
// starts at 90,189,788,103 to avoid reusing a removed card id.
const CBDB_ID_BASE = 90_000_000_000;

// keyword, title, category, occupation code, prefer the recorded office as title
const STATUS_RULES = [
  ['[皇帝]', '皇帝', CATEGORY.RULER, 'POLITICIAN', false],
  ['[皇后]', '皇后', CATEGORY.RULER, 'NOBLEMAN', false],
  ['[宰執]', '宰相', CATEGORY.RULER, 'POLITICIAN', false],
  ['[宰相]', '宰相', CATEGORY.RULER, 'POLITICIAN', false],
  ['[國王]', '国王', CATEGORY.RULER, 'NOBLEMAN', false],
  ['[諸侯]', '诸侯', CATEGORY.RULER, 'NOBLEMAN', false],
  ['武將', '将领', CATEGORY.GENERAL, 'MILITARY PERSONNEL', false],
  ['軍事家', '军事家', CATEGORY.GENERAL, 'MILITARY PERSONNEL', false],
  ['兵法', '兵法家', CATEGORY.GENERAL, 'MILITARY PERSONNEL', false],
  ['精於騎射', '骑射', CATEGORY.GENERAL, 'MILITARY PERSONNEL', false],
  ['[武官]', '武官', CATEGORY.GENERAL, 'MILITARY PERSONNEL', true],
  ['思想家', '思想家', CATEGORY.PHILOSOPHY, 'PHILOSOPHER', false],
  ['理學家', '理学家', CATEGORY.PHILOSOPHY, 'PHILOSOPHER', false],
  ['經學家', '经学家', CATEGORY.PHILOSOPHY, 'PHILOSOPHER', false],
  ['哲學家', '哲学家', CATEGORY.PHILOSOPHY, 'PHILOSOPHER', false],
  ['天文學家', '天文学家', CATEGORY.SCIENCE, 'ASTRONOMER', false],
  ['數學家', '数学家', CATEGORY.SCIENCE, 'MATHEMATICIAN', false],
  ['醫學家', '医学家', CATEGORY.SCIENCE, 'PHYSICIAN', false],
  ['名醫', '名医', CATEGORY.SCIENCE, 'PHYSICIAN', false],
  ['僧人', '僧人', CATEGORY.RELIGION, 'RELIGIOUS FIGURE', false],
  ['道士', '道士', CATEGORY.RELIGION, 'RELIGIOUS FIGURE', false],
  ['宗教', '宗教人物', CATEGORY.RELIGION, 'RELIGIOUS FIGURE', false],
  ['史學家', '史学家', CATEGORY.OTHER, 'HISTORIAN', false],
  ['詩人', '诗人', CATEGORY.OTHER, 'WRITER', false],
  ['詞人', '词人', CATEGORY.OTHER, 'WRITER', false],
  ['書法家', '书法家', CATEGORY.OTHER, 'CALLIGRAPHER', false],
  ['畫家', '画家', CATEGORY.OTHER, 'PAINTER', false],
  ['戲曲作家', '戏曲作家', CATEGORY.OTHER, 'WRITER', false],
  ['工於文', '文人', CATEGORY.OTHER, 'WRITER', false],
  ['工於古文', '文人', CATEGORY.OTHER, 'WRITER', false],
  ['文人', '文人', CATEGORY.OTHER, 'WRITER', false],
  ['藏書家', '藏书家', CATEGORY.OTHER, 'WRITER', false],
  ['富豪', '富豪', CATEGORY.OTHER, 'BUSINESSPERSON', false],
  ['[財政官員]', '财政官员', CATEGORY.MINISTER, 'POLITICIAN', true],
  ['[為官者：文]', '文官', CATEGORY.MINISTER, 'POLITICIAN', true],
  ['良吏', '良吏', CATEGORY.MINISTER, 'POLITICIAN', true],
  ['循吏', '良吏', CATEGORY.MINISTER, 'POLITICIAN', true],
  ['士人', '士人', CATEGORY.MINISTER, 'POLITICIAN', true],
  ['鄉紳', '乡绅', CATEGORY.MINISTER, 'POLITICIAN', true],
  ['宗子', '宗子', CATEGORY.MINISTER, 'NOBLEMAN', false],
  ['農民', '农民', CATEGORY.OTHER, null, false],
  ['商人', '商人', CATEGORY.OTHER, 'BUSINESSPERSON', false],
];

const STRONG_STATUS = ['[皇帝]', '[皇后]', '[宰相]', '[宰執]', '思想家', '理學家', '武將', '軍事家', '兵法'];
const MID_STATUS = [
  '[為官者', '[財政官員', '[武官', '詩人', '詞人', '書法家', '畫家', '戲曲作家', '工於文', '文人',
  '史學家', '經學家', '哲學家', '天文學家', '數學家', '醫學家', '名醫', '僧人', '道士', '宗教',
  '良吏', '循吏', '士人', '鄉紳', '藏書家', '富豪', '宗子', '精於騎射',
];

// Prominent posts lift an otherwise unlabelled official to SR.
const HIGH_OFFICE = [
  '尚書', '大學士', '節度使', '巡撫', '總督', '布政使', '按察使', '都御史', '侍郎', '將軍', '總兵',
  '提督', '都指揮使', '御史大夫', '丞相', '太尉', '司徒', '司空', '太師', '太傅', '太保', '少師',
  '少傅', '少保', '詹事', '祭酒', '翰林學士', '知制誥', '中書舍人', '樞密使', '參知政事',
  '同中書門下', '軍機大臣', '總理',
];

const MILITARY_OFFICE = [
  '總兵', '將軍', '提督', '都指揮使', '參將', '游擊', '副將', '守備', '千總', '把總', '都司',
  '指揮使', '節度使', '元帥', '都督',
];

// Posts that are placeholders, posthumous honours or demotions rather than a
// readable occupation. The office column is deliberately conservative.
const OFFICE_BAD_SUBSTR = [
  '某', '未詳', '不詳', '待', '無', '別駕', '司馬', '安置', '居住', '編管', '貶', '謫', '丁憂',
  '致仕', '落職', '罷', '責授', '降', '監當', '添差', '待闕', '宮觀', '祠祿', '節度副使',
];

const CATEGORY_TITLES = {
  [CATEGORY.SCIENCE]: '学者',
  [CATEGORY.PHILOSOPHY]: '学者',
  [CATEGORY.RULER]: '君主',
  [CATEGORY.GENERAL]: '将领',
  [CATEGORY.MINISTER]: '官员',
  [CATEGORY.RELIGION]: '宗教人物',
  [CATEGORY.OTHER]: '文人',
};

const convert = Converter({ from: 't', to: 'cn' });

function simplify(text) {
  return text === null || text === undefined ? '' : convert(String(text).trim());
}

// Convert proper nouns one character at a time: the phrase dictionary can
// misread names (for example 沈思孝 -> 沉思孝) when it lacks that name.
function simplifyWord(text) {
  if (text === null || text === undefined) return '';
  return Array.from(String(text).trim())
    .map((character) => convert(character))
    .join('');
}

function isHan(text) {
  return Array.from(text).every(isHanCharacter);
}

function readExistingNames() {
  const names = new Set();
  for (const filename of ['history.jsonl', 'extras.jsonl']) {
    for (const row of readJsonLines(join(projectRoot, 'data-src', filename))) {
      if (Array.isArray(row) && row.length > 1) names.add(simplifyWord(row[1]));
    }
  }
  return names;
}

function cleanOffice(office) {
  if (!office) return null;
  let text = String(office).trim();
  if (!text || OFFICE_BAD_SUBSTR.some((bad) => text.includes(bad))) return null;
  // "X、Y、Z" is a list of concurrent posts; the first is the main one.
  text = text.split(/[、，,]/)[0].trim();
  if (!text || Array.from(text).length > 18) return null;
  return text;
}

function pickOffice(offices) {
  const cleaned = [];
  for (const [sequence, office] of offices) {
    const title = cleanOffice(office);
    if (title) cleaned.push([sequence, title]);
  }
  if (!cleaned.length) return null;
  cleaned.sort((left, right) => right[0] - left[0]);
  return cleaned[0][1];
}

function readableTitle(title, category) {
  const text = (title || '').trim();
  if (
    !text ||
    Array.from(text).length > 8 ||
    /[()（）[\]【】·,，、;；:：]/.test(text) ||
    !isHan(text)
  ) {
    return CATEGORY_TITLES[category] ?? '人物';
  }
  if (Array.from(text).length === 3 && '县州府路军'.includes(text[0]) && ['知县', '知州', '知府', '知军'].includes(text.slice(1))) {
    return text.slice(1);
  }
  return text;
}

function classify(statuses, officeTitle) {
  const joined = statuses.join(' ');
  for (const [keyword, title, category, occupation, preferOffice] of STATUS_RULES) {
    if (joined.includes(keyword)) {
      if (preferOffice && officeTitle) return [officeTitle, category, occupation];
      return [title, category, occupation];
    }
  }
  if (officeTitle) {
    const category = MILITARY_OFFICE.some((word) => officeTitle.includes(word))
      ? CATEGORY.GENERAL
      : CATEGORY.MINISTER;
    return [officeTitle, category, category === CATEGORY.GENERAL ? 'MILITARY PERSONNEL' : 'POLITICIAN'];
  }
  return ['人物', CATEGORY.OTHER, null];
}

function meritOf(statuses, officeTitle) {
  const joined = statuses.join(' ');
  if (STRONG_STATUS.some((keyword) => joined.includes(keyword))) return 3;
  if (MID_STATUS.some((keyword) => joined.includes(keyword))) return 2;
  if (officeTitle && HIGH_OFFICE.some((word) => officeTitle.includes(word))) return 2;
  return 1;
}

function monthsOf(year, monthValue, dayValue) {
  const monthNumber = monthValue === null || monthValue === '' ? null : Number(monthValue);
  const month = monthNumber !== null && monthNumber >= 1 && monthNumber <= 12 ? monthNumber : null;
  const dayNumber = dayValue === null || dayValue === '' ? 0 : Number(dayValue);
  const day = dayNumber >= 1 && dayNumber <= 31 ? dayNumber : 0;
  return [Number(year) * 12 + (month ? month - 1 : 6), month || 0, day];
}

function build(args) {
  const dbPath = args.db ?? DEFAULT_DB;
  const outPath = args.out ?? DEFAULT_OUT;
  const metaPath = args.meta ?? DEFAULT_META;
  if (!existsSync(dbPath)) throw new Error(`CBDB database not found: ${dbPath}`);

  const existing = readExistingNames();
  console.log(`existing historical names: ${existing.size}`);

  const db = new DatabaseSync(dbPath, { readOnly: true });
  const officeHolders = new Set(
    db.prepare('SELECT DISTINCT c_personid FROM ZZZ_POSTED_TO_OFFICE_DATA').all().map((row) => row.c_personid),
  );
  console.log(`people with an office record: ${officeHolders.size}`);

  let candidates = db
    .prepare(
      `SELECT c_personid, c_name, c_name_chn, c_birthyear, c_deathyear,
              c_by_month, c_dy_month, c_by_day, c_dy_day, c_female,
              c_index_addr_chn
         FROM ZZZ_BIOG_MAIN
        WHERE c_birthyear IS NOT NULL
          AND c_deathyear IS NOT NULL
          AND c_deathyear > c_birthyear
          AND c_deathyear <= 1912
          AND c_deathyear - c_birthyear BETWEEN 14 AND 105
          AND length(trim(coalesce(c_name_chn, ''))) BETWEEN 2 AND 6
          AND c_name_chn NOT LIKE '%(%'
          AND c_name_chn NOT LIKE '%（%'
          AND c_name_chn NOT LIKE '%某%'
          AND c_index_addr_chn IS NOT NULL
          AND length(trim(c_index_addr_chn)) > 0`,
    )
    .all()
    .filter((row) => officeHolders.has(row.c_personid));
  console.log(`candidates with office, dates and hometown: ${candidates.length}`);
  const candidateCount = candidates.length;
  if (args.limit) candidates = candidates.slice(0, args.limit);

  const ids = candidates.map((row) => row.c_personid);
  db.exec('CREATE TEMP TABLE cbdb_ids (id INTEGER PRIMARY KEY)');
  const insert = db.prepare('INSERT INTO cbdb_ids (id) VALUES (?)');
  db.exec('BEGIN');
  try {
    for (const id of ids) insert.run(id);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  const statuses = new Map();
  for (const row of db
    .prepare(
      `SELECT s.c_personid, s.c_status_desc_chn, s.c_status_desc
         FROM ZZZ_STATUS_DATA s
         JOIN cbdb_ids i ON i.id = s.c_personid`,
    )
    .all()) {
    const text = String(row.c_status_desc_chn || row.c_status_desc || '').trim();
    if (text) {
      if (!statuses.has(row.c_personid)) statuses.set(row.c_personid, []);
      statuses.get(row.c_personid).push(text);
    }
  }

  const offices = new Map();
  for (const row of db
    .prepare(
      `SELECT o.c_personid, o.c_office_chn, o.c_sequence
         FROM ZZZ_POSTED_TO_OFFICE_DATA o
         JOIN cbdb_ids i ON i.id = o.c_personid
        WHERE o.c_office_chn IS NOT NULL
          AND trim(o.c_office_chn) <> ''`,
    )
    .all()) {
    if (!offices.has(row.c_personid)) offices.set(row.c_personid, []);
    offices.get(row.c_personid).push([row.c_sequence ?? -1, row.c_office_chn]);
  }
  db.close();

  const rows = [];
  const seenExact = new Set();
  let skippedName = 0;
  let skippedDuplicate = 0;
  let skippedDate = 0;
  const meritCounts = { 1: 0, 2: 0, 3: 0 };
  const categoryCounts = new Map();

  for (const candidate of candidates) {
    const pid = candidate.c_personid;
    const nameHant = String(candidate.c_name_chn || '').trim();
    const name = simplifyWord(nameHant);
    if (!name || !isHan(name)) {
      skippedName += 1;
      continue;
    }
    if (existing.has(name)) {
      skippedDuplicate += 1;
      continue;
    }

    const [birthMonth, birthDetail, birthDay] = monthsOf(
      candidate.c_birthyear,
      candidate.c_by_month,
      candidate.c_by_day,
    );
    const [deathMonth, deathDetail, deathDay] = monthsOf(
      candidate.c_deathyear,
      candidate.c_dy_month,
      candidate.c_dy_day,
    );
    let life = deathMonth - birthMonth;
    if (deathDay && birthDay && deathDay < birthDay) life -= 1;
    if (life <= 0) {
      skippedDate += 1;
      continue;
    }

    const exact = `${name}\u0000${birthMonth}\u0000${deathMonth}`;
    if (seenExact.has(exact)) {
      skippedDuplicate += 1;
      continue;
    }

    const statusList = statuses.get(pid) ?? [];
    const officeTitleHant = pickOffice(offices.get(pid) ?? []);
    const officeTitle = officeTitleHant ? simplify(officeTitleHant) : null;
    let [title, category, occupation] = classify(statusList, officeTitle);
    title = readableTitle(simplify(title), category);
    const merit = meritOf(statusList, officeTitle);
    const place = simplifyWord(candidate.c_index_addr_chn);
    const romanization = String(candidate.c_name || '').trim() || null;
    const female = candidate.c_female ? 1 : 0;

    rows.push([
      CBDB_ID_BASE + pid,
      name,
      category,
      title,
      birthMonth,
      birthDetail,
      birthDay,
      deathMonth,
      deathDetail,
      place,
      '东亚',
      'CN',
      female,
      0,
      null,
      [],
      romanization,
      null,
      null,
      deathDay || null,
      nameHant,
      merit,
      occupation,
    ]);
    seenExact.add(exact);
    meritCounts[merit] += 1;
    categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
  }

  rows.sort((left, right) => left[0] - right[0]);

  const activeIds = new Set(
    readJsonLines(join(projectRoot, 'data-src', 'history.jsonl'))
      .filter((row) => Array.isArray(row) && row.length)
      .map((row) => Number(row[0])),
  );
  const constantsText = readFileSync(join(projectRoot, 'src', 'game', 'constants.js'), 'utf8');
  for (const match of constantsText.matchAll(/=\s*([\d_]+)\s*;/g)) {
    activeIds.add(Number(match[1].replace(/_/g, '')));
  }
  const historyMeta = JSON.parse(readFileSync(join(projectRoot, 'data-src', 'history.meta.json'), 'utf8'));
  const retiredIds = new Set((historyMeta.retiredIds ?? []).map((value) => Number(value)));
  const collisions = rows.filter((row) => activeIds.has(row[0]) || retiredIds.has(row[0])).map((row) => row[0]);
  if (collisions.length) throw new Error(`id collision with existing historical/retired ids: ${collisions.slice(0, 5).join(', ')}`);

  console.log(`emitted rows: ${rows.length}`);
  console.log(`skipped: name=${skippedName} duplicate=${skippedDuplicate} date=${skippedDate}`);
  console.log(`merit 1/2/3: ${meritCounts[1]}/${meritCounts[2]}/${meritCounts[3]}`);
  console.log(`categories: ${[...categoryCounts.entries()].sort((a, b) => a[0] - b[0]).map(([key, value]) => `${key}:${value}`).join(', ')}`);

  const centuryCounts = new Map();
  const regionCounts = new Map();
  const countryCounts = new Map();
  const bump = (counts, key) => counts.set(key, (counts.get(key) || 0) + 1);
  for (const row of rows) {
    bump(centuryCounts, Math.floor(Math.floor(row[7] / 12) / 100) * 100);
    bump(regionCounts, row[10]);
    bump(countryCounts, row[11]);
  }
  const sortedCounts = (counts, numeric = false) => Object.fromEntries(
    [...counts.entries()].sort((left, right) => (numeric ? left[0] - right[0] : compareText(String(left[0]), String(right[0])))),
  );
  const meta = {
    format: 'cbdb-jsonl-v1',
    version: 1,
    source: 'China Biographical Database Project (CBDB), Harvard University',
    license: 'CC BY-NC-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    idBase: CBDB_ID_BASE,
    idNote: 'Game ids are CBDB_ID_BASE + c_personid; the block stays below the retired ids at 90,189,788,103.',
    selection: {
      deathYearMax: 1912,
      age: [14, 105],
      requiresOfficeRecord: true,
      completeBirthDeath: true,
      hometown: true,
      hanNameLength: [2, 6],
      skipExistingNames: true,
      existingNameSources: ['history.jsonl', 'extras.jsonl'],
      dedupe: 'name + birth month + death month',
      merit: 'status keywords and office: 3 = emperor, chancellor, general or major thinker; 2 = notable office or mid-tier status; 1 = everyone else',
    },
    input: {
      file: basename(dbPath),
      bytes: statSync(dbPath).size,
      officeHolders: officeHolders.size,
      candidates: candidateCount,
    },
    rowCount: rows.length,
    merits: sortedCounts(new Map(Object.entries(meritCounts).map(([key, value]) => [Number(key), value])), true),
    regions: sortedCounts(regionCounts),
    countries: sortedCounts(countryCounts),
    categories: sortedCounts(categoryCounts, true),
    centuries: sortedCounts(centuryCounts, true),
    skipped: { name: skippedName, duplicate: skippedDuplicate, date: skippedDate },
  };

  if (args.dryRun) {
    console.log('dry run, nothing written');
    return;
  }

  writeJsonLines(outPath, rows);
  writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`);
  const size = statSync(outPath).size;
  console.log(`wrote ${outPath} (${(size / 1024 / 1024).toFixed(2)} MiB)`);
  console.log(`wrote ${metaPath}`);
}

try {
  build(
    parseArgs(process.argv.slice(2), {
      booleans: ['dryRun'],
      numbers: ['limit'],
    }),
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
