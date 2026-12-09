'use strict';

/* Play 人类群星闪耀时 inside VS Code.
 *
 * The game is the same static ES-module build the web app serves, copied into
 * media/game by scripts/sync-game.mjs. A small inline bridge hydrates the save
 * from extension storage before the game module runs, mirrors every write back
 * to disk, and forwards the native save-image / save-text calls to VS Code's
 * file dialogs. No bundler is involved.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const vscode = require('vscode');

const PLAY_COMMAND = '100bcards.game.play';
const EXPORT_COMMAND = '100bcards.game.exportSave';
const IMPORT_COMMAND = '100bcards.game.importSave';
const PANEL_TITLE = '人类群星闪耀时';
const STORE_FILE = 'local-storage.json';
const MAX_STORE_BYTES = 8 * 1024 * 1024;
const SAVE_DEBOUNCE = 400;

let currentPanel = null;
let writeChain = Promise.resolve();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeEntries(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = {};
  let bytes = 0;
  for (const [key, item] of Object.entries(value)) {
    if (typeof key !== 'string' || typeof item !== 'string') continue;
    if (!key || key.length > 512) continue;
    bytes += key.length + item.length;
    if (bytes > MAX_STORE_BYTES) throw new Error('save data is too large');
    entries[key] = item;
  }
  return entries;
}

function storeUri(context) {
  return vscode.Uri.joinPath(context.globalStorageUri, STORE_FILE);
}

async function readStore(context) {
  try {
    const bytes = await vscode.workspace.fs.readFile(storeUri(context));
    return sanitizeEntries(JSON.parse(Buffer.from(bytes).toString('utf8'))) ?? {};
  } catch {
    return {};
  }
}

function queueStoreWrite(context, entries) {
  const data = Buffer.from(JSON.stringify(entries), 'utf8');
  writeChain = writeChain.catch(() => {}).then(async () => {
    await vscode.workspace.fs.createDirectory(context.globalStorageUri);
    await vscode.workspace.fs.writeFile(storeUri(context), data);
  });
  return writeChain;
}

function safeFilename(value, fallback) {
  const base = path.basename(String(value ?? '') || fallback).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_');
  const name = base.trim() || fallback;
  return name.length > 120 ? name.slice(name.length - 120) : name;
}

function gameRoot(context) {
  return vscode.Uri.joinPath(context.extensionUri, 'media', 'game');
}

function gameHtml(webview, context, entries) {
  const root = gameRoot(context);
  const index = path.join(root.fsPath, 'index.html');
  let html = fs.readFileSync(index, 'utf8');
  const nonce = crypto.randomBytes(16).toString('hex');

  html = html.replace(
    /<meta http-equiv="Content-Security-Policy"[^>]*>\s*/i,
    '',
  );
  html = html.replace(
    '<script type="module" src="./src/main.js"></script>',
    '<!--GAME_BOOT-->',
  );
  if (!html.includes('<!--GAME_BOOT-->')) {
    throw new Error('media/game/index.html: main module script not found; rerun npm run sync');
  }

  html = html.replace(/(href|src)="\.\/([^"]+)"/g, (_match, attribute, relative) => {
    const parts = relative.split('/').filter(Boolean);
    const uri = webview.asWebviewUri(vscode.Uri.joinPath(root, ...parts));
    return `${attribute}="${escapeHtml(uri.toString())}"`;
  });

  const mainUri = webview.asWebviewUri(vscode.Uri.joinPath(root, 'src', 'main.js')).toString();
  const snapshot = JSON.stringify(entries).replace(/</g, '\\u003c');
  const csp = [
    "default-src 'none'",
    `img-src ${webview.cspSource} data: blob:`,
    `media-src ${webview.cspSource} blob:`,
    `font-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `script-src 'nonce-${nonce}' ${webview.cspSource}`,
    `connect-src ${webview.cspSource}`,
  ].join('; ');

  const boot = `<script nonce="${nonce}">${bridgeSource(snapshot, mainUri)}</script>`;
  return html
    .replace('<!--GAME_BOOT-->', boot)
    .replace('</head>', `<meta http-equiv="Content-Security-Policy" content="${csp}">\n</head>`);
}

/* Runs before the game module. Storage is hydrated synchronously so the save is
 * visible on first read, then every write is mirrored to the extension host. */
function bridgeSource(snapshot, mainUri) {
  return `(() => {
  'use strict';
  const vscode = acquireVsCodeApi();
  window.__100bVscode = vscode;
  const pending = new Map();
  let nextId = 0;
  function request(type, payload) {
    const id = String(++nextId);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('extension host timed out'));
      }, 120000);
      pending.set(id, { resolve, timer });
      vscode.postMessage(Object.assign({ type, id }, payload));
    });
  }
  window.addEventListener('message', event => {
    const message = event.data;
    if (!message || typeof message !== 'object' || message.type !== 'reply') return;
    const entry = pending.get(String(message.id));
    if (!entry) return;
    pending.delete(String(message.id));
    clearTimeout(entry.timer);
    entry.resolve(message);
  });

  const storageSet = Storage.prototype.setItem;
  const entries = ${snapshot};
  for (const [key, value] of Object.entries(entries)) {
    try { storageSet.call(localStorage, key, value); } catch {}
  }

  function snapshot() {
    const values = {};
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key !== null) values[key] = localStorage.getItem(key);
    }
    return values;
  }
  let timer = 0;
  const flush = () => {
    if (timer) { clearTimeout(timer); timer = 0; }
    vscode.postMessage({ type: 'save', entries: snapshot() });
  };
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, ${SAVE_DEBOUNCE});
  };
  const proto = Storage.prototype;
  const setItem = proto.setItem;
  const removeItem = proto.removeItem;
  const clear = proto.clear;
  proto.setItem = function (key, value) {
    setItem.call(this, key, value);
    if (this === localStorage) schedule();
  };
  proto.removeItem = function (key) {
    removeItem.call(this, key);
    if (this === localStorage) schedule();
  };
  proto.clear = function () {
    clear.call(this);
    if (this === localStorage) schedule();
  };
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
  });

  window.__100bNative = {
    platform: 'vscode',
    async shareTextFile(text, filename) {
      const reply = await request('saveText', { text: String(text), filename: String(filename || 'save.txt') });
      return !!reply.ok;
    },
    async shareImage(dataUrl, filename) {
      const reply = await request('saveImage', { dataUrl: String(dataUrl), filename: String(filename || 'card.png') });
      return !!reply.ok;
    },
    async copyText(text) {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(String(text));
    },
    impact() {},
    exitApp() { vscode.postMessage({ type: 'close' }); },
  };

  import(${JSON.stringify(mainUri).replace(/</g, '\\u003c')}).catch(error => {
    console.error('game boot failed', error);
  });
})();`;
}

async function savePayload(context, message) {
  if (message.type === 'saveImage') {
    const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(message.dataUrl ?? ''));
    if (!match) throw new Error('invalid image data');
    const bytes = Buffer.from(match[1], 'base64');
    const filename = safeFilename(message.filename, 'card.png').replace(/\.[^.]+$/, '') + '.png';
    const target = await vscode.window.showSaveDialog({
      saveLabel: '保存卡片图片',
      defaultUri: vscode.Uri.file(path.join(os.homedir(), filename)),
      filters: { 'PNG image': ['png'] },
    });
    if (!target) return false;
    await vscode.workspace.fs.writeFile(target, bytes);
    vscode.window.setStatusBarMessage(`已保存 ${path.basename(target.fsPath)}`, 3000);
    return true;
  }
  const text = String(message.text ?? '');
  const filename = safeFilename(message.filename, '100bcards-save.txt');
  const target = await vscode.window.showSaveDialog({
    saveLabel: '保存存档',
    defaultUri: vscode.Uri.file(path.join(os.homedir(), filename)),
    filters: { '存档文件': ['txt', 'json'], 'All files': ['*'] },
  });
  if (!target) return false;
  await vscode.workspace.fs.writeFile(target, Buffer.from(text, 'utf8'));
  vscode.window.setStatusBarMessage(`已保存 ${path.basename(target.fsPath)}`, 3000);
  return true;
}

function errorHtml(message) {
  const style = 'body{font-family:var(--vscode-font-family);color:var(--vscode-foreground);background:var(--vscode-editor-background);padding:24px;line-height:1.6}code{background:var(--vscode-textCodeBlock-background);padding:2px 5px;border-radius:3px}';
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';">
  <style>${style}</style></head><body>
  <h1>游戏资源缺失</h1><p>${escapeHtml(message)}</p>
  <p>在 <code>tools/vscode-game</code> 下运行 <code>npm run sync</code> 后重试。</p></body></html>`;
}

