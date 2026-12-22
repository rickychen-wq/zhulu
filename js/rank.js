/* 群英榜與朝堂：全服排行、每國的官職、國家號令 */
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
    return `<div class="pod">${[1, 0, 2].map(i => { const x = l[i]; if (!x) return '<div class="pd nil"></div>'; return `<div class="pd p${i + 1}${x.u === N.uid ? ' me' : ''}" style="--f:${F(x.f).rgb};--d:${i * 0.12}s"><img class="fig" src="${pic(x.g)}" alt=""><div class="st"><em>${i + 1}</em><b>${esc(x.a)}</b><div class="ln"><img class="emb" src="assets/ui/emb-${x.f}.webp" alt="">${ZL.tit(title(x.u))}</div><strong>${val(x, k)}</strong></div></div>`; }).join('')}</div>`;
  }
  const row = (x, i, k) => `<div class="rr${x.u === N.uid ? ' me' : ''}"><em>${i + 1}</em><img class="fc" src="${ZL.face(x.g)}" alt=""><div><b>${esc(x.a)}${ZL.tit(title(x.u))}</b><small><img class="emb" src="assets/ui/emb-${x.f}.webp" alt="">${k === 'w' ? x.b.map(g => R.GEN[g] ? R.GEN[g].n : '').join('、') : k === 't' ? `戰力 ${ZL.short(x.w)}` : `${x.n} 格土地${x.c ? ` · ${x.c} 座城` : ''}`}</small></div><strong>${val(x, k)}</strong></div>`;
  function board() {
    const l = R.boardOf(rows(), tab), me = l.findIndex(x => x.u === N.uid);
    return `${podium(l, tab)}<div class="rside"><p class="nt">${NOTE[tab]}</p><div class="rl">${l.slice(3).map((x, i) => row(x, i + 3, tab)).join('') || '<p class="none">第四名以後還沒有人</p>'}</div>${me >= 0 ? `<div class="mine">${row(l[me], me, tab)}</div>` : ''}</div>`;
  }
  /** 朝堂：三國各四個官位 */
  function court() {
    const l = rows(), by = Object.fromEntries(l.map(x => [x.u, x])), of = (N.meta || {}).of || {}, mine = ZL.view && ZL.view.fac, r = title(N.uid);
    const seat = (f, i) => { const u = (of[f] || [])[i - 1], x = by[u]; return `<div class="seat${x ? '' : ' nil'}${u === N.uid ? ' me' : ''}">${x ? `<img src="${ZL.face(x.g)}" alt="">` : '<i></i>'}<div>${ZL.tit(i)}<b>${x ? esc(x.a) : '虛位以待'}</b><small>${x ? `戰功 ${fmt(x.m)}` : `戰功 ${R.TITLE_MIN} 以上`}</small></div></div>`; };
    return `<div class="crt">${['wei', 'shu', 'wu'].map(f => { const d = f === mine && R.decree(N.live, f, ZL.now()); return `<section class="${f === mine ? 'on' : ''}" style="--f:${F(f).rgb}"><h4><img class="emb" src="assets/ui/emb-${f}.webp" alt="">${F(f).full}</h4>${[1, 2, 3, 4].map(i => seat(f, i)).join('')}${d ? `<button class="odc" data-at="${d.to.join()}">國家號令：攻打${d.n}<small>${ZL.fmtT((d.e - ZL.now()) / 1000)}</small></button>` : ''}</section>`; }).join('')}</div>
      <p class="nt c">每國本季戰功前四名任官，每 30 分鐘重算，新賽季歸零。大將軍和軍師可以在地圖點一座城發布<b>國家號令</b>：8 小時內同國的人去打，士氣 +${R.DEC.mor}、戰功 ${R.DEC.mr} 倍、城防傷害 +15%，打下來出力的人再拿招募令 ×${R.DEC.tok}。${r ? `你是${R.TITLES[r]}，每天領補給多 ${R.TITLE_COIN[r]} 銅幣。` : `有官職的人每天領補給多 ${R.TITLE_COIN[4]}～${R.TITLE_COIN[1]} 銅幣。`}</p>`;
  }
  function draw() {
    const el = $('#rank'); if (!el) return;
    el.querySelectorAll('.rtab button').forEach(b => b.classList.toggle('on', b.dataset.k === tab));
    el.querySelector('.bd').className = 'bd' + (tab === 'court' ? ' court' : '');
    el.querySelector('.bd').innerHTML = doc ? (tab === 'court' ? court() : board()) : `<p class="none">${err || '正在翻開名冊……'}</p>`;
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
    document.querySelectorAll('#rank').forEach(x => x.remove()); tab = k || 's';
    const el = document.createElement('div'); el.id = 'rank';
    el.innerHTML = `<div class="bg"></div><div class="hd"><h2 class="br">群英榜</h2><div class="rtab">${R.BOARDS.concat([['court', '朝堂']]).map(([i, n]) => `<button data-k="${i}">${n}</button>`).join('')}</div><small></small><button class="x" aria-label="關閉">×</button></div><div class="bd"></div>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el.classList.add('on')); SFX.gong(); draw(); load();
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; SFX.tap(); if (b.classList.contains('x')) return close();
      if (b.dataset.k) { tab = b.dataset.k; draw(); return; } if (b.dataset.at) { close(); ZL.Profile.close && ZL.Profile.close(); ZL.go('map'); ZL.Map.lookAt(...b.dataset.at.split(',').map(Number), 1.2); }
    };
  }
  N.on(w => { if (w === 'meta' && $('#rank')) draw(); });
  ZL.Rank = { open, close };
})();
