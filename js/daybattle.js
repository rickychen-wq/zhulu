/* 每日戰局：全服同一題、同一批武將和戰法，只比誰會配。
 * 每次出戰連打 7 場，像翻牌一樣一格一格揭曉；一天 5 次機會，取最高分。 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, D = () => N.day, today = () => R.day(ZL.now());
  let g = [null, null, null], tac = [[null, null], [null, null], [null, null]], fm = 'fangyuan', pick = 0, busy = false, on = false, key = '';
  const C = () => R.dayMake(today()), mine = () => { const d = (V() || {}).dl; return d && d.day === today() ? d : null; }, left = () => R.DAY.tries - (mine() ? mine().n : 0);
  const ready = () => D() && D().day === today(), SQ = ['lo', 'dr', 'wi'], EM = ['🟥', '🟨', '🟩'];
  const sqs = (rs, c) => `<span class="sq7${c ? ' ' + c : ''}">${rs.map(x => `<i class="${SQ[x]}"></i>`).join('')}</span>`;
  const rankOf = () => R.dayRank(D()).findIndex(x => x.u === N.uid) + 1;
  /* 記住今天擺到一半的隊伍 */
  const save = () => { try { localStorage.setItem('zl-day-' + N.uid, JSON.stringify({ day: today(), g, tac, fm })); } catch (e) {} };
  function load() {
    if (key === today()) return; key = today(); g = [null, null, null]; tac = [[null, null], [null, null], [null, null]]; fm = 'fangyuan'; pick = 0;
    let o = null; try { o = JSON.parse(localStorage.getItem('zl-day-' + N.uid) || 'null'); } catch (e) {}
    const t = o && o.day === key ? o : mine() && mine().team ? { g: mine().team.g, tac: mine().team.tac, fm: mine().team.fm } : null;
    if (t) { g = [0, 1, 2].map(i => t.g[i] || null); tac = [0, 1, 2].map(i => [0, 1].map(k => (t.tac[i] || [])[k] || null)); fm = t.fm; pick = g.indexOf(null); }
  }

  /* ---------- 試煉頁上面那一條 ---------- */
  function card() {
    const el = $('#dayCard'), v = V(); if (!el || !v) return; const c = C(), m = mine(), l = left(), rk = ready() ? rankOf() : 0, prev = D() && D().prev, claim = prev && prev.s[N.uid] && (v.dl || {}).claim !== prev.day;
    if (!R.dayOpen(v)) { el.classList.remove('new'); ZL.setHTML(el, '<span class="d"><b>每日戰局</b><small>未開放</small></span><span class="n">全服打同一題</span><span class="r"></span><em>通過第 3 關開放</em>'); return; }
    ZL.setHTML(el, `<span class="d"><b>每日戰局</b><small>${today().slice(5).replace('-', '/')}</small></span><span class="n">${ZL.SVG[c.wx]}${c.name}</span><span class="r">${claim ? '<b class="au">昨天的名次獎勵還沒領</b>' : m ? `最高 <b class="au">${m.v}</b> 分${rk ? ` · 第 ${rk} 名` : ''}${m.st > 1 ? ` · 連續 ${m.st} 天` : ''}` : '全服同一題'}</span><em class="${l > 0 ? 'go' : ''}">${l > 0 ? `剩 ${l} 次` : '明天換新題'}</em>`);
    el.classList.toggle('new', !m || !!claim);
  }

  /* ---------- 配將 ---------- */
  const slot = (id, i) => {
    if (!id) return `<button class="slot${pick === i ? ' pickd' : ''}" data-s="${i}"><span class="role${i ? '' : ' ld'}">${i ? '副將' : '主將'}</span><span class="add"><em>＋</em>${pick === i ? '從下面選' : '放武將'}</span></button>`;
    const G = R.GEN[id], T = R.DAY.tl;
    return `<div class="slot fill s${G.s}${pick === i ? ' pickd' : ''}" data-s="${i}" role="button"><img class="im" src="${ZL.face(id)}" alt="${G.n}"><span class="role${i ? '' : ' ld'}">${i ? '副將' : '主將'}</span><button class="rm" data-rm="${i}" aria-label="移出">×</button><span class="bt"><b>${G.n}</b><span class="tcs">${ZL.tacI(R.innate(id), { lv: T, a: `data-tip="${R.innate(id)}:${T}"` })}${[0, 1].map(k => tac[i][k] ? ZL.tacI(tac[i][k], { lv: T, a: `data-eq="${i},${k}"` }) : ZL.tacI(null, { a: `data-eq="${i},${k}"` })).join('')}</span><span class="n"><span>${ZL.tyI(G.tp)}${ZL.TROOPS[G.tp]}</span>${ZL.csI(G.cost)}</span></span></div>`;
  };
  const foe = (u, i) => `<div class="slot fill s${R.GEN[u.id].s}"><img class="im" src="${ZL.unitImg(u)}" alt=""><span class="role${i ? '' : ' ld'}">${i ? '副將' : '主將'}</span><span class="bt"><b>${u.name}</b><span class="tcs">${u.tac.map(t => ZL.tacI(t.id, { lv: t.lv, a: `data-tip="${t.id}:${t.lv}"` })).join('')}</span><span class="n"><span>${ZL.tyI(u.tp)}${ZL.short(u.troops)}</span></span></span></div>`;
  function draw() {
    if (!on) return; const c = C(), d = D(), el = $('#dprep');
    if (!ready()) { ZL.setHTML(el, '<div class="in"><div class="hd"><button class="bk2" data-a="back">‹</button><h3>每日戰局</h3></div><p class="none">正在準備今天的題目…</p></div>'); return; }
    const E = R.dayFoes(c, d.em), cost = R.costOf(g), team = { g, tac, fm }, ban = R.dayBan(c, team), vs = R.formVs(fm, c.foe.form), m = mine(), l = left(), used = new Set(tac.flat().filter(Boolean));
    ZL.setHTML(el, `<div class="in"><div class="hd"><button class="bk2" data-a="back" aria-label="返回">‹</button><h3>每日戰局　${c.name}</h3><div class="env">${ZL.envHTML(c.terr, c.wx, c.night)}<span class="lim">統御上限 ${c.lim}</span></div><button class="btn ghost sm" data-a="rank" style="margin-left:auto">排行榜</button></div>
      <div class="duel"><div class="side"><h5>我軍 每人 ${fmt(R.DAY.tr)} 兵<span class="dim">全員 Lv${R.DAY.lv}，加點已配好</span></h5><div class="tms" id="dMine">${g.map(slot).join('')}</div></div><div class="vs">VS</div>
      <div class="side f"><h5>敵軍 · ${R.FORMS[c.foe.form].n}${ZL.formI(c.foe.form)}</h5><div class="tms">${E.map(foe).join('')}</div></div></div>
      <div class="ctl">${ZL.formBtn(fm, 'data-a="form"')}<div class="fxs"><span class="${vs > 0 ? 'g' : vs < 0 ? 'b' : ''}">${vs > 0 ? '剋制敵陣' : vs < 0 ? '被敵陣剋制' : '陣形互不相剋'}</span></div>${ZL.costHTML(cost, c.lim)}
        <div class="scb"><div><small>我的最高</small><b>${m ? m.v : '－'}</b></div><div class="${m && m.v > d.ref ? 'beat' : ''}"><small>軍師</small><b>${d.ref}</b></div></div>${m && m.team ? sqs((d.s[N.uid] || {}).rs || []) : '<p class="hint2">每次連打 7 場取平均。贏越多、剩越多兵，分數越高</p>'}
        ${ban && l > 0 ? `<p class="warn">${ban}</p>` : ''}<button class="btn red" data-a="go" ${ban || busy || l <= 0 ? 'disabled' : ''}>${l <= 0 ? '明天再來' : busy ? '交戰中' : `出戰（剩 ${l} 次）`}</button></div>
      <div class="plr two"><div class="rowx" id="dPool">${c.pool.map(id => ZL.cardHTML(id, { lv: R.DAY.lv, own: true, cls: g.includes(id) ? 'used' : '', tag: g.includes(id) ? '出戰' : '' })).join('')}</div><div class="tcp"><small>今天的戰法　剩 ${c.tac.length - used.size} 個</small><div>${c.tac.map(t => ZL.tacI(t, { c: used.has(t) ? 'off' : '', a: `data-tip="${t}:${R.DAY.tl}"` })).join('')}</div></div></div></div>`);
  }
  /** 幫第 i 位選第 k 個戰法 */
  function pickTac(i, k) {
    const c = C(), cur = tac[i][k];
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>${R.GEN[g[i]].n} 的戰法<small>今天提供 ${c.tac.length} 個，每個只能用一次</small>${cur ? '<button class="btn ghost sm" data-off="1" style="margin-left:10px">卸下</button>' : ''}</h3><div class="tgrid">${c.tac.map(t => { const o = tac.findIndex(x => x.includes(t)); return ZL.tacCard(t, R.DAY.tl, { tag: 'button', cls: t === cur ? 'on' : '', attr: `data-t="${t}"`, extra: o >= 0 ? ` <span class="who">（${R.GEN[g[o]] ? R.GEN[g[o]].n : ''}裝著）</span>` : '' }); }).join('')}</div>`, e => {
      const b = e.target.closest('[data-t]'), off = e.target.closest('[data-off]'); if (!b && !off) return; const t = off ? null : b.dataset.t;
      if (t) { const o = tac.findIndex(x => x.includes(t)); if (o >= 0) tac[o][tac[o].indexOf(t)] = cur; } tac[i][k] = t; SFX.chime(2); ZL.pickClose(); save(); draw();
    });
  }
  function rank() {
    const l = R.dayRank(D()), done = left() <= 0, p = D().prev, row = (x, i, me) => `<div class="rk${me ? ' me' : ''}"><em>${i + 1}</em><i style="background:${ZL.FACTIONS[x.f].color}"></i><b>${ZL.esc(x.a)}</b>${sqs(x.rs || [])}<span class="tm">${done || me ? x.g.map(id => `<img src="${ZL.face(id)}" alt="${R.GEN[id].n}">`).join('') + ZL.formI(x.fm) : ''}</span><strong>${x.v}</strong></div>`;
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>今天的排行<small>${l.length} 人參加 · 軍師 ${D().ref} 分</small></h3><div class="scy">${l.length ? l.slice(0, 20).map((x, i) => row(x, i, x.u === N.uid)).join('') : '<p class="none">還沒有人出戰，你可以當第一個</p>'}${done || !l.length ? '' : '<p class="hint2" style="margin-top:8px">用完 5 次機會，就看得到別人的陣容</p>'}
      ${p && p.top.length ? `<h4 style="margin:14px 0 6px">昨天（${p.day.slice(5).replace('-', '/')} ${R.dayMake(p.day).name}）</h4>${p.team ? `<div class="rk ref"><em><img class="mi" src="assets/gear/c1.webp" alt="軍師"></em><i style="background:var(--gold)"></i><b>軍師的解法</b><span></span><span class="tm">${p.team.g.map((id, i) => `<img src="${ZL.face(id)}" alt="${R.GEN[id].n}">${p.team.tac[i].filter(Boolean).map(t => ZL.tacI(t, { c: 'sm', a: `data-tip="${t}:${R.DAY.tl}"` })).join('')}`).join('')}${ZL.formI(p.team.fm)}</span><strong>${p.ref}</strong></div>` : ''}${p.top.map((x, i) => `<div class="rk"><em>${i + 1}</em><i style="background:${ZL.FACTIONS[x.f].color}"></i><b>${ZL.esc(x.a)}</b>${sqs(x.rs || [])}<span class="tm">${x.g.map(id => `<img src="${ZL.face(id)}" alt="">`).join('')}${ZL.formI(x.fm)}</span><strong>${x.v}</strong></div>`).join('')}` : ''}</div>`);
  }

  /* ---------- 出戰與揭曉 ---------- */
  async function fight() {
    if (busy) return; busy = true; draw(); SFX.drum(); let r;
    try { r = await N.call('dayPlay', { g, tac, fm }); } catch (e) { ZL.toast(e.message || '出戰失敗'); busy = false; draw(); return; }
    busy = false; ZL.apply(); show(r);
  }
  function show(r) {
    document.querySelectorAll('.res').forEach(x => x.remove()); const c = C(), el = document.createElement('div'); el.className = 'res day ' + (r.v >= 50 ? 'win' : 'lose'); const got = {};
    r.got.forEach(x => { for (const k in x) if (k === 'bag') { got.bag = got.bag || {}; for (const i in x.bag) got.bag[i] = (got.bag[i] || 0) + x.bag[i]; } else got[k] = (got[k] || 0) + x[k]; });
    el.innerHTML = `<div class="bx glass"><small class="kick">${c.name}</small><div class="sq7 big">${r.rs.map((x, i) => `<i class="${SQ[x]}" style="animation-delay:${0.25 + i * 0.28}s"></i>`).join('')}</div><h2 class="cnt">0</h2>
      <p class="vd">${r.beat ? '<b class="au">你贏過軍師了！</b>' : `軍師 ${r.ref} 分，還差 ${Math.round((r.ref - r.v) * 10) / 10}`}　${r.best ? '個人新高' : `個人最高 ${mine().v}`}　目前第 ${r.rank} 名</p>${r.got.length ? `<div class="rw">${ZL.rw(got)}</div>` : ''}
      <div class="row"><button class="btn ghost" data-r="replay">看最好的一場</button><button class="btn ghost" data-r="share">分享成績</button><button class="btn gold" data-r="adj">${r.left > 0 ? `調整再戰（剩 ${r.left} 次）` : '看排行榜'}</button></div></div>`;
    $('#stage').appendChild(el); const n = el.querySelector('.cnt'), t0 = performance.now(), T = 250 + r.rs.length * 280;
    r.rs.forEach((x, i) => setTimeout(() => { if (!el.isConnected) return; x === 2 ? SFX.chime(2 + i % 3) : x === 1 ? SFX.tap() : SFX.bad(); if (x === 2) { const b = el.querySelectorAll('.sq7 i')[i].getBoundingClientRect(); FX.spark(...ZL.stagePos(el.querySelectorAll('.sq7 i')[i]), 10, '130,230,170', [2, 6]); } }, 300 + i * 280));
    (function run(now) { if (!el.isConnected) return; const p = Math.min(1, (now - t0) / T); n.textContent = (r.v * (1 - Math.pow(1 - p, 2.2))).toFixed(1); if (p < 1) requestAnimationFrame(run); else { n.textContent = r.v; n.classList.add('end'); if (r.v >= 50) { SFX.gong(); FX.shake = 8; FX.spark(...ZL.mid(), r.beat ? 130 : 70, '255,214,120', [4, 14]); } } })(t0);
    el.onclick = e => { const a = e.target.closest('[data-r]'); if (!a) return; SFX.tap(); const k = a.dataset.r;
      if (k === 'share') { share(r); return; } el.remove();
      if (k === 'replay') ZL.Battle.play(Object.assign({ kind: 'trial', name: '每日戰局', title: c.name }, r), { silent: true }).then(() => { draw(); card(); }); else { draw(); card(); if (r.left <= 0) rank(); } };
    draw(); card();
  }
  function share(r) {
    const d = today().slice(5).replace('-', '/'), url = 'https://rickychen-wq.github.io/zhulu/', txt = `逐鹿・每日戰局 ${d}\n${C().name}\n${r.rs.map(x => EM[x]).join('')} ${r.v} 分${r.beat ? '（贏過軍師）' : ''}　第 ${r.rank} 名`;
    if (navigator.share && /Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) { navigator.share({ text: txt, url }).catch(() => {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(txt + '\n' + url) : Promise.reject()).then(() => ZL.toast('成績已複製，貼到群組給大家看')).catch(() => ZL.toast('這個瀏覽器不能複製'));
  }
  function claim() {
    N.call('dayClaim', {}).then(x => { ZL.apply(); SFX.gong(); FX.spark(...ZL.mid(), 90, '255,214,140', [4, 15]); ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>昨天的每日戰局</h3><div class="scy" style="text-align:center;padding:14px 0"><p style="font:900 44px var(--serif);color:var(--gold2)">第 ${x.rank} 名</p><p class="dim">${x.of} 人參加</p><div class="rw" style="justify-content:center;margin-top:10px;font-size:15px">${ZL.rw(x.r)}</div></div>`); card(); }).catch(e => { ZL.toast(e.message); card(); });
  }

  function open() { const v = V(), p = D() && D().prev; if (!v) return; N.watchDay(); load(); on = true; $('#dprep').classList.add('on'); draw(); SFX.whoosh(0.3); if (p && p.s[N.uid] && (v.dl || {}).claim !== p.day) claim(); }
  function close() { on = false; $('#dprep').classList.remove('on'); $('#dprep')._h = ''; }
  $('#dayCard').onclick = () => { SFX.tap(); if (!R.dayOpen(V())) { ZL.toast('先通過百戰試煉第 3 關'); return; } open(); };
  $('#dprep').addEventListener('click', e => {
    const eq = e.target.closest('[data-eq]'); if (eq) { const [i, k] = eq.dataset.eq.split(',').map(Number); SFX.tap(); pickTac(i, k); return; }
    const rm = e.target.closest('[data-rm]'); if (rm) { const i = +rm.dataset.rm; g[i] = null; tac[i] = [null, null]; pick = i; SFX.tap(); save(); draw(); return; }
    const c = e.target.closest('#dPool .card'); if (c) { const id = c.dataset.id, j = g.indexOf(id), sw = (a, b) => { [g[a], g[b]] = [g[b], g[a]]; [tac[a], tac[b]] = [tac[b], tac[a]]; };
      if (j >= 0) { if (pick >= 0 && pick !== j) sw(j, pick); else { g[j] = null; tac[j] = [null, null]; pick = j; save(); draw(); return; } pick = -1; } else { const i = pick >= 0 ? pick : g.indexOf(null); if (i < 0) { ZL.toast('先點一個位置再換人'); return; } g[i] = id; pick = g.indexOf(null); } SFX.chime(2); save(); draw(); return; }
    const s = e.target.closest('#dMine .slot'); if (s) { const i = +s.dataset.s; if (pick >= 0 && pick !== i && g[pick] && g[i]) { [g[pick], g[i]] = [g[i], g[pick]]; [tac[pick], tac[i]] = [tac[i], tac[pick]]; pick = -1; SFX.chime(2); save(); } else pick = pick === i ? -1 : i; SFX.tap(); draw(); return; }
    const a = e.target.closest('[data-a]'); if (!a || a.disabled) return; SFX.tap();
    if (a.dataset.a === 'back') close(); else if (a.dataset.a === 'form') { const keep = V().forms; V().forms = R.FORM_IDS; ZL.pickForm(fm, f => { fm = f; save(); draw(); }, C().foe.form); V().forms = keep; } else if (a.dataset.a === 'rank') rank(); else if (a.dataset.a === 'go') fight();
  });
  N.on(w => { if (w === 'day' || w === 'ready') { card(); if (on && !busy) draw(); } });
  ZL.Day = { open, close, card, show, need: () => { const v = V(); return !!v && R.dayOpen(v) && (!mine() || (D() && D().prev && D().prev.s[N.uid] && (v.dl || {}).claim !== D().prev.day)); } };
})();
