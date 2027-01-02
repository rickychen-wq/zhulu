/* 戰鬥播放：把引擎算好的戰鬥紀錄演出來。1280×720 的場景，會自動縮放到任何螢幕。 */
(function () {
  const { $, fmt, FX, SFX, SET } = ZL, R = window.ZLR, W = 240, H = 360;
  const POS = [{ x: 206, y: 268, s: 1.08, z: 3 }, { x: 6, y: 208, s: 0.92, z: 2 }, { x: 398, y: 208, s: 0.92, z: 1 }];
  const BP = { x: 150, y: 288, s: 1.5, z: 3 };      // 全服討伐的頭目：一個人站一邊，放大
  const RC = { 3: '127,182,232', 4: '185,140,255', 5: '243,201,107' };
  /* 每位武將自己的刀光顏色 */
  const SL = { guanyu: 'jade', liubei: 'jade', liaohua: 'jade', zhoucang: 'jade', zhaoyun: 'azure', zhugeliang: 'azure', huangzhong: 'gold', zhangfei: 'crimson', caocao: 'violet', simayi: 'violet', zhangliao: 'azure', xiahoudun: 'crimson', yuejin: 'azure', yujin: 'azure', sunquan: 'crimson', zhouyu: 'crimson', ganning: 'crimson', taishici: 'gold', lingtong: 'crimson', dingfeng: 'crimson', lubu: 'gold', diaochan: 'violet', zhangjiao: 'violet', huaxiong: 'black',
    sunce: 'gold', machao: 'azure', guojia: 'violet', dianwei: 'black', xuchu: 'crimson', weiyan: 'crimson', jiangwei: 'jade', luxun: 'crimson', lumeng: 'crimson', dongzhuo: 'black', xuhuang: 'azure', pangde: 'black', madai: 'azure', guanping: 'jade', huanggai: 'crimson', chengpu: 'gold', yanliang: 'gold', sunshangxiang: 'crimson', caoren: 'azure', zhanghe: 'violet', huangyueying: 'jade', yuanshao: 'gold', huatuo: 'jade', wenchou: 'black', guanxing: 'jade', zhoutai: 'crimson', xiahouyuan: 'azure', zhenji: 'azure', pangtong: 'crimson', xushu: 'jade', lusu: 'crimson', xiaoqiao: 'crimson' };
  const SLRGB = { black: '255,90,60', gold: '255,214,120', jade: '120,255,170', crimson: '255,120,80', azure: '150,210,255', violet: '200,150,255' };
  const slOf = u => SL[u.id] || (R.GEN[u.id] ? { shu: 'jade', wei: 'azure', wu: 'crimson', qun: 'violet' }[R.GEN[u.id].f] : 'black');
  /** 每位武將自己的顏色（特寫、火星、單挑都用同一組） */
  const colOf = id => (ZL.Vx ? ZL.Vx.col(id) : ZL.TH[id]) || {}, ownFx = id => !!(ZL.TH[id] || ZL.Vx && ZL.Vx.own(id));
  const EC = { fire: '255,150,70', thunder: '170,200,255', water: '110,190,255', arrow: '255,226,160', int: '205,160,255', heal: '150,255,190', dot: '255,150,80' };
  let D3 = null, HK = null, pend = 0, bnow = [null, null];      // D3＝這場用立體戰場演（ZL.B3）；HK＝現在這一下是怎麼打的；pend＝還有幾下正在路上
  let still = 0, root = null, sc = null, run = 0, sp = 1.6, U = [[], []], rep = null, B = null, mor = [100, 100], seenCut = null, doneCb = null, acted = null, round = 0, opt = {};
  const wait = ms => new Promise(r => setTimeout(r, ms / sp));
  const A = (el, kf, o) => el.animate(kf, Object.assign({ fill: 'forwards', easing: 'cubic-bezier(.2,.8,.2,1)' }, o, { duration: (o && o.duration || 300) / sp, delay: (o && o.delay || 0) / sp }));
  const P = (x, y) => ZL.sc(x, y), spark = (x, y, ...a) => FX.spark(...P(x, y), ...a), shake = n => { FX.shake = Math.max(FX.shake, n * 0.75); };
  const SPD = [1.5, 3];      // ×1、×2

  /* 每種地形一張戰場 */
  const BG = { 平原: 'plain', 農田: 'farm', 森林: 'forest', 丘陵: 'hill', 山地: 'mount', 河岸: 'river', 城池: 'city' }, bgOf = t => BG[t] && ZL.art('bt', BG[t]) ? 'bt/' + BG[t] : 'bg-battle';
  function build() {
    root = document.createElement('div'); root.id = 'bt';
    root.innerHTML = `<div class="bg"></div><div class="wxl"></div><div class="vig"></div><div class="busts"></div><div class="scene"><div class="field"></div><div class="aw"></div><div class="plates"></div>
      <div class="hud"><div class="side l"><div class="nm"><b></b><span></span></div><div class="hb"><i></i></div><div class="mb"><i></i></div><div class="num"><em></em><u></u></div></div>
        <div class="rd"><b></b><span></span></div>
        <div class="side r"><div class="nm"><span></span><b></b></div><div class="hb"><i></i></div><div class="mb"><i></i></div><div class="num"><u></u><em></em></div></div></div>
      <div class="cut"><div class="band"></div><img alt=""><div class="sk"><small></small><b></b></div></div></div>
      <div class="ctl"><button data-a="speed"></button><button data-a="skip">跳過</button></div><div class="end"></div>`;
    $('#stage').appendChild(root); sc = root.querySelector('.scene');
    // 保險：不能跳過的戰鬥萬一哪個動畫卡住了（畫面開著、十二秒都沒有往下演），自動演到最後，不會讓人困在裡面
    setInterval(() => { if (document.hidden || !rep || !root.classList.contains('on') || root.classList.contains('over')) { still = 0; return; } still++; if (still * 1000 > 12000) { still = 0; run++; if (ZL.Vx) ZL.Vx.clear(); finish(); } }, 1000);
    root.querySelector('.ctl').onclick = e => { const b = e.target.closest('button'); if (!b) return; SFX.tap(); if (b.dataset.a === 'speed') { sp = SPD[(SPD.indexOf(sp) + 1) % SPD.length]; SET.bspeed = sp; ZL.saveSet(); spd(); if (D3) D3.speed = sp / SPD[0]; } else if (!opt.lock) { run++; if (ZL.Vx) ZL.Vx.clear(); finish(); } };
  }
  const spd = () => { root.querySelector('[data-a=speed]').textContent = '速度 ×' + (SPD.indexOf(sp) + 1); };
  const imgOf = u => R.GEN[u.id] ? `assets/gen/${(ZL.GI[u.id] || { img: u.id }).img}.webp` : ZL.unitImg(u);
  /** 站在戰場上的樣子：覺醒、穿造型的人用新立繪（全身圖，bake 會照臉的位置裁成半身） */
  const figOf = u => R.GEN[u.id] && ZL.awS(u.id, u.aw) ? ZL.splash(u.id, u.aw) : imgOf(u);
  const px = (s, i) => { const p = POS[i] || POS[0]; return s ? 1280 - p.x - W : p.x; }, mid = x => D3 ? D3.at(x) : x.u.boss ? [1280 - BP.x - W / 2, BP.y + H - H * BP.s * 0.55] : [px(x.side, x.i) + W / 2, (POS[x.i] || POS[0]).y + H * 0.42];

  /** 立繪先畫成一張圖：底部淡出、外圈微光一次畫好，播放時不用每一格重算遮罩和陰影（手機才不會發燙） */
  function bake(el, u, side, flip, sc0) {
    const im = new Image(), shade = /^影/.test(u.name);
    im.onload = () => {
      const box = el.querySelector('.fig'); if (!box) return;
      const F = R.GEN[u.id] && ZL.awF(u.id, u.aw), ex = F ? .27 : 0, et = F ? .26 : 0;      // 覺醒、造型的立繪比較大張：畫布往左右和上面多留一點，翅膀和龍影才不會被切掉
      const k = Math.min(2, Math.max(1, ZL.V.sk * ZL.V.s * (window.devicePixelRatio || 1) * (sc0 || 1))), bw = W * k, bh = H * k, w = Math.round(bw * (1 + ex * 2)), h = Math.round(bh * (1 + et)), ox = (w - bw) / 2, oy = h - bh, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; if (F) c.className = 'xl';
      const s = Math.min(bw / im.naturalWidth, bh / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s; let src = im, r = [ox + (bw - dw) / 2, h - dh, dw, dh];
      if (F) { const z = 1.36; r = [ox + bw * .5 - F[0] * bw * z, oy + bh * .19 - F[1] * bh * z, bw * z, bh * z]; }
      if (shade) { const t = document.createElement('canvas'), y = t.getContext('2d'); t.width = w; t.height = h; y.drawImage(im, ...r); y.globalCompositeOperation = 'source-atop'; y.fillStyle = 'rgba(12,8,24,.6)'; y.fillRect(0, 0, w, h); src = t; r = [0, 0, w, h]; }
      if (flip) { x.translate(w, 0); x.scale(-1, 1); }
      const glow = (col, b) => { x.shadowColor = col; x.shadowBlur = b * 2 * k; x.drawImage(src, ...r); };
      if (u.sig) { glow('rgba(255,170,80,.85)', 14); glow('rgba(255,235,190,.9)', 3); } else if (u.aw) { glow(`rgba(${colOf(u.id).c1 || '255,205,105'},.95)`, F ? 7 : 15); glow('rgba(255,250,235,.85)', F ? 1.5 : 2.5); } else if (shade) glow('rgba(150,100,255,.9)', 10); else glow(side ? 'rgba(224,80,62,.28)' : 'rgba(88,224,160,.2)', 12);
      x.shadowColor = 'transparent'; x.shadowBlur = 0; x.globalCompositeOperation = 'destination-in'; const cutG = (g, l) => { l.forEach(([p, a]) => g.addColorStop(p, `rgba(0,0,0,${a})`)); x.fillStyle = g; x.fillRect(0, 0, w, h); };
      cutG(x.createLinearGradient(0, oy, 0, h), [[0.8, 1], [0.98, 0]]);
      if (F) { x.save(); x.translate(w / 2, oy + bh * .42); x.scale(w * .5, bh * .7); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); [[.62, 1], [.8, .72], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(0,0,0,${a})`)); x.fillStyle = g; x.fillRect(-9, -9, 18, 18); x.restore(); }
      else if (!u.boss) cutG(x.createLinearGradient(0, 0, w, 0), [[0, 0], [.07, 1], [.93, 1], [1, 0]]);      // 披風畫到圖邊的人，左右淡掉才不會是一條直線
      box.replaceChildren(c);
    };
    im.src = figOf(u);
  }
  function place(side, list) {
    const f = root.querySelector('.field'), pls = root.querySelector('.plates');
    return list.map((u, i) => {
      const p = u.boss ? BP : POS[i] || POS[0], el = document.createElement('div'), G = R.GEN[u.id], x = u.boss ? 1280 - BP.x - W : px(side, i), pl = document.createElement('div');
      el.className = `bu ${side ? 'en' : 'me'}${G ? ' s' + G.s : ''}${u.sig ? ' unx' : ''}${u.aw ? ' aw2' : ''}${/^影/.test(u.name) ? ' shade' : ''}`; if (u.aw) el.style.setProperty('--ac', colOf(u.id).c1 || '255,205,105'); Object.assign(el.style, { left: x + 'px', top: p.y + 'px', zIndex: p.z }); el.style.setProperty('--sc', p.s);
      el.innerHTML = `<div class="fig"></div><div class="sh"></div>`; f.appendChild(el); if (D3) { const bs = document.createElement('div'); bs.className = `bust ${side ? 'r' : 'l'}${/^影/.test(u.name) ? ' shade' : ''}`; bs.innerHTML = '<div class="fig"></div>'; root.querySelector('.busts').appendChild(bs); el.bust = bs; bake(bs, u, side, side && !G, 1.25); } else bake(el, u, side, side && !G && i === 2, p.s);
      pl.className = `pl ${side ? 'en' : 'me'}${G ? ' s' + G.s : ''}${u.boss ? ' bz' : ''}`; if (!D3) Object.assign(pl.style, { left: x + W / 2 - (u.boss ? 190 : 108) + 'px', top: p.y + H - 40 + (i ? 0 : 14) + 'px', zIndex: 10 + p.z });
      pl.innerHTML = `<div class="sts"></div><div class="n1"><b>${i ? '' : ZL.ldI}${u.name}</b>${u.sig ? ZL.gearI('s_' + u.id, { c: 'sm' }) : ''}<small>${fmt(u.start)}</small></div><div class="hb"><i></i><u></u></div>`; pls.appendChild(pl); if (u.boss) pl.querySelector('.hb i').style.width = u.start / u.fl * 100 + '%';
      return { el, pl, u, hp: u.start, max: u.boss ? u.fl : u.start, sh: 0, side, i, st: {} };
    });
  }
  function hud() {
    [0, 1].forEach(s => { const us = U[s], hp = us.reduce((a, x) => a + Math.max(0, x.hp), 0), mx = us.reduce((a, x) => a + x.max, 0) || 1, el = root.querySelector(s ? '.side.r' : '.side.l'); el.querySelector('.hb i').style.width = hp / mx * 100 + '%'; el.querySelector('.mb i').style.width = Math.min(100, mor[s]) + '%'; el.querySelector('.mb').classList.toggle('low', mor[s] < 45); el.querySelector('.num em').textContent = fmt(hp); el.querySelector('.num u').textContent = '士氣 ' + Math.max(0, Math.round(mor[s])); });
  }
  function setHp(x, hp) {
    x.hp = Math.max(0, Math.min(x.max, hp)); x.pl.querySelector('.hb i').style.width = x.hp / x.max * 100 + '%'; x.pl.querySelector('.hb u').style.width = Math.min(100, x.sh / x.max * 100) + '%'; x.pl.querySelector('small').textContent = fmt(x.hp);
  }
  const die = x => { if (x.el.classList.contains('dead')) return; x.hp = 0; setHp(x, 0); x.st = {}; stUI(x); x.el.classList.add('dead'); x.pl.classList.add('dead'); if (D3) { D3.down(x); if (bnow[x.side] === x) bust(U[x.side].find(y => y.hp > 0)); setTimeout(() => x.pl.classList.add('gone'), 1500 / sp); } SFX.boom(); shake(D3 ? 8 : 16); const [cx, cy] = mid(x); if (!D3) hv('die', cx, cy, {}); spark(cx, cy + 40, 50, '200,200,210', [2, 9], [0.6, 1.3]); };
  /** 立體戰場：輪到誰，就把誰的半身立繪推到那一邊 */
  function bust(x, hot) { if (!D3 || !x) return; const o = bnow[x.side]; if (o !== x) { if (o) o.el.bust.classList.remove('on'); x.el.bust.classList.add('on'); bnow[x.side] = x; } const b = x.el.bust.firstChild, d = x.side ? -1 : 1; if (hot) A(b, [{ transform: 'none', filter: 'brightness(1)' }, { transform: `translateX(${d * (hot > 1 ? 54 : 26)}px) scale(${hot > 1 ? 1.09 : 1.04})`, filter: 'brightness(1.28)', offset: .22 }, { transform: `translateX(${d * (hot > 1 ? 40 : 14)}px) scale(${hot > 1 ? 1.07 : 1.02})`, filter: 'brightness(1.08)', offset: .6 }, { transform: 'none', filter: 'brightness(1)' }], { duration: hot > 1 ? 1500 : 620, fill: 'none' }); }
  /** 立體戰場：開場報主將的名字、衝鋒的大字 */
  function big3(t, cls, ms) { const d = document.createElement('div'); d.className = 'w3t ' + cls + ZL.br(t.replace(/<[^>]*>/g, '')); d.innerHTML = t; sc.appendChild(d); const c = cls === 'mid'; A(d, [{ opacity: 0, transform: `translate(-50%,-50%) scale(${c ? 2.6 : 1.7})` }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .16 }, { opacity: 1, transform: `translate(-50%,-50%) scale(${c ? 1.06 : 1.03})`, offset: .8 }, { opacity: 0, transform: `translate(-50%,-50%) scale(${c ? 1.3 : 1.05})` }], { duration: ms, easing: 'ease-out' }); setTimeout(() => d.remove(), ms / sp + 120); }
  const settle = async ms => { const t0 = performance.now(); while (pend > 0 && performance.now() - t0 < ms / sp) await new Promise(r => setTimeout(r, 30)); };
  /** 狀態小圖示 */
  function stUI(x) { x.pl.querySelector('.sts').innerHTML = Object.keys(x.st).slice(0, 6).map(k => ZL.stI(k)).join(''); }
  function expire() { for (const us of U) for (const x of us) { let c = false; for (const k in x.st) if (round > x.st[k]) { delete x.st[k]; c = true; } if (c) stUI(x); } }

  function num(x, text, cls, dy) {
    const [cx, cy] = mid(x), d = document.createElement('div'); d.className = 'bdmg ' + (cls || ''); d.textContent = text; Object.assign(d.style, { left: cx + (Math.random() - 0.5) * 74 + 'px', top: cy - 46 + (dy || 0) + 'px' }); sc.appendChild(d);
    A(d, [{ opacity: 0, transform: 'translate(-50%,-30%) scale(1.9)' }, { opacity: 1, transform: 'translate(-50%,-60%) scale(1)', offset: 0.18 }, { opacity: 1, transform: 'translate(-50%,-110%)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-150%)' }], { duration: 1150 }); setTimeout(() => d.remove(), 1300 / sp);
  }
  function tag(x, text, cls, dy) {
    const [cx, cy] = mid(x), d = document.createElement('div'); d.className = 'btag ' + (cls || ''); d.innerHTML = text; Object.assign(d.style, { left: cx + 'px', top: cy - (D3 ? 74 : 142) + (dy || 0) + 'px' }); sc.appendChild(d);
    A(d, [{ opacity: 0, transform: 'translate(-50%,0) scale(1.6)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.16 }, { opacity: 1, offset: 0.8 }, { opacity: 0, transform: 'translate(-50%,-22px)' }], { duration: 1050 }); setTimeout(() => d.remove(), 1200 / sp);
  }
  function hitFx(x, big) { if (D3) { if (bnow[x.side] === x) A(x.el.bust.firstChild, [{ transform: 'none', filter: 'brightness(1.9) saturate(.5)' }, { transform: `translateX(${x.side ? 12 : -12}px)`, filter: 'brightness(1.2)', offset: .35 }, { transform: 'none', filter: 'none' }], { duration: big ? 380 : 260, fill: 'none' }); shake(big ? 5 : 1.5); return; } const z = `scale(${x.el.style.getPropertyValue('--sc') || 1})`; A(x.el.querySelector('.fig'), [{ filter: 'brightness(2.2) saturate(.5)', transform: z }, { filter: 'brightness(1.4)', transform: `translateX(${x.side ? 16 : -16}px) ${z}`, offset: 0.3 }, { filter: 'none', transform: z }], { duration: big ? 420 : 300, fill: 'none' }); shake(big ? 13 : 5); }
  function sprite(name, x, y, w, h, o) {
    o = o || {}; const im = document.createElement('img'); im.className = 'bfx' + (o.norm ? ' norm' : ''); im.src = `assets/fx-${name}.webp`;
    Object.assign(im.style, { left: x - w / 2 + 'px', top: y - h / 2 + 'px', width: w + 'px', height: h + 'px', filter: o.f || '' }); im.style.setProperty('--r', (o.rot || 0) + 'deg'); im.style.setProperty('--fx', o.flip ? -1 : 1); sc.appendChild(im); const d = o.dur || 650;
    if (o.wipe) A(im, [{ clipPath: 'inset(0 100% 0 0)', opacity: 1 }, { clipPath: 'inset(0 0% 0 0)', opacity: 1, offset: 0.35 }, { clipPath: 'inset(0 0 0 0)', opacity: 0 }], { duration: d, easing: 'ease-out' });
    else A(im, [{ opacity: 0, transform: `rotate(var(--r)) scale(${o.s0 || 0.6})` }, { opacity: 1, transform: 'rotate(var(--r)) scale(1)', offset: 0.25 }, { opacity: 0, transform: `rotate(var(--r)) scale(${o.s1 || 1.25})` }], { duration: d });
    setTimeout(() => im.remove(), d / sp + 80);
  }
  const lunge = (x, d) => D3 ? null : A(x.el, [{ transform: 'translateX(0)' }, { transform: `translateX(${(x.side ? -1 : 1) * (d || 80)}px)`, offset: 0.4 }, { transform: 'translateX(0)' }], { duration: 380, fill: 'none' });
  function arrow(a, b, delay) {
    if (D3) { D3.strike(a, b, {}); return; }
    if (ZL.Vx && ZL.Vx.shot(mid(a), mid(b), { host: sc, sp: Math.min(2.2, sp / SPD[0]) })) return; const [ax, ay] = mid(a), [bx, by] = mid(b), ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI, im = document.createElement('img'); im.className = 'bfx'; im.src = 'assets/fx-arrows.webp'; Object.assign(im.style, { left: ax - 110 + 'px', top: ay - 110 + 'px', width: '220px', height: '220px' }); sc.appendChild(im);
    A(im, [{ opacity: 0, transform: `translate(0,0) rotate(${ang - 35}deg) scale(.8)` }, { opacity: 1, offset: 0.2 }, { opacity: 0.9, transform: `translate(${bx - ax}px,${by - ay}px) rotate(${ang - 35}deg) scale(1)` }], { duration: 400, delay: delay || 0, easing: 'ease-in' }); setTimeout(() => im.remove(), (480 + (delay || 0)) / sp);
  }
  /* 五星的特寫用動作大圖，數字是臉要露出來的高度（%） */
  ZL.CUTY = { guanyu: 11, zhugeliang: 6, liubei: 14, caocao: 0, simayi: 8, sunquan: 8, zhouyu: 10, lubu: 13, sunce: 7, machao: 10, guojia: 0, sunshangxiang: 7, caoren: 17, dianwei: 19, diaochan: 0, dongzhuo: 0, ganning: 2, huangyueying: 0, huangzhong: 25, huatuo: 0, jiangwei: 10, lumeng: 0, luxun: 0, taishici: 18, weiyan: 22, xiahoudun: 24, xuchu: 0, yuanshao: 13, chengpu: 0, dingfeng: 19, guanping: 15, guanxing: 18, huanggai: 13, huaxiong: 0, liaohua: 15, lingtong: 14, xuhuang: 0, madai: 15, wenchou: 12, pangde: 24, yanliang: 0, yuejin: 7, yujin: 2, zhangfei: 9, zhanghe: 2, zhangliao: 6, zhangjiao: 0, zhaoyun: 11, zhoucang: 10, zhoutai: 6, xiahouyuan: 26, zhenji: 0, pangtong: 0, xushu: 0, lusu: 0, xiaoqiao: 18 };
  /** 覺醒的武將用另一張立繪；awy＝臉要露出來的高度（%） */
  const awx = u => ZL.awS(u.id, u.aw), cutY = u => awx(u) ? Math.max(0, (ZL.awF(u.id, u.aw)[1] - .2) * 210) : ZL.CUTY[u.id];
  /** 特寫用哪張圖：[快取名, 圖檔]；這場會演到哪幾個，照出場順序先準備好 */
  const cutPic = u => u.boss && ZL.Boss ? ['bz_' + rep.bz, ZL.Boss.pic(rep.bz)] : ZL.CUTY[u.id] != null ? [u.id + awx(u), ZL.splash(u.id, u.aw)] : ['g_' + (u.id || u.name), imgOf(u)];
  const cutNeed = bt => { const m = new Map(); for (const e of bt.log) if (e.k === 'cast') { const T = R.TAC[e.s], x = (U[e.a[0]] || [])[e.a[1]]; if (T && x && ((T.innate && R.GEN[x.u.id]) || T.boss)) { const c = cutPic(x.u); m.set(c[0], c); } } return [...m.values()]; };
  /** 大招特寫：每位武將每場只演一次完整版 */
  async function cutIn(x, id) {
    const c = root.querySelector('.cut'), G = R.GEN[x.u.id], T = R.TAC[id], col = x.u.boss ? '255,86,58' : x.u.sig ? '255,170,80' : (G ? colOf(x.u.id) : {}).c1 || RC[G ? G.s : 3], im = c.querySelector('img');
    c.className = 'cut on ' + (x.side ? 'r' : 'l'); c.style.setProperty('--rc', col); const big = cutY(x.u); im.src = x.u.boss && ZL.Boss ? ZL.Boss.pic(rep.bz) : big != null ? ZL.splash(x.u.id, x.u.aw) : imgOf(x.u); im.style.objectPosition = x.u.boss ? '50% 24%' : `50% ${big != null ? big : Math.max(0, ((ZL.FOCUS || {})[x.u.id] || [0.5, 0.2])[1] * 100 - 6)}%`;
    if (ZL.Music) ZL.Music.hit(1100, .35);
    if (ZL.Cut) {      // 有 WebGL 就用新的特寫
      const cls = c.className, spl = big != null && !x.u.boss, bpic = x.u.boss && ZL.Boss, fig = bpic && /-f\.webp|\/gen\/|\/ch\//.test(im.src); c.className = 'cut'; const ok = await ZL.Cut.play(root, { key: bpic ? 'bz_' + rep.bz : spl ? x.u.id + awx(x.u) : 'g_' + (x.u.id || x.u.name), src: im.getAttribute('src'), face: bpic ? [.37, .22] : spl ? (ZL.awF(x.u.id, x.u.aw) || ZL.FACE[x.u.id] || [.5, .2]) : ((ZL.FOCUS || {})[x.u.id] || [.5, .2]), pic: bpic && !fig, half: !spl && !bpic, c1: col, side: x.side, name: T.n, by: x.u.name + (x.u.sig ? ' · 人器合一' : awx(x.u) === '-n' ? ' · ' + R.SKIN_N[x.u.id] : awx(x.u) ? ' · 覺醒' : ''), br: !!ZL.br(T.n), sp, gold: !!x.u.sig });
      if (ok) return; c.className = cls;
    }
    c.classList.toggle('unx', !!x.u.sig); c.querySelector('small').textContent = x.u.name + (x.u.sig ? ' · 人器合一' : ''); { const b = c.querySelector('.sk b'); b.textContent = T.n; b.className = ZL.br(T.n).trim(); b.style.fontSize = T.n.length > 5 ? '84px' : ''; } SFX.whoosh(0.5);
    A(c.querySelector('.band'), [{ transform: 'scaleY(0)', opacity: 0 }, { transform: 'scaleY(1)', opacity: 1 }], { duration: 200 });
    A(im, [{ opacity: 0, transform: `translateX(${x.side ? 220 : -220}px)` }, { opacity: 1, transform: 'none' }], { duration: 380 });
    A(c.querySelector('.sk'), [{ opacity: 0, transform: 'scale(2)', letterSpacing: '.6em' }, { opacity: 1, transform: 'scale(1)', letterSpacing: '.1em' }], { duration: 340, delay: 110, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    await wait(210); SFX.drum(); spark(640, 360, 50, col, [4, 14]); await wait(780); A(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 170 }); await wait(170); c.className = 'cut'; c.getAnimations({ subtree: true }).forEach(a => a.cancel());
  }
  /** 小招名：在武將頭上砸出來 */
  function title(x, id, cls) { const [cx, cy] = mid(x), d = document.createElement('div'); d.className = `bname ${cls || ''} t-${(R.TAC[id] || {}).t || 'act'}${/big/.test(cls) ? ZL.br((R.TAC[id] || { n: '' }).n) : ''}`; d.textContent = (R.TAC[id] || { n: '' }).n; const sd = D3 && !/sm/.test(cls); if (sd) d.classList.add('w3n'); Object.assign(d.style, sd ? { left: (x.side ? 905 : 375) + 'px', top: '520px' } : { left: Math.max(150, Math.min(1130, cx)) + 'px', top: cy - 96 + 'px' }); sc.appendChild(d); A(d, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(2.2)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.2 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.03)', offset: 0.78 }, { opacity: 0, transform: 'translate(-50%,-90%) scale(1.05)' }], { duration: 880 }); setTimeout(() => d.remove(), 1000 / sp); }

  /** 新的特效層（vx.js）。演得了就回傳 true，不然用原本的貼圖 */
  const hv = (k, x, y, o) => !!ZL.Vx && ZL.Vx.hit(k, x, y, Object.assign({ host: sc, sp: Math.min(2.2, sp / SPD[0]) }, o));
  /** 這場會用到哪些動畫圖集：照戰鬥紀錄找 */
  function vxNeed(bt, ids, us) {      // 頭目會借用五星的圖版（pl），順便加進 ids 一起載
    const s = new Set(ids.flatMap(id => (ZL.Vx.own(id) || {}).fl || [])); for (const e of bt.log) { const T = e.s && R.TAC[e.s], l = e.t || []; for (const t of l) { if (t[2] === 'd' && t[4] === 1) s.add('rend'); if (t[2] === 's' && (R.ST[t[3]] || {}).ctl) s.add('chain'); } const h = new Set(l.filter(t => t[2] === 'd' || t[2] === 'v').map(t => t[0] + '-' + t[1])).size; const w = T && ZL.Vx.own('t_' + e.s); if (w) { (w.fl || []).forEach(k => s.add(k)); if (w.pl && !ids.includes(w.pl)) ids.push(w.pl); continue; } if (T && h && !ownFx((/^g_(.+)/.exec(e.s) || [])[1])) { const el = elOf(e.s), k = ZL.Vx.pick(e.s, el, T.q === 'S' || T.innate, h); if (k) s.add(k); if (el === 'thunder') s.add('thunder'); } }
    // 圖版：照這場真的會發生的事情挑
    const P = new Set(['slash']); for (const u of us || []) if (u.tp === 'cav') P.add('thrust'); for (const e of bt.log) { const T = e.s && R.TAC[e.s], el = T ? elOf(e.s) : null, l = e.t || [], d = l.some(t => t[2] === 'd'); if (d && T) { const m = markOf(e); if (m) P.add(m); if (el === 'phy') P.add('cross').add('crack'); } for (const t of l) { const k = t[2]; if (k === 'd' && t[4] === 1) P.add('cross'); else if (k === 'h') P.add('heal'); else if (k === 'g' && t[3] > 0) P.add('shield'); else if (k === 'b') P.add('boom'); else if (k === 's' && (R.ST[t[3]] || {}).ctl && t[3] !== 'stun') P.add('chains'); } if (e.k === 'open' && T && T.t === 'cmd') P.add('roar'); }
    return [...s, ...[...P].map(k => 'p_' + k)];
  }
  /** 一般戰法打中時，疊在目標身上的那張圖版 */
  const MKE = { fire: 'fire', thunder: 'thunder', water: 'water', int: 'arcane' }, markOf = e => { const T = R.TAC[e.s], el = T && e.s !== 'shuiyan' && e.t.some(t => t[2] === 'd') ? elOf(e.s) : null; return !el ? '' : MKE[el] || (el === 'phy' ? (T.q === 'S' ? 'crack' : 'cross') : ''); };
  const elOf = id => { const f = (R.TAC[id] || { fx: [] }).fx.find(f => f.k === 'dmg' || f.k === 'det'); return f ? f.el || (f.i ? 'int' : 'phy') : null; };
  /** 一次命中的視覺 */
  function impact(att, x, el, big) {
    const [cx, cy] = mid(x); if (big === 'sig') { spark(cx, cy, 30, colOf(att.u.id).c2 || EC[el] || SLRGB[slOf(att.u)], [4, 15]); SFX.clang(); return; }      // 專屬特效、大場面已經演過了，這裡只補火花
    if (D3 && HK && HK.kind !== 'blast') { if (HK.crit) hv(el || 'phy', cx, cy, { side: att.side, big: 1, tp: att.u.tp, c: EC[el] || SLRGB[slOf(att.u)] }); spark(cx, cy, 10, EC[el] || SLRGB[slOf(att.u)], [3, 9]); return; }
    const vx = hv(el || 'phy', cx, cy, { side: att.side, big, tp: att.u.tp, c: EC[el] || SLRGB[slOf(att.u)] });
    if (vx) { SFX[{ fire: 'fire', thunder: 'thunder', water: 'water', int: 'ctl', arrow: 'arrow' }[el] || 'clang'](); return; }
    if (el === 'fire') { sprite('fire', cx, cy + 10, big ? 330 : 240, big ? 330 : 240, { dur: 760 }); SFX.fire(); }
    else if (el === 'thunder') { sprite('thunder', cx, cy - 40, 270, 380, { dur: 620, s0: 0.9 }); SFX.thunder(); flash('200,220,255'); }
    else if (el === 'water') { sprite('ring', cx, cy + 60, 380, 300, { dur: 800, s0: 0.3, s1: 1.5, f: 'hue-rotate(165deg) saturate(2)' }); SFX.water(); }
    else if (el === 'int') { sprite('ink', cx, cy - 10, 260, 260, { dur: 700 }); sprite('ring', cx, cy + 80, 280, 240, { dur: 600, s0: 0.3, s1: 1.3, f: 'hue-rotate(230deg)' }); SFX.ctl(); }
    else if (el === 'arrow') { SFX.arrow(); sprite('cut', cx, cy, 260, 180, { wipe: 1, rot: 24, dur: 340 }); }
    else { const c = slOf(att.u), z = big ? 470 : 330; sprite('sl-' + c, cx, cy, z, z, { wipe: 1, norm: c === 'black', rot: (att.side ? -1 : 1) * (Math.random() * 26 - 8), flip: !!att.side, dur: big ? 560 : 430 }); if (big && c !== 'black') sprite('cut', cx, cy, 420, 280, { wipe: 1, rot: att.side ? -18 : 18, flip: !!att.side, dur: 420 }); SFX.clang(); }
    spark(cx, cy, big ? 34 : 14, EC[el] || SLRGB[slOf(att.u)], big ? [4, 14] : [3, 10]);
  }
  function flash(c) { if (SET.fx === 'low') return; const f = document.createElement('div'); f.className = 'bflash'; f.style.background = `rgba(${c},.35)`; root.appendChild(f); A(f, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }); setTimeout(() => f.remove(), 300 / sp); }

  /** 套用一條效果，回傳要停多久 */
  function eff(att, t, el, id, big) {
    const [s, i, k] = t;
    if (k === 'm') { mor[s] = Math.max(0, Math.min(120, mor[s] + t[3])); hud(); const lead = U[s].find(x => x.hp > 0) || U[s][0]; if (Math.abs(t[3]) >= 3) tag(lead, `士氣 ${t[3] > 0 ? '+' : ''}${t[3]}`, t[3] > 0 ? 'good' : 'bad', -34); return 60; }
    if (k === 'w') { B.wx = t[3]; weather(); SFX.gong(); return 420; }
    const x = U[s][i]; if (!x) return 0;
    if (k === 'd') { if (t[4] === 1) hv('rend', ...mid(x), { side: 1 - x.side }); const cls = t[4] === 1 ? 'crit' : { fire: 'fire', thunder: 'int', int: 'int', water: 'int' }[el] || ''; hitFx(x, big || t[4]); setHp(x, x.hp - t[3]); if (D3) { const k = HK || { kind: 'arrow' }; if (k.kind === 'blast' && !k.done.has(x)) { k.done.add(x); D3.blast(x, el || 'phy', k.pow); } D3.hurt(x, x.hp, k); } num(x, (t[4] === 1 ? '會心 ' : '') + fmt(t[3]), cls); hud(); return 0; }
    if (k === 'h') { setHp(x, x.hp + t[3]); if (D3) D3.heal(x, x.hp); num(x, '+' + fmt(t[3]), 'heal'); hud(); if (id !== 'atk') { const [cx, cy] = mid(x); if (!hv('heal', cx, cy, {})) sprite('heal', cx, cy, 250, 290, { dur: 850, s0: 0.9 }); SFX.heal(); } return 60; }
    if (k === 'g') { x.sh = Math.max(0, x.sh + t[3]); setHp(x, x.hp); if (t[3] > 0) { const [cx, cy] = mid(x); if (!hv('shield', cx, cy, { side: x.side })) sprite('ring', cx, cy + 30, 280, 330, { dur: 600, s0: 0.7, s1: 1.05 }); tag(x, `護盾 ${fmt(t[3])}`, 'good'); } return 40; }
    if (k === 'x') { die(x); hud(); return 380; }
    if (k === 'v') { tag(x, t[3] ? '霧中打空' : '閃避', 'good'); SFX.whoosh(0.2); return 60; }
    if (k === 's') { const S = R.ST[t[3]], a = acted[s + '-' + i] === round; x.st[t[3]] = round + t[4] - (a || round === 0 ? 0 : 1) - (round === 0 ? 0 : 0); stUI(x); if (S.bad) { tag(x, S.n, S.ctl ? 'ctl' : 'bad'); if (S.ctl) { SFX.ctl(); const [cx, cy] = mid(x); if (!hv('chain', cx, cy, { side: 1 - x.side, k: t[3] })) sprite('ink', cx, cy - 60, 200, 200, { dur: 640 }); } else if (S.el === 'fire') { const [cx, cy] = mid(x); if (!hv('burn', cx, cy, {})) sprite('fire', cx, cy + 50, 190, 190, { dur: 640 }); SFX.fire(); } return S.ctl ? 200 : 80; } return 20; }
    if (k === 'i') { tag(x, `免疫${R.ST[t[3]] ? R.ST[t[3]].n : ''}`, 'good'); return 40; }
    if (k === 'r') { delete x.st[t[3]]; stUI(x); tag(x, `${R.ST[t[3]] ? (R.ST[t[3]].bad ? '清除 ' : '打掉 ') + R.ST[t[3]].n : '驅散'}`, ''); return 40; }
    if (k === 'b') { delete x.st.burn; stUI(x); const [cx, cy] = mid(x); if (!hv('boom', cx, cy, { side: 1 - x.side })) sprite('fire', cx, cy, 420, 420, { dur: 800, s0: 0.4, s1: 1.5 }); tag(x, '引爆', 'bad', -30); SFX.boom(); shake(14); return 90; }
    if (k === 'p' && round > 0 && t[5] < 9) { const up = t[4] > 0, good = t[3] === 'grd' ? !up : up; if (Math.abs(t[4]) >= 5) tag(x, `${R.MODS[t[3]].replace('造成的傷害', '傷害').replace('受到的傷害', '承傷')} ${up ? '+' : ''}${t[4]}${t[3] === 'spd' ? '' : '%'}`, good ? 'good' : 'bad'); return 30; }
    return 0;
  }
  async function effs(att, list, el, id, big) {
    for (let j = 0; j < list.length; j++) {
      const t = list[j]; let w = 0;
      if (t[2] === 'd') { // 同一波打多個人的話一起演
        const grp = [t]; while (list[j + 1] && 'dmgxsvi'.includes(list[j + 1][2]) && list[j + 1][2] !== 'm' && !(list[j + 1][2] === 'd' && list[j + 1][0] === t[0] && list[j + 1][1] === t[1])) grp.push(list[++j]);
        for (const q of grp) { if (q[2] === 'd' && U[q[0]][q[1]]) impact(att, U[q[0]][q[1]], el, big); w = Math.max(w, eff(att, q, el, id, big)); }
        await wait(Math.max(w, big ? 300 : 210));
      } else { w = eff(att, t, el, id, big); if (w) await wait(w); }
    }
  }
  /** 陣前單挑：畫面斜切成兩半，兵器對撞幾次，輸的那一半退下去 */
  async function duel(e) {
    const my = run, a = U[0][e.a[1]], d = U[1][e.d], el = document.createElement('div'), P = R.DUEL, no = e.v === 0, W = e.v === 2 ? d : a, L = W === a ? d : a; el.className = 'bduel' + (no ? ' no' : '');
    const half = (x, s) => { const big = cutY(x.u), G = R.GEN[x.u.id], c = (G ? colOf(x.u.id) : {}).c1 || SLRGB[slOf(x.u)]; return `<div class="hf ${s ? 'r' : 'l'}" style="--c:${c}"><img src="${big != null ? ZL.splash(x.u.id, x.u.aw) : imgOf(x.u)}" alt="" style="object-position:50% ${big != null ? big : Math.max(0, ((ZL.FOCUS || {})[x.u.id] || [.5, .2])[1] * 100 - 6)}%"><b class="${ZL.br(x.u.name).trim()}">${x.u.name}</b></div>`; };
    el.innerHTML = `<div class="wr">${half(a, 0)}${half(d, 1)}<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M56 0L44 100"/></svg></div><div class="ct"><b class="br">${no ? '叫陣' : '單挑'}</b><span></span></div>`; root.appendChild(el);
    const cl = x => (R.GEN[x.u.id] ? colOf(x.u.id) : {}).c1 || SLRGB[slOf(x.u)], vd = ZL.Vx && !no ? ZL.Vx.duel(el, cl(a), cl(d), sp / SPD[0]) : null; if (vd) el.classList.add('gl');      // 兩股氣勢對撞（WebGL），沒有的話用原本的線條
    const $e = q => el.querySelector(q), wr = $e('.wr'), hl = $e('.hf.l'), hr = $e('.hf.r'), ct = $e('.ct b'), sp2 = $e('.ct span'), [cx, cy] = ZL.mid();
    A(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 140 }); A(hl, [{ transform: 'translateX(-104%)' }, { transform: 'translateX(0)' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1)' }); A(hr, [{ transform: 'translateX(104%)' }, { transform: 'translateX(0)' }], { duration: 420, delay: 90, easing: 'cubic-bezier(.2,.9,.3,1)' }); SFX.gong(); SFX.whoosh(.5);
    A(ct, [{ opacity: 0, transform: 'scale(3)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 260, delay: 480, easing: 'cubic-bezier(.5,0,.9,.5)' }); await wait(730); if (my !== run) { el.remove(); return; } SFX.boom(); shake(14); FX.spark(cx, cy, 70, '255,226,160', [5, 18]); await wait(420);
    if (no) { hr.classList.add('off'); sp2.textContent = `${d.u.name} 不敢應戰`; SFX.whoosh(.3); await wait(1250); }
    else {
      const N = 5, push = W === a ? 1 : -1; ct.textContent = ''; el.classList.add('go');
      for (let i = 1; i <= N; i++) {
        if (my !== run) { el.remove(); return; } const last = i === N, k = last ? 1 : i / N * .55, dir = last ? push : (i % 2 ? push : -push); sp2.textContent = `第 ${last ? e.n : Math.max(i, Math.round(e.n * i / N))} 合`; SFX.slash(); SFX.clang(); shake(last ? 22 : 9 + i); flash(last ? '255,240,200' : '255,255,255');
        A(wr, [{ transform: `translateX(${-dir * 26}px) scale(1.02)` }, { transform: `translateX(${dir * k * 40}px) scale(1)` }], { duration: last ? 260 : 190, easing: 'cubic-bezier(.2,.9,.3,1)' }); const sl = document.createElement('i'); sl.className = 'cx'; sl.style.setProperty('--r', (i % 2 ? -32 : 28) + 'deg'); el.appendChild(sl); if (vd) vd.hit(last ? 1 : .55 + i * .09, dir, last); A(sl, [{ opacity: 1, transform: 'rotate(var(--r)) scaleX(.1)' }, { opacity: 1, transform: 'rotate(var(--r)) scaleX(1)', offset: .4 }, { opacity: 0, transform: 'rotate(var(--r)) scaleX(1.15) scaleY(.2)' }], { duration: 330 });
        FX.spark(cx, cy, last ? 130 : 46, i % 2 ? '255,224,150' : '255,255,255', [5, last ? 24 : 17]); await wait(last ? 260 : 300 - i * 24);
      }
      const wh = W === a ? hl : hr, lh = W === a ? hr : hl; lh.classList.add('off'); wh.classList.add('win'); el.classList.add('fin'); if (vd) vd.win(W === a ? 0 : 1); el.style.setProperty('--c', wh.style.getPropertyValue('--c')); SFX.boom(); setTimeout(() => SFX.gong(), 120 / sp); A(lh, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${W === a ? 60 : -60}%)`, opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.4,0,.8,.6)' }); A(wh, [{ transform: 'translateX(0) scale(1)' }, { transform: `translateX(${W === a ? 39 : -39}%) scale(1.13)` }], { duration: 560, easing: 'cubic-bezier(.2,.8,.2,1)' }); $e('svg').style.opacity = 0;
      ct.className = ZL.br(W.u.name + '勝').trim(); ct.textContent = W.u.name + ' 勝'; A(ct, [{ opacity: 0, transform: 'scale(2.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 260 }); sp2.textContent = `${e.n} 合擊退${L.u.name}　士氣 +${(e.t.find(x => x[2] === 'm' && x[3] > 0) || [])[3] || P.win}　前 ${P.n} 回合傷害 +${P.dmg * 100}%`; await wait(1350);
    }
    if (my !== run) { el.remove(); return; } A(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 220 }); await wait(220); if (vd) vd.end(); el.remove(); for (const t of e.t) eff(null, t); await wait(420);
  }
  /** 大場面的特效（vx.js 的 cast）：千刃、劍雨、箭雨、五雷、光柱。演了就回傳 true */
  async function big1(att, e, el, big, hits) {
    if (!ZL.Vx || !hits.length) return false; const seen = new Set(), to = hits.filter(t => !seen.has(t[0] + '-' + t[1]) && seen.add(t[0] + '-' + t[1]) && U[t[0]][t[1]]).map(t => mid(U[t[0]][t[1]])), p = ZL.Vx.cast(e.s, { el, big, host: sc, side: att.side, to, c: EC[el] || SLRGB[slOf(att.u)], sp: sp / SPD[0] * 1.1 }); if (!p) return false;
    if (el === 'phy') lunge(att, 110); await p; await effs(att, e.t, el, e.s, 'sig'); await wait(220); return true;
  }
  /** 學來的戰法也有自己的一套（vx2.js 裡 t_ 開頭的）。演得了就回傳 Promise */
  function tacSig(att, e, k, id) {
    id = id || 't_' + e.s; if (!ZL.Vx || SET.fx === 'low' || !ZL.Vx.own(id) || !ZL.Vx.has(id)) return null; const at = s => [...new Set(e.t.filter(t => t[0] === s && U[s][t[1]]).map(t => t[1]))].map(i => mid(U[s][i])), mine = at(att.side);
    return ZL.Vx.sig(id, { host: sc, side: att.side, from: mid(att), to: at(1 - att.side), mine: mine.length ? mine : [mid(att)], sp: sp / SPD[0] * k, mk: id === 't_' + e.s ? markOf(e) : '' });
  }
  /** 人器合一：神器本體浮現在武將頭上，轉一圈亮出來 */
  function gearPop(x) {
    if (!x.u.sig) return; const [cx, cy] = mid(x), d = document.createElement('img'); d.className = 'bgear'; d.alt = ''; d.src = `assets/gear/s_${x.u.id}.webp`; Object.assign(d.style, { left: cx + 'px', top: cy - 148 + 'px' }); sc.appendChild(d);
    A(d, [{ opacity: 0, transform: 'translate(-50%,-14%) scale(.2) rotate(-80deg)' }, { opacity: 1, transform: 'translate(-50%,-52%) scale(1.2) rotate(8deg)', offset: .2 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(0deg)', offset: .32 }, { opacity: 1, transform: 'translate(-50%,-55%) scale(1.02) rotate(0deg)', offset: .74 }, { opacity: 0, transform: 'translate(-50%,-78%) scale(1.4) rotate(0deg)' }], { duration: 1350 }); setTimeout(() => d.remove(), 1500 / sp);
  }
  /** 開場要不要演專屬特效：五星和指揮戰法一定演；四星、三星的被動，整場都沒有別的機會演才演，而且一場最多兩位（開場才不會太久） */
  let openN = 0;
  const openSig = (id, T, s) => ZL.TH[id] || T.t === 'cmd' ? true : !B.log.some(x => x.s === s && x.k !== 'open') && (opt.demo || openN++ < 2);
  async function ev(e) { await ev0(e); if (D3 && (e.k === 'cast' || e.k === 'open' && e.t.length)) { if (e.r > 0) D3.wide(2.6); else D3.form(); HK = null; if (e.k === 'cast') await wait(260); } }
  async function ev0(e) {
    if (e.k === 'duel') { await duel(e); return; }
    const att = U[e.a[0]] && U[e.a[0]][e.a[1]], T = e.s && R.TAC[e.s];
    if (e.k === 'mor') { if (D3) { await settle(2600); HK = { kind: '' }; } for (const t of e.t) eff(null, t); if (e.h) { e.h.forEach((us, s) => us.forEach((v, i) => { if (U[s][i] && U[s][i].hp > 0) { setHp(U[s][i], v); if (D3) D3.hurt(U[s][i], v, {}); } })); mor = e.m.slice(); hud(); } await wait(180); return; }
    if (!att) return; const mark = () => { acted[e.a[0] + '-' + e.a[1]] = round; }; if (D3) { HK = { kind: e.k === 'dot' ? 'arrow' : 'blast', pow: e.k === 'cast' ? (T && (T.q === 'S' || T.innate) ? 1.12 : .86) : .62, done: new Set() }; if (e.k === 'open' && e.t.length && T && (T.t === 'cmd' || T.innate)) bust(att, 1); }
    if (e.k === 'open' && e.t.length && T.innate && T.t !== 'act' && SET.fx !== 'low' && ZL.Sig.has(att.u.id) && openSig(att.u.id, T, e.s)) {      // 指揮戰法：開場就演專屬特效；之後再觸發就不用重演
      seenCut.add('p' + e.a.join() + e.s);
      const at = s => [...new Set(e.t.filter(t => t[0] === s && U[s][t[1]]).map(t => t[1]))].map(i => mid(U[s][i])), foes = at(1 - att.side), mine = at(att.side); title(att, e.s, 'big');
      await ZL.Sig.play(att.u.id, { host: sc, side: att.side, from: mid(att), to: foes, mine: mine.length ? mine : [mid(att)], sp: sp / SPD[0] * 1.15 }); for (const t of e.t) eff(att, t, null, e.s); await wait(260); return;
    }
    if (e.k === 'open' && /^y_/.test(e.s) && e.t.length && !seenCut.has('c' + e.a.join() + e.s) && !B.log.some(x => x.s === e.s && x.k !== 'open')) { seenCut.add('c' + e.a.join() + e.s); gearPop(att); title(att, e.s, 'sm gold gr'); SFX.chime(3); tacSig(att, { s: e.s, t: [] }, 1.2, 'gear'); await wait(330); for (const t of e.t) eff(att, t, null, e.s); await wait(120); return; }
    if (e.k === 'open') { if (!e.t.length) return; let own = null; if (T.t === 'cmd' || T.q === 'S') { title(att, e.s); own = (T.t === 'cmd' || /^q_/.test(e.s) && !B.log.some(x => x.s === e.s && x.k !== 'open')) && tacSig(att, e, 1.25); if (own) await own; else { SFX.chime(2); hv('buff', ...mid(att), { side: att.side, c: T.t === 'cmd' ? '255,205,105' : SLRGB[slOf(att.u)] }); } } for (const t of e.t) eff(att, t, null, e.s); await wait(own ? 240 : T.t === 'cmd' ? 430 : 130); return; }
    if (e.k === 'stun') { mark(); tag(att, '暈眩中', 'ctl'); A(att.el, [{ transform: 'rotate(0)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(0)' }], { duration: 420, fill: 'none' }); await wait(420); return; }
    if (e.k === 'disarm') { mark(); tag(att, '被繳械', 'ctl'); await wait(320); return; }
    if (e.k === 'prep') { mark(); title(att, e.s, 'prep'); const [cx, cy] = mid(att); FX.gather(...P(cx, cy), 44, SLRGB[slOf(att.u)], 120); SFX.whoosh(0.7); await wait(520); return; }
    if (e.k === 'dot') { mark(); const [cx, cy] = mid(att); if (e.s === 'burn') { if (!hv('burn', cx, cy, {})) sprite('fire', cx, cy + 40, 230, 230, { dur: 620 }); SFX.fire(); } else tag(att, R.ST[e.s].n, 'bad'); for (const t of e.t) eff(att, t, e.s === 'burn' ? 'fire' : 'dot', e.s); await wait(360); return; }
    const el = e.k === 'atk' ? (att.u.tp === 'arc' ? 'arrow' : 'phy') : elOf(e.s), hits = e.t.filter(t => t[2] === 'd' || t[2] === 'v');
    if (e.k === 'atk' && D3 && hits.length) {
      mark(); const h = hits[0], t = U[h[0]][h[1]], cr = e.t.some(q => q[2] === 'd' && q[4] === 1), hk = { kind: el === 'arrow' ? 'arrow' : att.u.tp === 'cav' ? 'cav' : 'melee', crit: cr, pow: cr ? 1.25 : .8, done: new Set() }, my = run; bust(att, 1); pend++;
      D3.W.at(D3.strike(att, t, { crit: cr }), () => { pend--; if (my !== run) return; const o = HK; HK = hk; const [cx, cz] = D3.W.ctr(D3.W.u[att.side][att.i]); hk.x = el === 'arrow' ? null : cx * .3 + D3.W.u[t.side][t.i].cx * .7; for (const q of e.t) { if ((q[2] === 'd' || q[2] === 'v') && U[q[0]][q[1]]) impact(att, U[q[0]][q[1]], el, cr); eff(att, q, el, 'atk', cr); } HK = o; if (cr) D3.shake(.3); }); await wait(cr ? 760 : 600); return;
    }
    if (e.k === 'atk') { mark(); if (el === 'arrow') { hits.slice(0, 1).forEach(t => arrow(att, U[t[0]][t[1]])); SFX.arrow(); await wait(330); } else { lunge(att); await wait(150); } await effs(att, e.t, el, 'atk'); await wait(110); return; }
    if (e.k === 'cast') {
      mark(); const inn = T.innate, key = e.a.join() + e.s, big = T.q === 'S' || inn, my = run, tg = D3 ? [...new Set((hits.length ? hits : e.t).map(t => (U[t[0]] || [])[t[1]]).filter(Boolean))] : null; if (D3) { await settle(1500); if (my !== run) return; bust(att, 2); D3.focus(att); D3.cast(att, el); }
      if (((inn && R.GEN[att.u.id]) || T.boss) && !seenCut.has(key)) { seenCut.add(key); if (D3) { await wait(620); D3.speed = sp / SPD[0] * .1; setTimeout(() => D3 && D3.aim(tg.length ? tg : [att], true), 300 / sp); } await cutIn(att, e.s); if (D3) D3.speed = sp / SPD[0]; } else { title(att, e.s, big ? 'big' : ''); const [cx, cy] = mid(att); hv('aura', cx, cy, { side: att.side, c: EC[el] || SLRGB[slOf(att.u)] }); FX.gather(...P(cx, cy), 22, EC[el] || SLRGB[slOf(att.u)], 90); SFX.whoosh(0.35); if (D3) { await wait(640); if (my !== run) return; D3.aim(tg.length ? tg : [att]); await wait(420); } else await wait(330); }
      if (inn && SET.fx !== 'low' && ZL.Sig.has(att.u.id)) {
        const seen = {}, foes = hits.filter(t => !seen[t[0] + '-' + t[1]] && (seen[t[0] + '-' + t[1]] = 1)).map(t => mid(U[t[0]][t[1]])), n = seenCut.has('n' + key); seenCut.add('n' + key); if (el === 'phy') lunge(att, 110);
        await ZL.Sig.play(att.u.id, { host: sc, side: att.side, from: mid(att), to: foes, mine: U[att.side].filter(x => x.hp > 0).map(mid), sp: sp / SPD[0] * (n ? 1.35 : 1) }); await effs(att, e.t, el, e.s, 'sig'); await wait(200); return;
      }
      { const n = seenCut.has('n' + key), p = !inn && tacSig(att, e, n ? 1.5 : 1.15); if (p) { seenCut.add('n' + key); if (el === 'phy') lunge(att, 110); await p; await effs(att, e.t, el, e.s, 'sig'); await wait(180); return; } }
      if (await big1(att, e, el, big, hits)) return;
      if (el === 'phy') { lunge(att, 130); await wait(130); } else if (el === 'arrow') { hits.slice(0, 3).forEach((t, i) => arrow(att, U[t[0]][t[1]], i * 60)); SFX.arrow(); await wait(330); }
      await effs(att, e.t, el, e.s, big); await wait(200); return;
    }
    // 追擊、反擊、被動觸發
    if (!e.t.length) return;
    if (T.innate && SET.fx !== 'low' && ZL.Sig.has(att.u.id) && !seenCut.has('p' + e.a.join() + e.s)) {      // 五星的被動戰法：每場第一次發動演完整版
      seenCut.add('p' + e.a.join() + e.s); const pts = s => [...new Set(e.t.filter(t => t[0] === s && U[s][t[1]]).map(t => t[1]))].map(i => mid(U[s][i])), mine = pts(att.side); title(att, e.s, 'big');
      await ZL.Sig.play(att.u.id, { host: sc, side: att.side, from: mid(att), to: pts(1 - att.side), mine: mine.length ? mine : [mid(att)], sp: sp / SPD[0] * 1.15 }); await effs(att, e.t, el, e.s, 'sig'); await wait(160); return;
    }
    if (/^y_/.test(e.s) && !seenCut.has('c' + e.a.join() + e.s)) {      // 神器第一次發動：現身，再把光打出去
      seenCut.add('c' + e.a.join() + e.s); gearPop(att); title(att, e.s, 'sm gold gr'); const p = tacSig(att, e, 1.15, 'gear'); if (p) await p; else await wait(300); await effs(att, e.t, el, e.s, p && hits.length ? 'sig' : 0); await wait(160); return;
    }
    if (!T.innate && !seenCut.has('c' + e.a.join() + e.s)) { const p = tacSig(att, e, 1.15); if (p) { seenCut.add('c' + e.a.join() + e.s); title(att, e.s, T.q === 'S' ? '' : 'sm'); if (el === 'phy' && hits.length) lunge(att, 90); await p; await effs(att, e.t, el, e.s, 'sig'); await wait(140); return; } }
    title(att, e.s, e.s[0] === 'y' ? 'sm gold' : 'sm'); if ((T.innate || T.q === 'S') && hits.length && !seenCut.has('c' + e.a.join() + e.s)) { seenCut.add('c' + e.a.join() + e.s); if (await big1(att, e, el, true, hits)) return; }
    if (hits.length) { if (el === 'phy') lunge(att, 70); else if (el === 'arrow') { hits.slice(0, 2).forEach((t, i) => arrow(att, U[t[0]][t[1]], i * 60)); await wait(260); } await wait(130); }
    await effs(att, e.t, el, e.s); await wait(hits.length ? 90 : 120);
  }
  function weather() {
    const w = root.querySelector('.wxl'); w.className = 'wxl ' + B.wx + (B.night ? ' night' : ''); root.classList.toggle('w-snow', B.wx === 'snow'); if (ZL.Air && !(opt && opt.demo)) { const a = root.querySelector('.aw'), V = ZL.V; Object.assign(a.style, { left: -(V.sx + 24) / V.sk + 'px', top: -(V.sy + 24) / V.sk + 'px', width: (V.VW + 48) / V.sk + 'px', height: (V.VH + 48) / V.sk + 'px' }); ZL.Air.battle(a, B.wx, B.night); }      // 四邊多 24，畫面震動時才不會露出邊 FX.ambient = SET.fx === 'low' ? 0 : B.wx === 'east' ? 0.5 : B.wx === 'sun' ? 0.14 : 0;
    root.querySelector('.rd span').innerHTML = `${B.terr}<i>${ZL.SVG[B.wx]}</i>${R.WX[B.wx].n}${B.night ? `<i>${ZL.SVG.moon}</i>夜` : ''}`;
  }

  /** 播放一場戰鬥。o.silent：打完不顯示結果面板（由呼叫的人自己顯示） */
  function play(r, o) {
    return new Promise(async res => {
      const bt = r && R.unpackBattle(r); if (!bt || !bt.log.length) { ZL.toast('這場沒有戰鬥紀錄可以播放'); res(); return; }
      if (!root) build(); opt = o || {}; doneCb = res; rep = r; B = Object.assign({}, bt); const my = ++run; sp = SPD.includes(SET.bspeed) ? SET.bspeed : SPD[SET.bspeed > 2 ? 1 : 0]; spd(); still = 0; root.querySelector('[data-a=skip]').style.display = opt.lock ? 'none' : '';
      if (D3) D3.stop(); D3 = null; HK = null; pend = 0; bnow = [null, null]; if (ZL.B3 && ZL.B3.ok() && !opt.demo && !r.a.concat(r.d).some(u => u.boss)) { const ok3 = await Promise.race([ZL.B3.warm(bt.terr).catch(() => false), new Promise(f => setTimeout(() => f(false), 6000))]); if (my !== run) return; if (ok3) D3 = ZL.B3; }
      root.querySelector('.field').innerHTML = ''; root.querySelector('.plates').innerHTML = ''; root.querySelector('.busts').innerHTML = ''; root.classList.remove('over'); root.querySelector('.end').className = 'end'; root.querySelector('.end').innerHTML = ''; root.querySelectorAll('.bdmg,.bfx,.btag,.bname,.bgear,.bamb,.bduel,.w3t').forEach(x => x.remove()); root.querySelector('.cut').className = 'cut';
      const def = r.kind === 'defend' || r.kind === 'raided', me = ZL.view ? ZL.view.alias : '', L = root.querySelector('.side.l .nm'), Rr = root.querySelector('.side.r .nm'), fm = f => f ? `${ZL.formI(f)}${R.FORMS[f].n}` : '無陣形';
      L.querySelector('b').textContent = def ? r.by.a : me || '我軍'; L.querySelector('span').innerHTML = fm(bt.form[0]);
      Rr.querySelector('b').textContent = def ? me : r.gar ? r.gar.a : r.kind === 'trial' ? r.name : r.guard || (r.foe ? r.foe.a : '守軍'); Rr.querySelector('span').innerHTML = fm(bt.form[1]);
      const demo = opt.demo; root.classList.toggle('demo', !!demo); root.querySelector('.ctl').style.display = ''; U = [place(0, r.a), place(1, r.d)]; if (D3) { D3.start(root, U, B); D3.speed = sp / SPD[0]; } mor = (bt.mor0 || [100, 100]).slice(); seenCut = new Set(); openN = 0; acted = {}; round = 0; hud(); weather(); root.querySelector('.bg').style.backgroundImage = `url(assets/${bgOf(B.terr)}.webp),url(assets/bg-battle.webp)`;
      const vi = r.a.concat(r.d).map(u => u.id), vn = ZL.Vx ? vxNeed(bt, vi, r.a.concat(r.d)) : null, cn = ZL.Cut ? cutNeed(bt) : [], vr = ZL.Vx ? ZL.Vx.warm(vi, vn).then(() => my === run && cn.length && ZL.Cut.warm(cn)).catch(() => {}) : null; cn.forEach(c => ZL.GL.load(c[1])); if (!demo && bt.stat) { const b = (def ? bt.stat[1] : bt.stat[0]).map((z, k) => [z.d + z.h * .8, k]).sort((p, q) => q[0] - p[0])[0], g = b && (def ? r.d : r.a)[b[1]]; if (g && R.GEN[g.id]) new Image().src = ZL.splash(g.id, g.aw); } document.querySelectorAll('.rban').forEach(x => x.remove()); root.classList.add('on'); document.body.classList.add('battling'); if (ZL.Music && !demo) ZL.Music.set('war');
      U.forEach((us, s) => us.forEach((x, k) => A(x.el, [{ opacity: 0, transform: `translateX(${s ? 180 : -180}px)` }, { opacity: 1, transform: 'none' }], { duration: 520, delay: k * 90, fill: 'none' })));
      SFX.boom(); shake(8); const rd = root.querySelector('.rd b'); rd.textContent = '布陣'; if (D3) { await wait(260); if (my !== run) return; bust(U[0][0], 1); big3(`<small>主將</small>${U[0][0].u.name}`, 'l', 1900); await wait(1750); if (my !== run) return; D3.intro(); await wait(200); bust(U[1][0], 1); SFX.drum(); big3(`<small>主將</small>${U[1][0].u.name}`, 'r', 1900); await wait(1750); if (my !== run) return; D3.form(); await wait(650); } else await wait(720); if (my !== run) return; if (vr) { await Promise.race([vr, new Promise(f => setTimeout(f, 1500))]); if (my !== run) return; }      // 第一次打的時候等特效圖載好，最多多等一下下
      const vs = R.formVs(bt.form[0], bt.form[1]); if (vs) { tag(U[vs > 0 ? 0 : 1][0], '陣形剋制', 'good', -30); await wait(360); if (my !== run) return; }
      if (r.gar && r.gar.amb) {
        const am = document.createElement('div'); am.className = 'bamb'; am.innerHTML = `<div class="bg"></div><b>伏兵四起</b><span>${def ? '敵軍踏進了你的埋伏' : ZL.esc(r.gar.a) + ' 在這裡設了埋伏！'}</span>`; root.appendChild(am); SFX.gong(); setTimeout(() => SFX.boom(), 160 / sp); shake(18); spark(640, 360, 90, '190,140,255', [4, 14], [0.5, 1.3]);
        A(am, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1700, easing: 'linear' }); A(am.querySelector('b'), [{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.22 }, { transform: 'scale(1.04)' }], { duration: 1700, easing: 'linear' }); await wait(1700); am.remove(); if (my !== run) return;
      }
      if (demo && (bt.log[0].k !== 'cast' || bt.log[0].a[0])) { await cutIn(U[0][0], demo.s); if (my !== run) return; }      // 指揮、被動戰法平常沒有特寫，看大招的時候補上
      const go3 = async () => { rd.textContent = '衝鋒'; A(rd, [{ transform: 'scale(2.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380 }); SFX.gong(); big3('衝鋒', 'mid', 1500); if (SFX.roar) SFX.roar(); if (SFX.hoof) SFX.hoof(2.2); D3.charge(); await wait(2350); if (my !== run) return; shake(12); D3.shake(.5); SFX.boom(); SFX.clang(); D3.wide(1.6); await wait(520); if (my !== run) return; };
      let met = !D3; for (const e of bt.log) {
        if (my !== run) return; if (!met && e.r > 0) { met = true; await wait(850); if (my !== run) return; await go3(); if (my !== run) return; }      // 指揮戰法在排好隊的時候放，放完才衝鋒
        if (e.r !== round) { round = e.r; expire(); rd.textContent = `第${'一二三四五六七八九十'[round - 1] || round}回合`; A(rd, [{ transform: 'scale(1.9)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1.6,.4,1)' }); SFX.drum(); if (D3 && round > 1) D3.round(); await wait(D3 ? 420 : 300); if (my !== run) return; }
        await ev(e); still = 0;
      }
      if (my !== run) return; if (D3) await settle(2600); await wait(demo ? 900 : 260); if (my === run) finish();
    });
  }
  function finish() {
    if (!rep) return; if (opt.demo) { demoEnd(); return; } const r = rep, def = r.kind === 'defend' || r.kind === 'raided', good = def ? r.dwin : r.win;
    if (!finish.go) {
    root.querySelectorAll('.bduel').forEach(x => x.remove()); U.forEach((us, s) => us.forEach((x, k) => { const e = (s ? r.d : r.a)[k].end; if (e <= 0) die(x); else setHp(x, e); })); hud();
    if (B.why === 'morale') { const s = B.mor[0] <= 0 ? 0 : 1; U[s].forEach(x => { if (x.hp > 0) { x.el.classList.add('flee'); } }); }
    if (D3) { D3.speed = 1; if (r.draw || B.draw) D3.wide(1.2); else { const s = good === !def ? 0 : 1; D3.rout(1 - s); { const d = D3, m = run; setTimeout(() => { if (m === run && D3 === d) d.win(s); }, 850); } bust(U[s].find(x => x.hp > 0) || U[s][0], 1); } root.classList.add('won'); if (SFX.roar) SFX.roar(); } else root.classList.remove('won');
    }
    if (opt.silent) { setTimeout(close, (D3 ? 1900 : 650) / Math.min(2, sp)); return; }
    if (D3 && !finish.go) { const my = run; root.querySelector('.ctl').style.display = 'none'; setTimeout(() => { if (my !== run || !rep) return; finish.go = 1; try { finish(); } finally { finish.go = 0; } }, 2300); return; }
    const t = ZL.Report.title(r), end = root.querySelector('.end'), x = Object.assign({}, r, B, { a: r.a, d: r.d }), side = def ? 1 : 0;
    end.className = 'end on ' + (good ? 'win' : 'lose'); root.classList.add('over'); const mvp = mvpOf(def ? r.d : r.a, B.stat && B.stat[side], good), T0 = run;
    end.innerHTML = `${mvp}<div class="ec"><b class="${ZL.br(t).trim()}">${t}</b><span class="sb">${ZL.Report.sub(r)}</span>${r.loot && !def && good ? `<div class="rw">${ZL.rw(r.loot)}</div>` : ''}<p class="why">${ZL.verdict(x, side)}</p><div class="row"><button class="btn ghost" data-e="again">再看一次</button><button class="btn ghost" data-e="rep">詳細戰報</button><button class="btn gold" data-e="close">返回</button></div></div>`;
    endGo(end, r); if (ZL.Vx) ZL.Vx.clear();
    // 人先殺進來，字砸下來，獎勵一個一個跳
    const tt = end.querySelector('.ec>b'), mi = end.querySelector('.mvi'), mt = end.querySelector('.mvt'), rw = [...end.querySelectorAll('.rw em')], live = () => run === T0 && end.isConnected && end.classList.contains('on'), num1 = end.querySelector('[data-n]'); if (mi) A(mi, [{ opacity: 0, transform: `translateX(${good ? -90 : -24}px) scale(${good ? 1.12 : 1.03})` }, { opacity: 1, transform: 'none' }], { duration: good ? 460 : 900 }); if (mt) A(mt, [{ opacity: 0, transform: 'translateX(-34px)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: 330 });
    A(tt, [{ opacity: 0, transform: `scale(${good ? 2.7 : 1.25})` }, { opacity: 1, transform: 'scale(1)' }], { duration: good ? 260 : 700, delay: good ? 230 : 120, easing: good ? 'cubic-bezier(.5,0,.9,.4)' : 'ease-out' }); A(end.querySelector('.sb'), [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 520 }); A(end.querySelector('.why'), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 620 }); rw.forEach((e, k) => A(e, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.25)', offset: .6 }, { opacity: 1, transform: 'scale(1)' }], { duration: 330, delay: 640 + k * 110 }));
    if (num1) { const v = +num1.dataset.n, a = performance.now() + 380, f = () => { if (!live()) return; const p = Math.max(0, Math.min(1, (performance.now() - a) / 700)); num1.textContent = fmt(v * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); }; num1.textContent = '0'; requestAnimationFrame(f); }
    if (good) { SFX.whoosh(.35); setTimeout(() => { if (!live()) return; const [px, py] = ZL.stagePos(tt); SFX.gong(); SFX.drum(); SFX.boom(); shake(14); ZL.pop(px, py, 70, '255,205,105', { k: .8 }); }, 480); rw.forEach((e, k) => setTimeout(() => live() && SFX.tick(), 700 + k * 110)); } else SFX.bad();
  }
  /** 本場最佳：打最多（治療也算）的那位，半身大圖和最痛的一招 */
  function mvpOf(us, st, good) {
    if (!st || !st.length) return ''; const i = st.map((s, k) => [s.d + s.h * .8, k]).sort((a, b) => b[0] - a[0])[0][1], u = us[i], s = st[i], G = R.GEN[u.id]; if (!u) return ''; const bm = Object.entries(s.by || {}).filter(([k]) => k !== 'atk' && k[0] !== '+' && R.TAC[k]).sort((a, b) => b[1] - a[1])[0], heal = s.h > s.d;
    return `<div class="mvp" style="--c:${G ? colOf(u.id).c1 || SLRGB[slOf(u)] : '200,180,140'}"><div class="mvi${G ? '' : ' nog'}"><img src="${G ? ZL.splash(u.id, u.aw) : imgOf(u)}" alt="" onload="this.className='ok'" style="object-position:50% ${(cutY(u) || 0) * (awx(u) ? 1 : .7)}%"></div><div class="mvt"><small>${good ? '本場最佳' : '奮戰到底'}</small><b>${u.name}</b><span><u data-n="${heal ? s.h : s.d}">${fmt(heal ? s.h : s.d)}</u> ${heal ? '治療' : '傷害'}</span>${bm ? `<em>${ZL.tacI(bm[0])}${R.TAC[bm[0]].n}　${ZL.short(bm[1])}</em>` : ''}</div></div>`;
  }
  /** 看大招播完：下面一條，寫這招是什麼 */
  function demoEnd() {
    const D = opt.demo, T = R.TAC[D.s], G = R.GEN[D.id], end = root.querySelector('.end'); end.className = 'end on dm'; root.querySelector('.ctl').style.display = 'none';
    end.innerHTML = `<div><b class="${ZL.br(T.n)}">${T.n}</b><span><i class="stars s${G.s}">${'★'.repeat(G.s)}</i> ${G.n}<br>${R.tacHead(D.s)}</span></div><p>${R.tacText(D.s, D.lv)}</p><div class="row"><button class="btn ghost" data-e="close">返回</button><button class="btn gold" data-e="again">再看一次</button></div>`; endGo(end, rep);
  }
  function endGo(end, r) {
    end.onclick = e => { const b = e.target.closest('button'); if (!b) return; SFX.tap(); const k = b.dataset.e; if (k === 'again') { const cb = doneCb; doneCb = null; play(rep, opt).then(cb); } else { close(); if (k === 'rep' && r._id) ZL.openReports(r._id); } };
  }
  function close() { run++; if (D3) { D3.stop(); D3 = null; } if (root) root.classList.remove('won'); if (ZL.Air) ZL.Air.battle(null); if (ZL.Vx) { ZL.Vx.clear(); ZL.Vx.drop(); } if (ZL.Cut) ZL.Cut.clear(); if (root) { root.querySelectorAll('.cutx').forEach(x => x.remove()); root.classList.remove('on'); root.querySelector('.field').innerHTML = ''; } document.body.classList.remove('battling'); if (ZL.Music) ZL.Music.set('map'); FX.ambient = ZL.page === 'rec' ? 0.2 : 0; const cb = doneCb; doneCb = null; rep = null; if (cb) cb(); }
  /** 先把這場會用到的圖載好，開打才不會卡 */
  /** 開打前先載圖。ids 後面加 :x 的是覺醒的武將 */
  const cache = new Set(); ZL.preBattle = (l, terr) => { const X = new Map(l.filter(n => /:[xn6]$/.test(n)).map(n => [n.slice(0, -2), ZL.awV(n.slice(-1))])), ids = l.map(n => n.replace(/:[xn6]$/, '')); ZL.Sig.warm(); ids.concat(['fx-fire', 'fx-thunder', 'fx-ink', 'fx-ring', 'fx-heal', 'fx-arrows', 'fx-cut', bgOf(terr)]).forEach(n => { const p = ZL.CUTY[n] != null && ZL.splash(n, X.get(n)); if (p && !cache.has(p)) { cache.add(p); new Image().src = p; } const s = R.GEN[n] ? `assets/gen/${ZL.GI[n].img}.webp` : `assets/${n}.webp`; if (!(R.GEN[n] && ZL.awS(n, X.get(n))) && !cache.has(s)) { cache.add(s); const i = new Image(); i.src = s; } }); if (ZL.Vx) ZL.Vx.warm(ids); if (ZL.Cut) ZL.Cut.warm([...new Set(ids)].filter(n => ZL.CUTY[n] != null).map(n => [n + ZL.awS(n, X.get(n)), ZL.splash(n, X.get(n))])); };
  ZL.Battle = { play, close, mvp: mvpOf };
})();
