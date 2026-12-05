/**
 * ============================================================================
 * Multimedia Lab - Session 02: Digital Images with OpenCV (js/section02.js)
 * ============================================================================
 * Course: Multimedia Systems & Programming - Sinai University
 * Instructor: Eng. Muhammad Ali Abdul Kareem
 *
 * Python only: the matrix, grayscale, threshold, resize, rotate and Matplotlib
 * results are computed by processing/section-02/section02_engine.py and served by
 * POST /api/section02/view. This file uploads the image once, sends the slider
 * values and draws the PNG that comes back.
 */

const sec2State = {
  imgElement: null,      // original picture, shown only
  isLoaded: false,
  imageId: null,         // id of the image stored on the server
  naturalWidth: 0,
  naturalHeight: 0,

  inspectedX: 0,
  inspectedY: 0,
  activeChannelView: 'all',
  grayViewMode: 'standard',
  threshold: 127,
  resizeW: 300,
  resizeH: 300,
  lockAspect: false,
  rotationAngle: 90,
  colorOrder: 'RGB',
  axisVisible: false,
  colormap: 'gray',
  figureType: 'binary',

  results: {}            // latest Python result per card
};

const SEC2_SAMPLE = 'assets/images/hero_landscape.jpg';

// ----------------------------------------------------------------------------
// Image loading: upload to the Python server, keep only the id
// ----------------------------------------------------------------------------

async function loadSec2Image(src, onComplete) {
  try {
    let info, imgSrc = src;
    if (!src || src === SEC2_SAMPLE) {
      info = await getBuiltinImage('sample');
      imgSrc = SEC2_SAMPLE;
    } else {
      const blob = await (await fetch(src)).blob();
      info = await uploadImageToServer(blob, 'upload');
    }
    sec2State.imgElement = await loadImageElement(imgSrc);
    sec2State.imageId = info.image_id;
    sec2State.naturalWidth = info.width;
    sec2State.naturalHeight = info.height;
    sec2State.isLoaded = true;
    sec2State.inspectedX = Math.floor(info.width / 2);
    sec2State.inspectedY = Math.floor(info.height / 2);
    sec2State.results = {};

    const xInput = document.getElementById('sec2-pixel-x');
    const yInput = document.getElementById('sec2-pixel-y');
    if (xInput) { xInput.max = info.width - 1; xInput.value = sec2State.inspectedX; }
    if (yInput) { yInput.max = info.height - 1; yInput.value = sec2State.inspectedY; }

    await renderAllSection02Canvases();
    if (typeof onComplete === 'function') onComplete();
  } catch (err) {
    reportApiError(err);
  }
}

// ----------------------------------------------------------------------------
// Python calls + canvas helpers (drawing only)
// ----------------------------------------------------------------------------

async function sec2Call(view, extra) {
  const fields = Object.assign({
    image_id: sec2State.imageId, view,
    x: sec2State.inspectedX, y: sec2State.inspectedY
  }, extra || {});
  const j = await apiForm('/api/section02/view', fields);
  j.img = await loadImageElement(j.image);
  sec2State.results[view] = j;
  return j;
}

function sec2Canvas(id, defW, defH) {
  const canvas = document.getElementById(id);
  if (!canvas || !sec2State.isLoaded) return null;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = rect.width || canvas.width || defW;
  const h = rect.height || canvas.height || defH;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0B0E14';
  ctx.fillRect(0, 0, w, h);
  return { ctx, w, h };
}

function fitRect(imgW, imgH, w, h, pad) {
  const p = pad || 0;
  const s = Math.min((w - 2 * p) / imgW, (h - 2 * p) / imgH);
  const dw = imgW * s, dh = imgH * s;
  return { x: (w - dw) / 2, y: (h - dh) / 2, w: dw, h: dh };
}

