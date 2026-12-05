/**
 * ============================================================================
 * Multimedia Lab - Python backend client (js/api.js)
 * ============================================================================
 * All processing runs in Python (processing/backend). This file only sends
 * requests to the FastAPI server and shows a clear message if it is offline.
 */

const API_BASE = location.protocol.startsWith('http') ? location.origin : 'http://localhost:8000';

const START_HINT = 'python processing/backend/main.py';

function showBackendOffline() {
  let bar = document.getElementById('backend-offline-banner');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'backend-offline-banner';
    bar.setAttribute('role', 'alert');
    bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#7f1d1d;color:#fff;' +
      'padding:10px 16px;font:14px/1.4 Inter,system-ui,sans-serif;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.4)';
    document.body.appendChild(bar);
  }
  const fileMode = !location.protocol.startsWith('http');
  bar.textContent = fileMode
    ? `The Python backend is required. Start it with "${START_HINT}" then open http://localhost:8000 (this page was opened as a file).`
    : `Python backend is offline. Start it with "${START_HINT}" and reload this page.`;
  bar.hidden = false;
}

function hideBackendOffline() {
  const bar = document.getElementById('backend-offline-banner');
  if (bar) bar.hidden = true;
}

/**
 * Call the backend. Returns parsed JSON. Throws Error with a readable message
 * (and shows the offline banner when the server cannot be reached).
 */
async function api(path, options) {
  let res;
  try {
    res = await fetch(API_BASE + path, options);
  } catch (err) {
    showBackendOffline();
    const e = new Error('Python backend is offline. Start it with: ' + START_HINT);
    e.offline = true;
    throw e;
  }
  hideBackendOffline();
  let data = null;
  try { data = await res.json(); } catch (e) { /* not json */ }
  if (!res.ok) {
    const detail = data && (typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail));
    throw new Error(detail || ('Server error ' + res.status));
  }
  return data;
}

function apiForm(path, fields) {
  const fd = new FormData();
  Object.keys(fields).forEach(k => { if (fields[k] !== undefined && fields[k] !== null) fd.append(k, fields[k]); });
  return api(path, { method: 'POST', body: fd });
}

/** Report an error in the UI without throwing again. */
function reportApiError(err, statusEl) {
  const msg = (err && err.message) ? err.message : String(err);
  if (statusEl) statusEl.textContent = msg;
  if (typeof showToast === 'function' && !(err && err.offline)) showToast(msg, 'error');
  return msg;
}

/** Upload a Blob/File to the server image store. Returns { image_id, width, height }. */
async function uploadImageToServer(blob, name) {
  const fd = new FormData();
  fd.append('file', blob, name || 'image.png');
  return api('/api/image/upload', { method: 'POST', body: fd });
}

/** Built-in image ('sample' | 'synthetic') that already lives on the server. */
function getBuiltinImage(name) {
  return api('/api/image/builtin/' + name);
}

/** data:/http URL -> HTMLImageElement (display only). */
function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not display the image returned by the server'));
    img.src = src;
  });
}

/** Debounce helper for slider-driven requests. */
function debounce(fn, ms) {
  let t = null;
  return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), ms); };
}

/** Check the server once at startup so the banner appears right away when it is down. */
async function checkBackendAtStartup() {
  try { await api('/api/health'); } catch (e) { /* banner already shown */ }
}
window.addEventListener('DOMContentLoaded', checkBackendAtStartup);
