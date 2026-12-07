#!/usr/bin/env node
/**
 * fetch-openalex-comp100k.mjs
 * 从全球开放学术数据库 OpenAlex (field.id:17 Computer Science) 拉取：
 *   1. 全部 264 个计算机与人工智能细分研究主题（自动语义映射到现有 38 个中文 L3 分支下作为 L4 球）
 *   2. 100,000 条真实高引计算机与人工智能经典论文/算法/模型/系统（横跨 1930–2026 五大历史时期，零编造、带真实年份/作者/引用数/DOI）
 *   3. 自动对大型主题按历史年代拆分为 L5 时代星团，保持每个分片体积精小（< 80KB），输出到 data/raw-bulk/comp-openalex-100k.jsonl
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, 'data', 'openalex-cache');
const BULK_DIR = path.join(ROOT, 'data', 'raw-bulk');
const OUT_FILE = path.join(BULK_DIR, 'comp-openalex-100k.jsonl');

fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(BULK_DIR, { recursive: true });

const API_KEY = process.env.OPENALEX_API_KEY || '';
const BASE = 'https://api.openalex.org';

const FETCH_SLICES = [
  { key: '1930-1996', eraKey: '1930-1999', minY: 1930, maxY: 1996, target: 10000 },
  { key: '1997-2003', eraKey: '2000-2010', minY: 1997, maxY: 2003, target: 10000 },
  { key: '2004-2008', eraKey: '2000-2010', minY: 2004, maxY: 2008, target: 10000 },
  { key: '2009-2012', eraKey: '2011-2016', minY: 2009, maxY: 2012, target: 10000 },
  { key: '2013-2015', eraKey: '2011-2016', minY: 2013, maxY: 2015, target: 10000 },
  { key: '2016-2017', eraKey: '2017-2021', minY: 2016, maxY: 2017, target: 10000 },
  { key: '2018-2019', eraKey: '2017-2021', minY: 2018, maxY: 2019, target: 10000 },
  { key: '2020-2021', eraKey: '2017-2021', minY: 2020, maxY: 2021, target: 10000 },
  { key: '2022-2023', eraKey: '2022-2026', minY: 2022, maxY: 2023, target: 10000 },
  { key: '2024-2026', eraKey: '2022-2026', minY: 2024, maxY: 2026, target: 10000 }
];

const ERA_BUCKETS = [
  { key: '1930-1999', label: '1930–1999 奠基与经典时代', minY: 1930, maxY: 1999, status: 'active' },
  { key: '2000-2010', label: '2000–2010 互联网与统计学习时代', minY: 2000, maxY: 2010, status: 'active' },
  { key: '2011-2016', label: '2011–2016 深度学习与云时代', minY: 2011, maxY: 2016, status: 'active' },
  { key: '2017-2021', label: '2017–2021 Transformer与多模态时代', minY: 2017, maxY: 2021, status: 'active' },
  { key: '2022-2026', label: '2022–2026 大模型与生成式AI浪潮', minY: 2022, maxY: 2026, status: 'frontier' }
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchJsonWithRetry(url, attempt = 1) {
  const fullUrl = API_KEY ? `${url}&api_key=${encodeURIComponent(API_KEY)}` : url;
  try {
    const res = await fetch(fullUrl, {
      headers: { 'User-Agent': 'HumanKnowledgeAtlas3D/2.0 (Educational Knowledge Visualization)' }
    });
    if (res.status === 429 || res.status >= 500) {
      if (attempt >= 6) throw new Error(`HTTP ${res.status} after ${attempt} retries`);
      const wait = Math.min(15000, 1000 * attempt * attempt);
      console.warn(`  [Retry ${attempt}] HTTP ${res.status}, waiting ${wait}ms...`);
      await sleep(wait);
      return fetchJsonWithRetry(url, attempt + 1);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    const rem = res.headers.get('x-ratelimit-remaining');
    const json = await res.json();
    return { json, remaining: rem };
  } catch (err) {
    if (attempt >= 5) throw err;
    await sleep(1200 * attempt);
    return fetchJsonWithRetry(url, attempt + 1);
  }
}

/**
 * 将 OpenAlex 的 264 个 Computer Science Topics 精准映射到我们现有的 38 个中文 L3 分支
 */
