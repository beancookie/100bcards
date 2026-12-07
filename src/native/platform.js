/* Web-safe helpers around the Capacitor bridge.
 *
 * window.__100bNative is installed by src/native/bridge.js only inside the
 * Android/iOS app. Everything here degrades to the browser behaviour the game
 * already used, so the same bundle keeps working on the open web.
 */
const bridge = () => (typeof window === 'undefined' ? null : window.__100bNative ?? null);

export const nativePlatform = () => bridge()?.platform ?? 'web';
export const isNativeApp = () => !!bridge();

export async function shareImageNative(canvas, filename = 'card.png') {
  const api = bridge();
  if (!api) return false;
  try {
    await api.shareImage(canvas.toDataURL('image/png'), filename);
    return true;
  } catch {
    return false;
  }
}

export async function shareTextFileNative(text, filename) {
  const api = bridge();
  if (!api) return false;
  try {
    await api.shareTextFile(text, filename);
    return true;
  } catch {
    return false;
  }
}

export async function copyTextNative(text) {
  const api = bridge();
  if (!api) return false;
  try {
    await api.copyText(text);
    return true;
  } catch {
    return false;
  }
}

export function impactNative(style = 'light') {
  bridge()?.impact(style);
}
