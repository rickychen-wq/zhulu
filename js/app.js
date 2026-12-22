/* 主框架：狀態同步、資源列、分頁切換、離線收益 */
(function () {
  const { $, fmt, short } = ZL, P = ZL.PLAYER, N = ZL.Net, R = window.ZLR;

  /* ---------- 把伺服器的玩家資料套到各頁用的資料 ---------- */
  ZL.view = null;
  ZL.apply = () => {
    const v = N.view(); if (!v) return null;
    ZL.view = v; const cap = R.cap(v), rt = R.rates(v);
    for (const k of R.RES) P.res[k] = [v.res[k], cap, rt[k]];
    Object.assign(P, { alias: v.alias, fac: v.fac, home: v.home, tokens: v.tokens, pity: v.pity, coin: v.coin, starve: v.starve });
    ZL.BUILDINGS.forEach(b => b.lv = v.bld[b.id] || 0);
    return v;
  };
  const html = (el, s) => { if (el._h !== s) { el._h = s; el.innerHTML = s; ZL.fades(); } };
  ZL.setHTML = html;
  ZL.renderRes = () => {
    const v = ZL.view; if (!v) return;
    html($('#res'), R.RES.map(k => {
      const [val, cap, ph] = P.res[k], full = val >= cap;
      return `<div class="rs${ph < 0 ? ' neg' : ''}${full ? ' full' : ''}${k === '糧' && v.starve ? ' starve' : ''}" data-k="${k}">${ZL.ri(k)}<span class="v"><b>${short(val)}</b><small>${full ? '倉庫滿了' : (ph >= 0 ? '+' : '') + short(ph) + '/時'}</small></span><u style="width:${Math.min(100, val / cap * 100).toFixed(0)}%"></u></div>`;
    }).join('') + `<div class="rs tok" data-k="$"><img src="assets/item/coin.webp" alt=""><span class="v"><b>${short(v.coin || 0)}</b><small>銅幣</small></span><img src="assets/item/token.webp" alt=""><span class="v"><b>${fmt(v.tokens)}</b><small>招募令</small></span></div>`);
    $('#starve').classList.toggle('on', !!v.starve);
  };
  $('#res').onclick = e => { const b = e.target.closest('.rs'); if (!b) return; ZL.SFX.tap(); const k = b.dataset.k, v = ZL.view; if (k === '$') { go('shop'); return; } const [val, cap, ph] = P.res[k]; ZL.toast(`${k} ${fmt(val)} / ${fmt(cap)}　每小時 ${ph >= 0 ? '+' : ''}${fmt(ph)}${k === '糧' ? `（產 ${fmt(ph + R.upkeep(v))}，兵吃 ${fmt(R.upkeep(v))}）` : ''}`); };
  function header() {
    const v = ZL.view; if (!v) return; const f = ZL.FACTIONS[v.fac], lead = ZL.avatarOf(v), av = $('#me .av');
    $('#alias').textContent = v.alias; $('#meSub').textContent = `${f.full} · 領地 ${R.landN(v)}/${R.landMax(v)}`;
    av.style.borderColor = f.color; if (lead && av._l !== lead) { av._l = lead; av.style.backgroundImage = `url(${ZL.av(lead)})`; }
  }

  /* ---------- 戰報 ---------- */
  const seen = () => { try { return +localStorage.getItem('zl-rseen-' + N.uid) || 0; } catch (e) { return 0; } };
  function badge() { const n = N.reports.filter(r => r.t > seen()).length; $('#rptBtn em').textContent = n ? (n > 9 ? '9+' : n) : ''; }
  ZL.openReports = id => { ZL.Report.open(id); try { localStorage.setItem('zl-rseen-' + N.uid, ZL.now()); } catch (e) {} badge(); };
  $('#rptBtn').onclick = () => { ZL.SFX.tap(); ZL.openReports(); };
  $('#me').onclick = e => { e.stopPropagation(); ZL.SFX.tap(); ZL.Profile.open(); };

  /* ---------- 分頁 ---------- */
  const pages = { map: ZL.Map, city: ZL.City, army: ZL.Army, gen: ZL.Gen, trial: ZL.Trial, shop: ZL.Shop, rec: ZL.Rec };
  let cur = null;
  function go(p) {
    if (!(p in pages)) p = 'map';
    if (p === cur) return;
    if (cur && pages[cur]) pages[cur].show(false);
    cur = p; ZL.page = p;
    document.querySelectorAll('.page').forEach(s => s.classList.toggle('on', s.id === 'pg-' + p));
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.p === p));
    ZL.FX.calm();
    if (pages[p]) pages[p].show(true);
    if (location.hash.slice(1) !== p) history.replaceState(null, '', '#' + p);
  }
  ZL.go = go;
  $('#nav').onclick = e => { const b = e.target.closest('button'); if (b) { ZL.SFX.tap(); go(b.dataset.p); } };
  addEventListener('hashchange', () => go(location.hash.slice(1)));
  ZL.fit();
  /** 選單上的紅點：有事可以做的時候才亮 */
  function dots() {
    const v = ZL.view, now = ZL.now(); if (!v) return;
    const on = {
      map: R.questState(v).concat(R.dqState(v, now)).some(x => !x.done && x.cur >= x.q.need) || ZL.Story.need() || ZL.Meet.need() || ZL.Boss.need(),
      city: v.queue.length < R.QUEUE && Object.keys(R.BLD).some(id => !v.queue.some(q => q.id === id) && v.bld[id] < R.bldMax(v, id) && Object.entries(R.bldCost(id, v.bld[id])).every(([k, x]) => v.res[k] >= x)),
      gen: Object.keys(v.gens).some(id => { const g = v.gens[id], up = g.up || 0; return (up < R.UP_MAX && R.soulsOf(g) >= R.UP_COST[up] && R.GEN[id].s >= 4) || R.ptsOf(R.genLv(g.exp)) - g.pt.reduce((a, b) => a + b, 0) >= 10 && v.squads.some(s => s.g.includes(id)); }),
      shop: v.daily !== R.day(now), rec: v.tokens >= 10, trial: ZL.Day.need()
    };
    document.querySelectorAll('#nav button').forEach(b => b.querySelector('.qd').classList.toggle('on', !!on[b.dataset.p]));
  }

  /* ---------- 離線收益 ---------- */
  function away() {
    const k = 'zl-away-' + N.uid, save = () => { const v = ZL.view; if (v) try { localStorage.setItem(k, JSON.stringify({ t: ZL.now(), res: v.res })); } catch (e) {} };
    let o = null; try { o = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) {}
    const v = ZL.view;
    if (o && v && ZL.now() - o.t > 10 * 60e3) {
      const d = R.RES.map(r => [r, Math.round(v.res[r] - o.res[r])]).filter(x => x[1] > 0), min = Math.round((ZL.now() - o.t) / 60e3), tt = min >= 60 ? `${Math.floor(min / 60)} 小時 ${min % 60} 分` : `${min} 分鐘`;
      if (d.length) {
        const el = document.createElement('div'); el.id = 'away'; el.className = 'glass';
        el.innerHTML = `<b>歡迎回來，主公</b><span>離開 ${tt}，領地產出</span><div>${d.map(([r, n]) => `<em>${ZL.ri(r, 'sm')}+${fmt(n)}</em>`).join('')}</div>`;
        $('#stage').appendChild(el); ZL.SFX.chime(3); el.onclick = () => el.remove(); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 5200);
      }
    }
    save(); setInterval(save, 20000); addEventListener('pagehide', save);
  }

  /* ---------- 啟動 ---------- */
  function tick() {
    if (document.hidden) return;
    const v = ZL.apply(); if (!v) return;
    ZL.renderRes(); header(); dots();
    if (pages[cur] && pages[cur].refresh) pages[cur].refresh();
  }
  ZL.tick = tick;
  N.on(w => {
    if (w === 'p' || w === 'meta' || w === 'ready') tick();
    if ((w === 'map' || w === 'live' || w === 'ready') && ZL.Map) ZL.Map.mapChanged(w);
    if (w === 'reports') badge();
    if (w === 'live' && ZL.Alarm) ZL.Alarm.check();
    if (w && w.report) ZL.Report.arrive(w.report, w.more);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && N.ready) tick(); });
  N.init().then(mode => {
    document.body.classList.toggle('demo', mode === 'demo');
    ZL.apply(); badge(); if (ZL.Map) ZL.Map.mapChanged('map');
    $('#boot').classList.add('done'); setTimeout(() => $('#boot').remove(), 600);
    go(location.hash.slice(1) || 'map'); tick();
    setInterval(tick, 1000);
    N.watchBz(); ZL.Guide.maybe(); ZL.News.maybe(); away(); ZL.Notice.check(); ZL.Push.start();
  });
  /* 有新版就自己換：手機會把遊戲留在背景好幾天，切回來時問一下版本；正在戰鬥、抽卡、打字就等一下 */
  if (location.protocol === 'https:') {
    let cur = 0, at = 0, want = false; const a = () => document.activeElement;
    const ver = () => fetch('sw.js?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => +(/zhulu-v(\d+)/.exec(t) || [])[1] || 0).catch(() => 0);
    const busy = () => document.body.classList.contains('battling') || $('#burst') || $('#fall') || $('#talk.on') || ZL.Meet.busy() || ZL.Boss.busy() || $('#tprep.on') || $('.res') || $('#gacha').style.display === 'block' || (a() && /INPUT|TEXTAREA/.test(a().tagName)) || N.pending();
    const swap = () => { if (busy()) { setTimeout(swap, 4000); return; } ZL.toast('有新版本，正在更新'); setTimeout(() => location.reload(), 900); };
    const look = async () => { if (want || document.hidden || Date.now() - at < 45e3) return; at = Date.now(); const v = await ver(); if (!cur) cur = v; else if (v > cur) { want = true; swap(); } };
    look(); document.addEventListener('visibilitychange', look); setInterval(look, 10 * 60e3);
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') { try { if (self === top) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {} }
})();
