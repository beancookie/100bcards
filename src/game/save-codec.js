/* Compact save encoding.
 *
 * `keys` is by far the largest part of a save: every collected card is an
 * `id:age` string. The v2 envelope keeps the rest of the save as the same JSON
 * object and packs `keys` into four 15-bit characters per card:
 *
 *   value = id * 2048 + age        // id * 2048 must stay a safe integer
 *   4 x base-32768 digits, little-endian
 *
 * 15-bit digits map to U+4E00.. (BMP, no surrogates, no control characters), so
 * localStorage stores exactly one code unit per digit. Order is preserved
 * because the collection view lists cards newest-first from this array.
 *
 *   100B1S2.<crc32>.<json body with a packed keys string>
 *
 * A save that cannot be packed (an id outside the safe range) falls back to the
 * legacy plain-JSON form so no progress is ever lost.
 */
export const SAVE_PREFIX = '100B1S2.';

const DIGIT_BASE = 0x4e00;
const RADIX = 32768;
const RADIX2 = RADIX * RADIX;
const RADIX3 = RADIX2 * RADIX;
const RADIX4 = RADIX3 * RADIX;
const AGE_SCALE = 2048;
const DIGITS_PER_KEY = 4;
const CHUNK = 8192;

const packCache = new WeakMap();

/* Each key carries an id and an age. The combined value stays below 2^49 for
 * the current data and below 2^60 for the four-digit envelope. */
function keyValue(key) {
  const at = key.indexOf(':');
  if (at < 1) throw Error('Invalid save key');
  const id = Number(key.slice(0, at));
  const age = Number(key.slice(at + 1));
  const value = id * AGE_SCALE + age;
  if (!Number.isSafeInteger(value) || value < 0 || value >= RADIX4) {
    throw Error('Save key out of range');
  }
  return value;
}

function encodeKeys(keys, from) {
  const count = keys.length;
  const units = new Uint16Array((count - from) * DIGITS_PER_KEY);
  let at = 0;
  for (let i = from; i < count; i += 1) {
    const value = keyValue(keys[i]);
    units[at++] = DIGIT_BASE + (value % RADIX);
    let rest = Math.floor(value / RADIX);
    units[at++] = DIGIT_BASE + (rest % RADIX);
    rest = Math.floor(rest / RADIX);
    units[at++] = DIGIT_BASE + (rest % RADIX);
    rest = Math.floor(rest / RADIX);
    units[at++] = DIGIT_BASE + (rest % RADIX);
  }
  let text = '';
  for (let i = 0; i < units.length; i += CHUNK) {
    text += String.fromCharCode.apply(null, units.subarray(i, i + CHUNK));
  }
  return text;
}

/* Collection keys are append-only while the game runs, so a routine save only
 * encodes the new tail and reuses the packed prefix. A truncated or replaced
 * array is detected and repacked from scratch. */
export function packKeys(keys) {
  if (!Array.isArray(keys)) throw Error('Invalid save keys');
  const count = keys.length;
  let cache = packCache.get(keys);
  const stale = Boolean(cache) && (
    count < cache.length ||
    (cache.length > 0 && keys[cache.length - 1] !== cache.last)
  );
  if (!cache || stale) {
    const text = encodeKeys(keys, 0);
    packCache.set(keys, { length: count, text, last: count ? keys[count - 1] : null });
    return text;
  }
  if (count > cache.length) {
    const tail = encodeKeys(keys, cache.length);
    cache = { length: count, text: cache.text + tail, last: keys[count - 1] };
    packCache.set(keys, cache);
  }
  return cache.text;
}

export function unpackKeys(text) {
  if (typeof text !== 'string' || text.length % DIGITS_PER_KEY !== 0) {
    throw Error('Invalid packed save');
  }
  const keys = new Array(text.length / DIGITS_PER_KEY);
  for (let i = 0, j = 0; i < text.length; i += DIGITS_PER_KEY, j += 1) {
    let value = 0;
    let scale = 1;
    for (let digit = 0; digit < DIGITS_PER_KEY; digit += 1) {
      const unit = text.charCodeAt(i + digit) - DIGIT_BASE;
      if (unit < 0 || unit >= RADIX) throw Error('Invalid packed save');
      value += unit * scale;
      scale *= RADIX;
    }
    if (!Number.isSafeInteger(value)) throw Error('Invalid packed save');
    keys[j] = Math.floor(value / AGE_SCALE) + ':' + (value % AGE_SCALE);
  }
  return keys;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let value = i;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[i] = value >>> 0;
  }
  return table;
})();

export function crc32(text) {
  let crc = 0xffffffff;
  for (let i = 0; i < text.length; i += 1) {
    crc = CRC_TABLE[(crc ^ text.charCodeAt(i)) & 0xff] ^ (crc >>> 8);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

export function encodeSave(save) {
  try {
    const body = JSON.stringify({ ...save, keys: packKeys(save.keys) });
    return SAVE_PREFIX + crc32(body) + '.' + body;
  } catch {
    // A future id outside the packed range must never cost the player progress.
    return JSON.stringify(save);
  }
}

export function decodeSave(text) {
  if (typeof text !== 'string' || !text) throw Error('Invalid save');
  if (!text.startsWith(SAVE_PREFIX)) {
    const raw = JSON.parse(text);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Invalid save');
    return raw;
  }
  const dot = text.indexOf('.', SAVE_PREFIX.length);
  if (dot < 0) throw Error('Invalid save');
  const checksum = text.slice(SAVE_PREFIX.length, dot);
  const body = text.slice(dot + 1);
  if (crc32(body) !== checksum) throw Error('Damaged save');
  const raw = JSON.parse(body);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.keys !== 'string') {
    throw Error('Invalid save');
  }
  raw.keys = unpackKeys(raw.keys);
  return raw;
}
