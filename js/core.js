/* 共用：縮放、特效粒子、音效、提示 */
(function () {
  const $ = s => document.querySelector(s);
  const R = (a, b) => a + Math.random() * (b - a);
  ZL.$ = $; ZL.R = R;

  /* ---------- 縮放：遊戲內容固定 1280×720，背景延伸到整個螢幕 ---------- */
  const stage = $('#stage'), V = ZL.V = { s: 1, OX: 0, OY: 0, VW: 1280, VH: 720 };
  const hooks = [];
  ZL.onResize = f => { hooks.push(f); f(V); };
  let rotDismissed = false;
  function fit() {
    const s = Math.min(innerWidth / 1280, innerHeight / 720);
    V.s = s; V.VW = innerWidth / s; V.VH = innerHeight / s;
    V.OX = Math.max(0, (V.VW - 1280) / 2); V.OY = Math.max(0, (V.VH - 720) / 2);
    stage.style.transform = `translate(-50%,-50%) scale(${s})`;
    stage.style.setProperty('--ox', V.OX + 'px'); stage.style.setProperty('--oy', V.OY + 'px');
    V.k = Math.min(1.5, s * (devicePixelRatio || 1));
    $('#rotate').classList.toggle('on', innerHeight > innerWidth && !rotDismissed);
    hooks.forEach(f => f(V));
  }
  addEventListener('resize', fit);
  $('#rotGo').onclick = () => { rotDismissed = true; fit(); };
  ZL.fit = fit;

  /* ---------- 特效畫布 ---------- */
  const cv = $('#fx'), cx = cv.getContext('2d');
  hooks.push(v => {
    Object.assign(cv.style, { left: -v.OX + 'px', top: -v.OY + 'px', width: v.VW + 'px', height: v.VH + 'px' });
    cv.width = Math.round(v.VW * v.k); cv.height = Math.round(v.VH * v.k);
    cx.setTransform(v.k, 0, 0, v.k, v.k * v.OX, v.k * v.OY);
  });
  const parts = [];
  /* 玩家設定（存在這支手機） */
  const SET = ZL.SET = Object.assign({ sound: true, fx: 'high', bspeed: 1.6, autoplay: false }, (() => { try { return JSON.parse(localStorage.getItem('zl-set') || '{}'); } catch (e) { return {}; } })());
  ZL.saveSet = () => { try { localStorage.setItem('zl-set', JSON.stringify(SET)); } catch (e) {} if (ZL.SFX) ZL.SFX.muted = !SET.sound; };
  const FX = ZL.FX = { ambient: 0, shake: 0 };
  const q = () => SET.fx === 'low' ? 0.35 : 1;
  FX.spark = (x, y, n, col, sp = [3, 12], life = [0.4, 1], g = 0.12) => {
    n = Math.round(n * q());
    for (let i = 0; i < n; i++) {
      const a = R(0, Math.PI * 2), s = R(sp[0], sp[1]);
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: R(life[0], life[1]), r: R(1, 2.6), col, g, drag: 0.93, k: 's' });
    }
  };
  FX.ember = (x, y, col) => parts.push({ x, y, vx: R(-0.3, 0.3), vy: R(-1.3, -0.4), t: 0, life: R(2.5, 6), r: R(1, 2.6), col: col || (Math.random() < 0.8 ? '255,186,104' : '150,240,200'), g: -0.004, drag: 0.996, k: 'e' });
  FX.rise = (x, y, n, col) => { n = Math.round(n * q()); for (let i = 0; i < n; i++) parts.push({ x: x + R(-120, 120), y: y + R(-20, 60), vx: R(-0.4, 0.4), vy: R(-6, -2), t: 0, life: R(0.8, 1.8), r: R(1.2, 3), col, g: -0.02, drag: 0.985, k: 'e' }); };
  FX.clear = () => { parts.length = 0; };
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000), f = dt * 60; last = now;
    cx.clearRect(-V.OX - 2, -V.OY - 2, V.VW + 4, V.VH + 4);
    if (FX.ambient && Math.random() < FX.ambient * q() * V.VW / 1280) FX.ember(R(-V.OX, 1280 + V.OX), R(620, 740 + V.OY));
    cx.globalCompositeOperation = 'lighter';
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt;
      const a = 1 - p.t / p.life; if (a <= 0) { parts.splice(i, 1); continue; }
      const px = p.x, py = p.y;
      p.vx *= Math.pow(p.drag, f); p.vy = p.vy * Math.pow(p.drag, f) + p.g * f; p.x += p.vx * f; p.y += p.vy * f;
      if (p.k === 's') {
        cx.strokeStyle = `rgba(${p.col},${a})`; cx.lineWidth = p.r; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(px - p.vx * 1.5, py - p.vy * 1.5); cx.lineTo(p.x, p.y); cx.stroke();
      } else {
        const fl = a * (0.6 + 0.4 * Math.sin(p.t * 6 + p.x));
        cx.fillStyle = `rgba(${p.col},${0.15 * fl})`; cx.beginPath(); cx.arc(p.x, p.y, p.r * 4, 0, 7); cx.fill();
        cx.fillStyle = `rgba(${p.col},${0.9 * fl})`; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill();
      }
    }
    cx.globalCompositeOperation = 'source-over';
    if (FX.shake > 0.3) { stage.style.translate = `${R(-FX.shake, FX.shake) * V.s}px ${R(-FX.shake, FX.shake) * V.s}px`; FX.shake *= Math.pow(0.86, f); }
    else if (FX.shake) { FX.shake = 0; stage.style.translate = ''; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- 音效（即時合成） ---------- */
  let ac = null, nb = null; const SFX = ZL.SFX = { muted: !SET.sound };
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    return ac && !SFX.muted;
  }
  SFX.unlock = audio;
  const env = (g, t, a, p, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const noise = (t, d, ty, f0, f1, p) => { const n = ac.createBufferSource(); n.buffer = nb; const f = ac.createBiquadFilter(); f.type = ty; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); const g = ac.createGain(); env(g, t, 0.01, p, d); n.connect(f).connect(g).connect(ac.destination); n.start(t); n.stop(t + d + 0.1); };
  const tone = (t, ty, f0, f1, d, p) => { const o = ac.createOscillator(); o.type = ty; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); const g = ac.createGain(); env(g, t, 0.005, p, d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.1); };
  SFX.tap = () => { if (!audio()) return; const t = ac.currentTime; tone(t, 'sine', 900, 600, 0.08, 0.08); };
  SFX.whoosh = (d = 0.45) => { if (!audio()) return; noise(ac.currentTime, d, 'bandpass', 300, 3200, 0.45); };
  SFX.boom = () => { if (!audio()) return; const t = ac.currentTime; tone(t, 'sine', 140, 38, 0.7, 0.85); noise(t, 0.5, 'lowpass', 900, 120, 0.55); };
  SFX.drum = () => { if (!audio()) return; const t = ac.currentTime; tone(t, 'sine', 95, 45, 0.35, 0.75); noise(t, 0.12, 'lowpass', 600, 200, 0.3); };
  SFX.chime = (n = 3) => { if (!audio()) return; const t = ac.currentTime; [523, 659, 784, 1046, 1318].slice(0, n).forEach((f, i) => tone(t + i * 0.09, 'sine', f, f, 0.9, 0.12)); };
  SFX.clang = () => { if (!audio()) return; const t = ac.currentTime; noise(t, 0.16, 'bandpass', 4200, 2400, 0.32); tone(t, 'triangle', 1900, 1300, 0.22, 0.08); tone(t, 'square', 640, 420, 0.08, 0.03); };
  SFX.gong = () => { if (!audio()) return; const t = ac.currentTime; [196, 294, 392, 523].forEach((f, i) => tone(t, 'sine', f, f * 0.99, 2.6 - i * 0.4, 0.22 / (i + 1))); tone(t, 'sine', 98, 96, 2.4, 0.35); };
  addEventListener('pointerdown', audio, { once: true });

  /* ---------- 提示 ---------- */
  let tt = 0;
  ZL.toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2000); };
  ZL.A = (el, kf, o) => el.animate(kf, Object.assign({ fill: 'forwards', easing: 'cubic-bezier(.2,.8,.2,1)' }, o));
  ZL.fmt = n => Math.round(n).toLocaleString('en-US');
})();