function classifyTopicToL3(topic) {
  const name = (topic.display_name || '').toLowerCase();
  const sub = (topic.subfield?.display_name || '').toLowerCase();
  const kw = (topic.keywords || []).join(' ').toLowerCase();
  const text = `${name} ${sub} ${kw}`;

  // 1. Quantum Computing
  if (/quantum/.test(text)) return 'l3-comp-theory-quantum';
  // 2. Security, Crypto, Blockchain
  if (/blockchain|cryptocurrenc|bitcoin|smart contract|web3/.test(text)) return 'l3-comp-net-blockchain';
  if (/cryptograph|encryption|cipher|zero-knowledge|homomorphic|watermark|steganograph/.test(text)) return 'l3-comp-net-crypto';
  if (/security|malware|intrusion|privacy|attack|cyber|forensic|authentication|biometric|phishing/.test(text)) return 'l3-comp-net-security';
  // 3. AI: LLM/NLP, Safety, RL, Deep Learning, Symbolic, ML
  if (/natural language|text|sentiment|machine translation|speech|dialog|question answering|summarization|llm|language model|topic model|information retrieval|recommender/.test(text)) return 'l3-comp-ai-transformer';
  if (/reinforcement learning|multi-agent|game theory|swarm|evolutionary|genetic algorithm|ant colony|metaheuristic/.test(text)) return 'l3-comp-ai-rl';
  if (/explainable|fairness|adversarial|trustworthy|alignment|ai ethics|bias in/.test(text)) return 'l3-comp-ai-safety';
  if (/robot|slam|autonomous vehicle|drone|uav|manipulation|kinematic|navigation|control/.test(text)) return 'l3-comp-hci-embodied';
  if (/neural network|deep learning|convolutional|generative|diffusion|autoencoder|transfer learning|representation learning/.test(text)) return 'l3-comp-ai-deeplearning';
  if (/computer vision|image|video|object detection|segmentation|face|pose|3d reconstruction|multimodal|visual|pattern recognition|medical imaging|remote sensing/.test(text)) return 'l3-comp-hci-multimodal';
  if (/ontology|semantic web|knowledge graph|expert system|fuzzy logic|rule-based|knowledge representation|reasoning/.test(text)) return 'l3-comp-ai-symbolic';
  if (/machine learning|classification|clustering|data mining|support vector|bayesian|regression|anomaly|time series|forecasting|feature selection/.test(text)) return 'l3-comp-ai-ml';
  // 4. Graphics, VR, UI
  if (/virtual reality|augmented reality|mixed reality|haptic|metaverse/.test(text)) return 'l3-comp-hci-vr';
  if (/graphics|rendering|mesh|ray tracing|animation|cad|geometric modeling|visualization/.test(text)) return 'l3-comp-hci-graphics';
  if (/human-computer|usability|user interface|interaction|accessibility|crowd|social media|e-learning|education/.test(text)) return 'l3-comp-hci-ui';
  // 5. Hardware, Chips, GPU, Memory
  if (/gpu|accelerator|parallel computing|high performance|supercomput|fpga|systolic/.test(text)) return 'l3-comp-hw-gpu';
  if (/memory|cache|storage|flash|ssd|dram|memristor|nvram/.test(text)) return 'l3-comp-hw-memory';
  if (/vlsi|semiconductor|cmos|circuit|chip|transistor|embedded|microcontroller|fpga|asic|hardware/.test(text)) return 'l3-comp-hw-semiconductor';
  if (/architecture|processor|microprocessor|instruction|pipeline|risc/.test(text)) return 'l3-comp-hw-vonneumann';
  // 6. Networks & Web
  if (/web|http|semantic web|service-oriented|api|social network/.test(text)) return 'l3-comp-net-web';
  if (/network|wireless|5g|6g|iot|internet of things|routing|tcp|protocol|sensor network|vehicular|communication|antenna|signal|radar|coding theory|channel/.test(text)) return 'l3-comp-net-tcpip';
  // 7. Data, Distributed, Cloud, Software Eng
  if (/cloud|virtualization|container|edge computing|fog computing|grid computing|serverless/.test(text)) return 'l3-comp-sys-virtualization';
  if (/distributed|consensus|fault toleran|peer-to-peer|mapreduce|spark|stream processing/.test(text)) return 'l3-comp-data-distributed';
  if (/big data|analytics|warehouse|olap|business intelligence|data management/.test(text)) return 'l3-comp-data-bigdata';
  if (/database|sql|query|index|nosql|graph database|xml|json/.test(text)) return 'l3-comp-data-relational';
  if (/software|testing|debugging|agile|devops|code|program analysis|refactoring|requirement|open source/.test(text)) return 'l3-comp-data-se';
  // 8. OS, Compilers, PL
  if (/compiler|static analysis|program synthesis|type system|optimization/.test(text)) return 'l3-comp-sys-compilers';
  if (/operating system|kernel|scheduling|real-time|file system|concurrency/.test(text)) return 'l3-comp-sys-kernel';
  if (/programming language|functional programming|object-oriented/.test(text)) return 'l3-comp-sys-paradigms';
  // 9. Theory
  if (/formal verification|model checking|logic|theorem proving|petri net|semantics/.test(text)) return 'l3-comp-theory-logic';
  if (/automata|formal language|grammar|combinatorics/.test(text)) return 'l3-comp-theory-automata';
  if (/complexity|np-hard|approximation|graph algorithm|optimization|linear programming|scheduling/.test(text)) return 'l3-comp-theory-complexity';
  if (/computability|turing|algorithm/.test(text)) return 'l3-comp-theory-computability';

  // Fallback by OpenAlex subfield
  if (sub.includes('artificial intelligence')) return 'l3-comp-ai-ml';
  if (sub.includes('computer vision')) return 'l3-comp-hci-multimodal';
  if (sub.includes('networks')) return 'l3-comp-net-tcpip';
  if (sub.includes('hardware')) return 'l3-comp-hw-semiconductor';
  if (sub.includes('software')) return 'l3-comp-data-se';
  if (sub.includes('human-computer')) return 'l3-comp-hci-ui';
  if (sub.includes('graphics')) return 'l3-comp-hci-graphics';
  if (sub.includes('information systems')) return 'l3-comp-data-relational';
  if (sub.includes('signal processing')) return 'l3-comp-net-tcpip';
  if (sub.includes('computational theory')) return 'l3-comp-theory-complexity';
  return 'l3-comp-ai-ml';
}

