#!/usr/bin/env node
/**
 * build-galaxy.mjs
 * 将全部 101,769 个知识节点计算为统一的「层级嵌套 3D 宇宙星系坐标」，生成 WebGL 极速二进制缓冲：
 *   - data/galaxy-points.bin   (Float32Array: 9 floats/点 = x, y, z, r, g, b, size, startYear, level; ~3.6MB)
 *   - data/galaxy-edges.bin    (Float32Array: L1->L2->L3->L4 星系骨架连线顶点; ~35KB)
 *   - data/galaxy-anchors.json (L1~L4 全部锚点 + Top 1500 高引经典论文，用于 60fps LOD 标签层)
 *   - data/galaxy-lookup.json  (紧凑全量索引 [id, parentId, name, year, citedBy, level]，供 10万点点击拾取与毫秒全搜)
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const BULK_DIR = path.join(ROOT, 'data', 'raw-bulk');
const DATA_DIR = path.join(ROOT, 'data');

// Vibrant nebula sub-palette for the 7 Computer Science & AI L2 super-arms
const COMP_L2_COLORS = {
  'l2-comp-ai':     '#a78bfa', // Electric Violet - AI & LLMs
  'l2-comp-hci':    '#22d3ee', // Bright Cyan - Vision, Multimodal & Embodied
  'l2-comp-net':    '#34d399', // Emerald - Networks, Crypto & Security
  'l2-comp-data':   '#fbbf24', // Warm Amber - Databases, Distributed & SE
  'l2-comp-theory': '#60a5fa', // Sky Blue - Theory, Logic & Quantum
  'l2-comp-hw':     '#fb7185', // Coral Rose - Hardware, Chips & GPUs
  'l2-comp-sys':    '#2dd4bf'  // Teal - OS, PL & Compilers
};

function hexToRgb01(hex) {
  const h = (hex || '#60a5fa').replace('#', '');
  return [
    (parseInt(h.slice(0, 2), 16) || 96) / 255,
    (parseInt(h.slice(2, 4), 16) || 165) / 255,
    (parseInt(h.slice(4, 6), 16) || 250) / 255
  ];
}

// Deterministic fast PRNG (Mulberry32) so galaxy layout is 100% reproducible
function seededRand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

async function loadAllNodes() {
  const byId = new Map();
  const rawFiles = fs.readdirSync(RAW_DIR).filter(f => f.endsWith('.json')).sort();
  for (const f of rawFiles) {
    const parsed = JSON.parse(fs.readFileSync(path.join(RAW_DIR, f), 'utf8'));
    const list = Array.isArray(parsed) ? parsed : (parsed.nodes || []);
    for (const n of list) {
      if (n?.id && n?.name && !byId.has(n.id)) byId.set(n.id, n);
    }
  }
  if (fs.existsSync(BULK_DIR)) {
    const bulkFiles = fs.readdirSync(BULK_DIR).filter(f => f.endsWith('.jsonl')).sort();
    for (const f of bulkFiles) {
      const rl = readline.createInterface({
        input: fs.createReadStream(path.join(BULK_DIR, f), 'utf8'),
        crlfDelay: Infinity
      });
      for await (const line of rl) {
        if (!line || line[0] !== '{') continue;
        try {
          const n = JSON.parse(line);
          if (n?.id && n?.name && !byId.has(n.id)) byId.set(n.id, n);
        } catch {}
      }
    }
  }
  return byId;
}

async function main() {
  const t0 = Date.now();
  const byId = await loadAllNodes();
  const childrenMap = new Map();
  for (const n of byId.values()) {
    if (n.parentId && byId.has(n.parentId)) {
      let arr = childrenMap.get(n.parentId);
      if (!arr) { arr = []; childrenMap.set(n.parentId, arr); }
      arr.push(n);
    }
  }

  // Compute subtree sizes
  const subSize = new Map();
  function getSubSize(id) {
    if (subSize.has(id)) return subSize.get(id);
    const kids = childrenMap.get(id);
    let s = 1;
    if (kids) for (let i = 0; i < kids.length; i++) s += getSubSize(kids[i].id);
    subSize.set(id, s);
    return s;
  }
  for (const id of byId.keys()) getSubSize(id);

  // Assign deterministic 3D coordinates (Hierarchical Nested Cosmic Galaxy!)
  const pos = new Map(); // id -> [x, y, z]
  const col = new Map(); // id -> hexColor

  const roots = [...byId.values()].filter(n => Number(n.level) === 1);
  const compRoot = roots.find(r => r.id === 'l1-comp');
  const otherRoots = roots.filter(r => r.id !== 'l1-comp');

  // 1. Place L1 Roots:
  //    - l1-comp (101k supercluster) sits majestically at the galactic center (0, 0, 0)
  //    - The other 11 Knowledge Continents form a grand luminous outer ring (R = 2050)
  if (compRoot) {
    pos.set(compRoot.id, [0, 0, 0]);
    col.set(compRoot.id, compRoot.color || '#6366f1');
  }

  otherRoots.forEach((r, idx) => {
    const angle = (idx / otherRoots.length) * Math.PI * 2 - Math.PI / 2;
    const rad = r.id === 'l1-eng' ? 1920 : 2100;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const y = Math.sin(angle * 2.5) * 260;
    pos.set(r.id, [x, y, z]);
    col.set(r.id, r.color || '#38bdf8');
  });

  // 2. Place L2 Disciplines
  for (const r of roots) {
    const [rx, ry, rz] = pos.get(r.id);
    const kids = (childrenMap.get(r.id) || []).sort((a, b) => getSubSize(b.id) - getSubSize(a.id));
    const isComp = r.id === 'l1-comp';

    kids.forEach((k, idx) => {
      const hex = (isComp && COMP_L2_COLORS[k.id]) ? COMP_L2_COLORS[k.id] : (r.color || '#60a5fa');
      col.set(k.id, hex);

      if (isComp) {
        // 7 grand spiral arms radiating around galactic center (radius 640..1080)
        const armAngle = (idx / kids.length) * Math.PI * 2 + 0.35;
        const armR = idx === 0 ? 480 : (680 + (idx % 3) * 145);
        const yOff = ((idx % 2 === 0 ? 1 : -1) * (80 + idx * 24));
        pos.set(k.id, [
          rx + Math.cos(armAngle) * armR,
          ry + yOff,
          rz + Math.sin(armAngle) * armR
        ]);
      } else {
        // Outer continent L2 ring around its L1 anchor
        const a = (idx / Math.max(1, kids.length)) * Math.PI * 2;
        const shellR = r.id === 'l1-eng' ? 310 : 210;
        pos.set(k.id, [
          rx + Math.cos(a) * shellR,
          ry + Math.sin(a * 2) * 85,
          rz + Math.sin(a) * shellR
        ]);
      }
    });
  }

  // 3. Place L3 Branches around L2
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (const [parentId, kids] of childrenMap.entries()) {
    const parent = byId.get(parentId);
    if (!parent || Number(parent.level) !== 2) continue;
    const pPos = pos.get(parentId);
    if (!pPos) continue;
    const pCol = col.get(parentId);
    const isComp = parent.rootId === 'l1-comp';
    const sorted = [...kids].sort((a, b) => getSubSize(b.id) - getSubSize(a.id));

    sorted.forEach((k, i) => {
      col.set(k.id, pCol);
      const n = sorted.length;
      const yNorm = n <= 1 ? 0 : 1 - (i / (n - 1)) * 2;
      const yc = yNorm * 0.72;
      const rr = Math.sqrt(Math.max(0.08, 1 - yc * yc));
      const th = goldenAngle * i + (hashStr(parentId) % 628) / 100;
      const szFactor = Math.min(1.5, 0.75 + Math.log10(getSubSize(k.id) + 1) * 0.22);
      const rad = (isComp ? 215 : 88) * szFactor;
      pos.set(k.id, [
        pPos[0] + Math.cos(th) * rr * rad,
        pPos[1] + yc * rad * 0.72,
        pPos[2] + Math.sin(th) * rr * rad
      ]);
    });
  }

  // 4. Place L4 Topics / Concepts around L3
  for (const [parentId, kids] of childrenMap.entries()) {
    const parent = byId.get(parentId);
    if (!parent || Number(parent.level) !== 3) continue;
    const pPos = pos.get(parentId);
    if (!pPos) continue;
    const pCol = col.get(parentId);
    const isComp = parent.rootId === 'l1-comp';
    const sorted = [...kids].sort((a, b) => getSubSize(b.id) - getSubSize(a.id));

    sorted.forEach((k, i) => {
      col.set(k.id, pCol);
      const n = sorted.length;
      const yNorm = n <= 1 ? 0 : 1 - (i / (n - 1)) * 2;
      const yc = yNorm * 0.75;
      const rr = Math.sqrt(Math.max(0.08, 1 - yc * yc));
      const th = goldenAngle * i + (hashStr(parentId) % 628) / 100;
      const rad = (isComp ? (55 + Math.min(85, Math.sqrt(n) * 18)) : 36) * (0.8 + (i % 5) * 0.08);
      pos.set(k.id, [
        pPos[0] + Math.cos(th) * rr * rad,
        pPos[1] + yc * rad * 0.75,
        pPos[2] + Math.sin(th) * rr * rad
      ]);
    });
  }

  // 5. Place L5 Era Clusters / Works around L4, and L6 Papers in shimmering 3D Spiral Clouds around L5!
  for (const [parentId, kids] of childrenMap.entries()) {
    const parent = byId.get(parentId);
    if (!parent || Number(parent.level) !== 4) continue;
    const pPos = pos.get(parentId);
    if (!pPos) continue;
    const pCol = col.get(parentId);
    const rng = seededRand(hashStr(parentId));

    kids.forEach((k, i) => {
      col.set(k.id, pCol);
      const isCluster = childrenMap.has(k.id);
      if (isCluster) {
        const a = (i / Math.max(1, kids.length)) * Math.PI * 2 + rng() * 0.5;
        const r = 18 + Math.min(44, Math.sqrt(kids.length) * 11) * (0.7 + rng() * 0.5);
        pos.set(k.id, [
          pPos[0] + Math.cos(a) * r,
          pPos[1] + (rng() - 0.5) * r * 0.9,
          pPos[2] + Math.sin(a) * r
        ]);
      } else {
        // Direct L5 paper star cloud around L4 topic
        const cited = Number(k.citedBy) || 0;
        const importance = Math.min(1, Math.log10(cited + 1) / 5.5);
        const u = rng(), v = rng();
        const th = u * Math.PI * 2;
        const ph = Math.acos(2 * v - 1);
        const rad = (5 + (1 - importance * 0.55) * 34) * Math.pow(rng(), 0.55);
        pos.set(k.id, [
          pPos[0] + rad * Math.sin(ph) * Math.cos(th),
          pPos[1] + rad * Math.cos(ph) * 0.8,
          pPos[2] + rad * Math.sin(ph) * Math.sin(th)
        ]);
      }
    });
  }

  // 6. Place L6 Papers (96,959 stars!) in tight luminous 3D clouds around their L5 Era Cluster
  for (const [parentId, kids] of childrenMap.entries()) {
    const parent = byId.get(parentId);
    if (!parent || Number(parent.level) !== 5) continue;
    const pPos = pos.get(parentId);
    if (!pPos) continue;
    const pCol = col.get(parentId);
    const rng = seededRand(hashStr(parentId));
    const maxSpread = 16 + Math.min(46, Math.sqrt(kids.length) * 2.4);

    for (let i = 0; i < kids.length; i++) {
      const k = kids[i];
      col.set(k.id, pCol);
      const cited = Number(k.citedBy) || 0;
      const importance = Math.min(1, Math.log10(cited + 1) / 5.5);
      // Spiral-Gaussian 3D star cloud: high-cited stars shine near cluster core, others form rich halo
      const u = rng(), v = rng();
      const th = u * Math.PI * 2;
      const ph = Math.acos(2 * v - 1);
      const r = (2.5 + (1 - importance * 0.65) * maxSpread) * Math.pow(rng(), 0.62);
      pos.set(k.id, [
        pPos[0] + r * Math.sin(ph) * Math.cos(th),
        pPos[1] + r * Math.cos(ph) * 0.78,
        pPos[2] + r * Math.sin(ph) * Math.sin(th)
      ]);
    }
  }

  // Pack all positioned nodes into compact GPU binary buffers!
  // Put L1..L4 first, then L5..L6 sorted by citedBy desc so picking & LOD are ultra-clean
  const ordered = [...byId.values()].filter(n => pos.has(n.id));
  ordered.sort((a, b) => {
    const la = Number(a.level), lb = Number(b.level);
    if (la <= 4 && lb <= 4) return la - lb;
    if (la <= 4) return -1;
    if (lb <= 4) return 1;
    return (Number(b.citedBy) || 0) - (Number(a.citedBy) || 0);
  });

  const N = ordered.length;
  const FLOATS_PER_PT = 9; // x, y, z, r, g, b, size, startYear, level
  const ptBuf = new Float32Array(N * FLOATS_PER_PT);
  const lookup = new Array(N);
  const anchors = [];
  const indexById = new Map();

  for (let i = 0; i < N; i++) {
    const n = ordered[i];
    indexById.set(n.id, i);
    const [x, y, z] = pos.get(n.id);
    const hex = col.get(n.id) || '#60a5fa';
    const [r, g, b] = hexToRgb01(hex);
    const lv = Number(n.level) || 6;
    const sy = Number.isFinite(Number(n.startYear)) ? Number(n.startYear) : 2000;
    const cb = Number(n.citedBy) || 0;

    let size;
    if (lv === 1) size = 28;
    else if (lv === 2) size = 18;
    else if (lv === 3) size = 11.5;
    else if (lv === 4) size = 7.8;
    else if (lv === 5 && childrenMap.has(n.id)) size = 5.5;
    else size = Math.max(2.4, Math.min(8.8, 2.0 + Math.log10(cb + 1) * 1.25));

    const off = i * FLOATS_PER_PT;
    ptBuf[off]     = x;
    ptBuf[off + 1] = y;
    ptBuf[off + 2] = z;
    ptBuf[off + 3] = r;
    ptBuf[off + 4] = g;
    ptBuf[off + 5] = b;
    ptBuf[off + 6] = size;
    ptBuf[off + 7] = sy;
    ptBuf[off + 8] = lv;

    // Compact lookup tuple: [id, parentId, name, startYear, citedBy, level, hex]
    lookup[i] = [n.id, n.parentId || '', n.name, sy, cb, lv, hex];

    // Add all L1..L4 + Top 1,200 most-cited papers as LOD label anchors
    if (lv <= 4 || (lv >= 5 && !childrenMap.has(n.id) && anchors.length < 2100)) {
      anchors.push({
        i, id: n.id, n: n.name, lv,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
        z: Math.round(z * 10) / 10,
        c: hex, y0: sy, cb,
        sub: getSubSize(n.id)
      });
    }
  }

  // Build hierarchical cosmic skeleton edges (L1->L2->L3->L4)
  // 8 floats per segment vertex? 6 floats/vertex (x, y, z, r, g, b) * 2 vertices per edge
  const edgeFloats = [];
  for (const n of ordered) {
    const lv = Number(n.level);
    if (lv < 2 || lv > 4) continue;
    if (!n.parentId || !pos.has(n.parentId)) continue;
    const p1 = pos.get(n.parentId);
    const p2 = pos.get(n.id);
    const [r, g, b] = hexToRgb01(col.get(n.id) || '#60a5fa');
    const dim = lv === 2 ? 0.55 : (lv === 3 ? 0.35 : 0.22);
    edgeFloats.push(p1[0], p1[1], p1[2], r * dim, g * dim, b * dim);
    edgeFloats.push(p2[0], p2[1], p2[2], r * dim, g * dim, b * dim);
  }
  const edgeBuf = new Float32Array(edgeFloats);

  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-points.bin'), Buffer.from(ptBuf.buffer));
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-edges.bin'), Buffer.from(edgeBuf.buffer));
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-anchors.json'), JSON.stringify({ count: N, anchors }), 'utf8');
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-lookup.json'), JSON.stringify(lookup), 'utf8');

  const secs = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`Built unified 3D Galaxy Atlas in ${secs}s:`);
  console.log(`  Total 3D stars: ${N.toLocaleString()} -> galaxy-points.bin (${(ptBuf.byteLength / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`  Skeleton edges: ${(edgeBuf.length / 12).toLocaleString()} -> galaxy-edges.bin (${(edgeBuf.byteLength / 1024).toFixed(1)} KB)`);
  console.log(`  LOD anchors: ${anchors.length.toLocaleString()} | Lookup JSON: ${(fs.statSync(path.join(DATA_DIR, 'galaxy-lookup.json')).size / 1024 / 1024).toFixed(2)} MB`);
}

main().catch(err => { console.error(err); process.exit(1); });
