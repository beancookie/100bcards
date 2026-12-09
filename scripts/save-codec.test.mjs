import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32, decodeSave, encodeSave, packKeys, unpackKeys, SAVE_PREFIX } from '../src/game/save-codec.js';

const sample = count => Array.from({ length: count }, (_, i) => `${200000000000 + i * 1009}:${(i * 37) % 1464}`);

test('round-trips small saves and keeps key order', () => {
  const keys = ['1:0', '12345:100', '200126311849:1463', '99999999999:7'];
  const decoded = decodeSave(encodeSave({ keys, draws: 12, sound: false }));
  assert.deepEqual(decoded.keys, keys);
  assert.equal(decoded.draws, 12);
  assert.equal(decoded.sound, false);
});

test('round-trips an empty collection', () => {
  const decoded = decodeSave(encodeSave({ keys: [], draws: 0 }));
  assert.deepEqual(decoded.keys, []);
});

test('packs a full collection to roughly a fifth of the JSON size', () => {
  const keys = sample(94256);
  const packed = packKeys(keys);
  const legacy = JSON.stringify({ keys }).length;
  assert.ok(legacy / packed.length > 4.5, `ratio ${(legacy / packed.length).toFixed(2)}`);
  assert.deepEqual(unpackKeys(packed), keys);
});

test('appends new keys without repacking the prefix', () => {
  const keys = ['1:2', '3:4'];
  assert.deepEqual(unpackKeys(packKeys(keys)), keys);
  keys.push('5:6');
  assert.deepEqual(unpackKeys(packKeys(keys)), ['1:2', '3:4', '5:6']);
  keys.length = 1;
  assert.deepEqual(unpackKeys(packKeys(keys)), ['1:2']);
});

test('reads legacy JSON saves', () => {
  const raw = decodeSave('{"keys":["1:2"],"draws":5}');
  assert.deepEqual(raw.keys, ['1:2']);
  assert.equal(raw.draws, 5);
});

test('detects a damaged body through the checksum', () => {
  const text = encodeSave({ keys: ['1:2', '3:4'], draws: 1 });
  const dot = text.indexOf('.', SAVE_PREFIX.length);
  const body = text.slice(dot + 1);
  const marker = '"keys":"';
  const at = dot + 1 + body.indexOf(marker) + marker.length;
  const replacement = text[at] === '\u4e00' ? '\u4e01' : '\u4e00';
  const damaged = text.slice(0, at) + replacement + text.slice(at + 1);
  assert.throws(() => decodeSave(damaged), /Damaged save/);
});

test('rejects malformed or unsupported saves', () => {
  assert.throws(() => decodeSave('not a save'));
  const noKeys = '{"draws":1}';
  const malformed = SAVE_PREFIX + crc32(noKeys) + '.' + noKeys;
  assert.throws(() => decodeSave(malformed), /Invalid save/);
  const shortKeys = '{"keys":"abc"}';
  const short = SAVE_PREFIX + crc32(shortKeys) + '.' + shortKeys;
  assert.throws(() => decodeSave(short), /Invalid packed save/);
});

test('falls back to legacy JSON when a key is outside the packed range', () => {
  const text = encodeSave({ keys: ['1000000000000000:0'], draws: 1 });
  assert.ok(text.startsWith('{'), 'expected the legacy JSON fallback');
  assert.deepEqual(decodeSave(text).keys, ['1000000000000000:0']);
});
