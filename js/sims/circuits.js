(function () {
  'use strict';
  const R = window.SimRegistry;
  const D = window.Draw;

  function drawDotsAlongPath(ctx, pts, phase, step, radius, color) {
    if (!pts || pts.length < 2) return;
    const segLens = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segLens.push(len);
      total += len;
    }
    if (total < 1) return;

    const s = ((phase % step) + step) % step;
    for (let d = s; d < total; d += step) {
      let acc = 0;
      for (let i = 0; i < segLens.length; i++) {
        const seg = segLens[i];
        if (d <= acc + seg || i === segLens.length - 1) {
          const t = seg > 1e-6 ? (d - acc) / seg : 0;
          const x = pts[i].x + (pts[i + 1].x - pts[i].x) * t;
          const y = pts[i].y + (pts[i + 1].y - pts[i].y) * t;
          D.circle(ctx, x, y, radius + 2, 'rgba(253, 224, 71, 0.18)', null, 0);
          D.circle(ctx, x, y, radius, color, null, 0);
          break;
        }
        acc += seg;
      }
    }
  }

  function drawThermalGlow(ctx, x, y, power) {
    const heat = D.clamp(power / 45, 0, 1);
    if (heat <= 0.02) return;
    ctx.save();
    const r = 20 + heat * 26;
    const grad = ctx.createRadialGradient(x, y, 4, x, y, r);
    grad.addColorStop(0, `rgba(249, 115, 22, ${0.18 + heat * 0.38})`);
    grad.addColorStop(0.55, `rgba(239, 68, 68, ${0.08 + heat * 0.22})`);
    grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSwitch(ctx, x, y, closed) {
    ctx.save();
    ctx.fillStyle = '#090e1a';
    ctx.fillRect(x - 22, y - 10, 44, 20);
    D.circle(ctx, x - 18, y, 4, '#fbbf24', null, 0);
    D.circle(ctx, x + 18, y, 4, '#fbbf24', null, 0);
    ctx.strokeStyle = closed ? '#34d399' : '#f87171';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 18, y);
    ctx.lineTo(x + 16, closed ? y : y - 20);
    ctx.stroke();
    ctx.restore();
  }

  function drawMeter(ctx, x, y, r, sym, color) {
    D.circle(ctx, x, y, r, '#0f172a', color, 2.2);
    D.text(ctx, sym, x, y + 4, { align: 'center', color, font: 'bold 13px "Segoe UI", sans-serif' });
  }

  // 34. dc_circuit: DC circuit, Ohm's law, full circuit EMF, R=rho*l/S, series/parallel, Joule-Lenz, power
  R.dc_circuit = {
    init(s) {
      s.phase = 0;
      s.phase1 = 0;
      s.phase2 = 0;
      s.drift = 0;
      s.heatQ = 0;
    },
    _calc(p) {
      const mode = p.mode || 'ohm';
      const emf = Number(p.voltage ?? 12);
      const rInt = mode === 'emf' ? Math.max(0.05, Number(p.rInt ?? 1)) : 0;
      const closed = p.closed !== false;
      let R1 = Math.max(0.5, Number(p.r1 ?? 6));
      const R2 = Math.max(0.5, Number(p.r2 ?? 12));
      if (mode === 'wire') {
        const rho = Math.max(0.001, Number(p.rho ?? 0.017)); // Ohm*mm^2/m
        const len = Math.max(1, Number(p.len ?? 100));
        const area = Math.max(0.1, Number(p.area ?? 1));
        R1 = (rho * len) / area;
      }
      let Req = R1;
      if (mode === 'series') Req = R1 + R2;
      if (mode === 'parallel') Req = (R1 * R2) / Math.max(0.05, R1 + R2);
      const I = closed ? emf / Math.max(0.05, Req + rInt) : 0;
      const U = I * Req;
      const P = U * I;
      const I1 = closed ? (mode === 'parallel' ? U / Math.max(0.05, R1) : I) : 0;
      const I2 = closed ? (mode === 'parallel' ? U / Math.max(0.05, R2) : (mode === 'series' ? I : 0)) : 0;
      const P1 = mode === 'parallel' ? U * I1 : I * I * R1;
      const P2 = mode === 'parallel' ? U * I2 : (mode === 'series' ? I * I * R2 : 0);
      return { emf, rInt, closed, R1, R2, Req, I, U, P, I1, I2, P1, P2, mode };
    },
    update(s, dt, p) {
      const c = this._calc(p);
      const step = 40;
      // Scale visual dot velocity proportionally while preventing strobe aliasing at extreme currents
      const maxCur = Math.max(10, Math.abs(c.I));
      const scale = Math.min(26, 220 / maxCur);
      s.phase = (s.phase + c.I * dt * scale) % step;
      s.phase1 = (s.phase1 + c.I1 * dt * scale) % step;
      s.phase2 = (s.phase2 + c.I2 * dt * scale) % step;
      s.drift = (s.drift + Math.min(180, Math.abs(c.I) * 18) * dt) % 24;
      s.heatQ += c.P * dt;
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const c = this._calc(p);

      // Responsive layout coordinates
      const circL = 64;
      const circR = Math.max(300, w - 210);
      const span = circR - circL;
      const yTop = Math.max(96, Math.round(h * 0.25));
      const yBot = Math.min(h - 50, Math.round(h * 0.82));
      const midX = (circL + circR) / 2;
      const midY = (yTop + yBot) / 2;
      const wireCol = c.closed ? '#38bdf8' : '#64748b';

      // Top header badge
      const modeTitles = {
        ohm: 'Закон Ома для участка цепи',
        wire: 'Сопротивление проводника R = ρ·l / S',
        emf: 'Закон Ома для полной цепи (ℰ, r)',
        series: 'Последовательное соединение (I = const)',
        parallel: `Параллельное соединение: I = I₁ + I₂ = ${c.I.toFixed(2)} А`
      };
      D.text(ctx, modeTitles[c.mode] || modeTitles.ohm, midX, 24, {
        align: 'center', color: '#cbd5e1', font: 'bold 13px "Segoe UI", sans-serif'
      });

      if (c.mode === 'parallel') {
        const juncL = circL + Math.max(38, Math.round(span * 0.13));
        const juncR = circR - Math.max(38, Math.round(span * 0.13));
        const bSpan = juncR - juncL;
        const yB1 = yTop;
        const yB2 = Math.round(yTop + (yBot - yTop) * 0.49);

        // Main trunk wires
        ctx.save();
        ctx.strokeStyle = wireCol;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(circL, yBot);
        ctx.lineTo(circL, yB1);
        ctx.lineTo(juncL, yB1);
        ctx.moveTo(juncR, yB1);
        ctx.lineTo(circR, yB1);
        ctx.lineTo(circR, yBot);
        ctx.lineTo(circL, yBot);
        // Branch 1
        ctx.moveTo(juncL, yB1);
        ctx.lineTo(juncR, yB1);
        // Branch 2
        ctx.moveTo(juncL, yB1);
        ctx.lineTo(juncL, yB2);
        ctx.lineTo(juncR, yB2);
        ctx.lineTo(juncR, yB1);
        ctx.stroke();
        ctx.restore();

        // Separate animated current dots
        if (c.closed && c.I > 0.02) {
          drawDotsAlongPath(ctx, [
            { x: circL, y: yBot }, { x: circL, y: yB1 }, { x: juncL, y: yB1 }
          ], s.phase, 36, 3.6, '#fde047');
          drawDotsAlongPath(ctx, [
            { x: juncR, y: yB1 }, { x: circR, y: yB1 }, { x: circR, y: yBot }, { x: circL, y: yBot }
          ], s.phase, 36, 3.6, '#fde047');
        }
        if (c.closed && c.I1 > 0.02) {
          drawDotsAlongPath(ctx, [
            { x: juncL, y: yB1 }, { x: juncR, y: yB1 }
          ], s.phase1, 34, 3.2, '#fbbf24');
        }
        if (c.closed && c.I2 > 0.02) {
          drawDotsAlongPath(ctx, [
            { x: juncL, y: yB1 }, { x: juncL, y: yB2 }, { x: juncR, y: yB2 }, { x: juncR, y: yB1 }
          ], s.phase2, 34, 3.2, '#34d399');
        }

        // Junction nodes
        D.circle(ctx, juncL, yB1, 5.5, '#e2e8f0', '#38bdf8', 2);
        D.circle(ctx, juncR, yB1, 5.5, '#e2e8f0', '#38bdf8', 2);

        // Branch 1 components (R1 + L1 inline)
        const rx1 = juncL + bSpan * 0.30;
        const lx1 = juncL + bSpan * 0.72;
        drawThermalGlow(ctx, rx1, yB1, c.P1);
        D.resistor(ctx, rx1 - 24, yB1, rx1 + 24, yB1, `R₁=${c.R1.toFixed(1)} Ом`, '#fbbf24');
        D.circle(ctx, lx1, yB1, 16, '#090e1a', null, 0);
        D.lamp(ctx, lx1, yB1, c.P1 / 24, 'L₁');
        D.text(ctx, `I₁ = ${c.I1.toFixed(2)} А`, (juncL + juncR) / 2, yB1 - 34, {
          align: 'center', color: '#fbbf24', font: 'bold 12px "Segoe UI", sans-serif'
        });

        // Branch 2 components (R2 + L2 inline)
        const rx2 = juncL + bSpan * 0.30;
        const lx2 = juncL + bSpan * 0.72;
        drawThermalGlow(ctx, rx2, yB2, c.P2);
        D.resistor(ctx, rx2 - 24, yB2, rx2 + 24, yB2, `R₂=${c.R2.toFixed(1)} Ом`, '#34d399');
        D.circle(ctx, lx2, yB2, 16, '#090e1a', null, 0);
        D.lamp(ctx, lx2, yB2, c.P2 / 24, 'L₂');
        D.text(ctx, `I₂ = ${c.I2.toFixed(2)} А`, (juncL + juncR) / 2, yB2 - 34, {
          align: 'center', color: '#34d399', font: 'bold 12px "Segoe UI", sans-serif'
        });
      } else {
        // Single-loop wire frame
        ctx.save();
        ctx.strokeStyle = wireCol;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(circL, yBot);
        ctx.lineTo(circL, yTop);
        ctx.lineTo(circR, yTop);
        ctx.lineTo(circR, yBot);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        if (c.closed && c.I > 0.02) {
          drawDotsAlongPath(ctx, [
            { x: circL, y: yBot },
            { x: circL, y: yTop },
            { x: circR, y: yTop },
            { x: circR, y: yBot },
            { x: circL, y: yBot }
          ], s.phase, 38, 3.5, '#fde047');
        }

        if (c.mode === 'series') {
          const rx1 = circL + span * 0.19;
          const lx1 = circL + span * 0.40;
          const rx2 = circL + span * 0.62;
          const lx2 = circL + span * 0.83;

          drawThermalGlow(ctx, rx1, yTop, c.P1);
          D.resistor(ctx, rx1 - 24, yTop, rx1 + 24, yTop, `R₁=${c.R1.toFixed(0)} Ом`, '#fbbf24');
          D.circle(ctx, lx1, yTop, 16, '#090e1a', null, 0);
          D.lamp(ctx, lx1, yTop, c.P1 / 20, 'L₁');

          drawThermalGlow(ctx, rx2, yTop, c.P2);
          D.resistor(ctx, rx2 - 24, yTop, rx2 + 24, yTop, `R₂=${c.R2.toFixed(0)} Ом`, '#34d399');
          D.circle(ctx, lx2, yTop, 16, '#090e1a', null, 0);
          D.lamp(ctx, lx2, yTop, c.P2 / 20, 'L₂');

          const u1 = c.I * c.R1;
          const u2 = c.I * c.R2;
          D.text(ctx, `U₁ = ${u1.toFixed(1)} В`, (rx1 + lx1) / 2, yTop - 36, {
            align: 'center', color: '#fbbf24', font: 'bold 12px "Segoe UI", sans-serif'
          });
          D.text(ctx, `U₂ = ${u2.toFixed(1)} В`, (rx2 + lx2) / 2, yTop - 36, {
            align: 'center', color: '#34d399', font: 'bold 12px "Segoe UI", sans-serif'
          });
        } else if (c.mode === 'wire') {
          const rho = Math.max(0.001, Number(p.rho ?? 0.017));
          const len = Math.max(10, Number(p.len ?? 100));
          const area = Math.max(0.2, Number(p.area ?? 1));
          const maxCylW = Math.max(90, span - 64);
          const cylW = D.lerp(56, maxCylW, D.clamp((len - 10) / 190, 0, 1));
          const cylH = D.lerp(14, 46, D.clamp((area - 0.2) / 3.8, 0, 1));
          const cylX = midX - cylW / 2;
          const cylY = yTop - cylH / 2;

          let mat = { base: '#a78bfa', hi: '#ede9fe', lo: '#4c1d95', name: 'Нихром' };
          if (rho < 0.022) {
            mat = { base: '#d97706', hi: '#fcd34d', lo: '#78350f', name: 'Медь' };
          } else if (rho < 0.1) {
            mat = { base: '#94a3b8', hi: '#f1f5f9', lo: '#475569', name: 'Алюминий' };
          }

          drawThermalGlow(ctx, midX, yTop, c.P * 0.6);

          ctx.save();
          const rxCap = Math.min(8, cylH * 0.22);
          const grad = ctx.createLinearGradient(0, cylY, 0, cylY + cylH);
          grad.addColorStop(0, mat.lo);
          grad.addColorStop(0.28, mat.hi);
          grad.addColorStop(0.65, mat.base);
          grad.addColorStop(1, mat.lo);

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cylX, cylY);
          ctx.lineTo(cylX + cylW, cylY);
          ctx.ellipse(cylX + cylW, yTop, rxCap, cylH / 2, 0, -Math.PI / 2, Math.PI / 2);
          ctx.lineTo(cylX, cylY + cylH);
          ctx.ellipse(cylX, yTop, rxCap, cylH / 2, 0, Math.PI / 2, -Math.PI / 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = mat.hi;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // Drifting electrons inside the 3D conductor
          ctx.clip();
          const rows = cylH > 32 ? 3 : (cylH > 20 ? 2 : 1);
          for (let r = 0; r < rows; r++) {
            const ey = cylY + ((r + 1) / (rows + 1)) * cylH;
            const offset = c.closed && c.I > 0.01 ? s.drift : 0;
            for (let ex = cylX + cylW - offset; ex > cylX - 10; ex -= 24) {
              D.circle(ctx, ex, ey, 2.8, '#38bdf8', '#e0f2fe', 0.8);
            }
          }
          ctx.restore();

          // Left cap highlight
          ctx.save();
          ctx.fillStyle = mat.lo;
          ctx.strokeStyle = mat.hi;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(cylX, yTop, rxCap, cylH / 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          D.text(ctx, `${mat.name}: l = ${len} м, S = ${area.toFixed(1)} мм², R = ${c.R1.toFixed(2)} Ом`, midX, cylY - 14, {
            align: 'center', color: mat.hi, font: 'bold 12px "Segoe UI", sans-serif'
          });
        } else if (c.mode === 'emf') {
          // External load R + thermal glow on top branch
          drawThermalGlow(ctx, midX, yTop, c.P);
          D.resistor(ctx, midX - 44, yTop, midX + 44, yTop, `R = ${c.R1.toFixed(1)} Ом`, '#fbbf24');
          const lampX = circR - Math.max(36, span * 0.14);
          D.circle(ctx, lampX, yTop, 16, '#090e1a', null, 0);
          D.lamp(ctx, lampX, yTop, c.P / 24, 'Нагрузка');
        } else {
          // Mode 'ohm': resistor AND inline glowing lamp on top wire + parallel voltmeter V
          const rx = circL + span * 0.36;
          const lx = circL + span * 0.70;
          drawThermalGlow(ctx, rx, yTop, c.P);
          D.resistor(ctx, rx - 30, yTop, rx + 30, yTop, `R = ${c.R1.toFixed(1)} Ом`, '#fbbf24');
          D.circle(ctx, lx, yTop, 16, '#090e1a', null, 0);
          D.lamp(ctx, lx, yTop, c.P / 24, 'Нагрузка');

          // Parallel Voltmeter V with probes across load
          const vx1 = circL + 26;
          const vx2 = circR - 26;
          const vy = yTop - 44;
          const vmX = (vx1 + vx2) / 2;
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(vx1, yTop);
          ctx.lineTo(vx1, vy);
          ctx.lineTo(vx2, vy);
          ctx.lineTo(vx2, yTop);
          ctx.stroke();
          ctx.restore();
          D.circle(ctx, vx1, yTop, 3.8, '#38bdf8', '#090e1a', 1);
          D.circle(ctx, vx2, yTop, 3.8, '#38bdf8', '#090e1a', 1);
          drawMeter(ctx, vmX, vy, 16, 'V', '#38bdf8');
          D.text(ctx, `U = ${c.U.toFixed(1)} В`, vmX + 24, vy - 6, {
            align: 'left', color: '#7dd3fc', font: 'bold 11px "Segoe UI", sans-serif'
          });
        }
      }

      // Battery (and internal resistance + terminal voltmeter for 'emf' mode) on left branch
      if (c.mode === 'emf') {
        const boxH = Math.min(138, Math.round((yBot - yTop) * 0.68));
        const boxTop = midY - boxH / 2;
        const boxBot = midY + boxH / 2;
        const boxX = circL - 22;
        const boxW = 92;

        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.roundRect(boxX, boxTop, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        const batY = midY - boxH * 0.23;
        const rY = midY + boxH * 0.23;
        ctx.save();
        ctx.fillStyle = '#090e1a';
        ctx.fillRect(circL - 18, batY - 14, 36, 28);
        ctx.restore();
        D.battery(ctx, circL, batY, '', true);
        D.text(ctx, `ℰ=${c.emf.toFixed(1)} В`, circL + 16, batY + 4, {
          align: 'left', color: '#38bdf8', font: 'bold 11px "Segoe UI", sans-serif'
        });

        D.resistor(ctx, circL, rY - 22, circL, rY + 22, '', '#f87171');
        D.text(ctx, `r=${c.rInt.toFixed(1)} Ом`, circL + 16, rY + 4, {
          align: 'left', color: '#fca5a5', font: 'bold 11px "Segoe UI", sans-serif'
        });

        D.text(ctx, 'Источник (ℰ, r)', boxX + boxW / 2, boxTop - 8, {
          align: 'center', color: '#fbbf24', font: 'bold 11px "Segoe UI", sans-serif'
        });

        // Terminal voltmeter across source enclosure
        const vmX = circL + 104;
        const tTop = boxTop - 12;
        const tBot = boxBot + 12;
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(circL, tTop);
        ctx.lineTo(vmX, tTop);
        ctx.lineTo(vmX, tBot);
        ctx.lineTo(circL, tBot);
        ctx.stroke();
        ctx.restore();
        D.circle(ctx, circL, tTop, 3.8, '#38bdf8', '#090e1a', 1);
        D.circle(ctx, circL, tBot, 3.8, '#38bdf8', '#090e1a', 1);
        drawMeter(ctx, vmX, midY, 16, 'V', '#38bdf8');
        const uTerm = c.closed ? c.emf - c.I * c.rInt : c.emf;
        D.text(ctx, `U = ℰ − I·r`, vmX + 22, midY - 6, {
          align: 'left', color: '#7dd3fc', font: 'bold 11px "Segoe UI", sans-serif'
        });
        D.text(ctx, `${uTerm.toFixed(2)} В`, vmX + 22, midY + 11, {
          align: 'left', color: '#38bdf8', font: 'bold 12px "Segoe UI", sans-serif'
        });
      } else {
        ctx.save();
        ctx.fillStyle = '#090e1a';
        ctx.fillRect(circL - 18, midY - 18, 36, 36);
        ctx.restore();
        D.battery(ctx, circL, midY, '', true);
        D.text(ctx, `${c.emf.toFixed(1)} В`, circL + 16, midY + 4, {
          align: 'left', color: '#38bdf8', font: 'bold 11px "Segoe UI", sans-serif'
        });
      }

      // Switch on bottom branch
      drawSwitch(ctx, midX, yBot, c.closed);

      // Inline Ammeter on right branch
      drawMeter(ctx, circR, midY, 19, 'A', '#34d399');

      // Side meters panel (responsive)
      const px = circR + 18;
      const pw = w - px - 14;
      const py = 46;
      const isParallel = c.mode === 'parallel';
      const isEmf = c.mode === 'emf';
      const wantedH = isParallel ? 286 : (isEmf ? 256 : 228);
      const ph = Math.min(h - py - 16, wantedH);

      D.roundRect(ctx, px, py, pw, ph, 10, 'rgba(15,23,42,0.9)', '#334155', 1.5);
      D.text(ctx, 'Приборы цепи', px + 12, py + 24, { color: '#e2e8f0', font: 'bold 13px "Segoe UI", sans-serif' });

      let ry = py + 52;
      const stepY = ph < 230 ? 25 : 28;
      D.text(ctx, `I = ${c.I.toFixed(2)} А`, px + 12, ry, { color: '#34d399', font: 'bold 15px "Segoe UI", sans-serif' });
      ry += stepY;

      if (isParallel) {
        D.text(ctx, `I₁ = ${c.I1.toFixed(2)} А`, px + 12, ry, { color: '#fbbf24', font: 'bold 13px "Segoe UI", sans-serif' });
        ry += stepY - 4;
        D.text(ctx, `I₂ = ${c.I2.toFixed(2)} А`, px + 12, ry, { color: '#34d399', font: 'bold 13px "Segoe UI", sans-serif' });
        ry += stepY - 4;
        D.text(ctx, `I = I₁ + I₂`, px + 12, ry, { color: '#94a3b8', font: '12px "Segoe UI", sans-serif' });
        ry += stepY;
      }

      D.text(ctx, `U = ${c.U.toFixed(2)} В`, px + 12, ry, { color: '#38bdf8', font: 'bold 15px "Segoe UI", sans-serif' });
      ry += stepY;

      if (isEmf) {
        D.text(ctx, `ℰ = ${c.emf.toFixed(1)} В, r = ${c.rInt.toFixed(1)} Ом`, px + 12, ry, {
          color: '#fca5a5', font: '12px "Segoe UI", sans-serif'
        });
        ry += stepY - 2;
      }

      D.text(ctx, `R_общ = ${c.Req.toFixed(2)} Ом`, px + 12, ry, { color: '#fbbf24', font: 'bold 13px "Segoe UI", sans-serif' });
      ry += stepY;
      D.text(ctx, `P = ${c.P.toFixed(2)} Вт`, px + 12, ry, { color: '#f87171', font: 'bold 13px "Segoe UI", sans-serif' });
      ry += stepY;
      D.text(ctx, `Q = ${s.heatQ.toFixed(1)} Дж`, px + 12, ry, { color: '#cbd5e1', font: '12px "Segoe UI", sans-serif' });
    },
    telemetry(s, p) {
      const c = this._calc(p);
      return [
        { label: 'Сила тока I', value: `${c.I.toFixed(2)} А` },
        { label: 'Напряжение U', value: `${c.U.toFixed(2)} В` },
        { label: 'Сопротивление R', value: `${c.Req.toFixed(2)} Ом` },
        { label: 'Мощность P', value: `${c.P.toFixed(2)} Вт` }
      ];
    }
  };

  // 35. current_media: metals/superconductivity, vacuum diode, gas discharge, electrolysis (Faraday)
  R.current_media = {
    init(s) {
      s.carriers = Array.from({ length: 24 }, (_, i) => ({
        u: (i % 8) / 8 + 0.05,
        v: 0.16 + Math.floor(i / 8) * 0.32,
        sign: i % 2 === 0 ? -1 : 1,
        jitter: (i * 1.37) % (Math.PI * 2)
      }));
      s.gasAtoms = Array.from({ length: 10 }, (_, i) => ({
        u: 0.14 + (i % 5) * 0.18,
        v: 0.28 + Math.floor(i / 5) * 0.44,
        ionTimer: 0,
        flash: 0
      }));
      s.ionPairs = [];
      s.massDeposited = 0;
    },
    _calcI(mode, U, T, cathodeHot) {
      const superCond = mode === 'metal' && T < 12;
      if (mode === 'vacuum' && (cathodeHot === false || U <= 0)) return 0;
      if (superCond) return U * 2;
      return U / 4;
    },
    update(s, dt, p) {
      const mode = p.mode || 'metal';
      const U = Number(p.voltage ?? 12);
      const T = Number(p.tempK ?? 300);
      const cathodeHot = p.cathodeHot !== false;
      const I = this._calcI(mode, U, T, cathodeHot);
      const superCond = mode === 'metal' && T < 12;

      for (const c of s.carriers) {
        c.jitter += dt * (superCond ? 0 : 4 + Math.sqrt(Math.max(1, T)) * 0.35);
        if (mode === 'vacuum' && !cathodeHot) continue;

        let dir = mode === 'electrolyte' ? c.sign : -1;
        if (mode === 'vacuum') dir = 1; // cathode (left) -> anode (right)
        const speedU = (dir * I * 0.045 * dt);
        c.u += speedU;
        if (mode === 'vacuum' && U <= 0) {
          c.u = D.clamp(c.u, 0.06, 0.18);
        } else {
          if (c.u > 0.96) c.u = 0.04;
          if (c.u < 0.04) c.u = 0.96;
        }
      }

      if (mode === 'gas') {
        const strongField = Math.abs(U) >= 4;
        for (const a of s.gasAtoms) {
          a.ionTimer = Math.max(0, a.ionTimer - dt);
          a.flash = Math.max(0, a.flash - dt * 3);
          if (strongField && a.ionTimer <= 0) {
            for (const c of s.carriers) {
              if (Math.hypot(c.u - a.u, c.v - a.v) < 0.045) {
                a.ionTimer = 1.4;
                a.flash = 1.0;
                if (s.ionPairs.length < 14) {
                  const eDir = U >= 0 ? -1 : 1;
                  s.ionPairs.push({ u: a.u, v: a.v, life: 1.3, eDir });
                }
                break;
              }
            }
          }
        }
        for (let i = s.ionPairs.length - 1; i >= 0; i--) {
          const ip = s.ionPairs[i];
          ip.life -= dt;
          if (ip.life <= 0) s.ionPairs.splice(i, 1);
        }
      }

      if (mode === 'electrolyte') {
        const k = Math.max(0, Number(p.faradayK ?? 0.33)); // mg/C
        s.massDeposited += k * Math.abs(I) * dt;
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'metal';
      const U = Number(p.voltage ?? 12);
      const T = Number(p.tempK ?? 300);
      const cathodeHot = p.cathodeHot !== false;
      const superCond = mode === 'metal' && T < 12;
      const I = this._calcI(mode, U, T, cathodeHot);

      // Responsive chamber box
      const boxW = Math.min(720, w - 72);
      const boxX = Math.round((w - boxW) / 2);
      const boxY = Math.max(74, Math.round(h * 0.20));
      const boxH = Math.min(220, Math.max(150, h - boxY - 92));
      const padL = 32;
      const padR = 32;
      const innerX = boxX + padL;
      const innerW = boxW - padL - padR;

      if (mode === 'metal') {
        // Metallic conductor chamber
        D.roundRect(ctx, boxX, boxY, boxW, boxH, 12, 'rgba(15,23,42,0.92)', superCond ? '#22d3ee' : '#475569', 2);
        D.roundRect(ctx, boxX, boxY, 16, boxH, 4, U >= 0 ? '#ef4444' : '#38bdf8', null, 0);
        D.roundRect(ctx, boxX + boxW - 16, boxY, 16, boxH, 4, U >= 0 ? '#38bdf8' : '#ef4444', null, 0);

        // Superconducting glowing cyan lanes when T < 12 K
        const rows = 3;
        const cols = 7;
        if (superCond) {
          for (let r = 0; r < rows; r++) {
            const laneY = boxY + 26 + r * ((boxH - 52) / Math.max(1, rows - 1));
            ctx.save();
            ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
            ctx.fillRect(boxX + 18, laneY - 12, boxW - 36, 24);
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(boxX + 18, laneY - 12);
            ctx.lineTo(boxX + boxW - 18, laneY - 12);
            ctx.moveTo(boxX + 18, laneY + 12);
            ctx.lineTo(boxX + boxW - 18, laneY + 12);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Crystal lattice ions vibrating with sqrt(T)
        const amp = superCond ? 0 : Math.min(10, Math.sqrt(Math.max(0, T)) * 0.38);
        const tNow = s.t || 0;
        for (let r = 0; r < rows; r++) {
          for (let col = 0; col < cols; col++) {
            const baseX = innerX + 18 + (col / (cols - 1)) * (innerW - 36);
            const baseY = boxY + 26 + (r / (rows - 1)) * (boxH - 52);
            const phase = r * 1.9 + col * 1.3;
            const jx = amp * Math.sin(tNow * (8 + amp) + phase);
            const jy = amp * Math.cos(tNow * (7.5 + amp) + phase * 1.4);
            D.circle(ctx, baseX + jx, baseY + jy, 8.5, superCond ? '#64748b' : '#dc2626', superCond ? '#94a3b8' : '#fca5a5', 1.4);
            D.text(ctx, '+', baseX + jx, baseY + jy + 4, { align: 'center', color: '#f8fafc', font: 'bold 11px sans-serif' });
          }
        }

        // Drifting / gliding electrons
        for (const c of s.carriers) {
          const cx = innerX + c.u * innerW;
          const laneIdx = Math.round(c.v * 2) % rows;
          const laneY = boxY + 26 + (laneIdx / (rows - 1)) * (boxH - 52);
          const cy = superCond ? laneY : (boxY + 18 + c.v * (boxH - 36) + Math.sin(c.jitter) * Math.min(8, amp * 0.9));
          D.circle(ctx, cx, cy, 5.5, superCond ? '#22d3ee' : '#38bdf8', '#e0f2fe', 1);
          D.text(ctx, '−', cx, cy + 3.5, { align: 'center', color: '#0f172a', font: 'bold 10px sans-serif' });
        }

        // Compact R(T) drop indicator below chamber
        const gy = boxY + boxH + 14;
        const gh = Math.max(54, h - gy - 14);
        const gw = Math.min(340, boxW);
        const gx = Math.round((w - gw) / 2);
        D.roundRect(ctx, gx, gy, gw, gh, 8, 'rgba(15,23,42,0.88)', '#334155', 1.2);
        const px0 = gx + 36, px1 = gx + gw - 16;
        const py0 = gy + gh - 14, py1 = gy + 16;
        ctx.save();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px0, py1); ctx.lineTo(px0, py0); ctx.lineTo(px1, py0);
        ctx.stroke();

        // R(T) curve: R = 0 below 12 K, linear rise above 12 K
        const tcX = px0 + (12 / 500) * (px1 - px0);
        ctx.strokeStyle = superCond ? '#22d3ee' : '#fbbf24';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(px0, py0);
        ctx.lineTo(tcX, py0);
        ctx.lineTo(tcX + 2, py0 - (py0 - py1) * 0.22);
        ctx.lineTo(px1, py1);
        ctx.stroke();

        const curTx = px0 + (D.clamp(T, 0, 500) / 500) * (px1 - px0);
        const curRy = T < 12 ? py0 : py0 - (py0 - py1) * (0.22 + 0.78 * ((T - 12) / 488));
        D.circle(ctx, curTx, curRy, 4.5, superCond ? '#34d399' : '#fbbf24', '#fff', 1.5);
        ctx.restore();
        D.text(ctx, 'R(T)', gx + 8, gy + 18, { color: '#cbd5e1', font: 'bold 11px sans-serif' });
        D.text(ctx, superCond ? 'R = 0' : `T = ${T} K`, px1 - 4, gy + 18, {
          align: 'right', color: superCond ? '#34d399' : '#fbbf24', font: 'bold 11px sans-serif'
        });

        D.text(ctx, superCond ? 'СВЕРХПРОВОДИМОСТЬ (R = 0 Ом)!' : `Металл: электронный газ (T = ${T} K)`, w / 2, 48, {
          align: 'center', color: superCond ? '#34d399' : '#38bdf8', font: 'bold 15px "Segoe UI", sans-serif'
        });
      } else if (mode === 'vacuum') {
        const conducts = cathodeHot && U > 0;
        // Glass vacuum bulb envelope
        ctx.save();
        const bulbGrad = ctx.createRadialGradient(w / 2, boxY + boxH / 2, 20, w / 2, boxY + boxH / 2, boxW * 0.55);
        bulbGrad.addColorStop(0, 'rgba(30, 41, 59, 0.55)');
        bulbGrad.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
        ctx.fillStyle = bulbGrad;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, boxH * 0.45);
        ctx.fill();
        ctx.stroke();

        // Glass specular highlight
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(boxX + boxH * 0.45, boxY + 10);
        ctx.lineTo(boxX + boxW - boxH * 0.45, boxY + 10);
        ctx.stroke();
        ctx.restore();

        const cathX = boxX + 56;
        const anodX = boxX + boxW - 56;
        const midY = boxY + boxH / 2;

        // Cathode glow & heater filament
        if (cathodeHot) {
          ctx.save();
          const hGrad = ctx.createRadialGradient(cathX, midY, 4, cathX, midY, 48);
          hGrad.addColorStop(0, 'rgba(251, 146, 60, 0.65)');
          hGrad.addColorStop(0.5, 'rgba(239, 68, 68, 0.25)');
          hGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = hGrad;
          ctx.beginPath();
          ctx.arc(cathX, midY, 48, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        // Coiled filament
        ctx.save();
        ctx.strokeStyle = cathodeHot ? '#fb923c' : '#475569';
        ctx.lineWidth = 3.2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 8; i++) {
          const fy = midY - 36 + i * 9;
          const fx = cathX + (i % 2 === 0 ? -6 : 6);
          if (i === 0) ctx.moveTo(cathX, fy); else ctx.lineTo(fx, fy);
        }
        ctx.stroke();
        ctx.restore();
        D.text(ctx, 'Катод (−)', cathX, boxY + boxH - 14, { align: 'center', color: cathodeHot ? '#fdba74' : '#94a3b8', font: 'bold 11px sans-serif' });

        // Anode plate
        const anodCol = U > 0 ? '#38bdf8' : (U < 0 ? '#f87171' : '#64748b');
        D.roundRect(ctx, anodX - 6, midY - 46, 12, 92, 4, anodCol, '#e2e8f0', 1);
        D.text(ctx, U > 0 ? 'Анод (+)' : 'Анод (−)', anodX, boxY + boxH - 14, { align: 'center', color: anodCol, font: 'bold 11px sans-serif' });

        if (conducts) {
          // Directed electron beam streams
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
          ctx.lineWidth = 2;
          for (let row = -1; row <= 1; row++) {
            const sy = midY + row * 26;
            ctx.beginPath();
            ctx.moveTo(cathX + 14, sy);
            ctx.lineTo(anodX - 10, sy);
            ctx.stroke();
          }
          ctx.restore();
        } else {
          // Blocking barrier indicator
          const barX = cathX + 52;
          ctx.save();
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(barX, boxY + 26);
          ctx.lineTo(barX, boxY + boxH - 32);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          D.text(ctx, !cathodeHot ? 'Катод холодный' : 'Обратное поле (U ≤ 0)', barX + 12, midY + 4, {
            color: '#fca5a5', font: 'bold 12px "Segoe UI", sans-serif'
          });
        }

        // Electrons inside bulb
        if (cathodeHot) {
          for (const c of s.carriers) {
            const cx = cathX + 12 + c.u * (anodX - cathX - 24);
            const cy = boxY + 34 + c.v * (boxH - 72);
            D.circle(ctx, cx, cy, 5.5, '#38bdf8', '#e0f2fe', 1);
            D.text(ctx, '−', cx, cy + 3.5, { align: 'center', color: '#0f172a', font: 'bold 10px sans-serif' });
          }
        }

        D.text(ctx, conducts ? 'Вакуумный диод: термоэлектронная эмиссия (ток есть)' : 'Диод заперт (нужен нагрев катода и прямое U > 0)', w / 2, 48, {
          align: 'center', color: conducts ? '#34d399' : '#f87171', font: 'bold 14px "Segoe UI", sans-serif'
        });
      } else if (mode === 'gas') {
        // Glass gas-discharge tube with glowing plasma aura
        const fieldRatio = D.clamp(Math.abs(U) / 24, 0, 1);
        D.roundRect(ctx, boxX, boxY, boxW, boxH, boxH * 0.35, 'rgba(15,23,42,0.9)', 'rgba(148,163,184,0.55)', 2);
        if (fieldRatio > 0.05) {
          ctx.save();
          const plasma = ctx.createRadialGradient(w / 2, boxY + boxH / 2, 16, w / 2, boxY + boxH / 2, boxW * 0.48);
          plasma.addColorStop(0, `rgba(192, 132, 252, ${0.15 + fieldRatio * 0.25})`);
          plasma.addColorStop(0.6, `rgba(245, 158, 11, ${0.06 + fieldRatio * 0.14})`);
          plasma.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = plasma;
          ctx.beginPath();
          ctx.roundRect(boxX + 18, boxY + 8, boxW - 36, boxH - 16, boxH * 0.3);
          ctx.fill();
          ctx.restore();
        }

        // Electrodes
        D.roundRect(ctx, boxX + 8, boxY + 26, 14, boxH - 52, 4, U >= 0 ? '#ef4444' : '#38bdf8', null, 0);
        D.roundRect(ctx, boxX + boxW - 22, boxY + 26, 14, boxH - 52, 4, U >= 0 ? '#38bdf8' : '#ef4444', null, 0);

        // Neutral gas atoms + impact ionization flashes
        for (const a of s.gasAtoms) {
          const ax = innerX + a.u * innerW;
          const ay = boxY + 26 + a.v * (boxH - 52);
          if (a.flash > 0.05) {
            D.circle(ctx, ax, ay, 14 + (1 - a.flash) * 10, `rgba(251, 191, 36, ${a.flash * 0.45})`, '#fde047', 1.5);
          }
          D.circle(ctx, ax, ay, 8, a.ionTimer > 0.5 ? '#f87171' : '#334155', '#94a3b8', 1.4);
          D.text(ctx, a.ionTimer > 0.5 ? '+' : '0', ax, ay + 4, {
            align: 'center', color: '#f8fafc', font: 'bold 10px sans-serif'
          });
        }

        // Ionized split pairs (+ ion and - electron separating)
        for (const ip of s.ionPairs) {
          const age = 1.3 - ip.life;
          const ax = innerX + ip.u * innerW;
          const ay = boxY + 26 + ip.v * (boxH - 52);
          const sep = age * 46;
          D.circle(ctx, ax - ip.eDir * sep * 0.45, ay - 6, 6.5, '#f87171', '#fff', 1);
          D.text(ctx, '+', ax - ip.eDir * sep * 0.45, ay - 2.5, { align: 'center', color: '#0f172a', font: 'bold 10px sans-serif' });
          D.circle(ctx, ax + ip.eDir * sep, ay + 6, 5, '#38bdf8', '#e0f2fe', 1);
          D.text(ctx, '−', ax + ip.eDir * sep, ay + 9.5, { align: 'center', color: '#0f172a', font: 'bold 9px sans-serif' });
        }

        // Primary electrons
        for (const c of s.carriers) {
          const cx = innerX + c.u * innerW;
          const cy = boxY + 22 + c.v * (boxH - 44);
          D.circle(ctx, cx, cy, 5.5, '#38bdf8', '#fff', 1);
          D.text(ctx, '−', cx, cy + 3.5, { align: 'center', color: '#0f172a', font: 'bold 10px sans-serif' });
        }

        D.text(ctx, 'Электрический ток в газах (ударная ионизация и рекомбинация)', w / 2, 48, {
          align: 'center', color: '#fbbf24', font: 'bold 14px "Segoe UI", sans-serif'
        });
      } else {
        // Electrolyte tank with blue CuSO4 solution + copper plating on cathode
        const solTop = boxY + 22;
        D.roundRect(ctx, boxX, boxY, boxW, boxH, 10, 'rgba(15,23,42,0.88)', '#64748b', 2);
        // Blue solution fill
        ctx.save();
        ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
        ctx.fillRect(boxX + 3, solTop, boxW - 6, boxH - 25);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(boxX + 3, solTop);
        ctx.lineTo(boxX + boxW - 3, solTop);
        ctx.stroke();
        ctx.restore();

        const leftIsAnode = U >= 0;
        const leftCol = leftIsAnode ? '#ef4444' : '#38bdf8';
        const rightCol = leftIsAnode ? '#38bdf8' : '#ef4444';
        const cathOnRight = leftIsAnode;

        // Anode & Cathode plates dipped into tank
        const plateH = boxH - 34;
        const plateY = boxY + 12;
        D.roundRect(ctx, boxX + 18, plateY, 16, plateH, 3, leftCol, '#e2e8f0', 1);
        D.roundRect(ctx, boxX + boxW - 34, plateY, 16, plateH, 3, rightCol, '#e2e8f0', 1);

        // Visibly thickening orange copper layer plating onto the cathode
        const plateThick = Math.min(24, Math.sqrt(Math.max(0, s.massDeposited)) * 2.8);
        if (plateThick > 0.4) {
          const cuY = solTop + 2;
          const cuH = boxH - 32;
          const cuX = cathOnRight ? (boxX + boxW - 34 - plateThick) : (boxX + 34);
          const cuGrad = ctx.createLinearGradient(cuX, 0, cuX + plateThick, 0);
          cuGrad.addColorStop(0, '#c2410c');
          cuGrad.addColorStop(0.5, '#f59e0b');
          cuGrad.addColorStop(1, '#ea580c');
          ctx.save();
          ctx.fillStyle = cuGrad;
          ctx.beginPath();
          ctx.roundRect(cuX, cuY, plateThick, cuH, 2);
          ctx.fill();
          ctx.restore();
        }

        // Migrating + cations and - anions
        for (const c of s.carriers) {
          const isPos = c.sign > 0;
          const cx = innerX + c.u * innerW;
          const cy = solTop + 18 + c.v * (boxH - 58);
          D.circle(ctx, cx, cy, 7, isPos ? '#f87171' : '#38bdf8', '#fff', 1);
          D.text(ctx, isPos ? '+' : '−', cx, cy + 4, { align: 'center', color: '#0f172a', font: 'bold 11px sans-serif' });
        }

        D.text(ctx, leftIsAnode ? 'Анод (+)' : 'Катод (−)', boxX + 26, boxY + boxH + 18, {
          align: 'center', color: leftCol, font: 'bold 11px sans-serif'
        });
        D.text(ctx, leftIsAnode ? 'Катод (−)' : 'Анод (+)', boxX + boxW - 26, boxY + boxH + 18, {
          align: 'center', color: rightCol, font: 'bold 11px sans-serif'
        });
        D.text(ctx, `Cu: ${s.massDeposited.toFixed(2)} мг`, w / 2, boxY + boxH + 18, {
          align: 'center', color: '#fbbf24', font: 'bold 12px "Segoe UI", sans-serif'
        });

        D.text(ctx, `Электролиз: масса на катоде m = k·I·t = ${s.massDeposited.toFixed(2)} мг`, w / 2, 48, {
          align: 'center', color: '#34d399', font: 'bold 14px "Segoe UI", sans-serif'
        });
      }
    },
    telemetry(s, p) {
      const mode = p.mode || 'metal';
      const U = Number(p.voltage ?? 12);
      const T = Number(p.tempK ?? 300);
      const I = this._calcI(mode, U, T, p.cathodeHot !== false);
      return [
        { label: 'Среда', value: mode },
        { label: 'Ток I', value: `${I.toFixed(2)} А` },
        { label: 'Температура', value: `${T} K` },
        { label: mode === 'electrolyte' ? 'Осадок m' : 'Проводимость', value: mode === 'electrolyte' ? `${s.massDeposited.toFixed(2)} мг` : (Math.abs(I) > 0.01 ? 'Есть' : 'Заперто') }
      ];
    }
  };

  // 36. semiconductors: p-n junction diode forward/reverse + I-V curve + NPN transistor
  R.semiconductors = {
    init(s) {
      s.shift = 0;
    },
    update(s, dt, p) {
      const U = Number(p.voltage ?? 0.7);
      if (U > 0.5) {
        s.shift = (s.shift + dt * (U - 0.35) * 1.4) % 1;
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const U = Number(p.voltage ?? 0.7);
      const forward = U > 0;
      const open = U > 0.5;
      const I = forward ? Math.max(0, (Math.exp(D.clamp(U, 0, 2) * 3) - 1) * 1.2) : -0.02;

      // Responsive layout
      const x0 = Math.max(20, Math.round(w * 0.035));
      const jw = Math.min(280, Math.round(w * 0.46));
      const y0 = 92;
      const jh = Math.min(182, Math.max(130, h - 185));
      const gx = x0 + jw + 22;
      const gw = w - gx - 16;
      const gy = 60;
      const gh = Math.min(260, h - 108);

      // Depletion layer width
      const depW = D.clamp(38 - U * 26, 8, 92);
      const midJx = x0 + jw / 2;

      // p and n regions
      D.roundRect(ctx, x0, y0, jw / 2, jh, 6, 'rgba(244,63,94,0.18)', '#f43f5e', 2);
      D.roundRect(ctx, midJx, y0, jw / 2, jh, 6, 'rgba(56,189,248,0.18)', '#38bdf8', 2);

      // Depletion barrier zone
      ctx.save();
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.fillRect(midJx - depW / 2, y0 + 2, depW, jh - 4);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(midJx - depW / 2, y0 + 2);
      ctx.lineTo(midJx - depW / 2, y0 + jh - 2);
      ctx.moveTo(midJx + depW / 2, y0 + 2);
      ctx.lineTo(midJx + depW / 2, y0 + jh - 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // External bias leads & polarity underneath p-n crystal
      const loopY = y0 + jh + 38;
      ctx.save();
      ctx.strokeStyle = open ? '#34d399' : '#64748b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + jh / 2);
      ctx.lineTo(x0 - 10, y0 + jh / 2);
      ctx.lineTo(x0 - 10, loopY);
      ctx.lineTo(x0 + jw + 10, loopY);
      ctx.lineTo(x0 + jw + 10, y0 + jh / 2);
      ctx.lineTo(x0 + jw, y0 + jh / 2);
      ctx.stroke();
      ctx.restore();

      D.roundRect(ctx, midJx - 32, loopY - 11, 64, 22, 6, '#0f172a', forward ? '#34d399' : '#f87171', 1.4);
      D.text(ctx, `U=${U.toFixed(2)} В`, midJx, loopY + 4, {
        align: 'center', color: forward ? '#34d399' : '#fca5a5', font: 'bold 11px sans-serif'
      });
      D.text(ctx, forward ? '+' : '−', x0 + 6, loopY - 6, { color: forward ? '#f43f5e' : '#38bdf8', font: 'bold 13px sans-serif' });
      D.text(ctx, forward ? '−' : '+', x0 + jw - 14, loopY - 6, { color: forward ? '#38bdf8' : '#f43f5e', font: 'bold 13px sans-serif' });

      // Labels
      D.text(ctx, 'p-область (дырки +)', x0 + jw * 0.25, y0 - 12, { align: 'center', color: '#fda4af', font: 'bold 11px "Segoe UI", sans-serif' });
      D.text(ctx, 'n-область (электроны −)', x0 + jw * 0.75, y0 - 12, { align: 'center', color: '#7dd3fc', font: 'bold 11px "Segoe UI", sans-serif' });
      D.text(ctx, 'p-n переход', midJx, y0 + jh + 18, { align: 'center', color: '#fbbf24', font: 'bold 11px "Segoe UI", sans-serif' });

      // Majority carriers (+ holes & - electrons)
      const rows = 4;
      const cols = 3;
      const retreat = U < 0 ? D.clamp(-U * 14, 0, 22) : 0;
      const pSpan = Math.max(24, jw / 2 - depW / 2 - 14);

      for (let r = 0; r < rows; r++) {
        const cy = y0 + 24 + (r / Math.max(1, rows - 1)) * (jh - 48);
        for (let col = 0; col < cols; col++) {
          if (open) {
            const prog = (col / cols + s.shift) % 1;
            const hx = x0 + 16 + prog * (jw - 32);
            const ex = x0 + jw - 16 - prog * (jw - 32);
            D.circle(ctx, hx, cy - 6, 5.5, '#f43f5e', '#fff', 1);
            D.text(ctx, '+', hx, cy - 2.5, { align: 'center', color: '#fff', font: 'bold 9px sans-serif' });
            D.circle(ctx, ex, cy + 6, 5.5, '#38bdf8', '#fff', 1);
            D.text(ctx, '−', ex, cy + 9.5, { align: 'center', color: '#0f172a', font: 'bold 9px sans-serif' });
          } else {
            const frac = (col + 0.5) / cols;
            const hx = D.clamp(x0 + 14 + frac * pSpan - retreat, x0 + 12, midJx - depW / 2 - 8);
            const ex = D.clamp(x0 + jw - 14 - frac * pSpan + retreat, midJx + depW / 2 + 8, x0 + jw - 12);
            D.circle(ctx, hx, cy, 5.5, '#f43f5e', '#fff', 1);
            D.text(ctx, '+', hx, cy + 3.5, { align: 'center', color: '#fff', font: 'bold 9px sans-serif' });
            D.circle(ctx, ex, cy, 5.5, '#38bdf8', '#fff', 1);
            D.text(ctx, '−', ex, cy + 3.5, { align: 'center', color: '#0f172a', font: 'bold 9px sans-serif' });
          }
        }
      }

      // Responsive I-V Curve on right
      D.roundRect(ctx, gx, gy, gw, gh, 8, 'rgba(15,23,42,0.9)', '#334155', 1.5);
      D.text(ctx, 'ВАХ диода I(U)', gx + 12, gy + 22, { color: '#e2e8f0', font: 'bold 13px "Segoe UI", sans-serif' });

      const padL = 34, padR = 16, padT = 36, padB = 26;
      const plotW = Math.max(40, gw - padL - padR);
      const plotH = Math.max(40, gh - padT - padB);
      const uMin = -1.5, uMax = 1.2;
      const iMin = -4, iMax = 44;
      const uToX = (u) => gx + padL + ((u - uMin) / (uMax - uMin)) * plotW;
      const iToY = (iv) => gy + padT + plotH - ((D.clamp(iv, iMin, iMax) - iMin) / (iMax - iMin)) * plotH;

      const ox = uToX(0);
      const oy = iToY(0);

      // Axes
      ctx.save();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx + padL, oy);
      ctx.lineTo(gx + gw - padR, oy);
      ctx.moveTo(ox, gy + padT);
      ctx.lineTo(ox, gy + gh - padB);
      ctx.stroke();

      // Knee marker at U = 0.6 V
      const kneeX = uToX(0.6);
      const kneeI = (Math.exp(0.6 * 3) - 1) * 1.2;
      const kneeY = iToY(kneeI);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(kneeX, oy);
      ctx.lineTo(kneeX, gy + padT + 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      D.text(ctx, '0.6 В', kneeX, oy + 14, { align: 'center', color: '#fbbf24', font: '10px sans-serif' });
      D.text(ctx, '0', ox - 6, oy + 13, { align: 'right', color: '#94a3b8', font: '10px sans-serif' });
      D.text(ctx, 'U', gx + gw - padR, oy - 5, { align: 'right', color: '#94a3b8', font: 'bold 10px sans-serif' });
      D.text(ctx, 'I', ox + 6, gy + padT + 10, { color: '#94a3b8', font: 'bold 10px sans-serif' });

      // Exponential I-V curve
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let k = 0; k <= 54; k++) {
        const u = uMin + (k / 54) * (uMax - uMin);
        const iv = u > 0 ? Math.max(0, (Math.exp(u * 3) - 1) * 1.2) : -0.02;
        const px = uToX(u);
        const py = iToY(iv);
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // Knee dot
      D.circle(ctx, kneeX, kneeY, 3.5, '#fbbf24', '#0f172a', 1);

      // Operating point crosshair & marker
      const curPx = uToX(D.clamp(U, uMin, uMax));
      const curPy = iToY(I);
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(curPx, oy);
      ctx.lineTo(curPx, curPy);
      ctx.lineTo(ox, curPy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      D.circle(ctx, curPx, curPy, 6, '#fbbf24', '#fff', 2);
      D.text(ctx, `${I.toFixed(1)} мА`, gx + gw - 12, gy + 22, {
        align: 'right', color: open ? '#34d399' : '#94a3b8', font: 'bold 12px "Segoe UI", sans-serif'
      });
    },
    telemetry(s, p) {
      const U = Number(p.voltage ?? 0.7);
      const I = U > 0 ? Math.max(0, (Math.exp(D.clamp(U, 0, 2) * 3) - 1) * 1.2) : -0.02;
      return [
        { label: 'Напряжение U', value: `${U.toFixed(2)} В` },
        { label: 'Включение', value: U > 0 ? 'Прямое' : 'Обратное' },
        { label: 'Ток через диод', value: `${I.toFixed(1)} мА` },
        { label: 'Запирающий слой', value: U > 0.5 ? 'Сужен (открыт)' : 'Расширен' }
      ];
    }
  };
})();
