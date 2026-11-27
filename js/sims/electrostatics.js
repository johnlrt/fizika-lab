(function () {
  'use strict';
  const R = window.SimRegistry;
  const D = window.Draw;

  // 31. tribo_electroscope: triboelectric charging, conductors/dielectrics, electroscope, induction, Van de Graaff
  R.tribo_electroscope = {
    init(s, p) {
      s.charge = p.charge ?? 5;
      s.rubX = 0;
    },
    update(s, dt, p) {
      s.charge = p.charge ?? 5;
      s.rubX = Math.sin(s.t * 3) * 14;
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'electroscope';
      const q = p.charge ?? 5; // -10..+10
      const absQ = Math.abs(q);
      const angle = D.clamp(absQ * 0.065, 0, 0.72);

      if (mode === 'tribo') {
        const rodX = Math.max(30, w * 0.08);
        const rodW = Math.min(195, w * 0.34);
        D.roundRect(ctx, rodX, 175, rodW, 34, 14, '#e2e8f0', '#94a3b8', 2);
        D.roundRect(ctx, rodX + 26 + s.rubX, 132, Math.min(110, rodW * 0.6), 40, 10, '#f43f5e', '#fda4af', 2);
        D.text(ctx, 'Эбонит / Стекло', rodX + rodW * 0.5, 232, { align: 'center', color: '#cbd5e1' });
        D.text(ctx, 'Шерсть / Шёлк', rodX + 26 + Math.min(110, rodW * 0.6) * 0.5 + s.rubX, 120, { align: 'center', color: '#fda4af' });
        const stepQ = Math.max(12, (rodW - 28) / Math.max(1, absQ));
        for (let i = 0; i < absQ; i++) {
          const px = rodX + 16 + i * stepQ;
          D.text(ctx, q >= 0 ? '+' : '−', px, 197, { align: 'center', color: q >= 0 ? '#ef4444' : '#3b82f6', font: 'bold 16px sans-serif' });
          D.text(ctx, q >= 0 ? '−' : '+', px, 157, { align: 'center', color: q >= 0 ? '#3b82f6' : '#ef4444', font: 'bold 16px sans-serif' });
        }
        D.text(ctx, 'Закон сохранения заряда: q₁ + q₂ = 0', w * 0.5, 48, { align: 'center', color: '#34d399', font: 'bold 15px sans-serif' });
      }

      // Electroscope on right/center
      const ex = mode === 'tribo' ? w * 0.7 : w * 0.45;
      const ey = 110;
      D.circle(ctx, ex, ey + 150, 95, 'rgba(30,41,59,0.55)', '#64748b', 2.5);
      // Stem & knob
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex, ey + 135); ctx.stroke();
      D.circle(ctx, ex, ey, 22, q > 0 ? '#ef4444' : (q < 0 ? '#38bdf8' : '#94a3b8'), '#fff', 2);
      D.text(ctx, q > 0 ? '+' : (q < 0 ? '−' : '0'), ex, ey + 5, { align: 'center', color: '#fff', font: 'bold 16px sans-serif' });

      // Leaves
      const leafLen = 68;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(ex, ey + 135);
      ctx.lineTo(ex - Math.sin(angle) * leafLen, ey + 135 + Math.cos(angle) * leafLen);
      ctx.moveTo(ex, ey + 135);
      ctx.lineTo(ex + Math.sin(angle) * leafLen, ey + 135 + Math.cos(angle) * leafLen);
      ctx.stroke();

      if (mode === 'induction') {
        D.roundRect(ctx, ex - 165, ey - 16, 85, 32, 10, '#f43f5e', '#fff', 1.5);
        D.text(ctx, q >= 0 ? '+ + +' : '− − −', ex - 122, ey + 5, { align: 'center', color: '#fff', font: 'bold 14px sans-serif' });
        D.text(ctx, 'Электростатическая индукция (без касания)', ex, 48, { align: 'center', color: '#38bdf8', font: 'bold 14px sans-serif' });
      }
    },
    telemetry(s, p) {
      const q = p.charge ?? 5;
      return [
        { label: 'Заряд q', value: `${q > 0 ? '+' : ''}${q} мкКл` },
        { label: 'Угол лепестков', value: `${(Math.abs(q) * 4.2).toFixed(1)}°` },
        { label: 'Знак заряда', value: q > 0 ? 'Положительный (+)' : (q < 0 ? 'Отрицательный (−)' : 'Нейтрально') },
        { label: 'Число электронов', value: `${(Math.abs(q) * 6.25e12).toExponential(2)}` }
      ];
    }
  };

  // 32. coulomb_field: draggable charges, Coulomb force, electric field lines, uniform field work
  R.coulomb_field = {
    init(s, p, w, h) {
      const W = w || 800, H = h || 440;
      s.c1 = { x: W * 0.34, y: H * 0.5 };
      s.c2 = { x: W * 0.64, y: H * 0.5 };
    },
    update() {},
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 36);
      const q1 = p.q1 ?? 4;
      const q2 = p.q2 ?? -4;

      if (p.mode === 'uniform') {
        // Parallel plates uniform field (responsive)
        const padX = Math.min(110, w * 0.16);
        D.roundRect(ctx, padX, 80, 26, h - 160, 6, '#ef4444', '#fca5a5', 2);
        D.roundRect(ctx, w - padX - 26, 80, 26, h - 160, 6, '#38bdf8', '#bae6fd', 2);
        const E = (p.voltage ?? 200) / Math.max(0.1, p.dist ?? 0.5);
        for (let y = 105; y <= h - 105; y += 38) {
          D.arrow(ctx, padX + 36, y, w - padX - 36, y, 'rgba(251,191,36,0.55)', 1.8);
        }
        const qx = D.clamp(s.c1.x, padX + 52, w - padX - 52);
        const qy = h * 0.5;
        D.circle(ctx, qx, qy, 16, q1 >= 0 ? '#ef4444' : '#38bdf8', '#fff', 2);
        D.text(ctx, q1 >= 0 ? '+' : '−', qx, qy + 5, { align: 'center', color: '#fff', font: 'bold 16px sans-serif' });
        if (q1 !== 0) {
          D.arrow(ctx, qx, qy - 26, qx + Math.sign(q1) * 70, qy - 26, '#34d399', 3, `F=qE`);
        }
        D.text(ctx, `Однородное поле E = ${E.toFixed(0)} В/м  |  Перетаскивайте заряд`, w * 0.5, 42, {
          align: 'center', color: '#fbbf24', font: w < 620 ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
        });
        return;
      }

      const charges = [
        { x: s.c1.x, y: s.c1.y, q: q1 },
        { x: s.c2.x, y: s.c2.y, q: q2 }
      ].filter(c => c.q !== 0);

      const fieldAt = (x, y) => {
        let ex = 0, ey = 0;
        for (let i = 0; i < charges.length; i++) {
          const c = charges[i];
          const dx = x - c.x, dy = y - c.y;
          const r2 = Math.max(25, dx * dx + dy * dy);
          const invR3 = 1 / (r2 * Math.sqrt(r2));
          ex += c.q * dx * invR3;
          ey += c.q * dy * invR3;
        }
        const mag = Math.hypot(ex, ey);
        if (mag < 1e-8) return null;
        return { ux: ex / mag, uy: ey / mag, mag };
      };

      // Smooth curved electric field streamlines (RK2 integrator)
      if (charges.length > 0) {
        const hasPos = charges.some(c => c.q > 0);
        const axisBase = Math.atan2(s.c2.y - s.c1.y, s.c2.x - s.c1.x);
        const ds = 6;
        const maxSteps = 160;

        const drawStream = (pts, dir) => {
          if (pts.length < 3) return;
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.44)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
          ctx.stroke();

          // Directional chevron along true E direction at midpoint
          const midIdx = Math.floor(pts.length * 0.48);
          const pA = pts[Math.max(0, midIdx - 1)];
          const pB = pts[Math.min(pts.length - 1, midIdx + 1)];
          const tx = (pB.x - pA.x) * dir;
          const ty = (pB.y - pA.y) * dir;
          const ang = Math.atan2(ty, tx);
          const mx = pts[midIdx].x, my = pts[midIdx].y;
          ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
          ctx.beginPath();
          ctx.moveTo(mx + Math.cos(ang) * 5, my + Math.sin(ang) * 5);
          ctx.lineTo(mx - Math.cos(ang - 0.55) * 6, my - Math.sin(ang - 0.55) * 6);
          ctx.lineTo(mx - Math.cos(ang + 0.55) * 6, my - Math.sin(ang + 0.55) * 6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        };

        charges.forEach((src) => {
          const nRays = Math.max(8, Math.min(14, Math.round(6 + Math.abs(src.q))));
          const dir = src.q > 0 ? 1 : -1;
          for (let i = 0; i < nRays; i++) {
            const ang = axisBase + ((2 * Math.PI * (i + 0.5)) / nRays);
            let x = src.x + Math.cos(ang) * 20;
            let y = src.y + Math.sin(ang) * 20;
            const pts = [{ x, y }];
            let hitCharge = null;

            for (let stepIdx = 0; stepIdx < maxSteps; stepIdx++) {
              const f1 = fieldAt(x, y);
              if (!f1) break;
              const mx = x + 0.5 * ds * dir * f1.ux;
              const my = y + 0.5 * ds * dir * f1.uy;
              const f2 = fieldAt(mx, my);
              if (!f2) break;
              x += ds * dir * f2.ux;
              y += ds * dir * f2.uy;
              pts.push({ x, y });

              if (x < -25 || x > w + 25 || y < -25 || y > h + 25) break;
              if (stepIdx > 2) {
                for (let j = 0; j < charges.length; j++) {
                  const oc = charges[j];
                  if (oc !== src && Math.hypot(x - oc.x, y - oc.y) < 18) {
                    hitCharge = oc;
                    break;
                  }
                }
                if (hitCharge) break;
              }
            }

            // Avoid duplicating dipole lines already traced from positive charges
            if (src.q < 0 && hasPos && hitCharge && hitCharge.q > 0) continue;
            drawStream(pts, dir);
          }
        });
      }

      // Vector field grid arrows
      const step = 48;
      for (let gx = 40; gx < w - 20; gx += step) {
        for (let gy = 40; gy < h - 20; gy += step) {
          let ex = 0, ey = 0;
          [[s.c1, q1], [s.c2, q2]].forEach(([c, q]) => {
            const dx = gx - c.x, dy = gy - c.y;
            const r2 = Math.max(400, dx * dx + dy * dy);
            const r = Math.sqrt(r2);
            const mag = (q * 900) / r2;
            ex += mag * (dx / r);
            ey += mag * (dy / r);
          });
          const len = Math.hypot(ex, ey);
          if (len > 0.15) {
            const ux = ex / len, uy = ey / len;
            const drawL = D.clamp(len * 18, 6, 22);
            D.arrow(ctx, gx - ux * drawL * 0.5, gy - uy * drawL * 0.5, gx + ux * drawL * 0.5, gy + uy * drawL * 0.5, 'rgba(56,189,248,0.34)', 1.3);
          }
        }
      }

      // Coulomb force between charges
      const dx = s.c2.x - s.c1.x, dy = s.c2.y - s.c1.y;
      const distPx = Math.max(30, Math.hypot(dx, dy));
      const ux = dx / distPx, uy = dy / distPx;
      const repel = q1 * q2 > 0 ? 1 : -1;
      if (q1 !== 0 && q2 !== 0) {
        const fLen = D.clamp((Math.abs(q1 * q2) * 3500) / (distPx * distPx) * 45, 22, 100);
        D.arrow(ctx, s.c1.x, s.c1.y, s.c1.x - repel * ux * fLen, s.c1.y - repel * uy * fLen, '#fbbf24', 3, 'F₁₂');
        D.arrow(ctx, s.c2.x, s.c2.y, s.c2.x + repel * ux * fLen, s.c2.y + repel * uy * fLen, '#fbbf24', 3, 'F₂₁');
      }

      [[s.c1, q1, 'q₁'], [s.c2, q2, 'q₂']].forEach(([c, q, lbl]) => {
        D.circle(ctx, c.x, c.y, 18, q > 0 ? '#ef4444' : (q < 0 ? '#38bdf8' : '#64748b'), '#fff', 2.5);
        D.text(ctx, `${lbl}=${q > 0 ? '+' : ''}${q}`, c.x, c.y + 4, { align: 'center', color: '#fff', font: 'bold 11px sans-serif' });
      });
      D.text(ctx, 'Перетаскивайте заряды мышью', 18, 26, { color: '#94a3b8' });
    },
    onPointerDown(s, x, y) {
      const d1 = Math.hypot(x - s.c1.x, y - s.c1.y);
      const d2 = Math.hypot(x - s.c2.x, y - s.c2.y);
      s._drag = d1 < 26 ? 'c1' : (d2 < 26 ? 'c2' : null);
    },
    onPointerMove(s, x, y, p, w, h, dragging) {
      if (!dragging || !s._drag) return;
      s[s._drag].x = D.clamp(x, 40, w - 40);
      s[s._drag].y = D.clamp(y, 40, h - 40);
    },
    onPointerUp(s) { s._drag = null; },
    telemetry(s, p) {
      const q1 = p.q1 ?? 4, q2 = p.q2 ?? -4;
      const rM = Math.max(0.05, Math.hypot(s.c2.x - s.c1.x, s.c2.y - s.c1.y) / 180);
      const F = (9e9 * Math.abs(q1 * 1e-6 * q2 * 1e-6)) / (rM * rM);
      return [
        { label: 'Расстояние r', value: `${rM.toFixed(2)} м` },
        { label: 'Сила Кулона F', value: `${F.toFixed(2)} Н` },
        { label: 'Взаимодействие', value: q1 * q2 > 0 ? 'Отталкивание' : (q1 * q2 < 0 ? 'Притяжение' : 'Нет') },
        { label: 'Напряжённость E', value: `${(9e9 * Math.abs(q1 * 1e-6) / (rM * rM) / 1000).toFixed(1)} кВ/м` }
      ];
    }
  };

  // 33. capacitor: parallel-plate C = eps eps0 S / d & series/parallel capacitors
  R.capacitor = {
    init() {},
    update() {},
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'plate';
      const eps = Number(p.eps ?? 1);
      const area = p.area ?? 200; // cm^2
      const d = Math.max(1, p.dist ?? 5); // mm
      const U = p.voltage ?? 100;
      const Cpf = (eps * 8.854 * (area * 1e-4)) / (d * 1e-3) * 1e12; // pF

      if (mode === 'combo') {
        const c1 = p.c1 ?? 10, c2 = p.c2 ?? 20;
        const isPar = p.conn === 'parallel';
        const cEq = isPar ? (c1 + c2) : (c1 * c2) / Math.max(0.1, c1 + c2);
        D.text(ctx, isPar ? 'Параллельное соединение: C = C₁ + C₂' : 'Последовательное соединение: 1/C = 1/C₁ + 1/C₂', w * 0.5, 48, {
          align: 'center', color: '#38bdf8', font: 'bold 15px sans-serif'
        });
        const boxX = Math.max(36, w * 0.14);
        const boxW = w - boxX * 2;
        D.roundRect(ctx, boxX, 110, boxW, 220, 10, 'rgba(15,23,42,0.85)', '#475569', 2);

        // Schematic diagram of C1 and C2
        const midX = w * 0.5;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        if (isPar) {
          const y1 = 158, y2 = 216;
          ctx.beginPath();
          ctx.moveTo(boxX + 35, (y1 + y2) / 2);
          ctx.lineTo(boxX + 70, (y1 + y2) / 2);
          ctx.moveTo(boxX + 70, y1); ctx.lineTo(boxX + 70, y2);
          ctx.moveTo(boxX + boxW - 70, y1); ctx.lineTo(boxX + boxW - 70, y2);
          ctx.moveTo(boxX + boxW - 70, (y1 + y2) / 2); ctx.lineTo(boxX + boxW - 35, (y1 + y2) / 2);
          ctx.moveTo(boxX + 70, y1); ctx.lineTo(midX - 8, y1);
          ctx.moveTo(midX + 8, y1); ctx.lineTo(boxX + boxW - 70, y1);
          ctx.moveTo(boxX + 70, y2); ctx.lineTo(midX - 8, y2);
          ctx.moveTo(midX + 8, y2); ctx.lineTo(boxX + boxW - 70, y2);
          ctx.stroke();
          ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(midX - 8, y1 - 12); ctx.lineTo(midX - 8, y1 + 12);
          ctx.moveTo(midX + 8, y1 - 12); ctx.lineTo(midX + 8, y1 + 12);
          ctx.stroke();
          ctx.strokeStyle = '#34d399';
          ctx.beginPath();
          ctx.moveTo(midX - 8, y2 - 12); ctx.lineTo(midX - 8, y2 + 12);
          ctx.moveTo(midX + 8, y2 - 12); ctx.lineTo(midX + 8, y2 + 12);
          ctx.stroke();
          D.text(ctx, `C₁ = ${c1} мкФ`, midX + 20, y1 + 4, { color: '#fbbf24', font: 'bold 13px sans-serif' });
          D.text(ctx, `C₂ = ${c2} мкФ`, midX + 20, y2 + 4, { color: '#34d399', font: 'bold 13px sans-serif' });
        } else {
          const sy = 185;
          const x1 = w * 0.36, x2 = w * 0.64;
          ctx.beginPath();
          ctx.moveTo(boxX + 35, sy); ctx.lineTo(x1 - 8, sy);
          ctx.moveTo(x1 + 8, sy); ctx.lineTo(x2 - 8, sy);
          ctx.moveTo(x2 + 8, sy); ctx.lineTo(boxX + boxW - 35, sy);
          ctx.stroke();
          ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x1 - 8, sy - 14); ctx.lineTo(x1 - 8, sy + 14);
          ctx.moveTo(x1 + 8, sy - 14); ctx.lineTo(x1 + 8, sy + 14);
          ctx.stroke();
          ctx.strokeStyle = '#34d399';
          ctx.beginPath();
          ctx.moveTo(x2 - 8, sy - 14); ctx.lineTo(x2 - 8, sy + 14);
          ctx.moveTo(x2 + 8, sy - 14); ctx.lineTo(x2 + 8, sy + 14);
          ctx.stroke();
          D.text(ctx, `C₁ = ${c1} мкФ`, x1, sy - 24, { align: 'center', color: '#fbbf24', font: 'bold 13px sans-serif' });
          D.text(ctx, `C₂ = ${c2} мкФ`, x2, sy - 24, { align: 'center', color: '#34d399', font: 'bold 13px sans-serif' });
        }

        D.text(ctx, `Общая ёмкость C_общ = ${cEq.toFixed(2)} мкФ`, w * 0.5, 290, { align: 'center', color: '#fff', font: 'bold 17px sans-serif' });
        return;
      }

      // Parallel-plate capacitor (responsive at w=584)
      const cx = w * 0.32, cy = h * 0.5;
      const plateH = Math.min(220, 86 + (area / 500) * 130, h - 90);
      const gapPx = Math.min(136, 20 + d * 9.5);
      const leftPlateX = cx - gapPx / 2 - 14;
      const rightPlateX = cx + gapPx / 2;

      // Connecting lead wires
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(Math.max(18, leftPlateX - 38), cy);
      ctx.lineTo(leftPlateX, cy);
      ctx.moveTo(rightPlateX + 14, cy);
      ctx.lineTo(rightPlateX + 52, cy);
      ctx.stroke();

      if (eps > 1) {
        ctx.fillStyle = 'rgba(52,211,153,0.20)';
        ctx.fillRect(cx - gapPx / 2 + 2, cy - plateH / 2, gapPx - 4, plateH);
        D.text(ctx, `ε=${eps}`, cx, cy - plateH / 2 - 10, { align: 'center', color: '#34d399', font: 'bold 12px sans-serif' });
      }

      // Electric field arrows between plates
      const E_kv = U / (d * 1e-3) / 1000;
      const nArrows = Math.max(3, Math.min(7, Math.round(plateH / 32)));
      const arrowAlpha = D.clamp(0.35 + E_kv / 150, 0.35, 0.92);
      for (let i = 0; i < nArrows; i++) {
        const ay = cy - plateH / 2 + ((i + 0.5) / nArrows) * plateH;
        D.arrow(ctx, leftPlateX + 18, ay, rightPlateX - 4, ay, `rgba(251,191,36,${arrowAlpha.toFixed(2)})`, 1.8, i === 0 ? 'E' : '');
      }

      // Capacitor plates
      D.roundRect(ctx, leftPlateX, cy - plateH / 2, 14, plateH, 3, '#ef4444', '#fca5a5', 1.5);
      D.roundRect(ctx, rightPlateX, cy - plateH / 2, 14, plateH, 3, '#38bdf8', '#bae6fd', 1.5);

      // + / - charges on plates proportional to q = C * U
      const qNc = (Cpf * U) / 1000;
      const nCharges = Math.round(D.clamp(2 + Math.pow(Math.max(0, qNc), 0.32) * 2.2, 2, 12));
      for (let i = 0; i < nCharges; i++) {
        const qy = cy - plateH / 2 + ((i + 0.5) / nCharges) * plateH + 4;
        D.text(ctx, '+', leftPlateX + 7, qy, { align: 'center', color: '#fff', font: 'bold 12px sans-serif' });
        D.text(ctx, '−', rightPlateX + 7, qy, { align: 'center', color: '#fff', font: 'bold 12px sans-serif' });
      }

      // Right info panel (responsive at w=584)
      const panX = w * 0.58;
      const panW = w * 0.38;
      const tx = panX + 14;
      const fTitle = w < 620 ? 'bold 13.5px sans-serif' : 'bold 15px sans-serif';
      const fBody = w < 620 ? 'bold 12.5px sans-serif' : 'bold 14px sans-serif';
      const Wuj = 0.5 * Cpf * 1e-12 * U * U * 1e6;
      D.roundRect(ctx, panX, 80, panW, 210, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, `Ёмкость C = ${Cpf.toFixed(1)} пФ`, tx, 120, { color: '#38bdf8', font: fTitle });
      D.text(ctx, `Заряд q = ${qNc.toFixed(2)} нКл`, tx, 155, { color: '#fbbf24', font: fBody });
      D.text(ctx, `Энергия W = ${Wuj.toFixed(3)} мкДж`, tx, 190, { color: '#34d399', font: fBody });
      D.text(ctx, `Поле E = ${E_kv.toFixed(1)} кВ/м`, tx, 225, { color: '#cbd5e1', font: w < 620 ? '12px sans-serif' : '13px sans-serif' });
      D.text(ctx, `Напряжение U = ${U} В`, tx, 258, { color: '#f87171', font: w < 620 ? '12px sans-serif' : '13px sans-serif' });
    },
    telemetry(s, p) {
      if (p.mode === 'combo') {
        const c1 = p.c1 ?? 10, c2 = p.c2 ?? 20;
        const cEq = p.conn === 'parallel' ? c1 + c2 : (c1 * c2) / Math.max(0.1, c1 + c2);
        return [
          { label: 'C₁ / C₂', value: `${c1} / ${c2} мкФ` },
          { label: 'C_общ', value: `${cEq.toFixed(2)} мкФ` },
          { label: 'Соединение', value: p.conn === 'parallel' ? 'Параллельное' : 'Последоват.' },
          { label: 'U', value: `${p.voltage ?? 100} В` }
        ];
      }
      const eps = Number(p.eps ?? 1), area = p.area ?? 200, d = Math.max(1, p.dist ?? 5), U = p.voltage ?? 100;
      const Cpf = (eps * 8.854 * (area * 1e-4)) / (d * 1e-3) * 1e12;
      return [
        { label: 'Ёмкость C', value: `${Cpf.toFixed(1)} пФ` },
        { label: 'Заряд q = CU', value: `${((Cpf * U) / 1000).toFixed(2)} нКл` },
        { label: 'Напряжённость E', value: `${(U / (d * 1e-3) / 1000).toFixed(1)} кВ/м` },
        { label: 'Диэлектрик ε', value: `${eps}` }
      ];
    }
  };
})();
