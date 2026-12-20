/* 戰報：抵達時的戰果橫幅、戰報清單與詳情 */
(function () {
  const { $, fmt, FX, SFX } = ZL, N = ZL.Net, R = window.ZLR;
  const G = id => ZL.GENERALS.find(g => g.id === id);
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? '剛剛' : s < 3600 ? Math.floor(s / 60) + ' 分鐘前' : s < 86400 ? Math.floor(s / 3600) + ' 小時前' : Math.floor(s / 86400) + ' 天前'; };
  const amb = r => !!(r.gar && r.gar.amb);
  const resTxt = o => Object.entries(o || {}).map(([k, n]) => `${k} ${fmt(n)}`).join('、');
  const title = r => r.kind === 'lost' ? '失守' : r.kind === 'defend' ? (r.dwin ? (amb(r) ? '伏擊成功' : '守住了') : r.draw ? '僵持' : '失守') : r.win ? '大捷' : r.draw ? '僵持' : amb(r) ? '中伏' : '敗北';
  const tone = r => r.kind === 'lost' ? 'lose' : r.kind === 'defend' ? (r.dwin ? 'win' : r.draw ? 'draw' : 'lose') : r.win ? 'win' : r.draw ? 'draw' : 'lose';
  const sub = r => {
    const by = r.by ? `${R.FAC_NAME[r.by.f]} · ${r.by.a}` : '';
    if (r.kind === 'lost') return `${r.name} 被 ${by} 攻佔`;
    if (r.kind === 'defend') return r.dwin ? `${by} 來犯 ${r.name}，${amb(r) ? '伏兵四起，把敵軍打爆' : '駐守部隊擊退敵軍'}` : r.draw ? `${by} 來犯 ${r.name}，雙方僵持` : `${by} 打敗駐守部隊${r.taken ? '，佔領了 ' + r.name : ''}`;
    if (r.win) return r.gar ? `擊敗 ${r.gar.a} 的${r.gar.amb ? '伏兵' : '駐守部隊'}${r.taken ? '，佔領 ' + r.name : ''}` : r.taken ? `佔領 ${r.name}` : `擊敗 ${r.name} 的守軍`;
    if (r.draw) return `${r.name} · 8 回合未分勝負，部隊撤回`;
    if (amb(r)) return `${r.name} 藏著 ${r.gar.a} 的埋伏！`;
    return r.gar ? `${r.name} 的駐守部隊太強，部隊敗退` : `${r.name} 的守軍太強，部隊敗退`;
  };
  const extra = r => {
    if (!r.stolen && !r.chase) return '';
    const ch = r.chase ? (r.kind === 'defend' ? `敵軍被追殺 ${fmt(r.chase)} 兵，` : `被追殺 ${fmt(r.chase)} 兵，`) : '';
    return r.kind === 'defend' ? `伏擊戰果：${ch}搶得 ${resTxt(r.stolen)}` : `中伏損失：${ch}被搶走 ${resTxt(r.stolen)}`;
  };
  let cur = null;

  /* ---------- 戰果橫幅 ---------- */
  function arrive(r, more) {
    document.querySelectorAll('.rban').forEach(x => x.remove());
    const el = document.createElement('div');
    el.className = 'rban ' + tone(r) + (amb(r) && !r.draw && (r.kind === 'defend' ? r.dwin : !r.win) ? ' amb' : '');
    el.innerHTML = `<div class="ink"></div><b>${title(r)}</b><span>${sub(r)}${more ? `（另有 ${more} 份新戰報）` : ''}</span>${extra(r) ? `<em class="lt">${extra(r)}</em>` : ''}${r.loot ? `<em class="lt">戰利品：銅幣 +${fmt(r.loot.coin)}${Object.entries(r.loot.items || {}).map(([id, n]) => '、' + (R.ITEMS[id] ? R.ITEMS[id].n : id) + ' ×' + n).join('')}</em>` : ''}<div class="bb">${r.log && r.log.length ? '<button data-b="play">觀看戰鬥</button>' : ''}<button data-b="rep">查看戰報</button></div>`;
    $('#stage').appendChild(el);
    el.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); el.remove(); if (b.dataset.b === 'play') ZL.Battle.play(r); else ZL.openReports(r._id); });
    const good = r.kind === 'defend' ? r.dwin : r.win;
    if (good) { SFX.boom(); setTimeout(() => SFX.gong(), 180); FX.shake = 14; FX.spark(640, 330, 120, '255,214,140', [5, 18], [0.6, 1.4]); FX.rise(640, 420, 50, '255,214,140'); }
    else { SFX.drum(); setTimeout(() => SFX.drum(), 220); FX.shake = 8; FX.spark(640, 330, 50, '255,120,100', [3, 10]); }
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 600); }, 4200);
    if (ZL.SET.autoplay && r.log && r.log.length && !document.body.classList.contains('battling')) setTimeout(() => { if (el.isConnected) { el.remove(); ZL.Battle.play(r); } }, 1400);
  }

  /* ---------- 清單 ---------- */
  function list() {
    const rs = N.reports || [];
    $('#rpt .list').innerHTML = `<h3>戰報</h3>` + (rs.length ? rs.map(r => `
      <button class="it ${tone(r)}${cur === r._id ? ' on' : ''}" data-id="${r._id}">
        <b>${title(r)}</b><div><span>${r.name}</span><small>${ago(r.t)}</small></div></button>`).join('')
      : '<p class="none">還沒有戰報。到地圖點一格和你相鄰的土地出征吧。</p>');
  }
  function unitRow(u, enemy) {
    const g = G(u.id), lost = u.start - u.end, pct = u.start ? u.end / u.start * 100 : 0;
    return `<div class="u">${g ? `<img src="assets/card/${g.img}.webp" alt="">` : '<span class="npc">守</span>'}
      <div><div class="nm"><b>${u.name}</b><small>Lv${u.lv}</small></div>
      <div class="bar"><i style="width:${pct.toFixed(1)}%"></i></div>
      <div class="n">${fmt(u.end)} / ${fmt(u.start)}${lost ? `<em>-${fmt(lost)}</em>` : ''}</div></div></div>`;
  }
  function detail() {
    const r = (N.reports || []).find(x => x._id === cur);
    const el = $('#rpt .det');
    if (!r) { el.innerHTML = ''; return; }
    const sk = (r.log || []).filter(e => e.k === 'skill' || e.k === 'counter' || e.k === 'heal').slice(0, 9).map(e => {
      const side = e.a[0] === 0 ? r.a : r.d, u = side[e.a[1]], dmg = e.t.reduce((a, x) => a + Math.max(0, x[2]), 0), heal = e.t.reduce((a, x) => a + Math.max(0, -x[2]), 0);
      return `<li class="${e.a[0] ? 'en' : ''}"><span>第 ${e.r} 回合</span><b>${u ? u.name : ''}</b>發動【${e.s}】${heal ? `恢復 ${fmt(heal)} 兵力` : `造成 ${fmt(dmg)} 傷害`}</li>`;
    }).join('');
    const def = r.kind === 'defend', me = def ? r.d : r.a, them = def ? r.a : r.d;
    const lossA = me.reduce((a, u) => a + u.start - u.end, 0), lossD = them.reduce((a, u) => a + u.start - u.end, 0);
    const foeLabel = def ? `${R.FAC_NAME[r.by.f]} · ${r.by.a} 的來犯部隊` : r.gar ? `${R.FAC_NAME[r.gar.f]} · ${r.gar.a} 的${r.gar.amb ? '伏兵' : '駐守部隊'}` : `${r.foe ? `${R.FAC_NAME[r.foe.f]} · ${r.foe.a} 的` : ''}守軍`;
    el.innerHTML = `
      <div class="top ${tone(r)}"><b>${title(r)}</b><div><h4>${sub(r)}</h4><span>${ago(r.t)} · 座標 (${r.tile[0]}, ${r.tile[1]}) · ${r.kind === 'lost' ? '' : `共 ${r.rounds} 回合`}</span></div></div>
      ${r.kind === 'lost' ? '<p class="none">對方的部隊打下了你的土地。把它搶回來吧！</p>' : `
      ${amb(r) ? `<div class="ambx"><img src="assets/ui/amb-scene.webp" alt=""><b>${def ? '伏兵四起' : '中了埋伏'}</b></div>` : ''}
      <div class="sides"><div><h5>${def ? '我方駐守' : '我軍'} <em>折損 ${fmt(lossA)}</em></h5>${me.map(u => unitRow(u)).join('')}</div>
      <div class="vs">VS</div>
      <div><h5>${foeLabel} <em>折損 ${fmt(lossD)}</em></h5>${them.map(u => unitRow(u, true)).join('')}</div></div>
      ${extra(r) ? `<p class="xtra ${def ? 'good' : 'bad'}">${extra(r)}</p>` : ''}
      ${r.loot ? `<h5>戰利品</h5><div class="loot"><em class="cn">銅幣 +${fmt(r.loot.coin)}</em>${Object.entries(r.loot.items || {}).map(([id, n]) => `<em><img src="assets/item/${id}.webp" alt="">${R.ITEMS[id] ? R.ITEMS[id].n : id} ×${n}</em>`).join('')}</div>` : ''}
      ${sk ? `<h5>戰法紀錄</h5><ul class="log">${sk}</ul>` : ''}`}
      <div class="row"><button class="btn ghost" id="rMap">在地圖上查看</button><button class="btn gold" id="rPlay" ${r.log && r.log.length ? '' : 'disabled'}>播放戰鬥</button></div>`;
    $('#rMap').onclick = () => { close(); ZL.go('map'); ZL.Map.lookAt(r.tile[0], r.tile[1]); };
    const pb = $('#rPlay'); if (pb) pb.onclick = () => { ZL.SFX.tap(); ZL.Battle.play(r); };
  }
  function open(id) {
    cur = id || cur || ((N.reports || [])[0] || {})._id || null;
    list(); detail();
    $('#rpt').classList.add('on');
  }
  function close() { $('#rpt').classList.remove('on'); }
  $('#rpt').addEventListener('click', e => {
    if (e.target.closest('.x') || e.target.classList.contains('bk')) { ZL.SFX.tap(); close(); return; }
    const it = e.target.closest('.it'); if (it) { ZL.SFX.tap(); cur = it.dataset.id; list(); detail(); }
  });
  N.on(w => { if (w === 'reports' && $('#rpt').classList.contains('on')) { list(); detail(); } });
  ZL.Report = { open, close, arrive };
})();
