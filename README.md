# 人类群星闪耀时 · 社区版

简体中文 | [English](README.en.md)

一个以人类历史为主题的抽卡游戏。

[在线游玩](https://beancookie.github.io/100bcards/)

原作为独立开发者神户小德（双双最乖）创作的 *1 in 100 Billion*，原站域名为 `100bcards.com`。原网站已关闭，本项目基于此前保存的游戏代码整理优化，仅保留游戏本体，用于保存游戏并方便社区维护。

## 游戏截图

| 开包首页 | 人物档案 |
| :---: | :---: |
| ![开包首页：等级、基础包与卡包库存](https://raw.githubusercontent.com/beancookie/100bcards/main/docs/screenshots/home.png) | ![人物档案：人物信息、愿望、属性与天赋](https://raw.githubusercontent.com/beancookie/100bcards/main/docs/screenshots/character.png) |

| 图鉴收藏 | 卡包市场 |
| :---: | :---: |
| ![图鉴收藏：人物卡片、稀有度筛选与收藏](https://raw.githubusercontent.com/beancookie/100bcards/main/docs/screenshots/collection.png) | ![卡包市场：免费卡包与各类卡包货架](https://raw.githubusercontent.com/beancookie/100bcards/main/docs/screenshots/market.png) |

## 本地运行

需要 Node.js 22 或更高版本及随附的 npm。

在项目根目录执行：

```bash
npm run dev
```

在浏览器中打开 <http://127.0.0.1:5173>。修改源码后刷新页面即可，无需构建。页面使用 ES Modules，请通过 HTTP 访问，不要直接双击 `index.html`。

## 构建与部署

```bash
npm run build
npm run preview
```

| 命令 | 用途 |
| --- | --- |
| `npm run build` | 将运行所需文件输出到 `dist/`；会替换已有的 `dist/` |
| `npm run preview` | 在 <http://127.0.0.1:4173> 预览构建产物，需先完成构建 |

GitHub Pages 从 `main` 分支根目录发布，推送代码后自动更新。

部署到其他静态托管服务时，将 `dist/` 内的内容上传并保持目录结构即可，无需后端服务。资源使用相对路径，可部署在域名根目录或仓库子路径下。托管服务需将 `index.html` 作为首页，并为 `.js` 文件返回 JavaScript MIME 类型。

## 移动端（Capacitor）

游戏通过 [Capacitor](https://capacitorjs.com/) 打包为 Android 与 iOS 应用，网页版不受影响。原生工程位于 `android/` 与 `ios/`，Web 资源由 `npm run build:native` 输出到 `dist-native/`。

环境要求：

- Node.js 22 或更高版本；
- Android：JDK 21、Android Studio 及 Android SDK 36；
- iOS：macOS、Xcode 16 及 iOS 15.4 或更高版本的部署目标。

```bash
npm run build:native      # 生成 dist-native/
npm run android:apk       # 一步完成同步并生成调试 APK
npx cap open android      # 在 Android Studio 中打开工程
npx cap open ios          # 在 Xcode 中打开工程（需要 macOS）
```

| 命令 | 用途 |
| --- | --- |
| `npm run sync:android` | 构建 Web 资源并同步到 Android 工程 |
| `npm run sync:ios` | 构建 Web 资源并同步到 iOS 工程 |
| `npm run android:apk` | 同步并生成可安装的调试 APK |
| `npm run android:release` | 生成正式版 APK（需先配置签名） |
| `npm run android:aab` | 生成 Google Play 使用的 AAB |
| `npm run smoke` | 用无头浏览器冒烟测试源码与 Capacitor 资源 |

调试 APK 输出在 `android/app/build/outputs/apk/debug/app-debug.apk`，可直接安装到手机。构建脚本会自动选择 JDK 17–24（优先 JDK 21）并读取 `android/local.properties` 中的 Android SDK 路径。

### GitHub Actions 自动打包

推送 `v*` 标签或手动运行 **Android APK** 工作流即可自动构建 APK。构建产物会作为 Actions Artifact 上传；推送标签时还会把 APK 附加到对应的 GitHub Release。

- 未配置签名密钥时，工作流构建的是可直接安装的调试 APK。
- 需要正式签名时，在仓库 Secrets 中添加以下四项，工作流会改为构建签名后的 release APK：
  - `ANDROID_KEYSTORE_BASE64`：keystore 文件的 Base64 编码
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`

本地生成签名 APK 时，设置 `ANDROID_KEYSTORE_FILE`（keystore 路径）及上述密码变量后运行 `npm run android:release`。工作流文件位于 `.github/workflows/android-apk.yml`。

应用图标和启动屏已提交在 `assets/` 与原生工程中；修改设计后直接替换对应图片即可。

原生端的行为：

- 存档仍以 `localStorage` 为准，同时镜像到应用数据目录下的 `local-storage.json`，启动时自动回填，避免 WebView 存储被系统清理；跨设备迁移继续使用「存档」中的 `100B1` 存档码。
- 分享卡片图片、导出存档文件时调用系统分享面板；复制存档码使用原生剪贴板。
- Android 返回键先关闭对话框和升级窗口，再返回主页，主页再按一次退出应用。
- 打开卡包时触发轻触反馈。

上架前请自行补充商店图标、截图、隐私说明和抽卡概率公示。面向中国大陆应用商店时，游戏类 App 还需要版号与软著。

## 存档说明

进度保存在当前浏览器的 `localStorage` 中，无需登录，也不提供云端同步。清理站点数据、使用隐私浏览模式或更换浏览器可能导致进度无法保留。

保存时会保留上一份有效存档。主存档无法读取时，会尝试恢复备份并保留损坏原文；若无法恢复，则停止自动写入，避免覆盖原始数据。此时可在「存档」中导入备份恢复进度。

本地存档使用紧凑编码（`100B1S2.<校验>.<数据>`）：收藏卡片的 `id:age` 会打包成更短的字符序列，满收藏时体积约为旧 JSON 的 1/4.8，并带 CRC 校验；写入前会跳过未变化的存档，配额不足时会先清理损坏副本。旧版 JSON 存档会在首次保存时自动迁移，但新格式不能被旧版本读取。

在「存档 → 导出存档」中复制存档码，或将其保存为 `.txt` 文件。存档码将进度编码为一串带校验的文本，浏览器支持时会自动压缩。恢复时选择「粘贴存档码」或「导入存档」；仍兼容此前导出的 JSON 存档。导出格式仍为标准的 `100B1` 存档码，与本地存储编码无关。

域名、协议或端口变化时，浏览器会使用独立的站点存储，社区版无法直接读取原站存档。若已有导出的存档文件，可在游戏内导入。导入会覆盖当前进度，操作前建议先导出备份。

## 项目结构

```text
index.html              页面结构及资源入口
capacitor.config.json   Capacitor 应用配置
src/
  main.js               游戏启动入口
  game.js               人物生成、抽卡、存档、渲染及游戏界面
  game/                 卡包及等级规则、存档、音效、图鉴查询及触摸对话框处理
  data/                 人物卡二进制、读取器、姓名及生成数据
  i18n/                 按需加载的语言包及渲染翻译工具
  native/               Capacitor 桥接与 Web 安全封装
  styles/               游戏及主题样式
android/                Android 原生工程
ios/                    iOS 原生工程
assets/                 字体、应用图标及启动图
docs/                   README 使用的截图
data-src/               已生成的策展数据源（不随包发布）
datasets/               原始数据集（不随包发布）
scripts/                本地服务器、构建、数据生成及冒烟测试脚本
tools/                  VS Code 插件：cards.bin 查看器与游戏面板
```

主题样式在游戏样式之后加载。人物卡在启动时解码自 `src/data/cards.bin`（自建二进制格式，含偏移索引；世界历史人物与策展覆盖会立即解码，CBDB 与维基人物池按需惰性解码），数据源与重新生成说明见 `data-src/README.md`；语言包按需加载，已加载的语言在当前页面内复用；非中文语言同时加载英文作为缺词回退。

## VS Code 扩展

`tools/` 下有两个独立插件，读取同一份 `src/data/cards.bin`：

- `tools/vscode-cards`：只读查看器。打开任意名为 `cards.bin` 的文件（或运行 **100B Cards: Open cards.bin Viewer**），即可按来源、资料等级、国家/地区、地区、朝代筛选，并查看卡片详情与彼此独立的 CBDB / 维基档案块。
- `tools/vscode-game`：可玩面板。运行 **100B Cards: Play** 打开与网页版一致的静态游戏；存档镜像到扩展存储，重新打开窗口后仍在，卡图与存档文件通过 VS Code 的保存对话框导出。

两者都可以在各自目录运行 `npx @vscode/vsce package` 打包为 VSIX，再用 `code --install-extension <文件名>.vsix` 安装；开发、测试与同步说明见各自的 `README.md`。

## 数据来源

人物卡打包在 `src/data/cards.bin`，由 `data-src/` 中的源文件生成。中国历史人物卡来自 **China Biographical Database Project (CBDB)**（哈佛大学），按 CC BY-NC-SA 4.0 许可使用；其中的简体/繁体姓名由 OpenCC 在构建时生成。世界历史人物选自 **Pantheon 2.0**，按 CC BY-SA 4.0 许可使用。另有一批已故人物来自 **English Wikipedia People Dataset**（CC BY-SA 3.0，Wikidata 标识符为 CC0），组成独立的惰性 R/SR/SSR 池，在普通、地区与主题卡包中以约 5–10% 的概率出现，不进入名人池或 UR 池。署名与许可信息同时写入二进制的元数据段。二进制 v3 另有彼此独立的 CBDB 与维基人物档案段（旧版读取器会忽略），游戏内的“人物档案”对话框与 VS Code 查看器分别按数据源展示，不做字段合并。

原始数据集体积很大，不纳入版本库，统一放在 `datasets/`：`cbdb.db`（中國歷代人物傳記資料庫 / CBDB 的 SQLite 快照）与 `english_wikipedia_people_0.ndjson` … `english_wikipedia_people_3.ndjson`（English Wikipedia People Dataset）。目录说明见 `datasets/README.md`。需要重新生成时运行：

```bash
npm run data:cbdb   # 仅在 CBDB 快照变化时需要
npm run data:wiki
npm run data:build
npm run data:check
```

`build-cbdb.mjs` 只保留生卒年完整、曾任官职、卒年不晚于 1912 年且有籍贯记载的人物，并自动去重，输出 `data-src/cbdb.jsonl`。`build-world-people.mjs` 流式扫描 English Wikipedia People Dataset，只保留卒于 1900 年前、条目至少 2000 字符、生卒年可解析且年龄不超过 122 岁的已故人物，按 Wikidata QID 去重并跳过已策展的中文人物，输出 `data-src/world_people.jsonl` 与元数据。`pack-cards.mjs` 把世界历史行、三张手写人物、CBDB 行与维基行合并为 `src/data/cards.bin`；`check-cards.mjs` 用与浏览器相同的读取器逐字段校验。数据脚本全部使用 Node（内置 `node:sqlite` 与 `opencc-js`），无需 Python。分发时请保留署名并以相同许可共享派生数据。
