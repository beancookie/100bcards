/* Capacitor bridge.
 *
 * This file is bundled by scripts/build-native.mjs into dist-native/ and is
 * only executed inside the Android/iOS WebView. On the open web main.js never
 * imports it, so the browser build keeps using plain localStorage and the
 * native share sheet without any Capacitor code.
 */
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Share } from '@capacitor/share';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Clipboard } from '@capacitor/clipboard';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Keyboard } from '@capacitor/keyboard';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { ScreenOrientation } from '@capacitor/screen-orientation';

const MIRROR_FILE = 'local-storage.json';
const MIRROR_DIR = Directory.Data;
const SAVE_DEBOUNCE = 350;

let flushTimer = 0;
let flushing = null;

const snapshot = () => {
  const entries = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key === null) continue;
    entries[key] = localStorage.getItem(key);
  }
  return entries;
};

async function writeMirror() {
  try {
    await Filesystem.writeFile({
      path: MIRROR_FILE,
      data: JSON.stringify(snapshot()),
      directory: MIRROR_DIR,
      encoding: Encoding.UTF8,
      recursive: true,
    });
  } catch (error) {
    console.warn('Native save mirror failed', error);
  }
}

export function flushNativeStorage() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = 0;
  }
  if (!flushing) {
    flushing = writeMirror().finally(() => {
      flushing = null;
    });
  }
  return flushing;
}

function scheduleFlush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = 0;
    flushNativeStorage();
  }, SAVE_DEBOUNCE);
}

/* Mirror writes so a WebView storage sweep cannot destroy progress. */
function patchStorage() {
  const proto = Storage.prototype;
  const setItem = proto.setItem;
  const removeItem = proto.removeItem;
  const clear = proto.clear;
  proto.setItem = function patchedSetItem(key, value) {
    setItem.call(this, key, value);
    if (this === localStorage) scheduleFlush();
  };
  proto.removeItem = function patchedRemoveItem(key) {
    removeItem.call(this, key);
    if (this === localStorage) scheduleFlush();
  };
  proto.clear = function patchedClear() {
    clear.call(this);
    if (this === localStorage) scheduleFlush();
  };
}

/* Restore the mirrored store before game.js runs. An existing WebView store
 * wins when it holds the same key so an in-place upgrade is never rolled back. */
async function hydrateStorage() {
  try {
    const { data } = await Filesystem.readFile({
      path: MIRROR_FILE,
      directory: MIRROR_DIR,
      encoding: Encoding.UTF8,
    });
    const entries = JSON.parse(data);
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) return;
    for (const [key, value] of Object.entries(entries)) {
      if (typeof value !== 'string') continue;
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }
  } catch (error) {
    // First launch, or an unreadable mirror: the game starts fresh either way.
    if (error?.code !== 'NOT_FOUND' && !/not exist|no such file/i.test(String(error?.message))) {
      console.warn('Native save restore failed', error);
    }
  }
}

async function shareImage(dataUrl, filename) {
  const base64 = String(dataUrl).split(',')[1];
  if (!base64) throw Error('Invalid image');
  const path = `share/${filename}`;
  await Filesystem.writeFile({
    path,
    data: base64,
    directory: Directory.Cache,
    recursive: true,
  });
  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  await Share.share({ files: [uri] });
}

async function shareTextFile(text, filename) {
  const path = `share/${filename}`;
  await Filesystem.writeFile({
    path,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  await Share.share({ files: [uri] });
}

export async function bootNative() {
  if (!Capacitor.isNativePlatform()) return false;
  const platform = Capacitor.getPlatform();

  patchStorage();
  await hydrateStorage();
  window.__100bNative = {
    platform,
    shareImage,
    shareTextFile,
    copyText: text => Clipboard.writeText({ string: text }),
    impact: (style = 'light') =>
      Haptics.impact({
        style: style === 'heavy' ? ImpactStyle.Heavy : style === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light,
      }),
    exitApp: () => App.exitApp(),
  };

  addEventListener('pagehide', flushNativeStorage);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushNativeStorage();
  });
  App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) flushNativeStorage();
  });
  App.addListener('backButton', () => {
    dispatchEvent(new CustomEvent('native-back'));
  });

  try {
    await StatusBar.setStyle({ style: Style.Dark });
  } catch (error) {
    console.warn('Status bar setup skipped', error);
  }
  try {
    await Keyboard.setStyle({ style: 'DARK' });
  } catch {}
  try {
    await ScreenOrientation.lock({ orientation: 'portrait' });
  } catch {}
  try {
    await SplashScreen.hide();
  } catch {}

  return true;
}
