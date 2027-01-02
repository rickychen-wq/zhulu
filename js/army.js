/* 部隊：五隊、三位武將、陣形、戰法、統御、補兵 */
(function () {
  const { $, fmt, SFX, FX, NUM } = ZL, R = window.ZLR, N = ZL.Net, ROLE = ['主將', '副將', '副將'];
  let cur = 0, pick = null, more = false;
  const V = () => ZL.view, sum = a => a.reduce((x, y) => x + y, 0), where = id => V().squads.findIndex(s => s.g.includes(id));
  function tabs() {
    const v = V(), u = R.squadSlots(v);
    // 還沒開放的隊伍只露出下一隊
    ZL.setHTML($('#sqtabs'), v.squads.slice(0, u + 1).map((s, i) => `<button class="${i === cur ? 'on' : ''}${s.st !== 'home' ? ' out' : ''}" data-i="${i}" ${i >= u ? 'disabled' : ''}><b>第${NUM[i]}隊</b><span>${i >= u ? `校場 Lv${i + 1}` : s.st === 'gar' ? (s.amb ? '埋伏中' : '駐守中') : s.st !== 'home' ? '出征中' : s.g[0] ? R.GEN[s.g[0]].n : '未編成'}</span></button>`).join(''));
  }
  const csI = ZL.csI = n => `<em class="csi" title="統御 ${n}">${n}</em>`;
  /** 一個位置的卡片（部隊頁和試煉共用）：o＝{ role, troops, cap, rm, pick, cls } */
  ZL.slotHTML = (v, id, i, o) => {
    if (!id) return `<button class="slot${o.pick ? ' pickd' : ''}" data-s="${i}"><span class="role${i ? '' : ' ld'}">${ROLE[i]}</span><span class="add"><em>＋</em>${o.pick ? '從下面選' : '放武將'}</span></button>`;
    const G = R.GEN[id], g = v.gens[id], lv = R.genLv(g.exp), pct = o.cap ? o.troops / o.cap * 100 : 100;
    const aw = ZL.awake(id); return `<div class="slot fill s${G.s}${aw ? ' awk' : ''}${o.pick ? ' pickd' : ''}" data-s="${i}" role="button"><img class="im" src="${ZL.face(id, aw)}" alt="${G.n}"><span class="role${i ? '' : ' ld'}">${ROLE[i]}</span>${o.rm ? `<button class="rm" data-rm="${i}" aria-label="移出">×</button>` : ''}
      ${o.cap && g.up ? ZL.upI(g.up) : ''}<span class="bt"><b>${G.n}<small>Lv${lv}</small></b><span class="tcs">${ZL.tacI(R.innate(id), { lv: g.il || 1, a: `data-tip="${R.innate(id)}:${g.il || 1}"` })}${[0, 1].map(k => { const t = (g.t || [])[k], ok = lv >= R.TAC_SLOT_LV[k]; return t && ok ? ZL.tacI(t, { lv: v.tac[t], a: `data-eq="${id},${k}"` }) : ZL.tacI(null, { lock: ok ? '' : 'Lv' + R.TAC_SLOT_LV[k], a: `data-eq="${id},${k}"` }); }).join('')}</span>
      ${o.cap ? `<span class="bar${pct < 50 ? ' low' : ''}"><i style="width:${pct.toFixed(1)}%"></i></span><span class="n"><span>${ZL.tyI(G.tp)}${fmt(o.troops)}</span>${csI(G.cost)}</span>` : `<span class="n"><span>${ZL.tyI(G.tp)}${ZL.TROOPS[G.tp]}</span>${csI(G.cost)}</span>`}</span></div>`;
  };
  function slots() {
    const v = V(), s = v.squads[cur], out = s.st !== 'home';
    ZL.setHTML($('#slots'), s.g.map((id, i) => ZL.slotHTML(v, id, i, { troops: s.tr[i], cap: id ? R.troopCapG(v, id) : 0, rm: !out && pick === i, pick: pick === i })).join(''));
  }
  /** 統御條 */
  ZL.costHTML = (c, mx) => `<div class="cst"><span class="dim">統御</span><span class="c">${Array.from({ length: Math.max(mx, c) }, (_, i) => `<i class="${i < c ? (i < mx ? 'f' : 'o') : ''}"></i>`).join('')}</span><b class="${c > mx ? 'bad' : 'au'}">${c}/${mx}</b></div>`;
  ZL.formBtn = (f, a) => `<button class="fmb" ${a || ''}>${ZL.formI(f)}<b>${f ? R.FORMS[f].n : '沒有陣形'}</b><span>${f ? R.FORMS[f].up : '點這裡選陣形'}</span><em>更換</em></button>`;
  function summary() {
    const v = V(), s = v.squads[cur], ids = s.g.filter(Boolean), u = R.squadUnits(v, cur), tr = sum(s.tr), rc = R.refillCost(v, cur, ZL.now()), out = s.st !== 'home', now = ZL.now(), m = out && s.m ? (N.live.m || {})[s.m] : null;
    let st = '';
    if (s.st === 'gar') { const [c, r] = R.unkey(s.at), t = R.tile(c, r); st = `<div class="stt"><img src="assets/ui/${s.amb ? 'ic-amb' : 'ic-gar'}.webp" alt=""><span>${s.amb ? '埋伏' : '駐守'} ${t.city ? t.city.name : t.terr + ' Lv' + t.lv}${s.arr > now ? `<br>${ZL.fmtT((s.arr - now) / 1000)} 後就位` : ''}</span><button class="btn ghost sm" data-a="look">地圖</button><button class="btn ghost sm" data-a="recall">撤回</button></div>`; }
    else if (out) st = `<div class="stt"><span>${m && m.ph === 'go' && now < m.t1 ? `行軍中 · ${ZL.fmtT((m.t1 - now) / 1000)} 後抵達` : m && m.ph === 'go' ? '交戰中…' : `回城中 · ${ZL.fmtT(((m ? m.t2 : s.back) - now) / 1000)}`}</span></div>`;
    const lack = rc.need && (v.res.糧 < rc.糧 || v.res.木 < rc.木), miss = b => b.need.filter(n => !ids.includes(n)), bd = ZL.BONDS.filter(b => !miss(b).length), nr = bd.length || ids.length < 2 ? null : ZL.BONDS.filter(b => miss(b).length === 1 && v.gens[miss(b)[0]])[0];      // 啟動的羈絆；一個都沒有的話提示差一個人的那組
    // 補兵：先用兵營裡的兵，不夠的才花糧和木
    const free = rc.own >= rc.need, one = (k, x) => `${ZL.ri(k, 'sm')}<i class="${v.res[k] < x ? 'no' : ''}" style="font-style:normal">${ZL.short(x)}</i> `;
    const rfl = rc.need ? `<b>補兵 ${fmt(rc.need)}</b><span>${rc.own ? `<u>兵營有 ${fmt(v.brk)}${free ? '，不用花錢' : ''}</u>` : ''}${free ? '' : one('糧', rc.糧) + one('木', rc.木)}</span>` : ids.length ? `<b class="good">兵力已滿</b>${v.brk ? `<span>兵營還有 ${fmt(v.brk)}</span>` : ''}` : v.brk ? `<b>兵營有 ${fmt(v.brk)}</b><span>放武將上去就會補</span>` : '<span class="dim">先放武將，再補兵</span>';
    ZL.setHTML($('#sqsum'), `<div class="scv">${ZL.formBtn(s.fm, `data-a="form" ${out ? 'disabled' : ''}`)}${ZL.costHTML(R.costOf(s.g), R.costMax(v))}
      <button class="k4" data-a="more" aria-label="詳細數字"><span><small>戰力${v.starve ? '（斷糧）' : ''}</small><b class="${v.starve ? 'bad' : 'au'}">${fmt(R.power(u, v.starve))}</b></span><span><small>兵力</small><b>${fmt(tr)}</b></span>${more ? `<span><small>軍糧／時</small><b>-${fmt(tr * R.UPKEEP)}</b></span><span><small>走一格</small><b>${ids.length ? ZL.fmtT(R.marchSecPerHex(v, cur) / N.speed()) : '—'}</b></span>` : ''}</button>
      ${R.nx && R.nx('trade') && v.bld.palace >= R.EC.tpal ? `<div class="kit"><small>出征自動帶</small>${['jc', 'mk', 'hy'].map(k => `<button data-kit="${k}" class="${s.kt && s.kt[k] ? 'on' : ''}"><img src="assets/good/${k}.webp" alt=""><em>${R.whN(v, k)}</em><span class="kn">${R.GOOD[k].n}</span></button>`).join('')}</div>` : ''}${st}${bd.length || nr ? `<div class="bonds">${bd.map(b => `<span class="on">${b.name} ${b.eff}</span>`).join('')}${nr ? `<small>再加${R.GEN[miss(nr)[0]].n}：${nr.name} ${nr.eff}</small>` : ''}</div>` : ''}</div>
      <div class="rfl"><div>${rfl}</div><button class="btn gold sm" data-a="refill" ${!rc.need || out || lack ? 'disabled' : ''}>補滿</button></div>`);
  }
  function pool() {
    const v = V(), own = Object.keys(v.gens).sort((a, b) => R.GEN[b].s - R.GEN[a].s || (v.gens[b].exp || 0) - (v.gens[a].exp || 0)), out = v.squads[cur].st !== 'home';
    ZL.setHTML($('#poolRow'), own.map(id => { const w = where(id); return ZL.cardOf(id, { cls: w >= 0 ? 'used' : '', tag: w === cur ? '隊中' : w >= 0 ? `第${NUM[w]}隊` : '' }); }).join(''));
    ZL.setHTML($('#poolHint'), out ? '這一隊在外面，回城後才能調整' : pick === null ? (!Object.keys(v.gens).length ? '還沒有武將，先到「招募」抽幾位' : v.squads[cur].g.includes(null) ? '點一個位置，再點武將' : '') : `選一位武將放進「${ROLE[pick]}」`);
  }
  let sig = '';
  const signature = () => { const v = V(); return JSON.stringify([cur, pick, more, v.squads, v.starve, v.brk, Math.floor(v.res.糧 / 300), Math.floor(v.res.木 / 300), v.gens, v.tac, v.bld.barracks, v.bld.drill, v.bld.palace, R.nx && R.nx('trade') ? v.wh && ['jc', 'mk', 'hy'].map(k => R.whN(v, k)) : 0]); };
  const all = () => { if (!V()) return; sig = signature(); tabs(); slots(); summary(); pool(); };
  function save(g, i, fm) {
    const s = V().squads[cur], ok = l => ZL.BONDS.filter(b => b.need.every(n => l.includes(n))), old = ok(s.g).length;
    N.call('setSquad', { i: cur, g, fm }).then(o => {
      ZL.apply(); all(); if (o && o.back > (o.got || 0) && !ZL.Guide.active()) ZL.toast(`${fmt(o.back)} 兵回到兵營，放誰上去都會補回來`); const nb = ok(V().squads[cur].g);
      if (i != null) { const el = document.querySelector(`#slots [data-s="${i}"]`); if (el) FX.spark(...ZL.stagePos(el), 36, '255,214,140', [3, 10]); if (!V().squads[cur].tr[i] && !ZL.Guide.active()) ZL.toast(`${R.GEN[g[i]].n} 還沒有兵，記得補兵`); }
      if (nb.length > old) { ZL.toast(`羈絆啟動：${nb[nb.length - 1].name}（${nb[nb.length - 1].eff}）`); SFX.gong(); FX.shake = 6; }
    }).catch(e => { ZL.toast(e.message || '調整失敗'); ZL.apply(); all(); });
  }
  const act = (op, a, f) => N.call(op, a).then(r => { ZL.apply(); f(r); all(); ZL.renderRes(); }).catch(e => ZL.toast(e.message || '操作失敗'));
  $('#sqtabs').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; cur = +b.dataset.i; pick = null; SFX.tap(); all(); };
  $('#slots').onclick = e => {
    const s = V().squads[cur], eq = e.target.closest('[data-eq]');
    if (eq) { const [id, k] = eq.dataset.eq.split(','); SFX.tap(); if (s.st !== 'home') ZL.toast('部隊在外面，回城後才能換戰法'); else ZL.pickTac(id, +k, all); return; }
    if (s.st !== 'home') { ZL.toast('部隊在外面，回城後才能調整'); return; }
    const rm = e.target.closest('[data-rm]'); if (rm) { const g = s.g.slice(); g[+rm.dataset.rm] = null; pick = +rm.dataset.rm; SFX.tap(); save(g); return; }
    const el = e.target.closest('.slot'); if (!el) return; const i = +el.dataset.s; pick = pick === i ? null : i; SFX.tap(); all();
  };
  $('#poolRow').onclick = e => {
    const c = e.target.closest('.card'); if (!c) return; const s = V().squads[cur], id = c.dataset.id, w = where(id);
    if (s.st !== 'home') { ZL.toast('部隊在外面，回城後才能調整'); return; }
    if (w >= 0 && w !== cur) { ZL.toast(`${R.GEN[id].n} 已經在第${NUM[w]}隊`); return; }
    const g = s.g.slice();
    if (w === cur) { const j = g.indexOf(id); if (pick === null || pick === j) { ZL.Gen.open(id, 'tac'); return; } [g[j], g[pick]] = [g[pick], g[j]]; pick = null; SFX.chime(2); save(g); return; }
    const i = pick !== null ? pick : g.indexOf(null); if (i < 0) { ZL.toast('這一隊滿了，先點一個位置再換人'); return; }
    g[i] = id; pick = null; SFX.chime(2); save(g, i);
  };
  $('#sqsum').onclick = e => {
    const kt = e.target.closest('[data-kit]'); if (kt) { SFX.tap(); act('kit', { i: cur, g: kt.dataset.kit }, () => {}); return; }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const A = b.dataset.a, s = V().squads[cur];
    if (A === 'more') { more = !more; SFX.tap(); all(); }
    else if (A === 'form') { SFX.tap(); ZL.pickForm(s.fm, f => save(s.g, null, f)); }
    else if (A === 'refill') act('refill', { i: cur }, r => { SFX.drum(); ZL.toast(`補兵 ${fmt(r.need)} 完成`); const [x, y] = ZL.stagePos($('#slots')); FX.rise(x, y + 60, 50, '160,255,200', 180); });
    else if (A === 'recall') act('recall', { i: cur }, r => { SFX.whoosh(0.4); ZL.toast(`第${NUM[cur]}隊撤回，${ZL.fmtT((r.back - ZL.now()) / 1000)} 後回到主城`); });
    else if (A === 'look') { SFX.tap(); const [c, r] = R.unkey(s.at); ZL.go('map'); ZL.Map.lookAt(c, r); setTimeout(() => ZL.Map.selectTile(c, r), 200); }
  };
  ZL.Army = { show(on) { if (on) all(); else pick = null; }, refresh() { if (!V()) return; if (signature() !== sig) all(); else if (V().squads[cur].st !== 'home') summary(); }, open(i) { cur = i; ZL.go('army'); } };
})();
