/* 逐鹿後台：遊玩時數（玩家 → 時數）。資料來自 functions/playtime.js，存在每位玩家的 ptm，只有後台拿得到 */
window.ADMT = (() => {
  let rg = 'all', dy = -1; const DAY = 864e5, N = 14;
  const key = t => new Date(t + 8 * 36e5).toISOString().slice(0, 10).replace(/-/g, ''), md = k => `${+k.slice(4, 6)}/${+k.slice(6)}`;
  const tm = ms => { const m = Math.floor(ms / 6e4), h = Math.floor(m / 60); return h ? `${h} 小時${m % 60 ? ` ${m % 60} 分` : ''}` : m ? `${m} 分鐘` : ms > 0 ? '不到 1 分鐘' : '0 分鐘'; };
  const sum = l => l.reduce((a, b) => a + b, 0);
  /** 這段時間裡這個人玩了多久 */
  const of = (p, now, r) => { const x = p.pt; if (!x) return 0; if (r === 'all') return x.t; const n = r === 'day' ? 1 : 7; let s = 0; for (let i = 0; i < n; i++) s += x.d[key(now - i * DAY)] || 0; return s; };
  function html(D, A) {
    const { esc, FAC, dt, ago } = A, now = Date.now(), all = D.players.filter(p => !p.ai), ps = all.filter(p => !p.gmok), test = all.filter(p => p.gmok), any = all.some(p => p.pt);
    const face = s => { const [id, v] = String(s || 'guanyu').split(':'); return `<img class="fc" loading="lazy" src="assets/face/${id}${v ? '-' + v : ''}.webp" alt="">`; };
    if (!any) return '<div class="card empty">還沒有時數。更新之後，有人打開遊戲就會開始記</div>';
    const since = Math.min(...all.filter(p => p.pt && p.pt.s).map(p => p.pt.s), now), on = all.filter(p => p.on);
    const l = ps.map(p => ({ p, v: of(p, now, rg) })).sort((a, b) => b.v - a.v || b.p.last - a.p.last), tot = sum(l.map(x => x.v)), top = Math.max(1, l.length ? l[0].v : 1);
    /* 圓餅：同一國的放在一起，每個人之間留一條縫 */
    const CC = 2 * Math.PI * 55, many = l.filter(x => x.v > 0).length > 1; let at = 0, arc = '';
    for (const f of ['shu', 'wei', 'wu']) for (const x of l.filter(y => y.p.fac === f && y.v > 0)) { const n = x.v / tot * CC, g = many ? Math.min(2, n / 3) : 0; arc += `<circle cx="66" cy="66" r="55" fill="none" stroke="${FAC[f][1]}" stroke-width="22" stroke-dasharray="${(n - g).toFixed(2)} ${(CC - n + g).toFixed(2)}" stroke-dashoffset="${(-at - g / 2).toFixed(2)}"/>`; at += n; }
    let cum = 0, was = 0; const nat = ['shu', 'wei', 'wu'].map(f => { cum += sum(l.filter(x => x.p.fac === f).map(x => x.v)); const c = tot ? Math.round(cum / tot * 100) : 0, n = c - was; was = c; return `<span><i class="dot" style="background:${FAC[f][1]}"></i>${FAC[f][0]} ${n}%</span>`; }).join('');      // 三個加起來剛好 100
    const row = (x, i) => `<button class="ptr${i < 0 ? ' off' : ''}${x.p.on ? ' ol' : ''}" data-uid="${x.p.uid}"><em>${i < 0 ? '–' : i + 1}</em>${face(x.p.face)}<div><b>${esc(x.p.alias)}</b><span class="tk"><i style="width:${Math.min(100, x.v / top * 100)}%"></i></span></div><div class="r"><b>${tm(x.v)}</b><small>${i < 0 ? '不排名' : tot ? (x.v / tot * 100).toFixed(1) + '%' : '0%'} · ${x.p.on ? '<i>在線</i>' : ago(x.p.last)}</small></div></button>`;
    /* 每天的長條：最近 14 天 */
    const days = Array.from({ length: N }, (_, i) => { const k = key(now - (N - 1 - i) * DAY); return { k, v: sum(ps.map(p => (p.pt && p.pt.d[k]) || 0)) }; }), mx = Math.max(1, ...days.map(d => d.v)), c = dy >= 0 && dy < N ? dy : N - 1, w = days[c];
    const best = ps.map(p => [p, (p.pt && p.pt.d[w.k]) || 0]).sort((a, b) => b[1] - a[1])[0];
    return `<div class="card pth"><div class="pie"><svg viewBox="0 0 132 132" aria-hidden="true"><g transform="rotate(-90 66 66)"><circle cx="66" cy="66" r="55" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="22"/>${arc}</g></svg><div><small>一共</small><b>${tot >= 36e5 ? Math.round(tot / 36e5) : Math.floor(tot / 6e4)}</b><small>${tot >= 36e5 ? '小時' : '分鐘'}</small></div></div>
        <div><h3>${{ day: '今天', week: '最近 7 天', all: '全部' }[rg]}玩最多</h3><b class="nm">${l.length && l[0].v ? esc(l[0].p.alias) : '還沒有人'}</b><p>${l.length && l[0].v ? tm(l[0].v) : ''}</p><div class="nat">${nat}</div></div></div>
      <div class="seg pts">${[['day', '今天'], ['week', '7 天'], ['all', '全部']].map(([k, n]) => `<button data-rg="${k}" class="${k === rg ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="card ptl"><p class="dim t13">${on.length ? `現在 ${on.length} 人在線` : '現在沒有人在線'}，點名字可以發獎勵</p>${l.map(row).join('')}${test.map(p => row({ p, v: of(p, now, rg) }, -1)).join('')}</div>
      <div class="card"><h3>每天全服玩多久</h3><div class="ptd">${days.map((d, i) => `<button data-dy="${i}" class="${i === c ? 'on' : ''}" aria-label="${md(d.k)} ${tm(d.v)}"><i style="height:${d.v / mx * 100}%"></i><small>${(N - 1 - i) % 3 === 0 ? md(d.k) : ''}</small></button>`).join('')}</div><p class="t13 ptx"><b>${md(w.k)}</b>　${tm(w.v)}${best && best[1] ? `，${esc(best[0].alias)}最多（${tm(best[1])}）` : ''}</p></div>
      <p class="dim t13">從 ${dt(since)} 開始記，之前的時間沒有算進來。關掉、切走、電腦放著十分鐘沒動，就會停算。有管理員按鈕的帳號不排名。</p>`;
  }
  /** 按到這一頁自己的按鈕就處理掉 */
  const click = e => { const r = e.target.closest('[data-rg]'), d = e.target.closest('[data-dy]'); if (r) rg = r.dataset.rg; else if (d) dy = +d.dataset.dy; else return false; return true; };
  return { html, click, tm };
})();
