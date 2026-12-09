#!/usr/bin/env node
/* Load extension.js with a tiny vscode API mock and exercise the game panel:
 * HTML/CSP rewriting, save mirroring, save dialogs, export and import. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module from 'node:module';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const extensionRoot = resolve(here, '..');
const extensionUri = join(extensionRoot, 'media', 'game');

class Uri {
  constructor(fsPath) {
    this.fsPath = fsPath;
    this.path = fsPath.replace(/\\/g, '/');
  }
  toString() {
    return `file:///${this.path.replace(/^\//, '')}`;
  }
  static file(value) {
    return new Uri(String(value));
  }
  static joinPath(base, ...parts) {
    return new Uri(join(base.fsPath, ...parts));
  }
  static parse(value) {
    return new Uri(String(value));
  }
}

const files = new Map();
const commands = new Map();
const messages = [];
const status = [];
const errors = [];
let saveDialogQueue = [];
let openDialogQueue = [];
let panels = [];

function textOf(value) {
  return Buffer.from(value).toString('utf8');
}

function makePanel() {
  const panel = {
    webview: {
      html: '',
      options: null,
      cspSource: 'vscode-resource://100bcards-game',
      asWebviewUri: uri => uri,
      receive: null,
      onDidReceiveMessage(handler) {
        this.receive = handler;
        return { dispose() {} };
      },
      async postMessage(message) {
        messages.push(message);
        return true;
      },
    },
    title: '',
    disposed: false,
    revealCount: 0,
    onDispose: null,
    reveal() {
      this.revealCount += 1;
    },
    onDidDispose(handler) {
      this.onDispose = handler;
      return { dispose() {} };
    },
    dispose() {
      if (this.disposed) return;
      this.disposed = true;
      this.onDispose?.();
    },
  };
  panels.push(panel);
  return panel;
}

const vscodeMock = {
  Uri,
  ViewColumn: { One: 1 },
  window: {
    createWebviewPanel(_viewType, title, _column, options) {
      const panel = makePanel();
      panel.title = title;
      panel.webview.options = options;
      panel.retainContextWhenHidden = !!options?.retainContextWhenHidden;
      return panel;
    },
    registerCommand(command, handler) {
      commands.set(command, handler);
      return { dispose() {} };
    },
    showSaveDialog: async () => saveDialogQueue.shift(),
    showOpenDialog: async () => openDialogQueue.shift(),
    setStatusBarMessage(message) {
      status.push(message);
    },
    showErrorMessage(message) {
      errors.push(message);
    },
  },
  commands: {
    registerCommand(command, handler) {
      commands.set(command, handler);
      return { dispose() {} };
    },
  },
  workspace: {
    fs: {
      async writeFile(uri, bytes) {
        files.set(uri.fsPath, Buffer.from(bytes));
      },
      async readFile(uri) {
        const value = files.get(uri.fsPath);
        if (!value) throw new Error(`ENOENT ${uri.fsPath}`);
        return new Uint8Array(value);
      },
      async createDirectory() {},
    },
  },
};

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'vscode') return vscodeMock;
  return originalLoad.call(this, request, parent, isMain);
};

const { activate } = require('../extension.js');
Module._load = originalLoad;

const storePath = join('C:\\storage', 'local-storage.json');

const context = {
  extensionUri: new Uri(extensionRoot),
  globalStorageUri: new Uri('C:\\storage'),
  subscriptions: [],
};
activate(context);
assert.equal(context.subscriptions.length, 3);
for (const command of ['100bcards.game.play', '100bcards.game.exportSave', '100bcards.game.importSave']) {
  assert.ok(commands.has(command), `missing ${command}`);
}

const tick = () => new Promise(resolve => setTimeout(resolve, 30));
const indexSource = readFileSync(join(extensionUri, 'index.html'), 'utf8');

// ---- open the game -------------------------------------------------------
await commands.get('100bcards.game.play')();
assert.equal(panels.length, 1);
const first = panels[0];
assert.equal(first.title, '人类群星闪耀时');
assert.equal(first.webview.options.enableScripts, true);
assert.equal(first.retainContextWhenHidden, true);
assert.ok(Array.isArray(first.webview.options.localResourceRoots));
assert.match(first.webview.html, /Content-Security-Policy/);
assert.match(first.webview.html, /nonce-[0-9a-f]{32}/);
assert.match(first.webview.html, /acquireVsCodeApi/);
assert.match(first.webview.html, /window\.__100bNative/);
assert.match(first.webview.html, /src\/main\.js/);
assert.match(first.webview.html, /icon-only\.png/, 'relative assets are rewritten');
assert.ok(!first.webview.html.includes('./src/main.js'), 'main script is booted by the bridge');
assert.ok(indexSource.includes('src/main.js'));

// ---- storage mirror ------------------------------------------------------
const saved = { 'human-archive-pixel-2': '{"keys":[],"draws":3}', 'archive-lang': 'en' };
await first.webview.receive({ type: 'save', entries: saved });
await tick();
assert.ok(files.has(storePath), 'save wrote the extension store');
assert.deepEqual(JSON.parse(textOf(files.get(storePath))), saved);

// ---- save text / image dialogs ------------------------------------------
const saveTarget = new Uri('C:\\out\\100bcards-save.txt');
saveDialogQueue = [saveTarget];
const replyPromise = first.webview.receive({ type: 'saveText', id: 's1', text: '100B1:abc', filename: '100bcards-save.txt' });
await tick();
await replyPromise;
assert.equal(textOf(files.get(saveTarget.fsPath)), '100B1:abc');
assert.deepEqual(messages.find(message => message.type === 'reply' && message.id === 's1'), {
  type: 'reply',
  id: 's1',
  ok: true,
});

const imageTarget = new Uri('C:\\out\\card.png');
saveDialogQueue = [imageTarget];
await first.webview.receive({ type: 'saveImage', id: 's2', dataUrl: 'data:image/png;base64,aGVsbG8=', filename: 'card.png' });
assert.equal(textOf(files.get(imageTarget.fsPath)), 'hello');
assert.equal(messages.find(message => message.type === 'reply' && message.id === 's2').ok, true);

// ---- reopening hydrates the stored save ----------------------------------
first.dispose();
assert.equal(panels.length, 1);
await commands.get('100bcards.game.play')();
assert.equal(panels.length, 2, 'a new panel opens after dispose');
const second = panels[1];
assert.match(second.webview.html, /human-archive-pixel-2/);
assert.match(second.webview.html, /archive-lang/);

// ---- export --------------------------------------------------------------
const exportTarget = new Uri('C:\\out\\storage.json');
saveDialogQueue = [exportTarget];
await commands.get('100bcards.game.exportSave')();
const exported = JSON.parse(textOf(files.get(exportTarget.fsPath)));
assert.equal(exported['human-archive-pixel-2'], saved['human-archive-pixel-2']);

// ---- import --------------------------------------------------------------
const importUri = new Uri('C:\\in\\storage.json');
files.set(importUri.fsPath, Buffer.from(JSON.stringify({ 'human-archive-pixel-2': '{"keys":[1]}', 'archive-lang': 'zh' })));
openDialogQueue = [[importUri]];
await commands.get('100bcards.game.importSave')();
assert.equal(panels.length, 3, 'import reopens the panel');
assert.ok(panels[1].disposed);
assert.match(panels[2].webview.html, /\{\\"keys\\":\[1\]\}/);
assert.deepEqual(JSON.parse(textOf(files.get(storePath))), {
  'human-archive-pixel-2': '{"keys":[1]}',
  'archive-lang': 'zh',
});

// ---- missing assets produce a readable error panel -----------------------
panels[2].dispose();
const fakeContext = {
  extensionUri: new Uri(join(extensionRoot, 'missing-extension-root')),
  globalStorageUri: new Uri('C:\\storage'),
  subscriptions: [],
};
activate(fakeContext);
await commands.get('100bcards.game.play')();
const last = panels[panels.length - 1];
assert.match(last.webview.html, /游戏资源缺失/);

console.log('game extension ok: panel, CSP, storage mirror, save dialogs, export and import');
