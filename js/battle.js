/* 戰鬥播放：把伺服器算好的戰鬥腳本（戰報 log）演出來 */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR;
  const W = 240, H = 360;
  // 位置：0 主將在前排中間，1、2 副將在後排兩側
  const POS = [{ x: 200, y: 292, s: 1.06, z: 3 }, { x: 8, y: 236, s: 0.92, z: 2 }, { x: 392, y: 236, s: 0.92, z: 1 }];
  const NPC_IMG = { 山賊頭目: 'npc-chief', 山賊: 'npc-bandit', 守將: 'npc-guard', 城防軍: 'npc-guard', 弓弩手: 'npc-bandit', 屯田校尉: 'npc-guard', 屯田兵: 'npc-bandit' };
  const RC = { 3: '127,182,232', 4: '185,140,255', 5: '243,201,107' };
  /* 每位武將的刀光顏色：山賊黑、呂布金，其他依武將個性 */
  const SL = { guanyu: 'jade', liubei: 'jade', liaohua: 'jade', zhoucang: 'jade', zhaoyun: 'azure', zhugeliang: 'azure', huangzhong: 'gold', zhangfei: 'crimson',
    caocao: 'violet', simayi: 'violet', zhangliao: 'azure', xiahoudun: 'crimson', yuejin: 'azure', yujin: 'azure',
    sunquan: 'crimson', zhouyu: 'crimson', ganning: 'crimson', taishici: 'gold', lingtong: 'crimson', dingfeng: 'crimson',
    lubu: 'gold', diaochan: 'violet', zhangjiao: 'violet', huaxiong: 'black',
    sunce: 'gold', machao: 'azure', guojia: 'violet', dianwei: 'black', xuchu: 'crimson', weiyan: 'crimson', jiangwei: 'jade', luxun: 'crimson', lumeng: 'crimson', dongzhuo: 'black',
    xuhuang: 'azure', pangde: 'black', madai: 'azure', guanping: 'jade', huanggai: 'crimson', chengpu: 'gold', yanliang: 'gold',
    sunshangxiang: 'crimson', caoren: 'azure', zhanghe: 'violet', huangyueying: 'jade', yuanshao: 'gold', huatuo: 'jade', wenchou: 'black', guanxing: 'jade', zhoutai: 'crimson' };
  const SLRGB = { black: '255,90,60', gold: '255,214,120', jade: '120,255,170', crimson: '255,120,80', azure: '150,210,255', violet: '200,150,255' };
  const slOf = u => SL[u.id] || (R.GEN[u.id] ? ({ shu: 'jade', wei: 'azure', wu: 'crimson', qun: 'violet' })[R.GEN[u.id].f] : 'black');
  let root = null, run = 0, sp = (ZL.SET && ZL.SET.bspeed) || 1.6, units = [[], []], rep = null;
  const wait = ms => new Promise(r => setTimeout(r, ms / sp));
  const A = (el, kf, o) => el.animate(kf, Object.assign({ fill: 'forwards', easing: 'cubic-bezier(.2,.8,.2,1)' }, o, { duration: (o && o.duration || 300) / sp }));

  function build() {
    root = document.createElement('div'); root.id = 'bt';
    root.innerHTML = `<div class="bleed bg"></div><div class="bleed vig"></div>
      <div class="hud"><div class="side l"><div class="nm"><b>我軍</b><span></span></div><div class="bar"><i></i></div><div class="num"></div></div>
      <div class="rd"><b>第 1 回合</b><span>共 8 回合</span></div>
      <div class="side r"><div class="nm"><span></span><b>守軍</b></div><div class="bar"><i></i></div><div class="num"></div></div></div>
      <div class="field"></div><div class="plates"></div><div class="cut"><div class="band"></div><img alt=""><div class="sk"><small></small><b></b></div></div>
      <div class="ctl"><button class="glass" data-a="speed">加速 ×2</button><button class="glass" data-a="skip">跳過</button></div>
      <div class="end"></div>`;
    $('#stage').appendChild(root);
    root.querySelector('.ctl').onclick = e => {
      const b = e.target.closest('button'); if (!b) return; SFX.tap();
      if (b.dataset.a === 'speed') { sp = sp >= 3 ? 1.6 : 3.2; b.textContent = sp >= 3 ? '正常速度' : '加速 ×2'; ZL.SET.bspeed = sp; ZL.saveSet(); }
      else { run++; finish(true); }
    };
  }
  const imgOf = (u, enemy) => R.GEN[u.id] ? `assets/gen/${(ZL.GENERALS.find(g => g.id === u.id) || { img: u.id }).img}.webp` : `assets/${NPC_IMG[u.name] || 'npc-bandit'}.webp`;
  const center = (s, i) => { const p = POS[i] || POS[0], x = s ? 1280 - p.x - W : p.x; return [x + W / 2, p.y + H * 0.42]; };

  function place(side, list) {
    const f = root.querySelector('.field');
    return list.map((u, i) => {
      const p = POS[i] || POS[0], el = document.createElement('div'), G = R.GEN[u.id];
      el.className = 'bu ' + (side ? 'en' : 'me') + (G ? ' s' + G.s : '');
      const x = side ? 1280 - p.x - W : p.x;
      Object.assign(el.style, { left: x + 'px', top: p.y + 'px', zIndex: p.z, '--sc': p.s });
      el.innerHTML = `<div class="fig"><img src="${imgOf(u, side)}" alt="" style="${side && !G && i === 2 ? 'transform:scaleX(-1)' : ''}"></div><div class="sh"></div>`;
      f.appendChild(el);
      const pl = document.createElement('div');
      pl.className = 'pl ' + (side ? 'en' : 'me') + (G ? ' s' + G.s : '');
      Object.assign(pl.style, { left: x + W / 2 - 92 + 'px', top: p.y + H - 44 + (i === 0 ? 8 : 0) + 'px', zIndex: 10 + p.z });
      pl.innerHTML = `<b>${u.name}</b><small>Lv${u.lv}</small><div class="bar"><i></i></div><span>${fmt(u.start)}</span>`;
      root.querySelector('.plates').appendChild(pl);
      return { el, pl, u, hp: u.start, max: u.start, side, i };
    });
  }
  function hud() {
    [0, 1].forEach(s => {
      const us = units[s], hp = us.reduce((a, x) => a + Math.max(0, x.hp), 0), mx = us.reduce((a, x) => a + x.max, 0);
      const sd = root.querySelector(s ? '.side.r' : '.side.l');
      sd.querySelector('.bar i').style.width = (mx ? hp / mx * 100 : 0) + '%';
      sd.querySelector('.num').textContent = `兵力 ${fmt(hp)} / ${fmt(mx)}`;
    });
  }
  function setHp(x, hp) {
    x.hp = Math.max(0, Math.min(x.max, hp));
    x.pl.querySelector('.bar i').style.width = (x.max ? x.hp / x.max * 100 : 0) + '%';
    x.pl.querySelector('span').textContent = fmt(x.hp);
    if (x.hp <= 0 && !x.el.classList.contains('dead')) { x.el.classList.add('dead'); x.pl.classList.add('dead'); SFX.drum(); }
    hud();
  }
  function num(x, v, kind) {
    const [cx, cy] = center(x.side, x.i), d = document.createElement('div');
    d.className = 'bdmg ' + (kind || ''); d.textContent = (v < 0 ? '+' : '-') + fmt(Math.abs(v));
    Object.assign(d.style, { left: cx + (Math.random() - 0.5) * 60 + 'px', top: cy - 40 + 'px' });
    root.appendChild(d);
    A(d, [{ opacity: 0, transform: 'translate(-50%,-30%) scale(1.8)' }, { opacity: 1, transform: 'translate(-50%,-60%) scale(1)', offset: 0.2 }, { opacity: 1, transform: 'translate(-50%,-110%)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-140%)' }], { duration: 1100 });
    setTimeout(() => d.remove(), 1400 / sp);
  }
  function hit(x, big) {
    const f = x.el.querySelector('.fig');
    A(f, [{ filter: 'brightness(2.1) saturate(.5) sepia(.3)', transform: 'translateX(0)' }, { filter: 'brightness(1.4)', transform: `translateX(${x.side ? 14 : -14}px)`, offset: 0.3 }, { filter: 'none', transform: 'none' }], { duration: big ? 420 : 300, fill: 'none' });
    FX.shake = Math.max(FX.shake, big ? 14 : 5);
  }
  /** 特效圖：name 對應 assets/fx-*.webp */
  function sprite(name, x, y, w, h, o) {
    o = o || {};
    const im = document.createElement('img'); im.className = 'bfx' + (o.wipe ? ' wipe' : '') + (o.norm ? ' norm' : ''); im.src = `assets/fx-${name}.webp`;
    Object.assign(im.style, { left: x - w / 2 + 'px', top: y - h / 2 + 'px', width: w + 'px', height: h + 'px', '--r': (o.rot || 0) + 'deg', '--fx': o.flip ? -1 : 1 });
    root.appendChild(im);
    const d = o.dur || 650;
    if (o.wipe) A(im, [{ clipPath: 'inset(0 100% 0 0)', opacity: 1 }, { clipPath: 'inset(0 0% 0 0)', opacity: 1, offset: 0.35 }, { clipPath: 'inset(0 0 0 0)', opacity: 0 }], { duration: d, easing: 'ease-out' });
    else A(im, [{ opacity: 0, transform: `rotate(var(--r)) scale(${o.s0 || 0.6})` }, { opacity: 1, transform: `rotate(var(--r)) scale(1)`, offset: 0.25 }, { opacity: 0, transform: `rotate(var(--r)) scale(${o.s1 || 1.25})` }], { duration: d });
    setTimeout(() => im.remove(), d / sp + 80);
  }
  function lunge(x, dist) {
    const f = x.el; A(f, [{ transform: 'translateX(0)' }, { transform: `translateX(${(x.side ? -1 : 1) * (dist || 70)}px)`, offset: 0.4 }, { transform: 'translateX(0)' }], { duration: 380, fill: 'none' });
  }
  function arrow(from, to) {
    const [ax, ay] = center(from.side, from.i), [bx, by] = center(to.side, to.i);
    const ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
    const im = document.createElement('img'); im.className = 'bfx'; im.src = 'assets/fx-arrows.webp';
    Object.assign(im.style, { left: ax - 110 + 'px', top: ay - 110 + 'px', width: '220px', height: '220px' });
    root.appendChild(im);
    A(im, [{ opacity: 0, transform: `translate(0,0) rotate(${ang - 35}deg) scale(.8)` }, { opacity: 1, offset: 0.2 }, { opacity: 0.9, transform: `translate(${bx - ax}px,${by - ay}px) rotate(${ang - 35}deg) scale(1)` }], { duration: 420, easing: 'ease-in' });
    setTimeout(() => im.remove(), 500 / sp);
  }
  async function cutIn(x, name) {
    const c = root.querySelector('.cut'), G = R.GEN[x.u.id], col = RC[G ? G.s : 3];
    c.className = 'cut on ' + (x.side ? 'r' : 'l');
    c.style.setProperty('--rc', col);
    const im = c.querySelector('img'); im.src = imgOf(x.u, x.side);
    const fc = (ZL.FOCUS || {})[x.u.id] || [0.5, 0.2];
    im.style.objectPosition = `50% ${Math.max(0, fc[1] * 100 - 6)}%`;
    c.querySelector('.sk small').textContent = x.u.name + ' 發動戰法';
    c.querySelector('.sk b').textContent = name;
    SFX.whoosh(0.5);
    A(c.querySelector('.band'), [{ transform: 'scaleY(0)', opacity: 0 }, { transform: 'scaleY(1)', opacity: 1 }], { duration: 220 });
    A(im, [{ opacity: 0, transform: `translateX(${x.side ? 200 : -200}px)` }, { opacity: 1, transform: 'none' }], { duration: 420 });
    A(c.querySelector('.sk'), [{ opacity: 0, transform: 'scale(1.8)', letterSpacing: '.6em' }, { opacity: 1, transform: 'scale(1)', letterSpacing: '.12em' }], { duration: 380, delay: 120 / sp, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    await wait(220); SFX.drum(); FX.spark(640, 360, 50, col, [4, 14]);
    await wait(880);
    A(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
    await wait(200);
    c.className = 'cut'; c.getAnimations({ subtree: true }).forEach(a => a.cancel());
  }

  async function playEvent(e, my) {
    const att = units[e.a[0]][e.a[1]]; if (!att) return;
    const tg = e.t.map(([s, i, v]) => ({ x: units[s][i], v })).filter(o => o.x);
    if (e.k === 'stun') { const [cx, cy] = center(att.side, att.i); sprite('ink', cx, cy - 40, 180, 180, { dur: 600 }); tag(att, '混亂'); await wait(500); return; }
    if (e.k === 'dot') { for (const o of tg) { const [cx, cy] = center(o.x.side, o.x.i); sprite('fire', cx, cy + 20, 200, 200, { dur: 600 }); hit(o.x); setHp(o.x, o.x.hp - o.v); num(o.x, o.v, 'burn'); } SFX.whoosh(0.2); await wait(520); return; }
    if (e.k === 'heal') { for (const o of tg) { const [cx, cy] = center(o.x.side, o.x.i); sprite('heal', cx, cy, 260, 300, { dur: 900, s0: 0.9 }); setHp(o.x, o.x.hp - o.v); num(o.x, o.v, 'heal'); } SFX.chime(3); await wait(760); return; }
    if (e.k === 'skill') {
      await cutIn(att, e.s);
      const k = (R.GEN[att.u.id] || {}).k || {};
      if (!k.int && !k.aoe) { lunge(att, 120); await wait(140); }
      for (const o of tg) {
        const [cx, cy] = center(o.x.side, o.x.i);
        if (k.int) { sprite(k.dot ? 'fire' : k.stun ? 'ink' : 'thunder', cx, cy - (k.dot ? -10 : 30), k.dot ? 280 : 260, k.dot ? 280 : 320, { dur: 820 }); }
        else { const c = slOf(att.u); sprite('sl-' + c, cx, cy, 470, 470, { wipe: true, norm: c === 'black', rot: o.x.side ? -10 : 10, flip: !!att.side, dur: 560 }); if (c !== 'black') sprite('cut', cx, cy, 420, 280, { wipe: true, rot: att.side ? -18 : 18, flip: !!att.side, dur: 420 }); }
        sprite('ring', cx, cy + 90, 300, 300, { dur: 700, s0: 0.3, s1: 1.4 });
        hit(o.x, true); setHp(o.x, o.x.hp - o.v); num(o.x, o.v, 'crit');
        FX.spark(cx, cy, 40, k.int ? (k.dot ? '255,150,80' : '170,200,255') : SLRGB[slOf(att.u)], [4, 14]);
        if (k.hits && k.hits.length > 1 && !k.aoe) await wait(260); else await wait(60);
      }
      k.int ? SFX.boom() : (SFX.clang(), SFX.boom());
      await wait(680);
      return;
    }
    // 普通攻擊、反擊、追擊
    const ranged = att.u.tp === 'arc' || (R.GEN[att.u.id] && R.GEN[att.u.id].tp === 'arc');
    if (e.k === 'counter') tag(att, e.s);
    if (!ranged) lunge(att);
    for (let j = 0; j < tg.length; j++) {
      const o = tg[j], [cx, cy] = center(o.x.side, o.x.i);
      if (j === 1 && e.s) { tag(att, e.s); await wait(160); }
      if (ranged) { arrow(att, o.x); SFX.whoosh(0.18); await wait(300); }
      else await wait(150);
      const c = slOf(att.u);
      if (!ranged) sprite('sl-' + c, cx, cy, 330, 330, { wipe: true, norm: c === 'black', rot: (att.side ? -1 : 1) * (Math.random() * 24 - 6), flip: !!att.side, dur: 440 });
      hit(o.x); setHp(o.x, o.x.hp - o.v); num(o.x, o.v);
      FX.spark(cx, cy, 18, SLRGB[c], [3, 10]);
      SFX.clang();
      await wait(240);
    }
    await wait(200);
  }
  function tag(x, text) {
    const [cx, cy] = center(x.side, x.i), d = document.createElement('div');
    d.className = 'btag'; d.textContent = text; Object.assign(d.style, { left: cx + 'px', top: cy - 150 + 'px' });
    root.appendChild(d); A(d, [{ opacity: 0, transform: 'translate(-50%,0) scale(1.5)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0, transform: 'translate(-50%,-20px)' }], { duration: 900 });
    setTimeout(() => d.remove(), 1000 / sp);
  }

  async function play(r) {
    if (!r || !r.log || !r.log.length) { ZL.toast('這場沒有戰鬥紀錄可以播放'); return; }
    if (!root) build();
    sp = ZL.SET.bspeed || 1.6; root.querySelector('[data-a=speed]').textContent = sp >= 3 ? '正常速度' : '加速 ×2';
    rep = r; const my = ++run;
    root.querySelector('.field').innerHTML = ''; root.querySelector('.plates').innerHTML = ''; root.querySelector('.end').innerHTML = ''; root.querySelector('.end').classList.remove('on');
    root.querySelectorAll('.bdmg,.bfx,.btag').forEach(x => x.remove());
    const def = r.kind === 'defend', me = ZL.view ? ZL.view.alias : '';
    root.querySelector('.side.l .nm b').textContent = def ? '來犯' : '我軍';
    root.querySelector('.side.l .nm span').textContent = def ? r.by.a : me;
    root.querySelector('.side.r .nm span').textContent = def ? me : r.gar ? r.gar.a : r.foe ? r.foe.a : r.name;
    root.querySelector('.side.r .nm b').textContent = def ? (r.gar && r.gar.amb ? '我方伏兵' : '我方駐守') : r.gar ? (r.gar.amb ? '伏兵' : '駐守') : r.city ? '城防' : '守軍';
    units = [place(0, r.a), place(1, r.d)];
    hud();
    root.classList.add('on'); document.body.classList.add('battling');
    ZL.FX.ambient = 0.25;
    // 開場：兩軍入場
    units.forEach((us, s) => us.forEach((x, k) => A(x.el, [{ opacity: 0, transform: `translateX(${s ? 160 : -160}px)` }, { opacity: 1, transform: 'none' }], { duration: 600, delay: k * 120 / sp, fill: 'none' })));
    SFX.boom(); FX.shake = 10;
    const rd = root.querySelector('.rd');
    await wait(900); if (my !== run) return;
    if (r.gar && r.gar.amb) {
      // 埋伏開場：伏兵四起
      const am = document.createElement('div'); am.className = 'bamb'; am.innerHTML = `<div class="bg"></div><b>伏兵四起</b><span>${def ? '敵軍踏進了你的埋伏' : r.gar.a + ' 在此設下埋伏！'}</span>`;
      root.appendChild(am); SFX.gong(); setTimeout(() => SFX.boom(), 160 / sp); FX.shake = 18;
      FX.spark(640, 360, 90, '190,140,255', [4, 14], [0.5, 1.3]);
      A(am, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 2000, easing: 'linear' });
      A(am.querySelector('b'), [{ transform: 'scale(2.4)', opacity: 0, filter: 'blur(8px)' }, { transform: 'scale(1)', opacity: 1, filter: 'blur(0)', offset: 0.22 }, { transform: 'scale(1.04)' }], { duration: 2000, easing: 'linear' });
      await wait(2000); am.remove(); if (my !== run) return;
    }
    let cur = 0;
    for (const e of r.log) {
      if (my !== run) return;
      if (e.r !== cur) {
        cur = e.r; rd.querySelector('b').textContent = `第 ${cur} 回合`;
        A(rd.querySelector('b'), [{ transform: 'scale(1.8)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,1.6,.4,1)' });
        SFX.drum(); await wait(380); if (my !== run) return;
      }
      await playEvent(e, my);
    }
    if (my !== run) return;
    await wait(400);
    finish(false);
  }
  function finish(skipped) {
    if (!rep) return;
    // 跳過時直接套最後兵力
    units.forEach((us, s) => us.forEach((x, k) => setHp(x, (s ? rep.d : rep.a)[k].end)));
    const r = rep, end = root.querySelector('.end');
    const def = r.kind === 'defend', good = def ? r.dwin : r.win;
    const t = def ? (r.dwin ? (r.gar.amb ? '伏擊成功' : '守住了') : r.draw ? '僵持' : '失守') : r.win ? '大捷' : r.draw ? '僵持' : (r.gar && r.gar.amb ? '中伏' : '敗北');
    const loot = r.loot ? [`銅幣 +${fmt(r.loot.coin)}`].concat(Object.entries(r.loot.items || {}).map(([id, n]) => `${R.ITEMS[id] ? R.ITEMS[id].n : id} ×${n}`)) : [];
    end.className = 'end on ' + (good ? 'win' : 'lose');
    const desc = def ? (r.dwin ? '敵軍被擊退' + (r.stolen ? '，搶得 ' + Object.entries(r.stolen).map(([k, n]) => k + ' ' + fmt(n)).join('、') : '') : r.draw ? '雙方僵持，敵軍撤退' : '駐守部隊敗退回城') : r.win ? (r.taken ? '佔領 ' + r.name : '擊敗 ' + r.name + ' 的守軍') : r.draw ? '8 回合未分勝負，部隊撤回' : r.chase ? `被伏兵追殺，多折損 ${fmt(r.chase)} 兵` : '部隊敗退回城';
    end.innerHTML = `<b>${t}</b><span>${desc}</span>
      ${loot.length ? `<div class="loot">${loot.map((x, i) => `<em class="${i ? '' : 'cn'}">${x}</em>`).join('')}</div>` : ''}
      <div class="row"><button class="btn ghost" data-e="again">再看一次</button><button class="btn gold" data-e="close">返回</button></div>`;
    end.onclick = e => { const b = e.target.closest('button'); if (!b) return; SFX.tap(); if (b.dataset.e === 'again') play(rep); else close(); };
    if (good) { SFX.gong(); FX.spark(640, 300, 120, '255,214,140', [5, 18], [0.6, 1.4]); FX.rise(640, 420, 50, '255,214,140'); FX.shake = 12; }
    else SFX.drum();
  }
  function close() { run++; if (root) root.classList.remove('on'); document.body.classList.remove('battling'); ZL.FX.ambient = 0; }
  ZL.Battle = { play, close };
})();