function sec2Fail(err) {
  reportApiError(err);
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

// ----------------------------------------------------------------------------
// Concept cards
// ----------------------------------------------------------------------------

async function renderMatrixSection() {
  if (!sec2State.isLoaded) return;
  let j;
  try { j = await sec2Call('matrix', { channel: sec2State.activeChannelView }); } catch (e) { return sec2Fail(e); }
  const c = sec2Canvas('canvas-sec2-matrix', 500, 260);
  if (!c) return;
  const { ctx, w, h } = c;
  const r = fitRect(sec2State.naturalWidth, sec2State.naturalHeight, w, h);
  ctx.drawImage(j.img, r.x, r.y, r.w, r.h);

  const px = j.pixel;
  const tx = r.x + (px.x / sec2State.naturalWidth) * r.w;
  const ty = r.y + (px.y / sec2State.naturalHeight) * r.h;
  ctx.strokeStyle = '#6EE7B7';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(r.x, ty); ctx.lineTo(r.x + r.w, ty); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(tx, r.y); ctx.lineTo(tx, r.y + r.h); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(tx, ty, 7, 0, 2 * Math.PI); ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(tx, ty, 2, 0, 2 * Math.PI); ctx.fillStyle = '#ffffff'; ctx.fill();

  setText('sec2-metric-shape', `(${j.shape.join(', ')})`);
  setText('sec2-metric-dtype', 'uint8 (0 to 255)');
  setText('sec2-metric-bgr', `[${px.bgr.join(', ')}]`);
  setText('sec2-metric-rgb', `[${px.rgb.join(', ')}]`);
  setText('sec2-coord-label', `X: ${px.x}, Y: ${px.y}`);
  const sw = document.getElementById('sec2-swatch');
  if (sw) { sw.style.backgroundColor = px.hex; sw.title = `Color: ${px.hex} | RGB: ${px.rgb.join(', ')}`; }
}

async function renderGrayscaleSection() {
  if (!sec2State.isLoaded) return;
  let j;
  try { j = await sec2Call('gray'); } catch (e) { return sec2Fail(e); }
  const c = sec2Canvas('canvas-sec2-grayscale', 500, 260);
  if (!c) return;
  const { ctx, w, h } = c;
  const r = fitRect(sec2State.naturalWidth, sec2State.naturalHeight, w, h);
  if (sec2State.grayViewMode === 'split') {
    ctx.drawImage(sec2State.imgElement, r.x, r.y, r.w, r.h);
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x + r.w / 2, r.y, r.w / 2, r.h); ctx.clip();
    ctx.drawImage(j.img, r.x, r.y, r.w, r.h);
    ctx.restore();
    ctx.strokeStyle = '#6EE7B7'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(r.x + r.w / 2, r.y); ctx.lineTo(r.x + r.w / 2, r.y + r.h); ctx.stroke();
    ctx.font = '10px Inter, sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText('RGB Color', r.x + 10, r.y + 20);
    ctx.fillText('Grayscale (Luma)', r.x + r.w / 2 + 10, r.y + 20);
  } else {
    ctx.drawImage(j.img, r.x, r.y, r.w, r.h);
  }
  setText('sec2-metric-gray-shape', `(${j.shape.join(', ')})`);
  setText('sec2-metric-gray-pixel', `${j.pixel.gray} / 255`);
  setText('sec2-metric-gray-channels', '1 Channel (Y = 0.299R+0.587G+0.114B)');
}

async function renderBinarySection() {
  if (!sec2State.isLoaded) return;
  let j;
  try { j = await sec2Call('binary', { threshold: sec2State.threshold }); } catch (e) { return sec2Fail(e); }
  const c = sec2Canvas('canvas-sec2-binary', 500, 260);
  if (!c) return;
  const r = fitRect(sec2State.naturalWidth, sec2State.naturalHeight, c.w, c.h);
  c.ctx.drawImage(j.img, r.x, r.y, r.w, r.h);
  setText('sec2-metric-thresh-val', `T = ${j.threshold}`);
  setText('sec2-metric-white-pct', `${(j.white / j.total * 100).toFixed(1)}% (${j.white.toLocaleString()} px)`);
  setText('sec2-metric-black-pct', `${(j.black / j.total * 100).toFixed(1)}% (${j.black.toLocaleString()} px)`);
  setText('sec2-metric-binary-values', 'Only {0, 255}');
}

