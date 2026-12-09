'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const vscode = require('vscode');
const { CardsModel } = require('./lib/model');

const VIEW_TYPE = '100bcards.cardsBin';
const OPEN_COMMAND = '100bcards.openCardsBin';
const PACK_FILE = 'cards.bin';

let packModulePromise = null;
function loadPackModule() {
  if (!packModulePromise) {
    packModulePromise = import(pathToFileURL(path.join(__dirname, 'lib', 'pack.mjs')).href);
  }
  return packModulePromise;
}

function nonce() {
  return crypto.randomBytes(16).toString('hex');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pageSizeSetting() {
  const value = Number(vscode.workspace.getConfiguration('100bcards.cardsBin').get('pageSize', 100));
  return [50, 100, 200, 500].includes(value) ? value : 100;
}

class CardsBinDocument {
  constructor(uri, pack, error) {
    this.uri = uri;
    this.pack = pack;
    this.error = error;
  }

  dispose() {
    this.pack = null;
    this.error = null;
  }
}

function viewerHtml(webview, extensionUri, uri) {
  const file = path.join(extensionUri.fsPath, 'media', 'viewer.html');
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'viewer.js'));
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'viewer.css'));
  const token = nonce();
  return fs.readFileSync(file, 'utf8')
    .replace(/{{nonce}}/g, token)
    .replace(/{{cspSource}}/g, webview.cspSource)
    .replace(/{{scriptUri}}/g, scriptUri.toString())
    .replace(/{{styleUri}}/g, styleUri.toString())
    .replace(/{{pageSize}}/g, String(pageSizeSetting()))
    .replace(/{{fileName}}/g, escapeHtml(path.basename(uri.fsPath)));
}

function errorHtml(webview, uri, message) {
  const style = `body{font-family:var(--vscode-font-family);color:var(--vscode-foreground);background:var(--vscode-editor-background);padding:24px;line-height:1.55}
  h1{font-size:18px;margin:0 0 8px}code{background:var(--vscode-textCodeBlock-background);padding:2px 5px;border-radius:3px}
  pre{white-space:pre-wrap;background:var(--vscode-textCodeBlock-background);padding:12px;border-radius:6px}`;
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource};">
  <meta name="viewport" content="width=device-width, initial-scale=1.0"><style>${style}</style></head>
  <body><h1>无法读取 cards.bin</h1>
  <p>文件：<code>${escapeHtml(uri.fsPath)}</code></p>
  <pre>${escapeHtml(message)}</pre>
  <p>可以右键该文件并选择“重新打开方式…”查看原始二进制。</p></body></html>`;
}

class CardsBinEditorProvider {
  constructor(context) {
    this.context = context;
  }

  async openCustomDocument(uri) {
    try {
      const bytes = await vscode.workspace.fs.readFile(uri);
      const { openPack } = await loadPackModule();
      return new CardsBinDocument(uri, openPack(bytes), null);
    } catch (error) {
      return new CardsBinDocument(uri, null, error instanceof Error ? error.message : String(error));
    }
  }

  async resolveCustomEditor(document, panel) {
    panel.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'media')],
    };

    if (!document.pack) {
      panel.webview.html = errorHtml(panel.webview, document.uri, document.error ?? '未知错误');
      return;
    }

    const model = new CardsModel(document.pack);
    panel.title = `Cards · ${path.basename(document.uri.fsPath)}`;
    panel.webview.html = viewerHtml(panel.webview, this.context.extensionUri, document.uri);

    const disposables = [];
    disposables.push(panel.webview.onDidReceiveMessage(async message => {
      if (!message || typeof message.type !== 'string') return;
      try {
        if (message.type === 'ready') {
          await panel.webview.postMessage({
            type: 'init',
            summary: model.summary(),
            facets: model.facets(),
            pageSize: pageSizeSetting(),
          });
          return;
        }
        if (message.type === 'query') {
          const result = model.query(message.params ?? {});
          await panel.webview.postMessage({ type: 'queryResult', requestId: message.requestId, ...result });
          return;
        }
        if (message.type === 'detail') {
          await panel.webview.postMessage({ type: 'detailResult', requestId: message.requestId, detail: model.detail(message.seq) });
          return;
        }
        if (message.type === 'metadata') {
          await panel.webview.postMessage({ type: 'metadataResult', requestId: message.requestId, metadata: model.metadata() });
          return;
        }
        if (message.type === 'copy') {
          await vscode.env.clipboard.writeText(String(message.text ?? ''));
          vscode.window.setStatusBarMessage('已复制 cards.bin 内容', 2000);
          return;
        }
        if (message.type === 'openUrl') {
          const url = String(message.url ?? '');
          if (/^https?:\/\//i.test(url)) await vscode.env.openExternal(vscode.Uri.parse(url));
        }
      } catch (error) {
        await panel.webview.postMessage({
          type: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }));
    disposables.push(panel.onDidDispose(() => {
      for (const disposable of disposables.splice(0)) disposable.dispose();
    }));
  }
}

async function locateCardsBin() {
  const folders = vscode.workspace.workspaceFolders ?? [];
  const found = [];
  for (const folder of folders) {
    const uris = await vscode.workspace.findFiles(
      new vscode.RelativePattern(folder, `**/${PACK_FILE}`),
      '**/{node_modules,dist,dist-native,android,ios,build}/**',
      20,
    );
    found.push(...uris);
  }
  if (found.length === 1) return found[0];
  if (found.length > 1) {
    const picked = await vscode.window.showQuickPick(
      found.map(uri => ({ label: path.basename(uri.fsPath), description: vscode.workspace.asRelativePath(uri), uri })),
      { placeHolder: '选择要打开的 cards.bin' },
    );
    return picked?.uri;
  }
  const picked = await vscode.window.showOpenDialog({
    canSelectMany: false,
    openLabel: '打开 cards.bin',
    filters: { 'Card binary': ['bin'], 'All files': ['*'] },
  });
  return picked?.[0];
}

async function openCardsBin(uri) {
  const target = uri instanceof vscode.Uri ? uri : await locateCardsBin();
  if (!target) return;
  await vscode.commands.executeCommand('vscode.openWith', target, VIEW_TYPE);
}

function activate(context) {
  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(
      VIEW_TYPE,
      new CardsBinEditorProvider(context),
      { webviewOptions: { retainContextWhenHidden: true }, supportsMultipleEditorsPerDocument: false },
    ),
    vscode.commands.registerCommand(OPEN_COMMAND, openCardsBin),
  );
}

function deactivate() {
  packModulePromise = null;
}

module.exports = { activate, deactivate };