async function fetchAllCSTopics() {
  const cachePath = path.join(CACHE_DIR, 'cs-topics.json');
  if (fs.existsSync(cachePath)) {
    const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    if (cached.length >= 200) {
      console.log(`Loaded ${cached.length} cached OpenAlex CS topics.`);
      return cached;
    }
  }

  console.log('Fetching all OpenAlex Computer Science topics (field.id:17)...');
  const topics = [];
  for (let page = 1; page <= 5; page++) {
    const url = `${BASE}/topics?filter=field.id:17&per-page=200&page=${page}&select=id,display_name,description,keywords,subfield,works_count`;
    const { json } = await fetchJsonWithRetry(url);
    if (!json.results?.length) break;
    topics.push(...json.results);
    if (json.results.length < 200) break;
    await sleep(160);
  }
  fs.writeFileSync(cachePath, JSON.stringify(topics, null, 2), 'utf8');
  console.log(`Fetched ${topics.length} OpenAlex CS topics.`);
  return topics;
}

async function fetchSliceWorks(slice) {
  const outPath = path.join(CACHE_DIR, `slice-${slice.key}.jsonl`);
  const statePath = path.join(CACHE_DIR, `slice-${slice.key}.state.json`);

  let fetched = 0;
  let startPage = 1;
  const maxPages = Math.ceil(slice.target / 200);

  if (fs.existsSync(statePath) && fs.existsSync(outPath)) {
    const st = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    fetched = st.fetched || 0;
    startPage = (st.lastPage || 0) + 1;
    if (fetched >= slice.target || startPage > maxPages) {
      console.log(`  [Slice ${slice.key}] Already cached (${fetched.toLocaleString()} works).`);
      return fetched;
    }
    console.log(`  [Slice ${slice.key}] Resuming from page ${startPage}/${maxPages} (${fetched.toLocaleString()} works)...`);
  } else {
    fs.writeFileSync(outPath, '', 'utf8');
  }

  const stream = fs.createWriteStream(outPath, { flags: 'a', encoding: 'utf8' });

  for (let page = startPage; page <= maxPages && fetched < slice.target; page++) {
    const url = `${BASE}/works?filter=primary_topic.field.id:17,publication_year:${slice.minY}-${slice.maxY}&sort=cited_by_count:desc&per-page=200&page=${page}&select=id,display_name,publication_year,cited_by_count,primary_topic,authorships,doi,type`;
    const { json, remaining } = await fetchJsonWithRetry(url);
    const results = json.results || [];
    if (!results.length) break;

    let chunkStr = '';
    for (const w of results) {
      if (fetched >= slice.target) break;
      const title = (w.display_name || '').replace(/\s+/g, ' ').trim();
      if (!title) continue;
      const oaId = (w.id || '').replace('https://openalex.org/', '');
      const topicId = (w.primary_topic?.id || '').replace('https://openalex.org/', '');
      const authors = (w.authorships || []).slice(0, 3).map(a => a.author?.display_name).filter(Boolean).join(', ');
      const compact = {
        oaId,
        t: title,
        y: w.publication_year || slice.minY,
        c: w.cited_by_count || 0,
        tid: topicId,
        tname: w.primary_topic?.display_name || '',
        sub: w.primary_topic?.subfield?.display_name || 'Computer Science',
        au: authors,
        doi: w.doi || w.id || '',
        tp: w.type || 'article'
      };
      chunkStr += JSON.stringify(compact) + '\n';
      fetched++;
    }
    stream.write(chunkStr);
    fs.writeFileSync(statePath, JSON.stringify({ fetched, lastPage: page }), 'utf8');

    if (page % 15 === 0 || page === maxPages || fetched >= slice.target) {
      console.log(`  [Slice ${slice.key}] ${fetched.toLocaleString()} / ${slice.target.toLocaleString()} (page ${page}/${maxPages}, API rem: ${remaining ?? '?'})`);
    }
    if (results.length < 200) break;
    await sleep(240);
  }

  await new Promise(resolve => stream.end(resolve));
  return fetched;
}