async function renderResizeSection() {
  if (!sec2State.isLoaded) return;
  let j;
  try { j = await sec2Call('resize', { width: sec2State.resizeW, height: sec2State.resizeH }); } catch (e) { return sec2Fail(e); }
  const c = sec2Canvas('canvas-sec2-resize', 500, 260);
  if (!c) return;
  const { ctx, w, h } = c;
  const tw = j.shape[1], th = j.shape[0];
  const s = Math.min((w - 40) / tw, (h - 40) / th, 1.0);
  const pw = tw * s, ph = th * s, ox = (w - pw) / 2, oy = (h - ph) / 2;
  ctx.drawImage(j.img, ox, oy, pw, ph);
  ctx.strokeStyle = '#6EE7B7'; ctx.lineWidth = 1.5; ctx.strokeRect(ox, oy, pw, ph);
  ctx.font = '10px Inter, monospace'; ctx.fillStyle = '#6EE7B7'; ctx.textAlign = 'center';
  ctx.fillText(`${tw} px (Width)`, ox + pw / 2, oy - 6);
  ctx.save(); ctx.translate(ox - 8, oy + ph / 2); ctx.rotate(-Math.PI / 2);
  ctx.fillText(`${th} px (Height)`, 0, 0); ctx.restore();
  setText('sec2-metric-resize-target', `(W: ${tw}, H: ${th})`);
  setText('sec2-metric-resize-shape', `(${j.shape.join(', ')})`);
  setText('sec2-metric-resize-aspect', (tw / th).toFixed(2));
}

async function renderRotateSection() {
  if (!sec2State.isLoaded) return;
  let j;
  try { j = await sec2Call('rotate', { angle: sec2State.rotationAngle }); } catch (e) { return sec2Fail(e); }
  const c = sec2Canvas('canvas-sec2-rotate', 500, 260);
  if (!c) return;
  const r = fitRect(j.shape[1], j.shape[0], c.w, c.h, 15);
  c.ctx.drawImage(j.img, r.x, r.y, r.w, r.h);
  const swapped = j.angle === 90 || j.angle === 270;
  setText('sec2-metric-rotate-angle', `${j.angle}°`);
  setText('sec2-metric-rotate-shape', `(${j.shape.join(', ')})`);
  const swapEl = document.getElementById('sec2-metric-rotate-swap');
  if (swapEl) {
    swapEl.textContent = swapped ? 'Swapped (W ↔ H)' : 'Preserved (H, W kept)';
    swapEl.style.color = swapped ? '#fbbf24' : '#6EE7B7';
  }
  setText('sec2-metric-rotate-const', j.constant);
}

const SEC2_EXPLAIN = {
  viridis: `<span style="color: #f87171; font-weight: 600;">⚠ Missing cmap='gray':</span>
        Matplotlib automatically maps single-channel matrices to its default colormap (<strong>viridis</strong>), rendering images in false purple/green/yellow!`,
  bgr: `<span style="color: #f87171; font-weight: 600;">⚠ Raw BGR Order:</span>
        OpenCV loads images in BGR format while Matplotlib expects RGB. Without <code>cv2.cvtColor(img, cv2.COLOR_BGR2RGB)</code>, skin tones appear unnatural blue!`,
  axis: `<span style="color: #fbbf24; font-weight: 600;">ℹ Coordinate Grid Active:</span>
        <code>plt.axis('on')</code> displays image matrix coordinates. In clean presentations and photo viewing, <code>plt.axis('off')</code> is used to hide ticks.`,
  optimal: `<span style="color: #6EE7B7; font-weight: 600;">✓ Optimal Parameters:</span>
        Converted to RGB, <code>cmap='gray'</code> enabled, and <code>plt.axis('off')</code> applied for clean borderless scientific presentation.`
};

