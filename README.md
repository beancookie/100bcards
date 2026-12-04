# 1000亿分之一（1 in 100 Billion）· 社区版

一个以人类历史为主题的抽卡游戏。

[在线游玩](https://qiyongzheng.github.io/100bcards/)

原作为独立开发者神户小德（双双最乖）创作的 *1 in 100 Billion*，原站域名为 `100bcards.com`。原网站已关闭，本项目基于此前保存的游戏代码整理优化，仅保留游戏本体，用于保存游戏并方便社区维护。

## 游戏截图

| 开包首页 | 人物档案 |
| :---: | :---: |
| ![开包首页：等级、基础包与卡包库存](docs/screenshots/home.png) | ![人物档案：人物信息、愿望、属性与天赋](docs/screenshots/character.png) |

| 图鉴收藏 | 卡包市场 |
| :---: | :---: |
| ![图鉴收藏：人物卡片、稀有度筛选与收藏](docs/screenshots/collection.png) | ![卡包市场：免费卡包与各类卡包货架](docs/screenshots/market.png) |

## 本地运行

需要Node.js 22 或更高版本及随附的 npm。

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

## 存档说明

进度保存在当前浏览器的 `localStorage` 中，无需登录，也不提供云端同步。清理站点数据、使用隐私浏览模式或更换浏览器可能导致进度无法保留。

域名、协议或端口变化时，浏览器会使用独立的站点存储，社区版无法直接读取原站存档。若已有导出的存档文件，可在游戏内导入。导入会覆盖当前进度，操作前建议先导出备份。

## 项目结构

```text
index.html              页面结构及资源入口
src/
  main.js               游戏启动入口
  game.js               人物生成、抽卡、存档、渲染及游戏界面
  game/                 共用人物编号及触摸对话框处理
  data/                 人物、姓名及生成数据
  i18n/                 多语言字典
  styles/               游戏及主题样式
assets/fonts/           WOFF 字体及许可说明
scripts/                本地服务器及构建脚本
```

主题样式在游戏样式之后加载。人物数据及来源说明位于 `src/data/history.js`；语言包按需加载，已加载的语言在当前页面内复用；非中文语言同时加载英文作为缺词回退。
