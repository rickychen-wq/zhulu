/* 部隊編成：五隊、每隊三位武將、兵力、補兵、軍糧 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, G = ZL.GENERALS;
  const byId = id => G.find(g => g.id === id);
  const NUM = ['一', '二', '三', '四', '五'], ROLE = ['主將', '副將', '副將'];
  let cur = 0, pick = null, busy = false;
  const V = () => ZL.view;
  const where = id => V().squads.findIndex(sq => sq.g.includes(id));
  const sum = a => a.reduce((x, y) => x + y, 0);

  function tabs() {
    const v = V(), u = R.squadSlots(v);
    $('#sqtabs').innerHTML = v.squads.map((sq, i) => {
      const lead = sq.g[0] ? byId(sq.g[0]).name : null;
      const st = i >= u ? `校場 Lv${i + 1} 解鎖` : sq.st === 'gar' ? (sq.amb ? '埋伏中' : '駐守中') : sq.st !== 'home' ? '出征中' : lead ? `主將 ${lead}` : '尚未編成';
      return `<button class="glass${i === cur ? ' on' : ''}${sq.st !== 'home' ? ' out' : ''}" data-i="${i}" ${i >= u ? 'disabled' : ''}><b>第${NUM[i]}隊</b><span>${st}</span></button>`;
    }).join('');
  }
  function slots() {
    const v = V(), sq = v.squads[cur], cap = R.troopCap(v), out = sq.st !== 'home';
    $('#slots').innerHTML = sq.g.map((id, i) => {
      if (!id) return `<button class="slot${pick === i ? ' pick' : ''}" data-s="${i}" ${out ? 'disabled' : ''}><span class="role">${ROLE[i]}</span><span class="add"><em>＋</em>點這裡，再點下方武將</span></button>`;
      const g = byId(id), tr = sq.tr[i], pct = tr / cap * 100;
      return `<button class="slot fill s${g.star}${pick === i ? ' pick' : ''}" data-s="${i}">
        <img src="assets/card/${g.img}.webp" alt="${g.name}"><span class="role">${ROLE[i]}</span>
        ${out ? '' : `<span class="rm" data-rm="${i}" role="button" aria-label="移出">×</span>`}
        <span class="bt"><b>${g.name}</b><span>${ZL.FACTIONS[g.fac].full} · ${ZL.TROOPS[g.troop]} · Lv${g.lv}</span>
        <span class="bar${pct < 50 ? ' low' : ''}"><i style="width:${pct.toFixed(1)}%"></i></span><span>兵力 ${fmt(tr)} / ${fmt(cap)}</span></span></button>`;
    }).join('');
  }
  function summary() {
    const v = V(), sq = v.squads[cur], ids = sq.g.filter(Boolean), units = R.squadUnits(v, cur);
    const power = R.power(units, v.starve), tr = sum(sq.tr), up = tr * R.UPKEEP;
    const tc = {}; ids.forEach(id => { const t = ZL.TROOPS[byId(id).troop]; tc[t] = (tc[t] || 0) + 1; });
    const rc = R.refillCost(v, cur), out = sq.st !== 'home';
    const m = out && sq.m ? (N.live.m || {})[sq.m] : null;
    let status = '';
    if (sq.st === 'gar') {
      const now = Date.now(), [c, r] = R.unkey(sq.at), t = R.tile(c, r), nm = t.city ? t.city.name : `${t.terr} Lv${t.lv}`;
      status = `<div class="out gar ${sq.amb ? 'amb' : ''}"><img src="assets/ui/${sq.amb ? 'ic-amb' : 'ic-gar'}.webp" alt=""><span>${sq.amb ? '埋伏中' : '駐守中'} · ${nm}（${c}, ${r}）${sq.arr > now ? ` · ${ZL.fmtT((sq.arr - now) / 1000)} 後就位` : ''}</span><button class="btn ghost sm" id="aRecall" ${busy ? 'disabled' : ''}>撤回</button><button class="btn ghost sm" id="aLook">地圖</button></div>`;
    } else if (out) {
      const now = Date.now(), go = m && m.ph === 'go' && now < m.t1;
      status = `<div class="out">${m ? (go ? `行軍中 · ${ZL.fmtT((m.t1 - now) / 1000)} 後抵達` : m.ph === 'go' ? '交戰中…' : `回城中 · ${ZL.fmtT((m.t2 - now) / 1000)}`) : sq.back > Date.now() ? `回城中 · ${ZL.fmtT((sq.back - Date.now()) / 1000)}` : '出征中'}</div>`;
    }
    const lack = rc.need && (v.res.糧 < rc.糧 || v.res.木 < rc.木);
    $('#sqsum').innerHTML = `<h3>第${NUM[cur]}隊</h3>
      <dl><dt>總兵力</dt><dd><img class="rimg sm" src="assets/ui/ic-troops.webp" alt="">${fmt(tr)}</dd><dt>戰力</dt><dd style="color:${v.starve ? '#ff9b8a' : 'var(--gold2)'}">${fmt(power)}${v.starve ? ' （斷糧 -30%）' : ''}</dd>
      <dt>兵種</dt><dd>${Object.entries(tc).map(([k, x]) => `${k} ×${x}`).join('　') || '—'}</dd>
      <dt>軍糧</dt><dd>${ZL.ri('糧', 'sm')}-${fmt(up)}／時</dd>
      <dt>行軍速度</dt><dd>${ids.length ? `每格 ${ZL.fmtT(R.marchSecPerHex(v, cur) / N.speed())}` : '—'}</dd></dl>
      ${status}
      <div class="refill${rc.need ? '' : ' full'}">
        <div><b>${rc.need ? `補兵 ${fmt(rc.need)}` : '兵力已滿'}</b>${rc.need ? `<span>${ZL.ri('糧', 'sm')}<em class="${v.res.糧 < rc.糧 ? 'no' : ''}">${fmt(rc.糧)}</em>${ZL.ri('木', 'sm')}<em class="${v.res.木 < rc.木 ? 'no' : ''}">${fmt(rc.木)}</em></span>` : '<span>打仗會折損兵力，回城後在這裡補滿</span>'}</div>
        <button class="btn gold" id="aRefill" ${!rc.need || out || lack || busy ? 'disabled' : ''}>補滿</button>
      </div>
      <div class="bonds">${ZL.BONDS.filter(b => b.need.some(n => ids.includes(n))).map(b => `<span class="${b.need.every(n => ids.includes(n)) ? 'on' : ''}">${b.name} · ${b.eff}</span>`).join('')}</div>`;
    const rb = $('#aRefill'); if (rb) rb.onclick = refill;
    const rc2 = $('#aRecall'); if (rc2) rc2.onclick = recall;
    const lk = $('#aLook'); if (lk) lk.onclick = () => { SFX.tap(); const [c, r] = R.unkey(V().squads[cur].at); ZL.go('map'); ZL.Map.lookAt(c, r); setTimeout(() => ZL.Map.selectTile(c, r), 350); };
  }
  function pool() {
    const own = G.filter(g => g.own).sort((a, b) => b.star - a.star || b.lv - a.lv);
    $('#poolRow').innerHTML = own.map(g => {
      const w = where(g.id), tag = w === cur ? '隊中' : w >= 0 ? `第${NUM[w]}隊` : '';
      return ZL.cardHTML(g, tag ? ' used' : '').replace('</button>', tag ? `<span class="tag">${tag}</span></button>` : '</button>');
    }).join('');
    const out = V().squads[cur].st !== 'home';
    $('#poolHint').textContent = out ? (V().squads[cur].st === 'gar' ? '這一隊在外駐守，撤回後才能換人' : '這一隊出征中，回城後才能換人') : pick === null ? '點上面的位置，再點武將放進去' : `選一位武將放進「${ROLE[pick]}」`;
  }
  let sig = '';
  const all = () => { if (!V()) return; sig = signature(); tabs(); slots(); summary(); pool(); };
  const signature = () => { const v = V(); return JSON.stringify([cur, pick, busy, v.squads, v.starve, Math.floor(v.res.糧 / 500), Math.floor(v.res.木 / 500), Object.keys(v.gens).length, v.bld.barracks, v.bld.drill]); };

  async function save(g, i) {
    const before = ZL.BONDS.filter(b => b.need.every(n => V().squads[cur].g.includes(n))).length;
    busy = true;
    try { await N.call('setSquad', { i: cur, g }); }
    catch (e) { ZL.toast(e.message || '調整失敗'); busy = false; ZL.apply(); all(); return false; }
    busy = false; ZL.apply(); all();
    if (i != null) { const el = document.querySelector(`.slot[data-s="${i}"]`); if (el) { const [x, y] = ZL.stagePos(el); FX.spark(x, y, 40, '255,214,140', [3, 10]); } }
    const nb = ZL.BONDS.filter(b => b.need.every(n => V().squads[cur].g.includes(n)));
    if (nb.length > before) { const b = nb[nb.length - 1]; ZL.toast(`緣分啟動：${b.name}（${b.eff}）`); SFX.gong(); FX.shake = 6; }
    return true;
  }
  async function recall() {
    busy = true; all();
    try { const r = await N.call('recall', { i: cur }); SFX.whoosh(0.4); ZL.toast(`第${NUM[cur]}隊撤回，${ZL.fmtT((r.back - Date.now()) / 1000)} 後回到主城`); }
    catch (e) { ZL.toast(e.message || '撤回失敗'); }
    busy = false; ZL.apply(); all();
  }
  async function refill() {
    busy = true; all();
    try { const r = await N.call('refill', { i: cur }); SFX.drum(); ZL.toast(`補兵 ${fmt(r.need)} 完成`); const el = $('#slots'); const [x, y] = ZL.stagePos(el); FX.rise(x, y + 80, 50, '160,255,200'); }
    catch (e) { ZL.toast(e.message || '補兵失敗'); }
    busy = false; ZL.apply(); all(); ZL.renderRes();
  }

  $('#sqtabs').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; cur = +b.dataset.i; pick = null; SFX.tap(); all(); };
  $('#slots').onclick = e => {
    if (busy) return;
    const sq = V().squads[cur];
    if (sq.st !== 'home') { ZL.toast('部隊出征中，回城後才能調整'); return; }
    const rm = e.target.closest('[data-rm]');
    if (rm) { const g = sq.g.slice(); g[+rm.dataset.rm] = null; pick = +rm.dataset.rm; SFX.tap(); save(g); return; }
    const s = e.target.closest('.slot'); if (!s) return;
    const i = +s.dataset.s; pick = pick === i ? null : i; SFX.tap(); all();
  };
  $('#poolRow').onclick = e => {
    if (busy) return;
    const c = e.target.closest('.card'); if (!c) return;
    const sq = V().squads[cur];
    if (sq.st !== 'home') { ZL.toast('部隊出征中，回城後才能調整'); return; }
    const id = c.dataset.id, w = where(id);
    if (w >= 0 && w !== cur) { ZL.toast(`${byId(id).name} 已經在第${NUM[w]}隊`); return; }
    if (w === cur) { ZL.toast(`${byId(id).name} 已經在這一隊`); return; }
    const i = pick !== null ? pick : sq.g.indexOf(null);
    if (i < 0) { ZL.toast('這一隊滿了，先點一個位置再換人'); return; }
    const g = sq.g.slice(); g[i] = id; pick = null; SFX.chime(2);
    save(g, i).then(ok => { if (ok && !V().squads[cur].tr[i]) ZL.toast(`${byId(id).name} 還沒有兵，記得補兵`); });
  };
  ZL.Army = {
    show(on) { if (on) all(); },
    refresh() {
      if (!$('#pg-army').classList.contains('on') || !V()) return;
      if (signature() !== sig) all();
      else if (V().squads[cur].st !== 'home') summary();
    }
  };
})();