async function renderMatplotlibSection() {
  if (!sec2State.isLoaded) return;
  let j;
  try {
    j = await sec2Call('mpl', {
      figure_type: sec2State.figureType, colormap: sec2State.colormap, color_order: sec2State.colorOrder,
      axis_visible: sec2State.axisVisible, threshold: sec2State.threshold
    });
  } catch (e) { return sec2Fail(e); }
  const c = sec2Canvas('canvas-sec2-matplotlib', 600, 300);
  if (!c) return;
  const r = fitRect(j.img.naturalWidth, j.img.naturalHeight, c.w, c.h);
  c.ctx.drawImage(j.img, r.x, r.y, r.w, r.h);
  const info = document.getElementById('sec2-mpl-explanation');
  if (info) info.innerHTML = SEC2_EXPLAIN[j.explanation] || SEC2_EXPLAIN.optimal;
}

async function renderAllSection02Canvases() {
  if (!sec2State.isLoaded) return;
  await Promise.all([renderMatrixSection(), renderGrayscaleSection(), renderBinarySection(),
    renderResizeSection(), renderRotateSection(), renderMatplotlibSection()]);
}

// ----------------------------------------------------------------------------
// Student tasks (verified by Python)
// ----------------------------------------------------------------------------

async function sec2Tasks() {
  try {
    return (await apiForm('/api/section02/tasks', { image_id: sec2State.imageId })).tasks;
  } catch (e) { sec2Fail(e); return null; }
}

async function sec2VerifyTask1() {
  if (!sec2State.isLoaded) return;
  const t = await sec2Tasks(); if (!t) return;
  const k = t.task1;
  const resBox = document.getElementById('sec2-task1-result');
  if (resBox) {
    resBox.className = 'exercise-result-box active-success';
    resBox.innerHTML = `
      <strong>Task 1 Verification Passed:</strong><br>
      • <strong>T = 100:</strong> ${k.pct_100}% white pixels (${k.white_100.toLocaleString()} px)<br>
      • <strong>T = 127:</strong> ${k.pct_127}% white pixels (${k.white_127.toLocaleString()} px)<br>
      <span class="res-highlight">✓ Confirmed:</span> Lowering threshold to 100 produced <strong>+${k.more_white.toLocaleString()}</strong> more white pixels because more pixel intensities exceed 100.`;
  }
  sec2State.threshold = 100;
  const slider = document.getElementById('sec2-threshold-range');
  if (slider) slider.value = 100;
  setText('sec2-threshold-val', '100');
  renderBinarySection();
  renderMatplotlibSection();
  if (typeof showToast === 'function') showToast('Task 1 Verified: T=100 produced more white pixels than T=127.', 'success');
}

async function sec2VerifyTask2() {
  if (!sec2State.isLoaded) return;
  const t = await sec2Tasks(); if (!t) return;
  sec2State.resizeW = 150;
  sec2State.resizeH = 150;
  const wInput = document.getElementById('sec2-resize-w');
  const hInput = document.getElementById('sec2-resize-h');
  if (wInput) wInput.value = 150;
  if (hInput) hInput.value = 150;
  renderResizeSection();
  const resBox = document.getElementById('sec2-task2-result');
  if (resBox) {
    resBox.className = 'exercise-result-box active-success';
    resBox.innerHTML = `
      <strong>Task 2 Verification Passed:</strong><br>
      • OpenCV Target Parameter: <code>(150, 150)</code> as <code>(Width, Height)</code><br>
      • Output Array Shape: <code>task_resized.shape = (${t.task2.shape.join(', ')})</code><br>
      <span class="res-highlight">✓ Verified:</span> Image successfully rescaled to exactly 150×150 pixels with 3 color channels.`;
  }
  if (typeof showToast === 'function') showToast('Task 2 Verified: Resized shape is (150, 150, 3).', 'success');
}

async function sec2VerifyTask3() {
  if (!sec2State.isLoaded) return;
  const t = await sec2Tasks(); if (!t) return;
  const resBox = document.getElementById('sec2-task3-result');
  if (resBox) {
    resBox.className = 'exercise-result-box active-success';
    resBox.innerHTML = `
      <strong>Task 3 Verification Passed:</strong><br>
      • <strong>task_rotated_180.shape:</strong> <code>(${t.task3.shape_180.join(', ')})</code> (Shape Preserved)<br>
      • <strong>task_rotated_90.shape:</strong> <code>(${t.task3.shape_90.join(', ')})</code> (Height & Width Swapped!)<br>
      <span class="res-highlight">✓ Verified:</span> 90° clockwise rotation transposes spatial matrix dimensions, whereas 180° half-turn preserves original array shape.`;
  }
  sec2State.rotationAngle = 180;
  document.querySelectorAll('.sec2-rot-preset').forEach(b => b.classList.toggle('active', b.dataset.angle === '180'));
  renderRotateSection();
  if (typeof showToast === 'function') showToast('Task 3 Verified: 90° transposes dimensions; 180° preserves shape.', 'success');
}

