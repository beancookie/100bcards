# 100B Cards — cards.bin Viewer

一个只读的 VS Code 插件，用来查看 `src/data/cards.bin` 里的卡片数据。

## 功能

- 以表格浏览全部卡片：序号、姓名、称号、生卒、朝代、国家、地区、职业、资料等级、来源。
- 按来源筛选：精选、手写、CBDB、维基。
- 按资料等级、性别、国家/地区、地区、朝代、职业筛选。
- 全文搜索：姓名、原名、称号、出生地、QID、职业、人物 ID，以及 CBDB / 维基档案字段。
- 点击任意行查看完整字段、天赋列表、独立的人物档案（CBDB 与维基各一块）和原始行 JSON。
- 分页、按列排序、每页条数设置。
- “数据信息”面板展示格式版本、各来源数量、档案覆盖、许可信息和 DOC0 元数据。
- 打开 `cards.bin` 时自动使用本查看器；也可以右键选择“100B Cards: Open cards.bin Viewer”，或在命令面板执行。

> “资料等级”对应二进制里的 `merit`（数据源中的策展等级），不是游戏内根据属性计算出的 R/SR/SSR/UR 稀有度。

## 使用

### 方式一：在 VS Code 里直接运行（开发）

1. 用 VS Code 打开本目录 `tools/vscode-cards`。
2. 按 `F5`，选择 “Run Extension”。
3. 在新窗口打开仓库里的 `src/data/cards.bin`。

### 方式二：打包成 VSIX 安装

```bash
cd tools/vscode-cards
npx @vscode/vsce package
code --install-extension cards-bin-viewer-0.2.0.vsix
```

安装后打开任意名为 `cards.bin` 的文件即可；也可以在命令面板运行：

```text
100B Cards: Open cards.bin Viewer
```

如果想让 `cards.bin` 默认用文本/十六进制编辑器打开，右键文件选择 **Reopen With… → Text Editor**。

## 开发

```bash
cd tools/vscode-cards
npm test
```

`lib/pack.mjs` 是 `src/data/pack.js` 的原样副本，因为插件需要独立打包。修改读取器后请同步：

```bash
npm run sync-pack
```

`npm test` 会检查两份读取器是否一致，并用真实的 `src/data/cards.bin` 跑一遍查询。

## 目录

```text
extension.js          插件入口、自定义编辑器、命令
lib/pack.mjs          cards.bin 读取器（与 src/data/pack.js 同步）
lib/model.js          索引、筛选、分页、详情
media/viewer.html     查看器页面
media/viewer.css      主题适配样式
media/viewer.js       前端交互
scripts/sync-pack.mjs 同步读取器
test/model.test.mjs   数据与查询冒烟测试
```

## 数据说明

`cards.bin` 是游戏自有的二进制格式，包含精选世界历史人物、手写人物、CBDB 人物和 English Wikipedia People Dataset 人物。数据来源与许可见查看器的“数据信息”面板，以及仓库根目录 README。重新分发派生数据时请保留原有署名和相同许可。
