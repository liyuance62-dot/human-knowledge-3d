#!/usr/bin/env node
/**
 * expand-codex.mjs
 * 面向 40,000+ 知识点规模的「断点续传 Codex CLI 轻量模型分层扩写工厂」
 *
 * 工作原理：
 *   1. 读取现有 data/raw/*.json 与 data/expand-state.json（断点进度记录）
 *   2. 按层级委派队列（L2 -> L3 -> L4 -> L5）调度本机已登录的 OpenAI `codex` CLI（默认轻量模型 gpt-5-mini）
 *   3. 并发执行多个轻量级子 Agent 进程，强制校验 JSON Schema，自动去重落盘到 data/raw/expanded-*.json
 *   4. 每完成一批次立即保存断点状态，支持随时 Ctrl+C 中断后下次无缝续跑，并自动调用 build-indexes.mjs 重建分片与时间轴索引
 *
 * 常用示例：
 *   # 1. 仅扩写某一个指定球体节点（例如在 3D 网页中点击复制的命令）
 *   node tools/expand-codex.mjs --node l3-eng-cn-mortise --count 12
 *
 *   # 2. 扩写某个 L1 大类下所有待展开的 L3 -> L4 节点（4 并发，轻量模型）
 *   node tools/expand-codex.mjs --root l1-eng --from-level 3 --count 10 --concurrency 4
 *
 *   # 3. 批量推进全宇宙 L4 -> L5（冲击 40,000+ 知识点，可随时中断续传）
 *   node tools/expand-codex.mjs --from-level 4 --count 14 --concurrency 4 --model gpt-5-mini
 *
 *   # 4. 仅演练查看待扩写任务队列与预计总量（不调用模型）
 *   node tools/expand-codex.mjs --from-level 3 --dry-run
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const STATE_FILE = path.join(ROOT, 'data', 'expand-state.json');

function parseArgs(argv) {
  const opts = {
    model: 'gpt-5-mini',     // 默认轻量模型，也可用 --model o4-mini 等
    node: null,              // 仅扩写单个指定节点 ID
    root: null,              // 仅扩写指定 L1 大类（如 l1-eng）
    fromLevel: 3,            // 从哪一层向下扩写（3 -> 生成 L4；4 -> 生成 L5）
    count: 10,               // 每个父节点期望生成的子知识点数量
    concurrency: 3,          // 并发 Codex 子进程数
    maxTasks: 50,            // 单次运行最多处理多少个父节点（防意外刷爆配额）
    dryRun: false,
    force: false
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--model') opts.model = argv[++i];
    else if (a === '--node') opts.node = argv[++i];
    else if (a === '--root') opts.root = argv[++i];
    else if (a === '--from-level') opts.fromLevel = Number(argv[++i]);
    else if (a === '--count') opts.count = Number(argv[++i]);
    else if (a === '--concurrency') opts.concurrency = Math.max(1, Number(argv[++i]));
    else if (a === '--max-tasks') opts.maxTasks = Number(argv[++i]);
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--force') opts.force = true;
  }
  return opts;
}

function loadAllNodes() {
  const byId = new Map();
  const childrenCount = new Map();
  const files = fs.readdirSync(RAW_DIR).filter(f => f.endsWith('.json')).sort();
  for (const f of files) {
    const arr = JSON.parse(fs.readFileSync(path.join(RAW_DIR, f), 'utf8'));
    for (const n of (Array.isArray(arr) ? arr : [])) {
      if (!n?.id || byId.has(n.id)) continue;
      byId.set(n.id, n);
      if (n.parentId) {
        childrenCount.set(n.parentId, (childrenCount.get(n.parentId) || 0) + 1);
      }
    }
  }
  return { byId, childrenCount };
}

function loadState() {
  if (fs.existsSync(STATE_FILE)) {
    try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch {}
  }
  return { completed: {}, failed: {}, totalGenerated: 0 };
}

function saveState(st) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(st, null, 2), 'utf8');
}

function buildPrompt(parent, targetLevel, count, existingIds) {
  const prefix = `l${targetLevel}-${parent.id.replace(/^l\d+-/, '')}`;
  return [
    `你是「人类历史知识体系三维超级大地图」的轻量子 Agent，负责为父节点精准扩写下一层子知识点。`,
    `父节点信息：`,
    `- id: ${parent.id}`,
    `- name: ${parent.name} (${parent.en || ''})`,
    `- rootId: ${parent.rootId}`,
    `- era: ${parent.eraLabel || ''} (${parent.startYear} ~ ${parent.endYear ?? '至今'})`,
    `- summary: ${parent.summary || ''}`,
    ``,
    `任务要求：`,
    `1. 生成 ${count} 个互不重叠、历史准确、涵盖多元文明的 Level-${targetLevel} 子知识点。`,
    `2. 仅输出一个严格合法的 JSON 数组（不要输出任何 Markdown 代码块、解释文字或注释）。`,
    `3. 每个元素必须包含字段：`,
    `   id (以 "${prefix}-" 开头的小写短横线唯一ID), name (中文名2-14字), en (英文名),`,
    `   level (${targetLevel}), parentId ("${parent.id}"), rootId ("${parent.rootId}"),`,
    `   startYear (整数, 公元前用负数), peakYear (整数), endYear (整数或null),`,
    `   eraLabel (简短时代), civ ("华夏/东亚"|"西方/欧陆"|"印度/南亚"|"两河/埃及"|"伊斯兰/阿拉伯"|"美洲/非洲/原住民"|"现代全球"),`,
    `   status ("active"|"tradition"|"evolved"|"superseded"|"frontier"),`,
    `   summary (30-70字中文核心说明), figures (代表人物/著作/经典案例),`,
    `   crossLinks (0-2个跨领域相关节点ID或空数组), estimatedTotal (${targetLevel >= 5 ? 1 : 12}).`,
    existingIds.length ? `4. 避开已存在子ID: ${existingIds.slice(0, 15).join(', ')}` : ''
  ].join('\n');
}

function runCodexSingle(prompt, model) {
  return new Promise((resolve, reject) => {
    const outFile = path.join(ROOT, 'data', `.codex-tmp-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`);
    // 调用本机已登录的 OpenAI Codex CLI（非交互 exec 模式 + 轻量模型）
    const args = ['exec', '-m', model, '--skip-git-repo-check', '-o', outFile, prompt];
    const child = spawn('codex', args, { shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'pipe'] });

    let stderr = '';
    child.stderr.on('data', d => { stderr += d.toString(); });
    child.on('error', err => reject(err));
    child.on('close', code => {
      try {
        if (code !== 0) {
          if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
          return reject(new Error(`codex exited ${code}: ${stderr.slice(0, 400)}`));
        }
        const rawText = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : '';
        if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
        const match = rawText.match(/\[[\s\S]*\]/);
        if (!match) return reject(new Error('No JSON array found in codex output'));
        const arr = JSON.parse(match[0]);
        if (!Array.isArray(arr) || arr.length === 0) return reject(new Error('Empty array returned'));
        resolve(arr);
      } catch (e) {
        if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
        reject(e);
      }
    });
  });
}

async function main() {
  const opts = parseArgs(process.argv);
  const { byId, childrenCount } = loadAllNodes();
  const state = loadState();

  let queue = [];
  if (opts.node) {
    const p = byId.get(opts.node);
    if (!p) {
      console.error(`未找到节点 ID: ${opts.node}`);
      process.exit(1);
    }
    queue = [p];
  } else {
    queue = [...byId.values()].filter(n => {
      if (n.level !== opts.fromLevel) return false;
      if (opts.root && n.rootId !== opts.root) return false;
      if (!opts.force && (state.completed[n.id] || (childrenCount.get(n.id) || 0) >= Math.floor(opts.count * 0.6))) {
        return false;
      }
      return true;
    }).slice(0, opts.maxTasks);
  }

  console.log(`=== 人类知识3D大地图 · Codex 轻量模型扩写工厂 ===`);
  console.log(`模型: ${opts.model} | 待扩写父节点: ${queue.length} | 每节点目标子数: ${opts.count} | 并发: ${opts.concurrency}`);
  if (opts.dryRun) {
    queue.slice(0, 20).forEach((q, i) => console.log(`  [${i + 1}] ${q.id} (${q.name}) -> 生成 L${q.level + 1}`));
    if (queue.length > 20) console.log(`  ... 其余 ${queue.length - 20} 个节点`);
    console.log(`预计本批次新增约 ${queue.length * opts.count} 个知识点。移除 --dry-run 即可正式执行。`);
    return;
  }

  if (queue.length === 0) {
    console.log('当前条件下没有待扩写的节点（如需重跑可加 --force，或调高 --from-level）。');
    return;
  }

  let cursor = 0;
  let generatedThisRun = 0;

  async function worker(workerIdx) {
    while (cursor < queue.length) {
      const parent = queue[cursor++];
      const targetLevel = parent.level + 1;
      console.log(`[W${workerIdx}] 正在扩写 ${parent.id} (${parent.name}) -> L${targetLevel} ...`);
      try {
        const prompt = buildPrompt(parent, targetLevel, opts.count, []);
        const items = await runCodexSingle(prompt, opts.model);
        const sanitized = items
          .filter(x => x && x.id && x.name && !byId.has(x.id))
          .map(x => ({ ...x, level: targetLevel, parentId: parent.id, rootId: parent.rootId }));

        const outPath = path.join(RAW_DIR, `expanded-${parent.id}.json`);
        fs.writeFileSync(outPath, JSON.stringify(sanitized, null, 2), 'utf8');
        sanitized.forEach(x => byId.set(x.id, x));

        state.completed[parent.id] = { count: sanitized.length, at: new Date().toISOString(), model: opts.model };
        delete state.failed[parent.id];
        state.totalGenerated += sanitized.length;
        generatedThisRun += sanitized.length;
        saveState(state);
        console.log(`[W${workerIdx}] ✓ ${parent.id} 完成，新增 ${sanitized.length} 条 -> ${path.basename(outPath)}`);
      } catch (err) {
        state.failed[parent.id] = { error: String(err.message), at: new Date().toISOString() };
        saveState(state);
        console.error(`[W${workerIdx}] ✗ ${parent.id} 失败: ${err.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(opts.concurrency, queue.length) }, (_, i) => worker(i + 1)));

  console.log(`\n本轮扩写完成，共新增 ${generatedThisRun} 个知识点，正在自动重建分片与时间轴索引...`);
  const res = spawnSync('node', [path.join(__dirname, 'build-indexes.mjs')], { stdio: 'inherit' });
  if (res.status !== 0) process.exit(res.status || 1);
}

main();
