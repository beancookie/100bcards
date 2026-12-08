/* Small helpers shared by the data build scripts.
 *
 * Kept dependency-free so `node scripts/*.mjs` works without a build step.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// Category indices follow HISTORICAL_CATEGORIES in src/game.js.
export const CATEGORY = Object.freeze({
  SCIENCE: 0,
  PHILOSOPHY: 1,
  RULER: 2,
  GENERAL: 3,
  MINISTER: 4,
  RELIGION: 5,
  OTHER: 6,
});

/* Parse `--name value`, `--name=value` and `--flag` arguments.
 * Kebab-case names become camelCase (`--min-chars` -> `minChars`).
 */
export function parseArgs(argv = process.argv.slice(2), { booleans = [], numbers = [] } = {}) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith('--')) throw new Error(`unknown argument: ${arg}`);
    const [name, inline] = arg.slice(2).split('=');
    const key = name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    if (booleans.includes(key)) {
      args[key] = inline === undefined ? true : inline !== 'false';
      continue;
    }
    const value = inline ?? argv[++index];
    if (value === undefined) throw new Error(`missing value for --${name}`);
    if (numbers.includes(key)) {
      const number = Number(value);
      if (!Number.isFinite(number)) throw new Error(`invalid number for --${name}: ${value}`);
      args[key] = number;
    } else {
      args[key] = value;
    }
  }
  return args;
}

export function readJson(path, fallback = null) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback;
}

export function readJsonLines(path) {
  if (!existsSync(path)) return [];
  const rows = [];
  for (const [index, line] of readFileSync(path, 'utf8').split('\n').entries()) {
    if (!line.trim()) continue;
    try {
      rows.push(JSON.parse(line));
    } catch (error) {
      throw new Error(`${path}:${index + 1}: ${error.message}`);
    }
  }
  return rows;
}

export function writeJsonLines(path, rows) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, rows.map((row) => `${JSON.stringify(row)}\n`).join(''));
}

// Python's round() breaks ties to even; keep the same thresholds in Node.
export function pythonRound(value) {
  const floor = Math.floor(value);
  const difference = value - floor;
  if (difference > 0.5) return floor + 1;
  if (difference < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

export function isHanCharacter(character) {
  const code = character.codePointAt(0);
  return (
    (code >= 0x3400 && code <= 0x4dbf) || // CJK Unified Ideographs Extension A
    (code >= 0x4e00 && code <= 0x9fff) || // CJK Unified Ideographs
    (code >= 0xf900 && code <= 0xfaff) || // CJK Compatibility Ideographs
    (code >= 0x20000 && code <= 0x2fa1f) || // Extensions B-F and compatibility supplement
    (code >= 0x30000 && code <= 0x323af) // Extensions G-I
  );
}

export function truncate(text, limit) {
  const characters = Array.from(text);
  return characters.length <= limit ? text : characters.slice(0, limit).join('');
}

export function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}
