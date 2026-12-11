/* =============================================================================
   YijingVibeStage — Shared Pure-Generative Visual Engine (Zero External Deps)
   Powers BOTH:
     1) HyperFrames v3 Artcore x Zaagkick -> Slow-Tempo Vibe-Knowledge Film
     2) Live Interactive 3rd Mode ("6维星环") inside D:\human-knowledge-3d\yijing\
   100% Deterministic & Frame-Seekable (zero Date.now / performance.now / Math.random)
   ============================================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.YijingVibeStage = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Deterministic seeded PRNG for glitch slices & starfield particles
  function seeded(idx) {
    let x = ((idx + 1) * 1664525 + 1013904223) >>> 0;
    x ^= x >>> 15;
    x = Math.imul(x, 2246822519) >>> 0;
    return (x >>> 0) / 4294967296;
  }

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function sstep(a, b, x) {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Precompute 6-Cube Petrie Basis + 64 Vertices + 192 Edges
  const BASIS = [0, 1, 2, 3, 4, 5].map(k => [
    Math.cos(k * Math.PI / 6 - Math.PI / 12),
    Math.sin(k * Math.PI / 6 - Math.PI / 12)
  ]);

  const VERTS = [];
  for (let v = 0; v < 64; v++) {
    const bits = [(v >> 5) & 1, (v >> 4) & 1, (v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1];
    const weight = bits[0] + bits[1] + bits[2] + bits[3] + bits[4] + bits[5];
    const ang = Math.PI * 0.5 + (v / 64) * Math.PI * 2;
    let px = 0, py = 0;
    for (let b = 0; b < 6; b++) {
      const s = bits[b] ? 1 : -1;
      px += BASIS[b][0] * s;
      py += BASIS[b][1] * s;
    }
    VERTS.push({
      v,
      bits,
      bin: bits.join(''),
      weight,
      ringX: Math.cos(ang),
      ringY: Math.sin(ang),
      cubeX: px / 3.85,
      cubeY: py / 3.85
    });
  }

  const EDGES = [];
  for (let v = 0; v < 64; v++) {
    for (let b = 0; b < 6; b++) {
      const nb = v ^ (1 << (5 - b));
      if (nb > v) EDGES.push([v, nb, b]);
    }
  }

  // Precompute 1,200 cosmic binary particles (for spiral nebula explosion)
  const STARS = Array.from({ length: 1200 }, (_, i) => {
    const arm = i % 5;
    const dist = Math.pow(seeded(i * 3 + 1), 0.72);
    const angle = arm * ((Math.PI * 2) / 5) + dist * 4.4 + (seeded(i * 3 + 2) - 0.5) * 0.9;
    return {
      dist,
      angle,
      size: 1.0 + seeded(i * 5 + 3) * 2.8,
      bit: i & 1,
      z: seeded(i * 7 + 4),
      hue: seeded(i * 11 + 5)
    };
  });

  // Architectural background drafting grid + micro crosshairs
  function drawDraftingGrid(ctx, W, H, kick, alpha = 0.08) {
    ctx.fillStyle = '#050506';
    ctx.fillRect(0, 0, W, H);
    const step = Math.round(Math.min(W, H) / 10);
    ctx.strokeStyle = `rgba(230, 186, 83, ${(alpha + kick * 0.05).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < W; x += step) {
      ctx.moveTo(x, 0); ctx.lineTo(x, H);
    }
    for (let y = step; y < H; y += step) {
      ctx.moveTo(0, y); ctx.lineTo(W, y);
    }
    ctx.stroke();

    // Subtle glitch horizontal slice on strong kicks
    if (kick > 0.55) {
      const gy = H * (0.18 + ((Math.floor(kick * 100) * 37) % 64) / 100);
      ctx.fillStyle = `rgba(255, 244, 204, ${(kick * 0.12).toFixed(3)})`;
      ctx.fillRect(0, gy, W, 2 + kick * 4);
    }
  }

  // ===========================================================================
  // ENGINE 1: FRACTAL GENESIS (1 -> 2 -> 4 -> 8 -> 64 Sculptural Binary Tree)
  // t in [0, 1] drives progressive binary splitting from 1 primordial gold bar -> 64 cells
  // ===========================================================================
  function drawFractalGenesis(ctx, W, H, t, kick = 0) {
    drawDraftingGrid(ctx, W, H, kick, 0.06);
    const cx = W * 0.5, cy = H * 0.48;
    const levels = 6; // 2^1 .. 2^6 = 64
    const activeDepth = clamp(t * 6.4, 0.1, 6.0);
    const maxR = Math.min(W, H) * 0.41 * (1 + kick * 0.04);

    // Central molten aura
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, maxR * 1.25);
    aura.addColorStop(0, `rgba(230, 186, 83, ${(0.18 + kick * 0.16).toFixed(3)})`);
    aura.addColorStop(0.55, 'rgba(44, 65, 102, 0.10)');
    aura.addColorStop(1, 'rgba(5, 5, 6, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, H);

    // Draw concentric binary division rings (1 -> 2 -> 4 -> 8 -> 16 -> 32 -> 64)
    for (let d = 1; d <= levels; d++) {
      const prog = clamp(activeDepth - (d - 1), 0, 1);
      if (prog <= 0) continue;
      const count = 1 << d;
      const rIn = (maxR / levels) * (d - 0.85) * prog;
      const rOut = (maxR / levels) * (d - 0.12) * prog;
      const gap = d <= 3 ? 0.035 : 0.014;
      const rot = (d % 2 === 0 ? 1 : -1) * t * 0.35;

      for (let i = 0; i < count; i++) {
        const isYang = (i & 1) === 1;
        const a0 = rot + (i / count) * Math.PI * 2 + gap;
        const a1 = rot + ((i + 1) / count) * Math.PI * 2 - gap;
        ctx.beginPath();
        ctx.arc(cx, cy, rOut, a0, a1);
        ctx.arc(cx, cy, Math.max(4, rIn), a1, a0, true);
        ctx.closePath();

        if (isYang) {
          ctx.fillStyle = `rgba(230, 186, 83, ${(0.22 + (d / levels) * 0.52 + kick * 0.18).toFixed(3)})`;
          ctx.strokeStyle = `rgba(255, 244, 204, ${(0.45 + kick * 0.35).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(34, 52, 86, ${(0.35 + (d / levels) * 0.42).toFixed(3)})`;
          ctx.strokeStyle = `rgba(143, 176, 227, ${(0.38 + kick * 0.25).toFixed(3)})`;
        }
        ctx.lineWidth = d === 6 ? 1.0 : 1.4;
        ctx.fill();
        ctx.stroke();
      }
    }

    // Center primordial Yang/Yin core diamond
    const coreR = 24 + kick * 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4 + t * 0.8);
    ctx.strokeStyle = '#fff4cc';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-coreR, -coreR, coreR * 2, coreR * 2);
    ctx.fillStyle = 'rgba(230, 186, 83, 0.35)';
    ctx.fillRect(-coreR * 0.55, -coreR * 0.55, coreR * 1.1, coreR * 1.1);
    ctx.restore();
  }

  // ===========================================================================
  // ENGINE 2: QUANTUM 64-HEXAGRAM BINARY ARRAY (Pure Generative 8x8 Matrix, 0..63)
  // ===========================================================================
  function drawBinaryMatrix(ctx, W, H, t, kick = 0, highlightVal = 42) {
    drawDraftingGrid(ctx, W, H, kick, 0.05);
    const gridSize = Math.min(W * 0.72, H * 0.76);
    const cell = gridSize / 8;
    const x0 = (W - gridSize) * 0.5;
    const y0 = (H - gridSize) * 0.48;
    const sweepX = x0 + clamp(t * 1.35, 0, 1.15) * gridSize;

    for (let v = 0; v < 64; v++) {
      const r = Math.floor(v / 8);
      const c = v % 8;
      const cx = x0 + c * cell;
      const cy = y0 + r * cell;
      const vt = VERTS[v];
      const lit = (cx + cell * 0.5) <= sweepX;
      const isHi = (v === highlightVal);

      const pad = 5;
      const bx = cx + pad, by = cy + pad, bw = cell - pad * 2, bh = cell - pad * 2;

      if (isHi) {
        ctx.fillStyle = `rgba(255, 156, 84, ${(0.24 + kick * 0.25).toFixed(3)})`;
        ctx.strokeStyle = '#fff4cc';
        ctx.lineWidth = 2.2;
      } else if (lit) {
        ctx.fillStyle = 'rgba(230, 186, 83, 0.08)';
        ctx.strokeStyle = 'rgba(230, 186, 83, 0.34)';
        ctx.lineWidth = 1;
      } else {
        ctx.fillStyle = 'rgba(18, 22, 32, 0.45)';
        ctx.strokeStyle = 'rgba(143, 176, 227, 0.14)';
        ctx.lineWidth = 1;
      }
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      // Draw crisp 6-bar micro-hexagram inside cell
      const barW = bw * 0.62;
      const barX = bx + (bw - barW) * 0.5;
      const barH = Math.max(2.5, bh * 0.065);
      const barGap = bh * 0.105;
      const topY = by + bh * 0.26;
      for (let yi = 5; yi >= 0; yi--) {
        const y = topY + (5 - yi) * barGap;
        if (vt.bits[yi]) {
          ctx.fillStyle = isHi ? '#fff4cc' : (lit ? '#e6ba53' : 'rgba(230,186,83,0.35)');
          ctx.fillRect(barX, y, barW, barH);
        } else {
          const sw = (barW - 7) * 0.5;
          ctx.fillStyle = isHi ? '#8fb0e3' : (lit ? '#3c5b91' : 'rgba(60,91,145,0.38)');
          ctx.fillRect(barX, y, sw, barH);
          ctx.fillRect(barX + sw + 7, y, sw, barH);
        }
      }

      // Crisp binary value stamp at top-left of cell once swept!
      if (lit || isHi) {
        ctx.font = `700 ${Math.max(10, Math.round(cell * 0.13))}px monospace`;
        ctx.fillStyle = isHi ? '#fff4cc' : 'rgba(230, 186, 83, 0.78)';
        ctx.fillText(String(v).padStart(2, '0'), bx + 6, by + Math.round(cell * 0.17));
      }
    }

    // Blazing vertical laser sweep scanning across the 64-cell matrix
    if (t > 0.02 && t < 0.88) {
      const beam = ctx.createLinearGradient(sweepX - 36, 0, sweepX + 12, 0);
      beam.addColorStop(0, 'rgba(230, 186, 83, 0)');
      beam.addColorStop(0.75, 'rgba(255, 244, 204, 0.55)');
      beam.addColorStop(1, 'rgba(255, 244, 204, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(sweepX - 36, y0 - 20, 48, gridSize + 40);
    }
  }

  // ===========================================================================
  // ENGINE 3: SCULPTURAL 3D-LIT BITWISE HEXAGRAM (Zaagkick XOR / ~x / Reverse)
  // ===========================================================================
  function drawBitwiseSculpture(ctx, W, H, t, kick = 0, bits = [1, 0, 1, 0, 1, 0], op = 'xor') {
    drawDraftingGrid(ctx, W, H, kick, 0.08);
    const cx = W * 0.5, cy = H * 0.46;
    const sc = 1 + kick * 0.085;
    const barW = Math.min(W * 0.44, 720) * sc;
    const barH = Math.min(H * 0.044, 46) * sc;
    const gapY = barH * 1.92;
    const startY = cy - (5 * gapY) * 0.5;

    // Chromatic / molten shockwave halo on Zaagkick impact
    const halo = ctx.createRadialGradient(cx, cy, 30, cx, cy, barW * 0.92);
    halo.addColorStop(0, op === 'xor'
      ? `rgba(255, 156, 84, ${(0.22 + kick * 0.28).toFixed(3)})`
      : `rgba(230, 186, 83, ${(0.20 + kick * 0.24).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(5, 5, 6, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    // Draw 6 monumental architectural bars (index 5 = top down to index 0 = bottom)
    for (let row = 0; row < 6; row++) {
      const idx = 5 - row;
      const y = startY + row * gapY + (row >= 3 ? 16 : -16);
      const isFlippedLine = (op === 'xor' && idx === 2) || (op === 'not');
      const flipProgress = isFlippedLine ? sstep(0.25, 0.72, t) : 0;
      const effectiveBit = flipProgress > 0.5 ? (bits[idx] ^ 1) : bits[idx];
      const squashY = isFlippedLine ? Math.max(0.08, Math.abs(Math.cos(flipProgress * Math.PI))) : 1;
      const hCur = barH * squashY;

      const xLeft = cx - barW * 0.5;

      // Glitch chromatic offset on heavy Zaagkick!
      const glitchX = (kick > 0.4 && isFlippedLine) ? (kick * 16 * (row % 2 ? 1 : -1)) : 0;

      if (effectiveBit === 1) {
        const g = ctx.createLinearGradient(xLeft, y, xLeft + barW, y);
        g.addColorStop(0, '#9c6812');
        g.addColorStop(0.45, '#f8dd88');
        g.addColorStop(0.56, '#fff8dc');
        g.addColorStop(1, '#c99026');
        ctx.fillStyle = g;
        if (isFlippedLine) {
          ctx.shadowColor = 'rgba(255, 168, 72, 0.9)';
          ctx.shadowBlur = 26 + kick * 18;
        }
        ctx.fillRect(xLeft + glitchX, y - hCur * 0.5, barW, hCur);
        ctx.shadowBlur = 0;
      } else {
        const splitGap = barW * 0.13;
        const segW = (barW - splitGap) * 0.5;
        const g = ctx.createLinearGradient(xLeft, y, xLeft + barW, y);
        g.addColorStop(0, '#16233a');
        g.addColorStop(0.5, '#314c7d');
        g.addColorStop(1, '#16233a');
        ctx.fillStyle = g;
        ctx.strokeStyle = isFlippedLine ? '#ff9c54' : 'rgba(143, 176, 227, 0.72)';
        ctx.lineWidth = isFlippedLine ? 2.6 : 1.8;
        ctx.fillRect(xLeft + glitchX, y - hCur * 0.5, segW, hCur);
        ctx.strokeRect(xLeft + glitchX, y - hCur * 0.5, segW, hCur);
        ctx.fillRect(xLeft + segW + splitGap + glitchX, y - hCur * 0.5, segW, hCur);
        ctx.strokeRect(xLeft + segW + splitGap + glitchX, y - hCur * 0.5, segW, hCur);
      }

      // Right-hand glowing binary digit
      ctx.font = `700 ${Math.round(barH * 0.86)}px monospace`;
      ctx.fillStyle = isFlippedLine ? '#ff9c54' : (effectiveBit ? '#fff4cc' : '#8fb0e3');
      ctx.fillText(String(effectiveBit), xLeft + barW + 32, y + barH * 0.3);
    }
  }

  // ===========================================================================
  // ENGINE 4: SHAO YONG RING <-> 6-CUBE ASTROLABE <-> 3D BINARY SPIRAL GALAXY
  // Returns projected 2D vertex array so interactive website mode can hit-test clicks!
  // ===========================================================================
  function drawHypercubeGalaxy(ctx, W, H, opts) {
    const {
      time = 0,
      kick = 0,
      morph = 1,          // 0 = Congenital Ring, 1 = 6-Cube Petrie Star
      galaxyT = 0,        // 0 = Pure 6-Cube, 1 = Expanded Spiral 0/1 Starfield Nebula
      srcVal = 42,
      dstVal = 34,
      cuoVal = 21,
      jumpProgress = 1,
      hoverVal = -1,
      showLabels = true,
      hexNameFn = null
    } = opts || {};

    drawDraftingGrid(ctx, W, H, kick, 0.05 * (1 - galaxyT * 0.7));

    const cx = W * 0.5;
    const cy = H * (showLabels ? 0.46 : 0.50);
    const radius = Math.min(W, H) * 0.355 * (1 + kick * 0.06);

    // Bass-reactive central nebula glow
    const aura = ctx.createRadialGradient(cx, cy, 20, cx, cy, radius * (1.5 + galaxyT * 0.6));
    aura.addColorStop(0, `rgba(230, 186, 83, ${(0.16 + kick * 0.18).toFixed(3)})`);
    aura.addColorStop(0.5, `rgba(48, 76, 128, ${(0.11 + galaxyT * 0.12).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(5, 5, 6, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, H);

    // Expanding Slow-Tempo Kick shockwave ring
    if (kick > 0.04) {
      ctx.strokeStyle = `rgba(255, 244, 204, ${(kick * 0.42).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * (0.96 + (1 - kick) * 0.34), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 1. Optional 1,200-particle 3D Binary Spiral Galaxy (fades & expands in as galaxyT > 0)
    if (galaxyT > 0.01) {
      const gRad = Math.max(W, H) * 0.58 * (0.35 + galaxyT * 0.75);
      const spin = time * 0.32;
      for (let i = 0; i < STARS.length; i++) {
        const st = STARS[i];
        const a = st.angle + spin * (1.2 - st.dist * 0.6);
        const r = st.dist * gRad * (1 + kick * 0.04);
        const sx = cx + Math.cos(a) * r;
        const sy = cy + Math.sin(a) * r * 0.64; // Tilted 3D galactic plane
        const al = clamp(galaxyT * (0.28 + st.z * 0.65) * (1 - st.dist * 0.35), 0, 0.95);
        ctx.fillStyle = st.bit
          ? `rgba(255, 232, 162, ${al.toFixed(3)})`
          : `rgba(143, 176, 227, ${al.toFixed(3)})`;
        const sz = st.size * (0.7 + galaxyT * 0.55);
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
    }

    // 2. 64-Vertex Congenital Ring <-> 6-Cube Astrolabe (recedes smoothly into galactic core as galaxyT -> 1)
    const cubeScale = 1 - galaxyT * 0.55;
    const cubeAlpha = 1 - galaxyT * 0.72;
    const rot = time * 0.22;
    const cosR = Math.cos(rot), sinR = Math.sin(rot);

    // Astrolabe reference circles
    if (cubeAlpha > 0.05) {
      ctx.strokeStyle = `rgba(230, 186, 83, ${(0.16 * cubeAlpha).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * cubeScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.10 * cubeScale, 0, Math.PI * 2);
      ctx.stroke();
    }

    const pts = new Array(64);
    for (let i = 0; i < 64; i++) {
      const vt = VERTS[i];
      const lx = (vt.ringX * (1 - morph) + vt.cubeX * morph) * radius * cubeScale;
      const ly = (vt.ringY * (1 - morph) + vt.cubeY * morph) * radius * cubeScale;
      pts[i] = {
        v: i,
        x: cx + lx * cosR - ly * sinR,
        y: cy + lx * sinR + ly * cosR,
        weight: vt.weight
      };
    }

    if (cubeAlpha > 0.05) {
      // 192 edges
      const baseEdgeA = (0.09 + morph * 0.24 + kick * 0.09) * cubeAlpha;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < EDGES.length; i++) {
        const [a, b] = EDGES[i];
        const isSrcEdge = (a === srcVal || b === srcVal);
        const isHoverEdge = (hoverVal >= 0 && (a === hoverVal || b === hoverVal));
        if (isHoverEdge) {
          ctx.strokeStyle = `rgba(255, 244, 204, ${(0.78 * cubeAlpha).toFixed(3)})`;
          ctx.lineWidth = 2.0;
        } else if (isSrcEdge) {
          ctx.strokeStyle = `rgba(230, 186, 83, ${((0.36 + morph * 0.42) * cubeAlpha).toFixed(3)})`;
          ctx.lineWidth = 1.6;
        } else {
          ctx.strokeStyle = `rgba(143, 176, 227, ${baseEdgeA.toFixed(3)})`;
          ctx.lineWidth = 1.1;
        }
        ctx.beginPath();
        ctx.moveTo(pts[a].x, pts[a].y);
        ctx.lineTo(pts[b].x, pts[b].y);
        ctx.stroke();
      }

      // 180-deg Cuo Hexagram diameter chord (dashed indigo)
      if (cuoVal >= 0 && cuoVal < 64) {
        ctx.save();
        ctx.setLineDash([7, 6]);
        ctx.strokeStyle = `rgba(143, 176, 227, ${(0.76 * cubeAlpha).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(pts[srcVal].x, pts[srcVal].y);
        ctx.lineTo(pts[cuoVal].x, pts[cuoVal].y);
        ctx.stroke();
        ctx.restore();
      }

      // Blazing molten-gold jump arc from srcVal -> dstVal
      if (dstVal >= 0 && dstVal < 64 && dstVal !== srcVal && jumpProgress > 0.01) {
        const pA = pts[srcVal], pB = pts[dstVal];
        const mx = (pA.x + pB.x) * 0.5 + (cx - (pA.x + pB.x) * 0.5) * 0.28;
        const my = (pA.y + pB.y) * 0.5 + (cy - (pA.y + pB.y) * 0.5) * 0.28;
        ctx.strokeStyle = `rgba(255, 156, 84, ${cubeAlpha.toFixed(3)})`;
        ctx.lineWidth = 4.6;
        ctx.shadowColor = 'rgba(255, 176, 70, 0.95)';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        for (let s = 0; s <= 28; s++) {
          const k = (s / 28) * jumpProgress, o = 1 - k;
          const qx = o * o * pA.x + 2 * o * k * mx + k * k * pB.x;
          const qy = o * o * pA.y + 2 * o * k * my + k * k * pB.y;
          if (s === 0) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;

        const o = 1 - jumpProgress;
        const hx = o * o * pA.x + 2 * o * jumpProgress * mx + jumpProgress * jumpProgress * pB.x;
        const hy = o * o * pA.y + 2 * o * jumpProgress * my + jumpProgress * jumpProgress * pB.y;
        ctx.fillStyle = '#fff4cc';
        ctx.beginPath();
        ctx.arc(hx, hy, 8 + kick * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 64 Vertices
      for (let i = 0; i < 64; i++) {
        const pt = pts[i];
        const isKey = (i === srcVal || i === dstVal || i === cuoVal || i === hoverVal);
        const r = isKey ? (i === hoverVal ? 10 : 8.5) : 4.2;
        if (i === srcVal || i === hoverVal) ctx.fillStyle = '#fff4cc';
        else if (i === dstVal) ctx.fillStyle = '#ff9c54';
        else if (i === cuoVal) ctx.fillStyle = '#8fb0e3';
        else {
          const w = pt.weight / 6;
          ctx.fillStyle = `rgba(${Math.round(62 + w * 175)},${Math.round(92 + w * 100)},${Math.round(148 - w * 65)},${cubeAlpha.toFixed(3)})`;
        }
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp floating labels for key vertices
      if (showLabels && cubeAlpha > 0.4) {
        const fontSize = Math.max(13, Math.round(Math.min(W, H) * 0.022));
        ctx.font = `700 ${fontSize}px serif`;
        const srcName = hexNameFn ? hexNameFn(srcVal) : `本卦 ${VERTS[srcVal].bin}`;
        ctx.fillStyle = '#fff4cc';
        ctx.fillText(srcName, pts[srcVal].x + 15, pts[srcVal].y - 10);

        if (dstVal >= 0 && dstVal !== srcVal && jumpProgress > 0.35) {
          const dstName = hexNameFn ? hexNameFn(dstVal) : `之卦 ${VERTS[dstVal].bin}`;
          ctx.fillStyle = '#ff9c54';
          ctx.fillText(dstName, pts[dstVal].x + 15, pts[dstVal].y + 22);
        }
        if (cuoVal >= 0) {
          const cuoName = hexNameFn ? hexNameFn(cuoVal) : `错卦 ${VERTS[cuoVal].bin}`;
          ctx.fillStyle = '#8fb0e3';
          ctx.fillText(cuoName, pts[cuoVal].x - fontSize * 6.5, pts[cuoVal].y + 6);
        }
      }
    }

    return pts;
  }

  return {
    VERTS,
    EDGES,
    drawFractalGenesis,
    drawBinaryMatrix,
    drawBitwiseSculpture,
    drawHypercubeGalaxy
  };
});
