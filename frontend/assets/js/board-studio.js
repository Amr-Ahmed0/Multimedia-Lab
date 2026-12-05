/**
 * =====================================================================
 * Constella Board Studio — Excalidraw-Grade Drawing & Handwriting Engine
 * =====================================================================
 * Features:
 * - Buttery-smooth handwriting with velocity-based tapering & stylus pressure
 * - Coalesced high-frequency pointer sampling (120Hz-240Hz screen support)
 * - Excalidraw-style organic hand-drawn shapes (Rect, Diamond, Ellipse, Arrow, Line)
 * - Shape Fill options: Transparent / Semi-transparent Tint / Solid
 * - Rich inline typography with full Arabic (RTL) & English (LTR) support
 * - Smart object eraser with segment & polygon collision detection
 * - Blackboard (Cosmic Chalk) & Whiteboard (Marker) dual modes
 * - Excalidraw Signature Dots Grid & Engineering Lines Grid
 * - Complete Undo / Redo history & High-DPI PNG Snapshot Export
 * - Comprehensive keyboard shortcuts with Arabic layout support
 */

(function (window, document) {
  'use strict';

  // Available Tools
  const TOOLS = {
    HAND: 'hand', // Pan & navigate canvas (Excalidraw style)
    PEN: 'pen',
    HIGHLIGHTER: 'highlighter',
    RECTANGLE: 'rect',
    DIAMOND: 'diamond',
    ELLIPSE: 'ellipse',
    ARROW: 'arrow',
    LINE: 'line',
    TEXT: 'text',
    ERASER: 'eraser'
  };

  // Curated Color Palettes
  const BLACKBOARD_COLORS = [
    '#ffffff', // Chalk White
    '#c084fc', // Cosmic Purple
    '#38bdf8', // Neon Cyan
    '#fbbf24', // Amber Gold
    '#34d399', // Emerald Mint
    '#fb7185', // Coral Rose
    '#60a5fa'  // Electric Blue
  ];

  const WHITEBOARD_COLORS = [
    '#1e1b2e', // Deep Charcoal
    '#7c3aed', // Royal Violet
    '#0284c7', // Ocean Blue
    '#d97706', // Warm Amber
    '#059669', // Forest Green
    '#e11d48', // Crimson Red
    '#4f46e5'  // Indigo
  ];

  // Engine State
  const state = {
    active: false,
    boardMode: 'none', // 'none' | 'blackboard' | 'whiteboard'
    gridMode: 'dots',  // 'none' | 'dots' | 'lines'
    tool: TOOLS.PEN,
    color: '#38bdf8',
    width: 3.8, // thin: 2.2, med: 3.8, bold: 7.5
    widthLevel: 'med', // 'thin' | 'med' | 'bold'
    fillMode: 'tint', // 'none' | 'tint' | 'solid'
    pan: { x: 0, y: 0 },
    isPanning: false,
    panStart: { x: 0, y: 0 },
    initialPan: { x: 0, y: 0 },
    spaceDown: false,
    objects: [],
    history: [],
    redoStack: [],
    currentObject: null,
    pointerDown: false,
    startPos: { x: 0, y: 0 },
    lastPos: { x: 0, y: 0 },
    lastTime: 0,
    smoothedSpeed: 0,
    activeTextEditor: null
  };

  let canvas = null;
  let ctx = null;
  let toolbar = null;
  let boardOverlay = null;

  // -------------------------------------------------------------
  // Pan & Infinite Canvas Coordinate Utilities
  // -------------------------------------------------------------
  function screenToWorld(sx, sy) {
    return { x: sx - state.pan.x, y: sy - state.pan.y };
  }

  function worldToScreen(wx, wy) {
    return { x: wx + state.pan.x, y: wy + state.pan.y };
  }

  function updateGridPosition() {
    if (boardOverlay) {
      boardOverlay.style.backgroundPosition = `${state.pan.x % 24}px ${state.pan.y % 24}px`;
    }
  }

  function updateResetViewBtn() {
    const btn = document.getElementById('boardResetViewBtn');
    if (!btn) return;
    const isPanned = Math.abs(state.pan.x) > 6 || Math.abs(state.pan.y) > 6;
    btn.style.display = isPanned ? 'inline-flex' : 'none';
  }

  // -------------------------------------------------------------
  // High-DPI Canvas Resizing & Management
  // -------------------------------------------------------------
  function setupCanvas() {
    canvas = document.getElementById('penCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'penCanvas';
      document.body.appendChild(canvas);
    }
    ctx = canvas.getContext('2d', { alpha: true });
    resizeCanvas();
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;

    canvas.dataset.cssW = w;
    canvas.dataset.cssH = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }

  // -------------------------------------------------------------
  // History & Undo / Redo Management
  // -------------------------------------------------------------
  function saveState() {
    state.history.push(JSON.parse(JSON.stringify(state.objects)));
    if (state.history.length > 40) state.history.shift();
    state.redoStack = [];
  }

  function undo() {
    commitActiveText();
    if (state.history.length > 0) {
      state.redoStack.push(JSON.parse(JSON.stringify(state.objects)));
      state.objects = state.history.pop();
      redraw();
      showToast('Undo ↺');
    }
  }

  function redo() {
    commitActiveText();
    if (state.redoStack.length > 0) {
      state.history.push(JSON.parse(JSON.stringify(state.objects)));
      state.objects = state.redoStack.pop();
      redraw();
      showToast('Redo ↻');
    }
  }

  function clearAll() {
    commitActiveText();
    if (state.objects.length === 0) return;
    saveState();
    state.objects = [];
    redraw();
    showToast('Board Cleared');
  }

  // -------------------------------------------------------------
  // Color & Geometry Utilities
  // -------------------------------------------------------------
  function hexToRgba(hex, alpha) {
    let clean = (hex || '#ffffff').replace('#', '');
    if (clean.length === 3) {
      clean = clean.split('').map(c => c + c).join('');
    }
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function getEffectiveColor(color) {
    if (!color) return '#38bdf8';
    const isWhite = state.boardMode === 'whiteboard';
    if (isWhite) {
      if (color === '#ffffff' || color === '#f8fafc' || color === '#f1f5f9') {
        return '#1e1b2e'; // Map white chalk to charcoal on whiteboard
      }
    } else if (state.boardMode === 'blackboard') {
      if (color === '#1e1b2e' || color === '#000000' || color === '#0f172a') {
        return '#ffffff'; // Map black marker to chalk white on blackboard
      }
    }
    return color;
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  // Pseudo-random deterministic generator for consistent organic hand-drawn shapes
  function pseudoNoise(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1; // -1 to 1
  }

  // -------------------------------------------------------------
  // Excalidraw-Grade Freehand Handwriting Engine
  // -------------------------------------------------------------
  function drawFreehandStroke(c, obj) {
    const pts = obj.points;
    if (!pts || pts.length === 0) return;

    c.save();
    const isHighlighter = obj.tool === TOOLS.HIGHLIGHTER;
    const renderColor = getEffectiveColor(obj.color);

    if (pts.length === 1) {
      const p = pts[0];
      c.fillStyle = renderColor;
      if (isHighlighter) {
        c.globalAlpha = 0.35;
        c.beginPath();
        c.arc(p.x, p.y, (obj.width || 3.8) * 2.5, 0, Math.PI * 2);
        c.fill();
      } else {
        if (state.boardMode === 'blackboard') {
          c.shadowColor = renderColor;
          c.shadowBlur = 5;
        }
        c.beginPath();
        c.arc(p.x, p.y, (p.w || obj.width || 3.8) / 1.8, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      return;
    }

    // Highlighter: Broad translucent Chisel / Marker with continuous Bézier midpoints
    if (isHighlighter) {
      c.globalAlpha = 0.35;
      c.strokeStyle = renderColor;
      c.lineWidth = (obj.width || 3.8) * 4.6;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const midX = (pts[i - 1].x + pts[i].x) / 2;
        const midY = (pts[i - 1].y + pts[i].y) / 2;
        c.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, midX, midY);
      }
      c.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      c.stroke();
      c.restore();
      return;
    }

    // Pen: Segmented Midpoint Quadratic Curve with Dynamic Tapering & Variable Width
    c.strokeStyle = renderColor;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (state.boardMode === 'blackboard') {
      c.shadowColor = renderColor;
      c.shadowBlur = 4;
    }

    const p0 = pts[0];
    const p1 = pts[1];
    let midX = (p0.x + p1.x) / 2;
    let midY = (p0.y + p1.y) / 2;

    // Initial segment
    c.beginPath();
    c.moveTo(p0.x, p0.y);
    c.lineTo(midX, midY);
    c.lineWidth = p0.w || obj.width || 3.8;
    c.stroke();

    // Intermediate segments with smooth variable tapering
    for (let i = 1; i < pts.length - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      const nextMidX = (curr.x + next.x) / 2;
      const nextMidY = (curr.y + next.y) / 2;

      c.beginPath();
      c.moveTo(midX, midY);
      c.quadraticCurveTo(curr.x, curr.y, nextMidX, nextMidY);
      c.lineWidth = curr.w || obj.width || 3.8;
      c.stroke();

      midX = nextMidX;
      midY = nextMidY;
    }

    // Final segment
    const last = pts[pts.length - 1];
    c.beginPath();
    c.moveTo(midX, midY);
    c.lineTo(last.x, last.y);
    c.lineWidth = last.w || obj.width || 3.8;
    c.stroke();

    c.restore();
  }

  // -------------------------------------------------------------
  // Excalidraw-Style Hand-Drawn Organic Shapes Engine
  // -------------------------------------------------------------
  function drawRoughLine(c, x1, y1, x2, y2, seed = 1) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;

    const nx = -dy / len;
    const ny = dx / len;
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;

    const wobble = Math.min(2.5, len * 0.015);
    const offset1 = pseudoNoise(seed) * wobble;
    const offset2 = pseudoNoise(seed + 11) * wobble * 0.7;

    // Primary stroke with organic curve
    c.beginPath();
    c.moveTo(x1 - nx * 0.5, y1 - ny * 0.5);
    c.quadraticCurveTo(midX + nx * offset1, midY + ny * offset1, x2 + nx * 0.5, y2 + ny * 0.5);
    c.stroke();

    // Secondary subtle sketch line for authentic hand-drawn look
    c.save();
    c.globalAlpha *= 0.55;
    c.beginPath();
    c.moveTo(x1 + nx * 0.5, y1 + ny * 0.5);
    c.quadraticCurveTo(midX + nx * offset2, midY + ny * offset2, x2 - nx * 0.5, y2 - ny * 0.5);
    c.stroke();
    c.restore();
  }

  function drawShape(c, obj) {
    c.save();
    const renderColor = getEffectiveColor(obj.color);
    c.strokeStyle = renderColor;
    c.lineWidth = obj.width || 3.8;
    c.lineCap = 'round';
    c.lineJoin = 'round';

    if (state.boardMode === 'blackboard') {
      c.shadowColor = renderColor;
      c.shadowBlur = 4;
    }

    const applyFill = (drawPath) => {
      if (obj.fillMode === 'tint') {
        c.save();
        c.fillStyle = hexToRgba(renderColor, state.boardMode === 'whiteboard' ? 0.16 : 0.22);
        drawPath();
        c.fill();
        c.restore();
      } else if (obj.fillMode === 'solid') {
        c.save();
        c.fillStyle = renderColor;
        drawPath();
        c.fill();
        c.restore();
      }
    };

    const x = Math.min(obj.x1, obj.x2);
    const y = Math.min(obj.y1, obj.y2);
    const w = Math.max(2, Math.abs(obj.x2 - obj.x1));
    const h = Math.max(2, Math.abs(obj.y2 - obj.y1));
    const seed = (Math.round(x) * 17 + Math.round(y) * 31) % 1000;

    switch (obj.type) {
      case TOOLS.RECTANGLE: {
        // Fill geometry first
        applyFill(() => {
          c.beginPath();
          if (typeof c.roundRect === 'function') {
            c.roundRect(x, y, w, h, 6);
          } else {
            c.rect(x, y, w, h);
          }
        });

        // 4 hand-drawn sketchy edges with slight corner overshoots
        const over = Math.min(4, Math.max(1.5, Math.min(w, h) * 0.05));
        drawRoughLine(c, x - over, y, x + w + over, y, seed + 1);
        drawRoughLine(c, x + w, y - over, x + w, y + h + over, seed + 2);
        drawRoughLine(c, x + w + over, y + h, x - over, y + h, seed + 3);
        drawRoughLine(c, x, y + h + over, x, y - over, seed + 4);
        break;
      }

      case TOOLS.DIAMOND: {
        const cx = x + w / 2;
        const cy = y + h / 2;

        applyFill(() => {
          c.beginPath();
          c.moveTo(cx, y);
          c.lineTo(x + w, cy);
          c.lineTo(cx, y + h);
          c.lineTo(x, cy);
          c.closePath();
        });

        drawRoughLine(c, cx, y, x + w, cy, seed + 10);
        drawRoughLine(c, x + w, cy, cx, y + h, seed + 11);
        drawRoughLine(c, cx, y + h, x, cy, seed + 12);
        drawRoughLine(c, x, cy, cx, y, seed + 13);
        break;
      }

      case TOOLS.ELLIPSE: {
        const cx = x + w / 2;
        const cy = y + h / 2;
        const rx = w / 2;
        const ry = h / 2;

        applyFill(() => {
          c.beginPath();
          c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        });

        // Hand-drawn double loop ellipse
        c.beginPath();
        c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        c.stroke();

        c.save();
        c.globalAlpha *= 0.5;
        c.beginPath();
        c.ellipse(cx + 0.5, cy + 0.5, Math.max(1, rx - 0.5), Math.max(1, ry - 0.5), 0.02, 0, Math.PI * 2);
        c.stroke();
        c.restore();
        break;
      }

      case TOOLS.LINE: {
        drawRoughLine(c, obj.x1, obj.y1, obj.x2, obj.y2, seed + 20);
        break;
      }

      case TOOLS.ARROW: {
        drawRoughLine(c, obj.x1, obj.y1, obj.x2, obj.y2, seed + 30);

        // Calculate arrowhead
        const dx = obj.x2 - obj.x1;
        const dy = obj.y2 - obj.y1;
        const angle = Math.atan2(dy, dx);
        const dist = Math.hypot(dx, dy);
        const headLen = Math.max(12, Math.min(24, dist * 0.28));

        const ax1 = obj.x2 - headLen * Math.cos(angle - 0.44);
        const ay1 = obj.y2 - headLen * Math.sin(angle - 0.44);
        const ax2 = obj.x2 - headLen * Math.cos(angle + 0.44);
        const ay2 = obj.y2 - headLen * Math.sin(angle + 0.44);

        drawRoughLine(c, obj.x2, obj.y2, ax1, ay1, seed + 31);
        drawRoughLine(c, obj.x2, obj.y2, ax2, ay2, seed + 32);
        break;
      }

      case TOOLS.TEXT: {
        drawTextObject(c, obj);
        break;
      }
    }

    c.restore();
  }

  // -------------------------------------------------------------
  // Text Tool Rendering with Arabic RTL & English Support
  // -------------------------------------------------------------
  function drawTextObject(c, obj) {
    if (!obj.text) return;
    c.save();

    const renderColor = getEffectiveColor(obj.color);
    const isArabic = /[\u0600-\u06FF]/.test(obj.text);
    const fontSize = obj.fontSize || 22;
    const fontFamily = isArabic 
      ? "'Cairo', 'Lemonada', sans-serif" 
      : "'JetBrains Mono', 'Cairo', monospace, sans-serif";

    c.font = `600 ${fontSize}px ${fontFamily}`;
    c.fillStyle = renderColor;
    c.textBaseline = 'top';

    const lines = obj.text.split('\n');
    const lineHeight = fontSize * 1.4;

    if (isArabic) {
      c.direction = 'rtl';
      c.textAlign = 'right';
      const textW = obj.width || 120;
      lines.forEach((line, idx) => {
        c.fillText(line, obj.x + textW, obj.y + idx * lineHeight);
      });
    } else {
      c.direction = 'ltr';
      c.textAlign = 'left';
      lines.forEach((line, idx) => {
        c.fillText(line, obj.x, obj.y + idx * lineHeight);
      });
    }

    c.restore();
  }

  // -------------------------------------------------------------
  // Text Bounding Box & Collision Helpers
  // -------------------------------------------------------------
  function getTextBounds(obj) {
    const fontSize = obj.fontSize || 22;
    const lines = (obj.text || '').split('\n');
    const lineHeight = fontSize * 1.4;
    const height = Math.max(lineHeight, lines.length * lineHeight);
    const isArabic = /[\u0600-\u06FF]/.test(obj.text || '');
    let maxLen = 0;
    for (let k = 0; k < lines.length; k++) {
      if (lines[k].length > maxLen) maxLen = lines[k].length;
    }
    const approxW = Math.max(obj.width || 40, maxLen * fontSize * 0.62);

    if (isArabic) {
      const textW = obj.width || approxW;
      return {
        x1: obj.x,
        y1: obj.y,
        x2: obj.x + textW,
        y2: obj.y + height,
        width: textW,
        height
      };
    } else {
      return {
        x1: obj.x,
        y1: obj.y,
        x2: obj.x + approxW,
        y2: obj.y + height,
        width: approxW,
        height
      };
    }
  }

  function findTextObjectAt(wx, wy, pad = 14) {
    for (let i = state.objects.length - 1; i >= 0; i--) {
      const obj = state.objects[i];
      if (obj.type === TOOLS.TEXT || obj.text) {
        const b = getTextBounds(obj);
        if (wx >= b.x1 - pad && wx <= b.x2 + pad && wy >= b.y1 - pad && wy <= b.y2 + pad) {
          return { obj, index: i, bounds: b };
        }
      }
    }
    return null;
  }

  // -------------------------------------------------------------
  // Global Canvas Redraw (With Pan Translation)
  // -------------------------------------------------------------
  function redraw() {
    if (!ctx || !canvas) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();

    ctx.save();
    ctx.translate(state.pan.x, state.pan.y);

    for (let i = 0; i < state.objects.length; i++) {
      const obj = state.objects[i];
      // Skip object if currently active in live inline text editor
      if (state.activeTextEditor && state.activeTextEditor.editingObj === obj) {
        continue;
      }
      if (obj.points) {
        drawFreehandStroke(ctx, obj);
      } else {
        drawShape(ctx, obj);
      }
    }

    if (state.currentObject) {
      if (state.currentObject.points) {
        drawFreehandStroke(ctx, state.currentObject);
      } else {
        drawShape(ctx, state.currentObject);
      }
    }
    ctx.restore();
  }

  // -------------------------------------------------------------
  // Smart Object Eraser
  // -------------------------------------------------------------
  function eraseAtPos(wx, wy, radius = 24) {
    let erased = false;
    const remaining = [];

    for (let i = 0; i < state.objects.length; i++) {
      const obj = state.objects[i];
      let hit = false;

      if (obj.points) {
        for (const pt of obj.points) {
          if (Math.hypot(pt.x - wx, pt.y - wy) <= radius) {
            hit = true;
            break;
          }
        }
      } else if (obj.type === TOOLS.TEXT || obj.text) {
        const b = getTextBounds(obj);
        if (wx >= b.x1 - radius && wx <= b.x2 + radius && wy >= b.y1 - radius && wy <= b.y2 + radius) {
          hit = true;
        }
      } else if (obj.type === TOOLS.LINE || obj.type === TOOLS.ARROW) {
        if (distToSegment(wx, wy, obj.x1, obj.y1, obj.x2, obj.y2) <= radius) {
          hit = true;
        }
      } else {
        // Shapes: Rectangle, Diamond, Ellipse
        const minX = Math.min(obj.x1, obj.x2);
        const maxX = Math.max(obj.x1, obj.x2);
        const minY = Math.min(obj.y1, obj.y2);
        const maxY = Math.max(obj.y1, obj.y2);

        if (obj.fillMode === 'tint' || obj.fillMode === 'solid') {
          if (wx >= minX - radius && wx <= maxX + radius && wy >= minY - radius && wy <= maxY + radius) {
            hit = true;
          }
        } else {
          // Hollow shape: check proximity to 4 perimeter edges
          const dTop = distToSegment(wx, wy, minX, minY, maxX, minY);
          const dRight = distToSegment(wx, wy, maxX, minY, maxX, maxY);
          const dBottom = distToSegment(wx, wy, maxX, maxY, minX, maxY);
          const dLeft = distToSegment(wx, wy, minX, maxY, minX, minY);
          if (Math.min(dTop, dRight, dBottom, dLeft) <= radius) {
            hit = true;
          }
        }
      }

      if (hit) {
        erased = true;
      } else {
        remaining.push(obj);
      }
    }

    if (erased) {
      saveState();
      state.objects = remaining;
      redraw();
    }
  }

  // -------------------------------------------------------------
  // Inline Text Editor Lifecycle (Create & Edit Existing Text)
  // -------------------------------------------------------------
  function openTextEditor(screenX, screenY, existingObj = null) {
    commitActiveText();

    const editor = document.createElement('div');
    editor.className = 'board-text-editor';
    editor.contentEditable = 'true';
    editor.spellcheck = false;
    editor.dir = 'auto';

    let left = screenX;
    let top = screenY;

    if (existingObj) {
      const isArabic = /[\u0600-\u06FF]/.test(existingObj.text || '');
      const screenPos = worldToScreen(existingObj.x, existingObj.y);
      left = screenPos.x;
      top = screenPos.y;
      editor.innerText = existingObj.text || '';
      editor.style.setProperty('--editor-color', existingObj.color || state.color);
      if (isArabic) {
        editor.style.textAlign = 'right';
        editor.dir = 'rtl';
      }
    } else {
      editor.style.setProperty('--editor-color', state.color);
    }

    editor.style.left = `${Math.max(12, Math.min(left, window.innerWidth - 180))}px`;
    editor.style.top = `${Math.max(12, Math.min(top, window.innerHeight - 80))}px`;

    document.body.appendChild(editor);

    const worldCoord = existingObj
      ? { x: existingObj.x, y: existingObj.y }
      : screenToWorld(left, top);

    state.activeTextEditor = {
      el: editor,
      editingObj: existingObj,
      x: worldCoord.x,
      y: worldCoord.y
    };

    if (existingObj) {
      redraw();
    }

    setTimeout(() => {
      editor.focus();
      if (existingObj) {
        try {
          const range = document.createRange();
          range.selectNodeContents(editor);
          range.collapse(false);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        } catch (_) {}
      }
    }, 20);

    const finish = () => {
      commitActiveText();
    };

    editor.addEventListener('blur', finish);
    editor.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        finish();
      }
      e.stopPropagation();
    });
  }

  function commitActiveText() {
    if (!state.activeTextEditor) return false;
    const { el, editingObj, x, y } = state.activeTextEditor;
    const rawText = el.innerText || el.textContent || '';
    const text = rawText.trim();

    if (editingObj) {
      saveState();
      if (text) {
        editingObj.text = text;
        const rect = el.getBoundingClientRect();
        editingObj.width = rect.width;
      } else {
        // If text was cleared completely, remove the object
        const idx = state.objects.indexOf(editingObj);
        if (idx !== -1) {
          state.objects.splice(idx, 1);
        }
      }
    } else if (text) {
      saveState();
      const rect = el.getBoundingClientRect();
      state.objects.push({
        type: TOOLS.TEXT,
        text,
        x,
        y,
        width: rect.width,
        color: state.color,
        fontSize: 22
      });
    }

    if (el.parentNode) el.parentNode.removeChild(el);
    state.activeTextEditor = null;
    redraw();
    return true;
  }

  // -------------------------------------------------------------
  // Pointer Events & Input Sampling
  // -------------------------------------------------------------
  function updateCanvasCursor() {
    if (!canvas) return;
    canvas.classList.remove('cursor-eraser', 'cursor-text', 'cursor-hand', 'cursor-grabbing');
    if (state.spaceDown || state.tool === TOOLS.HAND) {
      canvas.classList.add(state.isPanning ? 'cursor-grabbing' : 'cursor-hand');
    } else if (state.tool === TOOLS.ERASER) {
      canvas.classList.add('cursor-eraser');
    } else if (state.tool === TOOLS.TEXT) {
      canvas.classList.add('cursor-text');
    }
  }

  function onPointerDown(e) {
    if (typeof updateLaserPos === 'function') updateLaserPos(e.clientX, e.clientY);
    if (!state.active) return;

    // 1. Direct hit check on floating studio elements (header, toolbar, active text editor)
    if (e.target && e.target.closest && e.target.closest('.board-studio-toolbar, .board-header, .board-text-editor')) {
      return;
    }

    // 2. Hand tool / Pan mode: triggered by Hand tool, Spacebar hold, or Middle mouse click (button 1)
    if (e.button === 1 || state.tool === TOOLS.HAND || state.spaceDown) {
      commitActiveText();
      e.preventDefault();
      state.isPanning = true;
      state.panStart = { x: e.clientX, y: e.clientY };
      state.initialPan = { x: state.pan.x, y: state.pan.y };
      updateCanvasCursor();
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      return;
    }

    // 3. Click pass-through: check if pointer hits deck navbar/controls/buttons beneath canvas
    if (typeof document.elementsFromPoint === 'function') {
      const hits = document.elementsFromPoint(e.clientX, e.clientY);
      const hitInteractive = hits.find(el => {
        if (!el || el === canvas || el === boardOverlay || el === document.body || el === document.documentElement) return false;
        return el.closest && el.closest('.brand-bar, .m-nav-hud, .controls, #themeToggle, #penToggle, #mThemeToggle, #mPenToggle, .desktop-home-link, .top-compiler-btn, .top-code-btn, .board-header, .board-studio-toolbar, .modal, .shortcuts-modal, .quiz-card');
      });

      if (hitInteractive) {
        const clickable = hitInteractive.closest('button, a, input, select, textarea, [role="button"]') || (hitInteractive.tagName === 'BUTTON' || hitInteractive.tagName === 'A' ? hitInteractive : null);
        if (clickable && typeof clickable.click === 'function' && clickable !== canvas) {
          e.preventDefault();
          clickable.focus();
          clickable.click();
          return;
        }
        return;
      }
    }

    const world = screenToWorld(e.clientX, e.clientY);

    // 4. Text tool: click on existing text note re-opens editor in-place; click on empty canvas creates new note
    if (state.tool === TOOLS.TEXT) {
      const hit = findTextObjectAt(world.x, world.y);
      if (hit) {
        openTextEditor(e.clientX, e.clientY, hit.obj);
      } else {
        openTextEditor(e.clientX, e.clientY, null);
      }
      return;
    }

    commitActiveText();
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}

    state.pointerDown = true;
    state.startPos = { x: e.clientX, y: e.clientY };
    state.lastPos = { x: e.clientX, y: e.clientY };
    state.lastTime = performance.now();
    state.smoothedSpeed = 0;

    if (state.tool === TOOLS.ERASER) {
      eraseAtPos(world.x, world.y);
      return;
    }

    saveState();

    if (state.tool === TOOLS.PEN || state.tool === TOOLS.HIGHLIGHTER) {
      const pressure = (e.pointerType === 'pen' && e.pressure > 0) ? e.pressure : 0.5;
      const initW = state.tool === TOOLS.PEN 
        ? state.width * (0.4 + 1.2 * pressure) 
        : state.width;

      state.currentObject = {
        tool: state.tool,
        color: state.color,
        width: state.width,
        points: [{ x: world.x, y: world.y, w: initW }]
      };
    } else {
      // Shape tool: rect, ellipse, diamond, arrow, line
      state.currentObject = {
        type: state.tool,
        x1: world.x,
        y1: world.y,
        x2: world.x,
        y2: world.y,
        color: state.color,
        width: state.width,
        fillMode: state.fillMode
      };
    }

    redraw();
  }

  function onPointerMove(e) {
    if (typeof updateLaserPos === 'function') updateLaserPos(e.clientX, e.clientY);
    if (!state.active) return;

    if (state.isPanning) {
      e.preventDefault();
      state.pan.x = state.initialPan.x + (e.clientX - state.panStart.x);
      state.pan.y = state.initialPan.y + (e.clientY - state.panStart.y);
      updateGridPosition();
      updateResetViewBtn();
      redraw();
      return;
    }

    if (!state.pointerDown) return;
    e.preventDefault();

    const world = screenToWorld(e.clientX, e.clientY);

    if (state.tool === TOOLS.ERASER) {
      eraseAtPos(world.x, world.y);
      return;
    }

    if (!state.currentObject) return;

    if (state.tool === TOOLS.PEN || state.tool === TOOLS.HIGHLIGHTER) {
      const events = (e.getCoalescedEvents && typeof e.getCoalescedEvents === 'function') 
        ? e.getCoalescedEvents() 
        : [e];

      for (let k = 0; k < events.length; k++) {
        const ev = events[k];
        const curX = ev.clientX;
        const curY = ev.clientY;
        const now = performance.now();
        const dt = Math.max(1, now - state.lastTime);
        const dist = Math.hypot(curX - state.lastPos.x, curY - state.lastPos.y);

        // Filter micro jitter (< 1.8px) unless time elapsed > 50ms
        if (dist < 1.8 && dt < 50 && state.currentObject.points.length > 0) {
          continue;
        }

        const instSpeed = dist / dt; // pixels per ms
        state.smoothedSpeed = state.smoothedSpeed * 0.7 + instSpeed * 0.3;

        let dynW = state.width;
        if (state.tool === TOOLS.PEN) {
          if (ev.pointerType === 'pen' && ev.pressure > 0) {
            dynW = state.width * (0.35 + 1.3 * ev.pressure);
          } else {
            // Mouse/touch speed tapering
            const clampedSpeed = Math.min(3.5, state.smoothedSpeed);
            const taper = Math.max(0.65, Math.min(1.25, 1.15 - clampedSpeed * 0.16));
            dynW = state.width * taper;
          }
          const prevW = state.currentObject.points[state.currentObject.points.length - 1]?.w || state.width;
          dynW = prevW * 0.55 + dynW * 0.45;
        }

        const curWorld = screenToWorld(curX, curY);
        state.currentObject.points.push({ x: curWorld.x, y: curWorld.y, w: dynW });
        state.lastPos = { x: curX, y: curY };
        state.lastTime = now;
      }
    } else {
      // Shapes: Rectangle, Ellipse, Diamond, Arrow, Line
      let x2 = e.clientX;
      let y2 = e.clientY;

      // Shift constraint: 1:1 square/circle or 45-degree angle snap
      if (e.shiftKey) {
        const dx = e.clientX - state.startPos.x;
        const dy = e.clientY - state.startPos.y;
        if (state.tool === TOOLS.RECTANGLE || state.tool === TOOLS.ELLIPSE || state.tool === TOOLS.DIAMOND) {
          const side = Math.max(Math.abs(dx), Math.abs(dy));
          x2 = state.startPos.x + (dx >= 0 ? side : -side);
          y2 = state.startPos.y + (dy >= 0 ? side : -side);
        } else if (state.tool === TOOLS.LINE || state.tool === TOOLS.ARROW) {
          const angle = Math.atan2(dy, dx);
          const snap = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
          const len = Math.hypot(dx, dy);
          x2 = state.startPos.x + len * Math.cos(snap);
          y2 = state.startPos.y + len * Math.sin(snap);
        }
      }

      const worldEnd = screenToWorld(x2, y2);
      state.currentObject.x2 = worldEnd.x;
      state.currentObject.y2 = worldEnd.y;
    }

    redraw();
  }

  function onPointerUp(e) {
    if (e && typeof updateLaserPos === 'function') updateLaserPos(e.clientX, e.clientY);
    if (state.isPanning) {
      state.isPanning = false;
      updateCanvasCursor();
      try {
        if (e && e.pointerId && canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}
      return;
    }
    if (!state.pointerDown) return;
    state.pointerDown = false;
    try {
      if (e && e.pointerId && canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    } catch (_) {}

    if (state.currentObject) {
      state.objects.push(state.currentObject);
      state.currentObject = null;
      redraw();
    }
  }

  // -------------------------------------------------------------
  // Export High-Res Board Snapshot (PNG)
  // -------------------------------------------------------------
  function exportSnapshot() {
    commitActiveText();
    const expCanvas = document.createElement('canvas');
    const dpr = Math.max(2, window.devicePixelRatio || 1); // Crisp 2x export
    const w = window.innerWidth;
    const h = window.innerHeight;

    expCanvas.width = w * dpr;
    expCanvas.height = h * dpr;
    const expCtx = expCanvas.getContext('2d');
    expCtx.scale(dpr, dpr);

    // 1. Draw Background
    const isWhite = state.boardMode === 'whiteboard';
    expCtx.fillStyle = isWhite ? '#faf9f6' : '#0b0914';
    expCtx.fillRect(0, 0, w, h);

    // 2. Draw Grid Pattern with pan offset
    const offX = ((state.pan.x % 24) + 24) % 24;
    const offY = ((state.pan.y % 24) + 24) % 24;
    if (state.gridMode === 'dots') {
      expCtx.fillStyle = isWhite ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.12)';
      const step = 24;
      for (let x = offX; x < w; x += step) {
        for (let y = offY; y < h; y += step) {
          expCtx.beginPath();
          expCtx.arc(x, y, 1.2, 0, Math.PI * 2);
          expCtx.fill();
        }
      }
    } else if (state.gridMode === 'lines') {
      expCtx.strokeStyle = isWhite ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
      expCtx.lineWidth = 1;
      const step = 28;
      const lOffX = ((state.pan.x % 28) + 28) % 28;
      const lOffY = ((state.pan.y % 28) + 28) % 28;
      expCtx.beginPath();
      for (let x = lOffX; x < w; x += step) {
        expCtx.moveTo(x, 0);
        expCtx.lineTo(x, h);
      }
      for (let y = lOffY; y < h; y += step) {
        expCtx.moveTo(0, y);
        expCtx.lineTo(w, y);
      }
      expCtx.stroke();
    }

    // 3. Render Objects with pan offset
    expCtx.save();
    expCtx.translate(state.pan.x, state.pan.y);
    for (let i = 0; i < state.objects.length; i++) {
      const obj = state.objects[i];
      if (obj.points) {
        drawFreehandStroke(expCtx, obj);
      } else {
        drawShape(expCtx, obj);
      }
    }
    expCtx.restore();

    // 4. Download Trigger
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const link = document.createElement('a');
    link.download = `constella-board-${state.boardMode}-${dateStr}.png`;
    link.href = expCanvas.toDataURL('image/png');
    link.click();
    showToast('Snapshot Exported 📸');
  }

  // -------------------------------------------------------------
  // Toast Notification
  // -------------------------------------------------------------
  let toastTimer = null;
  function showToast(msg) {
    let toast = document.querySelector('.board-studio-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'board-studio-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(-50%) translateY(-6px)';
    }, 1800);
  }

  // -------------------------------------------------------------
  // Unified Platform Theme Synchronization (Site, Decks & Board)
  // -------------------------------------------------------------
  const themeChannel = (typeof BroadcastChannel !== 'undefined') ? new BroadcastChannel('constella_theme_sync') : null;

  function getGlobalTheme() {
    try {
      const stored = localStorage.getItem('cs:theme') || localStorage.getItem('deck_theme');
      if (stored === 'light' || stored === 'dark') return stored;
    } catch (_) {}
    return (document.documentElement.classList.contains('light-mode') || document.documentElement.dataset.theme === 'light') ? 'light' : 'dark';
  }

  function setGlobalTheme(theme, broadcast = true) {
    const isLight = theme === 'light';
    document.documentElement.classList.toggle('light-mode', isLight);
    document.documentElement.dataset.theme = theme;
    if (document.body) {
      document.body.classList.toggle('light-mode', isLight);
    }

    try {
      localStorage.setItem('cs:theme', theme);
      localStorage.setItem('deck_theme', theme);
      if (broadcast && themeChannel) {
        themeChannel.postMessage({ theme });
      }
    } catch (_) {}

    // Update slide UI tokens if present in deck
    if (typeof window.updateThemeTokens === 'function') {
      try { window.updateThemeTokens(); } catch (_) {}
    }

    // Update deck theme toggle icons (sun / moon)
    updateDeckThemeIcons(isLight);

    // If Board is active, synchronize Board mode (blackboard <-> whiteboard)
    if (boardOverlay && !boardOverlay.hidden) {
      const targetMode = isLight ? 'whiteboard' : 'blackboard';
      if (state.boardMode !== targetMode) {
        applyBoardMode(targetMode);
      }
    } else {
      // If board is closed, keep state.boardMode matching theme for next open
      state.boardMode = isLight ? 'whiteboard' : 'blackboard';
    }

    updateBoardHeaderThemeBtn();
    updateStudioToolbarThemeBtn();
  }

  function toggleGlobalTheme() {
    const current = getGlobalTheme();
    const next = current === 'light' ? 'dark' : 'light';
    setGlobalTheme(next, true);
    showToast(next === 'light' ? 'Light Theme Active ☀️' : 'Dark Theme Active 🌙');
  }

  function updateDeckThemeIcons(isLight) {
    const sunSvg = '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>';
    const moonSvg = '<path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>';
    const tIcon = document.getElementById('themeIcon');
    if (tIcon) tIcon.innerHTML = isLight ? moonSvg : sunSvg;
    const mtIcon = document.getElementById('mThemeIcon');
    if (mtIcon) mtIcon.innerHTML = isLight ? moonSvg : sunSvg;
    const tBtn = document.getElementById('themeToggle');
    if (tBtn) tBtn.title = isLight ? 'Switch to dark theme' : 'Switch to light theme';
  }

  function updateBoardHeaderThemeBtn() {
    const btn = document.getElementById('boardThemeToggleBtn');
    if (!btn) return;
    const isWhite = state.boardMode === 'whiteboard';
    btn.innerHTML = isWhite
      ? `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg> <span>Blackboard 🌙</span>`
      : `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2"/></svg> <span>Whiteboard ☀️</span>`;
    btn.title = isWhite ? 'Switch to Dark Mode / Blackboard (B)' : 'Switch to Light Mode / Whiteboard (W)';
  }

  function updateStudioToolbarThemeBtn() {
    const btn = document.getElementById('studioThemeBtn');
    if (!btn) return;
    const isLight = getGlobalTheme() === 'light';
    btn.innerHTML = isLight
      ? `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>`
      : `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`;
    btn.dataset.tip = isLight ? 'Switch to Dark Theme' : 'Switch to Light Theme';
  }

  // -------------------------------------------------------------
  // Board Mode & Grid Management
  // -------------------------------------------------------------
  function toggleBoard(mode) {
    if (!boardOverlay) boardOverlay = document.getElementById('boardOverlay');
    if (!boardOverlay) return;

    if (!mode || mode === 'auto') {
      mode = getGlobalTheme() === 'light' ? 'whiteboard' : 'blackboard';
    }

    if (!boardOverlay.hidden && state.boardMode === mode) {
      closeBoard();
      return;
    }

    // Synchronize global theme if explicit mode was requested
    const targetTheme = mode === 'whiteboard' ? 'light' : 'dark';
    if (getGlobalTheme() !== targetTheme) {
      setGlobalTheme(targetTheme, true);
    }

    applyBoardMode(mode);
    boardOverlay.hidden = false;
    const header = document.querySelector('.board-header');
    if (header) header.hidden = false;
    togglePen(true);
    showToast(`${mode === 'whiteboard' ? 'Whiteboard' : 'Blackboard'} Active`);
  }

  function applyBoardMode(mode) {
    state.boardMode = mode;
    if (boardOverlay) {
      boardOverlay.dataset.mode = mode;
    }
    const header = document.querySelector('.board-header');
    if (header) {
      header.dataset.mode = mode;
      header.hidden = false;
      header.style.display = 'flex';
    }
    document.body.classList.toggle('whiteboard-active', mode === 'whiteboard');
    applyGridMode();
    syncPaletteColors();

    const titleEl = document.getElementById('boardModeName');
    if (titleEl) {
      titleEl.textContent = mode === 'whiteboard' ? 'Whiteboard · لوحة بيضاء' : 'Blackboard · السبورة';
    }

    updateBoardHeaderThemeBtn();
    updateStudioToolbarThemeBtn();
    redraw();
  }

  function closeBoard() {
    commitActiveText();
    state.pan = { x: 0, y: 0 };
    state.isPanning = false;
    updateGridPosition();
    updateResetViewBtn();
    if (boardOverlay) boardOverlay.hidden = true;
    const header = document.querySelector('.board-header');
    if (header) {
      header.hidden = true;
      header.style.display = 'none';
    }
    document.body.classList.remove('whiteboard-active');
    state.boardMode = 'none';
    togglePen(false);
    showToast('Board Closed');
  }

  function toggleGrid() {
    if (state.gridMode === 'dots') state.gridMode = 'lines';
    else if (state.gridMode === 'lines') state.gridMode = 'none';
    else state.gridMode = 'dots';

    applyGridMode();
    const lbl = document.getElementById('boardGridLabel');
    if (lbl) {
      lbl.textContent = state.gridMode === 'dots' ? 'Grid: Dots' : state.gridMode === 'lines' ? 'Grid: Lines' : 'Grid: Blank';
    }
    showToast(`Grid: ${state.gridMode.toUpperCase()}`);
  }

  function applyGridMode() {
    if (!boardOverlay) return;
    boardOverlay.classList.remove('grid-dots', 'grid-lines');
    if (state.gridMode === 'dots') boardOverlay.classList.add('grid-dots');
    else if (state.gridMode === 'lines') boardOverlay.classList.add('grid-lines');
  }

  function cycleFillMode() {
    if (state.fillMode === 'none') state.fillMode = 'tint';
    else if (state.fillMode === 'tint') state.fillMode = 'solid';
    else state.fillMode = 'none';

    const fillBtn = document.getElementById('studioFillBtn');
    if (fillBtn) {
      fillBtn.innerHTML = getFillModeIcon(state.fillMode);
      fillBtn.dataset.tip = `Fill: ${state.fillMode.toUpperCase()} (F)`;
    }
    showToast(`Shape Fill: ${state.fillMode.toUpperCase()}`);
  }

  function getFillModeIcon(mode) {
    if (mode === 'solid') {
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" stroke="currentColor" stroke-width="1"><rect x="3" y="3" width="18" height="18" rx="3"/></svg>`;
    } else if (mode === 'tint') {
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" stroke="currentColor" stroke-width="1.5" opacity="0.5"><rect x="3" y="3" width="18" height="18" rx="3" fill-opacity="0.35"/></svg>`;
    }
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/></svg>`;
  }

  // -------------------------------------------------------------
  // Studio Floating Toolbar Builder
  // -------------------------------------------------------------
  function buildStudioToolbar() {
    let tb = document.getElementById('penToolbar');
    if (!tb) {
      tb = document.createElement('div');
      tb.id = 'penToolbar';
      document.body.appendChild(tb);
    }
    tb.className = 'board-studio-toolbar';
    tb.hidden = !state.active;
    tb.style.display = state.active ? 'inline-flex' : 'none';
    if (!state.active) {
      tb.setAttribute('hidden', '');
    } else {
      tb.removeAttribute('hidden');
    }

    tb.innerHTML = `
      <div class="studio-tool-group">
        <button class="studio-btn" data-tool="${TOOLS.HAND}" data-tip="Hand / Pan Board (H / Space)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v4"/><path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v6"/><path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 0 1 2 2v4a7 7 0 0 1-7 7H9a7 7 0 0 1-5-2.05l-2.6-2.6a1.5 1.5 0 0 1 2.12-2.12L6 16.5"/></svg>
          <kbd>H</kbd>
        </button>
        <button class="studio-btn active" data-tool="${TOOLS.PEN}" data-tip="Freehand Pen (P / 1)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
          <kbd>P</kbd>
        </button>
        <button class="studio-btn" data-tool="${TOOLS.HIGHLIGHTER}" data-tip="Highlighter (Shift+H / K)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l-6 6v3h3l6-6m-3-3l6.5-6.5a2.121 2.121 0 0 1 3 3L12 14"/></svg>
          <kbd>K</kbd>
        </button>
        <button class="studio-btn" data-tool="${TOOLS.RECTANGLE}" data-tip="Rectangle (R / 2)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/></svg>
          <kbd>R</kbd>
        </button>
        <button class="studio-btn" data-tool="${TOOLS.DIAMOND}" data-tip="Diamond / Flow (D / 3)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 22 12 12 22 2 12"/></svg>
          <kbd>D</kbd>
        </button>
        <button class="studio-btn" data-tool="${TOOLS.ELLIPSE}" data-tip="Circle / Ellipse (O / 4)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/></svg>
          <kbd>O</kbd>
        </button>
        <button class="studio-btn" data-tool="${TOOLS.ARROW}" data-tip="Arrow (A / 5)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          <kbd>A</kbd>
        </button>
        <button class="studio-btn" data-tool="${TOOLS.LINE}" data-tip="Line (L / 6)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><line x1="4" y1="20" x2="20" y2="4"/></svg>
          <kbd>L</kbd>
        </button>
        <button class="studio-btn" data-tool="${TOOLS.TEXT}" data-tip="Text Note (T / 7)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="12" y1="4" x2="12" y2="20"/></svg>
          <kbd>T</kbd>
        </button>
        <button class="studio-btn" data-tool="${TOOLS.ERASER}" data-tip="Smart Eraser (E / 0)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20H7L3 16c-.8-.8-.8-2 0-2.8L13.8 2.4c.8-.8 2-.8 2.8 0l4.8 4.8c.8.8.8 2 0 2.8L11 20"/></svg>
          <kbd>E</kbd>
        </button>
      </div>

      <div class="studio-sep"></div>

      <!-- Colors -->
      <div class="studio-tool-group studio-palette" id="studioPalette">
        <!-- Injected dynamically -->
      </div>

      <div class="studio-sep"></div>

      <!-- Stroke Width & Fill -->
      <div class="studio-tool-group">
        <button class="studio-width-btn" data-width="thin" data-tip="Thin Stroke">
          <span style="height: 2px;"></span>
        </button>
        <button class="studio-width-btn active" data-width="med" data-tip="Medium Stroke">
          <span style="height: 4px;"></span>
        </button>
        <button class="studio-width-btn" data-width="bold" data-tip="Bold Stroke">
          <span style="height: 7px;"></span>
        </button>
        <button class="studio-fill-btn" id="studioFillBtn" data-tip="Shape Fill: TINT (F)">
          ${getFillModeIcon(state.fillMode)}
        </button>
      </div>

      <div class="studio-sep"></div>

      <!-- Actions Group -->
      <div class="studio-tool-group">
        <button class="studio-btn" id="studioUndoBtn" data-tip="Undo (Ctrl+Z)">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>
        </button>
        <button class="studio-btn" id="studioRedoBtn" data-tip="Redo (Ctrl+Y)">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/></svg>
        </button>
        <button class="studio-btn" id="studioExportBtn" data-tip="Export Snapshot (Ctrl+S)">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
        </button>
        <button class="studio-btn" id="studioClearBtn" data-tip="Clear Board (C)" style="color:#f87171;">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m5 0V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2"/></svg>
        </button>
        <button class="studio-btn" id="studioThemeBtn" data-tip="Toggle Theme (Light / Dark)">
          <!-- Rendered dynamically -->
        </button>
      </div>

      <div class="studio-sep"></div>

      <!-- Close / Exit Drawing Mode Button -->
      <div class="studio-tool-group">
        <button class="studio-btn studio-close-btn" id="studioCloseBtn" data-tip="Close Drawing / Exit (Esc)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    `;

    toolbar = tb;
    syncPaletteColors();
    bindToolbarEvents();
  }

  function syncPaletteColors() {
    const palEl = document.getElementById('studioPalette');
    if (!palEl) return;
    const isWhite = state.boardMode === 'whiteboard';
    const colors = isWhite ? WHITEBOARD_COLORS : BLACKBOARD_COLORS;

    // Ensure state.color matches theme
    if (!colors.includes(state.color)) {
      state.color = colors[2] || colors[0];
    }

    palEl.innerHTML = colors.map((c, i) => `
      <button class="studio-color-dot ${c === state.color ? 'active' : ''}" 
              data-color="${c}" 
              style="--c:${c};"
              title="Color ${i + 1}">
      </button>
    `).join('');

    palEl.querySelectorAll('.studio-color-dot').forEach(btn => {
      btn.addEventListener('click', () => {
        palEl.querySelectorAll('.studio-color-dot').forEach(d => d.classList.remove('active'));
        btn.classList.add('active');
        state.color = btn.dataset.color;
      });
    });
  }

  function bindToolbarEvents() {
    if (!toolbar) return;

    // Tool switching
    toolbar.querySelectorAll('[data-tool]').forEach(btn => {
      btn.addEventListener('click', () => {
        commitActiveText();
        toolbar.querySelectorAll('[data-tool]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.tool = btn.dataset.tool;
        updateCanvasCursor();
      });
    });

    // Width switching
    toolbar.querySelectorAll('[data-width]').forEach(btn => {
      btn.addEventListener('click', () => {
        toolbar.querySelectorAll('[data-width]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.widthLevel = btn.dataset.width;
        if (state.widthLevel === 'thin') state.width = 2.2;
        else if (state.widthLevel === 'med') state.width = 3.8;
        else if (state.widthLevel === 'bold') state.width = 7.5;
      });
    });

    // Fill mode toggle
    const fillBtn = document.getElementById('studioFillBtn');
    if (fillBtn) fillBtn.onclick = cycleFillMode;

    // Actions
    const undoBtn = document.getElementById('studioUndoBtn');
    if (undoBtn) undoBtn.onclick = undo;

    const redoBtn = document.getElementById('studioRedoBtn');
    if (redoBtn) redoBtn.onclick = redo;

    const expBtn = document.getElementById('studioExportBtn');
    if (expBtn) expBtn.onclick = exportSnapshot;

    const clrBtn = document.getElementById('studioClearBtn');
    if (clrBtn) clrBtn.onclick = clearAll;

    const themeBtn = document.getElementById('studioThemeBtn');
    if (themeBtn) themeBtn.onclick = toggleGlobalTheme;
    updateStudioToolbarThemeBtn();

    const closeBtn = document.getElementById('studioCloseBtn');
    if (closeBtn) {
      closeBtn.onclick = (e) => {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (boardOverlay && !boardOverlay.hidden) {
          closeBoard();
        } else {
          togglePen(false);
        }
      };
    }
  }

  // -------------------------------------------------------------
  // Board Topbar Header Enhancements
  // -------------------------------------------------------------
  function enhanceBoardHeader() {
    boardOverlay = document.getElementById('boardOverlay');
    if (!boardOverlay) return;

    // Mount .board-header directly under document.body so z-index: 1050 sits strictly above #penCanvas (950)
    let header = document.querySelector('.board-header');
    if (!header) {
      header = document.createElement('div');
      header.className = 'board-header';
      header.id = 'boardHeader';
      document.body.appendChild(header);
    } else if (header.parentElement !== document.body) {
      document.body.appendChild(header);
    }

    const brandName = document.querySelector('.brand-name')?.textContent?.trim() || '';
    const brandSub = document.querySelector('.brand-sub')?.textContent?.trim() || '';
    const sessionLabel = (brandName && brandSub) ? `${brandName} · ${brandSub}` : (brandName || brandSub || 'Constella Session');

    header.innerHTML = `
      <div class="board-header-left">
        <div class="board-brand-pill">
          <span class="board-brand-spark">✦</span>
          <span class="board-brand-title">Constella</span>
          <span class="board-brand-divider">/</span>
          <span class="board-indicator" id="boardIndicator"></span>
          <span class="board-mode-name" id="boardModeName">Blackboard · السبورة</span>
        </div>
        <div class="board-session-badge" id="boardSessionBadge" title="${sessionLabel}">
          <span>${sessionLabel}</span>
        </div>
      </div>

      <div class="board-header-right">
        <button class="board-pill-btn board-reset-view-btn" id="boardResetViewBtn" title="Reset View to Center (0, 0)" style="display: none;">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>
          <span>Center View</span>
        </button>
        <button class="board-pill-btn" id="boardThemeToggleBtn" title="Toggle Theme (Light / Dark)">
          <!-- Rendered dynamically -->
        </button>
        <button class="board-pill-btn" id="boardGridToggleBtn" title="Cycle Grid Mode: Dots / Lines / Blank (G)">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 3h4v4H3zM10 3h4v4h-4zM17 3h4v4h-4zM3 10h4v4H3zM10 10h4v4h-4zM17 10h4v4h-4zM3 17h4v4H3zM10 17h4v4h-4zM17 17h4v4h-4z"/></svg>
          <span id="boardGridLabel">Grid: Dots</span>
        </button>
        <button class="board-pill-btn" id="boardExportHeaderBtn" title="Export High-Res Snapshot (Ctrl+S)">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <span>Export PNG</span>
        </button>
        <button class="board-pill-btn board-clear-btn" id="boardClearHeaderBtn" title="Clear Board Canvas (C)">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m5 0V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2"/></svg>
          <span>Clear</span>
        </button>
        <button class="board-pill-btn board-exit-btn" id="boardExitBtn" title="Exit Board Mode (Esc)">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          <span>Exit Board</span>
          <kbd class="board-kbd-hint">Esc</kbd>
        </button>
      </div>
    `;

    header.hidden = (state.boardMode === 'none');

    const resetBtn = document.getElementById('boardResetViewBtn');
    if (resetBtn) {
      resetBtn.onclick = () => {
        state.pan = { x: 0, y: 0 };
        updateGridPosition();
        updateResetViewBtn();
        redraw();
        showToast('View Centered (0, 0)');
      };
    }

    const themeBtn = document.getElementById('boardThemeToggleBtn');
    if (themeBtn) themeBtn.onclick = toggleGlobalTheme;
    updateBoardHeaderThemeBtn();

    const gridBtn = document.getElementById('boardGridToggleBtn');
    if (gridBtn) gridBtn.onclick = toggleGrid;

    const expBtn = document.getElementById('boardExportHeaderBtn');
    if (expBtn) expBtn.onclick = exportSnapshot;

    const clrBtn = document.getElementById('boardClearHeaderBtn');
    if (clrBtn) clrBtn.onclick = clearAll;

    const exitBtn = document.getElementById('boardExitBtn');
    if (exitBtn) exitBtn.onclick = closeBoard;
  }

  // -------------------------------------------------------------
  // Public Toggle Pen Function
  // -------------------------------------------------------------
  function togglePen(force) {
    state.active = typeof force === 'boolean' ? force : !state.active;
    document.body.classList.toggle('pen-active', state.active);

    if (toolbar) {
      toolbar.hidden = !state.active;
      toolbar.style.display = state.active ? 'inline-flex' : 'none';
      if (!state.active) {
        toolbar.setAttribute('hidden', '');
      } else {
        toolbar.removeAttribute('hidden');
      }
    }
    const penToggleBtn = document.getElementById('penToggle');
    if (penToggleBtn) penToggleBtn.classList.toggle('active', state.active);
    const mPenToggleBtn = document.getElementById('mPenToggle');
    if (mPenToggleBtn) mPenToggleBtn.classList.toggle('active', state.active);

    updateCanvasCursor();

    if (state.active) {
      resizeCanvas();
    } else {
      commitActiveText();
    }
  }

  // -------------------------------------------------------------
  // Global Keyboard Shortcuts (With Arabic Key Support)
  // -------------------------------------------------------------
  function setupKeyboardShortcuts() {
    window.addEventListener('keydown', e => {
      // Ignore if user is typing in regular input, textarea, or active text editor
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if ((tag === 'input' || tag === 'textarea') || (e.target && e.target.classList && e.target.classList.contains('board-text-editor'))) {
        return;
      }

      // Spacebar temporary Pan mode (hold Space to drag canvas)
      if (e.code === 'Space' && !e.repeat) {
        if (state.active || (boardOverlay && !boardOverlay.hidden)) {
          e.preventDefault();
          state.spaceDown = true;
          updateCanvasCursor();
          return;
        }
      }

      const k = e.key ? e.key.toLowerCase() : '';
      const code = e.code || '';

      // Global Undo / Redo
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (code === 'KeyZ' || k === 'z' || k === 'ئ') {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
          return;
        }
        if (code === 'KeyY' || k === 'y' || k === 'غ') {
          e.preventDefault();
          redo();
          return;
        }
        if (code === 'KeyS' || k === 's' || k === 'س') {
          e.preventDefault();
          exportSnapshot();
          return;
        }
      }

      // Escape: Exit Board or cancel active text/tool/toolbar
      if (code === 'Escape' || k === 'escape') {
        if (state.activeTextEditor) {
          commitActiveText();
          return;
        }
        if (boardOverlay && !boardOverlay.hidden) {
          closeBoard();
          return;
        }
        // Always dismiss pen drawing mode & hide toolbar on Esc
        togglePen(false);
        return;
      }

      // Board & Tool Shortcuts only if board or pen is active
      if (state.active || (boardOverlay && !boardOverlay.hidden)) {
        // Quick Tool Switching
        if (code === 'KeyH' || k === 'h' || k === 'ا') {
          if (e.shiftKey) setTool(TOOLS.HIGHLIGHTER);
          else setTool(TOOLS.HAND);
        }
        else if (code === 'KeyK' || k === 'k' || k === 'ن') setTool(TOOLS.HIGHLIGHTER);
        else if (code === 'KeyP' || k === 'p' || k === 'ح' || k === '1') setTool(TOOLS.PEN);
        else if (code === 'KeyR' || k === 'r' || k === 'ق' || k === '2') setTool(TOOLS.RECTANGLE);
        else if (code === 'KeyD' || k === 'd' || k === 'ي' || k === '3') setTool(TOOLS.DIAMOND);
        else if (code === 'KeyO' || k === 'o' || k === 'خ' || k === '4') setTool(TOOLS.ELLIPSE);
        else if (code === 'KeyA' || k === 'a' || k === 'ش' || k === '5') setTool(TOOLS.ARROW);
        else if (code === 'KeyL' || k === 'l' || k === 'م' || k === '6') setTool(TOOLS.LINE);
        else if (code === 'KeyT' || k === 't' || k === 'ف' || k === '7') setTool(TOOLS.TEXT);
        else if (code === 'KeyE' || k === 'e' || k === 'ث' || k === '0') setTool(TOOLS.ERASER);
        else if (code === 'KeyF' || k === 'f' || k === 'ب') cycleFillMode();
        else if (code === 'KeyC' || k === 'c' || k === 'ؤ') clearAll();
        else if (code === 'KeyG' && !e.ctrlKey) toggleGrid();
      }
    });

    window.addEventListener('keyup', e => {
      if (e.code === 'Space') {
        if (state.spaceDown) {
          state.spaceDown = false;
          if (!state.isPanning) {
            updateCanvasCursor();
          }
        }
      }
    });
  }

  function setTool(toolName) {
    commitActiveText();
    state.tool = toolName;
    if (toolbar) {
      toolbar.querySelectorAll('[data-tool]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tool === toolName);
      });
    }
    updateCanvasCursor();
    showToast(`Tool: ${toolName.toUpperCase()}`);
  }

  // -------------------------------------------------------------
  // Initialization
  // -------------------------------------------------------------
  function init() {
    setupCanvas();
    buildStudioToolbar();
    enhanceBoardHeader();
    setupKeyboardShortcuts();
    togglePen(false); // Guarantee pen and toolbar start strictly closed on page load

    // 1. Initial Theme Synchronization
    const currentTheme = getGlobalTheme();
    setGlobalTheme(currentTheme, false);

    // 2. BroadcastChannel & Storage Event Listeners
    if (themeChannel) {
      themeChannel.onmessage = e => {
        if (e.data && e.data.theme && e.data.theme !== getGlobalTheme()) {
          setGlobalTheme(e.data.theme, false);
        }
      };
    }
    window.addEventListener('storage', e => {
      if (e.key === 'cs:theme' || e.key === 'deck_theme') {
        const next = (e.newValue === 'light') ? 'light' : 'dark';
        if (next !== getGlobalTheme()) {
          setGlobalTheme(next, false);
        }
      }
    });

    // 3. Attach Deck Theme Toggle Buttons (Direct override prevents duplicate/fighting listeners)
    function bindThemeToggle(btn) {
      if (!btn) return;
      btn.onclick = function (e) {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        toggleGlobalTheme();
      };
    }
    bindThemeToggle(document.getElementById('themeToggle'));
    bindThemeToggle(document.getElementById('mThemeToggle'));

    function bindPenToggle(btn) {
      if (!btn) return;
      btn.onclick = function (e) {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        togglePen();
      };
    }
    bindPenToggle(document.getElementById('penToggle'));
    bindPenToggle(document.getElementById('mPenToggle'));

    if (canvas) {
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);

      // Double-click to instantly edit any existing text note
      canvas.addEventListener('dblclick', e => {
        if (!state.active) return;
        if (e.target && e.target.closest && e.target.closest('.board-studio-toolbar, .board-header, .board-text-editor')) return;
        const world = screenToWorld(e.clientX, e.clientY);
        const hit = findTextObjectAt(world.x, world.y);
        if (hit) {
          e.preventDefault();
          openTextEditor(e.clientX, e.clientY, hit.obj);
        }
      });
    }

    // Two-finger trackpad & mouse wheel pan across infinite canvas
    window.addEventListener('wheel', e => {
      if (!state.active && (!boardOverlay || boardOverlay.hidden)) return;
      if (e.target && e.target.closest && e.target.closest('.board-studio-toolbar, .modal, .shortcuts-modal, .board-text-editor')) return;
      e.preventDefault();
      const dx = (e.deltaX !== undefined) ? e.deltaX : 0;
      const dy = (e.deltaY !== undefined) ? e.deltaY : 0;
      state.pan.x -= dx;
      state.pan.y -= dy;
      updateGridPosition();
      updateResetViewBtn();
      redraw();
    }, { passive: false });

    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 120));
  }

  // -------------------------------------------------------------
  // Dynamic Session-Aware Constella Favicon
  // -------------------------------------------------------------
  function applySessionFavicon() {
    try {
      if (!document.head) return;
      const path = decodeURIComponent(window.location.pathname || '');
      const title = document.title || '';
      const numMatch =
        path.match(/(?:week|session)[^0-9]*(\d{1,2})/i) ||
        title.match(/session\s*(?:⇔\s*)?(\d{1,2})/i);
      if (!numMatch) return;

      const sessionNum = numMatch[1].padStart(2, '0');
      const isMultimedia = /multimedia/i.test(path) || /^multimedia\b/i.test(title);
      const isDataStructures = /data-structures/i.test(path) || /^data structures\b/i.test(title);

      const accent = isMultimedia
        ? '#38bdf8'
        : isDataStructures
          ? '#a855f7'
          : '#ffd479';

      const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">` +
        `<rect x="2" y="2" width="60" height="60" rx="16" fill="#090e21" stroke="${accent}" stroke-width="4"/>` +
        `<circle cx="17" cy="17" r="13" fill="${accent}" fill-opacity="0.18"/>` +
        `<path d="M17 7 C17 13.5 17.5 16.5 21 16.5 C22.8 16.5 25 16.8 27 17 C25 17.2 22.8 17.5 21 17.5 C17.5 17.5 17 20.5 17 27 C17 20.5 16.5 17.5 13 17.5 C11.2 17.5 9 17.2 7 17 C9 16.8 11.2 16.5 13 16.5 C16.5 16.5 17 13.5 17 7 Z" fill="#ffd479"/>` +
        `<circle cx="17" cy="17" r="1.5" fill="#fffbeb"/>` +
        `<text x="36" y="49" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-size="30" font-weight="900" letter-spacing="-1" fill="#ffffff">${sessionNum}</text>` +
        `</svg>`;

      const dataUrl = 'data:image/svg+xml,' + encodeURIComponent(svg);
      let link = document.querySelector('link[rel="icon"][type="image/svg+xml"]') ||
                 document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        link.type = 'image/svg+xml';
        document.head.appendChild(link);
      }
      link.href = dataUrl;
    } catch (_) {}
  }

  applySessionFavicon();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // -------------------------------------------------------------
  // Global API Exports
  // -------------------------------------------------------------
  window.ConstellaTheme = {
    get: getGlobalTheme,
    set: setGlobalTheme,
    toggle: toggleGlobalTheme
  };

  window.ConstellaBoard = {
    toggleBoard,
    closeBoard,
    togglePen,
    toggleGrid,
    clearPen: clearAll,
    undoPen: undo,
    redoPen: redo,
    exportSnapshot,
    setTool,
    cycleFillMode,
    toggleTheme: toggleGlobalTheme,
    state
  };

  // Backward compatibility with legacy deck handlers
  window.toggleBoard = toggleBoard;
  window.togglePen = togglePen;
  window.clearPen = clearAll;
  window.undoPen = undo;
  window.redoPen = redo;
  window.setTheme = function(light) {
    setGlobalTheme(light ? 'light' : 'dark', true);
  };
  window.toggleTheme = toggleGlobalTheme;

})(window, document);
