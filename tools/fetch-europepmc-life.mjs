#!/usr/bin/env node
/**
 * fetch-europepmc-life.mjs
 * 从欧洲生物医学开放文献库 Europe PMC (CC0/EMBL-EBI) 并发拉取 ~200,000 篇真实 PubMed/PMC 生命、医学与神经科学论文，
 * 覆盖全部 10 个 l1-life 中文 L3 分支（分子细胞、免疫病毒、演化遗传、基因编辑、临床肿瘤、药理本草、系统神经、认知心理、生态农林、生物信息）。
 * 断点缓存于 data/europepmc-cache/，汇总输出 data/raw-bulk/life-europepmc.jsonl
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, 'data', 'europepmc-cache');
const BULK_DIR = path.join(ROOT, 'data', 'raw-bulk');
const OUT_FILE = path.join(BULK_DIR, 'life-europepmc.jsonl');

fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(BULK_DIR, { recursive: true });

const API = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 20 high-signal biomedical & neuroscience topics × 10,000 papers each = 200,000 real PubMed/PMC papers
const TOPICS = [
  { id: 'epmc-cell-signaling', l4Name: '细胞信号转导与蛋白质结构', en: 'Cell Signaling & Structural Biology', l3: 'l3-life-mol-cell', query: 'TITLE:(protein folding OR cryo-EM OR cell signaling OR ribosome OR mitochondria OR autophagy)', target: 11000 },
  { id: 'epmc-stem-organoid', l4Name: '干细胞再生与类器官工程', en: 'Stem Cells, Regeneration & Organoids', l3: 'l3-life-mol-cell', query: 'TITLE:(stem cell OR organoid OR pluripotent OR chromatin OR transcription factor)', target: 10000 },
  { id: 'epmc-immunology', l4Name: '肿瘤免疫治疗与适应性免疫', en: 'Cancer Immunotherapy & Adaptive Immunity', l3: 'l3-life-mol-immuno', query: 'TITLE:(immunotherapy OR T cell OR CAR-T OR checkpoint inhibitor OR dendritic cell OR macrophage)', target: 11000 },
  { id: 'epmc-virology-micro', l4Name: '病毒学、疫苗与人类微生物组', en: 'Virology, Vaccines & Human Microbiome', l3: 'l3-life-mol-immuno', query: 'TITLE:(mRNA vaccine OR gut microbiome OR coronavirus OR influenza OR antibiotic resistance OR bacteriophage)', target: 11000 },
  { id: 'epmc-evolution', l4Name: '分子演化、古DNA与系统发育', en: 'Molecular Evolution, Ancient DNA & Phylogenetics', l3: 'l3-life-genet-evo', query: 'TITLE:(phylogenetic OR natural selection OR ancient DNA OR evolutionary genomics OR speciation)', target: 10000 },
  { id: 'epmc-pop-genetics', l4Name: '群体遗传学与复杂性状 GWAS', en: 'Population Genetics & GWAS Studies', l3: 'l3-life-genet-evo', query: 'TITLE:(genome-wide association OR GWAS OR heritability OR population genetics OR genetic diversity)', target: 9000 },
  { id: 'epmc-crispr-edit', l4Name: 'CRISPR 基因编辑与合成生物学', en: 'CRISPR Gene Editing & Synthetic Biology', l3: 'l3-life-genet-crispr', query: 'TITLE:(CRISPR OR Cas9 OR prime editing OR base editing OR synthetic biology OR gene therapy)', target: 11000 },
  { id: 'epmc-single-cell', l4Name: '单细胞多组学与表观遗传调控', en: 'Single-Cell Multi-Omics & Epigenetics', l3: 'l3-life-genet-crispr', query: 'TITLE:(single-cell RNA OR spatial transcriptomics OR DNA methylation OR epigenetics OR histone)', target: 11000 },
  { id: 'epmc-oncology', l4Name: '肿瘤精准诊疗与致癌机制', en: 'Precision Oncology & Cancer Biology', l3: 'l3-life-physio-clin', query: 'TITLE:(breast cancer OR lung cancer OR glioblastoma OR tumor microenvironment OR metastasis OR liquid biopsy)', target: 12000 },
  { id: 'epmc-cardio-metab', l4Name: '心血管疾病、糖尿病与代谢医学', en: 'Cardiovascular & Metabolic Medicine', l3: 'l3-life-physio-clin', query: 'TITLE:(myocardial infarction OR heart failure OR atherosclerosis OR type 2 diabetes OR obesity OR stroke)', target: 11000 },
  { id: 'epmc-epidemiology', l4Name: '临床试验、循证医学与公共卫生', en: 'Clinical Trials, Epidemiology & Public Health', l3: 'l3-life-physio-clin', query: 'TITLE:(randomized controlled trial OR meta-analysis OR cohort study OR global burden of disease OR longevity)', target: 11000 },
  { id: 'epmc-pharmacology', l4Name: '靶向新药研发、抗体偶联与纳米给药', en: 'Drug Discovery, ADC & Nanomedicine', l3: 'l3-life-physio-pharm', query: 'TITLE:(drug discovery OR monoclonal antibody OR lipid nanoparticle OR kinase inhibitor OR pharmacokinetics)', target: 10000 },
  { id: 'epmc-natural-tcm', l4Name: '天然产物化学、青蒿素与传统药理', en: 'Natural Products & Traditional Ethnopharmacology', l3: 'l3-life-physio-pharm', query: 'TITLE:(artemisinin OR traditional Chinese medicine OR phytochemistry OR alkaloid OR herbal medicine)', target: 8000 },
  { id: 'epmc-neuro-circuit', l4Name: '神经环路、突触可塑性与记忆', en: 'Neural Circuits, Synaptic Plasticity & Memory', l3: 'l3-life-neuro-brain', query: 'TITLE:(hippocampus OR synaptic plasticity OR optogenetics OR neural circuit OR prefrontal cortex OR connectome)', target: 11000 },
  { id: 'epmc-neuro-degen', l4Name: '神经退行性疾病与脑成像脑机接口', en: 'Neurodegeneration, fMRI & Brain-Computer Interface', l3: 'l3-life-neuro-brain', query: 'TITLE:(Alzheimer OR Parkinson OR brain-computer interface OR fMRI OR electroencephalography OR neuroinflammation)', target: 11000 },
  { id: 'epmc-cognition', l4Name: '认知神经科学、决策与人类情绪', en: 'Cognitive Neuroscience, Decision & Emotion', l3: 'l3-life-neuro-psych', query: 'TITLE:(working memory OR decision making OR attention OR consciousness OR executive function OR social cognition)', target: 9000 },
  { id: 'epmc-psychiatry', l4Name: '精神医学、抑郁症与神经发育障碍', en: 'Psychiatry, Depression & Neurodevelopment', l3: 'l3-life-neuro-psych', query: 'TITLE:(major depressive disorder OR schizophrenia OR autism spectrum OR bipolar disorder OR anxiety disorder)', target: 9000 },
  { id: 'epmc-ecology', l4Name: '生物多样性、生态系统与海洋生物学', en: 'Biodiversity, Ecosystems & Marine Biology', l3: 'l3-life-ecol-bio', query: 'TITLE:(biodiversity OR coral reef OR forest ecosystem OR climate change biology OR conservation biology)', target: 10000 },
  { id: 'epmc-agronomy', l4Name: '作物基因组育种与光合作用机制', en: 'Crop Genomics, Breeding & Photosynthesis', l3: 'l3-life-ecol-bio', query: 'TITLE:(Arabidopsis OR rice genome OR photosynthesis OR crop yield OR nitrogen fixation OR plant immunity)', target: 10000 },
  { id: 'epmc-bioinf-ai', l4Name: '生物信息学、AlphaFold 与 AI 药物设计', en: 'Bioinformatics, AlphaFold & AI Drug Design', l3: 'l3-life-bioinf-comp', query: 'TITLE:(AlphaFold OR protein structure prediction OR deep learning biology OR bioinformatics OR molecular docking OR sequence alignment)', target: 10000 }
];

async function fetchPage(query, cursor, attempt = 1) {
  const url = `${API}?query=${encodeURIComponent(query)}&resultType=lite&pageSize=1000&cursorMark=${encodeURIComponent(cursor)}&format=json`;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(40000),
      headers: { 'User-Agent': 'HumanKnowledgeAtlas3D/3.0 (mailto:atlas@local.dev)' }
    });
    if (res.status === 429 || res.status >= 500) {
      if (attempt >= 5) throw new Error(`HTTP ${res.status}`);
      await sleep(2500 * attempt);
      return fetchPage(query, cursor, attempt + 1);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    if (attempt >= 4) throw err;
    await sleep(2000 * attempt);
    return fetchPage(query, cursor, attempt + 1);
  }
}

async function harvestTopic(topic) {
  const cachePath = path.join(CACHE_DIR, `${topic.id}.jsonl`);
  const donePath = path.join(CACHE_DIR, `${topic.id}.done`);
  if (fs.existsSync(donePath) && fs.existsSync(cachePath)) {
    const cnt = fs.readFileSync(donePath, 'utf8').trim();
    console.log(`  [EPMC ${topic.id}] cached: ${cnt}`);
    return cachePath;
  }

  const out = fs.createWriteStream(cachePath, { encoding: 'utf8' });
  let cursor = '*';
  let fetched = 0;
  const maxPages = Math.ceil(topic.target / 1000);

  for (let p = 0; p < maxPages; p++) {
    try {
      const json = await fetchPage(topic.query, cursor);
      const list = json.resultList?.result || [];
      if (!list.length) break;
      for (const r of list) {
        if (!r.id || !r.title) continue;
        const title = String(r.title).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        if (title.length < 4) continue;
        const yr = Number(r.pubYear) || 2015;
        const cb = Number(r.citedByCount) || 0;
        const doi = r.doi ? String(r.doi).trim() : '';
        const pmid = r.pmid ? String(r.pmid) : String(r.id);
        const authors = String(r.authorString || '').slice(0, 140);
        const journal = String(r.journalTitle || '');
        out.write(JSON.stringify({ id: pmid, src: r.source || 'MED', doi, title, yr, cb, authors, journal }) + '\n');
        fetched++;
      }
      const next = json.nextCursorMark;
      if (!next || next === cursor) break;
      cursor = next;
      await sleep(120);
    } catch (err) {
      console.warn(`  [EPMC ${topic.id}] stopped at page ${p}: ${err.message} (fetched=${fetched})`);
      break;
    }
  }

  await new Promise(res => out.end(res));
  if (fetched >= 500) fs.writeFileSync(donePath, String(fetched), 'utf8');
  console.log(`  [EPMC ${topic.id}] DONE: ${fetched} papers`);
  return cachePath;
}

function eraForYear(y) {
  if (y < 1990) return { k: 'pre1990', label: '1990年前生物医学经典', status: 'active' };
  if (y < 2010) return { k: '1990-2009', label: '1990–2009 基因组与分子医学', status: 'active' };
  if (y < 2018) return { k: '2010-2017', label: '2010–2017 精准医学与编辑革命', status: 'active' };
  if (y < 2022) return { k: '2018-2021', label: '2018–2021 单细胞与免疫突破', status: 'active' };
  return { k: '2022-2026', label: '2022–2026 当代生命科学前沿', status: 'frontier' };
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (idx < items.length) await fn(items[idx++]);
  }));
}

async function main() {
  const t0 = Date.now();
  console.log(`Harvesting ${TOPICS.length} Europe PMC Life/Medicine/Neuro topics (~${TOPICS.reduce((s, t) => s + t.target, 0).toLocaleString()} target)...`);
  await runPool(TOPICS, 5, harvestTopic);

  console.log('\nAssembling Europe PMC L4/L5/L6 hierarchy...');
  const seenKey = new Set();
  const out = fs.createWriteStream(OUT_FILE, { encoding: 'utf8' });
  let cL4 = 0, cL5 = 0, cL6 = 0;

  for (const topic of TOPICS) {
    const cachePath = path.join(CACHE_DIR, `${topic.id}.jsonl`);
    if (!fs.existsSync(cachePath)) continue;
    const rows = [];
    for (const line of fs.readFileSync(cachePath, 'utf8').split('\n')) {
      if (!line || line[0] !== '{') continue;
      let r;
      try { r = JSON.parse(line); } catch { continue; }
      const dKey = r.doi ? `doi:${r.doi.toLowerCase()}` : `epmc:${r.src}:${r.id}`;
      if (seenKey.has(dKey)) continue;
      seenKey.add(dKey);
      rows.push(r);
    }
    if (!rows.length) continue;

    rows.sort((a, b) => b.cb - a.cb || b.yr - a.yr);
    const l4Id = `l4-${topic.id}`;
    const minY = Math.min(...rows.map(x => x.yr));
    const maxY = Math.max(...rows.map(x => x.yr));
    out.write(JSON.stringify({
      id: l4Id, name: topic.l4Name, en: topic.en, level: 4, parentId: topic.l3, rootId: 'l1-life',
      startYear: minY, peakYear: rows[0].yr, endYear: null, eraLabel: `${minY}–${maxY}`,
      civ: '现代全球', status: 'frontier', kind: 'paper', citedBy: rows[0].cb,
      summary: `来自 Europe PMC / PubMed 开放生物医学文献库的 ${rows.length.toLocaleString()} 篇真实「${topic.l4Name}」同行评审论文。`,
      figures: rows.slice(0, 4).map(x => x.authors.split(',')[0]).filter(Boolean).join('、'),
      crossLinks: [], estimatedTotal: rows.length, sourceUrl: 'https://europepmc.org/'
    }) + '\n');
    cL4++;

    const byEra = new Map();
    for (const r of rows) {
      const eb = eraForYear(r.yr);
      let arr = byEra.get(eb.k);
      if (!arr) { arr = { eb, items: [] }; byEra.set(eb.k, arr); }
      arr.items.push(r);
    }

    for (const { eb, items } of byEra.values()) {
      items.sort((a, b) => b.cb - a.cb || b.yr - a.yr);
      const CHUNK = 240;
      const parts = Math.ceil(items.length / CHUNK);
      for (let pi = 0; pi < parts; pi++) {
        const slice = items.slice(pi * CHUNK, (pi + 1) * CHUNK);
        const l5Id = parts > 1 ? `l5-${topic.id}-${eb.k}-p${pi + 1}` : `l5-${topic.id}-${eb.k}`;
        const l5Name = parts > 1 ? `${eb.label} · 第${pi + 1}星区` : eb.label;
        out.write(JSON.stringify({
          id: l5Id, name: l5Name, en: `${topic.en} (${eb.k})`, level: 5, parentId: l4Id, rootId: 'l1-life',
          startYear: Math.min(...slice.map(x => x.yr)), peakYear: slice[0].yr, endYear: null, eraLabel: eb.label,
          civ: '现代全球', status: eb.status, kind: 'paper', citedBy: slice[0].cb,
          summary: `收录「${topic.l4Name}」在${eb.label}的 ${slice.length} 篇真实生物医学文献（最高被引 ${slice[0].cb.toLocaleString()} 次）。`,
          figures: slice.slice(0, 4).map(x => x.authors.split(',')[0]).filter(Boolean).join('、'),
          crossLinks: [], estimatedTotal: slice.length
        }) + '\n');
        cL5++;

        for (const r of slice) {
          out.write(JSON.stringify({
            id: `epmc-${r.src}-${r.id}`,
            name: r.title.slice(0, 220),
            en: r.title.slice(0, 220),
            level: 6,
            parentId: l5Id,
            rootId: 'l1-life',
            startYear: r.yr,
            peakYear: r.yr,
            endYear: null,
            eraLabel: `${r.yr}年`,
            civ: '现代全球',
            status: r.yr >= 2022 ? 'frontier' : 'active',
            kind: 'paper',
            citedBy: r.cb,
            summary: `[${topic.l4Name}]${r.journal ? ` 发表于 ${r.journal}，` : ' '}Europe PMC 实证文献（被引 ${r.cb.toLocaleString()} 次）。`,
            figures: r.authors,
            crossLinks: [],
            sourceUrl: r.doi ? `https://doi.org/${r.doi}` : `https://europepmc.org/article/${r.src}/${r.id}`
          }) + '\n');
          cL6++;
        }
      }
    }
  }

  await new Promise(res => out.end(res));
  console.log(`\nEurope PMC complete in ${((Date.now() - t0) / 1000).toFixed(1)}s: L4=${cL4}, L5=${cL5}, L6=${cL6} (total=${(cL4 + cL5 + cL6).toLocaleString()})`);
}

main().catch(err => { console.error(err); process.exit(1); });
