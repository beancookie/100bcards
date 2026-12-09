/* Reader for the committed card binary (src/data/cards.bin).
 *
 * The format is a small custom binary rather than JSON so the game can ship
 * 14k rows without parsing a multi-megabyte ES module at startup. Only the
 * curated rows are decoded eagerly; CBDB rows are decoded when first touched.
 *
 * Layout (all integers little-endian):
 *   header        32 bytes  magic/version/counts/section count/CRC
 *   directory     16 bytes × sectionCount  { id, offset, length, count }
 *   sections      STR0 DICT CARD TALT HANT IDIX TIER WTIR CXPR WXPR FAME RETR DOC0
 *                 (WTIR from version 2, CXPR/WXPR from version 3)
 *
 * CARD records are 64 bytes; see pack-cards.mjs for the writer used to build
 * the file. This module is intentionally dependency-free and runs in both the
 * browser and Node (scripts/check-cards.mjs).
 *
 * CXPR and WXPR hold optional per-source profiles. They are separate on
 * purpose: each source keeps its own fields and neither is merged into a
 * shared record. Both are indexed by position inside their source block
 * (CBDB rows start at worldCount, Wikipedia rows at worldCount + cbdbCount).
 */

const MAGIC = 0x31434231; // "1BC1" as a little-endian u32
const VERSION_MIN = 1;
const VERSION_MAX = 3;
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

