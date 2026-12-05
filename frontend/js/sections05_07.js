/* ==========================================================================
   Sessions 05-07: Quantization, DCT/IDCT, Wavelet Transform
   Builds each workspace, calls the FastAPI backend, shows the results.
   Also adds a "Lecture slides" button for sessions 01-07.
   ========================================================================== */

const LAB_BACKEND = (location.protocol.startsWith('http')) ? location.origin : 'http://localhost:8000';

const LAB_SECTIONS = {
  'section-05': {
    num: '05', title: 'Image Quantization',
    sub: 'Reduce an image to 2^bits levels with np.linspace + np.digitize',
    desc: 'Pick the bit depths. Fewer bits means fewer gray/colour levels, more banding and a lower PSNR. Matches Session 07 of the course site.',
    endpoint: '/api/section05/quantize',
    controls: `<div class="lab-ctrl"><span class="lab-label">Bit depths</span>
      ${[8, 7, 6, 5, 4, 3, 2, 1].map(b => `<label class="lab-chip"><input type="checkbox" class="lab-bit" value="${b}" ${[5, 4, 3, 2, 1].includes(b) ? 'checked' : ''}> ${b}-bit</label>`).join('')}</div>`,
    params: ws => {
      const bits = [...ws.querySelectorAll('.lab-bit:checked')].map(c => c.value);
      if (!bits.length) throw new Error('Pick at least one bit depth');
      return { bits: bits.join(',') };
    },
    render: (j, out) => {
      out.append(labCard('Original (8-bit)', j.original, `${j.shape[1]}x${j.shape[0]} px`));
      j.results.forEach(r => out.append(labCard(`${r.bits}-bit (${r.levels} levels)`, r.image,
        `levels used ${r.levels_used} | PSNR ${r.psnr} dB`)));
    }
  },
  'section-06': {
    num: '06', title: 'DCT and IDCT',
    sub: '8x8 block Discrete Cosine Transform, thresholding and reconstruction',
    desc: 'The image is cut into 8x8 blocks, shifted by -128 and transformed with cv2.dct. Coefficients smaller than T are zeroed, then cv2.idct rebuilds the image. Matches Session 08 of the course site.',
    endpoint: '/api/section06/dct',
    controls: `<div class="lab-ctrl"><label class="lab-label" for="lab06-t">Threshold T: <b id="lab06-tv">10</b></label>
      <input type="range" id="lab06-t" class="lab-range" min="0" max="100" step="1" value="10"></div>`,
    init: ws => { const r = ws.querySelector('#lab06-t'); r.addEventListener('input', () => ws.querySelector('#lab06-tv').textContent = r.value); },
    params: ws => ({ threshold: ws.querySelector('#lab06-t').value }),
    render: (j, out) => {
      out.append(labCard('Original (gray)', j.original, `${j.shape[1]}x${j.shape[0]} px (cropped to a multiple of 8)`));
      out.append(labCard('DCT after threshold (log scale)', j.dct, `zeros ${j.zeros_before} to ${j.zeros_after} (${j.zero_percent}% of coefficients)`));
      out.append(labCard('After IDCT', j.reconstructed, `T = ${j.threshold} | PSNR ${j.psnr} dB`));
    }
  },
  'section-07': {
    num: '07', title: 'Wavelet Transform',
    sub: '2D DWT with PyWavelets: cA, cH, cV, cD sub-bands and reconstruction',
    desc: 'Choose a wavelet and a level. The image splits into approximation (cA) and detail bands (horizontal, vertical, diagonal). Zeroing small detail coefficients compresses it. Matches Session 09 of the course site.',
    endpoint: '/api/section07/dwt',
    controls: `<div class="lab-ctrl"><label class="lab-label" for="lab07-w">Wavelet</label>
        <select id="lab07-w" class="lab-select">${['haar', 'db2', 'db5', 'sym4', 'coif1', 'bior2.2'].map(w => `<option ${w === 'db5' ? 'selected' : ''}>${w}</option>`).join('')}</select>
        <label class="lab-label" for="lab07-l">Level</label>
        <select id="lab07-l" class="lab-select">${[1, 2, 3, 4, 5].map(l => `<option ${l === 3 ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="lab-ctrl"><label class="lab-label" for="lab07-t">Detail threshold: <b id="lab07-tv">0</b></label>
        <input type="range" id="lab07-t" class="lab-range" min="0" max="60" step="1" value="0"></div>`,
    init: ws => { const r = ws.querySelector('#lab07-t'); r.addEventListener('input', () => ws.querySelector('#lab07-tv').textContent = r.value); },
    params: ws => ({ wavelet: ws.querySelector('#lab07-w').value, level: ws.querySelector('#lab07-l').value, threshold: ws.querySelector('#lab07-t').value }),
    render: (j, out) => {
      out.append(labCard('Original (gray)', j.original, `${j.shape[1]}x${j.shape[0]} px`));
      [['cA', 'cA (Approximation)'], ['cH', 'cH (Horizontal)'], ['cV', 'cV (Vertical)'], ['cD', 'cD (Diagonal)']]
        .forEach(([k, t]) => out.append(labCard(`${t} - level ${j.level}`, j.bands[k], j.wavelet)));
      out.append(labCard('Reconstructed (waverec2)', j.reconstructed, `PSNR ${j.psnr} dB | ${j.zero_percent}% detail coefficients zero`));
    }
  }
};

/* Lecture slides for sessions 01-07 (copied from the course site). */
const LAB_DECKS = {};
for (let i = 1; i <= 7; i++) { const n = String(i).padStart(2, '0'); LAB_DECKS['section-' + n] = `decks/section-${n}/session-${n}.html`; }

function labCard(title, src, note) {
  const d = document.createElement('div');
  d.className = 'audio-card lab-result';
  d.innerHTML = `<h3 class="audio-card-title"></h3><img alt=""><div class="audio-card-subtitle lab-note"></div>`;
  d.querySelector('h3').textContent = title;
  d.querySelector('img').src = src;
  d.querySelector('img').alt = title;
  d.querySelector('.lab-note').textContent = note || '';
  return d;
}

function buildLabWorkspace(id) {
  const c = LAB_SECTIONS[id];
  const ws = document.createElement('div');
  ws.id = `section${c.num}-workspace`;
  ws.className = 'section-lab-workspace hidden';
  ws.dataset.lab = id;
  ws.innerHTML = `
    <section class="audio-banner"><div class="audio-banner-top">
      <div class="audio-banner-info">
        <span class="course-badge">Multimedia Systems &amp; Programming</span>
        <h1 class="session-main-title">Session ${c.num}: ${c.title}</h1>
        <h2 class="session-sub-title">${c.sub}</h2>
        <p class="session-desc">${c.desc}</p>
      </div>
      <div class="audio-banner-actions">
        <button type="button" class="btn btn-primary lab-sample"><span>Sample Image</span></button>
        <button type="button" class="btn btn-secondary lab-upload"><span>Upload Image</span></button>
        <button type="button" class="btn btn-secondary lab-slides"><span>Lecture Slides</span></button>
        <input type="file" class="file-input-hidden lab-file" accept="image/png, image/jpeg, image/webp">
      </div></div></section>
    <div class="audio-card lab-panel">
      <div class="lab-controls">${c.controls}</div>
      <div class="lab-actions"><button type="button" class="btn btn-primary lab-run"><span>Run</span></button>
        <span class="lab-status" role="status" aria-live="polite">Using the built-in sample image.</span></div>
    </div>
    <div class="lab-results"></div>
    <div class="audio-card lab-slides-panel hidden"><h3 class="audio-card-title">Lecture slides</h3>
      <iframe class="lab-iframe" title="Lecture slides" loading="lazy"></iframe></div>`;
  return ws;
}

const labState = {};

async function labRun(id) {
  const c = LAB_SECTIONS[id], ws = document.querySelector(`[data-lab="${id}"]`);
  const status = ws.querySelector('.lab-status'), out = ws.querySelector('.lab-results');
  try {
    const fd = new FormData();
    const p = c.params(ws);
    Object.keys(p).forEach(k => fd.append(k, p[k]));
    if (labState[id]) fd.append('file', labState[id]);
    status.textContent = 'Processing...';
    const jres = await api(c.endpoint, { method: 'POST', body: fd });
    out.replaceChildren();
    c.render(jres, out);
    status.textContent = 'Done.';
  } catch (e) {
    status.textContent = e.message;
    if (typeof showToast === 'function' && !e.offline) showToast(status.textContent, 'error');
  }
}

function initLabWorkspaces() {
  const host = document.querySelector('.content-body');
  if (!host) return;
  Object.keys(LAB_SECTIONS).forEach(id => {
    const ws = buildLabWorkspace(id);
    host.appendChild(ws);
    const c = LAB_SECTIONS[id];
    if (c.init) c.init(ws);
    const file = ws.querySelector('.lab-file'), status = ws.querySelector('.lab-status');
    ws.querySelector('.lab-run').addEventListener('click', () => labRun(id));
    ws.querySelector('.lab-upload').addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      if (file.files[0]) { labState[id] = file.files[0]; status.textContent = 'Image: ' + file.files[0].name; labRun(id); }
    });
    ws.querySelector('.lab-sample').addEventListener('click', async () => {
      try {
        const b = await (await fetch('assets/images/hero_landscape.jpg')).blob();
        labState[id] = new File([b], 'hero_landscape.jpg', { type: b.type });
        status.textContent = 'Image: sample photo';
        labRun(id);
      } catch (e) { status.textContent = 'Could not load the sample photo.'; }
    });
    ws.querySelector('.lab-slides').addEventListener('click', () => openLabSlides(id));
  });
  initSlidesButton();
}

function openLabSlides(id) { window.open(LAB_DECKS[id], '_blank', 'noopener'); }

/* Floating "Lecture slides" button, visible on sessions 01-07. */
function initSlidesButton() {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'lab-slides-fab'; btn.className = 'btn btn-secondary hidden';
  btn.textContent = 'Lecture slides';
  btn.addEventListener('click', () => { if (btn.dataset.target) window.open(LAB_DECKS[btn.dataset.target], '_blank', 'noopener'); });
  document.body.appendChild(btn);
  const update = () => {
    const a = document.querySelector('.nav-link[data-section].active');
    const id = a && a.dataset.section;
    btn.classList.toggle('hidden', !(id && LAB_DECKS[id]));
    if (id) btn.dataset.target = id;
  };
  new MutationObserver(update).observe(document.querySelector('.sidebar-nav'), { attributes: true, subtree: true, attributeFilter: ['class'] });
  update();
}

function activateLabWorkspace(id) {
  const c = LAB_SECTIONS[id];
  appState.activeWorkspace = 'section' + c.num;
  appState.currentSection = id;
  hideAllWorkspaces();
  document.querySelector(`[data-lab="${id}"]`).classList.remove('hidden');
  ['nav-home', 'nav-images', 'nav-audio', 'nav-history'].forEach(n => { const e = document.getElementById(n); if (e) e.classList.remove('active'); });
  document.querySelectorAll('.nav-link[data-section]').forEach(l => {
    const t = l.dataset.section === id;
    l.classList.toggle('active', t);
    l.setAttribute('aria-selected', t ? 'true' : 'false');
  });
  const t = document.getElementById('header-section-title'), s = document.getElementById('header-status-text');
  if (t) t.textContent = `Session ${c.num} - ${c.title}`;
  if (s) s.textContent = `Session ${c.num} Active • Sinai University`;
  closeMobileSidebar();
  const ws = document.querySelector(`[data-lab="${id}"]`);
  if (!ws.dataset.ran) { ws.dataset.ran = '1'; labRun(id); }
}

document.addEventListener('DOMContentLoaded', initLabWorkspaces);