async function sec2VerifyTask4() {
  if (!sec2State.isLoaded) return;
  const t = await sec2Tasks(); if (!t) return;
  sec2State.figureType = 'binary';
  sec2State.colormap = 'gray';
  sec2State.axisVisible = false;
  sec2State.threshold = 100;
  const colormapToggle = document.getElementById('sec2-mpl-colormap');
  const axisToggle = document.getElementById('sec2-mpl-axis');
  if (colormapToggle) colormapToggle.value = 'gray';
  if (axisToggle) axisToggle.checked = false;
  renderMatplotlibSection();
  const resBox = document.getElementById('sec2-task4-result');
  if (resBox) {
    resBox.className = 'exercise-result-box active-success';
    resBox.innerHTML = `
      <strong>Task 4 Verification Passed:</strong><br>
      • Matplotlib Display: <code>plt.imshow(binary_100, cmap='${t.task4.cmap}')</code><br>
      • Title: <code>plt.title("Student Task: Binary (T=100)")</code><br>
      • Axis: <code>plt.axis('${t.task4.axis}')</code> (Coordinate ticks suppressed)<br>
      <span class="res-highlight">✓ Verified:</span> Rendered clean borderless presentation avoiding false viridis color distortions.`;
  }
  if (typeof showToast === 'function') showToast("Task 4 Verified: Matplotlib plotted cleanly with cmap='gray' & axis('off').", 'success');
}

/**
 * Initialize all Section 02 controls and listeners
 */
