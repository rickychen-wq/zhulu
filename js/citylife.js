/* 主城的生活感：炊煙、火把和燈籠的光、櫻花、飛鳥，還有走來走去的百姓、巡邏的士兵、推車的商人。
 * 兩張小畫布：人在建築底下（走到房子後面會被擋住），煙、燈、花、鳥在上面；每秒 18 格。座標是主城場景的 1280×720 */
(function () {
  const { SET } = ZL, R = window.ZLR, $ = ZL.$;
  // 炊煙：[x, y, 大小, 濃度]
  const SMK = [[352, 258, 1.05, .85], [1052, 250, 1.1, .85], [352, 424, 1.1, .85], [1030, 444, 1, .8], [206, 532, 1.05, .85], [1224, 156, 1.55, 1], [262, 388, .9, .7], [940, 490, .9, .75], [540, 526, .9, .75], [828, 526, .9, .75]];
  // 燈火：[x, y, 半徑, 只有晚上]
  const LMP = [[484, 572, 26, 0], [886, 571, 26, 0], [1222, 196, 24, 0], [425, 397, 30, 1], [509, 391, 30, 1], [863, 390, 30, 1], [947, 398, 30, 1], [629, 463, 34, 1], [742, 463, 34, 1], [628, 508, 34, 1], [742, 508, 34, 1], [526, 541, 34, 1], [843, 541, 34, 1], [231, 473, 30, 1], [1146, 433, 30, 1], [350, 300, 52, 1], [1040, 304, 54, 1], [345, 476, 54, 1], [1020, 482, 52, 1], [432, 520, 52, 1], [940, 516, 46, 1], [600, 442, 52, 1], [768, 446, 56, 1], [886, 470, 44, 1], [677, 596, 40, 1]];
  // 櫻花樹：[x, y]
  const SAK = [[578, 420], [622, 414], [585, 428], [612, 422]];
  // 走路的路線（避開建築）：[點, 誰, 幾個人]；p＝百姓、s＝兩個一排的士兵、c＝推車、f＝挑擔的農夫
  const RT = [
    [[[688, 474], [690, 436], [694, 392], [742, 348], [772, 322]], 'p', 3], [[[356, 356], [430, 350], [520, 356], [610, 372], [690, 390], [780, 372], [862, 350], [962, 348], [1012, 352]], 'p', 5], [[[1016, 356], [930, 364], [820, 388], [716, 404], [620, 392], [520, 372], [420, 366], [350, 372]], 'c', 2],
    [[[330, 420], [392, 384], [470, 376], [560, 384], [648, 408], [700, 440], [716, 474]], 's', 2], [[[1030, 412], [964, 380], [876, 374], [790, 384], [712, 410], [690, 448]], 'p', 3], [[[712, 474], [724, 430], [742, 404], [800, 396], [828, 420]], 'p', 2],
    [[[656, 474], [652, 432], [646, 398], [604, 384], [560, 398]], 'p', 2], [[[676, 644], [682, 676], [688, 724]], 'c', 1], [[[694, 724], [690, 690], [684, 648]], 'f', 2], [[[88, 300], [140, 288], [196, 268], [226, 250]], 'f', 2], [[[1282, 292], [1230, 284], [1180, 264], [1156, 250]], 'c', 1], [[[560, 516], [600, 506], [660, 494], [720, 492], [790, 506], [820, 520]], 's', 1]
  ];
  const CL = ['#7c5a3a', '#8a3b2c', '#3f5d52', '#5b4a6e', '#a0814e', '#4a5a78', '#6d6a52', '#93604a'];
  let cv = null, g = null, ov = null, o = null, S = 0, tmr = 0, P = null, last = 0, T = 40; const calm = !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = R.rng(33), len = p => { const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return l; };
  function at(r, d) { let i = 1; while (i < r.l.length - 1 && r.l[i] < d) i++; const a = r.p[i - 1], b = r.p[i], q = Math.max(0, Math.min(1, (d - r.l[i - 1]) / ((r.l[i] - r.l[i - 1]) || 1))); return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, b[0] >= a[0] ? 1 : -1]; }
  function crowd() {
    P = []; for (const [p, k, n] of RT) { const r = { p, l: len(p) }; r.L = r.l[r.l.length - 1]; for (let i = 0; i < n; i++) P.push({ r, k, d: r.L * (i + rnd() * .7) / n, v: (k === 's' ? 13 : k === 'c' ? 8 : 9 + rnd() * 5) * (k === 'p' && rnd() < .5 ? -1 : 1), c: CL[P.length * 3 % CL.length], c2: CL[(P.length * 5 + 2) % CL.length], f: rnd() * 6, o: (rnd() - .5) * 8, h: rnd(), w: 0 }); }
  }
  /** 一個小人：影子、兩條腿、長袍、頭、帽子或髮髻 */
  function man(x, y, c, f, dir, k, h, nt) {
    const b = Math.abs(Math.sin(f)) * .9, l = Math.sin(f) * 1.7; g.fillStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.ellipse(x + 1, y + .3, 3.6, 1.5, 0, 0, 7); g.fill(); g.strokeStyle = '#2b2119'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - .8, y - 3 - b); g.lineTo(x - .9 + l, y); g.moveTo(x + .8, y - 3 - b); g.lineTo(x + .9 - l, y); g.stroke(); y -= b;
    g.fillStyle = c; g.beginPath(); g.moveTo(x - 2.7, y - 1.8); g.lineTo(x - 1.7, y - 8.4); g.quadraticCurveTo(x, y - 9.3, x + 1.7, y - 8.4); g.lineTo(x + 2.7, y - 1.8); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,240,210,.20)'; g.fillRect(x - 2.1, y - 8, 1.5, 5.6); g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(x - 2.1, y - 5.6, 4.2, .9);
    g.fillStyle = '#d8b08a'; g.beginPath(); g.arc(x, y - 10.4, 1.75, 0, 7); g.fill();
    if (k === 's') { g.fillStyle = '#3a3f48'; g.beginPath(); g.arc(x, y - 10.9, 2, Math.PI, 0); g.fill(); g.fillStyle = '#c8362a'; g.fillRect(x - .5, y - 14.4, 1, 2); g.strokeStyle = '#5d4630'; g.lineWidth = .9; g.beginPath(); g.moveTo(x + 2.9 * dir, y - .5); g.lineTo(x + 2.9 * dir, y - 15); g.stroke(); g.fillStyle = '#dfe4ea'; g.beginPath(); g.moveTo(x + 2.9 * dir - .9, y - 15); g.lineTo(x + 2.9 * dir, y - 18); g.lineTo(x + 2.9 * dir + .9, y - 15); g.fill(); }
    else if (k === 'f' || h > .72) { g.fillStyle = '#cfae6c'; g.beginPath(); g.moveTo(x - 3.4, y - 10.7); g.lineTo(x, y - 13.5); g.lineTo(x + 3.4, y - 10.7); g.closePath(); g.fill(); }
    else { g.fillStyle = '#221a16'; g.beginPath(); g.arc(x, y - 10.9, 1.8, Math.PI * .95, Math.PI * 2.05); g.fill(); g.beginPath(); g.arc(x, y - 12.7, .9, 0, 7); g.fill(); }
    if (k === 'f') { g.strokeStyle = '#6b4a2a'; g.lineWidth = .9; g.beginPath(); g.moveTo(x - 6.6, y - 7.6); g.quadraticCurveTo(x, y - 9.6, x + 6.6, y - 7.6); g.stroke(); g.fillStyle = '#9a7440'; for (const q of [-6.6, 6.6]) { g.fillRect(x + q - 1.7, y - 4.8, 3.4, 2.7); g.lineWidth = .5; g.beginPath(); g.moveTo(x + q, y - 7.6); g.lineTo(x + q, y - 4.8); g.stroke(); } }
    if (nt && k !== 's' && h < .5) { const q = g.createRadialGradient(x + 3.4 * dir, y - 4, .3, x + 3.4 * dir, y - 4, 9); q.addColorStop(0, 'rgba(255,205,120,.85)'); q.addColorStop(.2, 'rgba(255,160,70,.42)'); q.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = q; g.fillRect(x + 3.4 * dir - 9, y - 13, 18, 18); }
  }
  function cart(x, y, c, f, dir) { const X = x + 8.5 * dir; g.fillStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.ellipse(X, y + .4, 7.5, 2.2, 0, 0, 7); g.fill(); g.strokeStyle = '#5b3f25'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x + 1.6 * dir, y - 5.6); g.lineTo(X, y - 4.4); g.stroke(); g.fillStyle = '#7a5531'; g.fillRect(X - 5.2, y - 6.2, 10.4, 2.5); g.fillStyle = '#c2a063'; g.beginPath(); g.ellipse(X - 1.9, y - 7.4, 2.8, 2, 0, 0, 7); g.fill(); g.fillStyle = '#a98448'; g.beginPath(); g.ellipse(X + 2, y - 7.6, 2.7, 2.1, 0, 0, 7); g.fill(); g.fillStyle = '#3a2817'; g.beginPath(); g.arc(X, y - 2, 2.5, 0, 7); g.fill(); g.strokeStyle = '#9b7443'; g.lineWidth = .7; g.beginPath(); for (let i = 0; i < 3; i++) { const a = f * .5 * dir + i * 1.05; g.moveTo(X - Math.cos(a) * 2.2, y - 2 - Math.sin(a) * 2.2); g.lineTo(X + Math.cos(a) * 2.2, y - 2 + Math.sin(a) * 2.2); } g.stroke(); man(x, y, c, f, dir, 'p', .9); }
  function walk(dt, nt, wet) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(S, 0, 0, S, 0, 0); g.lineCap = 'round'; const L = [];
    P.forEach((q, i) => { if (nt && q.k !== 's' && i % 5 > 2) return; if (wet && q.k === 'p' && i % 2) return; if (q.w > 0) q.w -= dt; else { q.d += q.v * dt * (wet ? 1.5 : 1); q.f += Math.abs(q.v) * dt * .62 * (wet ? 1.4 : 1); if (q.k === 'p' && rnd() < dt * .03) q.w = 1.5 + rnd() * 3; } if (q.d > q.r.L) { if (q.k === 'p') { q.v *= -1; q.d = q.r.L; } else q.d = 0; } else if (q.d < 0) { q.v *= -1; q.d = 0; } const [x, y, dx] = at(q.r, q.d); L.push([q, x, y + q.o * .5, dx * Math.sign(q.v), Math.min(1, q.d / 14, (q.r.L - q.d) / 14)]); });
    L.sort((a, b) => a[2] - b[2]); for (const [q, x, y, dir, a] of L) { g.globalAlpha = Math.max(0, a); const f = q.w > 0 ? 0 : q.f; if (q.k === 's') for (let i = 0; i < 6; i++) { const r = at(q.r, Math.max(0, Math.min(q.r.L, q.d - (i >> 1) * 9))); man(r[0] + (i & 1 ? 4 : -4), r[1] + (i & 1 ? 2.4 : -2.4) + q.o * .3, '#7d2a22', f + i * .7, dir, 's', 0, nt); } else if (q.k === 'c') cart(x, y, q.c, f, dir); else man(x, y, q.c, f, dir, q.k, q.h, nt); }
    g.globalAlpha = 1; if (nt) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(18,20,52,.30)'; g.fillRect(0, 0, 1280, 720); g.globalCompositeOperation = 'source-over'; }
  }
  /* 圓圓的一團光（燈）和一團煙，先畫好重複用 */
  const dot = (c, r) => { const e = document.createElement('canvas'); e.width = e.height = 64; const q = e.getContext('2d'), a = q.createRadialGradient(32, 32, 0, 32, 32, 32); c.forEach((v, i) => a.addColorStop(r[i], v)); q.fillStyle = a; q.fillRect(0, 0, 64, 64); return e; };
  let PUFF = null, GLOW = null;
  /** 三國各自的空氣：魏國飄雪、蜀國竹葉和山嵐、吳國桃花和水面的反光。畫布邊緣慢慢淡掉 */
  const fr = x => x - Math.floor(x), side = x => Math.max(0, Math.min(1, (x + 6) / 90, (1286 - x) / 90));
  function own(t, f, wx, nt, E) {
    if (f === 'wei' && wx !== 'rain' && wx !== 'snow') { o.fillStyle = nt ? '#dfe8ff' : '#fff'; for (let i = 0; i < 46; i++) { const h = fr(i * .377 + .2), p = fr(t * (.030 + h * .034) + i * .618), X = fr((i * 97.3 + t * (E ? -46 : 9 + h * 13)) / 1290) * 1290 + Math.sin(t * .7 + i) * 12, r = .9 + h * 1.6; o.globalAlpha = (nt ? .62 : .9) * Math.min(1, p * 9, (1 - p) * 9) * side(X); o.beginPath(); o.arc(X, -16 + 752 * p, r, 0, 7); o.fill(); } }
    if (f === 'shu') {
      for (let i = 0; i < 4; i++) { const X = fr((i * 380 + t * (E ? -9 : 6)) / 1660) * 1660 - 190, Y = 116 + i % 2 * 52, a = Math.max(0, Math.min(1, (X + 190) / 260, (1470 - X) / 260)); o.globalAlpha = a * (nt ? .20 : .34); o.drawImage(PUFF, X - 190, Y - 44, 380, 88); }
      if (wx !== 'rain') for (let i = 0; i < 15; i++) { const h = fr(i * .377 + .1), p = fr(t * (.040 + h * .03) + i * .618), X = fr((i * 173 + t * (E ? -60 : 14)) / 1290) * 1290 + Math.sin(p * 11 + i) * 16, q = p * 13 + i; o.globalAlpha = (nt ? .5 : .92) * Math.min(1, p * 8, (1 - p) * 8) * side(X); o.fillStyle = i % 3 ? '#a9d870' : '#d8d67a'; o.beginPath(); o.ellipse(X, 60 + 620 * p, 4.4, .6 + 1.1 * Math.abs(Math.sin(q)), .5 + Math.sin(q * .6) * .9, 0, 7); o.fill(); }
    }
    if (f === 'wu') {
      for (let i = 0; i < 30; i++) { const u = fr(i * .618), w = fr(i * .377) - .5, X = i & 1 ? 1366 - 440 * u : 4 + 440 * u, Y = 444 + 226 * u + w * 16, a = Math.sin(t * (1.1 + fr(i * .29)) + i * 2.1); if (a < .1) continue; o.globalAlpha = a * (nt ? .4 : .75) * side(X); o.fillStyle = nt ? '#a9c4ff' : '#f2fffb'; o.beginPath(); o.ellipse(X, Y, 5.5 + 4 * fr(i * .53), .75, 0, 0, 7); o.fill(); }
      if (wx !== 'rain') for (let i = 0; i < 20; i++) { const h = fr(i * .377 + .3), p = fr(t * (.036 + h * .03) + i * .618), X = fr((i * 131 + t * (E ? -70 : 12)) / 1290) * 1290 + Math.sin(p * 9 + i) * 18, q = p * 11 + i; o.globalAlpha = (nt ? .55 : .95) * Math.min(1, p * 8, (1 - p) * 8) * side(X); o.fillStyle = i & 1 ? '#ffc9d8' : '#ff9fbb'; o.beginPath(); o.ellipse(X, 40 + 650 * p, 2.9, .8 + 1.3 * Math.abs(Math.sin(q)), q * .6, 0, 7); o.fill(); }
    }
  }
  function sky(t, wx, nt) {
    const wet = wx === 'rain', E = wx === 'east'; o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, ov.width, ov.height); const s = ov.width / 1280; o.setTransform(s, 0, 0, s, 0, 0); if (!PUFF) { PUFF = dot(['rgba(236,236,240,.86)', 'rgba(214,216,224,.42)', 'rgba(196,198,208,0)'], [0, .46, 1]); GLOW = dot(['rgba(255,226,150,.72)', 'rgba(255,158,66,.28)', 'rgba(255,110,30,0)'], [0, .42, 1]); }
    LMP.forEach(([x, y, r, n], i) => { if (n && !nt) return; const f = t * (3.1 + i % 5 * .7) + i * 2.3, a = .74 + .14 * Math.sin(f) + .10 * Math.sin(f * 2.7 + 1) + .06 * Math.sin(f * 6.1), k = r * (.94 + .1 * a); o.globalAlpha = a; o.drawImage(GLOW, x - k, y - k, k * 2, k * 2); });
    if (!wet) SMK.forEach(([x, y, z, a], i) => { for (let k = 0; k < 5; k++) { const p = (t / 7.6 + k / 5 + i * .23) % 1, m = a * (nt ? .55 : 1) * (p < .12 ? p / .12 : p < .55 ? 1 - .45 * (p - .12) / .43 : .55 * (1 - (p - .55) / .45)), c = 13 * z * (.36 + 2.2 * p), X = x + (E ? -62 : 14 + i % 3 * 6) * p * (E ? 1 : p) + Math.sin(p * 7 + i) * 2.4, Y = y - 86 * z * p * (E ? .7 : 1); o.globalAlpha = Math.max(0, m); o.drawImage(PUFF, X - c, Y - c, c * 2, c * 2); } });
    if (!wet && wx !== 'snow') SAK.forEach(([x, y], i) => { for (let k = 0; k < 4; k++) { const d = 5.4 + k * 1.2 + i * .5, p = (t / d + k * .29 + i * .17) % 1, X = x + k * 6 - 8 + (E ? -130 - k * 18 : 30 + i * 8 - k * 20) * p + Math.sin(p * 9 + k) * 4, Y = y + k * 3 + 62 * p, q = p * 9 + k; o.globalAlpha = Math.min(1, p * 9, (1 - p) * 6) * .95; o.fillStyle = k & 1 ? '#ffd9e4' : '#ffbfd2'; o.beginPath(); o.ellipse(X, Y, 2.5, .7 + 1.1 * Math.abs(Math.sin(q)), q * .7, 0, 7); o.fill(); } });
    if (ZL.view) own(t, ZL.view.fac, wx, nt, E);
    if (!nt && !wet && wx !== 'snow') { o.fillStyle = '#1c191b'; for (const [per, off, x0, y0, x1, y1, z0, z1, n] of [[34, 0, -120, 190, 1420, -60, 1.1, .8, 6], [47, 20, 1400, 430, -160, 40, 1.2, .75, 5]]) { const p = ((t + off) % per) / 13; if (p > 1) continue; const cx = x0 + (x1 - x0) * p, cy = y0 + (y1 - y0) * p + Math.sin(t * .8) * 5, z = z0 + (z1 - z0) * p, D = x1 > x0 ? -1 : 1; o.globalAlpha = .85; for (let i = 0; i < n; i++) { const m = (i + 1) >> 1, X = cx + D * m * 17 * z, Y = cy + (i & 1 ? -1 : 1) * m * 8 * z + m * 3, w = Math.sin(t * 11 - i * .8) * 4.4 * z, W = 8 * z; o.beginPath(); o.moveTo(X - W, Y - w); o.quadraticCurveTo(X - W * .45, Y - w * .5 - 1.6, X, Y); o.quadraticCurveTo(X + W * .45, Y - w * .5 - 1.6, X + W, Y - w); o.quadraticCurveTo(X + W * .4, Y - w * .1 + .6, X, Y + 1.7); o.quadraticCurveTo(X - W * .4, Y - w * .1 + .6, X - W, Y - w); o.fill(); } } }
    o.globalAlpha = 1;
  }
  const live = () => !calm && SET.fx !== 'low' && ZL.page === 'city' && !document.hidden && !/battling|pulling/.test(document.body.className) && !(ZL.Air && (ZL.Air.cover || ZL.Air.rest > ZL.Air.REST[1]));
  function loop() { tmr = 0; if (!live() || !cv) return; const n = performance.now(), dt = Math.min(.2, (n - last) / 1000), wx = R.wxAt(ZL.now()); last = n; T += dt; const s = Math.min(2.2, Math.max(1, ZL.V.k * .72)); if (S !== s) { S = s; cv.width = 1280 * s; cv.height = 720 * s; const q = Math.min(1.4, s); ov.width = 1280 * q; ov.height = 720 * q; } walk(dt, wx.night, wx.id === 'rain' || wx.id === 'snow'); sky(T, wx.id, wx.night); tmr = setTimeout(() => requestAnimationFrame(loop), 1000 / (ZL.Air && ZL.Air.rest > ZL.Air.REST[0] ? 9 : 18) - 8); }
  /** 主城場景換了（日夜、天氣）：積雪、省電模式要跟著換 */
  function sync(under, over) {
    const wx = R.wxAt(ZL.now()), low = SET.fx === 'low' || calm; if (!low && !cv) { cv = document.createElement('canvas'); cv.className = 'ppl'; g = cv.getContext('2d'); ov = document.createElement('canvas'); ov.className = 'ppl'; o = ov.getContext('2d'); S = 0; crowd(); }
    if (cv) { if (low) { cv.remove(); ov.remove(); cv = ov = null; } else { if (cv.parentNode !== under) under.appendChild(cv); if (ov.parentNode !== over) over.appendChild(ov); } } let w = under.querySelector('.snw'); if (wx.id === 'snow' && ZL.Air) { if (!w) { w = document.createElement('div'); w.className = 'snw'; w.style.backgroundImage = `url(${ZL.Air.snowURL()})`; under.insertBefore(w, under.firstChild); } } else if (w) w.remove(); kick();
  }
  function kick() { if (!tmr && live() && cv) { last = performance.now(); tmr = setTimeout(() => requestAnimationFrame(loop), 30); } }
  setInterval(kick, 600); document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  /** 給大地圖用：在別的畫布上畫一個小兵，s＝大小 */
  function soldier(G, x, y, s, c, f, dir, nt) { const o = g; g = G; G.save(); G.translate(x, y); G.scale(s, s); man(0, 0, c, f, dir, 's', 0, nt); G.restore(); g = o; }
  ZL.CityLife = { soldier, sync, kick, walk, sky, RT, get t() { return T; }, set t(v) { T = v; } };
})();
