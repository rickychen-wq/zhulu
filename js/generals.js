/* 武將：收藏、加點、戰法、突破與傳承；戰法庫 */
(function () {
  const { $, fmt, SFX, FX, GI } = ZL, R = window.ZLR, N = ZL.Net, F = ZL.FACTIONS, ids = Object.keys(R.GEN);
  let mode = 'gen', filter = 'all', cur = null, tab = 'st', edit = null, tcur = null, tf = 'all';
  const V = () => ZL.view;
  const call = (op, a, ok) => N.call(op, a).then(r => { ZL.apply(); ok && ok(r); all(); ZL.renderRes(); }).catch(e => ZL.toast(e.message || '操作失敗'));
  const burst = (n = 60) => { const b = $('#gdetail'), [x, y] = ZL.stagePos(b); ZL.pop(x - b.offsetWidth * .24, y - 10, n, '255,205,105', { k: n > 100 ? 1.1 : n > 70 ? .8 : .6, up: n > 100 }); };

  /* ---------- 左邊：清單 ---------- */
  function bar() {
    const v = V(), b = (k, n, on) => `<button data-f="${k}" class="${on ? 'on' : ''}">${n}</button>`;
    ZL.setHTML($('#gfilter'), mode === 'gen'
      ? [['all', '全部'], ['wei', '魏'], ['shu', '蜀'], ['wu', '吳'], ['qun', '群']].map(([k, n]) => b(k, n, filter === k)).join('') + `<span class="sp">${Object.keys(v.gens).length}/${ids.length}</span><button class="sw" data-m="tac">戰法庫</button>`
      : [['all', '全部'], ['act', '主動'], ['chase', '追擊'], ['cmd', '指揮'], ['pas', '被動']].map(([k, n]) => b(k, n, tf === k)).join('') + '<button class="sw" data-m="gen" style="margin-left:auto">武將</button>');
  }
  function list() {
    const v = V(), el = $('#glist'); el.classList.toggle('tl', mode === 'tac');
    if (mode === 'gen') {
      const lv = id => v.gens[id] ? R.genLv(v.gens[id].exp) : 0, rows = ids.filter(id => filter === 'all' || R.GEN[id].f === filter).sort((a, b) => !!v.gens[b] - !!v.gens[a] || R.GEN[b].s - R.GEN[a].s || lv(b) - lv(a));
      if (!cur) cur = v.squads[0].g[0] || rows[0];
      ZL.setHTML(el, rows.map(id => ZL.cardOf(id, { cls: id === cur ? 'sel' : '' })).join(''));
    } else {
      const Q = { S: 0, A: 1, B: 2 }, rows = R.LEARN.filter(t => tf === 'all' || R.TAC[t].t === tf).sort((a, b) => !!v.tac[b] - !!v.tac[a] || Q[R.TAC[a].q] - Q[R.TAC[b].q] || (v.tac[b] || 0) - (v.tac[a] || 0));
      if (!tcur) tcur = rows[0];
      ZL.setHTML(el, rows.map(t => { const own = v.tac[t], o = own && R.tacOwner(v, t); return `<button class="tci${t === tcur ? ' sel' : ''}${own ? '' : ' off'}" data-t="${t}">${ZL.tacI(t, { lv: own, c: own ? '' : 'off' })}<b>${R.TAC[t].n}</b><span>${own ? (o ? R.GEN[o].n + '裝著' : '閒置中') : '還沒學會'}</span></button>`; }).join(''));
    }
  }

  /* ---------- 右邊：武將詳情 ---------- */
  function art(id, aw) {
    const d = $('#gdetail'), h = d.clientHeight || 360, w = parseFloat(getComputedStyle(d).width) || 460, box = Math.min(w * 0.44, 300), [fx, fy] = aw ? ZL.awF(id, aw) : ZL.FOCUS[id] || [0.5, 0.2], H = h * (aw === 6 ? 1.72 : aw ? 1.62 : 1.32), W = H * 2 / 3;
    return `height:${H.toFixed(0)}px;left:${Math.round(Math.max(98, box * 0.47) - fx * W)}px;top:${Math.round(h * 0.3 - fy * H)}px`;
  }
  const SN = ['武力', '智力', '統率', '速度'], SK = ['atk', 'int', 'def', 'spd'];
  /** 現在的四圍（突破前後各算一次，拿來演數字） */
  const numOf = id => { const g = V().gens[id], U = R.mkUnit(id, { lv: R.genLv(g.exp), up: g.up, pt: g.pt, troops: 1, gear: R.gearOf(V(), id) }, 0); return SK.map(k => Math.round(U[k])); };
  function stTab(id, g) {
    const lv = R.genLv(g.exp), mx = R.ptsOf(lv), pt = edit || g.pt, left = mx - pt.reduce((a, b) => a + b, 0), a = R.expFor(lv), b = R.expFor(lv + 1), bag = V().bag || {}, dirty = edit && edit.some((x, i) => x !== g.pt[i]), wash = edit && edit.some((x, i) => x < g.pt[i]);
    const ge = R.gearOf(V(), id), base = R.mkUnit(id, { lv, up: g.up, pt: [0, 0, 0, 0], troops: 1 }, 0), now = R.mkUnit(id, { lv, up: g.up, pt, troops: 1, gear: ge }, 0), top = Math.max(200, ...SK.map(k => now[k]));
    return `<div class="xpr"><div class="x1"><div><b>Lv${lv}</b><span>${lv >= R.LV_MAX ? '滿級' : `${fmt((g.exp || 0) - a)} / ${fmt(b - a)}`}</span></div><div class="pg"><i style="width:${lv >= R.LV_MAX ? 100 : (((g.exp || 0) - a) / (b - a) * 100).toFixed(1)}%"></i></div></div>${['bookS', 'bookL'].filter(k => bag[k] && lv < R.LV_MAX).map(k => `<button class="bk3" data-book="${k}" aria-label="讀${R.ITEMS[k].n}"><img src="assets/item/${k}.webp" alt=""><em>${bag[k]}</em></button>`).join('')}</div>
      ${SN.map((n, i) => `<div class="stat"><span>${n}</span><button class="bw" data-a="dmg"><div class="b"><i style="width:${base[SK[i]] / top * 100}%"></i><u style="left:${base[SK[i]] / top * 100}%;width:${(now[SK[i]] - base[SK[i]]) / top * 100}%"></u></div><small>${ZL.ST_D[i]}</small></button><em>${Math.round(now[SK[i]])}</em><div class="pm"><button data-pt="${i},-1" ${pt[i] ? '' : 'disabled'}>－</button><b>${pt[i] || ''}</b><button data-pt="${i},1" ${left > 0 ? '' : 'disabled'}>＋</button></div></div>`).join('')}
      <div class="ptb"><span>${mx ? `屬性點 <b>${left}</b>` : 'Lv5 開始有屬性點'}　政治 ${R.GEN[id].pol}</span>${mx ? `${dirty ? `<button class="btn ghost sm" data-a="undo">還原</button><button class="btn gold sm" data-a="save" style="margin-left:0">確定${wash ? ` <i class="coin"></i>${R.RESET_COIN}` : ''}</button>` : left > 0 ? '<button class="btn ghost sm" data-a="auto">推薦加點</button>' : ''}` : ''}</div>`;
  }
  function tacTab(id, g) {
    const v = V(), lv = R.genLv(g.exp), il = g.il || 1, gi = R.innate(id), cost = il < R.TAC_MAX ? R.tacUpCost(gi, il) : 0, busy = v.squads.some(s => s.st !== 'home' && s.g.includes(id));
    return `<div class="ptb"><span>${ZL.tpI}戰法點 <b class="au">${fmt(v.tp || 0)}</b></span><button class="btn ghost sm" data-a="dmg">傷害怎麼算</button></div>${busy ? '<p class="bad" style="font-size:13px">出征中，回城才能換戰法</p>' : ''}
      ${ZL.tacCard(gi, il, { btn: cost ? `<button class="btn ${v.tp >= cost ? 'gold' : 'ghost'} sm" data-inn="1" ${v.tp >= cost ? '' : 'disabled'}>升級 ${ZL.tpI}${cost}</button>` : '<span class="good">滿級</span>' })}
      ${[0, 1].map(i => { const t = (g.t || [])[i]; return lv < R.TAC_SLOT_LV[i] ? `<div class="tcard">${ZL.tacI(null, { lock: 'Lv' + R.TAC_SLOT_LV[i] })}<div class="h dim">第 ${i + 2} 個戰法<small>武將 Lv${R.TAC_SLOT_LV[i]} 開啟</small></div><p class="dim">讓他多出戰、去試煉練等，或用兵書</p></div>`
        : t ? ZL.tacCard(t, v.tac[t] || 1, { btn: `<button class="btn ghost sm" data-eq="${i}">更換</button>` }) : `<button class="tcard" data-eq="${i}">${ZL.tacI(null)}<div class="h">裝上戰法<small>第 ${i + 2} 格</small></div><p class="dim">從戰法庫選一個來搭配</p></button>`; }).join('')}${inhBox(id, g)}`;
  }
  /** 拆將魂：還沒學過就學會那個戰法，學過了就換成戰法點 */
  function inhBox(id, g) {
    const v = V(), so = Math.max(0, R.soulsOf(g)), t = R.INHERIT[id], T = R.TAC[t], has = v.tac[t]; if (!T) return '';
    return `<div class="blk inh"><h5>拆將魂<small>${R.GEN[id].n}的將魂 ${so} 個</small><button class="btn ghost sm" data-a="inh" ${so ? '' : 'disabled'}>${has ? '換戰法點' : '學戰法'}</button></h5><p>${has ? `「${T.n}」已經學會了，多的將魂可以換戰法點，一個換 ${ZL.tpI}${R.TAC_PTS[T.q]}` : `用 1 個將魂學會「${T.n}」，任何武將都能裝`}</p></div>`;
  }
  /** 拆之前問一次：將魂突破、升六星也要用，拆了拿不回來 */
  function askInh(id) {
    const v = V(), g = v.gens[id], so = R.soulsOf(g), T = R.TAC[R.INHERIT[id]], has = v.tac[R.INHERIT[id]], pt = R.TAC_PTS[T.q], up = g.up || 0, keep = R.S6_ON && R.GEN[id].s === 5 && up < R.S6 ? R.S6_SOUL + R.UP_COST.slice(up, R.UP_MAX).reduce((a, x) => a + x, 0) : up < R.UP_MAX ? R.UP_COST.slice(up, R.UP_MAX).reduce((a, x) => a + x, 0) : 0;
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3 class="askb">拆${R.GEN[id].n}的將魂</h3><p class="inp">${has ? `一個將魂換 ${ZL.tpI}<b>${pt}</b> 戰法點。` : `用 1 個將魂學會戰法「<b>${T.n}</b>」。`}拆掉就拿不回來。</p>${keep ? `<p class="inp ${so <= keep ? 'bad' : 'dim'}">他突破到頂${R.S6_ON && R.GEN[id].s === 5 && up < R.S6 ? '、再升六星' : ''}還要 ${keep} 個將魂，你現在有 ${so} 個。</p>` : ''}<div class="row6"><button class="btn ghost" data-k="no">先不要</button><button class="btn gold" data-n="1">${has ? `拆 1 個，換 ${pt} 點` : `學會「${T.n}」`}</button>${has && so > 1 ? `<button class="btn ghost" data-n="${so}">全拆，換 ${fmt(so * pt)} 點</button>` : ''}</div>`, e => {
      const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) { SFX.tap(); ZL.pickClose(); return; } if (!b.dataset.n) return;
      call('inherit', { g: id, n: +b.dataset.n }, r => { ZL.pickClose(); if (r.fresh) { SFX.gong(); FX.shake = 8; burst(110); ZL.toast(`學會新戰法「${R.TAC[r.t].n}」！到戰法頁幫武將裝上`); } else { SFX.chime(3); ZL.toast(`得到 ${r.tp} 戰法點`); } });
    });
  }
  function upTab(id, g) {
    const v = V(), up = g.up || 0, so = Math.max(0, R.soulsOf(g)), need = R.UP_COST[up], at = R.awakeAt(id);
    const six = R.isSix(g); return `${up >= R.UP_MAX ? ZL.Six.block(id, g) : ''}<div class="blk"><h5><img class="rimg" src="assets/ui/ic-soul.webp" alt="">將魂 ${Math.max(0, so)}</h5><p>重複抽到${R.GEN[id].n}就有。可以突破${R.S6_ON && R.GEN[id].s === 5 ? '、升六星' : ''}，也可以在「戰法」分頁拆來學戰法。</p></div>
      ${six ? '' : `<div class="blk"><h5>突破 <span class="gems">${[0, 1, 2, 3, 4].map(i => `<i class="${i < up ? 'on' : ''}${i === at - 1 && ZL.AWK[id] ? ' ax' : ''}"></i>`).join('')}</span><button class="btn ${up < R.UP_MAX && so >= need ? 'gold' : 'ghost'} sm" data-a="up" ${up >= R.UP_MAX || so < need ? 'disabled' : ''}>${up >= R.UP_MAX ? '滿階' : `突破（${need} 魂）`}</button></h5><p>目前 ${up} 階，全屬性 +${Math.round(up * R.UP_K * 100)}%${up < R.UP_MAX ? `；下一階 +${Math.round((up + 1) * R.UP_K * 100)}%` : ''}</p>${R.SKINS.includes(id) && ((v.skn || {})[id] || R.evOn(ZL.now())) ? `<button class="awp sknp${(v.skn || {})[id] ? ' got' : ''}" data-a="skin"><img src="assets/card/${id}-n.webp" alt=""><span><b class="${ZL.br(R.SKIN_N[id]).trim()}">${R.SKIN_N[id]}</b><small>${g.sk ? '新春造型，穿著中' : (v.skn || {})[id] ? '新春造型，已經有了' : '新春造型，年獸活動限定'}</small></span><em>${g.sk ? '換回來' : (v.skn || {})[id] ? '換上' : '去看看'}</em></button>` : ''}</div>`}${up < R.UP_MAX ? ZL.Six.block(id, g) : ''}`;
  }
  function detail() {
    const v = V(), d = $('#gdetail');
    if (mode === 'tac') return tacDetail();
    const id = cur, G = R.GEN[id], g = v.gens[id], f = F[G.f], bonds = ZL.BONDS.filter(b => b.need.includes(id)), aw = ZL.awake(id);
    d.style.setProperty('--frgb', f.rgb);
    d.classList.toggle('is6', aw === 6); d.innerHTML = `${aw === 6 ? '<div class="lv6"></div>' : ''}<img class="art${aw === 6 ? ' h6' : ''}${g ? '' : ' lock'}${aw ? ' awa' : ''}" src="${aw ? ZL.splash(id, aw) : `assets/gen/${GI[id].img}.webp`}" alt="${G.n}" style="${art(id, aw)}"><div class="shade"></div><button class="galb" data-a="gal" aria-label="看全身立繪"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
      <div class="cap"><h2 class="${ZL.br(G.n)}">${G.n}</h2><div class="tt"><span class="stars s${R.starOf(id, g && g.up)}">${'★'.repeat(R.starOf(id, g && g.up))}</span> <i>「${GI[id].title}」</i><br><span style="color:${f.color}">${f.full}</span> · ${ZL.TROOPS[G.tp]} · 統御 ${G.cost}</div><div class="shows">${g && ZL.Burst.has(id) ? '<button class="intro" data-a="intro">登場</button>' : ''}<button class="intro" data-demo="${id}">看大招</button></div></div>
      <div class="info">${g ? `<div class="tabs">${[['st', '屬性'], ['tac', '戰法'], ['eq', '兵器'], ['up', '突破']].map(([k, n]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="con">${tab === 'st' ? stTab(id, g) + (bonds.length ? `<div class="bonds">${bonds.map(b => `<span class="${b.need.every(n => v.gens[n]) ? 'on' : ''}">${b.name}：${b.need.filter(n => n !== id).map(n => R.GEN[n].n).join('、')}（${b.eff}）</span>`).join('')}</div>` : '') : tab === 'eq' ? ZL.Gear.tab(id, g) : tab === 'tac' ? tacTab(id, g) : upTab(id, g)}</div>`
        : `<div class="con">${SN.map((n, i) => `<div class="stat" style="grid-template-columns:32px 1fr 42px"><span>${n}</span><button class="bw" data-a="dmg"><div class="b"><i style="width:${G.st[i]}%"></i></div><small>${ZL.ST_D[i]}</small></button><em>${G.st[i]}</em></div>`).join('')}${ZL.tacCard(R.innate(id), 1)}<p class="hint2">還沒獲得，可以從「招募」取得</p><div class="bonds">${bonds.map(b => `<span>${b.name}：${b.need.filter(n => n !== id).map(n => R.GEN[n].n).join('、')}</span>`).join('')}</div></div>`}</div>`;
    if (aw === 6) live(id); else if (ZL.Live6) ZL.Live6.off();
  }
  /** 六星：底下鋪會動的立繪 */
  function live(id) { const e = $('#gdetail .lv6'); if (!e || !ZL.Live6) return; ZL.Live6.on(e, id, { box: () => { const m = art(id, 6).match(/-?[\d.]+/g).map(Number); return [m[1], m[2], m[0] * 2 / 3, m[0]]; } }); }
  function tacDetail() {
    if (ZL.Live6) ZL.Live6.off($('#gdetail .lv6')); $('#gdetail').classList.remove('is6');
    const v = V(), t = tcur, T = R.TAC[t], lv = v.tac[t] || 0, own = lv && R.tacOwner(v, t), cost = lv && lv < R.TAC_MAX ? R.tacUpCost(t, lv) : 0, d = $('#gdetail');
    d.style.setProperty('--frgb', { act: '196,80,47', chase: '47,127,184', cmd: '185,138,44', pas: '61,143,99' }[T.t]);
    d.innerHTML = `<div class="info" style="left:0;padding:14px 18px"><div style="display:flex;align-items:center;gap:14px">${ZL.tacI(t, { c: 'lg', lv: lv || 0 })}<div><h2 style="font:900 25px/1.2 var(--serif);color:var(--gold2)">${T.n}</h2><span class="dim" style="font-size:13.5px">${T.q} 級 · ${R.tacHead(t)}</span></div><span style="margin-left:auto;font-size:13.5px">${ZL.tpI}戰法點 <b class="au">${fmt(v.tp || 0)}</b></span></div>
      <div class="con"><div class="blk"><h5>${lv ? `目前 Lv${lv}` : 'Lv1 效果'}<span class="shows"><button class="intro" data-demo="t_${t}">看效果</button></span></h5><p style="color:#e6dcc4;font-size:14px">${ZL.tacTx(t, lv || 1)}</p></div>
      ${lv && lv < R.TAC_MAX ? `<div class="blk"><h5>Lv${lv + 1}</h5><p>${ZL.tacTx(t, lv + 1)}</p></div>` : !lv ? `<div class="blk"><h5>滿級效果</h5><p>${ZL.tacTx(t, 10)}</p></div>` : ''}
      <div class="blk"><h5>怎麼學</h5><p>${(T.from || []).length ? '拆一個' + T.from.map(g => R.GEN[g].n).join('或') + '的將魂（在他的「戰法」頁最下面）' : ''}${R.TRIALS.filter(s => s.rw && s.rw.tac === t).map(s => `${(T.from || []).length ? '；' : ''}通過試煉第 ${s.n} 關「${s.name}」`).join('')}</p></div></div>
      ${lv ? `<div style="display:flex;gap:9px;align-items:center"><span class="dim" style="font-size:13px">${own ? `${R.GEN[own].n}裝著` : '目前沒有人裝'}</span><button class="btn ghost sm" data-a="reset" style="margin-left:auto" ${lv > 1 ? '' : 'disabled'}>重置退 ${Math.floor(R.tacSpent(t, lv) * 0.8)} 點</button><button class="btn gold" data-a="tup" ${cost && v.tp >= cost ? '' : 'disabled'}>${cost ? `升級 ${ZL.tpI}${cost}` : '滿級'}</button></div>` : ''}</div>`;
  }

  /* ---------- 操作 ---------- */
  $('#gfilter').onclick = e => { const m = e.target.closest('[data-m]'), b = e.target.closest('[data-f]'); if (m) { mode = m.dataset.m; SFX.whoosh(0.25); all(); return; } if (b) { if (mode === 'gen') filter = b.dataset.f; else { tf = b.dataset.f; tcur = null; } SFX.tap(); all(); } };
  $('#glist').onclick = e => { const c = e.target.closest('[data-id]'), t = e.target.closest('[data-t]'); if (c) { cur = c.dataset.id; edit = null; } else if (t) tcur = t.dataset.t; else return; SFX.tap(); list(); detail(); };
  $('#gdetail').addEventListener('click', e => {
    if (tab === 'eq' && mode === 'gen' && ZL.Gear.genClick(e, cur)) return;
    const v = V(), g = v.gens[cur], b = e.target.closest('button'); if (mode === 'gen' && ((b && b.dataset.a === 'gal') || (!b && e.target.matches('.art,.shade')))) { ZL.Gal.open(cur, ZL.awake(cur)); return; } if (!b || b.disabled) return; const D = b.dataset;
    if (D.tab) { tab = D.tab; edit = null; SFX.tap(); detail(); return; }
    if (D.pt) { const [i, s] = D.pt.split(',').map(Number), left = R.ptsOf(R.genLv(g.exp)) - (edit || g.pt).reduce((a, x) => a + x, 0); edit = (edit || g.pt).slice(); edit[i] += s > 0 ? Math.min(5, left) : -Math.min(5, edit[i]); SFX.tap(); detail(); return; }
    if (D.book) { call('useItem', { id: D.book, g: cur, n: 1 }, r => { if (r.to > r.from) { SFX.gong(); burst(80); ZL.toast(`${R.GEN[cur].n} 升到 Lv${r.to}！`); } else SFX.chime(2); }); return; }
    if (D.inn) { call('tacUp', { g: cur }, r => { SFX.gong(); burst(); ZL.toast(`「${R.TAC[r.id].n}」升到 Lv${r.lv}`); }); return; }
    if (D.eq) { SFX.tap(); ZL.pickTac(cur, +D.eq, () => { burst(40); detail(); }); return; }
    const A = D.a; if (ZL.Six.click(A, cur)) return;
    if (A === 'dmg') { SFX.tap(); ZL.dmgHelp(cur); return; }
    if (A === 'intro') { SFX.tap(); ZL.Burst(cur, { note: `Lv${R.genLv(g.exp)}　將魂 ${R.soulsOf(g)}`, aw: ZL.awake(cur) }); return; }
    if (A === 'undo') { edit = null; detail(); } else if (A === 'auto') { const mx = R.ptsOf(R.genLv(g.exp)), left = mx - g.pt.reduce((a, x) => a + x, 0), s = R.GEN[cur].st, m = s[1] > s[0] ? 1 : 0; edit = g.pt.slice(); edit[m] += Math.round(left * 0.7 / 5) * 5; edit[2] += left - Math.round(left * 0.7 / 5) * 5; SFX.tap(); detail(); }
    else if (A === 'save') { const pt = edit; edit = null; call('addPt', { g: cur, pt }, () => { SFX.chime(3); burst(40); }); }
    else if (A === 'skin') { const id = cur; if ((V().skn || {})[id]) call('skin', { g: id, on: !V().gens[id].sk }, r => { SFX.chime(4); if (r.on) ZL.Burst(id, { aw: 'n', lv: 5, white: true, note: R.SKIN_N[id] }); }); else ZL.Fest.open('skin', id); }
    else if (A === 'up') { const id = cur, a = numOf(id); call('awaken', { g: id }, r => { const b = numOf(id), aw = ZL.AWK[id] ? R.awakeAt(id) : 0; ZL.Burst(id, { aw: aw && r.up > aw, rite: { to: r.up, aw, st: SN.map((n, i) => [n, a[i], b[i]]), next: aw && r.up === aw ? { aw: 1, white: true, lv: 5, note: '覺醒，從此換上新的模樣' } : null } }); }); }
    else if (A === 'inh') { SFX.tap(); askInh(cur); }
    else if (A === 'tup') call('tacUp', { t: tcur }, r => { SFX.gong(); burst(); ZL.toast(`「${R.TAC[r.id].n}」升到 Lv${r.lv}`); });
    else if (A === 'reset') call('tacReset', { t: tcur }, r => { SFX.tap(); ZL.toast(`重置完成，退回 ${r.back} 戰法點`); });
  });
  let sig = '';
  const signature = () => { const v = V(); return JSON.stringify([mode, filter, tf, cur, tab, tcur, v.gens, v.tac, v.tp, tab === 'eq' && [v.gear, v.bp], v.squads.map(s => s.g.join() + s.st), (v.bag || {}).bookS, (v.bag || {}).bookL]); };
  const all = () => { if (!V()) return; bar(); list(); detail(); sig = signature(); ZL.fades(); };
  ZL.Gen = { show(on) { if (on) all(); else { edit = null; if (ZL.Live6) ZL.Live6.off(); } }, refresh() { if (signature() !== sig) all(); }, open(id, t) { cur = id; mode = 'gen'; tab = t || tab; edit = null; if (ZL.page === 'gen') all(); else ZL.go('gen'); }, openTac(t) { tcur = t; mode = 'tac'; if (ZL.page === 'gen') all(); else ZL.go('gen'); }, at: () => [mode, cur, tab], nums: numOf };
  ZL.onResize(() => { if (ZL.page === 'gen' && V()) detail(); });
})();
