#!/usr/bin/env node
/**
 * fetch-openalex-universe.mjs
 * 从全球开放学术数据库 OpenAlex (CC0) 按高引排序拉取全宇宙其余 11 大知识星系的顶级学术地标：
 *   - 覆盖物理/化学/材料/地球、生命/医学/神经/心理/农林/药理、社会/经济/管理、工程/能源/化工、
 *     数学/决策、艺术/人文/哲学/宗教/历史、环境/可持续等 17 个 OpenAlex 一级学科
 *   - 单日免费额度内精确控流（默认 880 页 × 200 = ~176,000 篇人类最高被引经典论文，支持 OPENALEX_API_KEY 自动扩容）
 *   - 按 primary_topic 自动聚类为 L4 主题，再按历史年代自动切片为 <=240 节点的 L5 星团，
 *     完整断点缓存于 data/openalex-universe-cache/，汇总输出 data/raw-bulk/universe-openalex.jsonl
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, 'data', 'openalex-universe-cache');
const BULK_DIR = path.join(ROOT, 'data', 'raw-bulk');
const OUT_FILE = path.join(BULK_DIR, 'universe-openalex.jsonl');

fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(BULK_DIR, { recursive: true });

const API_KEY = process.env.OPENALEX_API_KEY || '';
const BASE = 'https://api.openalex.org';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 21 non-CS OpenAlex fields, using standard page=1..45 (max 9,000/field, ~780 total reqs = ~156,000 top-cited landmarks)
const FIELD_PLANS = [
  { fieldId: 31, name: 'Physics and Astronomy', pages: 45, defaultRoot: 'l1-phys', defaultL3: 'l3-phys-quan-qm' },
  { fieldId: 16, name: 'Chemistry', pages: 45, defaultRoot: 'l1-phys', defaultL3: 'l3-phys-cond-chem' },
  { fieldId: 25, name: 'Materials Science', pages: 40, defaultRoot: 'l1-phys', defaultL3: 'l3-phys-cond-mat' },
  { fieldId: 19, name: 'Earth and Planetary Sciences', pages: 35, defaultRoot: 'l1-phys', defaultL3: 'l3-phys-cosm-earth' },

  { fieldId: 27, name: 'Medicine', pages: 45, defaultRoot: 'l1-life', defaultL3: 'l3-life-physio-clin' },
  { fieldId: 13, name: 'Biochemistry, Genetics and Molecular Biology', pages: 45, defaultRoot: 'l1-life', defaultL3: 'l3-life-mol-cell' },
  { fieldId: 28, name: 'Neuroscience', pages: 35, defaultRoot: 'l1-life', defaultL3: 'l3-life-neuro-brain' },
  { fieldId: 24, name: 'Immunology and Microbiology', pages: 25, defaultRoot: 'l1-life', defaultL3: 'l3-life-mol-immuno' },
  { fieldId: 32, name: 'Psychology', pages: 35, defaultRoot: 'l1-life', defaultL3: 'l3-life-neuro-psych' },
  { fieldId: 11, name: 'Agricultural and Biological Sciences', pages: 35, defaultRoot: 'l1-life', defaultL3: 'l3-life-ecol-bio' },
  { fieldId: 30, name: 'Pharmacology, Toxicology and Pharmaceutics', pages: 15, defaultRoot: 'l1-life', defaultL3: 'l3-life-physio-pharm' },

  { fieldId: 33, name: 'Social Sciences', pages: 45, defaultRoot: 'l1-soc', defaultL3: 'l3-soc-anth-soc' },
  { fieldId: 20, name: 'Economics, Econometrics and Finance', pages: 40, defaultRoot: 'l1-soc', defaultL3: 'l3-soc-econ-macro' },
  { fieldId: 14, name: 'Business, Management and Accounting', pages: 35, defaultRoot: 'l1-soc', defaultL3: 'l3-soc-econ-mgmt' },

  { fieldId: 22, name: 'Engineering', pages: 45, defaultRoot: 'l1-eng', defaultL3: 'l3-eng-mech-prime' },
  { fieldId: 21, name: 'Energy', pages: 25, defaultRoot: 'l1-eng', defaultL3: 'l3-eng-elec-grid' },
  { fieldId: 15, name: 'Chemical Engineering', pages: 15, defaultRoot: 'l1-eng', defaultL3: 'l3-eng-elec-chem' },

  { fieldId: 26, name: 'Mathematics', pages: 45, defaultRoot: 'l1-math', defaultL3: 'l3-math-anal-pde' },
  { fieldId: 18, name: 'Decision Sciences', pages: 15, defaultRoot: 'l1-math', defaultL3: 'l3-math-comp-opt' },

  { fieldId: 12, name: 'Arts and Humanities', pages: 45, defaultRoot: 'l1-art', defaultL3: 'l3-art-crit-theory' },
  { fieldId: 23, name: 'Environmental Science', pages: 30, defaultRoot: 'l1-meta', defaultL3: 'l3-meta-data-info' }
];

// Route OpenAlex topic/subfield cleanly into our verified Chinese L3 taxonomy
function routeTopicToL3(fieldId, topicName, subfieldName) {
  const t = `${topicName || ''} ${subfieldName || ''}`.toLowerCase();

  if (fieldId === 31) {
    if (/astro|cosmolog|galaxy|star|planet|exoplanet|pulsar|black hole|dark matter|supernova/.test(t)) return { root: 'l1-phys', l3: 'l3-phys-cosm-astro' };
    if (/relativ|gravit|spacetime|hawking|string theory/.test(t)) return { root: 'l1-phys', l3: 'l3-phys-rel-gr' };
    if (/nuclear|particle|quark|hadron|neutrino|higgs|collider|high energy|cern|boson/.test(t)) return { root: 'l1-phys', l3: 'l3-phys-quan-particle' };
    if (/optic|laser|photon|metamaterial|plasmon|spectroscop|fiber/.test(t)) return { root: 'l1-phys', l3: 'l3-phys-elect-optics' };
    if (/condensed|superconduct|topolog|graphene|magnet|ferro|semiconductor|solid state|crystal/.test(t)) return { root: 'l1-phys', l3: 'l3-phys-cond-solid' };
    if (/plasma|electromagnet|antenna|microwave|field theory/.test(t)) return { root: 'l1-phys', l3: 'l3-phys-elect-maxwell' };
    if (/fluid|turbul|thermo|statistical|entropy|heat|acoustic|non-equilibrium/.test(t)) return { root: 'l1-phys', l3: 'l3-phys-mech-thermo' };
    if (/quantum|entangl|atomic|molecular/.test(t)) return { root: 'l1-phys', l3: 'l3-phys-quan-qm' };
    return { root: 'l1-phys', l3: 'l3-phys-mech-newton' };
  }
  if (fieldId === 16) return { root: 'l1-phys', l3: 'l3-phys-cond-chem' };
  if (fieldId === 25) return { root: 'l1-phys', l3: 'l3-phys-cond-mat' };
  if (fieldId === 19) return { root: 'l1-phys', l3: 'l3-phys-cosm-earth' };

  if (fieldId === 27) return { root: 'l1-life', l3: 'l3-life-physio-clin' };
  if (fieldId === 30) return { root: 'l1-life', l3: 'l3-life-physio-pharm' };
  if (fieldId === 24) return { root: 'l1-life', l3: 'l3-life-mol-immuno' };
  if (fieldId === 28) return { root: 'l1-life', l3: 'l3-life-neuro-brain' };
  if (fieldId === 32) return { root: 'l1-life', l3: 'l3-life-neuro-psych' };
  if (fieldId === 13) {
    if (/bioinform|computational|proteom|sequence|alphafold|systems biology/.test(t)) return { root: 'l1-life', l3: 'l3-life-bioinf-comp' };
    if (/genet|genom|crispr|epigenet|rna|dna|transcrip|mutat/.test(t)) return { root: 'l1-life', l3: 'l3-life-genet-crispr' };
    if (/evolut|phylogen/.test(t)) return { root: 'l1-life', l3: 'l3-life-genet-evo' };
    return { root: 'l1-life', l3: 'l3-life-mol-cell' };
  }
  if (fieldId === 11) {
    if (/evolut|phylogen|speciat|paleont|darwin/.test(t)) return { root: 'l1-life', l3: 'l3-life-genet-evo' };
    return { root: 'l1-life', l3: 'l3-life-ecol-bio' };
  }

  if (fieldId === 20) return { root: 'l1-soc', l3: 'l3-soc-econ-macro' };
  if (fieldId === 14) return { root: 'l1-soc', l3: 'l3-soc-econ-mgmt' };
  if (fieldId === 33) {
    if (/law|legal|politic|govern|policy|international relation|constitut|democra|war/.test(t)) return { root: 'l1-soc', l3: 'l3-soc-law-pol' };
    if (/educat|pedagog|school|media|communicat|journalis|literacy/.test(t)) return { root: 'l1-soc', l3: 'l3-soc-edu-media' };
    if (/geograph|urban|city|spatial|regional|transport|planning|housing/.test(t)) return { root: 'l1-soc', l3: 'l3-soc-geo-urban' };
    if (/archaeol|prehist|paleolith|neolith|megalith/.test(t)) return { root: 'l1-origin', l3: 'l3-ori-folk-tech' };
    if (/linguist|language|phonol|syntax|semant/.test(t)) return { root: 'l1-art', l3: 'l3-art-lang-ling' };
    if (/scientometr|bibliometr|library|information science|complex/.test(t)) return { root: 'l1-meta', l3: 'l3-meta-data-info' };
    return { root: 'l1-soc', l3: 'l3-soc-anth-soc' };
  }

  if (fieldId === 22) {
    if (/civil|structur|bridge|concrete|earthquake|geotech|tunnel|building/.test(t)) return { root: 'l1-eng', l3: 'l3-eng-civ-bridge' };
    if (/aerospace|aircraft|spacecraft|rocket|propulsion|aerodynam|satellite|flight/.test(t)) return { root: 'l1-eng', l3: 'l3-eng-aero-space' };
    if (/robot|control|mechatron|automation|autonomous|manufactur/.test(t)) return { root: 'l1-eng', l3: 'l3-eng-mech-robot' };
    if (/semiconductor|vlsi|microelectron|cmos|transistor|chip|sensor|mems/.test(t)) return { root: 'l1-eng', l3: 'l3-eng-elec-semi' };
    if (/wireless|telecom|signal|antenna|radar|5g|communication/.test(t)) return { root: 'l1-eng', l3: 'l3-eng-elec-comm' };
    if (/water|hydraul|hydrolog|coastal|ocean|marine/.test(t)) return { root: 'l1-eng', l3: 'l3-eng-civ-water' };
    if (/power|grid|electric|motor|battery|solar|wind|energy/.test(t)) return { root: 'l1-eng', l3: 'l3-eng-elec-grid' };
    if (/automotive|vehicle|rail|traffic/.test(t)) return { root: 'l1-eng', l3: 'l3-eng-aero-auto' };
    return { root: 'l1-eng', l3: 'l3-eng-mech-prime' };
  }
  if (fieldId === 21) {
    if (/battery|lithium|fuel cell|supercapacitor|storage|hydrogen/.test(t)) return { root: 'l1-eng', l3: 'l3-eng-elec-battery' };
    return { root: 'l1-eng', l3: 'l3-eng-elec-grid' };
  }
  if (fieldId === 15) return { root: 'l1-eng', l3: 'l3-eng-elec-chem' };

  if (fieldId === 26) {
    if (/logic|set theory|model theory|proof|computab/.test(t)) return { root: 'l1-math', l3: 'l3-logic-first' };
    if (/algebra|number theory|group|ring|field|galois|prime|combinator|graph theory/.test(t)) return { root: 'l1-math', l3: 'l3-math-alg-number' };
    if (/geometr|topolog|manifold|riemann|knot|homolog/.test(t)) return { root: 'l1-math', l3: 'l3-math-geom-topo' };
    if (/probab|statist|stochast|markov|bayesian|random/.test(t)) return { root: 'l1-math', l3: 'l3-math-prob-stat' };
    if (/numerical|optimiz|computational|control|game theory|operation/.test(t)) return { root: 'l1-math', l3: 'l3-math-comp-opt' };
    return { root: 'l1-math', l3: 'l3-math-anal-pde' };
  }
  if (fieldId === 18) return { root: 'l1-math', l3: 'l3-math-comp-opt' };

  if (fieldId === 12) {
    if (/philosoph|ethic|epistemol|metaphys|ontolog|phenomenol|kant|aristotle|plato|hegel|confuci/.test(t)) {
      if (/ethic|moral|virtue|bioethic/.test(t)) return { root: 'l1-phil', l3: 'l3-ethics-virtue' };
      if (/chinese|east asian|confuci|dao|buddhist phil|indian/.test(t)) return { root: 'l1-phil', l3: 'l3-phil-oriental-cn' };
      if (/politic|justice|social/.test(t)) return { root: 'l1-phil', l3: 'l3-phil-pol-social' };
      if (/science|scientific|paradigm|kuhn|popper/.test(t)) return { root: 'l1-meta', l3: 'l3-meta-phil-sci' };
      return { root: 'l1-phil', l3: 'l3-phil-meta-onto' };
    }
    if (/relig|theolog|bibl|christian|islam|buddhis|hindu|juda|sacred|church|mystic/.test(t)) {
      if (/christian|bibl|church|catholic|protestant/.test(t)) return { root: 'l1-rel', l3: 'l3-mono-christianity' };
      if (/islam|quran|muslim|sufi/.test(t)) return { root: 'l1-rel', l3: 'l3-mono-islam' };
      if (/buddhis|zen/.test(t)) return { root: 'l1-rel', l3: 'l3-dharma-buddhism' };
      return { root: 'l1-rel', l3: 'l3-rel-ritual-sacred' };
    }
    if (/myth|folklore|oral|shaman|totem|ancient|archaeol|prehist/.test(t)) return { root: 'l1-origin', l3: 'l3-ori-oral-folklore' };
    if (/alchem|astrol|esoter|occult|magic|divinat|hermetic/.test(t)) return { root: 'l1-eso', l3: 'l3-eso-astro-trad' };
    if (/history of science|history of tech/.test(t)) return { root: 'l1-meta', l3: 'l3-meta-hist-sci' };
    if (/history|historical|empire|dynasty|colonial|medieval|renaissance|war/.test(t)) return { root: 'l1-soc', l3: 'l3-hist-world' };
    if (/music|opera|theatre|theater|film|cinema|dance|perform/.test(t)) return { root: 'l1-art', l3: 'l3-art-perf-music' };
    if (/literat|poetry|novel|fiction|narrative|shakespeare|classic/.test(t)) return { root: 'l1-art', l3: 'l3-lit-classical' };
    if (/linguist|language|translation|philolog|rhetoric/.test(t)) return { root: 'l1-art', l3: 'l3-art-lang-ling' };
    if (/architect|urban design|landscape|interior/.test(t)) return { root: 'l1-art', l3: 'l3-art-arch-space' };
    if (/paint|sculpt|visual art|museum|photograph|design|art history/.test(t)) return { root: 'l1-art', l3: 'l3-art-visual-paint' };
    return { root: 'l1-art', l3: 'l3-art-crit-theory' };
  }

  if (fieldId === 23) {
    if (/complex|network|system|sustainab|climate policy|life cycle|footprint|circular|governance/.test(t)) return { root: 'l1-meta', l3: 'l3-meta-data-info' };
    if (/climate|atmospher|hydrolog|ocean|soil|geochem/.test(t)) return { root: 'l1-phys', l3: 'l3-phys-cosm-earth' };
    return { root: 'l1-life', l3: 'l3-life-ecol-bio' };
  }

  return { root: 'l1-meta', l3: 'l3-meta-complex-sys' };
}

let rateLimitLow = false;

async function fetchJsonWithRetry(url, attempt = 1) {
  const fullUrl = API_KEY ? `${url}&api_key=${encodeURIComponent(API_KEY)}` : url;
  try {
    const res = await fetch(fullUrl, {
      signal: AbortSignal.timeout(30000),
      headers: { 'User-Agent': 'HumanKnowledgeAtlas3D/3.0 (mailto:atlas@local.dev)' }
    });
    const remHeader = res.headers.get('x-ratelimit-remaining');
    if (remHeader !== null && Number(remHeader) <= 12 && !API_KEY) {
      rateLimitLow = true;
    }
    if (res.status === 429) {
      if (attempt >= 3 || rateLimitLow) { rateLimitLow = true; throw new Error('RATE_LIMIT'); }
      await sleep(3000 * attempt);
      return fetchJsonWithRetry(url, attempt + 1);
    }
    if (res.status >= 500) {
      if (attempt >= 5) throw new Error(`HTTP ${res.status}`);
      await sleep(2000 * attempt);
      return fetchJsonWithRetry(url, attempt + 1);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return { json, remaining: remHeader };
  } catch (err) {
    if (err.message === 'RATE_LIMIT') throw err;
    if (attempt >= 4) throw err;
    await sleep(1500 * attempt);
    return fetchJsonWithRetry(url, attempt + 1);
  }
}

async function fetchFieldWorks(plan) {
  const cachePath = path.join(CACHE_DIR, `field-${plan.fieldId}.jsonl`);
  const donePath = path.join(CACHE_DIR, `field-${plan.fieldId}.done`);
  if (fs.existsSync(donePath) && fs.existsSync(cachePath)) {
    const lines = fs.readFileSync(cachePath, 'utf8').split('\n').filter(Boolean);
    console.log(`  [OA F${plan.fieldId} ${plan.name}] cached: ${lines.length}`);
    return cachePath;
  }

  const out = fs.createWriteStream(cachePath, { encoding: 'utf8' });
  let fetched = 0;
  let lastRem = '?';
  const select = 'id,doi,display_name,publication_year,cited_by_count,primary_topic,authorships,primary_location';

  for (let p = 0; p < plan.pages; p++) {
    if (rateLimitLow) {
      console.warn(`  [OA F${plan.fieldId}] stopping cleanly near daily quota (rem=${lastRem}) at ${fetched} works`);
      break;
    }
    const url = `${BASE}/works?filter=primary_topic.field.id:${plan.fieldId},cited_by_count:>5&sort=cited_by_count:desc&per-page=200&page=${p + 1}&select=${select}`;
    try {
      const { json, remaining } = await fetchJsonWithRetry(url);
      if (remaining !== null) lastRem = remaining;
      const results = json.results || [];
      if (!results.length) break;
      for (const w of results) {
        if (!w.id || !w.display_name) continue;
        const oid = w.id.split('/').pop();
        const title = String(w.display_name).replace(/\s+/g, ' ').trim();
        if (!title || title.length < 3) continue;
        const yr = Number(w.publication_year) || 2000;
        const cb = Number(w.cited_by_count) || 0;
        const doi = w.doi ? String(w.doi).replace(/^https?:\/\/doi\.org\//i, '').trim() : '';
        const authors = (w.authorships || []).slice(0, 4).map(a => a.author?.display_name).filter(Boolean).join(', ');
        const venue = w.primary_location?.source?.display_name || '';
        const pt = w.primary_topic || {};
        const tid = pt.id ? pt.id.split('/').pop() : `F${plan.fieldId}`;
        const tname = pt.display_name || plan.name;
        const sname = pt.subfield?.display_name || '';
        out.write(JSON.stringify({ oid, doi, title, yr, cb, authors, venue, tid, tname, sname, fid: plan.fieldId }) + '\n');
        fetched++;
      }
      if ((p + 1) % 15 === 0) {
        console.log(`  [OA F${plan.fieldId}] ${fetched}/${plan.pages * 200} (rem=${lastRem})`);
      }
      await sleep(100);
    } catch (err) {
      console.warn(`  [OA F${plan.fieldId}] page ${p + 1} stopped: ${err.message} (fetched=${fetched})`);
      break;
    }
  }

  await new Promise(res => out.end(res));
  if (fetched >= Math.min(2000, plan.pages * 150)) {
    fs.writeFileSync(donePath, String(fetched), 'utf8');
  }
  console.log(`  [OA F${plan.fieldId} ${plan.name}] DONE: ${fetched} works (rem=${lastRem})`);
  return cachePath;
}

function eraForYear(y) {
  if (y < 1950) return { k: 'pre1950', label: '1950年前经典奠基', status: 'active' };
  if (y < 1990) return { k: '1950-1989', label: '1950–1989 现代学科成型', status: 'active' };
  if (y < 2005) return { k: '1990-2004', label: '1990–2004 世纪之交突破', status: 'active' };
  if (y < 2015) return { k: '2005-2014', label: '2005–2014 全球高引浪潮', status: 'active' };
  if (y < 2021) return { k: '2015-2020', label: '2015–2020 近年核心进展', status: 'active' };
  return { k: '2021-2026', label: '2021–2026 当代最前沿', status: 'frontier' };
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      await fn(cur);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const t0 = Date.now();
  console.log(`Harvesting OpenAlex 17 non-CS fields (${FIELD_PLANS.reduce((s, p) => s + p.pages * 200, 0).toLocaleString()} target landmarks)...`);
  await runPool(FIELD_PLANS, 4, fetchFieldWorks);

  console.log('\nAssembling OpenAlex L4/L5/L6 hierarchy...');
  const seenOid = new Set();
  const seenDoi = new Set();
  const byTopic = new Map(); // tid -> { tid, tname, sname, fid, root, l3, works: [] }

  for (const plan of FIELD_PLANS) {
    const cachePath = path.join(CACHE_DIR, `field-${plan.fieldId}.jsonl`);
    if (!fs.existsSync(cachePath)) continue;
    const lines = fs.readFileSync(cachePath, 'utf8').split('\n');
    for (const line of lines) {
      if (!line || line[0] !== '{') continue;
      let w;
      try { w = JSON.parse(line); } catch { continue; }
      if (seenOid.has(w.oid)) continue;
      const dKey = w.doi ? w.doi.toLowerCase() : '';
      if (dKey && seenDoi.has(dKey)) continue;
      seenOid.add(w.oid);
      if (dKey) seenDoi.add(dKey);

      let group = byTopic.get(w.tid);
      if (!group) {
        const routed = routeTopicToL3(w.fid, w.tname, w.sname);
        group = { tid: w.tid, tname: w.tname, sname: w.sname, root: routed.root, l3: routed.l3, works: [] };
        byTopic.set(w.tid, group);
      }
      group.works.push(w);
    }
  }

  // Merge tiny topics (< 15 works) into their parent L3's general OpenAlex L4 bucket so L4 count stays clean
  const finalTopics = new Map();
  for (const g of byTopic.values()) {
    const key = g.works.length >= 18 ? `oa-${g.tid}` : `oa-gen-${g.l3}`;
    let dst = finalTopics.get(key);
    if (!dst) {
      dst = g.works.length >= 18
        ? { id: `l4-${key}`, name: g.tname, en: g.tname, root: g.root, l3: g.l3, works: [] }
        : { id: `l4-${key}`, name: `OpenAlex 高引文献合集`, en: `OpenAlex High-Impact Works`, root: g.root, l3: g.l3, works: [] };
      finalTopics.set(key, dst);
    }
    for (const w of g.works) dst.works.push(w);
  }

  const out = fs.createWriteStream(OUT_FILE, { encoding: 'utf8' });
  let cL4 = 0, cL5 = 0, cL6 = 0;

  for (const t of finalTopics.values()) {
    if (!t.works.length) continue;
    t.works.sort((a, b) => b.cb - a.cb);
    const minY = Math.min(...t.works.map(w => w.yr));
    const maxY = Math.max(...t.works.map(w => w.yr));
    const topCite = t.works[0].cb;

    out.write(JSON.stringify({
      id: t.id, name: t.name, en: t.en, level: 4, parentId: t.l3, rootId: t.root,
      startYear: minY, peakYear: t.works[0].yr, endYear: null, eraLabel: `${minY}–${maxY}`,
      civ: '现代全球', status: maxY >= 2021 ? 'frontier' : 'active', kind: 'paper',
      citedBy: topCite,
      summary: `来自 OpenAlex CC0 开放学术图谱的「${t.name}」高引研究星团，收录 ${t.works.length.toLocaleString()} 篇真实里程碑论文（单篇最高被引 ${topCite.toLocaleString()} 次）。`,
      figures: t.works.slice(0, 5).map(w => w.authors.split(',')[0]).filter(Boolean).join('、'),
      crossLinks: [], estimatedTotal: t.works.length, sourceUrl: 'https://openalex.org/'
    }) + '\n');
    cL4++;

    const byEra = new Map();
    for (const w of t.works) {
      const eb = eraForYear(w.yr);
      let arr = byEra.get(eb.k);
      if (!arr) { arr = { eb, items: [] }; byEra.set(eb.k, arr); }
      arr.items.push(w);
    }

    for (const { eb, items } of byEra.values()) {
      items.sort((a, b) => b.cb - a.cb);
      const CHUNK = 240;
      const parts = Math.ceil(items.length / CHUNK);
      for (let pi = 0; pi < parts; pi++) {
        const slice = items.slice(pi * CHUNK, (pi + 1) * CHUNK);
        const l5Id = parts > 1 ? `l5-${t.id.slice(3)}-${eb.k}-p${pi + 1}` : `l5-${t.id.slice(3)}-${eb.k}`;
        const l5Name = parts > 1 ? `${eb.label} · 第${pi + 1}星区` : eb.label;
        out.write(JSON.stringify({
          id: l5Id, name: l5Name, en: `${t.en} (${eb.k})`, level: 5, parentId: t.id, rootId: t.root,
          startYear: Math.min(...slice.map(x => x.yr)), peakYear: slice[0].yr, endYear: null, eraLabel: eb.label,
          civ: '现代全球', status: eb.status, kind: 'paper', citedBy: slice[0].cb,
          summary: `收录「${t.name}」在${eb.label}的 ${slice.length} 篇高引学术论文（最高被引 ${slice[0].cb.toLocaleString()} 次）。`,
          figures: slice.slice(0, 5).map(x => x.authors.split(',')[0]).filter(Boolean).join('、'),
          crossLinks: [], estimatedTotal: slice.length
        }) + '\n');
        cL5++;

        for (const w of slice) {
          out.write(JSON.stringify({
            id: `oa-${w.oid}`,
            name: w.title.slice(0, 220),
            en: w.title.slice(0, 220),
            level: 6,
            parentId: l5Id,
            rootId: t.root,
            startYear: w.yr,
            peakYear: w.yr,
            endYear: null,
            eraLabel: `${w.yr}年`,
            civ: '现代全球',
            status: w.yr >= 2021 ? 'frontier' : 'active',
            kind: 'paper',
            citedBy: w.cb,
            summary: `[${t.name}]${w.venue ? ` 发表于 ${w.venue}，` : ' '}真实学术引用 ${w.cb.toLocaleString()} 次。`,
            figures: w.authors.slice(0, 140),
            crossLinks: [],
            sourceUrl: w.doi ? `https://doi.org/${w.doi}` : `https://openalex.org/${w.oid}`
          }) + '\n');
          cL6++;
        }
      }
    }
  }

  await new Promise(res => out.end(res));
  console.log(`\nOpenAlex Universe complete in ${((Date.now() - t0) / 1000).toFixed(1)}s: L4=${cL4}, L5=${cL5}, L6=${cL6} (total=${(cL4 + cL5 + cL6).toLocaleString()})`);
}

main().catch(err => { console.error(err); process.exit(1); });
