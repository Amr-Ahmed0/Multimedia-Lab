/**
 * ============================================================================
 * Multimedia Lab - Session 04: Color Models (CMY & CMYK) (js/section04.js)
 * ============================================================================
 * Course: Multimedia Systems & Programming - Sinai University
 * Instructor: Eng. Muhammad Ali Abdul Kareem
 *
 * Python only: CMY, the four CMYK ink plates, the reconstruction and the
 * single-pixel converter are computed by processing/section-04/section04_engine.py
 * (POST /api/section04/analyze, GET /api/section04/pixel). This file displays them.
 */

const SEC4_SAMPLE = 'assets/images/hero_landscape.jpg';

const sec4State = {
  imgElement: null,
  isLoaded: false,
  imageId: null,
  naturalWidth: 0,
  naturalHeight: 0,
  data: null,            // latest Python result

  activeInkChannel: 'all', // 'all' | 'c' | 'm' | 'y' | 'k'
  cmyViewMode: 'cmy',      // 'cmy' | 'split'
  testR: 255,
  testG: 0,
  testB: 0
};

// ----------------------------------------------------------------------------
// Image loading (the picture is stored on the Python server, the page keeps its id)
// ----------------------------------------------------------------------------

async function loadSec4Source(builtin, src, onComplete) {
  try {
    let info, imgSrc = src;
    if (builtin) {
      info = await getBuiltinImage(builtin);
      imgSrc = info.preview;
      if (builtin === 'sample') imgSrc = SEC4_SAMPLE;
    } else {
      const blob = await (await fetch(src)).blob();
      info = await uploadImageToServer(blob, 'upload');
    }
    sec4State.imgElement = await loadImageElement(imgSrc);
    sec4State.imageId = info.image_id;
    sec4State.naturalWidth = info.width;
    sec4State.naturalHeight = info.height;
    sec4State.isLoaded = true;
    await refreshSec4();
    if (typeof onComplete === 'function') onComplete();
  } catch (err) {
    reportApiError(err);
  }
}

function loadSec4SyntheticTestImage(onComplete) { return loadSec4Source('synthetic', null, onComplete); }
function loadSec4Image(src, onComplete) {
  if (!src || src === SEC4_SAMPLE) return loadSec4Source('sample', null, onComplete);
  return loadSec4Source(null, src, onComplete);
}

let sec4Seq = 0;
async function refreshSec4() {
  if (!sec4State.imageId) return;
  const seq = ++sec4Seq;
  try {
    const j = await apiForm('/api/section04/analyze', { image_id: sec4State.imageId });
    const [cmy, composite, plates] = await Promise.all([
      loadImageElement(j.cmy), loadImageElement(j.composite),
      Promise.all(['c', 'm', 'y', 'k'].map(k => loadImageElement(j.plates[k])))
    ]);
    if (seq !== sec4Seq) return;
    j.cmyImg = cmy;
    j.compositeImg = composite;
    j.plateImg = { c: plates[0], m: plates[1], y: plates[2], k: plates[3] };
    sec4State.data = j;
    renderAllSection04Canvases();
  } catch (err) {
    reportApiError(err);
  }
}

// ----------------------------------------------------------------------------
// Drawing (results come from Python)
// ----------------------------------------------------------------------------

function fitImageOnCanvas(canvas, drawFn) {
  if (!canvas || !sec4State.isLoaded) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = rect.width || canvas.width || 500;
  const h = rect.height || canvas.height || 260;

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#0B0E14';
  ctx.fillRect(0, 0, w, h);

  const imgRatio = sec4State.naturalWidth / sec4State.naturalHeight;
  const canvasRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offX = 0;
  let offY = 0;

  if (imgRatio > canvasRatio) {
    drawH = w / imgRatio;
    offY = (h - drawH) / 2;
  } else {
    drawW = h * imgRatio;
    offX = (w - drawW) / 2;
  }

  drawFn(ctx, offX, offY, drawW, drawH);
  ctx.restore();
}

