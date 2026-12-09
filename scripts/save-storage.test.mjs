import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSaveStorage } from '../src/game/save-storage.js';
import { SAVE_PREFIX } from '../src/game/save-codec.js';

class MemoryStorage {
  constructor(limit = Infinity) {
    this.map = new Map();
    this.limit = limit;
  }
  get length() { return this.map.size; }
  key(index) { return [...this.map.keys()][index] ?? null; }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) {
    value = String(value);
    let total = 0;
    for (const [other, text] of this.map) if (other !== key) total += other.length + text.length;
    if (total + key.length + value.length > this.limit) {
      const error = new Error('QuotaExceededError');
      error.name = 'QuotaExceededError';
      throw error;
    }
    this.map.set(key, value);
  }
  removeItem(key) { this.map.delete(key); }
  clear() { this.map.clear(); }
}

const KEY = 'human-archive-pixel-2';
const normalize = raw => raw;
const fresh = () => ({ keys: [] });

function setup(limit) {
  const storage = new MemoryStorage(limit);
  globalThis.localStorage = storage;
  return storage;
}

test('writes the compact format and keeps one backup', () => {
  const storage = setup();
  const store = createSaveStorage(KEY, normalize, fresh);

  assert.deepEqual(store.load().keys, []);
  store.write({ keys: ['1:2'], draws: 1 });
  assert.ok(storage.getItem(KEY).startsWith(SAVE_PREFIX));
  assert.equal(storage.getItem(KEY + '-backup'), null);

  store.write({ keys: ['1:2', '3:4'], draws: 2 });
  assert.ok(storage.getItem(KEY + '-backup').startsWith(SAVE_PREFIX));
  assert.deepEqual(store.load().keys, ['1:2', '3:4']);
});

test('skips writes that do not change the save', () => {
  const storage = setup();
  const store = createSaveStorage(KEY, normalize, fresh);
  store.write({ keys: ['1:2'], draws: 1 });
  const before = storage.getItem(KEY);
  store.write({ keys: ['1:2'], draws: 1 });
  assert.equal(storage.getItem(KEY), before);
});

test('recovers a broken primary and reclaims the quarantined copy', () => {
  const storage = setup();
  const seeded = createSaveStorage(KEY, normalize, fresh);
  seeded.write({ keys: ['1:2'], draws: 1 });
  seeded.write({ keys: ['1:2', '3:4'], draws: 2 });
  storage.setItem(KEY, 'broken');

  const store = createSaveStorage(KEY, normalize, fresh);
  assert.deepEqual(store.load().keys, ['1:2']);
  assert.equal(storage.getItem(KEY + '-damaged'), 'broken');

  store.write(store.load());
  assert.equal(storage.getItem(KEY + '-damaged'), null);
  assert.ok(storage.getItem(KEY).startsWith(SAVE_PREFIX));
});

test('migrates a legacy save on the first write', () => {
  const storage = setup();
  storage.setItem(KEY, '{"keys":["9:9"],"draws":1}');
  const store = createSaveStorage(KEY, normalize, fresh);
  const save = store.load();
  assert.deepEqual(save.keys, ['9:9']);
  store.write(save);
  assert.ok(storage.getItem(KEY).startsWith(SAVE_PREFIX));
});

test('frees the damaged copy when the quota is tight', () => {
  const damagedKey = KEY + '-damaged';
  const damaged = 'x'.repeat(80);
  // Enough room for the damaged copy alone, but not for it plus a fresh save.
  const limited = new MemoryStorage(damagedKey.length + damaged.length + 10);
  limited.setItem(damagedKey, damaged);
  globalThis.localStorage = limited;

  const store = createSaveStorage(KEY, normalize, fresh);
  store.write({ keys: ['1:2', '3:4'], draws: 2 });
  assert.ok(limited.getItem(KEY).startsWith(SAVE_PREFIX));
  assert.equal(limited.getItem(damagedKey), null);
});
