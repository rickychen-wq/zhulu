/* 共用：舞台大小、特效粒子、音效、提示、圖示 */
(function () {
  const $ = s => document.querySelector(s);
  const R = (a, b) => a + Math.random() * (b - a);
  ZL.$ = $; ZL.R = R;

  /* 玩家設定（存在這支手機） */
  const SET = ZL.SET = Object.assign({ sound: true, fx: 'high', bspeed: 1.6, autoplay: false, font: 'm' }, (() => { try { return JSON.parse(localStorage.getItem('zl-set') || '{}'); } catch (e) { return {}; } })());
  ZL.saveSet = () => { try { localStorage.setItem('zl-set', JSON.stringify(SET)); } catch (e) {} if (ZL.SFX) ZL.SFX.muted = !SET.sound; };

  /* ---------- 舞台：填滿整個螢幕 ----------
   * 手機上虛擬高度 440（16 號字實際約 14px，看得清楚），大螢幕最多 600。
   * 戰鬥、抽卡這種「電影場景」另外有一個 1280×720 的 .scene，置中縮放、背景延伸到全螢幕。 */
  const stage = $('#stage'), V = ZL.V = { s: 1, VW: 952, VH: 440, sl: 0, sr: 0, st: 0, sb: 0, sk: 0.6, sx: 0, sy: 0 };
  const hooks = [], probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  ZL.onResize = f => { hooks.push(f); f(V); };
  let rotDismissed = false, lastSig = '';
  function fit(force) {
    const a = document.activeElement; if (!force && a && /INPUT|TEXTAREA/.test(a.tagName)) return;   // 鍵盤彈出時不要重排
    const iw = innerWidth, ih = innerHeight; if (!iw || !ih) return;
    const cs = getComputedStyle(probe), pad = ['Left', 'Right', 'Top', 'Bottom'].map(k => parseFloat(cs['padding' + k]) || 0);
    const sig = [iw, ih, pad, SET.font, devicePixelRatio].join(); if (!force && sig === lastSig) return; lastSig = sig;
    const vh = Math.max(440, Math.min(600, ih * 0.72)) * ({ s: 1.08, m: 1, l: 0.92 }[SET.font] || 1);
    let s = ih / vh; if (iw / s < 860) s = iw / 860;
    V.s = s; V.VW = iw / s; V.VH = ih / s; [V.sl, V.sr, V.st, V.sb] = pad.map(x => x / s);
    V.sk = Math.min(V.VW / 1280, V.VH / 720); V.sx = (V.VW - 1280 * V.sk) / 2; V.sy = (V.VH - 720 * V.sk) / 2;
    V.k = Math.min(2, Math.max(1, s * (devicePixelRatio || 1)));
    Object.assign(stage.style, { width: V.VW + 'px', height: V.VH + 'px', transform: `scale(${s})` });
    const P = { sl: V.sl, sr: V.sr, st: V.st, sb: Math.min(V.sb, 16), sx: V.sx, sy: V.sy, ox: V.sx / V.sk, oy: V.sy / V.sk };
    for (const k in P) stage.style.setProperty('--' + k, P[k].toFixed(2) + 'px'); stage.style.setProperty('--sk', V.sk);
    const use = V.VW - V.sl - V.sr;   // 扣掉瀏海留白之後真的能用的寬度
    stage.classList.toggle('tall', V.VH > 520); stage.classList.toggle('wide', use > 1080); stage.classList.toggle('slim', use < 890); stage.classList.toggle('xslim', use < 790);
    const rt = $('#rotate'); if (rt) rt.classList.toggle('on', ih > iw && !rotDismissed);
    hooks.forEach(f => f(V));
  }
  // iPhone 轉向之後要等一下尺寸才會對，所以多量幾次
  const refit = () => { fit(); [60, 160, 350, 700, 1200].forEach(t => setTimeout(fit, t)); };
  addEventListener('resize', refit); addEventListener('orientationchange', refit); addEventListener('pageshow', refit);
  if (window.visualViewport) visualViewport.addEventListener('resize', refit);
  document.addEventListener('focusout', () => setTimeout(refit, 80));
  if ($('#rotGo')) $('#rotGo').onclick = () => { rotDismissed = true; fit(true); };
  ZL.fit = () => fit(true);
  /** 這串字能不能用毛筆字型（少數幾個字沒有，整串就維持原本字型，不混搭） */
  ZL.br = s => /[吳姬櫬沉琊盔眾睜絕褚邳郃鄴鎏鐮龐]/.test(s) ? '' : ' br';
  /** 場景座標（1280×720）→ 舞台座標 */
  ZL.sc = (x, y) => [V.sx + x * V.sk, V.sy + y * V.sk];
  /** 元素中心在舞台上的位置 */
  ZL.stagePos = el => { const r = el.getBoundingClientRect(); return [(r.left + r.width / 2) / V.s, (r.top + r.height / 2) / V.s]; };
  ZL.mid = () => [V.VW / 2, V.VH / 2];

  /* ---------- 特效畫布：沒有粒子就完全停下來，不耗電 ---------- */
  const cv = $('#fx'), cx = cv.getContext('2d');
  hooks.push(v => { cv.style.width = v.VW + 'px'; cv.style.height = v.VH + 'px'; const k = Math.min(1.5, v.k); cv.width = Math.round(v.VW * k); cv.height = Math.round(v.VH * k); cx.setTransform(k, 0, 0, k, 0, 0); });
  const parts = [];
  const FX = ZL.FX = {}; let amb = 0, shake = 0, on = false, last = 0, quick = 0;   // quick：畫面上還有快速火花的截止時間，過了就改成每秒 30 格省電
  const wake = () => { if (!on && !document.hidden) { on = true; last = performance.now(); requestAnimationFrame(frame); } };
  Object.defineProperty(FX, 'ambient', { get: () => amb, set: v => { amb = v; if (v) wake(); } });
  Object.defineProperty(FX, 'shake', { get: () => shake, set: v => { shake = v; if (v) wake(); } });
  const q = () => SET.fx === 'low' ? 0.35 : 1;
  FX.clear = () => { parts.length = 0; };
  FX.spark = (x, y, n, col, sp = [3, 12], life = [0.4, 1], g = 0.12) => {
    n = Math.round(n * q()); quick = Math.max(quick, performance.now() + life[1] * 1000);
    for (let i = 0; i < n; i++) { const a = R(0, Math.PI * 2), s = R(sp[0], sp[1]) * 0.8; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: R(life[0], life[1]), r: R(0.9, 2.2), col, g, drag: 0.93, k: 's' }); }
    wake();
  };
  FX.ember = (x, y, col) => { parts.push({ x, y, vx: R(-0.3, 0.3), vy: R(-1.1, -0.35), t: 0, life: R(2.5, 6), r: R(0.8, 2.1), col: col || (Math.random() < 0.8 ? '255,186,104' : '150,240,200'), g: -0.004, drag: 0.996, k: 'e' }); wake(); };
  FX.rise = (x, y, n, col, w = 90) => { n = Math.round(n * q()); quick = Math.max(quick, performance.now() + 1800); for (let i = 0; i < n; i++) parts.push({ x: x + R(-w, w), y: y + R(-14, 44), vx: R(-0.4, 0.4), vy: R(-5, -1.6), t: 0, life: R(0.8, 1.8), r: R(1, 2.5), col, g: -0.02, drag: 0.985, k: 'e' }); wake(); };
  /** 從四周往中心收束（蓄力） */
  FX.gather = (x, y, n, col, rad = 150) => { n = Math.round(n * q()); quick = Math.max(quick, performance.now() + 700); for (let i = 0; i < n; i++) { const a = R(0, 7), d = R(rad * 0.5, rad), l = R(0.35, 0.7); parts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d / (l * 60), vy: -Math.sin(a) * d / (l * 60), t: 0, life: l, r: R(1, 2.4), col, g: 0, drag: 1, k: 's', inv: 1 }); } wake(); };
  FX.clear = () => { parts.length = 0; };
  /** 離開頁面：還在飄的火星半秒內淡掉，不要跟到下一頁繼續耗電 */
  FX.calm = () => { amb = 0; for (const p of parts) if (p.k === 'e') p.life = Math.min(p.life, p.t + 0.5); };
  function frame(now) {
    if (shake <= 0.3 && now > quick && now - last < 30) return requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000), f = dt * 60; last = now;
    cx.clearRect(0, 0, V.VW + 2, V.VH + 2);
    if (amb && Math.random() < amb * q()) FX.ember(R(0, V.VW), R(V.VH * 0.86, V.VH + 12));
    cx.globalCompositeOperation = 'lighter';
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt;
      let a = 1 - p.t / p.life; if (a <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } if (p.inv) a = 1 - a;
      p.vx *= Math.pow(p.drag, f); p.vy = p.vy * Math.pow(p.drag, f) + p.g * f; p.x += p.vx * f; p.y += p.vy * f;
      if (p.k === 's') { cx.strokeStyle = `rgba(${p.col},${a})`; cx.lineWidth = p.r; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(p.x - p.vx * 2.4, p.y - p.vy * 2.4); cx.lineTo(p.x, p.y); cx.stroke(); }
      else { const fl = a * (0.6 + 0.4 * Math.sin(p.t * 6 + p.x)); cx.fillStyle = `rgba(${p.col},${0.15 * fl})`; cx.beginPath(); cx.arc(p.x, p.y, p.r * 4, 0, 7); cx.fill(); cx.fillStyle = `rgba(${p.col},${0.9 * fl})`; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); }
    }
    cx.globalCompositeOperation = 'source-over';
    if (shake > 0.3) { stage.style.translate = `${R(-shake, shake) * 0.7}px ${R(-shake, shake) * 0.7}px`; shake *= Math.pow(0.86, f); } else if (shake) { shake = 0; stage.style.translate = ''; }
    if (parts.length || amb || shake) requestAnimationFrame(frame); else on = false;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { parts.length = 0; } else if (amb) { on = false; wake(); } });

  /* ---------- 音效（即時合成） ---------- */
  let ac = null, nb = null; const SFX = ZL.SFX = { muted: !SET.sound };
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    return ac && !SFX.muted;
  }
  const env = (g, t, a, p, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const noise = (t, d, ty, f0, f1, p, qv) => { const n = ac.createBufferSource(); n.buffer = nb; const f = ac.createBiquadFilter(); f.type = ty; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); if (qv) f.Q.value = qv; const g = ac.createGain(); env(g, t, 0.01, p, d); n.connect(f).connect(g).connect(ac.destination); n.start(t, Math.random()); n.stop(t + d + 0.1); };
  const tone = (t, ty, f0, f1, d, p) => { const o = ac.createOscillator(); o.type = ty; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); const g = ac.createGain(); env(g, t, 0.005, p, d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.1); };
  const S = (n, f) => { SFX[n] = (...a) => { if (audio()) f(ac.currentTime, ...a); }; };
  SFX.unlock = audio; SFX.ctx = () => ac;
  S('tap', t => tone(t, 'sine', 900, 600, 0.08, 0.08));
  S('tick', t => tone(t, 'triangle', 2300, 1500, 0.03, 0.045));
  S('whoosh', (t, d = 0.45) => noise(t, d, 'bandpass', 300, 3200, 0.45));
  S('boom', t => { tone(t, 'sine', 140, 38, 0.7, 0.85); noise(t, 0.5, 'lowpass', 900, 120, 0.55); });
  S('slash', t => { noise(t, 0.16, 'bandpass', 5200, 1400, 0.5); tone(t, 'triangle', 2400, 900, 0.12, 0.08); });
  S('glass', t => { noise(t, 0.5, 'highpass', 3000, 6500, 0.7); for (let i = 0; i < 9; i++) tone(t + 0.02 + i * 0.035, 'sine', 2100 + (i * 977) % 2900, 1900 + (i * 977) % 2900, 0.25, 0.07); });
  S('anvil', (t, i) => { const f = 1750 + (i || 0) * 210; tone(t, 'square', f, f * 0.86, 0.09, 0.1); tone(t, 'triangle', f * 1.62, f * 1.5, 0.22, 0.12); noise(t, 0.05, 'highpass', 4200, 3800, 0.28); });
  S('drum', t => { tone(t, 'sine', 95, 45, 0.35, 0.75); noise(t, 0.12, 'lowpass', 600, 200, 0.3); });
  S('chime', (t, n = 3) => [523, 659, 784, 1046, 1318].slice(0, n).forEach((f, i) => tone(t + i * 0.09, 'sine', f, f, 0.9, 0.12)));
  S('clang', t => { noise(t, 0.16, 'bandpass', 4200, 2400, 0.32); tone(t, 'triangle', 1900, 1300, 0.22, 0.08); tone(t, 'square', 640, 420, 0.08, 0.03); });
  S('gong', t => { [196, 294, 392, 523].forEach((f, i) => tone(t, 'sine', f, f * 0.99, 2.6 - i * 0.4, 0.22 / (i + 1))); tone(t, 'sine', 98, 96, 2.4, 0.35); });
  S('fire', t => { noise(t, 0.7, 'bandpass', 500, 1400, 0.4, 0.7); noise(t + 0.05, 0.5, 'highpass', 2600, 5200, 0.1); });
  S('thunder', t => { noise(t, 0.06, 'highpass', 5000, 3000, 0.6); noise(t + 0.04, 0.9, 'lowpass', 1400, 90, 0.7); tone(t + 0.02, 'sawtooth', 220, 40, 0.3, 0.14); });
  S('water', t => { noise(t, 0.9, 'lowpass', 300, 1600, 0.5); noise(t + 0.15, 0.6, 'bandpass', 900, 500, 0.2); });
  S('arrow', t => { noise(t, 0.16, 'bandpass', 2200, 5200, 0.22, 2); });
  S('heal', t => [660, 880, 1100].forEach((f, i) => tone(t + i * 0.07, 'sine', f, f * 1.02, 0.6, 0.08)));
  S('ctl', t => { tone(t, 'sawtooth', 420, 90, 0.35, 0.09); tone(t, 'sine', 210, 70, 0.4, 0.2); });
  /** 蓄力：越來越高越大聲，最後一刻斷掉 */
  const swell = (n, t, d, p, node) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + d * 0.94); g.gain.linearRampToValueAtTime(0.0001, t + d); n.connect(node || g); if (node) node.connect(g); g.connect(ac.destination); n.start(t); n.stop(t + d + 0.05); };
  S('swell', (t, d = 0.6) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(420, t + d); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(240, t); lp.frequency.exponentialRampToValueAtTime(3600, t + d); swell(o, t, d, 0.16, lp); const n = ac.createBufferSource(); n.buffer = nb; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6500, t + d); swell(n, t, d, 0.3, f); });
  S('burst', (t, k = 3) => { tone(t, 'sine', 170 - k * 10, 30, 0.6 + k * 0.16, 0.95); noise(t, 0.35 + k * 0.14, 'lowpass', 2400, 90, 0.6); noise(t, 0.7, 'highpass', 5200, 9000, 0.1 + k * 0.02); const n = k > 4 ? [523, 659, 784, 1046, 1318, 1568] : k > 3 ? [466, 587, 698, 932, 1175] : [523, 784, 1046]; n.forEach((f, i) => { tone(t + 0.05 + i * 0.055, 'sine', f, f, 1.1 + k * 0.22, 0.1); tone(t + 0.05 + i * 0.055, 'triangle', f * 2, f * 2, 0.5, 0.025); }); if (k > 4) [131, 196, 262, 330].forEach(f => { tone(t, 'sawtooth', f, f * 1.003, 1.9, 0.028); tone(t, 'sawtooth', f * 1.006, f * 1.002, 1.9, 0.028); }); });
  S('page', (t, n = 5) => { for (let i = 0; i < n; i++) noise(t + i * 0.055 + Math.random() * 0.02, 0.07, 'bandpass', 2600 + Math.random() * 1800, 1200, 0.16, 0.8); });
  S('bad', t => { tone(t, 'triangle', 330, 180, 0.35, 0.14); tone(t + 0.12, 'triangle', 247, 130, 0.5, 0.14); });
  addEventListener('pointerdown', audio, { once: true });

  /* ---------- 提示與動畫 ---------- */
  let tt = 0;
  ZL.toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), Math.max(1900, msg.length * 110)); };
  ZL.A = (el, kf, o) => el.animate(kf, Object.assign({ fill: 'forwards', easing: 'cubic-bezier(.2,.8,.2,1)' }, o));
  ZL.fmt = n => Math.round(n).toLocaleString('en-US');
  ZL.short = n => { n = Math.round(n); const a = Math.abs(n); return a >= 99995e3 ? (n / 1e8).toFixed(a >= 1e9 ? 0 : 1).replace(/\.0$/, '') + '億' : a >= 1e5 ? (n / 1e4).toFixed(a >= 1e6 ? 0 : 1).replace(/\.0$/, '') + '萬' : ZL.fmt(n); };
  ZL.fmtT = s => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  ZL.esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  ZL.NUM = '一二三四五';

  /* ---------- 圖示 ---------- */
  const svg = (d, o) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${o || 1.8}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  ZL.SVG = {
    cav: svg('<path d="M5 20c0-6 2-8 5-10l-1-4 5 2c4 1 6 4 6 7l-4 1-2-2c-2 2-2 4-2 6"/><path d="M12 10h.01"/>'), inf: svg('<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M12 7v10M8.5 11h7"/>'), arc: svg('<path d="M6 4c9 1 13 6 13 14"/><path d="M6 4l13 14M4 20L15 9M15 9h-4M15 9v4"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>'), rain: svg('<path d="M7 14a4 4 0 0 1 .6-8A5 5 0 0 1 17 7.5a3.3 3.3 0 0 1 0 6.5z"/><path d="M8.5 17l-1 3M12.5 17l-1 3M16.5 17l-1 3"/>'),
    fog: svg('<path d="M4 8h12M7 12h13M4 16h11M18 16h2M19 8h1"/>'), east: svg('<path d="M3 9h11a2.5 2.5 0 1 0-2.4-3.2M3 13h15a2.7 2.7 0 1 1-2.6 3.5M3 17h7a2 2 0 1 1-1.9 2.6"/>'), snow: svg('<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2"/>'),
    moon: svg('<path d="M19 14.5A8 8 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>'), lock: svg('<rect x="5.5" y="11" width="13" height="9" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>'), eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'), swords: svg('<path d="M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M17 17l3 3M7 17l-3 3"/>'), sand: svg('<path d="M4 6h16v12H4z"/><path d="M4 12c3-3 5 2 8-1s5 1 8-1M9 6v3M15 15v3"/>')
  };
  /** 戰法圓章。圖：畫好的戰法圖 → 沒有就看是哪件兵器帶來的 → 都沒有才用字。外圈顏色＝類型，亮度＝品階 */
  ZL.tacPic = id => { const R = window.ZLR; if (R.TAC[id] && R.TAC[id].pic) id = R.TAC[id].pic; const G = R.GEAR || {}, a = /^y_(.+)/.exec(id), b = /^x_(.+)/.exec(id), c = /^zz?_(.+)/.exec(id); if (ZL.art && ZL.art('tac', id)) return `assets/tac/${id}.webp`; const g = a ? 's_' + a[1] : b ? b[1] : c ? c[1] + '_t' : ''; return G[g] ? `assets/gear/${g}.webp` : ''; };
  ZL.tacI = (id, o) => { const t = window.ZLR.TAC[id]; o = o || {}; if (!t) return `<i class="ti nil ${o.c || ''}" ${o.a || ''}><b></b>${o.lock ? `<em class="lk">${o.lock}</em>` : ''}</i>`; const p = ZL.tacPic(id); const rg = p && ZL.art('gx', 'ring' + t.q); return `<i class="ti t-${t.t} q-${t.q}${p ? ' pic' + (/gear/.test(p) ? ' gr' : '') : ''}${rg ? ' rg' : ''}${o.c ? ' ' + o.c : ''}" ${o.a || ''}><b${p ? ` style="background-image:url(${p})"` : ''}>${p ? '' : t.ic}</b>${o.lv ? `<em>${o.lv}</em>` : ''}</i>`; };
  /** 陣形圖：六種站位 */
  const FP = { fengshi: [[12, 4], [8, 10], [16, 10], [4, 16], [12, 16], [20, 16]], heyi: [[2, 5], [6, 9], [10, 13], [14, 13], [18, 9], [22, 5]], fangyuan: [[7, 5], [17, 5], [3, 11.5], [21, 11.5], [7, 18], [17, 18], [12, 11.5]], yulin: [[12, 4], [8, 9], [16, 9], [4, 14], [12, 14], [20, 14], [8, 19], [16, 19]], yanxing: [[4, 18], [8, 14.5], [12, 11], [16, 7.5], [20, 4]], changshe: [[3, 6], [8, 9], [12, 13], [8, 17], [14, 19], [20, 17]] };
  ZL.formI = (f, c) => f && ZL.art('form', f) ? `<img class="fi pic ${c || ''}" src="assets/form/${f}.webp" alt="">` : f && FP[f] ? `<svg class="fi ${c || ''}" viewBox="0 0 24 23">${FP[f].map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${(f === 'fangyuan' ? i === 6 : i === 0) ? 2.7 : 1.9}"/>`).join('')}</svg>` : `<svg class="fi nil ${c || ''}" viewBox="0 0 24 23" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 7.5v8M8 11.5h8"/><path d="M12 2.5a9 9 0 1 1 0 18 9 9 0 0 1 0-18" stroke-dasharray="2.6 2.6"/></svg>`;
  /** 突破階數：固定大小的菱形小章，幾階都不會撞到旁邊的字 */
  ZL.upI = n => n ? `<span class="upd${n >= window.ZLR.UP_MAX ? ' mx' : ''}" title="突破 ${n} 階"><b>${n}</b></span>` : '';
  /* 還能往下（往右）捲的地方，邊緣淡出，才看得出來後面還有 */
  const SCV = '#tile .in,#mdlg .plan,#mdlg .sqs,#sqsum .scv,#glist,#gdetail .con,#tdet .sc,:is(#tprep,#dprep) .ctl,#shopbox .grid,#rpt .list,#rpt .dsc,#prof .right,.ql,.fgrid,.tgrid,.ggrid,.gpk .gl,.gd2 .scy,.gsh .scy,.pgr,#story .in2,#story .chs,.avs', SCH = '.rowx,#chat .quick';
  let fq = 0;
  const fade1 = (e, h) => { const m = h ? e.scrollWidth - e.scrollLeft - e.clientWidth > 5 : e.scrollHeight - e.scrollTop - e.clientHeight > 5, k = h ? 'mrt' : 'mdn'; if (m !== e.classList.contains(k)) e.classList.toggle(k, m); };
  const fades = () => { fq = 0; stage.querySelectorAll(SCV).forEach(e => e.clientHeight && fade1(e)); stage.querySelectorAll(SCH).forEach(e => e.clientWidth && fade1(e, 1)); };
  ZL.fades = () => { if (!fq) fq = requestAnimationFrame(fades); };
  document.addEventListener('scroll', e => { const t = e.target; if (t.matches && t.matches(SCV)) fade1(t); else if (t.matches && t.matches(SCH)) fade1(t, 1); }, { capture: true, passive: true });
  document.addEventListener('click', () => { setTimeout(ZL.fades, 90); setTimeout(ZL.fades, 420); }); hooks.push(() => ZL.fades());
})();
