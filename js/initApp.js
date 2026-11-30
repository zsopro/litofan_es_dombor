/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza az `initApp` függvényt, amely összeköti az állapotot, az
 * eseménykezelőket, a `requestAnimationFrame` ütemezést és az induló nézetet.
 * ============================================================================ */

import { initInfoIcons } from '.js/initInfoIcons.js';
import { setOperation } from '.js/setOperation.js';
import { formatPairNum } from '.js/formatPairNum.js';
import { syncNumFromRange } from '.js/syncNumFromRange.js';
import { syncRangeFromNum } from '.js/syncRangeFromNum.js';
import { updateBadges } from '.js/updateBadges.js';
import { setStatus } from '.js/setStatus.js';
import { syncHeightFromWidth } from '.js/syncHeightFromWidth.js';
import { syncWidthFromHeight } from '.js/syncWidthFromHeight.js';
import { applyRecommendedDefaultsOnLoad } from '.js/applyRecommendedDefaultsOnLoad.js';
import { handleFile } from '.js/handleFile.js';
import { renderLitPreviews } from '.js/renderLitPreviews.js';
import { renderCoinPreviews } from '.js/renderCoinPreviews.js';
import { renderActive3D } from '.js/renderActive3D.js';
import { generateBinarySTL } from '.js/generateBinarySTL.js';
import { generateCoinBinarySTL } from '.js/generateCoinBinarySTL.js';
import { downloadBackingImage } from '.js/downloadBackingImage.js';
import { printBackingImage } from '.js/printBackingImage.js';