function bindPanel(panel, context) {
  const disposables = [];
  disposables.push(panel.webview.onDidReceiveMessage(async message => {
    if (!message || typeof message.type !== 'string') return;
    try {
      if (message.type === 'save') {
        const entries = sanitizeEntries(message.entries);
        if (entries) await queueStoreWrite(context, entries);
        return;
      }
      if (message.type === 'saveText' || message.type === 'saveImage') {
        let ok = false;
        try {
          ok = await savePayload(context, message);
        } catch (error) {
          vscode.window.setStatusBarMessage(`保存失败：${error instanceof Error ? error.message : String(error)}`, 4000);
        }
        await panel.webview.postMessage({ type: 'reply', id: message.id, ok });
        return;
      }
      if (message.type === 'close') panel.dispose();
    } catch (error) {
      console.error('100bcards-game message failed', error);
    }
  }));
  disposables.push(panel.onDidDispose(() => {
    for (const disposable of disposables.splice(0)) disposable.dispose();
    if (currentPanel === panel) currentPanel = null;
  }));
}

async function openGame(context) {
  if (currentPanel) {
    currentPanel.reveal();
    return;
  }
  const panel = vscode.window.createWebviewPanel(
    '100bcards.game',
    PANEL_TITLE,
    vscode.ViewColumn.One,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')],
    },
  );
  currentPanel = panel;
  bindPanel(panel, context);

  try {
    const entries = await readStore(context);
    panel.webview.html = gameHtml(panel.webview, context, entries);
  } catch (error) {
    panel.webview.html = errorHtml(error instanceof Error ? error.message : String(error));
  }
}

