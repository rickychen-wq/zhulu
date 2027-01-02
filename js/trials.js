/* 百戰試煉：關卡路線、情報、配將、開戰、結果 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, NC = ['一', '二', '三', '四', '五', '六'];
  const POS = [[8, 26], [27, 16], [46, 28], [65, 16], [86, 27], [86, 65], [66, 73], [48, 60], [28, 73], [9, 63]];
  let ch = 0, sel = 0, g = [null, null, null], fm = null, pick = null, sim = null, busy = false, wide = false;
  const AV = R.CHAPS.length, WK = () => R.week(ZL.now()), asMe = () => R.asMe(JSON.parse(JSON.stringify({ as: V().as || null })), ZL.now()), isAs = () => ch === AV && !ST, AR = AV + 1, isAr = () => ch === AR && !ST;      // 章節後面兩個分頁：修羅場、演武場
  let ST = null; const CUR = () => ST || (isAs() ? R.asuraS(WK(), asMe().n + 1) : R.TRIALS[sel - 1]), head = S => S.bz ? `全服討伐　${S.name} Lv${S.lv}` : S.duel ? `演武場　挑戰第 ${S.n} 名 ${ZL.esc(S.name)}` : ST ? `第${ZL.Story.NC[S.n - 1]}局　${S.name}` : S.as ? `修羅場 第 ${S.n} 層　${S.name}` : `第 ${S.n} 關　${S.name}`;      // ST＝正在下的主線棋局
  const fails = n => { try { return +(JSON.parse(localStorage.getItem('zl-tf-' + N.uid) || '{}')[n] || 0); } catch (e) { return 0; } };
  const setFail = (n, v) => { try { const o = JSON.parse(localStorage.getItem('zl-tf-' + N.uid) || '{}'); o[n] = v; localStorage.setItem('zl-tf-' + N.uid, JSON.stringify(o)); } catch (e) {} };
  const stars = n => (V().trial.s || {})[n] || 0, st3 = n => `<span class="st3">${[1, 2, 3].map(i => n >= i ? '<u>★</u>' : '★').join('')}</span>`;

  /** 還沒開的章節只留名字和一把鎖，點了才說什麼時候開 */
  const lock = (n, k) => `<button class="lk0" data-lk="${k}">${n}<small><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/></svg></small></button>`;
  function chaps() {
    const bg = $('#pg-trial .bg'), src = isAs() ? (ZL.art('ui', 'asura') ? 'assets/ui/asura.webp' : 'assets/bg-battle.webp') : ch === AR ? (ZL.art('ui', 'arena') ? 'assets/ui/arena.webp' : 'assets/bg-hall.webp') : `assets/ch/${ch + 1}.webp`; if (bg._c !== src) { bg._c = src; bg.style.backgroundImage = `linear-gradient(90deg,rgba(6,7,11,.3),rgba(6,7,11,.5) 55%,rgba(6,7,11,.86) 80%),url(${src})`; }
    const top = R.trialTop(V());
    ZL.setHTML($('#tchap'), R.CHAPS.map((c, i) => { const got = R.TRIALS.slice(i * 10, i * 10 + 10).reduce((a, s) => a + stars(s.n), 0); return top < i * 10 ? lock(c.n.split(' · ')[1], i * 10) : `<button data-c="${i}" class="${i === ch ? 'on' : ''}">${c.n.split(' · ')[1]}<small>★ ${got}/30</small></button>`; }).join('')); ZL.setHTML($('#tspec'), (!R.asOpen(V()) ? lock('修羅場', R.AS.open) : `<button data-c="${AV}" class="as${ch === AV ? ' on' : ''}">修羅場<small>第 ${asMe().n + 1} 層</small></button>`) + (!R.arOpen(V()) ? lock('演武場', R.AR.open) : `<button data-c="${AR}" class="as${ch === AR ? ' on' : ''}">演武場<small>${N.ar && R.arRank(N.ar, N.uid) ? `第 ${R.arRank(N.ar, N.uid)} 名` : '全服排名'}</small></button>`));
  }
  /** 修羅場：左邊是塔，固定看得到五層，最下面是現在要打的；打贏了那一層就掉下去。右邊是本週排行 */
  let asAt = null, asDrop = 0;
  function tower() {
    const m = asMe(), n = m.n + 1, wk = WK(), fl = [4, 3, 2, 1, 0].map(k => n + k), l = R.asRank(N.as && N.as.wk === wk ? N.as : null), mi = l.findIndex(x => x.u === N.uid), last = N.as && N.as.last, claim = last && last.s[N.uid] && m.cl !== last.wk;
    if (asAt && asAt.wk === wk && n !== asAt.n && ($('#tprep').classList.contains('on') || document.body.classList.contains('battling') || document.querySelector('.res'))) return;      // 還在看戰鬥或結果，等回到塔再演
    if (asAt && asAt.wk === wk && n > asAt.n) { asDrop = Date.now() + 1200; setTimeout(() => SFX.drum(), 420); } asAt = { wk, n }; const drop = Date.now() < asDrop;
    const floor = (f, i, gone) => { const S = R.asuraS(wk, f), u = S.E[0]; return `<div class="asf${gone ? ' gone' : f === n ? ' now' : ''}${S.boss ? ' boss' : ''}" style="--i:${i}"><em>${f}</em><img src="${ZL.av(u.id)}" alt=""><span><b>${S.name}</b><small>${gone ? '已通過' : `Lv${S.lv}${S.lim ? ' · ' + R.trialLim(S, V()).replace('統御上限 ', '統御 ≤ ').replace('不能帶五星武將', '禁五星').replace(/只能帶(.+)的武將/, '限$1') : ''}`}</small></span></div>`; };
    const left = Math.max(0, Date.parse(wk + 'T00:00:00+08:00') + 7 * 864e5 - ZL.now()), row = (x, i) => `<div class="rk${x.u === N.uid ? ' me' : ''}"><em>${i + 1}</em><i style="background:${ZL.FACTIONS[x.f].color}"></i><b>${ZL.esc(x.a)}</b><span class="tm">${(x.g || []).filter(Boolean).slice(0, 1).map(id => `<img src="${ZL.av(id)}" alt="">`).join('')}</span><strong>${x.n}<small>層</small></strong></div>`;
    ZL.setHTML($('#tpath'), `<div class="asw"><div class="tw${drop ? ' drop' : ''}">${fl.map((f, i) => floor(f, 4 - i)).join('')}${drop && n > 1 ? floor(n - 1, 0, 1) : ''}</div>
      <div class="asr"><h5>本週排行<small>${Math.floor(left / 864e5) ? Math.floor(left / 864e5) + ' 天後' : ZL.fmtT(left / 1000) + ' 後'}換新塔</small></h5>${claim ? `<button class="btn gold sm" data-a="asclaim">領上週第 ${last.s[N.uid]} 名的獎勵</button>` : ''}<div class="scy">${l.length ? l.slice(0, 20).map(row).join('') + (mi >= 20 ? row(l[mi], mi) : '') : '<p class="none">這週還沒有人上榜，你可以當第一個</p>'}</div></div></div>`);
  }
  function path() {
    if (isAs()) { tower(); return; } if (ch === AR) { ZL.setHTML($('#tpath'), ZL.Arena.board()); return; }
    const top = R.trialTop(V()), seg = POS.map((p, i) => [p, ch * 10 + i + 1]), H = $('#tpath').clientHeight || 220, up = 1500 / H, Y = p => (p[1] - up).toFixed(1);   // 圓圈的中心比整塊（圓圈＋名稱＋星星）的中心高 15px
    const d = a => a.map((p, i) => { if (!i) return `M${p[0]} ${Y(p)}`; const q = a[i - 1]; if (i === 5) return `C${p[0] + 13} ${Y(q)} ${p[0] + 13} ${Y(p)} ${p[0]} ${Y(p)}`; const mx = (p[0] + q[0]) / 2, my = (+Y(p) + +Y(q)) / 2 + (i % 2 ? -5 : 5); return `Q${mx} ${my} ${p[0]} ${Y(p)}`; }).join(' ');
    const done = seg.filter(([, n]) => n <= top + 1).map(x => x[0]), nxt = seg.map(x => x[1]).find(n => n > top && ZL.Unlock.at(n));      // 名字只寫現在這關、選到的和大關；開放提示只給最近的一個
    ZL.setHTML($('#tpath'), `<svg class="ln" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${d(POS)}" fill="none" stroke="rgba(233,196,122,.28)" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-dasharray="3 7" stroke-linecap="round"/>${done.length > 1 ? `<path d="${d(done)}" fill="none" stroke="#e9c47a" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round"/>` : ''}</svg>`
      + seg.map(([p, n]) => { const S = R.TRIALS[n - 1]; return `<button class="nd${S.boss ? ' boss' : ''}${n === top + 1 ? ' now' : ''}${n === sel ? ' sel' : ''}${n > top + 1 ? ' lock' : ''}" data-n="${n}" style="left:${p[0]}%;top:${p[1]}%"><i>${n}</i><b>${S.name}</b>${n === nxt ? `<em class="ndu">開放 ${ZL.Unlock.at(n).n}</em>` : st3(stars(n))}</button>`; }).join('')
      );
  }
  /** 這一關會掉哪一等星晶、今天還剩幾次 */
  function dropHTML(n, v) { const D = R.trialXj(n), l = R.tfLeft(v, ZL.now()); return `<div class="xjd${D.hot ? ' hot' : ''}"><img src="assets/item/${D.i}.webp" alt=""><div><b>${R.ITEMS[D.i].n}</b><small>${D.hot ? '這一關比較容易掉' : '打贏有機會掉'}　今天還能算 ${l} 次</small></div></div>`; }
  const envOf = S => `<div class="env">${ZL.envHTML(S.terr, S.wx, S.night)}${S.teach ? `<span class="teach">教學：${S.teach}</span>` : ''}${S.lim ? `<span class="lim">${R.trialLim(S, V())}</span>` : ''}${S.mor && S.mor[1] < 100 ? `<span>敵軍士氣 ${S.mor[1]}</span>` : ''}</div>`;
  function detail() {
    if (ch === AR) { ZL.setHTML($('#tdet'), ZL.Arena.side()); return; }
    if (isAs()) {
      const S = CUR(), E = R.trialFoes(S), m = asMe(), l = R.AS.tries - m.f, rw = R.asReward(S.n);
      ZL.setHTML($('#tdet'), `<h2>修羅場 第 ${S.n} 層<small>${S.name}</small></h2><div class="sc">${envOf(S)}
        <div class="gd"><div class="h">敵軍<small>Lv${S.lv} · 每人 ${fmt(E[1].troops)} 兵 · ${R.FORMS[S.form].n}</small>${ZL.formI(S.form)}</div><div class="us">${E.map((u, i) => ZL.unitChip(u, i, { short: 1 })).join('')}</div></div>
        <p class="tip3">${S.tip}</p><div class="goal"><div><span class="y">★</span><span>通過這一層</span><span class="rw">${ZL.rw(rw)}</span></div>${m.sk ? `<div><span class="y">★</span><span>上週實力，從第 ${m.sk + 1} 層開始</span><span class="rw">第一場一起領</span></div>` : ''}</div>
        </div>
        <div class="ft"><button class="btn red" data-a="prep" ${l > 0 ? '' : 'disabled'}>${l > 0 ? `配將出戰（還能輸 ${l} 次）` : '今天的機會用完了，明天再來'}</button></div>`); return;
    }
    const S = R.TRIALS[sel - 1], v = V(), top = R.trialTop(v), n = stars(sel), E = R.trialFoes(S), goal = R.trialGoal(S), f = fails(sel);
    ZL.setHTML($('#tdet'), `<h2>第 ${S.n} 關　${S.name}</h2><div class="sc">${envOf(S)}
      <div class="gd"><div class="h">敵軍<small>Lv${S.lv} · 每人 ${fmt(E[0].troops)} 兵 · ${S.form ? R.FORMS[S.form].n : '沒有陣形'}</small>${S.form ? ZL.formI(S.form) : ''}</div><div class="us">${E.map((u, i) => ZL.unitChip(u, i, { short: 1 })).join('')}</div></div>
      ${sel <= top ? dropHTML(sel, v) : ''}<p class="tip3">${S.tip}</p>
      <div class="goal g3">${goal.map((t, i) => `<div><span class="${n > i ? 'y' : 'n'}">★</span><span>${t}</span></div>`).join('')}</div>${n < 3 ? `<div class="gdr"><small>${n ? `第 ${n + 1} 顆星` : '首次通關'}</small><span class="rw">${ZL.rw(R.trialReward(S, n + 1))}</span></div>` : ''}
      ${n > 0 || f >= 3 ? `<p class="hint2"><b class="au">軍師</b>　${S.hint}</p>` : f ? `<p class="hint2">再輸 ${3 - f} 次，軍師會給你提示</p>` : ''}</div>
      <div class="ft"><button class="btn red" data-a="prep" ${sel > top + 1 ? 'disabled' : ''}>${sel > top + 1 ? '先通過前一關' : (n ? '再次挑戰' : '配將出戰') + (sel > R.TRIAL_FREE ? `（還能輸 ${R.TRIAL_FAILS - R.trialFail(v, ZL.now()).n} 次）` : '')}</button></div>`);
  }

  /* ---------- 配將 ---------- */
  /** 討伐的頭目：一張大卡 */
  const bossSlot = (S, u) => `<div class="slot fill bzc"><img class="im" src="${ZL.Boss.pic(S.bz)}" alt=""><span class="role ld">${S.dead ? '殘部' : ['第一階段', '第二階段', '狂暴'][S.ph]}</span><span class="bt"><b>${u.name}<small>Lv${u.lv}</small></b><span class="tcs">${u.tac.map(t => ZL.tacI(t.id, { a: `data-tip="${t.id}:10"` })).join('')}</span><span class="n"><span>${ZL.tyI(u.tp)}剩 ${fmt(S.dead ? 0 : u.troops)}</span></span></span></div>`;
  const foeSlot = (u, i) => `<div class="slot fill ${/^影/.test(u.name) ? 'shade ' : ''}${u.aw ? 'awk ' : ''}${R.GEN[u.id] ? 's' + R.GEN[u.id].s : 's3'}"><img class="im" src="${ZL.unitImg(u)}" alt=""><span class="role${i ? '' : ' ld'}">${i ? '副將' : '主將'}</span><span class="bt"><b>${u.name}</b><span class="tcs">${u.tac.map(t => ZL.tacI(t.id, { lv: t.lv, a: `data-tip="${t.id}:${t.lv}"` })).join('')}</span><span class="n"><span>${ZL.tyI(u.tp)}${ZL.short(u.troops)}</span></span></span></div>`;
  function prep() {
    const S = CUR(), v = V(), c = R.costOf(g), mx = R.trialCost(S, v), now = ZL.now(), gone = S.bz ? R.bzMe(v, now).g : {}, ban = S.bz ? R.bzBan(v, S, g, now) : R.trialBan(v, S, g), shut = S.bz && (!R.bzLive(now) ? `${R.BZ.h0}:00 開打` : R.bzMe(v, now).n >= R.BZ.tries ? '今天打完了' : ''), E = R.trialFoes(S), vs = R.formVs(fm, S.form), sn = R.simN(v);
    const l = S.lim || {}, okG = id => { const G = R.GEN[id]; return !(l.tp && G.tp !== l.tp) && !(l.star && G.s > l.star) && !(l.fac && G.f !== v.fac); };
    const own = Object.keys(v.gens).filter(okG).sort((a, b) => !!gone[a] - !!gone[b] || R.GEN[b].s - R.GEN[a].s || (v.gens[b].exp || 0) - (v.gens[a].exp || 0));
    ZL.setHTML($('#tprep'), `<div class="in"><div class="hd"><button class="bk2" data-a="back" aria-label="返回">‹</button><h3>${head(S)}</h3>${envOf(S)}${ST && S.rule ? `<p class="qrule">${S.rule}</p>` : ''}</div>
      <div class="duel"><div class="side"><h5>我軍 每人 ${fmt(S.tr)} 兵<span class="dim">不會損兵</span></h5><div class="tms" id="tMine">${g.map((id, i) => ZL.slotHTML(v, id, i, { pick: pick === i, rm: true })).join('')}</div></div><div class="vs">VS</div>
      <div class="side f"><h5>敵軍 Lv${S.lv} · ${S.form ? R.FORMS[S.form].n : '沒有陣形'}${S.form ? ZL.formI(S.form) : ''}</h5><div class="tms" style="grid-template-columns:repeat(${E.length},1fr)">${S.bz ? bossSlot(S, E[0]) : E.map(foeSlot).join('')}</div></div></div>
      <div class="ctl">${ZL.formBtn(fm, 'data-a="form"')}${vs ? `<div class="fxs"><span class="${vs > 0 ? 'g' : 'b'}">${vs > 0 ? '剋制敵陣' : '被敵陣剋制'}</span></div>` : ''}${ZL.costHTML(c, mx)}${S.duel ? ZL.duelHTML(R.trialUnits(v, g, S.tr).filter(Boolean), E) : ''}
        ${S.bz ? `<div class="bzwk">${R.bzWeak(v, S.bz, g, fm, S.ph).l.map(w => `<div class="${w.ok ? 'ok' : ''}"><i></i><span>${w.s}</span><em>+${Math.round(w.v * 100)}%</em></div>`).join('')}${S.bz === 'nian' ? `<div class="fcx${S.fc ? ' ok' : ''}"><img src="assets/item/baozhu.webp" alt=""><span>爆竹</span><button data-a="fc-" ${S.fc ? '' : 'disabled'}>－</button><b>${S.fc || 0}</b><button data-a="fc+" ${(S.fc || 0) < fcMax(S) ? '' : 'disabled'}>＋</button><em>+${Math.round((S.fc || 0) * R.EV.fcDmg * 100)}%</em></div>` : ''}</div>` : ''}
        ${S.bz ? '' : sim ? `<div class="odd" style="margin:0"><div class="big" style="color:${oc(sim.win)}">${Math.round(sim.win * 100)}<small>%</small></div><div class="bar3"><i style="width:${sim.win * 100}%;background:#58c98a"></i><i style="width:${sim.draw * 100}%;background:#8d94a8"></i><i style="width:${sim.lose * 100}%;background:#d8553f"></i></div><span>推演 ${sim.n} 場${S.survive ? ' · 守住也算贏' : ` · 剩 ${Math.round(sim.keep * 100)}% 兵`}${sim.win < 0.5 ? `<br>${sim.draw > 0.3 ? '常常打不完，傷害不夠' : sim.whyLose.morale > sim.whyLose.lead ? '多半是士氣先崩' : '多半是主將先倒'}` : ''}</span></div>` : ''}
        <div class="simr">${S.bz && sim ? `<button class="bzgs" data-a="sim"><b><small>平均打掉</small>${fmt(sim.d)}</b><span>一人份的 ${Math.round(sim.d / sim.share * 100)}% · 撐 ${sim.r.toFixed(1)} 回合</span></button>` : `<button class="btn ghost" data-a="sim" ${ban ? 'disabled' : ''}>${ZL.SVG.sand.replace('<svg', '<svg width="19" height="19"')}${S.bz ? '推演傷害' : sn ? `推演 ${sn} 場` : '沙盤推演'}</button>`}${ST && !S.duel && !S.bz ? '' : `<button class="btn ghost" data-a="adv" ${shut ? 'disabled' : ''}>軍師<em>${ZL.Advisor.left()}</em></button>`}</div>
        ${ban ? `<p class="warn">${ban}</p>` : ''} <button class="btn red" data-a="go" ${ban || busy || shut ? 'disabled' : ''}>${busy ? '交戰中' : shut || '開戰'}</button></div>
      <div class="plr"><div class="rowx" id="tPool">${own.map(id => ZL.cardOf(id, { cls: gone[id] ? 'gone' : g.includes(id) ? 'used' : '', tag: gone[id] ? '已出戰' : g.includes(id) ? '出戰' : '' })).join('') || '<p class="none">沒有符合這一關限制的武將</p>'}</div></div></div>`);
  }
  const oc = w => w >= 0.7 ? '#7fe6a8' : w >= 0.45 ? '#f3d27a' : w >= 0.2 ? '#ffab7d' : '#ff7f6b';
  function openPrep() {
    const v = V(), S = CUR();
    let o = null; try { o = JSON.parse(localStorage.getItem('zl-tl-' + N.uid) || 'null'); } catch (e) {}
    if (!g[0]) { const base = o && o.g.every(id => !id || v.gens[id]) ? o : { g: v.squads[0].g.slice(), fm: v.squads[0].fm }; g = base.g; fm = v.forms.includes(base.fm) ? base.fm : 'fangyuan'; }
    if (S.ban) g = g.map(id => S.ban.includes(id) ? null : id);
    if (S.bz) { const u = R.bzMe(v, ZL.now()).g; g = g.map(id => u[id] ? null : id); }
    if (S.lim) g = g.map(id => id && !R.trialBan(v, Object.assign({}, S, { lim: Object.assign({}, S.lim, { cost: 99 }) }), [id]) ? id : null);
    pick = g.indexOf(null) >= 0 ? g.indexOf(null) : null; sim = null; prep(); $('#tprep').classList.add('on'); SFX.whoosh(0.3); ZL.preBattle(g.map(id => id && ZL.awK(id, ZL.awake(id))).concat(R.trialFoes(S).map(u => R.GEN[u.id] ? ZL.awK(u.id, u.aw) : u.id)).filter(id => id && R.GEN[id.replace(/:[xn6]$/, '')]), S.terr);
  }
  /** 手上能丟的爆竹 */
  const fcMax = S => { const x = S.bz === 'nian' && R.evView(V(), ZL.now()); return x ? Math.min(R.EV.fcMax, x.fc) : 0; };
  const closePrep = () => { $('#tprep').classList.remove('on'); $('#tprep')._h = ''; ST = null; if (ch >= AV && V()) setTimeout(all, 30); };
  const keep = () => { try { localStorage.setItem('zl-tl-' + N.uid, JSON.stringify({ g, fm })); } catch (e) {} };

  /* ---------- 開戰與結果 ---------- */
  async function fight() {
    if (busy) return; busy = true; keep(); prep(); SFX.drum();
    const S = CUR(), story = ST && !S.duel && !S.bz ? ST : null; let r;
    try { r = await N.call(S.bz ? 'boss' : S.duel ? 'arena' : story ? 'story' : S.as ? 'asura' : 'trial', S.bz ? { g, fm, fc: S.fc || 0 } : S.duel ? { to: S.duel, g, fm, dl: ZL.SET.duel ? 1 : 0 } : { n: S.as ? S.n : sel, g, fm }); } catch (e) { ZL.toast(e.message || '出戰失敗'); busy = false; prep(); return; }
    busy = false; ZL.apply(); if (!story && !S.as && !S.duel && !S.bz) setFail(sel, r.win ? 0 : fails(sel) + 1);
    const b = Object.assign({ kind: 'trial', name: S.name, title: head(S) }, r);
    await ZL.Battle.play(Object.assign({}, b, story ? { win: r.real } : null), { silent: true, lock: true });      // 一定要整場看完，只能調速度
    if (story && r.win) { closePrep(); ZL.renderRes(); await ZL.Story.win(S, r); return; }
    if (S.bz) { if (b.kill && S.bz === 'nian') await ZL.Fest.gone(); bossResult(S, b); return; } result(S, b);
  }
  /** 討伐的結果：打掉多少、累積到第幾階、頭目還剩多少 */
  function bossResult(S, b) {
    document.querySelectorAll('.res').forEach(x => x.remove()); const x = Object.assign({}, b, R.unpackBattle(b)), el = document.createElement('div'), left = b.left, hp0 = Math.min(100, (b.hp + (S.dead ? 0 : b.kill ? b.d[0].start : b.dm)) / b.max * 100), hp1 = b.hp / b.max * 100, top = R.BZ_TIER[R.BZ_TIER.length - 1][0], got = {}; b.got.forEach(r => { for (const k in r) got[k] = (got[k] || 0) + r[k]; });
    el.className = 'res bzres ' + (b.kill ? 'win' : 'hit'); el.innerHTML = `<div class="bx glass">${ZL.Share.btn('', 'data-r="share"')}<i class="bzim" style="background-image:url(${ZL.Boss.pic(S.bz)})"></i><h2 class="br">${b.kill ? '討伐成功' : '打掉'}</h2><div class="num2"><b>0</b></div>${b.kill ? `<p class="xsay">最後一擊！${S.name}倒下了，去討伐頁領擊破獎</p>` : S.dead ? `<p class="xsay">${S.name}已經倒下，這一場只算個人的傷害</p>` : `<div class="hpl"><div class="bar"><u style="width:${hp0.toFixed(2)}%"></u><i style="width:${hp1.toFixed(2)}%"></i></div><span>${S.name}剩 ${fmt(b.hp)}（${Math.ceil(hp1)}%）</span></div>`}
      ${b.got.length ? `<div class="rw">${ZL.rw(got)}</div>` : ''}<div class="tl2">${b.fu ? `<span>福氣 <b>+${b.fu}</b></span>` : ''}<span>今天累積 <b>${fmt(b.tot)}</b></span><span>全服第 <b>${b.rank}</b> 名</span><span>${b.tier < R.BZ_TIER.length ? `再打 ${fmt(Math.max(1, Math.round(b.share * R.BZ_TIER[b.tier][0]) - b.tot))} 拿 <em class="rw">${ZL.rw(R.BZ_TIER[b.tier][1])}</em>` : '個人獎勵全拿到了'}</span></div>
      <div class="an"><div class="ana"><div>${ZL.dmgHTML(b.a, x.stat[0], '每個人的傷害')}</div><div>${ZL.factorHTML(x, 0)}</div></div></div></div>
      <div class="row"><button class="btn ghost" data-r="replay">看戰鬥</button>${left > 0 ? `<button class="btn ghost" data-r="adj">換三個人再打（剩 ${left} 次）</button>` : ''}<button class="btn gold" data-r="next">回討伐頁</button></div></div>`;
    $('#stage').appendChild(el); const nb = el.querySelector('.num2 b'), t0 = performance.now(); (function f(t) { const k = Math.min(1, Math.max(0, (t - t0) / 850)); nb.textContent = fmt(Math.round(b.dm * (1 - Math.pow(1 - k, 3)))); if (k < 1 && el.isConnected) requestAnimationFrame(f); })(t0);
    SFX.drum(); setTimeout(() => { if (!el.isConnected) return; const [mx, my] = ZL.mid(); if (b.kill) ZL.pop(mx, my - 90, 150, '255,190,100', { k: 1.4 }); else FX.spark(mx, my - 90, 46, '255,214,120', [4, 12]); FX.shake = b.kill ? 16 : 7; if (b.kill) SFX.gong(); else SFX.chime(3); }, 820);
    el.onclick = e => { const a = e.target.closest('[data-r]'); if (!a) return; if (a.dataset.r === 'share') { ZL.Share.open(ZL.Share.boss(S, b)); return; } SFX.tap(); el.remove(); const k = a.dataset.r; if (k === 'replay') ZL.Battle.play(b, { silent: true }).then(() => bossResult(S, b)); else if (k === 'adj') { ST = R.bzStage(N.bz); ST.fc = Math.min(S.fc || 0, fcMax(ST)); g = [null, null, null]; pick = 0; sim = null; prep(); } else { closePrep(); ZL.go('map'); ZL.Boss.open(b.kill ? 'gift' : 'rank'); } };
  }
  function result(S, b) {
    document.querySelectorAll('.res').forEach(x => x.remove());
    const x = Object.assign({}, b, R.unpackBattle(b)), el = document.createElement('div'), story = ST && !S.duel ? ST : null, last = story || (!S.as && S.n >= R.TRIALS.length); const mvp = ZL.Battle.mvp(b.a, x.stat && x.stat[0], b.win); el.className = 'res ' + (mvp ? 'two ' : '') + (b.win ? 'win' : 'lose');
    b.got = (b.got || []).concat(b.xj ? [{ bag: { [b.xj]: 1 } }] : []); if (b.xj) b.xj = null; const got = {}; b.got.forEach(r => { for (const k in r) if (k === 'bag') { got.bag = got.bag || {}; for (const i in r.bag) got.bag[i] = (got.bag[i] || 0) + r.bag[i]; } else if (typeof r[k] === 'number') got[k] = (got[k] || 0) + r[k]; else got[k] = r[k]; });
    el.innerHTML = `${mvp}<div class="bx${mvp ? '' : ' glass'}">${b.win ? ZL.Share.btn('', 'data-r="share"') : ''}<h2 class="br">${story ? '落敗' : S.duel && b.win ? '得勝' : b.win ? '通關' : b.draw ? '僵持' : '敗北'}</h2>${story ? `<p class="xsay">？？？：「${ZL.Story.lose(S.n - 1)}」</p>` : ''}${S.duel ? `<p class="xsay">${b.win ? `升到第 ${b.rank} 名` : b.draw ? '打成平手，名次不變' : '名次不變'}　·　今天還能挑戰 ${b.left} 次</p>` : b.win && S.as ? `<p class="xsay">目前第 ${b.rank} 名${b.rank > 1 ? '，再往上爬' : '，沒有人比你高'}</p>` : b.win ? `<div class="stx">${[1, 2, 3].map(i => b.star >= i ? `<u style="animation-delay:${0.15 + i * 0.22}s">★</u>` : '★').join('')}</div>` : ''}
      ${b.got.length ? `<div class="rw">${ZL.rw(got)}</div>` : ''}<p class="dim" style="font-size:13px;margin-top:3px">出戰武將經驗 +${b.exp}${S.as && !b.win ? `　·　今天還能輸 ${b.left} 次` : ''}${b.win && !S.as && !S.duel && b.star < 3 ? `　·　三星條件：${R.trialGoal(S)[b.star]}` : ''}</p>
      <div class="an"><p class="why">${ZL.verdict(x, 0)}</p><div class="ana" style="margin-top:9px"><div>${ZL.dmgHTML(b.a, x.stat[0], '我軍傷害')}</div><div>${ZL.factorHTML(x, 0)}</div></div></div>
      <div class="row"><button class="btn ghost" data-r="replay">看戰鬥</button>${S.duel && (b.win || !b.left) ? '' : '<button class="btn ghost" data-r="adj">調整隊伍</button>'}${S.duel ? (b.win || !b.left ? '<button class="btn gold" data-r="next">回演武場</button>' : '<button class="btn gold" data-r="again">再戰</button>') : b.win && S.as ? '<button class="btn gold" data-r="next">再上一層</button>' : S.as && b.left <= 0 ? '<button class="btn gold" data-r="next">明天再來</button>' : b.win && !last ? '<button class="btn ghost" data-r="again">再打一次</button><button class="btn gold" data-r="next">下一關</button>' : '<button class="btn gold" data-r="again">再戰</button>'}</div></div>`;
    $('#stage').appendChild(el); el.querySelectorAll('.rw em').forEach((e, i) => e.style.setProperty('--i', i)); if (ZL.fades) ZL.fades();
    if (b.win) { SFX.gong(); { const h = el.querySelector('h2'), bb = el.querySelector('.bx').getBoundingClientRect(), [mx, my] = mvp ? [bb.left / ZL.V.s + h.offsetLeft + h.offsetWidth / 2, bb.top / ZL.V.s + h.offsetTop + h.offsetHeight / 2] : [ZL.mid()[0], ZL.mid()[1] - 100]; setTimeout(() => el.isConnected && ZL.pop(mx, my, 60, '255,205,105', { k: .7 + .15 * (b.star || 1) }), 120); } for (let i = 1; i <= b.star; i++) setTimeout(() => { SFX.chime(i + 1); const u = el.querySelectorAll('.stx u')[i - 1]; if (!u) return; const [mx, my] = ZL.stagePos(u); FX.spark(mx, my, 30, '255,214,120', [3, 11]); }, 200 + i * 220); FX.shake = 8; } else SFX.bad();
    el.onclick = e => { const a = e.target.closest('[data-r]'); if (!a) return; if (a.dataset.r === 'share') { ZL.Share.open(ZL.Share.trial(S, b)); return; } SFX.tap(); el.remove(); const k = a.dataset.r;
      if (k === 'again') fight(); else if (k === 'adj') { sim = null; prep(); } else if (k === 'replay') ZL.Battle.play(b, { silent: true }).then(() => result(S, Object.assign({}, b, { got: [] })));
      else if (S.as || S.duel) { closePrep(); all(); }
      else { sel = S.n + 1; ch = Math.floor((sel - 1) / 10); closePrep(); all(); } };
    chaps(); path(); detail();
  }

  $('#tchap').onclick = $('#tspec').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.lk) { SFX.tap(); ZL.toast(`通過第 ${b.dataset.lk} 關就會開放`); return; } ch = +b.dataset.c; if (ch === AR) { N.watchAr(); SFX.tap(); all(); return; } if (ch === AV) { N.watchAs(); SFX.tap(); all(); return; } sel = Math.min(ch * 10 + 10, Math.max(ch * 10 + 1, R.trialTop(V()) + 1)); SFX.tap(); all(); };
  $('#tpath').onclick = e => { const q = e.target.closest('[data-ar]'); if (q && !q.disabled) { ZL.Arena.click(q.dataset.ar); return; } const b = isAs() ? null : e.target.closest('.nd'); if (!b) return; sel = +b.dataset.n; SFX.tap(); path(); detail(); };
  $('#tpath').addEventListener('click', e => { if (!e.target.closest('[data-a=asclaim]')) return; SFX.tap(); N.call('asClaim', {}).then(x => { ZL.apply(); ZL.gain(x.r, { t: `第 ${x.rank} 名`, s: `上週的修羅場 · ${x.of} 人上榜` }); all(); }).catch(er => ZL.toast(er.message)); });
  $('#tdet').addEventListener('click', e => { const q = e.target.closest('[data-ar]'); if (q) { ZL.Arena.click(q.dataset.ar); return; } if (e.target.closest('[data-a=prep]')) openPrep(); });
  $('#tprep').addEventListener('click', e => {
    const eq = e.target.closest('[data-eq]'); if (eq) { const [id, k] = eq.dataset.eq.split(','); SFX.tap(); if (V().squads.some(s => s.st !== 'home' && s.g.includes(id))) ZL.toast('他正在外面，回城才能換戰法'); else ZL.pickTac(id, +k, () => { sim = null; prep(); }); return; }
    const rm = e.target.closest('[data-rm]'); if (rm) { g[+rm.dataset.rm] = null; pick = +rm.dataset.rm; sim = null; SFX.tap(); prep(); return; }
    const c = e.target.closest('#tPool .card'); if (c) { const id = c.dataset.id, j = g.indexOf(id); if (c.classList.contains('gone')) { ZL.toast(`${R.GEN[id].n} 今天已經出戰過了`); return; } if (j >= 0) { if (pick !== null && pick !== j) [g[j], g[pick]] = [g[pick], g[j]]; else g[j] = null; pick = null; } else { const i = pick !== null ? pick : g.indexOf(null); if (i < 0) { ZL.toast('先點一個位置再換人'); return; } g[i] = id; pick = g.indexOf(null) >= 0 ? g.indexOf(null) : null; } sim = null; SFX.chime(2); prep(); return; }
    const s = e.target.closest('#tMine .slot'); if (s) { const i = +s.dataset.s; if (pick !== null && pick !== i && g[pick] && g[i]) { [g[pick], g[i]] = [g[i], g[pick]]; pick = null; sim = null; SFX.chime(2); } else pick = pick === i ? null : i; SFX.tap(); prep(); return; }
    const a = e.target.closest('[data-a]'); if (!a || a.disabled) return;
    if (a.dataset.a === 'back') { SFX.tap(); const st = ST; closePrep(); if (st && st.bz) { ZL.go('map'); ZL.Boss.open('weak'); } else if (st && !st.duel) ZL.Story.open(); }
    else if (a.dataset.a === 'form') { SFX.tap(); ZL.pickForm(fm, f => { fm = f; sim = null; prep(); }, CUR().form); }
    else if (a.dataset.a === 'sim' && CUR().bz) { const v = V(), S = CUR(); sim = Object.assign(R.bzGuess(v, S, g, fm, Math.max(12, Math.min(60, R.simN(v))), (Math.random() * 1e9) | 0), { share: N.bz.max / N.bz.n }); SFX.chime(2); prep(); }
    else if (a.dataset.a === 'sim') { const v = V(), S = CUR(), n = R.simN(v); if (!n) { ZL.toast('先在主城蓋「軍機處」，就能推演勝率'); return; } sim = R.simulate(R.trialUnits(v, g, S.tr), R.trialFoes(S), Object.assign(R.trialOpt(S, fm), S.duel ? { duel: R.duelOpt(ZL.SET.duel, ZL.now()) } : null), n, (Math.random() * 1e9) | 0); if (S.survive) { sim.win += sim.draw; sim.draw = 0; } SFX.chime(2); prep(); }
    else if (a.dataset.a === 'adv') { SFX.tap(); ZL.Advisor.open(CUR(), (ng, nf) => { g = [0, 1, 2].map(i => ng[i] || null); fm = nf; pick = null; sim = null; prep(); }); }
    else if (a.dataset.a === 'duel') { ZL.SET.duel = !ZL.SET.duel; ZL.saveSet(); if (ZL.SET.duel) { SFX.drum(); SFX.clang(); const P = R.DUEL; ZL.toast(`贏了士氣 +${P.win}、傷害 +${P.dmg * 100}%；輸了折兵 ${P.cut * 100}%、士氣 -${P.lose}`); } else SFX.tap(); sim = null; prep(); }
    else if (a.dataset.a === 'fc-' || a.dataset.a === 'fc+') { const S = CUR(); S.fc = Math.max(0, Math.min(fcMax(S), (S.fc || 0) + (a.dataset.a === 'fc+' ? 1 : -1))); if (a.dataset.a === 'fc+') { SFX.clang(); const [x, y] = ZL.stagePos(a); FX.spark(x, y, 16, '255,190,90', [2, 8]); } else SFX.tap(); sim = null; prep(); }
    else if (a.dataset.a === 'go') fight();
  });
  let sig = '';
  const signature = () => { const v = V(); return JSON.stringify([ch, sel, v.trial.s, v.fac, v.as, v.trial.fd, ch === AR && [v.ar, N.ar && N.ar.rev]]); };
  const all = () => { if (!V()) return; if (!sel) { sel = Math.min(R.TRIALS.length, R.trialTop(V()) + 1); if (ch < AV) ch = Math.floor((sel - 1) / 10); } sig = signature(); chaps(); path(); detail(); };
  N.on(w => { if (w === 'bz' && ST && ST.bz && $('#tprep').classList.contains('on') && !busy && !document.querySelector('.res') && !document.body.classList.contains('battling')) { const S = R.bzStage(N.bz); if (S.bz === ST.bz) { S.fc = ST.fc; ST = S; prep(); } } });
  N.on(w => { if (ZL.page === 'trial' && ((w === 'as' && isAs()) || (w === 'ar' && isAr() && !document.querySelector('.res')))) all(); });
  ZL.Trial = { show(on) { if (on) { N.watchDay(); if (ch === AV) N.watchAs(); if (ch === AR) N.watchAr(); all(); ZL.Day.card(); } else { closePrep(); ZL.Day.close(); } }, refresh() { if (signature() !== sig) all(); ZL.Day.card(); }, asura() { ch = AV; N.watchAs(); ZL.go('trial'); all(); }, arena() { ch = AR; N.watchAr(); ZL.go('trial'); all(); }, again: () => all(), duel(S) { ZL.go('trial'); ST = S; openPrep(); }, boss(S) { ZL.go('trial'); ST = S; openPrep(); }, open(n) { sel = n; ch = Math.floor((n - 1) / 10); ZL.go('trial'); }, story(S) { ZL.go('trial'); ST = S; openPrep(); } };
})();
