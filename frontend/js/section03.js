/**
 * ============================================================================
 * Multimedia Lab - Session 03: Image Histogram with Python & OpenCV (js/section03.js)
 * ============================================================================
 * Course: Multimedia Systems & Programming — Sinai University
 * Instructor: Eng. Muhammad Ali Abdul Kareem
 * 
 * Implements interactive image histograms:
 *   1. Grayscale Histogram & Matrix Properties (gray.shape & flat.shape)
 *   2. Manual Counting with np.zeros vs. cv2.calcHist
 *   3. Multi-Channel Color Histogram (BGR channels)
 *   4. Spatial Histogram Masking (Square 50:150 ROI & Top-Half)
 *   5. Student Practice Tasks 1, 2, 3 verification
 *   6. Seamless bidirectional integration with FastAPI backend
 * 
 * Reference implementation: section-03/section-03.py
 */

// Global Section 03 State
const sec3State = {
  // Image & Canvas state
  imgElement: null,
  isLoaded: false,
  naturalWidth: 0,
  naturalHeight: 0,

  // Working offscreen buffer
  originalCanvas: null,
  originalCtx: null,
  originalImageData: null,

  // Backend connectivity
  imageId: null,
  grayBinned: null,
  isBackendConnected: false,

  // Interactive controls
  bins: 256,
  activeMode: 'grayscale', // 'grayscale' | 'color' | 'manual'
  activeColorChannel: 'all', // 'all' | 'b' | 'g' | 'r'
  maskType: 'square', // 'none' | 'square' | 'top_half'

  // Computed data cache
  grayHist: null,
  manualHist: null,
  colorHist: { b: null, g: null, r: null },
  maskedHist: null,

  // Mouse hover coordinate & intensity inspector
  hoveredBin: null,
  hoveredCount: null
};

// ============================================================================
// 1. DATA COMPUTATION (CLIENT-SIDE ENGINE & SERVER INTEGRATION)
// ============================================================================

/**
 * Ask Python (POST /api/section03/analyze) for every histogram of the current image.
 * Counting is done by processing/section-03/section03_engine.py with OpenCV + NumPy.
 */
let sec3Seq = 0;
async function refreshSec3() {
  if (!sec3State.imageId) return;
  const seq = ++sec3Seq;
  let j;
  try {
    j = await apiForm('/api/section03/analyze', {
      image_id: sec3State.imageId, bins: sec3State.bins, mask_type: sec3State.maskType
    });
  } catch (err) {
    reportApiError(err);
    return;
  }
  if (seq !== sec3Seq) return;
  sec3State.naturalWidth = j.width;
  sec3State.naturalHeight = j.height;
  sec3State.grayBinned = j.gray;
  sec3State.grayHist = j.gray256;
  sec3State.manualHist = j.manual;
  sec3State.colorHist = { b: j.color.blue, g: j.color.green, r: j.color.red };
  sec3State.maskedHist = { counts: j.masked.counts, activePixels: j.masked.active_pixels, bounds: {
    xStart: j.masked.bounds.x_start, xEnd: j.masked.bounds.x_end,
    yStart: j.masked.bounds.y_start, yEnd: j.masked.bounds.y_end } };
  const dimEl = document.getElementById('sec3-header-dims');
  const flatEl = document.getElementById('sec3-header-flat');
  if (dimEl) dimEl.textContent = `gray.shape: (${j.height}, ${j.width})`;
  if (flatEl) flatEl.textContent = `flat.shape: (${j.total_pixels.toLocaleString()},)`;
  renderAllSection03Canvases();
}

async function fetchSec3Tasks() {
  try {
    return (await apiForm('/api/section03/tasks', { image_id: sec3State.imageId })).tasks;
  } catch (err) {
    reportApiError(err);
    return null;
  }
}

// ============================================================================
// 2. BACKEND STATUS
// ============================================================================

/**
 * Shows the FastAPI health badge (the page needs the backend for every result)
 */
