#!/usr/bin/env node
/* Load extension.js with a tiny vscode API mock, then exercise the custom editor. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module from 'node:module';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const extensionRoot = fileURLToPath(new URL('..', import.meta.url));
const packPath = fileURLToPath(new URL('../../../src/data/cards.bin', import.meta.url));

class Uri {
  constructor(fsPath) {
    this.fsPath = fsPath;
    this.path = fsPath.replace(/\\/g, '/');
  }
  toString() {
    return `file:///${this.path.replace(/^\//, '')}`;
  }
  static joinPath(base, ...parts) {
    return new Uri([base.fsPath, ...parts].join('\\'));
  }
  static parse(value) {
    return new Uri(String(value));
  }
}

let capturedProvider = null;
let capturedCommand = null;
const vscodeMock = {
  Uri,
  window: {
    registerCustomEditorProvider(viewType, provider) {
      assert.equal(viewType, '100bcards.cardsBin');
      capturedProvider = provider;
      return { dispose() {} };
    },
    setStatusBarMessage() {},
    showQuickPick() {},
    showOpenDialog() {},
  },
  commands: {
    registerCommand(command, handler) {
      assert.equal(command, '100bcards.openCardsBin');
      capturedCommand = handler;
      return { dispose() {} };
    },
    async executeCommand() {},
  },
  workspace: {
    workspaceFolders: [],
    asRelativePath: value => String(value),
    getConfiguration: () => ({ get: (_key, fallback) => fallback }),
    findFiles: async () => [],
    fs: {
      async readFile(uri) {
        return new Uint8Array(readFileSync(uri.fsPath));
      },
    },
  },
  env: {
    clipboard: { async writeText() {} },
    async openExternal() {},
  },
};

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'vscode') return vscodeMock;
  return originalLoad.call(this, request, parent, isMain);
};

const { activate } = require('../extension.js');
Module._load = originalLoad;

const context = {
  extensionUri: new Uri(extensionRoot),
  subscriptions: [],
};
activate(context);
assert.ok(capturedProvider, 'custom editor provider registered');
assert.ok(capturedCommand, 'open command registered');
assert.equal(context.subscriptions.length, 2);

const document = await capturedProvider.openCustomDocument(new Uri(packPath));
assert.ok(document.pack, document.error ?? 'pack should open');
assert.equal(document.pack.total, 94256);

const messages = [];
let receive = null;
const webview = {
  options: null,
  html: '',
  cspSource: 'vscode-webview:',
  async postMessage(message) {
    messages.push(message);
    return true;
  },
  onDidReceiveMessage(handler) {
    receive = handler;
    return { dispose() {} };
  },
  asWebviewUri(uri) {
    return uri;
  },
};
const panel = {
  webview,
  title: '',
  onDidDispose() {
    return { dispose() {} };
  },
};
await capturedProvider.resolveCustomEditor(document, panel);
assert.match(panel.title, /cards\.bin/);
assert.match(webview.html, /Content-Security-Policy/);
assert.match(webview.html, /nonce-[0-9a-f]{32}/);
assert.match(webview.html, /cards\.bin/);
assert.ok(receive, 'webview message listener attached');

const tick = () => new Promise(resolve => setTimeout(resolve, 40));

await receive({ type: 'ready' });
await tick();
const init = messages.find(message => message.type === 'init');
assert.ok(init, 'init message sent');
assert.equal(init.summary.total, 94256);
assert.equal(init.summary.curated, 2000);
assert.equal(init.summary.extras, 3);
assert.ok(init.facets.countries.length > 100);

await receive({ type: 'query', requestId: 7, params: { q: '\u91d1\u6b63\u65e5', limit: 5 } });
await tick();
const result = messages.find(message => message.type === 'queryResult');
assert.ok(result);
assert.equal(result.total, 1);
assert.equal(result.rows[0].name, '\u91d1\u6b63\u65e5');

await receive({ type: 'detail', requestId: 8, seq: result.rows[0].seq });
await tick();
const detail = messages.find(message => message.type === 'detailResult');
assert.ok(detail.detail);
assert.equal(detail.detail.raw.id, 91139793430);
assert.ok(detail.detail.talents.length >= 1);

await receive({ type: 'metadata', requestId: 9 });
await tick();
const metadata = messages.find(message => message.type === 'metadataResult');
assert.ok(metadata.metadata.doc);
assert.equal(metadata.metadata.summary.wiki, 80010);

console.log('extension ok: custom editor, init, search, detail and metadata');
