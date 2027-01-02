/* 兵器介面：武將頁的「兵器」分頁、單件詳情與強化、換裝視窗；行囊頁的兵器庫、鍛造、戰功商店 */
(function () {
  const { $, fmt, short, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, G = R.GEAR, V = () => ZL.view, SN = ['武力', '智力', '統率', '速度'];
  const Q = b => R.GQ[G[b].q], qn = b => `<b class="gn q${G[b].q}">${G[b].n}</b>`;
  const stTxt = s => s.map((v, i) => v ? `${SN[i]} +${Math.round(v * 10) / 10}` : '').filter(Boolean).join('  ');
  const call = (op, a, ok, no) => N.call(op, a).then(r => { ZL.apply(); ZL.renderRes(); ok && ok(r); ZL.tick(); }).catch(e => { ZL.toast(e.message || '操作失敗'); no && no(e); });
  /** 材料：夠不夠一眼看得出來 */
  const cost = c => { const v = V(), I = { coin: ['<i class="coin"></i>', v.coin || 0], xt: [ZL.xtI, v.xt || 0], bp: [ZL.bpI, v.bp || 0], 鐵: [ZL.ri('鐵', 'sm'), v.res.鐵], mr: [ZL.mrI, v.mr || 0] }; return `<span class="cst2">${Object.keys(c).filter(k => c[k]).map(k => `<span class="${I[k][1] < c[k] ? 'no' : ''}">${I[k][0]}${short(c[k])}</span>`).join('')}</span>`; };
  const can = c => { const v = V(); return (v.coin || 0) >= (c.coin || 0) && (v.xt || 0) >= (c.xt || 0) && (v.bp || 0) >= (c.bp || 0) && v.res.鐵 >= (c.鐵 || 0) && (v.mr || 0) >= (c.mr || 0); };
  const purse = () => { const v = V(); return `<div class="mats"><span>${ZL.bpI}圖紙 <b>${fmt(v.bp || 0)}</b></span><span>${ZL.xtI}玄鐵 <b>${fmt(v.xt || 0)}</b></span><span>${ZL.ri('鐵', 'sm')}鐵礦 <b>${short(v.res.鐵)}</b></span><span><i class="coin"></i><b>${fmt(v.coin || 0)}</b></span></div>`; };
  /** 這種兵器的效果說明。s＝神器星數、gid＝看誰穿 */
  function fxHTML(b, s, gid) {
    const B = G[b], sk = B.own ? R.ownK(s) : 1, m = {}, out = []; for (const k in B.m || {}) m[k] = Math.round(B.m[k] * sk * 1000) / 1000;
    if (Object.keys(m).length) out.push(`<p class="ef">${R.gmText(m)}</p>`); if (B.x) out.push(`<p class="ef">${R.tacText(B.x, 10)}</p>`);
    if (B.own) out.push(`<div class="sig${gid === B.own ? ' on' : ''}"><button class="see" data-demo="y_${B.own}">看效果</button><b>人器合一</b><span>只有${R.GEN[B.own].n}裝上才會發動</span><p>${R.tacText('y_' + B.own, (s || 1) * 2)}</p></div>`, ZL.Six.skills(b, s));
    if (B.set) { const S = R.SETS[B.set], n = gid ? R.gearOf(V(), gid).sets[B.set] || 0 : 0; out.push(`<div class="gset"><b>${S.n}套裝${gid ? ` ${n}/4` : ''}</b><p class="${n >= 2 ? 'on' : ''}"><em>2 件</em>${R.setText(B.set, 2)}</p><p class="${n >= 4 ? 'on' : ''}"><em>4 件</em>${R.setText(B.set, 4)}</p><p class="dim">${S.at === '夜晚' ? '19:00～07:00 打 Lv5 以上的地會掉' : S.at === '城池' ? '攻下城池一定會掉' : `打 Lv5 以上的${S.at}會掉`}</p></div>`); }
    return out.join('');
  }

  /* ================= 武將頁：兵器分頁 ================= */
  function tab(id, g) {
    const v = V(), eq = g.eq || [], E = R.gearOf(v, id), own = G['s_' + id], busy = v.squads.some(s => s.st !== 'home' && s.g.includes(id)), have = own && Object.keys(v.gear || {}).find(x => v.gear[x].b === 's_' + id);
    const slots = R.SLOTS.map((s, i) => { const it = eq[i] && v.gear[eq[i]]; return `<button class="gs" data-gs="${s}">${it ? ZL.gearOf(it, { c: 'lgx' }) : ZL.gearI(null, { c: 'lgx', ph: s })}<span>${it ? qn(it.b) : `<b class="dim">${R.SLOT_N[s]}</b>`}</span></button>`; }).join('');
    const sets = Object.keys(E.sets).filter(k => E.sets[k] >= 2);
    return `<div class="gsl">${slots}</div>${busy ? '<p class="warn">出征中，回城後才能換裝</p>' : ''}
      <div class="gsum"><span>${stTxt(E.st) || '還沒有穿兵器'}</span>${Object.keys(E.m).length ? `<small>${R.gmText(E.m)}</small>` : ''}</div>
      ${sets.map(k => `<div class="blk sl"><h5>${R.SETS[k].n}<small>${E.sets[k]}/4</small></h5><p>${R.setText(k, 2)}${E.sets[k] >= 4 ? '；' + R.setText(k, 4) : ''}</p></div>`).join('')}
      ${own ? (E.sig ? `<div class="sig on"><button class="see" data-demo="y_${id}">看效果</button><b>人器合一</b><span>${own.n} ${'★'.repeat(E.sig.s || 1)}</span><p>${R.tacText('y_' + id, (E.sig.s || 1) * 2)}</p></div>` : `<div class="sig" data-forge="s_${id}" role="button"><button class="see" data-demo="y_${id}">看效果</button><b>專屬神器</b><span>${own.n}${have ? '（未裝）' : ` ${ZL.bpI}${Math.min(30, v.bp || 0)}/30`}</span><p>${R.tacText('y_' + id, 2)}</p></div>`) : ''}
      <div class="ptb"><span class="dim">${R.gearN(v)} / ${R.GEAR_MAX} 件</span><button class="btn gold sm" data-a="best" style="margin-left:auto" ${busy ? 'disabled' : ''}>一鍵換裝</button></div>`;
  }
  /** 武將頁的點擊（由 generals.js 轉過來）。回傳 true＝處理掉了 */
  function genClick(e, gid) {
    const s = e.target.closest('[data-gs]'), f = e.target.closest('[data-forge]'), b = e.target.closest('[data-a=best]');
    if (s) { SFX.tap(); const g = V().gens[gid], id = (g.eq || [])[R.SLOTS.indexOf(s.dataset.gs)]; id ? menu(s, id, gid) : picker(gid, s.dataset.gs); return true; }
    if (f) { SFX.tap(); const h = Object.keys(V().gear || {}).find(x => V().gear[x].b === f.dataset.forge); h ? sheet(h, gid) : forgeSheet(f.dataset.forge); return true; }
    if (b) { call('wearBest', { g: gid }, r => { SFX.gong(); const [x, y] = ZL.stagePos($('#gdetail')); FX.spark(x, y, 60, '255,214,140', [4, 14]); ZL.toast(`換上 ${r.n} 件更好的`); }); return true; }
    return false;
  }

  /** 點穿在身上的兵器：在那一格下面跳出「卸下、更換、強化」。點別的地方就收起來 */
  function menu(el, id, gid) {
    const box = el.parentNode, was = box.querySelector('.gmn'), slot = el.dataset.gs; box.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); if (was) { const same = was.dataset.s === slot; was.remove(); if (same) return; }
    const out = V().squads.some(x => x.st !== 'home' && x.g.includes(gid)), m = document.createElement('div'); m.className = 'gmn'; m.dataset.s = slot; m.style.setProperty('--i', R.SLOTS.indexOf(slot));
    m.innerHTML = `${out ? '<p>出征中，回城後才能換裝</p>' : ''}<button data-m="off" ${out ? 'disabled' : ''}>卸下</button><button data-m="swap" ${out ? 'disabled' : ''}>更換</button><button data-m="up">強化</button>`; box.appendChild(m); el.classList.add('sel');
    const end = () => { m.remove(); if (!box.querySelector('.gmn')) el.classList.remove('sel'); document.removeEventListener('pointerdown', away, true); }, away = e => { if (!m.isConnected || !e.target.closest('.gmn, [data-gs]')) end(); }; document.addEventListener('pointerdown', away, true);
    m.onclick = e => { e.stopPropagation(); const b = e.target.closest('[data-m]'); if (!b || b.disabled) return; end(); SFX.tap(); if (b.dataset.m === 'off') off(id, gid); else if (b.dataset.m === 'swap') picker(gid, slot); else sheet(id, gid); };
  }
  /** 卸下：兵器回到行囊的兵器庫 */
  const off = (id, gid, ok) => { const b = V().gear[id].b; call('wear', { g: gid, s: G[b].s, id: null }, () => { ZL.toast(`卸下${G[b].n}，放回兵器庫了`); ok && ok(); }); };

  /* ================= 換裝視窗 ================= */
  function picker(gid, s, sel) {
    const v = V(), i = R.SLOTS.indexOf(s), g = v.gens[gid], cur = (g.eq || [])[i], ids = Object.keys(v.gear || {}).filter(x => G[v.gear[x].b].s === s).sort((a, b) => R.gearScore(v.gear[b], gid) - R.gearScore(v.gear[a], gid)); sel = sel || ids.find(x => x !== cur) || ids[0];
    const it = sel && v.gear[sel], ow = sel && R.gearOwner(v, sel), now = cur && v.gear[cur], d = it ? R.gearStat(it).map((x, k) => x - (now && sel !== cur ? R.gearStat(now)[k] : 0)) : null;
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>${R.GEN[gid].n} · ${R.SLOT_N[s]}<small>分數高的排前面</small></h3>${ids.length ? `<div class="gpk"><div class="gl">${ids.map(x => { const o = R.gearOwner(v, x); return `<button data-g="${x}" class="${x === sel ? 'on' : ''}">${ZL.gearOf(v.gear[x], { who: o })}</button>`; }).join('')}</div>
      <div class="gd2">${head(it)}<div class="scy">${lines(it, gid)}</div>${cur && cur !== sel ? `<p class="cmp">換上之後：${d.map((x, k) => Math.abs(x) >= .1 ? `<span class="${x > 0 ? 'good' : 'bad'}">${SN[k]} ${x > 0 ? '+' : ''}${Math.round(x * 10) / 10}</span>` : '').join('') || '四圍一樣'}</p>` : ''}<div class="row">${sel === cur ? '<button class="btn ghost" data-k="off">卸下</button><button class="btn gold" data-k="open">強化</button>' : `<button class="btn ghost" data-k="open">詳情</button><button class="btn gold" data-k="on">${ow ? `從${R.GEN[ow].n}身上換過來` : '裝上'}</button>`}</div></div></div>` : `<p class="none">還沒有${R.SLOT_N[s]}。打贏野地、攻城、劫掠都會掉，也可以到「行囊 › 鍛造」打造。</p>`}`, e => {
      const b = e.target.closest('[data-g]'), k = (e.target.closest('[data-k]') || {}).dataset; if (b) { SFX.tap(); const y = $('#pick .gl').scrollTop; picker(gid, s, b.dataset.g); $('#pick .gl').scrollTop = y; return; } if (!k) return;
      if (k.k === 'open') { SFX.tap(); sheet(sel, gid); } else if (k.k === 'off') { SFX.tap(); off(sel, gid, ZL.pickClose); } else call('wear', { g: gid, id: sel }, () => { SFX.gong(); ZL.pickClose(); if (R.gearOf(V(), gid).sig && G[it.b].own === gid) unite(gid); });
    });
  }
  /** 人器合一：第一次裝上專屬神器的演出 */
  function unite(gid) { const it = Object.values(V().gear || {}).find(x => x.b === 's_' + gid); ZL.Burst(gid, { aw: ZL.awake(gid), rite: { gear: 's_' + gid, fx: R.tacText('y_' + gid, ((it && it.s) || 1) * 2) } }); }

  /* ================= 單件詳情、強化 ================= */
  const head = it => { const B = G[it.b], q = Q(it.b), o = R.gearOwner(V(), idOf(it)); return `<div class="gh">${ZL.gearOf(it, { c: 'lgx' })}<div>${qn(it.b)}<span><em class="qt q${B.q}">${q.n}</em>${R.SLOT_N[B.s]}${B.own ? ` · ${R.GEN[B.own].n}專屬` : B.set ? ` · ${R.SETS[B.set].n}` : ''}</span><span class="dim">${o ? R.GEN[o].n + '穿著' : '沒有人穿'}</span></div></div>`; };
  const idOf = it => Object.keys(V().gear).find(k => V().gear[k] === it);
  /** 四圍、詞條、效果。edit＝顯示洗鍊按鈕 */
  function lines(it, gid, edit) {
    const s = R.gearStat(it), nx = (it.l || 0) < R.GEAR_LV ? R.gearStat(Object.assign({}, it, { l: (it.l || 0) + 1 })) : null, n = Q(it.b).x;
    return `<div class="gst">${s.map((v, i) => v ? `<div><span>${SN[i]}</span><b>+${v}</b>${edit && nx && nx[i] !== v ? `<small class="good">→ +${nx[i]}</small>` : ''}</div>` : '').join('')}</div>
      <div class="aff">${R.AFF_AT.slice(0, n).map((lv, i) => { const x = (it.x || [])[i]; if (!x) return ''; const gd = R.affGood(it.b, x); return `<div class="g${gd > .8 ? 3 : gd > .45 ? 2 : 1}"><i></i><span>${R.affText(x)}</span>${edit ? `<button class="btn ghost sm" data-re="${i}">洗鍊</button>` : ''}</div>`; }).join('')}${(l => l.length ? `<div class="no"><i></i><span>${l.map(x => '+' + x).join('、')} 各開啟一條詞條</span></div>` : '')(R.AFF_AT.slice((it.x || []).length, n))}</div>${fxHTML(it.b, it.s, gid)}`;
  }
  let busy = false;
  function sheet(id, gid) {
    const v = V(), it = (v.gear || {})[id]; if (!it) { ZL.pickClose(); return; } const B = G[it.b], o = R.gearOwner(v, id), max = (it.l || 0) >= R.GEAR_LV, c = max ? {} : R.gearUpCost(it), rate = R.gearRate(it), star = B.own && (it.s || 1) < R.STAR_MAX ? { bp: R.STAR_COST[it.s || 1], xt: (it.s || 1) * 5 } : null, mg = R.meltGain(it);
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><div class="gsh"><div class="lft"><div class="anv" id="anv">${ZL.gearOf(it, { c: 'big' })}<div class="fl"></div></div>${qn(it.b)}<span><em class="qt q${B.q}">${Q(it.b).n}</em>${R.SLOT_N[B.s]}</span><span class="dim">${o ? R.GEN[o].n + '穿著' : '沒有人穿'}</span>
        <div class="sm3"><button class="btn ghost sm" data-k="lock">${it.k ? '解鎖' : '上鎖'}</button><button class="btn ghost sm" data-k="wear">${o ? '換人穿' : '給人穿'}</button>${o ? '<button class="btn ghost sm" data-k="off">卸下</button>' : `<button class="btn ghost sm mlt" data-k="melt" ${it.k ? 'disabled' : ''}>分解</button>`}</div></div>
      <div class="rgt">${purse()}<div class="scy">${lines(it, gid || o, true)}</div>
        <div class="upb">${max ? ZL.Six.godBar(id) || `<span class="good">已經強化到最高 +15${B.own && (it.s || 1) < 5 ? '，升到五星之後可以衝六星' : ''}</span>` : `<div>${cost(c)}<small>成功率 <b class="${rate >= .8 ? 'good' : rate >= .5 ? 'au' : 'bad'}">${Math.round(rate * 100)}%</b>${it.f ? `　失敗 ${it.f} 次，下次比較容易` : (it.l || 0) >= 5 ? '　失敗不掉級' : ''}</small></div><button class="btn gold" data-k="up" ${can(c) && !busy ? '' : 'disabled'}>強化 +${(it.l || 0) + 1}</button>`}${star ? `<button class="btn red" data-k="star" ${can(star) && !busy ? '' : 'disabled'}>升星 ${ZL.bpI}${star.bp}</button>` : ''}</div></div></div>`, e => {
      const re = e.target.closest('[data-re]'), b = e.target.closest('[data-k]'); if (busy) return;
      if (re) { busy = true; N.call('gearRe', { id, i: +re.dataset.re }).then(r => { busy = false; ZL.apply(); SFX.chime(2); ZL.toast(`${R.affText(r.old)} → ${R.affText(r.now)}`); sheet(id, gid); ZL.tick(); }).catch(er => { busy = false; ZL.toast(er.message); }); return; }
      if (!b || b.disabled) return; const k = b.dataset.k;
      if (k === 'god') { ZL.Six.god(id, () => sheet(id, gid)); return; } if (k === 'dup') { SFX.tap(); forgeSheet(it.b); return; } if (k === 'up') hammer(id, gid); else if (k === 'star') call('gearStar', { id }, r => { SFX.gong(); FX.shake = 9; burst(120); ZL.toast(`升到 ${r.s} 星！`); sheet(id, gid); });
      else if (k === 'lock') call('gearLock', { id }, () => { SFX.tap(); sheet(id, gid); }); else if (k === 'wear') { SFX.tap(); who(id); } else if (k === 'off') { SFX.tap(); off(id, o, () => sheet(id, gid)); }
      else if (k === 'melt') { if (B.q >= 4 && !confirm(`分解「${B.n}」？會得到玄鐵 ${mg.xt}${mg.bp ? `、圖紙 ${mg.bp}` : ''}，不能復原。`)) return; call('melt', { ids: [id] }, r => { SFX.boom(); ZL.pickClose(); ZL.gain({ xt: r.xt, bp: r.bp }, { mini: 1 }); }); }
    });
  }
  const burst = n => { const a = $('#anv'); if (!a) return; if (n >= 100) ZL.pop(...ZL.stagePos(a), n, '255,190,100', { k: n > 150 ? 1.1 : .8 }); else FX.spark(...ZL.stagePos(a), n, '255,196,110', [4, 15], [.4, 1.1]); };
  /** 敲三下，第三下揭曉 */
  async function hammer(id, gid) {
    busy = true; const a = $('#anv'), t0 = performance.now(), wait = ms => new Promise(r => setTimeout(r, ms)); let r, err; const q = N.call('gearUp', { id }).then(x => { r = x; }, e => { err = e; });
    for (let i = 0; i < 3; i++) { if (!a.isConnected) break; a.classList.remove('hit'); void a.offsetWidth; a.classList.add('hit'); SFX.anvil(i); burst(14 + i * 8); await wait(150); }
    await q; await wait(Math.max(0, 460 - (performance.now() - t0))); busy = false; ZL.apply(); ZL.renderRes();
    if (err) { ZL.toast(err.message || '強化失敗'); if ($('#pick').classList.contains('on')) sheet(id, gid); return; } if (!$('#pick').classList.contains('on')) return;
    sheet(id, gid); const b = $('#anv'); if (r.ok) { b.classList.add('win'); burst(r.aff ? 130 : 60); r.aff ? (SFX.gong(), FX.shake = 8, ZL.toast(`+${r.l}！開啟詞條：${R.affText(r.aff)}`)) : SFX.chime(3); } else { b.classList.add('lose'); SFX.bad(); ZL.toast(`強化失敗，等級不變。下次成功率 ${Math.round(r.rate * 100)}%`); } ZL.tick();
  }
  /** 選誰來穿 */
  function who(id) {
    const v = V(), it = v.gear[id], B = G[it.b], gs = Object.keys(v.gens).sort((a, b) => (B.own === b) - (B.own === a) || v.squads.some(s => s.g.includes(b)) - v.squads.some(s => s.g.includes(a)) || R.GEN[b].s - R.GEN[a].s || (v.gens[b].exp || 0) - (v.gens[a].exp || 0));
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>誰來穿${B.n}？${B.own ? `<small>${R.GEN[B.own].n}裝上會觸發人器合一</small>` : ''}</h3><div class="ggrid">${gs.map(g => ZL.cardOf(g, { tag: B.own === g ? '專屬' : (v.gens[g].eq || []).includes(id) ? '穿著' : '' })).join('')}</div>`, e => { const c = e.target.closest('.card'); if (c) call('wear', { g: c.dataset.id, id }, () => { SFX.gong(); ZL.pickClose(); if (B.own === c.dataset.id) unite(B.own); else ZL.toast(`${R.GEN[c.dataset.id].n}裝上${B.n}`); }); });
  }

  /* ================= 行囊頁：兵器庫、鍛造、戰功 ================= */
  let af = 'all', ff = '6';
  const chips = (l, cur, k, more) => `<div class="chips">${l.map(([v, n]) => `<button data-${k}="${v}" class="${v === cur ? 'on' : ''}">${n}</button>`).join('')}${more || ''}</div>`;
  function arsenal() {
    const v = V(), worn = new Set(Object.values(v.gens).flatMap(g => g.eq || []).filter(Boolean)), all = Object.keys(v.gear || {}), ids = all.filter(x => af === 'all' || (af === 'free' ? !worn.has(x) : G[v.gear[x].b].s === af)).sort((a, b) => G[v.gear[b].b].q - G[v.gear[a].b].q || (v.gear[b].l || 0) - (v.gear[a].l || 0) || (v.gear[a].b < v.gear[b].b ? -1 : 1));
    if (af === 'book') return atlas(v); const junk = all.filter(x => !worn.has(x) && !v.gear[x].k && G[v.gear[x].b].q <= 2 && !(v.gear[x].l > 3));
    return `${chips([['all', '全部'], ['free', '沒人穿'], ['w', '武器'], ['a', '防具'], ['m', '坐騎'], ['t', '寶物'], ['book', `圖鑑 ${kn(v).size}/${R.GEAR_IDS.length}`]], af, 'af')}${junk.length ? `<div class="jbar"><span>有 ${junk.length} 件低階兵器沒人穿</span><button class="btn ghost sm" data-junk="1">全部分解</button></div>` : ''}${ids.length ? `<div class="agr">${ids.map(x => { const o = R.gearOwner(v, x); return `<button data-g="${x}">${ZL.gearOf(v.gear[x], { who: o })}<span class="q${G[v.gear[x].b].q}">${G[v.gear[x].b].n}</span></button>`; }).join('')}</div>` : '<p class="none">這裡還沒有兵器。打贏野地、攻城、劫掠都會掉。</p>'}`;
  }
  /** 圖鑑：全部的兵器，拿過的會亮。點一下看數值、效果、怎麼拿 */
  let bq = '6'; const kn = v => new Set(Object.keys(v.gk || {}).concat(Object.values(v.gear || {}).map(x => x.b)));
  function atlas(v) {
    const K = kn(v), ids = R.GEAR_IDS.filter(b => bq === '3' ? G[b].q <= 3 : G[b].q === +bq), n = q => { const l = R.GEAR_IDS.filter(b => q === '3' ? G[b].q <= 3 : G[b].q === +q); return `${l.filter(b => K.has(b)).length}/${l.length}`; };
    return `<div class="chips"><button data-af="all">‹ 兵器庫</button>${[['6', '神器'], ['5', '傳說'], ['4', '套裝'], ['3', '一般']].map(([q, t]) => `<button data-bq="${q}" class="${q === bq ? 'on' : ''}">${t} ${n(q)}</button>`).join('')}</div><div class="agr atl">${ids.sort((a, b) => bq === '3' ? G[b].q - G[a].q : bq === '6' ? R.GEN[G[b].own].s - R.GEN[G[a].own].s : 0).map(b => `<button data-bk="${b}" class="${K.has(b) ? '' : 'no'}">${ZL.gearI(b, { c: K.has(b) ? '' : 'off' })}<span class="q${G[b].q}">${G[b].n}</span>${G[b].own ? `<small>${R.GEN[G[b].own].n}</small>` : ''}</button>`).join('')}</div>`;
  }
  /** 怎麼拿到 */
  const whence = b => { const B = G[b]; if (B.own) return `在「鍛造」打造，要主城府 Lv${R.FORGE_PALACE}`; if (B.q === 5) return `在「鍛造」打造；打下城池、出力 15% 以上的人有 ${Math.round(R.CITY_LEG * 100)}% 機會拿到`; if (B.set) { const S = R.SETS[B.set]; return `${S.at === '夜晚' ? '19:00～07:00 打 Lv5 以上的地' : S.at === '城池' ? '攻下城池一定會掉' : `打 Lv5 以上的${S.at}`}；也能鍛造、用戰功換兵器箱`; } return `打野地${B.q > 1 ? '（等級越高越容易）' : ''}、劫掠會掉`; };
  function atlasSheet(b) {
    const v = V(), B = G[b], K = kn(v).has(b); if (B.q >= 4) { forgeSheet(b); return; }
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><div class="gsh"><div class="lft"><div class="anv">${ZL.gearI(b, { c: 'big' + (K ? '' : ' off') })}</div>${qn(b)}<span><em class="qt q${B.q}">${Q(b).n}</em>${R.SLOT_N[B.s]}</span></div><div class="rgt"><div class="scy"><div class="gst">${R.gearStat({ b, l: 0 }).map((x, i) => x ? `<div><span>${SN[i]}</span><b>+${x}</b><small class="dim">＋15 時 +${R.gearStat({ b, l: 15 })[i]}</small></div>` : '').join('')}</div>${fxHTML(b, 0)}<div class="whn"><b>怎麼拿</b><p>${whence(b)}</p></div></div></div></div>`);
  }
  function forge() {
    const v = V(), own = b => Object.values(v.gear || {}).find(x => x.b === b); let h = '';
    if (ff === '4') h = Object.keys(R.SETS).map(k => { const S = R.SETS[k]; return `<div class="fset"><div><b>${S.n}</b><small>${S.at === '夜晚' ? '夜晚打地會掉' : S.at === '城池' ? '攻城必掉' : S.at + '會掉'}</small></div><div class="ps">${R.SLOTS.map(s => { const b = `${k}_${s}`, n = Object.values(v.gear || {}).filter(x => x.b === b).length; return `<button data-fb="${b}">${ZL.gearI(b, { c: n ? '' : 'off', tag: n > 1 ? n : '' })}</button>`; }).join('')}</div><p><em>2 件</em>${R.setText(k, 2)}<br><em>4 件</em>${R.setText(k, 4)}</p></div>`; }).join('');
    else h = `<div class="fgr">${R.GEAR_IDS.filter(b => G[b].q === +ff).sort((a, b) => ff === '6' ? !!v.gens[G[b].own] - !!v.gens[G[a].own] || R.GEN[G[b].own].s - R.GEN[G[a].own].s : 0).map(b => { const it = own(b), B = G[b], c = R.FORGE[B.q], ok = can(c); return `<button data-fb="${b}" class="${it ? 'have' : ok ? 'ok' : ''}${B.own && !v.gens[B.own] ? ' nog' : ''}">${it ? ZL.gearOf(it) : ZL.gearI(b, { c: 'off' })}<div><b class="gn q${B.q}">${B.n}</b><small>${B.own ? R.GEN[B.own].n + '專屬' : R.SLOT_N[B.s]}</small><span>${it ? '已擁有' : `${ZL.bpI}${Math.min(c.bp, v.bp || 0)}/${c.bp}`}</span></div></button>`; }).join('')}</div>`;
    return `${chips([['6', '神器'], ['5', '傳說'], ['4', '套裝']], ff, 'ff')}${h}`;
  }
  function forgeSheet(b) {
    const v = V(), B = G[b], c = R.FORGE[B.q], it = Object.keys(v.gear || {}).find(x => v.gear[x].b === b), dup = B.own && !R.dupOk(v, b), again = B.own && it && !dup, ok = can(c) && !dup;
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><div class="gsh"><div class="lft"><div class="anv" id="anv">${ZL.gearI(b, { c: 'big' })}<div class="fl"></div></div>${qn(b)}<span><em class="qt q${B.q}">${Q(b).n}</em>${R.SLOT_N[B.s]}</span>${B.own ? `<span class="${v.gens[B.own] ? 'good' : 'dim'}">${R.GEN[B.own].n}專屬${v.gens[B.own] ? '' : '（還沒獲得他）'}</span>` : ''}</div>
      <div class="rgt">${purse()}<div class="scy"><div class="gst">${R.gearStat({ b, l: 0 }).map((x, i) => x ? `<div><span>${SN[i]}</span><b>+${x}</b><small class="dim">＋15 時 +${R.gearStat({ b, l: 15, s: 5 })[i]}</small></div>` : '').join('')}</div>${fxHTML(b, B.own ? 5 : 0, B.own)}${B.own ? '<p class="hint2">上面是五星的數值。剛打造是一星，用圖紙升星會變強</p>' : ''}<div class="whn"><b>怎麼拿</b><p>${whence(b)}</p></div></div><div class="upb"><div>${cost(c)}<small>${dup ? '已經有這件了' : again ? '多打一把，拿來融掉衝星' : '一定成功'}</small></div>${dup ? '<button class="btn ghost" data-k="see">看我的</button>' : `<button class="btn gold" data-k="forge" ${ok ? '' : 'disabled'}>鍛造</button>`}</div></div></div>`, e => {
      const k = e.target.closest('[data-k]'); if (!k || k.disabled || busy) return; if (k.dataset.k === 'see') { SFX.tap(); sheet(it, B.own); return; }
      busy = true; k.disabled = true; const a = $('#anv'); (async () => { for (let i = 0; i < 5; i++) { a.classList.remove('hit'); void a.offsetWidth; a.classList.add('hit'); SFX.anvil(i); burst(16 + i * 8); await new Promise(r => setTimeout(r, 190)); } busy = false; call('forge', { b }, r => { SFX.boom(); setTimeout(() => SFX.gong(), 200); FX.shake = 12; sheet(r.id, B.own); $('#anv').classList.add('win'); if (again) { const m = Object.keys(V().gear).find(x => V().gear[x].b === b && (V().gear[x].s || 1) >= 5); sheet(m || r.id, B.own); ZL.toast(`多了一把${B.n}，可以拿去衝星了`); return; } if (B.own) ZL.Burst(B.own, { aw: ZL.awake(B.own), rite: { gear: b, tit: '神器出世', fx: R.tacText('y_' + B.own, 2) } }); else { burst(160); ZL.toast(`打造完成：${B.n}`); } }); })();
    });
  }
  function merit() { const v = V(), now = ZL.now(); return `<div class="mgr">${R.MSHOP.map(it => { const l = R.mshopLeft(v, now, it.id), ok = l > 0 && (v.mr || 0) >= it.price; return `<div class="it nk">${it.box ? '<img class="chest" src="assets/item/chest.webp" alt="">' : `<span class="mrw">${ZL.rw(it.r)}</span>`}<b>${it.n}</b><div class="ft"><small>${l ? `剩 ${l}` : ''}</small><button class="btn ${ok ? 'gold' : 'ghost'}" data-mb="${it.id}" ${ok ? '' : 'disabled'}>${ZL.mrI}${it.price}</button></div></div>`; }).join('')}</div>`; }
  /** 行囊頁的點擊。回傳 true＝處理掉了 */
  function shopClick(e, redraw) {
    const D = (e.target.closest('[data-af],[data-ff],[data-g],[data-fb],[data-junk],[data-mb],[data-bq],[data-bk]') || {}).dataset; if (!D) return false; const el = e.target.closest('button'); if (el && el.disabled) return true;
    if (D.bq) { bq = D.bq; SFX.tap(); redraw(); } else if (D.bk) { SFX.tap(); atlasSheet(D.bk); } else if (D.af) { af = D.af; SFX.tap(); redraw(); } else if (D.ff) { ff = D.ff; SFX.tap(); redraw(); } else if (D.g) { SFX.tap(); sheet(D.g); } else if (D.fb) { SFX.tap(); forgeSheet(D.fb); }
    else if (D.junk) { const v = V(), worn = new Set(Object.values(v.gens).flatMap(g => g.eq || [])), ids = Object.keys(v.gear).filter(x => !worn.has(x) && !v.gear[x].k && G[v.gear[x].b].q <= 2 && !(v.gear[x].l > 3)); call('melt', { ids }, r => { SFX.boom(); ZL.gain({ xt: r.xt, bp: r.bp }, { s: `分解 ${r.n} 件` }); redraw(); }); }
    else if (D.mb) call('meritBuy', { id: D.mb }, r => { SFX.chime(4); if (r.gear) { const [x, y] = ZL.mid(); FX.spark(x, y, 90, '190,150,255', [4, 14]); SFX.gong(); ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>史詩兵器箱</h3><div style="display:grid;place-items:center;gap:8px;padding:12px">${ZL.gearI(r.gear[0], { c: 'big' })}${qn(r.gear[0])}</div>`); } else ZL.gain(r.r, { mini: 1 }); redraw(); });
    return true;
  }
  const tips = { gear: '', forge: '', merit: '' };
  ZL.Gear = { tab, genClick, sheet, forgeSheet, arsenal, forge, merit, shopClick, tips, unite, openForge(b) { ff = String(G[b].q); ZL.Shop.open('forge'); forgeSheet(b); } };
})();
