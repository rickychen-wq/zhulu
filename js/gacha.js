/* 招募：機率、保底、開獎演出 */
(function () {
  const { $, A, FX, SFX } = ZL;
  const P = ZL.PLAYER, G = ZL.GENERALS.map(g => Object.assign({}, g, { star: window.ZLR.GEN[g.id].s }));
  const spark = (x, y, ...a) => FX.spark(...ZL.sc(x, y), ...a), rise = (x, y, ...a) => FX.rise(...ZL.sc(x, y), ...a);
  const RC = { 3: '127,182,232', 4: '185,140,255', 5: '243,201,107' };
  const pool = s => G.filter(g => g.star === s);
  const opens = k => window.ZLR.bannersAt(ZL.now(), k); let busy = false, bn = opens()[0];
  try { bn = opens().find(b => b.id === localStorage.getItem('zl-pool')) || bn; } catch (e) {}
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const left2 = () => { const s = Math.max(0, (window.ZLR.bannerEnd(ZL.now()) - ZL.now()) / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600); return `還有 ${d ? d + ' 天 ' : ''}${d || h ? h + ' 小時' : Math.ceil(s / 60) + ' 分鐘'}換池`; };
  function ui() {
    const R = window.ZLR, v = ZL.view; if (!v) return; if (!busy && !opens().some(b => b.id === bn.id)) { bn = opens()[0]; setPool(); } const names = bn.feat.map(id => R.GEN[id].n), left = R.PITY - v.pity;
    ZL.setHTML($('#recbox'), `<div class="pools">${opens().map(b => `<button data-b="${b.id}" class="${b.id === bn.id ? 'on' : ''}">${b.name}</button>`).join('')}</div>
      ${R.BN_ON > 2 ? `<p class="bnt">${left2()}</p>` : ''}
      <p class="sub">五星出現時，${names.join('、')}各佔 25%</p>
      <div class="odds"><span style="color:var(--s5)">五星 <b>2%</b></span><span style="color:var(--s4)">四星 <b>10%</b></span><span style="color:var(--s3)">三星 <b>88%</b></span></div>
      <div class="pity">再 <b class="au">${left}</b> 抽必出五星<div class="pg"><i style="width:${v.pity / R.PITY * 100}%"></i></div></div>
      <div class="row"><button class="btn ghost" data-n="1">招募 1 次<small><img class="rimg sm" src="assets/item/token.webp" alt="招募令">×1</small></button><button class="btn gold" data-n="10">招募 10 次<small><img class="rimg sm" src="assets/item/token.webp" alt="招募令">×10 · ${v.first10 ? '必出五星' : '必出四星'}</small></button></div>`);
    let nx = $('#pg-rec .bnn'); if (R.BN_ON > 2) { if (!nx) { nx = document.createElement('div'); nx.className = 'bnn'; $('#pg-rec').appendChild(nx); } ZL.setHTML(nx, [['看大招', bn.feat], ['下一檔', opens(1).flatMap(b => b.feat)]].map(([n, l]) => `<span>${n}</span>${l.map(id => `<button data-demo="${id}" aria-label="看${R.GEN[id].n}的大招"><img src="${ZL.av(id)}" alt=""></button>`).join('')}`).join('<i></i>')); }
  }
  /* 可以按「跳過」：等待全部立刻結束，動畫直接跳到最後 */
  let fast = false, wakes = [];
  const wait = ms => fast ? Promise.resolve() : new Promise(r => { let t = 0; const f = () => { clearTimeout(t); wakes = wakes.filter(x => x !== f); r(); }; t = setTimeout(f, ms); wakes.push(f); });
  const finishAll = () => $('#gacha').getAnimations({ subtree: true }).forEach(a => { try { if (a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch (e) {} });
  const skipBtn = document.createElement('button'); skipBtn.className = 'gskip'; skipBtn.textContent = '跳過'; $('#gacha').appendChild(skipBtn);
  skipBtn.onclick = e => { e.stopPropagation(); SFX.tap(); fast = true; skipBtn.style.display = 'none'; wakes.slice().forEach(f => f()); finishAll(); };
  const tap = () => new Promise(r => { const g = $('#gacha'); const h = () => { g.removeEventListener('click', h); SFX.tap(); r(); }; setTimeout(() => g.addEventListener('click', h), 350); });

  /* ---------- 演出 ---------- */
  const NAME = { 3: '127,182,232', 4: '190,120,255', 5: '255,206,96' }, rnd = (a, b) => a + Math.random() * (b - a);
  let book = null, pulled = 0;
  /** 天書：翻開之後光從藍一路升上去，停在這次最高的那一階。沒有 WebGL 就用簡單的色光代替 */
  async function omen(top, sign) {
    const gc = $('#gacha'), host = gc.querySelector('.glh'); book = ZL.Summon(host, top, { at: pulled++ ? 0.5 : 0, sign });
    if (book && await book.ready) { if (fast) book.hurry(); wakes.push(book.hurry); await book.done; wakes = wakes.filter(f => f !== book.hurry); return; }
    book = null; host.classList.add('sim'); for (const k of [3, 4, 5]) { if (k > top) break; host.style.setProperty('--bc', RC[k]); A(host, [{ opacity: 0.2 }, { opacity: 1 }], { duration: 360 }); if (!fast) { SFX.burst(k); FX.shake = k * 4; spark(640, 400, 40 + k * 20, RC[k], [4, 16]); } await wait(700); }
  }
  /** 書在畫面上的哪裡（卡片從這裡飛出來） */
  const from = () => { const V = ZL.V, p = (book && book.scene && book.scene.at) || [0.5, 0.42]; return [(p[0] * V.VW - V.sx) / V.sk, ((1 - p[1]) * V.VH - V.sy) / V.sk]; };
  const face = g => `<div class="fl s${g.star}" data-g="${g.id}"><i class="ry"></i><div class="in"><div class="bk2"><i></i></div><div class="ft">${ZL.cardHTML(g.id, { lv: ZL.view.gens[g.id] ? window.ZLR.genLv(ZL.view.gens[g.id].exp) : 1, tag: '' }).replace('loading="lazy"', '')}<b class="gn${ZL.br(g.name)}">${g.name}</b><span class="sr">${'★'.repeat(g.star)}</span><i class="sw"></i><i class="fr"></i></div></div><i class="rx"></i><span class="nw${g.dup ? ' d' : ''}">${g.dup ? '將魂+1' : '新'}</span></div>`;
  /** 一張卡從書裡旋轉著飛出來，落到自己的位子 */
  function fly(c, x, y, i, k) {
    const [bx, by] = from(), dx = (bx - x) / (k || 1), dy = (by - y) / (k || 1), dl = i * 70, r = rnd(-50, 50), inn = c.querySelector('.in');
    A(c, [{ opacity: 0, transform: `translate(${dx}px,${dy}px) rotate(${r}deg) scale(.06)` }, { opacity: 1, offset: 0.1 }, { opacity: 1, transform: `translate(${dx * 0.42}px,${dy * 0.35 - 170 / (k || 1)}px) rotate(${-r * 0.4}deg) scale(.72)`, offset: 0.5 }, { opacity: 1, transform: 'none' }], { duration: 760, delay: dl, easing: 'cubic-bezier(.25,.6,.25,1)', fill: 'both' });
    A(inn, [{ transform: 'rotateX(64deg) rotateY(-540deg)' }, { transform: 'none' }], { duration: 760, delay: dl, easing: 'cubic-bezier(.2,.65,.3,1)', fill: 'both' });
  }
  /** 翻面。三星一道藍光掃過、四星紫色光環、五星整張炸開 */
  function flip(c, g, x, y, big) {
    const inn = c.querySelector('.in'), s = g.star, k = big || 1, tm = { duration: s > 3 ? 460 : 340, easing: 'cubic-bezier(.4,0,.2,1)' }, half = (e, a, b) => A(e, [{ opacity: a }, { opacity: a, offset: 0.45 }, { opacity: b, offset: 0.451 }, { opacity: b }], tm); c.classList.add('open'); c.classList.remove('hot', 'shk');
    A(inn, [{ transform: 'rotateY(0) scale(1)' }, { transform: `rotateY(96deg) scale(${s > 3 ? 1.2 : 1.1})`, offset: 0.45 }, { transform: 'rotateY(180deg) scale(1)' }], tm); half(c.querySelector('.ft'), 0, 1); half(c.querySelector('.bk2'), 1, 0);
    A(c.querySelector('.sw'), [{ backgroundPosition: '130% 0', opacity: 1 }, { backgroundPosition: '-60% 0', opacity: 1 }], { duration: 620, delay: s > 3 ? 230 : 150, fill: 'both' });
    A(c.querySelector('.rx'), [{ opacity: 0, transform: 'scale(.55)' }, { opacity: s > 3 ? 1 : 0.55, transform: 'scale(.95)', offset: 0.25 }, { opacity: 0, transform: `scale(${s > 4 ? 2.3 : s > 3 ? 1.7 : 1.22})` }], { duration: s > 3 ? 700 : 420, delay: 130, easing: 'ease-out', fill: 'both' });
    A(c.querySelector('.nw'), [{ opacity: 0, transform: 'scale(2.6) rotate(12deg)' }, { opacity: 1, transform: 'scale(1) rotate(-8deg)' }], { duration: 240, delay: s > 3 ? 520 : 380, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'both' });
    if (fast) return; if (s === 5) { SFX.burst(5); FX.shake = 20; spark(x, y, 130, NAME[5], [5, 21], [0.6, 1.4]); rise(x, y + 80 * k, 44, NAME[5]); } else if (s === 4) { SFX.burst(4); FX.shake = 9; spark(x, y, 60, NAME[4], [4, 15]); } else { SFX.tap(); SFX.page(2); spark(x, y, 12, NAME[3], [2, 8]); }
  }
  const spot = i => [640 + (i % 5 - 2) * 210, 368 + (Math.floor(i / 5) - 0.5) * 294], note = g => g.dup ? '已經有了，將魂 +1' : '新武將加入！';

  async function pull(n) {
    if (busy) return;
    if (P.tokens < n) {
      if (ZL.Net.isLive()) { ZL.toast('招募令不足'); return; }
      await ZL.Net.call('demoTokens'); ZL.apply(); ui(); ZL.renderRes(); ZL.toast('示範模式：送你 20 張招募令'); return;
    }
    busy = true; fast = false; wakes = [];
    let out; const BQ = window.ZLR.BQ, full = q => q.cur(ZL.view) >= q.need, had = BQ.filter(full);
    try { out = await ZL.Net.call('recruit', { n, b: bn.id }); }
    catch (e) { busy = false; ZL.toast(e.message || '招募失敗'); return; }
    const res = out.res.map(x => Object.assign({}, G.find(g => g.id === x.id), { dup: x.dup }));
    ZL.apply(); ui(); ZL.renderRes(); skipBtn.style.display = 'block'; const amb0 = FX.ambient; FX.ambient = 0; FX.clear();
    res.forEach(g => { if (g.star === 5 || n === 1) ZL.GL.load(ZL.CUTY[g.id] != null ? ZL.splash(g.id, ZL.awake(g.id)) : `assets/gen/${g.img}.webp`); new Image().src = `assets/card/${g.img}.webp`; });      // 演天書的時候就先把圖讀好
    const top = Math.max(...res.map(g => g.star)), gc = $('#gacha'), host = gc.querySelector('.glh'); gc.style.display = 'block'; gc.querySelector('.tapnext').style.display = 'none'; setTimeout(() => { if (busy) document.body.classList.add('pulling'); if (ZL.Music) ZL.Music.dim(.3); }, 340);
    A(gc, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    const got = BQ.filter(q => !had.includes(q) && full(q)); const five = res.find(g => g.star === 5); await omen(top, five && five.fac === 'wu' ? 'phoenix' : 'dragon'); if (n === 1) await one(res[0], !got.length); else await grid(res); for (const q of got) await bondUp(q);
    ZL.apply(); ZL.renderRes(); document.body.classList.remove('pulling'); if (ZL.Music) ZL.Music.dim(1);
    skipBtn.style.display = 'none'; A(gc, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }); await new Promise(r => setTimeout(r, 300)); if (book) book.end(); book = null; host.classList.remove('sim');
    gc.style.display = 'none'; gc.getAnimations({ subtree: true }).forEach(a => a.cancel()); gc.style.opacity = gc.style.visibility = ''; gc.classList.remove('g10', 'g1'); gc.querySelector('.grid10').style.display = 'none'; gc.querySelector('.grid10').innerHTML = ''; FX.ambient = amb0;
    busy = false; ui(); if (out.hb) ZL.toast(`抽到五星武將，送你 ${out.hb} 包紅包`);
  }

  /** 單抽：一張大卡飛到中間，蓄力，光從卡裡衝出來，人就站在光裡 */
  async function one(g, last) {
    const gc = $('#gacha'), gr = gc.querySelector('.grid10'); gr.innerHTML = face(g); gr.style.display = 'grid'; gc.classList.add('g1'); const c = gr.firstElementChild, inn = c.querySelector('.in');
    fly(c, 640, 360, 0, 1.75); if (!fast) SFX.whoosh(0.6); await wait(780);
    c.classList.add('hot'); if (!fast) { SFX.chime(g.star - 1); FX.gather(...ZL.sc(640, 360), 30 + g.star * 8, NAME[g.star], 300 * ZL.V.sk); }
    if (g.star > 3) { c.classList.add('shk'); if (!fast) SFX.swell(g.star > 4 ? 1.1 : 0.6); await wait(g.star > 4 ? 1080 : 580); } else { flip(c, g, 640, 360, 1.7); await wait(620); }
    if (!fast) A(inn, [{ transform: inn.style.transform || (g.star > 3 ? 'rotateY(0)' : 'rotateY(180deg)') }, { transform: (g.star > 3 ? 'rotateY(0)' : 'rotateY(180deg)') + ' scale(1.5)' }], { duration: 240, easing: 'cubic-bezier(.6,0,.9,.4)' });
    const wh = gc.querySelector('.whx'); if (!fast) { A(wh, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-in' }); await wait(220); }
    const p = ZL.Burst(g.id, { note: note(g), white: true, aw: ZL.awake(g.id) }); setTimeout(() => { wh.getAnimations().forEach(a => a.cancel()); gr.style.display = 'none'; if (last) gc.style.visibility = 'hidden'; }, 420); await p;
  }

  /** 十連：十張卡飛出來排好，三星四星一張張翻，金色的留到最後，一位一位登場 */
  async function grid(res) {
    const gc = $('#gacha'), gr = gc.querySelector('.grid10'); gr.innerHTML = res.map(face).join(''); gr.style.display = 'grid'; gc.classList.add('g10');
    const cards = [...gr.children], wh = gc.querySelector('.whx'), dk = document.createElement('i'); dk.className = 'dk'; gr.appendChild(dk); cards.forEach((c, i) => fly(c, ...spot(i), i)); if (fast) finishAll(); else { for (let i = 0; i < 5; i++) setTimeout(() => { if (!fast) SFX.whoosh(0.32); }, i * 140); }
    await wait(10 * 70 + 760); cards.forEach((c, i) => { if (res[i].star >= 4) c.classList.add('hot'); }); if (!fast) SFX.chime(Math.max(...res.map(g => g.star))); await wait(560);
    const order = res.map((g, i) => i).sort((a, b) => (res[a].star === 5) - (res[b].star === 5) || a - b);
    for (const i of order) {
      const g = res[i], c = cards[i], [x, y] = spot(i);
      if (g.star < 5) { flip(c, g, x, y); if (fast) finishAll(); await wait(g.star === 4 ? 420 : 130); continue; }
      // 五星：先飛到中間搖晃蓄力，整片白光，登場完再回到位子上
      if (!fast) { c.style.zIndex = 9; const mv = `translate(${640 - x}px,${360 - y}px) scale(1.62)`; SFX.whoosh(0.5); A(dk, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); A(c, [{ transform: 'none' }, { transform: mv }], { duration: 420 }); await wait(400); c.classList.add('shk'); SFX.swell(0.95); FX.gather(...ZL.sc(640, 360), 60, NAME[5], 330 * ZL.V.sk); await wait(940); A(wh, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-in' }); await wait(200); }
      const p = ZL.Burst(g.id, { note: note(g), white: true, aw: ZL.awake(g.id) }), bfast = fast; await new Promise(r => setTimeout(r, 420)); c.getAnimations().forEach(a => a.cancel()); Object.assign(c.style, { opacity: 1, zIndex: '' }); wh.getAnimations().forEach(a => a.cancel()); dk.getAnimations().forEach(a => a.cancel()); fast = true; flip(c, g, x, y); fast = bfast; c.querySelectorAll('*').forEach(e => e.getAnimations().forEach(a => { try { if (a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch (e) {} })); await p; if (book) book.back(); await new Promise(r => setTimeout(r, 160)); if (!fast) { SFX.chime(3); spark(x, y, 50, NAME[5], [4, 14]); } await wait(300);
    }
    if (fast) { finishAll(); (res.some(q => q.star === 5) ? SFX.gong : SFX.whoosh)(0.4); }
    skipBtn.style.display = 'none'; gc.querySelector('.tapnext').style.display = 'block'; const sb = $('#gShare'); if (res.some(q => q.star === 5)) { sb.style.display = 'flex'; sb.onclick = e => { e.stopPropagation(); ZL.Share.open(ZL.Share.pull(res.map(q => q.id))); }; }
    await tap(); gc.querySelector('.tapnext').style.display = sb.style.display = 'none';
  }

  /** 這次抽卡剛好湊齊一組羈絆：頭像靠攏、名稱落下 */
  async function bondUp(q) {
    const b = ZL.BONDS[+q.id.slice(2)], gc = $('#gacha'), el = document.createElement('div'), n = b.need.length;
    gc.querySelector('.grid10').style.display = 'none'; if (book) book.back(); el.className = 'bup';
    el.innerHTML = `<div class="hs">${b.need.map(id => `<img class="s${window.ZLR.GEN[id].s}" src="${ZL.av(id)}" alt="">`).join('')}</div><b class="br">${b.name}</b><p>湊齊羈絆！編在同一隊 ${b.eff}</p>`;
    gc.querySelector('.scene').appendChild(el); const im = el.querySelectorAll('img');
    im.forEach((m, i) => { const d = (i - (n - 1) / 2) || 0; A(m, [{ opacity: 0, transform: `translateX(${d * 420}px) scale(.7)` }, { opacity: 1, transform: `translateX(${d * 40}px) scale(1)`, offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.5,0,.8,1)' }); });
    A(el.querySelector('b'), [{ opacity: 0, transform: 'scale(2.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 300, delay: 560, easing: 'ease-in', fill: 'both' }); A(el.querySelector('p'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 900, fill: 'both' });
    if (fast) finishAll(); else { SFX.whoosh(0.4); await wait(540); SFX.boom(); FX.shake = 14; spark(640, 270, 120, '255,214,140', [5, 18], [0.6, 1.3]); await wait(320); SFX.gong(); rise(640, 460, 40, '255,214,140'); await wait(300); }
    gc.querySelector('.tapnext').style.display = 'block'; await tap(); gc.querySelector('.tapnext').style.display = 'none'; el.remove(); ZL.toast(`到「目標 · 羈絆」領${b.name}的獎勵`);
  }

  $('#recbox').addEventListener('click', e => {
    const n = e.target.closest('[data-n]'), b = e.target.closest('[data-b]'); if (n) { pull(+n.dataset.n); return; }
    if (!b || busy) return; bn = opens().find(x => x.id === b.dataset.b) || opens()[0]; try { localStorage.setItem('zl-pool', bn.id); } catch (er) {}
    SFX.whoosh(0.4); setPool(); ui(); FX.spark(clash[0], clash[1], 60, '255,214,140', [3, 14]); $('#pg-rec .bg').animate([{ opacity: 0.2, filter: 'brightness(2)' }, { opacity: 1 }], { duration: 500 });
  });
  /* 刀戟交擊點：依背景圖 cover 縮放算出位置 */
  let clash = [300, 200], sparkT = 0;
  function place() { const v = ZL.V, sc = Math.max(v.VW / 1536, v.VH / 1024); clash = [bn.clash[0] * 1536 * sc, bn.clash[1] * 1024 * sc]; Object.assign($('#rays').style, { left: clash[0] + 'px', top: clash[1] + 'px' }); }
  ZL.onResize(place);
  function setPool() { $('#pg-rec .bg').style.backgroundImage = `url(assets/${bn.img}.webp)`; $('#banner .ttl').textContent = bn.name; $('#banner .sub2').textContent = '限時名將 ' + bn.feat.map(id => window.ZLR.GEN[id].n).join(' '); place(); }
  setPool();
  ZL.Rec = { ui, refresh: () => { if (!busy) ui(); }, show(on) {
    if (on) setTimeout(() => { if (!busy) ZL.Summon.warm(); }, 600); FX.ambient = on ? 0.2 : 0; clearInterval(sparkT); if (!on) return; place(); ui();
    sparkT = setInterval(() => { if (!busy && !document.hidden) FX.spark(clash[0], clash[1], 20, '255,214,140', [2, 9], [0.4, 0.9]); }, 1600);
  } };
})();
