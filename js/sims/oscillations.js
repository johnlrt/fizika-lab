(function () {
  'use strict';
  const R = window.SimRegistry;
  const D = window.Draw;
  const PC = window.PhyConst || { g: 9.81, pi: 3.1415, resolveG: (v) => Number(v ?? 9.81) };

  // 16. pendulum_spring: harmonic spring oscillator, x(t), v(t), a(t), energy conversion
  R.pendulum_spring = {
    init(s, p) {
      s.x = p.amp ?? 0.6;
      s.v = 0;
      s.histX = [];
      s.histV = [];
    },
    update(s, dt, p) {
      const m = Math.max(0.2, p.mass ?? 1);
      const k = Math.max(2, p.k ?? 20);
      const damp = p.damping ?? 0;
      const subSteps = 4;
      const subDt = dt / subSteps;
      for (let i = 0; i < subSteps; i++) {
        const a = (-k * s.x - damp * s.v) / m;
        s.v += a * subDt;
        s.x += s.v * subDt;
      }
      s.histX.push(s.x);
      s.histV.push(s.v * 0.25);
      if (s.histX.length > 220) { s.histX.shift(); s.histV.shift(); }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const wallX = Math.min(60, w * 0.1), eqX = w * 0.34;
      const scaleX = Math.min(130, w * 0.20);
      const px = eqX + D.clamp(s.x * scaleX, -scaleX, scaleX);

      ctx.fillStyle = '#475569';
      ctx.fillRect(wallX - 16, 75, 16, 110);
      D.spring(ctx, wallX, 130, px - 24, 130, 11, 11, '#38bdf8');
      D.roundRect(ctx, px - 24, 104, 48, 52, 8, '#fbbf24', '#fff', 2);
      D.text(ctx, `${p.mass ?? 1}кг`, px, 134, { align: 'center', color: '#0f172a', font: 'bold 12px sans-serif' });

      // Equilibrium line
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(eqX, 72); ctx.lineTo(eqX, 185); ctx.stroke();
      ctx.restore();

      const m = Math.max(0.2, p.mass ?? 1), k = Math.max(2, p.k ?? 20);
      const ek = 0.5 * m * s.v * s.v;
      const ep = 0.5 * k * s.x * s.x;
      const emax = Math.max(0.5, ek + ep);

      D.bars(ctx, w * 0.67, 45, w * 0.29, 150, [
        { label: 'E_к', value: ek, max: emax, color: '#38bdf8' },
        { label: 'E_п', value: ep, max: emax, color: '#34d399' },
        { label: 'E_полн', value: ek + ep, max: emax, color: '#fbbf24' }
      ]);

      D.graph(ctx, { x: 30, y: 215, w: w - 60, h: Math.max(100, h - 235) }, [
        { data: s.histX, color: '#38bdf8' },
        { data: s.histV, color: '#34d399' }
      ], { title: 'Гармонические колебания: x(t) [синий] и v(t) [зелёный]', yMin: -1.2, yMax: 1.2 });
    },
    telemetry(s, p) {
      const m = Math.max(0.2, p.mass ?? 1), k = Math.max(2, p.k ?? 20);
      const T = 2 * PC.pi * Math.sqrt(m / k);
      return [
        { label: 'Период T', value: `${T.toFixed(2)} с` },
        { label: 'Частота ν', value: `${(1 / T).toFixed(2)} Гц` },
        { label: 'Координата x', value: `${s.x.toFixed(2)} м` },
        { label: 'Скорость v', value: `${s.v.toFixed(2)} м/с` }
      ];
    }
  };

  // 17. pendulum_math: mathematical pendulum T = 2pi * sqrt(l/g)
  R.pendulum_math = {
    init(s, p) {
      s.theta = ((p.angle0 ?? 20) * Math.PI) / 180;
      s.omega = 0;
      s.oscCount = 0;
      s.hist = [];
    },
    update(s, dt, p) {
      const L = Math.max(0.2, p.length ?? 1.5);
      const g = PC.resolveG(p.g);
      const subSteps = 4;
      const subDt = dt / subSteps;
      for (let i = 0; i < subSteps; i++) {
        const prevTheta = s.theta;
        const alpha = -(g / L) * Math.sin(s.theta);
        s.omega += alpha * subDt;
        s.theta += s.omega * subDt;
        if (prevTheta < 0 && s.theta >= 0) s.oscCount += 1;
      }
      s.hist.push((s.theta * 180) / Math.PI);
      if (s.hist.length > 200) s.hist.shift();
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const L = Math.max(0.2, p.length ?? 1.5);
      const gx = w * 0.45, gw = w * 0.52;
      const px = w * 0.23, py = 54;
      const maxLenW = (gx - px - 24) / Math.sin((42 * Math.PI) / 180);
      const maxLenH = h - py - 34;
      const maxLen = Math.max(60, Math.min(maxLenW, maxLenH));
      const lenPx = 45 + D.clamp(L / 3, 0, 1) * (maxLen - 45);
      const bx = px + Math.sin(s.theta) * lenPx;
      const by = py + Math.cos(s.theta) * lenPx;

      // Ceiling mount with hatching and pivot bracket
      ctx.fillStyle = '#475569';
      ctx.fillRect(px - 58, py - 14, 116, 10);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.4;
      for (let hx = px - 52; hx <= px + 52; hx += 12) {
        ctx.beginPath();
        ctx.moveTo(hx, py - 14);
        ctx.lineTo(hx + 6, py - 21);
        ctx.stroke();
      }
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(px - 14, py - 4);
      ctx.lineTo(px + 14, py - 4);
      ctx.lineTo(px + 5, py + 4);
      ctx.lineTo(px - 5, py + 4);
      ctx.closePath();
      ctx.fill();

      // Vertical reference dashed line
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py + Math.min(lenPx + 18, h - py - 18));
      ctx.stroke();
      ctx.restore();

      // Angle arc
      const arcR = Math.min(52, lenPx * 0.44);
      const a0 = Math.PI / 2;
      const a1 = Math.PI / 2 - s.theta;
      if (Math.abs(s.theta) > 0.015) {
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.arc(px, py, arcR, a0, a1, s.theta > 0);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, arcR, a0, a1, s.theta > 0);
        ctx.stroke();
        ctx.restore();
      }
      const deg = (s.theta * 180) / Math.PI;
      const midA = Math.PI / 2 - s.theta * 0.5;
      D.text(ctx, `${deg.toFixed(1)}°`, px + Math.cos(midA) * (arcR + 16), py + Math.sin(midA) * (arcR + 16), {
        align: 'center', color: '#38bdf8', font: 'bold 11px sans-serif'
      });

      // String, pivot pin, and bob
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
      D.circle(ctx, px, py, 4.5, '#cbd5e1', '#0f172a', 1.5);
      D.circle(ctx, bx, by, 15, '#fbbf24', '#fff', 2);

      D.graph(ctx, { x: gx, y: 55, w: gw, h: Math.max(120, h - 110) }, [
        { data: s.hist, color: '#38bdf8' }
      ], { title: 'Угол отклонения θ(t), °', yMin: -45, yMax: 45 });
    },
    telemetry(s, p) {
      const L = Math.max(0.2, p.length ?? 1.5);
      const g = PC.resolveG(p.g);
      const T = 2 * PC.pi * Math.sqrt(L / g);
      return [
        { label: 'Длина нити l', value: `${L.toFixed(2)} м` },
        { label: 'Период T', value: `${T.toFixed(2)} с` },
        { label: 'Колебаний N', value: `${s.oscCount}` },
        { label: 'Вычисленное g', value: `${((4 * PC.pi * PC.pi * L) / (T * T)).toFixed(2)} м/с²` }
      ];
    }
  };

  // 18. resonance: forced oscillations and amplitude-frequency curve
  R.resonance = {
    init(s) { s.x = 0; s.v = 0; s.phase = 0; },
    update(s, dt, p) {
      const w0 = p.w0 ?? 5;
      const wd = p.wd ?? 5;
      const gamma = p.damping ?? 0.4;
      const subSteps = 4;
      const subDt = dt / subSteps;
      for (let i = 0; i < subSteps; i++) {
        s.phase += wd * subDt;
        const fDrive = 18 * Math.sin(s.phase);
        const a = fDrive - w0 * w0 * s.x - 2 * gamma * s.v;
        s.v += a * subDt;
        s.x += s.v * subDt;
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const w0 = p.w0 ?? 5, wd = p.wd ?? 5, gamma = Math.max(0.15, p.damping ?? 0.4);

      // Reciprocating crank/motor wheel at top + spring oscillator on left
      const sx = Math.min(125, w * 0.19);
      const motorY = 68;
      const motorR = 24;
      const crankR = 14;
      const pinX = sx + Math.cos(s.phase) * crankR;
      const pinY = motorY + Math.sin(s.phase) * crankR;
      const topSpringY = motorY + 42 + Math.sin(s.phase) * crankR;

      // Motor wheel housing & crank arm
      D.circle(ctx, sx, motorY, motorR, '#1e293b', '#64748b', 2.5);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, motorY);
      ctx.lineTo(pinX, pinY);
      ctx.stroke();

      // Connecting rod & crosshead bar driving the top of the spring
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pinX, pinY);
      ctx.lineTo(sx, topSpringY);
      ctx.stroke();
      D.roundRect(ctx, sx - 16, topSpringY - 4, 32, 8, 3, '#f87171', '#fecaca', 1);
      D.circle(ctx, sx, motorY, 4, '#cbd5e1', null, 0);
      D.circle(ctx, pinX, pinY, 4.5, '#fbbf24', '#fff', 1.2);

      const eqY = h * 0.56;
      const yPos = eqY + D.clamp(s.x * 20, -100, 100);
      D.spring(ctx, sx, topSpringY + 4, sx, yPos - 20, 10, 12, '#38bdf8');
      D.roundRect(ctx, sx - 28, yPos - 20, 56, 42, 8, '#fbbf24', '#fff', 2);
      D.text(ctx, 'Маятник', sx, 28, { align: 'center', color: '#cbd5e1', font: 'bold 12px sans-serif' });

      // Resonance curve on right (responsive)
      const gx = Math.max(216, w * 0.37), gy = 48, gw = w - gx - 24, gh = Math.max(140, h - 96);
      D.roundRect(ctx, gx, gy, gw, gh, 8, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, 'Резонансная кривая A(ω_вынужд)', gx + 14, gy + 22, { color: '#e2e8f0', font: w < 620 ? 'bold 12px sans-serif' : 'bold 13px sans-serif' });

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      const maxW = 10;
      const maxA = 18 / (2 * gamma * w0);
      for (let i = 0; i <= 100; i++) {
        const wv = (i / 100) * maxW;
        const amp = 18 / Math.hypot(w0 * w0 - wv * wv, 2 * gamma * wv);
        const px = gx + 35 + (wv / maxW) * (gw - 60);
        const py = gy + gh - 28 - D.clamp(amp / (maxA * 1.1), 0, 1) * (gh - 65);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      const curAmp = 18 / Math.hypot(w0 * w0 - wd * wd, 2 * gamma * wd);
      const cx = gx + 35 + (wd / maxW) * (gw - 60);
      const cy = gy + gh - 28 - D.clamp(curAmp / (maxA * 1.1), 0, 1) * (gh - 65);
      D.circle(ctx, cx, cy, 7, '#f43f5e', '#fff', 2);
      D.text(ctx, `ω₀=${w0.toFixed(1)}`, gx + 35 + (w0 / maxW) * (gw - 60), gy + gh - 10, { align: 'center', color: '#34d399' });
    },
    telemetry(s, p) {
      const w0 = p.w0 ?? 5, wd = p.wd ?? 5, gamma = Math.max(0.15, p.damping ?? 0.4);
      const curAmp = 18 / Math.hypot(w0 * w0 - wd * wd, 2 * gamma * wd);
      return [
        { label: 'Собств. ω₀', value: `${w0.toFixed(1)} рад/с` },
        { label: 'Вынужд. ω', value: `${wd.toFixed(1)} рад/с` },
        { label: 'Амплитуда A', value: `${curAmp.toFixed(2)} ед.` },
        { label: 'Резонанс', value: Math.abs(w0 - wd) < 0.4 ? 'ДА (ω ≈ ω₀)' : 'Нет' }
      ];
    }
  };

  // 19. mech_wave: transverse & longitudinal mechanical waves
  R.mech_wave = {
    init(s) { s.phase = 0; },
    update(s, dt, p) {
      const freq = p.freq ?? 1.5;
      s.phase += 2 * Math.PI * freq * dt;
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const type = p.waveType || 'transverse';
      const amp = p.amp ?? 55;
      const lam = p.lambda ?? 160;
      const k = (2 * Math.PI) / Math.max(40, lam);
      const cy = h * 0.5;

      if (type === 'transverse') {
        ctx.strokeStyle = 'rgba(56,189,248,0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 40; x <= w - 40; x += 4) {
          const y = cy + amp * Math.sin(k * (x - 40) - s.phase);
          if (x === 40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        for (let x = 40; x <= w - 40; x += 22) {
          const y = cy + amp * Math.sin(k * (x - 40) - s.phase);
          D.circle(ctx, x, y, 5, x === 40 ? '#fbbf24' : '#38bdf8', '#fff', 1);
        }
        // Wavelength bracket
        D.arrow(ctx, 80, cy - amp - 24, 80 + lam, cy - amp - 24, '#34d399', 2, 'λ');
      } else {
        for (let row = -2; row <= 2; row++) {
          const y = cy + row * 28;
          for (let x = 50; x <= w - 50; x += 22) {
            const dx = (amp * 0.32) * Math.sin(k * (x - 50) - s.phase);
            D.circle(ctx, x + dx, y, 5, '#38bdf8', null, 0);
          }
        }
        D.text(ctx, 'Зоны сгущения и разрежения (продольная волна)', 40, 42, { color: '#cbd5e1', font: 'bold 13px sans-serif' });
      }
    },
    telemetry(s, p) {
      const lamM = (p.lambda ?? 160) / 80;
      const f = p.freq ?? 1.5;
      return [
        { label: 'Длина волны λ', value: `${lamM.toFixed(2)} м` },
        { label: 'Частота ν', value: `${f.toFixed(2)} Гц` },
        { label: 'Скорость v = λ·ν', value: `${(lamM * f).toFixed(2)} м/с` },
        { label: 'Тип волны', value: p.waveType === 'longitudinal' ? 'Продольная' : 'Поперечная' }
      ];
    }
  };

  // 20. special_relativity: Einstein light clock, length contraction, E=mc^2
  R.special_relativity = {
    init(s) { s.photonPhase = 0; s.tLab = 0; s.tShip = 0; },
    update(s, dt, p) {
      const beta = D.clamp(p.beta ?? 0.6, 0, 0.96);
      const gamma = 1 / Math.sqrt(1 - beta * beta);
      s.tLab += dt;
      s.tShip += dt / gamma;
      s.photonPhase = (s.photonPhase + dt * 1.1) % 2;
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const beta = D.clamp(p.beta ?? 0.6, 0, 0.96);
      const gamma = 1 / Math.sqrt(1 - beta * beta);
      const L0 = 150;
      const L = L0 / gamma;

      // Left: stationary clock
      const lx = Math.min(110, w * 0.17), topY = 95, botY = topY + L0;
      D.roundRect(ctx, lx - 40, topY - 10, 80, 10, 3, '#94a3b8', null, 0);
      D.roundRect(ctx, lx - 40, botY, 80, 10, 3, '#94a3b8', null, 0);
      const f1 = s.photonPhase <= 1 ? s.photonPhase : 2 - s.photonPhase;
      D.circle(ctx, lx, botY - f1 * L0, 7, '#fde047', '#fff', 1.5);
      D.text(ctx, `Покой: t = ${s.tLab.toFixed(2)} с`, lx, botY + 34, { align: 'center', color: '#38bdf8', font: 'bold 12px sans-serif' });

      // Right: moving ship clock + contracted ship
      const shipStart = Math.max(230, w * 0.42);
      const shipSpan = Math.max(100, w - shipStart - 105);
      const shipX = shipStart + ((s.tLab * beta * 90) % shipSpan);
      D.roundRect(ctx, shipX - L * 0.55, topY + 25, L * 1.1, L0 - 50, 18, 'rgba(56,189,248,0.18)', '#38bdf8', 2);
      D.roundRect(ctx, shipX - 30, topY - 10, 60, 10, 3, '#fbbf24', null, 0);
      D.roundRect(ctx, shipX - 30, botY, 60, 10, 3, '#fbbf24', null, 0);
      const f2 = (s.photonPhase / gamma) % 2;
      const pf2 = f2 <= 1 ? f2 : 2 - f2;
      D.circle(ctx, shipX, botY - pf2 * L0, 7, '#fde047', '#fff', 1.5);
      D.text(ctx, `Ракета (v=${beta.toFixed(2)}c): t' = ${s.tShip.toFixed(2)} с`, shipX, botY + 34, { align: 'center', color: '#fbbf24', font: 'bold 12px sans-serif' });

      // E = mc^2 info bar
      const m = p.mass ?? 1;
      const E = m * 9e16;
      const barFont = w < 640 ? 'bold 11.5px sans-serif' : 'bold 13px sans-serif';
      D.roundRect(ctx, 30, h - 95, w - 60, 68, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      D.text(ctx, `Релятивистский фактор γ = ${gamma.toFixed(3)}   |   Сокращение длины: L / L₀ = ${(1 / gamma).toFixed(3)}`, 46, h - 66, { color: '#34d399', font: barFont });
      D.text(ctx, `Энергия покоя E₀ = m·c² = ${E.toExponential(2)} Дж  (для m = ${m} кг)`, 46, h - 42, { color: '#fbbf24', font: barFont });
    },
    telemetry(s, p) {
      const beta = D.clamp(p.beta ?? 0.6, 0, 0.96);
      const gamma = 1 / Math.sqrt(1 - beta * beta);
      const m = p.mass ?? 1;
      return [
        { label: 'Скорость v/c', value: `${beta.toFixed(2)} c` },
        { label: 'Фактор γ', value: `${gamma.toFixed(3)}` },
        { label: 'Время t / t\'', value: `${s.tLab.toFixed(1)} / ${s.tShip.toFixed(1)} с` },
        { label: 'E = γmc²', value: `${(gamma * m * 9e16).toExponential(2)} Дж` }
      ];
    }
  };
})();