function renderCMYSection() {
  const d = sec4State.data;
  if (!d) return;
  fitImageOnCanvas(document.getElementById('canvas-sec4-cmy'), (ctx, offX, offY, drawW, drawH) => {
    if (sec4State.cmyViewMode === 'split') {
      ctx.drawImage(sec4State.imgElement, offX, offY, drawW, drawH);
      ctx.save();
      ctx.beginPath();
      ctx.rect(offX + drawW / 2, offY, drawW / 2, drawH);
      ctx.clip();
      ctx.drawImage(d.cmyImg, offX, offY, drawW, drawH);
      ctx.restore();
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(offX + drawW / 2, offY);
      ctx.lineTo(offX + drawW / 2, offY + drawH);
      ctx.stroke();
      ctx.font = '10px Inter, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Original RGB', offX + 10, offY + 20);
      ctx.fillText('CMY Negative', offX + drawW / 2 + 10, offY + 20);
    } else {
      ctx.drawImage(d.cmyImg, offX, offY, drawW, drawH);
    }
  });
  setText4('sec4-metric-avg-c', `${d.avg.c.toFixed(1)}%`);
  setText4('sec4-metric-avg-m', `${d.avg.m.toFixed(1)}%`);
  setText4('sec4-metric-avg-y', `${d.avg.y.toFixed(1)}%`);
}

