/* 管理員模式的畫面：只有管理員自己的帳號看得到上面那顆按鈕（能不能開由伺服器決定）。規則見 gm.js */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => N.p;
  const TABS = [['item', '道具和資源'], ['gen', '武將'], ['bld', '建築和進度']], IT = [['coin', 'item/coin', '銅幣', 99999999, 1000], ['tokens', 'item/token', '招募令', 99999, 10], ['twd', 'item/twd', '新台幣', 999999, 100], ['tp', 'item/tp', '戰法點', 999999, 100], ['bp', 'item/bp', '神兵圖紙', 99999, 10], ['xt', 'item/xt', '玄鐵', 99999, 10], ['mr', 'item/mr', '戰功', 999999, 100]], RI = { 糧: 'item/grain', 木: 'item/wood', 鐵: 'item/iron', 石: 'item/stone' };
  let el = null, tab = 'item', E = {}, gid = 'guanyu', busy = false;
  const btn = document.createElement('button'); btn.id = 'gmBtn'; btn.style.display = 'none'; $('#me').insertAdjacentElement('afterend', btn); btn.onclick = () => { SFX.tap(); open(); };
  const isOn = () => !!(el && el.isConnected);
  function cur(k) { const p = V(), [a, b, c] = k.split('.'), g = a === 'gens' ? p.gens[b] || {} : null; return a === 'res' ? Math.floor(p.res[b] || 0) : a === 'bag' ? (p.bag || {})[b] || 0 : a === 'bld' ? p.bld[b] || 0 : a === 'trial' ? R.trialTop(p) : g ? (c === 'lv' ? R.genLv(g.exp) : c === 'up' ? g.up || 0 : g.il || 1) : Math.round(p[a] || 0); }
  const val = k => (k in E ? E[k] : cur(k)), step = (k, min, max, s) => `<div class="gmst${k in E ? ' ch' : ''}" data-k="${k}" data-min="${min}" data-max="${max}" data-s="${s}"><button data-d="-1" aria-label="減少">−</button><input type="text" inputmode="numeric" value="${val(k)}"><button data-d="1" aria-label="增加">＋</button></div>`;
  const line = (k, img, n, min, max, s) => `<div class="gml"><img src="assets/${img}.webp" alt=""><b>${n}</b>${step(k, min, max, s)}</div>`;
  const BODY = {
    item: () => IT.map(([k, i, n, m, s]) => line(k, i, n, 0, m, s)).concat(R.RES.map(k => line('res.' + k, RI[k], k, 0, 99999999, 100000)), Object.keys(R.ITEMS).map(id => line('bag.' + id, 'item/' + id, R.ITEMS[id].n, 0, 9999, 10))).join(''),
    gen: () => { const g = R.GEN[gid], k = x => `gens.${gid}.${x}`; return `<div class="gme"><img src="${ZL.av(gid, ZL.awake(gid))}" alt=""><b>${g.n}</b><label>等級${step(k('lv'), 1, R.LV_MAX, 1)}</label><label>${R.isSix({ up: val(k('up')) }) ? '六星' + (val(k('up')) > R.S6 ? ' +' + (val(k('up')) - R.S6) : '') : '突破'}${step(k('up'), 0, R.upTop(gid), 1)}</label><label>自帶戰法${step(k('il'), 1, R.TAC_MAX, 1)}</label></div><div class="gmg">${Object.keys(R.GEN).filter(id => V().gens[id]).sort((a, b) => R.GEN[b].s - R.GEN[a].s).map(id => `<button data-g="${id}" class="${id === gid ? 'on' : ''}${['lv', 'up', 'il'].some(x => `gens.${id}.${x}` in E) ? ' ch' : ''}"><img loading="lazy" src="${ZL.av(id, ZL.awake(id))}" alt=""><span>${R.GEN[id].n}</span><small>Lv${val(`gens.${id}.lv`)}</small></button>`).join('')}</div>`; },
    bld: () => Object.keys(R.BLD).map(id => line('bld.' + id, 'bld/' + id, R.BLD[id].name, id === 'palace' || id === 'drill' ? 1 : 0, id === 'palace' ? R.PAL_MAX : R.BLD[id].max || 20, 1)).concat(line('trial.top', 'item/trophy', '試煉打到第幾關', 0, R.TRIALS.length, 1)).join('')
  };
  function draw(keep) {
    if (!isOn() || !V()) return; const on = N.gmOn(), n = Object.keys(E).length, bd = el.querySelector('.gmb'), y = keep && bd ? bd.scrollTop : 0;
    el.className = on ? 'on' : ''; el.innerHTML = `<div class="gmh"><h2>管理員模式</h2>${on ? `<div class="czt">${TABS.map(([k, t]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div>` : '<span class="fl"></span>'}<button class="x" aria-label="關閉">×</button></div>
      ${on ? `<div class="gmb ${tab}">${BODY[tab]()}</div><div class="gmf"><button class="btn red" data-a="off">關掉，變回原本</button><button class="btn ghost" data-a="max">全部拉滿</button><span>${n ? `改了 ${n} 項` : '現在玩的是分身，原本的帳號沒有動'}</span><button class="btn gold" data-a="set" ${n && !busy ? '' : 'disabled'}>套用</button></div>`
      : `<div class="gmo"><h3>一鍵滿級</h3><p>武將全部到齊，50 級、滿階、四件滿裝。建築、戰法、道具也全滿，數據可以自己改。</p><p>關掉就變回原本的樣子，開著的時候做的事都不算數。</p><p class="dim">開著的時候不能出征、搶地、拍賣、打排行，這些會影響到同學。</p><button class="btn gold" data-a="on">${busy ? '準備中…' : '打開'}</button></div>`}`;
    if (y) el.querySelector('.gmb').scrollTop = y;
  }
  function open() { if (!V()) return; if (el) el.remove(); el = document.createElement('div'); el.id = 'gm'; $('#stage').appendChild(el); E = {}; draw(); el.addEventListener('click', click); el.addEventListener('change', e => { const s = e.target.closest('.gmst'); if (s) put(s, +e.target.value.replace(/[^\d]/g, '') || 0); }); el.addEventListener('focusin', e => { if (e.target.matches('.gst input')) e.target.select(); }); }
  function close() { if (!el || busy) return; const e = el; el = null; e.style.pointerEvents = 'none'; e.classList.add('out'); setTimeout(() => e.remove(), 200); }
  function put(s, v) { const d = s.dataset, k = d.k; v = Math.max(+d.min, Math.min(+d.max, Math.round(v))); if (v === cur(k)) delete E[k]; else E[k] = v; draw(true); }
  const SAY = { on: '管理員模式打開了，全部滿級', off: '關掉了，帳號變回原本的樣子', max: '全部拉滿了', set: '改好了' };
  async function go(k) {
    if (busy) return; busy = true; draw(true);
    try { await N.gm(k, k === 'set' ? E : undefined); E = {}; busy = false; ZL.apply(); ZL.tick(); refresh(); mark(); if (k === 'on' || k === 'max') { SFX.gong(); FX.shake = 10; ZL.pop(...ZL.mid(), 120, '255,205,105', { k: 1 }); } else SFX.chime(4); ZL.toast(SAY[k]); if (k === 'off') close(); else draw(k === 'set'); }
    catch (e) { busy = false; SFX.bad(); ZL.toast(e.message || '沒有成功，再按一次'); draw(true); }
  }
  /** 現在這一頁整個重畫 */
  function refresh() { const p = { map: ZL.Map, city: ZL.City, army: ZL.Army, gen: ZL.Gen, trial: ZL.Trial, shop: ZL.Shop, store: ZL.Shop, rec: ZL.Rec }[ZL.page]; if (p) { p.show(false); p.show(true); } }
  function click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.classList.contains('x')) { SFX.tap(); close(); return; } if (busy) return;
    if (b.dataset.t) { SFX.tap(); tab = b.dataset.t; draw(); return; } if (b.dataset.g) { SFX.tap(); gid = b.dataset.g; draw(true); return; }
    if (b.dataset.d) { const s = b.closest('.gmst'); SFX.tick(); put(s, val(s.dataset.k) + b.dataset.d * s.dataset.s); return; } if (b.dataset.a) { SFX.tap(); go(b.dataset.a); }
  }
  let was = null;
  function mark() { const on = N.gmOn(), can = N.gmCan(); btn.style.display = can || on ? '' : 'none'; btn.classList.toggle('on', on); const t = on ? '管理員模式中' : '管理員'; if (btn.textContent !== t) btn.textContent = t; document.body.classList.toggle('gming', on); if (was !== null && was !== on && !busy) { ZL.apply(); refresh(); if (isOn()) draw(); } was = on; }
  N.on(w => { if (w === 'p' || w === 'gm' || w === 'ready') setTimeout(mark, 0); });
  ZL.Gm = { open, close };
})();
