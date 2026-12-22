/* 大地圖：六角格、領土、城池、行軍、出征、駐守、天氣
 * 只有在「有東西變了」或「正在拖曳、部隊在走」的時候才重畫，其他時間完全停下來，手機才不會燙。 */
(function () {
  const { $, NUM, fmt, short, fmtT, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net;
  const HR = 28, HW = Math.sqrt(3) * HR, RH = HR * 1.5, COLS = R.COLS, ROWS = R.ROWS, MW = 1536, MH = 1024, Q = 1.5;
  const cv = $('#mapcv'), cx = cv.getContext('2d');
  let active = false, dirty = true, raf = 0, tmr = 0; const t0 = performance.now();
  const img = new Image(); img.src = 'assets/map.webp';
  const spr = {}; ['city-1', 'city-2', 'city-3', 'camp', 'ic-gar', 'ic-amb'].forEach(n => { const i = new Image(); i.onload = () => kick(); i.src = `assets/ui/${n}.webp`; spr[n] = i; });
  const ok = i => i && i.complete && i.naturalWidth;
  function sprite(n, x, y, w) { const i = spr[n]; if (!ok(i)) return false; const h = w * i.naturalHeight / i.naturalWidth; cx.drawImage(i, x - w / 2, y - h * 0.62, w, h); return h; }
  function base2(x, y, rx, col, a) { cx.fillStyle = `rgba(${col},${a})`; cx.beginPath(); cx.ellipse(x, y + 6, rx, rx * 0.42, 0, 0, 7); cx.fill(); }
  const center = (c, r) => [HW * (c + 0.5 * (r & 1)) + HW / 2, r * RH + HR + 6], hd = R.hd, key = R.key;

  /* ---------- 格子 ---------- */
  const cells = [], byKey = {};
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const t = R.tile(c, r); t.zone = R.zone(c, r); t.k = key(c, r); cells.push(t); byKey[t.k] = t; }
  const own = k => (N.map.t || {})[k] || null, me = () => ZL.view, isMine = k => { const o = own(k); return o && o.o === N.uid; };
  const myGar = k => { const v = me(); return v ? v.squads.findIndex(s => s.st === 'gar' && s.at === k) : -1; };
  const scouted = {}, scoutGar = k => { const x = scouted[k]; return x && ZL.now() - x.t < 10 * 60e3 ? x : null; };
  const tName = t => t.city ? t.city.name : `${t.terr} Lv${t.lv}`;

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
  }
  let fr = new Set(), rr = new Set();
  function mapChanged(w) { if (w !== 'live') { fr = me() ? R.frontier(me(), N.map) : new Set(); rr = me() ? R.raidReach(me(), N.map) : new Set(); if (ready) drawBase(); if (ZL.page === 'map') hud(); } if (ZL.page === 'map') marchList(); kick(); }

  /* ---------- 攝影機 ---------- */
  const cam = { x: 0, y: 0, z: 1 };
  let W = 952, H = 440, k = 1, minZ = 0.6;
  function clampCam() {
    cam.z = Math.max(minZ, Math.min(2.2, cam.z)); const hw = W / 2 / cam.z, hh = H / 2 / cam.z;
    cam.x = Math.max(hw, Math.min(MW - hw, cam.x)); cam.y = Math.max(hh - 40 / cam.z, Math.min(MH - hh, cam.y));
  }
  ZL.onResize(v => { W = v.VW; H = v.VH; k = v.k; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = Math.round(W * k); cv.height = Math.round(H * k); minZ = Math.max(W / MW, H / MH); clampCam(); kick(); });
  /** 看向某一格（右邊有面板時往左偏一點） */
  function lookAt(c, r, z) { if (z) cam.z = Math.max(minZ, z); const [x, y] = center(c, r); cam.x = x - (ZL.V.sl + 62 - 120) / 2 / cam.z; cam.y = y - 20 / cam.z; clampCam(); kick(); }
  const toWorld = (sx, sy) => [cam.x + (sx - W / 2) / cam.z, cam.y + (sy - H / 2) / cam.z];
  function pick(wx, wy) {
    let best = null, bd = 1e9; const r = Math.round((wy - HR - 6) / RH);
    for (let rr = r - 1; rr <= r + 1; rr++) for (let c = 0; c < COLS; c++) { const kk = byKey[key(c, rr)]; if (!kk) continue; const [x, y] = center(c, rr), d = (x - wx) ** 2 + (y - wy) ** 2; if (d < bd) { bd = d; best = kk; } }
    return bd < HR * HR * 1.1 ? best : null;
  }

  /* ---------- 輸入：拖曳（有慣性）、雙指縮放、滾輪 ---------- */
  const pts = new Map(); let downAt = null, moved = 0, pinch = null, vel = [0, 0], glide = 0;
  const pos = e => [e.clientX / ZL.V.s, e.clientY / ZL.V.s];
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); vel = [0, 0]; glide = 0; popClose();
    if (pts.size === 1) { downAt = pos(e); moved = 0; }
    if (pts.size === 2) { const [a, b2] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b2[0], a[1] - b2[1]), z: cam.z }; }
    kick();
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; const p = pos(e), prev = pts.get(e.pointerId); pts.set(e.pointerId, p);
    if (pts.size === 1) { const dx = p[0] - prev[0], dy = p[1] - prev[1]; cam.x -= dx / cam.z; cam.y -= dy / cam.z; vel = [vel[0] * 0.6 + dx * 0.4, vel[1] * 0.6 + dy * 0.4]; moved += Math.abs(dx) + Math.abs(dy); clampCam(); }
    else if (pts.size === 2 && pinch) {
      const [a, b2] = [...pts.values()], m = [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2], before = toWorld(...m);
      cam.z = pinch.z * Math.hypot(a[0] - b2[0], a[1] - b2[1]) / pinch.d; clampCam(); const after = toWorld(...m); cam.x += before[0] - after[0]; cam.y += before[1] - after[1]; clampCam(); moved = 99;
    }
    kick();
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
    if (pts.size === 0) { if (moved < 9 && downAt) select(pick(...toWorld(...downAt))); else if (Math.hypot(...vel) > 2) glide = 1; } kick();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(pos(e), Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  function zoomAt(p, f) { const before = toWorld(...p); cam.z *= f; clampCam(); const after = toWorld(...p); cam.x += before[0] - after[0]; cam.y += before[1] - after[1]; clampCam(); kick(); }
  $('#zIn').onclick = () => { SFX.tap(); zoomAt([W / 2, H / 2], 1.3); }; $('#zOut').onclick = () => { SFX.tap(); zoomAt([W / 2, H / 2], 1 / 1.3); }; $('#zHome').onclick = () => { SFX.tap(); lookAt(...me().home, 1.15); };

  /* ---------- 左上角：天氣、天下形勢 ---------- */
  function hud() {
    const v = me(), now = ZL.now(), w = R.wxAt(now); if (!v) return;
    ZL.setHTML($('#wx'), `${ZL.SVG[w.id]}<b>${R.WX[w.id].n}</b>${w.night ? ZL.SVG.moon : ''}<span class="dim">${fmtT((w.to - now) / 1000)}</span>`);
    const n = { wei: 0, shu: 0, wu: 0 }, by = {}; Object.values(N.map.t || {}).forEach(o => { n[o.f]++; const x = by[o.o] = by[o.o] || { a: o.a, f: o.f, n: 0, me: o.o === N.uid }; x.n++; });
    ZL.setHTML($('#lgTog .mini'), ['wei', 'shu', 'wu'].map(f => `<i style="color:var(--${f})">${ZL.FACTIONS[f].name} ${n[f]}</i>`).join(''));
    if ($('#wxbox').classList.contains('on')) ZL.setHTML($('#wxbox'), `<h4>天氣預報（每 3 小時換一次）</h4>${[w].concat(R.wxNext(now, 4)).map((x, i) => { const h = t => String(new Date(t + 8 * 3600e3).getUTCHours()).padStart(2, '0'); return `<div class="w${i ? '' : ' now'}">${ZL.SVG[x.id]}<b>${i ? h(x.from) + ':00' : '現在'}<br><span class="dim" style="font-weight:400;font-size:12.5px">${R.WX[x.id].n}${x.night ? '·夜' : ''}</span></b><small>${R.WX[x.id].d}</small></div>`; }).join('')}<div class="w"><span>${ZL.SVG.moon}</span><b>夜晚</b><small>19:00～07:00。攻方前 3 回合傷害 +5%，甘寧和「夜劫敵營」更強</small></div>`);
    if ($('#legend').classList.contains('on')) {
      const s = N.season(), left = Math.max(0, Math.ceil((s.end - now) / 864e5)), top = Object.values(by).sort((a, b2) => b2.n - a.n), tot = Object.values(n).reduce((a, x) => a + x, 0);
      ZL.setHTML($('#legend'), `<div class="sea"><b>${s.name || '第一季'}</b>剩 ${left} 天${N.speed() > 1 ? ` · 內測 ${N.speed()} 倍速` : ''}</div><h4>天下形勢</h4>${['wei', 'shu', 'wu'].map(f => `<div class="r"><img class="emb" src="assets/ui/emb-${f}.webp" alt="">${ZL.FACTIONS[f].full}<b>${n[f]} 格</b></div>`).join('')}<div class="r dim"><i style="background:#6b6559"></i>無主<b>${cells.length - tot} 格</b></div><h4 style="margin-top:8px">勢力榜</h4>${top.map((x, i) => [x, i]).filter(([x, i]) => i < 8 || x.me).map(([x, i]) => `<div class="r${x.me ? ' me' : ''}"><em>${i + 1}</em><i style="background:${ZL.FACTIONS[x.f].color}"></i>${ZL.esc(x.a)}<b>${x.n}</b></div>`).join('')}`);
    }
  }
  function popClose() { $('#wxbox').classList.remove('on'); $('#legend').classList.remove('on'); }
  const popTog = id => { const el = $(id), on = el.classList.contains('on'); popClose(); SFX.tap(); if (!on) { el.classList.add('on'); el._h = ''; hud(); } };
  $('#wx').onclick = () => popTog('#wxbox'); $('#lgTog').onclick = () => popTog('#legend');

  /* ---------- 格子資訊卡 ---------- */
  let sel = null;
  function why(t) {
    const v = me(), o = own(t.k); if (!v) return '';
    if (o && o.o === N.uid) return o.h ? '這是你的主城' : '這是你的領地';
    if (o && o.f === v.fac) return '同國盟友的土地';
    if (o) { const no = R.whyNot(v, N.map, t.k, ZL.now(), N.season()); if (no) return no; if (o.h) return ''; }
    if (ZL.Siege.at(t.k)) return '';          // 有人在集結，不用挨著也能加入
    if (!fr.has(t.k)) return '只能打和你（或相連的同國盟友）領地相鄰的格子';
    if (t.city) { const lv = t.city.lv; return R.siegeOpen(ZL.now(), N.season(), lv) || R.siegeOpen(ZL.now() + 20 * 60e3, N.season(), lv) ? '' : `${t.city.name}的攻城時段：${R.SIEGE[lv].t}`; }
    if (R.landN(v) >= R.landMax(v)) return `土地已達上限 ${R.landMax(v)} 格，先升級主城府`;
    return '';
  }
  /** 這一格的守軍（扣掉還沒養好的傷） */
  const guardOf = t => R.guardNow(R.guard(t, !!own(t.k), 0), N.live, t.k, ZL.now());
  const TER = { 平原: 'plain', 農田: 'farm', 森林: 'forest', 丘陵: 'hill', 山地: 'mount', 河岸: 'river' };
  function select(t, quiet) {
    sel = t; if (!quiet) closeDlg(); kick(); const el = $('#tile');
    if (!t) { el.classList.remove('on'); $('#quest').style.display = ''; $('#zoom').style.display = ''; return; }
    if (!quiet) SFX.tap();
    const v = me(), o = own(t.k), f = o ? ZL.FACTIONS[o.f] : null, dist = v ? hd([t.c, t.r], v.home) : 0, tp = R.tileProd(t), mine = o && o.o === N.uid, land = mine && !o.h, gi = land ? myGar(t.k) : -1, sc = scoutGar(t.k), w = land ? '' : why(t);
    let mid = '';
    if (land) {
      if (gi < 0) mid = '<div class="gd"><div class="h">屯田兵看守<small>可以派一隊駐守或埋伏</small></div></div>';
      else { const s = v.squads[gi], go = s.arr > ZL.now(); mid = `<div class="gd"><div class="h"><img class="rimg" src="assets/ui/${s.amb ? 'ic-amb' : 'ic-gar'}.webp" alt="">第${NUM[gi]}隊${s.amb ? '埋伏中' : '駐守中'}<small>${R.GEN[s.g[0]].n}${go ? ` · ${fmtT((s.arr - ZL.now()) / 1000)} 後就位` : ''}</small></div></div>`; }
    } else if (o && o.h && !mine && o.f !== v.fac) {
      const out = Object.values(N.live.m || {}).filter(m => m.u === o.o && m.ph === 'go').length, F = (v.foes || {})[o.o];
      mid = `${sc && sc.gar ? scoutHTML(sc) : ''}<div class="gd"><div class="h">守備<small>${out ? `<b class="good">看到 ${out} 隊正在外面</b>` : '不知道誰在守'}</small></div>${sc && sc.loot ? `<div class="fxs" style="margin-top:5px">${R.RES.map(r => `<span>${ZL.ri(r, 'sm')}${short(sc.loot[r])}</span>`).join('')}</div>` : ''}<p>打贏搬走倉庫多出來的 ${R.RAID_TAKE * 100}%（不會佔領主城）。守城的是他留在家裡最強的那一隊，沒人在家就只剩城防軍</p>${F && R.grudge(v, o.o, ZL.now()) ? '<p class="good">你跟他有仇：士氣 +10，戰功 ×1.5</p>' : ''}</div>`;
    } else if (!mine && !(o && o.f === v.fac) && !(o && o.h)) {
      if (o && o.gd && !(sc && sc.gar)) mid = '<div class="gd"><div class="h"><img class="rimg" src="assets/ui/ic-gar.webp" alt="">有部隊駐守</div><p>不知道是誰守在這裡，先偵查再決定</p></div>';
      else if (sc && sc.gar) mid = scoutHTML(sc);
      else { const g = guardOf(t); mid = `<div class="gd"><div class="h">${g.name}${g.hurt ? `<small class="good">已受傷 ${Math.round(g.hurt * 100)}%，${fmtT((g.rest - ZL.now()) / 1000)} 後補滿</small>` : `<small>${g.form ? R.FORMS[g.form].n : ''}</small>`}${g.form ? ZL.formI(g.form) : ''}</div><div class="us">${g.units.map((u, i) => ZL.unitChip(u, i)).join('')}</div><p>${g.tip}</p></div>`; }
    }
    if (t.city) mid = ZL.Siege.cityHTML(t) + (o && o.f === v.fac ? '' : mid);
    const L = o && R.lordOf(o.o); if (L && !mine) mid = lordHTML(L, o) + mid; const RAL = ZL.Siege.at(t.k);
    const btn = land ? (gi >= 0 ? ['撤回部隊', 'ghost'] : ['派兵駐守', 'gold']) : [RAL ? '加入集結' : o && o.h ? '劫掠' : t.city ? '攻城' : '出征', o && o.h ? 'red' : 'gold'], spy = o && !mine && !(o.f === v.fac), plot = spy && R.plotN(v) > 0;
    ZL.setHTML(el, `<div class="art${t.city || (o && o.h) ? ' spr' : ''}" style="background-image:url(assets/ui/${t.city ? 'city-' + t.city.lv : o && o.h ? 'camp' : 'ter-' + TER[t.terr]}.webp)"></div><button class="x" aria-label="關閉">×</button>
      <div class="in"><h3>${o && o.h ? ZL.esc(o.a) + ' 的主城' : tName(t)}<small>${t.city ? ['', '縣城', '郡城', '天下之中'][t.city.lv] + ' Lv' + t.lv : `(${t.c}, ${t.r})`}</small></h3>
      <div class="fxs" style="margin:7px 0 6px"><span style="color:${f ? f.color : 'var(--dim)'}">${o ? (mine ? (o.h ? '你的主城' : '你的領地') : `${f.full} · ${ZL.esc(o.a)}`) : t.city && t.city.lv === 3 ? '得洛陽者得天下' : '無主之地'}</span>${o && o.h ? '' : `<span>${ZL.ri(tp.res, 'sm')}+${fmt(tp.n)}/時</span>`}<span>${dist} 格</span></div>
      ${o && o.h ? '' : `<p class="hint2" style="margin-bottom:6px">${R.TERR[t.city ? '城池' : t.terr]}</p>`}${mid}</div>${w && !mine ? `<p class="why bt2">${w}</p>` : ''}
      ${mine && o.h ? '' : `<div class="row" style="${plot ? 'grid-template-columns:1.15fr .8fr 1fr' : spy ? '' : 'grid-template-columns:1fr'}"><button class="btn ${btn[1]}" data-a="go" ${w ? 'disabled' : ''}>${btn[0]}</button>${plot ? '<button class="btn ghost" data-a="plot">用計</button>' : ''}${spy ? `<button class="btn ghost" data-a="spy">偵查${plot ? '' : ` ${ZL.ri('糧', 'sm')}${R.SCOUT_GRAIN}`}</button>` : ''}</div>`}`);
    el.classList.add('on'); $('#quest').style.display = 'none'; $('#zoom').style.display = 'none';
  }
  /** 諸侯的個性和弱點 */
  const lordHTML = (L, o) => { const T = R.LORD_TY[L.ty], ally = o.f === (me() || {}).fac; return `<div class="lord${ZL.art('lord', L.id) ? '' : ' np'}">${ZL.art('lord', L.id) ? `<img class="lp" src="assets/lord/${L.id}.webp" alt="${L.n}">` : ZL.lordI(o.o, 'big')}<div><b>${L.n}<span class="ty ${L.ty}">${T.n}</span></b><p>${T.d}${ally ? '' : `<br><span class="au">弱點</span>　${T.weak}`}</p></div></div>`; };
  const scoutHTML = sc => { const g = sc.gar; return `<div class="gd"><div class="h"><img class="rimg" src="assets/ui/ic-gar.webp" alt="">${g.name || (sc.home ? '守城部隊' : '駐軍')} ${fmt(g.troops)} 兵<small>${g.form === undefined ? '' : g.form ? R.FORMS[g.form].n : '沒有陣形'}</small>${g.form ? ZL.formI(g.form) : ''}</div>${g.units ? `<div class="us">${g.units.map((u, i) => ZL.unitChip({ id: u.id, name: u.n || R.GEN[u.id].n, tp: u.tp || R.GEN[u.id].tp, lv: u.lv, troops: u.tr, tac: (u.tac || []).map(x => ({ id: x[0], lv: x[1] })) }, i)).join('')}</div>${g.deep ? '' : '<p>密探所 Lv3 以上才看得到戰法</p>'}` : `<p>大霧看不清楚，只認出主將是 ${R.GEN[g.lead].n}</p>`}</div>`; };
  $('#tile').addEventListener('click', async e => {
    if (e.target.closest('.x')) { SFX.tap(); select(null); return; }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled || !sel) return; const o = own(sel.k), t = sel;
    if (b.dataset.a === 'go') {
      if (o && o.o === N.uid) {
        const gi = myGar(t.k); if (gi < 0) { openDlg(t, 'gar'); return; }
        N.call('recall', { i: gi }).then(r => { SFX.whoosh(0.4); ZL.toast(`第${NUM[gi]}隊撤回，${fmtT((r.back - ZL.now()) / 1000)} 後回到主城`); ZL.apply(); select(t, true); }).catch(er => ZL.toast(er.message)); return;
      }
      openDlg(t); return;
    }
    if (b.dataset.a === 'plot') { SFX.tap(); ZL.Plot.target(t, o && o.h ? `${o.a}的主城` : ' ' + tName(t) + ' '); return; }
    if (!me().bld.spy) { ZL.toast('要先在主城蓋「密探所」，才能偵查其他主公'); return; }
    b.disabled = true; b.textContent = '密探出發…';
    try { const r = await N.call('scout', { to: [t.c, t.r] }); SFX.chime(2); scouted[t.k] = { gar: r.gar, home: r.home, loot: r.loot, t: ZL.now() }; ZL.apply(); select(t, true); ZL.toast(r.home ? `${r.alias}：主城府 Lv${r.palace}、城牆 Lv${r.wall}，${r.out ? r.out + ' 隊在外面' : '部隊都在家'}` : r.gar ? `${r.alias}：領地 ${r.land} 格，最強部隊戰力 ${fmt(r.best)}` : `這裡沒看到駐軍。${r.alias} 最強部隊戰力 ${fmt(r.best)}${r.starve ? '，正在斷糧！' : ''}`); }
    catch (er) { ZL.toast(er.message || '偵查失敗'); select(t, true); }
  });

  /* ---------- 出征／駐守視窗 ---------- */
  let dlgT = null, dlgSq = -1, dlgMode = 'atk', dlgAmb = false, simK = '', simV = null;
  const D = { ra: null, mk: false, min: 5 };      // 集結：ra＝要加入哪一個、mk＝要自己發起、min＝幾分鐘後抵達
  function closeDlg() { $('#mdlg').classList.remove('on'); dlgT = null; $('#mdlg')._h = ''; }
  function openDlg(t, mode) {
    dlgT = t; dlgMode = mode || 'atk'; const v = me(), RAL = dlgMode === 'atk' ? ZL.Siege.at(t.k) : null; D.ra = RAL ? RAL.id : null; D.mk = false; if (dlgMode === 'gar' && dlgAmb && v.squads.some(s => s.st === 'gar' && s.amb)) dlgAmb = false;
    const okS = v.squads.map((s, i) => i < R.squadSlots(v) && s.st === 'home' && s.g[0] && s.tr[0] > 0 && R.costOf(s.g) <= R.costMax(v)); if (!okS[dlgSq]) dlgSq = okS.indexOf(true);
    $('#tile').classList.remove('on'); renderDlg(); $('#mdlg').classList.add('on'); SFX.whoosh(0.3); kick();
  }
  const sqRows = v => v.squads.slice(0, Math.min(5, R.squadSlots(v) + 1)).map((s, i) => {
    const lead = s.g[0], tr = s.tr.reduce((a, x) => a + x, 0), locked = i >= R.squadSlots(v);
    const st = locked ? `校場 Lv${i + 1} 開放` : !lead ? '還沒編成' : s.st === 'gar' ? (s.amb ? '埋伏中' : '駐守中') : s.st !== 'home' ? '出征中' : s.tr[0] <= 0 ? '主將沒有兵' : R.costOf(s.g) > R.costMax(v) ? '統御超過上限' : '';
    return `<button class="sq${i === dlgSq ? ' on' : ''}" data-i="${i}" ${st ? 'disabled' : ''}>${lead ? `<img src="${ZL.face(lead)}" alt="">` : '<span class="em">＋</span>'}<b>第${NUM[i]}隊${lead ? ' ' + R.GEN[lead].n : ''}</b><span>${st || `${short(tr)} 兵 · ${s.fm ? R.FORMS[s.fm].n : '無陣形'}`}</span></button>`;
  }).join('');
  const OC = { 壓制: '#8ef0b8', 優勢: '#c5f08e', 勢均力敵: '#f0d98e', 劣勢: '#f0a98e', 以卵擊石: '#ff7b6b', 未知: '#b9b0d8' };
  /** 勝算：有軍機處就推演，沒有就用戰力粗估 */
  function oddsOf(v, t, A, foe) {
    if (!foe) return { t: '未知' };
    const n = R.simN(v), word = R.odds(R.power(A, v.starve), R.power(foe.units)); if (!n || !foe.exact) return { t: word };
    const fd = R.field(t, ZL.now()), o = { form: [v.squads[dlgSq].fm, foe.form], terr: fd.terr, wx: fd.wx, night: fd.night, morale: [R.marchMorale(hd(v.home, [t.c, t.r])) - (v.starve ? 15 : 0), 100], starveA: v.starve };
    const sk = JSON.stringify([t.k, A.map(u => [u.id, u.troops, Math.round(u.atk + u.int + u.def + u.spd), u.tac]), foe.units.map(u => u.troops), o, n]); if (sk !== simK) { simK = sk; simV = R.simulate(A, foe.units, o, n, 777); } return { t: word, s: simV };
  }
  function renderDlg() {
    const t = dlgT, v = me(); if (!t || !v) return; const gar = dlgMode === 'gar', fd = R.field(t, ZL.now());
    let plan = '<p class="none">沒有可以派出的部隊。到「部隊」編成武將、補滿兵力再來。</p>', can = false, foot = '';
    if (dlgSq >= 0) {
      const A = R.squadUnits(v, dlgSq), pl = R.marchPlan(v, dlgSq, [t.c, t.r], ZL.now()), lack = v.res.糧 < pl.grain, s = v.squads[dlgSq];
      if (gar) {
        const has = v.squads.some(q => q.st === 'gar' && q.amb); can = !lack && !(dlgAmb && has);
        plan = `<div class="gmode"><button data-m="gar" class="${dlgAmb ? '' : 'on'}"><img src="assets/ui/ic-gar.webp" alt=""><b>駐守</b><span>明著守，嚇阻敵人</span></button><button data-m="amb" class="amb ${dlgAmb ? 'on' : ''}"><img src="assets/ui/ic-amb.webp" alt=""><b>埋伏</b><span>${has ? '已有一隊埋伏' : '敵人偵查不到'}</span></button></div>
          <p class="hint2">${dlgAmb ? `敵人一踏進來就中伏：第一回合你的人全部先動、傷害 +15%，敵軍士氣 -20。打贏還會追殺 ${R.AMB_CHASE * 100}% 兵力、搶走 ${R.AMB_STEAL * 100}% 資源。` : '敵人來打這一格，要先打贏你的部隊。偵查看得到這裡有駐守。'}</p>
          <dl class="kv" style="margin-top:8px"><dt>就位時間</dt><dd>${fmtT(pl.sec / N.speed())}</dd><dt>每小時軍糧</dt><dd>-${fmt(pl.troops * R.UPKEEP * (dlgAmb ? R.AMB_UPKEEP : 1))}${dlgAmb ? '（×2）' : ''}</dd><dt>陣形</dt><dd>${s.fm ? R.FORMS[s.fm].n : '無'}</dd></dl>${dlgAmb && has ? '<p class="warn">同時只能有一隊埋伏</p>' : ''}`;
      } else {
        const o = own(t.k), raid = !!(o && o.h), sc = scoutGar(t.k), g = o && (o.gd || raid) ? (sc && sc.gar && sc.gar.units ? { units: sc.gar.units.map(u => u.st ? { id: u.id, name: u.n, tp: u.tp, troops: u.tr, max: u.tr, atk: u.st[0], int: u.st[1], def: u.st[2], spd: u.st[3], dmg: u.dmg, lv: u.lv, slot: u.slot, tac: u.tac.map(x => ({ id: x[0], lv: x[1] })) } : R.mkUnit(u.id, { lv: u.lv, troops: u.tr }, u.slot)), form: sc.gar.form, name: sc.gar.name || (raid ? '守城部隊' : '駐軍'), exact: sc.gar.deep } : null) : Object.assign(guardOf(t), { exact: true });
        const od = oddsOf(v, t, A, g), vs = g ? R.formVs(s.fm, g.form) : 0, tr = g ? A.reduce((a, u) => a + (C2[u.tp] === g.units[0].tp ? 1 : C2[g.units[0].tp] === u.tp ? -1 : 0), 0) : 0; can = !lack;
        if (raid) fd.terr = '城池'; const ter = R.TERR[fd.terr], S = od.s, rev = o && R.grudge(v, o.o, ZL.now()), np = o && (own(key(...v.home)) || {}).np > ZL.now();
        const RAL = D.ra && R.rallyOf(N.live, D.ra); if (D.ra && !(RAL && RAL.t > ZL.now())) D.ra = null;
        const late = D.ra && ZL.now() + pl.sec * 1000 / N.speed() > RAL.t; if (late) can = false; if (!D.ra && !D.mk && t.city && !R.siegeOpen(ZL.now(), N.season(), t.city.lv)) can = false;
        plan = `${ZL.Siege.modeHTML(t, D)}${late ? `<p class="warn">這一隊走過去要 ${fmtT(pl.sec / N.speed())}，趕不上這次集結。換近一點或快一點的隊伍</p>` : ''}<div class="odd">${S ? `<div class="big" style="color:${S.win >= 0.7 ? '#8ef0b8' : S.win >= 0.45 ? '#f0d98e' : '#ff9a80'}">${Math.round(S.win * 100)}<small>%</small></div><div class="bar3"><i style="width:${S.win * 100}%;background:#58c98a"></i><i style="width:${S.draw * 100}%;background:#8d94a8"></i><i style="width:${S.lose * 100}%;background:#d8553f"></i></div><span>推演 ${S.n} 場 · 平均剩 ${Math.round(S.keep * 100)}% 兵${S.draw > 0.25 ? ' · 常常打不完' : ''}</span>` : `<div class="big" style="color:${OC[od.t]};font-size:23px">${od.t}</div><span>${g ? `我軍 ${fmt(R.power(A, v.starve))}　對方 ${fmt(R.power(g.units))}` : '不知道駐軍是誰'}</span><span>${g && !R.simN(v) ? '蓋「軍機處」可以推演勝率' : g && !g.exact ? '密探所 Lv3 可以推演勝率' : '先偵查再出兵'}</span>`}</div>
          <div class="fxs">${g ? `<span class="${tr > 0 ? 'g' : tr < 0 ? 'b' : ''}">${tr > 0 ? '兵種剋制' : tr < 0 ? '兵種被剋' : '兵種持平'}</span><span class="${vs > 0 ? 'g' : vs < 0 ? 'b' : ''}">${!s.fm ? '我方無陣形' : !g.form ? '對方無陣形' : vs > 0 ? '陣形剋制' : vs < 0 ? '陣形被剋' : '陣形持平'}</span>` : ''}<span>${ter}</span><span>${R.WX[fd.wx].n}：${R.WX[fd.wx].d}</span>${fd.night ? '<span class="g">夜襲 +5%</span>' : ''}${D.ra || D.mk ? `<span class="g">集結 不怕遠${RAL && RAL.n ? `，士氣 +${ZL.Siege.bonus(RAL.n + 1)}` : ''}</span>` : pl.dist > 4 ? `<span class="b">遠征士氣 ${R.marchMorale(pl.dist)}</span>` : ''}${v.starve ? '<span class="b">斷糧 傷害 -30%</span>' : ''}${rev ? '<span class="g">復仇 士氣 +10</span>' : ''}</div>${np ? '<p class="warn">主動攻打其他主公，你自己的新手保護會立刻結束</p>' : ''}
          <div class="fxs" style="margin-top:8px;align-items:center">${s.g.filter(Boolean).map(id => { const u = A.find(x => x.id === id); return `<span style="display:inline-flex;gap:5px;align-items:center;padding:3px 9px 3px 5px">${u.tac.map(x => ZL.tacI(x.id, { c: 'sm', a: `data-tip="${x.id}:${x.lv}"` })).join('')}${R.GEN[id].n}</span>`; }).join('')}<button class="btn ghost sm" data-a="army">調整部隊</button></div>
          ${g ? `<div class="gd" style="margin-top:9px"><div class="h">${g.name}<small>${g.form ? R.FORMS[g.form].n : '沒有陣形'}</small>${g.form ? ZL.formI(g.form) : ''}</div><div class="us">${g.units.map((u, i) => ZL.unitChip(u, i)).join('')}</div></div>` : ''}${raid ? '<p class="hint2" style="margin-top:7px">對方會先收到敵襲預警，可能把部隊叫回家。先偵查，或趁他部隊在外面的時候打</p>' : o ? '<p class="hint2" style="margin-top:7px">對方會先收到敵襲預警。敵國的每一格都可能藏著埋伏</p>' : ''}`;
      }
      foot = `<span class="c">${ZL.ri('糧', 'sm')}<b class="${lack ? 'no' : ''}">${fmt(pl.grain)}</b>／${short(v.res.糧)}　${D.ra && !gar ? `<b>${R.hm(R.rallyOf(N.live, D.ra).t)}</b> 一起抵達` : D.mk && !gar ? `約 <b>${fmtT(Math.max(D.min * R.rallyUnit(N.season()) / 1000, goSec(t, pl, gar)))}</b> 後抵達` : `單程 <b>${fmtT(goSec(t, pl, gar))}</b>`}（${pl.dist} 格）${lack ? '<span class="bad">　糧草不夠</span>' : ''}</span>`;
    }
    ZL.setHTML($('#mdlg'), `<button class="x" aria-label="關閉">×</button><div class="hd"><h3>${gar ? (dlgAmb ? '設下埋伏' : '派兵駐守') : own(t.k) && own(t.k).h ? '劫掠' : t.city ? '攻城' : '出征'}　${own(t.k) && own(t.k).h ? ZL.esc(own(t.k).a) + ' 的主城' : tName(t)}<small>(${t.c}, ${t.r})</small></h3></div><div class="sqs">${sqRows(v)}</div><div class="plan">${plan}</div><div class="go">${foot}<button class="btn ${gar ? 'gold' : 'red'}" data-a="ok" ${can ? '' : 'disabled'}>${gar ? (dlgAmb ? '設下埋伏' : '派兵駐守') : D.ra ? '加入集結' : D.mk ? '發起集結' : own(t.k) && own(t.k).h ? '出兵劫掠' : '出征'}</button></div>`);
  }
  /** 打其他主公有最短行軍時間（對方要有時間反應） */
  const goSec = (t, pl, gar) => { const o = own(t.k), s = pl.sec / N.speed(); return gar || !o ? s : Math.max(s, R.warnMs(R.isAI(o.o), !!o.h, N.season()) / 1000); };
  const C2 = { cav: 'inf', inf: 'arc', arc: 'cav' };
  $('#mdlg').addEventListener('click', e => {
    if (e.target.closest('.x')) { SFX.tap(); closeDlg(); $('#quest').style.display = ''; $('#zoom').style.display = ''; sel = null; kick(); return; }
    const rm = e.target.closest('[data-rm]'), mn = e.target.closest('[data-min]'); if (rm) { const x = ZL.Siege.at(dlgT.k), m = rm.dataset.rm; D.ra = m === 'join' && x ? x.id : null; D.mk = m === 'new'; SFX.tap(); renderDlg(); return; } if (mn) { D.min = +mn.dataset.min; SFX.tap(); renderDlg(); return; }
    const sq = e.target.closest('.sq'), gm = e.target.closest('[data-m]'), a = e.target.closest('[data-a]');
    if (sq && !sq.disabled) { dlgSq = +sq.dataset.i; SFX.tap(); renderDlg(); return; } if (gm) { dlgAmb = gm.dataset.m === 'amb'; SFX.tap(); renderDlg(); return; }
    if (!a || a.disabled) return; const t = dlgT, i = dlgSq;
    if (a.dataset.a === 'army') { SFX.tap(); ZL.Army.open(i); return; }
    if (dlgMode === 'gar') N.call('garrison', { i, to: [t.c, t.r], amb: dlgAmb }).then(r => { SFX.drum(); FX.shake = 4; ZL.toast(`第${NUM[i]}隊前往${dlgAmb ? '埋伏' : '駐守'}，${fmtT((r.arr - ZL.now()) / 1000)} 後就位`); closeDlg(); ZL.apply(); select(t, true); }).catch(er => ZL.toast(er.message || '派兵失敗'));
    else if (D.mk || D.ra) { const mk = D.mk; N.call(mk ? 'rally' : 'march', mk ? { i, to: [t.c, t.r], min: D.min } : { i, ra: D.ra }).then(r => { SFX.gong(); setTimeout(() => SFX.drum(), 200); FX.shake = 8; FX.spark(...ZL.mid(), 60, '255,214,140', [4, 15]); ZL.toast(mk ? `號令發出！${R.hm(r.t1)} 一起打到${tName(t)}，頻道已經通知大家` : `第${NUM[i]}隊加入集結，${R.hm(r.t1)} 和大家一起到`); closeDlg(); select(null); ZL.apply(); marchList(); }).catch(er => ZL.toast(er.message || '集結失敗')); }
    else N.call('march', { i, to: [t.c, t.r] }).then(r => { SFX.drum(); setTimeout(() => SFX.whoosh(0.6), 120); FX.shake = 6; ZL.toast(`第${NUM[i]}隊出發！${fmtT((r.t1 - ZL.now()) / 1000)} 後抵達`); closeDlg(); select(null); ZL.apply(); marchList(); }).catch(er => ZL.toast(er.message || '出征失敗'));
  });

  /* ---------- 行軍清單 ---------- */
  function marchList() {
    const now = ZL.now(), ms = Object.values(N.live.m || {}).filter(m => m.u === N.uid && now < m.t2).sort((a, b2) => a.t0 - b2.t0);
    const inc = ZL.Alarm ? ZL.Alarm.list() : [];
    ZL.setHTML($('#marches'), ZL.Siege.cards() + inc.slice(0, 3).map(m => { const t = byKey[key(...m.to)]; return `<button class="mc foe" data-k="${key(...m.to)}">${R.isAI(m.u) ? ZL.lordI(m.u, 'big') : `<img src="${ZL.face(m.lead)}" alt="">`}<div><div class="h"><b>敵襲 ${ZL.esc(m.a)}</b><span>${fmtT((m.t1 - now) / 1000)}</span></div><div class="s">往${m.raid ? '你的主城' : ' ' + tName(t)}　${m.raid ? '叫部隊回家守' : '點一下派兵防守'}</div><span class="bar"><i style="width:${(Math.min(1, (now - m.t0) / (m.t1 - m.t0)) * 100).toFixed(0)}%"></i></span></div></button>`; }).join('') + ms.map(m => {
      const t = byKey[key(...m.to)], go = m.ph === 'go' && now < m.t1, p = go ? (now - m.t0) / (m.t1 - m.t0) : m.ph === 'go' ? 1 : (now - m.t1) / (m.t2 - m.t1), left = ((go ? m.t1 : m.t2) - now) / 1000;
      return `<button class="mc ${go ? 'go' : m.ph === 'go' ? 'fight' : m.win ? 'win' : 'lose'}" data-k="${key(...m.to)}"><img src="${ZL.face(m.lead)}" alt=""><div><div class="h"><b>${m.fake ? '疑兵' : `第${NUM[m.sq]}隊`} ${R.GEN[m.lead].n}</b><span>${m.ph === 'go' && !go ? '' : fmtT(left)}</span></div><div class="s">${go && m.ra ? `集結 ${tName(t)}　${(R.rallyOf(N.live, m.ra) || { n: 1 }).n} 隊一起到` : go ? (m.raid ? `劫掠 ${ZL.esc((own(t.k) || {}).a || '敵軍')} 的主城` : '前往 ' + tName(t)) : m.ph === 'go' ? '交戰中…' : (m.win ? '凱旋' : m.draw ? '撤退' : '敗退') + '回城'}</div><span class="bar"><i style="width:${(Math.min(1, Math.max(0, p)) * 100).toFixed(0)}%"></i></span></div></button>`;
    }).join(''));
  }
  $('#marches').onclick = e => { const b2 = e.target.closest('.mc'); if (!b2) return; SFX.tap(); if (b2.dataset.ra) { rally(b2.dataset.ra); return; } const k = b2.dataset.k; lookAt(...R.unkey(k)); if (b2.classList.contains('foe')) defend(byKey[k]); };
  /** 點集結卡片：還沒加入就開視窗選隊伍，已經加入就看那個地方 */
  function rally(id) { const x = R.rallyOf(N.live, id); if (!x) return; const t = byKey[x.k]; lookAt(...x.to, 1.2); if (me().squads.some((s, i) => i < R.squadSlots(me()) && s.st === 'home' && s.g[0] && s.tr[0] > 0 && R.costOf(s.g) <= R.costMax(me()))) openDlg(t); else { select(t); if (!ZL.Siege.joined(x)) ZL.toast('部隊都在外面，等有隊伍回來再加入'); } }
  /** 有人打過來：是土地就開駐守視窗，是主城就看城裡 */
  function defend(t) { select(t); const v = me(), o = own(t.k); if (o && o.o === N.uid && !o.h && myGar(t.k) < 0 && v.squads.some((s, i) => i < R.squadSlots(v) && s.st === 'home' && s.g[0] && s.tr[0] > 0)) openDlg(t, 'gar'); }

  /* ---------- 繪製：需要的時候才畫 ---------- */
  img.onload = () => { ready = true; mapChanged('map'); };
  /** 多久重畫一次（毫秒）；0＝不用畫。只有別人的部隊在走，一秒兩次就夠，手機才不會燙 */
  const anim = () => { if (sel || dlgT) return 45; const w = ZL.now(); let o = 0; for (const m of Object.values(N.live.m || {})) if (w < m.t2) { if (m.u === N.uid || (m.v === N.uid && m.ph === 'go')) return 55; o = 1; } return o || ZL.Siege.mine().length ? 500 : 0; };
  function kick() { dirty = true; if (!raf && active) { clearTimeout(tmr); tmr = 0; raf = requestAnimationFrame(loop); } }
  function loop(now) {
    raf = 0; if (!active || !ready || document.hidden) return;
    if (glide) { vel[0] *= 0.93; vel[1] *= 0.93; cam.x -= vel[0] / cam.z; cam.y -= vel[1] / cam.z; clampCam(); if (Math.hypot(...vel) < 0.4) glide = 0; dirty = true; }
    const A = anim(); if (dirty || A) { dirty = false; render(now); }
    if (pts.size || glide) raf = requestAnimationFrame(loop); else if (A) { clearTimeout(tmr); tmr = setTimeout(() => { tmr = 0; if (!raf) raf = requestAnimationFrame(loop); }, A); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  const lvCol = () => { const v = me(); if (!v) return () => 'rgba(255,240,210,.6)'; const best = Math.max(1, ...v.squads.map((s, i) => s.g[0] ? R.power(R.squadUnits(v, i, true)) : 0)), c = {}; return lv => c[lv] || (c[lv] = (p => p > 1.5 ? 'rgba(150,240,180,.9)' : p > 0.9 ? 'rgba(255,226,150,.92)' : 'rgba(255,150,130,.85)')(best / R.power(R.guard({ lv, terr: '平原', c: 1, r: 1 }).units))); };
  let col = null, colAt = 0;
  function render(now) {
    const t = (now - t0) / 1000, wall = ZL.now();
    cx.setTransform(k, 0, 0, k, 0, 0); cx.fillStyle = '#05060a'; cx.fillRect(0, 0, W, H);
    cx.save(); cx.translate(W / 2, H / 2); cx.scale(cam.z, cam.z); cx.translate(-cam.x, -cam.y);
    cx.drawImage(base, 0, 0, MW, MH);
    cx.setLineDash([4, 5]); cx.strokeStyle = 'rgba(255,236,180,.62)'; cx.lineWidth = 1.4;
    fr.forEach(kk => { const c = byKey[kk]; if (!c) return; const [x, y] = center(c.c, c.r); hexPath(cx, x, y, HR - 5); cx.stroke(); }); cx.setLineDash([]);
    const [ax, ay] = toWorld(0, 0), [bx, by] = toWorld(W, H), vis = (x, y) => x > ax - 40 && x < bx + 40 && y > ay - 40 && y < by + 40;
    // 等級：顏色代表打不打得過（綠＝穩、黃＝拚、紅＝先別）
    if (cam.z > 0.95) { if (!col || now - colAt > 4000) { col = lvCol(); colAt = now; } cx.font = `700 ${11.5 / Math.max(1, cam.z * 0.86)}px "Noto Sans TC",sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; for (const c of cells) { const o = own(c.k); if (c.city || (o && (o.h || o.gd || o.o === N.uid))) continue; const [x, y] = center(c.c, c.r); if (!vis(x, y)) continue; cx.fillStyle = fr.has(c.k) ? col(c.lv) : 'rgba(255,240,210,.42)'; cx.fillText('Lv' + c.lv, x, y); } }
    for (const c of ZL.CITIES) cityIcon(c, 0);
    cx.setLineDash([3, 5]); cx.strokeStyle = 'rgba(255,96,72,.85)'; cx.lineWidth = 1.8; rr.forEach(kk => { const c = byKey[kk], o = own(kk); if (!c || !o || o.np > wall || o.rs > wall) return; const [x, y] = center(c.c, c.r); hexPath(cx, x, y, HR - 3); cx.stroke(); }); cx.setLineDash([]);
    for (const [kk, o] of Object.entries(N.map.t || {})) if (o.h) homeIcon(R.unkey(kk), o, 0);
    const gw = 34 / Math.min(1.6, Math.max(0.8, cam.z));
    for (const [kk, o] of Object.entries(N.map.t || {})) if (o.gd && !o.h) { const [x, y] = center(...R.unkey(kk)); garIcon(x, y - 6, 'ic-gar', gw, 1, t); }
    if (me()) for (const s of me().squads) if (s.st === 'gar' && s.amb && s.at) { const [x, y] = center(...R.unkey(s.at)); garIcon(x, y - 6, 'ic-amb', gw, 0.85, t, true); }
    for (const [kk, o] of Object.entries(N.map.t || {})) if (o.fi > wall) { const [x, y] = center(...R.unkey(kk)); if (vis(x, y)) flame(x + 9, y + 4, t); }
    cx.lineCap = 'round';
    for (const m of Object.values(N.live.m || {})) {
      if (wall >= m.t2 || (m.hid && m.u !== N.uid)) continue; const mine = m.u === N.uid, hot = m.v === N.uid && m.ph === 'go', c = hot ? '255,70,50' : ZL.FACTIONS[m.f].rgb, A = center(...m.from), B = center(...m.to), go = m.ph === 'go', p = go ? Math.min(1, (wall - m.t0) / (m.t1 - m.t0)) : Math.min(1, (wall - m.t1) / (m.t2 - m.t1)), [sx, sy] = go ? A : B, [ex, ey] = go ? B : A;
      cx.setLineDash([10, 10]); cx.lineDashOffset = -t * 30; cx.strokeStyle = mine ? 'rgba(160,255,210,.9)' : `rgba(${c},${hot ? 0.95 : 0.6})`; cx.lineWidth = mine || hot ? 3 : 1.6; cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(ex, ey); cx.stroke(); cx.setLineDash([]);
      if (go) ring(...B, mine ? 'rgba(255,120,90,' : `rgba(${c},`, t);
      flag(sx + (ex - sx) * p, sy + (ey - sy) * p, ZL.FACTIONS[m.f].color, m.lead);
    }
    for (const x of ZL.Siege.mine()) rallyMark(x, wall, t);
    const s2 = dlgT || sel; if (s2) { const [x, y] = center(s2.c, s2.r); hexPath(cx, x, y, HR - 1); cx.strokeStyle = dlgT ? 'rgba(255,140,110,.95)' : `rgba(255,236,170,${0.6 + 0.4 * Math.sin(t * 5)})`; cx.lineWidth = 3; cx.stroke(); }
    cx.restore();
  }
  /** 集結點：地上的光圈、大旗和倒數 */
  function rallyMark(x, wall, t) {
    const [px, py] = center(...x.to), c = ZL.FACTIONS[x.f], z = Math.min(1.5, Math.max(0.8, 1 / cam.z)), p = (t % 1.4) / 1.4;
    cx.strokeStyle = `rgba(255,214,120,${1 - p})`; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(px, py + 6, 22 + p * 30, 9 + p * 12, 0, 0, 7); cx.stroke(); cx.strokeStyle = 'rgba(255,214,120,.9)'; cx.beginPath(); cx.ellipse(px, py + 6, 24, 10, 0, 0, 7); cx.stroke();
    cx.save(); cx.translate(px, py - 14); cx.scale(z, z); cx.strokeStyle = '#ffe7a8'; cx.lineWidth = 2.4; cx.beginPath(); cx.moveTo(0, 6); cx.lineTo(0, -48); cx.stroke(); const w = Math.sin(t * 5) * 3; cx.fillStyle = c.color; cx.beginPath(); cx.moveTo(0, -48); cx.quadraticCurveTo(17, -53 + w, 36, -46 + w); cx.lineTo(36, -25 + w); cx.quadraticCurveTo(17, -31 + w, 0, -25); cx.closePath(); cx.fill(); cx.strokeStyle = 'rgba(255,235,180,.9)'; cx.lineWidth = 1.2; cx.stroke();
    cx.fillStyle = '#fff'; cx.font = '900 15px "Noto Serif TC",serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('集', 18, -37 + w * 0.7);
    const s = `${x.n} 隊　${fmtT((x.t - wall) / 1000)}`; cx.font = '700 12px "Noto Sans TC",sans-serif'; const tw = cx.measureText(s).width + 14; cx.fillStyle = 'rgba(8,7,10,.86)'; cx.beginPath(); cx.roundRect(-tw / 2, 12, tw, 19, 6); cx.fill(); cx.fillStyle = '#ffe7a8'; cx.fillText(s, 0, 22); cx.restore();
  }
  function garIcon(x, y, n, w, a, t, glow) {
    const i = spr[n];
    cx.save(); cx.globalAlpha = a;
    if (glow) { const g = cx.createRadialGradient(x, y, 2, x, y, w); g.addColorStop(0, 'rgba(170,120,255,.45)'); g.addColorStop(1, 'rgba(170,120,255,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, w, 0, 7); cx.fill(); }
    if (ok(i)) cx.drawImage(i, x - w / 2, y - w / 2, w, w);
    else { cx.fillStyle = glow ? '#8a6be0' : '#d9a85a'; cx.beginPath(); cx.arc(x, y, w / 3, 0, 7); cx.fill(); }
    cx.restore();
  }
  function ring(x, y, col, t) { const p = (t % 1.6) / 1.6; cx.strokeStyle = col + (1 - p) * 0.8 + ')'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, 10 + p * 22, 0, 7); cx.stroke(); }
  const HD = {}; const head = id => { if (!R.GEN[id]) return null; if (!HD[id]) { const i = HD[id] = new Image(); i.onload = () => { i.ok = true; }; i.src = ZL.face(id); } return HD[id].ok ? HD[id] : null; };
  /** 行軍的部隊：帶隊武將的頭像，下面一個國家色的尖角 */
  function flag(x, y, col, id) {
    const im = head(id), cy = y - 23, r = 12.5; cx.fillStyle = 'rgba(0,0,0,.45)'; cx.beginPath(); cx.ellipse(x, y + 1, 9, 4, 0, 0, 7); cx.fill();
    cx.fillStyle = col; cx.beginPath(); cx.moveTo(x - 7, cy + 9); cx.lineTo(x, y); cx.lineTo(x + 7, cy + 9); cx.closePath(); cx.fill(); cx.beginPath(); cx.arc(x, cy, r + 2.2, 0, 7); cx.fill();
    cx.fillStyle = '#191b25'; cx.beginPath(); cx.arc(x, cy, r, 0, 7); cx.fill(); if (im) { const w = r * 2.7, h = w * im.height / im.width; cx.save(); cx.clip(); cx.drawImage(im, x - w / 2, cy - h * 0.27, w, h); cx.restore(); }
    cx.strokeStyle = '#f3dca0'; cx.lineWidth = 1.3; cx.beginPath(); cx.arc(x, cy, r, 0, 7); cx.stroke();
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
    // 被打過的城：名字下面有一條城防
    const st = R.cityState(N.live, key(c.c, c.r), ZL.now()); if (st) { const q = st.hp / R.CITY_HP[c.lv], bw = w * 0.8, by = y - w * 0.5 - 7; cx.fillStyle = 'rgba(0,0,0,.75)'; cx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 6); cx.fillStyle = q > 0.6 ? '#7fd6a2' : q > 0.3 ? '#f0c45a' : '#ff6a4d'; cx.fillRect(x - bw / 2, by, bw * q, 4); }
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
    const L = R.lordOf(o.o); if (L) lordMark(x + w * 0.3, y - w * 0.3, L, f);
    if (o.np > ZL.now() || o.rs > ZL.now()) { cx.strokeStyle = 'rgba(150,220,255,.75)'; cx.lineWidth = 1.6; cx.beginPath(); cx.arc(x, y - 4, w * 0.52, 0, 7); cx.stroke(); }     // 保護中
    if (mine) plate(x, y + 16, '主城', 11, '#ffe7a8');
    else if (cam.z > (L ? 0.95 : 1.15)) plate(x, y + 12, o.a, 10.5, L ? '#ffd9a0' : '#e6dcc4');
  }
  /** 著火的地 */
  function flame(x, y, t) { for (const [dx, h, c] of [[-5, 13, 'rgba(255,110,40,.85)'], [4, 16, 'rgba(255,150,50,.9)'], [0, 10, 'rgba(255,225,130,.95)']]) { const w = Math.sin(t * 7 + dx) * 1.6; cx.fillStyle = c; cx.beginPath(); cx.moveTo(x + dx - 4.5, y); cx.quadraticCurveTo(x + dx - 5, y - h * 0.5, x + dx + w, y - h); cx.quadraticCurveTo(x + dx + 5, y - h * 0.4, x + dx + 4.5, y); cx.closePath(); cx.fill(); } }
  /** 諸侯的徽章：一個字 */
  const LI = {}; const lordImg = L => { if (!ZL.art('lord', L.id)) return LI; if (!LI[L.id]) { const i = LI[L.id] = new Image(); i.onload = () => { i.ok = true; if (ready) { drawBase(); kick(); } }; i.src = `assets/lord/${L.id}-s.webp`; } return LI[L.id]; };
  function lordMark(x, y, L, f) {
    const im = lordImg(L); if (im.ok) { const r = 12; const oct = q => { cx.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 4 * i + Math.PI / 8; cx[i ? 'lineTo' : 'moveTo'](x + q * Math.cos(a), y + q * Math.sin(a)); } cx.closePath(); }; cx.save(); oct(r); cx.fillStyle = '#12141c'; cx.fill(); cx.clip(); cx.drawImage(im, x - r, y - r, r * 2, r * 2); cx.restore(); oct(r); cx.strokeStyle = f.color; cx.lineWidth = 3; cx.stroke(); cx.strokeStyle = '#f0d08a'; cx.lineWidth = 1.2; cx.stroke(); return; }
    const r = 9.5; cx.fillStyle = 'rgba(8,8,12,.95)'; cx.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 4 * i + Math.PI / 8; cx[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } cx.closePath(); cx.fill(); cx.strokeStyle = '#e9c47a'; cx.lineWidth = 1.3; cx.stroke();
    cx.fillStyle = f.color; cx.font = '900 11.5px "Noto Serif TC",serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(L.ic, x, y + 0.5);
  }
  let homed = false, sig = '';
  ZL.Map = {
    defend: (c, r) => { lookAt(c, r); defend(byKey[key(c, r)]); }, attack: (c, r, i) => { lookAt(c, r); const t = byKey[key(c, r)]; select(t); if (!why(t)) { if (i != null) dlgSq = i; openDlg(t); } },
    show(on) { active = on; if (!on) { select(null); closeDlg(); popClose(); clearTimeout(tmr); return; } if (!homed && me()) { homed = true; lookAt(...me().home, 1.15); } hud(); marchList(); ZL.Quest.refresh(true); ZL.Plot.render(); if (ready) drawBase(); kick(); },
    refresh() {
      hud(); marchList(); ZL.Quest.refresh(); ZL.Plot.render();
      const v = me(), s = JSON.stringify([v.pl && v.pl.n, v.land.length, v.squads.map(q => q.st + q.tr.join() + q.fm + q.g.join()), v.gens, Math.floor(v.res.糧 / 200), v.bld.strat, v.bld.spy, R.wxAt(ZL.now()).from, ZL.Siege.mine().map(x => x.id + x.n), Object.values(N.live.ct || {}).map(x => x.hp)]);
      if (s !== sig) { sig = s; fr = R.frontier(v, N.map); col = null; if (dlgT) renderDlg(); else if (sel) select(sel, true); kick(); } else if (sel && !dlgT) { const l = N.live.sg && N.live.sg[sel.k], g = myGar(sel.k); if (l || (g >= 0 && v.squads[g].arr > ZL.now())) select(sel, true); } else if (dlgT && (D.ra || ZL.Siege.at(dlgT.k))) renderDlg();
    },
    screenOf: (c, r) => { const [x, y] = center(c, r); return [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2]; },
    mapChanged, lookAt, selectTile: (c, r) => select(byKey[key(c, r)]), frontier: () => [...fr]
  };
})();
