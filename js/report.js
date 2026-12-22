/* 戰報：抵達時的戰果橫幅、戰報清單與詳情 */
(function () {
  const { $, fmt, FX, SFX } = ZL, N = ZL.Net, R = window.ZLR;
  const main = r => r.kind === 'defend' || r.kind === 'lost' ? 1 : 0;
  const ago = t => { const s = (ZL.now() - t) / 1000; return s < 60 ? '剛剛' : s < 3600 ? Math.floor(s / 60) + ' 分鐘前' : s < 86400 ? Math.floor(s / 3600) + ' 小時前' : Math.floor(s / 86400) + ' 天前'; };
  const amb = r => !!(r.gar && r.gar.amb);
  const resTxt = o => Object.entries(o || {}).map(([k, n]) => `${k} ${fmt(n)}`).join('、');
  const title = r => r.kind === 'lost' ? '失守' : r.kind === 'defend' ? (r.dwin ? (amb(r) ? '伏擊成功' : '守住了') : r.draw ? '僵持' : '失守') : r.win ? '大捷' : r.draw ? '僵持' : amb(r) ? '中伏' : '敗北';
  const tone = r => r.kind === 'lost' ? 'lose' : r.kind === 'defend' ? (r.dwin ? 'win' : r.draw ? 'draw' : 'lose') : r.win ? 'win' : r.draw ? 'draw' : 'lose';
  const sub = r => {
    const by = r.by ? `${R.FAC_NAME[r.by.f]} · ${ZL.esc(r.by.a)}` : '';
    if (r.kind === 'lost') return `${r.name} 被 ${by} 攻佔`;
    if (r.kind === 'defend') return r.dwin ? `${by} 來犯 ${r.name}，${amb(r) ? '伏兵四起，把敵軍打爆' : '駐守部隊擊退敵軍'}` : r.draw ? `${by} 來犯 ${r.name}，雙方僵持` : `${by} 打敗駐守部隊${r.taken ? '，佔領了 ' + r.name : ''}`;
    if (r.win) return r.gar ? `擊敗 ${ZL.esc(r.gar.a)} 的${r.gar.amb ? '伏兵' : '駐守部隊'}${r.taken ? '，佔領 ' + r.name : ''}` : r.taken ? `佔領 ${r.name}` : `擊敗 ${r.name} 的${r.guard || '守軍'}`;
    if (r.draw) return `${r.name} · 8 回合未分勝負。守軍已經受傷，快派下一隊接力`;
    if (amb(r)) return `${r.name} 藏著 ${ZL.esc(r.gar.a)} 的埋伏！`;
    return r.gar ? `打不過 ${r.name} 的駐守部隊` : `打不過 ${r.name} 的${r.guard || '守軍'}`;
  };
  const extra = r => {
    if (!r.stolen && !r.chase) return '';
    const ch = r.chase ? (r.kind === 'defend' ? `敵軍被追殺 ${fmt(r.chase)} 兵，` : `被追殺 ${fmt(r.chase)} 兵，`) : '';
    return r.kind === 'defend' ? `伏擊戰果：${ch}搶得 ${resTxt(r.stolen)}` : `中伏損失：${ch}被搶走 ${resTxt(r.stolen)}`;
  };
  let cur = null;

  /* ---------- 戰果橫幅 ---------- */
  function arrive(r, more) {
    if (document.body.classList.contains('battling')) { ZL.toast(`【${title(r)}】${r.name}`); return; }
    document.querySelectorAll('.rban').forEach(x => x.remove());
    const el = document.createElement('div'); el.className = 'rban ' + tone(r);
    el.innerHTML = `<b>${title(r)}</b><span>${sub(r)}${more ? `（還有 ${more} 份新戰報）` : ''}</span>${extra(r) ? `<em class="lt">${extra(r)}</em>` : ''}${r.loot && r.kind === 'attack' ? `<div class="rw" style="justify-content:center;margin-top:5px">${ZL.rw(r.loot)}</div>` : ''}<div class="bb">${r.bt ? '<button class="btn gold sm" data-b="play">觀看戰鬥</button>' : ''}<button class="btn ghost sm" data-b="rep">查看戰報</button></div>`;
    $('#stage').appendChild(el); if (r.bt) ZL.preBattle(r.a.concat(r.d).map(u => u.id).filter(id => R.GEN[id]));
    el.onclick = e => { const b = e.target.closest('button'); el.remove(); if (b) b.dataset.b === 'play' ? ZL.Battle.play(r) : ZL.openReports(r._id); };
    const [mx, my] = ZL.mid();
    if (tone(r) === 'win') { SFX.boom(); setTimeout(() => SFX.gong(), 180); FX.shake = 12; FX.spark(mx, my - 20, 110, '255,214,140', [5, 18], [0.6, 1.4]); FX.rise(mx, my + 60, 40, '255,214,140', 160); }
    else { SFX.bad(); FX.shake = 7; FX.spark(mx, my - 20, 40, '255,120,100', [3, 10]); }
    setTimeout(() => { if (el.isConnected) { el.classList.add('out'); setTimeout(() => el.remove(), 450); } }, 5200);
    if (ZL.SET.autoplay && r.bt) setTimeout(() => { if (el.isConnected) { el.remove(); ZL.Battle.play(r); } }, 1400);
  }

  /* ---------- 清單與詳情 ---------- */
  function list() {
    const rs = N.reports || [];
    $('#rpt .list').innerHTML = '<h3>戰報</h3>' + (rs.length ? rs.map(r => `<button class="ri ${tone(r)}${cur === r._id ? ' on' : ''}" data-id="${r._id}"><b>${title(r).slice(0, 2)}${title(r).length > 2 ? '<br>' + title(r).slice(2) : ''}</b><div><span>${r.name}</span><small>${ago(r.t)}</small></div></button>`).join('') : '<p class="none">還沒有戰報。到地圖點一格相鄰的土地出征吧</p>');
  }
  const unit = u => { const lost = u.start - u.end, pct = u.start ? u.end / u.start * 100 : 0; return `<div class="un"><img src="${ZL.unitImg(u)}" alt=""><div><div class="nm"><b>${u.name}</b><small class="dim">Lv${u.lv}</small></div><span class="bar${pct < 40 ? ' low' : ''}"><i style="width:${pct.toFixed(0)}%"></i></span><div class="n">${fmt(u.end)} / ${fmt(u.start)}${lost ? `<em>-${fmt(lost)}</em>` : ''}</div></div></div>`; };
  function detail() {
    const r = (N.reports || []).find(x => x._id === cur), el = $('#rpt .det'); if (!r) { el.innerHTML = ''; return; }
    const m = main(r), bt = R.unpackBattle(r), x = bt && Object.assign({}, r, bt, { a: r.a, d: r.d }), def = r.kind === 'defend', us = m ? r.d : r.a, them = m ? r.a : r.d, loss = l => l.reduce((a, u) => a + u.start - u.end, 0), fm = f => bt && bt.form[f] ? `${ZL.formI(bt.form[f])}<span class="dim" style="font:500 12.5px var(--sans)">${R.FORMS[bt.form[f]].n}</span>` : '';
    const foe = def ? `${ZL.esc(r.by.a)} 的部隊` : r.gar ? `${ZL.esc(r.gar.a)} 的${r.gar.amb ? '伏兵' : '駐軍'}` : r.guard || '守軍';
    el.innerHTML = `<div class="top ${tone(r)}"><b>${title(r)}</b><div><h4>${sub(r)}</h4><span>${ago(r.t)} · (${r.tile[0]}, ${r.tile[1]})${bt ? ` · ${r.rounds} 回合 · ${bt.terr} · ${R.WX[bt.wx].n}${bt.night ? '夜' : ''}` : ''}</span></div></div>
      ${r.kind === 'lost' ? '<p class="none">對方打贏了屯田兵，佔走這塊地。去把它搶回來！</p>' : `${x ? `<p class="why">${ZL.verdict(x, m)}</p>` : ''}
      <div class="sides"><div><h5>${def ? '我方駐軍' : '我軍'}${fm(m)}<em>折損 ${fmt(loss(us))}</em></h5>${us.map(unit).join('')}</div><div><h5>${foe}${fm(1 - m)}<em>折損 ${fmt(loss(them))}</em></h5>${them.map(unit).join('')}</div></div>
      ${extra(r) ? `<p class="xtra ${def ? 'good' : ''}">${extra(r)}</p>` : ''}${r.loot && r.kind === 'attack' ? `<div class="rw"><span class="dim">戰利品</span>${ZL.rw(r.loot)}</div>` : ''}
      ${x ? `<div class="ana"><div>${ZL.dmgHTML(us, x.stat[m], '我方傷害')}</div><div>${ZL.dmgHTML(them, x.stat[1 - m], '對方傷害')}</div></div><div class="ana"><div>${ZL.factorHTML(x, m)}</div><div>${logHTML(r, bt, m)}</div></div>` : ''}`}
      <div class="row"><button class="btn ghost sm" data-a="map">到地圖看</button>${bt ? '<button class="btn gold sm" data-a="play">播放戰鬥</button>' : ''}</div>`;
    if (bt) ZL.preBattle(r.a.concat(r.d).map(u => u.id).filter(id => R.GEN[id]));
  }
  /** 關鍵時刻：大傷害、倒下、控制、天氣改變 */
  function logHTML(r, bt, m) {
    const nm = (s, i) => ((s ? r.d : r.a)[i] || {}).name, out = [];
    for (const e of bt.log) {
      if (e.a[1] < 0) continue; const who = nm(...e.a), en = e.a[0] !== m, d = e.t.filter(t => t[2] === 'd').reduce((a, t) => a + t[3], 0), dead = e.t.filter(t => t[2] === 'x').map(t => nm(t[0], t[1])), ctl = e.t.filter(t => t[2] === 's' && R.ST[t[3]].ctl);
      const T = e.s && R.TAC[e.s] ? `【${R.TAC[e.s].n}】` : e.k === 'dot' ? R.ST[e.s].n : '普攻';
      if (dead.length) out.push([9e9, e.r, en, `${T}${e.k === 'dot' ? '' : `造成 ${fmt(d)}，`}${dead.join('、')} 倒下`, who]); else if (ctl.length) out.push([2500 * ctl.length + d, e.r, en, `${T}讓 ${ctl.map(t => nm(t[0], t[1])).join('、')} ${R.ST[ctl[0][3]].n}`, who]); else if (d > 0 && e.s && e.k !== 'dot') out.push([d, e.r, en, `${T}造成 ${fmt(d)} 傷害`, who]);
    }
    const top = out.map((x, i) => x.concat(i)).sort((a, b) => b[0] - a[0]).slice(0, 7).sort((a, b) => a[5] - b[5]);
    return `<h6>關鍵時刻</h6><ul class="lgs">${top.map(x => `<li class="${x[2] ? 'en' : ''}"><span>第 ${x[1]} 回合</span><div><b>${x[4]}</b> ${x[3]}</div></li>`).join('')}</ul>`;
  }
  function open(id) { cur = id || cur || ((N.reports || [])[0] || {})._id || null; list(); detail(); $('#rpt').classList.add('on'); }
  function close() { $('#rpt').classList.remove('on'); }
  $('#rpt').addEventListener('click', e => {
    if (e.target.closest('.x') || e.target.classList.contains('bk')) { SFX.tap(); close(); return; }
    const it = e.target.closest('.ri'); if (it) { SFX.tap(); cur = it.dataset.id; list(); detail(); $('#rpt .det').scrollTop = 0; return; }
    const a = e.target.closest('[data-a]'), r = (N.reports || []).find(x => x._id === cur); if (!a || !r) return; SFX.tap();
    if (a.dataset.a === 'map') { close(); ZL.go('map'); ZL.Map.lookAt(...r.tile); } else ZL.Battle.play(r);
  });
  N.on(w => { if (w === 'reports' && $('#rpt').classList.contains('on')) { list(); detail(); } });
  ZL.Report = { open, close, arrive, sub, title };
})();
