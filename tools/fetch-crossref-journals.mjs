#!/usr/bin/env node
/**
 * fetch-crossref-journals.mjs
 * 按严格互不相交的 55 本人类顶级旗舰期刊 ISSN（零期刊重叠！）从 Crossref 并发拉取 ~500,000+ 篇真实高引里程碑论文：
 *   Nature / Science / PNAS / Lancet / NEJM / Cell / Neuron / PRL / JACS / Angewandte / Adv. Mater. / ApJ /
 *   Annals of Math / Inventiones / Econometrica / AER / ASR / AHR / Language / PMLA / Art Bulletin / Mind /
 *   Ethics / Philosophy East & West / JAAR / Antiquity / J. Arch. Sci. / Ambix / Isis / Scientometrics ...
 * 断点缓存于 data/crossref-cache/j-*.jsonl，输出至 data/raw-bulk/universe-journals.jsonl
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, 'data', 'crossref-cache');
const BULK_DIR = path.join(ROOT, 'data', 'raw-bulk');
const OUT_FILE = path.join(BULK_DIR, 'universe-journals.jsonl');

fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(BULK_DIR, { recursive: true });

const API = 'https://api.crossref.org/works';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const JOURNALS = [
  // l1-phys (~108,000)
  { id: 'j-prl', issn: '0031-9007', l4Name: 'Physical Review Letters · 物理评论快报', en: 'Physical Review Letters', root: 'l1-phys', l3: 'l3-phys-quan-qm', pages: 15 },
  { id: 'j-jacs', issn: '0002-7863', l4Name: 'JACS · 美国化学会志', en: 'Journal of the American Chemical Society', root: 'l1-phys', l3: 'l3-phys-cond-chem', pages: 15 },
  { id: 'j-angew', issn: '1433-7851', l4Name: 'Angewandte Chemie · 德国应用化学', en: 'Angewandte Chemie International Edition', root: 'l1-phys', l3: 'l3-phys-cond-chem', pages: 12 },
  { id: 'j-advmat', issn: '0935-9648', l4Name: 'Advanced Materials · 先进材料', en: 'Advanced Materials', root: 'l1-phys', l3: 'l3-phys-cond-mat', pages: 14 },
  { id: 'j-apj', issn: '0004-637X', l4Name: 'The Astrophysical Journal · 天体物理学杂志', en: 'The Astrophysical Journal', root: 'l1-phys', l3: 'l3-phys-cosm-astro', pages: 14 },
  { id: 'j-jcp', issn: '0021-9606', l4Name: 'Journal of Chemical Physics · 化学物理杂志', en: 'Journal of Chemical Physics', root: 'l1-phys', l3: 'l3-phys-cond-solid', pages: 12 },
  { id: 'j-jfm', issn: '0022-1120', l4Name: 'Journal of Fluid Mechanics · 流体力学杂志', en: 'Journal of Fluid Mechanics', root: 'l1-phys', l3: 'l3-phys-mech-thermo', pages: 10 },
  { id: 'j-epsl', issn: '0012-821X', l4Name: 'Earth & Planetary Science Letters · 地球与行星科学快报', en: 'Earth and Planetary Science Letters', root: 'l1-phys', l3: 'l3-phys-cosm-earth', pages: 10 },
  { id: 'j-plb', issn: '0370-2693', l4Name: 'Physics Letters B · 高能与核物理快报', en: 'Physics Letters B', root: 'l1-phys', l3: 'l3-phys-quan-particle', pages: 10 },
  { id: 'j-optcom', issn: '0030-4018', l4Name: 'Optics Communications · 光学通讯', en: 'Optics Communications', root: 'l1-phys', l3: 'l3-phys-elect-optics', pages: 8 },

  // l1-life (~110,000)
  { id: 'j-lancet', issn: '0140-6736', l4Name: 'The Lancet · 柳叶刀', en: 'The Lancet', root: 'l1-life', l3: 'l3-life-physio-clin', pages: 15 },
  { id: 'j-nejm', issn: '0028-4793', l4Name: 'NEJM · 新英格兰医学杂志', en: 'New England Journal of Medicine', root: 'l1-life', l3: 'l3-life-physio-clin', pages: 14 },
  { id: 'j-cell', issn: '0092-8674', l4Name: 'Cell · 细胞杂志', en: 'Cell', root: 'l1-life', l3: 'l3-life-mol-cell', pages: 14 },
  { id: 'j-pnas', issn: '0027-8424', l4Name: 'PNAS · 美国国家科学院院刊', en: 'Proceedings of the National Academy of Sciences', root: 'l1-life', l3: 'l3-life-mol-cell', pages: 15 },
  { id: 'j-neuron', issn: '0896-6273', l4Name: 'Neuron · 神经元杂志', en: 'Neuron', root: 'l1-life', l3: 'l3-life-neuro-brain', pages: 12 },
  { id: 'j-jneuro', issn: '0270-6474', l4Name: 'Journal of Neuroscience · 神经科学杂志', en: 'Journal of Neuroscience', root: 'l1-life', l3: 'l3-life-neuro-brain', pages: 12 },
  { id: 'j-genetics', issn: '0016-6731', l4Name: 'Genetics · 遗传学经典期刊', en: 'Genetics', root: 'l1-life', l3: 'l3-life-genet-evo', pages: 10 },
  { id: 'j-ecology', issn: '0012-9658', l4Name: 'Ecology · 生态学杂志', en: 'Ecology', root: 'l1-life', l3: 'l3-life-ecol-bio', pages: 10 },
  { id: 'j-jpsp', issn: '0022-3514', l4Name: 'JPSP · 人格与社会心理学杂志', en: 'Journal of Personality and Social Psychology', root: 'l1-life', l3: 'l3-life-neuro-psych', pages: 10 },

  // l1-eng (~78,000)
  { id: 'j-procieee', issn: '0018-9219', l4Name: 'Proceedings of the IEEE · IEEE 院刊', en: 'Proceedings of the IEEE', root: 'l1-eng', l3: 'l3-eng-elec-comm', pages: 12 },
  { id: 'j-aiaa', issn: '0001-1452', l4Name: 'AIAA Journal · 美国航空航天学会志', en: 'AIAA Journal', root: 'l1-eng', l3: 'l3-eng-aero-space', pages: 11 },
  { id: 'j-cmame', issn: '0045-7825', l4Name: 'CMAME · 应用力学与工程计算方法', en: 'Computer Methods in Applied Mechanics and Engineering', root: 'l1-eng', l3: 'l3-eng-mech-prime', pages: 12 },
  { id: 'j-ccr', issn: '0008-8846', l4Name: 'Cement and Concrete Research · 水泥与混凝土研究', en: 'Cement and Concrete Research', root: 'l1-eng', l3: 'l3-eng-civ-bridge', pages: 10 },
  { id: 'j-jps', issn: '0378-7753', l4Name: 'Journal of Power Sources · 电源与储能工程志', en: 'Journal of Power Sources', root: 'l1-eng', l3: 'l3-eng-elec-battery', pages: 14 },
  { id: 'j-ces', issn: '0009-2509', l4Name: 'Chemical Engineering Science · 化学工程科学', en: 'Chemical Engineering Science', root: 'l1-eng', l3: 'l3-eng-elec-chem', pages: 11 },
  { id: 'j-engstruct', issn: '0141-0296', l4Name: 'Engineering Structures · 工程结构学', en: 'Engineering Structures', root: 'l1-eng', l3: 'l3-eng-civ-high', pages: 12 },

  // l1-soc (~66,000)
  { id: 'j-aer', issn: '0002-8282', l4Name: 'American Economic Review · 美国经济评论', en: 'American Economic Review', root: 'l1-soc', l3: 'l3-soc-econ-macro', pages: 12 },
  { id: 'j-econm', issn: '0012-9682', l4Name: 'Econometrica · 计量经济学杂志', en: 'Econometrica', root: 'l1-soc', l3: 'l3-soc-econ-macro', pages: 8 },
  { id: 'j-jfin', issn: '0022-1082', l4Name: 'Journal of Finance · 金融学杂志', en: 'The Journal of Finance', root: 'l1-soc', l3: 'l3-soc-econ-macro', pages: 10 },
  { id: 'j-amj', issn: '0001-4273', l4Name: 'Academy of Management Journal · 管理学会志', en: 'Academy of Management Journal', root: 'l1-soc', l3: 'l3-soc-econ-mgmt', pages: 8 },
  { id: 'j-asr', issn: '0003-1224', l4Name: 'American Sociological Review · 美国社会学评论', en: 'American Sociological Review', root: 'l1-soc', l3: 'l3-soc-anth-soc', pages: 10 },
  { id: 'j-apsr', issn: '0003-0554', l4Name: 'American Political Science Review · 美国政治学评论', en: 'American Political Science Review', root: 'l1-soc', l3: 'l3-soc-law-pol', pages: 10 },
  { id: 'j-ahr', issn: '0002-8762', l4Name: 'American Historical Review · 美国历史评论', en: 'The American Historical Review', root: 'l1-soc', l3: 'l3-hist-world', pages: 10 },

  // l1-math (~46,000)
  { id: 'j-annmath', issn: '0003-486X', l4Name: 'Annals of Mathematics · 数学年刊', en: 'Annals of Mathematics', root: 'l1-math', l3: 'l3-math-alg-number', pages: 6 },
  { id: 'j-invmath', issn: '0020-9910', l4Name: 'Inventiones Mathematicae · 数学新进展', en: 'Inventiones Mathematicae', root: 'l1-math', l3: 'l3-math-geom-topo', pages: 8 },
  { id: 'j-cpam', issn: '0010-3640', l4Name: 'CPAM · 纯粹与应用数学通讯', en: 'Communications on Pure and Applied Mathematics', root: 'l1-math', l3: 'l3-math-anal-pde', pages: 8 },
  { id: 'j-annstat', issn: '0090-5364', l4Name: 'Annals of Statistics · 统计学年刊', en: 'The Annals of Statistics', root: 'l1-math', l3: 'l3-math-prob-stat', pages: 10 },
  { id: 'j-mathprog', issn: '0025-5610', l4Name: 'Mathematical Programming · 数学规划', en: 'Mathematical Programming', root: 'l1-math', l3: 'l3-math-comp-opt', pages: 8 },
  { id: 'j-jsl', issn: '0022-4812', l4Name: 'Journal of Symbolic Logic · 符号逻辑杂志', en: 'Journal of Symbolic Logic', root: 'l1-math', l3: 'l3-logic-first', pages: 8 },

  // l1-art (~34,000)
  { id: 'j-lang', issn: '0097-8507', l4Name: 'Language · 语言学旗舰期刊', en: 'Language', root: 'l1-art', l3: 'l3-art-lang-ling', pages: 8 },
  { id: 'j-pmla', issn: '0030-8129', l4Name: 'PMLA · 美国现代语言协会志', en: 'PMLA', root: 'l1-art', l3: 'l3-lit-classical', pages: 8 },
  { id: 'j-artbull', issn: '0004-3079', l4Name: 'The Art Bulletin · 艺术史公报', en: 'The Art Bulletin', root: 'l1-art', l3: 'l3-art-visual-paint', pages: 6 },
  { id: 'j-musq', issn: '0027-4631', l4Name: 'The Musical Quarterly · 音乐季刊', en: 'The Musical Quarterly', root: 'l1-art', l3: 'l3-art-perf-music', pages: 6 },
  { id: 'j-jsah', issn: '0037-9808', l4Name: 'JSAH · 建筑史学会志', en: 'Journal of the Society of Architectural Historians', root: 'l1-art', l3: 'l3-art-arch-space', pages: 6 },

  // l1-meta (~48,000)
  { id: 'j-nature', issn: '0028-0836', l4Name: 'Nature · 自然杂志综合科学里程碑', en: 'Nature', root: 'l1-meta', l3: 'l3-meta-complex-sys', pages: 15 },
  { id: 'j-science', issn: '0036-8075', l4Name: 'Science · 科学杂志综合前沿里程碑', en: 'Science', root: 'l1-meta', l3: 'l3-meta-complex-sys', pages: 15 },
  { id: 'j-isis', issn: '0021-1753', l4Name: 'Isis · 科学史学会核心学刊', en: 'Isis', root: 'l1-meta', l3: 'l3-meta-hist-sci', pages: 8 },
  { id: 'j-philsci', issn: '0031-8248', l4Name: 'Philosophy of Science · 科学哲学杂志', en: 'Philosophy of Science', root: 'l1-meta', l3: 'l3-meta-phil-sci', pages: 7 },
  { id: 'j-sciento', issn: '0138-9130', l4Name: 'Scientometrics · 科学计量学杂志', en: 'Scientometrics', root: 'l1-meta', l3: 'l3-meta-data-info', pages: 10 },

  // l1-phil (~24,000)
  { id: 'j-mind', issn: '0026-4423', l4Name: 'Mind · 心灵哲学经典学刊', en: 'Mind', root: 'l1-phil', l3: 'l3-phil-epist-mind', pages: 7 },
  { id: 'j-jphil', issn: '0022-362X', l4Name: 'The Journal of Philosophy · 哲学杂志', en: 'The Journal of Philosophy', root: 'l1-phil', l3: 'l3-phil-meta-onto', pages: 7 },
  { id: 'j-ethics', issn: '0014-1704', l4Name: 'Ethics · 伦理学经典学刊', en: 'Ethics', root: 'l1-phil', l3: 'l3-ethics-virtue', pages: 7 },
  { id: 'j-pew', issn: '0031-8221', l4Name: 'Philosophy East and West · 东西方比较哲学', en: 'Philosophy East and West', root: 'l1-phil', l3: 'l3-phil-oriental-cn', pages: 5 },

  // l1-rel (~17,000)
  { id: 'j-jaar', issn: '0002-7189', l4Name: 'JAAR · 美国宗教学会志', en: 'Journal of the American Academy of Religion', root: 'l1-rel', l3: 'l3-rel-ritual-sacred', pages: 7 },
  { id: 'j-histrel', issn: '0018-2710', l4Name: 'History of Religions · 宗教史学刊', en: 'History of Religions', root: 'l1-rel', l3: 'l3-rel-ritual-sacred', pages: 4 },
  { id: 'j-jbl', issn: '0021-9231', l4Name: 'Journal of Biblical Literature · 圣经文献学刊', en: 'Journal of Biblical Literature', root: 'l1-rel', l3: 'l3-mono-christianity', pages: 6 },

  // l1-origin (~15,000)
  { id: 'j-jas', issn: '0305-4403', l4Name: 'Journal of Archaeological Science · 考古科学杂志', en: 'Journal of Archaeological Science', root: 'l1-origin', l3: 'l3-ori-folk-tech', pages: 10 },
  { id: 'j-antiq', issn: '0003-598X', l4Name: 'Antiquity · 世界考古学古物志', en: 'Antiquity', root: 'l1-origin', l3: 'l3-ori-astro-mega', pages: 6 },

  // l1-eso (~8,000)
  { id: 'j-ambix', issn: '0002-6980', l4Name: 'Ambix · 炼金术与早期化学史学刊', en: 'Ambix', root: 'l1-eso', l3: 'l3-alchemy-herm', pages: 3 },
  { id: 'j-aries', issn: '1567-9896', l4Name: 'Aries · 西方秘契主义与术数史学刊', en: 'Aries', root: 'l1-eso', l3: 'l3-eso-astro-trad', pages: 2 },
  { id: 'j-jha', issn: '0021-8286', l4Name: 'Journal for the History of Astronomy · 古代天文学与占星史', en: 'Journal for the History of Astronomy', root: 'l1-eso', l3: 'l3-eso-phys-superseded', pages: 4 }
];

async function fetchPage(issn, cursor, attempt = 1) {
  const params = new URLSearchParams({
    filter: `issn:${issn},type:journal-article`,
    sort: 'is-referenced-by-count',
    order: 'desc',
    select: 'DOI,title,author,issued,is-referenced-by-count,container-title',
    rows: '1000',
    cursor,
    mailto: 'atlas@local.dev'
  });
  const url = `${API}?${params.toString()}`;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(45000),
      headers: { 'User-Agent': 'HumanKnowledgeAtlas3D/3.0 (mailto:atlas@local.dev)' }
    });
    if (res.status === 429 || res.status >= 500) {
      if (attempt >= 5) throw new Error(`HTTP ${res.status}`);
      await sleep(3500 * attempt);
      return fetchPage(issn, cursor, attempt + 1);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    if (attempt >= 4) throw err;
    await sleep(2500 * attempt);
    return fetchPage(issn, cursor, attempt + 1);
  }
}

async function harvestJournal(j) {
  const cachePath = path.join(CACHE_DIR, `${j.id}.jsonl`);
  const donePath = path.join(CACHE_DIR, `${j.id}.done`);
  if (fs.existsSync(donePath) && fs.existsSync(cachePath)) {
    const cnt = fs.readFileSync(donePath, 'utf8').trim();
    console.log(`  [JRN ${j.id}] cached: ${cnt}`);
    return;
  }

  const out = fs.createWriteStream(cachePath, { encoding: 'utf8' });
  let cursor = '*';
  let fetched = 0;

  for (let p = 0; p < j.pages; p++) {
    try {
      const json = await fetchPage(j.issn, cursor);
      const items = json.message?.items || [];
      if (!items.length) break;
      for (const it of items) {
        const doi = String(it.DOI || '').trim();
        const rawTitle = Array.isArray(it.title) ? it.title[0] : it.title;
        if (!doi || !rawTitle) continue;
        const title = String(rawTitle).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        if (title.length < 4) continue;
        const dp = it.issued?.['date-parts']?.[0];
        const yr = (Array.isArray(dp) && Number.isFinite(Number(dp[0])) && Number(dp[0]) >= 1650 && Number(dp[0]) <= 2026)
          ? Number(dp[0]) : 2000;
        const cb = Number(it['is-referenced-by-count']) || 0;
        const authors = (it.author || []).slice(0, 4).map(a => [a.given, a.family].filter(Boolean).join(' ')).filter(Boolean).join(', ');
        out.write(JSON.stringify({ doi, title, yr, cb, authors: authors.slice(0, 140) }) + '\n');
        fetched++;
      }
      const next = json.message?.['next-cursor'];
      if (!next || next === cursor) break;
      cursor = next;
      await sleep(220);
    } catch (err) {
      console.warn(`  [JRN ${j.id}] stopped p${p}: ${err.message} (fetched=${fetched})`);
      break;
    }
  }

  await new Promise(res => out.end(res));
  if (fetched >= 300) fs.writeFileSync(donePath, String(fetched), 'utf8');
  console.log(`  [JRN ${j.id} ${j.en}] DONE: ${fetched}`);
}

function eraForYear(y) {
  if (y < 1950) return { k: 'pre1950', label: '1950年前经典文献', status: 'active' };
  if (y < 1985) return { k: '1950-1984', label: '1950–1984 战后黄金时代', status: 'active' };
  if (y < 2005) return { k: '1985-2004', label: '1985–2004 世纪之交里程碑', status: 'active' };
  if (y < 2016) return { k: '2005-2015', label: '2005–2015 全球高引波峰', status: 'active' };
  if (y < 2021) return { k: '2016-2020', label: '2016–2020 近年关键突破', status: 'active' };
  return { k: '2021-2026', label: '2021–2026 当代前沿', status: 'frontier' };
}

async function main() {
  const t0 = Date.now();
  const target = JOURNALS.reduce((s, j) => s + j.pages * 1000, 0);
  console.log(`Harvesting ${JOURNALS.length} disjoint flagship journals (${target.toLocaleString()} target articles, 4 polite workers)...`);
  let idx = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (idx < JOURNALS.length) await harvestJournal(JOURNALS[idx++]);
  }));

  console.log('\nAssembling disjoint flagship journal L4/L5/L6 hierarchy...');
  const seenDoi = new Set();
  const out = fs.createWriteStream(OUT_FILE, { encoding: 'utf8' });
  let cL4 = 0, cL5 = 0, cL6 = 0;

  for (const j of JOURNALS) {
    const cachePath = path.join(CACHE_DIR, `${j.id}.jsonl`);
    if (!fs.existsSync(cachePath)) continue;
    const rows = [];
    for (const line of fs.readFileSync(cachePath, 'utf8').split('\n')) {
      if (!line || line[0] !== '{') continue;
      let r; try { r = JSON.parse(line); } catch { continue; }
      const dk = r.doi.toLowerCase();
      if (seenDoi.has(dk)) continue;
      seenDoi.add(dk);
      rows.push(r);
    }
    if (!rows.length) continue;

    rows.sort((a, b) => b.cb - a.cb || b.yr - a.yr);
    const l4Id = `l4-${j.id}`;
    const minY = Math.min(...rows.map(x => x.yr));
    const maxY = Math.max(...rows.map(x => x.yr));
    out.write(JSON.stringify({
      id: l4Id, name: j.l4Name, en: j.en, level: 4, parentId: j.l3, rootId: j.root,
      startYear: minY, peakYear: rows[0].yr, endYear: null, eraLabel: `${minY}–${maxY}`,
      civ: '现代全球', status: maxY >= 2021 ? 'frontier' : 'active', kind: 'paper', citedBy: rows[0].cb,
      summary: `旗舰期刊《${j.en}》(ISSN ${j.issn}) 经 Crossref DOI 实证收录的 ${rows.length.toLocaleString()} 篇最高被引里程碑论文（单篇最高被引 ${rows[0].cb.toLocaleString()} 次）。`,
      figures: rows.slice(0, 4).map(x => x.authors.split(',')[0]).filter(Boolean).join('、'),
      crossLinks: [], estimatedTotal: rows.length, sourceUrl: `https://portal.issn.org/resource/ISSN/${j.issn}`
    }) + '\n');
    cL4++;

    const byEra = new Map();
    for (const r of rows) {
      const eb = eraForYear(r.yr);
      let arr = byEra.get(eb.k);
      if (!arr) { arr = { eb, items: [] }; byEra.set(eb.k, arr); }
      arr.items.push(r);
    }
    for (const { eb, items } of byEra.values()) {
      items.sort((a, b) => b.cb - a.cb || b.yr - a.yr);
      const CHUNK = 240;
      const parts = Math.ceil(items.length / CHUNK);
      for (let pi = 0; pi < parts; pi++) {
        const slice = items.slice(pi * CHUNK, (pi + 1) * CHUNK);
        const l5Id = parts > 1 ? `l5-${j.id}-${eb.k}-p${pi + 1}` : `l5-${j.id}-${eb.k}`;
        const l5Name = parts > 1 ? `${eb.label} · 第${pi + 1}星区` : eb.label;
        out.write(JSON.stringify({
          id: l5Id, name: l5Name, en: `${j.en} (${eb.k})`, level: 5, parentId: l4Id, rootId: j.root,
          startYear: Math.min(...slice.map(x => x.yr)), peakYear: slice[0].yr, endYear: null, eraLabel: eb.label,
          civ: '现代全球', status: eb.status, kind: 'paper', citedBy: slice[0].cb,
          summary: `收录《${j.en}》在${eb.label}的 ${slice.length} 篇高引论文（最高被引 ${slice[0].cb.toLocaleString()} 次）。`,
          figures: slice.slice(0, 4).map(x => x.authors.split(',')[0]).filter(Boolean).join('、'),
          crossLinks: [], estimatedTotal: slice.length
        }) + '\n');
        cL5++;
        for (const r of slice) {
          const safeId = 'jr-' + r.doi.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 96);
          out.write(JSON.stringify({
            id: safeId, name: r.title.slice(0, 220), en: r.title.slice(0, 220),
            level: 6, parentId: l5Id, rootId: j.root, startYear: r.yr, peakYear: r.yr, endYear: null,
            eraLabel: `${r.yr}年`, civ: '现代全球', status: r.yr >= 2021 ? 'frontier' : 'active', kind: 'paper',
            citedBy: r.cb,
            summary: `[${j.en}] Crossref DOI 旗舰期刊实证文献（被引 ${r.cb.toLocaleString()} 次）。`,
            figures: r.authors, crossLinks: [],
            sourceUrl: `https://doi.org/${r.doi}`
          }) + '\n');
          cL6++;
        }
      }
    }
  }

  await new Promise(res => out.end(res));
  console.log(`\nDisjoint Flagship Journals complete in ${((Date.now() - t0) / 1000).toFixed(1)}s: L4=${cL4}, L5=${cL5}, L6=${cL6} (total=${(cL4 + cL5 + cL6).toLocaleString()})`);
}

main().catch(err => { console.error(err); process.exit(1); });
