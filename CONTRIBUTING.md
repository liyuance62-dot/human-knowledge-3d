# Contributing to Human Knowledge 3D Atlas

Contributions are welcome — whether you are adding curated encyclopedia entries, designing a new cross-galaxy civilization trail, authoring an interactive micro-lab, or improving WebGL rendering performance.

## Development Principles
1. **Zero Runtime Dependencies**: Front-end pages (`index.html`, `galaxy.html`, `yijing/index.html`) run directly on native HTML5, CSS3, ES2022, and WebGL2 with no bundler or framework overhead.
2. **Swiss Architectural Aesthetic**: Keep surfaces dark, calm, and high-contrast with crisp `1px–3px` corners (avoid oversized `999px` pill bloat).
3. **Cultural & Scientific Rigor**: Distinguish empirical science from historical traditions clearly; interactive cultural modules (such as `/yijing/`) focus on classical literature, philosophy, and mathematical structure.

## Ways to Contribute
- **Curated Guides (`data/raw/batch-*.json`)**: Add or refine accessible Chinese guides under any of the 12 knowledge galaxies, then rebuild indexes via `npm run build:indexes`.
- **Civilization Trails & Constellations (`data/trails.json`, `data/constellations.json`)**: Design cross-disciplinary journeys connecting distant stars with concise transition commentary.
- **Interactive Micro-Labs (`assets/lab-*.js`)**: Build self-contained interactive visualizers mounted onto specific encyclopedia node IDs (see `assets/lab-yijing.js` as reference).

## Before Opening a Pull Request
Run the verification suite locally and make sure all checks pass:
```bash
npm test
```