async function exportSave(context) {
  const entries = await readStore(context);
  const stamp = new Date().toISOString().slice(0, 10);
  const target = await vscode.window.showSaveDialog({
    saveLabel: '导出存档',
    defaultUri: vscode.Uri.file(path.join(os.homedir(), `100bcards-storage-${stamp}.json`)),
    filters: { 'JSON': ['json'], 'All files': ['*'] },
  });
  if (!target) return;
  await vscode.workspace.fs.writeFile(target, Buffer.from(JSON.stringify(entries, null, 2), 'utf8'));
  vscode.window.setStatusBarMessage(`已导出 ${path.basename(target.fsPath)}`, 3000);
}

async function importSave(context) {
  const picked = await vscode.window.showOpenDialog({
    canSelectMany: false,
    openLabel: '导入存档',
    filters: { 'JSON': ['json'], 'All files': ['*'] },
  });
  const target = picked?.[0];
  if (!target) return;
  let entries;
  try {
    const bytes = await vscode.workspace.fs.readFile(target);
    entries = sanitizeEntries(JSON.parse(Buffer.from(bytes).toString('utf8')));
  } catch (error) {
    vscode.window.showErrorMessage(`无法读取存档：${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  if (!entries) {
    vscode.window.showErrorMessage('无法读取存档：格式不正确。');
    return;
  }
  if (currentPanel) {
    const panel = currentPanel;
    currentPanel = null;
    panel.dispose();
  }
  await queueStoreWrite(context, entries);
  await openGame(context);
  vscode.window.setStatusBarMessage('存档已导入', 3000);
}

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand(PLAY_COMMAND, () => openGame(context)),
    vscode.commands.registerCommand(EXPORT_COMMAND, () => exportSave(context)),
    vscode.commands.registerCommand(IMPORT_COMMAND, () => importSave(context)),
  );
}

function deactivate() {
  if (currentPanel) {
    currentPanel.dispose();
    currentPanel = null;
  }
}

module.exports = { activate, deactivate };
