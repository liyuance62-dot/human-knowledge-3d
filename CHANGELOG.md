# Changelog

All notable releases of **Human Knowledge 3D Atlas** are documented below.

## [v4.3] - 2026-12-11
### Added
- **Standalone Black-Gold I Ching 64-Hexagram Web Oracle (`/yijing/`)**: Mobile-first interactive web experience (`yijing/index.html`, `yijing/yijing.css`, `yijing/engine.js`) featuring a 60 FPS molten-gold particle wave canvas, 3-coin casting ritual (`6 老阴 / 7 少阳 / 8 少阴 / 9 老阳`), one-tap 6-line cascade, mobile shake-to-cast, tactile line flipping, full derived hexagram matrix (`本卦 → 之卦` / `互卦` / `错卦` / `综卦`), King Wen 1–64 & Fuxi 0–63 interactive order table, Web Audio coin/pentatonic chimes, and high-res `900×1440` PNG poster export.
- Direct jump link (`独立起卦仪 ↗`) from the main atlas I Ching micro-lab into `/yijing/`.
- Bundled `/yijing/` in `tools/build-netlify.mjs` and added directory-index resolution in `tools/serve.ps1`.

## [v4.2] - 2026-12-11
### Added
- **First In-Drawer Interactive Micro-Lab (`assets/lab-yijing.js`)**: Live 64-Hexagram & 1703 Leibniz 6-Bit binary workbench embedded directly inside `eso-yj-bagua`, `eso-yj-dayan`, and `civ-math-binary`.
- **High-FPS Web Production Builder (`tools/build-netlify.mjs`)**: Stratified WebGL starfield bundler (86,654 GPU stars preserving 100% of Band A + Band B landmarks, shrinking `galaxy-points.bin` from `40.16 MB` to `2.98 MB`), DPR `1.5` cap, adaptive GPU FPS governor, and intro-curtain render pause.

## [v4.1] - 2026-12-11
### Added
- **Cinematic *Poetry Cloud* (`《诗云》`) Opening Curtain** with a 260-star silver spiral nebula.
- **Swiss Architectural Sharp Geometry Overhaul**: Replaced pill-rounded containers with crisp `2px–3px` bevels, square playback controls, diamond timeline scrubber, and hairline navigation ticks.

## [v4.0] - 2026-12-10
### Added
- **258 Curated Chinese Encyclopedia Guides** spanning all 12 knowledge continents (`L1`).
- **8 Cross-Galaxy Civilization Trails** (`data/trails.json`, 56 stops) with luminous 3D Bézier trajectory splines and traveling photon comet.
- **8 Civilization Constellations** (`data/constellations.json`) selectable individually or across the full sky.
- **Platinum Silver-White Observatory Palette** and **"随缘一星" (Random Star)** serendipitous exploration mode.

## [v3.0 – v3.1] - 2026-12-09
### Added
- Dual-mode **Encyclopedia vs. Academic Archive** switch with live OpenAlex / Europe PMC abstract fetching and `/api/translate` Chinese reading relay.

## [v2.0 – v2.1] - 2026-12-08
### Added
- **1,169,600-Node 12-Galaxy Empirical Starfield** (`galaxy.html`) with WebGL2 HDR Dual-Kawase bloom, close-up procedural plasma stars, and 14,797 spatial bounding clusters.

## [v1.0] - 2026-12-07
### Added
- Initial 3D layered knowledge starfield (`index.html`) and data sharding pipeline.
