/* 次元突破：五星武將登場。卡背旋轉飛進來 → 翻面，人藏在陰影裡 → 從裡面撞三下，整個螢幕裂開 → 慢動作碎掉 → 武將衝出來 → 毛筆名字、星星、印章。
 * 玻璃是 glass.js 的 WebGL 碎片。全部即時運算，不用影片。點一下可以直接跳到最後。ZL.Burst(id, { note }) → Promise（點擊之後才結束） */
(function () {
  const { $, FX, SFX, SET } = ZL, R = window.ZLR, TAU = Math.PI * 2;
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
  const CX = 640, CY = 350, CW = 330, CH = 486;
  let el = null, busy = false, fast = false, wakes = [];
  const wait = ms => fast ? Promise.resolve() : new Promise(r => { let t = 0; const f = () => { clearTimeout(t); wakes = wakes.filter(x => x !== f); r(); }; t = setTimeout(f, ms); wakes.push(f); });
  const An = (e, kf, o) => { const a = e.animate(kf, Object.assign({ duration: 400, fill: 'both', easing: 'cubic-bezier(.2,.8,.2,1)' }, o)); if (fast) a.finish(); return a; };
  const snd = (n, ...a) => { if (!fast) SFX[n](...a); }, spark = (x, y, ...a) => { if (!fast) FX.spark(...ZL.sc(x, y), ...a); }, quake = n => { if (!fast) FX.shake = Math.max(FX.shake, n); }, suck = n => { if (!fast) FX.gather(...ZL.sc(CX, CY), n, ZL.TH[el._id].c2, 260 * ZL.V.sk); };
  function hurry() { if (fast || !el) return; fast = true; wakes.slice().forEach(f => f()); el.getAnimations({ subtree: true }).forEach(a => { try { if (a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch (e) {} }); }

  const cvs = (w, h, q) => { const c = document.createElement('canvas'); c.width = Math.round(w * q); c.height = Math.round(h * q); const g = c.getContext('2d'); g.setTransform(c.width / w, 0, 0, c.height / h, 0, 0); return [c, g]; };
  /** 登場前的背景：主題色的星雲和光束。B＝整個螢幕在場景座標裡的範圍（不拉伸） */
  function paintBg(T, B, q) {
    const [c, g] = cvs(B.w, B.h, q); g.translate(-B.x0, -B.y0); g.fillStyle = '#050409'; g.fillRect(B.x0, B.y0, B.w, B.h);
    let r = g.createRadialGradient(CX, CY, 0, CX, CY, 780); r.addColorStop(0, `rgba(${T.c1},.6)`); r.addColorStop(0.3, `rgba(${T.c1},.22)`); r.addColorStop(1, `rgba(${T.c1},0)`); g.fillStyle = r; g.fillRect(B.x0, B.y0, B.w, B.h);
    g.save(); g.translate(CX, CY); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 30; i++) { const a = rnd(0, TAU), w = rnd(0.015, 0.085), l = rnd(480, 980); r = g.createRadialGradient(0, 0, 80, 0, 0, l); r.addColorStop(0, `rgba(${T.c2},${rnd(0.04, 0.15).toFixed(3)})`); r.addColorStop(1, `rgba(${T.c1},0)`); g.fillStyle = r; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * l, Math.sin(a - w) * l); g.lineTo(Math.cos(a + w) * l, Math.sin(a + w) * l); g.fill(); } g.restore();
    for (let i = 0; i < 110; i++) { const x = rnd(B.x0, B.x0 + B.w), y = rnd(B.y0, B.y0 + B.h), d = rnd(0.6, 2.3); g.fillStyle = `rgba(${T.c2},${rnd(0.12, 0.7).toFixed(2)})`; g.beginPath(); g.arc(x, y, d, 0, TAU); g.fill(); }
    r = g.createRadialGradient(CX, CY, 330, CX, CY, 900); r.addColorStop(0, 'rgba(3,2,6,0)'); r.addColorStop(1, 'rgba(3,2,6,.86)'); g.fillStyle = r; g.fillRect(B.x0, B.y0, B.w, B.h); return c;
  }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  /** 金框：上下角和兩側的雕花照原比例，中間的龍鱗紋一段一段接上去 */
  function goldFrame(g, f) {
    if (!f) return; const k = CW / f.width, top = 170, m0 = 230, m1 = 340, b0 = 400, fix = (top + m1 - m0 + f.height - b0) * k, gap = (CH - fix) / 2, n = Math.max(1, Math.round(gap / (60 * k))); let y = 0;
    const put = (s0, s1, h) => { g.drawImage(f, 0, s0, f.width, s1 - s0, 0, y, CW, h + 0.6); y += h; };
    put(0, top, top * k); for (let i = 0; i < n; i++) put(170, 230, gap / n); put(m0, m1, (m1 - m0) * k); for (let i = 0; i < n; i++) put(340, 400, gap / n); put(b0, f.height, (f.height - b0) * k);
  }
  /** 卡片正面。lit＝false：人藏在陰影裡，只有輪廓光和最亮的地方看得到；true：掃光用的全亮版 */
  function face(hero, frame, T, q, lit) {
    const [c, g] = cvs(CW, CH, q), x0 = 19, y0 = 36, w0 = CW - 38, h0 = CH - 56, k = Math.max(w0 / hero.width, h0 / hero.height) * 1.02, w = hero.width * k, h = hero.height * k, x = CW / 2 - w / 2, y = y0 + (h0 - h) * 0.2;
    const lay = f => { const [a, b] = cvs(CW, CH, q); b.drawImage(hero, x, y, w, h); f(b); return a; }, tint = (b, col) => { b.globalCompositeOperation = 'source-atop'; b.fillStyle = col; b.fillRect(0, 0, CW, CH); };
    g.save(); rr(g, x0, y0, w0, h0, 22); g.clip();
    let r = g.createLinearGradient(0, y0, 0, CH); r.addColorStop(0, '#120c18'); r.addColorStop(1, '#040307'); g.fillStyle = r; g.fillRect(0, 0, CW, CH);
    r = g.createRadialGradient(CW / 2, CH * 0.36, 0, CW / 2, CH * 0.36, CW * 0.98); r.addColorStop(0, `rgba(${T.c2},.92)`); r.addColorStop(0.3, `rgba(${T.c1},.72)`); r.addColorStop(1, `rgba(${T.c1},.05)`); g.fillStyle = r; g.fillRect(0, 0, CW, CH);
    if (lit) g.drawImage(lay(() => {}), 0, 0, CW, CH);
    else {
      const rim = lay(b => tint(b, `rgb(${T.c2})`)); g.save(); g.shadowColor = `rgba(${T.c1},1)`; g.shadowBlur = 22 * q; g.drawImage(rim, -1.6, -2.2, CW, CH); g.restore(); g.drawImage(rim, 1.6, -0.8, CW, CH);
      g.drawImage(lay(b => { b.globalCompositeOperation = 'multiply'; b.drawImage(hero, x, y, w, h); b.drawImage(hero, x, y, w, h); tint(b, 'rgba(5,3,10,.5)'); }), 0, 0, CW, CH);
      r = g.createLinearGradient(0, CH * 0.5, 0, CH); r.addColorStop(0, 'rgba(4,3,8,0)'); r.addColorStop(1, 'rgba(4,3,8,.9)'); g.fillStyle = r; g.fillRect(0, 0, CW, CH);
    }
    g.restore(); goldFrame(g, frame); return c;
  }

  function build(id) {
    const G = R.GEN[id], T = ZL.TH[id], img = ZL.splash(id), [sx, sy, h] = ZL.SPLASH[id] || [0.5, 0.42, 900], w = h * 2 / 3, F = ZL.FACTIONS[G.f];
    el = document.createElement('div'); el.id = 'burst'; el._id = id; el.style.cssText = `--a:${T.c1};--b:${T.c2};--f:${F.rgb}`;
    el.innerHTML = `<div class="scene"><div class="after"><canvas class="amb"></canvas>${SET.fx === 'low' ? '' : '<div class="rays2"></div>'}<div class="fc br">${SEAL[G.f]}</div><div class="rg"></div><div class="rg r2"></div>
        <div class="para"><div class="frm"><i></i></div><img class="gh" src="${img}" alt=""><img class="gh" src="${img}" alt=""><img class="hero" src="${img}" alt="${G.n}"></div><div class="fxh"></div>
        <div class="tx"><div class="st">${'<i>★</i>'.repeat(G.s)}</div><div class="nv br${G.n.length > 2 ? ' n3' : ''}">${[...G.n].map(c => `<b>${c}</b>`).join('')}</div><div class="tv br${ZL.GI[id].title.length > 3 ? ' n4' : ''}">${ZL.GI[id].title}</div><div class="sp br">${SEAL[G.f]}</div><div class="say">「${SAY[id] || G.n + '在此！'}」</div><div class="inf"></div></div></div>
      <div class="pre"><canvas class="bgc"></canvas><i class="halo"></i><div class="cdw"><div class="cd"><img class="cb" src="assets/ui/cardback.webp" alt=""><div class="cf"></div></div></div></div><canvas class="gl"></canvas></div><div class="wh"></div><div class="nx">點擊繼續</div>${ZL.Share.btn('bs')}`; el.querySelector('.shb').onclick = e => { e.stopPropagation(); ZL.Share.open(ZL.Share.pull([id])); };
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
    const [hero, frame] = await Promise.all([load(ZL.splash(id)).then(x => x || load(`assets/gen/${ZL.GI[id].img}.webp`)), load('assets/frame.webp'), load('assets/ui/cardback.webp'), document.fonts ? document.fonts.load('60px Brush', G.n).catch(() => {}) : 0]); if (!hero) { busy = false; return; }
    if (ZL.Sig) ZL.Sig.warm(); build(id); const $e = s => el.querySelector(s), inf = $e('.inf'), t0 = R.TAC['g_' + id], low = SET.fx === 'low';
    inf.innerHTML = `${ZL.tacI('g_' + id, {})}<div><b>${t0.n}</b><span>${o.note || '招牌戰法'}</span></div>`;
    const ox = ZL.V.sx / ZL.V.sk, oy = ZL.V.sy / ZL.V.sk, B = { x0: -ox, y0: -oy, w: 1280 + ox * 2, h: 720 + oy * 2 }, q = Math.min(low ? 0.8 : 1.4, ZL.V.sk * ZL.V.s * (devicePixelRatio || 1));      // 畫布跟螢幕一樣寬，不再拉伸
    const bgc = paintBg(T, B, Math.min(1, q)), dark = face(hero, frame, T, q), lit = face(hero, frame, T, q, true), after = $e('.after'), pre = $e('.pre'), cd = $e('.cd'), cf = $e('.cf'), cv = $e('.gl'), halo = $e('.halo');
    { const c = $e('.bgc'); c.width = bgc.width; c.height = bgc.height; c.getContext('2d').drawImage(bgc, 0, 0); } cf.append(dark, lit); lit.className = 'lit'; after.style.visibility = 'hidden'; cv.style.visibility = 'hidden'; cv.width = Math.round(B.w * q); cv.height = Math.round(B.h * q);
    let GL = null, on = true, stop = null; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) GL = ZL.Glass(cv, Object.assign({ cx: CX, cy: CY - 14, c1: T.c1, c2: T.c2, q, low }, B));
    const S = { c0: 0, c1: 0, t: 0, rise: 0, brk: 0, u: 0, last: 0 };      // 裂到哪、什麼時候打的、什麼時候碎的
    const loop = now => {
      if (!on || !cv.isConnected) return; requestAnimationFrame(loop); const dt = Math.min(0.05, (now - (S.last || now)) / 1000); S.last = now;
      if (!S.brk) { const t = (now - S.t) / 1000; GL.draw(0, S.c0 + (S.c1 - S.c0) * out(seg(t, 0, 0.16)), 0.3 + 1.05 * Math.exp(-t * 7) + (S.rise ? 1.15 * seg(now, S.rise, S.rise + 420) * (0.86 + 0.14 * Math.sin(now / 17)) : 0)); return; }
      const t = now - S.brk; S.u += dt * (t < 80 ? 1.5 : t < 430 ? 0.2 : 0.2 + 1.25 * seg(t, 430, 640)); if (S.u > 1.2) { on = false; cv.style.display = 'none'; GL.free(); return; } GL.draw(S.u, 1.3, 1);      // 炸開的瞬間慢動作，再加速飛出去
    };
    el.addEventListener('click', hurry); if (matchMedia('(prefers-reduced-motion: reduce)').matches) hurry();
    // 卡背旋轉著飛進來
    An(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); snd('whoosh', 0.9);
    An(cd, [{ transform: 'translateY(560px) rotateY(-630deg) rotateZ(-14deg) scale(.6)' }, { transform: 'translateY(-16px) rotateY(8deg) rotateZ(1deg) scale(1.03)', offset: 0.84 }, { transform: 'none' }], { duration: 1050, easing: 'cubic-bezier(.17,.75,.25,1)' }); An(halo, [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 0.75, transform: 'scale(1)' }], { duration: 1050 });
    await wait(620); suck(20); await wait(430); snd('gong'); quake(5); suck(26); An(halo, [{ opacity: 0.75, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1.14)' }], { duration: 300 }); await wait(280);
    // 翻面：人藏在陰影裡，一道光掃過去
    snd('whoosh', 0.3); An(cd, [{ transform: 'rotateY(0) scale(1)' }, { transform: 'rotateY(96deg) scale(1.17)', offset: 0.5 }, { transform: 'rotateY(180deg) scale(1.06)' }], { duration: 440, easing: 'cubic-bezier(.45,0,.2,1)' }); await wait(400); snd('chime', 2); spark(CX, CY, 34, T.c2, [3, 11]);
    An(lit, [{ webkitMaskPosition: '112% 0', maskPosition: '112% 0' }, { webkitMaskPosition: '-12% 0', maskPosition: '-12% 0' }], { duration: 760, easing: 'cubic-bezier(.4,.1,.5,1)' }); await wait(700);
    // 從裡面撞三下
    if (GL && !fast) {
      const [c, g] = cvs(B.w, B.h, q); g.drawImage(bgc, 0, 0, B.w, B.h); g.translate(ox, oy); const r = g.createRadialGradient(CX, CY, 0, CX, CY, 420); r.addColorStop(0, `rgba(${T.c1},.62)`); r.addColorStop(1, `rgba(${T.c1},0)`); g.fillStyle = r; g.fillRect(CX - 420, CY - 420, 840, 840); g.drawImage(dark, CX - CW * 0.53, CY - CH * 0.53, CW * 1.06, CH * 1.06);
      GL.image(c); GL.draw(0, 0, 0); cv.style.visibility = ''; pre.style.visibility = 'hidden'; S.t = performance.now() - 1e4; requestAnimationFrame(loop);
      for (const [c1, w, n, z] of [[0.17, 430, 8, 1.012], [0.44, 370, 14, 1.022], [0.92, 150, 22, 1.04]]) { if (fast) break; S.c0 = S.c1; S.c1 = c1; S.t = performance.now(); snd('drum'); snd('slash'); quake(n); spark(CX, CY - 14, 12 + n, T.c2, [3, 13]); An($e('.wh'), [{ opacity: 0.12 + n / 90 }, { opacity: 0 }], { duration: 170 }); An(cv, [{ transform: 'none' }, { transform: `translate(${rnd(-6, 6)}px,${rnd(-5, 5)}px) scale(${z})`, offset: 0.18 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); await wait(w); }
      if (!fast) { S.rise = performance.now(); S.c0 = S.c1; S.c1 = 1.3; S.t = S.rise; snd('whoosh', 0.45); suck(30); An(cv, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }], { duration: 400, easing: 'cubic-bezier(.6,0,.9,.5)' }); await wait(400); }
    }
    // 碎掉
    pre.style.visibility = 'hidden'; S.brk = performance.now(); if (fast || !GL) { on = false; cv.style.display = 'none'; if (GL) GL.free(); } else An(cv, [{ transform: 'none' }, { transform: 'none' }], { duration: 1 });
    after.style.visibility = ''; if (!low && ZL.Sig) stop = ZL.Sig.ambient($e('.amb'), id); const unsway = sway();
    snd('glass'); snd('boom'); quake(30); spark(CX, CY, 120, T.c2, [6, 24], [0.5, 1.3]); An($e('.wh'), [{ opacity: 0.95 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
    An($e('.frm'), [{ opacity: 0, transform: 'perspective(1200px) rotateY(70deg) scale(.5)' }, { opacity: 1, transform: 'perspective(1200px) rotateY(0) scale(1)' }], { duration: 620, delay: 340 });
    An($e('.hero'), [{ opacity: 0, transform: 'translate(230px,30px) scale(.46)' }, { opacity: 1, transform: 'translate(214px,26px) scale(.6)', offset: 0.36 }, { opacity: 1, transform: 'translate(0,-10px) scale(1.17)', offset: 0.72 }, { opacity: 1, transform: 'none' }], { duration: 1100, easing: 'cubic-bezier(.3,.6,.3,1)' });
    el.querySelectorAll('.gh').forEach((x, i) => An(x, [{ opacity: 0, transform: 'translate(210px,26px) scale(.6)' }, { opacity: 0.6, transform: 'scale(1.2)', offset: 0.45 }, { opacity: 0, transform: `scale(${1.55 + i * 0.35})` }], { duration: 760 + i * 180, delay: 400 + i * 70, easing: 'ease-out' }));
    await wait(420); snd('whoosh', 0.25); quake(16); if (!fast && ZL.Sig) ZL.Sig.play(id, { host: $e('.fxh'), side: 0, from: [300, 380], to: [[430, 340]], mine: [[430, 340]], sp: 0.85 });
    An($e('.fc'), [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'none' }], { duration: 900 }); await wait(640);
    for (const [i, b] of [...el.querySelectorAll('.nv b')].entries()) { An(b, [{ clipPath: 'polygon(0% 0%,0% 0%,0% 0%)', transform: 'scale(1.5)', filter: 'brightness(2.6)' }, { clipPath: 'polygon(0% 0%,260% 0%,0% 260%)', transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 330, easing: 'cubic-bezier(.35,.1,.2,1)' }); snd('whoosh', 0.28); spark(960, (G.n.length > 2 ? 195 : 225) + i * (G.n.length > 2 ? 152 : 206), 26, T.c2, [3, 14]); await wait(210); }
    An($e('.tv'), [{ opacity: 0, transform: 'translateY(-26px)' }, { opacity: 1, transform: 'none' }], { duration: 360 }); await wait(160);
    for (const [i, s] of [...el.querySelectorAll('.st i')].entries()) { An(s, [{ opacity: 0, transform: 'scale(4) rotate(-50deg)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.5,0,.8,.6)' }); await wait(130); snd('anvil', i); quake(5); spark(848 + i * 58, 68, 12, '255,226,140', [3, 10]); }
    An($e('.sp'), [{ opacity: 0, transform: 'scale(3.2) rotate(14deg)' }, { opacity: 1, transform: 'scale(.94) rotate(-7deg)', offset: 0.7 }, { opacity: 1, transform: 'scale(1) rotate(-7deg)' }], { duration: 300, easing: 'cubic-bezier(.6,0,.9,.5)' }); await wait(210); snd('boom'); quake(14);
    An($e('.say'), [{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }], { duration: 420 }); An(inf, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 120 }); await wait(460);
    el.removeEventListener('click', hurry); if (fast) SFX.gong(); $e('.nx').style.display = 'block'; $e('.shb').style.display = 'flex';
    await new Promise(r => setTimeout(() => el.addEventListener('click', () => { SFX.tap(); r(); }, { once: true }), 380));
    on = false; const e = el; await e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished.catch(() => {}); if (stop) stop(); unsway(); e.remove(); el = null; busy = false;
  }
  ZL.Burst = play; ZL.Burst.has = id => !!(ZL.TH && ZL.TH[id] && SAY[id]);
})();
