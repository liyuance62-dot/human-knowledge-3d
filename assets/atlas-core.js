/* =============================================================================
   知识星图 · Atlas Core (shared by index.html and galaxy.html)
   - 统一时间轴、搜索命令面板、详情渲染、悬停卡、图标与色彩分级
   ============================================================================= */
(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Icons (1.6px stroke, currentColor)
  // ---------------------------------------------------------------------------
  const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
  const ICON = {
    search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    play: svg('<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>'),
    pause: svg('<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>'),
    chevL: svg('<path d="m14.5 6-6 6 6 6"/>'),
    chevR: svg('<path d="m9.5 6 6 6-6 6"/>'),
    arrowUpLeft: svg('<path d="M15 19 9 13l6-6"/><path d="M9 13h6a4 4 0 0 0 4-4V5"/>'),
    enter: svg('<path d="M5 12h12"/><path d="m13 7 5 5-5 5"/>'),
    external: svg('<path d="M14 5h5v5"/><path d="M19 5 10 14"/><path d="M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>'),
    file: svg('<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5"/>'),
    links: svg('<circle cx="6" cy="12" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="18" cy="18" r="2.2"/><path d="m8 11 8-4M8 13l8 4"/>'),
    rotate: svg('<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4.5h-4.5"/>'),
    ghost: svg('<circle cx="12" cy="12" r="7.5" stroke-dasharray="2.5 2.5"/>'),
    target: svg('<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
    labels: svg('<path d="M4 7h10M4 12h16M4 17h7"/>'),
    list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>'),
    info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".6" fill="currentColor"/>'),
    layers: svg('<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/>'),
    galaxy: svg('<circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M12 12c4-6 9-4 8 0s-7 6-11 4-6-6-2-9 9-1 9 3"/>'),
    sort: svg('<path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3"/>'),
    focus: svg('<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><circle cx="12" cy="12" r="2.5"/>'),
    help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2-2.5 3.4"/><circle cx="12" cy="16.8" r=".7" fill="currentColor" stroke="none"/>'),
    copy: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
    compass: svg('<circle cx="12" cy="12" r="9"/><polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2" fill="currentColor" stroke="none"/>'),
    spark: svg('<path d="M12 3.5 14 9.5l6 2-6 2-2 6-2-6-6-2 6-2 2-6z"/>'),
    book: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>'),
    archive: svg('<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>'),
    constellation: svg('<circle cx="5" cy="17" r="1.5" fill="currentColor" stroke="none"/><circle cx="10" cy="8" r="1.7" fill="currentColor" stroke="none"/><circle cx="16" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="5.5" r="1.6" fill="currentColor" stroke="none"/><circle cx="15" cy="19" r="1.3" fill="currentColor" stroke="none"/><path d="M5 17 10 8l6 4 3-6.5M16 12l-1 7"/>'),
    prologue: svg('<path d="M4 6.5C4 5.1 5.1 4 6.5 4H12v16H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M20 6.5C20 5.1 18.9 4 17.5 4H12v16h5.5a2.5 2.5 0 0 0 2.5-2.5z"/>')
  };
  const BRAND_MARK = `<svg class="brand-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="13.5" stroke="rgba(221,230,244,.24)"/>
      <ellipse cx="16" cy="16" rx="13.5" ry="5" stroke="rgba(221,230,244,.42)" transform="rotate(-24 16 16)"/>
      <circle cx="16" cy="16" r="4.2" fill="#edf3fc"/>
      <circle cx="27.2" cy="11" r="1.6" fill="#b9cef0"/>
    </svg>`;

  // ---------------------------------------------------------------------------
  // Text helpers
  // ---------------------------------------------------------------------------
  function escapeHtml(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function highlight(text, q) {
    const safe = escapeHtml(text);
    if (!q) return safe;
    const i = String(text).toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return safe;
    return escapeHtml(text.slice(0, i)) + '<mark>' + escapeHtml(text.slice(i, i + q.length)) + '</mark>' + escapeHtml(text.slice(i + q.length));
  }
  const fmtN = n => (Number(n) || 0).toLocaleString('en-US');
  function compactN(n) {
    n = Number(n) || 0;
    if (n >= 1e4) return (n / 1e4).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + ' 万';
    return fmtN(n);
  }
  function formatYear(y) {
    if (y == null || isNaN(y)) return '—';
    if (y <= -10000) return `约公元前 ${fmtN(Math.abs(Math.round(y / 1000) * 1000))} 年`;
    if (y < 0) return `公元前 ${Math.abs(y)} 年`;
    if (y === 0) return '公元元年';
    return `${y} 年`;
  }
  function formatYearShort(y) {
    if (y == null || isNaN(y)) return '—';
    if (y <= -10000) return `前${Math.round(Math.abs(y) / 10000)}万年`;
    if (y < 0) return `前${Math.abs(y)}`;
    return String(y);
  }
  function yearRange(a, b) {
    return `${formatYearShort(a)} — ${b == null ? '至今' : formatYearShort(b)}`;
  }

  // ---------------------------------------------------------------------------
  // Colour grading: tame Tailwind-500 saturation into one coherent palette
  // ---------------------------------------------------------------------------
  function hexToRgb(hex) {
    const h = String(hex || '#8a8f98').replace('#', '');
    const f = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    return { r: parseInt(f.slice(0, 2), 16) || 0, g: parseInt(f.slice(2, 4), 16) || 0, b: parseInt(f.slice(4, 6), 16) || 0 };
  }
  function rgbToHsl({ r, g, b }) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0; const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h /= 6;
    }
    return { h, s, l };
  }
  function hslToHex(h, s, l) {
    const f = n => {
      const k = (n + h * 12) % 12;
      const a = s * Math.min(l, 1 - l);
      const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(c * 255).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  }
  const gradeCache = new Map();
  function grade(hex) {
    if (gradeCache.has(hex)) return gradeCache.get(hex);
    const { h, s, l } = rgbToHsl(hexToRgb(hex));
    const out = hslToHex(h, Math.min(0.62, s * 0.78), Math.min(0.74, l * 0.8 + 0.2));
    gradeCache.set(hex, out);
    return out;
  }
  function rgba(hex, a) { const c = hexToRgb(hex); return `rgba(${c.r},${c.g},${c.b},${a})`; }
  function mix(hexA, hexB, t) {
    const a = hexToRgb(hexA), b = hexToRgb(hexB);
    const m = (x, y) => Math.round(x + (y - x) * t);
    return `rgb(${m(a.r, b.r)},${m(a.g, b.g)},${m(a.b, b.b)})`;
  }

  const STATUS = {
    active: { label: '活跃主流', color: '#8fd6a8' },
    tradition: { label: '传统延续', color: '#e9c46a' },
    evolved: { label: '历史演化', color: '#8fc1ea' },
    superseded: { label: '已被替代 / 证伪', color: '#ef8a7c' },
    frontier: { label: '21 世纪前沿', color: '#c3b2ff' }
  };

  // Polymorphic Knowledge Atom Taxonomy (supports papers, artifacts, crafts, canons, works, hypotheses)
  const KIND_META = {
    domain: { label: '知识星域', section: '星域概述', figures: '代表人物 / 典籍' },
    paper: { label: '学术论文', section: '论文摘要', figures: '作者' },
    theorem: { label: '定理 / 理论', section: '理论核心', figures: '提出者 / 奠基文献' },
    craft: { label: '营造 / 工艺', section: '形制与工法', figures: '典籍 / 传世范例' },
    artifact: { label: '遗存 / 器物', section: '器物与构造', figures: '建造者 / 历史出处' },
    canon: { label: '典籍 / 命题', section: '核心命题与义理', figures: '学派 / 代表典籍' },
    work: { label: '艺术 / 范式', section: '美学与范式', figures: '代表人物 / 传世作品' },
    institution: { label: '制度 / 史事', section: '制度与沿革', figures: '关键人物 / 史籍法典' },
    motif: { label: '神话 / 口传', section: '母题与仪轨', figures: '流传传统 / 经典文本' },
    hypothesis: { label: '历史假说', section: '历史沿革与局限', figures: '提出者 / 历史文献' }
  };

  function inferKind(node) {
    if (!node) return 'domain';
    if (node.kind && KIND_META[node.kind]) return node.kind;
    if (String(node.id || '').startsWith('oa-W')) return 'paper';
    if (node.status === 'superseded') return 'hypothesis';
    const lv = Number(node.level) || 1;
    if (lv <= 2) return 'domain';
    const r = node.rootId || '';
    if (r === 'l1-eng') return node.location || node.imageUrl ? 'artifact' : 'craft';
    if (r === 'l1-phil' || r === 'l1-rel') return 'canon';
    if (r === 'l1-art') return 'work';
    if (r === 'l1-soc') return 'institution';
    if (r === 'l1-origin') return 'motif';
    if (r === 'l1-eso') return 'hypothesis';
    if (r === 'l1-math' || r === 'l1-phys' || r === 'l1-life') return 'theorem';
    return lv >= 5 ? 'paper' : 'domain';
  }

  // ---------------------------------------------------------------------------
  // Timeline: one shared non-linear scale for both views
  // ---------------------------------------------------------------------------
  const ANCHORS = [
    { pos: 0, year: -50000, label: '前5万年' },
    { pos: 110, year: -3000, label: '文字诞生', minor: true },
    { pos: 230, year: -600, label: '轴心时代', mid: true },
    { pos: 350, year: 0, label: '公元元年', minor: true },
    { pos: 470, year: 1000, label: '1000' },
    { pos: 590, year: 1500, label: '1500', minor: true },
    { pos: 700, year: 1850, label: '工业革命', mid: true },
    { pos: 790, year: 1950, label: '1950', mid: true },
    { pos: 870, year: 2000, label: '2000', mid: true },
    { pos: 940, year: 2017, label: '2017', minor: true },
    { pos: 1000, year: 2026, label: '2026' }
  ];
  const ERAS = [
    [-10000, '旧石器时代'], [-3000, '新石器时代'], [-800, '上古文明'], [0, '轴心时代'],
    [500, '古典时代'], [1450, '中世纪'], [1760, '近代早期'], [1900, '工业时代'],
    [1945, '电气与战争'], [1990, '信息时代'], [2012, '互联网时代'], [Infinity, '深度学习时代']
  ];
  function sliderToYear(v) {
    v = Math.max(0, Math.min(1000, Number(v)));
    for (let i = 0; i < ANCHORS.length - 1; i++) {
      const a = ANCHORS[i], b = ANCHORS[i + 1];
      if (v >= a.pos && v <= b.pos) return Math.round(a.year + (b.year - a.year) * ((v - a.pos) / (b.pos - a.pos)));
    }
    return 2026;
  }
  function yearToSlider(y) {
    if (y <= ANCHORS[0].year) return 0;
    for (let i = 0; i < ANCHORS.length - 1; i++) {
      const a = ANCHORS[i], b = ANCHORS[i + 1];
      if (y >= a.year && y <= b.year) return a.pos + (b.pos - a.pos) * ((y - a.year) / (b.year - a.year));
    }
    return 1000;
  }
  function eraOf(y) { for (const [lim, name] of ERAS) if (y < lim) return name; return ''; }

  class Timeline {
    constructor(root, opts) {
      this.root = root;
      this.opts = opts;
      this.pos = 1000;
      this.playing = false;
      this.root.innerHTML = `
        <div class="tl-left">
          <button class="play-btn" type="button" data-tip="演化播放（空格）" data-tip-pos="top" aria-label="播放时间演化">${ICON.play}</button>
          <div class="tl-year" aria-live="polite"><div class="y"></div><div class="era"></div></div>
        </div>
        <div class="tl-track" tabindex="0" role="slider" aria-label="历史年代" aria-valuemin="-50000" aria-valuemax="2026">
          <canvas></canvas>
          <div class="tl-rail"></div><div class="tl-fill"></div>
          <div class="tl-ticks"></div>
          <div class="tl-thumb"></div>
        </div>
        <div class="tl-right">
          <div class="tl-born"></div>
          <div class="tl-opts"></div>
        </div>`;
      this.$play = root.querySelector('.play-btn');
      this.$y = root.querySelector('.tl-year .y');
      this.$era = root.querySelector('.tl-year .era');
      this.$track = root.querySelector('.tl-track');
      this.$canvas = root.querySelector('canvas');
      this.$fill = root.querySelector('.tl-fill');
      this.$thumb = root.querySelector('.tl-thumb');
      this.$ticks = root.querySelector('.tl-ticks');
      this.$born = root.querySelector('.tl-born');
      this.opts$ = root.querySelector('.tl-opts');

      ANCHORS.forEach(a => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tl-tick' + (a.minor ? ' is-minor' : '') + (a.mid ? ' is-mid' : '');
        b.style.left = (a.pos / 10) + '%';
        b.textContent = a.label;
        b.addEventListener('pointerdown', e => e.stopPropagation());
        b.addEventListener('click', e => { e.stopPropagation(); this.stop(); this.setPos(a.pos); });
        this.$ticks.appendChild(b);
      });

      this.$play.addEventListener('click', () => this.toggle());
      const fromEvent = e => {
        const r = this.$track.getBoundingClientRect();
        return Math.max(0, Math.min(1000, ((e.clientX - r.left) / r.width) * 1000));
      };
      this.$track.addEventListener('pointerdown', e => {
        this.$track.setPointerCapture(e.pointerId);
        this.dragging = true; this.stop(); this.setPos(fromEvent(e));
      });
      this.$track.addEventListener('pointermove', e => { if (this.dragging) this.setPos(fromEvent(e)); });
      const end = () => { this.dragging = false; };
      this.$track.addEventListener('pointerup', end);
      this.$track.addEventListener('pointercancel', end);
      this.$track.addEventListener('keydown', e => {
        const step = e.shiftKey ? 25 : 5;
        if (e.key === 'ArrowLeft') { this.stop(); this.setPos(this.pos - step); e.preventDefault(); }
        else if (e.key === 'ArrowRight') { this.stop(); this.setPos(this.pos + step); e.preventDefault(); }
        else if (e.key === 'Home') { this.stop(); this.setPos(0); e.preventDefault(); }
        else if (e.key === 'End') { this.stop(); this.setPos(1000); e.preventDefault(); }
      });
      new ResizeObserver(() => { this.drawHistogram(); this.layoutTicks(); }).observe(this.$track);
      this.render();
    }
    addOption(el) { this.opts$.appendChild(el); }
    get year() { return sliderToYear(this.pos); }
    setPos(p, silent = false) {
      this.pos = Math.max(0, Math.min(1000, p));
      this.render();
      if (!silent) this.opts.onChange?.(this.year);
    }
    toggle() { this.playing ? this.stop() : this.play(); }
    play() {
      if (this.pos >= 995) this.setPos(0);
      this.playing = true;
      this.$play.innerHTML = ICON.pause;
      this.$play.setAttribute('aria-label', '暂停');
      let last = performance.now();
      const step = now => {
        if (!this.playing) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        this.setPos(this.pos + dt * 40);
        if (this.pos >= 1000) { this.stop(); return; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    stop() {
      if (!this.playing) return;
      this.playing = false;
      this.$play.innerHTML = ICON.play;
      this.$play.setAttribute('aria-label', '播放时间演化');
    }
    layoutTicks() {
      const w = this.$track.clientWidth;
      this.$ticks.classList.toggle('show-minor', w > 720);
      this.$ticks.classList.toggle('is-compact', w < 380);
    }
    render() {
      const y = this.year;
      const pct = this.pos / 10;
      this.$fill.style.width = pct + '%';
      this.$thumb.style.left = pct + '%';
      const abs = Math.abs(y);
      if (y >= 2026) {
        this.$y.innerHTML = `2026<small>现在</small>`;
      } else if (y === 0) {
        this.$y.innerHTML = `1<small>公元元年</small>`;
      } else {
        const displayNum = y <= -10000 ? Math.round(abs / 1000) * 1000 : abs;
        const txt = displayNum >= 10000 ? fmtN(displayNum) : String(displayNum);
        this.$y.innerHTML = `${txt}<small>${y < 0 ? '公元前' : '公元'}</small>`;
      }
      this.$era.textContent = eraOf(y);
      this.$track.setAttribute('aria-valuenow', String(y));
      this.$track.setAttribute('aria-valuetext', formatYear(y));
      [...this.$ticks.children].forEach((t, i) => t.classList.toggle('is-past', ANCHORS[i].pos <= this.pos));
      const born = this.opts.bornCount?.(y);
      const total = this.opts.total?.() || 0;
      const extra = this.opts.extra?.(y) || '';
      if (born != null && total) {
        this.$born.innerHTML = `已诞生 <b>${fmtN(born)}</b> / ${fmtN(total)}${extra ? ` <span style="color:var(--text-3)">· ${escapeHtml(extra)}</span>` : ''}`;
      } else if (extra) {
        this.$born.textContent = extra;
      }
      this.drawHistogram();
    }
    drawHistogram() {
      const series = this.opts.series?.();
      const c = this.$canvas;
      const w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const arr = series?.values || series?.global;
      if (!series || !series.buckets || !arr || !arr.length) return;
      const { buckets } = series;
      const max = Math.max(0.001, Math.log10((arr[arr.length - 1] || 1) + 1));
      const valAt = yr => {
        let idx = 0;
        for (let i = 0; i < buckets.length; i++) { if (buckets[i] <= yr) idx = i; else break; }
        return Math.log10((arr[idx] || 0) + 1) / max;
      };
      const N = Math.max(60, Math.floor(w / 3));
      const pts = [];
      for (let i = 0; i <= N; i++) {
        const p = (i / N) * 1000;
        pts.push([(i / N) * w, h - 2 - valAt(sliderToYear(p)) * (h - 6)]);
      }
      const cut = (this.pos / 1000) * w;
      const path = () => {
        ctx.beginPath(); ctx.moveTo(0, h);
        pts.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.lineTo(w, h); ctx.closePath();
      };
      // future (dim)
      ctx.save(); path(); ctx.fillStyle = 'rgba(236,232,225,0.05)'; ctx.fill(); ctx.restore();
      // past (celestial platinum silver)
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cut, h); ctx.clip();
      path();
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(220,232,250,0.30)'); g.addColorStop(1, 'rgba(220,232,250,0.02)');
      ctx.fillStyle = g; ctx.fill();
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.strokeStyle = 'rgba(238,244,255,0.88)'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.restore();
      // future line
      ctx.save(); ctx.beginPath(); ctx.rect(cut, 0, w - cut, h); ctx.clip();
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.strokeStyle = 'rgba(236,232,225,0.18)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Command palette
  // ---------------------------------------------------------------------------
  class Palette {
    constructor(opts) {
      this.opts = opts;
      this.wrap = document.createElement('div');
      this.wrap.className = 'palette-wrap';
      this.wrap.innerHTML = `
        <div class="palette" role="dialog" aria-modal="true" aria-label="搜索">
          <div class="palette-input">${ICON.search}<input type="text" spellcheck="false" autocomplete="off" placeholder="${escapeHtml(opts.placeholder || '搜索')}" /><button type="button" class="palette-clear" aria-label="清空" hidden>${ICON.close}</button><span class="kbd">Esc</span></div>
          <div class="palette-progress"><i></i></div>
          <div class="palette-results thin-scroll" role="listbox"></div>
          <div class="palette-foot">
            <span><span class="kbd">↑</span><span class="kbd">↓</span> 选择</span>
            <span><span class="kbd">↵</span> 前往</span>
            <span class="grow"></span>
            <span class="status"></span>
          </div>
        </div>`;
      document.body.appendChild(this.wrap);
      this.$input = this.wrap.querySelector('input');
      this.$clear = this.wrap.querySelector('.palette-clear');
      this.$results = this.wrap.querySelector('.palette-results');
      this.$progress = this.wrap.querySelector('.palette-progress i');
      this.$status = this.wrap.querySelector('.palette-foot .status');
      this.items = []; this.active = 0; this.seq = 0;
      this.groups = {};

      this.wrap.addEventListener('pointerdown', e => { if (e.target === this.wrap) this.close(); });
      this.$clear.addEventListener('click', () => { this.$input.value = ''; this.query(''); this.$input.focus(); });
      this.$input.addEventListener('input', () => this.query(this.$input.value));
      this.$input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { this.move(1); e.preventDefault(); }
        else if (e.key === 'ArrowUp') { this.move(-1); e.preventDefault(); }
        else if (e.key === 'Enter') { this.pick(this.active); e.preventDefault(); }
        else if (e.key === 'Escape') { this.close(); e.preventDefault(); e.stopPropagation(); }
      });
      window.addEventListener('keydown', e => {
        if (this.isOpen && e.key === 'Escape') { this.close(); e.preventDefault(); e.stopImmediatePropagation(); return; }
        const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
        if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey)) { e.preventDefault(); this.open(); }
      });
      this.renderEmptyState();
    }
    get isOpen() { return this.wrap.classList.contains('is-open'); }
    open(prefill) {
      this.wrap.classList.add('is-open');
      if (typeof prefill === 'string') { this.$input.value = prefill; this.query(prefill); }
      requestAnimationFrame(() => { this.$input.focus(); this.$input.select(); });
    }
    close() { this.wrap.classList.remove('is-open'); this.seq++; this.$progress.style.width = '0'; this.$input.blur(); }
    renderEmptyState() {
      const hints = this.opts.suggestions || [];
      this.items = [];
      this.$results.innerHTML = hints.length ? `
        <div class="palette-group"><span>试试搜索</span></div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;padding:4px 10px 14px">
          ${hints.map(h => `<button class="tag" data-q="${escapeHtml(h)}">${escapeHtml(h)}</button>`).join('')}
        </div>` : '';
      this.$results.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { this.$input.value = b.dataset.q; this.query(b.dataset.q); this.$input.focus(); }));
      this.$status.textContent = this.opts.status?.() || '';
    }
    query(raw) {
      const q = raw.trim();
      const seq = ++this.seq;
      this.groups = {};
      this.$progress.style.width = '0';
      this.$clear.hidden = !q;
      if (!q) { this.renderEmptyState(); return; }
      for (const p of this.opts.providers) {
        if (p.sync) this.groups[p.id] = { title: p.title, items: p.sync(q) || [], pending: false };
        if (p.async) this.groups[p.id] = { title: p.title, items: [], pending: true };
      }
      this.render(q);
      for (const p of this.opts.providers) {
        if (!p.async) continue;
        clearTimeout(this['t_' + p.id]);
        this['t_' + p.id] = setTimeout(async () => {
          if (seq !== this.seq) return;
          await p.async(q, {
            alive: () => seq === this.seq,
            emit: items => { if (seq !== this.seq) return; this.groups[p.id].items = items; this.render(q); },
            progress: f => { if (seq !== this.seq) return; this.$progress.style.width = (f * 100) + '%'; }
          });
          if (seq !== this.seq) return;
          this.groups[p.id].pending = false;
          this.$progress.style.width = '0';
          this.render(q);
        }, p.debounce ?? 220);
      }
    }
    render(q) {
      const prevKey = this.items[this.active]?.key;
      this.items = [];
      let html = '';
      for (const p of this.opts.providers) {
        const g = this.groups[p.id];
        if (!g) continue;
        if (!g.items.length && !g.pending) continue;
        html += `<div class="palette-group"><span>${escapeHtml(g.title)}</span><span>${g.pending ? '检索中…' : g.items.length + ' 项'}</span></div>`;
        g.items.forEach(it => {
          const idx = this.items.length;
          this.items.push(it);
          html += `<button class="palette-item" role="option" data-i="${idx}">
            <span class="dot" style="background:${it.color || 'var(--text-3)'}"></span>
            <span style="min-width:0"><div class="t">${highlight(it.title, q)}</div>${it.sub ? `<div class="p">${escapeHtml(it.sub)}</div>` : ''}</span>
            <span class="m">${escapeHtml(it.meta || '')}</span>
          </button>`;
        });
      }
      const anyPending = Object.values(this.groups).some(g => g.pending);
      if (!this.items.length) html = anyPending ? `<div class="palette-empty">正在检索…</div>` : `<div class="palette-empty">没有找到「${escapeHtml(q)}」</div>`;
      this.$results.innerHTML = html;
      const keep = this.items.findIndex(it => it.key === prevKey);
      this.active = keep >= 0 ? keep : 0;
      this.$results.querySelectorAll('.palette-item').forEach(el => {
        el.addEventListener('mousemove', () => this.setActive(Number(el.dataset.i), false));
        el.addEventListener('click', () => this.pick(Number(el.dataset.i)));
      });
      this.setActive(this.active, false);
      this.$status.textContent = this.opts.status?.() || '';
    }
    setActive(i, scroll = true) {
      if (!this.items.length) return;
      this.active = (i + this.items.length) % this.items.length;
      this.$results.querySelectorAll('.palette-item').forEach(el => el.classList.toggle('is-active', Number(el.dataset.i) === this.active));
      if (scroll) this.$results.querySelector('.palette-item.is-active')?.scrollIntoView({ block: 'nearest' });
    }
    move(d) { this.setActive(this.active + d); }
    pick(i) {
      const it = this.items[i];
      if (!it) return;
      this.close();
      this.opts.onPick(it);
    }
  }

  // ---------------------------------------------------------------------------
  // Paper abstract enrichment (OpenAlex ID & DOI → Europe PMC → Semantic Scholar → Crossref)
  // + Live Simplified Chinese Reader Translation (CORS-enabled GTX + session cache)
  // ---------------------------------------------------------------------------
  const metaCache = new Map();
  const metaInflight = new Map();
  const transCache = new Map();
  const transInflight = new Map();

  function fetchWithTimeout(url, ms = 5000, opts = {}) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), ms);
    return fetch(url, { ...opts, signal: ac.signal }).finally(() => clearTimeout(timer));
  }
  function hasChinese(str) { return /[\u4e00-\u9fff]/.test(String(str || '')); }
  function reconstructAbstract(inv) {
    if (!inv || typeof inv !== 'object') return '';
    const words = [];
    for (const [w, ps] of Object.entries(inv)) if (Array.isArray(ps)) for (const p of ps) words[p] = w;
    return words.filter(Boolean).join(' ').replace(/<\/?[a-zA-Z][a-zA-Z0-9:_-]*(?:\s[^>]*)?>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  async function translateEnToZh(text) {
    const raw = String(text || '').trim();
    if (!raw || hasChinese(raw)) return '';
    const clipped = raw.length > 1600 ? raw.slice(0, 1600) : raw;
    if (transCache.has(clipped)) return transCache.get(clipped);
    const cacheKey = `hk3d_zh1_${clipped.length}_${clipped.slice(0, 48)}`;
    try { const s = sessionStorage.getItem(cacheKey); if (s) { transCache.set(clipped, s); return s; } } catch { }
    if (transInflight.has(clipped)) return transInflight.get(clipped);

    const task = (async () => {
      let zh = '';
      // 1. Local serve.ps1 relay (zero CORS / zero GFW issues on localhost!)
      if (location.protocol.startsWith('http') && /^(localhost|127\.0\.0\.1)$/i.test(location.hostname)) {
        try {
          const r = await fetchWithTimeout('api/translate', 7000, { method: 'POST', body: clipped });
          if (r.ok) {
            const d = await r.json();
            if (d?.zh) zh = String(d.zh).trim();
          }
        } catch { }
      }
      // 2. Direct browser Google GTX fallback (for static hosting / proxy-enabled browsers)
      if (!zh) {
        try {
          const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=${encodeURIComponent(clipped)}`;
          const r = await fetchWithTimeout(url, 4500);
          if (r.ok) {
            const d = await r.json();
            zh = Array.isArray(d?.[0]) ? d[0].map(seg => seg?.[0] || '').join('').trim() : '';
          }
        } catch { }
      }
      // 3. Direct MyMemory fallback
      if (!zh) {
        try {
          const short = clipped.length > 480 ? clipped.slice(0, 480) : clipped;
          const r = await fetchWithTimeout(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(short)}&langpair=en|zh-CN`, 4500);
          if (r.ok) {
            const d = await r.json();
            const t = String(d?.responseData?.translatedText || '').trim();
            if (t && !/MYMEMORY WARNING/i.test(t)) zh = t;
          }
        } catch { }
      }
      if (zh) {
        transCache.set(clipped, zh);
        try { sessionStorage.setItem(cacheKey, zh); } catch { }
      }
      return zh;
    })().finally(() => transInflight.delete(clipped));

    transInflight.set(clipped, task);
    return task;
  }

  async function fetchPaperMeta(id, sourceUrl, fallback = '') {
    if (metaCache.has(id)) return metaCache.get(id);
    const key = `hk3d_abs4_${id}`;
    try { const s = sessionStorage.getItem(key); if (s) { const p = JSON.parse(s); metaCache.set(id, p); return p; } } catch { }
    if (metaInflight.has(id)) return metaInflight.get(id);

    const task = (async () => {
      const out = { abstract: fallback || '', tldr: '', venue: '', keywords: [], topics: [], oaUrl: '', sourceTag: '' };
      const oaId = String(id || '').startsWith('oa-W') ? String(id).slice(3) : null;
      const doi = (sourceUrl && sourceUrl.includes('doi.org/'))
        ? sourceUrl.split('doi.org/')[1].split(/[?#]/)[0].trim()
        : '';
      let anySuccess = false;

      // 1. OpenAlex by Work ID OR by DOI (works across oa-*, jr-*, cr-*, epmc-*!)
      const oaLookup = oaId
        ? `https://api.openalex.org/works/${encodeURIComponent(oaId)}?select=abstract_inverted_index,primary_location,keywords,topics,open_access`
        : (doi ? `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}?select=abstract_inverted_index,primary_location,keywords,topics,open_access` : '');
      if (oaLookup) {
        try {
          const r = await fetchWithTimeout(oaLookup, 5500);
          if (r.ok) {
            anySuccess = true;
            const d = await r.json();
            const a = reconstructAbstract(d.abstract_inverted_index);
            if (a) { out.abstract = a; out.sourceTag = 'OpenAlex'; }
            out.venue = d.primary_location?.source?.display_name || '';
            out.keywords = (d.keywords || []).slice(0, 6).map(k => typeof k === 'string' ? k : (k?.display_name || '')).filter(Boolean);
            out.topics = (d.topics || []).slice(0, 4).map(t => t?.display_name || '').filter(Boolean);
            out.oaUrl = d.open_access?.oa_url || d.primary_location?.pdf_url || '';
          }
        } catch { }
      }

      // 2. Europe PMC core API (rich biomedical / life science full abstracts via PMID or DOI)
      const short1 = !out.abstract || out.abstract.length < 180;
      if (short1 && (String(id || '').startsWith('epmc-') || doi)) {
        try {
          const epmcQ = String(id || '').startsWith('epmc-MED-')
            ? `EXT_ID:${id.slice(9)} AND SRC:MED`
            : (doi ? `DOI:"${doi}"` : '');
          if (epmcQ) {
            const r = await fetchWithTimeout(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(epmcQ)}&resultType=core&pageSize=1&format=json`, 5000);
            if (r.ok) {
              const ep = await r.json();
              const hit = ep?.resultList?.result?.[0];
              if (hit) {
                anySuccess = true;
                const a = String(hit.abstractText || '').replace(/<\/?[a-zA-Z][^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
                if (a.length > out.abstract.length) { out.abstract = a; out.sourceTag = 'Europe PMC'; }
                if (!out.venue && hit.journalInfo?.journal?.title) out.venue = hit.journalInfo.journal.title;
              }
            }
          }
        } catch { }
      }

      // 3. Semantic Scholar & Crossref fallbacks for DOI papers
      const short2 = !out.abstract || out.abstract.length < 180 || /(\.\.\.|…)$/.test(out.abstract);
      if (short2 && doi) {
        try {
          const r = await fetchWithTimeout(`https://api.semanticscholar.org/graph/v1/paper/DOI:${encodeURIComponent(doi)}?fields=abstract,tldr,venue,openAccessPdf`, 4000);
          if (r.ok) {
            anySuccess = true;
            const d = await r.json();
            if (d.abstract && d.abstract.trim().length > out.abstract.length) { out.abstract = d.abstract.trim(); out.sourceTag = 'Semantic Scholar'; }
            if (d.tldr?.text) out.tldr = d.tldr.text.trim();
            if (!out.venue && d.venue) out.venue = d.venue;
            if (!out.oaUrl && d.openAccessPdf?.url) out.oaUrl = d.openAccessPdf.url;
          }
        } catch { }
        if (!out.abstract || out.abstract.length < 180) {
          try {
            const r = await fetchWithTimeout(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, 4000);
            if (r.ok) {
              anySuccess = true;
              const cr = await r.json();
              const a = (cr.message?.abstract || '').replace(/<\/?[a-zA-Z][a-zA-Z0-9:_-]*(?:\s[^>]*)?>/g, ' ').replace(/\s+/g, ' ').trim();
              if (a.length > out.abstract.length) { out.abstract = a; out.sourceTag = 'Crossref'; }
              if (!out.venue && cr.message?.['container-title']?.[0]) out.venue = cr.message['container-title'][0];
            }
          } catch { }
        }
      }

      if (anySuccess) {
        metaCache.set(id, out);
        try { sessionStorage.setItem(key, JSON.stringify(out)); } catch { }
      }
      return out;
    })().finally(() => metaInflight.delete(id));

    metaInflight.set(id, task);
    return task;
  }

  // Non-paper specimen enrichment via Wikimedia / Wikipedia REST API (timeout-guarded, curated-safe)
  const wikiCache = new Map();
  const wikiInflight = new Map();
  const AMBIGUOUS_EN = new Set(['transformer', 'attention', 'diffusion', 'kernel', 'tree', 'graph', 'network', 'model', 'agent', 'memory', 'logic', 'field', 'ring', 'group']);

  async function fetchEncyclopediaSpecimen(node) {
    if (!node || !node.id) return null;
    if (wikiCache.has(node.id)) return wikiCache.get(node.id);
    const key = `hk3d_wiki2_${node.id}`;
    try { const s = sessionStorage.getItem(key); if (s) { const p = JSON.parse(s); wikiCache.set(node.id, p); return p; } } catch { }
    if (wikiInflight.has(node.id)) return wikiInflight.get(node.id);

    const task = (async () => {
      const out = { thumb: safeUrl(node.imageUrl), wikiUrl: '', caption: '', extract: '' };
      if (out.thumb && node.guide) { wikiCache.set(node.id, out); return out; }

      // Prefer explicit book/entity titles in 《...》 or clean full Chinese title without aggressive ambiguous splitting
      const rawZh = String(node.name || '').trim();
      const bookMatch = rawZh.match(/《([^》]{2,18})》/);
      const zhTitle = bookMatch ? bookMatch[1].trim() : (!/[与及、·（(]/.test(rawZh) && rawZh.length >= 2 && rawZh.length <= 14 ? rawZh : '');
      const rawEn = String(node.en || '').trim();
      const enTitle = (!/[&,]/.test(rawEn) && rawEn.length >= 4 && rawEn.length <= 44 && !AMBIGUOUS_EN.has(rawEn.toLowerCase())) ? rawEn : '';

      const attempts = [];
      if (zhTitle) attempts.push(`https://zh.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(zhTitle)}`);
      if (enTitle) attempts.push(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(enTitle)}`);

      let anyHttpReply = false;
      for (const url of attempts) {
        try {
          const res = await fetchWithTimeout(url, 3500);
          if (res.status === 404) { anyHttpReply = true; continue; }
          if (!res.ok) continue;
          anyHttpReply = true;
          const d = await res.json();
          if (d.type === 'disambiguation') continue;
          if (d.thumbnail?.source && !out.thumb) out.thumb = safeUrl(d.thumbnail.source);
          if (d.content_urls?.desktop?.page) out.wikiUrl = safeUrl(d.content_urls.desktop.page);
          if (d.description) out.caption = d.description;
          if (d.extract && d.extract.length > out.extract.length) out.extract = d.extract;
          if (out.thumb || out.extract) break;
        } catch { }
      }

      if (anyHttpReply || !attempts.length) {
        wikiCache.set(node.id, out);
        try { sessionStorage.setItem(key, JSON.stringify(out)); } catch { }
      }
      return out;
    })().finally(() => wikiInflight.delete(node.id));

    wikiInflight.set(node.id, task);
    return task;
  }

  // ---------------------------------------------------------------------------
  // Detail renderer (shared, polymorphic across paper / craft / artifact / canon / hypothesis)
  // ---------------------------------------------------------------------------
  let detailSeq = 0;
  function cancelDetail() { detailSeq++; }
  function safeUrl(u) { const s = String(u || '').trim(); return /^https?:\/\//i.test(s) ? s : ''; }
  function cleanSummary(s) { return String(s || '').replace(/^\[[^\]]*\]\s*/, '').replace(/^★[^★]+★\s*/, '').trim(); }
  function summaryTopic(s) { const m = String(s || '').match(/^\[([^\]]*)\]/); return m ? m[1] : ''; }

  function formatRichProse(text) {
    return String(text || '')
      .split(/\n{2,}/)
      .map(p => p.trim())
      .filter(Boolean)
      .map(p => {
        const html = escapeHtml(p)
          .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
          .replace(/`([^`]+)`/g, '<strong style="color:#dce8fa">$1</strong>')
          .replace(/\n/g, '<br />');
        return `<p>${html}</p>`;
      }).join('');
  }

  function renderDetail(el, node, ctx = {}) {
    const seq = ++detailSeq;
    const isPreview = !!ctx.preview;
    const color = grade(node.color || '#8a8f98');
    const st = STATUS[node.status] || null;
    const kind = inferKind(node);
    const km = KIND_META[kind] || KIND_META.domain;
    const isPaper = kind === 'paper';
    const guide = node.guide && typeof node.guide === 'object' ? node.guide : null;
    const topic = summaryTopic(node.summary);
    const below = node.actualTotal ? node.actualTotal - 1 : 0;

    const facts = [];
    facts.push(['年代', escapeHtml(node.eraLabel || yearRange(node.startYear, node.endYear))]);
    if (isPaper) {
      facts.push(['被引', `<span class="num">${fmtN(node.citedBy || 0)}</span>`, true]);
      if (topic) facts.push(['所属脉络', escapeHtml(topic), false, true]);
    } else {
      if (st) facts.push(['状态', `<span class="status-tag" style="color:${st.color}">${st.label}</span>`]);
      if (node.location) facts.push(['现存 / 地域', escapeHtml(node.location)]);
      else if (node.civ) facts.push(['文明 / 地域', escapeHtml(node.civ)]);
      if (node.weight) facts.push(['共识权重', `<span class="num">${fmtN(node.weight)}</span>`, true]);
      if (!isPreview && node.hasChildren) {
        facts.push(['直接分支', `<span class="num">${fmtN(node.childCount || 0)}</span>`, true]);
        facts.push(['全部下级', `<span class="num">${fmtN(below)}</span>`, true]);
      }
      if (node.citedBy) facts.push(['被引', `<span class="num">${fmtN(node.citedBy)}</span>`, true]);
    }
    if (facts.length % 2 === 1) facts[facts.length - 1][3] = true;

    const hasExplicitSucc = !!(node.supersededBy?.length);
    const succIds = (hasExplicitSucc ? node.supersededBy : (node.status === 'superseded' ? node.crossLinks : [])) || [];
    const succSet = new Set(succIds);
    const succTags = succIds.map(id => {
      const r = ctx.resolve?.(id);
      const label = r ? (r.name || r.n || id) : id;
      return `<button class="tag" data-cross="${escapeHtml(id)}"><span class="dot" style="background:${r ? grade(r.color || '#888') : 'var(--accent)'}"></span>${escapeHtml(label)}</button>`;
    }).join('');

    const crossIds = (node.crossLinks || []).filter(id => !(node.status === 'superseded' && !hasExplicitSucc && succSet.has(id)));
    const cross = crossIds.map(id => {
      const r = ctx.resolve?.(id);
      const label = r ? (r.name || r.n || id) : id;
      return `<button class="tag" data-cross="${escapeHtml(id)}"><span class="dot" style="background:${r ? grade(r.color || '#888') : 'var(--text-3)'}"></span>${escapeHtml(label)}</button>`;
    }).join('');

    const eyebrowText = ctx.eyebrow || `L${node.level} · ${guide ? '精编百科 · ' + km.label : km.label}${node.civ ? ' · ' + node.civ : ''}`;
    const src = safeUrl(node.sourceUrl);
    const scholarHref = isPaper ? `https://scholar.google.com/scholar?q=${encodeURIComponent(node.name)}` : '';

    const guideTermsHtml = (guide?.terms?.length)
      ? `<section class="section">
          <div class="section-h"><h3>关键术语速查</h3></div>
          <dl class="guide-terms">${guide.terms.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}</dl>
        </section>` : '';

    el.innerHTML = `
      <div class="detail">
        <div class="eyebrow"><span class="dot" style="background:${color};color:${color}"></span>${escapeHtml(eyebrowText)}</div>
        <h2>${escapeHtml(node.name)}</h2>
        <div data-zh-title></div>
        ${node.en && node.en !== node.name ? `<div class="en">${escapeHtml(node.en)}</div>` : ''}
        <div data-specimen></div>
        ${guide?.tldr ? `<div class="guide-tldr"><span class="gt-k">核心要旨</span>${escapeHtml(guide.tldr)}</div>` : ''}
        <div data-lab></div>
        <dl class="facts">${facts.map(([k, v, num, full]) => `<div class="${full ? 'full' : ''}"><dt>${k}</dt><dd class="${num ? 'num' : ''}">${v}</dd></div>`).join('')}</dl>
        <div class="linkrow" data-links>
          ${src ? `<a href="${escapeHtml(src)}" target="_blank" rel="noopener noreferrer">${ICON.external}原文 / 来源</a>` : ''}
          ${scholarHref ? `<a href="${escapeHtml(scholarHref)}" target="_blank" rel="noopener noreferrer">${ICON.search}学术检索</a>` : ''}
        </div>

        ${node.status === 'superseded' ? `
        <div class="lineage-card">
          <div class="lc-h">历史演化 · 已被现代体系替代 / 迭代</div>
          <p class="lc-p">活跃跨度 ${escapeHtml(yearRange(node.startYear, node.endYear))}。保留此节点以完整记录人类认知的探索路径与范式更迭。</p>
          ${succTags ? `<div class="tags">${succTags}</div>` : ''}
        </div>` : ''}

        <section class="section">
          <div class="section-h"><h3>${guide ? '核心原理与深度解读' : km.section}</h3><span class="state" data-abs-state></span></div>
          <div data-abs>
            ${guide
        ? `<div class="guide-prose">${formatRichProse(guide.core || cleanSummary(node.summary))}</div>`
        : ((isPaper || isPreview)
          ? `<div class="skeleton"><i></i><i></i><i></i><i></i><i></i></div>`
          : `<p class="prose">${escapeHtml(cleanSummary(node.summary) || '暂无概述。')}</p>`)}
          </div>
          ${guide?.modern ? `<div class="guide-modern"><b>历史脉络与现代视角</b>${escapeHtml(guide.modern)}</div>` : ''}
          <div data-venue></div>
        </section>

        ${guideTermsHtml}

        ${node.figures ? `
        <section class="section">
          <div class="section-h"><h3>${km.figures}</h3></div>
          <p class="prose dim">${escapeHtml(node.figures)}</p>
        </section>` : ''}

        ${cross ? `
        <section class="section">
          <div class="section-h"><h3>延伸阅读 · 关联星标</h3></div>
          <div class="tags">${cross}</div>
        </section>` : ''}

        ${ctx.devCommand ? `
        <details class="dev">
          <summary>开发者 · 用 Codex 扩写此节点</summary>
          <div class="dev-row">
            <code>${escapeHtml(ctx.devCommand)}</code>
            <button type="button" class="mini-btn" data-copy-cmd>${ICON.copy}复制</button>
          </div>
        </details>` : ''}
      </div>`;

    el.querySelectorAll('[data-cross]').forEach(b => b.addEventListener('click', () => ctx.onCross?.(b.dataset.cross)));
    const $lab = el.querySelector('[data-lab]');
    if ($lab && window.AtlasLabs?.has(node.id)) window.AtlasLabs.mount($lab, node);
    el.querySelector('[data-copy-cmd]')?.addEventListener('click', async e => {
      const btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText(ctx.devCommand);
        btn.innerHTML = `${ICON.check}已复制`;
        setTimeout(() => { btn.innerHTML = `${ICON.copy}复制`; }, 1600);
      } catch { }
    });

    if (isPreview) return;

    // Auto-translate English title for non-Chinese titles (so every paper/topic is immediately understandable!)
    if (!hasChinese(node.name) && node.name.length >= 6) {
      translateEnToZh(node.name).then(zhName => {
        if (seq !== detailSeq || !zhName) return;
        const $zt = el.querySelector('[data-zh-title]');
        if ($zt && $zt.isConnected) {
          $zt.innerHTML = `<div class="zh-title"><small>中文参考译名</small>${escapeHtml(zhName)}</div>`;
        }
      });
    }

    if (isPaper) {
      const $state = el.querySelector('[data-abs-state]');
      if ($state) $state.textContent = '同步摘要与中文导读…';
      fetchPaperMeta(node.id, node.sourceUrl, node.abstract).then(async meta => {
        if (seq !== detailSeq) return;
        const $abs = el.querySelector('[data-abs]');
        const $venue = el.querySelector('[data-venue]');
        const $links = el.querySelector('[data-links]');
        const $st = el.querySelector('[data-abs-state]');
        if (!$abs || !$abs.isConnected) return;

        const tagsRaw = [...(meta.topics || []), ...(meta.keywords || [])].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 6);
        if (meta.abstract) {
          // Immediately render English abstract first, then seamlessly upgrade to Chinese + toggle!
          let showZh = true;
          let zhAbs = '';
          let zhTldr = '';
          const drawAbs = () => {
            if (!$abs.isConnected) return;
            const bodyTxt = (showZh && zhAbs) ? zhAbs : meta.abstract;
            const tldrTxt = (showZh && zhTldr) ? zhTldr : meta.tldr;
            $abs.innerHTML = `${tldrTxt ? `<div class="tldr"><b>核心提要</b>${escapeHtml(tldrTxt)}</div>` : ''}<p class="prose">${escapeHtml(bodyTxt)}</p>`;
            if ($st) {
              if (zhAbs) {
                $st.innerHTML = `<button type="button" class="lang-pill ${showZh ? 'is-zh' : ''}" data-lang-toggle>${showZh ? '中文导读 · 切英文' : 'English · 切中文'}</button>`;
                $st.querySelector('[data-lang-toggle]')?.addEventListener('click', () => { showZh = !showZh; drawAbs(); });
              } else {
                $st.textContent = `已同步 ${meta.sourceTag || 'OpenAlex'}`;
                $st.classList.add('ok');
              }
            }
          };
          drawAbs();

          if (!hasChinese(meta.abstract)) {
            const [tAbs, tTldr] = await Promise.all([
              translateEnToZh(meta.abstract),
              meta.tldr && !hasChinese(meta.tldr) ? translateEnToZh(meta.tldr) : Promise.resolve('')
            ]);
            if (seq !== detailSeq) return;
            zhAbs = tAbs; zhTldr = tTldr;
            drawAbs();
          }
        } else {
          if ($st) $st.textContent = '中文脉络导读';
          const fallbackCtx = cleanSummary(node.summary);
          const venueHint = meta.venue ? `发表于学术期刊《${meta.venue}》` : '';
          const topicHint = topic ? `隶属于「${topic}」研究星团` : '';
          const citeHint = node.citedBy ? `已被后续学术研究引用 ${fmtN(node.citedBy)} 次` : '收录于开放学术 DOI 索引';
          const readableNote = [venueHint, topicHint, citeHint].filter(Boolean).join('，') + '。该文献原文暂未向开放索引公开全文摘要，可结合上方中文参考译名与下方研究标签快速把握主题，或点击「原文 / 来源」阅读出版商页面。';
          $abs.innerHTML = `<p class="prose">${escapeHtml(readableNote)}</p>${fallbackCtx ? `<p class="prose dim" style="margin-top:8px;font-size:12px">${escapeHtml(fallbackCtx)}</p>` : ''}`;
        }

        if ($venue && (meta.venue || tagsRaw.length)) {
          const drawVenue = (tagLabels) => {
            if (!$venue.isConnected) return;
            $venue.innerHTML = `
              ${meta.venue ? `<p class="prose dim" style="margin-top:12px">出处刊物：<span style="color:var(--text)">${escapeHtml(meta.venue)}</span></p>` : ''}
              ${tagLabels.length ? `<div class="tags" style="margin-top:10px">${tagLabels.map(k => `<span class="tag">${escapeHtml(k)}</span>`).join('')}</div>` : ''}`;
          };
          drawVenue(tagsRaw);
          if (tagsRaw.length && tagsRaw.some(t => !hasChinese(t))) {
            const joined = await translateEnToZh(tagsRaw.join(' | '));
            if (seq === detailSeq && joined) {
              const parts = joined.split(/[|｜]/).map(s => s.trim()).filter(Boolean);
              if (parts.length) drawVenue(parts);
            }
          }
        }
        const pdf = safeUrl(meta.oaUrl);
        if (pdf && $links) $links.insertAdjacentHTML('beforeend', `<a href="${escapeHtml(pdf)}" target="_blank" rel="noopener noreferrer">${ICON.file}开放获取 PDF</a>`);
      });
    } else if (kind !== 'domain' || node.imageUrl) {
      fetchEncyclopediaSpecimen(node).then(sp => {
        if (seq !== detailSeq || !sp) return;
        const $spec = el.querySelector('[data-specimen]');
        const $links = el.querySelector('[data-links]');
        const $abs = el.querySelector('[data-abs]');
        if (!$spec || !$spec.isConnected) return;
        if (!guide && sp.extract && sp.extract.length > (cleanSummary(node.summary).length + 30) && $abs && $abs.isConnected) {
          $abs.innerHTML = `<p class="prose">${escapeHtml(sp.extract)}</p>`;
        }
        const addWikiLink = () => {
          if (sp.wikiUrl && $links && $links.isConnected && !src && !$links.querySelector('[data-wiki-link]')) {
            $links.insertAdjacentHTML('beforeend', `<a data-wiki-link href="${escapeHtml(sp.wikiUrl)}" target="_blank" rel="noopener noreferrer">${ICON.external}维基百科参考</a>`);
          }
        };
        if (sp.thumb) {
          $spec.innerHTML = `
            <figure class="specimen">
              <img src="${escapeHtml(sp.thumb)}" alt="${escapeHtml(node.name)}" loading="lazy" />
              <figcaption>
                <span>${escapeHtml(sp.caption || km.label + ' · 开源图鉴')}</span>
                ${sp.wikiUrl ? `<a href="${escapeHtml(sp.wikiUrl)}" target="_blank" rel="noopener noreferrer">维基词条 ↗</a>` : ''}
              </figcaption>
            </figure>`;
          $spec.querySelector('img')?.addEventListener('error', () => { $spec.innerHTML = ''; addWikiLink(); });
        } else {
          addWikiLink();
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Hover card
  // ---------------------------------------------------------------------------
  class HoverCard {
    constructor() {
      this.el = document.createElement('div');
      this.el.className = 'hovercard';
      this.el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(this.el);
      this.key = null;
    }
    show(key, data, anchor) {
      if (this.key !== key) {
        this.key = key;
        const color = grade(data.color || '#8a8f98');
        this.el.innerHTML = `
          <div class="eyebrow"><span class="dot" style="background:${color};color:${color}"></span>${escapeHtml(data.eyebrow || '')}</div>
          <div class="hc-title">${escapeHtml(data.title)}</div>
          ${data.en && data.en !== data.title ? `<div class="hc-en">${escapeHtml(data.en)}</div>` : ''}
          ${data.facts?.length ? `<div class="hc-facts">${data.facts.map(f => `<span>${escapeHtml(f)}</span>`).join('')}</div>` : ''}
          ${data.summary ? `<div class="hc-sum">${escapeHtml(data.summary)}</div>` : ''}
          ${data.hint ? `<div class="hc-hint"><span>${escapeHtml(data.hintLeft || '')}</span><span class="go">${escapeHtml(data.hint)}</span></div>` : ''}`;
      }
      const w = 280, h = this.el.offsetHeight || 140;
      let x = anchor.x + anchor.r + 16, y = anchor.y - 24;
      if (x + w > window.innerWidth - 12) x = anchor.x - anchor.r - 16 - w;
      y = Math.max(12, Math.min(window.innerHeight - h - 12, y));
      this.el.style.left = Math.max(12, x) + 'px';
      this.el.style.top = y + 'px';
      this.el.classList.add('is-on');
    }
    hide() { this.key = null; this.el.classList.remove('is-on'); }
  }

  // ---------------------------------------------------------------------------
  // Help popover (gestures & keyboard shortcuts)
  // ---------------------------------------------------------------------------
  class HelpPopover {
    constructor(anchorBtn, rows) {
      this.anchor = anchorBtn;
      this.el = document.createElement('div');
      this.el.className = 'help-popover glass';
      this.el.setAttribute('role', 'dialog');
      this.el.setAttribute('aria-label', '交互与快捷键');
      this.el.hidden = true;
      this.el.innerHTML = `
        <div class="help-h"><span>交互指南与快捷键</span><button type="button" class="icon-btn" aria-label="关闭">${ICON.close}</button></div>
        <dl class="help-rows">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}</dl>`;
      document.body.appendChild(this.el);
      this.el.querySelector('.icon-btn').addEventListener('click', () => this.close());
      anchorBtn.addEventListener('click', e => { e.stopPropagation(); this.toggle(); });
      document.addEventListener('pointerdown', e => {
        if (!this.el.hidden && !this.el.contains(e.target) && !this.anchor.contains(e.target)) this.close();
      });
      window.addEventListener('keydown', e => {
        const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
        if (!typing && e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); this.toggle(); }
        else if (!this.el.hidden && e.key === 'Escape') { this.close(); e.stopImmediatePropagation(); }
      });
    }
    toggle() { this.el.hidden ? this.open() : this.close(); }
    open() { this.el.hidden = false; this.anchor.setAttribute('aria-pressed', 'true'); }
    close() { this.el.hidden = true; this.anchor.setAttribute('aria-pressed', 'false'); }
  }

  // ---------------------------------------------------------------------------
  // Guided Civilization Trails (Picker Modal + Floating Tour HUD)
  // ---------------------------------------------------------------------------
  class TrailGuide {
    constructor(opts = {}) {
      this.opts = opts;
      this.trails = [];
      this.activeTrail = null;
      this.stepIdx = 0;

      // Picker modal
      this.wrap = document.createElement('div');
      this.wrap.className = 'trail-wrap';
      this.wrap.innerHTML = `
        <div class="trail-modal" role="dialog" aria-modal="true" aria-label="文明漫游航线">
          <div class="trail-head">
            <div>
              <div class="eyebrow"><span class="dot" style="background:var(--accent);color:var(--accent)"></span>GUIDED CIVILIZATION TRAILS</div>
              <h2>人类文明漫游航线</h2>
              <p>精选 8 条横跨十二大知识星系的主题叙事路线，每一站都是可读、可懂、彼此呼应的文明坐标。</p>
            </div>
            <button type="button" class="icon-btn" data-close aria-label="关闭">${ICON.close}</button>
          </div>
          <div class="trail-grid thin-scroll" data-grid></div>
        </div>`;
      document.body.appendChild(this.wrap);
      this.$grid = this.wrap.querySelector('[data-grid]');
      this.wrap.addEventListener('pointerdown', e => { if (e.target === this.wrap) this.closePicker(); });
      this.wrap.querySelector('[data-close]').addEventListener('click', () => this.closePicker());

      // Floating tour bar
      this.bar = document.createElement('section');
      this.bar.className = 'trail-bar glass';
      this.bar.setAttribute('aria-label', '文明漫游导览条');
      this.bar.hidden = true;
      document.body.appendChild(this.bar);

      window.addEventListener('keydown', e => {
        if (this.isPickerOpen && e.key === 'Escape') {
          this.closePicker(); e.preventDefault(); e.stopImmediatePropagation(); return;
        }
        const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
        if (!this.activeTrail || typing || this.isPickerOpen) return;
        if (e.key === 'Escape' && !document.body.classList.contains('sheet-open')) {
          this.stop(); e.preventDefault(); e.stopImmediatePropagation();
        }
      });
    }
    get isPickerOpen() { return this.wrap.classList.contains('is-open'); }
    get isActive() { return !!this.activeTrail; }
    setTrails(list) {
      this.trails = Array.isArray(list) ? list : [];
      this.renderGrid();
    }
    openPicker() {
      this.renderGrid();
      this.wrap.classList.add('is-open');
    }
    closePicker() {
      this.wrap.classList.remove('is-open');
    }
    renderGrid() {
      if (!this.trails.length) {
        this.$grid.innerHTML = `<div class="empty">正在载入文明漫游航线…</div>`;
        return;
      }
      this.$grid.innerHTML = this.trails.map((t, ti) => {
        const isAct = this.activeTrail?.id === t.id;
        const c = grade(t.color || '#dde6f4');
        // Generate an artistic miniature curved star-route preview SVG unique to each trail
        const n = Math.max(4, t.stops?.length || 7);
        const pts = [];
        for (let i = 0; i < n; i++) {
          const x = 8 + (i / (n - 1)) * 68;
          const wave = Math.sin(i * 1.15 + ti * 1.3) * 14 + Math.cos(i * 0.7 - ti) * 5;
          const y = Math.max(9, Math.min(43, 26 + wave));
          pts.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
        }
        let dPath = `M ${pts[0][0]} ${pts[0][1]}`;
        for (let i = 0; i < pts.length - 1; i++) {
          const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
          const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - ((i % 2 === 0 ? 1 : -1) * 4);
          dPath += ` Q ${mx} ${my} ${x1} ${y1}`;
        }
        const miniSvg = `<svg class="trail-mini-svg" viewBox="0 0 84 52" aria-hidden="true">
          <path d="${dPath}" fill="none" stroke="${c}" stroke-opacity="0.28" stroke-width="4" stroke-linecap="round"/>
          <path d="${dPath}" fill="none" stroke="#eef4ff" stroke-opacity="0.82" stroke-width="1.15" stroke-dasharray="2.5 2"/>
          ${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === 0 || i === pts.length - 1 ? 2.6 : 1.7}" fill="${i === pts.length - 1 ? '#ffffff' : c}"/>`).join('')}
        </svg>`;
        return `
          <button type="button" class="trail-card ${isAct ? 'is-active' : ''}" data-trail="${escapeHtml(t.id)}" style="--tc:${c}">
            <div class="tc-meta"><span class="tc-tag">${escapeHtml(t.tag || '文明主题')}</span><span>${t.stops?.length || 0} 站 · ${escapeHtml(t.duration || '10 分钟')}</span></div>
            <div class="trail-card-top">
              <div>
                <div class="tc-title">${escapeHtml(t.title)}</div>
              </div>
              ${miniSvg}
            </div>
            <div class="tc-sub">${escapeHtml(t.subtitle || '')}</div>
            <div class="tc-foot"><span>${escapeHtml((t.stops || []).map(s => s.label).filter(Boolean).slice(0, 3).join(' → '))}…</span><span class="tc-go">${isAct ? '继续漫游 →' : '启程 →'}</span></div>
          </button>`;
      }).join('');
      this.$grid.querySelectorAll('[data-trail]').forEach(btn => {
        btn.addEventListener('click', () => {
          const tr = this.trails.find(x => x.id === btn.dataset.trail);
          if (tr) { this.closePicker(); this.start(tr, this.activeTrail?.id === tr.id ? this.stepIdx : 0); }
        });
      });
    }
    start(trail, idx = 0) {
      if (!trail?.stops?.length) return;
      this.activeTrail = trail;
      this.go(idx);
    }
    go(idx) {
      if (!this.activeTrail?.stops?.length) return;
      const total = this.activeTrail.stops.length;
      this.stepIdx = Math.max(0, Math.min(total - 1, idx));
      const stop = this.activeTrail.stops[this.stepIdx];
      this.renderBar();
      this.bar.hidden = false;
      document.body.classList.add('trail-active');
      this.opts.onVisit?.(stop, this.activeTrail, this.stepIdx);
    }
    stop() {
      this.activeTrail = null;
      this.bar.hidden = true;
      document.body.classList.remove('trail-active');
      this.opts.onExit?.();
    }
    renderBar() {
      const tr = this.activeTrail;
      if (!tr) return;
      const total = tr.stops.length;
      const stop = tr.stops[this.stepIdx];
      const c = grade(tr.color || '#f2b544');
      const isLast = this.stepIdx >= total - 1;
      this.bar.innerHTML = `
        <div class="trail-bar-top">
          <div class="trail-bar-id">
            <span class="dot" style="background:${c};color:${c}"></span>
            <span class="tb-title">${escapeHtml(tr.title)}</span>
            <span class="tb-step">${this.stepIdx + 1} / ${total}</span>
          </div>
          <div class="trail-bar-btns">
            <button type="button" class="mini-btn" data-all>${ICON.compass}全部航线</button>
            <button type="button" class="icon-btn" style="width:24px;height:24px" data-exit aria-label="退出漫游">${ICON.close}</button>
          </div>
        </div>
        <div class="trail-bar-note">${stop.label ? `<strong>${escapeHtml(stop.label)}</strong> · ` : ''}${escapeHtml(stop.note || '')}</div>
        <div class="trail-bar-bot">
          <div class="trail-dots" role="tablist" aria-label="航线站点">
            ${tr.stops.map((s, i) => `<button type="button" class="${i === this.stepIdx ? 'is-cur' : (i < this.stepIdx ? 'is-past' : '')}" data-dot="${i}" title="${escapeHtml(s.label || `第 ${i + 1} 站`)}"></button>`).join('')}
          </div>
          <div class="trail-bar-btns">
            <button type="button" class="mini-btn" data-prev ${this.stepIdx === 0 ? 'disabled' : ''}>${ICON.chevL}上一站</button>
            <button type="button" class="mini-btn is-next" data-next>${isLast ? '换一条航线' : '下一站'}${isLast ? '' : ICON.chevR}</button>
          </div>
        </div>`;
      this.bar.querySelector('[data-all]').addEventListener('click', () => this.openPicker());
      this.bar.querySelector('[data-exit]').addEventListener('click', () => this.stop());
      this.bar.querySelector('[data-prev]').addEventListener('click', () => this.go(this.stepIdx - 1));
      this.bar.querySelector('[data-next]').addEventListener('click', () => {
        if (isLast) this.openPicker();
        else this.go(this.stepIdx + 1);
      });
      this.bar.querySelectorAll('[data-dot]').forEach(d => d.addEventListener('click', () => this.go(Number(d.dataset.dot))));
    }
  }

  // ---------------------------------------------------------------------------
  // Civilization Constellations (Sky-Chart Picker Modal + Constellation HUD Bar)
  // ---------------------------------------------------------------------------
  class ConstellationGuide {
    constructor(opts = {}) {
      this.opts = opts;
      this.list = [];
      this.active = null;
      this.activeStarId = null;
      this.showAllSky = false;

      this.wrap = document.createElement('div');
      this.wrap.className = 'trail-wrap';
      this.wrap.innerHTML = `
        <div class="trail-modal" role="dialog" aria-modal="true" aria-label="人类文明星座图谱">
          <div class="trail-head">
            <div>
              <div class="eyebrow"><span class="dot" style="background:var(--accent-bright);color:var(--accent-bright)"></span>CIVILIZATION CONSTELLATIONS</div>
              <h2>人类文明八大星座</h2>
              <p>如同古人将夜空亮星连成猎户座与北斗七星，我们将跨星系的文明巨星织成 8 座星图，点击任意星座即可点亮或逐星漫读。</p>
            </div>
            <div class="trail-head-right">
              ${opts.supportAllSky ? `<button type="button" class="chip-btn is-accent-outline" data-all-sky>${ICON.constellation}<span>点亮全天星图</span></button>` : ''}
              <button type="button" class="icon-btn" data-close aria-label="关闭">${ICON.close}</button>
            </div>
          </div>
          <div class="trail-grid thin-scroll" data-grid></div>
        </div>`;
      document.body.appendChild(this.wrap);
      this.$grid = this.wrap.querySelector('[data-grid]');
      this.$allSkyBtn = this.wrap.querySelector('[data-all-sky]');
      this.wrap.addEventListener('pointerdown', e => { if (e.target === this.wrap) this.closePicker(); });
      this.wrap.querySelector('[data-close]').addEventListener('click', () => this.closePicker());
      this.$allSkyBtn?.addEventListener('click', () => {
        this.showAllSky = !this.showAllSky;
        if (this.showAllSky) { this.active = null; this.bar.hidden = true; document.body.classList.remove('trail-active'); }
        this.syncAllSkyBtn();
        this.opts.onToggleAllSky?.(this.showAllSky);
        this.closePicker();
      });

      this.bar = document.createElement('section');
      this.bar.className = 'trail-bar glass';
      this.bar.setAttribute('aria-label', '文明星座导览条');
      this.bar.hidden = true;
      document.body.appendChild(this.bar);

      window.addEventListener('keydown', e => {
        if (this.isPickerOpen && e.key === 'Escape') {
          this.closePicker(); e.preventDefault(); e.stopImmediatePropagation(); return;
        }
        const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
        if (!this.active || typing || this.isPickerOpen) return;
        if (e.key === 'Escape' && !document.body.classList.contains('sheet-open')) {
          this.clear(); e.preventDefault(); e.stopImmediatePropagation();
        }
      });
    }
    get isPickerOpen() { return this.wrap.classList.contains('is-open'); }
    get isActive() { return !!this.active; }
    setList(arr) { this.list = Array.isArray(arr) ? arr : []; this.renderGrid(); }
    syncAllSkyBtn() {
      if (!this.$allSkyBtn) return;
      this.$allSkyBtn.classList.toggle('is-lit', this.showAllSky);
      const sp = this.$allSkyBtn.querySelector('span');
      if (sp) sp.textContent = this.showAllSky ? '关闭全天星图' : '点亮全天星图';
    }
    openPicker() { this.syncAllSkyBtn(); this.renderGrid(); this.wrap.classList.add('is-open'); }
    closePicker() { this.wrap.classList.remove('is-open'); }
    buildSvg(co) {
      const c = grade(co.color || '#dde6f4');
      const lines = (co.edges || []).map(([a, b]) => {
        const sa = co.stars?.[a], sb = co.stars?.[b];
        if (!sa || !sb) return '';
        return `<line x1="${sa.x}" y1="${sa.y}" x2="${sb.x}" y2="${sb.y}" stroke="${c}" stroke-opacity="0.65" stroke-width="1.25"/>`;
      }).join('');
      const glow = (co.edges || []).map(([a, b]) => {
        const sa = co.stars?.[a], sb = co.stars?.[b];
        if (!sa || !sb) return '';
        return `<line x1="${sa.x}" y1="${sa.y}" x2="${sb.x}" y2="${sb.y}" stroke="${c}" stroke-opacity="0.18" stroke-width="4.2"/>`;
      }).join('');
      const dots = (co.stars || []).map((s, i) => `
        <circle cx="${s.x}" cy="${s.y}" r="${i === 0 || i === co.stars.length - 1 ? 4.8 : 3.4}" fill="${c}" fill-opacity="0.22"/>
        <circle cx="${s.x}" cy="${s.y}" r="${i === 0 || i === co.stars.length - 1 ? 2.2 : 1.6}" fill="#f7faff"/>
      `).join('');
      return `<svg class="const-svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${glow}${lines}${dots}</svg>`;
    }
    renderGrid() {
      if (!this.list.length) {
        this.$grid.innerHTML = `<div class="empty">正在载入文明星座图谱…</div>`;
        return;
      }
      this.$grid.innerHTML = this.list.map(co => {
        const c = grade(co.color || '#dde6f4');
        const isAct = this.active?.id === co.id;
        return `
          <button type="button" class="trail-card ${isAct ? 'is-active' : ''}" data-const="${escapeHtml(co.id)}" style="--tc:${c}">
            <div class="const-card-top">
              <div>
                <div class="const-latin">${escapeHtml(co.latin || '')}</div>
                <div class="tc-title" style="margin-top:3px">${escapeHtml(co.name)} · <span style="font-weight:400;font-size:12.5px;color:var(--text-2)">${escapeHtml(co.subtitle || '')}</span></div>
                <div class="tc-sub" style="margin-top:5px">${escapeHtml(co.lore || '')}</div>
              </div>
              ${this.buildSvg(co)}
            </div>
            <div class="tc-foot">
              <span>${escapeHtml((co.stars || []).map(s => s.label).slice(0, 4).join(' · '))}</span>
              <span class="tc-go">${isAct ? '已点亮 ✦' : '点亮星座 →'}</span>
            </div>
          </button>`;
      }).join('');
      this.$grid.querySelectorAll('[data-const]').forEach(btn => {
        btn.addEventListener('click', () => {
          const co = this.list.find(x => x.id === btn.dataset.const);
          if (co) { this.closePicker(); this.select(co); }
        });
      });
    }
    select(co) {
      if (!co) return;
      this.active = co;
      this.activeStarId = null;
      this.renderBar();
      this.bar.hidden = false;
      document.body.classList.add('trail-active');
      this.opts.onSelect?.(co);
    }
    clear() {
      this.active = null;
      this.activeStarId = null;
      this.bar.hidden = true;
      document.body.classList.remove('trail-active');
      this.opts.onClear?.();
    }
    renderBar() {
      const co = this.active;
      if (!co) return;
      const c = grade(co.color || '#dde6f4');
      this.bar.innerHTML = `
        <div class="trail-bar-top">
          <div class="trail-bar-id">
            <span class="dot" style="background:${c};color:${c}"></span>
            <span class="tb-title">${escapeHtml(co.name)} · ${escapeHtml(co.subtitle || '')}</span>
            <span class="tb-step">${escapeHtml(co.latin || '')}</span>
          </div>
          <div class="trail-bar-btns">
            <button type="button" class="mini-btn" data-all>${ICON.constellation}全部星座</button>
            <button type="button" class="icon-btn" style="width:24px;height:24px" data-exit aria-label="熄灭星座">${ICON.close}</button>
          </div>
        </div>
        <div class="trail-bar-note">${escapeHtml(co.lore || '')}</div>
        <div class="const-stars-row" style="--tc:${c}">
          ${(co.stars || []).map(s => `<button type="button" class="const-star-pill ${this.activeStarId === s.id ? 'is-cur' : ''}" data-sid="${escapeHtml(s.id)}"><i></i>${escapeHtml(s.label)}</button>`).join('')}
        </div>`;
      this.bar.querySelector('[data-all]').addEventListener('click', () => this.openPicker());
      this.bar.querySelector('[data-exit]').addEventListener('click', () => this.clear());
      this.bar.querySelectorAll('[data-sid]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.activeStarId = btn.dataset.sid;
          this.renderBar();
          this.opts.onPickStar?.(btn.dataset.sid, co);
        });
      });
    }
  }

  function pickRandomCurated(list, visitedSet) {
    if (!Array.isArray(list) || !list.length) return null;
    let pool = list.filter(x => !visitedSet.has(x.id));
    if (!pool.length) { visitedSet.clear(); pool = list; }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) visitedSet.add(pick.id);
    return pick;
  }

  // ---------------------------------------------------------------------------
  // Poetry Cloud Opening Curtain (诗云序幕)
  // ---------------------------------------------------------------------------
  class PoetryCloudIntro {
    constructor(opts = {}) {
      this.opts = opts;
      this.el = null;
      this.raf = 0;
      this.keyHandler = null;
    }
    shouldShowOnBoot() {
      const qs = new URLSearchParams(location.search);
      if (qs.get('intro') === '1') return true;
      if (qs.get('intro') === '0' || qs.get('focus') || qs.get('trail') || qs.get('constellation')) return false;
      try { return !sessionStorage.getItem('hk3d_intro_seen_v41'); } catch { return true; }
    }
    open(stats = {}) {
      if (this.el) return;
      const total = fmtN(stats.totalNodes || 1169600);
      const curated = fmtN(stats.curatedCount || 258);
      const trails = stats.trailCount || 8;
      const consts = stats.constellationCount || 8;

      const wrap = document.createElement('div');
      wrap.className = 'intro-curtain';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.setAttribute('aria-label', '诗云序幕');
      wrap.innerHTML = `
        <canvas class="intro-canvas" aria-hidden="true"></canvas>
        <div class="intro-vignette" aria-hidden="true"></div>
        <div class="intro-card">
          <div class="intro-eyebrow"><span class="dot"></span>PROLOGUE · THE POETRY CLOUD</div>
          <blockquote class="intro-quote">
            <span class="q-line">「我用太阳系的全部物质，造出了这片<em>诗云</em>——</span>
            <span class="q-line">它穷尽一切汉字组合，也必然包含超越李白的伟大诗篇。</span>
            <span class="q-line">可我终究输了：我能穷举宇宙间所有真理与诗行，</span>
            <span class="q-line">却无法从无尽星尘里，挑出真正点亮灵魂的那一颗。」</span>
          </blockquote>
          <div class="intro-cite">致敬 · 刘慈欣《诗云》</div>
          <p class="intro-bridge">
            在这座封存了 <b>${total}</b> 颗知识星辰的宇宙之中，<br />
            我们为你点亮了 <b>${curated}</b> 篇精编中文百科、<b>${consts}</b> 座文明星座与 <b>${trails}</b> 条漫游航线。
          </p>
          <div class="intro-actions">
            <button type="button" class="intro-btn-main" data-enter>${ICON.enter}踏入知识星海</button>
            <button type="button" class="intro-btn-sub" data-start-trail>${ICON.compass}启程《星空之眼》漫游</button>
          </div>
          <div class="intro-hint">按 Enter 步入星海 · Esc 略过序幕</div>
        </div>`;
      document.body.appendChild(wrap);
      document.body.classList.add('intro-open');
      this.el = wrap;

      this.startStarSpiral(wrap.querySelector('.intro-canvas'));
      wrap.querySelector('[data-enter]').addEventListener('click', () => this.dismiss(false));
      wrap.querySelector('[data-start-trail]').addEventListener('click', () => this.dismiss(true));
      this.keyHandler = e => {
        if (!this.el) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); this.dismiss(false); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.dismiss(false); }
      };
      window.addEventListener('keydown', this.keyHandler, true);
    }
    startStarSpiral(canvas) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const N = 260;
      let seed = 42197;
      const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      const stars = Array.from({ length: N }, (_, i) => {
        const frac = rand();
        const arm = i % 2;
        const rNorm = 0.06 + Math.pow(frac, 0.68) * 0.96;
        const spread = (rand() - 0.5) * (0.55 + rNorm * 1.15);
        const baseAng = arm * Math.PI + rNorm * 3.8 + spread;
        return {
          rNorm, baseAng,
          speed: 0.024 / (0.4 + rNorm),
          size: 0.5 + Math.pow(rand(), 2.2) * 1.9,
          alpha: 0.12 + (1 - rNorm * 0.45) * 0.52 * rand(),
          phase: rand() * Math.PI * 2,
          tint: i % 8 === 0 ? '#9ec5ff' : (i % 13 === 0 ? '#d2beff' : '#eef4ff')
        };
      });
      const draw = now => {
        if (!this.el) return;
        const cw = canvas.clientWidth || window.innerWidth;
        const ch = canvas.clientHeight || window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
        if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cw, ch);

        const cx = cw * 0.5, cy = ch * 0.47;
        const rx = Math.min(cw, ch) * 0.62;
        const ry = rx * 0.48;
        const t = now * 0.001;

        // Delicate celestial rings
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.18);
        [0.42, 0.70, 0.96].forEach((sc, idx) => {
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * sc, ry * sc, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(221, 232, 248, ${0.055 - idx * 0.012})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        });
        // Drifting Poetry Cloud star-dust
        for (let i = 0; i < N; i++) {
          const s = stars[i];
          const ang = s.baseAng + t * s.speed;
          const x = Math.cos(ang) * rx * s.rNorm;
          const y = Math.sin(ang) * ry * s.rNorm;
          const tw = 0.68 + 0.32 * Math.sin(t * 1.6 + s.phase);
          ctx.fillStyle = rgba(s.tint, s.alpha * tw);
          ctx.beginPath();
          ctx.arc(x, y, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        this.raf = requestAnimationFrame(draw);
      };
      this.raf = requestAnimationFrame(draw);
    }
    dismiss(launchTrail = false) {
      if (!this.el) return;
      try { sessionStorage.setItem('hk3d_intro_seen_v41', '1'); } catch {}
      const node = this.el;
      this.el = null;
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
      if (this.keyHandler) { window.removeEventListener('keydown', this.keyHandler, true); this.keyHandler = null; }
      node.classList.add('is-leaving');
      document.body.classList.remove('intro-open');
      setTimeout(() => node.remove(), 880);
      if (launchTrail) this.opts.onStartTrail?.();
      else this.opts.onEnter?.();
    }
  }

  window.Atlas = {
    ICON, BRAND_MARK, escapeHtml, highlight, fmtN, compactN, formatYear, formatYearShort, yearRange,
    hexToRgb, rgba, mix, grade, STATUS, KIND_META, inferKind, ANCHORS, sliderToYear, yearToSlider, eraOf,
    Timeline, Palette, HoverCard, HelpPopover, TrailGuide, ConstellationGuide, PoetryCloudIntro, pickRandomCurated,
    renderDetail, cancelDetail, fetchPaperMeta, fetchEncyclopediaSpecimen, cleanSummary, summaryTopic
  };
})();
