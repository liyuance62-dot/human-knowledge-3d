#!/usr/bin/env node
/**
 * verify-repo.mjs — Lightweight automated verification suite for CI & local dev.
 *   1. Validates yijing/engine.js (64 unique King Wen hexagrams, Leibniz 6-bit bijection, 3-coin cast, 本/之/互/错/综)
 *   2. Validates JSON syntax across tracked data/*.json and data/raw/*.json
 *   3. Checks JS syntax across assets/*.js, yijing/engine.js, and tools/*.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// 1. Verify yijing/engine.js
const E = require(path.join(ROOT, 'yijing', 'engine.js'));
assert.equal(E.HEX64.length, 64, 'HEX64 must contain 64 entries');

const seenKw = new Set();
for (let v = 0; v < 64; v++) {
  const h = E.decode(v);
  assert.equal(h.val, v);
  assert.equal(h.bin, v.toString(2).padStart(6, '0'));
  assert.ok(h.kwNo >= 1 && h.kwNo <= 64, `Invalid kwNo ${h.kwNo}`);
  seenKw.add(h.kwNo);
  assert.equal(E.BY_KING_WEN[h.kwNo], v, `BY_KING_WEN mismatch for #${h.kwNo}`);
}
assert.equal(seenKw.size, 64, 'King Wen numbers 1..64 must be unique');
assert.equal(E.decode(63).fullName, '乾为天');
assert.equal(E.decode(0).fullName, '坤为地');
assert.equal(E.decode(42).fullName, '水火既济');
assert.equal(E.decode(21).fullName, '火水未济');

// Verify 本卦 -> 之卦 / 互 / 错 / 综 on 水火既济 with 三爻 moving
const lines = E.valToBits(42).map((bit, i) => ({
  coins: bit ? [3, 2, 2] : [3, 3, 2],
  sum: i === 2 ? 9 : (bit ? 7 : 8),
  bit,
  moving: i === 2,
  label: i === 2 ? '老阳' : (bit ? '少阳' : '少阴')
}));
const rd = E.analyzeLines(lines);
assert.equal(rd.ben.fullName, '水火既济');
assert.equal(rd.zhi.fullName, '水雷屯');
assert.equal(rd.hu.fullName, '火水未济');
assert.equal(rd.cuo.fullName, '火水未济');
assert.equal(rd.zong.fullName, '火水未济');
console.log('[PASS] yijing/engine.js 64-hexagram mathematics verified.');

// 2. Validate tracked JSON files
const jsonDirs = [path.join(ROOT, 'data'), path.join(ROOT, 'data', 'raw')];
let jsonChecked = 0;
for (const dir of jsonDirs) {
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.json')) continue;
    const fp = path.join(dir, name);
    if (!fs.statSync(fp).isFile()) continue;
    JSON.parse(fs.readFileSync(fp, 'utf8'));
    jsonChecked++;
  }
}
assert.ok(jsonChecked > 0, 'Expected tracked JSON files under data/');
console.log(`[PASS] ${jsonChecked} JSON data files parsed cleanly.`);

// 3. Syntax check JS & MJS files
const jsFiles = [
  path.join(ROOT, 'assets', 'atlas-core.js'),
  path.join(ROOT, 'assets', 'lab-yijing.js'),
  ...fs.readdirSync(path.join(ROOT, 'yijing'))
    .filter(f => f.endsWith('.js'))
    .map(f => path.join(ROOT, 'yijing', f)),
  ...fs.readdirSync(path.join(ROOT, 'tools'))
    .filter(f => f.endsWith('.mjs'))
    .map(f => path.join(ROOT, 'tools', f))
];
for (const fp of jsFiles) {
  execFileSync(process.execPath, ['--check', fp], { stdio: 'pipe' });
}
console.log(`[PASS] ${jsFiles.length} JavaScript modules passed node --check.`);
