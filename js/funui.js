/* 搞事活動的畫面：天降寶箱（掉下來、搶、打開）和限時雙倍資源的倒數。盲盒拍賣直接用拍賣會的畫面 */
(function () {
  const { $, esc, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, now = () => ZL.now();
  const calm = () => !!ZL.view && !document.body.classList.contains('battling') && !(ZL.Guide && ZL.Guide.active()) && !$('#burst') && !$('#fall') && !$('#gift') && $('#gacha').style.display !== 'block' && !$('#rotate.on');
  let el = null, cid = '', busy = false, told = '';
  const shut = {};      // 按叉叉收掉的那一批
  const st = () => R.chestOf(N.meta, now(), N.uid);

  function drop(x) {
    cid = x.c.id; el = document.createElement('div'); el.id = 'chf'; el.innerHTML = `<i class="beam"></i><div class="hd"><h3 class="br">天降寶箱</h3><p></p></div><button class="bx" aria-label="搶寶箱"><i class="ray"></i><img src="assets/item/chest.webp" alt=""></button><button class="x" aria-label="收起來">×</button>`; $('#stage').appendChild(el); SFX.whoosh(.6);
    el.querySelector('.x').onclick = () => { SFX.tap(); shut[cid] = 1; gone(); }; el.querySelector('.bx').onclick = grab; draw(x);
  }
  function gone() { if (!el) return; const e = el; el = null; e.style.pointerEvents = 'none'; e.classList.add('out'); setTimeout(() => e.remove(), 260); }
  function draw(x) {
    const p = el.querySelector('p'), s = Math.ceil((x.c.t - now()) / 1000), soon = x.st === 'soon', t = soon ? `還有 ${s} 秒落地，全服一起搶` : `剩 ${x.left} 個，點下去就是你的`;
    if (p.textContent !== t) { p.textContent = t; if (soon && s <= 5) SFX.tick(); } if (!soon && !el.classList.contains('dn')) { el.classList.add('dn'); SFX.boom(); setTimeout(() => SFX.gong(), 120); FX.shake = 14; const [a, b] = ZL.mid(); ZL.pop(a, b + 20, 90, '255,205,105', { k: 1 }); }
  }
  async function grab() {
    if (busy || !el) return; const x = st(); if (!x) return; if (x.st === 'soon') { SFX.bad(); ZL.toast('還沒落地，等一下'); return; } busy = true; el.classList.add('hit'); SFX.clang();
    try { const r = await N.call('chest', { id: cid }); told = cid; gone(); ZL.apply(); ZL.renderRes(); ZL.gain([r.r], { t: '搶到寶箱了', s: `你是第 ${r.no} 個搶到的` }); }
    catch (e) { SFX.bad(); ZL.toast(e.message || '沒搶到，再點一次'); if (el) el.classList.remove('hit'); if (/搶走|消失|搶到一個|管理員/.test(e.message || '')) { shut[cid] = 1; gone(); } } busy = false;
  }
  /** 搶完了：說一聲是誰拿走的（這一批自己沒看到就不說） */
  function over(x) { if (told === x.c.id) return; told = x.c.id; if (x.w.length) ZL.toast(`寶箱沒了，被 ${x.w.map(y => y.a).join('、')} 搶走`); }

  const tab = document.createElement('div'); tab.id = 'dbt'; tab.style.display = 'none'; $('#stage').appendChild(tab);
  function tick() {
    if (document.hidden || !ZL.view) return; const w = R.dblAt(now()), x = st(), mm = w ? Math.max(0, Math.ceil((w.e - now()) / 1000)) : 0;
    tab.style.display = w ? '' : 'none'; if (w) ZL.setHTML(tab, `資源 <b>×2</b> ${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, '0')}`); $('#top').classList.toggle('dbl', !!w);
    if (el && (!x || x.c.id !== cid || x.st === 'over' || x.mine)) { if (!busy) { if (x && x.c.id === cid && !x.mine) over(x); gone(); } return; }
    if (el) { if (!calm()) gone(); else draw(x); return; }
    if (x && x.st !== 'over' && !x.mine && !shut[x.c.id] && !N.gmOn() && calm()) drop(x);
  }
  N.on(w => { if (w === 'meta' || w === 'ready') setTimeout(tick, 0); }); setInterval(tick, 500);
})();
