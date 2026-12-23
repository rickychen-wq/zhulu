/* 行囊：每日補給、商店、背包、使用道具 */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR, N = ZL.Net;
  let tab = 'shop', busy = false, book = null;
  const V = () => ZL.view;
  const icon = id => `assets/item/${id}.webp`;
  const nameOf = id => id === 'token' ? '招募令' : R.ITEMS[id].n;
  const descOf = id => id === 'token' ? '名將招募用，十連必出四星以上' : R.ITEMS[id].d;
  const coinI = '<i class="coin"></i>', brief = id => { const it = R.ITEMS[id]; return id === 'token' ? '招募一次' : it.min ? `縮短 ${it.min} 分鐘` : it.res ? `+${ZL.short(R.itemRes(V(), id))}` : `經驗 +${fmt(it.exp)}`; };      // 商店格子裡只寫重點

  function daily() {
    const v = V(), done = v.daily === R.day(ZL.now());
    const now = new Date(ZL.now() + 8 * 3600e3), left = 24 * 3600 - (now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds());
    const rw = [['token', R.DAILY.tokens], ['coin', R.DAILY.coin]].concat(Object.entries(R.DAILY.items));
    $('#daily').innerHTML = `<div class="hd"><img src="${icon('supply')}" alt=""><b>每日補給</b></div>
      ${done ? '' : `<div class="rw4">${rw.map(([id, n]) => `<div><img src="${icon(id)}" alt=""><em>${id === 'coin' ? fmt(n) : '×' + n}</em></div>`).join('')}</div>`}
      ${(() => { const s = R.salary(N.map, v); return s.n ? `<div class="sal"><b>國家俸祿</b><span>${ZL.FACTIONS[v.fac].full}佔 ${s.n} 座城</span><em>${coinI}+${s.coin}</em><em>${ZL.ri('糧', 'sm')}+${fmt(s.糧)}</em></div>` : ''; })()}
      <button class="btn gold" id="dGet" ${done || busy ? 'disabled' : ''}>${done ? `${ZL.fmtT(left)} 後再領` : '領取'}</button>`;
    const b = $('#dGet'); if (b) b.onclick = claim;
  }
  function purse() {
    const v = V();
    // 銅幣和招募令上面那一排就有，這裡放別的地方看不到的四種
    const PU = [[ZL.tpI, '戰法點', v.tp, '升級戰法用'], [ZL.xtI, '玄鐵', v.xt, '鍛造、強化兵器用'], [ZL.bpI, '圖紙', v.bp, '鍛造神器和升星用。每日任務、攻城、試煉每 5 關、戰功商店都有'], [ZL.mrI, '戰功', v.mr, '打其他主公、守住土地、伏擊、劫掠得到，在「戰功」分頁換東西']];
    $('#purse').innerHTML = `<div class="pu4">${PU.map((x, i) => `<button data-pu="${i}" aria-label="${x[1]}">${x[0]}<b>${ZL.short(x[2] || 0)}</b></button>`).join('')}</div>
      ${(a => a ? `<button class="auin" id="auIn"><img src="${a.img}" alt=""><b>拍賣會</b><span>${a.st === 'live' ? '正在喊價' : a.st === 'over' ? '今晚結束了' : `${a.t} 拍${a.n}`}</span></button>` : '')(ZL.Auction.brief())}<button class="auin bkin" id="bkIn"><img src="assets/item/bookL.webp" alt=""><b>玩法手冊</b><span>每種東西怎麼拿、怎麼用</span></button>`;
    document.querySelectorAll('#purse [data-pu]').forEach(b => { b.onclick = () => { const x = PU[+b.dataset.pu]; SFX.tap(); ZL.toast(`${x[1]} ${fmt(x[2] || 0)}：${x[3]}`); }; });
    const a = $('#auIn'); if (a) a.onclick = () => { SFX.tap(); ZL.Auction.open(); }; $('#bkIn').onclick = () => { SFX.tap(); ZL.Book.open('cur'); };
  }
  function grid() {
    const v = V(), now = ZL.now(), bag = v.bag || {};
    document.querySelectorAll('#shopbox .tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    let html = '';
    if (tab === 'shop') {
      $('#shopbox .tip').textContent = R.isTr(now, 'fair') ? '大集日，全部七折' : '';
      html = R.SHOP.map(it => {
        const left = R.shopLeft(v, now, it.id), can = left > 0 && (v.coin || 0) >= R.price(it, now) && !busy;
        return `<div class="it"><img src="${icon(it.id)}" alt=""><b>${nameOf(it.id)}</b><p>${brief(it.id)}</p><div class="ft"><small>${left ? `剩 ${left}` : ''}</small><button class="btn ${can ? 'gold' : 'ghost'}" data-buy="${it.id}" ${can ? '' : 'disabled'}>${left > 0 ? coinI + fmt(R.price(it, now)) : '已售完'}</button></div></div>`;
      }).join('');
    } else if (tab !== 'bag') {
      $('#shopbox .tip').textContent = ZL.Gear.tips[tab]; const g = $('#shopbox .grid'), lock = tab !== 'gear' && v.bld.palace < R.FORGE_PALACE; g.className = 'grid gx'; if (lock) { ZL.setHTML(g, `<p class="none"><b>主城府 Lv${R.FORGE_PALACE} 開放</b><br>${tab === 'forge' ? '鍛造神器和套裝。神器給專屬的武將裝上，會「人器合一」' : '用戰功換圖紙、玄鐵、錦囊'}</p>`); return; } ZL.setHTML(g, tab === 'gear' ? ZL.Gear.arsenal() : tab === 'forge' ? ZL.Gear.forge() : ZL.Gear.merit()); return;
    } else {
      $('#shopbox .tip').textContent = '';
      const ids = Object.keys(R.ITEMS).filter(id => bag[id]);
      html = ids.length ? ids.map(id => {
        const it = R.ITEMS[id], hint = it.min && !(v.queue || []).length ? '沒有在蓋' : '';
        return `<div class="it"><img src="${icon(id)}" alt=""><span class="ct">×${bag[id]}</span><b>${it.n}</b><p>${brief(id)}</p>
          <div class="ft"><small>${hint}</small><button class="btn gold" data-use="${id}" ${hint || busy ? 'disabled' : ''}>使用</button></div></div>`;
      }).join('') : '<p class="none">背包是空的。打仗、每日補給和商店都能拿到道具。</p>';
    }
    const g = $('#shopbox .grid'); g.className = 'grid'; g._h = ''; g.innerHTML = html; ZL.fades();
  }
  let sig = '';
  const signature = () => { const v = V(); return JSON.stringify([tab, busy, v.bld.palace, v.coin, v.tokens, v.bag, v.shop, v.daily, (v.queue || []).length, tab !== 'shop' && tab !== 'bag' && [v.gear, v.bp, v.xt, v.mr, v.ms, Object.values(v.gens).map(g => g.eq)]]); };
  const all = () => { if (!V()) return; sig = signature(); daily(); purse(); grid(); };

  async function claim() {
    busy = true; all();
    try { const r = await N.call('daily'), py = r.pay || {}; ZL.gain([{ tokens: r.tokens, coin: r.coin, items: r.items }, py.n ? { coin: py.coin, res: { 糧: py.糧 } } : null, r.ti ? { coin: R.TITLE_COIN[r.ti] } : null], { t: '每日補給', s: py.n || r.ti ? [py.n ? `國家有 ${py.n} 座城，俸祿一起發` : '', r.ti ? `${R.TITLES[r.ti]}的俸祿也在裡面` : ''].filter(Boolean).join('，') : '' }); }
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
      FX.spark(...ZL.stagePos($('#shopbox')), 50, '255,214,140', [3, 12]);
    } catch (e) { ZL.toast(e.message || '使用失敗'); }
    busy = false; ZL.apply(); all(); ZL.renderRes(); if (book) pick(book);
  }

  /* ---------- 選武將讀兵書 ---------- */
  function pick(id) {
    book = id; const v = V(), have = (v.bag || {})[id] || 0; if (!have) { closePick(); return; }
    const gs = Object.keys(v.gens).filter(g => R.genLv(v.gens[g].exp) < R.LV_MAX).sort((a, b) => v.squads.some(s => s.g.includes(b)) - v.squads.some(s => s.g.includes(a)) || R.GEN[b].s - R.GEN[a].s || (v.gens[b].exp || 0) - (v.gens[a].exp || 0));
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>誰要讀${R.ITEMS[id].n}？<small>還有 ${have} 本，每本經驗 +${fmt(R.ITEMS[id].exp)}。連點可以連續讀</small></h3><div class="ggrid">${gs.map(g => ZL.cardOf(g)).join('')}</div>`, e => { const c = e.target.closest('.card'); if (c && !busy) use(book, c.dataset.id, 1); });
  }
  function closePick() { if (book) { book = null; ZL.pickClose(); } }

  $('#shopbox').addEventListener('click', e => {
    const t = e.target.closest('.tabs button'); if (t) { SFX.tap(); tab = t.dataset.t; all(); $('#shopbox .grid').scrollTop = 0; return; }
    if (tab !== 'shop' && tab !== 'bag' && ZL.Gear.shopClick(e, all)) return;
    const bb = e.target.closest('[data-buy]'); if (bb && !bb.disabled) { buy(bb.dataset.buy, bb); return; }
    const ub = e.target.closest('[data-use]');
    if (ub && !ub.disabled) { const id = ub.dataset.use; SFX.tap(); if (R.ITEMS[id].exp) pick(id); else use(id); }
  });
  ZL.Shop = {
    open(t) { tab = t; if (ZL.page === 'shop') all(); else ZL.go('shop'); },
    show(on) { if (on) all(); else closePick(); },
    refresh() { if (!V()) return; if (signature() !== sig) all(); else { const v = V(), b = $('#dGet'); if (b && v.daily === R.day(ZL.now())) { const n = new Date(ZL.now() + 8 * 3600e3); b.textContent = ZL.fmtT(86400 - (n.getUTCHours() * 3600 + n.getUTCMinutes() * 60 + n.getUTCSeconds())) + ' 後再領'; } } }
  };
})();
