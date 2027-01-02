/* 行囊（背包、兵器庫、鍛造）和商店（每日補給、銅幣商店、戰功商店） */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR, N = ZL.Net;
  let tab = 'bag', stab = 'shop', busy = false, book = null;
  const V = () => ZL.view;
  const icon = id => `assets/item/${id}.webp`;
  const nameOf = id => id === 'token' ? '招募令' : R.ITEMS[id].n;
  const descOf = id => id === 'token' ? '名將招募用，十連必出四星以上' : R.ITEMS[id].d;
  const coinI = '<i class="coin"></i>', brief = id => { const it = R.ITEMS[id]; if (it && it.mat) return ''; return id === 'token' ? '招募一次' : it.min ? `縮短 ${it.min} 分鐘` : it.res ? `+${ZL.short(R.itemRes(V(), id))}` : `經驗 +${fmt(it.exp)}`; };

  function daily() {
    const v = V(), done = v.daily === R.day(ZL.now());
    const now = new Date(ZL.now() + 8 * 3600e3), left = 24 * 3600 - (now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds());
    const rw = [['token', R.DAILY.tokens], ['coin', R.DAILY.coin]].concat(Object.entries(R.DAILY.items)), s = R.salary(N.map, v);
    $('#daily').innerHTML = `<div class="hd"><b>每日補給</b>${s.n ? `<span>俸祿 ${coinI}${s.coin}　${ZL.ri('糧', 'sm')}${ZL.short(s.糧)}</span>` : ''}</div>
      <div class="dl"><div class="rw4${done ? ' got' : ''}">${rw.map(([id, n]) => `<div><img src="${icon(id)}" alt=""><em>${n}</em></div>`).join('')}</div><button class="btn gold" id="dGet" ${done || busy ? 'disabled' : ''}>${done ? `${ZL.fmtT(left)} 後再領` : '領取'}</button></div>`;
    const b = $('#dGet'); if (b) b.onclick = claim;
  }
  /** 掌櫃說話：平常招呼客人，點架上的東西就介紹那一樣 */
  let said = '';
  function say(t, x) { said = t || ''; const v = V(), fair = R.isTr(ZL.now(), 'fair'); ZL.setHTML($('#say'), `<p>${said ? `<b>${said}</b>${x}` : stab === 'merit' ? `拿戰功來換，我這裡不收錢。你有 <b>${fmt(v.mr || 0)}</b> 戰功。` : fair ? '<b>今天大集，全部七折！</b>客官慢慢看。' : '客官慢慢看，都是今天剛到的貨。'}</p>`); }
  /** 行囊左下角：四種養成用的東西和手冊 */
  function purse() {
    const v = V(), PU = [[ZL.tpI, '戰法點', v.tp, '升級戰法用。打野地、試煉、每日任務、演武場都有'], [ZL.xtI, '玄鐵', v.xt, '鍛造、強化兵器用。試煉、六級以上的野地、攻城、分解兵器都有'], [ZL.bpI, '圖紙', v.bp, '鍛造神器和升星用。每日任務、攻城、試煉每 5 關、戰功兌換都有'], [ZL.mrI, '戰功', v.mr, '打其他主公、守住土地、伏擊、劫掠得到，在商店的「戰功兌換」換東西']];
    $('#purse').innerHTML = `<div class="pu4">${PU.map((x, i) => `<button data-pu="${i}" aria-label="${x[1]}">${x[0]}<b>${ZL.short(x[2] || 0)}</b></button>`).join('')}</div>`;
    document.querySelectorAll('#purse [data-pu]').forEach(b => { b.onclick = () => { const x = PU[+b.dataset.pu]; SFX.tap(); ZL.toast(`${x[1]} ${fmt(x[2] || 0)}：${x[3]}`); }; });
  }
  /** 行囊左邊的卷軸：選到的那一樣東西 */
  let sel = null;
  const bagIds = () => { const b = V().bag || {}; return Object.keys(R.ITEMS).filter(id => b[id]); };
  function scroll() {
    const v = V(), ids = bagIds(), el = $('#bagd'); if (!ids.includes(sel)) sel = ids[0] || null;
    if (tab !== 'bag' || !sel) { ZL.setHTML(el, `<div class="hb"><img src="assets/item/bookL.webp" alt=""><h3>玩法手冊</h3><p>${tab === 'bag' ? '背包是空的。打仗、每日補給和商店都能拿到道具。' : tab === 'gear' ? '打野地、試煉、攻城會掉兵器。點一把可以強化、升星、換人穿。' : '收集圖紙和玄鐵，就能打造神器和套裝。'}</p><button class="btn seal" data-a="book">翻手冊</button></div>`); return; }
    const it = R.ITEMS[sel], n = v.bag[sel], no = it.min && !(v.queue || []).length ? '現在沒有在蓋' : '', b = brief(sel);
    ZL.setHTML(el, `<div class="hb"><img src="${icon(sel)}" alt=""><h3>${it.n}<small>×${n}</small></h3>${b ? `<u>${b}</u>` : ''}<p>${it.d}</p>${it.mat ? (sel[0] === 'x' ? '<button class="btn seal" data-a="trial">去試煉</button>' : sel === 'msoul' ? '<button class="btn seal" data-a="trial">去試煉</button>' : '') : `<button class="btn seal" data-use="${sel}" ${no || busy ? 'disabled' : ''}>${no || '使用'}</button>`}</div>`);
  }
  /** 商店右上角：拍賣會、儲值商城的入口 */
  function mkt() {
    const a = ZL.Auction.brief(); ZL.setHTML($('#mkt'), `${a ? `<button data-m="au"${a.st === 'live' ? ' class="lv"' : ''}>拍賣會<small>${a.st === 'live' ? '喊價中' : a.st === 'over' ? '今晚結束' : a.t}</small></button>` : ''}<button data-m="cz">儲值商城</button>`);
  }
  $('#mkt').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; SFX.tap(); if (b.dataset.m === 'au') ZL.Auction.open(); else ZL.Cash.open(); };
  $('#bagd').onclick = e => { const a = (e.target.closest('[data-a]') || {}).dataset, u = e.target.closest('[data-use]'); if (a) { SFX.tap(); if (a.a === 'book') ZL.Book.open('cur'); else ZL.go('trial'); } else if (u && !u.disabled) { const id = u.dataset.use; SFX.tap(); if (R.ITEMS[id].exp) pick(id); else use(id); } };
  /* 行囊＝#shopbox（背包、兵器庫、鍛造），商店＝#storebox（雜貨、戰功兌換） */
  const STORE = ['shop', 'merit'], onStore = () => ZL.page === 'store', T = () => (onStore() ? stab : tab), BX = () => $(onStore() ? '#storebox' : '#shopbox');
  /** 架上的東西。o＝{ id, img, n 名字, d 一句話, left 還剩幾個, price, cur 錢的圖, ok 買得起, buy 按鈕帶的資料 } */
  const good = o => `<div class="good${o.left ? '' : ' out'}"><button class="on" data-tell="${o.id}" aria-label="${o.n}"><img src="${o.img}" alt=""></button>${o.left ? `<i class="lf">剩 ${o.left}</i>` : ''}<button class="tag" ${o.buy} ${o.ok ? '' : 'disabled'}><b>${o.n}</b><span>${o.left ? `${o.cur}${fmt(o.price)}` : '賣完了'}</span></button></div>`;
  const GI = { bp: 'bp', xt: 'xt', tok: 'token', plot: 'pouch', tp: 'tp', book: 'bookL', box: 'chest' };
  const goods = () => {
    const v = V(), now = ZL.now();
    if (stab === 'merit') return R.MSHOP.map(it => { const l = R.mshopLeft(v, now, it.id); return { id: it.id, img: icon(GI[it.id] || it.id), n: it.n, d: it.box ? '隨機開出一把史詩兵器' : '今天的份，明天會補', left: l, price: it.price, cur: ZL.mrI, ok: l > 0 && (v.mr || 0) >= it.price && !busy, buy: `data-mb="${it.id}"` }; });
    return R.SHOP.map(it => { const l = R.shopLeft(v, now, it.id), p = R.price(it, now); return { id: it.id, img: icon(it.id), n: nameOf(it.id), d: R.ITEMS[it.id] && R.ITEMS[it.id].res ? `你現在買會拿到 ${brief(it.id).slice(1)} ${R.ITEMS[it.id].res}` : descOf(it.id), left: l, price: p, cur: coinI, ok: l > 0 && (v.coin || 0) >= p && !busy, buy: `data-buy="${it.id}"` }; });
  };
  function shelves(g) {
    const L = goods(), k = Math.ceil(L.length / 2); g.className = 'grid shv'; ZL.setHTML(g, [L.slice(0, k), L.slice(k)].map(r => `<div class="shelf">${r.map(good).join('')}</div>`).join(''));
  }
  function grid() {
    const v = V(), bag = v.bag || {}, t = T(), bx = BX(), g = bx.querySelector('.grid'), tip = bx.querySelector('.tip');
    bx.querySelectorAll('.tabs button[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    if (onStore()) {
      tip.textContent = ''; if (t === 'merit' && v.bld.palace < R.FORGE_PALACE) { g.className = 'grid'; ZL.setHTML(g, `<p class="none"><b>主城府 Lv${R.FORGE_PALACE} 開放</b><br>用戰功換圖紙、玄鐵、錦囊</p>`); return; }
      shelves(g); return;
    }
    if (t !== 'bag') { tip.textContent = ZL.Gear.tips[t]; g.className = 'grid gx'; if (t !== 'gear' && v.bld.palace < R.FORGE_PALACE) { ZL.setHTML(g, `<p class="none"><b>主城府 Lv${R.FORGE_PALACE} 開放</b><br>鍛造神器和套裝。神器給專屬的武將裝上，會「人器合一」</p>`); return; } ZL.setHTML(g, t === 'gear' ? ZL.Gear.arsenal() : ZL.Gear.forge()); return; }
    tip.textContent = ''; const ids = bagIds(), c = document.querySelector('#stage.slim') ? 6 : 7, n = Math.ceil(Math.max(ids.length, c * (g.clientHeight > 380 ? 5 : 4)) / c) * c; g.className = 'grid box';
    ZL.setHTML(g, Array.from({ length: n }, (_, i) => { const id = ids[i]; return id ? `<button class="cell${id === sel ? ' on' : ''}" data-sel="${id}" aria-label="${R.ITEMS[id].n}"><img src="${icon(id)}" alt=""><em>${bag[id]}</em><span>${R.ITEMS[id].n}</span></button>` : '<div class="cell"></div>'; }).join('')); ZL.fades();
  }
  let sig = '';
  const signature = () => { const v = V(); return JSON.stringify([ZL.page, tab, stab, v.twd, busy, v.bld.palace, v.coin, v.tokens, v.bag, v.shop, v.daily, (v.queue || []).length, T() !== 'shop' && T() !== 'bag' && [v.gear, v.bp, v.xt, v.mr, v.ms, Object.values(v.gens).map(g => g.eq)]]); };
  const all = () => { if (!V()) return; sig = signature(); if (onStore()) { daily(); mkt(); say(); } else { scroll(); purse(); } grid(); };

  async function claim() {
    busy = true; all();
    try { const r = await N.call('daily'), py = r.pay || {}; ZL.gain([{ tokens: r.tokens, coin: r.coin, items: r.items }, py.n ? { coin: py.coin, res: { 糧: py.糧 } } : null, r.ti ? { coin: R.TITLE_COIN[r.ti] } : null], { t: '每日補給', s: py.n || r.ti ? [py.n ? `國家有 ${py.n} 座城，俸祿一起發` : '', r.ti ? `${R.TITLES[r.ti]}的俸祿也在裡面` : ''].filter(Boolean).join('，') : '' }); }
    catch (e) { ZL.toast(e.message || '領取失敗'); }
    busy = false; ZL.apply(); all(); ZL.renderRes();
  }
  async function buy(id, el) {
    busy = true; all();
    try { await N.call('buy', { id, n: 1 }); SFX.chime(2); ZL.toast(`買到${nameOf(id)} ×1，放進行囊了`); if (el) { const [x, y] = ZL.stagePos(el); FX.spark(x, y, 30, '255,214,140', [3, 10]); } }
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
      FX.spark(...ZL.stagePos(BX()), 50, '255,214,140', [3, 12]);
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

  for (const box of ['#shopbox', '#storebox']) $(box).addEventListener('click', e => {
    const t = e.target.closest('.tabs button'); if (t) { SFX.tap(); if (onStore()) stab = t.dataset.t; else tab = t.dataset.t; all(); BX().querySelector('.grid').scrollTop = 0; return; }
    if (T() !== 'shop' && T() !== 'bag' && ZL.Gear.shopClick(e, all)) return;
    const bb = e.target.closest('[data-buy]'); if (bb && !bb.disabled) { buy(bb.dataset.buy, bb); return; }
    const c = e.target.closest('[data-sel]'); if (c) { SFX.tap(); if (sel !== c.dataset.sel) { sel = c.dataset.sel; scroll(); grid(); } return; }
    const q = e.target.closest('[data-tell]'); if (q) { const o = goods().find(x => x.id === q.dataset.tell); SFX.tap(); if (o) say(o.n, `：${o.d}${o.left ? '' : '。今天賣完了，明天再來'}`); }
  });
  ZL.Shop = {
    open(t) { const p = STORE.includes(t) ? 'store' : 'shop'; if (p === 'store') stab = t; else tab = t; if (ZL.page === p) all(); else ZL.go(p); },
    show(on) { if (on) all(); else closePick(); },
    refresh() { if (!V()) return; if (signature() !== sig) all(); else { if (!onStore()) return; mkt(); const v = V(), b = $('#dGet'); if (b && v.daily === R.day(ZL.now())) { const n = new Date(ZL.now() + 8 * 3600e3); b.textContent = ZL.fmtT(86400 - (n.getUTCHours() * 3600 + n.getUTCMinutes() * 60 + n.getUTCSeconds())) + ' 後再領'; } } }
  };
})();
