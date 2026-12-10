#!/usr/bin/env node
/**
 * build-netlify.mjs — Assemble lean, full-featured v4.1 static production bundle in dist-netlify/
 * Includes:
 *   - index.html (Poetry Cloud prologue + 12-continent 3D orrery + 258 curated CN guides + 8 Trails + 8 Constellations)
 *   - galaxy.html (Full 1,169,600-star WebGL HDR supercluster + 8 Constellations + Curved Luminous Trails)
 *   - All L1/L2/L3 shards (~251 files, ~3.5 MB) -> 100% of curated guides & core hierarchy work seamlessly
 *   - Top 30,000 Hot Search + L1-L4 Core Search (disables 307MB deep search-chunks so zero 404s online)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist-netlify');
const OUT_DATA = path.join(OUT, 'data');
const OUT_SHARDS = path.join(OUT_DATA, 'shards');
const OUT_ASSETS = path.join(OUT, 'assets');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT_SHARDS, { recursive: true });
fs.mkdirSync(OUT_ASSETS, { recursive: true });

// 1. Copy HTML & Assets
for (const f of ['index.html', 'galaxy.html']) {
  fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
}
for (const f of ['atlas.css', 'atlas-core.js']) {
  fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(OUT_ASSETS, f));
}

// 2. Copy top-level data binaries & JSONs
const dataFiles = [
  'bundle-fallback.js',
  'constellations.json',
  'curated-index.json',
  'trails.json',
  'timeline-index.json',
  'search-core.json',
  'search-hot.json',
  'galaxy-anchors.json',
  'galaxy-shards.json',
  'galaxy-points.bin',
  'galaxy-pick.bin',
  'galaxy-clusters.bin',
  'galaxy-edges.bin',
  'galaxy-nebula.bin'
];
for (const f of dataFiles) {
  const src = path.join(ROOT, 'data', f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT_DATA, f));
}

// 3. Copy manifest with searchChunkCount = 0 so online search uses Core + Top 30k Hot cleanly without 404s
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'manifest.json'), 'utf8'));
manifest.searchChunkCount = 0;
fs.writeFileSync(path.join(OUT_DATA, 'manifest.json'), JSON.stringify(manifest), 'utf8');

// 4. Copy ALL L1, L2, L3 shards (contains all L2, L3, and ALL L4 nodes including all 258 curated Chinese guides!)
const shardDir = path.join(ROOT, 'data', 'shards');
let shardCopied = 0, shardBytes = 0;
for (const f of fs.readdirSync(shardDir)) {
  if (!f.endsWith('.json')) continue;
  if (/^l[123]-/.test(f)) {
    const src = path.join(shardDir, f);
    const dst = path.join(OUT_SHARDS, f);
    fs.copyFileSync(src, dst);
    shardCopied++;
    shardBytes += fs.statSync(src).size;
  }
}

// 5. Write Netlify CDN caching _headers
const headers = `/data/*.bin
  Cache-Control: public, max-age=604800

/data/*.json
  Cache-Control: public, max-age=3600

/data/shards/*.json
  Cache-Control: public, max-age=86400

/assets/*
  Cache-Control: public, max-age=3600
`;
fs.writeFileSync(path.join(OUT, '_headers'), headers, 'utf8');

function dirStats(d) {
  let n = 0, b = 0;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const fp = path.join(d, e.name);
    if (e.isDirectory()) { const r = dirStats(fp); n += r.n; b += r.b; }
    else { n++; b += fs.statSync(fp).size; }
  }
  return { n, b };
}
const st = dirStats(OUT);
console.log(`Built dist-netlify/: ${st.n} files, ${(st.b / 1048576).toFixed(2)} MB (incl. ${shardCopied} L1-L3 shards = ${(shardBytes / 1048576).toFixed(2)} MB)`);
