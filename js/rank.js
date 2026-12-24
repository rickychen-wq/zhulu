/* 群英榜、朝堂、外交：全服排行、每國的官職、國家號令、三國的盟約 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, F = f => ZL.FACTIONS[f], esc = ZL.esc;
  let tab = 's', doc = null, at = 0, err = '';
  const NOTE = { s: '土地和城池換算的賽季分數，季末按這個名次發獎', w: '最強一隊的戰力（練武將、換兵器、升戰法都會漲）', m: '這一季累積的戰功，決定誰能當官', t: '百戰試煉打到第幾關' };
  const val = (x, k) => k === 't' ? (x.t ? `第 ${x.t} 關` : '還沒打') : fmt(x[k]);
  const pic = g => `assets/gen/${(ZL.GI[g] || ZL.GI.guanyu).img}.webp`;
  /** 官職牌 */
  ZL.tit = r => r ? `<span class="tit t${r}">${R.TITLES[r]}</span>` : '';
  /** 榜單：自己那一行用手機上最新的資料 */
  const rows = () => { const v = ZL.view, l = ((doc || {}).l || []).filter(x => x.u !== N.uid); return v ? l.concat([R.rankRow(v)]) : l; };
  const title = u => R.titleOf(N.meta, u);

  function podium(l, k) {
    return `<div class="pod">${[1, 0, 2].map(i => { const x = l[i]; if (!x) return '<div class="pd nil"></div>'; return `<div class="pd p${i + 1}${x.u === N.uid ? ' me' : ''}" style="--f:${F(x.f).rgb};--d:${i * 0.12}s"><img class="fig" src="${pic(x.g)}" alt=""><div class="st">${ZL.mdI('r' + (i + 1), 50)}<b>${esc(x.a)}</b><div class="ln"><img class="emb" src="assets/ui/emb-${x.f}.webp" alt="">${ZL.tit(title(x.u))}</div><strong>${val(x, k)}</strong></div></div>`; }).join('')}</div>`;
  }
  const row = (x, i, k) => `<div class="rr${x.u === N.uid ? ' me' : ''}"><em>${i + 1}</em>${x.v ? ZL.avf(x.g, x.v, 30) : `<img class="fc" src="${ZL.av(x.g)}" alt="">`}<div><b><span class="rnm">${esc(x.a)}</span>${ZL.tit(title(x.u))}${ZL.nmk(x.h)}</b><small><img class="emb" src="assets/ui/emb-${x.f}.webp" alt="">${k === 'w' ? x.b.map(g => R.GEN[g] ? R.GEN[g].n : '').join('、') : k === 't' ? `戰力 ${ZL.short(x.w)}` : `${x.n} 格土地${x.c ? ` · ${x.c} 座城` : ''}`}</small></div><strong>${val(x, k)}</strong></div>`;
  function board() {
    const l = R.boardOf(rows(), tab), me = l.findIndex(x => x.u === N.uid);
    return `${podium(l, tab)}<div class="rside"><p class="nt">${NOTE[tab]}</p><div class="rl">${l.slice(3).map((x, i) => row(x, i + 3, tab)).join('') || '<p class="none">第四名以後還沒有人</p>'}</div>${me >= 0 ? `<div class="mine">${row(l[me], me, tab)}</div>` : ''}</div>`;
  }
  /** 大獎：現在誰領先，季末就是誰的 */
  function best() {
    const l = rows(), now = R.awardsOf(l), mine = l.find(x => x.u === N.uid) || {}, S = (N.meta || {}).season || {}, d = S.end ? Math.max(0, Math.ceil((S.end - ZL.now()) / 864e5)) : 0, hs = ((N.meta || {}).history || []).slice(-3).reverse();
    return `<div class="awb">${R.AWARD.map(w => { const x = now.find(y => y.k === w.k), my = mine.z ? w.v(mine.z) : 0, me = x && x.u === N.uid; return x ? `<div class="awc${me ? ' me' : ''}" style="--f:${F(x.f).rgb}"><img src="${pic(x.g)}" alt="">${ZL.mdI(w.k, 58)}<b class="${ZL.br(w.n)}">${w.n}</b><span>${esc(x.a)}　${w.t(x.v, x.x)}</span><small>${me ? '現在是你的' : my ? `你 ${w.t(my, (mine.z || {}).xg)}` : w.d}</small></div>` : `<div class="awc nil">${ZL.mdI(w.k, 58)}<b class="${ZL.br(w.n)}">${w.n}</b><span>還沒有人</span><small>${w.d}</small></div>`; }).join('')}</div>
      <div class="awf"><span>${d ? `還有 <b>${d}</b> 天結算。` : ''}季末領先的人得獎：招募令 ×${R.AWARD_RW.tokens} 和一枚勳章</span>${hs.length ? `<div class="hs">${hs.map(h => `<span><img src="assets/ui/emb-${h.winner}.webp" alt="">${esc(String(h.name).split(' · ')[0])}　${h.top && h.top[0] ? esc(h.top[0].a) : ''}</span>`).join('')}</div>` : ''}</div>`;
  }
  /** 朝堂：三國各四個官位 */
  function court() {
    const l = rows(), by = Object.fromEntries(l.map(x => [x.u, x])), of = (N.meta || {}).of || {}, mine = ZL.view && ZL.view.fac, r = title(N.uid);
    const seat = (f, i) => { const u = (of[f] || [])[i - 1], x = by[u]; return `<div class="seat${x ? '' : ' nil'}${u === N.uid ? ' me' : ''}">${x ? `<img src="${ZL.av(x.g)}" alt="">` : '<i></i>'}<div>${ZL.tit(i)}<b>${x ? esc(x.a) : '虛位以待'}</b><small>${x ? `戰功 ${fmt(x.m)}` : `戰功 ${R.TITLE_MIN} 以上`}</small></div></div>`; };
    return `<div class="crt">${['wei', 'shu', 'wu'].map(f => { const d = f === mine && R.decree(N.live, f, ZL.now()); return `<section class="${f === mine ? 'on' : ''}" style="--f:${F(f).rgb}"><h4><img class="emb" src="assets/ui/emb-${f}.webp" alt="">${F(f).full}</h4>${[1, 2, 3, 4].map(i => seat(f, i)).join('')}${d ? `<button class="odc" data-at="${d.to.join()}">國家號令：攻打${d.n}<small>${ZL.fmtT((d.e - ZL.now()) / 1000)}</small></button>` : ''}</section>`; }).join('')}</div>
      <p class="nt c">每國本季戰功前四名任官，每 30 分鐘重算，新賽季歸零。大將軍和軍師可以在地圖點一座城發布<b>國家號令</b>：8 小時內同國的人去打，士氣 +${R.DEC.mor}、戰功 ${R.DEC.mr} 倍、城防傷害 +15%，打下來出力的人再拿招募令 ×${R.DEC.tok}。${r ? `你是${R.TITLES[r]}，每天領補給多 ${R.TITLE_COIN[r]} 銅幣。` : `有官職的人每天領補給多 ${R.TITLE_COIN[4]}～${R.TITLE_COIN[1]} 銅幣。`}</p>`;
  }
  /** 外交：三國站成三角形，最強的在上面；下面兩國之間那條線就是盟約 */
  let sure = 0;
  const pact = () => {
    const v = ZL.view, m = N.meta || {}, now = ZL.now(), n = R.natLand(N.map), al = R.pactNow(m, now), s = al ? [R.pactThird(al), al.a, al.b] : R.natOrder(N.map), mine = v && v.fac, k = m.ask && m.ask.e > now ? m.ask : null, r = title(N.uid), of = r && r <= R.PACT.who, full = f => F(f).full, bt = m.bt && m.bt.e > now ? m.bt : null;
    const lead = f => { const u = ((m.of || {})[f] || [])[0], x = u && rows().find(q => q.u === u); return x ? `大將軍 ${esc(x.a)}` : m.noai ? '還沒有大將軍' : '諸侯作主'; };
    const node = (f, c) => `<div class="pn ${c}${f === mine ? ' me' : ''}" style="--f:${F(f).rgb}"><img src="assets/ui/emb-${f}.webp" alt=""><b>${full(f)}</b><span>${n[f]} 格</span><small>${lead(f)}</small></div>`;
    const inn = al && (al.a === mine || al.b === mine), no = v ? R.pactNo(m, N.map, v, now) : '', to = s.slice(1).find(f => f !== mine);
    const act = k && k.to === mine ? `<div class="pk"><b>${full(k.f)}派使者來了</b><p>${esc(k.a)} 想和我們結盟 24 小時，一起對付${full(s[0])}。${ZL.fmtT((k.e - now) / 1000)} 內回覆</p>${of ? '<div class="row2"><button class="btn gold" data-p="yes">答應</button><button class="btn ghost" data-p="no">回絕</button></div>' : '<p class="dim">要等我們的大將軍或軍師決定</p>'}</div>`
      : inn ? `<div class="pk ok"><b>和${full(R.pactOther(al, mine))}結盟中</b><p>不能互打，可以借道。打${full(s[0])}士氣 +${R.PACT.mor}</p>${of ? `<button class="btn ghost sm" data-p="brk">${sure > now ? `確定背盟？我們士氣 -${R.PACT.bad}、對方 +${R.PACT.bad}，8 小時` : '背棄盟約'}</button>` : ''}</div>`
      : al ? `<div class="pk ng"><b>${full(al.a)}和${full(al.b)}聯手了</b><p>他們互不侵犯，打我們的時候士氣 +${R.PACT.mor}。撐過 ${ZL.fmtT((al.e - now) / 1000)}，或是等他們翻臉</p></div>`
      : k && k.f === mine ? `<div class="pk"><b>使者正在${full(k.to)}</b><p>等他們的大將軍或軍師回覆，最多再等 ${ZL.fmtT((k.e - now) / 1000)}</p></div>`
      : `<div class="pk"><b>${no ? '現在不能結盟' : `可以和${full(to)}結盟`}</b><p>${no || `一起對付最強的${full(s[0])}，24 小時互不侵犯`}</p>${no ? '' : `<button class="btn gold" data-p="ask">派使者去${full(to)}</button>`}</div>`;
    const lg = (m.log || []).filter(e => e.k === 'pact' || e.k === 'unpact').slice(-4).reverse();
    return `<div class="pctw"><div class="pcm${al ? ' on' : ''}"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="w" d="M50 24 L19 74 M50 24 L81 74"/><path class="${al ? 'p' : 'n'}" d="M19 74 L81 74"/></svg>${node(s[0], 'a')}${node(s[1], 'b')}${node(s[2], 'c')}<em class="pwl">交戰</em><em class="pwr">交戰</em><em class="pl2${al ? ' on' : ''}">${al ? `盟約　<span data-pt="${al.e}">${ZL.fmtT((al.e - now) / 1000)}</span>` : '沒有盟約'}</em></div>
      <div class="pcr">${act}${bt ? `<p class="pbt">${full(bt.f)}背過盟：打人士氣 -${R.PACT.bad}，${full(bt.o)}打他們士氣 +${R.PACT.bad}　${ZL.fmtT((bt.e - now) / 1000)}</p>` : ''}${lg.length ? `<h5>最近的外交</h5>${lg.map(e => `<div class="pl3"><small>${ZL.Siege.when(e.t)}</small>${esc(R.logText(e))}</div>`).join('')}` : ''}<p class="nt">最強的國家多出 10% 土地，另外兩國就能結盟，由大將軍或軍師談。一次 24 小時，結束後要隔 12 小時。</p></div></div>`;
  };
  /** 地圖「國力」視窗裡的一行 */
  const pactRow = () => { const a = R.pactNow(N.meta, ZL.now()), k = (N.meta || {}).ask, me = (ZL.view || {}).fac; return `<button class="pctb${a ? ' on' : ''}" data-rank="pact">${a ? `<img src="assets/ui/emb-${a.a}.webp" alt=""><img src="assets/ui/emb-${a.b}.webp" alt=""><span>${F(a.a).name}${F(a.b).name}結盟　剩 ${ZL.fmtT((a.e - ZL.now()) / 1000)}</span>` : k && k.e > ZL.now() && k.to === me ? '<span class="au">有使者來訪</span>' : '<span>外交：沒有盟約</span>'}<i>›</i></button>`; };
  async function deal(k) {
    if (k === 'brk' && sure < ZL.now()) { sure = ZL.now() + 5000; draw(); return; } sure = 0; const op = k === 'ask' ? ['pactAsk', {}] : k === 'brk' ? ['pactBreak', {}] : ['pactAns', { ok: k === 'yes' }];
    try { const x = await N.call(...op); ZL.apply(); draw(); const v = ZL.view; if (k === 'brk') ZL.Siege.fall({ k: 'unpact', f: v.fac, g: x.o, a: v.alias }); else if (x.ok) ZL.Siege.fall({ k: 'pact', f: v.fac, g: x.to, c: R.pactThird({ a: v.fac, b: x.to }) }); else ZL.toast(k === 'ask' ? '使者出發了，6 小時內會有回覆' : '回絕了'); } catch (e) { ZL.toast(e.message); draw(); }
  }
  setInterval(() => { const b = document.querySelector('#rank [data-pt]'); if (b) b.textContent = ZL.fmtT(Math.max(0, (+b.dataset.pt - ZL.now()) / 1000)); }, 1000);
  function draw() {
    const el = $('#rank'); if (!el) return;
    el.querySelectorAll('.rtab button').forEach(b => b.classList.toggle('on', b.dataset.k === tab));
    el.classList.toggle('pb', tab === 'pact' && ZL.art('ui', 'pact')); el.querySelector('.bd').className = 'bd' + (tab === 'court' ? ' court' : tab === 'pact' ? ' pact' : tab === 'best' ? ' best' : '');
    el.querySelector('.bd').innerHTML = tab === 'pact' ? pact() : doc ? (tab === 'court' ? court() : tab === 'best' ? best() : board()) : `<p class="none">${err || '正在翻開名冊……'}</p>`;
    el.querySelector('.hd small').textContent = doc ? `${rows().length} 位主公 · ${R.hm(doc.t)} 更新` : '';
    ZL.fades();
  }
  async function load() {
    if (doc && ZL.now() - at < 60e3) return;
    try { doc = await N.rank(); at = ZL.now(); err = ''; } catch (e) { console.warn(e); err = '名冊讀不到，等一下再試'; }
    draw();
  }
  function close() { const el = $('#rank'); if (!el) return; el.classList.remove('on'); setTimeout(() => el.remove(), 260); }
  function open(k) {
    if (k === 'pol' || k === 'keep') { ZL.Keep.open(k === 'pol' ? 'pol' : 'give'); return; } document.querySelectorAll('#rank').forEach(x => x.remove()); tab = k || 's';
    const el = document.createElement('div'); el.id = 'rank';
    el.innerHTML = `<div class="bg"></div><div class="hd"><h2 class="br">群英榜</h2><div class="rtab">${R.BOARDS.concat([['best', '大獎'], ['court', '朝堂'], ['pact', '外交']]).map(([i, n]) => `<button data-k="${i}">${n}</button>`).join('')}</div><small></small><button class="x" aria-label="關閉">×</button></div><div class="bd"></div>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el.classList.add('on')); SFX.gong(); draw(); load();
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; SFX.tap(); if (b.classList.contains('x')) return close();
      if (b.dataset.k) { tab = b.dataset.k; draw(); return; } if (b.dataset.p) { deal(b.dataset.p); return; } if (b.dataset.at) { close(); ZL.Profile.close && ZL.Profile.close(); ZL.go('map'); ZL.Map.lookAt(...b.dataset.at.split(',').map(Number), 1.2); }
    };
  }
  /* 開著遊戲就不會跳手機通知：使者來了，當官的在遊戲裡看到一條提醒 */
  let asked = '';
  const envoy = () => { const k = (N.meta || {}).ask, v = ZL.view; if (!v || !k || k.to !== v.fac || !(k.e > ZL.now()) || asked === k.f + k.e) return; const r = title(N.uid); if (!r || r > R.PACT.who) return; asked = k.f + k.e; if (!$('#rank')) setTimeout(() => ZL.toast(`${F(k.f).full}派使者來了，到群英榜的「外交」回覆`), 1400); };
  N.on(w => { if (w === 'meta' && $('#rank')) draw(); if (w === 'meta' || w === 'ready') envoy(); });
  ZL.Rank = { open, close, pactRow, get tab() { return $('#rank') ? tab : ''; } };
})();
