/* 次元突破：五星武將登場。剪影卡旋轉 → 畫面裂開 → 整片碎掉 → 武將衝出卡框 → 毛筆名字、星星、印章。
 * 卡片剪影用平常的立繪，碎掉之後衝出來的是動作大圖（assets/splash）。全部即時運算，不用影片。點一下可以直接跳到最後。ZL.Burst(id, { note }) → Promise（點擊之後才結束） */
(function () {
  const { $, FX, SFX, SET } = ZL, R = window.ZLR, W = 1280, H = 720, Q = 0.72, TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => cl((t - a) / (b - a), 0, 1), out = t => 1 - Math.pow(1 - t, 3);
  const SAY = {
    guanyu: '酒且斟下，某去便來。', zhugeliang: '此計已成，將軍靜候佳音。', liubei: '勿以惡小而為之，勿以善小而不為。', caocao: '寧教我負天下人，休教天下人負我。', simayi: '忍一時，得天下。', sunquan: '江東基業，由我來守！',
    zhouyu: '萬事俱備，只欠東風。', lubu: '誰能擋我方天畫戟！', sunce: '江東小霸王在此！', machao: '西涼錦馬超，誰來一戰？', guojia: '兵貴神速。', sunshangxiang: '誰說女子不能上戰場？'
  };
  /* 動作大圖要對準的點（0～1）和在場景裡的高度 */
  ZL.SPLASH = { lubu: [0.5, 0.47, 850], caocao: [0.5, 0.4, 880], guojia: [0.5, 0.4, 880], sunshangxiang: [0.52, 0.42, 880], machao: [0.5, 0.42, 880] };
  ZL.splash = id => `assets/splash/${id}.webp`;
  const SEAL = { shu: '蜀', wei: '魏', wu: '吳', qun: '群' }, imgs = {};
  const load = src => imgs[src] || (imgs[src] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }));
  const CX = 640, CY = 350, CW = 316, CH = 470;
  let el = null, busy = false, fast = false, wakes = [];
  const wait = ms => fast ? Promise.resolve() : new Promise(r => { let t = 0; const f = () => { clearTimeout(t); wakes = wakes.filter(x => x !== f); r(); }; t = setTimeout(f, ms); wakes.push(f); });
  const An = (e, kf, o) => { const a = e.animate(kf, Object.assign({ duration: 400, fill: 'both', easing: 'cubic-bezier(.2,.8,.2,1)' }, o)); if (fast) a.finish(); return a; };
  const snd = (n, ...a) => { if (!fast) SFX[n](...a); }, spark = (x, y, ...a) => { if (!fast) FX.spark(...ZL.sc(x, y), ...a); }, quake = n => { if (!fast) FX.shake = Math.max(FX.shake, n); };
  function hurry() { if (fast || !el) return; fast = true; wakes.slice().forEach(f => f()); el.getAnimations({ subtree: true }).forEach(a => { try { if (a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch (e) {} }); }

  /** 玻璃碎片：以撞擊點為中心的放射狀格子，裂痕和碎片用同一份形狀 */
  function glass(cx, cy) {
    const n = SET.fx === 'low' ? 9 : 14, rr = [0, 85, 200, 360, 600, 990], A = Array.from({ length: n }, (_, i) => (i + rnd(-0.28, 0.28)) * TAU / n);
    const P = A.map(a => rr.map((r, j) => { const q = r * rnd(0.84, 1.16), b = a + (j ? rnd(-0.08, 0.08) : 0); return [cx + Math.cos(b) * q * 1.18, cy + Math.sin(b) * q * 0.84]; })), S = [], E = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < rr.length - 1; j++) {
      const k = (i + 1) % n, a = P[i][j], b = P[i][j + 1], c = P[k][j + 1], d = P[k][j]; E.push({ p: [a, b], at: j / 5 }); if (j && Math.random() < 0.62) E.push({ p: [a, d], at: (j + 0.4) / 5 });
      for (const q of j === 0 ? [[a, b, c]] : Math.random() < 0.5 ? [[a, b, c, d]] : [[a, b, c], [a, c, d]]) {
        const x = q.reduce((s, v) => s + v[0], 0) / q.length, y = q.reduce((s, v) => s + v[1], 0) / q.length, an = Math.atan2(y - cy, x - cx), v = rnd(360, 1150);
        S.push({ q: q.map(v => [v[0] - x, v[1] - y]), x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.8 - rnd(0, 160), r: rnd(-3.4, 3.4), f: rnd(-6, 6), z: rnd(0.3, 2.1), d: j * 0.02, h: rnd(0.12, 0.5) });
      }
    }
    return { S, E };
  }
  const poly = (g, q) => { g.beginPath(); q.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](v[0], v[1])); g.closePath(); };
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w * Q; c.height = h * Q; const g = c.getContext('2d'); g.setTransform(Q, 0, 0, Q, 0, 0); return [c, g]; };
  /** 卡片正面：只看得到剪影 */
  function face(hero, id, T) {
    const [c, g] = cvs(CW, CH), [fx, fy] = ZL.FOCUS[id] || [0.5, 0.2], h = CH * 1.42, w = h * hero.width / hero.height, x = CW / 2 - fx * w, y = CH * 0.3 - fy * h;
    const [sc, sg] = cvs(CW, CH); sg.drawImage(hero, x, y, w, h); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#050409'; sg.fillRect(0, 0, CW, CH);
    g.beginPath(); g.roundRect(0, 0, CW, CH, 20); g.clip(); let q = g.createLinearGradient(0, 0, 0, CH); q.addColorStop(0, '#1b1420'); q.addColorStop(1, '#0a0810'); g.fillStyle = q; g.fillRect(0, 0, CW, CH);
    q = g.createRadialGradient(CW / 2, CH * 0.36, 0, CW / 2, CH * 0.36, CW * 0.95); q.addColorStop(0, `rgba(${T.c2},.95)`); q.addColorStop(0.35, `rgba(${T.c1},.75)`); q.addColorStop(1, `rgba(${T.c1},0)`); g.fillStyle = q; g.fillRect(0, 0, CW, CH);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.shadowColor = `rgba(${T.c2},.9)`; g.shadowBlur = 14; g.drawImage(sc, 0, 0); g.restore();
    g.lineWidth = 12; g.strokeStyle = '#f0c869'; g.beginPath(); g.roundRect(3, 3, CW - 6, CH - 6, 18); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(70,40,8,.9)'; g.beginPath(); g.roundRect(13, 13, CW - 26, CH - 26, 12); g.stroke(); return c;
  }
  function back(img) { const [c, g] = cvs(CW, CH); g.beginPath(); g.roundRect(0, 0, CW, CH, 20); g.clip(); g.fillStyle = '#1a130c'; g.fillRect(0, 0, CW, CH); if (img) { const k = Math.max(CW / img.width, CH / img.height); g.drawImage(img, (CW - img.width * k) / 2, (CH - img.height * k) / 2, img.width * k, img.height * k); } g.lineWidth = 10; g.strokeStyle = '#e8c274'; g.beginPath(); g.roundRect(3, 3, CW - 6, CH - 6, 18); g.stroke(); return c; }
  function drop(g, T, t) {
    g.fillStyle = '#060509'; g.fillRect(0, 0, W, H); const q = g.createRadialGradient(CX, CY, 0, CX, CY, 700); q.addColorStop(0, `rgba(${T.c1},.55)`); q.addColorStop(0.5, `rgba(${T.c1},.16)`); q.addColorStop(1, `rgba(${T.c1},0)`); g.fillStyle = q; g.fillRect(0, 0, W, H);
    g.save(); g.translate(CX, CY); g.rotate(t * 0.5); for (let i = 0; i < 18; i++) { g.rotate(TAU / 18); g.fillStyle = `rgba(${T.c2},${i % 2 ? 0.05 : 0.09})`; g.beginPath(); g.moveTo(0, 0); g.lineTo(1000, -46); g.lineTo(1000, 46); g.fill(); } g.restore();
  }

  function build(id) {
    const G = R.GEN[id], T = ZL.TH[id], img = ZL.splash(id), [sx, sy, h] = ZL.SPLASH[id] || [0.5, 0.42, 900], w = h * 2 / 3, F = ZL.FACTIONS[G.f];
    el = document.createElement('div'); el.id = 'burst'; el.style.cssText = `--a:${T.c1};--b:${T.c2};--f:${F.rgb}`;
    el.innerHTML = `<div class="scene"><div class="after"><canvas class="amb"></canvas>${SET.fx === 'low' ? '' : '<div class="rays2"></div>'}<div class="fc br">${SEAL[G.f]}</div><div class="rg"></div><div class="rg r2"></div>
        <div class="para"><div class="frm"><i></i></div><img class="gh" src="${img}" alt=""><img class="gh" src="${img}" alt=""><img class="hero" src="${img}" alt="${G.n}"></div><div class="fxh"></div>
        <div class="tx"><div class="st">${'<i>★</i>'.repeat(G.s)}</div><div class="nv br${G.n.length > 2 ? ' n3' : ''}">${[...G.n].map(c => `<b>${c}</b>`).join('')}</div><div class="tv br${ZL.GI[id].title.length > 3 ? ' n4' : ''}">${ZL.GI[id].title}</div><div class="sp br">${SEAL[G.f]}</div><div class="say">「${SAY[id] || G.n + '在此！'}」</div><div class="inf"></div></div></div>
      <canvas class="gl"></canvas></div><div class="wh"></div><div class="nx">點擊繼續</div>`;
    el.querySelectorAll('.para img').forEach(i => Object.assign(i.style, { width: w + 'px', height: h + 'px', left: 410 - sx * w + 'px', top: 360 - sy * h + 'px', transformOrigin: `${sx * 100}% ${sy * 100}%` }));
    $('#stage').appendChild(el); return el;
  }
  /** 跟著手指、滑鼠、手機傾斜晃動；沒人碰就自己輕輕晃 */
  function sway() {
    const pa = el.querySelector('.para'), fr = el.querySelector('.frm'), tx = el.querySelector('.tx'), fc = el.querySelector('.fc'); let x = 0, y = 0, gx = 0, gy = 0, last = -9e9, b0 = null, on = true;
    const mv = e => { const r = el.getBoundingClientRect(); gx = cl(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1); gy = cl(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1); last = performance.now(); };
    const tilt = e => { if (e.beta == null) return; const an = ((screen.orientation && screen.orientation.angle) || window.orientation || 0), [a, b] = an === 90 ? [e.beta, -e.gamma] : an === 270 || an === -90 ? [-e.beta, e.gamma] : [e.gamma, e.beta]; if (!b0) b0 = [a, b]; gx = cl((a - b0[0]) / 18, -1, 1); gy = cl((b - b0[1]) / 18, -1, 1); last = performance.now(); };
    el.addEventListener('pointermove', mv); addEventListener('deviceorientation', tilt);
    (function run(now) { if (!on) return; requestAnimationFrame(run); if (now - last > 1800) { gx = Math.sin(now / 1500) * 0.55; gy = Math.cos(now / 2100) * 0.4; } x += (gx - x) * 0.07; y += (gy - y) * 0.07; pa.style.setProperty('--x', x.toFixed(3)); pa.style.setProperty('--y', y.toFixed(3)); fr.style.setProperty('--h', (50 + x * 60).toFixed(1) + '%'); tx.style.transform = `translate(${(x * 9).toFixed(1)}px,${(y * 5).toFixed(1)}px)`; fc.style.translate = `${(-x * 22).toFixed(1)}px ${(-y * 12).toFixed(1)}px`; })(performance.now());
    return () => { on = false; removeEventListener('deviceorientation', tilt); };
  }

  async function play(id, o) {
    o = o || {}; const G = R.GEN[id], T = ZL.TH[id]; if (!G || !T || busy) return; busy = true; fast = false; wakes = [];
    const [hero, bk] = await Promise.all([load(`assets/gen/${ZL.GI[id].img}.webp`), load('assets/ui/cardback.webp'), load(ZL.splash(id)), document.fonts ? document.fonts.load('60px Brush', G.n).catch(() => {}) : 0]); if (!hero) { busy = false; return; }
    if (ZL.Sig) ZL.Sig.warm(); build(id); const $e = s => el.querySelector(s), inf = $e('.inf'), t0 = R.TAC['g_' + id];
    inf.innerHTML = `${ZL.tacI('g_' + id, {})}<div><b>${t0.n}</b><span>${o.note || '招牌戰法'}</span></div>`;
    const cv = $e('.gl'), g = cv.getContext('2d'); cv.width = W * Q; cv.height = H * Q; g.setTransform(Q, 0, 0, Q, 0, 0); cv.style.transform = `scale(${(1 + ZL.V.sx / ZL.V.sk / 640).toFixed(3)},${(1 + ZL.V.sy / ZL.V.sk / 360).toFixed(3)})`;      // 螢幕比 16:9 寬的地方也要蓋到
    const fr = face(hero, id, T), bc = back(bk), K = glass(CX, CY - 20), after = $e('.after'); after.style.visibility = 'hidden'; let phase = 0, crack = 0, pt = performance.now(), snap = null, stop = null, on = true;
    const card = (th, s, dy) => { const c = Math.cos(th), k = c >= 0 ? fr : bc; g.save(); g.translate(CX, CY + dy); g.scale(Math.max(0.02, Math.abs(c)) * s, s); g.shadowColor = `rgba(${T.c1},.9)`; g.shadowBlur = 34; g.drawImage(k, -CW / 2, -CH / 2, CW, CH); g.shadowBlur = 0; if (Math.abs(c) < 0.96) { g.fillStyle = `rgba(0,0,0,${(1 - Math.abs(c)) * 0.5})`; g.fillRect(-CW / 2, -CH / 2, CW, CH); } g.restore(); };
    const cracks = p => { g.lineCap = 'round'; for (const [w, c] of [[7, `rgba(${T.c1},.5)`], [2.2, 'rgba(255,255,255,.95)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const e of K.E) { const q = cl((p - e.at) * 5, 0, 1); if (q <= 0) continue; const [a, b] = e.p; g.moveTo(a[0], a[1]); g.lineTo(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q); } g.stroke(); } };
    const draw = now => {
      if (!on || !cv.isConnected) return; requestAnimationFrame(draw); const t = Math.max(0, now - pt) / 1000;
      if (phase === 0) { drop(g, T, t); const p = out(seg(t, 0, 0.95)); card((1 - p) * Math.PI * 5, 0.55 + 0.45 * p, -60 * (1 - p) + Math.sin(t * 3) * 5); }
      else if (phase === 1) { drop(g, T, t); const s = 1 + 0.05 * Math.exp(-t * 7); card(0, s, 0); cracks(crack * out(seg(t, 0, 0.2)) + prev * (1 - out(seg(t, 0, 0.2)))); }
      else if (phase === 2) {
        g.clearRect(0, 0, W, H); if (t > 1.15) { on = false; cv.style.display = 'none'; return; }
        for (const s of K.S) { const u = Math.max(0, t - s.d); g.save(); g.translate(s.x + s.vx * u, s.y + s.vy * u + 620 * u * u); g.rotate(s.r * u); const z = 1 + s.z * u * 1.3; g.scale(z * (0.25 + 0.75 * Math.abs(Math.cos(s.f * u))), z); g.globalAlpha = 1 - seg(u, 0.5, 1.05); poly(g, s.q); g.save(); g.clip(); g.drawImage(snap, -s.x, -s.y, W, H); g.fillStyle = `rgba(255,255,255,${s.h * Math.abs(Math.sin(s.f * u + 0.4)) * 0.8})`; g.fillRect(-420, -420, 840, 840); g.restore(); g.lineWidth = 2; g.strokeStyle = `rgba(${T.c2},.95)`; g.stroke(); g.restore(); }
      }
    };
    let prev = 0; requestAnimationFrame(draw); el.addEventListener('click', hurry); if (matchMedia('(prefers-reduced-motion: reduce)').matches) hurry();
    An(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); snd('whoosh', 0.8); await wait(950); snd('gong'); await wait(420);
    for (const [c, w, n] of [[0.24, 460, 8], [0.52, 400, 13], [1.05, 340, 20]]) { prev = crack; crack = c; phase = 1; pt = performance.now(); snd('drum'); snd('slash'); quake(n); spark(CX, CY, 16 + n, T.c2, [3, 12]); if (!fast) An($e('.wh'), [{ opacity: 0.22 + n / 60 }, { opacity: 0 }], { duration: 160 }); await wait(w); }
    // 碎掉
    { const [c, sg] = cvs(W, H); sg.setTransform(1, 0, 0, 1, 0, 0); sg.drawImage(cv, 0, 0); snap = c; } phase = 2; pt = performance.now(); if (fast) { on = false; cv.style.display = 'none'; }
    after.style.visibility = ''; if (SET.fx !== 'low' && ZL.Sig) stop = ZL.Sig.ambient($e('.amb'), id); const unsway = sway();
    snd('glass'); snd('boom'); quake(30); spark(CX, CY, 150, T.c2, [6, 24], [0.5, 1.3]); An($e('.wh'), [{ opacity: 1 }, { opacity: 0 }], { duration: 460, easing: 'ease-out' });
    An($e('.frm'), [{ opacity: 0, transform: 'perspective(1200px) rotateY(70deg) scale(.5)' }, { opacity: 1, transform: 'perspective(1200px) rotateY(0) scale(1)' }], { duration: 620 });
    An($e('.hero'), [{ opacity: 0, transform: 'translate(210px,90px) scale(.2)' }, { opacity: 1, transform: 'translate(0,-10px) scale(1.17)', offset: 0.5 }, { opacity: 1, transform: 'none' }], { duration: 780, easing: 'cubic-bezier(.2,.75,.3,1)' });
    el.querySelectorAll('.gh').forEach((x, i) => An(x, [{ opacity: 0.75, transform: 'translate(210px,90px) scale(.3)' }, { opacity: 0.5, transform: 'scale(1.2)', offset: 0.45 }, { opacity: 0, transform: `scale(${1.55 + i * 0.35})` }], { duration: 760 + i * 180, delay: 60 + i * 70, easing: 'ease-out' }));
    if (!fast && ZL.Sig) ZL.Sig.play(id, { host: $e('.fxh'), side: 0, from: [300, 380], to: [[430, 340]], mine: [[430, 340]], sp: 0.85 });
    An($e('.fc'), [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'none' }], { duration: 900 }); await wait(640);
    for (const [i, b] of [...el.querySelectorAll('.nv b')].entries()) { An(b, [{ clipPath: 'polygon(0% 0%,0% 0%,0% 0%)', transform: 'scale(1.5)', filter: 'brightness(2.6)' }, { clipPath: 'polygon(0% 0%,260% 0%,0% 260%)', transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 330, easing: 'cubic-bezier(.35,.1,.2,1)' }); snd('whoosh', 0.28); spark(960, (G.n.length > 2 ? 195 : 225) + i * (G.n.length > 2 ? 152 : 206), 26, T.c2, [3, 14]); await wait(210); }
    An($e('.tv'), [{ opacity: 0, transform: 'translateY(-26px)' }, { opacity: 1, transform: 'none' }], { duration: 360 }); await wait(160);
    for (const [i, s] of [...el.querySelectorAll('.st i')].entries()) { An(s, [{ opacity: 0, transform: 'scale(4) rotate(-50deg)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.5,0,.8,.6)' }); await wait(130); snd('anvil', i); quake(5); spark(848 + i * 58, 68, 12, '255,226,140', [3, 10]); }
    An($e('.sp'), [{ opacity: 0, transform: 'scale(3.2) rotate(14deg)' }, { opacity: 1, transform: 'scale(.94) rotate(-7deg)', offset: 0.7 }, { opacity: 1, transform: 'scale(1) rotate(-7deg)' }], { duration: 300, easing: 'cubic-bezier(.6,0,.9,.5)' }); await wait(210); snd('boom'); quake(14);
    An($e('.say'), [{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }], { duration: 420 }); An(inf, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 120 }); await wait(460);
    el.removeEventListener('click', hurry); if (fast) SFX.gong(); $e('.nx').style.display = 'block';
    await new Promise(r => setTimeout(() => el.addEventListener('click', () => { SFX.tap(); r(); }, { once: true }), 380));
    on = false; const e = el; await e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished.catch(() => {}); if (stop) stop(); unsway(); e.remove(); el = null; busy = false;
  }
  ZL.Burst = play; ZL.Burst.has = id => !!(ZL.TH && ZL.TH[id] && SAY[id]);
})();
