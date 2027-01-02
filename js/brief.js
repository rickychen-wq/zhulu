/* 軍情：離開三小時以上再回來，軍師先說這段時間發生了什麼、現在可以做什麼。離開不久只跳一張小卡 */
(function () {
  const { $, fmt, esc, SFX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, H = 3600e3, LONG = 3 * H, SHORT = 10 * 60e3;
  const key = () => 'zl-away-' + N.uid, load = () => { try { return JSON.parse(localStorage.getItem(key()) || 'null'); } catch (e) { return null; } };
  const save = () => { const v = V(); if (v) try { localStorage.setItem(key(), JSON.stringify({ t: ZL.now(), res: v.res, land: R.landN(v) })); } catch (e) {} };
  let el = null, plan = false;
  const num = n => n >= 1e4 ? (n / 1e4).toFixed(n >= 1e6 ? 0 : 1).replace(/\.0$/, '') + '萬' : fmt(n), pick = a => a[Math.floor(Math.random() * a.length)];
  const span = ms => { const m = Math.round(ms / 60e3), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? `${d} 天${h % 24 ? ` ${h % 24} 小時` : ''}` : h ? `${h} 小時${m % 60 ? ` ${m % 60} 分` : ''}` : `${m} 分鐘`; };
  const gained = o => R.RES.map(k => { const v = V(); return { k, n: Math.round(v.res[k] - (o.res[k] || 0)), full: v.res[k] >= R.cap(v) }; }).filter(x => x.n > 0 || x.full);

  /* ---------- 離開不久：一張小卡 ---------- */
  function small(o) {
    const d = gained(o).filter(x => x.n > 0); if (!d.length) return; document.querySelectorAll('#away').forEach(x => x.remove());
    const e = document.createElement('div'); e.id = 'away'; e.className = 'glass';
    e.innerHTML = `<b>歡迎回來，主公</b><span>離開 ${span(ZL.now() - o.t)}，領地產出</span><div>${d.map(x => `<em>${ZL.ri(x.k, 'sm')}+${fmt(x.n)}</em>`).join('')}</div>`;
    $('#stage').appendChild(e); SFX.chime(3); e.onclick = () => e.remove(); setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 500); }, 5200);
  }

  /* ---------- 現在可以做的事：越急的越前面，最多四件 ---------- */
  function todo() {
    const v = V(), now = ZL.now(), l = [], add = (img, t, d, go, hot) => l.push({ img, t, d, go, hot }), map = f => () => { ZL.go('map'); setTimeout(f, 260); };
    const P = N.meta && N.meta.ask, rk = N.meta && R.titleOf(N.meta, v.uid); if (P && P.to === v.fac && P.e > now && rk && rk <= 2) add('assets/ui/news-pact.webp', '使者', '等你回話', map(() => ZL.Rank.open('pact')), 1);
    const b = ZL.Boss.brief(); if (b && b.due) add(b.img, '討伐獎勵', '可以領了', map(() => ZL.Boss.open('prize')), 1); else if (b && b.live) add(b.img, `討伐${b.n}`, `還能打 ${b.left} 次`, map(() => ZL.Boss.open()), 1);
    const au = ZL.Auction.brief(); if (au && au.st === 'live') add(au.img, '拍賣會', '正在喊價', map(() => ZL.Auction.open()), 1);
    const S = R.storyOf(v); if (ZL.Story.need()) add(ZL.Story.bg(Math.min(7, S.i)), '主線', S.end ? '選一位五星' : S.C.n, () => ZL.Story.open());
    const q = R.questState(v).concat(R.dqState(v, now)).filter(x => !x.done && x.cur >= x.q.need).length; if (q) add('assets/item/chest.webp', '目標', `${q} 個可以領`, map(() => ZL.Quest.open()));
    const m = ZL.Meet.left(); if (m) add(ZL.Meet.img(), '奇遇', `${m} 件`, map(() => $('#mtBtn').click()));
    if (v.daily !== R.day(now)) add('assets/item/supply.webp', '每日補給', '還沒領', () => ZL.Shop.open('shop'));
    if (ZL.Day.need()) add('assets/bt/plain.webp', '每日戰局', '還沒打', () => { ZL.go('trial'); setTimeout(() => ZL.Day.open(), 260); });
    const f = R.fameState(v).filter(x => x.ready).length; if (f) add('assets/ui/news-fame.webp', '名號', `${f} 個可以領`, () => ZL.Fame.open());
    if (v.tokens >= 10) add('assets/item/token.webp', '招募', `可以抽 ${Math.floor(v.tokens / 10)} 次十連`, () => ZL.go('rec'));
    if (b && b.wait && l.length < 4) add(b.img, `討伐${b.n}`, `今晚 ${R.BZ.h0}:00`, map(() => ZL.Boss.open()));
    if (au && au.st === 'wait' && l.length < 4) add(au.img, '拍賣會', `${au.t} 拍${au.n}`, map(() => ZL.Auction.open()));
    if (R.arOpen(v) && l.length < 4) add('assets/ui/arena.webp', '演武場', '去挑戰', () => ZL.Trial.arena());
    return l.slice(0, 4);
  }

  /* ---------- 軍師說的話 ---------- */
  function say(o, bad, good, full) {
    const h = new Date(ZL.now() + 8 * H).getUTCHours(), night = h >= 5 && h < 12 ? '昨夜' : '剛才', by = bad && bad.by ? bad.by.a : '';
    if (ZL.now() - o.t > 72 * H) return pick(['主公再不回來，我就要替你簽降書了。', '三天了。底下的人都在問，主公還回不回來。']);
    if (bad && bad.kind === 'raided') return by ? pick([`${by}${night}闖進主城，搬了就走。`, `倉庫少了一些，是${by}的人。`]) : `${night}有人闖進主城。`;
    if (bad && by) return pick([`${bad.name.replace(/ Lv\d+/, '')}丟了，上面插著${by}的旗子。`, `${by}趁你不在動手了。要打回去嗎？`]);
    if (good) return pick([`${night}有人來試城牆，沒討到便宜。`, '有人來過，留下一地的旗子就跑了。']);
    if (full) return pick(['倉庫滿了，多的都堆在外面淋雨。', '再收就放不下了。該擴建倉庫了。']);
    const t = R.TREND[R.trend(ZL.now())]; if (t) return t.say;      // 沒事發生的時候，提醒今天有什麼好處
    return pick(['一切平安。太安靜了，我反而睡不著。', '沒有人來犯。他們在等你先動。', '斥候都回來了，路上很乾淨。']);
  }
  /** 智力最高的那位當軍師；沒有大圖的就用立繪 */
  const adviser = v => Object.keys(v.gens).filter(i => R.GEN[i]).sort((a, b) => R.GEN[b].st[1] - R.GEN[a].st[1])[0];

  /* ---------- 整頁 ---------- */
  function open(o) {
    const v = V(), T = ZL.Report, rs = N.reports.filter(r => r.t > o.t && r.kind !== 'miss' && r.kind !== 'poke'), pk = N.reports.filter(r => r.t > o.t && r.kind === 'poke' && !r.re), W = { lose: 0, draw: 2, win: 1 }, K = { raided: 0, lost: 1, defend: 2, plotted: 3, fall: 4 };
    const rows = rs.slice().sort((a, b) => W[T.tone(a)] - W[T.tone(b)] || (K[a.kind] === undefined ? 9 : K[a.kind]) - (K[b.kind] === undefined ? 9 : K[b.kind]) || b.t - a.t).slice(0, 2);
    const g = gained(o), fu = g.filter(x => x.full), dl = R.landN(v) - (o.land === undefined ? R.landN(v) : o.land), wl = ((N.meta && N.meta.log) || []).filter(e => e.t > o.t && e.a !== v.alias).pop(), td = todo();
    const bad = rs.find(r => T.foeOf(r)), good = rs.find(r => (r.kind === 'defend' || r.kind === 'raided') && r.dwin), id = adviser(v), big = ZL.CUTY[id], h = new Date(ZL.now() + 8 * H).getUTCHours(), n = h >= 5 && h < 11 ? '晨報' : h >= 11 && h < 17 ? '午報' : '夜報';
    if (el) el.remove(); plan = false; save(); el = document.createElement('div'); el.id = 'brief';
    el.innerHTML = `<i class="bfa${big == null ? ' po' : ''}" style="background-image:url(${big != null ? ZL.splash(id) : `assets/gen/${ZL.GI[id].img}.webp`})${big != null ? `;background-position:50% ${big}%` : ''}"></i><div class="bfr">
      <div class="bfh"><h2 class="br">${n}</h2><span>離開 ${span(ZL.now() - o.t)}${dl ? `　<i class="${dl < 0 ? 'dn' : 'up'}">領地 ${dl > 0 ? '+' : ''}${dl}</i>` : ''}</span></div>
      <p class="bfs"><b>${R.GEN[id].n}</b>「${esc(say(o, bad, good, g.some(x => x.full)))}」</p>
      ${g.length ? `<div class="bfg">${g.filter(x => x.n > 0).map(x => `<span>${ZL.ri(x.k, 'sm')}+${num(x.n)}</span>`).join('')}${fu.length ? `<u>${fu.length === 4 ? '倉庫滿了' : fu.map(x => x.k).join('') + '滿了'}</u>` : ''}</div>` : ''}
      ${rows.length || wl || pk.length ? `<div class="bfw">${rows.map(r => `<button class="bfo ${T.tone(r)}" data-r="${r._id}"><b>${T.title(r)}</b><span>${T.sub(r)}</span>${T.foeOf(r) ? `<em class="btn red sm" data-v="${r._id}">反擊</em>` : ''}</button>`).join('')}${rs.length > 2 ? `<button class="bfm" data-r="">全部 ${rs.length} 份戰報</button>` : ''}${pk.length ? `<button class="bfo pkr" data-r="${pk[0]._id}"><img src="${ZL.Chat.stk(pk[0].s)}" alt=""><span>${esc(pk[0].by.a)} 傳了一張貼圖給你${pk.length > 1 ? `，還有 ${pk.length - 1} 張` : ''}</span></button>` : ''}${wl ? `<p class="bfn"><b>天下</b><span>${esc(R.logText(wl))}</span></p>` : ''}</div>` : ''}
      <div class="bfe">${td.length ? `<div class="bft">${td.map((x, i) => `<button class="bfc${x.hot ? ' hot' : ''}" data-i="${i}" style="--i:${i}"><i style="background-image:url(${x.img})"></i><b>${x.t}</b><small>${x.d}</small></button>`).join('')}</div>` : ''}<button class="btn gold" data-x="1">出發</button></div></div>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el && el.classList.add('on')); SFX.gong(); setTimeout(() => SFX.whoosh(.3), 160);
    el.onclick = e => {
      const back = e.target.closest('[data-v]'), r = e.target.closest('[data-r]'), c = e.target.closest('[data-i]'), x = e.target.closest('[data-x]');
      if (back) { const q = N.reports.find(y => y._id === back.dataset.v); SFX.tap(); close(); if (q) setTimeout(() => ZL.Alarm.strike(ZL.Report.foeOf(q), R.key(...q.tile)), 200); }
      else if (r) { SFX.tap(); close(); setTimeout(() => ZL.openReports(r.dataset.r || undefined), 200); }
      else if (c) { SFX.tap(); close(); setTimeout(td[+c.dataset.i].go, 200); }
      else if (x || e.target === el || e.target.classList.contains('bfa')) { SFX.drum(); close(); }
    };
  }
  function close() { const x = el; el = null; if (!x) return; x.style.pointerEvents = 'none'; x.classList.remove('on'); setTimeout(() => x.remove(), 320); }

  /* ---------- 什麼時候出現 ---------- */
  /** 畫面上有沒有別的東西（跳出來的頁面、戰鬥、演出）。空的才適合跳新的 */
  const clear = ZL.clear = () => !document.body.classList.contains('battling') && !(ZL.Guide && ZL.Guide.active()) && !['#fin', '#gift', '#news', '#pfx', '#fall', '#broke', '#burst', '#fgot', '#shr', '#hero5', '#gal', '#brief', '#unl', '#fame', '.res', '.unite', '#talk.on', '#guide.on', '#boss.on', '#meet.on', '#auc.on', '#rank', '#keep', '#kup', '#cash', '#cpay', '#book', '#story.on', '#tprep.on', '#dprep.on', '#pushCard', '.ov.on', '.scn', '#nxnew', '#teach'].some(q => $(q)) && $('#gacha').style.display !== 'block';
  /** o 是離開那一刻的紀錄。資料要等伺服器同步，所以晚一點點才開 */
  function maybe(o) { const v = V(); if (!o || !v || !v.land.length) return; const ms = ZL.now() - o.t; if (ms < SHORT) return; plan = ms >= LONG; setTimeout(() => { if (!clear()) { plan = false; return; } if (plan) open(o); else { small(o); save(); } }, 700); }
  let wake = null;
  function start(skip) {
    const o = load(); if (!skip) maybe(o); if (!plan) save();
    N.on(w => { if (wake && (w === 'reports' || w === 'p')) setTimeout(() => wake && wake(), 500); });
    setInterval(() => { if (!document.hidden && !plan) save(); }, 20000); addEventListener('pagehide', () => { if (!plan) save(); });
    // 手機常常不會重開，只是從背景切回來
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!plan) save(); return; } const p = load(); if (!p || plan || ZL.now() - p.t < SHORT) return; plan = ZL.now() - p.t >= LONG; const go = wake = () => { if (wake !== go) return; wake = null; plan = false; ZL.apply(); maybe(p); }; setTimeout(go, 2600); });
  }
  ZL.Brief = { start, open, close, small, todo, busy: () => plan || !!el };
})();
