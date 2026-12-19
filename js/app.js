/* 主框架：狀態同步、資源列、分頁切換、戰報、選單 */
(function () {
  const { $, fmt } = ZL, P = ZL.PLAYER, N = ZL.Net, R = window.ZLR;

  /* ---------- 把伺服器的玩家資料套到各頁用的資料 ---------- */
  ZL.view = null;
  ZL.apply = () => {
    const v = N.view(); if (!v) return null;
    ZL.view = v;
    const cap = R.cap(v), rt = R.rates(v);
    for (const k of R.RES) P.res[k] = [v.res[k], cap, rt[k]];
    Object.assign(P, { alias: v.alias, fac: v.fac, home: v.home, tokens: v.tokens, pity: v.pity, coin: v.coin, starve: v.starve });
    ZL.BUILDINGS.forEach(b => b.lv = v.bld[b.id] || 0);
    ZL.GENERALS.forEach(g => { const o = v.gens[g.id]; g.own = !!o; g.lv = o ? R.genLv(o.exp) : 1; g.n = o ? o.n : 0; });
    return v;
  };

  const short = n => n >= 1e5 ? (n / 1000).toFixed(0) + 'k' : fmt(n);
  ZL.renderRes = () => {
    const v = ZL.view; if (!v) return;
    $('#res').innerHTML = R.RES.map(k => {
      const [val, cap, ph] = P.res[k], full = val >= cap, neg = ph < 0;
      const tip = `${k}：${fmt(val)} / ${fmt(cap)}　每小時 ${ph >= 0 ? '+' : ''}${fmt(ph)}${k === '糧' ? `（產出 ${fmt(ph + R.upkeep(v))}，軍糧 -${fmt(R.upkeep(v))}）` : ''}`;
      return `<div class="rs${neg ? ' neg' : ''}${full ? ' full' : ''}${k === '糧' && v.starve ? ' starve' : ''}" title="${tip}" data-k="${k}">
        <i style="background:${ZL.RCOL[k]}">${k}</i><span class="v"><b>${short(val)}</b><small>${full ? '倉庫已滿' : (ph >= 0 ? '+' : '') + short(ph) + '/時'}</small></span>
        <u style="width:${Math.min(100, val / cap * 100).toFixed(1)}%"></u></div>`;
    }).join('') + `<div class="rs tok" title="銅幣與招募令"><img src="assets/item/coin.webp" alt=""><span class="v"><b>${short(v.coin || 0)}</b><small>銅幣</small></span><img src="assets/item/token.webp" alt="" class="tk"><span class="v"><b>${fmt(v.tokens)}</b><small>招募令</small></span></div>`;
    $('#starve').classList.toggle('on', !!v.starve);
  };

  function header() {
    const v = ZL.view; if (!v) return;
    const f = ZL.FACTIONS[v.fac];
    $('#alias').textContent = v.alias;
    $('#meSub').textContent = `${f.full} · 領地 ${v.land.length}/${R.landMax(v)} 格`;
    const av = $('#me .av'); av.style.borderColor = f.color; av.style.boxShadow = `0 0 14px rgba(${f.rgb},.5)`;
    const lead = v.squads[0].g[0] || Object.keys(v.gens)[0]; if (lead) av.style.backgroundImage = `url(assets/card/${lead}.webp)`;
    const s = N.season(), left = Math.max(0, Math.ceil((s.end - Date.now()) / 864e5));
    $('#season').innerHTML = `<b>${s.name || '第一季 · 群雄割據'}</b>剩 ${left} 天${N.speed() > 1 ? ` · 內測 ${N.speed()} 倍速` : ''}${N.isLive() ? '' : ' · 示範模式'}`;
  }

  /* ---------- 戰報 ---------- */
  const seen = () => { try { return +localStorage.getItem('zl-rseen-' + N.uid) || 0; } catch (e) { return 0; } };
  function badge() { const n = N.reports.filter(r => r.t > seen()).length; const b = $('#rptBtn em'); b.textContent = n; b.style.display = n ? '' : 'none'; }
  ZL.openReports = id => { ZL.Report.open(id); try { localStorage.setItem('zl-rseen-' + N.uid, Date.now()); } catch (e) {} badge(); };
  $('#rptBtn').onclick = () => { ZL.SFX.tap(); ZL.openReports(); };

  /* ---------- 選單 ---------- */
  $('#me').onclick = e => { e.stopPropagation(); ZL.SFX.tap(); $('#menu').classList.toggle('on'); };
  document.addEventListener('click', () => $('#menu').classList.remove('on'));
  $('#mAcct').textContent = N.isLive() ? '帳號 ' + (N.account || '') : '示範模式（資料存在這支手機）';
  $('#mOut').onclick = () => N.signOut();
  $('#mReset').style.display = N.isLive() ? 'none' : '';
  $('#mReset').onclick = () => { if (confirm('示範資料會全部清掉，重新開始？')) N.resetDemo(); };
  $('#mBattle').onclick = () => { location.href = 'index.html#battle'; };

  /* ---------- 分頁 ---------- */
  const pages = { map: ZL.Map, city: ZL.City, army: ZL.Army, gen: ZL.Gen, shop: ZL.Shop, rec: ZL.Rec };
  let cur = null;
  function go(p) {
    if (!(p in pages)) p = 'map';
    if (p === cur) return;
    if (cur && pages[cur]) pages[cur].show(false);
    cur = p;
    document.querySelectorAll('.page').forEach(s => s.classList.toggle('on', s.id === 'pg-' + p));
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.p === p));
    if (pages[p]) pages[p].show(true);
    ZL.FX.ambient = p === 'rec' ? 0.3 : p === 'map' ? 0 : 0.12;
    if (location.hash.slice(1) !== p) history.replaceState(null, '', '#' + p);
  }
  ZL.go = go;
  $('#nav').onclick = e => { const b = e.target.closest('button'); if (b) { ZL.SFX.tap(); go(b.dataset.p); } };
  addEventListener('hashchange', () => go(location.hash.slice(1)));
  ZL.fit();

  /* ---------- 啟動 ---------- */
  let gsig = '', rsig = '';
  function tick() {
    const v = ZL.apply(); if (!v) return;
    ZL.renderRes(); header();
    [ZL.City, ZL.Army, ZL.Map, ZL.Shop].forEach(m => m && m.refresh && m.refresh());
    const g = JSON.stringify(Object.keys(v.gens).map(id => [id, R.genLv(v.gens[id].exp), v.gens[id].exp, v.gens[id].n, v.gens[id].up]));
    if (g !== gsig) { gsig = g; ZL.Gen.refresh(); }
    const r = v.tokens + ',' + v.pity;
    if (r !== rsig) { rsig = r; ZL.Rec && ZL.Rec.ui && ZL.Rec.ui(); }
  }
  N.on(w => {
    if (w === 'p' || w === 'meta' || w === 'ready') tick();
    if (w === 'map' && ZL.Map) ZL.Map.mapChanged();
    if (w === 'reports') badge();
    if (w && w.report) ZL.Report.arrive(w.report, w.more);
  });
  N.init().then(mode => {
    document.body.classList.toggle('demo', mode === 'demo');
    tick(); badge(); if (ZL.Map) ZL.Map.mapChanged();
    $('#boot').classList.add('done'); setTimeout(() => $('#boot').remove(), 700);
    go(location.hash.slice(1) || 'map');
    setInterval(tick, 1000);
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') { try { if (self === top) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {} }
})();