export function initApp() {
  // Böngésző alapértelmezett fájl-lehúzás megakadályozása
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((eventName) => {
    window.addEventListener(eventName, (e) => { e.preventDefault(); e.stopPropagation(); }, false);
    document.addEventListener(eventName, (e) => { e.preventDefault(); e.stopPropagation(); }, false);
  });

  const els = {
    pageTabLit: document.getElementById('pageTabLit'),
    pageTabCoin: document.getElementById('pageTabCoin'),
    opChoiceLit: document.getElementById('opChoiceLit'),
    opChoiceCoin: document.getElementById('opChoiceCoin'),
    activeOpBadge: document.getElementById('activeOpBadge'),
    litControls: document.getElementById('litControls'),
    coinControls: document.getElementById('coinControls'),
    litPage: document.getElementById('litPage'),
    coinPage: document.getElementById('coinPage'),
    imageInput: document.getElementById('imageInput'),
    fileChooseBtn: document.getElementById('fileChooseBtn'),
    selectedFileName: document.getElementById('selectedFileName'),
    dropzone: document.getElementById('dropzone'),
    widthMm: document.getElementById('widthMm'),
    heightMm: document.getElementById('heightMm'),
    lockAspect: document.getElementById('lockAspect'),
    minThick: document.getElementById('minThick'),
    maxThick: document.getElementById('maxThick'),
    borderMm: document.getElementById('borderMm'),
    borderHeightMm: document.getElementById('borderHeightMm'),
    colorMode: document.getElementById('colorMode'),
    reliefMode: document.getElementById('reliefMode'),
    imgOffsetX: document.getElementById('imgOffsetX'),
    imgOffsetY: document.getElementById('imgOffsetY'),
    imgZoom: document.getElementById('imgZoom'),
    gamma: document.getElementById('gamma'),
    contrast: document.getElementById('contrast'),
    smoothRadius: document.getElementById('smoothRadius'),
    mirrorX: document.getElementById('mirrorX'),
    shapeOutline: document.getElementById('shapeOutline'),
    gridCols: document.getElementById('gridCols'),
    shapeMode: document.getElementById('shapeMode'),
    curveGroup: document.getElementById('curveGroup'),
    curveAngle: document.getElementById('curveAngle'),
    generateBtn: document.getElementById('generateBtn'),
    coinDiameter: document.getElementById('coinDiameter'),
    coinBaseThick: document.getElementById('coinBaseThick'),
    coinReliefDepth: document.getElementById('coinReliefDepth'),
    coinResolution: document.getElementById('coinResolution'),
    coinMarginFactor: document.getElementById('coinMarginFactor'),
    coinRimInner: document.getElementById('coinRimInner'),
    coinRimOuter: document.getElementById('coinRimOuter'),
    coinRimBoost: document.getElementById('coinRimBoost'),
    coinReliefSign: document.getElementById('coinReliefSign'),
    coinMirrorBack: document.getElementById('coinMirrorBack'),
    generateCoinBtn: document.getElementById('generateCoinBtn'),
    statusBox: document.getElementById('statusBox'),
    meshStats: document.getElementById('meshStats'),
    heightCanvas: document.getElementById('heightCanvas'),
    litCanvas: document.getElementById('litCanvas'),
    stlCanvas: document.getElementById('stlCanvas'),
    thickRangeBadge: document.getElementById('thickRangeBadge'),
    heightHint: document.getElementById('heightHint'),
    borderInfoBadge: document.getElementById('borderInfoBadge'),
    colorPalettePanel: document.getElementById('colorPalettePanel'),
    colorSwatches: document.getElementById('colorSwatches'),
    colorBgPanel: document.getElementById('colorBgPanel'),
    backingCanvas: document.getElementById('backingCanvas'),
    downloadBackingBtn: document.getElementById('downloadBackingBtn'),
    printBackingBtn: document.getElementById('printBackingBtn'),
    printArea: document.getElementById('printArea'),
    coinReliefCanvas: document.getElementById('coinReliefCanvas'),
    coinMaskCanvas: document.getElementById('coinMaskCanvas'),
    coin3dCanvas: document.getElementById('coin3dCanvas'),
    coinReliefBadge: document.getElementById('coinReliefBadge'),
    coinDimBadge: document.getElementById('coinDimBadge'),
    coinStatsBadge: document.getElementById('coinStatsBadge'),
  };

  const sliderNumPairs = [
    { range: els.minThick, num: document.getElementById('minThickNum'), decimals: 2 },
    { range: els.maxThick, num: document.getElementById('maxThickNum'), decimals: 2 },
    { range: els.borderMm, num: document.getElementById('borderMmNum'), decimals: 1 },
    { range: els.borderHeightMm, num: document.getElementById('borderHeightMmNum'), decimals: 1 },
    { range: els.imgOffsetX, num: document.getElementById('imgOffsetXNum'), decimals: 0 },
    { range: els.imgOffsetY, num: document.getElementById('imgOffsetYNum'), decimals: 0 },
    { range: els.imgZoom, num: document.getElementById('imgZoomNum'), decimals: 0 },
    { range: els.gamma, num: document.getElementById('gammaNum'), decimals: 2 },
    { range: els.contrast, num: document.getElementById('contrastNum'), decimals: 2 },
    { range: els.smoothRadius, num: document.getElementById('smoothRadiusNum'), decimals: 2 },
    { range: els.gridCols, num: document.getElementById('gridColsNum'), decimals: 0 },
    { range: els.curveAngle, num: document.getElementById('curveAngleNum'), decimals: 0 },
    { range: els.coinDiameter, num: document.getElementById('coinDiameterNum'), decimals: 1 },
    { range: els.coinBaseThick, num: document.getElementById('coinBaseThickNum'), decimals: 2 },
    { range: els.coinReliefDepth, num: document.getElementById('coinReliefDepthNum'), decimals: 2 },
    { range: els.coinResolution, num: document.getElementById('coinResolutionNum'), decimals: 0 },
    { range: els.coinMarginFactor, num: document.getElementById('coinMarginFactorNum'), decimals: 2 },
    { range: els.coinRimInner, num: document.getElementById('coinRimInnerNum'), decimals: 2 },
    { range: els.coinRimOuter, num: document.getElementById('coinRimOuterNum'), decimals: 2 },
    { range: els.coinRimBoost, num: document.getElementById('coinRimBoostNum'), decimals: 2 },
  ];

  const ctxState = {
    els,
    sliderNumPairs,
    loadedImage: null,
    sourceFileName: '',
    currentOperation: 'lit',
    previewMesh: null,
    coinPreviewMesh: null,
    cam: { rotX: -0.58, rotY: 0.45, zoom: 1.05, dragging: false, lastX: 0, lastY: 0 },
  };

  let rafId = null;
  const doUpdateBadges = () => updateBadges(ctxState);
  const doRender3D = () => renderActive3D(ctxState);
  const doSetStatus = (msg, st = '') => setStatus(els.statusBox, msg, st);

  const renderActiveView = () => {
    doUpdateBadges();
    if (!ctxState.loadedImage) { doRender3D(); return; }
    if (ctxState.currentOperation === 'coin') {
      renderCoinPreviews(ctxState, doUpdateBadges, doRender3D);
    } else {
      renderLitPreviews(ctxState, doUpdateBadges, doRender3D, doSetStatus);
    }
  };

  const scheduleRender = () => {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => { rafId = null; renderActiveView(); });
  };

  const fileDeps = { setStatus, applyRecommendedDefaultsOnLoad, formatPairNum, scheduleRender };

  els.pageTabLit.addEventListener('click', () => setOperation(ctxState, 'lit', renderActiveView));
  els.opChoiceLit.addEventListener('click', () => setOperation(ctxState, 'lit', renderActiveView));
  els.pageTabCoin.addEventListener('click', () => setOperation(ctxState, 'coin', renderActiveView));
  els.opChoiceCoin.addEventListener('click', () => setOperation(ctxState, 'coin', renderActiveView));

  els.fileChooseBtn.addEventListener('click', (e) => { e.stopPropagation(); els.imageInput.click(); });
  els.imageInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) handleFile(ctxState, file, fileDeps);
  });

  ['dragenter', 'dragover'].forEach((ev) => {
    els.dropzone.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); els.dropzone.classList.add('dragover'); });
  });
  ['dragleave', 'drop'].forEach((ev) => {
    els.dropzone.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); els.dropzone.classList.remove('dragover'); });
  });
  els.dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) handleFile(ctxState, file, fileDeps);
  });

  sliderNumPairs.forEach((pair) => {
    pair.range.addEventListener('input', () => { syncNumFromRange(pair); scheduleRender(); });
    pair.range.addEventListener('change', () => { syncNumFromRange(pair); scheduleRender(); });
    pair.num.addEventListener('input', () => { syncRangeFromNum(pair, false); scheduleRender(); });
    pair.num.addEventListener('change', () => { syncRangeFromNum(pair, true); scheduleRender(); });
    pair.num.addEventListener('blur', () => { syncRangeFromNum(pair, true); scheduleRender(); });
  });

  [els.stlCanvas, els.coin3dCanvas].forEach((canvasEl) => {
    canvasEl.addEventListener('pointerdown', (e) => {
      ctxState.cam.dragging = true; ctxState.cam.lastX = e.clientX; ctxState.cam.lastY = e.clientY;
    });
    canvasEl.addEventListener('wheel', (e) => {
      e.preventDefault();
      ctxState.cam.zoom = Math.min(2.6, Math.max(0.45, ctxState.cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9)));
      doRender3D();
    }, { passive: false });
  });

  window.addEventListener('pointermove', (e) => {
    if (!ctxState.cam.dragging) return;
    const dx = e.clientX - ctxState.cam.lastX;
    const dy = e.clientY - ctxState.cam.lastY;
    ctxState.cam.lastX = e.clientX; ctxState.cam.lastY = e.clientY;
    ctxState.cam.rotY -= dx * 0.012; ctxState.cam.rotX -= dy * 0.012;
    doRender3D();
  });

  window.addEventListener('pointerup', () => { ctxState.cam.dragging = false; });

  els.widthMm.addEventListener('input', () => { syncHeightFromWidth(ctxState); scheduleRender(); });
  els.heightMm.addEventListener('input', () => { syncWidthFromHeight(ctxState); scheduleRender(); });

  [els.lockAspect, els.colorMode, els.reliefMode, els.mirrorX, els.shapeOutline, els.shapeMode].forEach((el) => {
    el.addEventListener('input', scheduleRender); el.addEventListener('change', scheduleRender);
  });

  [els.coinReliefSign, els.coinMirrorBack].forEach((el) => {
    el.addEventListener('input', scheduleRender); el.addEventListener('change', scheduleRender);
  });

  els.downloadBackingBtn.addEventListener('click', () => downloadBackingImage(ctxState));
  els.printBackingBtn.addEventListener('click', () => printBackingImage(ctxState));
  els.generateBtn.addEventListener('click', () => generateBinarySTL(ctxState, doSetStatus));
  els.generateCoinBtn.addEventListener('click', () => generateCoinBinarySTL(ctxState, doSetStatus));

  initInfoIcons();
  doUpdateBadges();
  doRender3D();
}