async function checkBackendStatus() {
  const badge = document.getElementById('sec3-backend-badge');
  try {
    await api('/api/health');
    sec3State.isBackendConnected = true;
    if (badge) {
      badge.textContent = '● FastAPI Server Online';
      badge.className = 'sec3-api-badge badge-online';
    }
    return true;
  } catch (err) {
    sec3State.isBackendConnected = false;
    if (badge) {
      badge.textContent = '○ Backend offline - start python processing/backend/main.py';
      badge.className = 'sec3-api-badge badge-offline';
    }
    return false;
  }
}

// ============================================================================
// 3. CANVAS 2D HISTOGRAM RENDERING
// ============================================================================

/**
 * Sets up canvas resolution for sharp display on HiDPI / Retina screens
 */
function setupHiDpiCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = rect.width || canvas.width || 600;
  const h = rect.height || canvas.height || 250;

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  const ctx = canvas.getContext('2d');
  ctx.resetTransform?.();
  ctx.scale(dpr, dpr);
  return { ctx, w, h };
}

/**
 * Draws coordinate axes, grid lines, and labels
 */
function drawHistogramGrid(ctx, w, h, maxVal, binCount = 256) {
  const padL = 45;
  const padR = 20;
  const padT = 20;
  const padB = 30;

  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  // Background
  ctx.fillStyle = '#0F141C';
  ctx.fillRect(0, 0, w, h);

  // Grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i++) {
    const y = padT + (plotH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();

    // Y Axis label
    const val = Math.round(maxVal * (1 - i / 4));
    ctx.fillStyle = '#64748B';
    ctx.font = '10px Inter, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(val.toLocaleString(), padL - 8, y);
  }

  // X Axis Intensity Ticks
  const xTicks = [0, 64, 128, 192, 255];
  for (const tick of xTicks) {
    const x = padL + (tick / 255) * plotW;
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, padT + plotH);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '10px Inter, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(tick.toString(), x, padT + plotH + 6);
  }

  return { padL, padR, padT, padB, plotW, plotH };
}

/**
 * 1. Render Grayscale Histogram Canvas (cv2.calcHist)
 */
function renderGrayscaleHistogram() {
  const canvas = document.getElementById('canvas-sec3-grayscale');
  if (!canvas || !sec3State.grayHist) return;

  const { ctx, w, h } = setupHiDpiCanvas(canvas);
  const data = sec3State.grayHist;

  // Bin counts come from Python (cv2.calcHist with the chosen number of bins)
  const bins = sec3State.grayBinned ? sec3State.grayBinned.length : sec3State.bins;
  const binValues = sec3State.grayBinned;

  let maxVal = 0;
  for (let i = 0; i < bins; i++) {
    if (binValues[i] > maxVal) maxVal = binValues[i];
  }
  if (maxVal === 0) maxVal = 1;

  const { padL, padT, plotW, plotH } = drawHistogramGrid(ctx, w, h, maxVal, bins);

  // Draw Bars / Area with emerald gradient
  const barW = plotW / bins;
  const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
  grad.addColorStop(0, 'rgba(110, 231, 183, 0.85)');
  grad.addColorStop(1, 'rgba(110, 231, 183, 0.15)');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#6EE7B7';
  ctx.lineWidth = bins > 32 ? 1 : 1.5;

  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH);

  for (let b = 0; b < bins; b++) {
    const val = binValues[b];
    const barH = (val / maxVal) * plotH;
    const x = padL + b * barW;
    const y = padT + plotH - barH;

    ctx.fillRect(x, y, Math.max(1, barW - 1), barH);
  }

  // Update metrics
  const shapeEl = document.getElementById('sec3-metric-shape');
  const totalEl = document.getElementById('sec3-metric-total-pixels');
  const zeroEl = document.getElementById('sec3-metric-zero-pixels');
  const peakEl = document.getElementById('sec3-metric-peak-count');

  const totalPixels = sec3State.naturalWidth * sec3State.naturalHeight;
  if (shapeEl) shapeEl.textContent = `(${bins}, 1)`;
  if (totalEl) totalEl.textContent = totalPixels.toLocaleString();
  if (zeroEl) zeroEl.textContent = Math.round(data[0]).toLocaleString();
  if (peakEl) peakEl.textContent = Math.round(maxVal).toLocaleString();
}

