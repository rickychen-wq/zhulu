/* 全服討伐：地圖上的頭目、討伐頁（血條、破綻、傷害榜、獎勵）、即時傷害、領獎。配將和戰鬥共用試煉的畫面 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, esc = ZL.esc, F = f => ZL.FACTIONS[f], BZ = R.BZ, pc = x => Math.round(x * 100);
  const FB = { dongzhuo: 'splash/dongzhuo', lubu: 'splash/lubu', zhangjiao: 'ch/1', wutugu: 'ch/4', simayi: 'splash/simayi', caocao: 'splash/caocao', zhulong: 'ui/asura' };
  const pic = k => ZL.art('boss', k) ? `assets/boss/${k}.webp` : `assets/${FB[k]}.webp`, face = k => ZL.art('boss', k) ? `assets/boss/${k}-s.webp` : R.GEN[R.BOSS[k].g] ? ZL.av(R.BOSS[k].g) : pic(k), loot = k => ZL.art('boss', 't_' + k) ? `assets/boss/t_${k}.webp` : face(k);
  const doc = () => { if (N.bz) N.bz = R.bzRoll(N.bz, ZL.now()); return N.bz; };
  /** wait 還沒開打、live 打的時候、dead 今天已經打倒了、over 今天結束了 */
  const state = d => { const now = ZL.now(); return d.end ? 'over' : !R.bzLive(now) ? 'wait' : d.hp <= 0 ? 'dead' : 'live'; };
  const due = () => { const v = V(), d = doc(); return v && d ? R.bzDue(v, d) : {}; }, hasDue = () => { const o = due(); return !!(o.kill || o.rank); };
  const me = () => R.bzMe(V(), ZL.now()), PN = ['第一階段', '第二階段', '狂暴'];

  /* ---------- 地圖上的標記 ---------- */
  const lay = document.createElement('div'); lay.id = 'bzL'; $('#mapcv').after(lay);
  const pill = document.createElement('button'); pill.id = 'bzBtn'; pill.className = 'pill'; pill.style.display = 'none'; $('#mapL').appendChild(pill);
  let proj = null, sig = '';
  function sync() {
    const v = V(), d = doc(); if (!v || !d) return; const st = state(d), B = R.BOSS[d.k], hp = Math.ceil(d.hp / d.max * 100), ok = R.bzOpen(v), s = [d.k, st, hp].join();
    if (s !== sig) { sig = s; lay.innerHTML = st === 'over' ? '' : `<button class="bzm ${st}" style="--p:${st === 'wait' ? 100 : hp}" aria-label="全服討伐：${B.n}"><span style="background-image:url(${face(d.k)})"></span><b>${st === 'wait' ? `${BZ.h0}:00` : st === 'dead' ? '已擊破' : hp + '%'}</b></button>`; spot(); }
    const m = me(), hot = hasDue() || (st === 'live' && ok && m.n < BZ.tries); pill.style.display = ok ? '' : 'none'; pill.classList.toggle('hot', hot); pill.classList.toggle('ic', !hot); pill.setAttribute('aria-label', '全服討伐');
    ZL.setHTML(pill, `<img src="${face(d.k)}" alt=""><b>${hasDue() ? '討伐獎勵' : st === 'live' ? `${B.n} ${hp}%` : st === 'dead' ? '已擊破' : `討伐 ${BZ.h0}:00`}</b>`);
  }
  function spot() { const b = lay.firstElementChild; if (!b || !proj || !N.bz) return; const [f, W, H] = proj, [x, y] = f(...R.BOSS[N.bz.k].at), off = x < -50 || y < -10 || x > W + 50 || y > H + 96; b.style.display = off ? 'none' : ''; if (!off) b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  lay.addEventListener('click', e => { if (e.target.closest('.bzm')) { SFX.drum(); open(); } });
  pill.onclick = () => { SFX.tap(); open(); };

  /* ---------- 討伐頁 ---------- */
  const el = document.createElement('div'); el.id = 'boss'; $('#stage').insertBefore(el, $('#pick')); let tab = 'weak', busy = false, seen = 0, timer = 0;
  const isOn = () => el.classList.contains('on');
  function open(t) {
    N.watchBz(); const d = doc(); if (!d) { ZL.toast('正在找頭目在哪裡，等一下再點'); return; } if (t) tab = t; seen = ZL.now();
    const B = R.BOSS[d.k];
    el.innerHTML = `<div class="bzbg"><i style="background-image:url(${pic(d.k)})${!ZL.art('boss', d.k) && ZL.CUTY[B.g] != null ? `;background-position:50% ${Math.round(ZL.CUTY[B.g] * .8)}%` : ''}"></i>${ZL.art('boss', d.k) || !/^(ch|ui)/.test(FB[d.k]) || !R.GEN[B.g] ? '' : `<img src="assets/gen/${ZL.GI[B.g].img}.webp" alt="">`}</div><div class="bzhits"></div><button class="x" aria-label="關閉">×</button>
      <div class="bzl"><div class="bzn"><span>${B.city}　<b>Lv${d.lv}</b></span><h2 class="br">${B.n}</h2><em>${B.t}</em><p>「${B.say}」</p></div><div class="bzsk"></div><div class="bzhp"></div></div>
      <div class="bzr glass"><div class="tabs"></div><div class="scy"></div><div class="ft"></div></div>`;
    el.className = 'on'; draw(); clearInterval(timer); timer = setInterval(tick, 1000); SFX.gong();
  }
  function close() { el.classList.remove('on'); clearInterval(timer); setTimeout(() => { if (!isOn()) el.innerHTML = ''; }, 260); sync(); }
  const left = () => { const now = ZL.now(), t = R.bzTimes(now); return R.bzLive(now) ? `剩 ${ZL.fmtT((t.to - now) / 1000)}` : `${ZL.fmtT((t.from - now) / 1000)} 後開打`; };
  function tick() { if (!isOn()) { clearInterval(timer); return; } const b = el.querySelector('[data-bzt]'); if (b) b.textContent = left(); const d = doc(); if (el._st !== state(d) || el._k !== d.k + d.day) draw(); }

  function draw() {
    if (!isOn()) return;   // 等伺服器回覆的時候已經把頁面關掉了，就不要再把它打開
    const d = doc(), v = V(), B = R.BOSS[d.k], st = state(d), ph = d.hp <= 0 ? 2 : R.bzPhase(d.hp, d.max), m = me(); if (el._k && el._k !== d.k + d.day && isOn()) { el._k = d.k + d.day; open(tab); return; }
    el._st = st; el._k = d.k + d.day; el.className = `on ${st} ph${ph}`;
    ZL.setHTML(el.querySelector('.bzsk'), B.sk.map((id, i) => { const T = R.TAC['bz_' + id], on = i < 2 + ph; return `<button data-bz="sk" class="${on ? '' : 'off'}">${ZL.tacI('bz_' + id)}<span>${T.n}</span>${on ? '' : `<small>${PN[i - 1]}</small>`}</button>`; }).join(''));
    const hp = d.hp / d.max * 100; ZL.setHTML(el.querySelector('.bzhp'), `<div class="bar"><i style="width:${hp.toFixed(2)}%"></i><u style="left:33.33%"></u><u style="left:66.67%"></u></div><div class="nn"><b>${d.hp <= 0 ? '已經倒下' : fmt(d.hp)}</b><span>${d.hp <= 0 ? (d.last ? `${esc(d.last.a)} 打出最後一擊` : '') : `/ ${fmt(d.max)}`}</span><em>${st === 'over' ? '今天結束了' : PN[ph]}</em><strong data-bzt>${left()}</strong></div>`);
    ZL.setHTML(el.querySelector('.tabs'), [['weak', '破綻'], ['rank', '傷害榜'], ['gift', '獎勵']].map(([k, n]) => `<button data-bz="${k}" class="${k === tab ? 'on' : ''}">${n}${k === 'gift' && hasDue() ? '<i class="bzdot"></i>' : ''}</button>`).join(''));
    ZL.setHTML(el.querySelector('.scy'), tab === 'weak' ? weak(d, B, ph, m) : tab === 'rank' ? rank(d) : gift(d, m));
    const open8 = R.bzOpen(v), n = BZ.tries - m.n, D = due();
    ZL.setHTML(el.querySelector('.ft'), D.kill || D.rank ? `<button class="btn gold" data-bz="claim" ${busy ? 'disabled' : ''}>領取獎勵</button>` : !open8 ? `<button class="btn red" disabled>通過試煉第 ${BZ.open} 關就能參加</button>`
      : st === 'live' || st === 'dead' ? `<button class="btn red" data-bz="go" ${n > 0 ? '' : 'disabled'}>${n > 0 ? `${st === 'dead' ? '追擊殘部' : '出戰'}（剩 ${n} 次）` : '今天的三次都打完了'}</button>` : `<button class="btn ghost" data-bz="go">先配好隊伍、推演傷害</button>`);
    if (ZL.fades) ZL.fades();
  }
  function weak(d, B, ph, m) {
    const W = R.bzWeakOf(d.k, [], [], null, ph).l, used = Object.keys(m.g);
    return `<div class="bzw">${W.map(w => `<div><b>${w.t}</b><em>傷害 +${pc(w.v)}%</em></div>`).join('')}</div>${ph ? `<p class="bzp">${ph === 1 ? '血少於三分之二：多一招，破綻加成變大' : '血少於三分之一：招式全開、更痛，破綻加成最大'}</p>` : ''}<p class="tip3">${B.tip}</p>
      <div class="bzu"><h5>出戰過的武將，今天不能再上</h5><div>${[0, 1, 2].map(i => `<span class="${i < m.n ? 'don' : ''}">${i < m.n ? '已出戰' : `第 ${i + 1} 次`}</span>`).join('')}</div>${used.length ? `<div class="us2">${used.map(g => `<img src="${ZL.av(g)}" alt="${R.GEN[g].n}">`).join('')}</div>` : ''}</div>`;
  }
  const row = (x, i, mine) => `<div class="rk${mine ? ' me' : ''}"><em>${i + 1}</em><i style="background:${F(x.f).color}"></i><b>${esc(x.a)}</b><span class="tm"><img src="${ZL.av(x.g)}" alt=""></span><strong>${fmt(x.d)}</strong></div>`;
  function rank(d) {
    const s = d.snap, today = Object.keys(d.u).length > 0, l = today ? R.bzBoard(d) : s ? s.top : [], mi = today ? l.findIndex(x => x.u === N.uid) : s && s.s[N.uid] ? s.s[N.uid][1] - 1 : -1;
    const head = today ? `今天 ${l.length} 個人出手` : s ? `${s.day.slice(5).replace('-', '/')} ${R.BOSS[s.k].n} Lv${s.lv}　${s.win ? '打倒了' : `跑了，剩 ${Math.ceil(s.left / s.max * 100)}% 血`}` : '';
    const lg = (d.log || []).slice(0, 5), ago = t => { const x = (ZL.now() - t) / 60e3; return x < 1 ? '剛剛' : `${Math.round(x)} 分鐘前`; };
    return `${head ? `<p class="bzh">${head}</p>` : ''}${l.length ? l.slice(0, 10).map((x, i) => row(x, i, x.u === N.uid)).join('') + (mi >= 10 ? (today ? row(l[mi], mi, true) : `<div class="rk me"><em>${mi + 1}</em><b>你</b><strong>${fmt(s.s[N.uid][0])}</strong></div>`) : '') : '<p class="none">還沒有人出手。<br>第一刀留給你</p>'}
      ${lg.length ? `<h5 class="bzg">剛剛的攻擊</h5><div class="arl">${lg.map(x => `<p class="${x.u === N.uid ? 'g' : ''}"><span>${esc(x.a)} 的${R.GEN[x.g].n} 打掉 ${fmt(x.d)}${x.k ? '，最後一擊！' : ''}</span><small>${ago(x.t)}</small></p>`).join('')}</div>` : ''}`;
  }
  function gift(d, m) {
    const share = d.max / d.n, tr = m.tr, top = R.BZ_TIER[R.BZ_TIER.length - 1][0], K = R.bzLoot(d.lv);
    return `<div class="bztr"><div class="h"><b>今天的傷害 ${fmt(m.dm)}</b><small>一個人的份 ${fmt(share)}</small></div><div class="bar"><i style="width:${Math.min(100, m.dm / share / top * 100)}%"></i></div>${R.BZ_TIER.map(([q, r], i) => `<div class="${i < m.t ? 'ok' : ''}"><span>${fmt(Math.round(share * q))}</span><span class="rw">${ZL.rw(r)}</span>${i < m.t ? '<em>已拿到</em>' : ''}</div>`).join('')}</div>
      <div class="bzgr"><div><b>打倒他</b><span class="rw">${ZL.rw(R.bzKill(d.k, d.lv))}</span></div><div><b>最後一擊</b><span class="rw">${ZL.rw(R.BZ_LAST)}</span></div><div><b>第 1 名</b><span class="rw">${ZL.rw(R.bzRank(1, d.k))}</span></div><div><b>第 2～3 名</b><span class="rw">${ZL.rw(R.bzRank(3, d.k))}</span></div><div><b>第 4～10 名</b><span class="rw">${ZL.rw(R.bzRank(10, d.k))}</span></div></div>
      <h5 class="bzg">戰利品　<small>打倒頭目就有，等級越高越好，全軍永久加成</small></h5><div class="bzlt">${R.BZ_IDS.map(k => { const B = R.BOSS[k], t = tr[k] || 0; return `<div class="t${t}${k === d.k ? ' now' : ''}"><i style="background-image:url(${loot(k)})"></i><b>${B.loot[0]}</b><small>${t ? `${B.loot[2]} +${B.loot[1] === 'all' ? t * 0.5 : t}%` : `${B.n}`}</small></div>`; }).join('')}</div><p class="hint2">${K < 3 ? `打倒 Lv${R.BZ_LOOT[K]} 以上的頭目，戰利品會再升一階` : '這個等級已經能拿到最高階的戰利品'}</p>`;
  }
  function skills() {
    const d = doc(), B = R.BOSS[d.k]; ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>${B.n}的招式<small>血越少，招式越多</small></h3><div class="scy"><div class="bzsl">${B.sk.map((id, i) => { const T = R.TAC['bz_' + id]; return `<div>${ZL.tacI('bz_' + id, { c: 'lgx' })}<div><b>${T.n}</b><small>${i < 2 ? '一開始就會' : i === 2 ? '血少於三分之二' : '血少於三分之一'}${T.rate ? `　·　發動率 ${pc(T.rate)}%` : ''}</small><p>${T.d}</p></div></div>`; }).join('')}</div></div>`);
  }
  el.addEventListener('click', e => {
    if (e.target.closest('.x')) { SFX.tap(); close(); return; } const b = e.target.closest('[data-bz]'); if (!b || b.disabled) return; const k = b.dataset.bz; SFX.tap();
    if (k === 'sk') skills(); else if (k === 'claim') claim(); else if (k === 'go') { const S = R.bzStage(doc()), x = S.bz === 'nian' && R.evView(V(), ZL.now()); if (x) S.fc = Math.min(R.EV.fcMax, x.fc); close(); ZL.Trial.boss(S); } else { tab = k; el.querySelector('.scy').scrollTop = 0; draw(); }
  });
  /** 別人（或自己）打下去的那一刀，直接跳在頭目身上 */
  function hits() {
    const d = N.bz; if (!d) return; const l = (d.log || []).filter(x => x.t > seen).reverse(); if (!l.length) return; seen = l[l.length - 1].t; if (!isOn()) return; const box = el.querySelector('.bzhits');
    l.slice(-6).forEach((x, i) => setTimeout(() => { if (!box.isConnected) return; const n = document.createElement('div'); n.className = 'bzhit' + (x.k ? ' k' : ''); n.style.cssText = `left:${16 + Math.random() * 30}%;top:${26 + Math.random() * 26}%`; n.innerHTML = `<b>-${fmt(x.d)}</b><span><img src="${ZL.av(x.g)}" alt="">${esc(x.a)}</span>`; box.appendChild(n); SFX.clang(); FX.shake = Math.max(FX.shake, x.k ? 16 : 5); setTimeout(() => n.remove(), 2300); }, i * 380));
  }
  /* ---------- 領獎 ---------- */
  async function claim() {
    if (busy) return; busy = true; draw(); let r; try { r = await N.call('bzClaim', {}); } catch (e) { ZL.toast(e.message); busy = false; draw(); return; }
    busy = false; ZL.apply(); ZL.renderRes(); draw(); const K = r.kill, Q = r.rank, L = K && K.loot ? R.BOSS[K.k].loot : null, up = L && `${['', '銅', '銀', '金'][K.loot]}階　${L[2]} +${L[1] === 'all' ? K.loot * 0.5 : K.loot}%，永久有效`;
    if (L) await ZL.stamp({ img: loot(K.k), n: L[0], d: up, q: [0, 1, 6, 4][K.loot], share: Object.assign(ZL.Share.boss({ bz: K.k }, { a: [], kill: 1, dm: 0, tot: 0, rank: Q ? Q.n : 1, hp: 0, max: 1 }), { title: '討伐成功', sub: `從${R.BOSS[K.k].n}手上拿到${L[0]}`, note: up, faces: null, stats: null }) });
    SFX.gong(); FX.spark(...ZL.mid(), 110, '255,214,140', [4, 16]); FX.shake = 8;
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><div class="bzcl"><h2 class="br">${K ? '討伐成功' : '討伐結束'}</h2>${L ? `<div class="lt t${K.loot}"><i style="background-image:url(${loot(K.k)})"></i><div><b>${L[0]}</b><span>${up}</span></div></div>` : ''}${K ? `<div class="ln"><span>打倒 ${R.BOSS[K.k].n} Lv${K.lv}</span><span class="rw">${ZL.rw(K.r)}</span></div>` : ''}${Q ? `<div class="ln"><span>傷害第 ${Q.n} 名<small>共 ${Q.of} 人</small></span><span class="rw">${ZL.rw(Q.r)}</span></div>` : ''}<button class="btn gold" data-ok="1">收下</button></div>`, e => { if (e.target.closest('[data-ok]')) { SFX.tap(); ZL.pickClose(); } });
  }
  N.on(w => { if (w !== 'bz' && w !== 'p') return; if (w === 'bz') hits(); if (isOn()) draw(); if (ZL.page === 'map') sync(); });
  setInterval(() => { if (ZL.page === 'map' && !document.hidden) sync(); }, 20e3);
  /** 給「軍情」用的一句話狀態 */
  const brief = () => { const v = V(), d = doc(); if (!v || !d || !R.bzOpen(v)) return null; const st = state(d), n = BZ.tries - me().n; return { img: face(d.k), n: R.BOSS[d.k].n, due: hasDue(), live: st === 'live' && n > 0, wait: st === 'wait', left: n }; };
  ZL.Boss = { brief, sync, open, close, pic, face, place(f, W, H) { proj = [f, W, H]; spot(); }, busy: isOn, need: () => { const v = V(), d = doc(); return !!v && !!d && (hasDue() || (R.bzOpen(v) && !d.end && R.bzLive(ZL.now()) && me().n < BZ.tries)); } };
})();
