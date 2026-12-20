/* 大地圖：六角格、領土、城池、行軍、出征 */
(function () {
  const { $ } = ZL, R = window.ZLR, N = ZL.Net;
  const HR = 28, HW = Math.sqrt(3) * HR, RH = HR * 1.5, COLS = R.COLS, ROWS = R.ROWS, MW = 1536, MH = 1024, Q = 1.5;
  const cv = $('#mapcv'), cx = cv.getContext('2d');
  const img = new Image(); img.src = 'assets/map.webp';
  const spr = {}; ['city-1', 'city-2', 'city-3', 'camp', 'ic-gar', 'ic-amb'].forEach(n => { const i = new Image(); i.src = `assets/ui/${n}.webp`; spr[n] = i; });
  const ok = i => i && i.complete && i.naturalWidth;
  function sprite(n, x, y, w) { const i = spr[n]; if (!ok(i)) return false; const h = w * i.naturalHeight / i.naturalWidth; cx.drawImage(i, x - w / 2, y - h * 0.62, w, h); return h; }
  function base2(x, y, rx, col, a) { cx.fillStyle = `rgba(${col},${a})`; cx.beginPath(); cx.ellipse(x, y + 6, rx, rx * 0.42, 0, 0, 7); cx.fill(); }
  const center = (c, r) => [HW * (c + 0.5 * (r & 1)) + HW / 2, r * RH + HR + 6];
  const hd = R.hd, key = R.key;
  const NUM = '一二三四五';
  const fmtT = s => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  ZL.fmtT = fmtT;

  /* ---------- 格子 ---------- */
  const cells = [], byKey = {};
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const t = R.tile(c, r); t.zone = R.zone(c, r); t.k = key(c, r);
    cells.push(t); byKey[t.k] = t;
  }
  const own = k => (N.map.t || {})[k] || null;
  const me = () => ZL.view;
  const isMine = k => { const o = own(k); return o && o.o === N.uid; };
  /** 我在這一格駐守的部隊編號（沒有就是 -1） */
  const myGar = k => { const v = me(); return v ? v.squads.findIndex(s => s.st === 'gar' && s.at === k) : -1; };
  /** 偵查結果暫存：{ 格子: { gar, t } } */
  const scouted = {};
  const scoutGar = k => { const x = scouted[k]; return x && Date.now() - x.t < 10 * 60e3 ? x : null; };
  const frontier = () => {
    const v = me(); if (!v) return new Set();
    const mine = new Set(v.land.concat([key(...v.home)])), out = new Set();
    mine.forEach(k => R.nbrs(...R.unkey(k)).forEach(([x, y]) => { const kk = key(x, y), o = own(kk); if (!mine.has(kk) && !(o && o.f === v.fac)) out.add(kk); }));
    return out;
  };

  /* ---------- 靜態底圖：地形、勢力、國界（地圖有變化才重畫） ---------- */
  const base = document.createElement('canvas'); base.width = MW * Q; base.height = MH * Q;
  const b = base.getContext('2d'); b.scale(Q, Q);
  const hexPath = (g, x, y, rr = HR) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30); g[i ? 'lineTo' : 'moveTo'](x + rr * Math.cos(a), y + rr * Math.sin(a)); } g.closePath(); };
  const NB = r => (r & 1) ? [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]] : [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  let ready = false;
  function drawBase() {
    b.drawImage(img, 0, 0, MW, MH);
    b.fillStyle = 'rgba(6,7,11,.3)'; b.fillRect(0, 0, MW, MH);
    for (const k of cells) {
      const [x, y] = center(k.c, k.r), o = own(k.k);
      hexPath(b, x, y, HR - 0.5);
      if (o) { b.fillStyle = `rgba(${ZL.FACTIONS[o.f].rgb},${o.o === N.uid ? 0.4 : 0.27})`; b.fill(); }
      else if (k.zone) { b.fillStyle = `rgba(${ZL.FACTIONS[k.zone].rgb},.07)`; b.fill(); }
      b.strokeStyle = 'rgba(255,240,200,.07)'; b.lineWidth = 1; b.stroke();
    }
    // 國界：有主的格子跟不同陣營（或無主）相鄰的邊
    b.lineCap = 'round';
    for (const pass of [[7, 0.18], [2.2, 0.9]]) for (const k of cells) {
      const o = own(k.k); if (!o) continue;
      const [x, y] = center(k.c, k.r), nb = NB(k.r);
      for (let i = 0; i < 6; i++) {
        const n = own(key(k.c + nb[i][0], k.r + nb[i][1]));
        if (n && n.f === o.f) continue;
        const ang = [0, -60, -120, 180, 120, 60][i], p1 = Math.PI / 180 * (ang - 30), p2 = Math.PI / 180 * (ang + 30);
        b.strokeStyle = `rgba(${ZL.FACTIONS[o.f].rgb},${pass[1]})`; b.lineWidth = pass[0];
        b.beginPath(); b.moveTo(x + (HR - 2) * Math.cos(p1), y + (HR - 2) * Math.sin(p1)); b.lineTo(x + (HR - 2) * Math.cos(p2), y + (HR - 2) * Math.sin(p2)); b.stroke();
      }
    }
    for (const k of cells) if (isMine(k.k)) { const [x, y] = center(k.c, k.r); hexPath(b, x, y, HR - 4); b.strokeStyle = 'rgba(255,214,140,.6)'; b.lineWidth = 1.4; b.stroke(); }
    legend();
  }
  function legend() {
    const n = { wei: 0, shu: 0, wu: 0 }; let tot = 0;
    Object.values(N.map.t || {}).forEach(o => { n[o.f]++; tot++; });
    $('#legend .mini').innerHTML = `<i style="color:var(--wei)">${n.wei}</i><i style="color:var(--shu)">${n.shu}</i><i style="color:var(--wu)">${n.wu}</i>`;
    $('#lgWei').textContent = n.wei; $('#lgShu').textContent = n.shu; $('#lgWu').textContent = n.wu; $('#lgNone').textContent = cells.length - tot;
    // 勢力榜：依佔地數排名
    const by = {};
    Object.values(N.map.t || {}).forEach(o => { const x = by[o.o] = by[o.o] || { a: o.a, f: o.f, n: 0, me: o.o === N.uid }; x.n++; });
    const top = Object.values(by).sort((a, b) => b.n - a.n), mi = top.findIndex(x => x.me);
    $('#rank').innerHTML = '<div class="hd">勢力榜</div>' + top.slice(0, 5).map((x, i) => `<div class="${x.me ? 'me' : ''}"><em>${i + 1}</em><i style="background:${ZL.FACTIONS[x.f].color}"></i>${x.a}<b>${x.n}</b></div>`).join('') +
      (mi >= 5 ? `<div class="me"><em>${mi + 1}</em><i style="background:${ZL.FACTIONS[top[mi].f].color}"></i>${top[mi].a}<b>${top[mi].n}</b></div>` : '');
  }
  let fr = new Set();
  function mapChanged() { fr = frontier(); if (ready) drawBase(); }

  /* ---------- 攝影機 ---------- */
  const cam = { x: 0, y: 0, z: 1 };
  let W = 1280, H = 720, k = 1, minZ = 0.8;
  function clampCam() {
    cam.z = Math.max(minZ, Math.min(2.6, cam.z));
    const hw = W / 2 / cam.z, hh = H / 2 / cam.z;
    cam.x = Math.max(hw, Math.min(MW - hw, cam.x)); cam.y = Math.max(hh, Math.min(MH - hh, cam.y));
  }
  ZL.onResize(v => {
    W = v.VW; H = v.VH; k = v.k;
    Object.assign(cv.style, { left: -v.OX + 'px', top: -v.OY + 'px', width: W + 'px', height: H + 'px' });
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    minZ = Math.max(W / MW, H / MH); clampCam();
  });
  function lookAt(c, r, z) { const [x, y] = center(c, r); cam.x = x + 40 / (z || cam.z); cam.y = y - 20 / (z || cam.z); if (z) cam.z = z; clampCam(); }
  const toWorld = (sx, sy) => [cam.x + (sx - W / 2) / cam.z, cam.y + (sy - H / 2) / cam.z];
  function pick(wx, wy) {
    let best = null, bd = 1e9;
    const r = Math.round((wy - HR - 6) / RH);
    for (let rr = r - 1; rr <= r + 1; rr++) for (let c = 0; c < COLS; c++) {
      const kk = byKey[key(c, rr)]; if (!kk) continue;
      const [x, y] = center(c, rr), d = (x - wx) ** 2 + (y - wy) ** 2; if (d < bd) { bd = d; best = kk; }
    }
    return bd < HR * HR * 1.1 ? best : null;
  }

  /* ---------- 輸入：拖曳、雙指縮放、滾輪 ---------- */
  const pts = new Map(); let downAt = null, moved = 0, pinch = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e));
    if (pts.size === 1) { downAt = pos(e); moved = 0; }
    if (pts.size === 2) { const [a, b2] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b2[0], a[1] - b2[1]), z: cam.z }; }
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const p = pos(e), prev = pts.get(e.pointerId); pts.set(e.pointerId, p);
    if (pts.size === 1) { cam.x -= (p[0] - prev[0]) / cam.z; cam.y -= (p[1] - prev[1]) / cam.z; moved += Math.abs(p[0] - prev[0]) + Math.abs(p[1] - prev[1]); clampCam(); }
    else if (pts.size === 2 && pinch) {
      const [a, b2] = [...pts.values()], m = [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2], before = toWorld(...m);
      cam.z = pinch.z * Math.hypot(a[0] - b2[0], a[1] - b2[1]) / pinch.d; clampCam();
      const after = toWorld(...m); cam.x += before[0] - after[0]; cam.y += before[1] - after[1]; clampCam(); moved = 99;
    }
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
    if (pts.size === 0 && moved < 8 && downAt) select(pick(...toWorld(...downAt)));
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(pos(e), Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  function zoomAt(p, f) { const before = toWorld(...p); cam.z *= f; clampCam(); const after = toWorld(...p); cam.x += before[0] - after[0]; cam.y += before[1] - after[1]; clampCam(); }
  $('#zIn').onclick = () => { ZL.SFX.tap(); zoomAt([W / 2, H / 2], 1.3); };
  $('#zOut').onclick = () => { ZL.SFX.tap(); zoomAt([W / 2, H / 2], 1 / 1.3); };

  /* ---------- 格子資訊卡 ---------- */
  let sel = null;
  const tName = t => t.city ? t.city.name : `${t.terr} Lv${t.lv}`;
  function why(t) {
    const v = me(), o = own(t.k);
    if (!v) return '';
    if (o && o.o === N.uid) return o.h ? '這是你的主城' : '這是你的領地';
    if (o && o.f === v.fac) return '同國盟友的土地';
    if (o && o.h) return '敵方主城要等攻城戰開放';
    if (t.city && !R.siegeOpen(Date.now(), N.season())) return '城池只能在攻城時段進攻（週三、週六 21:00）';
    if (!fr.has(t.k)) return '只能進攻和你領地相鄰的格子';
    if (v.land.length >= R.landMax(v)) return `土地已達上限 ${R.landMax(v)} 格，先升級主城府`;
    return '';
  }
  function select(kk) {
    sel = kk; closeDlg();
    if (!kk) { $('#tile').classList.remove('on'); return; }
    ZL.SFX.tap();
    const v = me(), o = own(kk.k), f = o ? ZL.FACTIONS[o.f] : null, dist = v ? hd([kk.c, kk.r], v.home) : 0;
    let owner = '無主之地';
    if (o) owner = o.o === N.uid ? (o.h ? '你的主城' : '你的領地') : `${f.full} · ${o.a}${o.h ? '（主城）' : ''}`;
    else if (kk.city && kk.city.lv === 3) owner = '無人佔領 · 賽季勝利條件';
    const TER = { 平原: 'plain', 農田: 'farm', 森林: 'forest', 丘陵: 'hill', 山地: 'mount', 河岸: 'river' };
    $('#tArt').style.backgroundImage = `url(assets/ui/${kk.city ? 'city-' + kk.city.lv : o && o.h ? 'camp' : 'ter-' + TER[kk.terr]}.webp)`;
    $('#tArt').className = kk.city || (o && o.h) ? 'spr' : '';
    $('#tName').textContent = o && o.h ? `${o.a} 的主城` : tName(kk);
    $('#tSub').textContent = (kk.city ? ['', '縣城', '郡城', '天下之中'][kk.city.lv] + ` · Lv${kk.lv} · ` : '') + `座標 (${kk.c}, ${kk.r})`;
    const tp = R.tileProd(kk), npc = R.npcUnits(kk.lv, !!kk.city, !!o), gp = R.power(npc);
    const mineLand = o && o.o === N.uid && !o.h, gi = mineLand ? myGar(kk.k) : -1, sc = scoutGar(kk.k);
    let garRow = null;
    if (mineLand) {
      if (gi < 0) garRow = ['駐守', '<span style="color:#9c9484">無（由屯田兵看守）</span>'];
      else {
        const sq = v.squads[gi], g = ZL.GENERALS.find(x => x.id === sq.g[0]), go = sq.arr > Date.now();
        garRow = ['駐守', `<span class="gtag ${sq.amb ? 'amb' : ''}"><img src="assets/ui/${sq.amb ? 'ic-amb' : 'ic-gar'}.webp" alt="">第${NUM[gi]}隊 · ${g ? g.name : ''}${sq.amb ? ' · 埋伏' : ''}${go ? ' · 前往中' : ''}</span>`];
      }
    }
    const foeGar = o && o.o !== N.uid && o.gd;
    $('#tDl').innerHTML = [
      ['擁有者', `<span style="color:${f ? f.color : '#c9c1ad'}">${owner}</span>`],
      ['佔領後產出', `${ZL.ri(tp.res, 'sm')}${tp.res} +${ZL.fmt(tp.n)}／時`],
      garRow,
      ['守軍', o && o.o === N.uid ? '—' : foeGar ? '<span class="gtag"><img src="assets/ui/ic-gar.webp" alt="">有部隊駐守</span>' : `3 隊 · ${ZL.fmt(npc.reduce((a, u) => a + u.troops, 0))} 兵`],
      ['守軍戰力', o && o.o === N.uid ? '—' : foeGar ? (sc && sc.gar ? ZL.fmt(sc.gar.power) : '？（先偵查）') : ZL.fmt(gp)],
      ['距離主城', `${dist} 格`]
    ].filter(Boolean).map(([a, x]) => `<dt>${a}</dt><dd>${x}</dd>`).join('');
    const w = mineLand ? '' : why(kk);
    $('#tGo').disabled = !!w; $('#tGo').textContent = mineLand ? (gi >= 0 ? '撤回部隊' : '派兵駐守') : kk.city ? '攻城' : '出征';
    $('#tGo').classList.toggle('ghost', mineLand && gi >= 0); $('#tGo').classList.toggle('gold', !(mineLand && gi >= 0));
    $('#tWhy').textContent = w;
    $('#tile').classList.add('on');
  }
  $('#tileX').onclick = () => select(null);
  $('#lgTog').onclick = () => { ZL.SFX.tap(); $('#legend').classList.toggle('min'); };
  $('#tGo').onclick = async () => {
    if (!sel) return;
    const o = own(sel.k);
    if (o && o.o === N.uid && !o.h) {
      const gi = myGar(sel.k);
      if (gi < 0) { openDlg(sel, 'gar'); return; }
      const b2 = $('#tGo'); b2.disabled = true; b2.textContent = '傳令中…';
      try { const r = await N.call('recall', { i: gi }); ZL.SFX.whoosh(0.4); ZL.toast(`第${NUM[gi]}隊撤回，${fmtT((r.back - Date.now()) / 1000)} 後回到主城`); ZL.apply(); }
      catch (e) { ZL.toast(e.message || '撤回失敗'); }
      select(byKey[sel.k]);
      return;
    }
    openDlg(sel);
  };
  $('#tSpy').onclick = async () => {
    if (!sel) return;
    const o = own(sel.k), v = me();
    if (!o || o.o === N.uid) { const npc = R.npcUnits(sel.lv, !!sel.city); ZL.toast(`守軍：${npc.map(u => u.name).join('、')}，每隊 ${ZL.fmt(npc[0].troops)} 兵`); return; }
    if (!v.bld.spy) { ZL.toast('要先在主城蓋密探所，才能偵查其他主公'); return; }
    const b = $('#tSpy'); b.disabled = true; b.textContent = '密探出發…';
    try {
      const r = await N.call('scout', { to: [sel.c, sel.r] });
      ZL.SFX.chime(2);
      const f = ZL.FACTIONS[r.fac], g = r.lead ? ZL.GENERALS.find(x => x.id === r.lead) : null;
      scouted[sel.k] = { gar: r.gar, t: Date.now() };
      const gg = r.gar ? ZL.GENERALS.find(x => x.id === r.gar.lead) : null;
      $('#tDl').innerHTML = [
        ['此格駐守', r.gar ? `<span class="gtag"><img src="assets/ui/ic-gar.webp" alt="">${gg ? gg.name : ''} · 戰力 ${ZL.fmt(r.gar.power)}</span>` : '<span style="color:#9c9484">沒看到駐守部隊</span>'],
        ['主公', `<span style="color:${f.color}">${f.full} · ${r.alias}</span>`], ['領地', `${r.land} 格`], ['主城府', `Lv${r.palace}`],
        ['主將', g ? `${g.name}（${'★'.repeat(g.star)}）` : '—'], ['最強部隊', ZL.fmt(r.best)], ['總兵力', `${ZL.fmt(r.troops)}${r.starve ? '（斷糧中！）' : ''}`], ['武將數', r.gens]
      ].map(([a, x]) => `<dt>${a}</dt><dd>${x}</dd>`).join('');
      $('#tWhy').textContent = `密探回報（花費糧草 ${R.SCOUT_GRAIN}）`;
    } catch (e) { ZL.toast(e.message || '偵查失敗'); }
    b.disabled = false; b.textContent = '偵查';
  };

  /* ---------- 出征視窗 ---------- */
  let dlgT = null, dlgSq = -1, dlgMode = 'atk', dlgAmb = false;
  function closeDlg() { $('#mdlg').classList.remove('on'); dlgT = null; }
  function openDlg(t, mode) {
    dlgT = t; dlgMode = mode || 'atk'; const v = me();
    if (dlgMode === 'gar' && dlgAmb && v.squads.some(s => s.st === 'gar' && s.amb)) dlgAmb = false;
    const ok = v.squads.map((s, i) => i < R.squadSlots(v) && s.st === 'home' && s.g[0] && s.tr.reduce((a, b2) => a + b2, 0) >= 100);
    if (!ok[dlgSq]) dlgSq = ok.indexOf(true);
    $('#tile').classList.remove('on');
    renderDlg(); $('#mdlg').classList.add('on'); ZL.SFX.whoosh(0.3);
  }
  function renderGar() {
    const t = dlgT, v = me(), slots = R.squadSlots(v), hasAmb = v.squads.some(s => s.st === 'gar' && s.amb);
    const rows = v.squads.slice(0, Math.min(5, slots + 1)).map((s, i) => {
      const lead = s.g[0] ? ZL.GENERALS.find(g => g.id === s.g[0]) : null, tr = s.tr.reduce((a, b2) => a + b2, 0);
      let st = '', dis = false;
      if (i >= slots) { st = `校場 Lv${i + 1} 解鎖`; dis = true; }
      else if (!lead) { st = '尚未編成'; dis = true; }
      else if (s.st === 'gar') { st = s.amb ? '埋伏中' : '駐守中'; dis = true; }
      else if (s.st !== 'home') { st = '出征中'; dis = true; }
      else if (tr < 100) { st = '兵力不足'; dis = true; }
      else st = `兵力 ${ZL.fmt(tr)}`;
      return `<button class="sq${i === dlgSq ? ' on' : ''}" data-i="${i}" ${dis ? 'disabled' : ''}>${lead ? `<img src="assets/card/${lead.img}.webp" alt="">` : '<span class="em">＋</span>'}<b>第${NUM[i]}隊${lead ? ' · ' + lead.name : ''}</b><span>${st}</span></button>`;
    }).join('');
    let plan = '<div class="none">沒有可以派出的部隊。到「部隊」編成武將、補滿兵力再來。</div>', can = false;
    if (dlgSq >= 0) {
      const pl = R.marchPlan(v, dlgSq, [t.c, t.r]), mine = R.power(R.squadUnits(v, dlgSq), v.starve), lack = v.res.糧 < pl.grain;
      const up = pl.troops * R.UPKEEP * (dlgAmb ? R.AMB_UPKEEP : 1);
      can = !lack && !(dlgAmb && hasAmb);
      plan = `<dl>
        <dt>距離主城</dt><dd>${pl.dist} 格 · ${fmtT(pl.sec / N.speed())} 後就位</dd>
        <dt>糧草消耗</dt><dd class="${lack ? 'no' : ''}">${ZL.ri('糧', 'sm')}${ZL.fmt(pl.grain)}<small>／持有 ${ZL.fmt(v.res.糧)}</small></dd>
        <dt>每小時軍糧</dt><dd>${ZL.ri('糧', 'sm')}-${ZL.fmt(up)}${dlgAmb ? '<small>（埋伏 ×2）</small>' : ''}</dd>
        <dt>駐守戰力</dt><dd style="color:var(--gold2)">${ZL.fmt(mine)}</dd>
      </dl>
      ${lack ? '<p class="warn">糧草不夠走這一趟</p>' : dlgAmb && hasAmb ? `<p class="warn">同時只能有 ${R.AMB_MAX} 隊埋伏，先撤回原本那隊</p>` : dlgAmb ? `<p class="hint2">敵人偵查也看不到埋伏。來犯的敵軍打輸會被追殺，多折損 ${R.AMB_CHASE * 100}% 兵力，還會被你搶走 ${R.AMB_STEAL * 100}% 的資源（每種最多 ${ZL.fmt(R.AMB_STEAL_MAX)}）</p>` : '<p class="hint2">敵人來打這一格時要先打贏你的部隊。偵查看得到這裡有駐守，會讓人不敢亂來</p>'}`;
    }
    $('#mdlg').innerHTML = `<button class="x" aria-label="關閉">×</button>
      <div class="hd"><h3>${dlgAmb ? '設下埋伏' : '派兵駐守'} · ${tName(t)}</h3><span>座標 (${t.c}, ${t.r})</span></div>
      <div class="gmode"><button data-m="gar" class="${dlgAmb ? '' : 'on'}"><img src="assets/ui/ic-gar.webp" alt=""><b>駐守</b><span>明著守，嚇阻敵人</span></button><button data-m="amb" class="amb ${dlgAmb ? 'on' : ''}"><img src="assets/ui/ic-amb.webp" alt=""><b>埋伏</b><span>${hasAmb ? '已有一隊埋伏' : '暗著守，打爆來犯者'}</span></button></div>
      <div class="sqs">${rows}</div><div class="plan">${plan}</div>
      <button class="btn gold" id="mGo" ${can ? '' : 'disabled'}>${dlgAmb ? '設下埋伏' : '派兵駐守'}</button>`;
  }
  function renderDlg() {
    const t = dlgT, v = me(); if (!t || !v) return;
    if (dlgMode === 'gar') return renderGar();
    const slots = R.squadSlots(v), npc = R.npcUnits(t.lv, !!t.city, !!own(t.k)), ot = own(t.k), sc = scoutGar(t.k), gd = !!(ot && ot.gd);
    const gp = gd ? (sc && sc.gar ? sc.gar.power : 0) : R.power(npc);
    const rows = v.squads.slice(0, Math.min(5, slots + 1)).map((s, i) => {
      const lead = s.g[0] ? ZL.GENERALS.find(g => g.id === s.g[0]) : null, tr = s.tr.reduce((a, b2) => a + b2, 0);
      let st = '', dis = false;
      if (i >= slots) { st = `校場 Lv${i + 1} 解鎖`; dis = true; }
      else if (!lead) { st = '尚未編成'; dis = true; }
      else if (s.st !== 'home') { st = '出征中'; dis = true; }
      else if (tr < 100) { st = '兵力不足'; dis = true; }
      else st = `兵力 ${ZL.fmt(tr)}`;
      return `<button class="sq${i === dlgSq ? ' on' : ''}" data-i="${i}" ${dis ? 'disabled' : ''}>${lead ? `<img src="assets/card/${lead.img}.webp" alt="">` : '<span class="em">＋</span>'}<b>第${NUM[i]}隊${lead ? ' · ' + lead.name : ''}</b><span>${st}</span></button>`;
    }).join('');
    let plan = '<div class="none">沒有可以出征的部隊。到「部隊」編成武將、補滿兵力再來。</div>', can = false;
    if (dlgSq >= 0) {
      const pl = R.marchPlan(v, dlgSq, [t.c, t.r]), mine = R.power(R.squadUnits(v, dlgSq), v.starve);
      const sec = pl.sec / N.speed(), lack = v.res.糧 < pl.grain, odds = gd && !gp ? '未知' : R.odds(mine, gp);
      const oc = { 壓制: '#8ef0b8', 優勢: '#c5f08e', 勢均力敵: '#f0d98e', 劣勢: '#f0a98e', 以卵擊石: '#ff7b6b', 未知: '#b9b0d8' }[odds];
      can = !lack;
      plan = `<dl>
        <dt>行軍距離</dt><dd>${pl.dist} 格（從主城出發）</dd>
        <dt>單程時間</dt><dd>${fmtT(sec)}</dd>
        <dt>糧草消耗</dt><dd class="${lack ? 'no' : ''}">${ZL.ri('糧', 'sm')}${ZL.fmt(pl.grain)}<small>／持有 ${ZL.fmt(v.res.糧)}</small></dd>
        <dt>出征兵力</dt><dd>${ZL.fmt(pl.troops)}</dd>
      </dl>
      <div class="vs"><div><small>我軍戰力</small><b>${ZL.fmt(mine)}</b></div><div class="od" style="color:${oc}">${odds}</div><div><small>${gd ? '駐守部隊' : '守軍戰力'}</small><b>${gd && !gp ? '？' : ZL.fmt(gp)}</b></div></div>
      ${v.starve ? '<p class="warn">斷糧中，戰力只剩 70%</p>' : lack ? '<p class="warn">糧草不夠走這一趟</p>' : gd && !gp ? '<p class="warn">這一格有敵軍駐守，先偵查才知道打不打得過</p>' : (ot ? '<p class="hint2">敵方土地：守軍會依對方城牆等級變強。小心，看不到的埋伏也可能藏在任何一格</p>' : '<p class="hint2">打贏就佔領這一格，部隊會自動回城</p>')}`;
    }
    $('#mdlg').innerHTML = `<button class="x" aria-label="關閉">×</button>
      <div class="hd"><h3>${t.city ? '攻城' : '出征'} · ${tName(t)}</h3><span>座標 (${t.c}, ${t.r})</span></div>
      <div class="sqs">${rows}</div><div class="plan">${plan}</div>
      <button class="btn gold" id="mGo" ${can ? '' : 'disabled'}>出征</button>`;
  }
  $('#mdlg').addEventListener('click', async e => {
    if (e.target.closest('.x')) { ZL.SFX.tap(); closeDlg(); return; }
    const sq = e.target.closest('.sq'); if (sq && !sq.disabled) { dlgSq = +sq.dataset.i; ZL.SFX.tap(); renderDlg(); return; }
    const gm = e.target.closest('.gmode button'); if (gm) { dlgAmb = gm.dataset.m === 'amb'; ZL.SFX.tap(); renderDlg(); return; }
    if (e.target.closest('#mGo') && dlgMode === 'gar') {
      const t = dlgT, btn = $('#mGo'), amb = dlgAmb, i = dlgSq; btn.disabled = true; btn.textContent = '傳令中…';
      try {
        const r = await N.call('garrison', { i, to: [t.c, t.r], amb });
        ZL.SFX.drum(); ZL.FX.shake = 4;
        ZL.toast(`第${NUM[i]}隊${amb ? '前往埋伏' : '前往駐守'}，${fmtT((r.arr - Date.now()) / 1000)} 後就位`);
        closeDlg(); ZL.apply(); select(byKey[t.k]);
      } catch (err) { ZL.toast(err.message || '派兵失敗'); btn.disabled = false; btn.textContent = amb ? '設下埋伏' : '派兵駐守'; }
      return;
    }
    if (e.target.closest('#mGo')) {
      const t = dlgT, btn = $('#mGo'); btn.disabled = true; btn.textContent = '傳令中…';
      try {
        const r = await N.call('march', { i: dlgSq, to: [t.c, t.r] });
        ZL.SFX.drum(); setTimeout(() => ZL.SFX.whoosh(0.6), 120); ZL.FX.shake = 6;
        ZL.toast(`第${NUM[dlgSq]}隊出發！消耗糧草 ${ZL.fmt(r.grain)}`);
        closeDlg(); sel = null;
      } catch (err) { ZL.toast(err.message || '出征失敗'); btn.disabled = false; btn.textContent = '出征'; }
    }
  });

  /* ---------- 行軍清單 ---------- */
  function marchList() {
    const now = Date.now(), ms = Object.values(N.live.m || {}).filter(m => m.u === N.uid && now < m.t2).sort((a, b2) => a.t0 - b2.t0);
    const html = ms.map(m => {
      const g = ZL.GENERALS.find(x => x.id === m.lead), t = byKey[key(...m.to)], go = m.ph === 'go' && now < m.t1;
      const p = go ? (now - m.t0) / (m.t1 - m.t0) : m.ph === 'go' ? 1 : (now - m.t1) / (m.t2 - m.t1);
      const left = go ? (m.t1 - now) / 1000 : (m.t2 - now) / 1000;
      const st = go ? `行軍中 → ${tName(t)}` : m.ph === 'go' ? '交戰中…' : `${m.win ? '凱旋' : m.draw ? '撤退' : '敗退'}回城`;
      return `<button class="mc ${go ? 'go' : m.ph === 'go' ? 'fight' : m.win ? 'win' : 'lose'}" data-k="${key(...m.to)}"><img src="assets/card/${g ? g.img : 'guanyu'}.webp" alt=""><div><div class="hd"><b>第${NUM[m.sq]}隊 · ${g ? g.name : ''}</b><span>${m.ph === 'go' && !go ? '' : fmtT(left)}</span></div><div class="st">${st}</div><div class="bar"><i style="width:${(Math.min(1, Math.max(0, p)) * 100).toFixed(1)}%"></i></div></div></button>`;
    }).join('');
    const el = $('#marches'); if (el._h !== html) { el.innerHTML = html; el._h = html; }
  }
  $('#marches').onclick = e => { const b2 = e.target.closest('.mc'); if (!b2) return; ZL.SFX.tap(); const [c, r] = R.unkey(b2.dataset.k); lookAt(c, r); };

  /* ---------- 每幀繪製 ---------- */
  let active = false, t0 = performance.now(), lastList = 0;
  img.onload = () => { ready = true; mapChanged(); };
  function draw(now) {
    requestAnimationFrame(draw);
    if (!active || !ready) return;
    const t = (now - t0) / 1000, wall = Date.now();
    cx.setTransform(k, 0, 0, k, 0, 0);
    cx.fillStyle = '#05060a'; cx.fillRect(0, 0, W, H);
    cx.save(); cx.translate(W / 2, H / 2); cx.scale(cam.z, cam.z); cx.translate(-cam.x, -cam.y);
    cx.drawImage(base, 0, 0, MW, MH);
    // 可進攻的邊境
    const pulse = 0.25 + 0.2 * Math.sin(t * 2.2);
    cx.setLineDash([4, 5]); cx.strokeStyle = `rgba(255,236,180,${pulse})`; cx.lineWidth = 1.3;
    fr.forEach(kk => { const c = byKey[kk]; if (!c) return; const [x, y] = center(c.c, c.r); hexPath(cx, x, y, HR - 5); cx.stroke(); });
    cx.setLineDash([]);
    // 城池與主城
    for (const c of ZL.CITIES) cityIcon(c, t);
    for (const [kk, o] of Object.entries(N.map.t || {})) if (o.h) homeIcon(R.unkey(kk), o, t);
    // 駐守（所有人看得到）與我自己的埋伏（只有自己看得到）
    const gw = 34 / Math.min(1.6, Math.max(0.8, cam.z));
    for (const [kk, o] of Object.entries(N.map.t || {})) if (o.gd && !o.h) { const [x, y] = center(...R.unkey(kk)); garIcon(x, y - 6, 'ic-gar', gw, o.o === N.uid ? 1 : 0.9, t); }
    if (me()) for (const sq of me().squads) if (sq.st === 'gar' && sq.amb && sq.at) { const [x, y] = center(...R.unkey(sq.at)); garIcon(x, y - 6, 'ic-amb', gw, 0.55 + 0.3 * Math.sin(t * 2.4), t, true); }
    // 行軍
    cx.lineCap = 'round';
    for (const m of Object.values(N.live.m || {})) {
      if (wall >= m.t2) continue;
      const mine = m.u === N.uid, col = ZL.FACTIONS[m.f].rgb, A = center(...m.from), B = center(...m.to);
      const go = m.ph === 'go', p = go ? Math.min(1, (wall - m.t0) / (m.t1 - m.t0)) : Math.min(1, (wall - m.t1) / (m.t2 - m.t1));
      const [sx, sy] = go ? A : B, [ex, ey] = go ? B : A;
      cx.setLineDash([10, 10]); cx.lineDashOffset = -t * 30;
      cx.strokeStyle = mine ? 'rgba(160,255,210,.85)' : `rgba(${col},.7)`; cx.lineWidth = mine ? 3 : 2;
      cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(ex, ey); cx.stroke(); cx.setLineDash([]);
      if (mine) { cx.strokeStyle = 'rgba(80,230,160,.2)'; cx.lineWidth = 10; cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(ex, ey); cx.stroke(); }
      if (go) ring(...B, mine ? 'rgba(255,120,90,' : `rgba(${col},`, t);
      const g = ZL.GENERALS.find(x => x.id === m.lead);
      flag(sx + (ex - sx) * p, sy + (ey - sy) * p, ZL.FACTIONS[m.f].color, g ? g.name[0] : '軍');
    }
    // 選取
    if (sel) { const [x, y] = center(sel.c, sel.r); hexPath(cx, x, y, HR - 1); cx.strokeStyle = `rgba(255,236,170,${0.6 + 0.4 * Math.sin(t * 5)})`; cx.lineWidth = 3; cx.stroke(); }
    if (dlgT) { const [x, y] = center(dlgT.c, dlgT.r); hexPath(cx, x, y, HR - 1); cx.strokeStyle = 'rgba(255,140,110,.95)'; cx.lineWidth = 3; cx.stroke(); }
    // 放大時顯示等級
    if (cam.z > 1.7) {
      cx.font = '600 10px "Noto Sans TC",sans-serif'; cx.textAlign = 'center'; cx.fillStyle = 'rgba(255,240,210,.55)';
      const [ax, ay] = toWorld(0, 0), [bx, by] = toWorld(W, H);
      for (const kk of cells) { if (kk.city || (own(kk.k) || {}).h) continue; const [x, y] = center(kk.c, kk.r); if (x < ax - 40 || x > bx + 40 || y < ay - 40 || y > by + 40) continue; cx.fillText('Lv' + kk.lv, x, y + 4); }
    }
    cx.restore();
    if (now - lastList > 250) { lastList = now; marchList(); }
  }
  requestAnimationFrame(draw);
  function garIcon(x, y, n, w, a, t, glow) {
    const i = spr[n];
    cx.save(); cx.globalAlpha = a;
    if (glow) { const g = cx.createRadialGradient(x, y, 2, x, y, w); g.addColorStop(0, 'rgba(170,120,255,.45)'); g.addColorStop(1, 'rgba(170,120,255,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, w, 0, 7); cx.fill(); }
    if (ok(i)) cx.drawImage(i, x - w / 2, y - w / 2, w, w);
    else { cx.fillStyle = glow ? '#8a6be0' : '#d9a85a'; cx.beginPath(); cx.arc(x, y, w / 3, 0, 7); cx.fill(); }
    cx.restore();
  }
  function ring(x, y, col, t) { const p = (t % 1.6) / 1.6; cx.strokeStyle = col + (1 - p) * 0.8 + ')'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, 10 + p * 22, 0, 7); cx.stroke(); }
  function flag(x, y, col, ch) {
    cx.fillStyle = 'rgba(0,0,0,.45)'; cx.beginPath(); cx.ellipse(x, y + 2, 9, 4, 0, 0, 7); cx.fill();
    cx.strokeStyle = '#e8dcc0'; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x, y - 30); cx.stroke();
    cx.fillStyle = col; cx.beginPath(); cx.moveTo(x, y - 30); cx.lineTo(x + 20, y - 25); cx.lineTo(x, y - 18); cx.closePath(); cx.fill();
    cx.fillStyle = '#fff'; cx.font = '900 9px "Noto Serif TC",serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText(ch, x + 7, y - 21.5);
  }
  function cityIcon(c, t) {
    const [x, y] = center(c.c, c.r), o = own(key(c.c, c.r)), f = o ? ZL.FACTIONS[o.f] : null;
    const w = [0, 50, 66, 96][c.lv];
    if (c.lv === 3) { const g = cx.createRadialGradient(x, y, 4, x, y, 70); g.addColorStop(0, `rgba(255,210,120,${0.35 + 0.15 * Math.sin(t * 2)})`); g.addColorStop(1, 'rgba(255,210,120,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 70, 0, 7); cx.fill(); }
    base2(x, y, w * 0.46, f ? f.rgb : '0,0,0', f ? 0.55 : 0.45);
    if (f) { cx.strokeStyle = `rgba(${f.rgb},.95)`; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(x, y + 6, w * 0.46, w * 0.19, 0, 0, 7); cx.stroke(); }
    const h = sprite('city-' + c.lv, x, y, w);
    if (!h) { const s2 = [0, 11, 15, 21][c.lv], col = c.lv === 3 ? '#ffd98a' : f ? f.color : '#bdb4a2'; cx.fillStyle = 'rgba(8,9,14,.85)'; cx.strokeStyle = col; cx.lineWidth = 2; cx.beginPath(); cx.rect(x - s2, y - s2 * 0.75, s2 * 2, s2 * 1.5); cx.fill(); cx.stroke(); }
    plate(x, y + w * 0.3, c.name, c.lv === 3 ? 15 : c.lv === 2 ? 13 : 11.5, c.lv === 3 ? '#ffe7a8' : f ? '#fff' : '#efe4c9');
  }
  function plate(x, y, text, size, color) {
    const fs = size / cam.z * Math.min(1.3, Math.max(0.85, cam.z));
    cx.font = `700 ${fs}px "Noto Serif TC",serif`; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    const tw = cx.measureText(text).width + 12 / cam.z, ty = y + fs + 5 / cam.z;
    cx.fillStyle = 'rgba(6,7,11,.72)'; cx.beginPath(); cx.roundRect(x - tw / 2, ty - fs - 1 / cam.z, tw, fs * 1.45, 4 / cam.z); cx.fill();
    cx.fillStyle = color; cx.fillText(text, x, ty);
  }
  function homeIcon(at, o, t) {
    const [x, y] = center(...at), mine = o.o === N.uid, f = ZL.FACTIONS[o.f], w = mine ? 58 : 44;
    if (mine) { const g = cx.createRadialGradient(x, y, 2, x, y, 44); g.addColorStop(0, 'rgba(255,220,150,.5)'); g.addColorStop(1, 'rgba(255,220,150,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 44 + 3 * Math.sin(t * 3), 0, 7); cx.fill(); }
    base2(x, y, w * 0.46, f.rgb, 0.6);
    cx.strokeStyle = mine ? '#ffd98a' : `rgba(${f.rgb},1)`; cx.lineWidth = mine ? 2.4 : 1.8; cx.beginPath(); cx.ellipse(x, y + 6, w * 0.46, w * 0.19, 0, 0, 7); cx.stroke();
    if (!sprite('camp', x, y, w)) {
      cx.fillStyle = '#0b0c10'; cx.strokeStyle = mine ? '#ffd98a' : f.color; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, 12, 0, 7); cx.fill(); cx.stroke();
    }
    if (mine) plate(x, y + 16, '主城', 11, '#ffe7a8');
    else if (cam.z > 1.15) plate(x, y + 12, o.a, 10.5, '#e6dcc4');
  }
  let homed = false;
  ZL.Map = {
    show(on) { active = on; if (!on) { select(null); closeDlg(); } else if (!homed && ZL.view) { homed = true; lookAt(...ZL.view.home, 1.3); } },
    refresh() { if (dlgT && $('#mdlg').classList.contains('on')) { const s = JSON.stringify([dlgMode, dlgAmb, Math.floor(ZL.view.res.糧 / 200), ZL.view.squads.map(q => q.st + q.tr.join())]); if (s !== renderDlg._s) { renderDlg._s = s; renderDlg(); } } },
    screenOf: (c, r) => { const [x, y] = center(c, r), v = ZL.V; return [(x - cam.x) * cam.z + W / 2 - v.OX, (y - cam.y) * cam.z + H / 2 - v.OY]; },
    mapChanged, lookAt, selectTile: (c, r) => select(byKey[key(c, r)]), frontier: () => [...fr]
  };
})();
