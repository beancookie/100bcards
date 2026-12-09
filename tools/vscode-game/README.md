# 100B Cards — 人类群星闪耀时（VS Code 版）

在 VS Code 里直接玩《人类群星闪耀时》。这是同一个静态 ES-module 游戏，不重新打包代码，只是把 `index.html`、`src/` 与 `assets/` 复制进插件，再用 Webview 打开。

## 功能

- 命令面板运行 **100B Cards: Play**（`100bcards.game.play`）打开游戏面板。
- 开卡包、收藏、图鉴、市场、奖杯、语言切换、人物档案（CBDB / 维基独立档案）等与网页版一致。
- 存档写入 VS Code 的扩展存储目录，关闭面板或重载窗口后仍然保留；同时兼容游戏内的“导出存档 / 导入存档 / 粘贴存档码”。
- 游戏里的“保存卡片图片”和“保存存档文件”会调用 VS Code 的保存对话框。
- 命令 **100B Cards: Export Save (JSON)** / **Import Save (JSON)** 可备份或恢复整份扩展存储。

## 使用

### 方式一：在 VS Code 里直接运行（开发）

1. 用 VS Code 打开本目录 `tools/vscode-game`。
2. 在终端运行 `npm run sync`，把仓库根目录的网页资源复制到 `media/game/`。
3. 按 `F5`，选择 “Run Extension”。
4. 在新窗口的命令面板运行 **100B Cards: Play**。

### 方式二：打包成 VSIX 安装

```bash
cd tools/vscode-game
npm run sync
npx @vscode/vsce package
code --install-extension 100bcards-game-0.1.0.vsix
```

`vscode:prepublish` 会在打包前自动执行 `npm run sync`。

安装后在命令面板运行：

```text
100B Cards: Play
```

## 开发

```bash
cd tools/vscode-game
npm test
```

`npm test` 会先用 `scripts/sync-game.mjs` 复制网页资源，再用一个最小的 `vscode` API mock 检查面板 HTML、存档桥接、保存对话框和导入/导出。

```text
extension.js           WebviewPanel、存档镜像、保存/导出/导入
scripts/sync-game.mjs  复制 index.html、src/、assets/ 到 media/game/
test/                  vscode mock 下的集成测试
```

`media/game/` 是生成目录，不提交到版本库。游戏数据、许可与人物资料来源见仓库根目录 README 和 `data-src/README.md`；重新分发时请保留 CBDB、Pantheon、Wikipedia、Wikidata 的原有署名与相同许可。
