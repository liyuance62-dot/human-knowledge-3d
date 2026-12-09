#!/usr/bin/env node
/**
 * fetch-crossref-universe.mjs
 * 从 Crossref 开放学术元数据总库（CC0, polite pool）按被引次数降序（sort=is-referenced-by-count&order=desc）
 * 并发拉取 ~575,000 篇全球跨学科高引真实学术文献，全面充实除计算与生命外的 10 大知识星系：
 *   - 物理/化学/宇宙/地球 (~145k)
 *   - 工程技术/古建材料/能源/航天 (~110k)
 *   - 社会科学/经济/金融/法政/历史/教育/城市 (~110k)
 *   - 数学/代数/几何/分析/概率/优化/逻辑 (~65k)
 *   - 语言/文学/艺术/音乐/建筑美学 (~58k)
 *   - 交叉前沿/复杂系统/科学史/科学哲学/信息计量 (~42k)
 *   - 哲学与伦理学 (~22k)
 *   - 宗教与比较宗教学 (~16k)
 *   - 原始文明/神话学/考古人类学 (~12k)
 *   - 玄秘术数史与科学史被替代假说研究 (~8k)
 * 断点缓存于 data/crossref-cache/，汇总输出 data/raw-bulk/universe-crossref.jsonl
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, 'data', 'crossref-cache');
const BULK_DIR = path.join(ROOT, 'data', 'raw-bulk');
const OUT_FILE = path.join(BULK_DIR, 'universe-crossref.jsonl');

fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(BULK_DIR, { recursive: true });

const API = 'https://api.crossref.org/works';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 62 curated domain streams sorted by citation count desc (total ~595,000 works -> ~550k+ unique after DOI dedup)
const STREAMS = [
  // l1-phys (~145,000)
  { id: 'cr-phys-newton', l4Name: '经典动力学与非线性力学经典文献', en: 'Classical & Nonlinear Mechanics', root: 'l1-phys', l3: 'l3-phys-mech-newton', q: 'nonlinear dynamics hamiltonian lagrangian mechanics chaos', pages: 10 },
  { id: 'cr-phys-thermo', l4Name: '流体湍流、热力学与统计物理', en: 'Fluid Turbulence, Thermodynamics & Statistical Physics', root: 'l1-phys', l3: 'l3-phys-mech-thermo', q: 'fluid dynamics turbulence statistical mechanics thermodynamics navier stokes', pages: 13 },
  { id: 'cr-phys-em', l4Name: '电动力学、等离子体与核聚变物理', en: 'Electrodynamics, Plasma & Fusion Physics', root: 'l1-phys', l3: 'l3-phys-elect-maxwell', q: 'electrodynamics plasma physics magnetohydrodynamics tokamak fusion', pages: 11 },
  { id: 'cr-phys-optics', l4Name: '激光、非线性光学与超快光子学', en: 'Lasers, Nonlinear Optics & Photonics', root: 'l1-phys', l3: 'l3-phys-elect-optics', q: 'laser photonics metamaterials nonlinear optics plasmonics', pages: 12 },
  { id: 'cr-phys-qm', l4Name: '量子力学、量子纠缠与冷原子物理', en: 'Quantum Mechanics, Entanglement & Ultracold Atoms', root: 'l1-phys', l3: 'l3-phys-quan-qm', q: 'quantum entanglement bose einstein condensate quantum optics bell inequality', pages: 13 },
  { id: 'cr-phys-particle', l4Name: '粒子物理、量子场论与核物理', en: 'Particle Physics, QFT & Nuclear Physics', root: 'l1-phys', l3: 'l3-phys-quan-particle', q: 'higgs boson quantum chromodynamics neutrino quark standard model particle physics', pages: 13 },
  { id: 'cr-phys-rel', l4Name: '广义相对论、黑洞与引力波探测', en: 'General Relativity, Black Holes & Gravitational Waves', root: 'l1-phys', l3: 'l3-phys-rel-gr', q: 'general relativity gravitational waves black hole spacetime ligo', pages: 10 },
  { id: 'cr-phys-cond', l4Name: '凝聚态、高温超导与拓扑量子物态', en: 'Condensed Matter, Superconductivity & Topological Phases', root: 'l1-phys', l3: 'l3-phys-cond-solid', q: 'superconductivity topological insulator quantum hall effect condensed matter', pages: 14 },
  { id: 'cr-phys-chem', l4Name: '有机合成、配位催化与电化学', en: 'Organic Synthesis, Catalysis & Electrochemistry', root: 'l1-phys', l3: 'l3-phys-cond-chem', q: 'asymmetric catalysis organic synthesis electrochemistry metal organic framework', pages: 15 },
  { id: 'cr-phys-mat', l4Name: '二维材料、钙钛矿与纳米器件', en: '2D Materials, Perovskites & Nanomaterials', root: 'l1-phys', l3: 'l3-phys-cond-mat', q: 'graphene perovskite solar cell two-dimensional materials nanomaterials', pages: 14 },
  { id: 'cr-phys-astro', l4Name: '星系演化、暗物质与系外行星天体物理', en: 'Astrophysics, Dark Matter & Exoplanets', root: 'l1-phys', l3: 'l3-phys-cosm-astro', q: 'cosmology dark matter exoplanet galaxy formation astrophysics supernova', pages: 13 },
  { id: 'cr-phys-earth', l4Name: '板块构造、地震学与全球气候动力学', en: 'Plate Tectonics, Seismology & Climate Dynamics', root: 'l1-phys', l3: 'l3-phys-cosm-earth', q: 'plate tectonics seismology paleoclimate ocean circulation climate modeling', pages: 13 },

  // l1-eng (~112,000)
  { id: 'cr-eng-arch-hist', l4Name: '世界古建筑结构、木构遗产与保护工程', en: 'Historic Timber & Masonry Architecture Conservation', root: 'l1-eng', l3: 'l3-eng-cn-wood', q: 'historic timber architecture masonry heritage structural conservation', pages: 8 },
  { id: 'cr-eng-civil-bridge', l4Name: '桥梁结构、大跨悬索与抗震工程', en: 'Bridge Engineering, Seismic Design & Structural Health', root: 'l1-eng', l3: 'l3-eng-civ-bridge', q: 'bridge structural engineering seismic design concrete skyscraper structural health', pages: 12 },
  { id: 'cr-eng-geotech', l4Name: '岩土工程、隧道掘进与水利大坝', en: 'Geotechnical, Tunneling & Hydraulic Engineering', root: 'l1-eng', l3: 'l3-eng-civ-geo', q: 'geotechnical engineering tunnel excavation hydraulic dam hydrology', pages: 10 },
  { id: 'cr-eng-mech', l4Name: '精密制造、增材3D打印与摩擦学', en: 'Precision Manufacturing, Additive 3D Printing & Tribology', root: 'l1-eng', l3: 'l3-eng-mech-prime', q: 'additive manufacturing 3d printing metallurgy alloy tribology mechanical engineering', pages: 12 },
  { id: 'cr-eng-robot', l4Name: '机器人学、精密控制与机电一体化', en: 'Robotics, Control Theory & Mechatronics', root: 'l1-eng', l3: 'l3-eng-mech-robot', q: 'robotics control systems autonomous manipulation mechatronics actuators', pages: 12 },
  { id: 'cr-eng-mems', l4Name: '微纳机电系统 MEMS 与微流控芯片', en: 'MEMS, Microfluidics & Sensors', root: 'l1-eng', l3: 'l3-eng-mech-micro', q: 'microfluidics lab on a chip mems nanosensor piezoelectric', pages: 10 },
  { id: 'cr-eng-grid', l4Name: '智能电网、光伏风电与可再生能源工程', en: 'Smart Grids, Photovoltaics & Renewable Energy', root: 'l1-eng', l3: 'l3-eng-elec-grid', q: 'smart grid power electronics photovoltaic wind turbine renewable energy', pages: 12 },
  { id: 'cr-eng-battery', l4Name: '锂离子电池、固态电解质与氢能储能', en: 'Lithium Batteries, Solid Electrolytes & Hydrogen Storage', root: 'l1-eng', l3: 'l3-eng-elec-battery', q: 'lithium ion battery solid state electrolyte fuel cell hydrogen energy storage', pages: 12 },
  { id: 'cr-eng-semi', l4Name: '半导体光刻、第三代宽禁带芯片工艺', en: 'Semiconductor Fabrication, GaN & SiC Devices', root: 'l1-eng', l3: 'l3-eng-elec-semi', q: 'semiconductor lithography mosfet gallium nitride silicon carbide integrated circuit', pages: 11 },
  { id: 'cr-eng-aero', l4Name: '航空航天推进、空气动力学与深空轨道', en: 'Aerospace Propulsion, Aerodynamics & Orbital Mechanics', root: 'l1-eng', l3: 'l3-eng-aero-space', q: 'aerodynamics aerospace propulsion spacecraft orbital mechanics satellite', pages: 11 },
  { id: 'cr-eng-chem', l4Name: '化学工程、分离膜技术与碳捕集', en: 'Chemical Engineering, Membranes & Carbon Capture', root: 'l1-eng', l3: 'l3-eng-elec-chem', q: 'chemical engineering membrane separation carbon capture reactor design', pages: 9 },

  // l1-soc (~112,000)
  { id: 'cr-soc-econ', l4Name: '宏观微观经济学与货币政策实证', en: 'Macroeconomics, Monetary Policy & Growth', root: 'l1-soc', l3: 'l3-soc-econ-macro', q: 'macroeconomics monetary policy economic growth inflation econometrics', pages: 14 },
  { id: 'cr-soc-finance', l4Name: '资产定价、公司金融与行为金融学', en: 'Asset Pricing, Corporate & Behavioral Finance', root: 'l1-soc', l3: 'l3-soc-econ-macro', q: 'asset pricing corporate finance behavioral economics financial crisis portfolio', pages: 13 },
  { id: 'cr-soc-mgmt', l4Name: '战略管理、组织创新与全球供应链', en: 'Strategic Management, Innovation & Supply Chain', root: 'l1-soc', l3: 'l3-soc-econ-mgmt', q: 'strategic management organizational behavior corporate governance supply chain innovation', pages: 14 },
  { id: 'cr-soc-law', l4Name: '法理学、宪法制度与国际公法', en: 'Jurisprudence, Constitutional & International Law', root: 'l1-soc', l3: 'l3-soc-law-pol', q: 'constitutional law international law human rights jurisprudence judicial', pages: 12 },
  { id: 'cr-soc-pol', l4Name: '比较政治学、国际关系与公共治理', en: 'Comparative Politics, IR & Public Governance', root: 'l1-soc', l3: 'l3-soc-law-pol', q: 'political science international relations democracy public policy governance', pages: 12 },
  { id: 'cr-soc-anth', l4Name: '社会学理论、社会网络与文化人类学', en: 'Sociological Theory, Networks & Cultural Anthropology', root: 'l1-soc', l3: 'l3-soc-anth-soc', q: 'sociology social capital inequality cultural anthropology ethnography demography', pages: 13 },
  { id: 'cr-soc-edu', l4Name: '学习科学、高等教育与数字媒介传播', en: 'Education, Learning Science & Media Communication', root: 'l1-soc', l3: 'l3-soc-edu-media', q: 'educational psychology higher education pedagogy media communication journalism', pages: 12 },
  { id: 'cr-soc-urban', l4Name: '人文地理、城市规划与区域可持续发展', en: 'Human Geography, Urban Planning & Cities', root: 'l1-soc', l3: 'l3-soc-geo-urban', q: 'urban planning human geography gentrification smart city spatial analysis', pages: 11 },
  { id: 'cr-soc-hist', l4Name: '世界史、经济史与帝国兴衰研究', en: 'World History, Economic History & Empires', root: 'l1-soc', l3: 'l3-hist-world', q: 'world history economic history roman empire silk road industrial revolution historiography', pages: 12 },

  // l1-math (~68,000)
  { id: 'cr-math-algebra', l4Name: '数论、群论、代数几何与朗兰兹纲领', en: 'Number Theory, Algebra & Algebraic Geometry', root: 'l1-math', l3: 'l3-math-alg-number', q: 'number theory algebraic geometry galois cohomology modular forms riemann zeta', pages: 13 },
  { id: 'cr-math-geom', l4Name: '微分几何、黎曼流形与代数拓扑', en: 'Differential Geometry, Manifolds & Algebraic Topology', root: 'l1-math', l3: 'l3-math-geom-topo', q: 'differential geometry algebraic topology riemannian manifold ricci flow homology', pages: 12 },
  { id: 'cr-math-pde', l4Name: '偏微分方程、调和分析与泛函分析', en: 'PDEs, Harmonic Analysis & Functional Analysis', root: 'l1-math', l3: 'l3-math-anal-pde', q: 'partial differential equations harmonic analysis banach hilbert space sobolev', pages: 13 },
  { id: 'cr-math-prob', l4Name: '概率论、随机过程与高维数理统计', en: 'Probability, Stochastic Processes & High-Dimensional Statistics', root: 'l1-math', l3: 'l3-math-prob-stat', q: 'stochastic processes bayesian inference high dimensional statistics markov chain', pages: 13 },
  { id: 'cr-math-opt', l4Name: '凸优化、数值有限元与组合博弈论', en: 'Convex Optimization, Finite Elements & Game Theory', root: 'l1-math', l3: 'l3-math-comp-opt', q: 'convex optimization finite element method game theory nash equilibrium combinatorics', pages: 12 },
  { id: 'cr-math-logic', l4Name: '数理逻辑、公理集合论与类型证明论', en: 'Mathematical Logic, Set Theory & Proof Theory', root: 'l1-math', l3: 'l3-logic-first', q: 'mathematical logic model theory set theory type theory proof theory godel', pages: 7 },

  // l1-art (~60,000)
  { id: 'cr-art-ling', l4Name: '理论语言学、句法语义与历史语音学', en: 'Theoretical Linguistics, Syntax & Historical Phonology', root: 'l1-art', l3: 'l3-art-lang-ling', q: 'linguistics syntax semantics phonology pragmatics sociolinguistics language evolution', pages: 13 },
  { id: 'cr-art-lit-class', l4Name: '古典文学、比较诗学与世界史诗研究', en: 'Classical Literature, Poetics & World Epics', root: 'l1-art', l3: 'l3-lit-classical', q: 'comparative literature classical poetry epic homer shakespeare literary criticism', pages: 11 },
  { id: 'cr-art-lit-mod', l4Name: '现当代叙事学、小说理论与译介研究', en: 'Modern Narratology, Fiction & Translation Studies', root: 'l1-art', l3: 'l3-lit-modern', q: 'narratology modernist literature postcolonial fiction translation studies', pages: 10 },
  { id: 'cr-art-visual', l4Name: '美术史、图像学、绘画雕塑与摄影研究', en: 'Art History, Iconography, Painting & Photography', root: 'l1-art', l3: 'l3-art-visual-paint', q: 'art history renaissance painting sculpture photography iconography contemporary art', pages: 10 },
  { id: 'cr-art-music', l4Name: '音乐学、乐理声学、歌剧与电影美学', en: 'Musicology, Film Theory & Performing Arts', root: 'l1-art', l3: 'l3-art-perf-music', q: 'musicology ethnomusicology film theory cinema aesthetics theatre opera', pages: 10 },
  { id: 'cr-art-arch', l4Name: '建筑美学、景观园林与设计史论', en: 'Architectural Theory, Landscape & Design History', root: 'l1-art', l3: 'l3-art-arch-space', q: 'architectural theory landscape architecture industrial design bauhaus spatial aesthetics', pages: 8 },

  // l1-meta (~45,000)
  { id: 'cr-meta-complex', l4Name: '复杂网络、涌现系统与混沌控制论', en: 'Complex Networks, Emergence & Cybernetics', root: 'l1-meta', l3: 'l3-meta-complex-sys', q: 'complex networks scale-free network self-organization cybernetics complex systems', pages: 12 },
  { id: 'cr-meta-philsci', l4Name: '科学哲学、科学范式与 STS 技术研究', en: 'Philosophy of Science, Paradigms & STS', root: 'l1-meta', l3: 'l3-meta-phil-sci', q: 'philosophy of science scientific realism paradigm shift science technology studies', pages: 10 },
  { id: 'cr-meta-histsci', l4Name: '全球科学史、技术史与文明知识演进', en: 'History of Science & Technology', root: 'l1-meta', l3: 'l3-meta-hist-sci', q: 'history of science scientific revolution history of technology enlightenment', pages: 10 },
  { id: 'cr-meta-info', l4Name: '文献计量学、开放科学与数字人文', en: 'Scientometrics, Open Science & Digital Humanities', root: 'l1-meta', l3: 'l3-meta-data-info', q: 'scientometrics bibliometrics citation network digital humanities open science sustainability science', pages: 13 },

  // l1-phil (~24,000)
  { id: 'cr-phil-meta', l4Name: '本体论、现象学、形而上学与欧陆哲学', en: 'Metaphysics, Ontology & Phenomenology', root: 'l1-phil', l3: 'l3-phil-meta-onto', q: 'metaphysics phenomenology ontology heidegger husserl kantian philosophy', pages: 7 },
  { id: 'cr-phil-epist', l4Name: '认识论、心灵哲学与分析语言哲学', en: 'Epistemology, Philosophy of Mind & Language', root: 'l1-phil', l3: 'l3-phil-epist-mind', q: 'epistemology philosophy of mind consciousness qualia philosophy of language wittgenstein', pages: 7 },
  { id: 'cr-phil-ethics', l4Name: '规范伦理学、美德伦理与生命科技伦理', en: 'Normative Ethics, Virtue & Bioethics', root: 'l1-phil', l3: 'l3-ethics-virtue', q: 'moral philosophy virtue ethics utilitarianism deontology bioethics justice rawls', pages: 6 },
  { id: 'cr-phil-oriental', l4Name: '中国哲学、儒道思想与比较东方哲学', en: 'Chinese, East Asian & Indian Philosophy', root: 'l1-phil', l3: 'l3-phil-oriental-cn', q: 'chinese philosophy confucianism daoism buddhism philosophy vedanta comparative philosophy', pages: 5 },

  // l1-rel (~18,000)
  { id: 'cr-rel-comp', l4Name: '比较宗教学、神圣空间与礼仪人类学', en: 'Comparative Religion, Sacred Ritual & Theology', root: 'l1-rel', l3: 'l3-rel-ritual-sacred', q: 'comparative religion sociology of religion sacred ritual pilgrimage religious studies', pages: 6 },
  { id: 'cr-rel-mono', l4Name: '圣经研究、基督教神学与伊斯兰文明史', en: 'Biblical Studies, Christian & Islamic Theology', root: 'l1-rel', l3: 'l3-mono-christianity', q: 'biblical studies christian theology islamic jurisprudence quranic studies judaism talmud', pages: 6 },
  { id: 'cr-rel-dharma', l4Name: '佛教文献学、禅宗、道教与印度宗教研究', en: 'Buddhist, Daoist & Hindu Religious Studies', root: 'l1-rel', l3: 'l3-dharma-buddhism', q: 'buddhist studies mahayana zen daoism hinduism vedic sufism mysticism', pages: 6 },

  // l1-origin (~12,000)
  { id: 'cr-ori-arch', l4Name: '史前考古、旧新石器技术与早期文明起源', en: 'Prehistoric Archaeology & Origins of Civilization', root: 'l1-origin', l3: 'l3-ori-folk-tech', q: 'paleolithic neolithic archaeology megalithic domestication early agriculture mesopotamia', pages: 6 },
  { id: 'cr-ori-myth', l4Name: '比较神话学、口传史诗、萨满与岩画研究', en: 'Comparative Mythology, Folklore & Rock Art', root: 'l1-origin', l3: 'l3-ori-oral-folklore', q: 'comparative mythology oral tradition folklore shamanism prehistoric rock art archaeoastronomy', pages: 6 },

  // l1-eso (~9,000)
  { id: 'cr-eso-alchemy', l4Name: '炼金术史、赫尔墨斯主义与古代占星术史', en: 'History of Alchemy, Hermeticism & Astrology', root: 'l1-eso', l3: 'l3-alchemy-herm', q: 'history of alchemy hermeticism medieval astrology paracelsus esotericism divination', pages: 5 },
  { id: 'cr-eso-superseded', l4Name: '科学史被替代假说：以太、燃素、地心说与体液论', en: 'History of Superseded Theories: Aether, Phlogiston & Humorism', root: 'l1-eso', l3: 'l3-eso-phys-superseded', q: 'phlogiston theory luminiferous aether geocentrism ptolemaic humorism phrenology', pages: 4 }
];

async function fetchCrPage(query, cursor, attempt = 1) {
  const params = new URLSearchParams({
    query,
    filter: 'type:journal-article,from-pub-date:1800-01-01',
    sort: 'is-referenced-by-count',
    order: 'desc',
    select: 'DOI,title,author,issued,is-referenced-by-count,container-title',
    rows: '1000',
    cursor,
    mailto: 'atlas@local.dev'
  });
  const url = `${API}?${params.toString()}`;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(40000),
      headers: { 'User-Agent': 'HumanKnowledgeAtlas3D/3.0 (mailto:atlas@local.dev)' }
    });
    if (res.status === 429 || res.status >= 500) {
      if (attempt >= 5) throw new Error(`HTTP ${res.status}`);
      await sleep(3000 * attempt);
      return fetchCrPage(query, cursor, attempt + 1);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    if (attempt >= 4) throw err;
    await sleep(2000 * attempt);
    return fetchCrPage(query, cursor, attempt + 1);
  }
}

async function harvestStream(st) {
  const cachePath = path.join(CACHE_DIR, `${st.id}.jsonl`);
  const donePath = path.join(CACHE_DIR, `${st.id}.done`);
  if (fs.existsSync(donePath) && fs.existsSync(cachePath)) {
    const cnt = fs.readFileSync(donePath, 'utf8').trim();
    console.log(`  [CR ${st.id}] cached: ${cnt}`);
    return cachePath;
  }

  const out = fs.createWriteStream(cachePath, { encoding: 'utf8' });
  let cursor = '*';
  let fetched = 0;

  for (let p = 0; p < st.pages; p++) {
    try {
      const json = await fetchCrPage(st.q, cursor);
      const items = json.message?.items || [];
      if (!items.length) break;
      for (const it of items) {
        const doi = String(it.DOI || '').trim();
        const rawTitle = Array.isArray(it.title) ? it.title[0] : it.title;
        if (!doi || !rawTitle) continue;
        const title = String(rawTitle).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        if (title.length < 4) continue;
        const dp = it.issued?.['date-parts']?.[0];
        const yr = (Array.isArray(dp) && Number.isFinite(Number(dp[0])) && Number(dp[0]) >= 1600 && Number(dp[0]) <= 2026)
          ? Number(dp[0]) : 2000;
        const cb = Number(it['is-referenced-by-count']) || 0;
        const authors = (it.author || []).slice(0, 4).map(a => [a.given, a.family].filter(Boolean).join(' ')).filter(Boolean).join(', ');
        const venue = Array.isArray(it['container-title']) ? (it['container-title'][0] || '') : '';
        out.write(JSON.stringify({ doi, title, yr, cb, authors: authors.slice(0, 140), venue: String(venue).slice(0, 100) }) + '\n');
        fetched++;
      }
      const next = json.message?.['next-cursor'];
      if (!next || next === cursor) break;
      cursor = next;
      await sleep(80);
    } catch (err) {
      console.warn(`  [CR ${st.id}] stopped at page ${p}: ${err.message} (fetched=${fetched})`);
      break;
    }
  }

  await new Promise(res => out.end(res));
  if (fetched >= 500) fs.writeFileSync(donePath, String(fetched), 'utf8');
  console.log(`  [CR ${st.id}] DONE: ${fetched} works`);
  return cachePath;
}

function eraForYear(y) {
  if (y < 1950) return { k: 'pre1950', label: '1950年前奠基经典', status: 'active' };
  if (y < 1990) return { k: '1950-1989', label: '1950–1989 现代学科建制', status: 'active' };
  if (y < 2008) return { k: '1990-2007', label: '1990–2007 世纪之交高引', status: 'active' };
  if (y < 2017) return { k: '2008-2016', label: '2008–2016 全球化扩张期', status: 'active' };
  if (y < 2022) return { k: '2017-2021', label: '2017–2021 近年重要进展', status: 'active' };
  return { k: '2022-2026', label: '2022–2026 最新学科前沿', status: 'frontier' };
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (idx < items.length) await fn(items[idx++]);
  }));
}

async function main() {
  const t0 = Date.now();
  const targetTotal = STREAMS.reduce((s, st) => s + st.pages * 1000, 0);
  console.log(`Harvesting ${STREAMS.length} Crossref streams (${targetTotal.toLocaleString()} target works, 6 concurrent cursors)...`);
  await runPool(STREAMS, 6, harvestStream);

  console.log('\nAssembling Crossref L4/L5/L6 hierarchy with DOI deduplication...');
  const seenDoi = new Set();
  const out = fs.createWriteStream(OUT_FILE, { encoding: 'utf8' });
  let cL4 = 0, cL5 = 0, cL6 = 0;

  for (const st of STREAMS) {
    const cachePath = path.join(CACHE_DIR, `${st.id}.jsonl`);
    if (!fs.existsSync(cachePath)) continue;
    const rows = [];
    for (const line of fs.readFileSync(cachePath, 'utf8').split('\n')) {
      if (!line || line[0] !== '{') continue;
      let r;
      try { r = JSON.parse(line); } catch { continue; }
      const dKey = r.doi.toLowerCase();
      if (seenDoi.has(dKey)) continue;
      seenDoi.add(dKey);
      rows.push(r);
    }
    if (!rows.length) continue;

    rows.sort((a, b) => b.cb - a.cb || b.yr - a.yr);
    const l4Id = `l4-${st.id}`;
    const minY = Math.min(...rows.map(x => x.yr));
    const maxY = Math.max(...rows.map(x => x.yr));
    out.write(JSON.stringify({
      id: l4Id, name: st.l4Name, en: st.en, level: 4, parentId: st.l3, rootId: st.root,
      startYear: minY, peakYear: rows[0].yr, endYear: null, eraLabel: `${minY}–${maxY}`,
      civ: '现代全球', status: maxY >= 2022 ? 'frontier' : 'active', kind: 'paper', citedBy: rows[0].cb,
      summary: `来自 Crossref 开放学术 DOI 总库的 ${rows.length.toLocaleString()} 篇真实高引「${st.l4Name}」（单篇最高被引 ${rows[0].cb.toLocaleString()} 次）。`,
      figures: rows.slice(0, 4).map(x => x.authors.split(',')[0]).filter(Boolean).join('、'),
      crossLinks: [], estimatedTotal: rows.length, sourceUrl: 'https://www.crossref.org/'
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
        const l5Id = parts > 1 ? `l5-${st.id}-${eb.k}-p${pi + 1}` : `l5-${st.id}-${eb.k}`;
        const l5Name = parts > 1 ? `${eb.label} · 第${pi + 1}星区` : eb.label;
        out.write(JSON.stringify({
          id: l5Id, name: l5Name, en: `${st.en} (${eb.k})`, level: 5, parentId: l4Id, rootId: st.root,
          startYear: Math.min(...slice.map(x => x.yr)), peakYear: slice[0].yr, endYear: null, eraLabel: eb.label,
          civ: '现代全球', status: eb.status, kind: 'paper', citedBy: slice[0].cb,
          summary: `收录「${st.l4Name}」在${eb.label}的 ${slice.length} 篇高引学术论文（最高被引 ${slice[0].cb.toLocaleString()} 次）。`,
          figures: slice.slice(0, 4).map(x => x.authors.split(',')[0]).filter(Boolean).join('、'),
          crossLinks: [], estimatedTotal: slice.length
        }) + '\n');
        cL5++;

        for (const r of slice) {
          const safeId = 'cr-' + r.doi.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 96);
          out.write(JSON.stringify({
            id: safeId,
            name: r.title.slice(0, 220),
            en: r.title.slice(0, 220),
            level: 6,
            parentId: l5Id,
            rootId: st.root,
            startYear: r.yr,
            peakYear: r.yr,
            endYear: null,
            eraLabel: `${r.yr}年`,
            civ: '现代全球',
            status: r.yr >= 2022 ? 'frontier' : 'active',
            kind: 'paper',
            citedBy: r.cb,
            summary: `[${st.l4Name}]${r.venue ? ` 发表于 ${r.venue}，` : ' '}Crossref DOI 实证文献（被引 ${r.cb.toLocaleString()} 次）。`,
            figures: r.authors,
            crossLinks: [],
            sourceUrl: `https://doi.org/${r.doi}`
          }) + '\n');
          cL6++;
        }
      }
    }
  }

  await new Promise(res => out.end(res));
  console.log(`\nCrossref Universe complete in ${((Date.now() - t0) / 1000).toFixed(1)}s: L4=${cL4}, L5=${cL5}, L6=${cL6} (total=${(cL4 + cL5 + cL6).toLocaleString()})`);
}

main().catch(err => { console.error(err); process.exit(1); });