/**
 * 2. Render Manual Counting Histogram (np.zeros)
 */
function renderManualHistogram() {
  const canvas = document.getElementById('canvas-sec3-manual');
  if (!canvas || !sec3State.manualHist) return;

  const { ctx, w, h } = setupHiDpiCanvas(canvas);
  const data = sec3State.manualHist;

  let maxVal = 0;
  for (let i = 0; i < 256; i++) {
    if (data[i] > maxVal) maxVal = data[i];
  }
  if (maxVal === 0) maxVal = 1;

  const { padL, padT, plotW, plotH } = drawHistogramGrid(ctx, w, h, maxVal, 256);

  // Line Plot matching section-03.py: plt.plot(hist_manual)
  ctx.strokeStyle = '#A855F7';
  ctx.lineWidth = 2;
  ctx.beginPath();

  for (let i = 0; i < 256; i++) {
    const x = padL + (i / 255) * plotW;
    const y = padT + plotH - (data[i] / maxVal) * plotH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Subtle filled area under curve
  ctx.lineTo(padL + plotW, padT + plotH);
  ctx.lineTo(padL, padT + plotH);
  ctx.closePath();
  ctx.fillStyle = 'rgba(168, 85, 247, 0.12)';
  ctx.fill();

  const manualShapeEl = document.getElementById('sec3-metric-manual-shape');
  const manualSumEl = document.getElementById('sec3-metric-manual-sum');
  if (manualShapeEl) manualShapeEl.textContent = `(256,)`;
  if (manualSumEl) {
    const totalPixels = sec3State.naturalWidth * sec3State.naturalHeight;
    manualSumEl.textContent = `${totalPixels.toLocaleString()} px`;
  }
}

/**
 * 3. Render Color Histogram (BGR Channels)
 */
function renderColorHistogram() {
  const canvas = document.getElementById('canvas-sec3-color');
  if (!canvas || !sec3State.colorHist.b) return;

  const { ctx, w, h } = setupHiDpiCanvas(canvas);
  const { b, g, r } = sec3State.colorHist;

  let maxVal = 0;
  for (let i = 0; i < 256; i++) {
    if (b[i] > maxVal) maxVal = b[i];
    if (g[i] > maxVal) maxVal = g[i];
    if (r[i] > maxVal) maxVal = r[i];
  }
  if (maxVal === 0) maxVal = 1;

  const { padL, padT, plotW, plotH } = drawHistogramGrid(ctx, w, h, maxVal, 256);

  const drawChannelLine = (channelData, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 256; i++) {
      const x = padL + (i / 255) * plotW;
      const y = padT + plotH - (channelData[i] / maxVal) * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  const active = sec3State.activeColorChannel;

  // Section 3 plots in B, G, R order:
  if (active === 'all' || active === 'b') drawChannelLine(b, '#38BDF8'); // Blue
  if (active === 'all' || active === 'g') drawChannelLine(g, '#4ADE80'); // Green
  if (active === 'all' || active === 'r') drawChannelLine(r, '#F87171'); // Red
}

/**
 * 4. Render Histogram Masking & Region ROI
 */
function renderMaskedHistogram() {
  const canvasPlot = document.getElementById('canvas-sec3-mask');
  const canvasRoi = document.getElementById('canvas-sec3-mask-roi');
  if (!canvasPlot || !canvasRoi || !sec3State.maskedHist) return;

  // 1. Draw ROI on image
  const roiSetup = setupHiDpiCanvas(canvasRoi);
  const ctxRoi = roiSetup.ctx;
  const rw = roiSetup.w;
  const rh = roiSetup.h;

  if (sec3State.originalCanvas) {
    ctxRoi.drawImage(sec3State.originalCanvas, 0, 0, rw, rh);

    // Overlay dark veil
    ctxRoi.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctxRoi.fillRect(0, 0, rw, rh);

    // Calculate highlighted mask boundary
    const bounds = sec3State.maskedHist.bounds;
    const nw = sec3State.naturalWidth;
    const nh = sec3State.naturalHeight;

    const sx = (bounds.xStart / nw) * rw;
    const sy = (bounds.yStart / nh) * rh;
    const sw = ((bounds.xEnd - bounds.xStart) / nw) * rw;
    const sh = ((bounds.yEnd - bounds.yStart) / nh) * rh;

    // Cutout original bright image inside mask
    ctxRoi.save();
    ctxRoi.beginPath();
    ctxRoi.rect(sx, sy, sw, sh);
    ctxRoi.clip();
    ctxRoi.drawImage(sec3State.originalCanvas, 0, 0, rw, rh);
    ctxRoi.restore();

    // Glowing border around mask ROI
    ctxRoi.strokeStyle = '#FBBF24';
    ctxRoi.lineWidth = 2.5;
    ctxRoi.strokeRect(sx, sy, sw, sh);
  }

  // 2. Draw Masked Histogram curve
  const plotSetup = setupHiDpiCanvas(canvasPlot);
  const ctxPlot = plotSetup.ctx;
  const pw = plotSetup.w;
  const ph = plotSetup.h;
  const data = sec3State.maskedHist.counts;

  let maxVal = 0;
  for (let i = 0; i < 256; i++) {
    if (data[i] > maxVal) maxVal = data[i];
  }
  if (maxVal === 0) maxVal = 1;

  const { padL, padT, plotW, plotH } = drawHistogramGrid(ctxPlot, pw, ph, maxVal, 256);

  ctxPlot.strokeStyle = '#FBBF24';
  ctxPlot.lineWidth = 2;
  ctxPlot.beginPath();

  for (let i = 0; i < 256; i++) {
    const x = padL + (i / 255) * plotW;
    const y = padT + plotH - (data[i] / maxVal) * plotH;
    if (i === 0) ctxPlot.moveTo(x, y);
    else ctxPlot.lineTo(x, y);
  }
  ctxPlot.stroke();

  // Metrics update
  const maskTypeEl = document.getElementById('sec3-metric-mask-type');
  const maskPixelsEl = document.getElementById('sec3-metric-mask-pixels');
  const maskPctEl = document.getElementById('sec3-metric-mask-pct');

  const totalPixels = sec3State.naturalWidth * sec3State.naturalHeight;
  const activePixels = sec3State.maskedHist.activePixels;
  const pct = totalPixels > 0 ? ((activePixels / totalPixels) * 100).toFixed(1) : '0';

  if (maskTypeEl) maskTypeEl.textContent = sec3State.maskType === 'square' ? 'Square (50:150 ROI)' : 'Top Half (H/2)';
  if (maskPixelsEl) maskPixelsEl.textContent = `${activePixels.toLocaleString()} px`;
  if (maskPctEl) maskPctEl.textContent = `${pct}% of image`;
}

/**
 * Renders all Section 3 canvases in sequence
 */
function renderAllSection03Canvases() {
  if (!sec3State.grayHist) return;
  renderGrayscaleHistogram();
  renderManualHistogram();
  renderColorHistogram();
  renderMaskedHistogram();
}

// ============================================================================
// 4. STUDENT LAB TASKS VERIFIER (Direct match to section-03.py)
// ============================================================================

const SEC3_SAMPLE = 'assets/images/hero_landscape.jpg';

/** Task 1: 16-bin histogram, cv2.calcHist([gray], [0], None, [16], [0, 256]) -> (16, 1) */
async function sec3VerifyTask1() {
  const resultBox = document.getElementById('sec3-task1-result');
  if (!resultBox) return;
  const t = await fetchSec3Tasks();
  if (!t) return;
  const k = t.task1;
  resultBox.className = 'exercise-result-box result-success';
  resultBox.innerHTML = `
    <div style="font-weight: 600; color: #6EE7B7; margin-bottom: 0.25rem;">${k.passed ? '✓ Task 1 Passed!' : '✗ Task 1 Failed'}</div>
    <div style="font-size: 0.78rem; color: var(--text-secondary);">
      • ${k.bins}-bin histogram computed successfully<br>
      • Output shape: <strong>(${k.shape.join(', ')})</strong><br>
      • Bin resolution: 16 intensity levels per bin
    </div>`;
  sec3State.bins = 16;
  const binInput = document.getElementById('sec3-bin-select');
  if (binInput) binInput.value = '16';
  await refreshSec3();
}

/** Task 2: hist.sum() == H * W */
async function sec3VerifyTask2() {
  const resultBox = document.getElementById('sec3-task2-result');
  if (!resultBox) return;
  const t = await fetchSec3Tasks();
  if (!t) return;
  const k = t.task2;
  if (k.passed) {
    resultBox.className = 'exercise-result-box result-success';
    resultBox.innerHTML = `
      <div style="font-weight: 600; color: #6EE7B7; margin-bottom: 0.25rem;">✓ Task 2 Passed!</div>
      <div style="font-size: 0.78rem; color: var(--text-secondary);">
        • <code>hist.sum()</code>: <strong>${k.hist_sum.toLocaleString()}</strong><br>
        • <code>H × W</code>: <strong>${k.total_pixels.toLocaleString()}</strong> (${k.h} × ${k.w})<br>
        • Equality check: <strong>Equal (100% Conservation)</strong>
      </div>`;
  } else {
    resultBox.className = 'exercise-result-box';
    resultBox.textContent = `Calculated: ${k.hist_sum} vs Expected: ${k.total_pixels}`;
  }
}

/** Task 3: histogram of the top half with a mask, mask[:H // 2, :] = 255 */
async function sec3VerifyTask3() {
  const resultBox = document.getElementById('sec3-task3-result');
  if (!resultBox) return;
  const t = await fetchSec3Tasks();
  if (!t) return;
  const k = t.task3;
  sec3State.maskType = 'top_half';
  document.querySelectorAll('.sec3-mask-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.mask === 'top_half'));
  await refreshSec3();
  resultBox.className = 'exercise-result-box result-success';
  resultBox.innerHTML = `
    <div style="font-weight: 600; color: #6EE7B7; margin-bottom: 0.25rem;">${k.passed ? '✓ Task 3 Passed!' : '✗ Task 3 Failed'}</div>
    <div style="font-size: 0.78rem; color: var(--text-secondary);">
      • Top half mask applied: <code>mask[:H // 2, :] = 255</code><br>
      • Top half pixels: <strong>${k.top_pixels.toLocaleString()}</strong><br>
      • Exact expected: <strong>${k.expected_top_pixels.toLocaleString()}</strong> (~50% of total image)
    </div>`;
}

// ============================================================================
// 5. IMAGE INITIALIZATION & EVENT LISTENERS
// ============================================================================

/**
 * Send the image to Python once (it keeps it under an id); the page only displays it.
 */
async function loadSec3Image(src, onComplete) {
  try {
    let info, imgSrc = src;
    if (!src || src === SEC3_SAMPLE) {
      info = await getBuiltinImage('sample');
      imgSrc = SEC3_SAMPLE;
    } else {
      const blob = await (await fetch(src)).blob();
      info = await uploadImageToServer(blob, 'upload');
    }
    sec3State.imgElement = await loadImageElement(imgSrc);
    sec3State.originalCanvas = sec3State.imgElement; // used only by drawImage for the ROI view
    sec3State.imageId = info.image_id;
    sec3State.naturalWidth = info.width;
    sec3State.naturalHeight = info.height;
    sec3State.isLoaded = true;
    await refreshSec3();
    if (typeof onComplete === 'function') onComplete();
  } catch (err) {
    reportApiError(err);
  }
}

/**
 * Initialize all Section 3 UI Controls and Listeners
 */
function initSection03() {
  console.log('📊 Initializing Session 03: Image Histogram Module...');

  // Check backend server availability
  checkBackendStatus();

  // Load sample image
  loadSec3Image(SEC3_SAMPLE);

  // 1. Bin Selection Dropdown / Preset buttons
  const binSelect = document.getElementById('sec3-bin-select');
  if (binSelect) {
    binSelect.addEventListener('change', (e) => {
      sec3State.bins = parseInt(e.target.value, 10) || 256;
      refreshSec3();
    });
  }

  const binChips = document.querySelectorAll('.sec3-bin-preset');
  binChips.forEach(chip => {
    chip.addEventListener('click', () => {
      binChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const b = parseInt(chip.dataset.bins, 10) || 256;
      sec3State.bins = b;
      if (binSelect) binSelect.value = b.toString();
      refreshSec3();
    });
  });

  // 2. Color Channel Filter Chips
  const channelChips = document.querySelectorAll('.sec3-channel-btn');
  channelChips.forEach(chip => {
    chip.addEventListener('click', () => {
      channelChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      sec3State.activeColorChannel = chip.dataset.channel || 'all';
      renderColorHistogram();
    });
  });

  // 3. Mask Selector Chips
  const maskChips = document.querySelectorAll('.sec3-mask-btn');
  maskChips.forEach(chip => {
    chip.addEventListener('click', () => {
      maskChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      sec3State.maskType = chip.dataset.mask || 'square';
      refreshSec3();
    });
  });

  // 4. Sample & Upload Buttons
  const sampleBtn = document.getElementById('btn-sec3-sample-img');
  const uploadBtn = document.getElementById('btn-sec3-upload-img');
  const fileInput = document.getElementById('sec3-file-input');
  const resetBtn = document.getElementById('btn-sec3-reset');

  if (sampleBtn) {
    sampleBtn.addEventListener('click', () => {
      loadSec3Image(SEC3_SAMPLE, () => {
        if (typeof showToast === 'function') showToast('Loaded curriculum sample image.', 'success');
      });
    });
  }

  if (uploadBtn && fileInput) {
    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          loadSec3Image(ev.target.result, () => {
            if (typeof showToast === 'function') showToast(`Uploaded "${file.name}"`, 'success');
          });
        };
        reader.readAsDataURL(file);
      }
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      sec3State.bins = 256;
      sec3State.maskType = 'square';
      sec3State.activeColorChannel = 'all';

      if (binSelect) binSelect.value = '256';
      binChips.forEach(c => c.classList.toggle('active', c.dataset.bins === '256'));
      channelChips.forEach(c => c.classList.toggle('active', c.dataset.channel === 'all'));
      maskChips.forEach(c => c.classList.toggle('active', c.dataset.mask === 'square'));

      // Clear task results
      const taskResults = document.querySelectorAll('.sec3-tasks-grid .exercise-result-box');
      taskResults.forEach(box => {
        box.className = 'exercise-result-box';
        box.textContent = 'Click verify to evaluate.';
      });

      refreshSec3();
      if (typeof showToast === 'function') showToast('Reset Section 03 to reference defaults.', 'info');
    });
  }

  // 5. Student Practice Tasks Verifier Buttons
  const task1Btn = document.getElementById('sec3-btn-verify-task1');
  const task2Btn = document.getElementById('sec3-btn-verify-task2');
  const task3Btn = document.getElementById('sec3-btn-verify-task3');

  if (task1Btn) task1Btn.addEventListener('click', sec3VerifyTask1);
  if (task2Btn) task2Btn.addEventListener('click', sec3VerifyTask2);
  if (task3Btn) task3Btn.addEventListener('click', sec3VerifyTask3);

  // Resize listener
  window.addEventListener('resize', () => {
    if (appState.activeWorkspace === 'section03') {
      renderAllSection03Canvases();
    }
  });
}
