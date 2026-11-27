(function () {
  'use strict';
  const R = window.SimRegistry;
  const D = window.Draw;
  const PC = window.PhyConst || { g: 9.81, pi: 3.1415, resolveG: (v) => Number(v ?? 9.81) };

  // 1. measurement: ruler, cylinder, thermometer, stopwatch, division value & accuracy
  R.measurement = {
    init(s, p) {
      s.objLen = p.objLen ?? 6.4;
      s.liquidVol = p.liquidVol ?? 46;
      s.tempC = p.tempC ?? 24;
    },
    update(s, dt, p) {
      s.objLen = p.objLen ?? 6.4;
      s.liquidVol = p.liquidVol ?? 46;
      s.tempC = p.tempC ?? 24;
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'ruler';
      const div = Number(p.division || 0.5);
      const err = div / 2;

      if (mode === 'quantities' || mode === 'ruler' || mode === 'accuracy') {
        const rx = 50, ry = 195, rw = Math.max(120, w - 110);
        const maxCm = 12;
        const pxPerCm = rw / maxCm;
        const val = D.clamp(s.objLen, 0.5, 11.5);

        // Object being measured (draggable)
        const blockW = val * pxPerCm;
        D.roundRect(ctx, rx, ry - 68, blockW, 44, 6, '#3b82f6', '#93c5fd', 2);
        // Drag grip on right edge
        ctx.strokeStyle = 'rgba(224,242,254,0.8)';
        ctx.lineWidth = 1.5;
        for (let g = -8; g <= 8; g += 8) {
          ctx.beginPath();
          ctx.moveTo(rx + blockW - 8, ry - 46 + g - 3);
          ctx.lineTo(rx + blockW - 8, ry - 46 + g + 3);
          ctx.stroke();
        }
        D.text(ctx, `Брусок (тяните край)`, rx, ry - 76, { color: '#93c5fd', font: 'bold 12px sans-serif' });

        // Ruler body
        D.roundRect(ctx, rx - 10, ry, rw + 20, 74, 6, '#1e293b', '#475569', 2);
        const totalSteps = Math.round(maxCm / div);
        for (let i = 0; i <= totalSteps; i++) {
          const cm = i * div;
          const x = rx + cm * pxPerCm;
          const isMajor = Math.abs(cm - Math.round(cm)) < 1e-6;
          const tickH = isMajor ? 26 : (div < 0.5 && i % 2 === 0 ? 18 : 13);
          ctx.strokeStyle = isMajor ? '#f8fafc' : '#94a3b8';
          ctx.lineWidth = isMajor ? 2 : 1;
          ctx.beginPath();
          ctx.moveTo(x, ry);
          ctx.lineTo(x, ry + tickH);
          ctx.stroke();
          if (isMajor) {
            D.text(ctx, String(Math.round(cm)), x, ry + 42, { align: 'center', color: '#e2e8f0', font: 'bold 11px sans-serif' });
          }
        }
        D.text(ctx, 'см', rx + rw + 16, ry + 42, { color: '#94a3b8', font: '11px sans-serif' });

        // Guide line
        const endX = rx + blockW;
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(endX, ry - 78);
        ctx.lineTo(endX, ry + 78);
        ctx.stroke();
        ctx.restore();

        const measured = Math.round(val / div) * div;
        const boxW = Math.min(440, w - 90);
        const boxX = Math.max(20, (w - boxW) * 0.5);
        const infoFont = boxW < 420 ? 'bold 11.5px sans-serif' : 'bold 12.5px sans-serif';
        D.roundRect(ctx, boxX, 28, boxW, 64, 8, 'rgba(30,41,59,0.9)', '#38bdf8', 1.5);
        D.text(ctx, `Цена деления: C = ${div} см   |   Погрешность: Δl = ±${err.toFixed(2)} см`, boxX + 14, 52, { color: '#38bdf8', font: infoFont });
        D.text(ctx, `Результат измерения: l = (${measured.toFixed(2)} ± ${err.toFixed(2)}) см`, boxX + 14, 76, { color: '#fbbf24', font: infoFont });
      } else {
        // Graduated cylinder + thermometer
        const cx = w * 0.28, cy = 62, ch = Math.min(280, Math.max(160, h - 135)), cw = 92;
        const maxV = 100;
        const vDiv = div >= 1 ? 5 : 2;
        const vol = D.clamp(s.liquidVol, 5, 95);
        const fillH = (vol / maxV) * ch;
        const fillY = cy + ch - fillH;

        // Cylinder base pedestal & rim
        D.roundRect(ctx, cx - cw * 0.72, cy + ch, cw * 1.44, 12, 5, '#334155', '#64748b', 1.5);
        D.roundRect(ctx, cx - cw / 2 - 4, cy - 5, cw + 8, 8, 4, '#1e293b', '#94a3b8', 1.5);

        // Glass body
        D.roundRect(ctx, cx - cw / 2, cy, cw, ch, 6, 'rgba(15,23,42,0.65)', '#94a3b8', 2);

        // Liquid column with concave meniscus
        const lx1 = cx - cw / 2 + 3;
        const lx2 = cx + cw / 2 - 3;
        const botY = cy + ch - 2;
        const menRise = 5.5;
        ctx.save();
        const liqGrad = ctx.createLinearGradient(0, fillY, 0, botY);
        liqGrad.addColorStop(0, 'rgba(56,189,248,0.68)');
        liqGrad.addColorStop(1, 'rgba(14,116,144,0.78)');
        ctx.fillStyle = liqGrad;
        ctx.beginPath();
        ctx.moveTo(lx1, botY);
        ctx.lineTo(lx1, fillY - menRise);
        ctx.quadraticCurveTo(cx, fillY + menRise, lx2, fillY - menRise);
        ctx.lineTo(lx2, botY);
        ctx.closePath();
        ctx.fill();

        // Meniscus highlight rim
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lx1, fillY - menRise);
        ctx.quadraticCurveTo(cx, fillY + menRise, lx2, fillY - menRise);
        ctx.stroke();

        // Dashed reading line at bottom of meniscus
        ctx.strokeStyle = 'rgba(251,191,36,0.75)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cx - cw / 2 - 10, fillY);
        ctx.lineTo(cx + cw / 2 + 12, fillY);
        ctx.stroke();
        ctx.restore();

        // Scale ticks
        for (let v = 0; v <= maxV; v += vDiv) {
          const y = cy + ch - (v / maxV) * ch;
          const maj = v % 10 === 0;
          const mid = !maj && v % 5 === 0;
          ctx.strokeStyle = maj ? '#f8fafc' : '#94a3b8';
          ctx.lineWidth = maj ? 1.8 : 1;
          ctx.beginPath();
          ctx.moveTo(cx - cw / 2, y);
          ctx.lineTo(cx - cw / 2 + (maj ? 22 : (mid ? 16 : 10)), y);
          ctx.stroke();
          if (maj) D.text(ctx, `${v}`, cx - cw / 2 + 26, y + 4, { color: '#e2e8f0', font: '11px sans-serif' });
        }
        // Glass specular highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + cw / 2 - 10, cy + 10);
        ctx.lineTo(cx + cw / 2 - 10, cy + ch - 10);
        ctx.stroke();

        D.text(ctx, `Мензурка: V = ${s.liquidVol.toFixed(0)} ± ${(vDiv / 2).toFixed(1)} мл`, cx, cy + ch + 34, { align: 'center', color: '#38bdf8', font: 'bold 13px sans-serif' });

        // Thermometer
        const tx = w * 0.69, ty = 62, th = Math.min(260, Math.max(150, h - 150));
        D.roundRect(ctx, tx - 14, ty, 28, th, 14, '#1e293b', '#94a3b8', 2);
        D.circle(ctx, tx, ty + th + 12, 20, '#ef4444', '#fca5a5', 2);
        const frac = D.clamp((s.tempC + 20) / 120, 0, 1);
        const mh = frac * (th - 16);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(tx - 6, ty + th - mh, 12, mh + 6);
        for (let t = -20; t <= 100; t += 10) {
          const y = ty + th - ((t + 20) / 120) * (th - 16);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(tx + 14, y);
          ctx.lineTo(tx + 28, y);
          ctx.stroke();
          D.text(ctx, `${t}°C`, tx + 32, y + 4, { color: '#cbd5e1', font: '11px sans-serif' });
        }
        D.text(ctx, `Термометр: T = ${s.tempC.toFixed(1)} °C`, tx, ty + th + 50, { align: 'center', color: '#f87171', font: 'bold 13px sans-serif' });
      }
    },
    onPointerMove(s, x, y, p, w, h, dragging) {
      if (!dragging) return;
      const rx = 50, rw = Math.max(120, w - 110);
      if ((p.mode || 'ruler') !== 'cylinder') {
        p.objLen = Number(D.clamp(((x - rx) / rw) * 12, 0.5, 11.5).toFixed(2));
        s.objLen = p.objLen;
      }
    },
    telemetry(s, p) {
      const div = Number(p.division || 0.5);
      return [
        { label: 'Цена деления C', value: `${div} см` },
        { label: 'Погрешность Δ', value: `±${(div / 2).toFixed(2)} см` },
        { label: 'Длина бруска', value: `${(s.objLen || 6.4).toFixed(2)} см` },
        { label: 'Объём / Темп.', value: `${(s.liquidVol || 46).toFixed(0)} мл / ${(s.tempC || 24).toFixed(0)} °C` }
      ];
    }
  };

  // 2. vectors: 2D vector addition, resultant force/displacement
  R.vectors = {
    init(s, p) {
      s.ox = 220; s.oy = 240;
      s.ax = 150; s.ay = -60;
      s.bx = 90; s.by = 110;
    },
    update(s, dt, p) {
      if (p.aMag !== undefined && p.aAng !== undefined && !s._customDrag) {
        const ra = (p.aAng * Math.PI) / 180;
        s.ax = p.aMag * 18 * Math.cos(ra);
        s.ay = -p.aMag * 18 * Math.sin(ra);
      }
      if (p.bMag !== undefined && p.bAng !== undefined && !s._customDrag) {
        const rb = (p.bAng * Math.PI) / 180;
        s.bx = p.bMag * 18 * Math.cos(rb);
        s.by = -p.bMag * 18 * Math.sin(rb);
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 36);
      const ox = w * 0.35, oy = h * 0.56;
      s.ox = ox; s.oy = oy;

      // Axes
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(40, oy); ctx.lineTo(w - 40, oy);
      ctx.moveTo(ox, 30); ctx.lineTo(ox, h - 30);
      ctx.stroke();

      const rx = s.ax + s.bx, ry = s.ay + s.by;

      // Parallelogram dashed lines
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.4)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(ox + s.ax, oy + s.ay);
      ctx.lineTo(ox + rx, oy + ry);
      ctx.moveTo(ox + s.bx, oy + s.by);
      ctx.lineTo(ox + rx, oy + ry);
      ctx.stroke();
      ctx.restore();

      D.arrow(ctx, ox, oy, ox + s.ax, oy + s.ay, '#38bdf8', 3, 'A');
      D.arrow(ctx, ox, oy, ox + s.bx, oy + s.by, '#34d399', 3, 'B');
      D.arrow(ctx, ox, oy, ox + rx, oy + ry, '#fbbf24', 3.5, 'R = A + B');

      D.circle(ctx, ox + s.ax, oy + s.ay, 6, '#38bdf8', '#fff', 1.5);
      D.circle(ctx, ox + s.bx, oy + s.by, 6, '#34d399', '#fff', 1.5);
      D.text(ctx, 'Перетаскивайте концы векторов A и B мышью', 18, 26, { color: '#94a3b8' });
    },
    onPointerDown(s, x, y) {
      const dA = Math.hypot(x - (s.ox + s.ax), y - (s.oy + s.ay));
      const dB = Math.hypot(x - (s.ox + s.bx), y - (s.oy + s.by));
      s._dragVec = dA < 22 ? 'A' : (dB < 22 ? 'B' : null);
    },
    onPointerMove(s, x, y, p, w, h, dragging) {
      if (!dragging || !s._dragVec) return;
      s._customDrag = true;
      if (s._dragVec === 'A') {
        s.ax = D.clamp(x - s.ox, -240, 320);
        s.ay = D.clamp(y - s.oy, -200, 180);
      } else {
        s.bx = D.clamp(x - s.ox, -240, 320);
        s.by = D.clamp(y - s.oy, -200, 180);
      }
    },
    onPointerUp(s) { s._dragVec = null; },
    onParamChange(s) { s._customDrag = false; },
    telemetry(s) {
      const scale = 18;
      const a = Math.hypot(s.ax, s.ay) / scale;
      const b = Math.hypot(s.bx, s.by) / scale;
      const r = Math.hypot(s.ax + s.bx, s.ay + s.by) / scale;
      const ang = (Math.atan2(-(s.ay + s.by), s.ax + s.bx) * 180) / Math.PI;
      return [
        { label: '|A|', value: `${a.toFixed(1)} ед.` },
        { label: '|B|', value: `${b.toFixed(1)} ед.` },
        { label: '|R| = |A+B|', value: `${r.toFixed(1)} ед.` },
        { label: 'Угол R', value: `${ang.toFixed(1)}°` }
      ];
    }
  };

  // 3. linear_motion: trajectory vs path vs displacement, uniform, accelerated, s(t) & v(t) graphs, 1:3:5 rule, average speed
  R.linear_motion = {
    init(s, p) {
      s.x = 0;
      s.v = p.v0 ?? 4;
      s.path = 0;
      s.time = 0;
      s.histX = [0];
      s.histV = [s.v];
      s.curvePts = [];
    },
    update(s, dt, p) {
      const mode = p.mode || 'uniform';
      const v0 = p.v0 ?? 4;
      const a = mode === 'uniform' || mode === 'trajectory' ? 0 : (p.a ?? 1.5);
      if (s.time > 14) return;
      s.time += dt;
      if (mode === 'average') {
        const v1 = p.v1 ?? 12;
        const v2 = p.v2 ?? 4;
        const halfT = 5;
        s.v = s.time < halfT ? v1 : v2;
        s.x += s.v * dt;
        s.path += Math.abs(s.v) * dt;
      } else if (mode === 'trajectory') {
        s.v = v0;
        s.path += Math.abs(v0) * dt;
        const u = D.clamp(s.time / 10, 0, 1);
        const py = Math.sin(u * Math.PI * 2) * (p.curveAmp ?? 70);
        s.curvePts.push({ u, y: py });
        s.x = Math.hypot(u * 400, py) / 20;
      } else {
        s.v = v0 + a * s.time;
        s.x = v0 * s.time + 0.5 * a * s.time * s.time;
        s.path += Math.abs(s.v) * dt;
      }
      if (s.histX.length < 240) {
        s.histX.push(s.x);
        s.histV.push(s.v);
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'uniform';

      if (mode === 'trajectory') {
        const sx = Math.min(90, w * 0.14), sy = h * 0.5;
        const pathW = Math.max(200, Math.min(420, w - sx - 70));
        // Full sine path
        ctx.strokeStyle = 'rgba(148,163,184,0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const u = i / 100;
          const px = sx + u * pathW;
          const py = sy + Math.sin(u * Math.PI * 2) * (p.curveAmp ?? 70);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Traveled trajectory
        if (s.curvePts.length > 1) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          s.curvePts.forEach((pt, idx) => {
            const px = sx + pt.u * pathW;
            const py = sy + pt.y;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
          const last = s.curvePts[s.curvePts.length - 1];
          const lx = sx + last.u * pathW;
          const ly = sy + last.y;
          D.arrow(ctx, sx, sy, lx, ly, '#fbbf24', 2.5, 'S (перемещение)');
          D.circle(ctx, lx, ly, 10, '#f43f5e', '#fff', 2);
        }
        D.circle(ctx, sx, sy, 6, '#34d399', '#fff', 1.5);
        D.text(ctx, 'Старт', sx - 12, sy - 14, { color: '#34d399' });
        D.text(ctx, 'Синяя кривая — траектория (путь l), жёлтый вектор — перемещение S', 24, 28, {
          color: '#cbd5e1',
          font: w < 620 ? '11.5px sans-serif' : '12.5px sans-serif'
        });
        return;
      }

      // Road track
      const roadY = 125;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(30, roadY - 24, w - 60, 48);
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(30, roadY - 24, w - 60, 48);
      ctx.setLineDash([14, 10]);
      ctx.strokeStyle = 'rgba(248,250,252,0.3)';
      ctx.beginPath(); ctx.moveTo(40, roadY); ctx.lineTo(w - 40, roadY); ctx.stroke();
      ctx.setLineDash([]);

      // Scale ticks every 10 m
      const pxPerM = Math.max(1, (w - 110) / 100);
      for (let m = 0; m <= 100; m += 10) {
        const tx = 55 + m * pxPerM;
        ctx.strokeStyle = '#94a3b8';
        ctx.beginPath(); ctx.moveTo(tx, roadY + 24); ctx.lineTo(tx, roadY + 32); ctx.stroke();
        D.text(ctx, `${m}м`, tx, roadY + 46, { align: 'center', color: '#94a3b8', font: '10px sans-serif' });
      }

      // 1:3:5:7 Rule markers if enabled
      if (mode === 'odd_rule') {
        const a = p.a ?? 1.5;
        for (let k = 1; k <= 4; k++) {
          const dk = 0.5 * a * k * k * 4; // every 2s
          const mx = 55 + D.clamp(dk, 0, 100) * pxPerM;
          ctx.strokeStyle = '#fbbf24';
          ctx.beginPath(); ctx.moveTo(mx, roadY - 30); ctx.lineTo(mx, roadY + 24); ctx.stroke();
          D.text(ctx, `${2 * k - 1}·S₁`, mx - 12, roadY - 34, { color: '#fbbf24', font: 'bold 11px sans-serif' });
        }
      }

      // Enhanced Car with cab, headlight, and rotating wheel spokes
      const carX = 55 + D.clamp(s.x, 0, 100) * pxPerM;
      const wheelR = 6.5;
      const wheelAng = (carX - 55) / wheelR;
      const facing = s.v >= -0.05 ? 1 : -1;

      ctx.save();
      ctx.translate(carX, roadY);
      if (facing < 0) ctx.scale(-1, 1);

      // Headlight beam cone
      const beamGrad = ctx.createLinearGradient(25, -4, 70, -4);
      beamGrad.addColorStop(0, 'rgba(253, 224, 71, 0.45)');
      beamGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(25, -8);
      ctx.lineTo(72, -18);
      ctx.lineTo(72, 6);
      ctx.lineTo(25, 0);
      ctx.closePath();
      ctx.fill();

      // Car chassis
      D.roundRect(ctx, -26, -12, 52, 20, 5, '#0284c7', '#bae6fd', 1.8);
      // Car passenger cab + window
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.lineTo(-10, -24);
      ctx.lineTo(10, -24);
      ctx.lineTo(18, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Windshield tint
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-11, -13);
      ctx.lineTo(-7, -21);
      ctx.lineTo(8, -21);
      ctx.lineTo(14, -13);
      ctx.closePath();
      ctx.fill();
      // Headlight & taillight
      D.circle(ctx, 24, -5, 3, '#fde047', '#fef08a', 1);
      D.circle(ctx, -25, -5, 2.5, '#ef4444', null, 0);
      ctx.restore();

      // Rotating wheels with spokes
      [-15, 15].forEach((wxOff) => {
        const wx = carX + wxOff;
        const wy = roadY + 10;
        D.circle(ctx, wx, wy, wheelR, '#0f172a', '#cbd5e1', 2);
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(wheelAng);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        for (let k = 0; k < 2; k++) {
          const a = k * (Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -(wheelR - 2), Math.sin(a) * -(wheelR - 2));
          ctx.lineTo(Math.cos(a) * (wheelR - 2), Math.sin(a) * (wheelR - 2));
          ctx.stroke();
        }
        ctx.restore();
        D.circle(ctx, wx, wy, 1.8, '#e2e8f0', null, 0);
      });

      D.arrow(ctx, carX, roadY - 34, carX + D.clamp(s.v * 4, -80, 90), roadY - 34, '#34d399', 2.5, `v=${s.v.toFixed(1)}`);

      // Live graphs below
      const gw = Math.max(120, (w - 60) / 2);
      D.graph(ctx, { x: 24, y: 195, w: gw, h: Math.max(100, h - 210) }, [{ data: s.histX, color: '#38bdf8' }], {
        title: 'График координаты x(t), м', yMin: 0, yMax: 100, xLabel: 't'
      });
      D.graph(ctx, { x: 36 + gw, y: 195, w: gw, h: Math.max(100, h - 210) }, [{ data: s.histV, color: '#34d399' }], {
        title: 'График скорости v(t), м/с', yMin: -10, yMax: 30, xLabel: 't'
      });
    },
    telemetry(s) {
      const vAvg = s.time > 0.05 ? s.path / s.time : 0;
      return [
        { label: 'Время t', value: `${s.time.toFixed(2)} с` },
        { label: 'Путь l', value: `${s.path.toFixed(1)} м` },
        { label: 'Скорость v', value: `${s.v.toFixed(2)} м/с` },
        { label: 'Средняя v_ср', value: `${vAvg.toFixed(2)} м/с` }
      ];
    }
  };

  // 4. free_fall: vertical drop/throw under gravity (Earth, Moon, Mars, Jupiter)
  R.free_fall = {
    init(s, p) {
      s.h = p.h0 ?? 80;
      s.v = p.v0 ?? 0;
      s.tFall = 0;
      s.landed = false;
      s.trail = [];
    },
    update(s, dt, p) {
      if (s.landed) return;
      const g = PC.resolveG(p.g);
      const kDrag = p.airDrag ? 0.04 : 0;
      s.tFall += dt;
      const a = -g - kDrag * s.v * Math.abs(s.v) * 0.05;
      s.v += a * dt;
      s.h += s.v * dt;
      if (s.trail.length < 150 && Math.floor(s.tFall * 25) > s.trail.length) {
        s.trail.push(s.h);
      }
      if (s.h <= 0) {
        s.h = 0;
        s.landed = true;
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const groundY = h - 42;
      const topY = 40;
      const maxH = 120;
      const pxPerM = (groundY - topY) / maxH;

      // Tower & height scale
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, groundY, w, 42);
      ctx.strokeStyle = '#64748b';
      for (let m = 0; m <= maxH; m += 20) {
        const y = groundY - m * pxPerM;
        ctx.beginPath(); ctx.moveTo(82, y); ctx.lineTo(104, y); ctx.stroke();
        D.text(ctx, `${m} м`, 38, y + 4, { color: '#94a3b8', font: '11px sans-serif' });
      }

      const ballX = w * 0.34;
      // Stroboscopic trail
      s.trail.forEach((ht) => {
        D.circle(ctx, ballX, groundY - D.clamp(ht, 0, maxH) * pxPerM, 4, 'rgba(56,189,248,0.3)', null, 0);
      });

      const ballY = groundY - D.clamp(s.h, 0, maxH) * pxPerM;
      D.circle(ctx, ballX, ballY, 15, '#fbbf24', '#fef3c7', 2);
      D.arrow(ctx, ballX + 26, ballY, ballX + 26, ballY - D.clamp(s.v * 2.2, -90, 90), '#38bdf8', 2.5, 'v');
      const gCur = PC.resolveG(p.g);
      D.arrow(ctx, ballX - 28, ballY, ballX - 28, ballY + gCur * 3.2, '#f87171', 2.5, 'g');

      // Right info panel (responsive)
      const panelX = w * 0.50;
      const panelW = w * 0.46;
      const tx = panelX + 14;
      const fBold = w < 640 ? 'bold 11.5px sans-serif' : 'bold 13px sans-serif';
      const fBody = w < 640 ? '12px sans-serif' : '13px sans-serif';
      D.roundRect(ctx, panelX, 54, panelW, 160, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, `Ускорение своб. падения g = ${gCur.toFixed(2)} м/с²`, tx, 86, { color: '#f87171', font: fBold });
      D.text(ctx, `Текущая высота h = ${s.h.toFixed(2)} м`, tx, 114, { color: '#e2e8f0', font: fBody });
      D.text(ctx, `Скорость v = ${Math.abs(s.v).toFixed(2)} м/с`, tx, 140, { color: '#38bdf8', font: fBody });
      D.text(ctx, `Время падения t = ${s.tFall.toFixed(2)} с`, tx, 166, { color: '#34d399', font: fBody });
      if (s.landed) D.text(ctx, 'Достигнута поверхность!', tx, 195, { color: '#fbbf24', font: fBold });
    },
    telemetry(s, p) {
      return [
        { label: 'Высота h', value: `${s.h.toFixed(2)} м` },
        { label: 'Скорость |v|', value: `${Math.abs(s.v).toFixed(2)} м/с` },
        { label: 'Время t', value: `${s.tFall.toFixed(2)} с` },
        { label: 'g', value: `${PC.resolveG(p.g).toFixed(2)} м/с²` }
      ];
    }
  };

  // 5. relativity_galilean: boat crossing river / relative velocity in two reference frames
  R.relativity_galilean = {
    init(s, p, w, h) {
      s.bx = (w || 800) * 0.25;
      s.by = (h || 440) - 75;
      s.trail = [];
    },
    update(s, dt, p, w, h) {
      const vBoat = p.vBoat ?? 6;
      const vRiver = p.vRiver ?? 4;
      const ang = ((p.angle ?? 90) * Math.PI) / 180;
      const vx = vBoat * Math.cos(ang) + vRiver;
      const vy = -vBoat * Math.sin(ang);
      s.bx += vx * 12 * dt;
      s.by += vy * 12 * dt;
      s.trail.push({ x: s.bx, y: s.by });
      if (s.trail.length > 200) s.trail.shift();
      if (s.by < 70 || s.by > h - 50 || s.bx > w - 40 || s.bx < 20) {
        s.bx = w * 0.25;
        s.by = h - 75;
        s.trail = [];
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      // Banks & river
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, 0, w, 65);
      ctx.fillRect(0, h - 65, w, 65);
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(0, 65, w, h - 130);

      // Water stream lines
      const shift = ((s.t || 0) * (p.vRiver ?? 4) * 18) % 80;
      ctx.strokeStyle = 'rgba(125,211,252,0.28)';
      ctx.lineWidth = 2;
      for (let y = 95; y < h - 80; y += 36) {
        for (let x = -80 + shift; x < w; x += 80) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 35, y);
          ctx.stroke();
        }
      }

      // Boat trail
      if (s.trail.length > 1) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        s.trail.forEach((pt, i) => i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();
      }

      const vBoat = p.vBoat ?? 6;
      const vRiver = p.vRiver ?? 4;
      const ang = ((p.angle ?? 90) * Math.PI) / 180;

      // Boat with pointed hull + animated water wake behind it
      ctx.save();
      ctx.translate(s.bx, s.by);
      ctx.rotate(-ang);

      // Animated V-wake behind stern (-x direction)
      const wakePhase = ((s.t || 0) * vBoat * 3.5) % 1;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -((s.t || 0) * vBoat * 16);
      ctx.beginPath();
      ctx.moveTo(-16, -6);
      ctx.lineTo(-54, -22);
      ctx.moveTo(-16, 6);
      ctx.lineTo(-54, 22);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let k = 0; k < 3; k++) {
        const u = (wakePhase + k / 3) % 1;
        const rx = -18 - u * 30;
        const rw = 5 + u * 11;
        ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - u) * 0.55})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rx, 0, rw, Math.PI * 0.65, Math.PI * 1.35);
        ctx.stroke();
      }

      // Pointed boat hull
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, -9);
      ctx.lineTo(4, -10);
      ctx.quadraticCurveTo(16, -7, 23, 0);
      ctx.quadraticCurveTo(16, 7, 4, 10);
      ctx.lineTo(-18, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner deck & cabin
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(4, -6);
      ctx.lineTo(15, 0);
      ctx.lineTo(4, 6);
      ctx.lineTo(-14, 5);
      ctx.closePath();
      ctx.fill();
      D.roundRect(ctx, -6, -4, 10, 8, 2, '#0284c7', '#0f172a', 1);
      ctx.restore();

      const scale = 10;
      D.arrow(ctx, s.bx, s.by, s.bx + vBoat * Math.cos(ang) * scale, s.by - vBoat * Math.sin(ang) * scale, '#34d399', 2.5, 'v_лодки');
      D.arrow(ctx, s.bx, s.by, s.bx + vRiver * scale, s.by, '#38bdf8', 2.5, 'v_реки');
      D.arrow(ctx, s.bx, s.by, s.bx + (vBoat * Math.cos(ang) + vRiver) * scale, s.by - vBoat * Math.sin(ang) * scale, '#fbbf24', 3, 'v_рез');
      D.text(ctx, 'Берег (неподвижная система отсчёта)', 20, 38, { color: '#bbf7d0', font: 'bold 13px sans-serif' });
    },
    telemetry(s, p) {
      const vB = p.vBoat ?? 6;
      const vR = p.vRiver ?? 4;
      const ang = ((p.angle ?? 90) * Math.PI) / 180;
      const vRes = Math.hypot(vB * Math.cos(ang) + vR, vB * Math.sin(ang));
      return [
        { label: 'v лодки (отн. воды)', value: `${vB.toFixed(1)} м/с` },
        { label: 'v течения', value: `${vR.toFixed(1)} м/с` },
        { label: 'v отн. берега', value: `${vRes.toFixed(2)} м/с` },
        { label: 'Курс лодки', value: `${(p.angle ?? 90).toFixed(0)}°` }
      ];
    }
  };

  // 6. circular_motion: uniform circular motion (v, a_c, T, nu, omega)
  R.circular_motion = {
    init(s) { s.theta = 0; s.revs = 0; },
    update(s, dt, p) {
      const T = Math.max(0.4, p.period ?? 3);
      const omega = (2 * Math.PI) / T;
      s.theta += omega * dt;
      s.revs = s.theta / (2 * Math.PI);
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const cx = w * 0.36, cy = h * 0.5;
      const radM = p.radius ?? 2;
      const radPx = Math.min(130, 36 + radM * 26, h * 0.40);
      const T = Math.max(0.4, p.period ?? 3);
      const omega = (2 * PC.pi) / T;
      const v = omega * radM;
      const ac = (v * v) / Math.max(0.2, radM);

      D.circle(ctx, cx, cy, radPx, null, 'rgba(56,189,248,0.45)', 2);
      D.circle(ctx, cx, cy, 5, '#94a3b8', null, 0);

      const px = cx + radPx * Math.cos(s.theta);
      const py = cy - radPx * Math.sin(s.theta);

      // Radius vector
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();

      // Tangential velocity (counter-clockwise)
      const vx = -Math.sin(s.theta);
      const vy = -Math.cos(s.theta);
      const vLen = D.clamp(v * 14, 24, 95);
      D.arrow(ctx, px, py, px + vx * vLen, py + vy * vLen, '#34d399', 3, 'v');

      // Centripetal acceleration
      const ax = (cx - px) / Math.max(1, radPx);
      const ay = (cy - py) / Math.max(1, radPx);
      const aLen = D.clamp(ac * 6, 20, radPx * 0.85);
      D.arrow(ctx, px, py, px + ax * aLen, py + ay * aLen, '#f87171', 3, 'a_ц');

      D.circle(ctx, px, py, 11, '#fbbf24', '#fff', 2);

      // Side summary (responsive so orbit never overlaps panel at w=584)
      const panX = w * 0.69;
      const panW = w * 0.28;
      const tx = panX + 12;
      const font = w < 640 ? '12px sans-serif' : '13px sans-serif';
      D.roundRect(ctx, panX, 48, panW, 165, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, `R = ${radM.toFixed(1)} м`, tx, 78, { color: '#e2e8f0', font });
      D.text(ctx, `T = ${T.toFixed(2)} с`, tx, 102, { color: '#38bdf8', font });
      D.text(ctx, `ν = ${(1 / T).toFixed(2)} Гц`, tx, 126, { color: '#38bdf8', font });
      D.text(ctx, `ω = ${omega.toFixed(2)} рад/с`, tx, 150, { color: '#fbbf24', font });
      D.text(ctx, `v = ${v.toFixed(2)} м/с`, tx, 174, { color: '#34d399', font });
      D.text(ctx, `a_ц = ${ac.toFixed(2)} м/с²`, tx, 198, { color: '#f87171', font });
    },
    telemetry(s, p) {
      const T = Math.max(0.4, p.period ?? 3);
      const Rval = p.radius ?? 2;
      const omega = (2 * PC.pi) / T;
      const v = omega * Rval;
      const ac = (v * v) / Math.max(0.2, Rval);
      return [
        { label: 'Частота ν', value: `${(1 / T).toFixed(2)} Гц` },
        { label: 'Угл. скорость ω', value: `${omega.toFixed(2)} рад/с` },
        { label: 'Лин. скорость v', value: `${v.toFixed(2)} м/с` },
        { label: 'Ускорение a_ц', value: `${ac.toFixed(2)} м/с²` }
      ];
    }
  };
})();
