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
      <div class="odds"><div><span style="color:var(--s5)">★★★★★</span><b>2%</b></div><div><span style="color:var(--s4)">★★★★</span><b>10%</b></div><div><span style="color:var(--s3)">★★★</span><b>88%</b></div></div>
      <div class="pity">再 <b class="au">${left}</b> 抽必出五星<div class="pg"><i style="width:${v.pity / R.PITY * 100}%"></i></div></div>
      <div class="have"><span>持有招募令</span><b><img class="rimg" src="assets/item/token.webp" alt=""> ${v.tokens}</b></div>
      <div class="row"><button class="btn ghost" data-n="1">招募 1 次<small>招募令 ×1</small></button><button class="btn gold" data-n="10">招募 10 次<small>招募令 ×10</small></button></div>
      <p class="note">${v.first10 ? '第一次十連必出五星' : '十連必出四星以上'}</p>`);
    let nx = $('#pg-rec .bnn'); if (R.BN_ON > 2) { if (!nx) { nx = document.createElement('div'); nx.className = 'bnn'; $('#pg-rec').appendChild(nx); } ZL.setHTML(nx, `<span>下一檔</span>${opens(1).flatMap(b => b.feat).map(id => `<img src="${ZL.av(id)}" alt="${R.GEN[id].n}">`).join('')}`); }
  }
  /* 可以按「跳過」：等待全部立刻結束，動畫直接跳到最後 */
  let fast = false, wakes = [];
  const wait = ms => fast ? Promise.resolve() : new Promise(r => { let t = 0; const f = () => { clearTimeout(t); wakes = wakes.filter(x => x !== f); r(); }; t = setTimeout(f, ms); wakes.push(f); });
  const finishAll = () => $('#gacha').getAnimations({ subtree: true }).forEach(a => { try { if (a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch (e) {} });
  const skipBtn = document.createElement('button'); skipBtn.className = 'gskip'; skipBtn.textContent = '跳過'; $('#gacha').appendChild(skipBtn);
  skipBtn.onclick = e => { e.stopPropagation(); SFX.tap(); fast = true; skipBtn.style.display = 'none'; wakes.slice().forEach(f => f()); finishAll(); };
  const tap = () => new Promise(r => { const g = $('#gacha'); const h = () => { g.removeEventListener('click', h); SFX.tap(); r(); }; setTimeout(() => g.addEventListener('click', h), 350); });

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
    ZL.apply(); ui(); ZL.renderRes(); if (ZL.Sig) ZL.Sig.warm(); skipBtn.style.display = 'block';
    const top = Math.max(...res.map(g => g.star));
    const gc = $('#gacha'); gc.style.display = 'block'; setTimeout(() => { if (busy) document.body.classList.add('pulling'); }, 340);
    const bk = gc.querySelector('.bk'), seal = gc.querySelector('.seal'), beam = gc.querySelector('.beam'), tn = gc.querySelector('.tapnext');
    tn.style.display = 'none';
    A(bk, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    // 令牌落下
    seal.style.setProperty('--bc', 'rgba(233,196,122,.9)');
    A(seal, [{ opacity: 0, transform: 'translateY(-420px) rotate(-8deg)' }, { opacity: 1, transform: 'translateY(0) rotate(0)', offset: 0.75 }, { opacity: 1, transform: 'translateY(-14px)', offset: 0.88 }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'ease-in' });
    await wait(520); SFX.drum(); FX.shake = 8; await wait(300);
    // 顏色預告：五星會先假裝是紫色，再升金
    const tease = top === 5 ? [3, 4, 5] : top === 4 ? [3, 4] : [3];
    for (const s of tease) {
      seal.style.setProperty('--bc', `rgb(${RC[s]})`);
      A(seal, [{ transform: 'rotate(0)' }, { transform: 'rotate(-6deg) scale(1.04)' }, { transform: 'rotate(6deg) scale(1.06)' }, { transform: 'rotate(0) scale(1)' }], { duration: 380, easing: 'ease-in-out' });
      SFX.chime(s - 1); spark(640, 360, 26 + s * 10, RC[s], [3, 10]); FX.shake = s * 3;
      await wait(s === 5 ? 700 : 520);
    }
    // 光柱爆開
    beam.style.setProperty('--bc', `rgba(${RC[top]},.85)`);
    A(beam, [{ opacity: 0, transform: 'scaleX(.2)' }, { opacity: 1, transform: 'scaleX(1)' }, { opacity: 0, transform: 'scaleX(2.2)' }], { duration: 900 });
    A(seal, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.8)' }], { duration: 320 });
    top === 5 ? SFX.boom() : SFX.whoosh(0.5); FX.shake = top === 5 ? 26 : 12;
    spark(640, 360, top === 5 ? 160 : 70, RC[top], [6, 22], [0.6, 1.4]); rise(640, 500, top === 5 ? 80 : 30, RC[top]);
    await wait(450);
    // 五星與四星逐一揭曉
    const big = n === 1 ? res : res.filter(g => g.star === 5);
    for (const g of big) { if (g.star === 5 && ZL.Burst.has(g.id)) await ZL.Burst(g.id, { note: g.dup ? '已經有了，將魂 +1' : '新武將加入！' }); else await reveal(g); }
    if (n > 1) await grid(res);
    for (const q of BQ) if (!had.includes(q) && full(q)) await bondUp(q);
    ZL.apply(); ZL.renderRes();
    document.body.classList.remove('pulling');
    skipBtn.style.display = 'none'; A(gc, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }); await new Promise(r => setTimeout(r, 300));
    gc.style.display = 'none'; gc.getAnimations({ subtree: true }).forEach(a => a.cancel()); gc.style.opacity = '';
    gc.classList.remove('act', 'g10'); gc.querySelector('.reveal').style.display = 'none'; gc.querySelector('.grid10').style.display = 'none';
    busy = false; ui();
  }

  async function reveal(g) {
    const gc = $('#gacha'), rv = gc.querySelector('.reveal'), im = rv.querySelector('img'), nv = rv.querySelector('.nmv'), gl = rv.querySelector('.glow');
    rv.getAnimations({ subtree: true }).forEach(a => a.cancel());
    rv.style.display = 'block'; rv.style.setProperty('--brgb', RC[g.star]); rv.style.setProperty('--bc', `rgb(${RC[g.star]})`);
    // 有動作大圖的就用動作大圖衝進來
    const act = !!ZL.CUTY && ZL.CUTY[g.id] != null; rv.classList.toggle('act', act); gc.classList.toggle('act', act); im.src = act ? ZL.splash(g.id) : `assets/gen/${g.img}.webp`; if (act && !fast) await Promise.race([im.decode().catch(() => {}), new Promise(r => setTimeout(r, 1600))]);
    if (act) { const H = 930, W = H * 2 / 3, cy = (ZL.CUTY[g.id] * 4.96 + 130) / 840; Object.assign(im.style, { height: H + 'px', left: Math.round(450 - W / 2) + 'px', top: Math.round(Math.min(10, 250 - cy * H)) + 'px', bottom: 'auto' }); }
    else { im.style.height = ''; const [fx, fy] = ZL.FOCUS[g.id] || [0.5, 0.2], H = 780, W = H * 2 / 3; Object.assign(im.style, { left: Math.round(460 - fx * W) + 'px', top: Math.round(210 - fy * H) + 'px', bottom: 'auto' }); }
    { const b = nv.querySelector('b'); b.textContent = g.name; b.className = ZL.br(g.name).trim(); }
    nv.querySelector('span').textContent = `「${g.title}」 · ${ZL.FACTIONS[g.fac].full}`;
    nv.querySelector('em').textContent = '';
    nv.querySelector('small').textContent = g.dup ? '已擁有，變成 1 個將魂' : `新武將！自帶戰法「${window.ZLR.TAC['g_' + g.id].n}」`;
    A(gl, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 600 });
    if (act) { A(im, [{ opacity: 0, transform: 'translate(-420px,60px) scale(1.7)' }, { opacity: 1, transform: 'translate(12px,-4px) scale(1.03)', offset: 0.6 }, { opacity: 1, transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.2,.85,.25,1)' }); setTimeout(() => { if (!fast) { FX.shake = 12; spark(450, 330, 110, RC[g.star], [5, 19], [0.5, 1.2]); SFX.boom(); } }, 330); }
    else A(im, [{ opacity: 0, transform: 'translateX(-160px) scale(1.08)' }, { opacity: 1, transform: 'translateX(0) scale(1)' }], { duration: 700 });
    SFX.whoosh(0.5);
    await wait(act ? 460 : 380);
    A(nv, [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    if (g.star === 5) { SFX.gong(); FX.shake = 14; spark(900, 260, 90, RC[5], [5, 18], [0.6, 1.4]); }
    await wait(300);
    const em = nv.querySelector('em'); if (fast) finishAll();
    for (let i = 0; i < g.star; i++) { em.textContent = '★'.repeat(i + 1); SFX.chime(1); await wait(120); }
    gc.querySelector('.tapnext').style.display = 'block';
    await tap();
    gc.querySelector('.tapnext').style.display = 'none';
    A(rv, [{ opacity: 1 }, { opacity: 0 }], { duration: 220 }); await new Promise(r => setTimeout(r, 220));
    rv.style.display = 'none'; rv.getAnimations().forEach(a => a.cancel());
  }

  /** 這次抽卡剛好湊齊一組羈絆：頭像靠攏、名稱落下 */
  async function bondUp(q) {
    const b = ZL.BONDS[+q.id.slice(2)], gc = $('#gacha'), el = document.createElement('div'), n = b.need.length;
    gc.querySelector('.grid10').style.display = 'none'; el.className = 'bup';
    el.innerHTML = `<div class="hs">${b.need.map(id => `<img class="s${window.ZLR.GEN[id].s}" src="${ZL.av(id)}" alt="">`).join('')}</div><b class="br">${b.name}</b><p>湊齊羈絆！編在同一隊 ${b.eff}</p>`;
    gc.querySelector('.scene').appendChild(el); const im = el.querySelectorAll('img');
    im.forEach((m, i) => { const d = (i - (n - 1) / 2) || 0; A(m, [{ opacity: 0, transform: `translateX(${d * 420}px) scale(.7)` }, { opacity: 1, transform: `translateX(${d * 40}px) scale(1)`, offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.5,0,.8,1)' }); });
    A(el.querySelector('b'), [{ opacity: 0, transform: 'scale(2.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 300, delay: 560, easing: 'ease-in', fill: 'both' }); A(el.querySelector('p'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 900, fill: 'both' });
    if (fast) finishAll(); else { SFX.whoosh(0.4); await wait(540); SFX.boom(); FX.shake = 14; spark(640, 270, 120, '255,214,140', [5, 18], [0.6, 1.3]); await wait(320); SFX.gong(); rise(640, 460, 40, '255,214,140'); await wait(300); }
    gc.querySelector('.tapnext').style.display = 'block'; await tap(); gc.querySelector('.tapnext').style.display = 'none'; el.remove(); ZL.toast(`到「目標 · 羈絆」領${b.name}的獎勵`);
  }

  async function grid(res) {
    const gc = $('#gacha'), gr = gc.querySelector('.grid10');
    gr.innerHTML = res.map(g => `<div class="fl s${g.star}"><div class="in"><div class="bk2"></div>${ZL.cardHTML(g.id, { lv: ZL.view.gens[g.id] ? window.ZLR.genLv(ZL.view.gens[g.id].exp) : 1, tag: '' })}</div></div>`).join('');
    gr.style.display = 'grid'; gc.classList.add('g10');
    const cards = [...gr.children];
    // 卡背依序落下，稀有的卡背會先發光
    cards.forEach((c, i) => A(c, [{ opacity: 0, transform: 'translateY(-60px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 55 }));
    SFX.whoosh(0.5);
    await wait(10 * 55 + 420);
    cards.forEach((c, i) => { if (res[i].star >= 4) c.classList.add('hot'); });
    SFX.chime(3);
    await wait(500);
    for (let i = 0; i < cards.length; i++) {
      const g = res[i], col = i % 5, row = Math.floor(i / 5), x = 640 + (col - 2) * 206, y = 360 + (row - 0.5) * 276;
      cards[i].classList.add('open'); if (fast) { finishAll(); if (i === cards.length - 1) (res.some(q => q.star === 5) ? SFX.gong : SFX.whoosh)(0.4); continue; }
      if (g.star === 5) { SFX.boom(); setTimeout(() => SFX.gong(), 120); FX.shake = 14; spark(x, y, 90, RC[5], [4, 16], [0.6, 1.3]); rise(x, y + 60, 30, RC[5]); }
      else if (g.star === 4) { SFX.chime(3); spark(x, y, 40, RC[4], [3, 12]); }
      else SFX.tap();
      await wait(g.star === 5 ? 520 : g.star === 4 ? 260 : 150);
    }
    skipBtn.style.display = 'none'; gc.querySelector('.tapnext').style.display = 'block'; const sb = $('#gShare'); if (res.some(q => q.star === 5)) { sb.style.display = 'flex'; sb.onclick = e => { e.stopPropagation(); ZL.Share.open(ZL.Share.pull(res.map(q => q.id))); }; }
    await tap();
    gc.querySelector('.tapnext').style.display = sb.style.display = 'none';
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
    FX.ambient = on ? 0.2 : 0; clearInterval(sparkT); if (!on) return; place(); ui();
    sparkT = setInterval(() => { if (!busy && !document.hidden) FX.spark(clash[0], clash[1], 20, '255,214,140', [2, 9], [0.4, 0.9]); }, 1600);
  } };
})();
