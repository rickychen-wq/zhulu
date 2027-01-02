/* 共用：舞台大小、特效粒子、音效、提示、圖示 */
(function () {
  const $ = s => document.querySelector(s);
  const R = (a, b) => a + Math.random() * (b - a);
  ZL.$ = $; ZL.R = R;

  /* 玩家設定（存在這支手機） */
  // v＝設定的版本：正式版開始是 2，測試版留下來的設定不沿用，大家都從預設開始
  const SET = ZL.SET = Object.assign({ v: 2, sound: true, music: true, fx: 'high', field: true, bspeed: 1.5, autoplay: false, font: 'm' }, (() => { try { const o = JSON.parse(localStorage.getItem('zl-set') || '{}'); return o.v === 2 ? o : {}; } catch (e) { return {}; } })());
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
    let iw = innerWidth, ih = innerHeight; if (!iw || !ih) return; const rot = !!ZL.autoRot && ih > iw, sw = iw; if (rot) [iw, ih] = [ih, iw];      // autoRot：手機直著拿的時候自己轉成橫的
    const cs = getComputedStyle(probe), pad = (rot ? ['Top', 'Bottom', 'Right', 'Left'] : ['Left', 'Right', 'Top', 'Bottom']).map(k => parseFloat(cs['padding' + k]) || 0); V.rot = rot; V.sw = sw;
    const sig = [iw, ih, pad, SET.font, devicePixelRatio].join(); if (!force && sig === lastSig) return; lastSig = sig;
    const vh = Math.max(440, Math.min(600, ih * 0.72)) * ({ s: 1.08, m: 1, l: 0.92 }[SET.font] || 1);
    let s = ih / vh; if (iw / s < 860) s = iw / 860;
    V.s = s; V.VW = iw / s; V.VH = ih / s; [V.sl, V.sr, V.st, V.sb] = pad.map(x => x / s);
    V.sk = Math.min(V.VW / 1280, V.VH / 720); V.sx = (V.VW - 1280 * V.sk) / 2; V.sy = (V.VH - 720 * V.sk) / 2;
    V.k = Math.min(2, Math.max(1, s * (devicePixelRatio || 1)));
    Object.assign(stage.style, { width: V.VW + 'px', height: V.VH + 'px', transform: rot ? `translate(${sw}px,0) rotate(90deg) scale(${s})` : `scale(${s})` });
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
  ZL.br = s => /[歲銳吳姬櫬沉琊盔眾睜絕褚邳郃鄴鎏鐮龐]/.test(s) ? '' : ' br';
  /** 場景座標（1280×720）→ 舞台座標 */
  ZL.sc = (x, y) => [V.sx + x * V.sk, V.sy + y * V.sk];
  /** 元素中心在舞台上的位置 */
  ZL.stagePos = el => { const r = el.getBoundingClientRect(); if (V.rot) return [(r.top + r.height / 2) / V.s, (V.sw - r.left - r.width / 2) / V.s]; return [(r.left + r.width / 2) / V.s, (r.top + r.height / 2) / V.s]; };
  ZL.mid = () => [V.VW / 2, V.VH / 2];

  /* ---------- 特效畫布：沒有粒子就完全停下來，不耗電 ---------- */
  const cv = $('#fx'), cx = cv.getContext('2d');
  hooks.push(v => { cv.style.width = v.VW + 'px'; cv.style.height = v.VH + 'px'; const k = Math.min(1.5, v.k); cv.width = Math.round(v.VW * k); cv.height = Math.round(v.VH * k); cx.setTransform(k, 0, 0, k, 0, 0); });
  const parts = [];
  const FX = ZL.FX = {}; let amb = 0, shake = 0, on = false, last = 0, quick = 0;   // quick：畫面上還有快速火花的截止時間，過了就改成每秒 30 格省電
  const wake = () => { if (!on && !document.hidden) { on = true; last = performance.now(); requestAnimationFrame(frame); } };
  Object.defineProperty(FX, 'ambient', { get: () => amb, set: v => { amb = v; if (v) wake(); } });
  Object.defineProperty(FX, 'shake', { get: () => shake, set: v => { if (FX.still) { if (v > 0) FX.still(v); return; } shake = v; if (v) wake(); } });      // FX.still：立體戰場自己震鏡頭，畫面和文字不跟著晃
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
  let ac = null, nb = null, bus = null, dry = null; const SFX = ZL.SFX = { muted: !SET.sound };
  /** 總線：很多聲音同時響也不會爆音（壓縮器），打擊聲帶一點空曠戰場的殘響；點按鈕的小聲音走 dry，不加殘響 */
  function build() {
    const c = ac.createDynamicsCompressor(); c.threshold.value = -13; c.knee.value = 12; c.ratio.value = 5; c.attack.value = 0.002; c.release.value = 0.14; const m = ac.createGain(); m.gain.value = MASTER; c.connect(m).connect(ac.destination); dry = c; bus = ac.createGain(); bus.connect(c);
    const n = Math.round(ac.sampleRate * 1.15), ir = ac.createBuffer(2, n, ac.sampleRate); for (const k of [0, 1]) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const p = i / n; y += (Math.random() * 2 - 1 - y) * (0.75 - 0.6 * p); d[i] = y * Math.pow(1 - p, 3.4) * Math.min(1, i / (ac.sampleRate * 0.014)); } }      // 越後面越悶，像在山谷裡
    const h = ac.createBiquadFilter(), v = ac.createConvolver(), w = ac.createGain(); h.type = 'highpass'; h.frequency.value = 150; v.buffer = ir; w.gain.value = 0.34; bus.connect(h).connect(v).connect(w).connect(c);
  }
  const MASTER = 0.86, vary = () => 0.955 + Math.random() * 0.09;
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; build(); setTimeout(bake, 700); } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    return ac && !SFX.muted;
  }
  const env = (g, t, a, p, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  let to = null, pk = 1;      // 現在這個音要走哪條線、音高倍率
  const noise = (t, d, ty, f0, f1, p, qv, a = 0.01) => { f0 *= pk; f1 *= pk; const n = ac.createBufferSource(); n.buffer = nb; const f = ac.createBiquadFilter(); f.type = ty; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); if (qv) f.Q.value = qv; const g = ac.createGain(); env(g, t, a, p, d); n.connect(f).connect(g).connect(to); n.start(t, Math.random()); n.stop(t + d + 0.1); };
  const tone = (t, ty, f0, f1, d, p) => { f0 *= pk; f1 *= pk; const o = ac.createOscillator(); o.type = ty; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); const g = ac.createGain(); env(g, t, 0.005, p, d); o.connect(g).connect(to); o.start(t); o.stop(t + d + 0.1); };
  /** 一個泛音：a 秒慢慢起來、d 秒慢慢消失（金屬、鑼、鐘靠很多個不成整數倍的泛音疊出來） */
  const part = (t, f, a, d, p) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * pk; env(g, t, a, p, d); o.connect(g).connect(to); o.start(t); o.stop(t + a + d + 0.05); }, R0 = Math.random;
  const DRY = /^(tap|tick|page|chime|heal|bad)$/, TUNE = /^(chime|heal|gong|burst|bad|tap)$/;      // 有音高的不要亂飄
  /** 常用的打擊聲先在背景算好存成錄音（每種 2～3 個版本輪流放），播放時只剩一個節點，手機不用現場合成。[長度秒, 版本數] */
  const BAKE = { slash: [0.75, 3], clang: [0.95, 3], boom: [1.35, 2], drum: [0.8, 2], thunder: [1.9, 2], fire: [1.15, 2], water: [1.3, 2], arrow: [0.45, 3], ctl: [1.1, 1], glass: [1, 2], gong: [3.3, 1], fw: [1.5, 3], hoof: [2.7, 1], trot: [0.95, 2], roar: [2.6, 1], clink: [0.26, 4], thud: [0.42, 2] }, RCP = {}, CAN = {}, DUCK = { burst: [800, .3], boom: [240, .55], thunder: [420, .5], gong: [500, .5] };
  const S = (n, f) => { RCP[n] = f; SFX[n] = (...a) => { if (!audio()) return; if (DUCK[n] && ZL.Music) ZL.Music.hit(...DUCK[n]); const c = CAN[n]; if (c && c.length) { const s = ac.createBufferSource(); s.buffer = c[R0() * c.length | 0]; s.playbackRate.value = TUNE.test(n) ? 1 : vary(); s.connect(bus); s.start(); return; } to = DRY.test(n) ? dry : bus; pk = TUNE.test(n) ? 1 : vary(); f(ac.currentTime, ...a); pk = 1; }; };
  async function bake() {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, live = ac; if (!OC) return;
    for (const n of Object.keys(BAKE)) for (let v = 0; v < BAKE[n][1]; v++) { try { const o = new OC(1, Math.ceil(live.sampleRate * BAKE[n][0]), live.sampleRate), sv = [ac, to, pk]; ac = o; to = o.destination; pk = 1; try { RCP[n](0); } finally { [ac, to, pk] = sv; } const b = await o.startRendering(); (CAN[n] = CAN[n] || []).push(b); await new Promise(r => setTimeout(r, 30)); } catch (e) { return; } }
  }
  SFX.unlock = audio; SFX.ctx = () => ac; SFX.can = CAN;
  S('tap', t => tone(t, 'sine', 900, 600, 0.08, 0.08));
  S('tick', t => tone(t, 'triangle', 2300, 1500, 0.03, 0.045));
  S('whoosh', (t, d = 0.45) => { noise(t, d * 0.7, 'bandpass', 320, 2900, 0.3, 0.9); noise(t + d * 0.45, d * 0.75, 'bandpass', 2600, 520, 0.22, 0.8); });
  S('boom', t => { noise(t, 0.03, 'highpass', 3600, 2400, 0.4); tone(t, 'sine', 152, 34, 0.85, 0.82); tone(t, 'triangle', 96, 40, 0.28, 0.3); noise(t, 0.2, 'lowpass', 3400, 320, 0.5); noise(t + 0.02, 0.95, 'lowpass', 760, 70, 0.46); });
  /** 遠處的煙火：悶悶一聲，接著劈劈啪啪 */
  S('fw', t => { tone(t, 'sine', 118, 36, 0.7, 0.5); noise(t, 0.05, 'lowpass', 2600, 900, 0.3); noise(t + 0.01, 0.8, 'lowpass', 620, 70, 0.4); for (let i = 0; i < 26; i++) noise(t + 0.3 + R0() * 0.95, 0.007 + R0() * 0.014, 'bandpass', 3200 + R0() * 4200, 2600, 0.03 + R0() * 0.1, 3); });
  S('slash', t => { noise(t, 0.09, 'bandpass', 1700, 7200, 0.42, 1); noise(t + 0.045, 0.2, 'bandpass', 6400, 1100, 0.6, 0.8); tone(t + 0.03, 'sine', 230, 86, 0.12, 0.13); [3130, 4270, 5890, 7480].forEach((f, i) => part(t + 0.05, f * (0.98 + R0() * 0.04), 0.004, 0.42 - i * 0.08, 0.026 - i * 0.005)); });
  S('glass', t => { noise(t, 0.4, 'highpass', 3200, 6800, 0.55); for (let i = 0; i < 16; i++) part(t + R0() * R0() * 0.4, 1900 + R0() * 5200, 0.002, 0.1 + R0() * 0.28, 0.05 + R0() * 0.04); });
  S('anvil', (t, i) => { const f = 1750 + (i || 0) * 210; tone(t, 'square', f, f * 0.86, 0.09, 0.08); [1, 1.62, 2.41, 3.3].forEach((r, n) => part(t, f * r, 0.002, 0.5 - n * 0.1, 0.09 - n * 0.018)); tone(t, 'sine', 260, 110, 0.08, 0.22); noise(t, 0.05, 'highpass', 4200, 3800, 0.28); });
  S('drum', t => { tone(t, 'sine', 120, 50, 0.48, 0.66); tone(t, 'sine', 192, 94, 0.24, 0.2); tone(t, 'triangle', 310, 140, 0.08, 0.14); noise(t, 0.045, 'bandpass', 1900, 700, 0.32, 0.8); noise(t, 0.24, 'lowpass', 440, 120, 0.26); });
  S('chime', (t, n = 3) => [523, 659, 784, 1046, 1318].slice(0, n).forEach((f, i) => { tone(t + i * 0.09, 'sine', f, f, 0.9, 0.11); part(t + i * 0.09, f * 2.01, 0.003, 0.45, 0.025); }));
  S('clang', t => { const f = 1120 + R0() * 160; noise(t, 0.035, 'highpass', 6200, 4200, 0.36); tone(t, 'sine', 320, 120, 0.07, 0.2); [1, 1.47, 2.09, 2.76, 3.51, 4.62].forEach((r, i) => { part(t, f * r, 0.002, 0.56 - i * 0.08, 0.07 - i * 0.01); if (i < 3) part(t, f * r * 1.007, 0.002, 0.5 - i * 0.08, 0.04 - i * 0.008); }); });
  S('gong', t => { tone(t, 'sine', 99, 95, 2.2, 0.26); noise(t, 0.1, 'lowpass', 900, 260, 0.26); [1, 1.48, 1.96, 2.42, 2.96, 3.55, 4.3, 5.2].forEach((r, i) => { part(t, 131 * r, 0.006 + i * 0.024, 2.7 - i * 0.24, 0.17 / (1 + i * 0.62)); part(t, 131 * r * 1.004, 0.006 + i * 0.03, 2.3 - i * 0.2, 0.09 / (1 + i * 0.62)); }); });
  S('fire', t => { noise(t, 0.2, 'lowpass', 380, 2400, 0.3); noise(t + 0.06, 0.85, 'bandpass', 950, 260, 0.44, 0.6); for (let i = 0; i < 14; i++) noise(t + 0.08 + R0() * 0.7, 0.012 + R0() * 0.022, 'bandpass', 2400 + R0() * 3800, 2000, 0.08 + R0() * 0.26, 2.5); });
  S('thunder', t => { for (let i = 0; i < 6; i++) noise(t + i * 0.03 * (0.6 + R0() * 0.8), 0.025 + R0() * 0.045, 'highpass', 5800 - R0() * 2600, 2400, 0.6 * (1 - i * 0.13)); noise(t + 0.03, 1.1, 'lowpass', 1700, 70, 0.62); tone(t + 0.02, 'sawtooth', 190, 34, 0.42, 0.13); for (let i = 0; i < 4; i++) noise(t + 0.24 + i * 0.26 + R0() * 0.08, 0.42, 'lowpass', 280, 80, 0.42 * (1 - i * 0.2), 0, 0.12); });
  S('water', t => { noise(t, 0.95, 'lowpass', 280, 1900, 0.46); noise(t + 0.2, 0.7, 'bandpass', 1100, 420, 0.2); noise(t + 0.25, 0.7, 'highpass', 3200, 5200, 0.05); for (let i = 0; i < 9; i++) { const f = 360 + R0() * 520; tone(t + 0.08 + R0() * 0.65, 'sine', f, f * 2.1, 0.05 + R0() * 0.06, 0.05); } });
  S('arrow', t => { noise(t, 0.2, 'bandpass', 5400, 1900, 0.36, 3); tone(t, 'sine', 2700, 1500, 0.16, 0.015); tone(t + 0.17, 'sine', 220, 90, 0.09, 0.11); noise(t + 0.17, 0.035, 'bandpass', 1500, 800, 0.14, 1); });
  S('heal', t => { [660, 880, 1100, 1320].forEach((f, i) => { tone(t + i * 0.07, 'sine', f, f * 1.01, 0.6, 0.07); part(t + i * 0.07, f * 2, 0.01, 0.4, 0.018); }); noise(t + 0.05, 0.5, 'highpass', 6000, 9000, 0.02); });
  S('ctl', t => { tone(t, 'sawtooth', 420, 90, 0.35, 0.08); tone(t, 'sine', 210, 70, 0.4, 0.18); part(t, 311, 0.03, 0.8, 0.05); part(t, 330, 0.05, 0.8, 0.05); part(t, 466, 0.08, 0.6, 0.025); });
  /** 蓄力：越來越高越大聲，最後一刻斷掉 */
  const swell = (n, t, d, p, node) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + d * 0.94); g.gain.linearRampToValueAtTime(0.0001, t + d); n.connect(node || g); if (node) node.connect(g); g.connect(to); n.start(t); n.stop(t + d + 0.05); };
  S('swell', (t, d = 0.6) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(420, t + d); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(240, t); lp.frequency.exponentialRampToValueAtTime(3600, t + d); swell(o, t, d, 0.16, lp); const n = ac.createBufferSource(); n.buffer = nb; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6500, t + d); swell(n, t, d, 0.3, f); });
  S('burst', (t, k = 3) => { tone(t, 'sine', 170 - k * 10, 30, 0.6 + k * 0.16, 0.95); noise(t, 0.35 + k * 0.14, 'lowpass', 2400, 90, 0.6); noise(t, 0.7, 'highpass', 5200, 9000, 0.1 + k * 0.02); const n = k > 4 ? [523, 659, 784, 1046, 1318, 1568] : k > 3 ? [466, 587, 698, 932, 1175] : [523, 784, 1046]; n.forEach((f, i) => { tone(t + 0.05 + i * 0.055, 'sine', f, f, 1.1 + k * 0.22, 0.1); tone(t + 0.05 + i * 0.055, 'triangle', f * 2, f * 2, 0.5, 0.025); }); if (k > 4) [131, 196, 262, 330].forEach(f => { tone(t, 'sawtooth', f, f * 1.003, 1.9, 0.028); tone(t, 'sawtooth', f * 1.006, f * 1.002, 1.9, 0.028); }); });
  S('page', (t, n = 5) => { for (let i = 0; i < n; i++) noise(t + i * 0.055 + Math.random() * 0.02, 0.07, 'bandpass', 2600 + Math.random() * 1800, 1200, 0.16, 0.8); });
  /* 立體戰場：馬蹄、全軍吶喊、兵器輕碰、人倒地 */
  S('hoof', t => { for (let i = 0; i < 64; i++) { const u = i / 64, a = t + 2.3 * u + R0() * 0.05, p = 0.10 + 0.24 * Math.sin(Math.PI * Math.min(1, u * 1.15)); noise(a, 0.05, 'lowpass', 520 - R0() * 200, 110, p); tone(a, 'sine', 104 + R0() * 34, 46, 0.09, p * 0.9); } noise(t, 2.4, 'lowpass', 120, 210, 0.2); });
  S('trot', t => { for (let i = 0; i < 20; i++) { const u = i / 20, a = t + 0.72 * u + R0() * 0.03, p = 0.08 + 0.2 * Math.sin(Math.PI * u); noise(a, 0.05, 'lowpass', 500 - R0() * 180, 110, p); tone(a, 'sine', 100 + R0() * 30, 46, 0.08, p * 0.8); } });
  S('roar', t => { for (const [f, p] of [[430, 0.34], [780, 0.3], [1250, 0.2], [2300, 0.08]]) noise(t + R0() * 0.05, 2.1, 'bandpass', f, f * 0.82, p, 2.4, 0.16); for (let i = 0; i < 18; i++) { const f = 128 + R0() * 150, a = t + R0() * 0.26; tone(a, 'sawtooth', f * 1.12, f * (0.8 + R0() * 0.1), 1.1 + R0() * 0.8, 0.017); } });
  S('clink', t => { const f = 2100 + R0() * 1700; noise(t, 0.018, 'highpass', 5200, 3800, 0.07); [1, 1.53, 2.31].forEach((r, i) => part(t, f * r, 0.001, 0.13 - i * 0.03, 0.034 - i * 0.009)); });
  S('thud', t => { tone(t, 'sine', 96, 42, 0.2, 0.3); noise(t, 0.09, 'lowpass', 900, 160, 0.22); });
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
    cav: '<img class="tpi" src="assets/ui/tp-cav.webp" alt="騎">', inf: '<img class="tpi" src="assets/ui/tp-inf.webp" alt="步">', arc: '<img class="tpi" src="assets/ui/tp-arc.webp" alt="弓">',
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
  ZL.upI = n => n > 5 ? `<span class="upd s6" title="六星 突破 ${n - 6} 階"><b>${n > 6 ? n - 6 : '六'}</b></span>` : n ? `<span class="upd${n >= window.ZLR.UP_MAX ? ' mx' : ''}" title="突破 ${n} 階"><b>${n}</b></span>` : '';
  /* 還能往下（往右）捲的地方，邊緣淡出，才看得出來後面還有 */
  const SCV = '#tile .in,#mdlg .plan,#mdlg .sqs,#sqsum .scv,#glist,#gdetail .con,#tdet .sc,:is(#tprep,#dprep) .ctl,#shopbox .grid,#storebox .grid,#rpt .list,#rpt .dsc,#prof .right,.ql,.fgrid,.tgrid,.ggrid,.gpk .gl,.gd2 .scy,.gsh .scy,.pgr,.res .bx>.an,#story .in2,#story .chs,.avs', SCH = '.rowx,#chat .quick';
  let fq = 0;
  const fade1 = (e, h) => { const m = h ? e.scrollWidth - e.scrollLeft - e.clientWidth > 5 : e.scrollHeight - e.scrollTop - e.clientHeight > 5, k = h ? 'mrt' : 'mdn'; if (m !== e.classList.contains(k)) e.classList.toggle(k, m); };
  const fades = () => { fq = 0; stage.querySelectorAll(SCV).forEach(e => e.clientHeight && fade1(e)); stage.querySelectorAll(SCH).forEach(e => e.clientWidth && fade1(e, 1)); };
  ZL.fades = () => { if (!fq && !document.body.classList.contains('battling')) fq = requestAnimationFrame(fades); };      // 戰鬥蓋在最上面，後面的清單不用量
  document.addEventListener('scroll', e => { const t = e.target; if (t.matches && t.matches(SCV)) fade1(t); else if (t.matches && t.matches(SCH)) fade1(t, 1); }, { capture: true, passive: true });
  document.addEventListener('click', () => { setTimeout(ZL.fades, 90); setTimeout(ZL.fades, 420); }); hooks.push(() => ZL.fades());
})();
