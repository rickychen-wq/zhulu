/* 演武場：左邊是可以挑戰的對手，右邊是名次、結算倒數、排行和戰況。配將和戰鬥共用試煉的畫面 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, F = f => ZL.FACTIONS[f], esc = ZL.esc;
  const pic = g => `assets/gen/${(ZL.GI[g] || ZL.GI.guanyu).img}.webp`, doc = () => N.ar, rank = () => doc() ? R.arRank(doc(), N.uid) : 0, heads = g => g.map(id => `<img src="${ZL.av(id)}" alt="">`).join('');
  const can = () => { const s = (doc() || {}).snap; return !!s && !!(s.s || {})[N.uid] && R.arMe(V(), ZL.now()).cl !== s.day; };
  const env = () => { const f = R.arField(ZL.now()); return ZL.envHTML(f.terr, f.wx, f.night); };
  /** 左邊：對手一字排開，最右邊是自己 */
  function board() {
    const d = doc(), v = V(); if (!d) return '<p class="none">正在看誰在場上…</p>'; const r = rank(), left = R.AR.tries - R.arMe(v, ZL.now()).n;
    const card = (x, me) => { const c = d.u[x.u]; if (!c) return ''; return `<${me ? 'div' : 'button'} class="arc${me ? ' me' : ''}${x.r <= 3 ? ' t' + x.r : ''}" ${me ? '' : `data-ar="${x.u}" ${left > 0 ? '' : 'disabled'}`} style="--f:${F(c.f).rgb}"><img class="fig" src="${pic(c.g[0])}" alt="" style="object-position:${Math.round((ZL.FOCUS[c.g[0]] || [.5])[0] * 100)}% 0"><em class="br${x.r > 9 ? ' d2' : ''}">${x.r}</em><span class="ab">${c.h ? ZL.nmk(c.h) : ''}<b>${esc(c.a)}</b><small>${fmt(c.w)}</small><span class="arhs">${heads(c.g)}</span></span>${me ? '<i class="arme">我</i>' : ''}</${me ? 'div' : 'button'}>`; };
    if (!r) { const top = d.l.slice(0, 4).map((u, i) => card({ u, r: i + 1 })).join('').replace(/<button/g, '<div').replace(/<\/button>/g, '</div>'); return `<div class="arw wait">${top}</div><div class="arj"><b>${d.l.length} 人在場上</b><span>打贏排在前面的人，名次就對調</span><button class="btn gold" data-ar="join">報名</button></div>`; }
    const l = R.arFoes(d, N.uid); return `<div class="arw">${l.map(x => card(x)).join('')}${card({ u: N.uid, r }, 1)}</div>${l.length ? '' : '<p class="arn">你是天下第一，等人來挑戰</p>'}`;
  }
  /** 右邊：名次、倒數、排行、戰況 */
  function side() {
    const d = doc(), v = V(); if (!d) return ''; const r = rank(), m = R.arMe(v, ZL.now()), left = R.AR.tries - m.n, top = d.l.slice(0, 10).map((u, i) => [u, i + 1]); if (r > 10) top.push([N.uid, r]);
    const row = ([u, i]) => { const c = d.u[u]; return c ? `<div class="rk${u === N.uid ? ' me' : ''}"><em>${i}</em><i style="background:${F(c.f).color}"></i><b>${esc(c.a)}</b><span class="tm">${heads(c.g.slice(0, 3))}</span></div>` : ''; };
    const lg = (d.log || []).filter(x => x.a === N.uid || x.d === N.uid).slice(0, 6), ago = t => { const s = (ZL.now() - t) / 60e3; return s < 60 ? `${Math.max(1, Math.round(s))} 分鐘前` : s < 1440 ? `${Math.round(s / 60)} 小時前` : `${Math.round(s / 1440)} 天前`; };
    const say = x => x.a === N.uid ? (x.w ? `打贏 ${esc(x.dn)}，升到第 ${x.r} 名` : `輸給 ${esc(x.dn)}`) : (x.w ? `被 ${esc(x.an)} 打下第 ${x.r} 名` : `守住了 ${esc(x.an)} 的挑戰`);
    const c = d.u[N.uid], t = Math.max(0, (R.arNext(ZL.now()) - ZL.now()) / 1000);
    return `<h2>演武場<small>${r ? `第 ${r} 名` : '還沒報名'}</small></h2><div class="sc"><div class="env">${env()}<span class="teach">今天的場地</span></div>
      ${can() ? `<button class="btn gold" data-ar="claim">領第 ${d.snap.s[N.uid]} 名的獎勵</button>` : ''}
      <div class="arst"><div><small>21:00 結算</small><b data-art>${ZL.fmtT(t)}</b></div><div><small>還能挑戰</small><b>${r ? left : R.AR.tries} 次</b></div><div><small>結算獎勵</small><span class="rw">${ZL.rw(R.arReward(r || d.l.length + 1))}</span></div></div>
      ${lg.length ? `<div class="arl">${lg.map(x => `<p class="${(x.a === N.uid) === !!x.w ? 'g' : 'b'}"><span>${say(x)}</span><small>${ago(x.t)}</small></p>`).join('')}</div>` : ''}<div class="arr">${top.map(row).join('')}</div></div>
      ${r ? `<div class="ft"><button class="btn ghost" data-ar="def">防守隊 <span class="arhs">${heads(c ? c.g : [])}</span> 更換</button></div>` : ''}`;
  }
  /** 選哪一隊防守（報名也走這裡） */
  function choose() {
    const v = V(), m = R.arMe(v, ZL.now()), l = v.squads.map((s, i) => [s, i]).filter(x => x[0].g[0]);
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>派哪一隊防守<small>別人挑戰你的時候，由這一隊應戰，不會損兵</small></h3><div class="arq">${l.map(([s, i]) => `<button data-i="${i}" class="${rank() && i === m.i ? 'on' : ''}"><b>第${ZL.NUM[i]}隊</b><span class="arhs">${heads(s.g.filter(Boolean))}</span><span>${s.fm ? R.FORMS[s.fm].n : '沒有陣形'}</span><em>戰力 ${fmt(R.power(R.trialUnits(v, s.g, R.AR.tr).filter(Boolean)))}</em></button>`).join('')}</div>`,
      e => { if (e.target.closest('.x')) { SFX.tap(); ZL.pickClose(); return; } const b = e.target.closest('[data-i]'); if (!b) return; SFX.drum(); const first = !rank(); N.call('arSet', { i: +b.dataset.i }).then(x => { ZL.pickClose(); ZL.apply(); SFX.gong(); ZL.toast(first ? `報名成功，從第 ${x.r} 名開始` : '防守隊換好了'); ZL.Trial.again(); }).catch(er => ZL.toast(er.message)); });
  }
  function click(k) {
    SFX.tap(); if (k === 'join' || k === 'def') { choose(); return; }
    if (k === 'claim') { N.call('arClaim', {}).then(x => { ZL.apply(); ZL.renderRes(); SFX.gong(); FX.spark(...ZL.mid(), 90, '255,214,140', [4, 15]); ZL.toast(`結算第 ${x.rank} 名，獎勵到手！`); ZL.Trial.again(); }).catch(e => ZL.toast(e.message)); return; }
    const d = doc(); if (d && d.u[k]) ZL.Trial.duel(R.arStage(d, k, ZL.now()));
  }
  setInterval(() => { const b = document.querySelector('#tdet [data-art]'); if (b && ZL.page === 'trial') b.textContent = ZL.fmtT(Math.max(0, (R.arNext(ZL.now()) - ZL.now()) / 1000)); }, 1000);
  ZL.Arena = { board, side, click, need: () => { const v = V(); return !!v && R.arOpen(v) && !!doc() && can(); } };
})();
