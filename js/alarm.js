/* 敵襲預警：有主公（或諸侯）往你的地出兵時，每一頁都看得到倒數，點一下就去防守。
 * 也負責「仇人」：找出現在最適合反擊的目標。 */
(function () {
  const { $, fmtT, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net;
  const el = document.createElement('button'); el.id = 'alarm'; $('#stage').appendChild(el);
  const edge = document.createElement('div'); edge.id = 'edge'; $('#stage').appendChild(edge);
  let known = null;
  const list = () => { const now = ZL.now(); return Object.values(N.live.m || {}).filter(m => m.v === N.uid && !m.hid && m.ph === 'go' && m.t1 > now).sort((a, b) => a.t1 - b.t1); };
  const where = m => m.raid ? '主城' : R.tileName(R.tile(...m.to));
  function render() {
    const l = list(), m = l[0]; el.classList.toggle('on', !!m); if (!m) return;
    ZL.setHTML(el, `<b>敵襲</b><span>${ZL.esc(m.a)} 往${m.raid ? '你的主城' : ' ' + where(m)}</span><i>${fmtT((m.t1 - ZL.now()) / 1000)}</i>${l.length > 1 ? `<em>還有 ${l.length - 1} 路</em>` : ''}`);
  }
  function check() {
    const l = list(), ids = new Set(l.map(m => m.id));
    if (known) for (const m of l) if (!known.has(m.id)) {
      if (!document.body.classList.contains('battling')) { edge.classList.remove('on'); void edge.offsetWidth; edge.classList.add('on'); SFX.drum(); setTimeout(() => SFX.drum(), 260); FX.shake = 6; if (ZL.page === 'map' && !m.cl) ZL.toast(`${m.a} 的部隊往你的${m.raid ? '主城' : ' ' + where(m) + ' '}過來了，${fmtT((m.t1 - ZL.now()) / 1000)} 後抵達`); }
    }
    known = ids; render();
  }
  /* 集結和國家號令：在地圖頁本來就看得到，在別的頁面就跳一條（開著遊戲不會有手機通知） */
  let calls = null;
  function rally() {
    const v = ZL.view; if (!v) return; const now = ZL.now(), l = R.rallies(N.live, v.fac, now).filter(x => x.u !== N.uid).map(x => ['r' + x.id, `${x.a} 號召攻打${x.nm}，${R.hm(x.t)} 一起到`]), d = R.decree(N.live, v.fac, now); if (d && d.u !== N.uid) l.push(['d' + d.k + d.e, `國家號令：8 小時內去打${d.n}有加成`]);
    if (calls && ZL.page !== 'map' && !document.body.classList.contains('battling')) { const x = l.filter(y => !calls.has(y[0])).pop(); if (x) { SFX.drum(); ZL.toast(x[1]); } } calls = new Set(l.map(x => x[0]));
  }
  el.onclick = () => { const m = list()[0]; if (!m) return; SFX.tap(); ZL.go('map'); setTimeout(() => ZL.Map.defend(...m.to), 60); };
  N.on(w => { if (w === 'live' || w === 'ready') { check(); rally(); } else if (!calls) rally(); });

  /** 對這個人反擊的最佳目標：被搶走的那塊地 → 他的主城 → 前線上他最好的地 */
  function target(uid, k) {
    const v = ZL.view, map = N.map, t = map.t || {}, now = ZL.now(), S = N.season(), fr = R.frontier(v, map), can = x => t[x] && t[x].o === uid && !R.whyNot(v, map, x, now, S);
    if (k && fr.has(k) && can(k) && !t[k].h) return { k, land: 1 };
    const h = R.homeOf(map, uid); if (h && can(h.k)) return { k: h.k, raid: 1 };
    const l = [...fr].filter(x => can(x) && !t[x].h).sort((a, b) => R.tile(...R.unkey(b)).lv - R.tile(...R.unkey(a)).lv)[0]; if (l) return { k: l, land: 1 };
    return { k: null, home: h ? h.k : null, why: h ? R.whyNot(v, map, h.k, now, S) : '他已經不在這張地圖上了' };
  }
  function strike(uid, k) {
    const x = target(uid, k); ZL.go('map');
    setTimeout(() => { if (x.k) { ZL.Map.attack(...R.unkey(x.k)); return; } if (x.home) { ZL.Map.lookAt(...R.unkey(x.home), 1.2); ZL.Map.selectTile(...R.unkey(x.home)); } ZL.toast(x.why || '他的地離你太遠，先往那邊推進'); }, 60);
  }
  ZL.Alarm = { list, render, check, target, strike };
  setInterval(() => { if (!document.hidden && N.ready) render(); }, 1000);
})();
