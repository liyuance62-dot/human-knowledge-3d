#!/usr/bin/env node
/**
 * build-indexes.mjs (v3.0 — 1,000,000+ Scale Edition)
 * 读取 data/raw/*.json 与 data/raw-bulk/*.jsonl -> 优先级跨源 ID + DOI 去重、孤儿清理、统计 -> 生成：
 *   - data/manifest.json                (顶层 L1 12 大星系 + 百万级全局统计)
 *   - data/shards/<parentId>.json       (按父球 ID 分片的紧凑懒加载子球数据，与 galaxy-pick.bin 槽位 1:1 对齐)
 *   - data/timeline-index.json          (预计算 L1~L4 非线性历史时间桶累计分布，支持 100万+ 丝滑拖动)
 *   - data/search-core.json             (L1~L4 核心知识树毫秒级同步检索索引)
 *   - data/search-hot.json              (12 大星系 Top 30,000 高引/高共识地标秒搜热层)
 *   - data/search-chunks/chunk-XXX.json (全量 L5~L6 百万级分块按需深度检索索引，10,000 条/块)
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const BULK_DIR = path.join(ROOT, 'data', 'raw-bulk');
const SHARD_DIR = path.join(ROOT, 'data', 'shards');
const SEARCH_CHUNK_DIR = path.join(ROOT, 'data', 'search-chunks');
const DATA_DIR = path.join(ROOT, 'data');

const TIMELINE_BUCKETS = [
  -50000, -10000, -3000, -1500, -600, -200, 0, 200, 500, 800, 1100, 1300,
  1500, 1600, 1700, 1780, 1840, 1880, 1915, 1945, 1965, 1985, 2000, 2012, 2020, 2026
];

// Metadata quality priority order for bulk files (highest metadata fidelity first)
const BULK_PRIORITY = [
  'wikidata-civilization.jsonl',
  'comp-openalex-100k.jsonl',
  'universe-openalex.jsonl',
  'universe-openalex-wave2.jsonl',
  'life-europepmc.jsonl',
  'universe-journals.jsonl',
  'universe-crossref.jsonl'
];

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function extractDoi(url) {
  if (!url) return '';
  const m = String(url).match(/^https?:\/\/(?:dx\.)?doi\.org\/(.+)$/i);
  return m ? m[1].trim().toLowerCase() : '';
}

function normalizeNode(raw) {
  const rawSy = Number.isFinite(Number(raw.startYear)) ? Number(raw.startYear) : 0;
  const sy = Math.max(-50000, Math.min(2026, rawSy));
  const rawPy = Number.isFinite(Number(raw.peakYear)) ? Number(raw.peakYear) : sy;
  const py = Math.max(-50000, Math.min(2026, rawPy));
  const ey = (raw.endYear === null || raw.endYear === undefined || raw.endYear === '') ? null : Number(raw.endYear);
  const st = ['active', 'tradition', 'evolved', 'superseded', 'frontier'].includes(raw.status) ? raw.status : 'active';
  const node = {
    id: String(raw.id).trim(),
    name: String(raw.name).trim(),
    en: String(raw.en || '').trim(),
    level: Number(raw.level) || 1,
    parentId: raw.parentId ?? null,
    rootId: String(raw.rootId || raw.id),
    startYear: sy,
    peakYear: py,
    endYear: ey,
    eraLabel: String(raw.eraLabel || ''),
    civ: String(raw.civ || '现代全球'),
    status: st,
    summary: String(raw.summary || ''),
    figures: String(raw.figures || ''),
    crossLinks: Array.isArray(raw.crossLinks) ? raw.crossLinks.map(String) : [],
    estimatedTotal: Number(raw.estimatedTotal) || 1
  };
  if (raw.color) node.color = raw.color;
  if (raw.icon) node.icon = raw.icon;
  if (raw.citedBy !== undefined) node.citedBy = Number(raw.citedBy) || 0;
  if (raw.sourceUrl) node.sourceUrl = String(raw.sourceUrl);
  if (raw.kind) node.kind = String(raw.kind);
  if (raw.weight !== undefined) node.weight = Number(raw.weight) || 0;
  if (raw.supersededBy) node.supersededBy = Array.isArray(raw.supersededBy) ? raw.supersededBy.map(String) : [String(raw.supersededBy)];
  if (raw.imageUrl) node.imageUrl = String(raw.imageUrl);
  if (raw.location) node.location = String(raw.location);
  if (raw.curated) node.curated = true;
  if (raw.guide && typeof raw.guide === 'object') node.guide = raw.guide;
  return node;
}

function prominenceScore(n) {
  const cb = Number(n.citedBy) || 0;
  const wt = Number(n.weight) || 0;
  // Blend academic citations and Wikidata cross-lingual weight smoothly on one comparable scale
  return cb + (wt > 0 ? Math.round(Math.pow(wt / 10, 3.2) * 12) : 0);
}

async function loadAllRawNodes() {
  ensureDir(RAW_DIR);
  ensureDir(BULK_DIR);
  const byId = new Map();
  const seenDoi = new Set();
  let duplicateIdCount = 0;
  let duplicateDoiCount = 0;

  // 1. Curated JSON files in data/raw/
  const rawFiles = fs.readdirSync(RAW_DIR).filter(f => f.endsWith('.json')).sort();
  for (const f of rawFiles) {
    const parsed = JSON.parse(fs.readFileSync(path.join(RAW_DIR, f), 'utf8'));
    const list = Array.isArray(parsed) ? parsed : (parsed.nodes || []);
    for (const raw of list) {
      if (!raw || !raw.id || !raw.name) continue;
      const nid = String(raw.id).trim();
      if (byId.has(nid)) { duplicateIdCount++; continue; }
      const n = normalizeNode(raw);
      const doi = extractDoi(n.sourceUrl);
      if (doi && n.level >= 5) seenDoi.add(doi);
      byId.set(nid, n);
    }
  }

  // 2. Bulk JSONL files in strict quality priority order
  const allBulk = fs.readdirSync(BULK_DIR).filter(f => f.endsWith('.jsonl'));
  const bulkFiles = [
    ...BULK_PRIORITY.filter(f => allBulk.includes(f)),
    ...allBulk.filter(f => !BULK_PRIORITY.includes(f)).sort()
  ];

  for (const f of bulkFiles) {
    let added = 0, skippedDoi = 0;
    const rl = readline.createInterface({
      input: fs.createReadStream(path.join(BULK_DIR, f), 'utf8'),
      crlfDelay: Infinity
    });
    for await (const line of rl) {
      if (!line || line[0] !== '{') continue;
      try {
        const raw = JSON.parse(line);
        if (!raw || !raw.id || !raw.name) continue;
        const nid = String(raw.id).trim();
        if (byId.has(nid)) { duplicateIdCount++; continue; }
        const lv = Number(raw.level) || 6;
        if (lv >= 5) {
          const doi = extractDoi(raw.sourceUrl);
          if (doi) {
            if (seenDoi.has(doi)) { duplicateDoiCount++; skippedDoi++; continue; }
            seenDoi.add(doi);
          }
        }
        byId.set(nid, normalizeNode(raw));
        added++;
      } catch { }
    }
    console.log(`  Loaded ${f}: +${added.toLocaleString()} nodes (DOI dedup: ${skippedDoi.toLocaleString()})`);
  }

  return { byId, rawFiles, bulkFiles, duplicateIdCount, duplicateDoiCount };
}

async function main() {
  const t0 = Date.now();
  const { byId, rawFiles, bulkFiles, duplicateIdCount, duplicateDoiCount } = await loadAllRawNodes();

  // Prune any orphan nodes whose parentId is missing (except L1 roots)
  let orphanCount = 0;
  for (const [id, n] of byId.entries()) {
    if (n.level > 1 && (!n.parentId || !byId.has(n.parentId))) {
      byId.delete(id);
      orphanCount++;
    }
  }

  // Build parent -> children adjacency and prune any empty bulk L5/L4 wrappers caused by cross-source DOI dedup
  function buildAdjacency() {
    const map = new Map();
    for (const n of byId.values()) {
      if (n.parentId && byId.has(n.parentId)) {
        let arr = map.get(n.parentId);
        if (!arr) { arr = []; map.set(n.parentId, arr); }
        arr.push(n);
      }
    }
    return map;
  }

  let childrenMap = buildAdjacency();
  let prunedWrappers = 0;
  for (let pass = 0; pass < 2; pass++) {
    let removed = 0;
    for (const [id, n] of byId.entries()) {
      const isBulkWrapper =
        (n.level === 5 && id.startsWith('l5-')) ||
        (n.level === 4 && /^l4-(cr|oa|epmc|wd|j)-/.test(id));
      if (isBulkWrapper && !childrenMap.has(id)) {
        byId.delete(id);
        removed++;
        prunedWrappers++;
      }
    }
    if (!removed) break;
    childrenMap = buildAdjacency();
  }

  const nodes = [...byId.values()];

  // Bottom-up subtree counts & curated guide counts
  const subtreeCache = new Map();
  function countSubtree(id) {
    if (subtreeCache.has(id)) return subtreeCache.get(id);
    const kids = childrenMap.get(id);
    if (!kids || kids.length === 0) {
      subtreeCache.set(id, 1);
      return 1;
    }
    let total = 1;
    for (let i = 0; i < kids.length; i++) total += countSubtree(kids[i].id);
    subtreeCache.set(id, total);
    return total;
  }

  const curatedSubtreeCache = new Map();
  function countCuratedSubtree(id) {
    if (curatedSubtreeCache.has(id)) return curatedSubtreeCache.get(id);
    const self = byId.get(id);
    let total = (self && (self.curated || self.guide)) ? 1 : 0;
    const kids = childrenMap.get(id);
    if (kids && kids.length > 0) {
      for (let i = 0; i < kids.length; i++) total += countCuratedSubtree(kids[i].id);
    }
    curatedSubtreeCache.set(id, total);
    return total;
  }

  const pathCache = new Map();
  function getPathIds(id) {
    if (pathCache.has(id)) return pathCache.get(id);
    const chain = [];
    let cur = byId.get(id);
    let guard = 0;
    while (cur && guard++ < 12) {
      chain.unshift(cur.id);
      cur = cur.parentId ? byId.get(cur.parentId) : null;
    }
    pathCache.set(id, chain);
    return chain;
  }

  for (const n of nodes) {
    const root = byId.get(n.rootId);
    if (!n.color && root?.color) n.color = root.color;
    const kids = childrenMap.get(n.id);
    n.childCount = kids ? kids.length : 0;
    n.hasChildren = n.childCount > 0;
    n.actualTotal = countSubtree(n.id);
    const cc = countCuratedSubtree(n.id);
    if (cc > 0 && n.level <= 3) n.curatedCount = cc;
    if (n.crossLinks.length) {
      n.crossLinks = n.crossLinks.filter(cid => byId.has(cid) && cid !== n.id);
    }
    if (n.supersededBy?.length) {
      n.supersededBy = n.supersededBy.filter(cid => byId.has(cid) && cid !== n.id);
    }
  }

  // Clean & write shards (deterministic sort so galaxy-pick.bin childSlot aligns 1:1!)
  ensureDir(SHARD_DIR);
  for (const existing of fs.readdirSync(SHARD_DIR)) {
    if (existing.endsWith('.json')) fs.unlinkSync(path.join(SHARD_DIR, existing));
  }

  for (const [parentId, kids] of childrenMap.entries()) {
    const hasCurated = kids.some(k => k.curated || k.guide);
    const hasCitations = kids.some(k => (k.citedBy || 0) > 0);
    const hasWeights = kids.some(k => (k.weight || 0) > 0);
    const tier = k => (k.curated || k.guide) ? 0 : (/^(l4|l5)-(cr|oa|epmc|j)-/.test(k.id) ? 2 : 1);
    if (hasCurated) {
      kids.sort((a, b) => tier(a) - tier(b) || (b.weight || 0) - (a.weight || 0) || (b.citedBy || 0) - (a.citedBy || 0) || a.startYear - b.startYear || a.id.localeCompare(b.id));
    } else if (hasCitations) {
      kids.sort((a, b) => (b.citedBy || 0) - (a.citedBy || 0) || (b.weight || 0) - (a.weight || 0) || a.startYear - b.startYear || a.id.localeCompare(b.id));
    } else if (hasWeights) {
      kids.sort((a, b) => (b.weight || 0) - (a.weight || 0) || a.startYear - b.startYear || a.id.localeCompare(b.id));
    } else {
      kids.sort((a, b) => a.startYear - b.startYear || a.id.localeCompare(b.id));
    }
    const shardObj = { parentId, count: kids.length, children: kids };
    const compact = kids.length > 20 || nodes.length > 3000;
    fs.writeFileSync(
      path.join(SHARD_DIR, `${parentId}.json`),
      compact ? JSON.stringify(shardObj) : JSON.stringify(shardObj, null, 2),
      'utf8'
    );
  }

  // Manifest & Continent summary
  const roots = nodes.filter(n => n.level === 1);
  const levelCounts = {};
  const continentCounts = {};
  for (const n of nodes) {
    levelCounts[`L${n.level}`] = (levelCounts[`L${n.level}`] || 0) + 1;
    continentCounts[n.rootId] = (continentCounts[n.rootId] || 0) + 1;
  }

  // Timeline index for L1..L4 + global total per bucket
  const timelineByNode = {};
  const globalTimeline = new Array(TIMELINE_BUCKETS.length).fill(0);
  for (const n of nodes) {
    if (n.level <= 4) {
      timelineByNode[n.id] = new Array(TIMELINE_BUCKETS.length).fill(0);
    }
  }

  for (const n of nodes) {
    const sy = n.startYear;
    let startBi = TIMELINE_BUCKETS.length;
    for (let bi = 0; bi < TIMELINE_BUCKETS.length; bi++) {
      if (sy <= TIMELINE_BUCKETS[bi]) { startBi = bi; break; }
    }
    if (startBi >= TIMELINE_BUCKETS.length) continue;

    for (let bi = startBi; bi < TIMELINE_BUCKETS.length; bi++) {
      globalTimeline[bi]++;
    }
    let cur = n;
    let guard = 0;
    while (cur && guard++ < 10) {
      const arr = timelineByNode[cur.id];
      if (arr) {
        for (let bi = startBi; bi < TIMELINE_BUCKETS.length; bi++) arr[bi]++;
      }
      cur = cur.parentId ? byId.get(cur.parentId) : null;
    }
  }

  const timelineIndex = { buckets: TIMELINE_BUCKETS, global: globalTimeline, byNode: timelineByNode };
  fs.writeFileSync(path.join(DATA_DIR, 'timeline-index.json'), JSON.stringify(timelineIndex), 'utf8');

  // 3-Tier 1M-Scale Search Index:
  //   1) data/search-core.json (L1..L4 instant synchronous search)
  //   2) data/search-hot.json  (Top 30,000 landmarks balanced across all 12 continents, instant lazy search)
  //   3) data/search-chunks/chunk-XXX.json (Full 1M L5..L6 deep chunks, 10,000 rows/chunk)
  const coreSearch = [];
  const curatedIndex = [];
  const curatedByContinent = {};
  const deepEntries = [];
  for (const n of nodes) {
    const p = getPathIds(n.id);
    const isCur = !!(n.curated || n.guide);
    if (isCur) {
      curatedByContinent[n.rootId] = (curatedByContinent[n.rootId] || 0) + 1;
      curatedIndex.push({
        id: n.id,
        n: n.name,
        en: n.en || '',
        r: n.rootId,
        p,
        y: n.startYear,
        era: n.eraLabel || '',
        kind: n.kind || '',
        tldr: (n.guide?.tldr || n.summary || '').slice(0, 120),
        w: n.weight || 0
      });
    }
    if (n.level <= 4) {
      const entry = {
        id: n.id, n: n.name, en: n.en, lv: n.level, r: n.rootId,
        p, y: n.startYear, ey: n.endYear, st: n.status, c: n.civ, f: n.figures,
        cb: n.citedBy || 0, wt: n.weight || 0
      };
      if (isCur) {
        entry.cur = 1;
        if (n.guide?.tldr) entry.tldr = n.guide.tldr.slice(0, 72);
      }
      coreSearch.push(entry);
    } else {
      // Compact tuple: [id, name, year, citedBy, figures, pathJoined, rootId, weight]
      const prom = prominenceScore(n);
      deepEntries.push({
        prom,
        rootId: n.rootId,
        row: [n.id, n.name, n.startYear, n.citedBy || 0, (n.figures || '').slice(0, 56), p.join('/'), n.rootId, n.weight || 0]
      });
    }
  }

  deepEntries.sort((a, b) => b.prom - a.prom);

  // Build balanced Top 30,000 Hot Search Index across all 12 continents
  const HOT_TARGET = 30000;
  const PER_CONTINENT_MIN = 1500;
  const hotPicked = new Set();
  const hotRows = [];
  const byCont = new Map();
  for (let i = 0; i < deepEntries.length; i++) {
    const r = deepEntries[i].rootId;
    let arr = byCont.get(r);
    if (!arr) { arr = []; byCont.set(r, arr); }
    if (arr.length < PER_CONTINENT_MIN) arr.push(i);
  }
  for (const idxList of byCont.values()) {
    for (const idx of idxList) {
      if (!hotPicked.has(idx)) { hotPicked.add(idx); hotRows.push(deepEntries[idx].row); }
    }
  }
  for (let i = 0; i < deepEntries.length && hotRows.length < HOT_TARGET; i++) {
    if (!hotPicked.has(i)) { hotPicked.add(i); hotRows.push(deepEntries[i].row); }
  }

  curatedIndex.sort((a, b) => (b.w || 0) - (a.w || 0) || a.y - b.y || a.id.localeCompare(b.id));
  fs.writeFileSync(path.join(DATA_DIR, 'curated-index.json'), JSON.stringify(curatedIndex), 'utf8');
  fs.writeFileSync(path.join(DATA_DIR, 'search-core.json'), JSON.stringify(coreSearch), 'utf8');
  fs.writeFileSync(path.join(DATA_DIR, 'search-hot.json'), JSON.stringify(hotRows), 'utf8');

  if (nodes.length <= 3000) {
    fs.writeFileSync(path.join(DATA_DIR, 'search-index.json'), JSON.stringify(coreSearch), 'utf8');
  } else if (fs.existsSync(path.join(DATA_DIR, 'search-index.json'))) {
    fs.unlinkSync(path.join(DATA_DIR, 'search-index.json'));
  }

  ensureDir(SEARCH_CHUNK_DIR);
  for (const existing of fs.readdirSync(SEARCH_CHUNK_DIR)) {
    if (existing.endsWith('.json')) fs.unlinkSync(path.join(SEARCH_CHUNK_DIR, existing));
  }
  const CHUNK_SIZE = 10000;
  const searchChunkCount = Math.ceil(deepEntries.length / CHUNK_SIZE);
  const chunkPad = searchChunkCount >= 100 ? 3 : 2;
  for (let ci = 0; ci < searchChunkCount; ci++) {
    const start = ci * CHUNK_SIZE;
    const end = Math.min(deepEntries.length, start + CHUNK_SIZE);
    const slice = new Array(end - start);
    for (let j = start; j < end; j++) slice[j - start] = deepEntries[j].row;
    const fname = `chunk-${String(ci).padStart(chunkPad, '0')}.json`;
    fs.writeFileSync(path.join(SEARCH_CHUNK_DIR, fname), JSON.stringify(slice), 'utf8');
  }

  const targetScale = roots.reduce((s, r) => s + Math.max(r.estimatedTotal || 0, r.actualTotal || 0), 0);
  const manifest = {
    version: '4.0.0',
    generatedAt: new Date().toISOString(),
    totalNodes: nodes.length,
    curatedCount: curatedIndex.length,
    curatedByContinent,
    targetScale,
    shardCount: childrenMap.size,
    searchHotCount: hotRows.length,
    searchChunkCount,
    chunkPad,
    deepSearchTotal: deepEntries.length,
    levelCounts,
    continentCounts,
    timelineBuckets: TIMELINE_BUCKETS,
    roots
  };
  fs.writeFileSync(path.join(DATA_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  const fallbackPath = path.join(DATA_DIR, 'bundle-fallback.js');
  if (nodes.length <= 3000) {
    const shardBundle = {};
    for (const [parentId, kids] of childrenMap.entries()) {
      shardBundle[parentId] = { parentId, count: kids.length, children: kids };
    }
    const js = `window.__ATLAS_FALLBACK__ = ${JSON.stringify({ manifest, timelineIndex, searchIndex: coreSearch, shards: shardBundle })};\n`;
    fs.writeFileSync(fallbackPath, js, 'utf8');
  } else {
    fs.writeFileSync(fallbackPath, '/* Disabled for 1M-scale atlas: please open via tools/serve.ps1 */\n', 'utf8');
  }

  const secs = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`\nBuilt v4.0 Interactive Civilization Atlas in ${secs}s from ${rawFiles.length} raw + ${bulkFiles.length} bulk files:`);
  console.log(`  Total unique nodes: ${nodes.length.toLocaleString()} (Curated guides: ${curatedIndex.length.toLocaleString()} | ID dup: ${duplicateIdCount}, DOI dup: ${duplicateDoiCount}, orphans: ${orphanCount}, pruned wrappers: ${prunedWrappers})`);
  console.log(`  Curated by continent:`, curatedByContinent);
  console.log(`  Levels:`, levelCounts);
  console.log(`  Continents:`, continentCounts);
  console.log(`  Shards: ${childrenMap.size.toLocaleString()} | Hot search: ${hotRows.length.toLocaleString()} | Deep chunks: ${searchChunkCount} (${CHUNK_SIZE}/chunk, pad=${chunkPad})`);
}

main().catch(err => { console.error(err); process.exit(1); });
