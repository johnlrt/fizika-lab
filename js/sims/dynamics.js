(function () {
  'use strict';
  const R = window.SimRegistry;
  const D = window.Draw;
  const PC = window.PhyConst || { g: 9.81, pi: 3.1415 };

  function drawWheel(ctx, wx, wy, r, ang) {
    D.circle(ctx, wx, wy, r, '#0f172a', '#cbd5e1', 2);
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(ang || 0);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 2; k++) {
      const a = k * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -(r - 2), Math.sin(a) * -(r - 2));
      ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
      ctx.stroke();
    }
    ctx.restore();
    D.circle(ctx, wx, wy, 2, '#e2e8f0', null, 0);
  }

  function drawCart(ctx, cx, floorY, wCart, hCart, wheelAng, fill, stroke, label, textColor) {
    const wheelR = 7;
    const bodyBottom = floorY - wheelR;
    D.roundRect(ctx, cx - wCart / 2, bodyBottom - hCart, wCart, hCart, 8, fill, stroke, 2);
    D.text(ctx, label, cx, bodyBottom - hCart / 2 + 4, { align: 'center', color: textColor, font: 'bold 12px sans-serif' });
    const wOff = wCart * 0.3;
    drawWheel(ctx, cx - wOff, floorY - wheelR, wheelR, wheelAng);
    drawWheel(ctx, cx + wOff, floorY - wheelR, wheelR, wheelAng);
  }

  // 7. newton_laws: 1st law inertia, 2nd law F=ma, 3rd law action-reaction
  R.newton_laws = {
    init(s, p, w) {
      const mode = p.mode || 'law2';
      const W = w || 800;
      s.x1 = mode === 'law3' ? W * 0.42 : 110;
      s.x2 = W * 0.58;
      s.v1 = mode === 'law1' ? (p.v0 ?? 6) : 0;
      s.v2 = 0;
      s.ang1 = 0;
      s.ang2 = 0;
      s.released = mode !== 'law3';
    },
    onAction(s, action, p) {
      if (action === 'push') {
        s.released = true;
        const F = p.force ?? 20;
        const m1 = Math.max(0.5, p.m1 ?? 4);
        const m2 = Math.max(0.5, p.m2 ?? 8);
        s.v1 = -(F / m1) * 1.6;
        s.v2 = (F / m2) * 1.6;
      }
    },
    update(s, dt, p, w) {
      const mode = p.mode || 'law2';
      const m1 = Math.max(0.5, p.m1 ?? 4);
      const m2 = Math.max(0.5, p.m2 ?? 8);
      const wheelR = 7;
      if (mode === 'law1') {
        const mu = p.friction ?? 0.05;
        const decel = mu * PC.g;
        if (s.v1 > 0) s.v1 = Math.max(0, s.v1 - decel * dt);
        const dx = s.v1 * 18 * dt;
        s.x1 += dx;
        s.ang1 = (s.ang1 || 0) + dx / wheelR;
        if (s.x1 > w - 70) s.x1 = 70;
      } else if (mode === 'law3') {
        if (s.released) {
          const dx1 = s.v1 * 22 * dt;
          const dx2 = s.v2 * 22 * dt;
          s.x1 += dx1;
          s.x2 += dx2;
          s.ang1 = (s.ang1 || 0) + dx1 / wheelR;
          s.ang2 = (s.ang2 || 0) + dx2 / wheelR;
          if (s.x1 < 55 || s.x2 > w - 55) {
            s.v1 = 0; s.v2 = 0;
          }
        }
      } else {
        const F = p.force ?? 16;
        const Ff = p.friction ? p.friction * m1 * PC.g : 0;
        const Fnet = Math.max(0, F - Ff);
        s.a = Fnet / m1;
        s.v1 += s.a * dt;
        const dx = s.v1 * 15 * dt;
        s.x1 += dx;
        s.ang1 = (s.ang1 || 0) + dx / wheelR;
        if (s.x1 > w - 70) { s.x1 = 90; s.v1 = 0; }
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'law2';
      const floorY = h * 0.64;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(20, floorY, w - 40, 26);

      if (mode === 'law3') {
        const m1 = p.m1 ?? 4, m2 = p.m2 ?? 8;
        const F = p.force ?? 20;
        if (!s.released) {
          D.spring(ctx, s.x1 + 30, floorY - 30, s.x2 - 34, floorY - 30, 8, 8, '#fbbf24');
        }
        drawCart(ctx, s.x1, floorY, 60, 44, s.ang1, '#38bdf8', '#e0f2fe', `m₁=${m1}кг`, '#0f172a');
        drawCart(ctx, s.x2, floorY, 68, 50, s.ang2, '#f43f5e', '#ffe4e6', `m₂=${m2}кг`, '#fff');

        D.arrow(ctx, s.x1, floorY - 76, s.x1 - Math.min(F * 2.2, 95), floorY - 76, '#38bdf8', 3, `F₁₂=-${F} Н`);
        D.arrow(ctx, s.x2, floorY - 76, s.x2 + Math.min(F * 2.2, 95), floorY - 76, '#f43f5e', 3, `F₂₁=+${F} Н`);
        D.text(ctx, 'Нажмите кнопку "Отпустить пружину" справа, чтобы увидеть отдачу тележек', w * 0.5, 34, {
          align: 'center',
          color: '#cbd5e1',
          font: w < 640 ? '11.5px sans-serif' : '12.5px sans-serif'
        });
      } else {
        const m1 = p.m1 ?? 4;
        const F = mode === 'law1' ? 0 : (p.force ?? 16);
        drawCart(ctx, s.x1, floorY, 64, 42, s.ang1, '#38bdf8', '#e0f2fe', `${m1} кг`, '#0f172a');
        if (F > 0) D.arrow(ctx, s.x1 + 32, floorY - 28, s.x1 + 32 + F * 2.5, floorY - 28, '#fbbf24', 3, `F=${F}Н`);
        if ((p.friction ?? 0) > 0 && s.v1 > 0.05) {
          D.arrow(ctx, s.x1 - 32, floorY - 16, s.x1 - 62, floorY - 16, '#f87171', 2.5, 'F_тр');
        }
        D.arrow(ctx, s.x1, floorY - 68, s.x1 + D.clamp(s.v1 * 5, 0, 110), floorY - 68, '#34d399', 2.5, `v=${s.v1.toFixed(1)}`);
      }
    },
    telemetry(s, p) {
      const m1 = Math.max(0.5, p.m1 ?? 4);
      const m2 = Math.max(0.5, p.m2 ?? 8);
      if (p.mode === 'law3') {
        const F = p.force ?? 20;
        return [
          { label: 'Сила F₁₂ = -F₂₁', value: `${F} Н` },
          { label: 'a₁ = F/m₁', value: `${(F / m1).toFixed(2)} м/с²` },
          { label: 'a₂ = F/m₂', value: `${(F / m2).toFixed(2)} м/с²` },
          { label: 'v₁ / v₂', value: `${Math.abs(s.v1).toFixed(1)} / ${Math.abs(s.v2).toFixed(1)}` }
        ];
      }
      return [
        { label: 'Масса m', value: `${m1} кг` },
        { label: 'Сила F', value: `${p.mode === 'law1' ? 0 : (p.force ?? 16)} Н` },
        { label: 'Ускорение a', value: `${(s.a || 0).toFixed(2)} м/с²` },
        { label: 'Скорость v', value: `${s.v1.toFixed(2)} м/с` }
      ];
    }
  };

  // 8. gravitation: universal gravitation F = G m1 m2 / r^2 & orbital motion / g(h)
  R.gravitation = {
    init(s, p) {
      s.angle = 0;
      s.trail = [];
    },
    update(s, dt, p) {
      const r = Math.max(1, p.dist ?? 3);
      const M = p.m1 ?? 10;
      const omega = Math.sqrt(M / (r * r * r)) * 1.4;
      s.angle += omega * dt;
      const ux = Math.cos(s.angle);
      const uy = Math.sin(s.angle);
      s.trail.push({ x: ux * r * 32, y: uy * r * 32, ux, uy });
      if (s.trail.length > 90) s.trail.shift();
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      const panelW = Math.min(185, w * 0.32);
      const panelX = w - panelW - 14;
      const cx = (panelX - 10) * 0.52;
      const cy = h * 0.5;
      const r = Math.max(1, p.dist ?? 3);
      const scaleR = Math.min(32, (panelX - 30) / 5.1, (h * 0.44) / 4.8);
      const rPx = r * scaleR;
      const m1 = p.m1 ?? 10, m2 = p.m2 ?? 2;

      D.circle(ctx, cx, cy, rPx, null, 'rgba(148,163,184,0.22)', 1.5);

      // Fading orbital trail behind the satellite
      if (s.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < s.trail.length; i++) {
          const p0 = s.trail[i - 1];
          const p1 = s.trail[i];
          const alpha = (i / s.trail.length) * 0.72;
          ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.2 + (i / s.trail.length) * 2.4;
          ctx.beginPath();
          ctx.moveTo(cx + (p0.ux ?? Math.cos(0)) * rPx, cy + (p0.uy ?? Math.sin(0)) * rPx);
          ctx.lineTo(cx + (p1.ux ?? Math.cos(0)) * rPx, cy + (p1.uy ?? Math.sin(0)) * rPx);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Star / Earth
      const rad1 = Math.min(34, 14 + m1 * 1.0);
      D.circle(ctx, cx, cy, rad1, '#fbbf24', '#fef08a', 2);
      D.text(ctx, `M=${m1}`, cx, cy + 4, { align: 'center', color: '#0f172a', font: 'bold 11px sans-serif' });

      const sx = cx + Math.cos(s.angle) * rPx;
      const sy = cy + Math.sin(s.angle) * rPx;
      D.circle(ctx, sx, sy, 8 + m2 * 1.0, '#38bdf8', '#e0f2fe', 2);

      // Force vectors
      const F = (6.67 * m1 * m2) / (r * r);
      const fLen = D.clamp(F * 1.8, 16, rPx * 0.65);
      const ux = (cx - sx) / Math.max(1, rPx), uy = (cy - sy) / Math.max(1, rPx);
      D.arrow(ctx, sx, sy, sx + ux * fLen, sy + uy * fLen, '#f87171', 2.5, 'F');
      D.arrow(ctx, cx, cy, cx - ux * fLen, cy - uy * fLen, '#f87171', 2.5, 'F');

      // g(h) mini panel (responsive)
      const hFrac = (r - 1) * 0.5; // in R_earth units
      const gVal = PC.g / Math.pow(1 + hFrac, 2);
      const tx = panelX + 12;
      const bodyFont = panelW < 175 ? '11px sans-serif' : '12px sans-serif';
      D.roundRect(ctx, panelX, 42, panelW, 134, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, `F = G·M·m / r²`, tx, 70, { color: '#fbbf24', font: 'bold 13px sans-serif' });
      D.text(ctx, `Высота h = ${hFrac.toFixed(1)}·R⊕`, tx, 98, { color: '#cbd5e1', font: bodyFont });
      D.text(ctx, `g(h) = ${gVal.toFixed(2)} м/с²`, tx, 124, { color: '#38bdf8', font: 'bold 12.5px sans-serif' });
      D.text(ctx, `1-я косм. ≈ ${(7.9 / Math.sqrt(1 + hFrac)).toFixed(2)} км/с`, tx, 150, { color: '#34d399', font: bodyFont });
    },
    telemetry(s, p) {
      const r = Math.max(1, p.dist ?? 3);
      const m1 = p.m1 ?? 10, m2 = p.m2 ?? 2;
      const F = (6.67 * m1 * m2) / (r * r);
      const gVal = PC.g / Math.pow(1 + (r - 1) * 0.5, 2);
      return [
        { label: 'Массы M / m', value: `${m1} / ${m2}` },
        { label: 'Расстояние r', value: `${r.toFixed(1)} ед.` },
        { label: 'Сила тяготения F', value: `${F.toFixed(2)} ед.` },
        { label: 'Напряжённость g', value: `${gVal.toFixed(2)} м/с²` }
      ];
    }
  };

  // 9. elevator_weight: weight in elevator P = m(g + a), overload & weightlessness
  R.elevator_weight = {
    init(s) { s.elevY = 0; s.v = 0; },
    update(s, dt, p) {
      const a = p.freeFall ? -PC.g : (p.a ?? 0);
      s.v += a * dt * 0.35;
      s.elevY = (s.elevY + s.v * 20 * dt);
      if (s.elevY > 100 || s.elevY < -100) { s.elevY = 0; s.v = 0; }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const m = p.mass ?? 50;
      const g = PC.g;
      const a = p.freeFall ? -g : (p.a ?? 0);
      const P = Math.max(0, m * (g + a));

      const cx = w * 0.33, cy = h * 0.52 - s.elevY * 0.5;
      const shaftW = Math.min(210, w * 0.38);
      // Shaft
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx - shaftW / 2, 24, shaftW, h - 48);

      // Cabin
      const cabW = shaftW - 36;
      D.roundRect(ctx, cx - cabW / 2, cy - 85, cabW, 170, 10, 'rgba(30,41,59,0.9)', '#38bdf8', 2.5);
      // Scale platform
      D.roundRect(ctx, cx - 44, cy + 56, 88, 18, 4, '#475569', '#94a3b8', 1.5);
      // Block / person on scale
      D.roundRect(ctx, cx - 26, cy + 4, 52, 52, 8, '#fbbf24', '#fef08a', 2);
      D.text(ctx, `${m}кг`, cx, cy + 34, { align: 'center', color: '#0f172a', font: 'bold 13px sans-serif' });

      D.arrow(ctx, cx - 42, cy + 30, cx - 42, cy + 30 + (m * g) / 15, '#f87171', 2.5, 'mg');
      if (P > 1) D.arrow(ctx, cx + 42, cy + 55, cx + 42, cy + 55 - P / 15, '#34d399', 2.5, 'N=P');

      // Dial gauge on right (responsive)
      const gx = w * 0.74, gy = h * 0.48;
      const dialR = Math.min(88, w * 0.145);
      D.circle(ctx, gx, gy, dialR, '#1e293b', '#38bdf8', 3);
      const norm = D.clamp(P / (m * g * 2), 0, 1);
      const ang = Math.PI * 0.75 + norm * Math.PI * 1.5;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(ang) * (dialR - 16), gy + Math.sin(ang) * (dialR - 16));
      ctx.stroke();
      D.text(ctx, `${P.toFixed(0)} Н`, gx, gy + dialR * 0.52, { align: 'center', color: '#fbbf24', font: 'bold 15px sans-serif' });
      const stateTxt = P < 1 ? 'НЕВЕСОМОСТЬ!' : (a > 0.2 ? 'Перегрузка (a ↑)' : (a < -0.2 ? 'Облегчение (a ↓)' : 'Покой / v = const'));
      D.text(ctx, stateTxt, gx, gy + dialR + 28, { align: 'center', color: P < 1 ? '#f87171' : '#34d399', font: 'bold 13px sans-serif' });
    },
    telemetry(s, p) {
      const m = p.mass ?? 50;
      const g = PC.g;
      const a = p.freeFall ? -g : (p.a ?? 0);
      const P = Math.max(0, m * (g + a));
      return [
        { label: 'Масса m', value: `${m} кг` },
        { label: 'Ускорение a', value: `${a.toFixed(2)} м/с²` },
        { label: 'Вес тела P', value: `${P.toFixed(1)} Н` },
        { label: 'Перегрузка n = P/mg', value: `${(P / (m * g)).toFixed(2)} g` }
      ];
    }
  };

  // 10. hooke_spring: Hooke's law F = k * x
  R.hooke_spring = {
    init(s) { s.pts = []; },
    update() {},
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const k = p.k ?? 50;
      const F = p.force ?? 15;
      const dx = F / Math.max(5, k); // meters
      const baseX = 70, wallX = 56;
      const restLen = Math.min(170, w * 0.26);
      const stretchPx = D.clamp(dx * 200, -50, Math.min(200, w - baseX - restLen - 140));
      const endX = baseX + restLen + stretchPx;

      // Wall
      ctx.fillStyle = '#475569';
      ctx.fillRect(wallX - 18, 90, 18, 130);
      D.spring(ctx, wallX, 155, endX, 155, 12, 12, '#38bdf8');
      D.roundRect(ctx, endX, 125, 48, 60, 6, '#fbbf24', '#fef08a', 2);

      // Equilibrium line
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(baseX + restLen, 95); ctx.lineTo(baseX + restLen, 215); ctx.stroke();
      ctx.restore();
      D.text(ctx, 'x=0', baseX + restLen, 90, { align: 'center', color: '#34d399', font: '11px sans-serif' });

      if (Math.abs(F) > 0.5) {
        const arrLen = D.clamp(F * 2.2, -70, 95);
        D.arrow(ctx, endX + 48, 155, endX + 48 + arrLen, 155, '#f87171', 3, `F=${F}Н`);
        D.arrow(ctx, endX, 138, endX - arrLen, 138, '#38bdf8', 2.5, 'F_упр');
      }

      // F(x) graph
      const gx = Math.min(70, w * 0.1), gy = 240, gw = w - gx * 2, gh = Math.max(100, h - 265);
      D.roundRect(ctx, gx, gy, gw, gh, 8, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, 'График зависимости силы упругости F от удлинения Δx', gx + 14, gy + 20, { color: '#cbd5e1', font: 'bold 12px sans-serif' });
      ctx.strokeStyle = '#475569';
      ctx.beginPath(); ctx.moveTo(gx + 40, gy + 32); ctx.lineTo(gx + 40, gy + gh - 22); ctx.lineTo(gx + gw - 20, gy + gh - 22); ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const maxX = 0.8;
      const plotW = gw - 70, plotH = gh - 58;
      for (let i = 0; i <= 40; i++) {
        const xv = (i / 40) * maxX;
        const fv = D.clamp(k * xv, 0, 60);
        const px = gx + 40 + (xv / maxX) * plotW;
        const py = gy + gh - 22 - (fv / 60) * plotH;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      const curPx = gx + 40 + D.clamp(Math.abs(dx) / maxX, 0, 1) * plotW;
      const curPy = gy + gh - 22 - D.clamp(Math.abs(F) / 60, 0, 1) * plotH;
      D.circle(ctx, curPx, curPy, 6, '#fbbf24', '#fff', 2);
    },
    telemetry(s, p) {
      const k = Math.max(5, p.k ?? 50);
      const F = p.force ?? 15;
      const dx = F / k;
      return [
        { label: 'Жёсткость k', value: `${k} Н/м` },
        { label: 'Сила F', value: `${F.toFixed(1)} Н` },
        { label: 'Удлинение Δx', value: `${(dx * 100).toFixed(1)} см` },
        { label: 'Потенц. энергия', value: `${(0.5 * k * dx * dx).toFixed(2)} Дж` }
      ];
    }
  };

  // 11. friction_incline: inclined plane with friction & force vectors
  R.friction_incline = {
    init(s) { s.pos = 0.12; s.v = 0; },
    update(s, dt, p) {
      const ang = ((p.angle ?? 25) * Math.PI) / 180;
      const mu = p.mu ?? 0.25;
      const g = PC.g;
      const sinA = Math.sin(ang), cosA = Math.cos(ang);
      if (sinA > mu * cosA || s.v > 0.01) {
        const a = g * (sinA - mu * cosA);
        s.v += a * dt;
        if (s.v < 0) s.v = 0;
        s.pos += s.v * dt * 0.18;
      }
      if (s.pos > 0.92) { s.pos = 0.12; s.v = 0; }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const ang = ((p.angle ?? 25) * Math.PI) / 180;
      const m = p.mass ?? 5;
      const mu = p.mu ?? 0.25;
      const g = PC.g;

      const x0 = Math.min(110, w * 0.15), y0 = h - 60;
      const len = Math.min(430, (w - x0 - 60) / Math.max(0.4, Math.cos(ang)));
      const xTop = x0 + len * Math.cos(ang);
      const yTop = y0 - len * Math.sin(ang);

      // Triangle ramp
      ctx.fillStyle = 'rgba(51,65,85,0.85)';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(xTop, y0);
      ctx.lineTo(xTop, yTop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Block position along slope from top to bottom
      const bx = xTop - s.pos * len * Math.cos(ang);
      const by = yTop + s.pos * len * Math.sin(ang);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-ang);
      D.roundRect(ctx, -22, -34, 44, 34, 5, '#38bdf8', '#e0f2fe', 2);
      D.text(ctx, `${m}кг`, 0, -13, { align: 'center', color: '#0f172a', font: 'bold 11px sans-serif' });
      ctx.restore();

      const N = m * g * Math.cos(ang);
      const Ff = Math.min(m * g * Math.sin(ang), mu * N);
      const scale = 1.6;
      // mg downward
      D.arrow(ctx, bx, by - 17, bx, by - 17 + m * g * scale, '#f87171', 2.5, 'mg');
      // N perpendicular
      D.arrow(ctx, bx, by - 17, bx - Math.sin(ang) * N * scale, by - 17 - Math.cos(ang) * N * scale, '#34d399', 2.5, 'N');
      // Friction up the slope
      D.arrow(ctx, bx, by - 17, bx + Math.cos(ang) * Ff * scale, by - 17 - Math.sin(ang) * Ff * scale, '#fbbf24', 2.5, 'F_тр');
    },
    telemetry(s, p) {
      const ang = ((p.angle ?? 25) * Math.PI) / 180;
      const m = p.mass ?? 5, mu = p.mu ?? 0.25, g = PC.g;
      const N = m * g * Math.cos(ang);
      const Fdown = m * g * Math.sin(ang);
      const FfMax = mu * N;
      const sliding = Fdown > FfMax;
      return [
        { label: 'Реакция опоры N', value: `${N.toFixed(1)} Н` },
        { label: 'mg·sin α', value: `${Fdown.toFixed(1)} Н` },
        { label: 'Макс. F_тр', value: `${FfMax.toFixed(1)} Н` },
        { label: 'Состояние', value: sliding ? `Скользит (v=${s.v.toFixed(1)})` : 'Покой' }
      ];
    }
  };

  // 12. equilibrium_lever: lever balance & torque M = F * d
  R.equilibrium_lever = {
    init(s) { s.tilt = 0; s.omega = 0; },
    update(s, dt, p) {
      const m1 = p.m1 ?? 4, d1 = p.d1 ?? 3;
      const m2 = p.m2 ?? 3, d2 = p.d2 ?? 4;
      const Mnet = (m2 * d2 - m1 * d1) * PC.g;
      const target = D.clamp(Mnet * 0.008, -0.38, 0.38);
      s.tilt += (target - s.tilt) * Math.min(1, dt * 6);
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const cx = w * 0.5, cy = h * 0.52;
      const m1 = p.m1 ?? 4, d1 = p.d1 ?? 3;
      const m2 = p.m2 ?? 3, d2 = p.d2 ?? 4;

      // Fulcrum
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 32, cy + 70);
      ctx.lineTo(cx + 32, cy + 70);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.tilt);
      const unitPx = Math.min(42, (w - 80) / 10);
      D.roundRect(ctx, -5 * unitPx, -7, 10 * unitPx, 14, 5, '#cbd5e1', '#64748b', 2);
      for (let i = -4; i <= 4; i++) {
        if (i === 0) continue;
        ctx.strokeStyle = '#0f172a';
        ctx.beginPath(); ctx.moveTo(i * unitPx, -7); ctx.lineTo(i * unitPx, 7); ctx.stroke();
        D.text(ctx, `${Math.abs(i)}`, i * unitPx, -12, { align: 'center', color: '#94a3b8', font: '11px sans-serif' });
      }
      // Left mass
      const lx = -d1 * unitPx, rx = d2 * unitPx;
      D.roundRect(ctx, lx - 22, -48, 44, 40, 6, '#38bdf8', '#fff', 2);
      D.text(ctx, `${m1}кг`, lx, -24, { align: 'center', color: '#0f172a', font: 'bold 12px sans-serif' });
      // Right mass
      D.roundRect(ctx, rx - 22, -48, 44, 40, 6, '#fbbf24', '#fff', 2);
      D.text(ctx, `${m2}кг`, rx, -24, { align: 'center', color: '#0f172a', font: 'bold 12px sans-serif' });
      ctx.restore();

      const M1 = m1 * PC.g * d1, M2 = m2 * PC.g * d2;
      const eq = Math.abs(M1 - M2) < 1;
      D.text(ctx, eq ? 'РАВНОВЕСИЕ: M₁ = M₂' : (M1 > M2 ? 'Перевес влево (M₁ > M₂)' : 'Перевес вправо (M₂ > M₁)'), cx, 48, {
        align: 'center', color: eq ? '#34d399' : '#fbbf24', font: 'bold 16px sans-serif'
      });
    },
    telemetry(s, p) {
      const m1 = p.m1 ?? 4, d1 = p.d1 ?? 3;
      const m2 = p.m2 ?? 3, d2 = p.d2 ?? 4;
      const M1 = m1 * PC.g * d1, M2 = m2 * PC.g * d2;
      return [
        { label: 'Момент M₁', value: `${M1.toFixed(1)} Н·м` },
        { label: 'Момент M₂', value: `${M2.toFixed(1)} Н·м` },
        { label: 'Сумма моментов', value: `${(M2 - M1).toFixed(1)} Н·м` },
        { label: 'Баланс', value: Math.abs(M1 - M2) < 1 ? 'Да' : 'Нет' }
      ];
    }
  };

  // 13. momentum_collision: 1D elastic & inelastic collisions
  R.momentum_collision = {
    init(s, p, w) {
      const W = w || 800;
      s.x1 = W * 0.22;
      s.x2 = W * 0.68;
      s.v1 = p.v1 ?? 6;
      s.v2 = p.v2 ?? -2;
      s.ang1 = 0;
      s.ang2 = 0;
      s.collided = false;
      s.sparkTimer = 0;
      s.sparkX = W * 0.45;
    },
    update(s, dt, p, w) {
      const m1 = Math.max(0.5, p.m1 ?? 4);
      const m2 = Math.max(0.5, p.m2 ?? 6);
      const e = p.elastic ? 1 : 0;
      const wheelR = 7;
      const dx1 = s.v1 * 24 * dt;
      const dx2 = s.v2 * 24 * dt;
      s.x1 += dx1;
      s.x2 += dx2;
      s.ang1 = (s.ang1 || 0) + dx1 / wheelR;
      s.ang2 = (s.ang2 || 0) + dx2 / wheelR;

      if (s.sparkTimer > 0) s.sparkTimer = Math.max(0, s.sparkTimer - dt);

      if (s.x1 + 28 >= s.x2 - 28 && (s.v1 - s.v2) > 0.01) {
        s.collided = true;
        const mid = (s.x1 + s.x2) * 0.5;
        s.x1 = mid - 28;
        s.x2 = mid + 28;
        s.sparkTimer = 0.45;
        s.sparkX = mid;
        const u1 = s.v1, u2 = s.v2;
        s.v1 = (m1 * u1 + m2 * u2 - m2 * e * (u1 - u2)) / (m1 + m2);
        s.v2 = (m1 * u1 + m2 * u2 + m1 * e * (u1 - u2)) / (m1 + m2);
      } else if (!p.elastic && s.collided && s.x1 + 28 > s.x2 - 28) {
        const mid = (s.x1 + s.x2) * 0.5;
        s.x1 = mid - 28;
        s.x2 = mid + 28;
      }

      if (s.x1 < 35) { s.x1 = 35; s.v1 = Math.abs(s.v1); }
      if (s.x2 > w - 35) { s.x2 = w - 35; s.v2 = -Math.abs(s.v2); }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const ty = 175;
      const floorY = ty + 28;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(20, floorY, w - 40, 14);

      const m1 = p.m1 ?? 4, m2 = p.m2 ?? 6;
      drawCart(ctx, s.x1, floorY, 56, 48, s.ang1, '#38bdf8', '#e0f2fe', `${m1}кг`, '#0f172a');
      drawCart(ctx, s.x2, floorY, 56, 48, s.ang2, '#f43f5e', '#ffe4e6', `${m2}кг`, '#fff');

      // Collision spark / flash on impact
      if (s.sparkTimer > 0) {
        const frac = s.sparkTimer / 0.45;
        const sx = s.sparkX || (s.x1 + s.x2) * 0.5;
        const sy = floorY - 30;
        const flashR = 16 + (1 - frac) * 28;
        ctx.save();
        const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, flashR);
        grad.addColorStop(0, `rgba(255, 255, 255, ${frac * 0.95})`);
        grad.addColorStop(0.4, `rgba(251, 191, 36, ${frac * 0.8})`);
        grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, flashR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(254, 240, 138, ${frac})`;
        ctx.lineWidth = 2;
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4 + 0.2;
          const rIn = 6 + (1 - frac) * 10;
          const rOut = 14 + (1 - frac) * 26;
          ctx.beginPath();
          ctx.moveTo(sx + Math.cos(a) * rIn, sy + Math.sin(a) * rIn);
          ctx.lineTo(sx + Math.cos(a) * rOut, sy + Math.sin(a) * rOut);
          ctx.stroke();
        }
        ctx.restore();
      }

      D.arrow(ctx, s.x1, ty - 44, s.x1 + D.clamp(s.v1 * 10, -85, 85), ty - 44, '#38bdf8', 2.5, `v₁=${s.v1.toFixed(1)}`);
      D.arrow(ctx, s.x2, ty - 44, s.x2 + D.clamp(s.v2 * 10, -85, 85), ty - 44, '#f43f5e', 2.5, `v₂=${s.v2.toFixed(1)}`);

      const p1 = m1 * s.v1, p2 = m2 * s.v2, ptot = p1 + p2;
      const ke = 0.5 * m1 * s.v1 * s.v1 + 0.5 * m2 * s.v2 * s.v2;
      D.bars(ctx, 40, 240, w - 80, Math.max(90, h - 260), [
        { label: 'p₁ (кг·м/с)', value: Math.abs(p1), max: 100, color: '#38bdf8', text: p1.toFixed(1) },
        { label: 'p₂ (кг·м/с)', value: Math.abs(p2), max: 100, color: '#f43f5e', text: p2.toFixed(1) },
        { label: 'p_общ', value: Math.abs(ptot), max: 100, color: '#34d399', text: ptot.toFixed(1) },
        { label: 'E_к (Дж)', value: ke, max: 300, color: '#fbbf24', text: ke.toFixed(1) }
      ]);
    },
    telemetry(s, p) {
      const m1 = p.m1 ?? 4, m2 = p.m2 ?? 6;
      const ptot = m1 * s.v1 + m2 * s.v2;
      const ke = 0.5 * m1 * s.v1 * s.v1 + 0.5 * m2 * s.v2 * s.v2;
      return [
        { label: 'p₁ + p₂', value: `${ptot.toFixed(2)} кг·м/с` },
        { label: 'Скорость v₁', value: `${s.v1.toFixed(2)} м/с` },
        { label: 'Скорость v₂', value: `${s.v2.toFixed(2)} м/с` },
        { label: 'Кинет. E_к', value: `${ke.toFixed(1)} Дж` }
      ];
    }
  };

  // 14. energy_conservation: roller ramp with Ek, Ep, Etot, work & power
  R.energy_conservation = {
    init(s, p) {
      s.u = -1; // normalized position [-1, 1]
      s.dir = 1;
      s.v = 0;
      s.eLoss = 0;
    },
    update(s, dt, p) {
      const hMax = p.hMax ?? 10;
      const m = Math.max(0.2, p.mass ?? 2);
      const g = PC.g;
      const mu = p.friction ? 0.08 : 0;
      const slope = 2 * hMax * s.u;
      const ang = Math.atan(slope * 0.25);
      const a = -g * Math.sin(ang) - Math.sign(s.v || s.dir) * mu * g * Math.cos(ang);
      s.v += a * dt * 0.6;
      s.u += s.v * dt * 0.14;
      if (s.u > 1) { s.u = 1; s.v = -Math.abs(s.v) * 0.95; }
      if (s.u < -1) { s.u = -1; s.v = Math.abs(s.v) * 0.95; }
      if (!p.friction) {
        const eTot = m * g * hMax;
        const ep = m * g * (hMax * s.u * s.u);
        const ek = Math.max(0, eTot - ep);
        const magV = Math.sqrt((2 * ek) / m);
        s.v = (s.v >= 0 ? 1 : -1) * magV;
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const cx = w * 0.35, baseY = h - 66;
      const span = Math.min(175, w * 0.28);
      const trackH = Math.min(220, Math.max(130, h - 140));
      const groundY = baseY + 24;

      // Support base & pillars under the parabolic U-track
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - span - 14, groundY, span * 2 + 28, 12);
      const pillarUs = [-1, -0.7, -0.4, 0, 0.4, 0.7, 1];
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      pillarUs.forEach((u) => {
        const px = cx + u * span;
        const py = baseY - u * u * trackH;
        ctx.beginPath();
        ctx.moveTo(px, py + 2);
        ctx.lineTo(px, groundY);
        ctx.stroke();
        D.circle(ctx, px, groundY, 3, '#64748b', null, 0);
      });
      // Horizontal brace between left & right tall pillars
      const braceY = baseY - 0.35 * trackH;
      ctx.strokeStyle = 'rgba(71,85,105,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - span, braceY);
      ctx.lineTo(cx - 0.6 * span, braceY);
      ctx.moveTo(cx + 0.6 * span, braceY);
      ctx.lineTo(cx + span, braceY);
      ctx.stroke();

      // Parabolic U-track rail
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = -40; i <= 40; i++) {
        const u = i / 40;
        const px = cx + u * span;
        const py = baseY - u * u * trackH;
        if (i === -40) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      const bx = cx + s.u * span;
      const by = baseY - s.u * s.u * trackH;
      D.circle(ctx, bx, by - 12, 13, '#fbbf24', '#fff', 2);

      const m = Math.max(0.2, p.mass ?? 2), g = PC.g, hMax = p.hMax ?? 10;
      const curH = hMax * s.u * s.u;
      const ep = m * g * curH;
      const ek = 0.5 * m * s.v * s.v;
      const etot = ep + ek;

      D.bars(ctx, w * 0.67, 55, w * 0.29, Math.max(120, h - 110), [
        { label: 'E_к (Дж)', value: ek, max: m * g * hMax * 1.1, color: '#38bdf8' },
        { label: 'E_п (Дж)', value: ep, max: m * g * hMax * 1.1, color: '#34d399' },
        { label: 'E_полн', value: etot, max: m * g * hMax * 1.1, color: '#fbbf24' }
      ]);
    },
    telemetry(s, p) {
      const m = p.mass ?? 2, g = PC.g, hMax = p.hMax ?? 10;
      const curH = hMax * s.u * s.u;
      const ep = m * g * curH;
      const ek = 0.5 * m * s.v * s.v;
      return [
        { label: 'Высота h', value: `${curH.toFixed(2)} м` },
        { label: 'Кинет. E_к', value: `${ek.toFixed(1)} Дж` },
        { label: 'Потенц. E_п', value: `${ep.toFixed(1)} Дж` },
        { label: 'Полная E', value: `${(ek + ep).toFixed(1)} Дж` }
      ];
    }
  };

  // 15. alt_energy: Solar, Wind (Absheron), Hydro (Mingachevir) power simulator
  R.alt_energy = {
    init(s) { s.bladeAng = 0; s.turbAng = 0; },
    update(s, dt, p) {
      const wind = p.wind ?? 8;
      const flow = p.flow ?? 60;
      s.bladeAng += wind * 0.45 * dt;
      s.turbAng = (s.turbAng || 0) + flow * 0.08 * dt;
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      const src = p.source || 'wind';
      const sun = p.sun ?? 80;
      const wind = p.wind ?? 8;
      const flow = p.flow ?? 60;
      const t = s.t || 0;
      const sceneW = w * 0.67;

      if (src === 'solar') {
        // Sun + shimmering photon rays + electrons
        const sunX = Math.max(68, sceneW * 0.22);
        const sunY = 92;
        const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 54 + sun * 0.25);
        sunGlow.addColorStop(0, `rgba(253,224,71,${0.55 + sun / 240})`);
        sunGlow.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 54 + sun * 0.25, 0, Math.PI * 2);
        ctx.fill();
        D.circle(ctx, sunX, sunY, 30, `rgba(251,191,36,${0.4 + sun / 150})`, '#fde047', 2);

        const panX = sceneW * 0.36;
        const panW = Math.min(220, sceneW * 0.56);
        const panY = 195;
        const panH = 105;

        // Shimmering photon rays from sun to solar panel
        for (let i = 0; i < 6; i++) {
          const sx0 = sunX + 22 + i * 4;
          const sy0 = sunY + 24 - i * 2;
          const ex = panX + 16 + (i / 5) * (panW - 32);
          const ey = panY + 6;
          const shimmer = 0.35 + 0.35 * Math.sin(t * 5 + i * 1.1);
          ctx.strokeStyle = `rgba(253, 224, 71, ${shimmer.toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 0; k <= 16; k++) {
            const u = k / 16;
            const px = D.lerp(sx0, ex, u) + Math.sin(u * Math.PI * 4 - t * 8 + i) * 3;
            const py = D.lerp(sy0, ey, u);
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Photon packet traveling down ray
          const pu = (t * (0.6 + sun / 200) + i * 0.19) % 1;
          D.circle(ctx, D.lerp(sx0, ex, pu), D.lerp(sy0, ey, pu), 3.2, '#fef08a', null, 0);
        }

        // Solar panel with grid cells
        D.roundRect(ctx, panX, panY, panW, panH, 8, '#1e3a8a', '#60a5fa', 2.5);
        for (let i = 1; i < 4; i++) {
          ctx.strokeStyle = '#93c5fd';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(panX + (i * panW) / 4, panY);
          ctx.lineTo(panX + (i * panW) / 4, panY + panH);
          ctx.stroke();
        }
        for (let j = 1; j < 3; j++) {
          ctx.beginPath();
          ctx.moveTo(panX, panY + (j * panH) / 3);
          ctx.lineTo(panX + panW, panY + (j * panH) / 3);
          ctx.stroke();
        }

        // Output wire + animated electrons flowing toward power bar
        const wireY = panY + panH + 26;
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(panX + panW * 0.5, panY + panH);
        ctx.lineTo(panX + panW * 0.5, wireY);
        ctx.lineTo(sceneW + 10, wireY);
        ctx.stroke();

        const eSpeed = 0.25 + (sun / 100) * 0.9;
        for (let e = 0; e < 6; e++) {
          const eu = (t * eSpeed + e / 6) % 1;
          const ex = D.lerp(panX + panW * 0.5, sceneW + 6, eu);
          D.circle(ctx, ex, wireY, 4.5, '#38bdf8', '#e0f2fe', 1);
        }

        D.text(ctx, 'Солнечная электростанция (фотоэлементы)', w * 0.5, 40, { align: 'center', color: '#fde047', font: 'bold 15px sans-serif' });
      } else if (src === 'hydro') {
        // Mingachevir Hydro dam + animated falling water stream + spinning turbine wheel
        const resLeft = 24;
        const damX = sceneW * 0.44;
        const damW = 68;
        const baseBottom = Math.min(355, h - 50);
        const waterH = 140 + (flow / 80) * 55;
        const waterTop = baseBottom - waterH;

        // Upstream reservoir
        ctx.fillStyle = '#0369a1';
        ctx.fillRect(resLeft, waterTop, damX - resLeft + 6, waterH);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(resLeft, waterTop);
        ctx.lineTo(damX, waterTop);
        ctx.stroke();

        // Dam concrete wall
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(damX, baseBottom - 220);
        ctx.lineTo(damX + damW * 0.65, baseBottom - 220);
        ctx.lineTo(damX + damW, baseBottom);
        ctx.lineTo(damX, baseBottom);
        ctx.closePath();
        ctx.fill();

        // Tailrace water
        const tailTop = baseBottom - 44;
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(damX + damW - 10, tailTop, sceneW - (damX + damW) + 12, 44);

        // Animated falling water stream through spillway onto turbine
        const turbX = damX + damW + 32;
        const turbY = tailTop - 10;
        const streamW = 6 + (flow / 80) * 8;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
        ctx.lineWidth = streamW;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(damX + 8, baseBottom - 135);
        ctx.quadraticCurveTo(damX + damW + 10, baseBottom - 130, turbX - 8, turbY - 12);
        ctx.stroke();

        // Animated water droplets along falling stream
        const dropSpeed = 0.7 + (flow / 80) * 1.1;
        for (let k = 0; k < 7; k++) {
          const u = (t * dropSpeed + k / 7) % 1;
          const p0x = damX + 8, p0y = baseBottom - 135;
          const p1x = damX + damW + 10, p1y = baseBottom - 130;
          const p2x = turbX - 8, p2y = turbY - 12;
          const bx = (1 - u) * (1 - u) * p0x + 2 * (1 - u) * u * p1x + u * u * p2x;
          const by = (1 - u) * (1 - u) * p0y + 2 * (1 - u) * u * p1y + u * u * p2y;
          D.circle(ctx, bx, by, 3, '#e0f2fe', null, 0);
        }

        // Spinning hydro turbine wheel
        const turbR = 25;
        D.circle(ctx, turbX, turbY, turbR, '#1e293b', '#fbbf24', 3);
        ctx.save();
        ctx.translate(turbX, turbY);
        ctx.rotate(s.turbAng || 0);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        for (let b = 0; b < 6; b++) {
          const a = (b * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * (turbR - 4), Math.sin(a) * (turbR - 4));
          ctx.stroke();
        }
        ctx.restore();
        D.circle(ctx, turbX, turbY, 5, '#fbbf24', '#fff', 1.5);

        D.text(ctx, 'Мингячевирская ГЭС (потенциальная энергия воды)', w * 0.5, 40, { align: 'center', color: '#38bdf8', font: 'bold 15px sans-serif' });
      } else {
        // Absheron Wind turbine + animated wind streamlines
        const tx = sceneW * 0.60, ty = 175;
        const bladeR = Math.min(96, sceneW * 0.28);

        // Animated wind streamlines hitting the turbine blades
        for (let i = 0; i < 6; i++) {
          const baseY = 88 + i * 36;
          const speedPx = (40 + wind * 14);
          const offset = (t * speedPx + i * 47) % 90;
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(52, 211, 153, 0.4)';
          ctx.lineWidth = 2;
          for (let seg = -90 + offset; seg < sceneW - 20; seg += 90) {
            const xStart = Math.max(20, seg);
            const xEnd = Math.min(sceneW - 10, seg + 54);
            if (xEnd <= xStart) continue;
            ctx.beginPath();
            for (let k = 0; k <= 8; k++) {
              const px = D.lerp(xStart, xEnd, k / 8);
              const dHub = Math.hypot(px - tx, baseY - ty);
              const deflect = dHub < bladeR ? Math.sign(baseY - ty || 1) * (1 - dHub / bladeR) * 14 : 0;
              const py = baseY + deflect + Math.sin(px * 0.04 - t * 3 + i) * 3;
              if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }
        }

        // Ground & tower
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(20, ty + 180, sceneW - 20, 12);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(tx - 6, ty, 12, 180);
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(s.bladeAng);
        for (let i = 0; i < 3; i++) {
          ctx.rotate((2 * Math.PI) / 3);
          D.roundRect(ctx, -5, -bladeR, 10, bladeR - 4, 5, '#f8fafc', '#38bdf8', 1.5);
        }
        ctx.restore();
        D.circle(ctx, tx, ty, 10, '#38bdf8', '#fff', 2);
        D.text(ctx, 'Ветряная электростанция (Апшеронский полуостров)', w * 0.5, 40, { align: 'center', color: '#34d399', font: 'bold 15px sans-serif' });
      }

      const power = src === 'solar' ? sun * 4.5 : (src === 'hydro' ? flow * 12 : Math.pow(wind, 3) * 0.45);
      D.bars(ctx, w * 0.72, 100, w * 0.24, 210, [
        { label: 'Мощность (кВт)', value: power, max: 1000, color: '#34d399' }
      ]);
    },
    telemetry(s, p) {
      const src = p.source || 'wind';
      const power = src === 'solar' ? (p.sun ?? 80) * 4.5 : (src === 'hydro' ? (p.flow ?? 60) * 12 : Math.pow(p.wind ?? 8, 3) * 0.45);
      return [
        { label: 'Источник', value: src === 'solar' ? 'Солнце' : (src === 'hydro' ? 'Вода (ГЭС)' : 'Ветер (ВЭС)') },
        { label: 'Выработка', value: `${power.toFixed(0)} кВт` },
        { label: 'Энергия за час', value: `${power.toFixed(0)} кВт·ч` },
        { label: 'Выбросы CO₂', value: '0 г/кВт·ч' }
      ];
    }
  };
})();
