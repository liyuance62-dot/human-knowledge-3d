#!/usr/bin/env node
/**
 * build-galaxy.mjs (v2.1 Multi-Scale Morphology + Nebula + HR Color Temperature)
 * 将全部 101,769 个知识节点计算为「层级嵌套 + 微型旋臂星盘」3D 宇宙坐标，生成 WebGL 二进制缓冲：
 *   - data/galaxy-points.bin   (Float32Array: 9 floats/点 = x, y, z, r, g, b, size, startYear, level)
 *   - data/galaxy-edges.bin    (Float32Array: L1->L2->L3->L4 星系骨架连线顶点)
 *   - data/galaxy-nebula.bin   (Float32Array: 8 floats/云 = x, y, z, r, g, b, radius, opacity；远景柔雾星云层)
 *   - data/galaxy-anchors.json (L1~L4 全部锚点 + Top 1,300 高引地标星，用于 60fps LOD 标注)
 *   - data/galaxy-lookup.json  (紧凑全量索引 [id, parentId, name, year, citedBy, level, hex])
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

// Cohesive nebula sub-palette for the 7 Computer Science & AI L2 super-arms
const COMP_L2_COLORS = {
  'l2-comp-ai':     '#a78bfa', // Violet - AI & LLMs
  'l2-comp-hci':    '#22d3ee', // Cyan - Vision, Multimodal & Embodied
  'l2-comp-net':    '#34d399', // Emerald - Networks, Crypto & Security
  'l2-comp-data':   '#fbbf24', // Warm Amber - Databases, Distributed & SE
  'l2-comp-theory': '#60a5fa', // Sky Blue - Theory, Logic & Quantum
  'l2-comp-hw':     '#fb7185', // Coral Rose - Hardware, Chips & GPUs
  'l2-comp-sys':    '#2dd4bf'  // Teal - OS, PL & Compilers
};

function hexToRgb01(hex) {
  let h = String(hex || '#60a5fa').replace('#', '').trim();
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const ch = (i, fb) => { const v = parseInt(h.slice(i, i + 2), 16); return (Number.isNaN(v) ? fb : v) / 255; };
  return [ch(0, 96), ch(2, 165), ch(4, 250)];
}

function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

// Hertzsprung-Russell inspired stellar color temperature shift:
// - High-impact milestones glow warm incandescent starlight ivory-gold
// - Recent frontier works (2021-2026) shift crisp young O/B blue-white
// - Classic foundations (<=2005) shift warm K/M amber-gold
function temperStarColor(baseRgb, year, citedBy, weight, lv, rand) {
  let [r, g, b] = baseRgb;
  // Subtle per-star organic variance
  const j = (rand() - 0.5) * 0.10;
  r += j; g += j * 0.7; b -= j * 0.5;

  if (lv <= 2 || citedBy >= 20000 || weight >= 85) {
    // First-magnitude beacon: incandescent ivory-gold
    const t = lv === 1 ? 0.52 : (citedBy >= 50000 || weight >= 95 ? 0.62 : 0.44);
    r = r + (1.00 - r) * t;
    g = g + (0.92 - g) * t;
    b = b + (0.76 - b) * t;
  } else if (year >= 2021) {
    // Young frontier O/B stars: crisp icy blue-white
    const t = Math.min(0.45, 0.16 + ((year - 2020) / 6) * 0.25);
    r = r + (0.80 - r) * t;
    g = g + (0.93 - g) * t;
    b = b + (1.00 - b) * t;
  } else if (year <= 2005) {
    // Classic elder K/M stars: warm golden amber
    const t = Math.min(0.48, 0.16 + Math.min(1, (2006 - year) / 60) * 0.28);
    r = r + (0.98 - r) * t;
    g = g + (0.76 - g) * t;
    b = b + (0.48 - b) * t;
  } else {
    // Mid-era stars: subtle mix toward bright starlight
    const w = 0.10 + rand() * 0.12;
    r = r + (0.96 - r) * w;
    g = g + (0.95 - g) * w;
    b = b + (0.92 - b) * w;
  }
  return [clamp01(r), clamp01(g), clamp01(b)];
}

// Build orthonormal tilted disc basis (u, v, n) for miniature spiral star clusters
function makeTiltBasis(rng) {
  // Slight inclination (max ~32 deg) so clusters feel coherently aligned with the galactic disc yet organically varied
  const tilt = (rng() - 0.5) * 1.05;
  const az = rng() * Math.PI * 2;
  const nx = Math.sin(tilt) * Math.cos(az);
  const ny = Math.cos(tilt);
  const nz = Math.sin(tilt) * Math.sin(az);
  // Pick arbitrary vector not parallel to n
  const ax = Math.abs(nx) < 0.8 ? 1 : 0;
  const ay = 0;
  const az0 = Math.abs(nx) < 0.8 ? 0 : 1;
  // u = normalize(cross(a, n))
  let ux = ay * nz - az0 * ny, uy = az0 * nx - ax * nz, uz = ax * ny - ay * nx;
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul; uy /= ul; uz /= ul;
  // v = cross(n, u)
  const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
  return { u: [ux, uy, uz], v: [vx, vy, vz], n: [nx, ny, nz] };
}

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

  const pos = new Map();
  const col = new Map();
  const nebulaClouds = []; // [x, y, z, r, g, b, radius, opacity]

  const roots = [...byId.values()].filter(n => Number(n.level) === 1);
  const compRoot = roots.find(r => r.id === 'l1-comp');
  const otherRoots = roots.filter(r => r.id !== 'l1-comp');

  // 1. Place L1 Roots
  if (compRoot) {
    pos.set(compRoot.id, [0, 0, 0]);
    col.set(compRoot.id, compRoot.color || '#6366f1');
    nebulaClouds.push(0, 0, 0, 0.42, 0.45, 0.88, 560, 0.14);
  }

  otherRoots.forEach((r, idx) => {
    const angle = (idx / otherRoots.length) * Math.PI * 2 - Math.PI / 2;
    const rad = r.id === 'l1-eng' ? 1920 : 2100;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const y = Math.sin(angle * 2.5) * 240;
    pos.set(r.id, [x, y, z]);
    col.set(r.id, r.color || '#38bdf8');
    const [cr, cg, cb] = hexToRgb01(r.color || '#38bdf8');
    nebulaClouds.push(x, y, z, cr, cg, cb, r.id === 'l1-eng' ? 420 : 260, r.id === 'l1-eng' ? 0.14 : 0.09);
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
        const armAngle = (idx / kids.length) * Math.PI * 2 + 0.35;
        const armR = idx === 0 ? 520 : (720 + (idx % 3) * 155);
        const yOff = ((idx % 2 === 0 ? 1 : -1) * (72 + idx * 20));
        const x = rx + Math.cos(armAngle) * armR;
        const y = ry + yOff;
        const z = rz + Math.sin(armAngle) * armR;
        pos.set(k.id, [x, y, z]);
        const [cr, cg, cb] = hexToRgb01(hex);
        const sub = getSubSize(k.id);
        nebulaClouds.push(x, y, z, cr, cg, cb, 260 + Math.min(340, Math.sqrt(sub) * 1.9), 0.16);
      } else {
        const a = (idx / Math.max(1, kids.length)) * Math.PI * 2;
        const shellR = r.id === 'l1-eng' ? 320 : 215;
        pos.set(k.id, [
          rx + Math.cos(a) * shellR,
          ry + Math.sin(a * 2) * 80,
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
      const yc = yNorm * 0.65;
      const rr = Math.sqrt(Math.max(0.12, 1 - yc * yc));
      const th = goldenAngle * i + (hashStr(parentId) % 628) / 100;
      const sub = getSubSize(k.id);
      const szFactor = Math.min(1.55, 0.80 + Math.log10(sub + 1) * 0.24);
      const rad = (isComp ? 245 : 92) * szFactor;
      const x = pPos[0] + Math.cos(th) * rr * rad;
      const y = pPos[1] + yc * rad * 0.62;
      const z = pPos[2] + Math.sin(th) * rr * rad;
      pos.set(k.id, [x, y, z]);
      if (isComp && sub >= 800) {
        const [cr, cg, cb] = hexToRgb01(pCol);
        nebulaClouds.push(x, y, z, cr, cg, cb, 140 + Math.min(200, Math.sqrt(sub) * 1.8), 0.13);
      }
    });
  }

  // 4. Place L4 Topics / Concepts around L3 (with cleaner separation for close-up readability)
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
      const yc = yNorm * 0.68;
      const rr = Math.sqrt(Math.max(0.10, 1 - yc * yc));
      const th = goldenAngle * i + (hashStr(parentId) % 628) / 100;
      const rad = (isComp ? (72 + Math.min(110, Math.sqrt(n) * 22)) : 42) * (0.82 + (i % 5) * 0.08);
      const x = pPos[0] + Math.cos(th) * rr * rad;
      const y = pPos[1] + yc * rad * 0.68;
      const z = pPos[2] + Math.sin(th) * rr * rad;
      pos.set(k.id, [x, y, z]);
      const sub = getSubSize(k.id);
      if (isComp && sub >= 900) {
        const [cr, cg, cb] = hexToRgb01(pCol);
        nebulaClouds.push(x, y, z, cr, cg, cb, 95 + Math.min(115, Math.sqrt(sub) * 1.4), 0.11);
      }
    });
  }

  // 5. Place L5 Era Clusters / Works around L4 (miniature spiral arm layout for direct papers)
  for (const [parentId, kids] of childrenMap.entries()) {
    const parent = byId.get(parentId);
    if (!parent || Number(parent.level) !== 4) continue;
    const pPos = pos.get(parentId);
    if (!pPos) continue;
    const pCol = col.get(parentId);
    const rng = seededRand(hashStr(parentId));
    const basis = makeTiltBasis(rng);

    const clusters = kids.filter(k => childrenMap.has(k.id));
    const leaves = kids.filter(k => !childrenMap.has(k.id)).sort((a, b) => (Number(b.citedBy) || 0) - (Number(a.citedBy) || 0));

    clusters.forEach((k, i) => {
      col.set(k.id, pCol);
      const a = (i / Math.max(1, clusters.length)) * Math.PI * 2 + rng() * 0.35;
      const r = 24 + Math.min(58, Math.sqrt(clusters.length) * 14) * (0.78 + rng() * 0.42);
      const zOff = (rng() - 0.5) * r * 0.45;
      pos.set(k.id, [
        pPos[0] + (Math.cos(a) * basis.u[0] + Math.sin(a) * basis.v[0]) * r + basis.n[0] * zOff,
        pPos[1] + (Math.cos(a) * basis.u[1] + Math.sin(a) * basis.v[1]) * r + basis.n[1] * zOff,
        pPos[2] + (Math.cos(a) * basis.u[2] + Math.sin(a) * basis.v[2]) * r + basis.n[2] * zOff
      ]);
    });

    const leafSpread = 16 + Math.min(48, Math.sqrt(leaves.length) * 4.5);
    leaves.forEach((k, i) => {
      col.set(k.id, pCol);
      const frac = (i + 0.5) / Math.max(1, leaves.length);
      const arm = i % 2;
      const r = 4.5 + Math.pow(frac, 0.65) * leafSpread;
      const swirl = arm * Math.PI + r * 0.14 + (rng() - 0.5) * (0.45 + frac * 0.4);
      const thickness = (rng() - 0.5) * (3.5 + r * 0.22);
      pos.set(k.id, [
        pPos[0] + (Math.cos(swirl) * basis.u[0] + Math.sin(swirl) * basis.v[0]) * r + basis.n[0] * thickness,
        pPos[1] + (Math.cos(swirl) * basis.u[1] + Math.sin(swirl) * basis.v[1]) * r + basis.n[1] * thickness,
        pPos[2] + (Math.cos(swirl) * basis.u[2] + Math.sin(swirl) * basis.v[2]) * r + basis.n[2] * thickness
      ]);
    });
  }

  // 6. Place L6 Papers (96,959 stars!) in tilted miniature 2-arm logarithmic spiral discs!
  //    High-cited landmarks anchor the inner spiral core; papers sweep cleanly outward with crisp separation.
  for (const [parentId, kids] of childrenMap.entries()) {
    const parent = byId.get(parentId);
    if (!parent || Number(parent.level) !== 5) continue;
    const pPos = pos.get(parentId);
    if (!pPos) continue;
    const pCol = col.get(parentId);
    const rng = seededRand(hashStr(parentId));
    const basis = makeTiltBasis(rng);
    const maxSpread = 22 + Math.min(62, Math.sqrt(kids.length) * 3.1);

    const sorted = [...kids].sort((a, b) => (Number(b.citedBy) || 0) - (Number(a.citedBy) || 0));
    const n = sorted.length;
    const arms = n > 40 ? 2 : 1;

    for (let i = 0; i < n; i++) {
      const k = sorted[i];
      col.set(k.id, pCol);
      const frac = (i + 0.6) / Math.max(1, n);
      const arm = i % arms;
      // Core landmarks stay nicely spaced instead of piling onto [0,0,0]
      const r = 4.2 + Math.pow(frac, 0.62) * maxSpread * (0.86 + rng() * 0.28);
      const theta = arm * ((Math.PI * 2) / arms) + Math.log(1 + r * 0.22) * 2.15 + (rng() - 0.5) * (0.38 + frac * 0.55);
      // Slender disc profile with subtle bulge near core
      const discH = (rng() - 0.5) * (4.0 + (1 - frac * 0.5) * r * 0.28);

      const lx = Math.cos(theta) * r;
      const ly = Math.sin(theta) * r;
      pos.set(k.id, [
        pPos[0] + lx * basis.u[0] + ly * basis.v[0] + discH * basis.n[0],
        pPos[1] + lx * basis.u[1] + ly * basis.v[1] + discH * basis.n[1],
        pPos[2] + lx * basis.u[2] + ly * basis.v[2] + discH * basis.n[2]
      ]);
    }
  }

  // Pack all positioned nodes into compact GPU binary buffers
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
    const baseRgb = hexToRgb01(hex);
    const lv = Number(n.level) || 6;
    const sy = Number.isFinite(Number(n.startYear)) ? Number(n.startYear) : 2000;
    const cb = Number(n.citedBy) || 0;
    const wt = Number(n.weight) || 0;
    const starRng = seededRand(hashStr(n.id));
    const [r, g, b] = temperStarColor(baseRgb, sy, cb, wt, lv, starRng);

    let size;
    if (lv === 1) size = 26;
    else if (lv === 2) size = 17.5;
    else if (lv === 3) size = 11.2;
    else if (lv === 4) size = wt > 0 ? Math.max(7.0, Math.min(11.0, 6.4 + wt * 0.045)) : 7.4;
    else if (lv === 5 && childrenMap.has(n.id)) size = 5.2;
    else if (cb > 0) size = Math.max(2.1, Math.min(9.6, 1.85 + Math.log10(cb + 1) * 1.38));
    else if (wt > 0) size = Math.max(2.4, Math.min(9.2, 2.0 + (wt / 100) * 6.8));
    else size = 2.4;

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

    lookup[i] = [n.id, n.parentId || '', n.name, sy, cb, lv, hex];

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

  // Hierarchical cosmic skeleton edges (L1->L2->L3->L4)
  const edgeFloats = [];
  for (const n of ordered) {
    const lv = Number(n.level);
    if (lv < 2 || lv > 4) continue;
    if (!n.parentId || !pos.has(n.parentId)) continue;
    const p1 = pos.get(n.parentId);
    const p2 = pos.get(n.id);
    const [r, g, b] = hexToRgb01(col.get(n.id) || '#60a5fa');
    const dim = lv === 2 ? 0.55 : (lv === 3 ? 0.36 : 0.22);
    edgeFloats.push(p1[0], p1[1], p1[2], r * dim, g * dim, b * dim);
    edgeFloats.push(p2[0], p2[1], p2[2], r * dim, g * dim, b * dim);
  }
  const edgeBuf = new Float32Array(edgeFloats);
  const nebulaBuf = new Float32Array(nebulaClouds);

  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-points.bin'), Buffer.from(ptBuf.buffer));
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-edges.bin'), Buffer.from(edgeBuf.buffer));
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-nebula.bin'), Buffer.from(nebulaBuf.buffer));
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-anchors.json'), JSON.stringify({ count: N, anchors }), 'utf8');
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-lookup.json'), JSON.stringify(lookup), 'utf8');

  const secs = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`Built Multi-Scale Spiral Galaxy Atlas in ${secs}s:`);
  console.log(`  Stars: ${N.toLocaleString()} -> galaxy-points.bin (${(ptBuf.byteLength / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`  Nebula clouds: ${nebulaClouds.length / 8} -> galaxy-nebula.bin (${(nebulaBuf.byteLength / 1024).toFixed(1)} KB)`);
  console.log(`  Skeleton edges: ${edgeBuf.length / 12} -> galaxy-edges.bin (${(edgeBuf.byteLength / 1024).toFixed(1)} KB)`);
}

main().catch(err => { console.error(err); process.exit(1); });
