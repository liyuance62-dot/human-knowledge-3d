<div align="center">

# 人类知识星图 · Human Knowledge 3D Atlas

**把 117 万条人类文明档案、258 篇零门槛中文交互百科、8 条跨星系漫游航线，与一座黑金流光《周易》六十四卦象数仪，装进零依赖的原生 WebGL2 宇宙。**

[![Version](https://img.shields.io/badge/version-v4.3-e6ba53?style=flat-square&labelColor=0b0c10)](./CHANGELOG.md)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Netlify-20c997?style=flat-square&labelColor=0b0c10)](https://human-knowledge-3d-galaxy.netlify.app/)
[![Yijing Oracle](https://img.shields.io/badge/周易六十四卦-/yijing/-d4a238?style=flat-square&labelColor=0b0c10)](https://human-knowledge-3d-galaxy.netlify.app/yijing/)
[![Stack](https://img.shields.io/badge/Zero%20Deps-Vanilla%20JS%20%2B%20WebGL2-94a3b8?style=flat-square&labelColor=0b0c10)](#架构概览)
[![License](https://img.shields.io/badge/license-MIT-64748b?style=flat-square&labelColor=0b0c10)](./LICENSE)

[在线漫游百万星海](https://human-knowledge-3d-galaxy.netlify.app/galaxy.html) · [浏览分层交互百科](https://human-knowledge-3d-galaxy.netlify.app/) · [体验黑金《周易》起卦仪](https://human-knowledge-3d-galaxy.netlify.app/yijing/) · [更新日志](./CHANGELOG.md)

</div>

---

> 灵感源于刘慈欣《诗云》：如果知识宇宙只是一百万条冰冷的英文论文标题，那它只是无人能读的“诗云”。
> 本项目试图架起两端的桥梁——**既保留 1,169,600 条真实开源学术档案的宏大星海，又以 258 篇精编中文百科、8 条跨学科文明航线与可亲手推演的微实验，让普通人也能沉迷其中逛一下午。**

## 视觉预览

| 《诗云》星云序幕与分层知识星域 | 百万星海 3D 与跨星系文明航线 |
| :---: | :---: |
| ![分层知识星域](./docs/images/atlas-layered.png) | ![百万星海3D航线](./docs/images/galaxy-3d-trail.png) |

| 全天八大人类文明星座 | 独立黑金《周易》六十四卦象数仪（支持手机游玩） |
| :---: | :---: |
| ![文明星座](./docs/images/constellations.png) | ![周易六十四卦象数仪](./docs/images/yijing-ritual.png) |

| 文王 64 卦顺序表 / 伏羲二进制方图 | 一键生成 `900×1440` 高清黑金卦象签卡 |
| :---: | :---: |
| ![64卦顺序表](./docs/images/yijing-table.png) | ![黑金卦象签卡](./docs/images/yijing-poster.png) |

---

## 核心特性

### 1. 十二大知识星系 × 258 篇零门槛中文交互百科 (`index.html`)
- 覆盖 **12 大顶层知识大陆 (`L1`)**：玄秘术数与历史前科学（67 篇）、物理化学与宇宙地球（20 篇）、生命医学与心智（20 篇）、数学逻辑、社会历史、文学艺术、工程营造、计算与 AI、哲学形而上学、原始神话、宗教灵性及交叉元科学。
- 每篇词条包含**核心要旨、原理深读、关键术语速查、历史脉络与现代视角**及跨学科关联。
- 支持**通识百科 / 学术档案双模式**：默认呈现精炼可读的通识百科，一键展开底层开源论文海，内置 OpenAlex / Europe PMC 摘要实时拉取与 `/api/translate` 中文导读中继。
- 内嵌**交互微实验 (`assets/lab-yijing.js`)**：在《周易》与莱布尼茨二进制词条中直接拨动六爻，实时观察文王卦序与 6-Bit 二进制同步跃迁。

### 2. 百万星海 WebGL2 HDR 引擎 (`galaxy.html`)
- **底层实证星海规模（1,169,600 唯一节点 · 零孤儿）**：`L1` 12 星系 → `L2` 75 学科 → `L3` 164 中文分支 → `L4` 2,592 专题 → `L5` 15,882 时代星团 → `L6` 1,150,875 实证恒星。
- **自研零依赖 WebGL2 渲染管线**：Dual-Kawase 多级光学泛光、近景程序化 3D 自发光等离子恒星、14,797 个空间包围球加速拾取、DPR 限幅与自适应帧率调度。
- **8 条跨星系文明漫游航线（56 站）** 与 **8 座文明星座**：在星海中绘出流光贝塞尔航线与跃迁光子彗星，带过渡导览解说，并支持「随缘一星」随机漫步。
- **高帧率在线构建器 (`tools/build-netlify.mjs`)**：分层聚类采样生成 86,654 颗 GPU 星点（100% 保留全部 258 篇精编百科与 4,000 个核心地标），星点体积从 `40.2 MB` 压缩至 `2.98 MB`，手机与轻薄本亦可流畅运行。

### 3. 独立黑金《周易》六十四卦象数仪 (`/yijing/`)
- 相对独立的黑金流光手机/桌面网页体验，零外部依赖，包含：
  - **60 FPS 黑金粒子流光波浪画布**与熔金阳爻 × 黛蓝阴爻高对比建筑美学；
  - **古法三币起卦**（`6 老阴动 / 7 少阳静 / 8 少阴静 / 9 老阳动`）、一键六爻成卦、手机端**摇一摇起卦**与 Web Audio 古币/五声泛音；
  - **完整变卦推演**：本卦 → 之卦（动爻演变）、互卦、错卦、综卦，严格对应**邵雍《伏羲六十四卦方图》与 1703 年莱布尼茨 6-Bit 编码**；
  - **经典 64 卦顺序表**：支持文王顺序 `1–64` 与伏羲二进制 `0–63` 切换；
  - **高清签卡导出**：前端原生 Canvas 实时绘制 `900×1440` 黑金卦象签卡 PNG。

---

## 架构概览

```mermaid
flowchart LR
  Raw["data/raw/*.json<br/>258 Curated Guides & L1-L4"] --> Idx["tools/build-indexes.mjs"]
  Bulk["OpenAlex / Wikidata /<br/>Europe PMC / Crossref"] --> Idx
  Idx --> Shards["data/shards/*.json<br/>curated-index & search"]
  Idx --> GalBuild["tools/build-galaxy.mjs"]
  GalBuild --> Bin["WebGL2 Binary Buffers<br/>galaxy-points / pick / clusters"]
  Shards --> App1["index.html<br/>分层交互百科 + 微实验"]
  Bin --> App2["galaxy.html<br/>百万星海 3D HDR"]
  YEngine["yijing/engine.js<br/>Zero-DOM 64-Hex Engine"] --> App3["yijing/index.html<br/>独立黑金六十四卦象数仪"]
  App1 & App2 & App3 --> Deploy["tools/build-netlify.mjs<br/>dist-netlify/ (~11.4 MB)"]
```

---

## 快速开始

本项目前端**零构建、零 `node_modules` 依赖**，只需 Node.js `>= 18` 或任意静态服务器即可运行。

### 1. 克隆仓库并运行自检
```bash
git clone https://github.com/liyuance62-dot/human-knowledge-3d.git
cd human-knowledge-3d
npm test
```

### 2. 本地启动服务

**Windows (PowerShell，内置 `/api/translate` 中文论文导读代理)：**
```powershell
npm run serve
# 或直接执行：
powershell -ExecutionPolicy Bypass -File tools/serve.ps1 -Port 8766
```

**macOS / Linux（任意静态服务器，例如 Python）：**
```bash
python3 -m http.server 8766
```

启动后在浏览器访问：
- 分层交互百科：`http://localhost:8766/index.html`
- 百万星海 3D 全景：`http://localhost:8766/galaxy.html`
- 独立黑金《周易》起卦仪：`http://localhost:8766/yijing/`

> **注**：为保持 Git 仓库轻量（`< 5 MB`），超过 100 万条节点编译出的二进制星场缓存与 15,061 个分片 JSON 未直接提交到仓库。克隆后如需在本地生成完整 117 万星海二进制索引，请运行：
> ```bash
> npm run build:indexes
> npm run build:galaxy
> ```
> 如需生成可直接部署至 Netlify / Cloudflare Pages 的精简高帧率静态包（`dist-netlify/`）：
> ```bash
> npm run build:netlify
> ```

---

## 目录结构

```text
human-knowledge-3d/
├── index.html                  # 分层知识星域交互百科入口
├── galaxy.html                 # 百万星海 WebGL2 HDR 3D 全景入口
├── assets/
│   ├── atlas.css               # 铂银天文台 × 瑞士锐角视觉样式系统
│   ├── atlas-core.js           # 共享状态、《诗云》序幕、航线与搜索内核
│   └── lab-yijing.js           # 百科内嵌微实验 #01：周易六十四卦与二进制推演仪
├── yijing/                     # 独立黑金《周易》六十四卦手机/桌面网页子应用
│   ├── index.html              # 60 FPS 黑金粒子画布、三币起卦、64卦表、6维星环与签卡导出
│   ├── yijing.css              # 黑绒 × 熔金 × 黛蓝双色锐角样式表
│   ├── engine.js               # 零 DOM 纯函数 64 卦象数与莱布尼茨 6-Bit 引擎
│   └── vibe-stage.js           # 零依赖 6 维超立方体 / 分形 / 螺旋星环生成式视觉引擎
├── data/
│   ├── raw/                    # 12 大星系精编中文百科与核心架构源数据
│   ├── trails.json             # 8 条跨星系文明漫游航线（56 站）
│   ├── constellations.json     # 8 座人类文明星座连星定义
│   └── manifest.json           # 星域总清单与统计元数据
├── tools/
│   ├── serve.ps1               # 本地静态 HTTP 服务与论文摘要中文翻译中继
│   ├── build-indexes.mjs       # 汇总百科与开源档案，生成分片与搜索索引
│   ├── build-galaxy.mjs        # 编译 117 万星 WebGL2 GPU 二进制缓冲
│   ├── build-netlify.mjs       # 分层聚类抽稀，构建 ~11.4 MB 高帧率线上包
│   ├── verify-repo.mjs         # 自动化校验脚本（npm test / GitHub Actions）
│   └── fetch-*.mjs             # OpenAlex / Wikidata / Europe PMC / Crossref 采集脚本
├── docs/images/                # README 展示截图
├── CHANGELOG.md                # v1.0 → v4.3 完整演进记录
├── CONTRIBUTING.md             # 贡献指南
└── LICENSE                     # MIT 开源协议与开放数据声明
```

---

## 开源协议与数据致谢

- 本项目源代码基于 [MIT License](./LICENSE) 开源。
- 底层百万学术与实证星海元数据源自公开 CC0 / 开放获取档案：**Wikidata**、**Wikimedia Commons**、**OpenAlex**、**Europe PMC (EMBL-EBI)** 与 **Crossref**。
- `/yijing/` 模块定位为**中国传统经典象数文化交互体验与哲学研习工具**，所有起卦记录仅保留于用户本地浏览器。
