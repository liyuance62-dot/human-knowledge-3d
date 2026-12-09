#!/usr/bin/env node
/**
 * fetch-wikidata-humanities.mjs
 * 通过 Wikidata SPARQL（CC0 开源协议）批量拉取非论文类人类文明知识原子：
 *   - 建筑遗存、古建桥梁、科学发明、传世画作、文学名著、交响乐/歌剧、电影、哲学典籍与思想、
 *     宗教经典与圣地、历史事件、法典条约、古代帝国与制度、神话人物/母题、数学定理、物理定律、被替代前科学假说
 *   - 原生携带中英文名称、精确公元前/后年代、跨语言维基词条数 sitelinks（归一化为 weight 0-100）、
 *     Wikimedia Commons 开源缩略图与 Wikidata/Wikipedia 溯源链接
 *   - 断点缓存至 data/wikidata-cache/，汇总输出至 data/raw-bulk/wikidata-civilization.jsonl
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, 'data', 'wikidata-cache');
const BULK_DIR = path.join(ROOT, 'data', 'raw-bulk');
const OUT_FILE = path.join(BULK_DIR, 'wikidata-civilization.jsonl');

fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(BULK_DIR, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const WDQS = 'https://query.wikidata.org/sparql';

// 28 high-signal non-paper civilization categories mapped straight into our L1->L2->L3 tree
const CATEGORIES = [
  // l1-origin (Prehistoric, Mythic & Oral)
  { id: 'wd-megalith', l4Name: '世界巨石遗址与史前观象遗存', en: 'Megalithic & Archaeoastronomical Sites', l3: 'l3-ori-astro-mega', root: 'l1-origin', kind: 'artifact', status: 'tradition', minSL: 5, limit: 1800,
    where: '{ ?item wdt:P31 wd:Q839954. } UNION { ?item wdt:P31 wd:Q2142654. }', dateProps: ['wdt:P571', 'wdt:P580'] },
  { id: 'wd-myth-deity', l4Name: '世界神话神祇与创世母题谱系', en: 'World Mythological Deities & Figures', l3: 'l3-myth-creation', root: 'l1-origin', kind: 'motif', status: 'tradition', minSL: 8, limit: 2500,
    where: '{ ?item wdt:P31 wd:Q22989102. } UNION { ?item wdt:P31 wd:Q178885. } UNION { ?item wdt:P31 wd:Q11688446. }', dateProps: ['wdt:P571'] },
  { id: 'wd-folklore', l4Name: '世界神话史诗、民间传说与口传叙事', en: 'Myths, Epics & Folklore Traditions', l3: 'l3-ori-oral-folklore', root: 'l1-origin', kind: 'motif', status: 'tradition', minSL: 6, limit: 2000,
    where: '{ ?item wdt:P31 wd:Q12827256. } UNION { ?item wdt:P31 wd:Q699. } UNION { ?item wdt:P31 wd:Q37484. }', dateProps: ['wdt:P577', 'wdt:P571'] },
  { id: 'wd-writing', l4Name: '人类早期文字与世界书写系统', en: 'Ancient & World Writing Systems', l3: 'l3-ori-folk-tech', root: 'l1-origin', kind: 'artifact', status: 'tradition', minSL: 8, limit: 1500,
    where: '{ ?item wdt:P31 wd:Q8192. } UNION { ?item wdt:P31 wd:Q1191702. } UNION { ?item wdt:P31 wd:Q9779. }', dateProps: ['wdt:P571', 'wdt:P580'] },

  // l1-phil (Philosophy & Metaphysics)
  { id: 'wd-phil-concept', l4Name: '哲学核心概念、思想实验与学派', en: 'Philosophical Concepts, Schools & Thought Experiments', l3: 'l3-phil-meta-onto', root: 'l1-phil', kind: 'canon', status: 'active', minSL: 6, limit: 2500,
    where: '{ ?item wdt:P31 wd:Q33104279. } UNION { ?item wdt:P31 wd:Q1387659. } UNION { ?item wdt:P31 wd:Q147027. }', dateProps: ['wdt:P571', 'wdt:P577'] },
  { id: 'wd-phil-works', l4Name: '人类哲学传世典籍与论著', en: 'Canonical Philosophical Treatises', l3: 'l3-phil-epist-mind', root: 'l1-phil', kind: 'canon', status: 'tradition', minSL: 6, limit: 2200,
    where: '{ ?item wdt:P31 wd:Q2188189. } UNION { ?item wdt:P31 wd:Q47461344; wdt:P136 wd:Q5891. } UNION { ?item wdt:P31 wd:Q7725634; wdt:P921 wd:Q5891. }', dateProps: ['wdt:P577', 'wdt:P571'] },
  { id: 'wd-philosophers', l4Name: '古今中外哲学家与思想宗师', en: 'Philosophers & Thinkers Across Civilizations', l3: 'l3-phil-oriental-cn', root: 'l1-phil', kind: 'canon', status: 'tradition', minSL: 18, limit: 2500,
    where: '?item wdt:P31 wd:Q5; wdt:P106 wd:Q4964182.', dateProps: ['wdt:P569'] },

  // l1-rel (Religion & Spirituality)
  { id: 'wd-rel-scripture', l4Name: '世界宗教经典、圣典与经卷', en: 'Sacred Scriptures & Religious Texts', l3: 'l3-rel-ritual-sacred', root: 'l1-rel', kind: 'canon', status: 'tradition', minSL: 6, limit: 2200,
    where: '{ ?item wdt:P31 wd:Q179461. } UNION { ?item wdt:P31 wd:Q21522864. } UNION { ?item wdt:P31 wd:Q179726. }', dateProps: ['wdt:P577', 'wdt:P571'] },
  { id: 'wd-rel-temples', l4Name: '世界寺塔、大教堂、清真寺与神圣建筑', en: 'Temples, Cathedrals, Mosques & Sacred Monuments', l3: 'l3-rel-ritual-sacred', root: 'l1-rel', kind: 'artifact', status: 'tradition', minSL: 12, limit: 3000,
    where: '{ ?item wdt:P31 wd:Q2977. } UNION { ?item wdt:P31 wd:Q32815. } UNION { ?item wdt:P31 wd:Q5393308. } UNION { ?item wdt:P31 wd:Q44539. }', dateProps: ['wdt:P571'] },
  { id: 'wd-rel-traditions', l4Name: '世界宗教宗派、灵修传统与神学运动', en: 'Religious Denominations & Spiritual Movements', l3: 'l3-rel-myst-dao', root: 'l1-rel', kind: 'canon', status: 'tradition', minSL: 8, limit: 2200,
    where: '{ ?item wdt:P31 wd:Q9174. } UNION { ?item wdt:P31 wd:Q13414953. } UNION { ?item wdt:P31 wd:Q1530022. }', dateProps: ['wdt:P571'] },

  // l1-eng (Engineering, Ancient Architecture & Traditional Craft)
  { id: 'wd-unesco-arch', l4Name: '世界文化遗产古建与营造杰作', en: 'UNESCO World Heritage Architectural Monuments', l3: 'l3-eng-w-roman', root: 'l1-eng', kind: 'artifact', status: 'tradition', minSL: 10, limit: 2500,
    where: '?item wdt:P1435 wd:Q9259.', dateProps: ['wdt:P571', 'wdt:P580'] },
  { id: 'wd-cn-heritage', l4Name: '中国古代建筑遗存、楼阁桥梁与名胜营造', en: 'Historic Chinese & East Asian Architecture', l3: 'l3-eng-cn-wood', root: 'l1-eng', kind: 'artifact', status: 'tradition', minSL: 4, limit: 2500,
    where: '{ ?item wdt:P1435 wd:Q1049730. } UNION { ?item wdt:P31 wd:Q199451. }', dateProps: ['wdt:P571'] },
  { id: 'wd-bridges', l4Name: '世界古今著名桥梁、拱桥与悬索工程', en: 'Historic & Modern Bridges Worldwide', l3: 'l3-eng-civ-bridge', root: 'l1-eng', kind: 'artifact', status: 'active', minSL: 12, limit: 2200,
    where: '{ ?item wdt:P31 wd:Q12280. } UNION { ?item wdt:P31 wd:Q12570. } UNION { ?item wdt:P31 wd:Q158438. }', dateProps: ['wdt:P571', 'wdt:P1619'] },
  { id: 'wd-inventions', l4Name: '人类工程发明、机械装置与材料工艺里程碑', en: 'Historic Inventions & Engineering Milestones', l3: 'l3-eng-mech-prime', root: 'l1-eng', kind: 'craft', status: 'active', minSL: 10, limit: 2500,
    where: '{ ?item wdt:P31 wd:Q14208553. } UNION { ?item wdt:P31 wd:Q11019. }', dateProps: ['wdt:P571', 'wdt:P575'] },
  { id: 'wd-spacecraft', l4Name: '人类航天器、运载火箭与深空探测器谱系', en: 'Spacecraft, Launch Vehicles & Space Probes', l3: 'l3-eng-aero-deep', root: 'l1-eng', kind: 'artifact', status: 'frontier', minSL: 10, limit: 2200,
    where: '{ ?item wdt:P31 wd:Q40218. } UNION { ?item wdt:P31 wd:Q26529. } UNION { ?item wdt:P31 wd:Q697175. }', dateProps: ['wdt:P619', 'wdt:P571'] },

  // l1-art (Language, Literature & Arts)
  { id: 'wd-paintings', l4Name: '世界传世名画与视觉艺术杰作', en: 'Masterpiece Paintings Across History', l3: 'l3-art-visual-paint', root: 'l1-art', kind: 'work', status: 'tradition', minSL: 10, limit: 3500,
    where: '?item wdt:P31 wd:Q3305213.', dateProps: ['wdt:P571'] },
  { id: 'wd-sculptures', l4Name: '世界经典雕塑与造型艺术遗珍', en: 'Classic Sculptures & Statues', l3: 'l3-art-visual-paint', root: 'l1-art', kind: 'work', status: 'tradition', minSL: 8, limit: 2000,
    where: '{ ?item wdt:P31 wd:Q860861. } UNION { ?item wdt:P31 wd:Q179700. }', dateProps: ['wdt:P571'] },
  { id: 'wd-literature', l4Name: '世界经典文学名著、史诗与长篇小说', en: 'World Literary Classics & Masterpieces', l3: 'l3-lit-classical', root: 'l1-art', kind: 'work', status: 'tradition', minSL: 18, limit: 3500,
    where: '{ ?item wdt:P31 wd:Q7725634. } UNION { ?item wdt:P31 wd:Q8261. }', dateProps: ['wdt:P577', 'wdt:P571'] },
  { id: 'wd-music', l4Name: '世界古典音乐、交响曲、歌剧与名曲', en: 'Classical Symphonies, Operas & Musical Works', l3: 'l3-art-perf-music', root: 'l1-art', kind: 'work', status: 'tradition', minSL: 10, limit: 3000,
    where: '{ ?item wdt:P31 wd:Q1344. } UNION { ?item wdt:P31 wd:Q9734. } UNION { ?item wdt:P31 wd:Q207628. }', dateProps: ['wdt:P571', 'wdt:P577'] },
  { id: 'wd-cinema', l4Name: '世界影史里程碑电影与戏剧杰作', en: 'Landmark Films & Theatrical Works', l3: 'l3-art-perf-music', root: 'l1-art', kind: 'work', status: 'active', minSL: 35, limit: 3000,
    where: '{ ?item wdt:P31 wd:Q11424. } UNION { ?item wdt:P31 wd:Q25379. }', dateProps: ['wdt:P577'] },
  { id: 'wd-languages', l4Name: '世界人类自然语言与语系谱系', en: 'Human Languages & Linguistic Families', l3: 'l3-art-lang-ling', root: 'l1-art', kind: 'work', status: 'active', minSL: 18, limit: 2500,
    where: '{ ?item wdt:P31 wd:Q34770. } UNION { ?item wdt:P31 wd:Q25295. }', dateProps: ['wdt:P571'] },

  // l1-soc (Social Sciences, History & Institutions)
  { id: 'wd-hist-events', l4Name: '人类文明转折点：重大历史事件与革命', en: 'Major Historical Events, Wars & Revolutions', l3: 'l3-hist-world', root: 'l1-soc', kind: 'institution', status: 'evolved', minSL: 18, limit: 3500,
    where: '{ ?item wdt:P31 wd:Q1190554. } UNION { ?item wdt:P31 wd:Q178561. } UNION { ?item wdt:P31 wd:Q10931. }', dateProps: ['wdt:P585', 'wdt:P580'] },
  { id: 'wd-empires', l4Name: '历史王朝、古代帝国与文明政体', en: 'Historical Empires, Dynasties & Polities', l3: 'l3-hist-dynasty', root: 'l1-soc', kind: 'institution', status: 'evolved', minSL: 18, limit: 2800,
    where: '?item wdt:P31 wd:Q3024240.', dateProps: ['wdt:P571', 'wdt:P580'] },
  { id: 'wd-treaties-law', l4Name: '世界著名法典、宪法与国际条约', en: 'Historic Legal Codes, Constitutions & Treaties', l3: 'l3-soc-law-pol', root: 'l1-soc', kind: 'institution', status: 'active', minSL: 12, limit: 2500,
    where: '{ ?item wdt:P31 wd:Q131569. } UNION { ?item wdt:P31 wd:Q7755. } UNION { ?item wdt:P31 wd:Q820655. }', dateProps: ['wdt:P571', 'wdt:P585', 'wdt:P577'] },

  // l1-math & l1-phys & l1-eso & l1-meta (Named Theorems, Laws, Superseded Theories, Encyclopedias)
  { id: 'wd-theorems', l4Name: '人类数学经典定理、猜想与悖论全谱', en: 'Mathematical Theorems, Conjectures & Paradoxes', l3: 'l3-math-alg-number', root: 'l1-math', kind: 'theorem', status: 'active', minSL: 6, limit: 3000,
    where: '{ ?item wdt:P31 wd:Q65943. } UNION { ?item wdt:P31 wd:Q319141. } UNION { ?item wdt:P31 wd:Q483372. }', dateProps: ['wdt:P571', 'wdt:P575'] },
  { id: 'wd-phys-laws', l4Name: '物理学定律、化学元素与自然规律发现', en: 'Physical Laws, Chemical Elements & Equations', l3: 'l3-phys-mech-newton', root: 'l1-phys', kind: 'theorem', status: 'active', minSL: 8, limit: 2200,
    where: '{ ?item wdt:P31 wd:Q214070. } UNION { ?item wdt:P31 wd:Q11344. } UNION { ?item wdt:P31 wd:Q17737. }', dateProps: ['wdt:P575', 'wdt:P571'] },
  { id: 'wd-superseded', l4Name: '科学史被替代假说、炼金术与古代术数体系', en: 'Superseded Scientific Theories, Alchemy & Divination', l3: 'l3-eso-phys-superseded', root: 'l1-eso', kind: 'hypothesis', status: 'superseded', minSL: 4, limit: 2000,
    where: '{ ?item wdt:P31 wd:Q4115113. } UNION { ?item wdt:P31 wd:Q28823. } UNION { ?item wdt:P31 wd:Q182290. } UNION { ?item wdt:P31 wd:Q178593. }', dateProps: ['wdt:P571', 'wdt:P575'] },
  { id: 'wd-encyclopedias', l4Name: '人类百科全书、类书、典籍目录与知识工程', en: 'Encyclopedias, Compendia & Knowledge Systems', l3: 'l3-tax-enlight', root: 'l1-meta', kind: 'canon', status: 'active', minSL: 8, limit: 1800,
    where: '{ ?item wdt:P31 wd:Q5292. } UNION { ?item wdt:P31 wd:Q23622. } UNION { ?item wdt:P31 wd:Q13406463. }', dateProps: ['wdt:P577', 'wdt:P571'] }
];

async function querySparql(sparql, attempt = 1) {
  try {
    const res = await fetch(WDQS + '?format=json&query=' + encodeURIComponent(sparql), {
      signal: AbortSignal.timeout(55000),
      headers: {
        'Accept': 'application/sparql-results+json',
        'User-Agent': 'HumanKnowledgeAtlas3D/3.0 (Educational Civilization Atlas; mailto:atlas@local.dev)'
      }
    });
    if (res.status === 429 || res.status >= 500) {
      if (attempt >= 4) throw new Error(`WDQS HTTP ${res.status}`);
      await sleep(4000 * attempt);
      return querySparql(sparql, attempt + 1);
    }
    if (!res.ok) throw new Error(`WDQS HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    if (attempt >= 4) throw err;
    await sleep(3500 * attempt);
    return querySparql(sparql, attempt + 1);
  }
}

function buildQuery(cat) {
  const dp = cat.dateProps[0];
  return `SELECT ?item (SAMPLE(?zh) AS ?zhL) (SAMPLE(?en) AS ?enL) (SAMPLE(?desc) AS ?dL) (MIN(?yr) AS ?y) (SAMPLE(?sl) AS ?s) (SAMPLE(?img) AS ?im) WHERE {
  ${cat.where}
  ?item wikibase:sitelinks ?sl.
  FILTER(?sl >= ${cat.minSL})
  OPTIONAL { ?item ${dp} ?dt. BIND(YEAR(?dt) AS ?yr) }
  OPTIONAL { ?item wdt:P18 ?img. }
  OPTIONAL { ?item rdfs:label ?zh FILTER(LANG(?zh) = "zh") }
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") }
  OPTIONAL { ?item schema:description ?desc FILTER(LANG(?desc) = "zh") }
} GROUP BY ?item ORDER BY DESC(?s) LIMIT ${cat.limit}`;
}

function commonsThumb(uri) {
  if (!uri) return '';
  const m = String(uri).match(/Special:FilePath\/(.+)$/i) || String(uri).match(/\/([^/]+)$/);
  if (!m) return '';
  const fname = decodeURIComponent(m[1]).replace(/ /g, '_');
  if (!/\.(jpe?g|png|webp|svg)$/i.test(fname)) return '';
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fname)}?width=640`;
}

function sitelinksToWeight(sl) {
  // Smooth log-like mapping: sl=5->35, sl=15->55, sl=40->72, sl=100->88, sl=200+->100
  return Math.max(15, Math.min(100, Math.round(18 + Math.log10((sl || 1) + 1) * 35)));
}

function eraBucketForYear(y) {
  if (y < -500) return { k: 'ancient', label: '远古与上古时期（前500年以前）', minY: -50000 };
  if (y < 500)  return { k: 'classical', label: '轴心与古典时期（前500–500）', minY: -500 };
  if (y < 1500) return { k: 'medieval', label: '中古与宋元时期（500–1500）', minY: 500 };
  if (y < 1850) return { k: 'earlymod', label: '近代早期（1500–1850）', minY: 1500 };
  if (y < 1950) return { k: 'modern', label: '工业与近现代（1850–1950）', minY: 1850 };
  return { k: 'contemp', label: '当代文明（1950–2026）', minY: 1950 };
}

async function fetchCategory(cat) {
  const cachePath = path.join(CACHE_DIR, `${cat.id}.json`);
  if (fs.existsSync(cachePath)) {
    const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    if (Array.isArray(cached) && cached.length > 0) {
      console.log(`  [WD ${cat.id}] cached: ${cached.length}`);
      return cached;
    }
  }
  const t0 = Date.now();
  try {
    const data = await querySparql(buildQuery(cat));
    const rows = (data.results?.bindings || []).map(b => {
      const qid = (b.item?.value || '').split('/').pop();
      const zh = (b.zhL?.value || '').trim();
      const en = (b.enL?.value || '').trim();
      const desc = (b.dL?.value || '').trim();
      const yr = b.y?.value !== undefined ? Number(b.y.value) : null;
      const sl = Number(b.s?.value) || cat.minSL;
      const img = commonsThumb(b.im?.value || '');
      return { qid, zh, en, desc, yr: Number.isFinite(yr) && yr >= -50000 && yr <= 2026 ? yr : null, sl, img };
    }).filter(r => r.qid && (r.zh || r.en));
    fs.writeFileSync(cachePath, JSON.stringify(rows), 'utf8');
    console.log(`  [WD ${cat.id}] fetched ${rows.length} atoms in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    await sleep(900);
    return rows;
  } catch (err) {
    console.warn(`  [WD ${cat.id}] FAILED: ${err.message}`);
    return [];
  }
}

async function main() {
  const t0 = Date.now();
  console.log(`Harvesting ${CATEGORIES.length} Wikidata non-paper civilization categories...`);
  const seenQid = new Set();
  const out = fs.createWriteStream(OUT_FILE, { encoding: 'utf8' });
  let totalL4 = 0, totalL5 = 0, totalL6 = 0;

  for (const cat of CATEGORIES) {
    const rows = await fetchCategory(cat);
    const unique = [];
    for (const r of rows) {
      if (seenQid.has(r.qid)) continue;
      seenQid.add(r.qid);
      unique.push(r);
    }
    if (!unique.length) continue;

    const l4Id = `l4-${cat.id}`;
    const years = unique.map(r => r.yr).filter(y => y !== null);
    const minY = years.length ? Math.min(...years) : -500;
    out.write(JSON.stringify({
      id: l4Id, name: cat.l4Name, en: cat.en, level: 4, parentId: cat.l3, rootId: cat.root,
      startYear: minY, peakYear: 1800, endYear: null, eraLabel: minY < 0 ? `公元前${Math.abs(minY)}年至今` : `${minY}年至今`,
      civ: '现代全球', status: cat.status, kind: cat.kind, weight: 82,
      summary: `来自 Wikidata CC0 开放知识图谱的 ${unique.length.toLocaleString()} 项真实${cat.l4Name}词条，按跨语言人类共识度（sitelinks）排序。`,
      figures: unique.slice(0, 6).map(r => r.zh || r.en).join('、'),
      crossLinks: [], estimatedTotal: unique.length, sourceUrl: 'https://www.wikidata.org/'
    }) + '\n');
    totalL4++;

    // Group into historical eras, chunking > 240 items into numbered L5 rings
    const byEra = new Map();
    for (const r of unique) {
      const y = r.yr !== null ? r.yr : (cat.root === 'l1-origin' ? -3000 : 1800);
      const eb = eraBucketForYear(y);
      let arr = byEra.get(eb.k);
      if (!arr) { arr = { eb, items: [] }; byEra.set(eb.k, arr); }
      arr.items.push({ ...r, y });
    }

    for (const { eb, items } of byEra.values()) {
      items.sort((a, b) => b.sl - a.sl || a.y - b.y);
      const CHUNK = 240;
      const parts = Math.ceil(items.length / CHUNK);
      for (let pi = 0; pi < parts; pi++) {
        const slice = items.slice(pi * CHUNK, (pi + 1) * CHUNK);
        const l5Id = parts > 1 ? `l5-${cat.id}-${eb.k}-p${pi + 1}` : `l5-${cat.id}-${eb.k}`;
        const l5Name = parts > 1 ? `${eb.label} · 第${pi + 1}星区` : eb.label;
        const eMinY = Math.min(...slice.map(x => x.y));
        const topSL = slice[0].sl;
        out.write(JSON.stringify({
          id: l5Id, name: l5Name, en: `${cat.en} (${eb.k})`, level: 5, parentId: l4Id, rootId: cat.root,
          startYear: eMinY, peakYear: slice[0].y, endYear: null, eraLabel: eb.label,
          civ: '现代全球', status: cat.status, kind: cat.kind, weight: sitelinksToWeight(topSL),
          summary: `收录「${cat.l4Name}」在${eb.label}的 ${slice.length} 项代表性文明知识原子（最高跨语言维基覆盖 ${topSL} 种语言）。`,
          figures: slice.slice(0, 6).map(x => x.zh || x.en).join('、'),
          crossLinks: [], estimatedTotal: slice.length
        }) + '\n');
        totalL5++;

        for (const r of slice) {
          const name = r.zh || r.en;
          const wt = sitelinksToWeight(r.sl);
          const node = {
            id: `wd-${r.qid}`,
            name,
            en: r.en || name,
            level: 6,
            parentId: l5Id,
            rootId: cat.root,
            startYear: r.y,
            peakYear: r.y,
            endYear: cat.status === 'superseded' ? Math.min(1910, Math.max(r.y + 80, 1850)) : null,
            eraLabel: r.y < 0 ? `公元前${Math.abs(r.y)}年` : `${r.y}年`,
            civ: '现代全球',
            status: cat.status,
            kind: cat.kind,
            weight: wt,
            citedBy: 0,
            summary: r.desc ? `[${cat.l4Name}] ${r.desc}（全球 ${r.sl} 种语言维基百科收录）。` : `[${cat.l4Name}] Wikidata 实证文明节点，全球共被 ${r.sl} 种语言维基百科收录。`,
            figures: r.en && r.en !== name ? r.en : '',
            crossLinks: [],
            sourceUrl: `https://www.wikidata.org/wiki/${r.qid}`
          };
          if (r.img) node.imageUrl = r.img;
          out.write(JSON.stringify(node) + '\n');
          totalL6++;
        }
      }
    }
  }

  await new Promise(res => out.end(res));
  console.log(`\nWikidata harvest complete in ${((Date.now() - t0) / 1000).toFixed(1)}s: L4=${totalL4}, L5=${totalL5}, L6=${totalL6} (total=${(totalL4 + totalL5 + totalL6).toLocaleString()})`);
}

main().catch(err => { console.error(err); process.exit(1); });
