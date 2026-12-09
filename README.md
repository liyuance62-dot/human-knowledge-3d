# 人类历史知识体系 · 3D 宇宙超级大地图（v3.0 百万星海全宇宙版）

## 当前实装规模（全部 12 大知识星系完整实装 · 零编造）
- **总唯一知识节点**：**1,169,337 条**（跨多源严格 ID + DOI 去重，剔除 159,975 条跨库重复，零孤儿节点）
  - `L1` 顶层知识星系：`12` 个独立旋臂超级星系
  - `L2` 一级学科：`75` 个
  - `L3` 中文二级分支：`159` 个
  - `L4` 专题、旗舰期刊与文明类别：`2,334` 个
  - `L5` 历史时代星团：`15,882` 个
  - `L6` 实证知识恒星（论文 + 非论文文明词条）：`1,150,875` 颗
- **十二大知识星系实装分布**：
  - 生命、医学与心智科学 (`l1-life`)：**297,188**
  - 物理、化学与宇宙地球 (`l1-phys`)：**212,643**
  - 工程技术与传统营造工艺 (`l1-eng`)：**140,204**
  - 社会、历史与制度科学 (`l1-soc`)：**116,099**
  - 计算、信息与人工智能 (`l1-comp`)：**101,431**
  - 数学、逻辑与形式科学 (`l1-math`)：**79,284**
  - 语言、文学与艺术美学 (`l1-art`)：**68,987**
  - 交叉前沿与元知识体系 (`l1-meta`)：**54,409**
  - 哲学与形而上学 (`l1-phil`)：**42,574**
  - 原始、神话与口传知识 (`l1-origin`)：**28,994**
  - 宗教与灵性传统 (`l1-rel`)：**21,412**
  - 玄秘、术数与历史前科学 (`l1-eso`)：**6,112**

## 核心技术架构（v3.0 百万星海 60 FPS）
- **十二星系超星系团 WebGL HDR 引擎** (`galaxy.html`)：内环 4 大超级星系 + 外环 8 大文明与前沿星系，支持 Dual-Kawase 光学泛光、ACES 电影级色调映射、赫罗图星色温度、近景 3D 自发光等离子恒星与星际微尘背景。
- **零 OOM 二进制拾取与 200× 空间包围球剔除**：用 `8.9 MB` 的 `galaxy-pick.bin` + `347 KB` 的 `galaxy-clusters.bin`（14,797 个空间包围球）彻底替代 165 MB 单体 JSON，配合视距 LOD 锁定（远锁星群、近摘恒星、`Alt` 穿透摘星）与按需分片懒加载。
- **多态知识原子卡片** (`assets/atlas-core.js`)：完整支持学术论文（`paper`）以及非论文人类文明节点（建筑遗存 `artifact`、工艺 `craft`、艺术文学 `work`、典籍 `canon`、定理 `theorem`、制度历史 `institution`、神话母题 `motif`、被替代假说 `hypothesis`），携带 Wikimedia Commons 开源实物缩略图与跨语言共识度。
- **三级百万秒搜体系**：`search-core.json`（L1–L4 同步毫秒搜）+ `search-hot.json`（12 大星系均衡 Top 30,000 热门地标热层）+ `search-chunks/`（117 块全量深度检索，命中后 3D 镜头直接跃迁至精确单星）。

## 立即打开浏览

在 PowerShell 中启动本地静态服务：
```powershell
powershell -ExecutionPolicy Bypass -File d:\human-knowledge-3d\tools\serve.ps1 -Port 8766
```
浏览器访问：
- 分层星域视图：`http://localhost:8766/index.html`
- 百万星海全景：`http://localhost:8766/galaxy.html`

## 数据采集与编译工具链
1. `tools/fetch-wikidata-humanities.mjs`：Wikidata SPARQL（CC0）抓取 28 类非论文人类文明词条（古建遗存、世界遗产、传世名画雕塑、文学名著、电影、语言、哲学家、宗教圣地、历史帝国、法典条约、数学定理、物理定律、被替代假说、百科全书）。
2. `tools/fetch-openalex-comp100k.mjs`、`tools/fetch-openalex-universe.mjs`、`tools/fetch-openalex-wave2.mjs`：OpenAlex（CC0）全学科高引学术地标。
3. `tools/fetch-europepmc-life.mjs`：Europe PMC / PubMed（EMBL-EBI CC0）20 大生物医学与神经科学专题文献。
4. `tools/fetch-crossref-journals.mjs`、`tools/fetch-crossref-universe.mjs`：Crossref（CC0）61 本人类顶级旗舰期刊（*Nature / Science / PNAS / The Lancet / NEJM / Cell / Neuron / PRL / JACS / Annals of Mathematics / Econometrica / Mind / Isis* 等）与跨学科 DOI 文献。
5. `node --max-old-space-size=6144 tools/build-indexes.mjs`：优先级跨源 ID + DOI 去重、孤儿清理，输出 `manifest.json`、15,038 个分片 JSON、时间轴与三级搜索索引。
6. `node --max-old-space-size=6144 tools/build-galaxy.mjs`：编译 1,169,337 颗星的 12 星系超星系团 GPU 二进制缓冲（`galaxy-points.bin` / `galaxy-pick.bin` / `galaxy-clusters.bin` / `galaxy-nebula.bin` / `galaxy-edges.bin`）。

## 开源数据声明
全部元数据均源自公开 CC0 / 开放获取知识图谱与学术索引：**Wikidata**、**Wikimedia Commons**、**OpenAlex**、**Europe PMC (EMBL-EBI)** 与 **Crossref**。各条目原文及多媒体再分发许可请以对应溯源链接为准。
