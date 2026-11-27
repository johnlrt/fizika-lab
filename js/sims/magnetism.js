(function () {
  'use strict';
  const R = window.SimRegistry;
  const D = window.Draw;
  const PC = window.PhyConst || { g: 9.81, pi: 3.1415 };

  function drawFluxArrow(ctx, x, y, ang, color, size = 7) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.7, -size * 0.55);
    ctx.lineTo(-size * 0.7, size * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDipoleFieldLines(ctx, nx, ny, sx, sy, strength, alpha = 0.45) {
    const dir = nx >= sx ? 1 : -1;
    const midX = (nx + sx) * 0.5;
    const midY = (ny + sy) * 0.5;
    const halfSpan = Math.abs(nx - sx) * 0.5;
    const reach = (0.7 + strength * 0.08);
    const loops = [0.65, 1.15, 1.75];

    ctx.save();
    ctx.strokeStyle = `rgba(56,189,248,${alpha})`;
    ctx.lineWidth = 1.6;
    for (const k of loops) {
      for (const sgn of [-1, 1]) {
        const ctrlY = midY + sgn * halfSpan * k * reach;
        const outX = halfSpan * (0.65 + k * 0.45);
        ctx.beginPath();
        ctx.moveTo(nx, ny + sgn * 5);
        ctx.bezierCurveTo(
          nx + dir * outX, ny + sgn * halfSpan * k * 0.85,
          sx - dir * outX, sy + sgn * halfSpan * k * 0.85,
          sx, sy + sgn * 5
        );
        ctx.stroke();

        // Midpoint directional arrow (from N to S)
        const arrowY = midY + sgn * halfSpan * k * 0.64;
        const tangAng = dir > 0 ? Math.PI : 0;
        drawFluxArrow(ctx, midX, arrowY, tangAng, `rgba(56,189,248,${Math.min(0.9, alpha + 0.25)})`, 5.5);
        void ctrlY;
      }
    }
    ctx.restore();
  }

  function drawHelixCoil(ctx, x1, y1, x2, y2, turns = 6, r = 9, color = '#fbbf24') {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const lead = Math.min(12, len * 0.14);
    const body = Math.max(8, len - 2 * lead);
    const step = body / Math.max(1, turns);

    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(ang);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(lead, 0);
    ctx.moveTo(len - lead, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < turns; i++) {
      const cx = lead + (i + 0.5) * step;
      ctx.arc(cx, 0, Math.min(r, step * 0.58), Math.PI, 0, false);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 37. magnet_field: bar magnet N/S, field lines, interactive compass
  R.magnet_field = {
    init(s, p, w, h) {
      s.compass = { x: w * 0.68, y: h * 0.34 };
    },
    update() {},
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 36);
      const mx = w * 0.45, my = h * 0.54;
      const strength = p.strength ?? 5;
      const flip = !!p.flip;
      const barHalf = Math.min(100, Math.max(70, w * 0.14));
      const poleOff = barHalf * 0.85;
      const nPos = { x: mx + (flip ? -poleOff : poleOff), y: my };
      const sPos = { x: mx + (flip ? poleOff : -poleOff), y: my };

      // Vector field grid
      const step = w < 640 ? 44 : 48;
      for (let gx = 36; gx < w - 20; gx += step) {
        for (let gy = 52; gy < h - 20; gy += step) {
          if (Math.abs(gx - mx) < barHalf + 12 && Math.abs(gy - my) < 34) continue;
          const d1 = Math.max(400, (gx - nPos.x) ** 2 + (gy - nPos.y) ** 2);
          const d2 = Math.max(400, (gx - sPos.x) ** 2 + (gy - sPos.y) ** 2);
          const bx = (gx - nPos.x) / Math.pow(d1, 1.5) - (gx - sPos.x) / Math.pow(d2, 1.5);
          const by = (gy - nPos.y) / Math.pow(d1, 1.5) - (gy - sPos.y) / Math.pow(d2, 1.5);
          const len = Math.hypot(bx, by) || 1;
          const ux = bx / len, uy = by / len;
          D.arrow(ctx, gx - ux * 9, gy - uy * 9, gx + ux * 9, gy + uy * 9, 'rgba(56,189,248,0.35)', 1.4);
        }
      }

      // Curved dipole lines
      drawDipoleFieldLines(ctx, nPos.x, nPos.y, sPos.x, sPos.y, strength, 0.42);

      // Magnet bar
      if (!flip) {
        D.roundRect(ctx, mx - barHalf, my - 22, barHalf, 44, 4, '#2563eb', '#93c5fd', 2);
        D.roundRect(ctx, mx, my - 22, barHalf, 44, 4, '#dc2626', '#fca5a5', 2);
        D.text(ctx, 'S', mx - barHalf * 0.5, my + 6, { align: 'center', color: '#fff', font: 'bold 18px sans-serif' });
        D.text(ctx, 'N', mx + barHalf * 0.5, my + 6, { align: 'center', color: '#fff', font: 'bold 18px sans-serif' });
      } else {
        D.roundRect(ctx, mx - barHalf, my - 22, barHalf, 44, 4, '#dc2626', '#fca5a5', 2);
        D.roundRect(ctx, mx, my - 22, barHalf, 44, 4, '#2563eb', '#93c5fd', 2);
        D.text(ctx, 'N', mx - barHalf * 0.5, my + 6, { align: 'center', color: '#fff', font: 'bold 18px sans-serif' });
        D.text(ctx, 'S', mx + barHalf * 0.5, my + 6, { align: 'center', color: '#fff', font: 'bold 18px sans-serif' });
      }

      // Draggable compass
      const cx = D.clamp(s.compass.x, 36, w - 36);
      const cy = D.clamp(s.compass.y, 48, h - 36);
      const d1c = Math.max(400, (cx - nPos.x) ** 2 + (cy - nPos.y) ** 2);
      const d2c = Math.max(400, (cx - sPos.x) ** 2 + (cy - sPos.y) ** 2);
      const bcx = (cx - nPos.x) / Math.pow(d1c, 1.5) - (cx - sPos.x) / Math.pow(d2c, 1.5);
      const bcy = (cy - nPos.y) / Math.pow(d1c, 1.5) - (cy - sPos.y) / Math.pow(d2c, 1.5);
      const ang = Math.atan2(bcy, bcx);

      D.circle(ctx, cx, cy, 24, '#0f172a', '#fbbf24', 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(0, -5); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(0, -5); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
      D.circle(ctx, 0, 0, 2.5, '#fbbf24', null, 0);
      ctx.restore();

      D.text(ctx, 'Перетаскивайте компас мышью! Линии B выходят из N и входят в S', w * 0.5, 26, {
        align: 'center',
        color: '#cbd5e1',
        font: w < 640 ? 'bold 11px sans-serif' : 'bold 13px sans-serif'
      });
      s._bLocal = strength * 12;
    },
    onPointerDown(s, x, y) {
      if (Math.hypot(x - s.compass.x, y - s.compass.y) < 34) s._dragC = true;
    },
    onPointerMove(s, x, y, p, w, h, dragging) {
      if (dragging && s._dragC) {
        s.compass.x = D.clamp(x, 36, w - 36);
        s.compass.y = D.clamp(y, 48, h - 36);
      }
    },
    onPointerUp(s) { s._dragC = false; },
    telemetry(s, p) {
      return [
        { label: 'Полярность', value: p.flip ? 'N слева / S справа' : 'S слева / N справа' },
        { label: 'Сила магнита', value: `${p.strength ?? 5} ед.` },
        { label: 'Стрелка компаса', value: 'По касательной к B' },
        { label: 'Источник B', value: 'Постоянный магнит' }
      ];
    }
  };

  // 38. lorentz_ampere: Lorentz force (exact rotation matrix) & Ampere force (U-magnet + wire rod)
  R.lorentz_ampere = {
    init(s, p, w, h) {
      s.px = w * 0.45;
      s.py = h * 0.52;
      s.vx = (p.v0 ?? 6) * 28;
      s.vy = 0;
      s.trail = [];
    },
    update(s, dt, p, w, h) {
      const mode = p.mode || 'lorentz';
      if (mode !== 'lorentz') return;

      const B = p.B ?? 1.5;
      const q = p.charge ?? 1;
      const vTarget = (p.v0 ?? 6) * 28;
      const omega = q * B * 1.4;

      // Exact analytical rotation matrix step (zero radial drift)
      const spdNow = Math.hypot(s.vx, s.vy);
      if (spdNow < 1e-4) {
        s.vx = vTarget;
        s.vy = 0;
      } else {
        s.vx = (s.vx / spdNow) * vTarget;
        s.vy = (s.vy / spdNow) * vTarget;
      }

      const theta = omega * dt;
      const half = theta * 0.5;
      const cosH = Math.cos(half);
      const sinH = Math.sin(half);
      const sinc = Math.abs(half) > 1e-5 ? Math.sin(half) / half : 1;

      const mx = s.vx * cosH + s.vy * sinH;
      const my = -s.vx * sinH + s.vy * cosH;
      s.px += mx * dt * sinc;
      s.py += my * dt * sinc;

      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const nvx = s.vx * cosT + s.vy * sinT;
      const nvy = -s.vx * sinT + s.vy * cosT;
      const spdEnd = Math.hypot(nvx, nvy) || 1;
      s.vx = (nvx / spdEnd) * vTarget;
      s.vy = (nvy / spdEnd) * vTarget;

      s.trail.push({ x: s.px, y: s.py });
      if (s.trail.length > 260) s.trail.shift();

      if (s.px < 22 || s.px > w - 22 || s.py < 48 || s.py > h - 22) {
        s.px = Math.abs(omega) < 0.05 ? 32 : w * 0.45;
        s.py = h * 0.52;
        s.vx = vTarget;
        s.vy = 0;
        s.trail = [];
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const B = p.B ?? 1.5;
      const mode = p.mode || 'lorentz';
      const narrow = w < 640;

      if (mode === 'ampere') {
        const I = p.current ?? 5;
        const len = p.len ?? 0.5;
        const F = I * Math.abs(B) * len;
        const cx = w * 0.50;
        const topY = 66;
        const poleTopY = h * 0.34;
        const poleBotY = h * 0.72;
        const midY = (poleTopY + poleBotY) * 0.5;
        const sway = D.clamp(I * B * 4.5, narrow ? -65 : -90, narrow ? 65 : 90);
        const magW = Math.min(180, w * 0.30);

        // Horseshoe / U-magnet frame (sideways C-frame opening to the right, or vertical yoke on left)
        const yokeX = cx - magW * 0.72;
        const poleX1 = cx - magW * 0.34;
        const poleX2 = cx + magW * 0.34;
        const topIsN = B >= 0;

        // Steel U-yoke connecting upper and lower poles on the left
        ctx.save();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(poleX1, poleTopY - 14);
        ctx.lineTo(yokeX, poleTopY - 14);
        ctx.lineTo(yokeX, poleBotY + 14);
        ctx.lineTo(poleX1, poleBotY + 14);
        ctx.stroke();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Top & bottom magnetic poles (N red, S blue)
        D.roundRect(ctx, poleX1, poleTopY - 30, poleX2 - poleX1, 30, 5, topIsN ? '#dc2626' : '#2563eb', topIsN ? '#fca5a5' : '#93c5fd', 2);
        D.roundRect(ctx, poleX1, poleBotY, poleX2 - poleX1, 30, 5, topIsN ? '#2563eb' : '#dc2626', topIsN ? '#93c5fd' : '#fca5a5', 2);
        D.text(ctx, topIsN ? 'N' : 'S', cx, poleTopY - 10, { align: 'center', color: '#fff', font: 'bold 16px sans-serif' });
        D.text(ctx, topIsN ? 'S' : 'N', cx, poleBotY + 20, { align: 'center', color: '#fff', font: 'bold 16px sans-serif' });

        // Vertical B field lines inside pole gap
        if (Math.abs(B) > 0.05) {
          for (let fx = poleX1 + 18; fx <= poleX2 - 18; fx += 24) {
            const yA = topIsN ? poleTopY + 4 : poleBotY - 4;
            const yB = topIsN ? poleBotY - 4 : poleTopY + 4;
            D.arrow(ctx, fx, yA, fx, yB, 'rgba(56,189,248,0.38)', 1.5);
          }
          D.text(ctx, `B=${Math.abs(B).toFixed(1)} Тл`, poleX2 + 12, midY - 26, { color: '#38bdf8', font: 'bold 12px sans-serif' });
        }

        // Top suspension bar
        D.roundRect(ctx, cx - 54, topY - 12, 108, 12, 4, '#1e293b', '#64748b', 1.5);

        // Suspended copper wire rod in 2.5D perspective (front & back ends)
        const rodHalfX = 16 + len * 12;
        const rodHalfY = 14 + len * 10;
        const rodCenterX = cx + sway;
        const backX = rodCenterX + rodHalfX;
        const backY = midY - rodHalfY;
        const frontX = rodCenterX - rodHalfX;
        const frontY = midY + rodHalfY;

        // Flexible suspension leads
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + 28, topY);
        ctx.lineTo(backX, backY);
        ctx.moveTo(cx - 28, topY);
        ctx.lineTo(frontX, frontY);
        ctx.stroke();

        // Copper rod body
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(backX, backY);
        ctx.lineTo(frontX, frontY);
        ctx.stroke();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();

        // Current direction arrow I along rod
        const ux = (frontX - backX) / (Math.hypot(frontX - backX, frontY - backY) || 1);
        const uy = (frontY - backY) / (Math.hypot(frontX - backX, frontY - backY) || 1);
        D.arrow(ctx, rodCenterX - ux * 18, rodCenterY(midY) - uy * 18, rodCenterX + ux * 22, rodCenterY(midY) + uy * 22, '#fde047', 2.6, 'I');

        // Ampere force arrow F_A
        if (Math.abs(B) > 0.05 && I > 0.05) {
          const fDir = Math.sign(I * B) || 1;
          const fLen = D.clamp(28 + F * 6, 36, narrow ? 88 : 115);
          D.arrow(ctx, rodCenterX, midY, rodCenterX + fDir * fLen, midY, '#34d399', 3.2, `F_А=${F.toFixed(2)} Н`);
        }

        D.text(ctx, 'Сила Ампера: F_A = I·B·l·sin α', w * 0.5, 30, {
          align: 'center',
          color: '#fbbf24',
          font: narrow ? 'bold 13px sans-serif' : 'bold 15px sans-serif'
        });
        return;

        function rodCenterY(y) { return y; }
      }

      // Lorentz mode: B field crosses/dots
      const step = narrow ? 56 : 64;
      if (Math.abs(B) > 0.02) {
        for (let x = 44; x < w - 30; x += step) {
          for (let y = 58; y < h - 30; y += step) {
            D.text(ctx, B >= 0 ? '⊗' : '⊙', x, y, { align: 'center', color: 'rgba(56,189,248,0.34)', font: '16px sans-serif' });
          }
        }
      }

      // Circular trajectory trail
      if (s.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        s.trail.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.restore();
      }

      const q = p.charge ?? 1;
      const pCol = q > 0 ? '#ef4444' : (q < 0 ? '#38bdf8' : '#94a3b8');
      const spd = Math.hypot(s.vx, s.vy) || 1;
      const vLen = D.clamp(spd * 0.24, 24, 58);
      const uvx = s.vx / spd, uvy = s.vy / spd;

      D.arrow(ctx, s.px, s.py, s.px + uvx * vLen, s.py + uvy * vLen, '#34d399', 2.4, 'v');

      // Lorentz force vector perpendicular to v toward center
      const omega = q * B * 1.4;
      if (Math.abs(omega) > 0.02) {
        const sgnO = Math.sign(omega);
        const fx = uvy * sgnO;
        const fy = -uvx * sgnO;
        const fLen = D.clamp(Math.abs(q * B) * 14, 24, 56);
        D.arrow(ctx, s.px, s.py, s.px + fx * fLen, s.py + fy * fLen, '#fbbf24', 2.4, 'F_Л');
      }

      D.circle(ctx, s.px, s.py, 11, pCol, '#fff', 2);
      D.text(ctx, q > 0 ? '+' : (q < 0 ? '−' : '0'), s.px, s.py + 4, { align: 'center', color: '#fff', font: 'bold 13px sans-serif' });

      D.text(ctx, 'Сила Лоренца: F_Л = |q|·v·B·sin α (движение по окружности)', w * 0.5, 28, {
        align: 'center',
        color: '#38bdf8',
        font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif'
      });
    },
    telemetry(s, p) {
      const B = Math.abs(p.B ?? 1.5);
      if (p.mode === 'ampere') {
        const I = p.current ?? 5, L = p.len ?? 0.5;
        return [
          { label: 'Индукция B', value: `${B.toFixed(2)} Тл` },
          { label: 'Ток I', value: `${I.toFixed(1)} А` },
          { label: 'Длина l', value: `${L.toFixed(2)} м` },
          { label: 'Сила Ампера F_А', value: `${(I * B * L).toFixed(2)} Н` }
        ];
      }
      const v = p.v0 ?? 6, q = Math.abs(p.charge ?? 1);
      const Rcirc = v / Math.max(0.1, q * B);
      return [
        { label: 'Индукция B', value: `${B.toFixed(2)} Тл` },
        { label: 'Скорость v', value: `${v.toFixed(1)} м/с` },
        { label: 'Радиус R = mv/qB', value: `${Rcirc.toFixed(2)} ед.` },
        { label: 'Сила Лоренца', value: `${(q * v * B).toFixed(2)} ед.` }
      ];
    }
  };

  // 39. em_induction: Faraday's law (draggable magnet + curved field lines + 3D coil + galv wires), self-induction RL
  R.em_induction = {
    _layout(w, h) {
      const narrow = w < 640;
      const cx = w * 0.50;
      const cy = h * 0.50;
      const magHalfW = narrow ? 46 : 56;
      const restX = cx - (narrow ? 128 : 165);
      const amp = narrow ? 78 : 112;
      const minX = magHalfW + 14;
      const maxX = cx - 4;
      const gx = w - (narrow ? 72 : 108);
      const gr = narrow ? 44 : 58;
      return { narrow, cx, cy, magHalfW, restX, amp, minX, maxX, gx, gr };
    },
    init(s, p, w, h) {
      const lay = this._layout(w || 700, h || 440);
      s.magX = lay.restX;
      s.prevX = s.magX;
      s.emf = 0;
      s.iRL = 0;
      s.histIRL = [0];
      s.rlClosed = true;
      s.rlPhase = 0;
      s._draggingMag = false;
      s._manualHold = 0;
      s._oscPhase = 0;
    },
    onParamChange(s, key) {
      if (key === 'magSpeed') {
        s._manualHold = 0;
      }
    },
    update(s, dt, p, w, h) {
      const lay = this._layout(w, h);
      const speed = p.magSpeed ?? 2.5;

      if (s._draggingMag) {
        s._manualHold = 2.6;
      } else if (s._manualHold > 0) {
        s._manualHold = Math.max(0, s._manualHold - dt);
        if (s._manualHold === 0) {
          const ratio = D.clamp((s.magX - lay.restX) / Math.max(1, lay.amp), -1, 1);
          s._oscPhase = Math.asin(ratio);
        }
      } else if (p.autoOsc !== false) {
        s._oscPhase = (s._oscPhase || 0) + dt * speed;
        s.magX = D.clamp(lay.restX + Math.sin(s._oscPhase) * lay.amp, lay.minX, lay.maxX);
      }

      const vx = (s.magX - s.prevX) / Math.max(0.008, dt);
      s.prevX = s.magX;
      const nPoleX = s.magX + lay.magHalfW * 0.8;
      const dist = Math.abs(nPoleX - lay.cx);
      const coupling = Math.exp(-(dist * dist) / 7200);
      const N = p.turns ?? 20;
      const rawEmf = -vx * coupling * N * 0.0045;
      s.emf = D.lerp(s.emf || 0, rawEmf, Math.min(1, dt * 16));

      // Self-induction RL circuit dynamics
      const L = Math.max(0.1, p.inductance ?? 2);
      const Rval = Math.max(1, p.res ?? 4);
      const targetI = s.rlClosed !== false ? (p.voltage ?? 12) / Rval : 0;
      const tauRate = Rval / L;
      s.iRL += (targetI - s.iRL) * Math.min(1, tauRate * dt);
      s.rlPhase = (s.rlPhase + s.iRL * dt * 26) % 36;
      if (!s.histIRL) s.histIRL = [];
      s.histIRL.push(s.iRL);
      if (s.histIRL.length > 220) s.histIRL.shift();
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const narrow = w < 640;

      if (p.mode === 'self') {
        const L = Math.max(0.1, p.inductance ?? 2);
        const Rval = Math.max(1, p.res ?? 4);
        const U = p.voltage ?? 12;
        const iMax = U / Rval;
        const tau = L / Rval;
        const selfEmf = (s.rlClosed !== false ? U : 0) - s.iRL * Rval;
        const W = 0.5 * L * s.iRL * s.iRL;

        D.text(ctx, 'Самоиндукция в RL-цепи (кликните ключ для переключения)', w * 0.5, 26, {
          align: 'center',
          color: '#38bdf8',
          font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif'
        });

        // Top: RL Circuit Schematic
        const cx1 = narrow ? 56 : 80;
        const cx2 = w - (narrow ? 40 : 70);
        const cy1 = 68;
        const cy2 = narrow ? 186 : 196;
        const midX = (cx1 + cx2) * 0.5;
        const midY = (cy1 + cy2) * 0.5;
        s._swRect = { x: cx1 + (midX - cx1) * 0.45 - 26, y: cy1 - 22, w: 52, h: 36 };

        // Circuit loop
        ctx.strokeStyle = s.rlClosed !== false ? '#38bdf8' : '#64748b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx1, cy1);
        ctx.lineTo(cx2, cy1);
        ctx.lineTo(cx2, cy2);
        ctx.lineTo(cx1, cy2);
        ctx.closePath();
        ctx.stroke();

        // Animated current dots
        if (s.iRL > 0.05) {
          const sp = s.rlPhase || 0;
          for (let x = cx1 + sp; x < cx2; x += 36) D.circle(ctx, x, cy1, 3.2, '#fde047', null, 0);
          for (let y = cy1 + sp; y < cy2; y += 36) D.circle(ctx, cx2, y, 3.2, '#fde047', null, 0);
          for (let x = cx2 - sp; x > cx1; x -= 36) D.circle(ctx, x, cy2, 3.2, '#fde047', null, 0);
          for (let y = cy2 - sp; y > cy1; y -= 36) D.circle(ctx, cx1, y, 3.2, '#fde047', null, 0);
        }

        // Battery on left
        ctx.fillStyle = '#090e1a';
        ctx.fillRect(cx1 - 20, midY - 22, 40, 44);
        D.battery(ctx, cx1, midY, `${U} В`, true);

        // Switch on top-left
        const swX = cx1 + (midX - cx1) * 0.48;
        ctx.fillStyle = '#090e1a';
        ctx.fillRect(swX - 22, cy1 - 12, 44, 24);
        D.circle(ctx, swX - 18, cy1, 4, '#fbbf24', null, 0);
        D.circle(ctx, swX + 18, cy1, 4, '#fbbf24', null, 0);
        ctx.strokeStyle = s.rlClosed !== false ? '#34d399' : '#f87171';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(swX - 18, cy1);
        ctx.lineTo(swX + 16, s.rlClosed !== false ? cy1 : cy1 - 20);
        ctx.stroke();
        D.text(ctx, 'Ключ', swX, cy1 + 18, { align: 'center', color: '#cbd5e1', font: '10px sans-serif' });

        // Inductor L on top-right
        const indX1 = midX + 12;
        const indX2 = cx2 - 22;
        ctx.fillStyle = '#090e1a';
        ctx.fillRect(indX1, cy1 - 16, indX2 - indX1, 32);
        const magGlow = D.clamp(s.iRL / Math.max(0.5, iMax), 0, 1);
        if (magGlow > 0.04) {
          D.roundRect(ctx, indX1 + 8, cy1 - 12, indX2 - indX1 - 16, 20, 6, `rgba(56,189,248,${magGlow * 0.25})`, null, 0);
        }
        drawHelixCoil(ctx, indX1, cy1, indX2, cy1, 6, 10, '#fbbf24');
        D.text(ctx, `L = ${L.toFixed(1)} Гн`, (indX1 + indX2) * 0.5, cy1 - 18, { align: 'center', color: '#fbbf24', font: 'bold 11px sans-serif' });

        // Resistor R on bottom
        D.resistor(ctx, cx2 - 30, cy2, cx1 + 30, cy2, `R = ${Rval.toFixed(0)} Ом`, '#34d399');

        // Center readout inside loop
        D.text(ctx, `I(t) = ${s.iRL.toFixed(2)} А   |   W = ½LI² = ${W.toFixed(2)} Дж`, midX, midY - 6, {
          align: 'center',
          color: '#e2e8f0',
          font: narrow ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
        });
        D.text(ctx, `ℰ_s = ${selfEmf.toFixed(2)} В   |   τ = L/R = ${tau.toFixed(2)} с`, midX, midY + 16, {
          align: 'center',
          color: '#fbbf24',
          font: narrow ? '11px sans-serif' : '12px sans-serif'
        });

        // Bottom: live exponential I(t) graph
        const gY = cy2 + 22;
        const gH = Math.max(115, h - gY - 14);
        D.graph(ctx, { x: 26, y: gY, w: w - 52, h: gH }, [
          { data: s.histIRL, color: '#34d399', width: 2.5 }
        ], {
          title: `Нарастание тока I(t) до I_max = U/R = ${iMax.toFixed(2)} А`,
          yMin: 0,
          yMax: Math.max(1, iMax * 1.15),
          dec: 1
        });
        return;
      }

      // Faraday / EMF mode
      const lay = this._layout(w, h);
      const cx = lay.cx, cy = lay.cy;
      const N = p.turns ?? 20;
      const nTurns = Math.min(13, Math.max(5, Math.round(N / 2.2)));
      const coilW = nTurns * 7.5;
      const coilX0 = cx - coilW * 0.5;
      const coilH = narrow ? 104 : 122;
      const coilHalfH = coilH * 0.5;

      // Wires connecting coil to galvanometer
      const gx = lay.gx, gy = cy, gr = lay.gr;
      const leadOutY = cy + coilHalfH + 18;
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(coilX0 + 4, cy + coilHalfH - 4);
      ctx.lineTo(coilX0 + 4, leadOutY);
      ctx.lineTo(gx - 18, leadOutY);
      ctx.lineTo(gx - 18, gy + gr - 4);
      ctx.moveTo(coilX0 + coilW + 4, cy + coilHalfH - 4);
      ctx.lineTo(coilX0 + coilW + 4, leadOutY - 10);
      ctx.lineTo(gx + 18, leadOutY - 10);
      ctx.lineTo(gx + 18, gy + gr - 4);
      ctx.stroke();
      ctx.restore();

      // Animated current pulses on wires when EMF != 0
      if (Math.abs(s.emf) > 0.08) {
        const pulse = ((s.t * Math.sign(s.emf) * 4) % 1 + 1) % 1;
        const px = D.lerp(coilX0 + 4, gx - 18, pulse);
        D.circle(ctx, px, leadOutY, 4, '#34d399', '#fff', 1);
      }

      // 1) Back halves of 3D copper coil windings
      for (let i = 0; i < nTurns; i++) {
        const tx = coilX0 + i * 7.5;
        ctx.save();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(tx + 6, cy, 7, coilHalfH, 0, Math.PI * 0.5, Math.PI * 1.5);
        ctx.stroke();
        ctx.restore();
      }

      // 2) Curved dipole magnetic field lines around moving magnet threading the coil
      const mh = lay.magHalfW;
      const nPoleX = s.magX + mh * 0.85;
      const sPoleX = s.magX - mh * 0.85;
      drawDipoleFieldLines(ctx, nPoleX, cy, sPoleX, cy, 6.5, 0.45);

      // 3) Moving bar magnet (passes INSIDE the coil!)
      const magH = narrow ? 32 : 36;
      D.roundRect(ctx, s.magX - mh, cy - magH * 0.5, mh, magH, 4, '#2563eb', '#93c5fd', 2);
      D.roundRect(ctx, s.magX, cy - magH * 0.5, mh, magH, 4, '#dc2626', '#fca5a5', 2);
      D.text(ctx, 'S', s.magX - mh * 0.5, cy + 5, { align: 'center', color: '#fff', font: 'bold 14px sans-serif' });
      D.text(ctx, 'N', s.magX + mh * 0.5, cy + 5, { align: 'center', color: '#fff', font: 'bold 14px sans-serif' });

      // 4) Front halves of 3D copper coil windings (drawn OVER the magnet)
      for (let i = 0; i < nTurns; i++) {
        const tx = coilX0 + i * 7.5;
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(tx + 6, cy, 7, coilHalfH, 0, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
        ctx.restore();
      }

      // 5) Induced current direction arrows on front coil turns (Lenz's law)
      if (Math.abs(s.emf) > 0.06) {
        const dirY = s.emf > 0 ? -1 : 1;
        for (let i = 1; i < nTurns; i += Math.max(2, Math.floor(nTurns / 3))) {
          const ax = coilX0 + i * 7.5 + 12;
          D.arrow(ctx, ax, cy - dirY * 18, ax, cy + dirY * 18, '#34d399', 2.4);
        }
        D.text(ctx, 'I_инд', cx, cy - coilHalfH - 12, { align: 'center', color: '#34d399', font: 'bold 12px sans-serif' });
      }

      // 6) Galvanometer
      D.circle(ctx, gx, gy, gr, '#0f172a', '#34d399', 2.5);
      // Scale ticks
      for (let a = -1.1; a <= 1.11; a += 0.55) {
        const ang = -Math.PI / 2 + a;
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(gx + Math.cos(ang) * (gr - 10), gy + Math.sin(ang) * (gr - 10));
        ctx.lineTo(gx + Math.cos(ang) * (gr - 3), gy + Math.sin(ang) * (gr - 3));
        ctx.stroke();
      }
      const needleAng = -Math.PI / 2 + D.clamp(s.emf * 0.14, -1.1, 1.1);
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(needleAng) * (gr - 12), gy + Math.sin(needleAng) * (gr - 12));
      ctx.stroke();
      D.circle(ctx, gx, gy, 4, '#fbbf24', null, 0);
      D.text(ctx, 'Гальванометр', gx, gy + gr + 20, { align: 'center', color: '#cbd5e1', font: 'bold 12px sans-serif' });
      D.text(ctx, `ℰ_i = ${s.emf.toFixed(2)} В`, gx, gy + gr * 0.56, { align: 'center', color: '#fbbf24', font: 'bold 12px sans-serif' });

      D.text(ctx, 'Перетаскивайте магнит мышью вдоль оси катушки', w * 0.5, 28, {
        align: 'center',
        color: '#cbd5e1',
        font: narrow ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
      });
    },
    onPointerDown(s, x, y, p, w, h) {
      if (p.mode === 'self') {
        if (s._swRect && x >= s._swRect.x && x <= s._swRect.x + s._swRect.w && y >= s._swRect.y && y <= s._swRect.y + s._swRect.h) {
          s.rlClosed = !(s.rlClosed !== false);
        }
        return;
      }
      const lay = this._layout(w, h);
      if (Math.abs(x - s.magX) <= lay.magHalfW + 22 && Math.abs(y - lay.cy) <= 40) {
        s._draggingMag = true;
        s._dragOffX = x - s.magX;
      }
    },
    onPointerMove(s, x, y, p, w, h, dragging) {
      if (dragging && s._draggingMag && p.mode !== 'self') {
        const lay = this._layout(w, h);
        s.magX = D.clamp(x - s._dragOffX, lay.minX, lay.maxX);
      }
    },
    onPointerUp(s) {
      s._draggingMag = false;
    },
    telemetry(s, p) {
      const L = Math.max(0.1, p.inductance ?? 2);
      return [
        { label: 'ЭДС индукции ℰ_i', value: `${(s.emf || 0).toFixed(2)} В` },
        { label: 'Витки катушки N', value: `${p.turns ?? 20}` },
        { label: 'Ток RL-цепи', value: `${(s.iRL || 0).toFixed(2)} А` },
        { label: 'Энергия W = ½LI²', value: `${(0.5 * L * (s.iRL || 0) ** 2).toFixed(2)} Дж` }
      ];
    }
  };

  // 40. ac_lc_transformer: LC/RLC circuit schematic + energy bars + graphs, transformer with windings & flux
  R.ac_lc_transformer = {
    init(s) {
      s.histQ = [];
      s.histI = [];
      s.q = 1;
      s.i = 0;
    },
    update(s, dt, p) {
      const L = Math.max(0.05, p.L ?? 0.5);
      const C = Math.max(0.05, p.C ?? 0.5);
      const omega = 1 / Math.sqrt(L * C);
      s.q = Math.cos(omega * s.t);
      s.i = -omega * Math.sin(omega * s.t);
      s.histQ.push(s.q);
      s.histI.push(D.clamp(s.i * 0.4, -1.2, 1.2));
      if (s.histQ.length > 200) {
        s.histQ.shift();
        s.histI.shift();
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'lc';
      const narrow = w < 640;

      if (mode === 'transformer') {
        const n1 = p.n1 ?? 200;
        const n2 = p.n2 ?? 600;
        const u1 = p.u1 ?? 220;
        const u2 = u1 * (n2 / Math.max(10, n1));
        const k = n1 / Math.max(1, n2);

        const coreW = narrow ? 210 : 280;
        const coreH = narrow ? 190 : 220;
        const coreX = w * 0.5 - coreW * 0.5;
        const coreY = h * 0.5 - coreH * 0.5 + 8;
        const limb = narrow ? 36 : 44;
        const winX = coreX + limb;
        const winY = coreY + limb;
        const winW = coreW - 2 * limb;
        const winH = coreH - 2 * limb;

        // Laminated iron core
        D.roundRect(ctx, coreX, coreY, coreW, coreH, 10, '#334155', '#94a3b8', 2.5);
        ctx.save();
        ctx.strokeStyle = 'rgba(148,163,184,0.16)';
        ctx.lineWidth = 1;
        for (let ly = coreY + 8; ly < coreY + coreH - 6; ly += 8) {
          ctx.beginPath();
          ctx.moveTo(coreX + 4, ly);
          ctx.lineTo(coreX + coreW - 4, ly);
          ctx.stroke();
        }
        ctx.restore();
        D.roundRect(ctx, winX, winY, winW, winH, 6, '#090e1a', '#64748b', 2);

        // Pulsing magnetic flux loop inside iron core
        const flux = Math.sin(s.t * 4.5);
        const fluxAlpha = 0.25 + 0.65 * Math.abs(flux);
        const fx1 = coreX + limb * 0.5;
        const fx2 = coreX + coreW - limb * 0.5;
        const fy1 = coreY + limb * 0.5;
        const fy2 = coreY + coreH - limb * 0.5;
        ctx.save();
        ctx.strokeStyle = `rgba(56,189,248,${fluxAlpha})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -(s.t * 45) * (flux >= 0 ? 1 : -1);
        ctx.beginPath();
        ctx.roundRect(fx1, fy1, fx2 - fx1, fy2 - fy1, 8);
        ctx.stroke();
        ctx.setLineDash([]);
        // Flux direction arrows on top & bottom yokes
        const fDir = flux >= 0 ? 0 : Math.PI;
        drawFluxArrow(ctx, w * 0.5, fy1, fDir, `rgba(56,189,248,${fluxAlpha})`, 6);
        drawFluxArrow(ctx, w * 0.5, fy2, fDir + Math.PI, `rgba(56,189,248,${fluxAlpha})`, 6);
        ctx.restore();

        // Draw coil windings helper (wraps over limb)
        const drawLimbWindings = (lx, turns, col, isLeft) => {
          const yStart = winY + 6;
          const yEnd = winY + winH - 6;
          const span = yEnd - yStart;
          const pitch = span / Math.max(1, turns);
          const pad = 7;

          // Lead wires to side terminals
          const termX = isLeft ? coreX - 28 : coreX + coreW + 28;
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(isLeft ? lx - pad : lx + limb + pad, yStart);
          ctx.lineTo(termX, yStart);
          ctx.moveTo(isLeft ? lx - pad : lx + limb + pad, yEnd);
          ctx.lineTo(termX, yEnd);
          ctx.stroke();
          D.circle(ctx, termX, yStart, 4, col, '#fff', 1);
          D.circle(ctx, termX, yEnd, 4, col, '#fff', 1);

          // Front copper turns across limb
          for (let i = 0; i < turns; i++) {
            const ty = yStart + (i + 0.5) * pitch;
            ctx.strokeStyle = col;
            ctx.lineWidth = turns > 16 ? 2.2 : 3;
            ctx.beginPath();
            ctx.moveTo(lx - pad, ty - pitch * 0.25);
            ctx.quadraticCurveTo(lx + limb * 0.5, ty + pitch * 0.15, lx + limb + pad, ty + pitch * 0.25);
            ctx.stroke();
          }
          ctx.restore();
        };

        const turns1 = D.clamp(Math.round((n1 / 600) * 14) + 3, 4, 18);
        const turns2 = D.clamp(Math.round((n2 / 1200) * 20) + 3, 4, 24);
        drawLimbWindings(coreX, turns1, '#38bdf8', true);
        drawLimbWindings(coreX + coreW - limb, turns2, '#fbbf24', false);

        // Labels (responsive to narrow w=584)
        const leftLblX = coreX - 34;
        const rightLblX = coreX + coreW + 34;
        D.text(ctx, `N₁ = ${n1}`, leftLblX, coreY + coreH * 0.44, { align: 'right', color: '#38bdf8', font: 'bold 13px sans-serif' });
        D.text(ctx, `U₁ = ${u1} В`, leftLblX, coreY + coreH * 0.58, { align: 'right', color: '#e2e8f0', font: 'bold 13px sans-serif' });
        D.text(ctx, `N₂ = ${n2}`, rightLblX, coreY + coreH * 0.44, { align: 'left', color: '#34d399', font: 'bold 13px sans-serif' });
        D.text(ctx, `U₂ = ${u2.toFixed(1)} В`, rightLblX, coreY + coreH * 0.58, { align: 'left', color: '#fbbf24', font: 'bold 14px sans-serif' });

        D.text(ctx, `Коэффициент трансформации k = N₁/N₂ = ${k.toFixed(2)}`, w * 0.5, 34, {
          align: 'center',
          color: '#e2e8f0',
          font: narrow ? 'bold 13px sans-serif' : 'bold 15px sans-serif'
        });
        const typeTxt = n2 > n1 ? 'Повышающий трансформатор' : (n2 < n1 ? 'Понижающий трансформатор' : 'Согласующий (1:1)');
        D.text(ctx, `Магнитный поток Φ(t)   |   ${typeTxt}`, w * 0.5, coreY + coreH + 28, {
          align: 'center',
          color: '#38bdf8',
          font: 'bold 12px sans-serif'
        });
        return;
      }

      // LC / RLC mode: top row = Energy Bars + Compact Circuit Schematic + Formula Card; bottom = q(t) & i(t) graph
      const L = Math.max(0.05, p.L ?? 0.5);
      const C = Math.max(0.05, p.C ?? 0.5);
      const T = 2 * PC.pi * Math.sqrt(L * C);
      const wE = s.q * s.q;
      const wM = Math.max(0, 1 - wE);

      const pad = narrow ? 18 : 30;
      const topY = 28;
      const topH = narrow ? 156 : 168;
      const barsW = narrow ? 128 : 170;
      const schW = narrow ? 168 : 220;
      const gap = narrow ? 10 : 16;
      const infoX = pad + barsW + gap + schW + gap;
      const infoW = Math.max(150, w - infoX - pad);

      D.bars(ctx, pad, topY, barsW, topH, [
        { label: 'W_электр', value: wE, max: 1.1, color: '#38bdf8' },
        { label: 'W_магнит', value: wM, max: 1.1, color: '#fbbf24' }
      ]);

      // Compact LC / RLC circuit schematic synchronized with q(t), i(t)
      const schX = pad + barsW + gap;
      D.roundRect(ctx, schX, topY, schW, topH, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      const lx1 = schX + 34;
      const lx2 = schX + schW - 34;
      const ly1 = topY + 34;
      const ly2 = topY + topH - 30;
      const lMidY = (ly1 + ly2) * 0.5;

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(lx1, ly1); ctx.lineTo(lx2, ly1);
      ctx.lineTo(lx2, ly2); ctx.lineTo(lx1, ly2);
      ctx.closePath();
      ctx.stroke();

      // Capacitor C on left branch
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(lx1 - 16, lMidY - 14, 32, 28);
      const eGlow = Math.abs(s.q);
      ctx.fillStyle = `rgba(56,189,248,${0.12 + eGlow * 0.38})`;
      ctx.fillRect(lx1 - 14, lMidY - 8, 28, 16);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lx1 - 16, lMidY - 8); ctx.lineTo(lx1 + 16, lMidY - 8);
      ctx.moveTo(lx1 - 16, lMidY + 8); ctx.lineTo(lx1 + 16, lMidY + 8);
      ctx.stroke();
      if (eGlow > 0.12) {
        D.text(ctx, s.q >= 0 ? '+' : '−', lx1 - 22, lMidY - 11, { color: s.q >= 0 ? '#ef4444' : '#38bdf8', font: 'bold 12px sans-serif' });
        D.text(ctx, s.q >= 0 ? '−' : '+', lx1 - 22, lMidY + 18, { color: s.q >= 0 ? '#38bdf8' : '#ef4444', font: 'bold 12px sans-serif' });
      }
      D.text(ctx, 'C', lx1 + 22, lMidY + 4, { color: '#38bdf8', font: 'bold 11px sans-serif' });

      // Inductor L on right branch (vertical helix)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(lx2 - 12, lMidY - 28, 24, 56);
      const mGlow = Math.min(1, Math.abs(s.i) * 0.45);
      if (mGlow > 0.08) {
        D.roundRect(ctx, lx2 - 10, lMidY - 22, 20, 44, 5, `rgba(251,191,36,${mGlow * 0.3})`, null, 0);
      }
      drawHelixCoil(ctx, lx2, ly1 + 12, lx2, ly2 - 12, 5, 8, '#fbbf24');
      D.text(ctx, 'L', lx2 - 20, lMidY + 4, { color: '#fbbf24', font: 'bold 11px sans-serif' });

      // Resistor R on top wire in RLC mode
      if (mode === 'rlc') {
        D.resistor(ctx, lx1 + 14, ly1, lx2 - 14, ly1, 'R', '#34d399');
      }

      // Current direction arrow on bottom wire synchronized with s.i
      if (Math.abs(s.i) > 0.08) {
        const dir = s.i > 0 ? 1 : -1;
        const mx = (lx1 + lx2) * 0.5;
        D.arrow(ctx, mx - dir * 18, ly2, mx + dir * 18, ly2, '#fbbf24', 2.4);
      }
      D.text(ctx, mode === 'rlc' ? 'RLC-контур' : 'LC-контур', (lx1 + lx2) * 0.5, topY + 18, {
        align: 'center',
        color: '#cbd5e1',
        font: 'bold 11px sans-serif'
      });

      // Right Info Card
      D.roundRect(ctx, infoX, topY, infoW, topH, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      const tx = infoX + 12;
      D.text(ctx, 'Колебательный контур', tx, topY + 28, { color: '#e2e8f0', font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif' });
      D.text(ctx, `T = 2π√(L·C) = ${T.toFixed(2)} с`, tx, topY + 56, { color: '#34d399', font: narrow ? 'bold 12px sans-serif' : 'bold 13px sans-serif' });
      D.text(ctx, `ν = ${(1 / Math.max(1e-4, T)).toFixed(2)} Гц`, tx, topY + 82, { color: '#38bdf8', font: narrow ? '12px sans-serif' : '13px sans-serif' });
      if (mode === 'rlc') {
        const Rval = p.res ?? 20, freq = p.freq ?? 50;
        const xl = 2 * PC.pi * freq * (L * 0.1);
        const xc = 1 / Math.max(0.001, 2 * PC.pi * freq * (C * 1e-4));
        const Z = Math.hypot(Rval, xl - xc);
        D.text(ctx, `Z = ${Z.toFixed(1)} Ом`, tx, topY + 112, { color: '#fbbf24', font: 'bold 13px sans-serif' });
        D.text(ctx, `X_L=${xl.toFixed(0)} | X_C=${xc.toFixed(0)} Ом`, tx, topY + 136, { color: '#cbd5e1', font: '11px sans-serif' });
      } else {
        D.text(ctx, `q/q₀ = ${s.q.toFixed(2)}  |  i/i₀ = ${s.i.toFixed(2)}`, tx, topY + 114, { color: '#fbbf24', font: '12px sans-serif' });
      }

      // Bottom graph
      const gY = topY + topH + 14;
      D.graph(ctx, { x: pad, y: gY, w: w - pad * 2, h: Math.max(110, h - gY - 14) }, [
        { data: s.histQ, color: '#38bdf8' },
        { data: s.histI, color: '#fbbf24' }
      ], { title: 'Заряд q(t) [синий] и сила тока i(t) [жёлтый]', yMin: -1.3, yMax: 1.3 });
    },
    telemetry(s, p) {
      if (p.mode === 'transformer') {
        const n1 = p.n1 ?? 200, n2 = p.n2 ?? 600, u1 = p.u1 ?? 220;
        return [
          { label: 'Первичная U₁', value: `${u1} В` },
          { label: 'Вторичная U₂', value: `${(u1 * (n2 / Math.max(10, n1))).toFixed(1)} В` },
          { label: 'k = N₁/N₂', value: `${(n1 / Math.max(1, n2)).toFixed(2)}` },
          { label: 'Тип', value: n2 > n1 ? 'Повышающий' : 'Понижающий' }
        ];
      }
      const L = Math.max(0.05, p.L ?? 0.5), C = Math.max(0.05, p.C ?? 0.5);
      const T = 2 * PC.pi * Math.sqrt(L * C);
      return [
        { label: 'Период T', value: `${T.toFixed(2)} с` },
        { label: 'Частота ν', value: `${(1 / Math.max(1e-4, T)).toFixed(2)} Гц` },
        { label: 'Заряд q/q₀', value: `${(s.q || 0).toFixed(2)}` },
        { label: 'Ток i/i₀', value: `${(s.i || 0).toFixed(2)}` }
      ];
    }
  };

  // 41. em_waves_radio: perpendicular E & B wave, responsive EM spectrum, AM radio tower + envelope + receiver
  R.em_waves_radio = {
    init(s) { s.phase = 0; },
    update(s, dt, p) { s.phase += dt * (p.freq ?? 2.5) * 3; },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'wave';
      const cy = h * 0.50;
      const narrow = w < 640;

      if (mode === 'spectrum') {
        const bands = [
          { name: 'Радиоволны', short: 'Радио', col: '#64748b', range: 'λ > 1 мм', desc: 'Радиосвязь, ТВ, Wi-Fi' },
          { name: 'Микроволны', short: 'СВЧ', col: '#0ea5e9', range: '1 мм – 1 м', desc: 'Радары, спутники, печи' },
          { name: 'ИК', short: 'ИК', col: '#f97316', range: '780 нм – 1 мм', desc: 'Тепловое излучение, пульты' },
          { name: 'Видимый', short: 'Видимый', col: '#22c55e', range: '380 – 780 нм', desc: 'Свет, воспринимаемый глазом' },
          { name: 'УФ', short: 'УФ', col: '#a855f7', range: '10 – 380 нм', desc: 'Загар, стерилизация' },
          { name: 'Рентген', short: 'Рентген', col: '#38bdf8', range: '0.01 – 10 нм', desc: 'Медицинская диагностика' },
          { name: 'Гамма', short: 'Гамма', col: '#f43f5e', range: 'λ < 0.01 нм', desc: 'Ядерные реакции, космос' }
        ];
        const padX = narrow ? 20 : 40;
        const bw = (w - padX * 2) / bands.length;
        const sel = D.clamp(Math.floor(p.bandIdx ?? 3), 0, 6);
        const barY = h * 0.28;
        const barH = 74;

        D.text(ctx, 'Шкала электромагнитных волн (рост ν и энергии E = hν →)', w * 0.5, 42, {
          align: 'center',
          color: '#e2e8f0',
          font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif'
        });

        bands.forEach((b, i) => {
          const bx = padX + i * bw;
          const active = i === sel;
          D.roundRect(ctx, bx + 2, barY, bw - 4, barH, 6, b.col, active ? '#fff' : null, active ? 3 : 0);
          const lbl = narrow ? b.short : b.name;
          const lblY = barY + barH + (narrow && i % 2 === 1 ? 34 : 18);
          D.text(ctx, lbl, bx + bw * 0.5, lblY, {
            align: 'center',
            color: active ? '#fbbf24' : '#cbd5e1',
            font: narrow ? 'bold 11px sans-serif' : 'bold 12px sans-serif'
          });
        });

        // Selected band info box
        const cur = bands[sel];
        const boxW = Math.min(460, w - padX * 2);
        const boxX = w * 0.5 - boxW * 0.5;
        const boxY = barY + barH + (narrow ? 56 : 46);
        D.roundRect(ctx, boxX, boxY, boxW, 86, 10, 'rgba(15,23,42,0.9)', cur.col, 2);
        D.text(ctx, `${cur.name}  (${cur.range})`, w * 0.5, boxY + 32, { align: 'center', color: '#fbbf24', font: 'bold 15px sans-serif' });
        D.text(ctx, cur.desc, w * 0.5, boxY + 62, { align: 'center', color: '#e2e8f0', font: '13px sans-serif' });
        return;
      }

      if (mode === 'radio') {
        D.text(ctx, 'Амплитудная модуляция (AM) для радиосвязи', w * 0.5, 34, {
          align: 'center',
          color: '#38bdf8',
          font: narrow ? 'bold 13px sans-serif' : 'bold 15px sans-serif'
        });

        const txX = narrow ? 50 : 68;
        const rxX = w - (narrow ? 50 : 68);
        const baseY = cy + 95;
        const towerTopY = cy - 68;

        // Transmitting tower antenna (left)
        ctx.save();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(txX - 18, baseY);
        ctx.lineTo(txX, towerTopY);
        ctx.lineTo(txX + 18, baseY);
        ctx.moveTo(txX - 12, baseY - 40);
        ctx.lineTo(txX + 12, baseY - 40);
        ctx.moveTo(txX - 7, baseY - 90);
        ctx.lineTo(txX + 7, baseY - 90);
        ctx.stroke();
        // Pulsing beacon at tower tip
        const pulseR = 6 + 10 * ((s.phase * 0.2) % 1);
        D.circle(ctx, txX, towerTopY - 4, pulseR, null, 'rgba(56,189,248,0.55)', 1.5);
        D.circle(ctx, txX, towerTopY - 4, 5, '#38bdf8', '#fff', 1.5);
        ctx.restore();
        D.text(ctx, 'Передатчик', txX, baseY + 20, { align: 'center', color: '#38bdf8', font: 'bold 11px sans-serif' });

        // Receiving antenna (right)
        ctx.save();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(rxX, baseY);
        ctx.lineTo(rxX, towerTopY + 12);
        ctx.moveTo(rxX - 16, towerTopY + 22);
        ctx.lineTo(rxX, towerTopY + 34);
        ctx.lineTo(rxX + 16, towerTopY + 22);
        ctx.stroke();
        const rxEnv = 0.55 + 0.45 * Math.sin((rxX - 24) * 0.025 - s.phase * 0.35);
        D.circle(ctx, rxX, towerTopY + 10, 5, `rgba(52,211,153,${0.4 + rxEnv * 0.6})`, '#fff', 1.5);
        D.roundRect(ctx, rxX - 18, baseY - 24, 36, 24, 4, '#1e293b', '#34d399', 1.5);
        ctx.restore();
        D.text(ctx, 'Приёмник', rxX, baseY + 20, { align: 'center', color: '#34d399', font: 'bold 11px sans-serif' });

        // Wave propagation span between antennas
        const wx1 = txX + 26;
        const wx2 = rxX - 26;
        const amp = narrow ? 68 : 82;
        const lamFactor = 160 / Math.max(60, p.lambda ?? 140);

        // Dashed AM modulation envelopes (top & bottom)
        ctx.save();
        ctx.strokeStyle = 'rgba(56,189,248,0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        for (const sgn of [-1, 1]) {
          ctx.beginPath();
          for (let x = wx1; x <= wx2; x += 3) {
            const mod = 0.52 + 0.48 * Math.sin(x * 0.026 - s.phase * 0.35);
            const y = cy + sgn * mod * amp;
            if (x === wx1) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // High-frequency modulated carrier wave
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = wx1; x <= wx2; x += 2) {
          const mod = 0.52 + 0.48 * Math.sin(x * 0.026 - s.phase * 0.35);
          const y = cy + mod * amp * Math.sin(x * 0.19 * lamFactor - s.phase * 2);
          if (x === wx1) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        D.text(ctx, 'Огибающая (звук) + несущая волна', w * 0.5, cy + amp + 26, {
          align: 'center',
          color: '#fbbf24',
          font: '12px sans-serif'
        });
        return;
      }

      // 3D projected E (vertical) and B (diagonal depth)
      ctx.strokeStyle = '#64748b';
      ctx.beginPath(); ctx.moveTo(36, cy); ctx.lineTo(w - 36, cy); ctx.stroke();
      const lam = p.lambda ?? 160;
      const k = (2 * Math.PI) / Math.max(50, lam);
      const ampE = narrow ? 72 : 86;

      // Envelope curves for E and B tips
      ctx.save();
      ctx.strokeStyle = 'rgba(244,63,94,0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let x = 44; x <= w - 44; x += 3) {
        const ey = Math.sin(k * (x - 44) - s.phase) * ampE;
        if (x === 44) ctx.moveTo(x, cy - ey); else ctx.lineTo(x, cy - ey);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56,189,248,0.65)';
      ctx.beginPath();
      for (let x = 44; x <= w - 44; x += 3) {
        const val = Math.sin(k * (x - 44) - s.phase);
        const bx = x + val * 34;
        const by = cy + val * 30;
        if (x === 44) ctx.moveTo(bx, by); else ctx.lineTo(bx, by);
      }
      ctx.stroke();

      for (let x = 44; x < w - 44; x += 14) {
        const val = Math.sin(k * (x - 44) - s.phase);
        const ey = val * ampE;
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, cy - ey); ctx.stroke();
        ctx.strokeStyle = '#38bdf8';
        ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + val * 34, cy + val * 30); ctx.stroke();
      }
      ctx.restore();

      D.arrow(ctx, w - 125, cy - ampE - 24, w - 42, cy - ampE - 24, '#34d399', 2.4, 'c');
      D.text(ctx, 'Красный: вектор E  |  Синий: вектор B  (E ⊥ B ⊥ c)', w * 0.5, 32, {
        align: 'center',
        color: '#e2e8f0',
        font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif'
      });
    },
    telemetry(s, p) {
      const lam = (p.lambda ?? 160) / 80;
      const c = 3e8;
      return [
        { label: 'Скорость волны c', value: '3×10⁸ м/с' },
        { label: 'Длина волны λ', value: `${lam.toFixed(2)} м` },
        { label: 'Частота ν = c/λ', value: `${(c / Math.max(0.01, lam) / 1e6).toFixed(1)} МГц` },
        { label: 'Поперечность', value: 'E ⊥ B ⊥ v' }
      ];
    }
  };
})();
