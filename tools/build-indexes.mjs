/**
 * build-indexes.mjs (100,000+ Scale Edition)
 * 读取 data/raw/*.json 与 data/raw-bulk/*.jsonl -> 校验、去重、统计 -> 生成：
 *   - data/manifest.json              (顶层 L1 12 大球 + 全局十万级统计)
 *   - data/shards/<parentId>.json     (按父球 ID 分片的紧凑懒加载子球数据)
 *   - data/timeline-index.json        (预计算 L1~L4 非线性历史时间桶累计分布，支持 10万+ 丝滑拖动)
 *   - data/search-core.json           (L1~L4 核心知识树毫秒级检索索引)
 *   - data/search-chunks/chunk-XX.json (L5~L6 十万级分块按需深度检索索引)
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

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function normalizeNode(raw) {
  const sy = Number.isFinite(Number(raw.startYear)) ? Number(raw.startYear) : 0;
  const py = Number.isFinite(Number(raw.peakYear)) ? Number(raw.peakYear) : sy;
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
  return node;
}

async function loadAllRawNodes() {
  ensureDir(RAW_DIR);
  ensureDir(BULK_DIR);
  const byId = new Map();
  let duplicateCount = 0;

  // 1. Load curated JSON files in data/raw/
  const rawFiles = fs.readdirSync(RAW_DIR).filter(f => f.endsWith('.json')).sort();
  for (const f of rawFiles) {
    const parsed = JSON.parse(fs.readFileSync(path.join(RAW_DIR, f), 'utf8'));
    const list = Array.isArray(parsed) ? parsed : (parsed.nodes || []);
    for (const raw of list) {
      if (!raw || !raw.id || !raw.name) continue;
      const nid = String(raw.id).trim();
      if (byId.has(nid)) { duplicateCount++; continue; }
      byId.set(nid, normalizeNode(raw));
    }
  }

  // 2. Stream bulk JSONL files in data/raw-bulk/ (100,000+ scale!)
  const bulkFiles = fs.readdirSync(BULK_DIR).filter(f => f.endsWith('.jsonl')).sort();
  for (const f of bulkFiles) {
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
        if (byId.has(nid)) { duplicateCount++; continue; }
        byId.set(nid, normalizeNode(raw));
      } catch {}
    }
  }

  return { byId, rawFiles, bulkFiles, duplicateCount };
}

async function main() {
  const t0 = Date.now();
  const { byId, rawFiles, bulkFiles, duplicateCount } = await loadAllRawNodes();
  const nodes = [...byId.values()];

  // Build parent -> children adjacency
  const childrenMap = new Map();
  for (const n of nodes) {
    if (n.parentId && byId.has(n.parentId)) {
      let arr = childrenMap.get(n.parentId);
      if (!arr) { arr = []; childrenMap.set(n.parentId, arr); }
      arr.push(n);
    }
  }

  // Bottom-up subtree counts (iterative / memoized, fast for 100k+)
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
    if (n.crossLinks.length) {
      n.crossLinks = n.crossLinks.filter(cid => byId.has(cid) && cid !== n.id);
    }
    if (n.supersededBy?.length) {
      n.supersededBy = n.supersededBy.filter(cid => byId.has(cid) && cid !== n.id);
    }
  }

  // Clean & write shards
  ensureDir(SHARD_DIR);
  for (const existing of fs.readdirSync(SHARD_DIR)) {
    if (existing.endsWith('.json')) fs.unlinkSync(path.join(SHARD_DIR, existing));
  }

  for (const [parentId, kids] of childrenMap.entries()) {
    // Sort children: for leaf academic works sort by citedBy desc then year; for structural levels sort by startYear
    const hasCitations = kids.some(k => (k.citedBy || 0) > 0);
    const hasWeights = kids.some(k => (k.weight || 0) > 0);
    if (hasCitations) {
      kids.sort((a, b) => (b.citedBy || 0) - (a.citedBy || 0) || (b.weight || 0) - (a.weight || 0) || a.startYear - b.startYear);
    } else if (hasWeights) {
      kids.sort((a, b) => (b.weight || 0) - (a.weight || 0) || a.startYear - b.startYear);
    } else {
      kids.sort((a, b) => a.startYear - b.startYear);
    }
    const shardObj = { parentId, count: kids.length, children: kids };
    const compact = kids.length > 20 || nodes.length > 3000;
    fs.writeFileSync(
      path.join(SHARD_DIR, `${parentId}.json`),
      compact ? JSON.stringify(shardObj) : JSON.stringify(shardObj, null, 2),
      'utf8'
    );
  }

  // Manifest
  const roots = nodes.filter(n => n.level === 1);
  const levelCounts = {};
  for (const n of nodes) levelCounts[`L${n.level}`] = (levelCounts[`L${n.level}`] || 0) + 1;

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
    // Find first bucket index where sy <= TIMELINE_BUCKETS[bi]
    let startBi = TIMELINE_BUCKETS.length;
    for (let bi = 0; bi < TIMELINE_BUCKETS.length; bi++) {
      if (sy <= TIMELINE_BUCKETS[bi]) { startBi = bi; break; }
    }
    if (startBi >= TIMELINE_BUCKETS.length) continue;

    for (let bi = startBi; bi < TIMELINE_BUCKETS.length; bi++) {
      globalTimeline[bi]++;
    }
    // Walk up ancestors up to L4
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

  // Two-tier search index:
  //   1) data/search-core.json (L1..L4 instant search)
  //   2) data/search-chunks/chunk-XX.json (L5..L6 chunked deep search, 5000 rows/chunk)
  const coreSearch = [];
  const deepSearch = [];
  for (const n of nodes) {
    const p = getPathIds(n.id);
    if (n.level <= 4) {
      coreSearch.push({
        id: n.id, n: n.name, en: n.en, lv: n.level, r: n.rootId,
        p, y: n.startYear, ey: n.endYear, st: n.status, c: n.civ, f: n.figures,
        cb: n.citedBy || 0
      });
    } else {
      // Ultra-compact tuple for 100k deep search: [id, name, year, citedBy, figures, pathJoined]
      deepSearch.push([n.id, n.name, n.startYear, n.citedBy || 0, (n.figures || '').slice(0, 60), p.join('/')]);
    }
  }

  // Sort deepSearch by citedBy desc so early chunks return highest-impact landmarks first!
  deepSearch.sort((a, b) => b[3] - a[3]);

  fs.writeFileSync(path.join(DATA_DIR, 'search-core.json'), JSON.stringify(coreSearch), 'utf8');
  // Keep legacy search-index.json symlink/alias for small datasets only
  if (nodes.length <= 3000) {
    fs.writeFileSync(path.join(DATA_DIR, 'search-index.json'), JSON.stringify(coreSearch), 'utf8');
  } else if (fs.existsSync(path.join(DATA_DIR, 'search-index.json'))) {
    fs.unlinkSync(path.join(DATA_DIR, 'search-index.json'));
  }

  ensureDir(SEARCH_CHUNK_DIR);
  for (const existing of fs.readdirSync(SEARCH_CHUNK_DIR)) {
    if (existing.endsWith('.json')) fs.unlinkSync(path.join(SEARCH_CHUNK_DIR, existing));
  }
  const CHUNK_SIZE = 5000;
  const searchChunkCount = Math.ceil(deepSearch.length / CHUNK_SIZE);
  for (let ci = 0; ci < searchChunkCount; ci++) {
    const slice = deepSearch.slice(ci * CHUNK_SIZE, (ci + 1) * CHUNK_SIZE);
    const fname = `chunk-${String(ci).padStart(2, '0')}.json`;
    fs.writeFileSync(path.join(SEARCH_CHUNK_DIR, fname), JSON.stringify(slice), 'utf8');
  }

  const targetScale = roots.reduce((s, r) => s + Math.max(r.estimatedTotal || 0, r.actualTotal || 0), 0);
  const manifest = {
    version: '2.1.0',
    generatedAt: new Date().toISOString(),
    totalNodes: nodes.length,
    targetScale,
    shardCount: childrenMap.size,
    searchChunkCount,
    deepSearchTotal: deepSearch.length,
    levelCounts,
    timelineBuckets: TIMELINE_BUCKETS,
    roots
  };
  fs.writeFileSync(path.join(DATA_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  // Remove bundle-fallback.js when > 3000 nodes (100k runs cleanly via HTTP serve.ps1)
  const fallbackPath = path.join(DATA_DIR, 'bundle-fallback.js');
  if (nodes.length <= 3000) {
    const shardBundle = {};
    for (const [parentId, kids] of childrenMap.entries()) {
      shardBundle[parentId] = { parentId, count: kids.length, children: kids };
    }
    const js = `window.__ATLAS_FALLBACK__ = ${JSON.stringify({ manifest, timelineIndex, searchIndex: coreSearch, shards: shardBundle })};\n`;
    fs.writeFileSync(fallbackPath, js, 'utf8');
  } else {
    fs.writeFileSync(fallbackPath, '/* Disabled for 100k+ scale: please open via tools/serve.ps1 (http://localhost:8765/) */\n', 'utf8');
  }

  const secs = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`Built 100k-ready 3D Atlas in ${secs}s from ${rawFiles.length} raw + ${bulkFiles.length} bulk files:`);
  console.log(`  Total nodes: ${nodes.length.toLocaleString()} (duplicates skipped: ${duplicateCount})`);
  console.log(`  Levels:`, levelCounts);
  console.log(`  Shards: ${childrenMap.size} | Deep search chunks: ${searchChunkCount} (${deepSearch.length.toLocaleString()} leaf entries)`);
}

main().catch(err => { console.error(err); process.exit(1); });