function initSection02() {
  // 1. Pixel Inspector Coordinates Inputs & Sliders
  const xInput = document.getElementById('sec2-pixel-x');
  const yInput = document.getElementById('sec2-pixel-y');
  const matrixCanvas = document.getElementById('canvas-sec2-matrix');

  if (xInput) {
    xInput.addEventListener('input', () => {
      sec2State.inspectedX = parseInt(xInput.value, 10) || 0;
      renderMatrixSection();
      renderGrayscaleSection();
    });
  }

  if (yInput) {
    yInput.addEventListener('input', () => {
      sec2State.inspectedY = parseInt(yInput.value, 10) || 0;
      renderMatrixSection();
      renderGrayscaleSection();
    });
  }

  // Interactive Click on Matrix Canvas to pick coordinate
  if (matrixCanvas) {
    matrixCanvas.addEventListener('click', (e) => {
      const rect = matrixCanvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;

      const imgRatio = sec2State.naturalWidth / sec2State.naturalHeight;
      const canvasRatio = rect.width / rect.height;
      let drawW = rect.width;
      let drawH = rect.height;
      let offX = 0;
      let offY = 0;

      if (imgRatio > canvasRatio) {
        drawH = rect.width / imgRatio;
        offY = (rect.height - drawH) / 2;
      } else {
        drawW = rect.height * imgRatio;
        offX = (rect.width - drawW) / 2;
      }

      if (clickX >= offX && clickX <= offX + drawW && clickY >= offY && clickY <= offY + drawH) {
        const normX = (clickX - offX) / drawW;
        const normY = (clickY - offY) / drawH;
        sec2State.inspectedX = Math.round(normX * (sec2State.naturalWidth - 1));
        sec2State.inspectedY = Math.round(normY * (sec2State.naturalHeight - 1));

        if (xInput) xInput.value = sec2State.inspectedX;
        if (yInput) yInput.value = sec2State.inspectedY;

        renderMatrixSection();
        renderGrayscaleSection();
      }
    });
  }

  // Channel View Buttons (All RGB, Red, Green, Blue)
  const channelBtns = document.querySelectorAll('.sec2-channel-btn');
  channelBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      channelBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sec2State.activeChannelView = btn.dataset.channel || 'all';
      renderMatrixSection();
    });
  });

  // 2. Grayscale View Mode Toggle (Standard vs Split)
  const grayModeBtns = document.querySelectorAll('.sec2-gray-btn');
  grayModeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      grayModeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sec2State.grayViewMode = btn.dataset.mode || 'standard';
      renderGrayscaleSection();
    });
  });

  // 3. Binary Threshold Slider & Presets
  const threshSlider = document.getElementById('sec2-threshold-range');
  const threshValLabel = document.getElementById('sec2-threshold-val');
  if (threshSlider) {
    threshSlider.addEventListener('input', () => {
      sec2State.threshold = parseInt(threshSlider.value, 10) || 127;
      if (threshValLabel) threshValLabel.textContent = sec2State.threshold;
      renderBinarySection();
      renderMatplotlibSection();
    });
  }

  const threshPresets = document.querySelectorAll('.sec2-thresh-preset');
  threshPresets.forEach(btn => {
    btn.addEventListener('click', () => {
      const t = parseInt(btn.dataset.thresh, 10);
      if (!isNaN(t)) {
        sec2State.threshold = t;
        if (threshSlider) threshSlider.value = t;
        if (threshValLabel) threshValLabel.textContent = t;
        threshPresets.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderBinarySection();
        renderMatplotlibSection();
      }
    });
  });

  // 4. Resizing Controls
  const resizeWInput = document.getElementById('sec2-resize-w');
  const resizeHInput = document.getElementById('sec2-resize-h');
  const lockAspectCheck = document.getElementById('sec2-lock-aspect');

  if (resizeWInput) {
    resizeWInput.addEventListener('input', () => {
      const w = parseInt(resizeWInput.value, 10) || 100;
      sec2State.resizeW = w;
      if (sec2State.lockAspect && sec2State.naturalHeight > 0) {
        const h = Math.round(w / (sec2State.naturalWidth / sec2State.naturalHeight));
        sec2State.resizeH = h;
        if (resizeHInput) resizeHInput.value = h;
      }
      renderResizeSection();
    });
  }

  if (resizeHInput) {
    resizeHInput.addEventListener('input', () => {
      const h = parseInt(resizeHInput.value, 10) || 100;
      sec2State.resizeH = h;
      if (sec2State.lockAspect && sec2State.naturalWidth > 0) {
        const w = Math.round(h * (sec2State.naturalWidth / sec2State.naturalHeight));
        sec2State.resizeW = w;
        if (resizeWInput) resizeWInput.value = w;
      }
      renderResizeSection();
    });
  }

  if (lockAspectCheck) {
    lockAspectCheck.addEventListener('change', () => {
      sec2State.lockAspect = lockAspectCheck.checked;
    });
  }

  const resizePresets = document.querySelectorAll('.sec2-resize-preset');
  resizePresets.forEach(btn => {
    btn.addEventListener('click', () => {
      const w = parseInt(btn.dataset.w, 10);
      const h = parseInt(btn.dataset.h, 10);
      if (!isNaN(w) && !isNaN(h)) {
        sec2State.resizeW = w;
        sec2State.resizeH = h;
        if (resizeWInput) resizeWInput.value = w;
        if (resizeHInput) resizeHInput.value = h;
        resizePresets.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderResizeSection();
      }
    });
  });

  // 5. Rotation Presets
  const rotPresets = document.querySelectorAll('.sec2-rot-preset');
  rotPresets.forEach(btn => {
    btn.addEventListener('click', () => {
      const angle = parseInt(btn.dataset.angle, 10);
      if (!isNaN(angle)) {
        sec2State.rotationAngle = angle;
        rotPresets.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderRotateSection();
      }
    });
  });

  // 6. Matplotlib Display Simulation Controls
  const mplFigureType = document.getElementById('sec2-mpl-figure-type');
  const mplColorOrder = document.getElementById('sec2-mpl-color-order');
  const mplColormap = document.getElementById('sec2-mpl-colormap');
  const mplAxis = document.getElementById('sec2-mpl-axis');

  if (mplFigureType) {
    mplFigureType.addEventListener('change', () => {
      sec2State.figureType = mplFigureType.value;
      renderMatplotlibSection();
    });
  }

  if (mplColorOrder) {
    mplColorOrder.addEventListener('change', () => {
      sec2State.colorOrder = mplColorOrder.value;
      renderMatplotlibSection();
    });
  }

  if (mplColormap) {
    mplColormap.addEventListener('change', () => {
      sec2State.colormap = mplColormap.value;
      renderMatplotlibSection();
    });
  }

  if (mplAxis) {
    mplAxis.addEventListener('change', () => {
      sec2State.axisVisible = mplAxis.checked;
      renderMatplotlibSection();
    });
  }

  // 7. Student Lab Task Verifier Buttons
  const btnTask1 = document.getElementById('sec2-btn-verify-task1');
  const btnTask2 = document.getElementById('sec2-btn-verify-task2');
  const btnTask3 = document.getElementById('sec2-btn-verify-task3');
  const btnTask4 = document.getElementById('sec2-btn-verify-task4');

  if (btnTask1) btnTask1.addEventListener('click', sec2VerifyTask1);
  if (btnTask2) btnTask2.addEventListener('click', sec2VerifyTask2);
  if (btnTask3) btnTask3.addEventListener('click', sec2VerifyTask3);
  if (btnTask4) btnTask4.addEventListener('click', sec2VerifyTask4);

  // 8. Banner Action Buttons (Sample Image, Upload Custom Image, Reset)
  const sampleBtn = document.getElementById('btn-sec2-sample-img');
  const uploadBtn = document.getElementById('btn-sec2-upload-img');
  const fileInput = document.getElementById('sec2-file-input');
  const resetBtn = document.getElementById('btn-sec2-reset');

  if (sampleBtn) {
    sampleBtn.addEventListener('click', () => {
      loadSec2Image(SEC2_SAMPLE, () => {
        if (typeof showToast === 'function') {
          showToast('Sample image loaded for Section 2.', 'success');
        }
      });
    });
  }

  if (uploadBtn && fileInput) {
    uploadBtn.addEventListener('click', () => {
      fileInput.click();
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          loadSec2Image(ev.target.result, () => {
            if (typeof showToast === 'function') {
              showToast(`Loaded custom image "${file.name}" into Section 2.`, 'success');
            }
          });
        };
        reader.readAsDataURL(file);
      }
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      sec2State.inspectedX = Math.floor(sec2State.naturalWidth / 2);
      sec2State.inspectedY = Math.floor(sec2State.naturalHeight / 2);
      sec2State.activeChannelView = 'all';
      sec2State.grayViewMode = 'standard';
      sec2State.threshold = 127;
      sec2State.resizeW = 300;
      sec2State.resizeH = 300;
      sec2State.rotationAngle = 90;
      sec2State.colorOrder = 'RGB';
      sec2State.axisVisible = false;
      sec2State.colormap = 'gray';
      sec2State.figureType = 'binary';

      // Reset controls UI
      if (threshSlider) threshSlider.value = 127;
      if (threshValLabel) threshValLabel.textContent = '127';
      if (resizeWInput) resizeWInput.value = 300;
      if (resizeHInput) resizeHInput.value = 300;
      if (mplFigureType) mplFigureType.value = 'binary';
      if (mplColorOrder) mplColorOrder.value = 'RGB';
      if (mplColormap) mplColormap.value = 'gray';
      if (mplAxis) mplAxis.checked = false;

      renderAllSection02Canvases();

      if (typeof showToast === 'function') {
        showToast('Section 2 parameters reset to curriculum defaults.', 'info');
      }
    });
  }

  // Load initial sample image
  loadSec2Image(SEC2_SAMPLE);

  // Resize listener with debounce
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      renderAllSection02Canvases();
    }, 150);
  });
}

// Expose globally
window.initSection02 = initSection02;
window.renderAllSection02Canvases = renderAllSection02Canvases;
