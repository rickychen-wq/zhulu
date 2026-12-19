/* 大地圖：六角格、領土、城池、行軍、拖曳縮放 */
(function () {
  const { $, R } = ZL;
  const HR = 28, HW = Math.sqrt(3) * HR, RH = HR * 1.5, COLS = 31, ROWS = 24, MW = 1536, MH = 1024, Q = 1.5;
  const cv = $('#mapcv'), cx = cv.getContext('2d');
  const img = new Image(); img.src = 'assets/map.webp';
  const center = (c, r) => [HW * (c + 0.5 * (r & 1)) + HW / 2, r * RH + HR + 6];
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) ^ 0x5bd1e995; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // 六角格距離（odd-r 轉 cube）
  const cube = (c, r) => { const x = c - (r - (r & 1)) / 2; return [x, r, -x - r]; };
  const hd = (a, b) => { const p = cube(...a), q = cube(...b); return Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])); };
  const TERR = ['平原', '平原', '農田', '森林', '丘陵', '山地', '河岸'];

  /* ---------- 建立格子資料 ---------- */
  const cells = [], byKey = {};
  const luo = ZL.CITIES[0];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const d = hd([c, r], [luo.c, luo.r]), n = hash(c, r);
    const lv = Math.max(1, Math.min(9, Math.round(9 - d * 0.55 + (n - 0.5) * 2)));
    let fac = null, best = 99;
    for (const [f, cap] of Object.entries(ZL.CAPITALS)) {
      const dd = hd([c, r], cap) + (hash(c + 7, r + 3) - 0.5) * 2.4, rad = f === 'wei' ? 6.6 : 5.6;
      if (dd < rad && dd < best) { best = dd; fac = f; }
    }
    const city = ZL.CITIES.find(k => k.c === c && k.r === r) || null;
    if (city) fac = city.fac;
    const cell = { c, r, lv: city ? Math.max(lv, 5 + city.lv) : lv, fac, city, terr: TERR[Math.floor(hash(c + 3, r + 11) * TERR.length)], mine: false };
    cells.push(cell); byKey[c + ',' + r] = cell;
  }
  const home = ZL.PLAYER.home;
  cells.forEach(k => { if (hd([k.c, k.r], home) <= 2 && (k.fac === 'shu' || !k.fac)) { k.fac = 'shu'; k.mine = true; } });
  byKey[home.join(',')].homeCity = true;
  const count = f => cells.filter(k => k.fac === f).length;
  $('#lgWei').textContent = count('wei'); $('#lgShu').textContent = count('shu'); $('#lgWu').textContent = count('wu'); $('#lgNone').textContent = count(null);

  /* ---------- 靜態底圖（只畫一次） ---------- */
  const base = document.createElement('canvas'); base.width = MW * Q; base.height = MH * Q;
  const b = base.getContext('2d'); b.scale(Q, Q);
  const hexPath = (g, x, y, rr = HR) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30); g[i ? 'lineTo' : 'moveTo'](x + rr * Math.cos(a), y + rr * Math.sin(a)); } g.closePath(); };
  const NB = r => (r & 1) ? [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]] : [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  function drawBase() {
    b.drawImage(img, 0, 0, MW, MH);
    b.fillStyle = 'rgba(6,7,11,.28)'; b.fillRect(0, 0, MW, MH);
    for (const k of cells) {
      const [x, y] = center(k.c, k.r);
      hexPath(b, x, y, HR - 0.5);
      if (k.fac) { b.fillStyle = `rgba(${ZL.FACTIONS[k.fac].rgb},${k.mine ? 0.34 : 0.22})`; b.fill(); }
      b.strokeStyle = 'rgba(255,240,200,.07)'; b.lineWidth = 1; b.stroke();
    }
    // 國界：相鄰不同陣營的邊
    b.lineCap = 'round';
    for (const pass of [[7, 0.18], [2.2, 0.9]]) for (const k of cells) {
      if (!k.fac) continue;
      const [x, y] = center(k.c, k.r), nb = NB(k.r);
      for (let i = 0; i < 6; i++) {
        const o = byKey[(k.c + nb[i][0]) + ',' + (k.r + nb[i][1])];
        if (o && o.fac === k.fac) continue;
        const a0 = Math.PI / 180 * (60 * i - 30 + 60 * 0) , ang = [0, -60, -120, 180, 120, 60][i];
        const p1 = Math.PI / 180 * (ang - 30), p2 = Math.PI / 180 * (ang + 30);
        b.strokeStyle = `rgba(${ZL.FACTIONS[k.fac].rgb},${pass[1]})`; b.lineWidth = pass[0];
        b.beginPath(); b.moveTo(x + (HR - 2) * Math.cos(p1), y + (HR - 2) * Math.sin(p1)); b.lineTo(x + (HR - 2) * Math.cos(p2), y + (HR - 2) * Math.sin(p2)); b.stroke();
      }
    }
    // 自己的領地：金色內框
    for (const k of cells) if (k.mine) { const [x, y] = center(k.c, k.r); hexPath(b, x, y, HR - 4); b.strokeStyle = 'rgba(255,214,140,.55)'; b.lineWidth = 1.4; b.stroke(); }
  }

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
    minZ = Math.max(W / MW, H / MH);
    if (!cam.init) { const [hx, hy] = center(...home); cam.x = hx + 120; cam.y = hy - 120; cam.z = Math.max(minZ, 1.25); cam.init = true; }
    clampCam();
  });
  const toWorld = (sx, sy) => [cam.x + (sx - W / 2) / cam.z, cam.y + (sy - H / 2) / cam.z];
  const toScreen = (wx, wy) => [(wx - cam.x) * cam.z + W / 2, (wy - cam.y) * cam.z + H / 2];
  function pick(wx, wy) {
    let best = null, bd = 1e9;
    const r = Math.round((wy - HR - 6) / RH);
    for (let rr = r - 1; rr <= r + 1; rr++) for (let c = 0; c < COLS; c++) {
      const kk = byKey[c + ',' + rr]; if (!kk) continue;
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
  function select(kk) {
    sel = kk; if (!kk) { $('#tile').classList.remove('on'); return; }
    ZL.SFX.tap();
    const f = kk.fac ? ZL.FACTIONS[kk.fac] : null, dist = hd([kk.c, kk.r], home);
    const owner = kk.homeCity ? '你的主城' : kk.mine ? '你的領地' : kk.city && kk.city.lv === 3 ? '無人佔領（賽季勝利條件）' : f ? `${f.full} · 化名玩家` : '無主之地';
    $('#tName').textContent = kk.city ? kk.city.name : kk.homeCity ? '主城 · 赤壁孤狼' : `${kk.terr} Lv${kk.lv}`;
    $('#tSub').textContent = kk.city ? ['', '縣城', '郡城', '天下之中'][kk.city.lv] + ` · Lv${kk.lv}` : `座標 (${kk.c}, ${kk.r})`;
    const prod = 100 + kk.lv * 140, guard = kk.lv * 1150;
    $('#tDl').innerHTML = [
      ['擁有者', `<span style="color:${f ? f.color : '#c9c1ad'}">${owner}</span>`],
      ['每小時產量', `${ZL.fmt(prod)}`], ['守軍', kk.mine ? '—' : ZL.fmt(guard)],
      ['距離主城', `${dist} 格 · 行軍約 ${dist} 分鐘`]
    ].map(([a, v]) => `<dt>${a}</dt><dd>${v}</dd>`).join('');
    $('#tGo').disabled = kk.mine; $('#tGo').textContent = kk.city && kk.city.lv >= 2 ? '攻城（攻城時段）' : '出征';
    $('#tile').classList.add('on');
  }
  $('#tileX').onclick = () => select(null);
  $('#tGo').onclick = () => ZL.toast('示範版：出征功能在核心玩法階段開放');
  $('#tSpy').onclick = () => ZL.toast('示範版：偵查需要先蓋密探所');

  /* ---------- 行軍（示範） ---------- */
  const mFrom = center(...home), mTo = center(12, 14);
  let mT = 0.4; const mDur = 220; // 秒

  /* ---------- 每幀繪製 ---------- */
  let active = false, ready = false, t0 = performance.now();
  img.onload = () => { drawBase(); ready = true; };
  function draw(now) {
    requestAnimationFrame(draw);
    if (!active || !ready) return;
    const t = (now - t0) / 1000;
    cx.setTransform(k, 0, 0, k, 0, 0);
    cx.fillStyle = '#05060a'; cx.fillRect(0, 0, W, H);
    cx.save(); cx.translate(W / 2, H / 2); cx.scale(cam.z, cam.z); cx.translate(-cam.x, -cam.y);
    cx.drawImage(base, 0, 0, MW, MH);
    // 行軍路線
    mT = Math.min(1, mT + 1 / mDur / 60); if (mT >= 1) mT = 0.05;
    cx.lineCap = 'round';
    cx.setLineDash([10, 10]); cx.lineDashOffset = -t * 30;
    cx.strokeStyle = 'rgba(160,255,210,.85)'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(...mFrom); cx.lineTo(...mTo); cx.stroke();
    cx.setLineDash([]);
    cx.strokeStyle = 'rgba(80,230,160,.22)'; cx.lineWidth = 10; cx.beginPath(); cx.moveTo(...mFrom); cx.lineTo(...mTo); cx.stroke();
    const mx = mFrom[0] + (mTo[0] - mFrom[0]) * mT, my = mFrom[1] + (mTo[1] - mFrom[1]) * mT;
    flag(mx, my, ZL.FACTIONS.shu.color, '關');
    // 目標圈
    ring(...mTo, 'rgba(255,120,90,', t);
    // 城池
    for (const c of ZL.CITIES) cityIcon(c, t);
    homeIcon(t);
    // 選取
    if (sel) { const [x, y] = center(sel.c, sel.r); hexPath(cx, x, y, HR - 1); cx.strokeStyle = `rgba(255,236,170,${0.6 + 0.4 * Math.sin(t * 5)})`; cx.lineWidth = 3; cx.stroke(); }
    // 放大時顯示等級
    if (cam.z > 1.7) {
      cx.font = '600 10px "Noto Sans TC",sans-serif'; cx.textAlign = 'center'; cx.fillStyle = 'rgba(255,240,210,.55)';
      const [ax, ay] = toWorld(0, 0), [bx, by] = toWorld(W, H);
      for (const kk of cells) { if (kk.city || kk.homeCity) continue; const [x, y] = center(kk.c, kk.r); if (x < ax - 40 || x > bx + 40 || y < ay - 40 || y > by + 40) continue; cx.fillText('Lv' + kk.lv, x, y + 4); }
    }
    cx.restore();
    // 行軍卡
    const left = Math.round((1 - mT) * mDur);
    $('#mTime').textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
    $('#mBar').style.width = (mT * 100).toFixed(1) + '%';
  }
  requestAnimationFrame(draw);
  function ring(x, y, col, t) { const p = (t % 1.6) / 1.6; cx.strokeStyle = col + (1 - p) * 0.8 + ')'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, 10 + p * 22, 0, 7); cx.stroke(); }
  function flag(x, y, col, ch) {
    cx.fillStyle = 'rgba(0,0,0,.45)'; cx.beginPath(); cx.ellipse(x, y + 2, 9, 4, 0, 0, 7); cx.fill();
    cx.strokeStyle = '#e8dcc0'; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x, y - 30); cx.stroke();
    cx.fillStyle = col; cx.beginPath(); cx.moveTo(x, y - 30); cx.lineTo(x + 20, y - 25); cx.lineTo(x, y - 18); cx.closePath(); cx.fill();
    cx.fillStyle = '#fff'; cx.font = '900 9px "Noto Serif TC",serif'; cx.textAlign = 'center'; cx.fillText(ch, x + 7, y - 21.5);
  }
  function cityIcon(c, t) {
    const [x, y] = center(c.c, c.r), s = [0, 11, 15, 21][c.lv], f = c.fac ? ZL.FACTIONS[c.fac] : null;
    const col = c.lv === 3 ? '#ffd98a' : f ? f.color : '#bdb4a2';
    if (c.lv === 3) { const g = cx.createRadialGradient(x, y, 4, x, y, 60); g.addColorStop(0, `rgba(255,210,120,${0.35 + 0.15 * Math.sin(t * 2)})`); g.addColorStop(1, 'rgba(255,210,120,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 60, 0, 7); cx.fill(); }
    // 城牆方塊
    cx.save(); cx.translate(x, y);
    cx.fillStyle = 'rgba(8,9,14,.85)'; cx.strokeStyle = col; cx.lineWidth = c.lv === 3 ? 2.4 : 1.8;
    cx.beginPath(); cx.rect(-s, -s * 0.75, s * 2, s * 1.5); cx.fill(); cx.stroke();
    for (let i = -1; i <= 1; i++) { cx.fillStyle = col; cx.fillRect(i * s * 0.66 - s * 0.16, -s * 0.75 - s * 0.32, s * 0.32, s * 0.32); }
    cx.fillStyle = col; cx.font = `900 ${Math.round(s * 0.95)}px "Noto Serif TC",serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(c.name[0], 0, 1);
    cx.restore();
    // 名牌（固定大小，不隨縮放）
    const fs = (c.lv === 3 ? 15 : c.lv === 2 ? 13 : 11.5) / cam.z * Math.min(1.3, Math.max(0.85, cam.z));
    cx.font = `700 ${fs}px "Noto Serif TC",serif`; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    const tw = cx.measureText(c.name).width + 12 / cam.z, ty = y + s * 0.75 + fs + 5 / cam.z;
    cx.fillStyle = 'rgba(6,7,11,.72)'; cx.beginPath(); cx.roundRect(x - tw / 2, ty - fs - 1 / cam.z, tw, fs * 1.45, 4 / cam.z); cx.fill();
    cx.fillStyle = c.lv === 3 ? '#ffe7a8' : '#efe4c9'; cx.fillText(c.name, x, ty);
  }
  function homeIcon(t) {
    const [x, y] = center(...home);
    cx.save(); cx.translate(x, y);
    const g = cx.createRadialGradient(0, 0, 2, 0, 0, 34); g.addColorStop(0, 'rgba(255,220,150,.55)'); g.addColorStop(1, 'rgba(255,220,150,0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, 34 + 3 * Math.sin(t * 3), 0, 7); cx.fill();
    cx.fillStyle = '#0b0c10'; cx.strokeStyle = '#ffd98a'; cx.lineWidth = 2;
    cx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i - Math.PI / 2; cx[i ? 'lineTo' : 'moveTo'](15 * Math.cos(a), 15 * Math.sin(a)); } cx.closePath(); cx.fill(); cx.stroke();
    cx.fillStyle = '#ffd98a'; cx.font = '900 14px "Noto Serif TC",serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('主', 0, 1);
    cx.restore();
  }
  ZL.Map = { show(on) { active = on; if (!on) select(null); } };
})();