async function assembleBulkJsonl(topics) {
  console.log('\nAssembling 100,000+ hierarchical nodes into data/raw-bulk/comp-openalex-100k.jsonl...');

  // 1. Index topics -> L4 node IDs
  const topicToL4 = new Map();
  const topicNodes = [];
  for (const tp of topics) {
    const shortId = (tp.id || '').replace('https://openalex.org/', '');
    if (!shortId) continue;
    const l3Parent = classifyTopicToL3(tp);
    const l4Id = `l4-oa-${shortId}`;
    topicToL4.set(shortId, { l4Id, l3Parent, name: tp.display_name, sub: tp.subfield?.display_name || 'Computer Science' });
    topicNodes.push({
      id: l4Id,
      name: tp.display_name,
      en: tp.display_name,
      level: 4,
      parentId: l3Parent,
      rootId: 'l1-comp',
      startYear: 1960,
      peakYear: 2022,
      endYear: null,
      eraLabel: '现代计算研究专题',
      civ: '现代全球',
      status: 'active',
      summary: tp.description || `OpenAlex 计算机科学核心研究专题（所属领域：${tp.subfield?.display_name || 'CS'}）`,
      figures: (tp.keywords || []).slice(0, 8).map(k => typeof k === 'string' ? k : (k?.display_name || k?.name || '')).filter(Boolean).join(' · '),
      crossLinks: [],
      estimatedTotal: tp.works_count || 500,
      sourceUrl: tp.id
    });
  }

  // Fallback topic for any work whose primary_topic wasn't in the 264 list
  const fallbackTopicId = 'l4-oa-general-cs';
  topicNodes.push({
    id: fallbackTopicId,
    name: '跨领域计算机与人工智能综合成果',
    en: 'Cross-Disciplinary CS & AI Works',
    level: 4,
    parentId: 'l3-comp-ai-ml',
    rootId: 'l1-comp',
    startYear: 1950,
    peakYear: 2024,
    endYear: null,
    eraLabel: '1950–2026',
    civ: '现代全球',
    status: 'active',
    summary: '涵盖跨子领域计算机科学与人工智能交叉高引论文与系统成果。',
    figures: 'OpenAlex Computer Science Field 17',
    crossLinks: [],
    estimatedTotal: 5000
  });

  // 2. Read all cached works across the 10 slices, deduplicate by oaId, group by L4 topic & 5 visual eras
  const seenWork = new Set();
  const worksByTopic = new Map();
  const topicMinYear = new Map();
  let totalWorks = 0;

  function yearToEraKey(y) {
    if (y <= 1999) return '1930-1999';
    if (y <= 2010) return '2000-2010';
    if (y <= 2016) return '2011-2016';
    if (y <= 2021) return '2017-2021';
    return '2022-2026';
  }

  for (const s of FETCH_SLICES) {
    const fpath = path.join(CACHE_DIR, `slice-${s.key}.jsonl`);
    if (!fs.existsSync(fpath)) continue;
    const lines = fs.readFileSync(fpath, 'utf8').split('\n');
    for (const line of lines) {
      if (!line || line[0] !== '{') continue;
      let w;
      try { w = JSON.parse(line); } catch { continue; }
      if (!w.oaId || seenWork.has(w.oaId)) continue;
      seenWork.add(w.oaId);

      const meta = topicToL4.get(w.tid);
      const l4Id = meta ? meta.l4Id : fallbackTopicId;
      let arr = worksByTopic.get(l4Id);
      if (!arr) { arr = []; worksByTopic.set(l4Id, arr); }
      arr.push({ ...w, bucketKey: yearToEraKey(w.y) });

      const prevMin = topicMinYear.get(l4Id);
      if (prevMin === undefined || w.y < prevMin) topicMinYear.set(l4Id, w.y);
      totalWorks++;
    }
  }

  // Update each L4 topic's startYear from real earliest landmark work
  for (const tn of topicNodes) {
    if (topicMinYear.has(tn.id)) tn.startYear = topicMinYear.get(tn.id);
  }

  // 3. Stream-write all L4 Topics + L5 Era Clusters (when > 120 works) + L5/L6 Works
  const out = fs.createWriteStream(OUT_FILE, { encoding: 'utf8' });
  let writtenCount = 0;

  for (const tn of topicNodes) {
    if (!worksByTopic.has(tn.id) && tn.id === fallbackTopicId) continue;
    out.write(JSON.stringify(tn) + '\n');
    writtenCount++;
  }

  let l5EraCount = 0;
  for (const [l4Id, works] of worksByTopic.entries()) {
    const needEraSplit = works.length > 120;
    if (!needEraSplit) {
      for (const w of works) {
        const node = {
          id: `oa-${w.oaId}`,
          name: w.t,
          en: w.t,
          level: 5,
          parentId: l4Id,
          rootId: 'l1-comp',
          startYear: w.y,
          peakYear: w.y,
          endYear: null,
          eraLabel: `${w.y}年`,
          civ: '现代全球',
          status: w.y >= 2020 ? 'frontier' : 'active',
          summary: `[${w.sub} · ${w.tname}] ${w.y}年发表的${w.tp}，累计被全球学术文献引用 ${w.c.toLocaleString()} 次。`,
          figures: w.au || 'OpenAlex Indexed Authors',
          crossLinks: [],
          citedBy: w.c,
          sourceUrl: w.doi,
          estimatedTotal: 1
        };
        out.write(JSON.stringify(node) + '\n');
        writtenCount++;
      }
    } else {
      // Group by the 5 historical era buckets so every shard is compact & chronologically browsable!
      const byEra = new Map();
      for (const w of works) {
        let arr = byEra.get(w.bucketKey);
        if (!arr) { arr = []; byEra.set(w.bucketKey, arr); }
        arr.push(w);
      }

      for (const eb of ERA_BUCKETS) {
        const eWorks = byEra.get(eb.key);
        if (!eWorks || !eWorks.length) continue;
        eWorks.sort((a, b) => b.c - a.c);

        // If a single era still has > 280 works, split into Part 1 (Top 240) / Part 2 ... so shards stay < 80KB!
        const MAX_PER_SHARD = 240;
        const parts = Math.ceil(eWorks.length / MAX_PER_SHARD);
        for (let pi = 0; pi < parts; pi++) {
          const slice = eWorks.slice(pi * MAX_PER_SHARD, (pi + 1) * MAX_PER_SHARD);
          const l5Id = parts === 1 ? `l5-${l4Id}-${eb.key}` : `l5-${l4Id}-${eb.key}-p${pi + 1}`;
          const partSuffix = parts > 1 ? ` · 第${pi + 1}星区(Top ${pi * MAX_PER_SHARD + 1}-${pi * MAX_PER_SHARD + slice.length})` : '';
          const minY = Math.min(...slice.map(x => x.y));
          const topCited = slice[0]?.c || 0;

          const l5Node = {
            id: l5Id,
            name: `${eb.label}${partSuffix}`,
            en: `${eb.key} Era Cluster${parts > 1 ? ` #${pi + 1}` : ''}`,
            level: 5,
            parentId: l4Id,
            rootId: 'l1-comp',
            startYear: minY,
            peakYear: Math.min(eb.maxY, minY + 3),
            endYear: null,
            eraLabel: eb.key,
            civ: '现代全球',
            status: eb.status,
            summary: `收录 ${eb.key} 期间本专题下按全球学术引用量排序的 ${slice.length} 项高影响力真实论文与技术里程碑（最高被引 ${topCited.toLocaleString()} 次）。`,
            figures: slice.slice(0, 3).map(x => x.au).filter(Boolean).join('；'),
            crossLinks: [],
            citedBy: topCited,
            estimatedTotal: slice.length
          };
          out.write(JSON.stringify(l5Node) + '\n');
          writtenCount++;
          l5EraCount++;

          for (const w of slice) {
            const node = {
              id: `oa-${w.oaId}`,
              name: w.t,
              en: w.t,
              level: 6,
              parentId: l5Id,
              rootId: 'l1-comp',
              startYear: w.y,
              peakYear: w.y,
              endYear: null,
              eraLabel: `${w.y}年`,
              civ: '现代全球',
              status: w.y >= 2020 ? 'frontier' : 'active',
              summary: `[${w.sub} · ${w.tname}] ${w.y}年发表的${w.tp}，累计被全球学术文献引用 ${w.c.toLocaleString()} 次。`,
              figures: w.au || 'OpenAlex Indexed Authors',
              crossLinks: [],
              citedBy: w.c,
              sourceUrl: w.doi,
              estimatedTotal: 1
            };
            out.write(JSON.stringify(node) + '\n');
            writtenCount++;
          }
        }
      }
    }
  }

  await new Promise(resolve => out.end(resolve));
  console.log(`✓ Wrote ${writtenCount.toLocaleString()} total nodes (${topicNodes.length} L4 topics + ${l5EraCount} L5 era clusters + ${totalWorks.toLocaleString()} real CS/AI works)`);
  console.log(`  Output: ${OUT_FILE}`);
}

async function main() {
  const t0 = Date.now();
  const topics = await fetchAllCSTopics();

  // Run 3 year slices concurrently (10 slices x 50 pages = 500 pages = 100,000 real CS/AI works!)
  console.log('\nFetching 100,000 top-cited real CS & AI works across 10 historical year slices (500 API pages)...');
  const queue = [...FETCH_SLICES];
  const workers = Array.from({ length: 3 }, async () => {
    while (queue.length) {
      const s = queue.shift();
      await fetchSliceWorks(s);
    }
  });
  await Promise.all(workers);

  await assembleBulkJsonl(topics);
  console.log(`\nAll done in ${((Date.now() - t0) / 1000).toFixed(1)}s!`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
