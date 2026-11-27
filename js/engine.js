(function () {
  'use strict';

  window.SimRegistry = window.SimRegistry || {};

  const PhyConst = {
    gMode: (typeof localStorage !== 'undefined' && localStorage.getItem('phy_const_g')) || 'real',
    piMode: (typeof localStorage !== 'undefined' && localStorage.getItem('phy_const_pi')) || 'real',
    get g() { return this.gMode === '10' ? 10 : 9.81; },
    get pi() { return this.piMode === '3' ? 3 : 3.1415; },
    resolveG(paramG) {
      if (paramG === undefined || paramG === null || paramG === 'earth' || Math.abs(Number(paramG) - 9.81) < 0.005) {
        return this.g;
      }
      return Number(paramG);
    },
    setGMode(mode) {
      this.gMode = mode === '10' ? '10' : 'real';
      try { if (typeof localStorage !== 'undefined') localStorage.setItem('phy_const_g', this.gMode); } catch (_) {}
    },
    setPiMode(mode) {
      this.piMode = mode === '3' ? '3' : 'real';
      try { if (typeof localStorage !== 'undefined') localStorage.setItem('phy_const_pi', this.piMode); } catch (_) {}
    }
  };
  window.PhyConst = PhyConst;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  const Draw = {
    clamp,
    lerp,

    clear(ctx, w, h, bg) {
      ctx.save();
      ctx.fillStyle = bg || '#090e1a';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    },

    grid(ctx, w, h, step = 40, color = 'rgba(148, 163, 184, 0.08)') {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = step; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = step; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      ctx.restore();
    },

    text(ctx, str, x, y, opts = {}) {
      const txt = window.I18N ? window.I18N.trText(str) : String(str);
      ctx.save();
      ctx.fillStyle = opts.color || '#e2e8f0';
      ctx.font = opts.font || '12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = opts.align || 'left';
      ctx.textBaseline = opts.baseline || 'alphabetic';
      ctx.fillText(txt, x, y);
      ctx.restore();
    },

    arrow(ctx, x1, y1, x2, y2, color = '#38bdf8', width = 2.5, label = '') {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 2) return;
      const angle = Math.atan2(dy, dx);
      const head = Math.min(11, Math.max(6, len * 0.28));

      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();

      if (label) {
        const lbl = window.I18N ? window.I18N.trText(label) : label;
        ctx.font = 'bold 12px "Segoe UI", sans-serif';
        ctx.fillStyle = color;
        const ox = -Math.sin(angle) * 12;
        const oy = Math.cos(angle) * 12;
        ctx.fillText(lbl, (x1 + x2) / 2 + ox, (y1 + y2) / 2 + oy);
      }
      ctx.restore();
    },

    spring(ctx, x1, y1, x2, y2, coils = 10, amp = 9, color = '#94a3b8') {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const lead = Math.min(14, len * 0.12);
      const body = Math.max(4, len - 2 * lead);

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + ux * lead, y1 + uy * lead);
      const steps = coils * 2;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const side = (i % 2 === 1 ? 1 : -1) * amp;
        const px = x1 + ux * (lead + t * body) + nx * side;
        const py = y1 + uy * (lead + t * body) + ny * side;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(x2 - ux * lead, y2 - uy * lead);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    },

    circle(ctx, x, y, r, fill, stroke, lineWidth = 2) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
      ctx.restore();
    },

    roundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1.5) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
      ctx.restore();
    },

    graph(ctx, rect, seriesList, opts = {}) {
      const { x, y, w, h } = rect;
      ctx.save();
      ctx.fillStyle = opts.bg || 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      if (opts.title) {
        const title = window.I18N ? window.I18N.trText(opts.title) : opts.title;
        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.fillText(title, x + 10, y + 15);
      }

      const padL = 36, padR = 10, padT = 24, padB = 20;
      const gx = x + padL, gy = y + padT;
      const gw = Math.max(20, w - padL - padR);
      const gh = Math.max(20, h - padT - padB);

      // Axes
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();

      const yMin = opts.yMin !== undefined ? opts.yMin : -1;
      const yMax = opts.yMax !== undefined ? opts.yMax : 1;
      const ySpan = (yMax - yMin) || 1;

      if (yMin < 0 && yMax > 0) {
        const zeroY = gy + gh - ((0 - yMin) / ySpan) * gh;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(gx, zeroY);
        ctx.lineTo(gx + gw, zeroY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px "Segoe UI", sans-serif';
      ctx.fillText(yMax.toFixed(opts.dec ?? 1), x + 4, gy + 8);
      ctx.fillText(yMin.toFixed(opts.dec ?? 1), x + 4, gy + gh);
      if (opts.xLabel) ctx.fillText(opts.xLabel, gx + gw - 28, y + h - 5);

      for (const s of seriesList) {
        const pts = s.data || [];
        if (pts.length < 2) continue;
        ctx.strokeStyle = s.color || '#38bdf8';
        ctx.lineWidth = s.width || 2;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const px = gx + (i / Math.max(1, pts.length - 1)) * gw;
          const py = gy + gh - clamp((pts[i] - yMin) / ySpan, 0, 1) * gh;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    },

    bars(ctx, x, y, w, h, items) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      const maxVal = Math.max(1e-6, ...items.map(i => i.max || i.value || 1));
      const colW = (w - 20) / Math.max(1, items.length);
      items.forEach((it, idx) => {
        const bx = x + 10 + idx * colW + colW * 0.18;
        const bw = colW * 0.64;
        const ratio = clamp((it.value || 0) / maxVal, 0, 1);
        const bh = ratio * (h - 40);
        const by = y + h - 22 - bh;
        ctx.fillStyle = it.color || '#38bdf8';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        const bLbl = window.I18N ? window.I18N.trText(it.label) : it.label;
        const bTxt = it.text !== undefined ? (window.I18N ? window.I18N.trText(it.text) : it.text) : it.value.toFixed(1);
        ctx.fillText(bLbl, bx + bw / 2, y + h - 7);
        ctx.fillText(bTxt, bx + bw / 2, Math.max(y + 12, by - 4));
      });
      ctx.restore();
    },

    resistor(ctx, x1, y1, x2, y2, label = '', color = '#fbbf24') {
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const angle = Math.atan2(dy, dx);
      const midX = (x1 + x2) / 2, midY = (y1 + y2) / 2;

      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(midX - ux * 22, midY - uy * 22);
      ctx.moveTo(midX + ux * 22, midY + uy * 22);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.translate(midX, midY);
      ctx.rotate(angle);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.fillRect(-22, -9, 44, 18);
      ctx.strokeRect(-22, -9, 44, 18);
      ctx.restore();

      if (label) {
        Draw.text(ctx, label, midX, midY - 14, { align: 'center', color, font: 'bold 11px "Segoe UI", sans-serif' });
      }
    },

    lamp(ctx, x, y, brightness = 0, label = '') {
      const b = clamp(brightness, 0, 1.5);
      ctx.save();
      if (b > 0.02) {
        const grad = ctx.createRadialGradient(x, y, 2, x, y, 22 + b * 28);
        grad.addColorStop(0, `rgba(253, 224, 71, ${Math.min(0.85, 0.35 + b * 0.4)})`);
        grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, 22 + b * 28, 0, Math.PI * 2);
        ctx.fill();
      }
      Draw.circle(ctx, x, y, 16, b > 0.05 ? `rgba(254, 240, 138, ${0.25 + Math.min(0.75, b * 0.6)})` : '#1e293b', b > 0.05 ? '#fde047' : '#64748b', 2.2);
      ctx.strokeStyle = b > 0.05 ? '#facc15' : '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 10);
      ctx.lineTo(x + 10, y + 10);
      ctx.moveTo(x + 10, y - 10);
      ctx.lineTo(x - 10, y + 10);
      ctx.stroke();
      if (label) Draw.text(ctx, label, x, y + 28, { align: 'center', color: '#e2e8f0', font: 'bold 11px "Segoe UI", sans-serif' });
      ctx.restore();
    },

    battery(ctx, x, y, voltageLabel = '', vertical = false) {
      ctx.save();
      ctx.translate(x, y);
      if (vertical) ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.lineTo(-6, 16);
      ctx.stroke();
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(6, -9);
      ctx.lineTo(6, 9);
      ctx.stroke();
      Draw.text(ctx, '+', -15, -10, { color: '#38bdf8', font: 'bold 12px sans-serif' });
      Draw.text(ctx, '−', 11, -10, { color: '#f87171', font: 'bold 12px sans-serif' });
      ctx.restore();
      if (voltageLabel) Draw.text(ctx, voltageLabel, x, y + 28, { align: 'center', color: '#38bdf8', font: 'bold 11px "Segoe UI", sans-serif' });
    }
  };

  window.Draw = Draw;

  class PhysicsEngine {
    constructor(canvas, onTelemetry) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onTelemetry = onTelemetry;
      this.playing = true;
      this.speed = 1;
      this.w = 800;
      this.h = 440;
      this.dpr = 1;
      this.sim = null;
      this.params = {};
      this.state = {};
      this._lastTs = 0;
      this._rafId = 0;
      this._dragging = false;

      this._bindEvents();
      this.resize();
      this._loop = this._loop.bind(this);
      this._rafId = requestAnimationFrame(this._loop);
    }

    _bindEvents() {
      const getPos = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return {
          x: clientX - rect.left,
          y: clientY - rect.top
        };
      };

      this.canvas.addEventListener('pointerdown', (e) => {
        this._dragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        const p = getPos(e);
        if (this.sim && this.sim.onPointerDown) {
          this.sim.onPointerDown(this.state, p.x, p.y, this.params, this.w, this.h);
        }
      });

      this.canvas.addEventListener('pointermove', (e) => {
        const p = getPos(e);
        if (this.sim && this.sim.onPointerMove) {
          this.sim.onPointerMove(this.state, p.x, p.y, this.params, this.w, this.h, this._dragging);
        }
      });

      this.canvas.addEventListener('pointerup', (e) => {
        const p = getPos(e);
        if (this.sim && this.sim.onPointerUp) {
          this.sim.onPointerUp(this.state, p.x, p.y, this.params, this.w, this.h);
        }
        this._dragging = false;
      });
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.w = Math.max(300, Math.floor(rect.width));
      this.h = Math.max(240, Math.floor(rect.height));
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = Math.floor(this.w * this.dpr);
      this.canvas.height = Math.floor(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    load(simName, params) {
      this.sim = window.SimRegistry[simName] || null;
      this.params = Object.assign({}, params || {});
      this.reset();
    }

    reset() {
      this.state = { t: 0 };
      if (this.sim && this.sim.init) {
        this.sim.init(this.state, this.params, this.w, this.h);
      }
      this._emitTelemetry();
    }

    setParam(key, val) {
      this.params[key] = val;
      if (this.sim && this.sim.onParamChange) {
        this.sim.onParamChange(this.state, key, val, this.params, this.w, this.h);
      }
    }

    triggerAction(action) {
      if (this.sim && this.sim.onAction) {
        this.sim.onAction(this.state, action, this.params, this.w, this.h);
      }
    }

    _emitTelemetry() {
      if (this.onTelemetry && this.sim && this.sim.telemetry) {
        this.onTelemetry(this.sim.telemetry(this.state, this.params));
      }
    }

    _loop(ts) {
      if (!this._lastTs) this._lastTs = ts;
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - this._lastTs) / 1000));
      this._lastTs = ts;

      if (this.sim) {
        if (this.playing) {
          const dt = rawDt * this.speed;
          this.state.t = (this.state.t || 0) + dt;
          if (this.sim.update) {
            this.sim.update(this.state, dt, this.params, this.w, this.h);
          }
        }
        if (this.sim.draw) {
          this.sim.draw(this.ctx, this.state, this.params, this.w, this.h);
        }
        this._emitTelemetry();
      }
      this._rafId = requestAnimationFrame(this._loop);
    }
  }

  window.PhysicsEngine = PhysicsEngine;
})();
