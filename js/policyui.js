/* 國策的畫面：群英榜裡的「國策」分頁（左邊捐獻、右邊三條路線）、推行時的聖旨演出 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, esc = ZL.esc, now = () => ZL.now();
  let sel = '', busy = false; const COL = { a: '236,92,58', b: '118,196,92', c: '104,146,255' };
  const P = () => R.npOf(N.meta, V().fac), rank = () => R.titleOf(N.meta, N.uid);
  /** 今天還能捐幾項（可以馬上捐的才算） */
  const can = k => { const v = V(), u = R.dnUsed(v, now()); if (u[k]) return false; return k === 'coin' ? (v.coin || 0) >= R.DN_COIN : k === 'food' ? R.RES.every(r => v.res[r] >= R.dnFood(v)) : R.dnWins(v, now()) >= R.DN.war.need; };
  const need = () => { const v = V(); return !!v && (R.feastDue(v, N.meta, now()) || ['coin', 'food', 'war'].some(can)); };
  /** 地圖「國力」視窗裡的一行 */
  const row = () => { const v = V(); if (!v) return ''; const p = P(), n = p.a + p.b + p.c; return `<button class="pctb${need() ? ' on' : ''}" data-rank="pol"><img src="assets/pol/b1.webp" alt=""><span>國策 ${n}/12　國力 ${Math.floor(p.pt)}</span><i>›</i></button>`; };
  function html() {
    const v = V(), p = P(), t = now(), u = R.dnUsed(v, t), w = R.dnWins(v, t), r = rank(), vt = R.npVotes(p), mine = (p.vt || {})[N.uid], fee = R.npFeast(p), due = R.feastDue(v, N.meta, t), fed = p.fe && p.fe.d === R.day(t), nx = ['a', 'b', 'c'].map(b => R.npNext(p, b)).filter(Boolean), low = nx.length ? Math.min(...nx.map(x => x.cost)) : 0;
    if (!sel) sel = (nx.slice().sort((a, b) => vt[b.b] - vt[a.b] || a.cost - b.cost)[0] || R.NPOL.a.l[0]).id;
    const dn = (k, im, sub) => `<button class="dnb${u[k] ? ' ok' : can(k) ? ' go' : ''}" data-dn="${k}" ${u[k] || !can(k) || busy ? 'disabled' : ''}><img src="${im}" alt=""><span><b>${R.DN[k].n}</b><small>${sub}</small></span><em>${u[k] ? '✓' : '+' + R.NP_DN}</em></button>`;
    const node = (b, x) => { const s = p[b] || 0, st = x.i <= s ? 'on' : x.i === s + 1 ? 'nx' : 'lk'; return `<button class="pln ${st}${sel === x.id ? ' sel' : ''}" data-nd="${x.id}"><i style="background-image:url(assets/pol/${x.id}.webp)"></i><b>${x.n}</b><small>${x.s}</small></button>`; };
    const X = Object.values(R.NPOL).flatMap(b => b.l).find(x => x.id === sel), s = p[X.b] || 0, st = X.i <= s ? 'on' : X.i === s + 1 ? 'nx' : 'lk', cost = R.npCost(p, X.i), ok = p.pt >= cost;
    const act = st === 'on' ? '<span class="don">已經推行</span>' : st === 'lk' ? `<span class="dim">要先推行「${R.NPOL[X.b].l[X.i - 2].n}」</span>` : `<button class="btn ghost sm" data-vt="${X.b}">${mine === X.b ? '收回請願' : '請願'}${vt[X.b] ? ` ${vt[X.b]}` : ''}</button>${r ? `<button class="btn ${ok ? 'gold' : 'ghost'} sm" data-set="${X.b}" ${ok && !busy ? '' : 'disabled'}>推行</button>` : ''}`;
    return `<div class="pll glass"><div class="pw"><small>國力</small><b>${fmt(Math.floor(p.pt))}</b></div><div class="bar"><i style="width:${low ? Math.min(100, p.pt / low * 100) : 100}%"></i></div><p>${low ? (p.pt >= low ? (r ? '可以推行一條國策了' : '夠了，等當官的決定') : `再 ${fmt(Math.ceil(low - p.pt))} 可以推行一條`) : '國策全部推行完了'}</p>
        ${dn('coin', 'assets/item/coin.webp', `銅幣 ${R.DN_COIN}`)}${dn('food', 'assets/item/res-grain.webp', `糧木鐵石各 ${ZL.short(R.dnFood(v))}`)}${dn('war', 'assets/item/trophy.webp', u.war ? '今天立功了' : `今天打贏 ${Math.min(w, R.DN.war.need)}/${R.DN.war.need} 場`)}
        ${due ? '<button class="btn gold" data-eat="1">領取犒賞</button>' : r ? `<button class="btn ghost" data-fe="1" ${p.pt >= fee && !fed && !busy ? '' : 'disabled'}>${fed ? '今天犒賞過了' : `犒賞三軍 ${fee}`}</button>` : ''}<span class="lgp">${(p.log || []).slice(0, 2).map(e => `${esc(e.a)}${e.k === 'pol' ? `推行「${e.w}」` : e.k === 'fe' ? '犒賞三軍' : (R.DN[e.w] || {}).n || ''}`).join('　')}</span></div>
      <div class="plr">${['a', 'b', 'c'].map(b => `<section style="--c:${COL[b]};--w:${(p[b] || 0) / 4}"><h5 class="br">${R.NPOL[b].n}</h5>${R.NPOL[b].l.map(x => node(b, x)).join('')}</section>`).join('')}
        <div class="pld glass"><i style="background-image:url(assets/pol/${X.id}.webp)"></i><div><b>${X.n}</b><p>${X.d}</p></div>${st === 'on' ? '' : `<em class="${ok && st === 'nx' ? 'ok' : ''}">國力 ${cost}</em>`}${act}</div></div>`;
  }
  async function run(op, a, ok, draw) { if (busy) return; busy = true; draw(); try { const r = await N.call(op, a); ZL.apply(); ZL.renderRes(); busy = false; draw(); ok(r); } catch (e) { busy = false; ZL.toast(e.message || '操作失敗'); draw(); } }
  function click(b, draw) {
    const D = b.dataset; if (D.nd) { sel = D.nd; draw(); return true; }
    if (D.dn) { const [x, y] = ZL.stagePos(b); run('donate', { k: D.dn }, r => { SFX.chime(3); FX.spark(x, y, 34, '255,214,130', [2, 10]); ZL.toast(`國力 +${R.NP_DN}，戰功 +${r.mr}`); }, draw); return true; }
    if (D.vt) { run('polVote', { b: D.vt }, r => ZL.toast(r.b ? '請願送上去了，當官的看得到' : '請願收回了'), draw); return true; }
    if (D.set) { run('polSet', { b: D.set }, r => { sel = ''; seen(P()); show(r.id, (P().last || {}).a); }, draw); return true; }
    if (D.fe) { run('polFeast', {}, () => { SFX.gong(); ZL.toast('犒賞三軍！同國的人今天都能來領賞'); }, draw); return true; }
    if (D.eat) { run('feast', {}, r => ZL.gain([r.got], { t: '犒賞三軍' }), draw); return true; } return false;
  }
  /* ---------- 聖旨演出：自己推行、或是發現國家推行了新的 ---------- */
  const key = () => 'zl-pol-' + N.uid, seen = p => { try { localStorage.setItem(key(), (p.last || {}).t || 0); } catch (e) {} }, was = () => { try { return +localStorage.getItem(key()) || 0; } catch (e) { return 0; } };
  function show(id, who) {
    const x = Object.values(R.NPOL).flatMap(b => b.l).find(y => y.id === id); if (!x) return; document.querySelectorAll('#polc').forEach(e => e.remove()); const el = document.createElement('div'); el.id = 'polc'; el.style.setProperty('--c', COL[x.b]);
    el.innerHTML = `<div class="bk"></div><div class="sc"><img class="ed" src="assets/pol/edict.webp" alt=""><div class="tx"><i style="background-image:url(assets/pol/${x.id}.webp)"></i><div><small>${ZL.FACTIONS[V().fac].full}頒行國策</small><b class="${ZL.br(x.n).trim()}">${x.n}</b><p>${x.d}</p></div></div></div><p class="by">${esc(who || '')}</p>`;
    $('#stage').appendChild(el); SFX.page(5); setTimeout(() => { if (!el.isConnected) return; SFX.gong(); FX.shake = 12; const [a, b] = ZL.mid(); ZL.pop(a, b - 30, 110, '255,206,96', { k: 1.15, up: 1 }); }, 620); let off = false; const close = () => { if (off) return; off = true; el.classList.add('out'); setTimeout(() => el.remove(), 320); }; setTimeout(() => { el.onclick = close; }, 700); setTimeout(close, 5200);
  }
  const calm = () => !!V() && !document.hidden && !/battling|pulling/.test(document.body.className) && !document.querySelector('#burst,#fall,#fin,#hbo,#ny,#gal,#news,#brief,#talk.on,#gift,#gain,#polc,.res,#guide.on');
  setInterval(() => { if (!calm()) return; const p = P(), l = p.last; if (!l || l.t <= was() || now() - l.t > 30 * 3600e3) return; seen(p); show(l.b + l.s, l.a); }, 2500);
  ZL.Policy = { html, click, row, need, show };
})();
