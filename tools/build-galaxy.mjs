#!/usr/bin/env node
/**
 * build-galaxy.mjs (v3.0 — 1,000,000-Star Balanced 12-Continent Supercluster Engine)
 * 直接读取 data/manifest.json 与 data/shards/*.json（100% 与分层视图节点及槽位对齐，低内存支持百万级）：
 *   1. 构建「十二星系超星系团」均衡宇宙几何（内环 4 大核心超级星系 + 外环 8 大文明与前沿星系，零碰撞、带星系倾角与旋臂色调渐变）
 *   2. 按三段连续缓冲排列星点 [Band A: L1~L4 | Band B: 12 大星系 Top 4,000 一等星 | Band C: 空间星团连续分桶]，
 *      彻底淘汰 150MB galaxy-lookup.json，零 OOM 支撑 100 万+ 星辰 60 FPS 拾取与特写！
 *   3. 输出紧凑 GPU 二进制缓冲：
 *      - data/galaxy-points.bin   (Float32Array: 9 floats/星 = x, y, z, r, g, b, size, startYear, level)
 *      - data/galaxy-pick.bin     (Uint32Array: 2 uint32/星 = [shardIdx, childSlot | (prom8<<16) | (isLandmark<<24)])
 *      - data/galaxy-shards.json  (字符串数组：父分片 ID 查表，支持任意单星按需 <5ms 懒加载详情)
 *      - data/galaxy-clusters.bin (Float32Array: 6 floats/团 = [cx, cy, cz, radius, startIdx, endIdx]，近景 200x 射线包围球剔除)
 *      - data/galaxy-edges.bin    (Float32Array: L1->L2->L3->L4 骨架 + 跨星系文明星桥连线)
 *      - data/galaxy-nebula.bin   (Float32Array: 8 floats/云 = x, y, z, r, g, b, radius, opacity，12 星系远景柔雾星云)
 *      - data/galaxy-anchors.json (Band A + Band B 全量锚点与一等星元数据)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const SHARD_DIR = path.join(DATA_DIR, 'shards');

// Curated signature L1 palettes (refined observatory jewel tones)
const L1_PALETTE = {
  'l1-comp': '#7c7cf5', // Indigo-Violet
  'l1-phys': '#4ea8f5', // Cobalt-Sapphire
  'l1-life': '#2fd19f', // Emerald-Teal
  'l1-soc': '#eab34b', // Warm Ochre-Gold
  'l1-eng': '#e58a4b', // Copper-Amber
  'l1-art': '#e86e96', // Rose-Magenta
  'l1-math': '#76b7ff', // Ice-Cerulean
  'l1-meta': '#38cfe0', // Cyan-Aqua
  'l1-phil': '#b285f7', // Amethyst-Lavender
  'l1-rel': '#f2c96b', // Burnished Saffron-Gold
  'l1-origin': '#d98f5c', // Sandstone-Terracotta
  'l1-eso': '#dc6b7a'  // Crimson-Plum
};

const COMP_L2_COLORS = {
  'l2-comp-ai': '#a78bfa',
  'l2-comp-hci': '#22d3ee',
  'l2-comp-net': '#34d399',
  'l2-comp-data': '#fbbf24',
  'l2-comp-theory': '#60a5fa',
  'l2-comp-hw': '#fb7185',
  'l2-comp-sys': '#2dd4bf'
};

// Grand 12-Continent Supercluster layout (Inner 4 super-galaxies + Outer 8 civilization/frontier galaxies)
// Staggered angles guarantee >= 1,900 unit clearance between EVERY pair of galactic cores!
const SUPERCLUSTER_SLOTS = {
  // Inner quartet (R = 1420, 90 deg apart)
  'l1-phys': { ring: 'inner', deg: 0, rad: 1420, y: 120, tiltX: 0.24, tiltZ: -0.18 },
  'l1-life': { ring: 'inner', deg: 90, rad: 1420, y: -110, tiltX: -0.20, tiltZ: 0.22 },
  'l1-soc': { ring: 'inner', deg: 180, rad: 1420, y: 135, tiltX: 0.18, tiltZ: 0.20 },
  'l1-comp': { ring: 'inner', deg: 270, rad: 1420, y: -95, tiltX: -0.22, tiltZ: -0.16 },
  // Outer grand ring (R = 3180, 45 deg apart, offset 22.5 deg from inner)
  'l1-eng': { ring: 'outer', deg: 22.5, rad: 3180, y: -210, tiltX: 0.26, tiltZ: 0.14 },
  'l1-meta': { ring: 'outer', deg: 67.5, rad: 3180, y: 240, tiltX: -0.24, tiltZ: -0.18 },
  'l1-origin': { ring: 'outer', deg: 112.5, rad: 3180, y: -240, tiltX: 0.22, tiltZ: -0.22 },
  'l1-art': { ring: 'outer', deg: 157.5, rad: 3180, y: 220, tiltX: -0.18, tiltZ: 0.24 },
  'l1-phil': { ring: 'outer', deg: 202.5, rad: 3180, y: -195, tiltX: 0.25, tiltZ: 0.16 },
  'l1-rel': { ring: 'outer', deg: 247.5, rad: 3180, y: 250, tiltX: -0.22, tiltZ: -0.20 },
  'l1-math': { ring: 'outer', deg: 292.5, rad: 3180, y: -220, tiltX: 0.20, tiltZ: -0.22 },
  'l1-eso': { ring: 'outer', deg: 337.5, rad: 3180, y: 190, tiltX: -0.26, tiltZ: 0.18 }
};

function hexToRgb01(hex) {
  let h = String(hex || '#60a5fa').replace('#', '').trim();
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const ch = (i, fb) => { const v = parseInt(h.slice(i, i + 2), 16); return (Number.isNaN(v) ? fb : v) / 255; };
  return [ch(0, 96), ch(2, 165), ch(4, 250)];
}

function rgb01ToHex(r, g, b) {
  const toH = v => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

// Shift hue of a hex color by deltaDeg (-180..180) so L2 spiral arms within each galaxy have rich chromatic depth
function shiftHexHue(hex, deltaDeg, satBoost = 1.0) {
  const [r, g, b] = hexToRgb01(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0, s = max === 0 ? 0 : d / max, v = max;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  h = (h + deltaDeg / 360 + 10) % 1;
  s = Math.max(0.18, Math.min(0.88, s * satBoost));
  const i = Math.floor(h * 6), f = h * 6 - i;
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  let nr, ng, nb;
  switch (i % 6) {
    case 0: nr = v; ng = t; nb = p; break;
    case 1: nr = q; ng = v; nb = p; break;
    case 2: nr = p; ng = v; nb = t; break;
    case 3: nr = p; ng = q; nb = v; break;
    case 4: nr = t; ng = p; nb = v; break;
    default: nr = v; ng = p; nb = q; break;
  }
  return rgb01ToHex(nr, ng, nb);
}

function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

function temperStarColor(baseRgb, year, citedBy, weight, lv, rand, isCurated = false) {
  let [r, g, b] = baseRgb;
  const j = (rand() - 0.5) * 0.09;
  r += j; g += j * 0.7; b -= j * 0.5;

  if (isCurated) {
    // Luminous warm ivory-amber beacon for curated Chinese encyclopedia stars
    const t = 0.50;
    r = r + (1.00 - r) * t;
    g = g + (0.91 - g) * t;
    b = b + (0.72 - b) * t;
  } else if (lv <= 2 || citedBy >= 20000 || weight >= 85) {
    const t = lv === 1 ? 0.52 : (citedBy >= 50000 || weight >= 95 ? 0.62 : 0.44);
    r = r + (1.00 - r) * t;
    g = g + (0.92 - g) * t;
    b = b + (0.76 - b) * t;
  } else if (year >= 2021) {
    const t = Math.min(0.42, 0.14 + ((year - 2020) / 6) * 0.24);
    r = r + (0.80 - r) * t;
    g = g + (0.93 - g) * t;
    b = b + (1.00 - b) * t;
  } else if (year <= 1985) {
    const t = Math.min(0.46, 0.14 + Math.min(1, (1990 - year) / 120) * 0.28);
    r = r + (0.98 - r) * t;
    g = g + (0.76 - g) * t;
    b = b + (0.48 - b) * t;
  } else {
    const w = 0.08 + rand() * 0.12;
    r = r + (0.96 - r) * w;
    g = g + (0.95 - g) * w;
    b = b + (0.92 - b) * w;
  }
  return [clamp01(r), clamp01(g), clamp01(b)];
}

function makeBasisFromAngles(tiltX, tiltZ) {
  const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
  const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);
  // Rotate standard XZ plane (u=[1,0,0], v=[0,0,1], n=[0,1,0]) by tiltX and tiltZ
  const u = [cz, sz, 0];
  const n = [-sz * cx, cz * cx, sx];
  // v = cross(n, u)
  const vx = n[1] * u[2] - n[2] * u[1];
  const vy = n[2] * u[0] - n[0] * u[2];
  const vz = n[0] * u[1] - n[1] * u[0];
  const vl = Math.hypot(vx, vy, vz) || 1;
  return { u, v: [vx / vl, vy / vl, vz / vl], n };
}

function makeTiltBasis(rng) {
  const tilt = (rng() - 0.5) * 1.05;
  const az = rng() * Math.PI * 2;
  const nx = Math.sin(tilt) * Math.cos(az);
  const ny = Math.cos(tilt);
  const nz = Math.sin(tilt) * Math.sin(az);
  const ax = Math.abs(nx) < 0.8 ? 1 : 0;
  const ay = 0;
  const az0 = Math.abs(nx) < 0.8 ? 0 : 1;
  let ux = ay * nz - az0 * ny, uy = az0 * nx - ax * nz, uz = ax * ny - ay * nx;
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul; uy /= ul; uz /= ul;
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

function prominenceScore(n) {
  return n.cb + (n.wt > 0 ? Math.round(Math.pow(n.wt / 10, 3.2) * 12) : 0);
}

// Load lightweight node graph directly from data/manifest.json + data/shards/*.json
function loadIndexedGraph() {
  const manifest = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'manifest.json'), 'utf8'));
  const byId = new Map();
  const childrenMap = new Map();
  const shardIds = [];
  const shardIdToIdx = new Map();

  for (const r of manifest.roots || []) {
    byId.set(r.id, {
      id: r.id, parentId: null, rootId: r.id, name: r.name,
      lv: 1, sy: Number(r.startYear) || 0, cb: Number(r.citedBy) || 0, wt: Number(r.weight) || 0,
      sub: Number(r.actualTotal) || 1, color: L1_PALETTE[r.id] || r.color || '#60a5fa',
      crossLinks: r.crossLinks || [],
      shardIdx: 0xFFFFFFFF, childSlot: 0
    });
  }

  const shardFiles = fs.readdirSync(SHARD_DIR).filter(f => f.endsWith('.json')).sort();
  for (const f of shardFiles) {
    const sh = JSON.parse(fs.readFileSync(path.join(SHARD_DIR, f), 'utf8'));
    const parentId = sh.parentId;
    if (!parentId || !Array.isArray(sh.children)) continue;
    let sIdx = shardIdToIdx.get(parentId);
    if (sIdx === undefined) {
      sIdx = shardIds.length;
      shardIds.push(parentId);
      shardIdToIdx.set(parentId, sIdx);
    }
    const kids = [];
    for (let slot = 0; slot < sh.children.length; slot++) {
      const c = sh.children[slot];
      if (!c?.id) continue;
      const node = {
        id: c.id,
        parentId,
        rootId: c.rootId || parentId,
        name: c.name || c.id,
        lv: Number(c.level) || 6,
        sy: Number.isFinite(Number(c.startYear)) ? Number(c.startYear) : 2000,
        cb: Number(c.citedBy) || 0,
        wt: Number(c.weight) || 0,
        sub: Number(c.actualTotal) || 1,
        color: c.color || '',
        cur: !!(c.curated || c.guide),
        crossLinks: c.level <= 3 && Array.isArray(c.crossLinks) ? c.crossLinks : [],
        shardIdx: sIdx,
        childSlot: slot
      };
      byId.set(node.id, node);
      kids.push(node);
    }
    childrenMap.set(parentId, kids);
  }

  return { byId, childrenMap, shardIds };
}

async function main() {
  const t0 = Date.now();
  console.log('Loading indexed knowledge graph from manifest + shards...');
  const { byId, childrenMap, shardIds } = loadIndexedGraph();
  console.log(`  Loaded ${byId.size.toLocaleString()} nodes across ${shardIds.length.toLocaleString()} shards in ${((Date.now() - t0) / 1000).toFixed(2)}s`);

  const pos = new Map();
  const col = new Map();
  const rootBasis = new Map();
  const nebulaClouds = []; // [x, y, z, r, g, b, radius, opacity]

  const roots = [...byId.values()].filter(n => n.lv === 1);
  const populatedContinents = roots.filter(r => r.sub >= 2000).length;
  console.log(`  Populated continents (>=2,000 nodes): ${populatedContinents} / ${roots.length}`);

  // 1. Place L1 Roots as 12 Sovereign Galaxies in the Grand Supercluster
  roots.forEach((r, idx) => {
    const slot = SUPERCLUSTER_SLOTS[r.id];
    let x, y, z, basis;
    if (slot) {
      const radAngle = (slot.deg * Math.PI) / 180;
      x = Math.cos(radAngle) * slot.rad;
      z = Math.sin(radAngle) * slot.rad;
      y = slot.y;
      basis = makeBasisFromAngles(slot.tiltX, slot.tiltZ);
    } else {
      const a = (idx / Math.max(1, roots.length)) * Math.PI * 2;
      x = Math.cos(a) * 3200;
      z = Math.sin(a) * 3200;
      y = Math.sin(a * 2) * 240;
      basis = makeBasisFromAngles(0.2, 0.15);
    }
    pos.set(r.id, [x, y, z]);
    rootBasis.set(r.id, basis);
    const hex = L1_PALETTE[r.id] || r.color || '#60a5fa';
    col.set(r.id, hex);
    const [cr, cg, cb] = hexToRgb01(hex);
    const galR = 230 + Math.min(440, Math.pow(r.sub, 0.34) * 6.8);
    nebulaClouds.push(x, y, z, cr, cg, cb, galR, 0.16);
  });

  // 2. Place L2 Disciplines as Logarithmic Spiral Arms inside each L1 Galaxy's tilted disc
  for (const r of roots) {
    const [rx, ry, rz] = pos.get(r.id);
    const basis = rootBasis.get(r.id);
    const kids = [...(childrenMap.get(r.id) || [])].sort((a, b) => b.sub - a.sub);
    const rHex = col.get(r.id);
    const isComp = r.id === 'l1-comp';
    // Disc span scales smoothly with continent volume so every continent feels substantial yet separated
    const maxArmR = Math.max(210, Math.min(540, 145 + Math.pow(r.sub, 0.33) * 6.4));

    kids.forEach((k, idx) => {
      const hex = (isComp && COMP_L2_COLORS[k.id])
        ? COMP_L2_COLORS[k.id]
        : shiftHexHue(rHex, ((idx % 5) - 2) * 14, 1.04);
      col.set(k.id, hex);

      const n = Math.max(1, kids.length);
      const frac = (idx + 0.5) / n;
      const armAngle = (idx / n) * Math.PI * 2 + (hashStr(r.id) % 628) / 100;
      const armR = (idx === 0 && n > 4) ? maxArmR * 0.54 : maxArmR * (0.68 + (idx % 3) * 0.15 + frac * 0.08);
      const yOff = ((idx % 2 === 0 ? 1 : -1) * (28 + (idx % 3) * 26));
      const lx = Math.cos(armAngle) * armR;
      const ly = Math.sin(armAngle) * armR;
      const x = rx + lx * basis.u[0] + ly * basis.v[0] + yOff * basis.n[0];
      const y = ry + lx * basis.u[1] + ly * basis.v[1] + yOff * basis.n[1];
      const z = rz + lx * basis.u[2] + ly * basis.v[2] + yOff * basis.n[2];
      pos.set(k.id, [x, y, z]);

      if (k.sub >= 1200) {
        const [cr, cg, cb] = hexToRgb01(hex);
        nebulaClouds.push(x, y, z, cr, cg, cb, 140 + Math.min(260, Math.pow(k.sub, 0.36) * 5.2), 0.13);
      }
    });
  }

  // 3. Place L3 Branches around L2
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (const [parentId, kids] of childrenMap.entries()) {
    const parent = byId.get(parentId);
    if (!parent || parent.lv !== 2) continue;
    const pPos = pos.get(parentId);
    if (!pPos) continue;
    const pCol = col.get(parentId);
    const basis = rootBasis.get(parent.rootId) || makeBasisFromAngles(0.15, 0.1);
    const sorted = [...kids].sort((a, b) => b.sub - a.sub);

    sorted.forEach((k, i) => {
      col.set(k.id, shiftHexHue(pCol, ((i % 3) - 1) * 7));
      const n = sorted.length;
      const th = (i / Math.max(1, n)) * Math.PI * 2 + (hashStr(parentId) % 628) / 100;
      const szFactor = Math.min(1.45, 0.72 + Math.log10(k.sub + 1) * 0.20);
      const rad = (95 + Math.min(135, Math.pow(parent.sub, 0.28) * 5.5)) * szFactor;
      const zOff = ((i % 3) - 1) * rad * 0.24;
      const lx = Math.cos(th) * rad;
      const ly = Math.sin(th) * rad;
      const x = pPos[0] + lx * basis.u[0] + ly * basis.v[0] + zOff * basis.n[0];
      const y = pPos[1] + lx * basis.u[1] + ly * basis.v[1] + zOff * basis.n[1];
      const z = pPos[2] + lx * basis.u[2] + ly * basis.v[2] + zOff * basis.n[2];
      pos.set(k.id, [x, y, z]);
      if (k.sub >= 3500) {
        const [cr, cg, cb] = hexToRgb01(pCol);
        nebulaClouds.push(x, y, z, cr, cg, cb, 105 + Math.min(140, Math.pow(k.sub, 0.34) * 3.2), 0.10);
      }
    });
  }

  // 4. Place L4 Topics / Civilization Categories around L3
  for (const [parentId, kids] of childrenMap.entries()) {
    const parent = byId.get(parentId);
    if (!parent || parent.lv !== 3) continue;
    const pPos = pos.get(parentId);
    if (!pPos) continue;
    const pCol = col.get(parentId);
    const sorted = [...kids].sort((a, b) => b.sub - a.sub);

    sorted.forEach((k, i) => {
      col.set(k.id, pCol);
      const n = sorted.length;
      const yNorm = n <= 1 ? 0 : 1 - (i / (n - 1)) * 2;
      const yc = yNorm * 0.62;
      const rr = Math.sqrt(Math.max(0.12, 1 - yc * yc));
      const th = goldenAngle * i + (hashStr(parentId) % 628) / 100;
      const rad = (52 + Math.min(110, Math.sqrt(n) * 19 + Math.log10(k.sub + 1) * 12)) * (0.82 + (i % 5) * 0.08);
      const x = pPos[0] + Math.cos(th) * rr * rad;
      const y = pPos[1] + yc * rad * 0.64;
      const z = pPos[2] + Math.sin(th) * rr * rad;
      pos.set(k.id, [x, y, z]);
    });
  }

  // 5. Place L5 Era Clusters / Direct Works around L4
  for (const [parentId, kids] of childrenMap.entries()) {
    const parent = byId.get(parentId);
    if (!parent || parent.lv !== 4) continue;
    const pPos = pos.get(parentId);
    if (!pPos) continue;
    const pCol = col.get(parentId);
    const rng = seededRand(hashStr(parentId));
    const basis = makeTiltBasis(rng);

    const clusters = kids.filter(k => childrenMap.has(k.id));
    const leaves = kids.filter(k => !childrenMap.has(k.id)).sort((a, b) => prominenceScore(b) - prominenceScore(a));

    clusters.forEach((k, i) => {
      col.set(k.id, pCol);
      const n = Math.max(1, clusters.length);
      // Golden-spiral disc distribution so even 30+ L5 era clusters around a large L4 stay well-separated
      const frac = (i + 0.6) / n;
      const a = goldenAngle * i + rng() * 0.28;
      const r = 18 + Math.sqrt(frac) * Math.min(82, 22 + Math.sqrt(n) * 14) * (0.86 + rng() * 0.28);
      const zOff = (rng() - 0.5) * r * 0.42;
      pos.set(k.id, [
        pPos[0] + (Math.cos(a) * basis.u[0] + Math.sin(a) * basis.v[0]) * r + basis.n[0] * zOff,
        pPos[1] + (Math.cos(a) * basis.u[1] + Math.sin(a) * basis.v[1]) * r + basis.n[1] * zOff,
        pPos[2] + (Math.cos(a) * basis.u[2] + Math.sin(a) * basis.v[2]) * r + basis.n[2] * zOff
      ]);
    });

    const leafSpread = 16 + Math.min(48, Math.sqrt(leaves.length) * 4.2);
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

  // 6. Place L6 Stars (~1,000,000 stars!) in tilted miniature 2-arm logarithmic spiral discs
  for (const [parentId, kids] of childrenMap.entries()) {
    const parent = byId.get(parentId);
    if (!parent || parent.lv !== 5) continue;
    const pPos = pos.get(parentId);
    if (!pPos) continue;
    const pCol = col.get(parentId);
    const rng = seededRand(hashStr(parentId));
    const basis = makeTiltBasis(rng);
    const maxSpread = 20 + Math.min(54, Math.sqrt(kids.length) * 2.9);

    const n = kids.length;
    const arms = n > 36 ? 2 : 1;

    for (let i = 0; i < n; i++) {
      const k = kids[i];
      col.set(k.id, pCol);
      const frac = (i + 0.6) / Math.max(1, n);
      const arm = i % arms;
      const r = 3.8 + Math.pow(frac, 0.62) * maxSpread * (0.86 + rng() * 0.28);
      const theta = arm * ((Math.PI * 2) / arms) + Math.log(1 + r * 0.22) * 2.15 + (rng() - 0.5) * (0.38 + frac * 0.55);
      const discH = (rng() - 0.5) * (3.6 + (1 - frac * 0.5) * r * 0.26);

      const lx = Math.cos(theta) * r;
      const ly = Math.sin(theta) * r;
      pos.set(k.id, [
        pPos[0] + lx * basis.u[0] + ly * basis.v[0] + discH * basis.n[0],
        pPos[1] + lx * basis.u[1] + ly * basis.v[1] + discH * basis.n[1],
        pPos[2] + lx * basis.u[2] + ly * basis.v[2] + discH * basis.n[2]
      ]);
    }
  }

  // ---------------------------------------------------------------------------
  // 3-Band Star Ordering for 1M-Scale Zero-OOM GPU & Spatial Culling:
  //   Band A: [0 .. l4End)             All L1..L4 structural nodes
  //   Band B: [l4End .. landmarkEnd)   Top ~4,000 balanced first-magnitude L5/L6 landmarks across all 12 continents
  //   Band C: [landmarkEnd .. N)       Remaining L5/L6 stars grouped contiguously by L5/L4 spatial cluster!
  // ---------------------------------------------------------------------------
  const bandA = [];
  const leafCandidates = [];
  for (const n of byId.values()) {
    if (!pos.has(n.id)) continue;
    if (n.lv <= 4) bandA.push(n);
    else leafCandidates.push(n);
  }
  bandA.sort((a, b) => a.lv - b.lv || b.sub - a.sub);

  // Pick balanced Top ~4,000 landmarks (at least 250 per continent where available + global top)
  const LANDMARK_TOTAL = 4000;
  const PER_CONT_QUOTA = 260;
  const pureLeaves = leafCandidates.filter(n => !childrenMap.has(n.id));
  pureLeaves.sort((a, b) => prominenceScore(b) - prominenceScore(a));

  const landmarkSet = new Set();
  const contPicked = new Map();
  for (const n of pureLeaves) {
    const c = contPicked.get(n.rootId) || 0;
    if (c < PER_CONT_QUOTA) {
      landmarkSet.add(n.id);
      contPicked.set(n.rootId, c + 1);
    }
  }
  for (const n of pureLeaves) {
    if (landmarkSet.size >= LANDMARK_TOTAL) break;
    landmarkSet.add(n.id);
  }

  const bandB = [];
  const clusterGroups = new Map(); // clusterKey -> nodes[]
  for (const n of leafCandidates) {
    if (landmarkSet.has(n.id)) {
      bandB.push(n);
      continue;
    }
    // Group remaining L5/L6 stars by their L5 parent (or L4 parent for L5 wrappers) -> tight ~50-240 star spheres!
    const clusterKey = n.lv === 6 ? (n.parentId || n.rootId) : (n.parentId || n.id);
    let grp = clusterGroups.get(clusterKey);
    if (!grp) { grp = []; clusterGroups.set(clusterKey, grp); }
    grp.push(n);
  }
  bandB.sort((a, b) => prominenceScore(b) - prominenceScore(a));

  const l4End = bandA.length;
  const landmarkEnd = l4End + bandB.length;

  // Assemble final ordered array + compute tight bounding sphere per Band C cluster
  const ordered = new Array(bandA.length + bandB.length + (leafCandidates.length - bandB.length));
  let cursor = 0;
  for (let i = 0; i < bandA.length; i++) ordered[cursor++] = bandA[i];
  for (let i = 0; i < bandB.length; i++) ordered[cursor++] = bandB[i];

  const clusterFloats = []; // [cx, cy, cz, radius, startIdx, endIdx]
  for (const grp of clusterGroups.values()) {
    if (!grp.length) continue;
    const startIdx = cursor;
    let sumX = 0, sumY = 0, sumZ = 0;
    for (let i = 0; i < grp.length; i++) {
      const p = pos.get(grp[i].id);
      sumX += p[0]; sumY += p[1]; sumZ += p[2];
      ordered[cursor++] = grp[i];
    }
    const endIdx = cursor;
    const cx = sumX / grp.length, cy = sumY / grp.length, cz = sumZ / grp.length;
    let maxR2 = 0;
    for (let i = 0; i < grp.length; i++) {
      const p = pos.get(grp[i].id);
      const dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > maxR2) maxR2 = d2;
    }
    clusterFloats.push(cx, cy, cz, Math.sqrt(maxR2) + 8.0, startIdx, endIdx);
  }

  const N = cursor;
  const FLOATS_PER_PT = 9;
  const ptBuf = new Float32Array(N * FLOATS_PER_PT);
  const pickBuf = new Uint32Array(N * 2);
  const anchors = [];

  for (let i = 0; i < N; i++) {
    const n = ordered[i];
    const [x, y, z] = pos.get(n.id);
    const hex = col.get(n.id) || '#60a5fa';
    const baseRgb = hexToRgb01(hex);
    const lv = n.lv;
    const sy = n.sy;
    const cb = n.cb;
    const wt = n.wt;
    const starRng = seededRand(hashStr(n.id));
    const [r, g, b] = temperStarColor(baseRgb, sy, cb, wt, lv, starRng, !!n.cur);

    let size;
    if (lv === 1) size = 28;
    else if (lv === 2) size = 18.5;
    else if (lv === 3) size = 11.8;
    else if (lv === 4) size = n.cur ? 10.6 : (wt > 0 ? Math.max(7.2, Math.min(11.0, 6.4 + wt * 0.045)) : 7.6);
    else if (lv === 5 && childrenMap.has(n.id)) size = 5.0;
    else if (cb > 0) size = Math.max(1.95, Math.min(9.6, 1.75 + Math.log10(cb + 1) * 1.38));
    else if (wt > 0) size = Math.max(2.3, Math.min(9.2, 1.9 + (wt / 100) * 6.8));
    else size = 2.05;

    const off = i * FLOATS_PER_PT;
    ptBuf[off] = x;
    ptBuf[off + 1] = y;
    ptBuf[off + 2] = z;
    ptBuf[off + 3] = r;
    ptBuf[off + 4] = g;
    ptBuf[off + 5] = b;
    ptBuf[off + 6] = size;
    ptBuf[off + 7] = sy;
    ptBuf[off + 8] = lv;

    const prom = prominenceScore(n);
    const prom8 = Math.min(255, Math.round(Math.log10(prom + 1) * 42));
    const isLm = i >= l4End && i < landmarkEnd ? 1 : 0;
    pickBuf[i * 2] = n.shardIdx >>> 0;
    pickBuf[i * 2 + 1] = ((n.childSlot & 0xFFFF) | ((prom8 & 0xFF) << 16) | (isLm << 24)) >>> 0;

    if (i < landmarkEnd) {
      const anc = {
        i,
        id: n.id,
        pid: n.parentId || '',
        r: n.rootId,
        n: n.name,
        lv,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
        z: Math.round(z * 10) / 10,
        c: hex,
        y0: sy,
        cb,
        wt,
        sub: n.sub
      };
      if (n.cur) anc.cur = 1;
      anchors.push(anc);
    }
  }

  // Cosmic skeleton edges (L1->L2->L3->L4) + delicate inter-continental filament bridges!
  const edgeFloats = [];
  for (let i = 0; i < l4End; i++) {
    const n = ordered[i];
    if (n.lv >= 2 && n.parentId && pos.has(n.parentId)) {
      const p1 = pos.get(n.parentId);
      const p2 = pos.get(n.id);
      const [r, g, b] = hexToRgb01(col.get(n.id) || '#60a5fa');
      const dim = n.lv === 2 ? 0.56 : (n.lv === 3 ? 0.34 : 0.20);
      edgeFloats.push(p1[0], p1[1], p1[2], r * dim, g * dim, b * dim);
      edgeFloats.push(p2[0], p2[1], p2[2], r * dim, g * dim, b * dim);
    }
    // Delicate inter-continental cross-links between L1/L2/L3 hubs
    if (n.lv <= 3 && n.crossLinks?.length) {
      const p1 = pos.get(n.id);
      for (const cid of n.crossLinks) {
        const tgt = byId.get(cid);
        if (!tgt || tgt.rootId === n.rootId || !pos.has(cid) || n.id > cid) continue;
        const p2 = pos.get(cid);
        edgeFloats.push(p1[0], p1[1], p1[2], 0.58, 0.50, 0.36);
        edgeFloats.push(p2[0], p2[1], p2[2], 0.58, 0.50, 0.36);
      }
    }
  }

  const edgeBuf = new Float32Array(edgeFloats);
  const nebulaBuf = new Float32Array(nebulaClouds);
  const clusterBuf = new Float32Array(clusterFloats);

  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-points.bin'), Buffer.from(ptBuf.buffer));
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-pick.bin'), Buffer.from(pickBuf.buffer));
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-clusters.bin'), Buffer.from(clusterBuf.buffer));
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-edges.bin'), Buffer.from(edgeBuf.buffer));
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-nebula.bin'), Buffer.from(nebulaBuf.buffer));
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-shards.json'), JSON.stringify(shardIds), 'utf8');
  fs.writeFileSync(path.join(DATA_DIR, 'galaxy-anchors.json'), JSON.stringify({
    version: 3,
    count: N,
    l4End,
    landmarkEnd,
    overviewDist: 7050,
    maxDist: 10800,
    anchors
  }), 'utf8');

  // Remove legacy monolithic galaxy-lookup.json (would be 150MB at 1M scale!)
  const legacyLookup = path.join(DATA_DIR, 'galaxy-lookup.json');
  if (fs.existsSync(legacyLookup)) fs.unlinkSync(legacyLookup);

  const secs = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`\nBuilt v3.0 12-Continent Million-Star Supercluster in ${secs}s:`);
  console.log(`  Stars: ${N.toLocaleString()} (L1-L4: ${l4End.toLocaleString()} | Landmarks: ${(landmarkEnd - l4End).toLocaleString()} | Clustered leaves: ${(N - landmarkEnd).toLocaleString()})`);
  console.log(`  galaxy-points.bin:   ${(ptBuf.byteLength / 1024 / 1024).toFixed(2)} MB`);
  console.log(`  galaxy-pick.bin:     ${(pickBuf.byteLength / 1024 / 1024).toFixed(2)} MB (${shardIds.length.toLocaleString()} shard refs)`);
  console.log(`  galaxy-clusters.bin: ${(clusterBuf.byteLength / 1024).toFixed(1)} KB (${(clusterFloats.length / 6).toLocaleString()} spatial bounding spheres)`);
  console.log(`  galaxy-nebula.bin:   ${(nebulaBuf.byteLength / 1024).toFixed(1)} KB (${nebulaClouds.length / 8} nebula clouds)`);
  console.log(`  galaxy-edges.bin:    ${(edgeBuf.byteLength / 1024).toFixed(1)} KB (${edgeBuf.length / 12} edges)`);
}

main().catch(err => { console.error(err); process.exit(1); });
