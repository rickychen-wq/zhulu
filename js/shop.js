/* 行囊：每日補給、商店、背包、使用道具 */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR, N = ZL.Net;
  let tab = 'shop', busy = false, book = null;
  const V = () => ZL.view;
  const icon = id => `assets/item/${id}.webp`;
  const nameOf = id => id === 'token' ? '招募令' : R.ITEMS[id].n;
  const descOf = id => id === 'token' ? '名將招募用，十連必出四星以上' : R.ITEMS[id].d;
  const coinI = '<i class="coin">銅</i>';

  function daily() {
    const v = V(), done = v.daily === R.day(Date.now());
    const now = new Date(Date.now() + 8 * 3600e3), left = 24 * 3600 - (now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds());
    const rw = [['token', R.DAILY.tokens], ['coin', R.DAILY.coin]].concat(Object.entries(R.DAILY.items));
    $('#daily').innerHTML = `<div class="hd"><b>每日補給</b><span>${done ? `${ZL.fmtT(left)} 後可再領` : '每天 00:00 重置'}</span></div>
      <div class="rw">${rw.map(([id, n]) => `<div>${id === 'coin' ? '<span class="cbig">銅</span>' : `<img src="${icon(id)}" alt="">`}<em>${id === 'coin' ? fmt(n) : '×' + n}</em></div>`).join('')}</div>
      <button class="btn gold" id="dGet" ${done || busy ? 'disabled' : ''}>${done ? '今天已領取' : '領取'}</button>`;
    const b = $('#dGet'); if (b) b.onclick = claim;
  }
  function purse() {
    const v = V();
    $('#purse').innerHTML = `<div><span>銅幣</span><b>${coinI}${fmt(v.coin || 0)}</b></div><div><span>招募令</span><b><img src="${icon('token')}" alt="">${fmt(v.tokens)}</b></div>
      <p>打贏野地、佔領城池會得到銅幣和道具。城池掉落更好的兵法書。</p>`;
  }
  function grid() {
    const v = V(), now = Date.now(), bag = v.bag || {};
    document.querySelectorAll('#shopbox .tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    let html = '';
    if (tab === 'shop') {
      $('#shopbox .tip').textContent = '每項商品每天限購，00:00 重置';
      html = R.SHOP.map(it => {
        const left = R.shopLeft(v, now, it.id), can = left > 0 && (v.coin || 0) >= it.price && !busy;
        return `<div class="it"><img src="${icon(it.id)}" alt=""><b>${nameOf(it.id)}</b><p>${descOf(it.id)}</p>
          <div class="ft"><span class="pr ${(v.coin || 0) < it.price ? 'no' : ''}">${coinI}${fmt(it.price)}</span><small>今日剩 ${left}</small></div>
          <button class="btn ${can ? 'gold' : 'ghost'}" data-buy="${it.id}" ${can ? '' : 'disabled'}>${left > 0 ? '購買' : '已售完'}</button></div>`;
      }).join('');
    } else {
      $('#shopbox .tip').textContent = '點「使用」立即生效，兵書要選一位武將';
      const ids = Object.keys(R.ITEMS).filter(id => bag[id]);
      html = ids.length ? ids.map(id => {
        const it = R.ITEMS[id], hint = it.min && !(v.queue || []).length ? '先在主城升級建築' : '';
        return `<div class="it"><img src="${icon(id)}" alt=""><span class="ct">×${bag[id]}</span><b>${it.n}</b><p>${it.d}</p>
          <div class="ft"><small>${hint}</small></div>
          <button class="btn gold" data-use="${id}" ${hint || busy ? 'disabled' : ''}>使用</button></div>`;
      }).join('') : '<p class="none">背包是空的。打仗、每日補給和商店都能拿到道具。</p>';
    }
    const g = $('#shopbox .grid'); g.innerHTML = html;
  }
  let sig = '';
  const signature = () => { const v = V(); return JSON.stringify([tab, busy, v.coin, v.tokens, v.bag, v.shop, v.daily, (v.queue || []).length]); };
  const all = () => { if (!V()) return; sig = signature(); daily(); purse(); grid(); };

  async function claim() {
    busy = true; all();
    try { await N.call('daily'); SFX.chime(5); ZL.toast('補給到手！'); const [x, y] = ZL.stagePos($('#daily')); FX.spark(x, y, 80, '255,214,140', [4, 14]); FX.rise(x, y + 40, 40, '255,214,140'); }
    catch (e) { ZL.toast(e.message || '領取失敗'); }
    busy = false; ZL.apply(); all(); ZL.renderRes();
  }
  async function buy(id, el) {
    busy = true; all();
    try { await N.call('buy', { id, n: 1 }); SFX.chime(2); ZL.toast(`購買 ${nameOf(id)} ×1`); if (el) { const [x, y] = ZL.stagePos(el); FX.spark(x, y, 30, '255,214,140', [3, 10]); } }
    catch (e) { ZL.toast(e.message || '購買失敗'); }
    busy = false; ZL.apply(); all(); ZL.renderRes();
  }
  async function use(id, g, n) {
    busy = true; all();
    try {
      const r = await N.call('useItem', { id, g, n: n || 1 });
      const it = R.ITEMS[id];
      if (it.min) { SFX.whoosh(0.4); ZL.toast(`${R.BLD[r.id].name} 加速了 ${it.min * (n || 1)} 分鐘`); }
      else if (it.res) { SFX.chime(3); ZL.toast(`${it.res} +${fmt(r.v)}`); }
      else if (it.exp) { const gn = ZL.GENERALS.find(x => x.id === r.g).name; r.to > r.from ? (SFX.gong(), ZL.toast(`${gn} 升到 Lv${r.to}！`)) : (SFX.chime(2), ZL.toast(`${gn} 經驗 +${fmt(it.exp * (n || 1))}`)); }
      FX.spark(900, 360, 50, '255,214,140', [3, 12]);
    } catch (e) { ZL.toast(e.message || '使用失敗'); }
    busy = false; ZL.apply(); all(); ZL.renderRes(); if (book) pick(book);
  }

  /* ---------- 選武將吃兵書 ---------- */
  function pick(id) {
    book = id; const v = V(), have = (v.bag || {})[id] || 0;
    if (!have) { closePick(); return; }
    const gs = ZL.GENERALS.filter(g => v.gens[g.id]).sort((a, b) => b.star - a.star || b.lv - a.lv);
    $('#gpick .box').innerHTML = `<button class="x" aria-label="關閉">×</button><h3>使用${R.ITEMS[id].n}<small>持有 ×${have}　每本經驗 +${fmt(R.ITEMS[id].exp)}</small></h3>
      <div class="gl">${gs.map(g => {
        const exp = v.gens[g.id].exp || 0, lv = R.genLv(exp), a = R.expFor(lv), b = R.expFor(lv + 1), pct = lv >= 50 ? 100 : (exp - a) / (b - a) * 100;
        return `<div class="gr s${g.star}"><img src="assets/card/${g.img}.webp" alt=""><div><b>${g.name}<small>Lv${lv}</small></b><div class="bar"><i style="width:${pct.toFixed(1)}%"></i></div><span>${lv >= 50 ? '已滿級' : `${fmt(exp - a)} / ${fmt(b - a)}`}</span></div>
          <button class="btn gold" data-g="${g.id}" data-n="1" ${busy || lv >= 50 ? 'disabled' : ''}>×1</button><button class="btn ghost" data-g="${g.id}" data-n="${Math.min(5, have)}" ${busy || lv >= 50 || have < 2 ? 'disabled' : ''}>×${Math.min(5, have)}</button></div>`;
      }).join('')}</div>`;
    $('#gpick').classList.add('on');
  }
  function closePick() { book = null; $('#gpick').classList.remove('on'); }
  $('#gpick').addEventListener('click', e => {
    if (e.target.closest('.x') || e.target.classList.contains('bk')) { SFX.tap(); closePick(); return; }
    const b = e.target.closest('[data-g]'); if (b && !b.disabled) use(book, b.dataset.g, +b.dataset.n);
  });

  $('#shopbox').addEventListener('click', e => {
    const t = e.target.closest('.tabs button'); if (t) { SFX.tap(); tab = t.dataset.t; all(); return; }
    const bb = e.target.closest('[data-buy]'); if (bb && !bb.disabled) { buy(bb.dataset.buy, bb); return; }
    const ub = e.target.closest('[data-use]');
    if (ub && !ub.disabled) { const id = ub.dataset.use; SFX.tap(); if (R.ITEMS[id].exp) pick(id); else use(id); }
  });
  ZL.Shop = {
    show(on) { if (on) all(); else closePick(); },
    refresh() { if (!$('#pg-shop').classList.contains('on') || !V()) return; if (signature() !== sig) all(); else { const v = V(), sp = $('#daily .hd span'); if (sp && v.daily === R.day(Date.now())) { const n = new Date(Date.now() + 8 * 3600e3); sp.textContent = ZL.fmtT(86400 - (n.getUTCHours() * 3600 + n.getUTCMinutes() * 60 + n.getUTCSeconds())) + ' 後可再領'; } } }
  };
})();
