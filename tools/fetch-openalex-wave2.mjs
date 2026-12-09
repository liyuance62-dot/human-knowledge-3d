#!/usr/bin/env node
/**
 * fetch-openalex-wave2.mjs
 * 利用当日 OpenAlex 剩余免费配额（<=195 请求 ≈ 39,000 篇高引论文），
 * 补充生命健康医学（Health Professions/Nursing/Dentistry/Veterinary）与人文/哲学/宗教/历史/考古/艺术专题高引文献，
 * 输出至 data/raw-bulk/universe-openalex-wave2.jsonl
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, 'data', 'openalex-universe-cache');
const BULK_DIR = path.join(ROOT, 'data', 'raw-bulk');
const OUT_FILE = path.join(BULK_DIR, 'universe-openalex-wave2.jsonl');

fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(BULK_DIR, { recursive: true });

const API_KEY = process.env.OPENALEX_API_KEY || '';
const BASE = 'https://api.openalex.org';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 195 total pages -> ~39,000 high-cited works across Health/Life + Humanities/Phil/Rel/History/Origin
const PLANS = [
  { key: 'f36-health', l4Name: '临床康复、医学影像与健康科学', en: 'Health Professions & Medical Imaging', root: 'l1-life', l3: 'l3-life-physio-clin', filter: 'primary_topic.field.id:36,cited_by_count:>5', pages: 35 },
  { key: 'f29-nursing', l4Name: '护理科学、慢病照护与临床护理', en: 'Nursing Science & Clinical Care', root: 'l1-life', l3: 'l3-life-physio-clin', filter: 'primary_topic.field.id:29,cited_by_count:>5', pages: 25 },
  { key: 'f35-dentistry', l4Name: '口腔医学、颌面修复与生物材料', en: 'Dentistry & Oral Medicine', root: 'l1-life', l3: 'l3-life-physio-clin', filter: 'primary_topic.field.id:35,cited_by_count:>5', pages: 20 },
  { key: 'f34-vet', l4Name: '比较医学、动物疾病与生态健康', en: 'Veterinary & Comparative Medicine', root: 'l1-life', l3: 'l3-life-ecol-bio', filter: 'primary_topic.field.id:34,cited_by_count:>5', pages: 15 },

  { key: 'kw-philosophy', l4Name: '当代哲学、伦理学与心灵认识论高引文献', en: 'Philosophy, Ethics & Epistemology (OpenAlex)', root: 'l1-phil', l3: 'l3-phil-meta-onto', filter: 'primary_topic.subfield.id:1211,cited_by_count:>5', pages: 25 },
  { key: 'kw-religion', l4Name: '宗教学、神学与比较宗教高引文献', en: 'Religious Studies & Theology (OpenAlex)', root: 'l1-rel', l3: 'l3-rel-ritual-sacred', filter: 'primary_topic.subfield.id:1212,cited_by_count:>5', pages: 20 },
  { key: 'kw-history', l4Name: '历史学、帝国史与世界文明史高引文献', en: 'World History & Historiography (OpenAlex)', root: 'l1-soc', l3: 'l3-hist-world', filter: 'primary_topic.subfield.id:1202,cited_by_count:>5', pages: 20 },
  { key: 'kw-archaeology', l4Name: '史前考古、文明起源与古代遗址高引文献', en: 'Archaeology & Prehistoric Origins (OpenAlex)', root: 'l1-origin', l3: 'l3-ori-folk-tech', filter: 'primary_topic.subfield.id:1204,cited_by_count:>5', pages: 20 },
  { key: 'kw-linguistics', l4Name: '语言学、文学与比较文化高引文献', en: 'Language, Literature & Classics (OpenAlex)', root: 'l1-art', l3: 'l3-art-lang-ling', filter: 'primary_topic.subfield.id:1203,cited_by_count:>5', pages: 15 }
];

let stopQuota = false;

async function fetchPage(url, attempt = 1) {
  const fullUrl = API_KEY ? `${url}&api_key=${encodeURIComponent(API_KEY)}` : url;
  try {
    const res = await fetch(fullUrl, {
      signal: AbortSignal.timeout(30000),
      headers: { 'User-Agent': 'HumanKnowledgeAtlas3D/3.0 (mailto:atlas@local.dev)' }
    });
    const rem = res.headers.get('x-ratelimit-remaining');
    if (rem !== null && Number(rem) <= 15 && !API_KEY) stopQuota = true;
    if (res.status === 429) { stopQuota = true; throw new Error('RATE_LIMIT'); }
    if (res.status >= 500) {
      if (attempt >= 4) throw new Error(`HTTP ${res.status}`);
      await sleep(2000 * attempt);
      return fetchPage(url, attempt + 1);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { json: await res.json(), rem };
  } catch (err) {
    if (err.message === 'RATE_LIMIT' || attempt >= 3) throw err;
    await sleep(1500 * attempt);
    return fetchPage(url, attempt + 1);
  }
}

async function harvestPlan(plan) {
  const cachePath = path.join(CACHE_DIR, `w2-${plan.key}.jsonl`);
  const donePath = path.join(CACHE_DIR, `w2-${plan.key}.done`);
  if (fs.existsSync(donePath) && fs.existsSync(cachePath)) {
    console.log(`  [OA-W2 ${plan.key}] cached`);
    return;
  }
  const out = fs.createWriteStream(cachePath, { encoding: 'utf8' });
  const select = 'id,doi,display_name,publication_year,cited_by_count,authorships,primary_location';
  let fetched = 0, lastRem = '?';
  for (let p = 0; p < plan.pages; p++) {
    if (stopQuota) break;
    const url = `${BASE}/works?filter=${encodeURIComponent(plan.filter)}&sort=cited_by_count:desc&per-page=200&page=${p + 1}&select=${select}`;
    try {
      const { json, rem } = await fetchPage(url);
      if (rem !== null) lastRem = rem;
      const list = json.results || [];
      if (!list.length) break;
      for (const w of list) {
        if (!w.id || !w.display_name) continue;
        const oid = w.id.split('/').pop();
        const title = String(w.display_name).replace(/\s+/g, ' ').trim();
        if (title.length < 3) continue;
        const yr = Number(w.publication_year) || 2000;
        const cb = Number(w.cited_by_count) || 0;
        const doi = w.doi ? String(w.doi).replace(/^https?:\/\/doi\.org\//i, '').trim() : '';
        const authors = (w.authorships || []).slice(0, 4).map(a => a.author?.display_name).filter(Boolean).join(', ');
        const venue = w.primary_location?.source?.display_name || '';
        out.write(JSON.stringify({ oid, doi, title, yr, cb, authors, venue }) + '\n');
        fetched++;
      }
      await sleep(100);
    } catch (err) {
      console.warn(`  [OA-W2 ${plan.key}] stopped p${p + 1}: ${err.message} (fetched=${fetched})`);
      break;
    }
  }
  await new Promise(res => out.end(res));
  if (fetched >= 400) fs.writeFileSync(donePath, String(fetched), 'utf8');
  console.log(`  [OA-W2 ${plan.key}] DONE: ${fetched} works (rem=${lastRem})`);
}

function eraForYear(y) {
  if (y < 1980) return { k: 'pre1980', label: '1980年前经典奠基', status: 'active' };
  if (y < 2005) return { k: '1980-2004', label: '1980–2004 现代高引核心', status: 'active' };
  if (y < 2016) return { k: '2005-2015', label: '2005–2015 全球研究浪潮', status: 'active' };
  if (y < 2021) return { k: '2016-2020', label: '2016–2020 近年关键突破', status: 'active' };
  return { k: '2021-2026', label: '2021–2026 当代前沿', status: 'frontier' };
}

async function main() {
  const t0 = Date.now();
  console.log(`Harvesting OpenAlex Wave-2 (${PLANS.reduce((s, p) => s + p.pages * 200, 0).toLocaleString()} target)...`);
  let idx = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (idx < PLANS.length) await harvestPlan(PLANS[idx++]);
  }));

  const seenOid = new Set();
  const out = fs.createWriteStream(OUT_FILE, { encoding: 'utf8' });
  let cL4 = 0, cL5 = 0, cL6 = 0;

  for (const plan of PLANS) {
    const cachePath = path.join(CACHE_DIR, `w2-${plan.key}.jsonl`);
    if (!fs.existsSync(cachePath)) continue;
    const rows = [];
    for (const line of fs.readFileSync(cachePath, 'utf8').split('\n')) {
      if (!line || line[0] !== '{') continue;
      let w; try { w = JSON.parse(line); } catch { continue; }
      if (seenOid.has(w.oid)) continue;
      seenOid.add(w.oid);
      rows.push(w);
    }
    if (!rows.length) continue;
    rows.sort((a, b) => b.cb - a.cb);
    const l4Id = `l4-oa-w2-${plan.key}`;
    out.write(JSON.stringify({
      id: l4Id, name: plan.l4Name, en: plan.en, level: 4, parentId: plan.l3, rootId: plan.root,
      startYear: Math.min(...rows.map(x => x.yr)), peakYear: rows[0].yr, endYear: null, eraLabel: `${Math.min(...rows.map(x => x.yr))}–${Math.max(...rows.map(x => x.yr))}`,
      civ: '现代全球', status: 'active', kind: 'paper', citedBy: rows[0].cb,
      summary: `来自 OpenAlex CC0 的 ${rows.length.toLocaleString()} 篇「${plan.l4Name}」高引文献（最高被引 ${rows[0].cb.toLocaleString()} 次）。`,
      figures: rows.slice(0, 4).map(x => x.authors.split(',')[0]).filter(Boolean).join('、'),
      crossLinks: [], estimatedTotal: rows.length, sourceUrl: 'https://openalex.org/'
    }) + '\n');
    cL4++;

    const byEra = new Map();
    for (const w of rows) {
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
        const l5Id = parts > 1 ? `l5-oaw2-${plan.key}-${eb.k}-p${pi + 1}` : `l5-oaw2-${plan.key}-${eb.k}`;
        const l5Name = parts > 1 ? `${eb.label} · 第${pi + 1}星区` : eb.label;
        out.write(JSON.stringify({
          id: l5Id, name: l5Name, en: `${plan.en} (${eb.k})`, level: 5, parentId: l4Id, rootId: plan.root,
          startYear: Math.min(...slice.map(x => x.yr)), peakYear: slice[0].yr, endYear: null, eraLabel: eb.label,
          civ: '现代全球', status: eb.status, kind: 'paper', citedBy: slice[0].cb,
          summary: `收录「${plan.l4Name}」在${eb.label}的 ${slice.length} 篇高引学术论文。`,
          figures: slice.slice(0, 4).map(x => x.authors.split(',')[0]).filter(Boolean).join('、'),
          crossLinks: [], estimatedTotal: slice.length
        }) + '\n');
        cL5++;
        for (const w of slice) {
          out.write(JSON.stringify({
            id: `oa-${w.oid}`, name: w.title.slice(0, 220), en: w.title.slice(0, 220),
            level: 6, parentId: l5Id, rootId: plan.root, startYear: w.yr, peakYear: w.yr, endYear: null,
            eraLabel: `${w.yr}年`, civ: '现代全球', status: w.yr >= 2021 ? 'frontier' : 'active', kind: 'paper',
            citedBy: w.cb,
            summary: `[${plan.l4Name}]${w.venue ? ` 发表于 ${w.venue}，` : ' '}真实学术引用 ${w.cb.toLocaleString()} 次。`,
            figures: w.authors.slice(0, 140), crossLinks: [],
            sourceUrl: w.doi ? `https://doi.org/${w.doi}` : `https://openalex.org/${w.oid}`
          }) + '\n');
          cL6++;
        }
      }
    }
  }
  await new Promise(res => out.end(res));
  console.log(`\nOpenAlex Wave-2 complete in ${((Date.now() - t0) / 1000).toFixed(1)}s: L4=${cL4}, L5=${cL5}, L6=${cL6} (total=${(cL4 + cL5 + cL6).toLocaleString()})`);
}

main().catch(err => { console.error(err); process.exit(1); });