function sectionId(view, offset) {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

export function openPack(source) {
  const bytes = source instanceof Uint8Array ? source : new Uint8Array(source);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < HEADER_SIZE) throw new Error('cards.bin: truncated header');
  if (view.getUint32(0, true) !== MAGIC) throw new Error('cards.bin: bad magic');
  const version = view.getUint16(4, true);
  if (version < VERSION_MIN || version > VERSION_MAX) throw new Error(`cards.bin: unsupported version ${version}`);
  const flags = view.getUint16(6, true);
  const total = view.getUint32(8, true);
  const world = view.getUint32(12, true);
  const cbdb = view.getUint32(16, true);
  const wiki = version >= 2 ? view.getUint32(28, true) : 0;
  const sectionCount = view.getUint16(20, true);
  const storedCrc = view.getUint32(24, true);
  const directoryEnd = HEADER_SIZE + sectionCount * DIRECTORY_ENTRY;
  if (directoryEnd > bytes.byteLength) throw new Error('cards.bin: truncated directory');
  const actualCrc = crc32(bytes, directoryEnd, bytes.byteLength);
  if (storedCrc !== actualCrc) throw new Error('cards.bin: CRC mismatch');

  const sections = new Map();
  for (let i = 0; i < sectionCount; i++) {
    const at = HEADER_SIZE + i * DIRECTORY_ENTRY;
    const id = sectionId(view, at);
    const offset = view.getUint32(at + 4, true);
    const length = view.getUint32(at + 8, true);
    const count = view.getUint32(at + 12, true);
    if (offset < directoryEnd || offset + length > bytes.byteLength) {
      throw new Error(`cards.bin: section ${id} out of range`);
    }
    sections.set(id, { offset, length, count });
  }
  const sec = id => {
    const found = sections.get(id);
    if (!found) throw new Error(`cards.bin: missing section ${id}`);
    return found;
  };

  // ---- string pool -------------------------------------------------------
  const strSection = sec('STR0');
  const strCount = view.getUint32(strSection.offset, true);
  const strOffsets = strSection.offset + 4;
  const strBlob = strOffsets + 4 * (strCount + 1);
  if (strBlob > strSection.offset + strSection.length) throw new Error('cards.bin: bad STR0');
  const decoder = new TextDecoder();
  const strCache = new Array(strCount);
  function str(index) {
    if (index === NONE_U32) return null;
    if (index >= strCount) throw new Error(`cards.bin: string ${index} out of range`);
    const cached = strCache[index];
    if (cached !== undefined) return cached;
    const start = view.getUint32(strOffsets + index * 4, true);
    const end = view.getUint32(strOffsets + (index + 1) * 4, true);
    const value = decoder.decode(bytes.subarray(strBlob + start, strBlob + end));
    strCache[index] = value;
    return value;
  }

  // ---- dictionaries ------------------------------------------------------
  const dictSection = sec('DICT');
  const dictEnd = dictSection.offset + dictSection.length;
  let dictAt = dictSection.offset;
  function readIndexTable() {
    if (dictAt + 4 > dictEnd) return new Uint32Array(0);
    const count = view.getUint32(dictAt, true);
    dictAt += 4;
    if (dictAt + count * 4 > dictEnd) throw new Error('cards.bin: bad DICT table');
    const table = new Uint32Array(count);
    for (let i = 0; i < count; i++, dictAt += 4) table[i] = view.getUint32(dictAt, true);
    return table;
  }
  const countryStrings = readIndexTable();
  const regionStrings = readIndexTable();
  const occupationStrings = readIndexTable();
  // Version 3 appends the CBDB dynasty and exam-kind tables. Older readers
  // stop after the first three and never see them.
  const dynastyStrings = version >= 3 ? readIndexTable() : new Uint32Array(0);
  const examStrings = version >= 3 ? readIndexTable() : new Uint32Array(0);

  // ---- fixed records -----------------------------------------------------
  const cardSection = sec('CARD');
  if (cardSection.count !== total || cardSection.length !== total * CARD_SIZE) {
    throw new Error('cards.bin: CARD size does not match header');
  }
  const cardBase = cardSection.offset;
  const rowCache = new Array(total);

  function idAt(seq) {
    if (seq < 0 || seq >= total) throw new Error(`cards.bin: card ${seq} out of range`);
    const at = cardBase + seq * CARD_SIZE;
    return view.getUint32(at + 4, true) * 4294967296 + view.getUint32(at, true);
  }

  const talentSection = sec('TALT');
  const talentBase = talentSection.offset;
  function talentsAt(offset, count) {
    if (offset + count > talentSection.count) throw new Error('cards.bin: TALT out of range');
    const out = new Array(count);
    for (let k = 0; k < count; k++) {
      const at = talentBase + (offset + k) * TALT_SIZE;
      out[k] = [view.getUint16(at, true), view.getUint32(at + 4, true), view.getUint8(at + 2)];
    }
    return out;
  }

  function rowAt(seq) {
    if (seq < 0 || seq >= total) throw new Error(`cards.bin: card ${seq} out of range`);
    const cached = rowCache[seq];
    if (cached !== undefined) return cached;
    const at = cardBase + seq * CARD_SIZE;
    const merit = view.getUint8(at + 11);
    const deathMonth = view.getInt32(at + 16, true);
    const birthDay = view.getUint8(at + 22);
    const deathDay = view.getUint8(at + 23);
    const looks = view.getUint8(at + 24);
    const happy = view.getUint8(at + 25);
    const qid = view.getUint32(at + 40, true);
    const original = view.getUint32(at + 44, true);
    const hant = view.getUint32(at + 48, true);
    const talentOffset = view.getUint32(at + 52, true);
    const talentCount = view.getUint16(at + 62, true);
    const occupation = view.getUint16(at + 60, true);

    const row = new Array(23);
    row[0] = idAt(seq);
    row[1] = str(view.getUint32(at + 28, true));
    row[2] = view.getUint8(at + 9);
    row[3] = str(view.getUint32(at + 32, true));
    row[4] = view.getInt32(at + 12, true);
    row[5] = view.getUint8(at + 20);
    row[6] = birthDay;
    row[7] = deathMonth === NONE_I32 ? null : deathMonth;
    row[8] = view.getUint8(at + 21);
    row[9] = str(view.getUint32(at + 36, true));
    row[10] = str(regionStrings[view.getUint16(at + 58, true)]);
    row[11] = str(countryStrings[view.getUint16(at + 56, true)]);
    row[12] = view.getUint8(at + 10);
    row[13] = 0;
    row[14] = qid === NONE_U32 ? null : str(qid);
    row[15] = talentCount ? talentsAt(talentOffset, talentCount) : [];
    row[16] = original === NONE_U32 ? null : str(original);
    row[17] = looks === NONE_U8 ? null : looks;
    row[18] = happy === NONE_U8 ? null : happy;
    row[19] = deathDay === NONE_U8 ? null : deathDay;
    row[20] = hant === NONE_U32 ? null : str(hant);
    // A missing merit leaves index 21 absent, matching the original rows.
    if (merit > 0) row[21] = merit;
    row[22] = occupation === NONE_U16 ? null : str(occupationStrings[occupation]);
    rowCache[seq] = row;
    return row;
  }

  // ---- id index ----------------------------------------------------------
  const idSection = sec('IDIX');
  const idCount = view.getUint32(idSection.offset, true);
  const idBase = idSection.offset + 4;
  function idSeq(id) {
    const hi = Math.floor(id / 4294967296);
    const lo = id - hi * 4294967296;
    let next = 0;
    let last = idCount - 1;
    while (next <= last) {
      const mid = (next + last) >> 1;
      const at = idBase + mid * 12;
      const midHi = view.getUint32(at + 4, true);
      const midLo = view.getUint32(at, true);
      if (midHi === hi && midLo === lo) return view.getUint32(at + 8, true);
      if (midHi < hi || (midHi === hi && midLo < lo)) next = mid + 1;
      else last = mid - 1;
    }
    return -1;
  }

  // ---- CBDB tier ranges --------------------------------------------------
  const tierSection = sec('TIER');
  const tierCount = view.getUint32(tierSection.offset, true);
  const tierBase = tierSection.offset + 4;
  function cbdbTierRange(tier) {
    if (tier < 0 || tier >= tierCount) return null;
    const at = tierBase + tier * 8;
    return [view.getUint32(at, true), view.getUint32(at + 4, true)];
  }

  // ---- Wikipedia tier ranges (v2) ---------------------------------------
  const wikiTierSection = sections.get('WTIR');
  const wikiTierCount = wikiTierSection ? view.getUint32(wikiTierSection.offset, true) : 0;
  const wikiTierBase = wikiTierSection ? wikiTierSection.offset + 4 : 0;
  function wikiTierRange(tier) {
    if (!wikiTierCount || tier < 0 || tier >= wikiTierCount) return null;
    const at = wikiTierBase + tier * 8;
    return [view.getUint32(at, true), view.getUint32(at + 4, true)];
  }

  // ---- per-source profiles (v3) -----------------------------------------
  // CBDB and Wikipedia keep separate records; callers decide how to present
  // them and there is no merged view in this module.
  const cbdbProfileSection = sections.get('CXPR');
  if (cbdbProfileSection && cbdbProfileSection.length !== cbdb * CBDB_PROFILE_SIZE) {
    throw new Error('cards.bin: CXPR size does not match the CBDB block');
  }
  const wikiProfileSection = sections.get('WXPR');
  if (wikiProfileSection && wikiProfileSection.length !== wiki * WIKI_PROFILE_SIZE) {
    throw new Error('cards.bin: WXPR size does not match the Wikipedia block');
  }
  const wikiStart = world + cbdb;

  function cbdbProfile(seq) {
    if (!cbdbProfileSection || seq < world || seq >= wikiStart) return null;
    const at = cbdbProfileSection.offset + (seq - world) * CBDB_PROFILE_SIZE;
    const dynasty = view.getUint16(at, true);
    const examKind = view.getUint16(at + 2, true);
    const examYear = view.getUint16(at + 4, true);
    const age = view.getUint8(at + 6);
    const rank = str(view.getUint32(at + 8, true));
    const zi = str(view.getUint32(at + 12, true));
    const hao = str(view.getUint32(at + 16, true));
    const shi = str(view.getUint32(at + 20, true));
    const note = str(view.getUint32(at + 24, true));
    const lat = view.getInt32(at + 28, true);
    const lon = view.getInt32(at + 32, true);
    const ctext = view.getUint32(at + 36, true);
    const ihp = view.getUint32(at + 40, true);
    const links = [];
    if (ctext !== NONE_U32) {
      links.push({ kind: 'ctext', url: `https://ctext.org/datawiki.pl?if=en&res=${ctext}` });
    }
    if (ihp !== NONE_U32) {
      links.push({ kind: 'ihp', url: `http://archive.ihp.sinica.edu.tw/ttscgi/ttsquery?0:0:mctauac:NO%3DNO${ihp}` });
    }
    return {
      dynasty: dynasty === NONE_U16 || dynasty >= dynastyStrings.length ? null : str(dynastyStrings[dynasty]),
      exam: examKind === NONE_U16 || examKind >= examStrings.length
        ? null
        : { kind: str(examStrings[examKind]), year: examYear || null, rank: rank || null },
      zi: zi || null,
      hao: hao || null,
      shi: shi || null,
      note: note || null,
      age: age || null,
      coords: lat === NONE_I32 ? null : [lat / 100000, lon / 100000],
      ctext: ctext === NONE_U32 ? null : ctext,
      ihp: ihp === NONE_U32 ? null : ihp,
      links,
    };
  }

  function wikiProfile(seq) {
    if (!wikiProfileSection || seq < wikiStart || seq >= wikiStart + wiki) return null;
    const at = wikiProfileSection.offset + (seq - wikiStart) * WIKI_PROFILE_SIZE;
    const pageid = view.getUint32(at, true);
    return {
      pageid: pageid || null,
      birthName: str(view.getUint32(at + 4, true)) || null,
      nativeName: str(view.getUint32(at + 8, true)) || null,
      description: str(view.getUint32(at + 12, true)) || null,
      links: pageid ? [{ kind: 'wikipedia', url: `https://en.wikipedia.org/?curid=${pageid}` }] : [],
    };
  }

  // ---- id lists ----------------------------------------------------------
  function readIds(id) {
    const section = sec(id);
    const count = view.getUint32(section.offset, true);
    const out = new Array(count);
    for (let i = 0; i < count; i++) {
      const at = section.offset + 4 + i * 8;
      out[i] = view.getUint32(at + 4, true) * 4294967296 + view.getUint32(at, true);
    }
    return out;
  }

  // ---- documents ---------------------------------------------------------
  const docSection = sec('DOC0');
  let docValue = null;
  function doc() {
    if (!docValue) {
      const length = view.getUint32(docSection.offset, true);
      const text = decoder.decode(bytes.subarray(docSection.offset + 4, docSection.offset + 4 + length));
      docValue = JSON.parse(text);
    }
    return docValue;
  }

  // ---- traditional-name lookup ------------------------------------------
  const hantSection = sec('HANT');
  const hantCount = view.getUint32(hantSection.offset, true);
  const hantBase = hantSection.offset + 4;
  let hantMap = null;
  let hantNames = null;
  function ensureHant() {
    if (hantMap) return;
    hantMap = new Map();
    hantNames = new Set();
    for (let i = 0; i < hantCount; i++) {
      const at = hantBase + i * 8;
      const simplified = str(view.getUint32(at, true));
      const traditional = str(view.getUint32(at + 4, true));
      hantMap.set(simplified, traditional);
      hantNames.add(traditional);
    }
  }

  return {
    meta: { version, flags, total, world, cbdb, wiki, sectionCount },
    total,
    worldCount: world,
    cbdbCount: cbdb,
    wikiCount: wiki,
    idAt,
    idSeq,
    hasId: id => idSeq(id) >= 0,
    rowAt,
    rowOf: id => {
      const seq = idSeq(id);
      return seq < 0 ? undefined : rowAt(seq);
    },
    worldRows: () => Array.from({ length: world }, (_, seq) => rowAt(seq)),
    cbdbTierRange,
    cbdbTierCount: tier => {
      const range = cbdbTierRange(tier);
      return range ? range[1] : 0;
    },
    cbdbRowAt: (tier, index) => {
      const range = cbdbTierRange(tier);
      if (!range || index < 0 || index >= range[1]) return undefined;
      return rowAt(range[0] + index);
    },
    wikiTierRange,
    wikiTierCount: tier => {
      const range = wikiTierRange(tier);
      return range ? range[1] : 0;
    },
    wikiRowAt: (tier, index) => {
      const range = wikiTierRange(tier);
      if (!range || index < 0 || index >= range[1]) return undefined;
      return rowAt(range[0] + index);
    },
    cbdbProfile,
    cbdbProfileById: id => {
      const seq = idSeq(id);
      return seq < 0 ? null : cbdbProfile(seq);
    },
    wikiProfile,
    wikiProfileById: id => {
      const seq = idSeq(id);
      return seq < 0 ? null : wikiProfile(seq);
    },
    hasCbdbProfiles: () => !!cbdbProfileSection,
    hasWikiProfiles: () => !!wikiProfileSection,
    sections: () => [...sections].map(([id, section]) => ({ id, ...section })),
    fameOrder: () => readIds('FAME'),
    retired: () => readIds('RETR'),
    doc,
    hantOf: name => {
      ensureHant();
      return hantMap.get(name);
    },
    isHantName: name => {
      ensureHant();
      return hantNames.has(name);
    },
  };
}
