/* 主框架：狀態同步、資源列、分頁切換 */
(function () {
  const { $, fmt, short } = ZL, P = ZL.PLAYER, N = ZL.Net, R = window.ZLR;

  /* ---------- 把伺服器的玩家資料套到各頁用的資料 ---------- */
  ZL.view = null;
  ZL.apply = () => {
    const v = N.view(); if (!v) return null;
    ZL.view = v; const cap = R.cap(v), rt = R.ratesAt(v, ZL.now()), sp = N.speed();      // 畫面上寫的「每小時」都是真實時間
    for (const k of R.RES) P.res[k] = [v.res[k], cap, rt[k] * sp];
    Object.assign(P, { alias: v.alias, fac: v.fac, home: v.home, tokens: v.tokens, pity: v.pity, coin: v.coin, starve: v.starve });
    ZL.BUILDINGS.forEach(b => b.lv = v.bld[b.id] || 0);
    return v;
  };
  const html = (el, s) => { if (el._h !== s) { el._h = s; el.innerHTML = s; ZL.fades(); } };
  ZL.setHTML = html;
  /** 上方列只放這一頁用得到的；每小時多少、倉庫多大，點一下才看 */
  const SHOW = { map: R.RES, city: R.RES, army: ['糧', '木'], gen: ['$'], shop: ['$'], store: ['$'], rec: ['令'] }, IC = { $: ['coin', '銅幣'], 令: ['token', '招募令'] };
  ZL.renderRes = () => {
    const v = ZL.view; if (!v) return;
    html($('#res'), (SHOW[cur] || []).map(k => {
      if (IC[k]) return `<button class="rs" data-k="${k}"><img src="assets/item/${IC[k][0]}.webp" alt="${IC[k][1]}"><b>${short((k === '$' ? v.coin : v.tokens) || 0)}</b></button>`;
      const [val, cap, ph] = P.res[k]; return `<button class="rs${ph < 0 ? ' neg' : ''}${val >= cap ? ' full' : ''}${k === '糧' && v.starve ? ' starve' : ''}" data-k="${k}" aria-label="${k}">${ZL.ri(k)}<b>${short(val)}</b><u><i style="width:${Math.min(100, val / cap * 100).toFixed(0)}%"></i></u></button>`;
    }).join(''));
    $('#starve').classList.toggle('on', !!v.starve);
  };
  $('#res').onclick = e => { const b = e.target.closest('.rs'); if (!b) return; ZL.SFX.tap(); const k = b.dataset.k, v = ZL.view; if (IC[k]) { ZL.toast(`${IC[k][1]} ${fmt((k === '$' ? v.coin : v.tokens) || 0)}`); return; } const [val, cap, ph] = P.res[k]; ZL.toast(`${k} ${fmt(val)} / ${fmt(cap)}${val >= cap ? '（倉庫滿了）' : ''}　每小時 ${ph >= 0 ? '+' : ''}${fmt(ph)}${k === '糧' ? `（產 ${fmt(ph + R.upkeep(v) * N.speed())}，兵吃 ${fmt(R.upkeep(v) * N.speed())}）` : ''}`); };
  function header() {
    const v = ZL.view; if (!v) return; const f = ZL.FACTIONS[v.fac], lead = ZL.avatarOf(v), av = $('#me .av');
    $('#alias').textContent = v.alias; $('#meSub').textContent = `領地 ${R.landN(v)}/${R.landMax(v)}`;
    av.style.borderColor = f.color; { const u = lead ? ZL.av(lead, ZL.awake(lead)) : `assets/ui/emb-${v.fac}.webp`; av.classList.toggle('emb0', !lead); if (av._l !== u) { av._l = u; av.style.backgroundImage = `url(${u})`; } const fr = R.frameOf(v); if (av._f !== fr) { av._f = fr; av.classList.toggle('hasf', !!fr); av.innerHTML = fr ? `<i style="background-image:url(assets/fr/${fr}.webp)"></i>` : ''; } }
  }

  /* ---------- 戰報 ---------- */
  const seen = () => { try { return +localStorage.getItem('zl-rseen-' + N.uid) || 0; } catch (e) { return 0; } };
  function badge() { const n = N.reports.filter(r => r.t > seen()).length; $('#rptBtn em').textContent = n ? (n > 9 ? '9+' : n) : ''; }
  ZL.openReports = id => { ZL.Report.open(id); try { localStorage.setItem('zl-rseen-' + N.uid, ZL.now()); } catch (e) {} badge(); };
  $('#rptBtn').onclick = () => { ZL.SFX.tap(); ZL.openReports(); };
  $('#me').onclick = e => { e.stopPropagation(); ZL.SFX.tap(); ZL.Profile.open(); };

  /* ---------- 分頁 ---------- */
  const pages = { map: ZL.Map, city: ZL.City, army: ZL.Army, gen: ZL.Gen, trial: ZL.Trial, shop: ZL.Shop, store: ZL.Shop, rec: ZL.Rec };
  let cur = null;
  function go(p) {
    if (!(p in pages)) p = 'map';
    if (p === cur) return;
    if (cur && pages[cur]) pages[cur].show(false);
    cur = p; ZL.page = p;
    document.querySelectorAll('.page').forEach(s => s.classList.toggle('on', s.id === 'pg-' + p));
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.p === p));
    ZL.FX.calm();
    if (pages[p]) pages[p].show(true); ZL.renderRes(); dots();
    if (location.hash.slice(1) !== p) history.replaceState(null, '', '#' + p);
  }
  ZL.go = go;
  $('#nav').onclick = e => { const b = e.target.closest('button'); if (b) { ZL.SFX.tap(); go(b.dataset.p); } };
  addEventListener('hashchange', () => go(location.hash.slice(1)));
  ZL.fit();
  /** 選單上的紅點：有東西可以領會一直亮；其他的（工匠閒著、有點數、能十連…）點進去看過就消掉，等下一件新的事。現在這一頁不亮 */
  let dotS = null; const dotK = () => 'zl-dot-' + N.uid;
  function dots() {
    const v = ZL.view, now = ZL.now(); if (!v) return; if (!dotS) { try { dotS = JSON.parse(localStorage.getItem(dotK())) || {}; } catch (e) { dotS = {}; } }
    const lead = new Set(v.squads.flatMap(s => s.g)), on = {
      map: R.questState(v).concat(R.dqState(v, now)).some(x => !x.done && x.cur >= x.q.need) || ZL.Story.need() || ZL.Meet.need() || ZL.Boss.need(), store: v.daily !== R.day(now),
      city: v.queue.length < R.QUEUE && Object.keys(R.BLD).some(id => !v.queue.some(q => q.id === id) && v.bld[id] < R.bldMax(v, id) && Object.entries(R.bldCost(id, v.bld[id])).every(([k, x]) => v.res[k] >= x)) && 'q' + v.queue.length,
      gen: Object.keys(v.gens).filter(id => { const g = v.gens[id], up = g.up || 0; return (up < R.UP_MAX && R.soulsOf(g) >= R.UP_COST[up] && R.GEN[id].s >= 4) || R.ptsOf(R.genLv(g.exp)) - g.pt.reduce((a, b) => a + b, 0) >= 10 && lead.has(id); }).map(id => id + (v.gens[id].up || 0)).join(),
      rec: v.tokens >= 10 && 'r' + Math.floor(v.tokens / 10), trial: ZL.Day.need() && R.day(now)
    };
    let ch = 0; for (const p of ['city', 'gen', 'rec', 'trial']) { const k = on[p] ? String(on[p]) : ''; if (!k ? dotS[p] : p === cur && dotS[p] !== k) { if (k) dotS[p] = k; else delete dotS[p]; ch = 1; } if (k && dotS[p] === k) on[p] = 0; }
    if (ch) try { localStorage.setItem(dotK(), JSON.stringify(dotS)); } catch (e) {}
    document.querySelectorAll('#nav button').forEach(b => b.querySelector('.qd').classList.toggle('on', !!on[b.dataset.p] && b.dataset.p !== cur));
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
    const fin = location.hash === '#finale'; go(fin || location.hash === '#newyear' ? 'map' : location.hash.slice(1) || 'map'); tick();
    setInterval(tick, 1000);
    N.watchBz(); if (fin) { setTimeout(() => ZL.Notice.preview(), 900); ZL.Push.start(); return; } if (location.hash === '#newyear') { setTimeout(() => ZL.Fest.newyear(), 900); return; } const rest = () => { ZL.Brief.start(ZL.News.maybe()); ZL.Notice.check(); ZL.Push.start(); }; if (ZL.Guide.maybe()) ZL.afterGuide = rest; else { rest(); if (ZL.view && ZL.view.gd != null) setTimeout(() => { if (ZL.clear()) ZL.Story.first(); }, 1600); }
  });
  /* 有新版就自己換：手機會把遊戲留在背景好幾天，切回來時問一下版本；正在戰鬥、抽卡、打字就等一下 */
  if (location.protocol === 'https:') {
    let cur = 0, at = 0, want = false; const a = () => document.activeElement;
    const ver = () => fetch('sw.js?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => +(/zhulu-v(\d+)/.exec(t) || [])[1] || 0).catch(() => 0);
    const busy = () => document.body.classList.contains('battling') || $('#burst') || $('#fall') || $('#talk.on') || ZL.Meet.busy() || ZL.Boss.busy() || ZL.Fest.busy() || ZL.Brief.busy() || ZL.Book.busy() || ZL.Auction.busy() || $('#tprep.on') || $('.res') || $('#gacha').style.display === 'block' || (a() && /INPUT|TEXTAREA/.test(a().tagName)) || N.pending();
    const swap = () => { if (busy()) { setTimeout(swap, 4000); return; } ZL.toast('有新版本，正在更新'); setTimeout(() => location.reload(), 900); };
    const look = async () => { if (want || document.hidden || Date.now() - at < 45e3) return; at = Date.now(); const v = await ver(); if (!cur) cur = v; else if (v > cur) { want = true; swap(); } };
    look(); document.addEventListener('visibilitychange', look); setInterval(look, 10 * 60e3);
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') { try { if (self === top) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {} }
})();
