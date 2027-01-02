/* 主城：一座看得到的城。點建築，鏡頭拉近、右邊滑出升級面板；按升級馬上生效（先在手機算好，伺服器再確認） */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR, N = ZL.Net, B = ZL.BUILDINGS, byId = id => B.find(b => b.id === id), V = () => ZL.view;
  /* 場景座標 1280×720：[中心 x, 底部 y, 寬]。地面圖四周多留了邊（-320～1860 × -90～810） */
  const POS = { lumber: [228, 262, 172], strat: [470, 352, 168], palace: [685, 376, 268], store: [900, 352, 172], mine: [1142, 262, 180], barracks: [278, 452, 174], drill: [492, 526, 174], spy: [878, 526, 168], relay: [1092, 452, 174], farm: [206, 662, 188], wall: [685, 664, 262], quarry: [1164, 662, 188] };
  let cur = null, last = 'palace', nt = null, cv = [0, 0, 1];
  const hm = s => s >= 3600 ? `${Math.floor(s / 3600)} 小時 ${Math.round(s % 3600 / 60)} 分` : s >= 60 ? `${Math.floor(s / 60)} 分 ${Math.round(s % 60)} 秒` : `${Math.max(1, Math.round(s))} 秒`;
  const lack = (v, c) => Object.keys(c).filter(k => v.res[k] < c[k]);
  /** 建築的圖：有畫好的高階版就換（Lv7、Lv14 各換一次樣子） */
  const tier = lv => lv >= 14 ? 3 : lv >= 7 ? 2 : 1, pic = (id, lv) => { for (let t = tier(lv); t > 1; t--) if (ZL.art('bld', id + '-' + t)) return `assets/bld/${id}-${t}.webp`; return `assets/bld/${id}.webp`; };
  const HAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.500 4.500 20 10l-2.500 2.500L12 7zM13 8 4.500 16.500a1.800 1.800 0 0 0 0 2.500l.5.500a1.800 1.800 0 0 0 2.500 0L16 11"/></svg>';

  function scene() {
    const v = V(), full = v.queue.length >= R.QUEUE, wx = R.wxAt(ZL.now()), night = wx.night, S = $('#cscene'); nt = night + wx.id;
    if (!S.children.length) S.innerHTML = '<img class="gr" alt=""><div class="un"></div><div class="bl"></div><div class="lf"></div>'; { const u = `assets/city/ground-${['wei', 'shu', 'wu'].includes(v.fac) ? v.fac : 'shu'}${night ? '-n' : ''}.webp`; if (S.children[0].getAttribute('src') !== u) S.children[0].src = u; }
    // 能升級的等級圈是綠的；箭頭只給最該升的那一棟（主城府優先，再來是等級最低的）
    const cans = full ? [] : B.map(b => b.id).filter(id => !v.queue.some(z => z.id === id) && v.bld[id] < R.bldMax(v, id) && !lack(v, R.bldCost(id, v.bld[id])).length), best = cans.includes('palace') ? 'palace' : cans.slice().sort((a, b) => v.bld[a] - v.bld[b])[0];
    ZL.setHTML(S.children[2], B.map(b => {
      const [x, y, w] = POS[b.id], lv = v.bld[b.id], q = v.queue.find(z => z.id === b.id), can = cans.includes(b.id), k = w * (0.93 + 0.1 * Math.min(1, lv / 14));
      return `<button class="cyb${b.id === cur ? ' sel' : ''}${lv ? '' : ' lock'}${q ? ' up' : ''}" data-id="${b.id}" style="left:${x}px;top:${y}px;width:${k.toFixed(0)}px;z-index:${y}" aria-label="${b.name}"><img src="${pic(b.id, lv)}" alt=""></button>
        <span class="cyt${b.id === cur ? ' sel' : ''}${can ? ' can' : ''}${lv ? '' : ' lock'}${(v.of || {})[b.id] ? ' of' : ''}" style="left:${x}px;top:${y - 9}px;z-index:${y + 1}">${(v.of || {})[b.id] ? `<img src="${ZL.av(v.of[b.id])}" alt="">` : ''}<b>${b.name}</b><em>${lv ? lv : '未建'}</em>${b.id === best ? '<u>↑</u>' : ''}</span>${q ? `<span class="wk" style="left:${x}px;top:${y - w * 0.62}px;z-index:${y + 2}">${HAM}<b data-t="${b.id}"></b><i><u data-pg="${b.id}"></u></i></span>` : ''}`;
    }).join('')); S.className = (night ? 'nt ' : '') + 'w-' + wx.id + ' n-' + v.fac; if (ZL.CityLife) ZL.CityLife.sync(S.children[1], S.children[3]);
  }
  /** 鏡頭：平常看整座城；選了建築就拉近，讓它留在面板左邊 */
  function cam() {
    const S = ZL.V, el = $('#cscene'), L = S.sl + 66, T = S.st + 46, W = S.VW - L - S.sr, H = S.VH - T - Math.min(S.sb, 16) - 4, fit = Math.min(W / 1130, H / 574), P = cur && POS[cur], s = P ? fit * 1.24 : fit, aw = P ? W - 312 : W, cx = P ? P[0] : 685, cy = P ? P[1] - P[2] * 0.34 : 388;
    let x = L + aw / 2 - cx * s, y = T + H / 2 - cy * s; x = Math.min(320 * s, Math.max(S.VW - 1860 * s, x)); y = Math.min(90 * s, Math.max(S.VH - 810 * s, y)); el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(4)})`; cv = [x, y, s]; $('#queue').style.gap = P ? '7px' : (300 * s).toFixed(0) + 'px'; $('#queue').classList.toggle('l', !!P);
  }
  function queue() {
    const v = V(); ZL.setHTML($('#queue'), [0, 1].map(i => { const q = v.queue[i]; return q ? `<button class="q on" data-id="${q.id}">${HAM}<span>${byId(q.id).name} → Lv${q.to}</span><b data-q="${i}"></b><i data-qb="${i}"></i></button>` : `<div class="q idle"${i && !v.queue[0] ? ' style="visibility:hidden"' : ''}>${HAM}<span>${v.queue[0] ? '一位工匠閒著' : '兩位工匠閒著'}</span></div>`; }).join('')); tick();
  }
  function detail() {
    const el = $('#bdet'); el.classList.toggle('on', !!cur); if (!cur) return;
    const v = V(), b = byId(cur), lv = v.bld[b.id], c = R.bldCost(b.id, lv), q = v.queue.find(x => x.id === b.id), max = R.bldMax(v, b.id), no = lack(v, c), sf = b.id === 'store' ? 0 : R.storeFor(v, c), big = !q && lv < max && sf > v.bld.store;
    const warn = q ? '升級中' : lv >= max ? (b.id === 'palace' || max === (R.BLD[b.id].max || 0) ? '已達最高等級' : `先把主城府升到 Lv${lv + 1}`) : v.queue.length >= R.QUEUE ? '兩位工匠都在忙' : no.length ? `${no.join('、')}不足` : '';
    ZL.setHTML(el, `<button class="x" aria-label="關閉">×</button><div class="hd"><img src="${pic(b.id, lv)}" alt=""><div><h2>${b.name}</h2><span>${lv ? 'Lv' + lv : '尚未建造'} · 上限 Lv${max}</span></div>${ofBtn(v, b.id, lv)}</div><p>${b.desc}</p>${(x => x && x.on() && lv ? `<button class="btn bxt${x.todo && x.todo() ? ' dot' : ''}" data-a="bx">${x.n}</button>` : '')((ZL.BX || {})[b.id])}
      <dl class="ef"><dt>現在</dt><dd>${b.eff(lv)}</dd>${lv < (b.id === 'palace' ? R.PAL_MAX : R.BLD[b.id].max || 20) ? `<dt>升級後</dt><dd class="nx">${b.eff(lv + 1)}</dd>` : ''}${R.ofc(v, b.id) ? `<dt>內政官</dt><dd class="nx">${R.OF[b.id].t(Math.round(R.ofc(v, b.id) * 100))}</dd>` : ''}</dl>
      <div class="cost">${Object.entries(c).map(([k, x]) => `<div class="${v.res[k] < x ? 'no' : ''}">${ZL.ri(k)}${fmt(x)}</div>`).join('')}</div><div class="tm"><span>需要 ${hm(R.bldSec(b.id, lv, v, ZL.now()) / N.speed())}</span>${q && (v.bag || {}).spd15 ? `<button class="btn ghost sm" data-a="spd"><img class="rimg" src="assets/item/spd15.webp" alt="">加速 15 分 ×${v.bag.spd15}</button>` : ''}</div>
      ${big ? `<p class="bigw">材料比倉庫的上限還多，要先把倉庫升到 Lv${sf}</p><button class="btn gold" data-a="store">去升倉庫</button>` : `<button class="btn gold" data-a="up" ${warn ? 'disabled' : ''}>${warn || (lv ? '升級到 Lv' + (lv + 1) : '建造')}</button>`}`);
  }
  /** 內政官：右上角的頭像，點了可以換人 */
  const ofBtn = (v, id, lv) => { const g = (v.of || {})[id], ok = v.bld.palace >= R.OF_PALACE && lv; return `<button class="ofb${g ? ' has' : ''}" data-a="of" aria-label="內政官" ${ok ? '' : 'disabled'}><i>${g ? `<img src="${ZL.av(g)}" alt="">` : '＋'}</i><small>${g ? R.GEN[g].n : ok ? '內政官' : `府 Lv${R.OF_PALACE}`}</small></button>`; };
  const ORDER = ['farm', 'lumber', 'mine', 'quarry', 'palace', 'store', 'barracks', 'relay', 'strat', 'drill', 'wall', 'spy'];
  function pickOf() {
    const v = V(), b = cur, now = (v.of || {})[b], busy = id => v.squads.findIndex(s => s.g.includes(id)), at = id => Object.keys(v.of || {}).find(k => v.of[k] === id);
    const l = Object.keys(v.gens).sort((x, y) => (busy(x) >= 0) - (busy(y) >= 0) || R.polOf(v, y) - R.polOf(v, x));
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>${byId(b).name}的內政官<small>政治越高越好；編在部隊裡的人不能管內政</small></h3><div class="ofg">${l.map(id => { const q = busy(id), k = at(id), p = R.polOf(v, id); return `<button data-g="${id}" class="${id === now ? 'on' : ''}" ${q >= 0 ? 'disabled' : ''}><img src="${ZL.av(id)}" alt=""><span><b>${R.GEN[id].n}</b><small>政治 <em>${p}</em>${q >= 0 ? ` · 第${ZL.NUM[q]}隊` : k ? ` · 在${byId(k).name}` : ''}</small><small class="nx">${R.OF[b].t(Math.round(R.OF[b].k * p))}</small></span></button>`; }).join('')}</div><div class="row" style="margin-top:9px"><button class="btn ghost" data-x="auto">十二棟全部自動安排</button>${now ? '<button class="btn ghost" data-x="off">調回來</button>' : ''}</div>`, e => {
      const g = e.target.closest('[data-g]'), x = e.target.closest('[data-x]'); if (!g && !x) return; if (g && g.disabled) return;
      if (x && x.dataset.x === 'auto') { const free = l.filter(id => busy(id) < 0), T = ORDER.filter(k => v.bld[k] > 0); T.forEach((k, i) => { if (free[i]) N.call('officer', { b: k, g: free[i] }).catch(() => {}); }); SFX.gong(); ZL.toast(`${Math.min(free.length, T.length)} 位武將走馬上任`); ZL.pickClose(); ZL.apply(); all(); ZL.renderRes(); return; }
      N.call('officer', { b, g: g ? g.dataset.g : null }).then(r => { SFX.chime(3); ZL.pickClose(); ZL.apply(); all(); ZL.renderRes(); if (r.g) ZL.toast(`${R.GEN[r.g].n} 上任：${R.OF[b].t(r.x)}`); }).catch(er => ZL.toast(er.message));
    });
  }
  const elOf = id => $(`.cyb[data-id="${id}"]`);
  $('#bdet').onclick = e => {
    if (e.target.closest('.x')) { SFX.tap(); pick(null); return; }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    if (b.dataset.a === 'of') { SFX.tap(); pickOf(); return; } if (b.dataset.a === 'bx') { SFX.tap(); ZL.BX[cur].open(); return; } if (b.dataset.a === 'store') { SFX.tap(); pick('store'); return; }
    if (b.dataset.a === 'spd') { const i = V().queue.findIndex(q => q.id === cur); if (i > 0) { ZL.toast('加速令只對第一位工匠有效'); return; } N.call('useItem', { id: 'spd15', n: 1 }).then(() => { SFX.whoosh(0.4); ZL.apply(); all(); }).catch(er => ZL.toast(er.message)); return; }
    N.call('build', { id: cur }).then(() => { SFX.drum(); const el = elOf(cur); if (el) { const [x, y] = ZL.stagePos(el); FX.spark(x, y + 20, 46, '255,214,140', [2, 9]); FX.rise(x, y + 40, 16, '214,186,140', 60); } FX.shake = 4; ZL.apply(); all(); ZL.renderRes(); }).catch(er => ZL.toast(er.message || '升級失敗'));
  };
  /** 選一棟建築（null＝回到全景） */
  function pick(id) { cur = id; if (id) last = id; scene(); detail(); cam(); }
  $('#cview').addEventListener('click', e => { const b = e.target.closest('.cyb'); if (b) { SFX.tap(); pick(b.dataset.id === cur ? null : b.dataset.id); } else if (cur) { SFX.tap(); pick(null); } });
  $('#queue').onclick = e => { const b = e.target.closest('[data-id]'); if (b) { SFX.tap(); pick(b.dataset.id); } };
  let lvs = null, gmw = false;
  /** 完工特效：在任何頁面都會提示 */
  function celebrate() {
    const v = V(), now = Object.assign({}, v.bld); if (N.gmOn() !== gmw) { gmw = N.gmOn(); lvs = null; } // 開關管理員模式不是升級，不要跳完工
    if (lvs) for (const id in now) if (now[id] > lvs[id]) { if (!document.body.classList.contains('guiding')) ZL.toast(`${byId(id).name} 升級到 Lv${now[id]}！`); SFX.chime(4); const el = elOf(id); if (el && ZL.page === 'city') { const [x, y] = ZL.stagePos(el); FX.spark(x, y, 90, '255,224,150', [4, 15], [0.6, 1.3]); FX.rise(x, y + 40, 40, '255,214,140', 70); FX.shake = 6; el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 700); } }
    lvs = now;
  }
  function tick() {
    const now = ZL.now(); if (nt !== null && ZL.page === 'city') { const w = R.wxAt(now); if (w.night + w.id !== nt) scene(); }
    V().queue.forEach((q, i) => { const p = Math.min(1, (now - q.start) / (q.end - q.start)) * 100 + '%', left = ZL.fmtT((q.end - now) / 1000), t = $(`[data-q="${i}"]`), b = $(`[data-qb="${i}"]`), g = $(`[data-pg="${q.id}"]`), s = $(`[data-t="${q.id}"]`); if (t) t.textContent = left; if (s) s.textContent = left; if (b) b.style.width = p; if (g) g.style.width = p; });
  }
  const all = () => { if (V()) { scene(); queue(); detail(); cam(); } };
  ZL.onResize(() => { if (V() && ZL.page === 'city') cam(); });
  ZL.City = { show(on) { if (on) all(); else if (cur) { cur = null; detail(); } }, refresh: all, watch: celebrate, open(id) { cur = id; ZL.go('city'); all(); }, cur: () => cur, off: () => pick(null),
    /** 鏡頭停下來之後，這棟建築在畫面上的位置（鏡頭還在移動時也準） */
    rect(id) { const e = elOf(id), P = POS[id]; return e && e.offsetWidth ? [cv[0] + (P[0] - e.offsetWidth / 2) * cv[2], cv[1] + (P[1] - e.offsetHeight) * cv[2], e.offsetWidth * cv[2], e.offsetHeight * cv[2]] : null; } };
  N.on(w => { if (w === 'p' || w === 'ready') setTimeout(() => V() && celebrate(), 0); });
  setInterval(() => { if (V() && !document.hidden) { celebrate(); if (ZL.page === 'city') tick(); } }, 1000);
})();
