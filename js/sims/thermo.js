(function () {
  'use strict';
  const R = window.SimRegistry;
  const D = window.Draw;
  const PC = window.PhyConst || { g: 9.81, pi: 3.1415 };

  function tempColor(T, tMin = 200, tMax = 600) {
    const u = D.clamp((T - tMin) / Math.max(1, tMax - tMin), 0, 1);
    let r, g, b;
    if (u < 0.45) {
      const k = u / 0.45;
      r = Math.round(D.lerp(56, 251, k));
      g = Math.round(D.lerp(189, 191, k));
      b = Math.round(D.lerp(248, 36, k));
    } else {
      const k = (u - 0.45) / 0.55;
      r = Math.round(D.lerp(251, 248, k));
      g = Math.round(D.lerp(191, 113, k));
      b = Math.round(D.lerp(36, 113, k));
    }
    return `rgb(${r},${g},${b})`;
  }

  // 21. molecular_gas: MKT particles, Brownian motion, diffusion, Maxwell speed distribution
  R.molecular_gas = {
    init(s, p, w, h) {
      const N = p.count ?? 45;
      s.particles = [];
      const x0 = 20, y0 = 36;
      const bw = Math.max(200, w * 0.53);
      const bh = Math.max(180, h - 68);
      for (let i = 0; i < N; i++) {
        const ang = Math.random() * Math.PI * 2;
        const sp = 0.6 + Math.random() * 0.8;
        s.particles.push({
          x: x0 + 14 + Math.random() * (bw - 28),
          y: y0 + 14 + Math.random() * (bh - 28),
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          kind: p.mode === 'diffusion' ? (i < N / 2 ? 0 : 1) : 0
        });
      }
      s.brown = { x: x0 + bw * 0.5, y: y0 + bh * 0.5, vx: 0, vy: 0, trail: [] };
      if (p.mode === 'diffusion') {
        s.particles.forEach((pt, idx) => {
          pt.x = idx < N / 2
            ? x0 + 16 + Math.random() * (bw * 0.42)
            : x0 + bw * 0.54 + Math.random() * (bw * 0.4);
        });
      }
    },
    update(s, dt, p, w, h) {
      const T = Math.max(50, p.tempK ?? 300);
      const M = Math.max(2, p.molarMass ?? 28);
      const scale = Math.sqrt((T / 300) * (28 / M)) * 120;
      const x0 = 20, y0 = 36;
      const bw = Math.max(200, w * 0.53);
      const bh = Math.max(180, h - 68);

      for (const pt of s.particles) {
        pt.x += pt.vx * scale * dt;
        pt.y += pt.vy * scale * dt;
        if (pt.x < x0 + 6) { pt.x = x0 + 6; pt.vx = Math.abs(pt.vx); }
        if (pt.x > x0 + bw - 6) { pt.x = x0 + bw - 6; pt.vx = -Math.abs(pt.vx); }
        if (pt.y < y0 + 6) { pt.y = y0 + 6; pt.vy = Math.abs(pt.vy); }
        if (pt.y > y0 + bh - 6) { pt.y = y0 + bh - 6; pt.vy = -Math.abs(pt.vy); }

        if (p.mode === 'brownian') {
          const dx = s.brown.x - pt.x, dy = s.brown.y - pt.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 18 && dist > 0.1) {
            s.brown.vx += (dx / dist) * 28 * Math.sqrt(T / 300);
            s.brown.vy += (dy / dist) * 28 * Math.sqrt(T / 300);
            pt.vx = -pt.vx; pt.vy = -pt.vy;
          }
        }
      }

      if (p.mode === 'brownian') {
        s.brown.vx *= 0.92;
        s.brown.vy *= 0.92;
        s.brown.x = D.clamp(s.brown.x + s.brown.vx * dt, x0 + 18, x0 + bw - 18);
        s.brown.y = D.clamp(s.brown.y + s.brown.vy * dt, y0 + 18, y0 + bh - 18);
        s.brown.trail.push({ x: s.brown.x, y: s.brown.y });
        if (s.brown.trail.length > 260) s.brown.trail.shift();
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const x0 = 20, y0 = 36;
      const bw = Math.max(200, w * 0.53);
      const bh = Math.max(180, h - 68);
      D.roundRect(ctx, x0, y0, bw, bh, 10, 'rgba(15,23,42,0.9)', '#475569', 2);

      const T = Math.max(50, p.tempK ?? 300);
      const M = Math.max(2, p.molarMass ?? 28);
      const molColor = tempColor(T, 100, 900);

      if (p.mode === 'brownian' && s.brown.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        s.brown.trail.forEach((pt, i) => i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();
        ctx.restore();
        D.circle(ctx, s.brown.x, s.brown.y, 13, '#fbbf24', '#fff', 2);
      }

      for (const pt of s.particles) {
        const col = pt.kind === 1 ? '#f43f5e' : molColor;
        D.circle(ctx, pt.x, pt.y, 4.5, col, null, 0);
      }

      // Maxwell speed distribution on right
      const gx = x0 + bw + 16, gy = 36, gw = Math.max(180, w - gx - 16), gh = bh;
      D.roundRect(ctx, gx, gy, gw, gh, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, 'Распределение скоростей молекул', gx + gw / 2, gy + 22, {
        align: 'center',
        color: '#e2e8f0',
        font: w < 660 ? 'bold 11px sans-serif' : 'bold 12px sans-serif'
      });

      const vPeak = Math.sqrt((2 * 8.314 * T) / (M * 1e-3));
      const padL = 22, padR = 16, padT = 40, padB = 38;
      const ax0 = gx + padL, ay0 = gy + gh - padB;
      const plotW = Math.max(40, gw - padL - padR), plotH = Math.max(40, gh - padT - padB);

      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ax0, gy + padT);
      ctx.lineTo(ax0, ay0);
      ctx.lineTo(ax0 + plotW, ay0);
      ctx.stroke();

      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const v = (i / 80) * 1800;
        const u = v / Math.max(100, vPeak);
        const f = u * u * Math.exp(-u * u) * 2.718;
        const px = ax0 + (i / 80) * plotW;
        const py = ay0 - D.clamp(f, 0, 1.05) * (plotH * 0.92);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Peak marker
      const pkX = ax0 + D.clamp(vPeak / 1800, 0, 1) * plotW;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(52,211,153,0.5)';
      ctx.beginPath();
      ctx.moveTo(pkX, ay0);
      ctx.lineTo(pkX, ay0 - plotH * 0.92);
      ctx.stroke();
      ctx.restore();

      D.text(ctx, `v_вер ≈ ${vPeak.toFixed(0)} м/с`, gx + 14, gy + gh - 12, { color: '#34d399', font: 'bold 12px sans-serif' });
      D.text(ctx, 'v', ax0 + plotW - 6, ay0 + 13, { color: '#94a3b8', font: '10px sans-serif' });
    },
    telemetry(s, p) {
      const T = Math.max(50, p.tempK ?? 300);
      const M = Math.max(2, p.molarMass ?? 28);
      const vRms = Math.sqrt((3 * 8.314 * T) / (M * 1e-3));
      const ek = 1.5 * 1.38e-23 * T;
      return [
        { label: 'Температура T', value: `${T} K (${(T - 273.15).toFixed(0)} °C)` },
        { label: 'Ср. кв. скорость v', value: `${vRms.toFixed(0)} м/с` },
        { label: 'Ср. энергия E_k', value: `${ek.toExponential(2)} Дж` },
        { label: 'Молярная масса M', value: `${M} г/моль` }
      ];
    }
  };

  // 22. thermal_expansion: linear expansion, bimetallic strip, C/K/F temperature scales
  R.thermal_expansion = {
    init() {},
    update() {},
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const T = p.tempC ?? 20;
      const alpha = Number(p.alpha ?? 17e-6);
      const dT = T - 20;

      const leftW = w * 0.55 - 24;
      const rodX = 52;
      const L0 = Math.min(220, leftW * 0.58);
      const dLpx = dT * alpha * (leftW * 95);
      const rodW = D.clamp(L0 + dLpx, 45, leftW - 32);

      // Metal rod & clamp
      D.roundRect(ctx, 28, 88, 24, 72, 4, '#475569', '#94a3b8', 1.5);
      const barCol = T > 80 ? '#f87171' : (T > 35 ? '#fbbf24' : '#38bdf8');
      D.roundRect(ctx, rodX, 108, rodW, 32, 4, barCol, '#e2e8f0', 1.5);
      D.text(ctx, `Стержень: ΔL = ${(dT * alpha * 1000).toFixed(2)} мм/м`, rodX, 92, {
        color: barCol,
        font: w < 640 ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
      });

      // Reference L0 tick
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(rodX + L0, 100);
      ctx.lineTo(rodX + L0, 152);
      ctx.stroke();
      ctx.restore();
      D.text(ctx, 'l₀', rodX + L0, 165, { align: 'center', color: '#94a3b8', font: '11px sans-serif' });

      // Bimetallic strip
      const bx = rodX, by = Math.min(242, h * 0.65);
      const stripLen = Math.min(210, leftW - 44);
      const bend = dT * 0.24;
      D.roundRect(ctx, 28, by - 14, 24, 38, 4, '#475569', '#94a3b8', 1.5);
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + stripLen * 0.55, by + bend * 0.2, bx + stripLen, by + bend);
      ctx.stroke();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(bx, by + 6.5);
      ctx.quadraticCurveTo(bx + stripLen * 0.55, by + 6.5 + bend * 0.2, bx + stripLen, by + 6.5 + bend);
      ctx.stroke();
      ctx.restore();
      D.text(ctx, 'Биметаллическая пластина', bx, by - 22, { color: '#cbd5e1', font: 'bold 12px sans-serif' });

      // Temperature scales panel
      const K = T + 273.15;
      const F = T * 1.8 + 32;
      const px = w * 0.57, pw = w - px - 16, py = 54, ph = Math.min(246, h - 84);
      D.roundRect(ctx, px, py, pw, ph, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, 'Температурные шкалы', px + 14, py + 28, {
        color: '#e2e8f0',
        font: w < 640 ? 'bold 13px sans-serif' : 'bold 14px sans-serif'
      });
      D.text(ctx, `Цельсий:   ${T.toFixed(1)} °C`, px + 14, py + 66, { color: '#38bdf8', font: 'bold 14px sans-serif' });
      D.text(ctx, `Кельвин:   ${K.toFixed(2)} K`, px + 14, py + 100, { color: '#34d399', font: 'bold 14px sans-serif' });
      D.text(ctx, `Фаренгейт: ${F.toFixed(1)} °F`, px + 14, py + 134, { color: '#fbbf24', font: 'bold 14px sans-serif' });

      // Thermometer bar inside scales panel
      const barX = px + 14, barY = py + 158, barW = pw - 28, barH = 12;
      D.roundRect(ctx, barX, barY, barW, barH, 6, '#1e293b', '#475569', 1);
      const fillFrac = D.clamp((T + 30) / 210, 0.04, 1);
      D.roundRect(ctx, barX + 1, barY + 1, (barW - 2) * fillFrac, barH - 2, 5, barCol, null, 0);
      D.text(ctx, 'T(K) = t(°C) + 273.15', px + 14, py + ph - 20, { color: '#94a3b8', font: '12px sans-serif' });
    },
    telemetry(s, p) {
      const T = p.tempC ?? 20;
      const alpha = Number(p.alpha ?? 17e-6);
      return [
        { label: 'Температура °C', value: `${T.toFixed(1)} °C` },
        { label: 'Шкала Кельвина', value: `${(T + 273.15).toFixed(2)} K` },
        { label: 'Шкала Фаренгейта', value: `${(T * 1.8 + 32).toFixed(1)} °F` },
        { label: 'Расширение Δl/l₀', value: `${((T - 20) * alpha * 100).toFixed(3)} %` }
      ];
    }
  };

  // 23. heat_transfer: conduction, convection, radiation, mechanical work heating
  R.heat_transfer = {
    init(s) {
      s.convParticles = Array.from({ length: 34 }, (_, i) => ({
        phase: (i / 34) * Math.PI * 2,
        side: i % 2 === 0 ? -1 : 1,
        lane: 0.45 + (i % 4) * 0.14
      }));
      s.sparks = [];
      s.workT = 20;
      s.prevOsc = 0;
    },
    update(s, dt, p) {
      const power = p.heatPower ?? 60;
      for (const pt of s.convParticles) {
        pt.phase = (pt.phase + dt * (0.9 + power * 0.025)) % (Math.PI * 2);
      }
      if (p.mode === 'work') {
        s.workT = Math.min(95, 20 + ((s.t * power) * 0.12) % 75);
        const osc = Math.sin(s.t * 10);
        const speed = Math.abs(Math.cos(s.t * 10));
        if (speed > 0.35 && Math.random() < (power / 100) * 0.75) {
          s.sparks.push({
            x: osc * 45 + (Math.random() - 0.5) * 44,
            y: 0,
            vx: (Math.random() - 0.5) * 140 - Math.cos(s.t * 10) * 65,
            vy: -35 - Math.random() * 75,
            life: 0.35 + Math.random() * 0.35,
            maxLife: 0.7
          });
        }
        for (let i = s.sparks.length - 1; i >= 0; i--) {
          const sp = s.sparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy += 220 * dt;
          sp.life -= dt;
          if (sp.life <= 0) s.sparks.splice(i, 1);
        }
        if (s.sparks.length > 60) s.sparks.splice(0, s.sparks.length - 60);
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'conduction';
      const power = p.heatPower ?? 60;

      if (mode === 'conduction') {
        const k = Number(p.materialK ?? 400); // Cu=400, Fe=80, Glass=1
        const rx = 104, ry = Math.max(110, h * 0.36);
        const rodW = Math.min(440, w - rx - 34);
        const rodH = 64;
        const reach = D.clamp((Math.log10(k + 1) / Math.log10(401)) * (0.4 + (power / 100) * 0.65), 0.14, 1);

        // Animated burner flame on left
        const bx = rx - 36, by = ry + rodH * 0.5;
        const flicker = Math.sin(s.t * 16) * 3;
        D.roundRect(ctx, bx - 12, by + 26, 24, 34, 4, '#334155', '#64748b', 1.5);
        ctx.save();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.ellipse(bx, by + 4 + flicker * 0.4, 18, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.ellipse(bx, by + 8 + flicker * 0.6, 10, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        D.text(ctx, 'Горелка', bx, by + 76, { align: 'center', color: '#f87171', font: 'bold 12px sans-serif' });

        // Rod gradient
        const grad = ctx.createLinearGradient(rx, 0, rx + rodW, 0);
        grad.addColorStop(0, 'rgba(239,68,68,0.55)');
        grad.addColorStop(D.clamp(reach * 0.65, 0.08, 0.92), 'rgba(245,158,11,0.35)');
        grad.addColorStop(1, 'rgba(56,189,248,0.2)');
        D.roundRect(ctx, rx, ry, rodW, rodH, 8, grad, '#cbd5e1', 2);

        // Vibrating lattice atoms with heat propagation gradient
        const cols = Math.max(10, Math.floor(rodW / 30));
        const rows = 2;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const frac = c / Math.max(1, cols - 1);
            const localHeat = D.clamp(1 - frac / Math.max(0.15, reach), 0, 1);
            const amp = 0.8 + localHeat * (2.5 + (power / 100) * 3.5);
            const ax = rx + 18 + frac * (rodW - 36);
            const ay = ry + 19 + r * 26;
            const jx = Math.sin(s.t * (10 + localHeat * 18) + c * 1.7 + r * 2.3) * amp;
            const jy = Math.cos(s.t * (12 + localHeat * 16) + c * 2.1 + r * 1.5) * amp;
            const col = tempColor(290 + localHeat * 310, 290, 600);
            D.circle(ctx, ax + jx, ay + jy, 5.2, col, 'rgba(255,255,255,0.4)', 1);
          }
        }

        D.text(ctx, `Теплопроводность λ = ${k} Вт/(м·К)`, rx, ry - 18, { color: '#e2e8f0', font: 'bold 14px sans-serif' });
        const tLeft = Math.round(25 + power * 0.9);
        const tRight = Math.round(22 + reach * power * 0.45);
        D.text(ctx, `${tLeft} °C`, rx + 10, ry + rodH + 20, { color: '#f87171', font: 'bold 12px sans-serif' });
        D.text(ctx, `${tRight} °C`, rx + rodW - 10, ry + rodH + 20, { align: 'right', color: reach > 0.6 ? '#fbbf24' : '#38bdf8', font: 'bold 12px sans-serif' });
        D.arrow(ctx, rx + 40, ry + rodH + 16, rx + Math.max(70, rodW * reach - 20), ry + rodH + 16, '#fbbf24', 2, 'Q');

      } else if (mode === 'convection') {
        const bw = Math.min(280, w * 0.54);
        const bh = Math.min(220, h - 125);
        const bx = (w - bw) * 0.5, by = 58;
        D.roundRect(ctx, bx, by, bw, bh, 12, 'rgba(14,116,144,0.26)', '#38bdf8', 2);

        // Burner at bottom center
        const burnW = Math.min(110, bw * 0.42);
        D.roundRect(ctx, bx + (bw - burnW) / 2, by + bh + 10, burnW, 20, 6, '#ef4444', '#fca5a5', 1.5);
        D.text(ctx, 'Горелка', bx + bw / 2, by + bh + 45, { align: 'center', color: '#f87171', font: 'bold 12px sans-serif' });

        // Guide arrows for dual convective loops
        D.arrow(ctx, bx + bw * 0.5, by + bh - 26, bx + bw * 0.5, by + 26, '#f87171', 2.5);
        D.arrow(ctx, bx + 20, by + 36, bx + 20, by + bh - 32, '#38bdf8', 2.2);
        D.arrow(ctx, bx + bw - 20, by + 36, bx + bw - 20, by + bh - 32, '#38bdf8', 2.2);

        for (const pt of s.convParticles) {
          // Each half-beaker has a smooth closed loop: up in center, outward at top, down on side, inward at bottom
          const u = pt.phase / (Math.PI * 2); // 0..1
          const halfW = bw * 0.41 * pt.lane;
          const cxHalf = bx + bw * 0.5 + pt.side * halfW * 0.52;
          const ang = u * Math.PI * 2;
          // side = -1 (left): counter-clockwise up center (x = center when sin<0, wait: let's parameterize explicitly)
          // For side = +1 (right loop): bottom->center(up)->top->right(down)->bottom
          // Center is at x_off = -halfW*0.48 (relative to cell center), outer is +halfW*0.48
          const rxLoop = halfW * 0.52;
          const ryLoop = bh * 0.37;
          const px = cxHalf - pt.side * Math.cos(ang) * rxLoop;
          const py = by + bh * 0.5 - Math.sin(ang) * ryLoop;
          const heat = D.clamp(0.5 + 0.5 * (-pt.side * (px - cxHalf) / Math.max(1, rxLoop)) * 0.6 + 0.3 * ((py - (by + bh * 0.5)) / Math.max(1, ryLoop)), 0, 1);
          const col = tempColor(260 + heat * 320, 260, 580);
          D.circle(ctx, px, py, 5.2, col, 'rgba(255,255,255,0.25)', 1);
        }

        D.text(ctx, 'Конвекционные потоки (тёплый вверх, холодный вниз)', w * 0.5, 34, {
          align: 'center',
          color: '#e2e8f0',
          font: w < 640 ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
        });

      } else if (mode === 'radiation') {
        const srcX = Math.max(68, w * 0.14);
        const srcY = h * 0.5;
        const plateX = Math.max(srcX + 185, w * 0.54);
        const plateW = 54;
        const labelX = plateX + plateW + 52;

        // Pulsing IR/Sun source
        const pulse = 1 + 0.08 * Math.sin(s.t * 6);
        const radG = ctx.createRadialGradient(srcX, srcY, 6, srcX, srcY, 58 * pulse);
        radG.addColorStop(0, 'rgba(253,224,71,0.9)');
        radG.addColorStop(0.5, 'rgba(249,115,22,0.45)');
        radG.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.save();
        ctx.fillStyle = radG;
        ctx.beginPath();
        ctx.arc(srcX, srcY, 58 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        D.circle(ctx, srcX, srcY, 32, '#fbbf24', '#fef08a', 2);

        // Animated sinusoidal EM/IR waves toward black & white plates
        const topY = h * 0.31;
        const botY = h * 0.69;
        const waveStart = srcX + 40;
        const waveEnd = plateX - 10;
        const drawSinWave = (yCenter, col, dir = 1) => {
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let x = waveStart; x <= waveEnd; x += 4) {
            const ph = (x - waveStart) * 0.11 - dir * s.t * 9;
            const yy = yCenter + Math.sin(ph) * 7;
            if (x === waveStart) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
          }
          ctx.stroke();
          ctx.restore();
          if (dir > 0) D.arrow(ctx, waveEnd - 12, yCenter, waveEnd + 2, yCenter, col, 2.2);
          else D.arrow(ctx, waveStart + 16, yCenter, waveStart + 2, yCenter, col, 2.0);
        };

        drawSinWave(topY - 14, '#fde047', 1);
        drawSinWave(topY + 14, '#fb923c', 1);
        drawSinWave(botY - 14, '#fde047', 1);
        drawSinWave(botY + 14, '#7dd3fc', -1); // reflected wave from white surface

        // Black plate + thermometer gauge
        const plateH = 78;
        D.roundRect(ctx, plateX, topY - plateH / 2, plateW, plateH, 8, '#0f172a', '#94a3b8', 2);
        const thermX = plateX + plateW + 14;
        const blackHeat = D.clamp(0.45 + (power / 100) * 0.5, 0.3, 0.95);
        D.roundRect(ctx, thermX, topY - 34, 12, 68, 6, '#1e293b', '#64748b', 1.2);
        const bhFill = 54 * blackHeat;
        D.roundRect(ctx, thermX + 3, topY + 26 - bhFill, 6, bhFill, 3, '#ef4444', null, 0);
        D.circle(ctx, thermX + 6, topY + 28, 7, '#ef4444', '#fca5a5', 1);
        D.text(ctx, 'Чёрное (поглощает)', labelX, topY - 4, {
          color: '#f87171',
          font: w < 640 ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
        });
        D.text(ctx, `T ≈ ${Math.round(25 + power * 0.65)} °C`, labelX, topY + 16, { color: '#fca5a5', font: 'bold 12px sans-serif' });

        // White plate + thermometer gauge
        D.roundRect(ctx, plateX, botY - plateH / 2, plateW, plateH, 8, '#f8fafc', '#94a3b8', 2);
        const whiteHeat = D.clamp(0.18 + (power / 100) * 0.18, 0.12, 0.38);
        D.roundRect(ctx, thermX, botY - 34, 12, 68, 6, '#1e293b', '#64748b', 1.2);
        const whFill = 54 * whiteHeat;
        D.roundRect(ctx, thermX + 3, botY + 26 - whFill, 6, whFill, 3, '#38bdf8', null, 0);
        D.circle(ctx, thermX + 6, botY + 28, 7, '#38bdf8', '#bae6fd', 1);
        D.text(ctx, 'Белое (отражает)', labelX, botY - 4, {
          color: '#38bdf8',
          font: w < 640 ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
        });
        D.text(ctx, `T ≈ ${Math.round(21 + power * 0.15)} °C`, labelX, botY + 16, { color: '#7dd3fc', font: 'bold 12px sans-serif' });

      } else {
        // Mechanical work -> internal energy (friction block + glowing sparks)
        const baseW = Math.min(270, w * 0.54);
        const baseX = (w - baseW) * 0.5;
        const baseY = h * 0.52;
        const osc = Math.sin(s.t * 10) * Math.min(48, baseW * 0.19);
        const blkW = 84, blkH = 42;
        const blkX = w * 0.5 - blkW * 0.5 + osc;
        const blkY = baseY - blkH;

        // Stationary base block
        D.roundRect(ctx, baseX, baseY, baseW, 56, 8, '#475569', '#cbd5e1', 2);
        // Hot contact strip
        const heatFrac = D.clamp((s.workT - 20) / 75, 0, 1);
        ctx.save();
        ctx.fillStyle = `rgba(249,115,22,${0.2 + heatFrac * 0.65})`;
        ctx.fillRect(baseX + 8, baseY - 2, baseW - 16, 5);
        ctx.restore();

        // Moving friction block
        D.roundRect(ctx, blkX, blkY, blkW, blkH, 6, '#fbbf24', '#fef3c7', 2);
        const dir = Math.cos(s.t * 10) >= 0 ? 1 : -1;
        D.arrow(ctx, blkX + blkW * 0.5, blkY + blkH * 0.5, blkX + blkW * 0.5 + dir * 56, blkY + blkH * 0.5, '#38bdf8', 2.5, 'F');
        D.arrow(ctx, blkX + blkW * 0.5, blkY - 34, blkX + blkW * 0.5, blkY - 4, '#94a3b8', 2.2, 'N');

        // Glowing friction sparks
        for (const sp of s.sparks) {
          const sx = w * 0.5 + sp.x;
          const sy = baseY + sp.y;
          const alpha = D.clamp(sp.life / sp.maxLife, 0, 1);
          D.circle(ctx, sx, sy, 2.5 + alpha * 2, `rgba(253,224,71,${alpha})`, `rgba(249,115,22,${alpha})`, 1);
        }

        D.text(ctx, `Трение: температура выросла до ${s.workT.toFixed(1)} °C`, w * 0.5, baseY + 90, {
          align: 'center',
          color: '#f87171',
          font: 'bold 14px sans-serif'
        });
      }
    },
    telemetry(s, p) {
      return [
        { label: 'Вид процесса', value: p.mode || 'conduction' },
        { label: 'Мощность нагрева', value: `${p.heatPower ?? 60} Вт` },
        { label: 'λ материала', value: `${p.materialK ?? 400} Вт/(м·К)` },
        { label: 'ΔU', value: p.mode === 'work' ? `${(s.workT ?? 20).toFixed(1)} °C (+)` : 'Положительная (+)' }
      ];
    }
  };

  // 24. calorimetry: Q = c m dT, thermal balance mixing
  R.calorimetry = {
    init(s) { s.tEq = 20; },
    update() {},
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const m1 = p.m1 ?? 2, t1 = p.t1 ?? 80, c1 = Number(p.c1 ?? 4200);
      const m2 = p.m2 ?? 3, t2 = p.t2 ?? 20, c2 = 4200;
      const denom = Math.max(1e-6, c1 * m1 + c2 * m2);
      const tEq = (c1 * m1 * t1 + c2 * m2 * t2) / denom;
      s.tEq = tEq;

      const b1x = w * 0.04, bw = Math.min(118, w * 0.205);
      const b2x = b1x + bw + 14;
      const arrX1 = b2x + bw + 10, arrX2 = arrX1 + 32;
      const calX = arrX2 + 12, calW = Math.max(135, w - calX - 18);
      const by = 100, bh = Math.min(175, h - 150);

      // Beaker 1 (hot)
      D.roundRect(ctx, b1x, by, bw, bh, 8, 'rgba(15,23,42,0.85)', '#f87171', 2);
      const f1 = D.clamp(m1 / 5, 0.22, 0.88) * (bh - 10);
      ctx.fillStyle = 'rgba(239,68,68,0.34)';
      ctx.fillRect(b1x + 3, by + bh - f1 - 3, bw - 6, f1);
      D.text(ctx, `Тело 1: ${m1} кг`, b1x + bw / 2, by + bh * 0.42, { align: 'center', color: '#fff', font: 'bold 12px sans-serif' });
      D.text(ctx, `${t1} °C`, b1x + bw / 2, by + bh * 0.62, { align: 'center', color: '#fca5a5', font: 'bold 14px sans-serif' });

      // Beaker 2 (cold)
      D.roundRect(ctx, b2x, by, bw, bh, 8, 'rgba(15,23,42,0.85)', '#38bdf8', 2);
      const f2 = D.clamp(m2 / 6, 0.22, 0.88) * (bh - 10);
      ctx.fillStyle = 'rgba(56,189,248,0.32)';
      ctx.fillRect(b2x + 3, by + bh - f2 - 3, bw - 6, f2);
      D.text(ctx, `Вода 2: ${m2} кг`, b2x + bw / 2, by + bh * 0.42, { align: 'center', color: '#fff', font: 'bold 12px sans-serif' });
      D.text(ctx, `${t2} °C`, b2x + bw / 2, by + bh * 0.62, { align: 'center', color: '#7dd3fc', font: 'bold 14px sans-serif' });

      D.arrow(ctx, arrX1, by + bh * 0.5, arrX2, by + bh * 0.5, '#fbbf24', 3, '=');

      // Calorimeter mixture
      const calY = by - 14, calH = bh + 22;
      D.roundRect(ctx, calX, calY, calW, calH, 10, 'rgba(15,23,42,0.88)', '#34d399', 2.5);
      const fMix = D.clamp((m1 + m2) / 11, 0.28, 0.88) * (calH - 12);
      ctx.fillStyle = 'rgba(52,211,153,0.24)';
      ctx.fillRect(calX + 4, calY + calH - fMix - 4, calW - 8, fMix);

      D.text(ctx, 'Калориметр', calX + calW / 2, calY + 28, { align: 'center', color: '#34d399', font: 'bold 13px sans-serif' });
      D.text(ctx, `t_равн = ${tEq.toFixed(1)} °C`, calX + calW / 2, calY + calH * 0.52, { align: 'center', color: '#fbbf24', font: 'bold 15px sans-serif' });
      const Q = c1 * m1 * Math.abs(t1 - tEq);
      D.text(ctx, `Q = ${(Q / 1000).toFixed(1)} кДж`, calX + calW / 2, calY + calH * 0.72, { align: 'center', color: '#e2e8f0', font: 'bold 13px sans-serif' });
    },
    telemetry(s, p) {
      const m1 = p.m1 ?? 2, t1 = p.t1 ?? 80, c1 = Number(p.c1 ?? 4200);
      const m2 = p.m2 ?? 3, t2 = p.t2 ?? 20, c2 = 4200;
      const tEq = (c1 * m1 * t1 + c2 * m2 * t2) / Math.max(1e-6, c1 * m1 + c2 * m2);
      const Q = c1 * m1 * Math.abs(t1 - tEq);
      return [
        { label: 't_равн', value: `${tEq.toFixed(1)} °C` },
        { label: 'Теплота Q', value: `${(Q / 1000).toFixed(1)} кДж` },
        { label: 'c₁', value: `${c1} Дж/(кг·°C)` },
        { label: 'Баланс', value: 'Q₁ + Q₂ = 0' }
      ];
    }
  };

  // 25. phase_changes: ice -> water -> steam heating curve T(Q) + live molecular state chamber
  R.phase_changes = {
    init(s) {
      s.Q = 0;
      s.T = -20;
      s.phase = 'Нагревание льда';
      // 20 particles arranged 5x4 for crystal lattice, plus free velocities for liquid/gas
      s.molParticles = Array.from({ length: 20 }, (_, i) => {
        const ang = Math.random() * Math.PI * 2;
        return {
          col: i % 5,
          row: Math.floor(i / 5),
          x: 0.15 + (i % 5) * 0.175,
          y: 0.45 + Math.floor(i / 5) * 0.12,
          vx: Math.cos(ang) * (0.4 + Math.random() * 0.5),
          vy: Math.sin(ang) * (0.4 + Math.random() * 0.5)
        };
      });
      s.bubbles = Array.from({ length: 10 }, (_, i) => ({
        x: 0.12 + (i / 10) * 0.76,
        y: 0.5 + Math.random() * 0.42,
        r: 2.5 + (i % 3) * 1.2,
        vy: 0.25 + (i % 4) * 0.12
      }));
    },
    update(s, dt, p) {
      const power = p.power ?? 50;
      s.Q = (s.Q + power * dt * 1.4) % 3200;

      const m = Math.max(0.2, p.mass ?? 1);
      const q1 = 42 * m, q2 = q1 + 330 * m, q3 = q2 + 420 * m, q4 = q3 + 2260 * m;
      const maxQ = q4 + 150 * m;
      const qCur = (s.Q / 3200) * maxQ;

      let stage = 0, frac = 0;
      if (qCur < q1) { stage = 0; frac = qCur / Math.max(1, q1); }
      else if (qCur < q2) { stage = 1; frac = (qCur - q1) / Math.max(1, q2 - q1); }
      else if (qCur < q3) { stage = 2; frac = (qCur - q2) / Math.max(1, q3 - q2); }
      else if (qCur < q4) { stage = 3; frac = (qCur - q3) / Math.max(1, q4 - q3); }
      else { stage = 4; frac = (qCur - q4) / Math.max(1, maxQ - q4); }

      const totalMols = s.molParticles.length;
      const solidRows = stage === 0 ? 4 : (stage === 1 ? Math.ceil((1 - frac) * 4) : 0);

      for (let i = 0; i < totalMols; i++) {
        const pt = s.molParticles[i];
        const isSolid = pt.row < solidRows && (stage === 0 || (stage === 1 && i < Math.round((1 - frac) * totalMols)));
        if (isSolid) {
          const lx = 0.22 + pt.col * 0.14;
          const ly = 0.56 + pt.row * 0.095;
          pt.x += (lx - pt.x) * Math.min(1, dt * 8);
          pt.y += (ly - pt.y) * Math.min(1, dt * 8);
        } else if (stage <= 2 || (stage === 3 && i >= Math.round(frac * totalMols))) {
          // Liquid region at bottom of chamber
          const sp = stage === 1 ? 0.35 : 0.45 + (stage === 2 ? frac * 0.55 : 0.65);
          pt.x += pt.vx * sp * dt;
          pt.y += pt.vy * sp * dt;
          const minY = stage === 3 ? 0.52 + frac * 0.25 : 0.50;
          if (pt.x < 0.08) { pt.x = 0.08; pt.vx = Math.abs(pt.vx); }
          if (pt.x > 0.92) { pt.x = 0.92; pt.vx = -Math.abs(pt.vx); }
          if (pt.y < minY) { pt.y = minY; pt.vy = Math.abs(pt.vy); }
          if (pt.y > 0.94) { pt.y = 0.94; pt.vy = -Math.abs(pt.vy); }
        } else {
          // Vapor / steam across entire chamber
          const sp = 1.2 + (stage === 4 ? frac * 0.7 : 0.2);
          pt.x += pt.vx * sp * dt;
          pt.y += pt.vy * sp * dt;
          if (pt.x < 0.08) { pt.x = 0.08; pt.vx = Math.abs(pt.vx); }
          if (pt.x > 0.92) { pt.x = 0.92; pt.vx = -Math.abs(pt.vx); }
          if (pt.y < 0.08) { pt.y = 0.08; pt.vy = Math.abs(pt.vy); }
          if (pt.y > 0.94) { pt.y = 0.94; pt.vy = -Math.abs(pt.vy); }
        }
      }

      if (stage === 3) {
        const liqTop = 0.50 + frac * 0.26;
        for (const b of s.bubbles) {
          b.y -= b.vy * dt;
          if (b.y < liqTop) b.y = 0.92;
        }
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const m = Math.max(0.2, p.mass ?? 1);
      const Q = s.Q;
      const q1 = 42 * m, q2 = q1 + 330 * m, q3 = q2 + 420 * m, q4 = q3 + 2260 * m;
      const maxQ = q4 + 150 * m;
      const qCur = (Q / 3200) * maxQ;

      let T = -20, phase = 'Нагревание льда', stage = 0, frac = 0;
      if (qCur < q1) {
        T = -20 + (qCur / Math.max(1, q1)) * 20;
        phase = 'Нагревание льда';
        stage = 0; frac = qCur / Math.max(1, q1);
      } else if (qCur < q2) {
        T = 0; phase = 'Плавление (0 °C)';
        stage = 1; frac = (qCur - q1) / Math.max(1, q2 - q1);
      } else if (qCur < q3) {
        T = ((qCur - q2) / Math.max(1, q3 - q2)) * 100;
        phase = 'Нагревание воды';
        stage = 2; frac = (qCur - q2) / Math.max(1, q3 - q2);
      } else if (qCur < q4) {
        T = 100; phase = 'Кипение (100 °C)';
        stage = 3; frac = (qCur - q3) / Math.max(1, q4 - q3);
      } else {
        T = 100 + ((qCur - q4) / Math.max(1, maxQ - q4)) * 30;
        phase = 'Перегретый пар';
        stage = 4; frac = (qCur - q4) / Math.max(1, maxQ - q4);
      }
      s.T = T; s.phase = phase;

      // Left: T(Q) heating curve
      const gx = 16, gy = 38, gw = Math.max(220, w * 0.56), gh = Math.max(200, h - 66);
      D.roundRect(ctx, gx, gy, gw, gh, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);

      const padL = 42, padR = 16, padT = 36, padB = 28;
      const ax0 = gx + padL, ay0 = gy + gh - padB;
      const pw = Math.max(80, gw - padL - padR), ph = Math.max(80, gh - padT - padB);
      const mapX = qv => ax0 + (qv / maxQ) * pw;
      const mapY = tv => ay0 - ((tv + 30) / 170) * ph;

      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ax0, gy + padT);
      ctx.lineTo(ax0, ay0);
      ctx.lineTo(ax0 + pw, ay0);
      ctx.stroke();

      // 0°C and 100°C dashed lines
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(56,189,248,0.28)';
      ctx.beginPath();
      ctx.moveTo(ax0, mapY(0)); ctx.lineTo(ax0 + pw, mapY(0));
      ctx.moveTo(ax0, mapY(100)); ctx.lineTo(ax0 + pw, mapY(100));
      ctx.stroke();
      ctx.restore();

      D.text(ctx, '0°', ax0 - 6, mapY(0) + 4, { align: 'right', color: '#7dd3fc', font: '10px sans-serif' });
      D.text(ctx, '100°', ax0 - 6, mapY(100) + 4, { align: 'right', color: '#fbbf24', font: '10px sans-serif' });
      D.text(ctx, 'T, °C', gx + 10, gy + 24, { color: '#94a3b8', font: 'bold 11px sans-serif' });
      D.text(ctx, 'Q', ax0 + pw - 4, ay0 + 16, { color: '#94a3b8', font: 'bold 11px sans-serif' });

      const pts = [[0, -20], [q1, 0], [q2, 0], [q3, 100], [q4, 100], [maxQ, 130]];
      const segColors = ['#7dd3fc', '#38bdf8', '#60a5fa', '#fbbf24', '#f87171'];
      for (let i = 0; i < pts.length - 1; i++) {
        ctx.save();
        ctx.strokeStyle = segColors[i];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(mapX(pts[i][0]), mapY(pts[i][1]));
        ctx.lineTo(mapX(pts[i + 1][0]), mapY(pts[i + 1][1]));
        ctx.stroke();
        ctx.restore();
      }

      const cx = mapX(qCur), cy = mapY(T);
      D.circle(ctx, cx, cy, 7.5, '#fbbf24', '#fff', 2);
      D.text(ctx, `Этап: ${phase} | T = ${T.toFixed(1)} °C`, gx + 48, gy + 22, {
        color: '#fbbf24',
        font: w < 640 ? 'bold 11px sans-serif' : 'bold 13px sans-serif'
      });

      // Right: Live Molecular State Chamber
      const mx = gx + gw + 14, my = gy, mw = Math.max(150, w - mx - 16), mh = gh;
      D.roundRect(ctx, mx, my, mw, mh, 10, 'rgba(15,23,42,0.9)', '#475569', 1.8);
      D.text(ctx, 'Молекулярное состояние', mx + mw / 2, my + 22, {
        align: 'center',
        color: '#e2e8f0',
        font: w < 640 ? 'bold 11px sans-serif' : 'bold 12px sans-serif'
      });

      const chX = mx + 14, chY = my + 34, chW = mw - 28, chH = mh - 62;
      D.roundRect(ctx, chX, chY, chW, chH, 8, 'rgba(9,14,26,0.9)', '#334155', 1.5);

      // Liquid background level when liquid present
      if (stage >= 1 && stage <= 3) {
        const liqFrac = stage === 1 ? frac * 0.48 : (stage === 2 ? 0.50 : 0.50 * (1 - frac));
        const liqH = chH * liqFrac;
        if (liqH > 2) {
          ctx.fillStyle = stage === 3 ? 'rgba(56,189,248,0.24)' : 'rgba(56,189,248,0.18)';
          ctx.fillRect(chX + 2, chY + chH - liqH - 2, chW - 4, liqH);
        }
      }

      // Draw crystal lattice bonds if ice still remains
      const totalMols = s.molParticles.length;
      const solidCount = stage === 0 ? totalMols : (stage === 1 ? Math.round((1 - frac) * totalMols) : 0);
      if (solidCount > 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(125,211,252,0.35)';
        ctx.lineWidth = 1.2;
        for (let i = 0; i < solidCount; i++) {
          for (let j = i + 1; j < solidCount; j++) {
            const a = s.molParticles[i], b = s.molParticles[j];
            if (Math.abs(a.col - b.col) + Math.abs(a.row - b.row) === 1) {
              ctx.beginPath();
              ctx.moveTo(chX + a.x * chW, chY + a.y * chH);
              ctx.lineTo(chX + b.x * chW, chY + b.y * chH);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      // Draw boiling bubbles inside liquid
      if (stage === 3) {
        for (const b of s.bubbles) {
          D.circle(ctx, chX + b.x * chW, chY + b.y * chH, b.r, 'rgba(226,232,240,0.25)', '#bae6fd', 1.2);
        }
      }

      // Draw molecules
      const vibAmp = stage === 0 ? 1 + frac * 1.6 : 1.5;
      for (let i = 0; i < totalMols; i++) {
        const pt = s.molParticles[i];
        const isSolid = i < solidCount;
        const jx = isSolid ? Math.sin(s.t * 22 + i * 1.9) * vibAmp : 0;
        const jy = isSolid ? Math.cos(s.t * 25 + i * 2.3) * vibAmp : 0;
        const px = chX + pt.x * chW + jx;
        const py = chY + pt.y * chH + jy;
        let col = '#7dd3fc';
        if (!isSolid) {
          if (stage >= 4 || (stage === 3 && i < Math.round(frac * totalMols))) col = '#fbbf24';
          else col = '#38bdf8';
        }
        D.circle(ctx, px, py, isSolid ? 5.2 : 4.5, col, '#e0f2fe', 1);
      }

      // Heater bar at bottom of molecular chamber
      const pwrFrac = D.clamp((p.power ?? 50) / 140, 0.2, 1);
      D.roundRect(ctx, chX + 10, chY + chH + 6, chW - 20, 10, 4, `rgba(239,68,68,${0.35 + pwrFrac * 0.55})`, '#fca5a5', 1);
    },
    telemetry(s, p) {
      return [
        { label: 'Температура', value: `${(s.T ?? 0).toFixed(1)} °C` },
        { label: 'Фаза', value: s.phase || 'Лёд' },
        { label: 'Масса m', value: `${p.mass ?? 1} кг` },
        { label: 'λ / L воды', value: '330 / 2260 кДж/кг' }
      ];
    }
  };

  // 26. vapor_humidity: saturated/unsaturated vapor, dew point, visual dry & wet psychrometer
  R.vapor_humidity = {
    init(s) {
      s.drops = Array.from({ length: 30 }, () => ({
        x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5), vy: (Math.random() - 0.5)
      }));
    },
    update(s, dt) {
      for (const d of s.drops) {
        d.x = (d.x + d.vx * dt * 0.42 + 1) % 1;
        d.y = (d.y + d.vy * dt * 0.42 + 1) % 1;
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const T = p.tempC ?? 22;
      const rho = p.absHum ?? 12; // g/m^3
      const rhoSat = Math.max(0.5, 4.8 * Math.exp(0.062 * T));
      const phi = D.clamp((rho / rhoSat) * 100, 0, 100);
      const dewT = Math.log(Math.max(1, rho) / 4.8) / 0.062;

      // Left Vapor Chamber (responsive)
      const cx = 16, cy = 52;
      const cw = Math.max(195, w * 0.48 - 16);
      const ch = Math.min(265, h - 82);
      D.roundRect(ctx, cx, cy, cw, ch, 12, 'rgba(15,23,42,0.9)', '#38bdf8', 2);
      ctx.fillStyle = 'rgba(56,189,248,0.35)';
      ctx.fillRect(cx + 4, cy + ch - 44, cw - 8, 40);

      const visibleCount = Math.round((phi / 100) * s.drops.length);
      for (let i = 0; i < visibleCount; i++) {
        const d = s.drops[i];
        D.circle(ctx, cx + 16 + d.x * (cw - 32), cy + 16 + d.y * (ch - 72), 4.6, '#7dd3fc', null, 0);
      }

      // Dew droplets on inner chamber wall when saturated
      if (phi >= 98) {
        for (let i = 0; i < 6; i++) {
          D.circle(ctx, cx + 8, cy + 28 + i * ((ch - 90) / 5), 3.2, '#bae6fd', '#38bdf8', 1);
          D.circle(ctx, cx + cw - 8, cy + 36 + i * ((ch - 90) / 5), 3.2, '#bae6fd', '#38bdf8', 1);
        }
      }

      D.text(ctx, phi >= 99 ? 'НАСЫЩЕННЫЙ ПАР (роса!)' : 'Ненасыщенный пар', cx + cw / 2, cy - 14, {
        align: 'center',
        color: phi >= 99 ? '#34d399' : '#38bdf8',
        font: w < 640 ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
      });

      // Right Psychrometer Box (never clips at w=584)
      const px = w * 0.53;
      const pw = w - px - 16;
      const py = cy, ph = ch;
      const dryT = T;
      const wetT = Math.max(0, T - (100 - phi) * 0.11);

      D.roundRect(ctx, px, py, pw, ph, 12, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, 'Психрометр', px + 14, py + 26, { color: '#e2e8f0', font: 'bold 14px sans-serif' });

      // Visual Dry & Wet Mercury Thermometers
      const tubeTop = py + 44;
      const tubeH = Math.max(95, ph - 102);
      const dryX = px + 26;
      const wetX = px + 70;

      const drawThermometer = (tx, tempVal, col, lbl, hasWick) => {
        // Glass tube
        D.roundRect(ctx, tx - 5, tubeTop, 10, tubeH, 5, '#1e293b', '#64748b', 1.2);
        // Scale ticks
        ctx.save();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1;
        for (let k = 0; k <= 4; k++) {
          const ty = tubeTop + 8 + (k / 4) * (tubeH - 18);
          ctx.beginPath();
          ctx.moveTo(tx + 6, ty);
          ctx.lineTo(tx + 10, ty);
          ctx.stroke();
        }
        ctx.restore();

        // Mercury column
        const frac = D.clamp(tempVal / 45, 0.05, 1);
        const colH = frac * (tubeH - 12);
        D.roundRect(ctx, tx - 2.5, tubeTop + tubeH - colH - 2, 5, colH + 4, 2.5, col, null, 0);

        // Bulb
        const bulbY = tubeTop + tubeH + 6;
        D.circle(ctx, tx, bulbY, 8.5, col, '#cbd5e1', 1.5);

        // Wet wick cloth + water cup on wet thermometer
        if (hasWick) {
          D.roundRect(ctx, tx - 12, bulbY + 12, 24, 14, 3, 'rgba(56,189,248,0.35)', '#38bdf8', 1.2);
          D.roundRect(ctx, tx - 6, bulbY - 8, 12, 22, 4, 'rgba(14,165,233,0.55)', '#7dd3fc', 1.2);
        }
        D.text(ctx, lbl, tx, bulbY + 38, { align: 'center', color: col, font: 'bold 10px sans-serif' });
      };

      drawThermometer(dryX, dryT, '#f87171', 'Сухой', false);
      drawThermometer(wetX, wetT, '#38bdf8', 'Влажн.', true);

      // Readings column on right side of psychrometer card
      const tx = px + 104;
      const compact = pw < 275;
      const valFont = compact ? 'bold 12px sans-serif' : 'bold 13px sans-serif';
      D.text(ctx, `t_сух = ${dryT.toFixed(1)} °C`, tx, py + 64, { color: '#f87171', font: valFont });
      D.text(ctx, `t_влаж = ${wetT.toFixed(1)} °C`, tx, py + 90, { color: '#38bdf8', font: valFont });
      D.text(ctx, `Δt = ${(dryT - wetT).toFixed(1)} °C`, tx, py + 116, { color: '#cbd5e1', font: compact ? '11px sans-serif' : '12px sans-serif' });

      D.text(ctx, `φ = ${phi.toFixed(1)} %`, tx, py + 150, { color: '#34d399', font: compact ? 'bold 14px sans-serif' : 'bold 15px sans-serif' });
      const barW = Math.max(60, px + pw - tx - 14);
      D.roundRect(ctx, tx, py + 160, barW, 9, 4, '#1e293b', '#475569', 1);
      D.roundRect(ctx, tx + 1, py + 161, Math.max(2, (barW - 2) * (phi / 100)), 7, 3, '#34d399', null, 0);

      D.text(ctx, 'Точка росы:', tx, py + 194, { color: '#94a3b8', font: '11px sans-serif' });
      D.text(ctx, `t_р = ${dewT.toFixed(1)} °C`, tx, py + 212, { color: '#fbbf24', font: valFont });
    },
    telemetry(s, p) {
      const T = p.tempC ?? 22, rho = p.absHum ?? 12;
      const rhoSat = Math.max(0.5, 4.8 * Math.exp(0.062 * T));
      const phi = D.clamp((rho / rhoSat) * 100, 0, 100);
      return [
        { label: 'Влажность φ', value: `${phi.toFixed(1)} %` },
        { label: 'Плотность ρ', value: `${rho.toFixed(1)} г/м³` },
        { label: 'Насыщ. ρ_н', value: `${rhoSat.toFixed(1)} г/м³` },
        { label: 'Точка росы', value: `${(Math.log(Math.max(1, rho) / 4.8) / 0.062).toFixed(1)} °C` }
      ];
    }
  };

  // 27. ideal_gas_laws: piston-cylinder with live molecules + accurate p-V diagram
  R.ideal_gas_laws = {
    init(s) {
      s.phase = 0;
      s.mols = Array.from({ length: 26 }, () => {
        const ang = Math.random() * Math.PI * 2;
        const sp = 0.65 + Math.random() * 0.7;
        return {
          x: 0.1 + Math.random() * 0.8,
          y: 0.1 + Math.random() * 0.8,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp
        };
      });
    },
    update(s, dt, p) {
      s.phase = (s.phase + dt * 0.9) % (Math.PI * 2);
      const T = Math.max(50, p.tempK ?? 300);
      const V = D.clamp(p.volume ?? 2, 0.8, 3.8);
      const speedScale = Math.sqrt(T / 300) * 0.75;
      const vAspect = 2.0 / V;
      for (const m of s.mols) {
        m.x += m.vx * speedScale * dt;
        m.y += m.vy * speedScale * vAspect * dt;
        if (m.x < 0.05) { m.x = 0.05; m.vx = Math.abs(m.vx); }
        if (m.x > 0.95) { m.x = 0.95; m.vx = -Math.abs(m.vx); }
        if (m.y < 0.05) { m.y = 0.05; m.vy = Math.abs(m.vy); }
        if (m.y > 0.95) { m.y = 0.95; m.vy = -Math.abs(m.vy); }
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const proc = p.process || 'isothermal';
      const V = Math.max(0.4, p.volume ?? 2); // liters (0.8..3.8)
      const T = Math.max(50, p.tempK ?? 300);
      // Display pressure scale matching telemetry (n=0.1 mol): P_kPa = (0.1 * 8.314 * T) / V
      const calcP = (vol, temp) => (0.8314 * temp) / Math.max(0.4, vol);
      const P = calcP(V, T);

      // Left: Piston cylinder + heater/cooler
      const cx = 28, cy = 48;
      const cw = Math.min(168, w * 0.28);
      const ch = Math.min(240, h - 108);

      // Adiabatic insulation jacket
      if (proc === 'adiabatic') {
        D.roundRect(ctx, cx - 7, cy - 4, cw + 14, ch + 8, 10, 'rgba(251,191,36,0.12)', '#fbbf24', 1.5);
      }
      D.roundRect(ctx, cx, cy, cw, ch, 8, 'rgba(15,23,42,0.92)', '#94a3b8', 2);

      const gasH = D.clamp((V / 4.0) * (ch - 30), 28, ch - 26);
      const pisY = cy + ch - gasH;
      const molCol = tempColor(T, 200, 600);
      ctx.fillStyle = proc === 'adiabatic' ? 'rgba(251,191,36,0.13)' : 'rgba(56,189,248,0.14)';
      ctx.fillRect(cx + 3, pisY, cw - 6, cy + ch - pisY - 3);

      // Live bouncing gas molecules inside chamber
      for (const m of s.mols) {
        const mx = cx + 8 + m.x * (cw - 16);
        const my = pisY + 6 + m.y * Math.max(10, gasH - 12);
        D.circle(ctx, mx, my, 3.6, molCol, null, 0);
      }

      // Piston head & rod
      D.roundRect(ctx, cx + 4, pisY - 14, cw - 8, 14, 3, '#cbd5e1', '#475569', 1.5);
      D.roundRect(ctx, cx + cw * 0.5 - 6, cy - 16, 12, Math.max(16, pisY - cy + 2), 2, '#94a3b8', '#475569', 1);

      // Heater / Cooler / Insulation badge beneath cylinder
      const hx = cx + cw * 0.5, hy = cy + ch + 26;
      if (proc === 'adiabatic') {
        D.roundRect(ctx, cx + 6, hy - 14, cw - 12, 26, 6, 'rgba(251,191,36,0.18)', '#fbbf24', 1.2);
        D.text(ctx, 'Теплоизоляция (Q = 0)', hx, hy + 3, { align: 'center', color: '#fbbf24', font: 'bold 11px sans-serif' });
      } else if (T > 330) {
        D.roundRect(ctx, cx + 10, hy - 14, cw - 20, 26, 6, 'rgba(239,68,68,0.22)', '#f87171', 1.2);
        D.text(ctx, 'Нагрев (Q > 0)', hx, hy + 3, { align: 'center', color: '#f87171', font: 'bold 11px sans-serif' });
      } else if (T < 270) {
        D.roundRect(ctx, cx + 10, hy - 14, cw - 20, 26, 6, 'rgba(56,189,248,0.22)', '#38bdf8', 1.2);
        D.text(ctx, 'Охлаждение (Q < 0)', hx, hy + 3, { align: 'center', color: '#38bdf8', font: 'bold 11px sans-serif' });
      } else {
        D.roundRect(ctx, cx + 10, hy - 14, cw - 20, 26, 6, 'rgba(52,211,153,0.16)', '#34d399', 1.2);
        D.text(ctx, 'Термостат', hx, hy + 3, { align: 'center', color: '#34d399', font: 'bold 11px sans-serif' });
      }

      // Right: Accurate p-V diagram
      const gx = cx + cw + 22, gy = 38;
      const gw = Math.max(200, w - gx - 16), gh = Math.max(200, h - 66);
      D.roundRect(ctx, gx, gy, gw, gh, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);

      const procTitles = {
        isothermal: 'Изотермический (T = const)',
        isobaric: 'Изобарный (p = const)',
        isochoric: 'Изохорный (V = const)',
        adiabatic: 'Адиабатный (Q = 0)'
      };
      D.text(ctx, `p(V) — ${procTitles[proc] || proc}`, gx + 14, gy + 24, {
        color: '#e2e8f0',
        font: w < 640 ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
      });

      const padL = 44, padR = 18, padT = 40, padB = 34;
      const ax0 = gx + padL, ay0 = gy + gh - padB;
      const pw = Math.max(80, gw - padL - padR), ph = Math.max(80, gh - padT - padB);
      const vMin = 0.5, vMax = 4.1, pMax = 650;
      const mapX = vv => ax0 + ((vv - vMin) / (vMax - vMin)) * pw;
      const mapY = pp => ay0 - D.clamp(pp / pMax, 0, 1.05) * ph;

      // Axes
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ax0, gy + padT);
      ctx.lineTo(ax0, ay0);
      ctx.lineTo(ax0 + pw, ay0);
      ctx.stroke();
      ctx.restore();
      D.text(ctx, 'p, кПа', gx + 6, gy + padT + 6, { color: '#94a3b8', font: '10px sans-serif' });
      D.text(ctx, 'V, л', ax0 + pw - 22, ay0 + 20, { color: '#94a3b8', font: '10px sans-serif' });

      // Clip plot region so curves never overflow
      ctx.save();
      ctx.beginPath();
      ctx.rect(ax0, gy + padT - 4, pw, ph + 6);
      ctx.clip();

      const drawCurve = (fnP, color, width = 2.8, dashed = false, shade = false) => {
        ctx.save();
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        const vStart = 0.7, vEnd = 3.9;
        for (let i = 0; i <= 60; i++) {
          const vv = vStart + (i / 60) * (vEnd - vStart);
          const px = mapX(vv), py = mapY(fnP(vv));
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        if (shade && V > 0.8) {
          ctx.setLineDash([]);
          ctx.fillStyle = color === '#fbbf24' ? 'rgba(251,191,36,0.16)' : 'rgba(56,189,248,0.16)';
          ctx.beginPath();
          ctx.moveTo(mapX(0.8), ay0);
          for (let i = 0; i <= 40; i++) {
            const vv = 0.8 + (i / 40) * (V - 0.8);
            ctx.lineTo(mapX(vv), mapY(fnP(vv)));
          }
          ctx.lineTo(mapX(V), ay0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };

      if (proc === 'isochoric') {
        // Vertical line at V
        const vx = mapX(V);
        ctx.save();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(vx, mapY(25));
        ctx.lineTo(vx, mapY(pMax * 0.95));
        ctx.stroke();
        ctx.restore();
        D.text(ctx, 'A = 0 (ΔV = 0)', Math.min(ax0 + pw - 95, vx + 10), gy + padT + 18, { color: '#34d399', font: 'bold 11px sans-serif' });
      } else if (proc === 'isobaric') {
        // Horizontal line at actual P
        drawCurve(() => P, '#38bdf8', 3, false, true);
        D.text(ctx, `A = p·ΔV`, mapX((0.8 + V) * 0.5), Math.min(ay0 - 12, mapY(P) + 22), {
          align: 'center', color: '#38bdf8', font: 'bold 11px sans-serif'
        });
      } else if (proc === 'adiabatic') {
        // Dashed reference isotherm + steeper adiabat p ~ V^(-5/3)
        drawCurve(vv => calcP(vv, T), 'rgba(148,163,184,0.45)', 1.8, true, false);
        drawCurve(vv => P * Math.pow(V / vv, 5 / 3), '#fbbf24', 3, false, true);
        D.text(ctx, 'Адиабата (γ=5/3)', ax0 + pw - 10, gy + padT + 16, { align: 'right', color: '#fbbf24', font: 'bold 11px sans-serif' });
        D.text(ctx, 'Изотерма', ax0 + pw - 10, gy + padT + 32, { align: 'right', color: '#94a3b8', font: '10px sans-serif' });
      } else {
        // Isothermal hyperbola p ~ 1/V
        drawCurve(vv => calcP(vv, T), '#38bdf8', 3, false, true);
      }
      ctx.restore();

      // Current state marker (p, V)
      const curX = mapX(V);
      const curY = D.clamp(mapY(P), gy + padT, ay0);
      D.circle(ctx, curX, curY, 7, '#fbbf24', '#fff', 2);
      D.text(ctx, `(${V.toFixed(1)} л, ${P.toFixed(0)} кПа)`, D.clamp(curX + 10, ax0 + 4, ax0 + pw - 105), Math.max(gy + padT + 14, curY - 10), {
        color: '#fbbf24',
        font: 'bold 11px sans-serif'
      });
    },
    telemetry(s, p) {
      const V = Math.max(0.4, p.volume ?? 2);
      const T = Math.max(50, p.tempK ?? 300);
      const P = (8.314 * T) / V;
      const U = 1.5 * 8.314 * T;
      return [
        { label: 'Давление p', value: `${(P / 10).toFixed(1)} кПа` },
        { label: 'Объём V', value: `${V.toFixed(2)} л` },
        { label: 'Температура T', value: `${T} K` },
        { label: 'Внутр. энергия U', value: `${U.toFixed(0)} Дж` }
      ];
    }
  };

  // 28. surface_tension: capillary rise/fall h = 2 sigma cos(theta) / (rho g r)
  R.surface_tension = {
    init() {},
    update() {},
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const sigma = p.sigma ?? 0.073;
      const radMm = Math.max(0.2, p.radius ?? 0.8);
      const wetting = p.wetting !== false;
      const cosA = wetting ? 0.95 : -0.7;
      const rho = wetting ? 1000 : 13600;
      const riseM = (2 * sigma * cosA) / (rho * PC.g * (radMm * 1e-3));
      const risePx = D.clamp(riseM * 2800, -45, 145);

      const dishW = Math.min(250, w * 0.45);
      const dishX = Math.max(28, w * 0.06);
      const baseLiqY = h * 0.68;
      ctx.fillStyle = wetting ? 'rgba(56,189,248,0.35)' : 'rgba(148,163,184,0.45)';
      ctx.fillRect(dishX, baseLiqY, dishW, 74);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(dishX, baseLiqY - 18, dishW, 92);

      const tubeW = 14 + radMm * 16;
      const cx = dishX + dishW * 0.5;
      const tx = cx - tubeW / 2;
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.fillRect(tx, 58, tubeW, baseLiqY - 18);
      ctx.fillStyle = wetting ? 'rgba(56,189,248,0.65)' : 'rgba(148,163,184,0.75)';
      const colTop = baseLiqY - risePx;
      ctx.fillRect(tx + 2, colTop, tubeW - 4, baseLiqY + 18 - colTop);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx, 58, tubeW, baseLiqY - 18);

      D.text(ctx, wetting ? 'Смачивание (подъём)' : 'Несмачивание (опускание)', cx, 40, { align: 'center', color: '#38bdf8', font: 'bold 13px sans-serif' });
      D.text(ctx, `h = ${(riseM * 1000).toFixed(1)} мм`, cx + tubeW * 0.65 + 6, colTop + 4, { color: '#fbbf24', font: 'bold 12px sans-serif' });

      // Right info panel with magnified meniscus
      const px = Math.max(dishX + dishW + 20, w * 0.55);
      const pw = w - px - 16;
      D.roundRect(ctx, px, 52, pw, Math.min(240, h - 82), 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, 'Мениск в капилляре', px + pw / 2, 78, { align: 'center', color: '#e2e8f0', font: 'bold 13px sans-serif' });

      const mx = px + pw / 2, mw = Math.min(90, pw * 0.5), my = 145;
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx - mw / 2, 95); ctx.lineTo(mx - mw / 2, 195);
      ctx.moveTo(mx + mw / 2, 95); ctx.lineTo(mx + mw / 2, 195);
      ctx.stroke();
      ctx.fillStyle = wetting ? 'rgba(56,189,248,0.45)' : 'rgba(148,163,184,0.55)';
      ctx.beginPath();
      ctx.moveTo(mx - mw / 2 + 2, 195);
      ctx.lineTo(mx - mw / 2 + 2, my - (wetting ? 12 : -12));
      ctx.quadraticCurveTo(mx, my + (wetting ? 18 : -18), mx + mw / 2 - 2, my - (wetting ? 12 : -12));
      ctx.lineTo(mx + mw / 2 - 2, 195);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      D.text(ctx, `σ = ${sigma.toFixed(3)} Н/м`, px + pw / 2, 224, { align: 'center', color: '#34d399', font: 'bold 12px sans-serif' });
      D.text(ctx, `r = ${radMm.toFixed(2)} мм`, px + pw / 2, 246, { align: 'center', color: '#cbd5e1', font: '12px sans-serif' });
    },
    telemetry(s, p) {
      const sigma = p.sigma ?? 0.073;
      const radMm = Math.max(0.2, p.radius ?? 0.8);
      const wetting = p.wetting !== false;
      const cosA = wetting ? 0.95 : -0.7;
      const rho = wetting ? 1000 : 13600;
      const riseM = (2 * sigma * cosA) / (rho * PC.g * (radMm * 1e-3));
      return [
        { label: 'Поверхн. натяж. σ', value: `${sigma.toFixed(3)} Н/м` },
        { label: 'Радиус r', value: `${radMm.toFixed(2)} мм` },
        { label: 'Высота h', value: `${(riseM * 1000).toFixed(2)} мм` },
        { label: 'Режим', value: wetting ? 'Смачивание' : 'Несмачивание' }
      ];
    }
  };

  // 29. solids_crystal: crystal lattice & Hooke tensile stress-strain
  R.solids_crystal = {
    init() {},
    update() {},
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const strain = p.strain ?? 0.02;
      const E = p.young ?? 200; // GPa
      const stress = E * strain; // GPa

      const leftW = w * 0.49 - 24;
      const ox = 28, oy = Math.max(96, h * 0.27);
      const baseStep = Math.min(40, leftW / 6.8);
      const stepX = baseStep * (1 + strain * 3.6);
      const stepY = baseStep * (1 - strain * 1.1);

      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 6; c++) {
          const x = ox + c * stepX;
          const y = oy + r * stepY;
          if (c < 5) {
            ctx.strokeStyle = strain > 0.05 ? '#fbbf24' : '#475569';
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + stepX, y); ctx.stroke();
          }
          if (r < 4) {
            ctx.strokeStyle = '#475569';
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + stepY); ctx.stroke();
          }
          D.circle(ctx, x, y, 6.5, '#38bdf8', '#e0f2fe', 1.4);
        }
      }
      D.text(ctx, 'Кристаллическая решётка при растяжении', 24, 54, {
        color: '#e2e8f0',
        font: w < 640 ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
      });

      // Stress-strain curve on right
      const gx = w * 0.52, gy = 48, gw = w - gx - 16, gh = Math.max(190, h - 92);
      D.roundRect(ctx, gx, gy, gw, gh, 8, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, 'Диаграмма σ(ε)', gx + 14, gy + 24, { color: '#cbd5e1', font: 'bold 12px sans-serif' });

      const ax0 = gx + 36, ay0 = gy + gh - 30;
      const pw = Math.max(60, gw - 56), ph = Math.max(60, gh - 66);
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.4)';
      ctx.beginPath();
      ctx.moveTo(ax0, gy + 36); ctx.lineTo(ax0, ay0); ctx.lineTo(ax0 + pw, ay0);
      ctx.stroke();

      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ax0, ay0);
      ctx.lineTo(ax0 + pw * 0.55, ay0 - ph * 0.72);
      ctx.quadraticCurveTo(ax0 + pw * 0.78, ay0 - ph * 0.88, ax0 + pw, ay0 - ph * 0.68);
      ctx.stroke();
      ctx.restore();

      D.text(ctx, 'σ', gx + 16, gy + 44, { color: '#94a3b8', font: '11px sans-serif' });
      D.text(ctx, 'ε', ax0 + pw - 4, ay0 + 16, { color: '#94a3b8', font: '11px sans-serif' });

      const px = ax0 + D.clamp(strain / 0.09, 0, 1) * pw;
      const py = ay0 - D.clamp(stress / 16, 0, 1) * ph;
      D.circle(ctx, px, py, 6, '#fbbf24', '#fff', 2);
    },
    telemetry(s, p) {
      const strain = p.strain ?? 0.02, E = p.young ?? 200;
      return [
        { label: 'Модуль Юнга E', value: `${E} ГПа` },
        { label: 'Отн. удлинение ε', value: `${(strain * 100).toFixed(1)} %` },
        { label: 'Мех. напряжение σ', value: `${(E * strain).toFixed(2)} ГПа` },
        { label: 'Область', value: strain < 0.05 ? 'Упругая (Закон Гука)' : 'Пластическая' }
      ];
    }
  };

  // 30. heat_engines: 4-stroke ICE, Carnot p-V cycle, steam turbine + generator, turbojet
  R.heat_engines = {
    init(s) {
      s.crank = 0;
      s.iceParticles = Array.from({ length: 18 }, (_, i) => ({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.8,
        vy: 0.3 + Math.random() * 0.7,
        seed: i * 1.37
      }));
      s.steamParticles = Array.from({ length: 24 }, (_, i) => ({
        t: (i / 24)
      }));
      s.jetParticles = Array.from({ length: 26 }, (_, i) => ({
        x: i / 26,
        y: (Math.random() - 0.5) * 0.8,
        sp: 0.8 + Math.random() * 0.6
      }));
    },
    update(s, dt, p) {
      const rpm = Math.max(0.2, p.rpm ?? 2.5);
      s.crank = (s.crank + dt * rpm) % (Math.PI * 4);
      for (const pt of s.steamParticles) {
        pt.t = (pt.t + dt * (0.55 + rpm * 0.25)) % 1;
      }
      for (const pt of s.jetParticles) {
        pt.x = (pt.x + dt * pt.sp * (0.7 + rpm * 0.25)) % 1;
      }
      for (const pt of s.iceParticles) {
        pt.x = (pt.x + pt.vx * dt + 1) % 1;
        pt.y = (pt.y + pt.vy * dt + 1) % 1;
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'ice';
      const T1 = Math.max(300, p.tHot ?? 600);
      const T2 = Math.min(T1 - 20, Math.max(100, p.tCold ?? 300));
      const etaMax = ((T1 - T2) / T1) * 100;
      const etaReal = etaMax * 0.65;

      // Responsive split: left visualization area, right efficiency panel
      const panelX = Math.max(w * 0.58, 326);
      const panelW = Math.max(180, w - panelX - 16);
      const leftW = panelX - 28;

      if (mode === 'turbine') {
        const cx = 16 + leftW * 0.44;
        const cy = h * 0.52;
        const rotR = Math.min(72, leftW * 0.22, h * 0.22);

        D.text(ctx, 'Паровая турбина', 16 + leftW * 0.5, 32, { align: 'center', color: '#38bdf8', font: 'bold 14px sans-serif' });

        // Boiler / high-pressure steam pipe feeding top-left of rotor
        const pipeX1 = 22, pipeX2 = cx - rotR * 0.45;
        const pipeY = cy - rotR * 0.68;
        D.roundRect(ctx, pipeX1, pipeY - 14, pipeX2 - pipeX1, 24, 6, 'rgba(239,68,68,0.28)', '#f87171', 2);
        D.text(ctx, 'Пар (T₁)', pipeX1 + 6, pipeY - 22, { color: '#fca5a5', font: 'bold 11px sans-serif' });

        // Animated high-speed steam particles hitting blades
        for (const sp of s.steamParticles) {
          const sx = D.lerp(pipeX1 + 8, cx + rotR * 0.25, sp.t);
          const sy = pipeY - 2 + Math.sin(sp.t * 10) * 4 + (sp.t > 0.65 ? (sp.t - 0.65) * 48 : 0);
          D.circle(ctx, sx, sy, 3.2, sp.t < 0.65 ? '#fde047' : '#bae6fd', null, 0);
        }

        // Turbine casing & angled spinning rotor blades
        D.circle(ctx, cx, cy, rotR + 10, 'rgba(15,23,42,0.9)', '#38bdf8', 2.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(s.crank * 2.4);
        const bladeN = 10;
        for (let i = 0; i < bladeN; i++) {
          ctx.rotate((Math.PI * 2) / bladeN);
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(-4, -14);
          ctx.lineTo(6, -rotR + 4);
          ctx.lineTo(12, -rotR + 10);
          ctx.lineTo(3, -14);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        D.circle(ctx, cx, cy, 14, '#475569', '#cbd5e1', 2);

        // Condenser arrow below turbine
        D.arrow(ctx, cx, cy + rotR + 14, cx, Math.min(h - 16, cy + rotR + 46), '#38bdf8', 2.5, 'Q₂');

        // Shaft -> Generator -> Electric Lamp
        const genX = Math.min(panelX - 58, cx + rotR + 58);
        const shaftW = Math.max(20, genX - 24 - (cx + rotR + 10));
        D.roundRect(ctx, cx + 14, cy - 5, shaftW + rotR, 10, 3, '#94a3b8', '#475569', 1.2);
        D.roundRect(ctx, genX - 24, cy - 26, 48, 52, 8, '#1e293b', '#34d399', 2);
        D.text(ctx, 'Ген.', genX, cy + 4, { align: 'center', color: '#34d399', font: 'bold 11px sans-serif' });

        // Wires & glowing bulb above generator
        const lampY = Math.max(66, cy - 84);
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(genX - 10, cy - 26); ctx.lineTo(genX - 10, lampY + 14);
        ctx.moveTo(genX + 10, cy - 26); ctx.lineTo(genX + 10, lampY + 14);
        ctx.stroke();
        ctx.restore();
        const brightness = D.clamp((etaMax / 75) * ((p.rpm ?? 2.5) / 3), 0.15, 1.3);
        D.lamp(ctx, genX, lampY, brightness, 'Лампа');

      } else if (mode === 'jet') {
        D.text(ctx, 'Реактивный двигатель (закон сохранения импульса)', 16 + leftW * 0.5, 32, {
          align: 'center',
          color: '#fbbf24',
          font: w < 640 ? 'bold 11px sans-serif' : 'bold 13px sans-serif'
        });

        const jw = Math.min(230, leftW * 0.68);
        const jx = 16 + Math.max(46, (leftW - jw) * 0.52);
        const jy = h * 0.52;
        const jh = 84;

        // Exhaust plume & animated exhaust particles shooting left out of nozzle
        const flameLen = 46 + Math.sin(s.crank * 9) * 14;
        ctx.save();
        const fGrad = ctx.createLinearGradient(jx, jy, jx - flameLen, jy);
        fGrad.addColorStop(0, '#fde047');
        fGrad.addColorStop(0.45, '#f97316');
        fGrad.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(jx + 4, jy - 24);
        ctx.lineTo(jx - flameLen, jy);
        ctx.lineTo(jx + 4, jy + 24);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        for (const jp of s.jetParticles) {
          const ex = jx - jp.x * (flameLen + 26);
          const ey = jy + jp.y * (18 * (1 - jp.x * 0.5));
          D.circle(ctx, ex, ey, 2.8, jp.x < 0.45 ? '#fde047' : '#fb923c', null, 0);
        }

        // Cutaway turbojet housing (converging-diverging nozzle on left, intake on right)
        ctx.save();
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(jx, jy - 28);
        ctx.lineTo(jx + 34, jy - 20);
        ctx.lineTo(jx + 60, jy - jh * 0.5);
        ctx.lineTo(jx + jw - 12, jy - jh * 0.5);
        ctx.lineTo(jx + jw, jy - 34);
        ctx.lineTo(jx + jw, jy + 34);
        ctx.lineTo(jx + jw - 12, jy + jh * 0.5);
        ctx.lineTo(jx + 60, jy + jh * 0.5);
        ctx.lineTo(jx + 34, jy + 20);
        ctx.lineTo(jx, jy + 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Central shaft
        D.roundRect(ctx, jx + 40, jy - 5, jw - 50, 10, 3, '#64748b', null, 0);

        // Glowing combustion chamber (center-left inside housing)
        const combX = jx + jw * 0.34, combW = jw * 0.24;
        const cGrad = ctx.createRadialGradient(combX + combW * 0.5, jy, 4, combX + combW * 0.5, jy, combW * 0.8);
        cGrad.addColorStop(0, 'rgba(253,224,71,0.9)');
        cGrad.addColorStop(1, 'rgba(249,115,22,0.2)');
        D.roundRect(ctx, combX, jy - 28, combW, 56, 8, cGrad, '#fb923c', 1.2);

        // Compressor & turbine blades (animated vertical oscillation simulating spinning rotor)
        const bladeSpin = Math.sin(s.crank * 8);
        for (let i = 0; i < 3; i++) {
          const bx = jx + jw * (0.64 + i * 0.08);
          D.roundRect(ctx, bx - 3, jy - 32 + bladeSpin * 4, 6, 64 - Math.abs(bladeSpin) * 6, 2, '#cbd5e1', '#475569', 1);
        }
        // Intake fan on right
        const fanX = jx + jw - 16;
        D.roundRect(ctx, fanX - 4, jy - 34 + bladeSpin * 5, 8, 68 - Math.abs(bladeSpin) * 8, 2, '#38bdf8', '#e0f2fe', 1.2);
        // Turbine wheel before nozzle
        D.roundRect(ctx, jx + jw * 0.24, jy - 28 - bladeSpin * 4, 7, 56, 2, '#fbbf24', '#fef3c7', 1);

        // Labels & Thrust vector arrow
        D.text(ctx, 'Сопло', jx + 22, jy + 54, { align: 'center', color: '#94a3b8', font: '11px sans-serif' });
        D.text(ctx, 'Камера сгорания', combX + combW * 0.5, jy - 50, { align: 'center', color: '#fb923c', font: 'bold 11px sans-serif' });
        D.text(ctx, 'Компрессор', jx + jw * 0.78, jy + 54, { align: 'center', color: '#7dd3fc', font: '11px sans-serif' });
        D.arrow(ctx, jx + jw + 8, jy, Math.min(panelX - 14, jx + jw + 68), jy, '#34d399', 3.5, 'Тяга F');

      } else if (mode === 'carnot') {
        D.text(ctx, 'Цикл Карно (p–V)', 16 + leftW * 0.5, 28, { align: 'center', color: '#34d399', font: 'bold 14px sans-serif' });

        // Left sub-panel: Carnot p-V diagram; Right sub-panel: miniature cylinder + Q1, Q2
        const gx = 16, gy = 42;
        const gw = Math.max(175, leftW * 0.64);
        const gh = Math.max(195, h - 72);
        D.roundRect(ctx, gx, gy, gw, gh, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);

        // Exact monatomic Carnot cycle geometry (gamma = 5/3 -> V_c/V_b = (T1/T2)^1.5)
        const Va = 1.0, Vb = 2.0;
        const rAd = Math.pow(T1 / T2, 1.5);
        const Vc = Vb * rAd, Vd = Va * rAd;
        const Pa = T1 / Va, Pb = T1 / Vb, Pc = T2 / Vc, Pd = T2 / Vd;

        const padL = 32, padR = 14, padT = 24, padB = 28;
        const ax0 = gx + padL, ay0 = gy + gh - padB;
        const pw = Math.max(60, gw - padL - padR), ph = Math.max(60, gh - padT - padB);
        const vMax = Vc * 1.12, pMax = Pa * 1.12;
        const mapX = vv => ax0 + ((vv - 0.4) / (vMax - 0.4)) * pw;
        const mapY = pp => ay0 - D.clamp(pp / pMax, 0, 1) * ph;

        ctx.save();
        ctx.strokeStyle = 'rgba(148,163,184,0.35)';
        ctx.beginPath();
        ctx.moveTo(ax0, gy + padT); ctx.lineTo(ax0, ay0); ctx.lineTo(ax0 + pw, ay0);
        ctx.stroke();
        ctx.restore();
        D.text(ctx, 'p', ax0 - 12, gy + padT + 6, { color: '#94a3b8', font: '11px sans-serif' });
        D.text(ctx, 'V', ax0 + pw - 6, ay0 + 16, { color: '#94a3b8', font: '11px sans-serif' });

        // Build 4 exact curve segments
        const seg1 = [], seg2 = [], seg3 = [], seg4 = [];
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const v1 = D.lerp(Va, Vb, u); seg1.push([v1, T1 / v1]);
          const v2 = D.lerp(Vb, Vc, u); seg2.push([v2, Pb * Math.pow(Vb / v2, 5 / 3)]);
          const v3 = D.lerp(Vc, Vd, u); seg3.push([v3, T2 / v3]);
          const v4 = D.lerp(Vd, Va, u); seg4.push([v4, Pd * Math.pow(Vd / v4, 5 / 3)]);
        }

        // Shade enclosed work area A = Q1 - Q2
        ctx.save();
        ctx.fillStyle = 'rgba(52,211,153,0.2)';
        ctx.beginPath();
        [...seg1, ...seg2, ...seg3, ...seg4].forEach(([vv, pp], idx) => {
          if (idx === 0) ctx.moveTo(mapX(vv), mapY(pp));
          else ctx.lineTo(mapX(vv), mapY(pp));
        });
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        const strokeSeg = (pts, col) => {
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          pts.forEach(([vv, pp], i) => i === 0 ? ctx.moveTo(mapX(vv), mapY(pp)) : ctx.lineTo(mapX(vv), mapY(pp)));
          ctx.stroke();
          ctx.restore();
        };
        strokeSeg(seg1, '#f87171');
        strokeSeg(seg2, '#fbbf24');
        strokeSeg(seg3, '#38bdf8');
        strokeSeg(seg4, '#a78bfa');

        D.text(ctx, 'A', mapX((Va + Vc) * 0.45), mapY((Pa + Pc) * 0.34), { align: 'center', color: '#34d399', font: 'bold 13px sans-serif' });

        // Synced animated state marker across 4 stages
        const cyc = (s.crank / (Math.PI * 4)) % 1;
        const stIdx = Math.min(3, Math.floor(cyc * 4));
        const stFrac = (cyc * 4) % 1;
        let vCur, pCur, tCur;
        if (stIdx === 0) { vCur = D.lerp(Va, Vb, stFrac); pCur = T1 / vCur; tCur = T1; }
        else if (stIdx === 1) { vCur = D.lerp(Vb, Vc, stFrac); pCur = Pb * Math.pow(Vb / vCur, 5 / 3); tCur = D.lerp(T1, T2, stFrac); }
        else if (stIdx === 2) { vCur = D.lerp(Vc, Vd, stFrac); pCur = T2 / vCur; tCur = T2; }
        else { vCur = D.lerp(Vd, Va, stFrac); pCur = Pd * Math.pow(Vd / vCur, 5 / 3); tCur = D.lerp(T2, T1, stFrac); }

        D.circle(ctx, mapX(vCur), mapY(pCur), 6.5, '#fde047', '#fff', 2);

        const stageLabels = ['1. Изотерма T₁', '2. Адиабата (расш.)', '3. Изотерма T₂', '4. Адиабата (сжат.)'];
        D.text(ctx, stageLabels[stIdx], gx + gw / 2, gy + 18, { align: 'center', color: '#fde047', font: 'bold 11px sans-serif' });

        // Miniature cylinder/piston synced to vCur + Q1 / Q2 heat arrows
        const mcX = gx + gw + 12;
        const mcW = Math.max(76, panelX - mcX - 12);
        const cylX = mcX + 6, cylW = mcW - 12;
        const cylY = gy + 36, cylH = gh - 90;
        const vNorm = D.clamp((vCur - Va) / Math.max(0.1, Vc - Va), 0, 1);
        const gasH = D.lerp(cylH * 0.25, cylH * 0.85, vNorm);
        const pisY = cylY + cylH - gasH;

        D.roundRect(ctx, cylX, cylY, cylW, cylH, 6, 'rgba(15,23,42,0.9)', stIdx === 1 || stIdx === 3 ? '#fbbf24' : '#94a3b8', 2);
        ctx.fillStyle = tempColor(tCur, 250, 1000).replace('rgb(', 'rgba(').replace(')', ',0.38)');
        ctx.fillRect(cylX + 3, pisY, cylW - 6, cylY + cylH - pisY - 3);
        D.roundRect(ctx, cylX + 4, pisY - 12, cylW - 8, 12, 3, '#cbd5e1', '#475569', 1.5);

        if (stIdx === 0) {
          D.arrow(ctx, cylX + cylW * 0.5, cylY + cylH + 34, cylX + cylW * 0.5, cylY + cylH + 4, '#f87171', 3, 'Q₁');
        } else if (stIdx === 2) {
          D.arrow(ctx, cylX + cylW * 0.5, cylY + cylH + 4, cylX + cylW * 0.5, cylY + cylH + 34, '#38bdf8', 3, 'Q₂');
        } else {
          D.text(ctx, 'Q = 0', cylX + cylW * 0.5, cylY + cylH + 24, { align: 'center', color: '#fbbf24', font: 'bold 11px sans-serif' });
        }

      } else {
        // 4-stroke ICE full mechanical cutaway
        const strokeIdx = Math.floor(s.crank / Math.PI) % 4;
        const strokeNames = ['1. Впуск', '2. Сжатие', '3. Рабочий ход!', '4. Выпуск'];
        const strokeColors = ['#38bdf8', '#fbbf24', '#f97316', '#94a3b8'];

        const cx = 16 + leftW * 0.5;
        const cylW = Math.min(116, leftW * 0.39);
        const topY = Math.max(58, h * 0.16);
        const crankX = cx;
        const flyR = Math.min(38, h * 0.105);
        const crankY = Math.min(h - flyR - 14, h * 0.82);
        const crankR = Math.min(25, h * 0.068);
        const tdcY = topY + 26;
        const pisH = 26;
        const wristTdcY = tdcY + 14;
        const rodL = Math.max(crankR * 2.3, crankY - crankR - wristTdcY);

        // Exact slider-crank kinematics
        const theta = s.crank;
        const pinX = crankX + crankR * Math.sin(theta);
        const pinY = crankY - crankR * Math.cos(theta);
        const dxPin = pinX - crankX;
        const dyRod = Math.sqrt(Math.max(1, rodL * rodL - dxPin * dxPin));
        const wristY = pinY - dyRod;
        const pisY = wristY - 14;
        const bdcBottomY = tdcY + crankR * 2 + pisH + 6;
        const boreH = bdcBottomY - topY;

        // Stroke badge at top
        const badgeCol = strokeColors[strokeIdx];
        D.roundRect(ctx, cx - 96, 14, 192, 26, 13, 'rgba(15,23,42,0.9)', badgeCol, 1.5);
        D.text(ctx, strokeNames[strokeIdx], cx, 31, { align: 'center', color: badgeCol, font: 'bold 13px sans-serif' });

        // Flywheel behind crankshaft
        ctx.save();
        ctx.translate(crankX, crankY);
        ctx.rotate(theta);
        D.circle(ctx, 0, 0, flyR, 'rgba(30,41,59,0.78)', '#64748b', 2.5);
        ctx.strokeStyle = 'rgba(148,163,184,0.4)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, 8);
          ctx.lineTo(0, flyR - 5);
          ctx.stroke();
        }
        ctx.restore();

        // Intake port (left) and Exhaust port (right)
        const portY = topY + 6;
        D.roundRect(ctx, cx - cylW * 0.5 - 46, portY - 10, 48, 18, 5, strokeIdx === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(30,41,59,0.85)', '#64748b', 1.5);
        D.roundRect(ctx, cx + cylW * 0.5 - 2, portY - 10, 48, 18, 5, strokeIdx === 3 ? 'rgba(148,163,184,0.32)' : 'rgba(30,41,59,0.85)', '#64748b', 1.5);
        D.text(ctx, 'Впуск', cx - cylW * 0.5 - 24, portY - 16, { align: 'center', color: '#7dd3fc', font: '10px sans-serif' });
        D.text(ctx, 'Выпуск', cx + cylW * 0.5 + 24, portY - 16, { align: 'center', color: '#cbd5e1', font: '10px sans-serif' });

        // Cooling fins on cylinder outer walls
        for (let i = 0; i < 5; i++) {
          const fy = topY + 14 + i * ((boreH - 22) / 4);
          D.roundRect(ctx, cx - cylW * 0.5 - 12, fy, 12, 5, 2, '#475569', '#94a3b8', 0.8);
          D.roundRect(ctx, cx + cylW * 0.5, fy, 12, 5, 2, '#475569', '#94a3b8', 0.8);
        }

        // Cylinder cutaway block
        D.roundRect(ctx, cx - cylW * 0.5, topY, cylW, boreH, 6, 'rgba(15,23,42,0.92)', '#94a3b8', 2.2);

        // Chamber gas fill & particles
        const chamberH = Math.max(4, pisY - (topY + 2));
        if (strokeIdx === 0) {
          ctx.fillStyle = 'rgba(56,189,248,0.22)';
          ctx.fillRect(cx - cylW * 0.5 + 3, topY + 2, cylW - 6, chamberH);
          for (const pt of s.iceParticles) {
            D.circle(ctx, cx - cylW * 0.42 + pt.x * cylW * 0.84, topY + 8 + pt.y * Math.max(4, chamberH - 12), 2.8, '#38bdf8', null, 0);
          }
        } else if (strokeIdx === 1) {
          const compFrac = D.clamp((theta - Math.PI) / Math.PI, 0, 1);
          ctx.fillStyle = `rgba(${Math.round(56 + compFrac * 195)},${Math.round(189 - compFrac * 10)},${Math.round(248 - compFrac * 210)},${0.22 + compFrac * 0.25})`;
          ctx.fillRect(cx - cylW * 0.5 + 3, topY + 2, cylW - 6, chamberH);
          for (const pt of s.iceParticles) {
            D.circle(ctx, cx - cylW * 0.42 + pt.x * cylW * 0.84, topY + 8 + pt.y * Math.max(4, chamberH - 12), 2.6, compFrac > 0.6 ? '#fbbf24' : '#7dd3fc', null, 0);
          }
        } else if (strokeIdx === 2) {
          const expFrac = D.clamp((theta - Math.PI * 2) / Math.PI, 0, 1);
          const gGrad = ctx.createRadialGradient(cx, topY + 14, 4, cx, topY + chamberH * 0.45, Math.max(24, chamberH * 0.9));
          gGrad.addColorStop(0, `rgba(254,240,138,${0.9 - expFrac * 0.45})`);
          gGrad.addColorStop(0.45, `rgba(249,115,22,${0.75 - expFrac * 0.35})`);
          gGrad.addColorStop(1, 'rgba(239,68,68,0.22)');
          ctx.fillStyle = gGrad;
          ctx.fillRect(cx - cylW * 0.5 + 3, topY + 2, cylW - 6, chamberH);
        } else {
          ctx.fillStyle = 'rgba(148,163,184,0.24)';
          ctx.fillRect(cx - cylW * 0.5 + 3, topY + 2, cylW - 6, chamberH);
          for (let i = 0; i < 6; i++) {
            const pOff = ((s.t * 35 + i * 16) % 38);
            D.circle(ctx, cx + cylW * 0.5 + 8 + pOff, portY - 2 + Math.sin(i + s.t * 6) * 3, 4, 'rgba(148,163,184,0.45)', null, 0);
          }
        }

        // Animated Intake & Exhaust valves
        const inLift = strokeIdx === 0 ? Math.sin(theta) * 11 : 0;
        const exLift = strokeIdx === 3 ? Math.sin(theta - Math.PI * 3) * 11 : 0;
        const drawValve = (vx, lift, col) => {
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(vx, topY - 12 + lift);
          ctx.lineTo(vx, topY + 5 + lift);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.fillRect(vx - 11, topY + 4 + lift, 22, 4);
          ctx.restore();
        };
        drawValve(cx - cylW * 0.27, inLift, strokeIdx === 0 ? '#38bdf8' : '#94a3b8');
        drawValve(cx + cylW * 0.27, exLift, strokeIdx === 3 ? '#f87171' : '#94a3b8');

        // Spark plug at top center + electric arc flash near TDC before power stroke
        D.roundRect(ctx, cx - 5, topY - 18, 10, 16, 2, '#e2e8f0', '#64748b', 1);
        D.roundRect(ctx, cx - 2, topY - 2, 4, 8, 1, '#94a3b8', null, 0);
        if (Math.abs(theta - Math.PI * 2) < 0.34) {
          D.circle(ctx, cx, topY + 8, 13, 'rgba(254,240,138,0.55)', null, 0);
          ctx.save();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(cx, topY + 5);
          ctx.lineTo(cx - 4, topY + 10);
          ctx.lineTo(cx + 3, topY + 13);
          ctx.lineTo(cx - 1, topY + 18);
          ctx.stroke();
          ctx.restore();
        }

        // Piston with compression rings & wrist pin
        D.roundRect(ctx, cx - cylW * 0.5 + 4, pisY, cylW - 8, pisH, 4, '#cbd5e1', '#475569', 1.8);
        ctx.fillStyle = '#334155';
        ctx.fillRect(cx - cylW * 0.5 + 5, pisY + 4, cylW - 10, 2.2);
        ctx.fillRect(cx - cylW * 0.5 + 5, pisY + 8, cylW - 10, 2.2);

        // Articulated connecting rod (шатун) & crank web
        ctx.save();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, wristY);
        ctx.lineTo(pinX, pinY);
        ctx.stroke();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Crank arm from crank center to crank pin
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(crankX, crankY);
        ctx.lineTo(pinX, pinY);
        ctx.stroke();
        ctx.restore();

        D.circle(ctx, cx, wristY, 5, '#475569', '#e2e8f0', 1.5);
        D.circle(ctx, pinX, pinY, 5.5, '#fbbf24', '#fff', 1.5);
        D.circle(ctx, crankX, crankY, 6, '#38bdf8', '#e0f2fe', 1.5);
      }

      // Efficiency summary box on right (never clips at w=584)
      const py = 48, ph = Math.min(250, h - 78);
      D.roundRect(ctx, panelX, py, panelW, ph, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      const compact = panelW < 235;
      D.text(ctx, 'КПД тепловой машины', panelX + 14, py + 28, {
        color: '#e2e8f0',
        font: compact ? 'bold 13px sans-serif' : 'bold 14px sans-serif'
      });
      D.text(ctx, `T₁ (нагрев.) = ${T1} K`, panelX + 14, py + 62, { color: '#f87171', font: compact ? '12px sans-serif' : '13px sans-serif' });
      D.text(ctx, `T₂ (холод.) = ${T2} K`, panelX + 14, py + 88, { color: '#38bdf8', font: compact ? '12px sans-serif' : '13px sans-serif' });
      D.text(ctx, `КПД Карно η_max = ${etaMax.toFixed(1)} %`, panelX + 14, py + 122, {
        color: '#34d399',
        font: compact ? 'bold 13px sans-serif' : 'bold 14px sans-serif'
      });

      // Visual Carnot & Real efficiency bars
      const bw = panelW - 28;
      D.roundRect(ctx, panelX + 14, py + 134, bw, 10, 5, '#1e293b', '#475569', 1);
      D.roundRect(ctx, panelX + 15, py + 135, Math.max(4, (bw - 2) * (etaMax / 100)), 8, 4, '#34d399', null, 0);

      D.text(ctx, `Реальный КПД ≈ ${etaReal.toFixed(1)} %`, panelX + 14, py + 168, {
        color: '#fbbf24',
        font: compact ? '12px sans-serif' : '13px sans-serif'
      });
      D.roundRect(ctx, panelX + 14, py + 178, bw, 10, 5, '#1e293b', '#475569', 1);
      D.roundRect(ctx, panelX + 15, py + 179, Math.max(4, (bw - 2) * (etaReal / 100)), 8, 4, '#fbbf24', null, 0);

      D.text(ctx, `Потери Q₂ = ${(100 - etaMax).toFixed(1)} %`, panelX + 14, py + ph - 20, { color: '#94a3b8', font: '12px sans-serif' });
    },
    telemetry(s, p) {
      const T1 = Math.max(300, p.tHot ?? 600), T2 = Math.min(T1 - 20, Math.max(100, p.tCold ?? 300));
      const eta = ((T1 - T2) / T1) * 100;
      return [
        { label: 'Нагреватель T₁', value: `${T1} K` },
        { label: 'Холодильник T₂', value: `${T2} K` },
        { label: 'КПД Карно η', value: `${eta.toFixed(1)} %` },
        { label: 'Отдано Q₂', value: `${(100 - eta).toFixed(1)} %` }
      ];
    }
  };
})();
