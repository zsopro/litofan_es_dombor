/**
 * js/edgeRefinement.js
 * Finomítja a 3D magasságtér / domborzat széleit (edge refinement):
 * - Csökkenti a fűrészfogas / lépcsőzetes peremeket és a maszkhatáron fellépő kiugrásokat
 * - Megőrzi a fő domborzati éleket, miközben kisimítja a zajos perempixeleket
 */

export function refineHeightGridEdges(heightDataObj, options = {}) {
  if (!heightDataObj || !heightDataObj.grid || !heightDataObj.cols || !heightDataObj.rows) {
    return heightDataObj;
  }

  const {
    cols,
    rows,
    grid,
    mask = null,
    widthMm = 100,
    heightMm = 100
  } = heightDataObj;

  const borderFeatherCells = Math.max(0, Math.min(6, Number(options.borderFeatherCells ?? 2)));
  const edgeSmoothStrength = Math.max(0, Math.min(1, Number(options.edgeSmoothStrength ?? 0.45)));
  const baseHeightMm = Number(options.baseHeightMm ?? 0);

  const src = new Float32Array(grid.length);
  for (let i = 0; i < grid.length; i++) {
    src[i] = Number.isFinite(grid[i]) ? grid[i] : baseHeightMm;
  }

  // 1. Maszk-széltől való távolság (Manhattan/kockás közelítés cellákban)
  let distToOutside = null;
  if (mask && mask.length === grid.length && borderFeatherCells > 0) {
    distToOutside = new Int32Array(grid.length);
    const INF = 1e6;
    for (let i = 0; i < grid.length; i++) {
      distToOutside[i] = mask[i] ? INF : 0;
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (!mask[idx]) continue;
        let d = distToOutside[idx];
        if (r > 0) d = Math.min(d, distToOutside[(r - 1) * cols + c] + 1);
        if (c > 0) d = Math.min(d, distToOutside[r * cols + (c - 1)] + 1);
        distToOutside[idx] = d;
      }
    }

    for (let r = rows - 1; r >= 0; r--) {
      for (let c = cols - 1; c >= 0; c--) {
        const idx = r * cols + c;
        if (!mask[idx]) continue;
        let d = distToOutside[idx];
        if (r < rows - 1) d = Math.min(d, distToOutside[(r + 1) * cols + c] + 1);
        if (c < cols - 1) d = Math.min(d, distToOutside[r * cols + (c + 1)] + 1);
        distToOutside[idx] = d;
      }
    }
  }

  // 2. Éltudatos szűrés (3x3 szomszédság, kisebb súllyal az éles ugrásokra)
  const out = new Float32Array(grid.length);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (mask && !mask[idx]) {
        out[idx] = src[idx];
        continue;
      }

      const centerVal = src[idx];
      let weightedSum = centerVal * 4;
      let totalWeight = 4;

      for (let dr = -1; dr <= 1; dr++) {
        const nr = r + dr;
        if (nr < 0 || nr >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nc = c + dc;
          if (nc < 0 || nc >= cols) continue;
          const nIdx = nr * cols + nc;
          if (mask && !mask[nIdx]) continue;

          const nVal = src[nIdx];
          const diff = Math.abs(nVal - centerVal);
          // Kisebb eltérésnél erősebb simítás, nagy lépcsőnél kíméletesebb
          const edgePreserve = 1 / (1 + diff * diff * 2.5);
          const baseW = (dr === 0 || dc === 0) ? 2 : 1;
          const w = baseW * edgePreserve;

          weightedSum += nVal * w;
          totalWeight += w;
        }
      }

      const filtered = weightedSum / totalWeight;
      let val = centerVal * (1 - edgeSmoothStrength) + filtered * edgeSmoothStrength;

      // 3. Medál / maszk külső peremén finom lejtés a bázis felé (ha kérve van)
      if (distToOutside && borderFeatherCells > 0) {
        const d = distToOutside[idx];
        if (d <= borderFeatherCells) {
          const t = Math.max(0, Math.min(1, d / (borderFeatherCells + 1)));
          const smoothT = t * t * (3 - 2 * t);
          val = baseHeightMm * (1 - smoothT) + val * smoothT;
        }
      }

      out[idx] = val;
    }
  }

  return {
    ...heightDataObj,
    cols,
    rows,
    grid: out,
    mask,
    widthMm,
    heightMm
  };
}
"""

app_shell_patch_js = """/**
 * js/appShellIntegrationExample.js
 * Példa arra, hogyan kösd össze az appShell.js-ben:
 * - az eredeti képet
 * - a belső margós / kör alakú medál maszk 2D előnézetet
 * - a szélfinomítást (refineHeightGridEdges)
 * - és a ThreeViewport 3D nézetet (Edge-ben és más böngészőkben is).
 */

import { Preview2DPanel } from "./preview2D.js";
import { refineHeightGridEdges } from "./edgeRefinement.js";

export function attach2DAndEdgePipeline(viewport, fileInputEl, maskSettings = {}) {
  const preview2D = new Preview2DPanel();

  if (fileInputEl) {
    fileInputEl.addEventListener("change", async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      await preview2D.setOriginalImage(file, maskSettings);
    });
  }

  return {
    preview2D,
    async onImageLoaded(source, nextSettings = null) {
      await preview2D.setOriginalImage(source, nextSettings);
    },
    onMaskSettingsChanged(nextSettings) {
      preview2D.updateSettings(nextSettings);
    },
    onHeightGridReady(rawHeightData, materialPreset = "pla_white", edgeOpts = {}) {
      const refined = refineHeightGridEdges(rawHeightData, edgeOpts);
      viewport?.updateEmbossMesh(refined, materialPreset);
      return refined;
    }
  };
}
