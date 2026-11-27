(function () {
  'use strict';
  const R = window.SimRegistry;
  const D = window.Draw;

  function drawRayArrowHead(ctx, x1, y1, x2, y2, color, size = 8) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const mx = (x1 + x2) * 0.55;
    const my = (y1 + y2) * 0.55;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.75, -size * 0.55);
    ctx.lineTo(-size * 0.75, size * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawWavyPhotonArrow(ctx, x1, y1, x2, y2, color, phase = 0) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 10) return;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const steps = Math.max(16, Math.floor(len / 3));
    const headLen = 10;
    const waveLen = Math.max(4, len - headLen);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const dist = t * waveLen;
      const env = Math.sin(Math.min(1, t * 4) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - t) * 5) * Math.PI * 0.5);
      const amp = 6.5 * env * Math.sin(t * Math.PI * 6 - phase);
      const px = x1 + ux * dist + nx * amp;
      const py = y1 + uy * dist + ny * amp;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Arrowhead at (x2, y2)
    const ang = Math.atan2(dy, dx);
    ctx.translate(x2, y2);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-headLen, -5.5);
    ctx.lineTo(-headLen, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function transitionPhotonColor(n1, n2) {
    const lo = Math.min(n1, n2);
    const hi = Math.max(n1, n2);
    if (lo === 1) return '#a855f7'; // Lyman UV
    if (lo === 2 && hi === 3) return '#ef4444'; // Balmer H-alpha
    if (lo === 2 && hi === 4) return '#06b6d4'; // Balmer H-beta
    return '#f97316'; // Paschen IR
  }

  // 42. wave_optics: dispersion, Young double-slit interference & diffraction with Huygens wavelets, Malus polarization
  R.wave_optics = {
    init(s) {
      s.phase = 0;
    },
    update(s, dt) {
      s.phase = (s.phase || 0) + dt * 52;
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      const mode = p.mode || 'interference';
      const narrow = w < 640;

      if (mode === 'dispersion') {
        D.grid(ctx, w, h, 40);
        const cx = w * 0.42, cy = h * 0.56;
        const pw = narrow ? 92 : 112;
        const phTop = narrow ? 98 : 116;
        const phBot = narrow ? 78 : 92;

        // Prism vertices
        const topV = { x: cx, y: cy - phTop };
        const leftV = { x: cx - pw, y: cy + phBot };
        const rightV = { x: cx + pw, y: cy + phBot };

        // Crown glass gradient + highlight
        ctx.save();
        const grad = ctx.createLinearGradient(leftV.x, topV.y, rightV.x, rightV.y);
        grad.addColorStop(0, 'rgba(186,230,253,0.28)');
        grad.addColorStop(0.5, 'rgba(56,189,248,0.14)');
        grad.addColorStop(1, 'rgba(14,165,233,0.22)');
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(topV.x, topV.y);
        ctx.lineTo(leftV.x, leftV.y);
        ctx.lineTo(rightV.x, rightV.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner specular glass highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(topV.x - 2, topV.y + 10);
        ctx.lineTo(leftV.x + 14, leftV.y - 10);
        ctx.stroke();
        ctx.restore();

        // White incident beam with arrowhead
        const inX1 = 26, inY1 = cy + 28;
        const inX2 = cx - pw * 0.48, inY2 = cy - 14;
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(inX1, inY1);
        ctx.lineTo(inX2, inY2);
        ctx.stroke();
        drawRayArrowHead(ctx, inX1, inY1, inX2, inY2, '#ffffff', 8);
        ctx.restore();

        // 7 dispersed spectral rays with arrowheads
        const cols = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7'];
        const outEndX = w - 34;
        cols.forEach((col, i) => {
          const ex = cx + pw * 0.36 + i * 3;
          const ey = cy - 10 + i * 7;
          const fx = outEndX;
          const fy = cy - 26 + i * (narrow ? 21 : 25);
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(inX2, inY2);
          ctx.lineTo(ex, ey);
          ctx.lineTo(fx, fy);
          ctx.stroke();
          drawRayArrowHead(ctx, ex, ey, fx, fy, col, 6.5);
          ctx.restore();
        });

        D.text(ctx, 'Белый свет', inX1 + 10, inY1 - 14, { color: '#e2e8f0', font: 'bold 11px sans-serif' });
        D.text(ctx, 'Дисперсия света в призме: n(фиолет) > n(красн)', w * 0.5, 32, {
          align: 'center',
          color: '#e2e8f0',
          font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif'
        });
        return;
      }

      if (mode === 'polarization') {
        D.grid(ctx, w, h, 40);
        const angDeg = p.angle ?? 30;
        const ang = (angDeg * Math.PI) / 180;
        const I0 = p.i0 ?? 100;
        const I = I0 * Math.cos(ang) * Math.cos(ang);
        const cy = h * 0.52;

        const srcX = narrow ? 30 : 44;
        const polX = w * 0.32;
        const anaX = w * 0.64;
        const detX = w - (narrow ? 34 : 48);
        const discR = narrow ? 50 : 62;
        const phase = (s.phase || 0) * 0.09;
        const ampMax = narrow ? 32 : 40;

        // Propagation axis
        ctx.save();
        ctx.strokeStyle = 'rgba(148,163,184,0.45)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(srcX, cy);
        ctx.lineTo(detX, cy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // 1) Before polarizer: unpolarized multi-angle E-field vectors
        const anglesUnpol = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4];
        const step1 = narrow ? 16 : 18;
        for (let x = srcX + 10; x < polX - 18; x += step1) {
          const idx = Math.floor((x - srcX) / step1);
          const a = anglesUnpol[idx % anglesUnpol.length];
          const osc = Math.sin(x * 0.08 - phase + idx * 0.7) * ampMax * 0.82;
          const vx = Math.sin(a) * osc * 0.55;
          const vy = Math.cos(a) * osc;
          D.arrow(ctx, x, cy, x + vx, cy - vy, 'rgba(248,113,113,0.8)', 1.8);
        }
        D.text(ctx, 'Естественный', (srcX + polX) * 0.5, cy - ampMax - 22, { align: 'center', color: '#f87171', font: 'bold 11px sans-serif' });

        // Polarizer disc
        D.circle(ctx, polX, cy, discR, 'rgba(148,163,184,0.16)', '#94a3b8', 2.2);
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(polX, cy - discR * 0.75);
        ctx.lineTo(polX, cy + discR * 0.75);
        ctx.stroke();
        ctx.restore();
        D.text(ctx, 'Поляризатор', polX, cy + discR + 22, { align: 'center', color: '#cbd5e1', font: 'bold 12px sans-serif' });

        // 2) Between polarizer & analyzer: vertically polarized wave + vectors
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = polX + 8; x <= anaX - 8; x += 2) {
          const y = cy - Math.sin(x * 0.08 - phase) * ampMax;
          if (x === polX + 8) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
        for (let x = polX + 14; x < anaX - 12; x += 16) {
          const ey = Math.sin(x * 0.08 - phase) * ampMax;
          if (Math.abs(ey) > 6) {
            D.arrow(ctx, x, cy, x, cy - ey, '#38bdf8', 1.7);
          }
        }
        D.text(ctx, 'Поляризованный', (polX + anaX) * 0.5, cy - ampMax - 22, { align: 'center', color: '#38bdf8', font: 'bold 11px sans-serif' });

        // Analyzer disc (axis tilted by theta)
        D.circle(ctx, anaX, cy, discR, `rgba(56,189,248,${D.clamp(I / 120, 0.06, 0.65)})`, '#38bdf8', 2.4);
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(anaX - Math.sin(ang) * discR * 0.75, cy - Math.cos(ang) * discR * 0.75);
        ctx.lineTo(anaX + Math.sin(ang) * discR * 0.75, cy + Math.cos(ang) * discR * 0.75);
        ctx.stroke();
        ctx.restore();
        D.text(ctx, `Анализатор (θ=${angDeg}°)`, anaX, cy + discR + 22, { align: 'center', color: '#38bdf8', font: 'bold 12px sans-serif' });

        // 3) After analyzer: E-field vectors tilted by theta & attenuated by cos(theta)
        const cosA = Math.cos(ang);
        const ampAfter = ampMax * cosA;
        const projX = Math.sin(ang) * 0.65;
        const projY = Math.cos(ang);
        if (ampAfter > 1.5) {
          ctx.save();
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let x = anaX + 8; x <= detX - 12; x += 2) {
            const val = Math.sin(x * 0.08 - phase) * ampAfter;
            const px = x + val * projX;
            const py = cy - val * projY;
            if (x === anaX + 8) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
          for (let x = anaX + 14; x < detX - 16; x += 16) {
            const val = Math.sin(x * 0.08 - phase) * ampAfter;
            if (Math.abs(val) > 5) {
              D.arrow(ctx, x, cy, x + val * projX, cy - val * projY, '#fbbf24', 1.7);
            }
          }
        }

        // Detector screen on right
        const detAlpha = D.clamp(I / 100, 0.04, 0.95);
        D.roundRect(ctx, detX - 6, cy - 42, 16, 84, 4, `rgba(251,191,36,${detAlpha})`, '#fbbf24', 1.5);
        D.text(ctx, `${I.toFixed(0)}%`, detX + 2, cy + 60, { align: 'center', color: '#fbbf24', font: 'bold 11px sans-serif' });

        D.text(ctx, `Закон Малюса: I = I₀·cos²θ = ${I.toFixed(1)} %`, w * 0.5, 34, {
          align: 'center',
          color: '#fbbf24',
          font: narrow ? 'bold 13px sans-serif' : 'bold 15px sans-serif'
        });
        return;
      }

      // Interference (2 slits) or Diffraction grating (multi-slit) with animated Huygens wavelets
      const lam = p.lambda ?? 550; // nm
      const d = Math.max(0.2, p.slitDist ?? 1.0);
      const hue = D.clamp(270 - ((lam - 400) / 300) * 270, 0, 270);
      const col = `hsl(${hue}, 95%, 58%)`;
      const barrierX = narrow ? 130 : 175;
      const screenX = w - (narrow ? 138 : 175);
      const topY = 48;
      const botY = h - 32;
      const cy = (topY + botY) * 0.5;

      // Slit positions
      const slitGapPx = D.clamp(d * 28, 16, 62);
      const slits = mode === 'diffraction'
        ? [-2, -1, 0, 1, 2].map(k => cy + k * (slitGapPx * 0.55))
        : [cy - slitGapPx * 0.5, cy + slitGapPx * 0.5];

      // Wave spacing in px proportional to lambda
      const wavePx = D.clamp(lam / 18, 20, 42);
      const phaseOffset = (s.phase || 0) % wavePx;

      // Incoming plane wavefronts on left of barrier
      ctx.save();
      ctx.beginPath();
      ctx.rect(24, topY, barrierX - 24, botY - topY);
      ctx.clip();
      ctx.strokeStyle = `hsla(${hue}, 95%, 65%, 0.45)`;
      ctx.lineWidth = 2;
      for (let x = 24 + phaseOffset; x < barrierX; x += wavePx) {
        ctx.beginPath();
        ctx.moveTo(x, topY + 6);
        ctx.lineTo(x, botY - 6);
        ctx.stroke();
      }
      ctx.restore();

      // Expanding circular Huygens wavelets emerging from slits toward screen
      const maxR = Math.hypot(screenX - barrierX, (botY - topY) * 0.55);
      ctx.save();
      ctx.beginPath();
      ctx.rect(barrierX + 10, topY, screenX - barrierX - 10, botY - topY);
      ctx.clip();
      for (const sy of slits) {
        for (let r = phaseOffset; r < maxR; r += wavePx) {
          if (r < 3) continue;
          const alpha = D.clamp((1 - r / maxR) * 0.52, 0.06, 0.52);
          ctx.strokeStyle = `hsla(${hue}, 95%, 62%, ${alpha})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(barrierX + 10, sy, r, -Math.PI * 0.48, Math.PI * 0.48);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Barrier with cut slits
      ctx.fillStyle = '#475569';
      ctx.fillRect(barrierX, topY, 10, botY - topY);
      ctx.fillStyle = '#090e1a';
      for (const sy of slits) {
        ctx.fillRect(barrierX, sy - 4, 10, 8);
      }

      // Intensity pattern + curve on screen
      const barWidth = narrow ? 32 : 42;
      const curveMax = narrow ? 65 : 90;
      for (let y = topY; y < botY; y += 2) {
        const dy = (y - cy) / 140;
        const phase = (Math.PI * d * dy * 650) / Math.max(200, lam);
        const intensity = mode === 'diffraction'
          ? Math.pow(Math.cos(phase), 2) * Math.pow(Math.sin(phase * 0.25 + 1e-4) / (phase * 0.25 + 1e-4), 2)
          : Math.pow(Math.cos(phase), 2);
        ctx.fillStyle = `hsla(${hue}, 95%, 55%, ${D.clamp(intensity, 0.03, 1)})`;
        ctx.fillRect(screenX, y, barWidth, 2);
        ctx.fillStyle = `hsla(${hue}, 95%, 60%, 0.72)`;
        ctx.fillRect(screenX - intensity * curveMax, y, intensity * curveMax, 2);
      }

      D.text(ctx, mode === 'diffraction' ? 'Дифракционная решётка (волны Гюйгенса)' : 'Интерференция (опыт Юнга и волны Гюйгенса)', w * 0.5, 28, {
        align: 'center',
        color: col,
        font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif'
      });
    },
    telemetry(s, p) {
      if (p.mode === 'polarization') {
        const ang = ((p.angle ?? 30) * Math.PI) / 180;
        return [
          { label: 'Угол θ', value: `${p.angle ?? 30}°` },
          { label: 'cos²θ', value: `${(Math.cos(ang) ** 2).toFixed(3)}` },
          { label: 'Интенсивность I', value: `${((p.i0 ?? 100) * Math.cos(ang) ** 2).toFixed(1)} %` },
          { label: 'Закон', value: 'Малюса' }
        ];
      }
      const lam = p.lambda ?? 550;
      return [
        { label: 'Длина волны λ', value: `${lam} нм` },
        { label: 'Щели / период d', value: `${(p.slitDist ?? 1).toFixed(2)} мм` },
        { label: 'Цвет', value: lam < 490 ? 'Синий/Фиолет' : (lam < 580 ? 'Зелёный' : 'Красный') },
        { label: 'Условие max', value: 'Δ = k·λ' }
      ];
    }
  };

  // 43. photoelectric_compton: true 1D kinematics (a = sign(U)*|U|*k), stopping voltage turnaround, responsive layout
  R.photoelectric_compton = {
    _cv: 0.68, // normalized gap units per s per sqrt(eV)
    _spawnElectron(e, ekMax, idx, total) {
      const frac = 0.35 + 0.65 * ((idx + 0.5) / Math.max(1, total));
      e.u = 0;
      e.ek0 = Math.max(0.05, ekMax * frac);
      e.v = this._cv * Math.sqrt(e.ek0);
      e.wait = 0;
    },
    init(s, p) {
      const lam = p.lambda ?? 400;
      const A = Number(p.workFunc ?? 2.2);
      const ekMax = Math.max(0, 1240 / Math.max(150, lam) - A);
      s.electrons = Array.from({ length: 14 }, (_, i) => {
        const frac = 0.35 + 0.65 * ((i + 0.5) / 14);
        const ek0 = Math.max(0.05, ekMax * frac);
        return {
          u: (i / 14) * 0.85,
          yFrac: 0.14 + ((i * 37) % 100) / 100 * 0.72,
          ek0,
          v: ekMax > 0 ? this._cv * Math.sqrt(ek0) : 0,
          wait: (i % 5) * 0.08
        };
      });
    },
    update(s, dt, p) {
      const lam = p.lambda ?? 400; // nm
      const A = Number(p.workFunc ?? 2.2); // eV
      const E = 1240 / Math.max(150, lam); // eV
      const U = p.voltage ?? 0; // V
      const ekMax = E - A;
      const k = 0.5 * this._cv * this._cv; // exact energy-consistent constant: |U| == ek0 turns at u=1
      const a = Math.sign(U) * Math.abs(U) * k;

      s.electrons.forEach((e, idx) => {
        if (ekMax <= 0) {
          e.u = 0;
          e.v = 0;
          return;
        }
        if (e.wait > 0) {
          e.wait = Math.max(0, e.wait - dt);
          if (e.wait === 0) this._spawnElectron(e, ekMax, idx, s.electrons.length);
          return;
        }
        // True 1D kinematics: u' = v*dt + 0.5*a*dt^2, v' = v + a*dt
        e.u += e.v * dt + 0.5 * a * dt * dt;
        e.v += a * dt;

        // Reached anode (u >= 1) or returned back to cathode (u <= 0 when decelerated)
        if (e.u >= 1) {
          e.u = 0;
          e.wait = 0.06;
        } else if (e.u <= 0 && e.v < 0) {
          e.u = 0;
          e.wait = 0.12;
        }
      });
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const narrow = w < 640;
      const lam = p.lambda ?? 400;
      const A = Number(p.workFunc ?? 2.2);
      const E = 1240 / Math.max(150, lam);
      const ekMax = Math.max(0, E - A);
      const U = p.voltage ?? 0;
      const inten = p.intensity ?? 70;
      const current = ekMax > 0 && (ekMax + U > 0) ? (inten * Math.min(1, (ekMax + U) / 2)) : 0;

      // Responsive tube & telemetry box
      const tubeX = narrow ? 46 : 68;
      const tubeY = 64;
      const tubeH = narrow ? 204 : 222;
      const tubeW = narrow ? Math.round(w * 0.52) : Math.min(340, Math.round(w * 0.50));
      const cathX = tubeX + 22;
      const anodeX = tubeX + tubeW - 22;
      const gapSpan = Math.max(40, anodeX - cathX - 16);

      D.roundRect(ctx, tubeX, tubeY, tubeW, tubeH, 34, 'rgba(15,23,42,0.88)', '#64748b', 2);
      // Cathode (left) and Anode (right) plates
      D.roundRect(ctx, cathX - 7, tubeY + 30, 14, tubeH - 60, 4, '#94a3b8', '#fff', 1);
      D.roundRect(ctx, anodeX - 7, tubeY + 30, 14, tubeH - 60, 4, '#fbbf24', '#fff', 1);
      D.text(ctx, 'К', cathX, tubeY + tubeH - 12, { align: 'center', color: '#cbd5e1', font: 'bold 11px sans-serif' });
      D.text(ctx, 'А', anodeX, tubeY + tubeH - 12, { align: 'center', color: '#fbbf24', font: 'bold 11px sans-serif' });

      // Polarity & accelerating/stopping field arrow
      if (Math.abs(U) > 0.05) {
        D.text(ctx, U >= 0 ? '−' : '+', cathX, tubeY + 20, { align: 'center', color: U >= 0 ? '#38bdf8' : '#f87171', font: 'bold 13px sans-serif' });
        D.text(ctx, U >= 0 ? '+' : '−', anodeX, tubeY + 20, { align: 'center', color: U >= 0 ? '#f87171' : '#38bdf8', font: 'bold 13px sans-serif' });
      }

      // Photons hitting cathode
      const hue = D.clamp(270 - ((lam - 250) / 450) * 270, 0, 270);
      const pCol = `hsl(${hue},95%,60%)`;
      for (let i = 0; i < 4; i++) {
        const py1 = tubeY + 24 + i * 38;
        const py2 = tubeY + 46 + i * 38;
        D.arrow(ctx, 10, py1, cathX - 9, py2, pCol, 2.3);
      }

      // Photoelectrons inside tube
      if (ekMax > 0) {
        const cnt = Math.max(1, Math.round((inten / 100) * s.electrons.length));
        for (let i = 0; i < cnt; i++) {
          const e = s.electrons[i];
          if (e.wait > 0) continue;
          const ex = cathX + 8 + D.clamp(e.u, 0, 1) * gapSpan;
          const ey = tubeY + 36 + e.yFrac * (tubeH - 72);
          const returning = e.v < 0;
          D.circle(ctx, ex, ey, 5, returning ? '#f87171' : '#38bdf8', '#fff', 1);
        }
        if (U < 0 && Math.abs(U) >= ekMax) {
          D.text(ctx, 'Запирающее поле: e⁻ возвращаются на катод!', tubeX + tubeW * 0.5, tubeY + tubeH + 22, {
            align: 'center',
            color: '#f87171',
            font: 'bold 11px sans-serif'
          });
        }
      } else {
        D.text(ctx, 'hν < A_вых: фотоэффект не идёт!', tubeX + tubeW * 0.5, tubeY + tubeH * 0.5, {
          align: 'center',
          color: '#f87171',
          font: narrow ? 'bold 12px sans-serif' : 'bold 13px sans-serif'
        });
      }

      // Right info panel (responsive to w=584)
      const boxX = tubeX + tubeW + (narrow ? 12 : 20);
      const boxW = Math.max(150, w - boxX - (narrow ? 14 : 22));
      D.roundRect(ctx, boxX, tubeY, boxW, tubeH, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      const tx = boxX + 12;
      const fnt = narrow ? 'bold 12px sans-serif' : 'bold 13px sans-serif';
      D.text(ctx, `E_фот = ${E.toFixed(2)} эВ`, tx, tubeY + 34, { color: '#38bdf8', font: fnt });
      D.text(ctx, `A_вых = ${A.toFixed(2)} эВ`, tx, tubeY + 66, { color: '#cbd5e1', font: narrow ? '12px sans-serif' : '13px sans-serif' });
      D.text(ctx, `E_k,max = ${ekMax.toFixed(2)} эВ`, tx, tubeY + 98, { color: '#34d399', font: fnt });
      D.text(ctx, `U = ${U.toFixed(1)} В`, tx, tubeY + 130, { color: U < 0 ? '#f87171' : '#93c5fd', font: fnt });
      D.text(ctx, `Фототок ≈ ${current.toFixed(1)} мкА`, tx, tubeY + 162, { color: '#fbbf24', font: fnt });
      if (p.mode === 'compton') {
        const lamDB = ekMax > 0 ? (1.226 / Math.sqrt(ekMax)).toFixed(2) : '—';
        D.text(ctx, `λ_дБ ≈ ${lamDB} нм`, tx, tubeY + 190, { color: '#a855f7', font: '12px sans-serif' });
      } else {
        D.text(ctx, `U_з = -${ekMax.toFixed(2)} В`, tx, tubeY + 190, { color: '#cbd5e1', font: '12px sans-serif' });
      }

      D.text(ctx, 'Фотоэффект: hν = A_вых + E_k,max', w * 0.5, 32, {
        align: 'center',
        color: '#e2e8f0',
        font: narrow ? 'bold 13px sans-serif' : 'bold 15px sans-serif'
      });
    },
    telemetry(s, p) {
      const lam = p.lambda ?? 400, A = Number(p.workFunc ?? 2.2);
      const E = 1240 / Math.max(150, lam);
      const ekMax = Math.max(0, E - A);
      return [
        { label: 'Энергия hν', value: `${E.toFixed(2)} эВ` },
        { label: 'Работа выхода A', value: `${A.toFixed(2)} эВ` },
        { label: 'Макс. E_k', value: `${ekMax.toFixed(2)} эВ` },
        { label: 'Красная граница', value: `${(1240 / Math.max(0.1, A)).toFixed(0)} нм` }
      ];
    }
  };

  // 44. atom_bohr: continuous hyperbolic Rutherford scattering, Bohr orbits + animated wavy photon emission/absorption
  R.atom_bohr = {
    _spawnAlpha(idx, total, h) {
      // Spread impact parameters from near-head-on to outer grazing
      const table = [-82, -54, -32, -16, -6, 6, 16, 32, 54, 82, -42, 42, -22, 22];
      const b = table[idx % table.length] * (h / 440);
      return {
        x: 24 - (idx * 38),
        y: h * 0.5 + b,
        vx: 220,
        vy: 0,
        b,
        trail: []
      };
    },
    init(s, p, w, h) {
      s.ang = 0;
      const n0 = Math.round(p.orbitN ?? 2);
      s._lastN = n0;
      s._rOrb = n0;
      s._photon = null;
      s.alphas = Array.from({ length: 14 }, (_, i) => this._spawnAlpha(i, 14, h || 440));
    },
    _triggerTransition(s, oldN, newN) {
      if (oldN === newN) return;
      s._photon = {
        fromN: oldN,
        toN: newN,
        absorb: newN > oldN,
        prog: 0,
        color: transitionPhotonColor(oldN, newN),
        dE: Math.abs(-13.6 / (newN * newN) - (-13.6 / (oldN * oldN)))
      };
      s._lastTransition = s._photon;
    },
    onParamChange(s, key, val) {
      if (key === 'orbitN') {
        const nextN = Math.round(val);
        if (s._lastN !== undefined && nextN !== s._lastN) {
          this._triggerTransition(s, s._lastN, nextN);
          s._lastN = nextN;
        }
      }
    },
    update(s, dt, p, w, h) {
      s.ang += dt * 2.2;
      const mode = p.mode || 'bohr';

      if (mode === 'rutherford') {
        const cx = w * 0.52;
        const cy = h * 0.52;
        const K = 1.95e6; // Coulomb strength for Au nucleus
        const sub = 4;
        const hdt = dt / sub;
        s.alphas.forEach((a, idx) => {
          for (let step = 0; step < sub; step++) {
            const dx = a.x - cx;
            const dy = a.y - cy;
            const r2 = Math.max(144, dx * dx + dy * dy);
            const r3 = r2 * Math.sqrt(r2);
            const ax = (K * dx) / r3;
            const ay = (K * dy) / r3;
            a.vx += ax * hdt;
            a.vy += ay * hdt;
            a.x += a.vx * hdt;
            a.y += a.vy * hdt;
          }
          if (a.x > 20) {
            a.trail.push({ x: a.x, y: a.y });
            if (a.trail.length > 42) a.trail.shift();
          }
          if (a.x < -30 || a.x > w + 20 || a.y < 10 || a.y > h - 10) {
            const fresh = this._spawnAlpha(idx, s.alphas.length, h);
            a.x = 22;
            a.y = cy + fresh.b;
            a.vx = 220;
            a.vy = 0;
            a.trail = [];
          }
        });
        return;
      }

      // Bohr mode: detect orbitN changes & animate photon + radius transition
      const n = Math.round(p.orbitN ?? 2);
      if (s._lastN !== undefined && n !== s._lastN) {
        this._triggerTransition(s, s._lastN, n);
        s._lastN = n;
      }
      if (s._rOrb === undefined) s._rOrb = n;
      s._rOrb = D.lerp(s._rOrb, n, Math.min(1, dt * 8));

      if (s._photon) {
        s._photon.prog += dt * 1.15;
        if (s._photon.prog >= 1) {
          s._photon = null;
        }
      }
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'bohr';
      const narrow = w < 640;

      if (mode === 'scale') {
        const cy = h * 0.5;
        const exp = p.scaleExp ?? -10;
        const labels = {
          '-15': 'Протон / Ядро (~10⁻¹⁵ м)',
          '-14': 'Атомное ядро (~10⁻¹⁴ м)',
          '-10': 'Атом углерода (~1.5×10⁻¹⁰ м)',
          '-9': 'Молекула ДНК (~2×10⁻⁹ м)',
          '-6': 'Бактерия (~1 мкм = 10⁻⁶ м)',
          '-3': 'Лист бумаги (~0.1 мм)',
          '0': 'Человек / Метр (10⁰ м)'
        };
        const maxR = Math.min(w, h) * 0.36;
        const r = D.clamp(24 + (exp + 15) * (maxR / 18), 20, maxR);
        D.circle(ctx, w * 0.5, cy, r, 'rgba(56,189,248,0.2)', '#38bdf8', 2.5);
        D.text(ctx, `Масштаб: 10^(${exp}) м`, w * 0.5, 48, { align: 'center', color: '#fbbf24', font: 'bold 17px sans-serif' });
        D.text(ctx, labels[String(exp)] || `Объект размером ~10^(${exp}) м`, w * 0.5, h - 42, { align: 'center', color: '#34d399', font: 'bold 14px sans-serif' });
        return;
      }

      if (mode === 'rutherford') {
        const cx = w * 0.52;
        const cy = h * 0.52;
        // Gold nucleus glow & core
        D.circle(ctx, cx, cy, 26, 'rgba(251,191,36,0.18)', null, 0);
        D.circle(ctx, cx, cy, 13, '#fbbf24', '#fef08a', 2);
        D.text(ctx, 'Au (+79e)', cx, cy + 28, { align: 'center', color: '#fbbf24', font: 'bold 11px sans-serif' });

        // Moving α-particles with hyperbolic trails
        for (const a of s.alphas) {
          if (a.trail.length > 1) {
            ctx.save();
            ctx.strokeStyle = Math.abs(a.b) < 26 ? 'rgba(248,113,113,0.7)' : 'rgba(56,189,248,0.55)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            a.trail.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
            ctx.stroke();
            ctx.restore();
          }
          if (a.x >= 16) {
            D.circle(ctx, a.x, a.y, 4.5, Math.abs(a.b) < 26 ? '#f87171' : '#38bdf8', '#fff', 1);
          }
        }

        D.text(ctx, 'Источник α-частиц', 22, cy - 110, { color: '#38bdf8', font: 'bold 11px sans-serif' });
        D.text(ctx, 'Опыт Резерфорда: рассеяние α-частиц на ядре золота', w * 0.5, 30, {
          align: 'center',
          color: '#fbbf24',
          font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif'
        });
        return;
      }

      // Bohr atom orbits n=1..4 (responsive)
      const cx = w * (narrow ? 0.34 : 0.36);
      const cy = h * 0.52;
      const n = Math.round(p.orbitN ?? 2);
      const rStep = Math.min(36, Math.floor((Math.min(cx - 24, cy - 36)) / 4.2));

      D.circle(ctx, cx, cy, 11, '#ef4444', '#fca5a5', 2);
      for (let k = 1; k <= 4; k++) {
        D.circle(ctx, cx, cy, k * rStep, null, k === n ? '#34d399' : 'rgba(148,163,184,0.3)', k === n ? 2.2 : 1.2);
      }

      const rCur = (s._rOrb ?? n) * rStep;
      const eAng = s.ang / Math.max(1, n);
      const ex = cx + Math.cos(eAng) * rCur;
      const ey = cy + Math.sin(eAng) * rCur;

      // Animated wavy colored photon transitioning to/from the electron
      if (s._photon) {
        const ph = s._photon;
        const dirX = Math.cos(eAng + 0.35);
        const dirY = Math.sin(eAng + 0.35);
        const outerX = ex + dirX * 95;
        const outerY = ey + dirY * 95;
        const segLen = 58;
        if (ph.absorb) {
          // Moves inward toward electron
          const headX = D.lerp(outerX, ex, ph.prog);
          const headY = D.lerp(outerY, ey, ph.prog);
          const tailX = headX + dirX * segLen;
          const tailY = headY + dirY * segLen;
          drawWavyPhotonArrow(ctx, tailX, tailY, headX, headY, ph.color, s.ang * 5);
        } else {
          // Emitted outward from electron
          const tailX = D.lerp(ex, outerX, ph.prog);
          const tailY = D.lerp(ey, outerY, ph.prog);
          const headX = tailX + dirX * segLen;
          const headY = tailY + dirY * segLen;
          drawWavyPhotonArrow(ctx, tailX, tailY, headX, headY, ph.color, s.ang * 5);
        }
      }

      D.circle(ctx, ex, ey, 7, '#38bdf8', '#fff', 1.5);

      const En = -13.6 / (n * n);
      const boxX = w * (narrow ? 0.61 : 0.64);
      const boxW = w - boxX - 18;
      D.roundRect(ctx, boxX, 66, boxW, 214, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      const tx = boxX + 14;
      D.text(ctx, `Уровень n = ${n}`, tx, 100, { color: '#34d399', font: 'bold 15px sans-serif' });
      D.text(ctx, `E_n = ${En.toFixed(2)} эВ`, tx, 132, { color: '#fbbf24', font: 'bold 14px sans-serif' });
      D.text(ctx, `Радиус r_n = ${n * n}·r₁`, tx, 164, { color: '#38bdf8', font: '13px sans-serif' });

      if (s._lastTransition) {
        const tr = s._lastTransition;
        const act = tr.absorb ? 'Поглощение фотона' : 'Излучение фотона';
        D.text(ctx, act, tx, 202, { color: tr.color, font: 'bold 12px sans-serif' });
        D.text(ctx, `n=${tr.fromN}→${tr.toN} (ΔE=${tr.dE.toFixed(2)} эВ)`, tx, 224, { color: '#e2e8f0', font: '12px sans-serif' });
      } else {
        D.text(ctx, 'Смените n для перехода', tx, 208, { color: '#94a3b8', font: '12px sans-serif' });
      }

      D.text(ctx, 'Квантовые орбиты и переходы атома Бора', w * 0.5, 30, {
        align: 'center',
        color: '#e2e8f0',
        font: narrow ? 'bold 13px sans-serif' : 'bold 14px sans-serif'
      });
    },
    telemetry(s, p) {
      const n = Math.round(p.orbitN ?? 2);
      return [
        { label: 'Орбита n', value: `${n}` },
        { label: 'Энергия E_n', value: `${(-13.6 / (n * n)).toFixed(2)} эВ` },
        { label: 'Радиус r_n', value: `${(n * n * 0.053).toFixed(3)} нм` },
        { label: 'Постулаты', value: 'Н. Бор (1913)' }
      ];
    }
  };

  // 45. nuclear_physics: nucleus Z/N, radioactive decay (10x10 grid + curve), chain fission with moving neutrons & boron rods
  R.nuclear_physics = {
    _initReactor(s, w, h) {
      const narrow = w < 640;
      const rx = narrow ? 30 : 80;
      const ry = 54;
      const rw = w - rx * 2;
      const rh = h - 118;
      const cols = 6, rows = 3;
      const nuclei = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          nuclei.push({
            x: rx + (c + 0.5) * (rw / cols) + ((r % 2) * 10 - 5),
            y: ry + 48 + r * ((rh - 66) / rows),
            alive: true,
            regen: 0
          });
        }
      }
      const neutrons = [];
      for (let i = 0; i < 4; i++) {
        const ang = (i * 1.4) + 0.3;
        neutrons.push({
          x: rx + 30 + i * (rw / 5),
          y: ry + rh * 0.65,
          vx: Math.cos(ang) * 125,
          vy: Math.sin(ang) * 125
        });
      }
      s.reactor = { nuclei, neutrons, fragments: [], flashes: [], absorbed: 0, splits: 0, rate: 4 };
    },
    init(s, p, w, h) {
      s.tDec = 0;
      s.fissions = 1;
      // Pre-shuffled 10x10 decay order for 100 nuclei
      const arr = Array.from({ length: 100 }, (_, i) => i);
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      s.decayOrder = arr;
      this._initReactor(s, w || 700, h || 440);
    },
    update(s, dt, p, w, h) {
      s.tDec = (s.tDec + dt) % 18;
      if (p.mode !== 'fission') return;

      if (!s.reactor) this._initReactor(s, w, h);
      const rc = s.reactor;
      const rods = p.rods ?? 50;
      const kEff = 1.6 - rods * 0.012;
      s.fissions = D.clamp(s.fissions * Math.pow(kEff, dt * 1.4), 1, 500);

      const narrow = w < 640;
      const rx = narrow ? 30 : 80;
      const ry = 54;
      const rw = w - rx * 2;
      const rh = h - 118;
      const rodH = (rods / 100) * (rh - 24);
      const rodXs = [0.2, 0.4, 0.6, 0.8].map(f => rx + rw * f - 7);

      // Replenish fissioned U-235 nuclei smoothly so simulation remains continuous
      for (const nuc of rc.nuclei) {
        if (!nuc.alive) {
          nuc.regen -= dt;
          if (nuc.regen <= 0) nuc.alive = true;
        }
      }

      // Move neutrons & check collisions with boron rods and U-235 nuclei
      const nextNeutrons = [];
      for (const n of rc.neutrons) {
        n.x += n.vx * dt;
        n.y += n.vy * dt;

        // Bounce softly off reactor walls (escape with small probability if too many)
        if (n.x < rx + 8) { n.x = rx + 8; n.vx = Math.abs(n.vx); }
        if (n.x > rx + rw - 8) { n.x = rx + rw - 8; n.vx = -Math.abs(n.vx); }
        if (n.y < ry + 8) { n.y = ry + 8; n.vy = Math.abs(n.vy); }
        if (n.y > ry + rh - 8) { n.y = ry + rh - 8; n.vy = -Math.abs(n.vy); }

        // Check boron control rod absorption
        let absorbed = false;
        if (rodH > 6) {
          for (const bx of rodXs) {
            if (n.x >= bx - 3 && n.x <= bx + 17 && n.y >= ry + 4 && n.y <= ry + 4 + rodH) {
              absorbed = true;
              rc.absorbed++;
              rc.flashes.push({ x: n.x, y: n.y, r: 4, maxR: 18, life: 0.4, color: '#a855f7' });
              break;
            }
          }
        }
        if (absorbed) continue;

        // Check U-235 fission collision
        let hitNucleus = false;
        for (const nuc of rc.nuclei) {
          if (!nuc.alive) continue;
          if (Math.hypot(n.x - nuc.x, n.y - nuc.y) < 16) {
            nuc.alive = false;
            nuc.regen = 2.6;
            hitNucleus = true;
            rc.splits++;
            rc.flashes.push({ x: nuc.x, y: nuc.y, r: 6, maxR: 34, life: 0.55, color: '#fbbf24' });

            // 2 recoiling fission fragments
            const fragAng = Math.random() * Math.PI * 2;
            for (const sgn of [-1, 1]) {
              rc.fragments.push({
                x: nuc.x,
                y: nuc.y,
                vx: Math.cos(fragAng) * 55 * sgn,
                vy: Math.sin(fragAng) * 55 * sgn,
                life: 1.0
              });
            }

            // Release 2-3 new neutrons
            const count = Math.random() < 0.55 ? 2 : 3;
            for (let k = 0; k < count; k++) {
              if (nextNeutrons.length + rc.neutrons.length < 44) {
                const a = Math.random() * Math.PI * 2;
                const spd = 115 + Math.random() * 45;
                nextNeutrons.push({
                  x: nuc.x + Math.cos(a) * 14,
                  y: nuc.y + Math.sin(a) * 14,
                  vx: Math.cos(a) * spd,
                  vy: Math.sin(a) * spd
                });
              }
            }
            break;
          }
        }
        if (!hitNucleus) nextNeutrons.push(n);
      }

      // Spontaneous thermal neutron if core empties out
      if (nextNeutrons.length < 2) {
        const a = Math.random() * Math.PI * 2;
        nextNeutrons.push({
          x: rx + rw * (0.25 + Math.random() * 0.5),
          y: ry + rh * 0.85,
          vx: Math.cos(a) * 120,
          vy: -Math.abs(Math.sin(a) * 120) - 40
        });
      }
      rc.neutrons = nextNeutrons.slice(0, 44);

      // Update fragments & flashes
      rc.fragments = rc.fragments.filter(f => {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.life -= dt * 0.9;
        return f.life > 0;
      });
      rc.flashes = rc.flashes.filter(fl => {
        fl.life -= dt;
        fl.r = D.lerp(fl.maxR, 4, Math.max(0, fl.life / 0.55));
        return fl.life > 0;
      });
    },
    draw(ctx, s, p, w, h) {
      D.clear(ctx, w, h);
      D.grid(ctx, w, h, 40);
      const mode = p.mode || 'nucleus';
      const narrow = w < 640;

      if (mode === 'decay') {
        const T12 = Math.max(0.5, p.halfLife ?? 3);
        const N0 = 1000;
        const N = N0 * Math.pow(0.5, s.tDec / T12);
        const alive100 = Math.round(100 * Math.pow(0.5, s.tDec / T12));

        // Left: 10x10 grid of 100 nuclei
        const pad = narrow ? 16 : 26;
        const gridBoxW = narrow ? 176 : 210;
        const gridBoxH = Math.min(250, h - 80);
        const gy = 54;
        D.roundRect(ctx, pad, gy, gridBoxW, gridBoxH, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
        D.text(ctx, `Ядра: ${alive100}/100`, pad + gridBoxW * 0.5, gy + 22, { align: 'center', color: '#38bdf8', font: 'bold 12px sans-serif' });

        const cellSize = narrow ? 13 : 16;
        const cellGap = 2.5;
        const gridSpan = 10 * cellSize + 9 * cellGap;
        const gx0 = pad + (gridBoxW - gridSpan) * 0.5;
        const gy0 = gy + 34;
        const order = s.decayOrder || [];

        for (let idx = 0; idx < 100; idx++) {
          const r = Math.floor(idx / 10);
          const c = idx % 10;
          const cx = gx0 + c * (cellSize + cellGap) + cellSize * 0.5;
          const cy = gy0 + r * (cellSize + cellGap) + cellSize * 0.5;
          const active = (order[idx] ?? idx) < alive100;
          D.circle(ctx, cx, cy, cellSize * 0.42, active ? '#38bdf8' : '#334155', active ? '#bae6fd' : '#475569', 1);
        }

        // Right: N(t) exponential decay curve
        const gx = pad + gridBoxW + (narrow ? 12 : 20);
        const gw = Math.max(200, w - gx - pad);
        const gh = gridBoxH;
        D.roundRect(ctx, gx, gy, gw, gh, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);

        const px0 = gx + 36, py0 = gy + 44;
        const pw = gw - 52, ph = gh - 72;
        ctx.save();
        ctx.strokeStyle = 'rgba(148,163,184,0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px0, py0);
        ctx.lineTo(px0, py0 + ph);
        ctx.lineTo(px0 + pw, py0 + ph);
        ctx.stroke();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const tv = (i / 80) * 18;
          const nv = N0 * Math.pow(0.5, tv / T12);
          const px = px0 + (tv / 18) * pw;
          const py = py0 + ph - (nv / N0) * ph;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();

        const dotX = px0 + (s.tDec / 18) * pw;
        const dotY = py0 + ph - (N / N0) * ph;
        D.circle(ctx, dotX, dotY, 6.5, '#fbbf24', '#fff', 2);
        D.text(ctx, `N(t) = N₀·2^(-t/T) = ${N.toFixed(0)}`, gx + 14, gy + 24, {
          color: '#fbbf24',
          font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif'
        });
        D.text(ctx, 'Закон радиоактивного распада', w * 0.5, 30, { align: 'center', color: '#e2e8f0', font: 'bold 14px sans-serif' });
        return;
      }

      if (mode === 'fission') {
        if (!s.reactor) this._initReactor(s, w, h);
        const rc = s.reactor;
        const rods = p.rods ?? 50;
        const kEff = 1.6 - rods * 0.012;
        const rx = narrow ? 30 : 80;
        const ry = 54;
        const rw = w - rx * 2;
        const rh = h - 118;

        D.text(ctx, 'Цепная реакция деления U-235 и борные стержни', w * 0.5, 30, {
          align: 'center',
          color: '#38bdf8',
          font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif'
        });

        // Reactor core vessel
        D.roundRect(ctx, rx, ry, rw, rh, 12, 'rgba(15,23,42,0.9)', '#38bdf8', 2);

        // Boron control rods
        const rodH = (rods / 100) * (rh - 24);
        for (const f of [0.2, 0.4, 0.6, 0.8]) {
          const bx = rx + rw * f - 7;
          D.roundRect(ctx, bx, ry + 4, 14, Math.max(4, rodH), 4, '#475569', '#cbd5e1', 1.2);
        }

        // U-235 nuclei
        for (const nuc of rc.nuclei) {
          if (!nuc.alive) continue;
          D.circle(ctx, nuc.x, nuc.y, 11, '#1d4ed8', '#93c5fd', 1.8);
          D.text(ctx, 'U', nuc.x, nuc.y + 4, { align: 'center', color: '#fff', font: 'bold 10px sans-serif' });
        }

        // Recoiling fission fragments
        for (const f of rc.fragments) {
          D.circle(ctx, f.x, f.y, 6.5, `rgba(52,211,153,${D.clamp(f.life, 0, 1)})`, '#fff', 1);
        }

        // Energy & rod absorption flashes
        for (const fl of rc.flashes) {
          const alpha = D.clamp(fl.life * 1.8, 0, 0.9);
          ctx.save();
          ctx.strokeStyle = fl.color;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Moving neutrons
        for (const n of rc.neutrons) {
          D.circle(ctx, n.x, n.y, 3.8, '#fde047', '#fff', 1);
        }

        // Footer readouts
        const footY = ry + rh + 24;
        D.text(ctx, `Реактор: k_эфф = ${kEff.toFixed(2)}`, rx + 10, footY, {
          color: kEff > 1.05 ? '#f87171' : (kEff < 0.92 ? '#38bdf8' : '#34d399'),
          font: 'bold 14px sans-serif'
        });
        D.text(ctx, `Делений: ${rc.splits}  |  Поглощено бором: ${rc.absorbed}`, rx + rw - 10, footY, {
          align: 'right',
          color: '#fbbf24',
          font: narrow ? '11px sans-serif' : '13px sans-serif'
        });
        return;
      }

      // Nucleus builder Z & N (responsive)
      const Z = Math.round(p.Z ?? 6);
      const Nn = Math.round(p.N ?? 6);
      const A = Z + Nn;
      const cx = w * (narrow ? 0.28 : 0.34);
      const cy = h * 0.52;
      for (let i = 0; i < Math.min(42, A); i++) {
        const ang = i * 2.399;
        const r = Math.sqrt(i) * (narrow ? 8 : 9.5);
        D.circle(ctx, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, narrow ? 7 : 8, i < Z ? '#ef4444' : '#94a3b8', '#fff', 1);
      }
      const dm = Z * 1.00728 + Nn * 1.00866 - (A - 0.0085 * A);
      const Ebind = Math.max(0, dm * 931.5);
      const boxX = w * (narrow ? 0.54 : 0.56);
      const boxW = w - boxX - 18;
      D.roundRect(ctx, boxX, 74, boxW, 206, 10, 'rgba(15,23,42,0.88)', '#334155', 1.5);
      const tx = boxX + 14;
      D.text(ctx, `Протонов Z = ${Z}  |  Нейтронов N = ${Nn}`, tx, 114, { color: '#e2e8f0', font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif' });
      D.text(ctx, `Массовое число A = ${A}`, tx, 148, { color: '#38bdf8', font: narrow ? 'bold 13px sans-serif' : 'bold 14px sans-serif' });
      D.text(ctx, `Энергия связи E_св ≈ ${Ebind.toFixed(1)} МэВ`, tx, 182, { color: '#34d399', font: narrow ? 'bold 12px sans-serif' : 'bold 14px sans-serif' });
      D.text(ctx, `E_св/A ≈ ${(Ebind / Math.max(1, A)).toFixed(2)} МэВ/нукл`, tx, 216, { color: '#fbbf24', font: '13px sans-serif' });
    },
    telemetry(s, p) {
      if (p.mode === 'decay') {
        const T12 = Math.max(0.5, p.halfLife ?? 3);
        const N = 1000 * Math.pow(0.5, s.tDec / T12);
        return [
          { label: 'Полураспад T₁/₂', value: `${T12.toFixed(1)} с` },
          { label: 'Время t', value: `${s.tDec.toFixed(1)} с` },
          { label: 'Осталось N(t)', value: `${N.toFixed(0)} из 1000` },
          { label: 'Распад %', value: `${((1 - N / 1000) * 100).toFixed(1)} %` }
        ];
      }
      if (p.mode === 'fission') {
        const rods = p.rods ?? 50;
        const kEff = 1.6 - rods * 0.012;
        const rc = s.reactor || { splits: 0, absorbed: 0 };
        return [
          { label: 'Стержни бора', value: `${rods} %` },
          { label: 'k_эфф', value: `${kEff.toFixed(2)}` },
          { label: 'Делений U-235', value: `${rc.splits}` },
          { label: 'Поглощено n', value: `${rc.absorbed}` }
        ];
      }
      const Z = Math.round(p.Z ?? 6), Nn = Math.round(p.N ?? 6), A = Z + Nn;
      return [
        { label: 'Заряд ядра Z', value: `${Z}` },
        { label: 'Нейтроны N', value: `${Nn}` },
        { label: 'Масс. число A', value: `${A}` },
        { label: 'Режим', value: p.mode || 'nucleus' }
      ];
    }
  };
})();