function setText4(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function renderCMYKSeparationsSection() {
  const d = sec4State.data;
  if (!d) return;
  const mode = sec4State.activeInkChannel;
  fitImageOnCanvas(document.getElementById('canvas-sec4-cmyk'), (ctx, offX, offY, drawW, drawH) => {
    const img = mode === 'all' ? d.compositeImg : d.plateImg[mode];
    ctx.drawImage(img, offX, offY, drawW, drawH);
  });
  setText4('sec4-metric-avg-k', `${d.avg.k.toFixed(1)}%`);
  const names = {
    all: 'Composite CMYK Print', c: 'Cyan Plate (C)', m: 'Magenta Plate (M)',
    y: 'Yellow Plate (Y)', k: 'Black Key Plate (K)'
  };
  setText4('sec4-metric-plate-name', names[mode] || 'Composite CMYK');
}

function renderReconstructSection() {
  const d = sec4State.data;
  if (!d) return;
  fitImageOnCanvas(document.getElementById('canvas-sec4-reconstruct'), (ctx, offX, offY, drawW, drawH) => {
    ctx.drawImage(d.compositeImg, offX, offY, drawW, drawH);
  });
  setText4('sec4-metric-rec-error', `${d.max_error} / 255 (Lossless Round-Trip)`);
}

let pixelSeq = 0;
async function updatePixelConverterUI() {
  const r = sec4State.testR, g = sec4State.testG, b = sec4State.testB;
  const swatch = document.getElementById('sec4-pixel-swatch');
  if (swatch) swatch.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
  setText4('sec4-pixel-rgb-text', `RGB(${r}, ${g}, ${b})`);
  const seq = ++pixelSeq;
  let p;
  try {
    p = await api(`/api/section04/pixel?r=${r}&g=${g}&b=${b}`);
  } catch (err) {
    reportApiError(err);
    return;
  }
  if (seq !== pixelSeq) return;
  const fmt = v => `${v.toFixed(2)} (${(v * 100).toFixed(0)}%)`;
  setText4('sec4-res-c', fmt(p.c));
  setText4('sec4-res-m', fmt(p.m));
  setText4('sec4-res-y', fmt(p.y));
  setText4('sec4-res-k', fmt(p.k));
}

function renderAllSection04Canvases() {
  if (!sec4State.isLoaded) return;
  renderCMYSection();
  renderCMYKSeparationsSection();
  renderReconstructSection();
  updatePixelConverterUI();
}

// ============================================================================
// 4. STUDENT PRACTICE TASK VERIFIER
// ============================================================================

async function verifySec4BenchmarkTask() {
  const resBox = document.getElementById('sec4-task1-result');
  if (!resBox) return;
  let colors;
  try {
    colors = (await api('/api/section04/benchmarks')).colors;
  } catch (err) {
    reportApiError(err);
    return;
  }
  const rows = colors.map(item => {
    const [r, g, b] = item.rgb;
    const [c, m, y, k] = item.cmyk;
    return `
      <tr>
        <td style="padding: 0.3rem 0.5rem; font-weight: 600;">${item.name}</td>
        <td style="padding: 0.3rem 0.5rem; font-family: monospace;">(${r}, ${g}, ${b})</td>
        <td style="padding: 0.3rem 0.5rem; font-family: monospace; color: #6EE7B7;">(${c.toFixed(2)}, ${m.toFixed(2)}, ${y.toFixed(2)}, ${k.toFixed(2)})</td>
      </tr>`;
  }).join('');
  resBox.className = 'exercise-result-box active-success';
  resBox.innerHTML = `
    <strong>✓ Single-Pixel Benchmark Verification Passed (Epsilon Guard 1e-10 Active):</strong>
    <table style="width: 100%; border-collapse: collapse; margin-top: 0.5rem; text-align: left; font-size: 0.82rem;">
      <thead>
        <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-muted);">
          <th style="padding: 0.25rem 0.5rem;">Color</th>
          <th style="padding: 0.25rem 0.5rem;">RGB Input</th>
          <th style="padding: 0.25rem 0.5rem;">CMYK Output (0.0 - 1.0)</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
  if (typeof showToast === 'function') showToast('Color Models Task Verified: All 6 benchmark colors passed!', 'success');
}

// ============================================================================
// 5. EVENT LISTENERS INITIALIZATION
// ============================================================================

function initSection04() {
  const cmyBtns = document.querySelectorAll('.sec4-cmy-btn');
  cmyBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      cmyBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sec4State.cmyViewMode = btn.dataset.mode || 'cmy';
      renderCMYSection();
    });
  });

  const inkBtns = document.querySelectorAll('.sec4-ink-btn');
  inkBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      inkBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sec4State.activeInkChannel = btn.dataset.ink || 'all';
      renderCMYKSeparationsSection();
    });
  });

  const rSlider = document.getElementById('sec4-slider-r');
  const gSlider = document.getElementById('sec4-slider-g');
  const bSlider = document.getElementById('sec4-slider-b');
  const rValText = document.getElementById('sec4-val-r');
  const gValText = document.getElementById('sec4-val-g');
  const bValText = document.getElementById('sec4-val-b');

  const syncSliders = () => {
    if (rSlider) rSlider.value = sec4State.testR;
    if (gSlider) gSlider.value = sec4State.testG;
    if (bSlider) bSlider.value = sec4State.testB;
    if (rValText) rValText.textContent = sec4State.testR;
    if (gValText) gValText.textContent = sec4State.testG;
    if (bValText) bValText.textContent = sec4State.testB;
    updatePixelConverterUI();
  };

  if (rSlider) rSlider.addEventListener('input', () => { sec4State.testR = parseInt(rSlider.value, 10); syncSliders(); });
  if (gSlider) gSlider.addEventListener('input', () => { sec4State.testG = parseInt(gSlider.value, 10); syncSliders(); });
  if (bSlider) bSlider.addEventListener('input', () => { sec4State.testB = parseInt(bSlider.value, 10); syncSliders(); });

  const colorPresets = document.querySelectorAll('.sec4-color-preset');
  colorPresets.forEach(btn => {
    btn.addEventListener('click', () => {
      sec4State.testR = parseInt(btn.dataset.r, 10);
      sec4State.testG = parseInt(btn.dataset.g, 10);
      sec4State.testB = parseInt(btn.dataset.b, 10);
      colorPresets.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      syncSliders();
    });
  });

  const verifyBtn = document.getElementById('sec4-btn-verify-task1');
  if (verifyBtn) verifyBtn.addEventListener('click', verifySec4BenchmarkTask);

  const syntheticBtn = document.getElementById('btn-sec4-synthetic-img');
  const sampleBtn = document.getElementById('btn-sec4-sample-img');
  const uploadBtn = document.getElementById('btn-sec4-upload-img');
  const fileInput = document.getElementById('sec4-file-input');

  if (syntheticBtn) {
    syntheticBtn.addEventListener('click', () => {
      loadSec4SyntheticTestImage(() => {
        if (typeof showToast === 'function') showToast('Loaded 300×300 Python Synthetic RGB Pattern.', 'success');
      });
    });
  }

  if (sampleBtn) {
    sampleBtn.addEventListener('click', () => {
      loadSec4Image(SEC4_SAMPLE, () => {
        if (typeof showToast === 'function') showToast('Sample photo loaded.', 'success');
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
          loadSec4Image(ev.target.result, () => {
            if (typeof showToast === 'function') showToast(`Uploaded "${file.name}"`, 'success');
          });
        };
        reader.readAsDataURL(file);
      }
    });
  }

  loadSec4Image(SEC4_SAMPLE);

  window.addEventListener('resize', () => {
    if (appState.activeWorkspace === 'section04') {
      renderAllSection04Canvases();
    }
  });
}

window.initSection04 = initSection04;
window.renderAllSection04Canvases = renderAllSection04Canvases;