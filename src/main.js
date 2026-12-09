/* The Android/iOS bundle runs the Capacitor bridge before the game module reads
 * its save, so a restored native mirror is visible to localStorage. The web
 * build never loads the bridge and boots exactly as before. */
(async () => {
  try {
    if (window.Capacitor?.isNativePlatform?.()) {
      const { bootNative } = await import('./native/bridge.js');
      await bootNative();
    }
  } catch (error) {
    console.warn('Native bridge could not start', error);
  }
  // Ask the browser to keep localStorage when storage pressure rises.
  try {
    await navigator.storage?.persist?.();
  } catch {}
  try {
    const { initCatalog } = await import('./data/catalog.js');
    await initCatalog();
  } catch (error) {
    console.error('Card data could not be loaded', error);
    throw error;
  }
  await import('./game.js');
  const { initDialogGestures } = await import('./game/dialog-gestures.js');
  initDialogGestures();
})();
