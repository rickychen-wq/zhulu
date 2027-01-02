/* 大地圖：六角格、領土、城池、行軍、出征、駐守、天氣
 * 底圖是一大片圖磚，看到哪裡才載到哪裡；地形、領土、城池先畫在一張比螢幕大一圈的「疊層」上，
 * 拖曳的時候只要把疊層貼出來就好。沒有東西在動的時候完全停下來，手機才不會燙。 */
(function () {
  const { $, NUM, fmt, short, fmtT, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net;
  const HR = 28, HW = Math.sqrt(3) * HR, RH = HR * 1.5, COLS = R.COLS, ROWS = R.ROWS, MW = HW * (COLS + 0.5), MH = (ROWS - 1) * RH + HR * 2 + 12;
  const cv = $('#mapcv'), view = cv.getContext('2d', { alpha: false }); let cx = view, Z = 1;      // cx＝現在畫在哪一張、Z＝那一張的縮放
  let active = false, dirty = true, raf = 0, tmr = 0; const t0 = performance.now();
  const over = new Image(); over.src = 'assets/map/0.webp';      // 整張天下的縮圖：小地圖、還沒載到的地方先墊著
  const spr = {}; ['city-1', 'city-2', 'city-3', 'city-gate', 'camp', 'ic-gar', 'ic-amb'].forEach(n => { const i = new Image(); i.onload = () => redo(); i.src = `assets/ui/${n}.webp`; spr[n] = i; });
  const ok = i => i && i.complete && i.naturalWidth;
  function sprite(n, x, y, w) { const i = spr[n]; if (!ok(i)) return false; const h = w * i.naturalHeight / i.naturalWidth; cx.drawImage(i, x - w / 2, y - h * 0.62, w, h); return h; }
  /** 腳下的影子（有主的帶一點國家的顏色），邊緣是柔的 */
  function base2(x, y, rx, col, a) { cx.save(); cx.translate(x, y + 5); cx.scale(1, 0.46); const g = cx.createRadialGradient(0, 0, rx * 0.35, 0, 0, rx * 1.25); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, rx * 1.25, 0, 7); cx.fill(); cx.restore(); }
  const center = (c, r) => [HW * (c + 0.5 * (r & 1)) + HW / 2, r * RH + HR + 6], key = R.key;

  /* ---------- 格子 ---------- */
  const cells = [], byKey = {};
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const t = R.tile(c, r); t.zone = R.zone(c, r); t.k = key(c, r); [t.x, t.y] = center(c, r); cells.push(t); byKey[t.k] = t; }
  const LAND = cells.filter(t => !t.no).length;
  /** 這個範圍裡的格子 */
  function near(x0, y0, x1, y1, f) { const r0 = Math.max(0, Math.floor((y0 - HR * 2) / RH)), r1 = Math.min(ROWS - 1, Math.ceil(y1 / RH)), c0 = Math.max(0, Math.floor(x0 / HW) - 1), c1 = Math.min(COLS - 1, Math.ceil(x1 / HW)); for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) f(cells[r * COLS + c]); }
  /* ---------- 戰爭迷霧：自己國家（和盟國）的領地、主城、城池、行軍中的部隊附近才看得到，其他地方是一片雲海。
   * 現在先關著（R.FOG＝0），整張地圖都看得到；之後想開的時候把 rules.js 的 R.FOG 改成 1 就好 ---------- */
  const SEE = { land: 3, home: 5, city: 6, army: 2, od: 2 }, seeB = new Uint8Array(COLS * ROWS), seeV = new Uint8Array(COLS * ROWS), DK = {}; let seeOK = false, seeT = 0;
  const disk = (n, p) => DK[n * 2 + p] || (DK[n * 2 + p] = (() => { const o = []; for (let r = -n; r <= n; r++) for (let c = -n - 1; c <= n + 1; c++) if (R.hd([40, 40 + p], [40 + c, 40 + p + r]) <= n) o.push([c, r]); return o; })());
  const mark = (A, c, r, n) => { for (const [x, y] of disk(n, r & 1)) { const a = c + x, b = r + y; if (a >= 0 && b >= 0 && a < COLS && b < ROWS) A[b * COLS + a] = 1; } };
  const sees = k => { const t = seeOK && byKey[k]; return !t || seeV[t.r * COLS + t.c] > 0; }, tileAt = (x, y) => { const r = Math.max(0, Math.min(ROWS - 1, Math.round((y - HR - 6) / RH))), c = Math.max(0, Math.min(COLS - 1, Math.round((x - HW / 2) / HW - 0.5 * (r & 1)))); return [c, r]; };
  function sight() {
    const v = ZL.view; if (!R.FOG || !v || !N.map) { seeOK = false; return; } seeB.fill(0); const T = N.map.t || {}; for (const k in T) { const o = T[k], t = byKey[k]; if (t && R.pal(N.map, o.f, v.fac)) mark(seeB, t.c, t.r, o.h ? SEE.home : t.city ? SEE.city : o.o === N.uid ? ZL.seeLand(v.bld.spy) : SEE.land); }
    if (v.home) mark(seeB, v.home[0], v.home[1], SEE.home); const od = R.decree(N.live, v.fac, ZL.now()); if (od) mark(seeB, od.to[0], od.to[1], SEE.od); scouts(true);
  }
  /** 行軍中的部隊走到哪、看到哪 */
  function scouts(all) {
    if (!R.FOG) return; const v = ZL.view, w = ZL.now(), A = Uint8Array.from(seeB); if (!v) return; for (const m of Object.values(N.live.m || {})) if (w < m.t2 && R.pal(N.map, m.f, v.fac)) { const go = w < m.t1, p = go ? (w - m.t0) / (m.t1 - m.t0) : 1 - (w - m.t1) / (m.t2 - m.t1), [x, y] = track(m).at(Math.max(0, Math.min(1, p))); mark(A, ...tileAt(x, y), SEE.army); }
    let ch = !seeOK; for (let i = 0; i < A.length && !ch; i++) ch = A[i] !== seeV[i]; seeOK = true; if (!ch) return; seeV.set(A); stale = true; mini.dirty = true;
    const MW2 = COLS * 2 + 1, D = new Uint8Array(MW2 * ROWS); for (const t of cells) { const q = A[t.r * COLS + t.c] ? 255 : t.city ? 150 : 0, i = t.r * MW2 + t.c * 2 + (t.r & 1); D[i] = D[i + 1] = q; if (t.r & 1 && !t.c) D[i - 1] = q; if (!(t.r & 1) && t.c === COLS - 1) D[i + 2] = q; } fogD = D; if (ZL.Air) ZL.Air.mask(D, MW2, ROWS, 1 / MW, 1 / (RH * ROWS)); if (!all) kick();
  }
  let fogD = null, fogC = null;
  /** 遮罩變成一張小圖：小地圖壓暗用、省電模式沒有雲的時候也用它 */
  const fogImg = rgb => { if (!fogD) return null; const w = COLS * 2 + 1, c = fogC || (fogC = document.createElement('canvas')); c.width = w; c.height = ROWS; const g = c.getContext('2d'), I = g.createImageData(w, ROWS); for (let i = 0; i < fogD.length; i++) { I.data[i * 4] = rgb[0]; I.data[i * 4 + 1] = rgb[1]; I.data[i * 4 + 2] = rgb[2]; I.data[i * 4 + 3] = 255 - fogD[i]; } g.putImageData(I, 0, 0); return c; };
  const own = k => sees(k) ? (N.map.t || {})[k] || null : null, me = () => ZL.view, isMine = k => { const o = own(k); return o && o.o === N.uid; };
  const myGar = k => { const v = me(); return v ? v.squads.findIndex(s => s.st === 'gar' && s.at === k) : -1; };
  const scouted = {}, scoutGar = k => { const x = scouted[k]; return x && ZL.now() - x.t < 10 * 60e3 ? x : null; };
  const tName = R.tileName;

  /* ---------- 圖磚：看到哪裡載到哪裡，最近用過的留著 ---------- */
  const TILE = 512, tiles = new Map(); let tt = 0;
  function tile(id) {
    let t = tiles.get(id); if (t) { tiles.delete(id); tiles.set(id, t); return t; }
    t = { ok: false, im: new Image() }; tiles.set(id, t); t.im.src = `assets/map/${id}.webp`;
    const good = () => { t.ok = true; clearTimeout(tt); tt = setTimeout(redo, 50); }; if (t.im.decode) t.im.decode().then(good, () => { if (t.im.complete && t.im.naturalWidth) good(); else setTimeout(() => tiles.delete(id), 4000); }); else { t.im.onload = good; t.im.onerror = () => setTimeout(() => tiles.delete(id), 4000); }
    if (tiles.size > 72) for (const k of tiles.keys()) { if (tiles.size <= 56) break; tiles.delete(k); }
    return t;
  }
  const hexPath = (g, x, y, rr = HR) => { g.beginPath(); hexAdd(g, x, y, rr); };
  const CS = [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i - 30); return [Math.cos(a), Math.sin(a)]; });
  const hexAdd = (g, x, y, rr) => { for (let i = 0; i < 6; i++) g[i ? 'lineTo' : 'moveTo'](x + rr * CS[i][0], y + rr * CS[i][1]); g.closePath(); };
  const NB = r => (r & 1) ? [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]] : [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  const EDGE = [[0, 1], [5, 0], [4, 5], [3, 4], [2, 3], [1, 2]];      // 往第 i 個鄰居的那條邊，是哪兩個角
  const LAB = [['秦嶺', 985, 1028, 0], ['大巴山', 815, 1213, 0], ['岷山', 187, 1213, 90], ['太行山', 1799, 541, -58], ['呂梁山', 1401, 515, 90], ['燕山', 2550, 157, 0], ['巫山', 1140, 1528, 90], ['南嶺', 1550, 1990, 0], ['羅霄山', 1824, 1741, 90], ['武夷山', 2416, 1685, 0], ['大別山', 1966, 1280, 0], ['泰山', 2400, 729, 0], ['祁連山', 165, 424, 25], ['陰山', 1154, 73, 0], ['烏蒙山', 448, 1775, 0], ['黃河', 928, 183, 0], ['黃河', 1966, 807, -28], ['長江', 1027, 1365, -8], ['長江', 1999, 1455, 0], ['渭水', 872, 964, 0], ['漢水', 1267, 1148, 0], ['淮水', 2083, 1174, 0], ['洞庭湖', 1607, 1567, 0], ['鄱陽湖', 2208, 1556, 0], ['太湖', 2825, 1331, 0], ['渤海', 2750, 411, 0], ['東海', 3101, 1056, 0], ['東海', 3084, 1842, 0]];
  let ready = false;

  /* ---------- 疊層：地形、領土、城池、文字。鏡頭走出邊界、放大縮小、地圖有變化才重畫 ---------- */
  const MG = 0.26, lay = document.createElement('canvas'), lx = lay.getContext('2d', { alpha: false }); let L = null, stale = true, setT = 0;
  function redo() { stale = true; kick(); }
  const TINT = { sun: '#d9d2c4', rain: '#9aa7b8', fog: '#bcc2c6', snow: '#cfd8e6', east: '#d8ccb0' };
  function layerOK() {
    if (!L || stale) return false; const q = cam.z / L.z, hw = W / 2 / cam.z, hh = H / 2 / cam.z;
    return q < 1.4 && q > 0.72 && cam.x - hw >= L.x - 1 && cam.x + hw <= L.x + L.w + 1 && cam.y - hh >= L.y - 1 && cam.y + hh <= L.y + L.h + 1;
  }
  function drawLayer() {
    const z = cam.z, vw = W / z, vh = H / z, s = z * k, g = lx, now = ZL.now(), v = me(); stale = false;
    L = { x: cam.x - vw * (0.5 + MG), y: cam.y - vh * (0.5 + MG), w: vw * (1 + MG * 2), h: vh * (1 + MG * 2), z };
    const pw = Math.round(L.w * s), ph = Math.round(L.h * s); if (lay.width !== pw || lay.height !== ph) { lay.width = pw; lay.height = ph; }
    // 地形
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#05070c'; g.fillRect(0, 0, pw, ph); g.imageSmoothingQuality = 'high';
    const X = x => Math.round((x - L.x) * s), Y = y => Math.round((y - L.y) * s), lv = s > 1.15 ? 2 : s > 0.6 ? 1 : 0, S = TILE / (lv || 1);
    if (!lv) g.drawImage(over, X(0), Y(0), X(over.width * 2) - X(0), Y(over.height * 2) - Y(0));
    else for (let y = Math.max(0, Math.floor(L.y / S)); y * S < Math.min(MH, L.y + L.h); y++) for (let x = Math.max(0, Math.floor(L.x / S)); x * S < Math.min(MW, L.x + L.w); x++) {
      const t = tile(`${lv}_${x}_${y}`), a = X(x * S), b = Y(y * S), w = X((x + 1) * S) - a, h = Y((y + 1) * S) - b;
      if (t.ok) g.drawImage(t.im, a, b, w, h); else { const p = lv === 2 && tiles.get(`1_${x >> 1}_${y >> 1}`); if (p && p.ok) g.drawImage(p.im, (x & 1) * 256, (y & 1) * 256, 256, 256, a, b, w, h); else { const q = S / 2, sw = Math.min(q, over.width - x * q), sh = Math.min(q, over.height - y * q); if (sw > 0 && sh > 0) g.drawImage(over, x * q, y * q, sw, sh, a, b, w * sw / q, h * sh / q); } }
    }
    const wx = R.wxAt(now); g.globalCompositeOperation = 'multiply'; g.fillStyle = wx.night ? '#8f9cd0' : TINT[wx.id] || TINT.sun; g.fillRect(0, 0, pw, ph); g.globalCompositeOperation = 'source-over'; if (wx.id === 'fog' && !wx.night) { g.fillStyle = 'rgba(190,202,214,.12)'; g.fillRect(0, 0, pw, ph); }
    if (wx.id === 'snow') { g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,.5)'; g.fillRect(0, 0, pw, ph); g.globalCompositeOperation = 'screen'; g.fillStyle = wx.night ? 'rgba(60,72,104,.42)' : 'rgba(128,144,170,.42)'; g.fillRect(0, 0, pw, ph); g.globalCompositeOperation = 'source-over'; }
    g.setTransform(s, 0, 0, s, -L.x * s, -L.y * s); g.lineCap = g.lineJoin = 'round'; cx = g; Z = z; if (wx.id === 'snow') { g.globalAlpha = wx.night ? .42 : .64; ZL.Air.snow(g, L.x, L.y, L.w, L.h); g.globalAlpha = 1; }
    // 領土：裡面淡淡一層，越靠近國界越亮
    const fill = {}, line = {}, grid = new Path2D(), mineP = new Path2D(), mineE = new Path2D(); let mineN = 0;
    near(L.x, L.y, L.x + L.w, L.y + L.h, t => {
      if (t.no) return; const o = own(t.k); if (!o) { hexAdd(grid, t.x, t.y, HR - 0.4); return; }
      hexAdd(fill[o.f] || (fill[o.f] = new Path2D()), t.x, t.y, HR + 0.35); const nb = NB(t.r), m = o.o === N.uid; if (m) { hexAdd(mineP, t.x, t.y, HR + 0.35); mineN++; }
      for (let i = 0; i < 6; i++) { const n = own(key(t.c + nb[i][0], t.r + nb[i][1])), [p, q] = EDGE[i], E = n && n.f === o.f ? null : line[o.f] || (line[o.f] = new Path2D()); for (const e of [E, m && !(n && n.o === N.uid) ? mineE : null]) if (e) { e.moveTo(t.x + HR * CS[p][0], t.y + HR * CS[p][1]); e.lineTo(t.x + HR * CS[q][0], t.y + HR * CS[q][1]); } }
    });
    if (z > 0.62) { g.strokeStyle = 'rgba(255,244,214,.11)'; g.lineWidth = 1 / Math.min(1.4, z); g.stroke(grid); }
    for (const f in fill) {
      const c = ZL.FACTIONS[f].rgb, u = 1 / Math.min(1, z * 1.25); g.fillStyle = `rgba(${c},${z < 0.6 ? 0.3 : 0.17})`; g.fill(fill[f]); if (!line[f]) continue;
      g.save(); g.clip(fill[f]); for (const [w, a] of [[26, 0.1], [15, 0.15], [7, 0.24]]) { g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = w * u; g.stroke(line[f]); } g.restore();
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 4.4 * u; g.stroke(line[f]); g.strokeStyle = `rgba(${c},1)`; g.lineWidth = 2.3 * u; g.stroke(line[f]);
    }
    if (mineN) { g.fillStyle = 'rgba(255,222,140,.1)'; g.fill(mineP); g.save(); g.clip(mineP); g.strokeStyle = 'rgba(255,220,140,.95)'; g.lineWidth = 6.5 / Math.min(1, z * 1.25); g.stroke(mineE); g.restore(); }
    labels(); const inL = (x, y, m) => x > L.x - m && x < L.x + L.w + m && y > L.y - m && y < L.y + L.h + m;
    // 前線：下一步打得到的地
    if (z > 0.45) { g.setLineDash([4, 5]); g.strokeStyle = 'rgba(255,238,186,.7)'; g.lineWidth = 1.5; g.beginPath(); fr.forEach(kk => { const c = byKey[kk]; if (c && !idle(c) && inL(c.x, c.y, HR)) hexAdd(g, c.x, c.y, HR - 4); }); g.stroke(); }
    g.setLineDash([3, 5]); g.strokeStyle = 'rgba(255,96,72,.9)'; g.lineWidth = 1.8; g.beginPath(); rr.forEach(kk => { const c = byKey[kk], o = own(kk); if (c && o && !(o.np > now || o.rs > now)) hexAdd(g, c.x, c.y, HR - 2); }); g.stroke(); g.setLineDash([]);
    // 等級：前線一定標，顏色代表打不打得過（綠＝穩、黃＝拚、紅＝先別）；拉近看其他地也標
    if (z > 0.6) near(L.x, L.y, L.x + L.w, L.y + L.h, t => {
      const f = fr.has(t.k) && !idle(t); if (t.no || t.city || !(f || z > 1.3) || !sees(t.k)) return; const o = own(t.k); if (o && (o.h || o.gd || o.o === N.uid)) return; if (!col) col = lvCol(); lvTag(t, f ? col(t.lv + wallUp(o)) : null);
    });
    near(L.x - 60, L.y - 60, L.x + L.w + 60, L.y + L.h + 60, t => { if (t.poi && z > 0.75 && sees(t.k)) poiTag(t); });
    // 晚上：城池和主城透出燈火
    if (wx.night) { g.globalCompositeOperation = 'lighter'; const lamp = (x, y, r, a) => { if (!inL(x, y, r)) return; const q = g.createRadialGradient(x, y, r * 0.08, x, y, r); q.addColorStop(0, `rgba(255,186,96,${a})`); q.addColorStop(0.45, `rgba(214,120,44,${a * 0.42})`); q.addColorStop(1, 'rgba(120,50,10,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; const u = Math.max(1, Math.min(1.7, 0.72 / z)), dim = z < 0.6 ? 0.62 : 1; for (const c of ZL.CITIES) { const [x, y] = center(c.c, c.r); lamp(x, y + 4, [0, 74, 104, 168][c.lv] * u, (c.lv === 3 ? 0.62 : 0.5) * dim); } for (const kk in N.map.t || {}) if (N.map.t[kk].h && byKey[kk] && sees(kk)) lamp(byKey[kk].x, byKey[kk].y + 4, 62 * u, 0.4 * dim); for (const kk of R.POI.v) { const [x, y] = center(...kk); lamp(x, y, 44, 0.3 * dim); } g.globalCompositeOperation = 'source-over'; }
    for (const f in R.KEEP.at) { const [x, y] = center(...R.KEEP.at[f]); if (inL(x, y, 170)) keepIcon(f, x, y, wx.night); }
    for (const c of ZL.CITIES) { const [x, y] = center(c.c, c.r); if (inL(x, y, 110)) cityIcon(c, 0); }
    const list = Object.entries(N.map.t || {}).map(([kk, o]) => [byKey[kk], o]).filter(([t]) => t && sees(t.k) && inL(t.x, t.y, 70)).sort((a, b) => a[0].r - b[0].r), gw = 34 / Math.min(1.6, Math.max(0.7, z));
    for (const [t, o] of list) if (o.h) homeIcon([t.c, t.r], o, 0); else if (o.gd) garIcon(t.x, t.y - 6, 'ic-gar', gw, 1, 0);
    if (v) for (const q of v.squads) if (q.st === 'gar' && q.amb && q.at && byKey[q.at]) garIcon(byKey[q.at].x, byKey[q.at].y - 6, 'ic-amb', gw, 0.9, 0, true);
    if (seeOK && !(ZL.Air && ZL.Air.fog)) { const f = fogImg(wx.night ? [22, 27, 44] : [104, 116, 138]); if (f) { g.globalAlpha = .93; g.imageSmoothingEnabled = true; g.drawImage(f, 0, 13, MW, RH * ROWS); g.globalAlpha = 1; } }
    cx = view; Z = cam.z;
  }
  /* ---------- 三國的大主堡：蓋在山上、湖上，本來就走不過去的地方，不佔大家的地 ---------- */
  const KW = { 1: 176, 2: 204, 3: 236 }, kim = {};
  const keepImg = (f, lv) => { const id = `${f}-${R.kpTier(lv)}`; let i = kim[id]; if (!i) { i = kim[id] = new Image(); i.onload = () => redo(); i.src = `assets/keep/${id}.webp`; } return i; };
  function keepIcon(f, x, y, night) {
    const lv = R.kpLv(f), i = keepImg(f, lv), w = KW[R.kpTier(lv)], mine = (me() || {}).fac === f, u = 1 / Math.min(1.5, Math.max(.62, Z)); if (!ok(i)) return; const h = w * i.naturalHeight / i.naturalWidth, by = y + 34;
    base2(x, by - 12, w * .5, ZL.FACTIONS[f].rgb, mine ? .55 : .3); if (night) { cx.save(); cx.globalCompositeOperation = 'lighter'; const q = cx.createRadialGradient(x, by - h * .4, 10, x, by - h * .4, w * .8); q.addColorStop(0, 'rgba(255,180,90,.4)'); q.addColorStop(1, 'rgba(120,50,10,0)'); cx.fillStyle = q; cx.beginPath(); cx.arc(x, by - h * .4, w * .8, 0, 7); cx.fill(); cx.restore(); }
    cx.drawImage(i, x - w / 2, by - h, w, h); if (Z < .3) return; const s = `大主堡 Lv${lv}`, fs = 14 * u; cx.font = `800 ${fs}px "Noto Serif TC",serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const tw = cx.measureText(s).width + 18 * u, th = 22 * u, ty = by + 8 * u;
    cx.fillStyle = 'rgba(10,8,8,.82)'; cx.beginPath(); cx.roundRect(x - tw / 2, ty - th / 2, tw, th, 7 * u); cx.fill(); cx.strokeStyle = mine ? '#ffdf9a' : ZL.FACTIONS[f].color; cx.lineWidth = 1.4 * u; cx.stroke(); cx.fillStyle = mine ? '#ffe9b4' : '#f3e6c6'; cx.fillText(s, x, ty + .5 * u);
  }
  /** 點到哪一座大主堡（用圖的範圍判斷，不是只看那一格） */
  const keepAt = (wx, wy) => { for (const f in R.KEEP.at) { const [x, y] = center(...R.KEEP.at[f]), i = keepImg(f, R.kpLv(f)), w = KW[R.kpTier(R.kpLv(f))], h = ok(i) ? w * i.naturalHeight / i.naturalWidth : w * .8; if (Math.abs(wx - x) < w * .4 && wy < y + 50 && wy > y + 34 - h * .9) return f; } return null; };
  /** 山川的名字：直的山脈就直著寫 */
  function labels() {
    const fs = 19 / Math.min(1.25, Math.max(0.42, Z)); cx.font = `700 ${fs}px "Noto Serif TC",serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    for (const [n, x, y, a] of LAB) {
      if (x < L.x - 200 || x > L.x + L.w + 200 || y < L.y - 200 || y > L.y + L.h + 200) continue; const wet = /[河江水湖海]/.test(n), st = Math.abs(a) > 50, r = a * Math.PI / 180, gap = fs * (st ? 1.35 : 1.9), l = [...n];
      cx.save(); cx.translate(x, y); if (!st) cx.rotate(r); cx.lineWidth = fs * 0.17; cx.strokeStyle = wet ? 'rgba(8,24,38,.62)' : 'rgba(18,14,8,.62)'; cx.fillStyle = wet ? 'rgba(178,218,240,.86)' : 'rgba(240,228,200,.84)';
      l.forEach((ch, i) => { const d = (i - (l.length - 1) / 2) * gap, px = st ? Math.cos(r) * d * (a < 0 ? -1 : 1) : d, py = st ? Math.abs(Math.sin(r)) * d : 0; cx.strokeText(ch, px, py); cx.fillText(ch, px, py); }); cx.restore();
    }
  }
  /** 等級牌 */
  function lvTag(t, c) {
    const u = 1 / Math.min(1.7, Math.max(0.8, Z)), s = 'Lv' + t.lv, y = t.y + (t.poi ? -15 : 0); cx.textAlign = 'center'; cx.textBaseline = 'middle';
    if (c) { const w = 31 * u, h = 17 * u; cx.fillStyle = 'rgba(8,9,14,.7)'; cx.beginPath(); cx.roundRect(t.x - w / 2, y - h / 2, w, h, h / 2); cx.fill(); cx.strokeStyle = c; cx.lineWidth = 1.1 * u; cx.stroke(); cx.font = `800 ${12 * u}px "Noto Sans TC",sans-serif`; cx.fillStyle = c; cx.fillText(s, t.x, y + 0.6 * u); return; }
    cx.font = `700 ${11.5 * u}px "Noto Sans TC",sans-serif`; cx.lineWidth = 3 * u; cx.strokeStyle = 'rgba(0,0,0,.5)'; cx.strokeText(s, t.x, y); cx.fillStyle = 'rgba(255,244,218,.72)'; cx.fillText(s, t.x, y);
  }
  /** 村落、古戰場、古寺：名字標在格子下緣 */
  function poiTag(t) { const u = 1 / Math.min(1.5, Math.max(0.85, Z)), v = me(), got = v && v.poi && v.poi[t.k], n = R.POI_D[t.poi].n; cx.font = `700 ${11.5 * u}px "Noto Serif TC",serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const w = cx.measureText(n).width + 11 * u, y = t.y + 19; cx.fillStyle = 'rgba(8,9,14,.66)'; cx.beginPath(); cx.roundRect(t.x - w / 2, y - 8 * u, w, 16 * u, 4 * u); cx.fill(); cx.fillStyle = got || t.poi === 't' ? '#d9cfb6' : '#ffdf8e'; cx.fillText(n, t.x, y + 0.5 * u); }
  let fr = new Set(), rr = new Set(), full = false;      // full：地佔滿了，空地不用標（打不了）
  const front = () => { const v = me(); fr = v ? R.frontier(v, N.map) : new Set(); full = !!v && R.landN(v) >= R.landMax(v); }, idle = t => full && !t.city && !own(t.k);
  /* ---------- 土地換手的演出 ---------- */
  let snap = null; const claims = [];
  /** 跟上一次的地圖比，哪些格子換人了。第一次載入、賽季重來（一次換太多）不演 */
  function handover() {
    const T = N.map.t || {}, cur = {}, ch = []; for (const q in T) { const o = T[q]; cur[q] = o.f + (o.o === N.uid ? '!' : ''); if (snap && snap[q] !== cur[q] && !o.h && byKey[q] && sees(q)) ch.push({ x: byKey[q].x, y: byKey[q].y, f: o.f, mine: o.o === N.uid, lost: /!$/.test(snap[q] || ''), t0: 0 }); }
    const go = snap && ch.length < 25; snap = cur; if (go) { claims.push(...ch); if (claims.length > 40) claims.splice(0, claims.length - 40); }
  }
  /** 畫面上有橫幅、視窗的時候先等著，關掉才演 */
  const covered = () => !!document.querySelector('.rban,.ov.on,#unl,#news,#brief,#meet.on,#pick.on') || document.body.classList.contains('battling');
  function claimMark(q, s) {
    const c = ZL.FACTIONS[q.f].rgb, big = q.mine || q.lost, k = big ? 1 : .7, e = 1 - Math.pow(1 - Math.min(1, s / .34), 3), out = Math.max(0, 1 - Math.max(0, s - .55) / 1.2);
    hexPath(cx, q.x, q.y, HR * e); cx.fillStyle = `rgba(${c},${.62 * k * out})`; cx.fill(); hexPath(cx, q.x, q.y, HR * e * .97); cx.strokeStyle = `rgba(${q.lost ? '255,90,66' : '255,244,214'},${.95 * k * out})`; cx.lineWidth = 2.6; cx.stroke();
    for (const d of big ? [.1, .28, .46] : [.14]) { const p = (s - d) / .85; if (p > 0 && p < 1) { hexPath(cx, q.x, q.y, HR * (1 + 2.1 * (1 - Math.pow(1 - p, 3)))); cx.strokeStyle = `rgba(${q.lost ? '255,80,60' : c},${(1 - p) * (1 - p) * k})`; cx.lineWidth = 5 * (1 - p) + 1; cx.stroke(); } }
    if (!q.mine) return; const h = 150 * Math.min(1, s / .24), g = cx.createLinearGradient(0, q.y + 10, 0, q.y - h); g.addColorStop(0, `rgba(255,243,208,${.78 * out})`); g.addColorStop(.28, `rgba(${c},${.44 * out})`); g.addColorStop(1, `rgba(${c},0)`); cx.fillStyle = g; cx.fillRect(q.x - HR * .5, q.y - h, HR, h + 10);
    const v = Math.min(1, Math.max(0, (s - .16) / .42)); if (v <= 0) return; const bn = v < .55 ? (v / .55) * (v / .55) : 1 - .10 * Math.sin((v - .55) / .45 * Math.PI), al = s > 1.9 ? Math.max(0, (2.4 - s) / .5) : 1, z = Math.min(1.5, Math.max(.95, 1.1 / cam.z)), w = Math.sin(s * 9) * 2.6, im = emb(q.f);
    cx.save(); cx.globalAlpha = al; cx.translate(q.x - 8 * z, q.y + 6 - (1 - bn) * 130); cx.scale(z, z); cx.strokeStyle = '#ffe7a8'; cx.lineWidth = 2.8; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(0, 6); cx.lineTo(0, -56); cx.stroke();
    cx.beginPath(); cx.moveTo(1, -55); cx.quadraticCurveTo(18, -60 + w, 38, -53 + w); cx.lineTo(33, -41 + w); cx.lineTo(38, -28 + w); cx.quadraticCurveTo(18, -35 + w, 1, -28); cx.closePath(); cx.fillStyle = ZL.FACTIONS[q.f].color; cx.fill(); cx.strokeStyle = '#ffe9b4'; cx.lineWidth = 1.5; cx.stroke(); if (im.ok) cx.drawImage(im, 6, -53 + w * .6, 20, 20); cx.restore();
  }
  function mapChanged(w) { if (w !== 'live') { sight(); handover(); front(); rr = me() ? R.raidReach(me(), N.map) : new Set(); stale = true; mini.dirty = true; if (ZL.page === 'map') hud(); } else scouts(); if (ZL.page === 'map') marchList(); kick(); }

  /* ---------- 小地圖：看全局、點一下就飛過去 ---------- */
  const mini = (() => {
    const box = $('#mini'), c = box.querySelector('canvas'), g = c.getContext('2d'), base = document.createElement('canvas'), b = base.getContext('2d'), w = 142, h = Math.round(w * MH / MW), M = { dirty: true }; let last = '';
    M.size = () => { const q = Math.max(1, k); c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = base.width = Math.round(w * q); c.height = base.height = Math.round(h * q); M.dirty = true; };
    const paint = () => {
      const s = base.width / MW; b.setTransform(1, 0, 0, 1, 0, 0); b.drawImage(over, 0, 0, base.width, base.height); b.fillStyle = 'rgba(6,8,14,.34)'; b.fillRect(0, 0, base.width, base.height); b.setTransform(s, 0, 0, s, 0, 0);
      const P = {}; for (const kk in N.map.t || {}) { const t = byKey[kk], o = N.map.t[kk]; if (t && sees(kk)) hexAdd(P[o.f] || (P[o.f] = new Path2D()), t.x, t.y, HR + 3); } for (const f in P) { b.fillStyle = `rgba(${ZL.FACTIONS[f].rgb},.78)`; b.fill(P[f]); }
      { const f = fogImg([16, 20, 32]); if (f) { b.globalAlpha = .74; b.imageSmoothingEnabled = true; b.drawImage(f, 0, 13 - RH * .0, MW, RH * ROWS); b.globalAlpha = 1; } }
      for (const x of ZL.CITIES) { const t = byKey[key(x.c, x.r)]; b.fillStyle = x.lv === 3 ? '#ffe08a' : 'rgba(255,246,220,.9)'; const q = x.lv === 3 ? 58 : x.lv === 2 ? 36 : 24; b.fillRect(t.x - q / 2, t.y - q / 2, q, q); }
      const v = me(); if (v && v.home) { const t = byKey[key(...v.home)]; if (t) { b.fillStyle = '#0b0d14'; b.beginPath(); b.arc(t.x, t.y, 66, 0, 7); b.fill(); b.fillStyle = '#ffd873'; b.beginPath(); b.arc(t.x, t.y, 46, 0, 7); b.fill(); } }
    };
    M.draw = () => {
      if (!ready || !c.width || $('#zoom').style.display === 'none') return; const hot = Object.values(N.live.m || {}).filter(m => m.v === N.uid && m.ph === 'go').length, sig2 = [cam.x | 0, cam.y | 0, cam.z.toFixed(3), hot].join(); if (!M.dirty && sig2 === last) return; last = sig2; if (M.dirty) { M.dirty = false; paint(); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); const s = c.width / MW; g.setTransform(s, 0, 0, s, 0, 0); const vw = W / cam.z, vh = H / cam.z; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 60; g.strokeRect(cam.x - vw / 2, cam.y - vh / 2, vw, vh); g.strokeStyle = '#fff3cf'; g.lineWidth = 28; g.strokeRect(cam.x - vw / 2, cam.y - vh / 2, vw, vh);
    };
    let on = false; const go = e => { const r = c.getBoundingClientRect(); cam.x = (e.clientX - r.left) / r.width * MW; cam.y = (e.clientY - r.top) / r.height * MH; clampCam(); kick(); };
    c.addEventListener('pointerdown', e => { e.stopPropagation(); on = true; try { c.setPointerCapture(e.pointerId); } catch (x) {} popClose(); go(e); }); c.addEventListener('pointermove', e => { if (on) go(e); }); const end = () => { on = false; }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    const show = x => { box.classList.toggle('off', !x); try { localStorage.setItem('zl-mini', x ? '1' : '0'); } catch (e) {} if (x) { M.dirty = true; kick(); } }; let vis = true; try { vis = localStorage.getItem('zl-mini') !== '0'; } catch (e) {} box.classList.toggle('off', !vis); $('#zMini').onclick = () => { SFX.tap(); show(true); }; $('#zFold').onclick = e => { e.stopPropagation(); SFX.tap(); show(false); };
    return M;
  })();

  /* ---------- 攝影機 ---------- */
  const cam = { x: 0, y: 0, z: 1 };
  let W = 952, H = 440, k = 1, minZ = 0.6;
  function clampCam() {
    cam.z = Math.max(minZ, Math.min(2.1, cam.z)); const hw = W / 2 / cam.z, hh = H / 2 / cam.z;
    cam.x = Math.max(hw, Math.min(MW - hw, cam.x)); cam.y = Math.max(hh - 92 / cam.z, Math.min(MH - hh, cam.y));
  }
  ZL.onResize(v => { W = v.VW; H = v.VH; k = v.k; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = Math.round(W * k); cv.height = Math.round(H * k); minZ = Math.max(W / MW, H / MH); clampCam(); mini.size(); redo(); });
  /** 看向某一格（右邊有面板時往左偏一點） */
  function lookAt(c, r, z) { if (z) cam.z = Math.max(minZ, z); const [x, y] = center(c, r); cam.x = x - (ZL.V.sl + 62 - 120) / 2 / cam.z; cam.y = y - 20 / cam.z; clampCam(); kick(); }
  const toWorld = (sx, sy) => [cam.x + (sx - W / 2) / cam.z, cam.y + (sy - H / 2) / cam.z];
  function pick(wx, wy) {
    let best = null, bd = 1e9; near(wx - HW, wy - HR, wx + HW, wy + HR * 3, t => { const d = (t.x - wx) ** 2 + (t.y - wy) ** 2; if (d < bd) { bd = d; best = t; } });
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
    if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (pts.size < 2 && pinch) { pinch = null; settle(); }
    if (pts.size === 0) { if (moved < 9 && downAt) { const w = toWorld(...downAt), kf = keepAt(...w); if (kf) { select(null); SFX.tap(); if (kf === (me() || {}).fac) ZL.Keep.open(); else ZL.Keep.peek(kf); } else select(pick(...w)); } else if (Math.hypot(...vel) > 2) glide = 1; } kick();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(pos(e), Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  /** 放大縮小停下來之後，用新的大小重畫一次疊層，字才會清楚 */
  function settle() { clearTimeout(setT); setT = setTimeout(() => { if (L && Math.abs(cam.z / L.z - 1) > 0.01) redo(); }, 130); }
  function zoomAt(p, f) { const before = toWorld(...p); cam.z *= f; clampCam(); const after = toWorld(...p); cam.x += before[0] - after[0]; cam.y += before[1] - after[1]; clampCam(); settle(); kick(); }
  $('#legend').addEventListener('click', e => { const b = e.target.closest('[data-rank]'); if (b) { SFX.tap(); popClose(); ZL.Rank.open(['pact', 'pol', 'keep'].includes(b.dataset.rank) ? b.dataset.rank : undefined); } });
  $('#zIn').onclick = () => { SFX.tap(); zoomAt([W / 2, H / 2], 1.3); }; $('#zOut').onclick = () => { SFX.tap(); zoomAt([W / 2, H / 2], 1 / 1.3); }; $('#zHome').onclick = () => { SFX.tap(); lookAt(...me().home, 1.15); };

  /* ---------- 左上角：天氣、天下形勢 ---------- */
  /** 今天的大勢 */
  const TDY = t => R.TREND[R.trend(t)], trHTML = now => { const a = TDY(now), b = TDY(now + 864e5); return a ? `<div class="trb"><img src="assets/${a.i}.webp" alt=""><b>今天是${a.n}</b><span>${a.d}</span></div><p class="trn">明天是${b.n}，${b.d}</p>` : ''; };
  function hud() {
    const v = me(), now = ZL.now(), w = R.wxAt(now); if (!v) return;
    ZL.setHTML($('#wx'), `${ZL.SVG[w.id]}<b>${R.WX[w.id].n}</b>${w.night ? ZL.SVG.moon : ''}${TDY(now) ? `<em class="trd">${TDY(now).n}</em>` : ''}`);
    const n = { wei: 0, shu: 0, wu: 0 }, pt = { wei: 0, shu: 0, wu: 0 }, by = {}, M = N.map.t || {}; for (const k in M) { const o = M[k], q = o.h ? null : byKey[k], x = by[o.o] = by[o.o] || { a: o.a, f: o.f, s: 0, me: o.o === N.uid }; n[o.f]++; if (q) { pt[o.f] += R.tilePts(q); x.s += R.tileMe(q); } }      // 分數跟季末結算同一套：主城不算分
    const al = R.pactNow(N.meta, now), ask = (N.meta || {}).ask, tr = R.titleOf(N.meta, N.uid); $('#lgTog').classList.toggle('dot', !!(ask && ask.e > now && ask.to === v.fac && tr && tr <= R.PACT.who) || ZL.Policy.need()); $('#lgTog').classList.toggle('ally', !!al && (al.a === v.fac || al.b === v.fac));
    if ($('#wxbox').classList.contains('on')) ZL.setHTML($('#wxbox'), `${trHTML(now)}<h4>天氣預報（再 ${fmtT((w.to - now) / 1000)} 換）</h4>${[w].concat(R.wxNext(now, 4)).map((x, i) => { const h = t => String(new Date(t + 8 * 3600e3).getUTCHours()).padStart(2, '0'); return `<div class="w${i ? '' : ' now'}">${ZL.SVG[x.id]}<b>${i ? h(x.from) + ':00' : '現在'}<br><span class="dim" style="font-weight:400;font-size:12.5px">${R.WX[x.id].n}${x.night ? '·夜' : ''}</span></b><small>${R.WX[x.id].d}</small></div>`; }).join('')}<div class="w"><span>${ZL.SVG.moon}</span><b>夜晚</b><small>19:00～07:00。攻方前 3 回合傷害 +5%，甘寧和「夜劫敵營」更強</small></div>`);
    if ($('#legend').classList.contains('on')) {
      const s = N.season(), left = Math.max(0, Math.ceil((s.end - now) / 864e5)), top = Object.values(by).sort((a, b2) => b2.s - a.s), tot = Object.values(n).reduce((a, x) => a + x, 0);
      ZL.setHTML($('#legend'), `<div class="sea"><b>${s.name || '第一季'}</b>剩 ${left} 天<button class="btn gold sm" data-rank="1">群英榜</button></div>${['wei', 'shu', 'wu'].map(f => `<div class="r"><img class="emb" src="assets/ui/emb-${f}.webp" alt="">${ZL.FACTIONS[f].full}<small>${n[f]} 格</small><b>${fmt(pt[f])} 分</b></div>`).join('')}${R.rdOn && R.rdOn(N.meta) ? (rd => `<table class="rdt"><tr><td>四條路的總分</td>${['wei', 'shu', 'wu'].map(f => `<th style="color:${ZL.FACTIONS[f].color}">${rd.tot[f]}</th>`).join('')}</tr>${Object.entries(R.RD).map(([k, x]) => `<tr><td>${x[0]}<small>${x[2]}</small></td>${['wei', 'shu', 'wu'].map(f => `<td>${rd.l[0] ? `+${rd.l[0].k[k].p[f]}` : '—'}</td>`).join('')}</tr>`).join('')}</table><p class="lgt">這一季比四條路。每個星期天半夜 12 點，三國照名次拿分，一季加起來最高的贏。上面是上星期拿到的分</p>`)((N.meta || {}).rd || { tot: { wei: 0, shu: 0, wu: 0 }, l: [] }) : ''}<p class="lgt">${R.rdOn && R.rdOn(N.meta) ? '霸業照總分排名。' : '季末總分最高的國家贏。'}一塊地 10 分，縣城算 ${R.CITY_N[1]} 塊地、郡城 ${R.CITY_N[2]} 塊、洛陽 ${R.CITY_N[3]} 塊</p><div class="r dim"><i style="background:#6b6559"></i>無主<b>${LAND - tot} 格</b></div>${ZL.Keep.row()}${ZL.Policy.row()}${ZL.Rank.pactRow()}<h4 style="margin-top:8px">個人功業</h4>${top.map((x, i) => [x, i]).filter(([x, i]) => i < 8 || x.me).map(([x, i]) => `<div class="r${x.me ? ' me' : ''}"><em>${i + 1}</em><i style="background:${ZL.FACTIONS[x.f].color}"></i>${ZL.esc(x.a)}<b>${fmt(x.s)}</b></div>`).join('')}`);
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
    if (o && o.f === v.fac) return '同國盟友的土地'; if (o && R.allied(N.map, o.f, v.fac)) return `和${R.FAC_NAME[o.f]}結盟中，不能動手`;
    if (o) { const no = R.whyNot(v, N.map, t.k, ZL.now(), N.season()); if (no) return no; if (o.h) return ''; }
    if (ZL.Siege.at(t.k)) return '';          // 有人在集結，不用挨著也能加入
    if (!fr.has(t.k)) return '只能打和你（或相連的盟友）領地相鄰的格子';
    if (t.city) { const lv = t.city.lv; return R.siegeOpen(ZL.now(), N.season(), lv) || R.siegeOpen(ZL.now() + 20 * 60e3, N.season(), lv) ? '' : `${t.city.name}的攻城時段：${R.SIEGE[lv].t}`; }
    if (R.landN(v) >= R.landMax(v)) return R.fullWhy(v, o, o ? R.landOn(N.map, o.o) : 0, ZL.now());      // 滿了只能打別國的地來換
    return '';
  }
  /* 別人地上的屯田兵，強弱看那個人的城牆（每 2 級多 1 級）。城牆等級跟著群英榜一起公開，二十分鐘才讀一次；讀到了再重畫 */
  const WALL = 20 * 60e3; let walls = {}, wallT = 0;
  const wallOf = u => {
    if (!u) return 0; if (u === N.uid) return (me() || { bld: {} }).bld.wall || 0; const now = ZL.now();
    if (now - wallT > WALL) { wallT = now; N.rank().then(d => { walls = Object.fromEntries((d.l || []).map(x => [x.u, x])); col = null; stale = true; if (dlgT) renderDlg(); else if (sel) select(sel, true); kick(); }).catch(() => { wallT = ZL.now() - WALL + 60e3; }); }
    return R.wallOf(walls[u], now);
  }, wallUp = o => (o ? Math.floor(wallOf(o.o) / 2) : 0);
  /** 這一格的守軍（扣掉還沒養好的傷）。at＝什麼時候到，推演用 */
  const guardOf = (t, at) => { const o = own(t.k); return R.guardNow(R.guard(t, !!o, o ? wallOf(o.o) : 0), N.live, t.k, at || ZL.now()); };
  const TER = { 平原: 'plain', 農田: 'farm', 森林: 'forest', 丘陵: 'hill', 山地: 'mount', 河岸: 'river' };
  function select(t, quiet) {
    sel = t; if (!quiet) closeDlg(); kick(); const el = $('#tile');
    if (!t) { el.classList.remove('on'); $('#quest').style.display = ''; $('#zoom').style.display = ''; return; }
    if (!quiet) SFX.tap();
    if (!sees(t.k)) {
      ZL.setHTML(el, `<div class="art fogart"></div><button class="x" aria-label="關閉">×</button><div class="in"><h3>${t.city ? t.city.name : '雲霧深處'}<small>${t.city ? (t.city.gate ? '關隘' : ['', '縣城', '郡城', '天下之中'][t.city.lv]) + ' Lv' + t.lv : `(${t.c}, ${t.r})`}</small></h3><div class="fxs" style="margin:7px 0 8px"><span>還看不到</span></div><p class="hint2" style="font-size:13.5px;line-height:1.65"><b style="color:#f3e6c6">${t.city ? '不知道現在是誰的旗子插在城上。' : '不知道雲後面有什麼。'}</b><br>國家的領地推進到 ${SEE.land} 格內，或有部隊走近，雲就會散開。升級密探所可以看得更遠</p></div>`);
      el.classList.add('on'); $('#quest').style.display = 'none'; $('#zoom').style.display = 'none'; return;
    }
    if (t.no) {
      const D = { 峻嶺: ['mount', '高山擋路，大軍翻不過去', '繞路，或從附近的隘口、關隘穿過去。守住隘口，就能擋住一整個方向的敵人'], 大河: ['river', '水流太急，過不去', '河上有渡口的地方才能過河。搶下渡口，對岸就進不來'], 湖泊: ['river', '湖水太深，過不去', '沿著湖岸繞過去'], 海: ['river', '汪洋大海', '這一季還沒有戰船，先在陸地上分個高下'] }[t.terr] || ['mount', '過不去', ''];
      ZL.setHTML(el, `<div class="art" style="background-image:url(assets/ui/ter-${D[0]}.webp)"></div><button class="x" aria-label="關閉">×</button><div class="in"><h3>${t.terr}<small>(${t.c}, ${t.r})</small></h3><div class="fxs" style="margin:7px 0 8px"><span style="color:var(--bad)">部隊過不去</span></div><p class="hint2" style="font-size:13.5px;line-height:1.65"><b style="color:#f3e6c6">${D[1]}。</b><br>${D[2]}</p></div>`);
      el.classList.add('on'); $('#quest').style.display = 'none'; $('#zoom').style.display = 'none'; return;
    }
    const v = me(), o = own(t.k), f = o ? ZL.FACTIONS[o.f] : null, dist = v ? R.way(v.home, [t.c, t.r]) : 0, tp = R.tileProd(t), mine = o && o.o === N.uid, land = mine && !o.h, gi = land ? myGar(t.k) : -1, sc = scoutGar(t.k), w = land ? '' : why(t);
    let mid = '';
    if (land) {
      if (gi < 0) mid = '<div class="gd"><div class="h">屯田兵看守<small>可以派一隊駐守或埋伏</small></div></div>';
      else { const s = v.squads[gi], go = s.arr > ZL.now(); mid = `<div class="gd"><div class="h"><img class="rimg" src="assets/ui/${s.amb ? 'ic-amb' : 'ic-gar'}.webp" alt="">第${NUM[gi]}隊${s.amb ? '埋伏中' : '駐守中'}<small>${R.GEN[s.g[0]].n}${go ? ` · ${fmtT((s.arr - ZL.now()) / 1000)} 後就位` : ''}</small></div></div>`; }
    } else if (o && o.h && !mine && !R.pal(N.map, o.f, v.fac)) {
      const out = Object.values(N.live.m || {}).filter(m => m.u === o.o && m.ph === 'go').length, F = (v.foes || {})[o.o];
      mid = `${sc && sc.gar ? scoutHTML(sc) : ''}<div class="gd"><div class="h">守備<small>${out ? `<b class="good">看到 ${out} 隊正在外面</b>` : '不知道誰在守'}</small></div>${sc && sc.loot ? `<div class="fxs" style="margin-top:5px">${R.RES.map(r => `<span>${ZL.ri(r, 'sm')}${short(sc.loot[r])}</span>`).join('')}</div>` : ''}<p>打贏搬走倉庫多出來的 ${R.RAID_TAKE * 100}%（不會佔領主城）。守城的是他留在家裡最強的那一隊，沒人在家就只剩城防軍</p>${F && R.grudge(v, o.o, ZL.now()) ? '<p class="good">你跟他有仇：士氣 +10，戰功 ×1.5</p>' : ''}</div>`;
    } else if (!mine && !(o && R.pal(N.map, o.f, v.fac)) && !(o && o.h)) {
      if (o && o.gd && !(sc && sc.gar)) mid = '<div class="gd"><div class="h"><img class="rimg" src="assets/ui/ic-gar.webp" alt="">有部隊駐守</div><p>不知道是誰守在這裡，先偵查再決定</p></div>';
      else if (sc && sc.gar) mid = scoutHTML(sc);
      else { const g = guardOf(t), wu = wallUp(o); mid = `<div class="gd"><div class="h">${g.name}${g.hurt ? `<small class="good">已受傷 ${Math.round(g.hurt * 100)}%，${fmtT((g.rest - ZL.now()) / 1000)} 後補滿</small>` : `<small>${g.form ? R.FORMS[g.form].n : ''}${wu ? `<u class="wup">城牆 +${wu} 級</u>` : ''}</small>`}${g.form ? ZL.formI(g.form) : ''}</div><div class="us">${g.units.map((u, i) => ZL.unitChip(u, i)).join('')}</div><p>${g.tip}</p></div>`; }
    }
    if (t.city) mid = ZL.Siege.cityHTML(t) + (o && R.pal(N.map, o.f, v.fac) ? '' : mid);
    const L = o && R.lordOf(o.o); if (L && !mine) mid = lordHTML(L, o) + mid; const RAL = ZL.Siege.at(t.k);
    const btn = land ? (gi >= 0 ? ['撤回部隊', 'ghost'] : ['派兵駐守', 'gold']) : [RAL ? '加入集結' : o && o.h ? '劫掠' : t.city ? '攻城' : '出征', o && o.h ? 'red' : 'gold'], spy = o && !mine && !R.pal(N.map, o.f, v.fac), plot = spy && R.plotN(v) > 0;
    ZL.setHTML(el, `<div class="art${t.city || (o && o.h) ? ' spr' : ''}" style="background-image:url(assets/ui/${t.city ? (t.city.gate ? 'city-gate' : 'city-' + t.city.lv) : o && o.h ? 'camp' : 'ter-' + TER[t.terr]}.webp)"></div><button class="x" aria-label="關閉">×</button>
      <div class="in"><h3>${o && o.h ? ZL.esc(o.a) + ' 的主城' : tName(t)}<small>${t.city ? (t.city.gate ? '關隘' : ['', '縣城', '郡城', '天下之中'][t.city.lv]) + ' Lv' + t.lv : `(${t.c}, ${t.r})`}</small></h3>
      <div class="fxs" style="margin:7px 0 6px"><span style="color:${f ? f.color : 'var(--dim)'}">${o ? (mine ? (o.h ? '你的主城' : '你的領地') : `${f.full} · ${ZL.esc(o.a)}`) : '無主之地'}</span>${t.city ? `<span class="cn1">算 ${R.CITY_N[t.city.lv]} 塊地</span>` : ''}${o && o.h ? '' : `<span>${tp.all ? `${R.RES.map(r => ZL.ri(r, 'sm')).join('')}各 +${short(tp.n * N.speed())}/時` : `${ZL.ri(tp.res, 'sm')}+${short(tp.n * N.speed())}/時`}</span>`}${R.nx('gong') && !(o && o.h) ? Object.entries(R.gpTile(t.k)).map(([k, n]) => `<span><img src="assets/gong/${k}.webp" alt="" style="width:17px;height:17px;vertical-align:-3px"> ${R.GP.n[k]} ${n}／天</span>`).join('') : ''}${R.nx('trade') && !(o && o.h) && R.sptOf(t.k) ? `<span><img src="assets/good/${R.sptOf(t.k)}.webp" alt="" style="width:17px;height:17px;vertical-align:-3px"> 特產地，${R.GOOD[R.sptOf(t.k)].n} ${R.EC.spt}／天</span>` : ''}<span>${dist} 格</span></div>
      ${t.poi && !(o && o.h) ? `<div class="poi"><b>${R.POI_D[t.poi].n}</b>${R.POI_D[t.poi].d}${v && v.poi && v.poi[t.k] && t.poi !== 't' ? '<em>（你領過了）</em>' : ''}</div>` : t.pier ? '<div class="poi"><b>渡口</b>大軍過河只能走這裡。守住它，對岸就進不來</div>' : t.city && t.city.gate ? '<div class="poi"><b>關隘</b>兩邊都是高山，要過去就得先拿下它</div>' : ''}${(o && o.h) || t.poi || t.pier || (t.city && t.city.gate) ? '' : `<p class="hint2" style="margin-bottom:6px">${R.TERR[t.city ? '城池' : t.terr]}</p>`}${mid}</div>${w && !mine ? `<p class="why bt2">${w}</p>` : ''}
      ${mine && o.h ? '' : `<div class="row" style="${plot ? 'grid-template-columns:1.15fr .8fr 1fr' : spy ? '' : 'grid-template-columns:1fr'}"><button class="btn ${btn[1]}" data-a="go" ${w ? 'disabled' : ''}>${btn[0]}</button>${plot ? '<button class="btn ghost" data-a="plot">用計</button>' : ''}${spy ? `<button class="btn ghost" data-a="spy">偵查${plot ? '' : ` ${ZL.ri('糧', 'sm')}${R.SCOUT_GRAIN}`}</button>` : ''}</div>`}`);
    el.classList.add('on'); $('#quest').style.display = 'none'; $('#zoom').style.display = 'none';
  }
  /** 諸侯的個性和弱點 */
  const lordHTML = (L, o) => { const T = R.LORD_TY[L.ty], ally = R.pal(N.map, o.f, (me() || {}).fac); return `<div class="lord${ZL.art('lord', L.id) ? '' : ' np'}">${ZL.art('lord', L.id) ? `<img class="lp" src="assets/lord/${L.id}.webp" alt="${L.n}">` : ZL.lordI(o.o, 'big')}<div><b>${L.n}<span class="ty ${L.ty}">${T.n}</span></b><p>${T.d}${ally ? '' : `<br><span class="au">弱點</span>　${T.weak}`}</p></div></div>`; };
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
    if (b.dataset.a === 'dec') { b.disabled = true; N.call('decree', { to: [t.c, t.r] }).then(r => { SFX.gong(); setTimeout(() => SFX.drum(), 220); setTimeout(() => SFX.drum(), 420); FX.shake = 10; const [x, y] = ZL.mid(); FX.spark(x, y, 110, '255,190,110', [5, 18]); ZL.toast(`國家號令：全軍攻打${r.n}！同國的人都收到通知了`); ZL.apply(); marchList(); select(t, true); }).catch(er => { ZL.toast(er.message); select(t, true); }); return; }
    if (b.dataset.a === 'plot') { SFX.tap(); ZL.Plot.target(t, o && o.h ? `${o.a}的主城` : ' ' + tName(t) + ' '); return; }
    if (!me().bld.spy) { ZL.toast('要先在主城蓋「密探所」，才能偵查其他主公'); return; }
    b.disabled = true; b.textContent = '密探出發…';
    try { const r = await N.call('scout', { to: [t.c, t.r] }); SFX.chime(2); scouted[t.k] = { gar: r.gar, home: r.home, loot: r.loot, starve: r.starve, t: ZL.now() }; if (o) walls[o.o] = Object.assign({}, walls[o.o], { l: r.wall || 0, e: 0 }); ZL.apply(); select(t, true); ZL.toast(r.home ? `${r.alias}：主城府 Lv${r.palace}、城牆 Lv${r.wall}，${r.out ? r.out + ' 隊在外面' : '部隊都在家'}` : r.gar ? `${r.alias}：領地 ${r.land} 格，最強部隊戰力 ${fmt(r.best)}` : `這裡沒看到駐軍。${r.alias} 最強部隊戰力 ${fmt(r.best)}${r.starve ? '，正在斷糧！' : ''}`); }
    catch (er) { ZL.toast(er.message || '偵查失敗'); select(t, true); }
  });

  /* ---------- 出征／駐守視窗 ---------- */
  let dlgT = null, dlgSq = -1, dlgMode = 'atk', dlgAmb = false, simK = '', simV = null;
  const D = { ra: null, mk: false, min: 5, b: 0 };      // 集結：ra＝要加入哪一個、mk＝要自己發起、min＝幾分鐘後抵達；b＝1 吹牛，多報一倍的兵
  function closeDlg() { $('#mdlg').classList.remove('on'); dlgT = null; $('#mdlg')._h = ''; }
  function openDlg(t, mode) {
    dlgT = t; dlgMode = mode || 'atk'; const v = me(), RAL = dlgMode === 'atk' ? ZL.Siege.at(t.k) : null; D.ra = RAL ? RAL.id : null; D.mk = false; D.b = 0; if (dlgMode === 'gar' && dlgAmb && v.squads.some(s => s.st === 'gar' && s.amb)) dlgAmb = false;
    const okS = v.squads.map((s, i) => i < R.squadSlots(v) && s.st === 'home' && s.g[0] && s.tr[0] > 0 && R.costOf(s.g) <= R.costMax(v)); if (!okS[dlgSq]) dlgSq = okS.indexOf(true);
    $('#tile').classList.remove('on'); renderDlg(); $('#mdlg').classList.add('on'); SFX.whoosh(0.3); kick();
  }
  const sqRows = v => v.squads.slice(0, R.squadSlots(v)).map((s, i) => {
    const lead = s.g[0], tr = s.tr.reduce((a, x) => a + x, 0), locked = i >= R.squadSlots(v);
    const st = locked ? `校場 Lv${i + 1} 開放` : !lead ? '還沒編成' : s.st === 'gar' ? (s.amb ? '埋伏中' : '駐守中') : s.st !== 'home' ? '出征中' : s.tr[0] <= 0 ? '主將沒有兵' : R.costOf(s.g) > R.costMax(v) ? '統御超過上限' : '';
    return `<button class="sq${i === dlgSq ? ' on' : ''}" data-i="${i}" ${st ? 'disabled' : ''}>${lead ? `<img src="${ZL.av(lead)}" alt="">` : '<span class="em">＋</span>'}<b>第${NUM[i]}隊${lead ? ' ' + R.GEN[lead].n : ''}</b><span>${st || `${short(tr)} 兵 · ${s.fm ? R.FORMS[s.fm].n : '無陣形'}`}</span></button>`;
  }).join('');
  const OC = { 壓制: '#8ef0b8', 優勢: '#c5f08e', 勢均力敵: '#f0d98e', 劣勢: '#f0a98e', 以卵擊石: '#ff7b6b', 未知: '#b9b0d8' };
  /** 勝算：有軍機處就推演，沒有就用戰力粗估 */
  function oddsOf(v, t, A, foe, x, at) {
    if (!foe) return { t: '未知' };
    const n = R.simN(v), word = R.odds(R.power(A, v.starve), R.power(foe.units)); if (!n || !foe.exact) return { t: word };
    const o = R.fightOpt(v, t, Object.assign({ form: [v.squads[dlgSq].fm || null, foe.form || null], dist: R.way(v.home, [t.c, t.r]), dl: ZL.SET.duel }, x), N.live, N.meta, at);      // 跟伺服器結算用同一條，士氣、地形、天氣都一樣
    const sk = JSON.stringify([t.k, A.map(u => [u.id, u.troops, Math.round(u.atk + u.int + u.def + u.spd), u.tac]), foe.units.map(u => u.troops), o, n]); if (sk !== simK) { simK = sk; simV = R.simulate(A, foe.units, o, n, 777); } return { t: word, s: simV };
  }
  function renderDlg() {
    const t = dlgT, v = me(); if (!t || !v) return; const gar = dlgMode === 'gar';
    let plan = '<p class="none">沒有可以派出的部隊。到「部隊」編成武將、補滿兵力再來。</p>', can = false, foot = '';
    if (dlgSq >= 0) {
      const A = R.squadUnits(v, dlgSq), pl = R.marchPlan(v, dlgSq, [t.c, t.r], ZL.now()), lack = v.res.糧 < pl.grain, s = v.squads[dlgSq];
      if (gar) {
        const has = v.squads.some(q => q.st === 'gar' && q.amb); can = !lack && !(dlgAmb && has);
        plan = `<div class="gmode"><button data-m="gar" class="${dlgAmb ? '' : 'on'}"><img src="assets/ui/ic-gar.webp" alt=""><b>駐守</b><span>明著守，嚇阻敵人</span></button><button data-m="amb" class="amb ${dlgAmb ? 'on' : ''}"><img src="assets/ui/ic-amb.webp" alt=""><b>埋伏</b><span>${has ? '已有一隊埋伏' : '敵人偵查不到'}</span></button></div>
          <p class="hint2">${dlgAmb ? `敵人一踏進來就中伏：第一回合你的人全部先動、傷害 +15%，敵軍士氣 -20。打贏還會追殺 ${R.AMB_CHASE * 100}% 兵力、搶走 ${R.AMB_STEAL * 100}% 資源。` : '敵人來打這一格，要先打贏你的部隊。偵查看得到這裡有駐守。'}</p>
          <dl class="kv" style="margin-top:8px"><dt>就位時間</dt><dd>${fmtT(pl.sec / N.speed())}</dd><dt>每小時軍糧</dt><dd>-${fmt(pl.troops * R.UPKEEP * N.speed() * (dlgAmb ? R.AMB_UPKEEP : 1))}${dlgAmb ? '（×2）' : ''}</dd><dt>陣形</dt><dd>${s.fm ? R.FORMS[s.fm].n : '無'}</dd></dl>${dlgAmb && has ? '<p class="warn">同時只能有一隊埋伏</p>' : ''}`;
      } else {
        const RAL = D.ra && R.rallyOf(N.live, D.ra); if (D.ra && !(RAL && RAL.t > ZL.now())) D.ra = null;
        const o = own(t.k), raid = !!(o && o.h), at = D.ra ? RAL.t : ZL.now() + Math.max(goSec(t, pl), D.mk ? D.min * R.rallyUnit(N.season()) / 1000 : 0) * 1000, fd = R.field(t, at);      // at：抵達的時候。天氣、日夜、守軍養好了沒，都看那時候
        const sc = scoutGar(t.k), g = o && (o.gd || raid) ? (sc && sc.gar && sc.gar.units ? { units: sc.gar.units.map(u => u.st ? { id: u.id, name: u.n, tp: u.tp, troops: u.tr, max: u.tr, atk: u.st[0], int: u.st[1], def: u.st[2], spd: u.st[3], dmg: u.dmg, lv: u.lv, slot: u.slot, tac: u.tac.map(x => ({ id: x[0], lv: x[1] })) } : R.mkUnit(u.id, { lv: u.lv, troops: u.tr }, u.slot)), form: sc.gar.form, name: sc.gar.name || (raid ? '守城部隊' : '駐軍'), exact: sc.gar.deep } : null) : Object.assign(guardOf(t, at), { exact: true });
        if (g && !(o && (o.gd || raid))) R.npFix(A, v);
        const od = oddsOf(v, t, A, g, { own: o, raid, ra: D.ra ? (RAL ? RAL.n + 1 : 1) : D.mk ? 1 : 0, rev: o && R.grudge(v, o.o, at), ds: o && (o.gd || raid) && !(sc && sc.gar && sc.gar.name) ? { starve: sc && sc.starve, mo: R.po({ fac: o.f }, 'mo') } : null }, at), vs = g ? R.formVs(s.fm, g.form) : 0, tr = g ? A.reduce((a, u) => a + (C2[u.tp] === g.units[0].tp ? 1 : C2[g.units[0].tp] === u.tp ? -1 : 0), 0) : 0; can = !lack; const sw = o && !raid && !t.city && !D.ra && !D.mk && R.landN(v) >= R.landMax(v) ? R.swapOut(v, t.k, N.map) : null, st = sw && R.tile(...R.unkey(sw));
        if (raid) fd.terr = '城池'; const ter = R.TERR[fd.terr], S = od.s, rev = o && R.grudge(v, o.o, at), np = o && (own(key(...v.home)) || {}).np > ZL.now();
        const late = D.ra && ZL.now() + pl.sec * 1000 / N.speed() > RAL.t; if (late) can = false; if (!D.ra && !D.mk && t.city && !R.siegeOpen(ZL.now(), N.season(), t.city.lv)) can = false;
        plan = `${ZL.Siege.modeHTML(t, D)}${late ? `<p class="warn">這一隊走過去要 ${fmtT(pl.sec / N.speed())}，趕不上這次集結。換近一點或快一點的隊伍</p>` : ''}${st ? `<div class="swp"><i style="background-image:url(assets/ui/ter-${TER[st.terr]}.webp)"></i><b>打贏會換掉 ${tName(st)}</b><small>地滿了，今天還能換 ${R.swapLeft(v, ZL.now())} 塊</small></div>` : ''}<div class="odd">${S ? `<div class="big" style="color:${S.win >= 0.7 ? '#8ef0b8' : S.win >= 0.45 ? '#f0d98e' : '#ff9a80'}">${Math.round(S.win * 100)}<small>%</small></div><div class="bar3"><i style="width:${S.win * 100}%;background:#58c98a"></i><i style="width:${S.draw * 100}%;background:#8d94a8"></i><i style="width:${S.lose * 100}%;background:#d8553f"></i></div><span>推演 ${S.n} 場 · 平均剩 ${Math.round(S.keep * 100)}% 兵${S.draw > 0.25 ? ' · 常常打不完' : ''}</span>` : `<div class="big" style="color:${OC[od.t]};font-size:23px">${od.t}</div><span>${g ? `我軍 ${fmt(R.power(A, v.starve))}　對方 ${fmt(R.power(g.units))}` : '不知道駐軍是誰'}</span><span>${g && !R.simN(v) ? '蓋「軍機處」可以推演勝率' : g && !g.exact ? '密探所 Lv3 可以推演勝率' : '先偵查再出兵'}</span>`}</div>
          <div class="fxs">${tr ? `<span class="${tr > 0 ? 'g' : 'b'}">${tr > 0 ? '兵種剋制' : '兵種被剋'}</span>` : ''}${!s.fm ? '<span class="b">沒有陣形</span>' : vs ? `<span class="${vs > 0 ? 'g' : 'b'}">${vs > 0 ? '陣形剋制' : '陣形被剋'}</span>` : ''}${/沒有/.test(ter) ? '' : `<span>${ter}</span>`}${fd.wx === 'sun' ? '' : `<span data-d="${R.WX[fd.wx].n}：${R.WX[fd.wx].d}">${ZL.SVG[fd.wx]}${R.WX[fd.wx].n}</span>`}${fd.night ? '<span class="g">夜襲 +5%</span>' : ''}${o ? (m => m ? `<span class="${m > 0 ? 'g' : 'b'}">${m < 0 ? '背盟' : R.pactNow(N.meta, ZL.now()) ? '聯軍' : '同仇敵愾'} 士氣 ${m > 0 ? '+' : ''}${m}</span>` : '')(R.pactMor(N.meta, v.fac, o.f, ZL.now())) : ''}${D.ra || D.mk ? `<span class="g">集結 不怕遠${RAL && RAL.n ? `，士氣 +${ZL.Siege.bonus(RAL.n + 1)}` : ''}</span>` : pl.dist > 4 ? `<span class="b">遠征士氣 ${R.marchMorale(pl.dist)}</span>` : ''}${v.starve ? '<span class="b">斷糧 傷害 -30%</span>' : ''}${rev ? '<span class="g">復仇 士氣 +10</span>' : ''}</div>${np ? '<p class="warn">主動攻打其他主公，你自己的新手保護會立刻結束</p>' : ''}${ZL.duelHTML(A, g && g.units)}
          ${o && !D.ra && !D.mk && !v.sh && !R.isAI(o.o) && R.miOn(N.meta, 'bluff') ? `<div class="brag"><span>跟他說你有多少人</span><button data-b="0" class="${D.b ? '' : 'on'}">照實說<b>${fmt(R.claim(pl.troops, 0))}</b></button><button data-b="1" class="${D.b ? 'on' : ''}">吹牛<b>${fmt(R.claim(pl.troops, 1))}</b></button></div>` : ''}${g ? `<div class="gd" style="margin-top:9px"><div class="h">${g.name}<small>${g.form ? R.FORMS[g.form].n : '沒有陣形'}${o && !o.gd && !raid && wallUp(o) ? `<u class="wup">城牆 +${wallUp(o)} 級</u>` : ''}</small>${g.form ? ZL.formI(g.form) : ''}</div><div class="us">${g.units.map((u, i) => ZL.unitChip(u, i)).join('')}</div></div>` : ''}${raid ? '<p class="hint2" style="margin-top:7px">對方會先收到敵襲預警，可能把部隊叫回家。先偵查，或趁他部隊在外面的時候打</p>' : o ? '<p class="hint2" style="margin-top:7px">對方會先收到敵襲預警。敵國的每一格都可能藏著埋伏</p>' : ''}`;
      }
      foot = `<span class="c">${ZL.ri('糧', 'sm')}<b class="${lack ? 'no' : ''}">${fmt(pl.grain)}</b>／${short(v.res.糧)}　${D.ra && !gar ? `<b>${R.hm(R.rallyOf(N.live, D.ra).t)}</b> 一起抵達` : D.mk && !gar ? `約 <b>${fmtT(Math.max(D.min * R.rallyUnit(N.season()) / 1000, goSec(t, pl, gar)))}</b> 後抵達` : `單程 <b>${fmtT(goSec(t, pl, gar))}</b>`}（${pl.dist} 格）${lack ? '<span class="bad">　糧草不夠</span>' : ''}</span>`;
    }
    ZL.setHTML($('#mdlg'), `<button class="x" aria-label="關閉">×</button><div class="hd"><h3>${gar ? (dlgAmb ? '設下埋伏' : '派兵駐守') : own(t.k) && own(t.k).h ? '劫掠' : t.city ? '攻城' : '出征'}　${own(t.k) && own(t.k).h ? ZL.esc(own(t.k).a) + ' 的主城' : tName(t)}<small>(${t.c}, ${t.r})</small></h3></div><div class="sqs">${sqRows(v)}<button class="lk2" data-a="army">調整部隊 ›</button></div><div class="plan">${plan}</div><div class="go">${foot}<button class="btn ${gar ? 'gold' : 'red'}" data-a="ok" ${can ? '' : 'disabled'}>${gar ? (dlgAmb ? '設下埋伏' : '派兵駐守') : D.ra ? '加入集結' : D.mk ? '發起集結' : own(t.k) && own(t.k).h ? '出兵劫掠' : '出征'}</button></div>`);
  }
  /** 打其他主公有最短行軍時間（對方要有時間反應） */
  const goSec = (t, pl, gar) => { const o = own(t.k), s = pl.sec / N.speed(); return gar || !o ? s : Math.max(s, R.warnMs(R.isAI(o.o), !!o.h, N.season()) / 1000); };
  const C2 = { cav: 'inf', inf: 'arc', arc: 'cav' };
  $('#mdlg').addEventListener('click', e => {
    if (e.target.closest('.x')) { SFX.tap(); closeDlg(); $('#quest').style.display = ''; $('#zoom').style.display = ''; sel = null; kick(); return; }
    const rm = e.target.closest('[data-rm]'), mn = e.target.closest('[data-min]'); if (rm) { const x = ZL.Siege.at(dlgT.k), m = rm.dataset.rm; D.ra = m === 'join' && x ? x.id : null; D.mk = m === 'new'; SFX.tap(); renderDlg(); return; } if (mn) { D.min = +mn.dataset.min; SFX.tap(); renderDlg(); return; }
    const sq = e.target.closest('.sq'), gm = e.target.closest('[data-m]'), a = e.target.closest('[data-a]'), tip = e.target.closest('[data-d]'); if (tip) { SFX.tap(); ZL.toast(tip.dataset.d); return; }
    const bg = e.target.closest('[data-b]'); if (bg) { D.b = +bg.dataset.b; SFX[D.b ? 'drum' : 'tap'](); renderDlg(); return; }
    if (sq && !sq.disabled) { dlgSq = +sq.dataset.i; SFX.tap(); renderDlg(); return; } if (gm) { dlgAmb = gm.dataset.m === 'amb'; SFX.tap(); renderDlg(); return; }
    if (!a || a.disabled) return; const t = dlgT, i = dlgSq;
    if (a.dataset.a === 'army') { SFX.tap(); ZL.Army.open(i); return; } if (a.dataset.a === 'duel') { ZL.SET.duel = !ZL.SET.duel; ZL.saveSet(); if (ZL.SET.duel) { SFX.drum(); SFX.clang(); } else SFX.tap(); renderDlg(); return; } const dl = ZL.SET.duel ? 1 : 0;
    if (dlgMode === 'gar') N.call('garrison', { i, to: [t.c, t.r], amb: dlgAmb }).then(r => { SFX.drum(); FX.shake = 4; ZL.toast(`第${NUM[i]}隊前往${dlgAmb ? '埋伏' : '駐守'}，${fmtT((r.arr - ZL.now()) / 1000)} 後就位`); closeDlg(); ZL.apply(); select(t, true); }).catch(er => ZL.toast(er.message || '派兵失敗'));
    else if (D.mk || D.ra) { const mk = D.mk; N.call(mk ? 'rally' : 'march', mk ? { i, to: [t.c, t.r], min: D.min, dl } : { i, ra: D.ra, dl }).then(r => { SFX.gong(); setTimeout(() => SFX.drum(), 200); FX.shake = 8; FX.spark(...ZL.mid(), 60, '255,214,140', [4, 15]); ZL.toast(mk ? `號令發出！${R.hm(r.t1)} 一起打到${tName(t)}，頻道已經通知大家` : `第${NUM[i]}隊加入集結，${R.hm(r.t1)} 和大家一起到`); closeDlg(); select(null); ZL.apply(); marchList(); }).catch(er => ZL.toast(er.message || '集結失敗')); }
    else N.call('march', { i, to: [t.c, t.r], dl, b: D.b }).then(r => { SFX.drum(); setTimeout(() => SFX.whoosh(0.6), 120); FX.shake = 6; ZL.toast(`第${NUM[i]}隊出發！${fmtT((r.t1 - ZL.now()) / 1000)} 後抵達`); closeDlg(); select(null); ZL.apply(); marchList(); }).catch(er => ZL.toast(er.message || '出征失敗'));
  });

  /* ---------- 行軍清單 ---------- */
  const sqn = m => { const i = R.sqOf(N.p, m); return R.isFake(N.p, m) ? '疑兵' : i >= 0 ? `第${NUM[i]}隊` : '部隊'; };
  function marchList() {
    const now = ZL.now(), ms = Object.values(N.live.m || {}).filter(m => m.u === N.uid && now < m.t2).sort((a, b2) => a.t0 - b2.t0);
    const inc = ZL.Alarm ? ZL.Alarm.list() : [];
    ZL.setHTML($('#marches'), ZL.Siege.cards() + inc.slice(0, 3).map(m => { const t = byKey[key(...m.to)]; return `<button class="mc foe" data-k="${key(...m.to)}">${(R.isAI(m.u) && ZL.lordI(m.u, 'big')) || `<img src="${ZL.av(m.lead)}" alt="">`}<div><div class="h"><b>敵襲 ${ZL.esc(m.a)}</b><span>${fmtT((m.t1 - now) / 1000)}</span></div><div class="s">${m.cl ? `號稱 ${fmt(m.cl)} 人${m.db ? '，你不信' : ''}` : `往${m.raid ? '你的主城' : ' ' + tName(t)}　${m.raid ? '叫部隊回家守' : '點一下派兵防守'}`}</div><span class="bar"><i style="width:${(Math.min(1, (now - m.t0) / (m.t1 - m.t0)) * 100).toFixed(0)}%"></i></span></div></button>`; }).join('') + ms.map(m => {
      const t = byKey[key(...m.to)], go = m.ph === 'go' && now < m.t1, p = go ? (now - m.t0) / (m.t1 - m.t0) : m.ph === 'go' ? 1 : (now - m.t1) / (m.t2 - m.t1), left = ((go ? m.t1 : m.t2) - now) / 1000;
      return `<button class="mc ${go ? 'go' : m.ph === 'go' ? 'fight' : m.win ? 'win' : 'lose'}" data-k="${key(...m.to)}"><img src="${ZL.av(m.lead)}" alt=""><div><div class="h"><b>${sqn(m)} ${R.GEN[m.lead].n}</b><span>${m.ph === 'go' && !go ? '' : fmtT(left)}</span></div><div class="s">${go && m.ra ? `集結 ${tName(t)}　${(R.rallyOf(N.live, m.ra) || { n: 1 }).n} 隊一起到` : go ? (m.raid ? `劫掠 ${ZL.esc((own(t.k) || {}).a || '敵軍')} 的主城` : '前往 ' + tName(t)) : m.ph === 'go' ? '交戰中…' : (m.win ? '凱旋' : m.draw ? '撤退' : '敗退') + '回城'}</div><span class="bar"><i style="width:${(Math.min(1, Math.max(0, p)) * 100).toFixed(0)}%"></i></span></div></button>`;
    }).join(''));
  }
  $('#marches').onclick = e => { const b2 = e.target.closest('.mc'); if (!b2) return; SFX.tap(); if (b2.dataset.ra) { rally(b2.dataset.ra); return; } if (b2.dataset.od) { const c = b2.dataset.od.split(',').map(Number); lookAt(...c, 1.2); select(byKey[key(...c)]); return; } const k = b2.dataset.k; lookAt(...R.unkey(k)); if (b2.classList.contains('foe')) defend(byKey[k]); };
  /** 點集結卡片：還沒加入就開視窗選隊伍，已經加入就看那個地方 */
  function rally(id) { const x = R.rallyOf(N.live, id); if (!x) return; const t = byKey[x.k]; lookAt(...x.to, 1.2); if (me().squads.some((s, i) => i < R.squadSlots(me()) && s.st === 'home' && s.g[0] && s.tr[0] > 0 && R.costOf(s.g) <= R.costMax(me()))) openDlg(t); else { select(t); if (!ZL.Siege.joined(x)) ZL.toast('部隊都在外面，等有隊伍回來再加入'); } }
  /** 有人打過來：是土地就開駐守視窗，是主城就看城裡 */
  function defend(t) { select(t); const v = me(), o = own(t.k); if (o && o.o === N.uid && !o.h && myGar(t.k) < 0 && v.squads.some((s, i) => i < R.squadSlots(v) && s.st === 'home' && s.g[0] && s.tr[0] > 0)) openDlg(t, 'gar'); }

  /* ---------- 繪製：需要的時候才畫 ---------- */
  { const go = () => { ready = true; mapChanged('map'); }; over.onload = go; if (over.complete && over.naturalWidth) go(); }
  /** 多久重畫一次（毫秒）；0＝不用畫。只有別人的部隊在走，一秒兩次就夠，手機才不會燙 */
  const anim = () => { if (claims.length) return claims.some(q => q.t0) ? 16 : 260; if (sel || dlgT) return 45; const w = ZL.now(); let o = 0; for (const m of Object.values(N.live.m || {})) if (w < m.t2) { if (m.u === N.uid || (m.v === N.uid && m.ph === 'go')) return 55; o = 1; if (!m.hid && cam.z > .55) { const go = m.ph === 'go', p = go ? (w - m.t0) / (m.t1 - m.t0) : 1 - (w - m.t1) / (m.t2 - m.t1), [x, y] = track(m).at(Math.max(0, Math.min(1, p))); if (Math.abs(x - cam.x) < W / cam.z / 2 + 30 && Math.abs(y - cam.y) < H / cam.z / 2 + 30 && sees(key(...tileAt(x, y)))) o = 2; } } if (o === 2) return 90; return o || ZL.Siege.mine().length || R.decree(N.live, (me() || {}).fac, w) ? 500 : 0; };
  function kick() { dirty = true; if (!raf && active) { clearTimeout(tmr); tmr = 0; raf = requestAnimationFrame(loop); } }
  function loop(now) {
    raf = 0; if (!active || !ready || document.hidden) return;
    if (glide) { vel[0] *= 0.93; vel[1] *= 0.93; cam.x -= vel[0] / cam.z; cam.y -= vel[1] / cam.z; clampCam(); if (Math.hypot(...vel) < 0.4) glide = 0; dirty = true; }
    const A = anim(); if (dirty || A) { dirty = false; render(now); }
    if (pts.size || glide) raf = requestAnimationFrame(loop); else if (A) { clearTimeout(tmr); tmr = setTimeout(() => { tmr = 0; if (!raf) raf = requestAnimationFrame(loop); }, A); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  const lvCol = () => { const v = me(); if (!v) return () => 'rgba(255,240,210,.6)'; const best = Math.max(1, ...v.squads.map((s, i) => s.g[0] ? R.power(R.squadUnits(v, i, true)) : 0)), c = {}; return lv => c[lv] || (c[lv] = (p => p > 1.5 ? 'rgba(150,240,180,.9)' : p > 0.9 ? 'rgba(255,226,150,.92)' : 'rgba(255,150,130,.85)')(best / R.power(R.guard({ lv, terr: '平原', c: 1, r: 1 }).units))); };
  /** 行軍路線：順著走得到的格子彎過去。算好的先記著 */
  const TR = new Map();
  function track(m) {
    const id = m.from + '>' + m.to; let x = TR.get(id); if (x) return x; const P = R.road(m.from, m.to).map(h => center(...h)), pt = [P[0]];
    // 把一格一格的折線磨圓：每段取中點，中間用二次曲線接起來
    const path = new Path2D(); path.moveTo(...P[0]); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], e = c ? [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2] : b, s = pt[pt.length - 1]; if (c) path.quadraticCurveTo(...b, ...e); else path.lineTo(...b); for (let j = 1; j <= 6; j++) { const q = j / 6; pt.push(c ? [(1 - q) ** 2 * s[0] + 2 * q * (1 - q) * b[0] + q * q * e[0], (1 - q) ** 2 * s[1] + 2 * q * (1 - q) * b[1] + q * q * e[1]] : [s[0] + (b[0] - s[0]) * q, s[1] + (b[1] - s[1]) * q]); } }
    const len = [0]; for (let i = 1; i < pt.length; i++) len.push(len[i - 1] + Math.hypot(pt[i][0] - pt[i - 1][0], pt[i][1] - pt[i - 1][1])); const all = len[len.length - 1] || 1;
    x = { path, len: all, at: p => { const d = Math.max(0, Math.min(1, p)) * all; let i = 1; while (i < len.length - 1 && len[i] < d) i++; if (len.length < 2) return pt[0]; const q = (d - len[i - 1]) / ((len[i] - len[i - 1]) || 1); return [pt[i - 1][0] + (pt[i][0] - pt[i - 1][0]) * q, pt[i - 1][1] + (pt[i][1] - pt[i - 1][1]) * q]; } };
    if (TR.size > 60) TR.delete(TR.keys().next().value); TR.set(id, x); return x;
  }
  let col = null, wxId = ''; const perf = [];
  function render(now) {
    if (now - seeT > 900) { seeT = now; scouts(true); } const t = (now - t0) / 1000, wall = ZL.now(), wx = R.wxAt(wall), id = wx.id + wx.night; if (id !== wxId) { wxId = id; stale = true; }
    if (!layerOK()) { const q = performance.now(); drawLayer(); perf.push(Math.round(performance.now() - q)); if (perf.length > 40) perf.shift(); }
    // 先把疊層貼上來，再畫會動的東西
    const s = L.z * k, vw = W / cam.z, vh = H / cam.z, same = Math.abs(cam.z / L.z - 1) < 1e-4; let sx = (cam.x - vw / 2 - L.x) * s, sy = (cam.y - vh / 2 - L.y) * s; if (same) { sx = Math.round(sx); sy = Math.round(sy); }
    cx = view; Z = cam.z; cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#05070c'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(lay, sx, sy, same ? cv.width : vw * s, same ? cv.height : vh * s, 0, 0, cv.width, cv.height);
    cx.setTransform(k, 0, 0, k, 0, 0); cx.save(); cx.translate(W / 2, H / 2); cx.scale(cam.z, cam.z); cx.translate(-cam.x, -cam.y);
    const [ax, ay] = toWorld(0, 0), [bx, by] = toWorld(W, H), vis = (x, y) => x > ax - 40 && x < bx + 40 && y > ay - 40 && y < by + 40;
    for (const kk in N.map.t || {}) { const o = N.map.t[kk]; if (o.fi > wall && byKey[kk] && sees(kk)) { const c = byKey[kk]; if (vis(c.x, c.y)) flame(c.x + 9, c.y + 4, t); } }
    cx.lineCap = 'round';
    for (const m of Object.values(N.live.m || {})) {
      if (wall >= m.t2 || (m.hid && m.u !== N.uid)) continue; if (m.u !== N.uid && m.v !== N.uid && !R.pal(N.map, m.f, (me() || {}).fac)) { const g0 = m.ph === 'go', q0 = g0 ? (wall - m.t0) / (m.t1 - m.t0) : 1 - (wall - m.t1) / (m.t2 - m.t1); if (!sees(key(...tileAt(...track(m).at(Math.max(0, Math.min(1, q0))))))) continue; } const mine = m.u === N.uid, hot = m.v === N.uid && m.ph === 'go', c = hot ? '255,70,50' : ZL.FACTIONS[m.f].rgb, B = center(...m.to), Q = track(m), go = m.ph === 'go', p = go ? Math.min(1, (wall - m.t0) / (m.t1 - m.t0)) : Math.min(1, (wall - m.t1) / (m.t2 - m.t1));
      cx.setLineDash([10, 10]); cx.lineDashOffset = (go ? -1 : 1) * t * 30; cx.strokeStyle = mine ? 'rgba(160,255,210,.9)' : `rgba(${c},${hot ? 0.95 : 0.6})`; cx.lineWidth = mine || hot ? 3 : 1.6; cx.stroke(Q.path); cx.setLineDash([]);
      if (go) ring(...B, mine ? 'rgba(255,120,90,' : `rgba(${c},`, t);
      if (cam.z > .55) troop(Q, go ? p : 1 - p, go ? 1 : -1, m, t, wx.night); if (go && p >= 1) clash(...B, t); flag(...Q.at(go ? p : 1 - p), ZL.FACTIONS[m.f].color, m.lead);
    }
    if (claims.length && (claims.some(q => q.t0) || !covered())) {
      let n = 0; for (let i = 0; i < claims.length; i++) { const q = claims[i]; if (!q.t0) { q.t0 = now + (n++) * 130; if (vis(q.x, q.y) && (q.mine || q.lost)) { const P = [(q.x - cam.x) * cam.z + W / 2, (q.y - cam.y) * cam.z + H / 2], c = ZL.FACTIONS[q.f].rgb; setTimeout(() => { if (ZL.page !== 'map') return; if (q.mine) { SFX.drum(); SFX.chime(3); ZL.pop(P[0], P[1], 40, c, { k: .36 }); } else { SFX.bad(); FX.spark(P[0], P[1], 30, '255,90,66', [3, 10]); } }, 160 + (n - 1) * 130); } }
        const s = (now - q.t0) / 1000; if (s > (q.mine ? 2.4 : 1.8)) { claims.splice(i--, 1); continue; } if (s > 0 && vis(q.x, q.y)) claimMark(q, s); }
    }
    const od = R.decree(N.live, (me() || {}).fac, wall); if (od) decreeMark(od, t);
    for (const x of ZL.Siege.mine()) rallyMark(x, wall, t);
    const s2 = dlgT || sel; if (s2 && !s2.no) { const [x, y] = center(s2.c, s2.r); hexPath(cx, x, y, HR - 1); cx.strokeStyle = dlgT ? 'rgba(255,140,110,.95)' : `rgba(255,236,170,${0.6 + 0.4 * Math.sin(t * 5)})`; cx.lineWidth = 3; cx.stroke(); }
    cx.restore(); mini.draw(); if (ZL.Meet) { const f = (c, r) => { const q = center(c, r); return [(q[0] - cam.x) * cam.z + W / 2, (q[1] - cam.y) * cam.z + H / 2]; }; ZL.Meet.place(f, W, H); ZL.Boss.place(f, W, H); }
    if (ZL.Air) ZL.Air.cam(cam.x, cam.y, cam.z);
  }
  const SWD = new Path2D('M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M17 17l3 3M7 17l-3 3'), EMB = {};
  const emb = f => { if (!EMB[f]) { const i = EMB[f] = new Image(); i.onload = () => { i.ok = true; redo(); }; i.src = `assets/ui/emb-${f}.webp`; } return EMB[f]; };
  /** 國家號令的目標：直立的大軍旗、往外擴的光圈 */
  function decreeMark(d, t) {
    const [px, py] = center(...d.to), f = me().fac, c = ZL.FACTIONS[f], z = Math.min(1.7, Math.max(0.85, 1.1 / cam.z)), w = Math.sin(t * 3.4) * 2.4, im = emb(f);
    for (const o of [0, 0.5]) { const p = (t / 2.2 + o) % 1; cx.strokeStyle = `rgba(255,120,80,${(1 - p) * 0.9})`; cx.lineWidth = 3.4; cx.beginPath(); cx.ellipse(px, py + 6, 24 + p * 44, 10 + p * 18, 0, 0, 7); cx.stroke(); }
    cx.save(); cx.translate(px - 20 * z, py - 10); cx.scale(z, z); cx.strokeStyle = '#ffe7a8'; cx.lineWidth = 3; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(0, 8); cx.lineTo(0, -72); cx.stroke(); cx.beginPath(); cx.moveTo(-2, -69); cx.lineTo(33, -69); cx.stroke();
    cx.beginPath(); cx.moveTo(2, -67); cx.lineTo(31, -67); cx.quadraticCurveTo(33 + w, -44, 31 + w, -20); cx.lineTo(16.5 + w, -27); cx.lineTo(2 + w * 0.5, -20); cx.closePath(); const g = cx.createLinearGradient(0, -67, 0, -20); g.addColorStop(0, c.color); g.addColorStop(1, '#1a0f0c'); cx.fillStyle = g; cx.fill(); cx.strokeStyle = '#ffdf9a'; cx.lineWidth = 1.6; cx.stroke();
    if (im.ok) cx.drawImage(im, 4 + w * 0.4, -62, 25, 25); cx.restore();
  }
  /** 集結點：地上的光圈、大旗和倒數 */
  function rallyMark(x, wall, t) {
    const [px, py] = center(...x.to), c = ZL.FACTIONS[x.f], z = Math.min(1.5, Math.max(0.8, 1 / cam.z)), p = (t % 1.4) / 1.4;
    cx.strokeStyle = `rgba(255,214,120,${1 - p})`; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(px, py + 6, 22 + p * 30, 9 + p * 12, 0, 0, 7); cx.stroke(); cx.strokeStyle = 'rgba(255,214,120,.9)'; cx.beginPath(); cx.ellipse(px, py + 6, 24, 10, 0, 0, 7); cx.stroke();
    cx.save(); cx.translate(px, py - 14); cx.scale(z, z); cx.strokeStyle = '#ffe7a8'; cx.lineWidth = 2.4; cx.beginPath(); cx.moveTo(0, 6); cx.lineTo(0, -48); cx.stroke(); const w = Math.sin(t * 5) * 3; cx.fillStyle = c.color; cx.beginPath(); cx.moveTo(0, -48); cx.quadraticCurveTo(17, -53 + w, 36, -46 + w); cx.lineTo(36, -25 + w); cx.quadraticCurveTo(17, -31 + w, 0, -25); cx.closePath(); cx.fill(); cx.strokeStyle = 'rgba(255,235,180,.9)'; cx.lineWidth = 1.2; cx.stroke();
    cx.save(); cx.translate(18 - 8.5, -37 + w * 0.7 - 8.5); cx.scale(17 / 24, 17 / 24); cx.strokeStyle = '#fff'; cx.lineWidth = 2.6; cx.lineCap = 'round'; cx.stroke(SWD); cx.restore(); cx.textAlign = 'center'; cx.textBaseline = 'middle';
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
  const HD = {}; const head = id => { if (!R.GEN[id]) return null; if (!HD[id]) { const i = HD[id] = new Image(); i.onload = () => { i.ok = true; }; i.src = ZL.av(id); } return HD[id].ok ? HD[id] : null; };
  /** 到了目的地、正在打：一團塵土、幾道刀光、旁邊兩把交叉的劍 */
  let puffC = null; const puff = () => { if (!puffC) { puffC = document.createElement('canvas'); puffC.width = puffC.height = 48; const g = puffC.getContext('2d'), a = g.createRadialGradient(24, 22, 2, 24, 24, 24); a.addColorStop(0, 'rgba(236,220,190,.95)'); a.addColorStop(.5, 'rgba(190,168,132,.55)'); a.addColorStop(1, 'rgba(150,128,98,0)'); g.fillStyle = a; g.fillRect(0, 0, 48, 48); } return puffC; };
  function clash(x, y, t) {
    cx.save(); for (let i = 0; i < 14; i++) { const c = t * .7 + i / 14, p = c % 1, a = i * 2.4 + Math.floor(c) * 1.7, d = 7 + p * 26, z = 11 + p * 17; cx.globalAlpha = Math.min(1, p * 9) * Math.sqrt(1 - p); cx.drawImage(puff(), x + Math.cos(a) * d - z, y + 5 + Math.sin(a) * d * .5 - p * 11 - z, z * 2, z * 2); }
    const s = Math.floor(t * 6), q = t * 6 % 1, r = k => { const v = Math.sin(s * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; cx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) { const a = -.9 + r(k) * 1.8 + (k & 1 ? 1.5 : 0), l = (17 + r(k + 5) * 17) * (.55 + q * .6), X = x + (r(k + 9) - .5) * 34, Y = y - 3 + (r(k + 13) - .5) * 18; for (const [w, c, m] of [[2.6, '255,150,60', .55], [.95, '255,250,232', 1]]) { cx.globalAlpha = (1 - q) * m; cx.fillStyle = `rgb(${c})`; cx.beginPath(); cx.ellipse(X, Y, l, w * (1 - q * .6), a, 0, 7); cx.fill(); } } cx.restore();
    const b = 1 + .16 * Math.abs(Math.sin(t * 6.5)), z = Math.min(1.4, Math.max(.9, 1 / cam.z)); cx.save(); cx.translate(x + 21 * z, y - 33 * z); cx.scale(b * z, b * z); cx.fillStyle = 'rgba(74,14,8,.94)'; cx.beginPath(); cx.arc(0, 0, 10, 0, 7); cx.fill(); cx.strokeStyle = '#ffd487'; cx.lineWidth = 1.4; cx.stroke(); cx.translate(-6.6, -6.6); cx.scale(.55, .55); cx.strokeStyle = '#fff3d6'; cx.lineWidth = 2.7; cx.lineCap = 'round'; cx.stroke(SWD); cx.restore();
  }
  /** 跟在後面的兵：兩個一排沿著路走，腳下揚起塵土；剛出城的時候一排一排走出來 */
  const ROBE = { wei: '#2c4c8c', shu: '#2c6a46', wu: '#8a2d24' };
  function troop(Q, q, s, m, t, nt) {
    const L = Q.len, n = m.back ? 3 : 4, z = Math.min(1.05, Math.max(.8, .92 / Math.sqrt(cam.z))), C = ROBE[m.f] || '#6a4a3a', S = [], d0 = q * L;
    for (let i = 0; i < n; i++) { const d = d0 - s * (13 + i * 9.5) * z; if (d < 2 || d > L - 2) continue; const a = Q.at(d / L), b = Q.at(Math.max(0, Math.min(1, (d + s * 3) / L))), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * 4.6 * z, ny = dx / l * 3 * z, dir = dx >= -.05 ? 1 : -1; if (i === n - 1) for (let k = 0; k < 3; k++) { const p = (t * .8 + k / 3) % 1; cx.fillStyle = `rgba(214,196,160,${.30 * (1 - p)})`; cx.beginPath(); cx.arc(a[0] - dx / l * (4 + p * 12), a[1] - 1 - p * 5, 2 + p * 5, 0, 7); cx.fill(); } S.push([a[0] + nx, a[1] + ny, i, dir], [a[0] - nx, a[1] - ny, i + .4, dir]); }
    S.sort((a, b) => a[1] - b[1]); for (const [x, y, i, dir] of S) ZL.CityLife.soldier(cx, x, y + 3, z * .78, C, t * 9 + i * 1.3, dir, nt);
  }
  /** 行軍的部隊：帶隊武將的頭像，下面一個國家色的尖角 */
  function flag(x, y, col, id) {
    const im = head(id), cy = y - 23, r = 12.5; cx.fillStyle = 'rgba(0,0,0,.45)'; cx.beginPath(); cx.ellipse(x, y + 1, 9, 4, 0, 0, 7); cx.fill();
    cx.fillStyle = col; cx.beginPath(); cx.moveTo(x - 7, cy + 9); cx.lineTo(x, y); cx.lineTo(x + 7, cy + 9); cx.closePath(); cx.fill(); cx.beginPath(); cx.arc(x, cy, r + 2.2, 0, 7); cx.fill();
    cx.fillStyle = '#191b25'; cx.beginPath(); cx.arc(x, cy, r, 0, 7); cx.fill(); if (im) { cx.save(); cx.clip(); cx.drawImage(im, x - r, cy - r, r * 2, r * 2); cx.restore(); }
    cx.strokeStyle = '#f3dca0'; cx.lineWidth = 1.3; cx.beginPath(); cx.arc(x, cy, r, 0, 7); cx.stroke();
  }
  function cityIcon(c, t) {
    const [x, y] = center(c.c, c.r), o = own(key(c.c, c.r)), f = o ? ZL.FACTIONS[o.f] : null;
    const w = (c.gate ? 72 : [0, 52, 70, 100][c.lv]) * Math.max(1, Math.min(c.gate ? 1.45 : 2.2, 0.72 / Z));
    if (c.lv === 3) { const g = cx.createRadialGradient(x, y, 4, x, y, 70); g.addColorStop(0, `rgba(255,210,120,${0.35 + 0.15 * Math.sin(t * 2)})`); g.addColorStop(1, 'rgba(255,210,120,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 70, 0, 7); cx.fill(); }
    base2(x, y, w * 0.46, f ? f.rgb : '0,0,0', f ? 0.7 : 0.5);
    if (f) { cx.strokeStyle = `rgba(${f.rgb},.95)`; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(x, y + 6, w * 0.46, w * 0.19, 0, 0, 7); cx.stroke(); }
    const h = sprite(c.gate ? 'city-gate' : 'city-' + c.lv, x, y, w);
    if (!h) { const s2 = [0, 11, 15, 21][c.lv], col = c.lv === 3 ? '#ffd98a' : f ? f.color : '#bdb4a2'; cx.fillStyle = 'rgba(8,9,14,.85)'; cx.strokeStyle = col; cx.lineWidth = 2; cx.beginPath(); cx.rect(x - s2, y - s2 * 0.75, s2 * 2, s2 * 1.5); cx.fill(); cx.stroke(); }
    if (Z > 0.5 || c.lv > 1) plate(x, y + w * 0.3, c.name, c.lv === 3 ? 15 : c.lv === 2 ? 13 : 11.5, c.lv === 3 ? '#ffe7a8' : f ? '#fff' : '#efe4c9');
    // 被打過的城：名字下面有一條城防
    const st = sees(key(c.c, c.r)) && R.cityState(N.live, key(c.c, c.r), ZL.now()); if (st) { const q = st.hp / R.CITY_HP[c.lv], bw = w * 0.8, by = y - w * 0.5 - 7; cx.fillStyle = 'rgba(0,0,0,.75)'; cx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 6); cx.fillStyle = q > 0.6 ? '#7fd6a2' : q > 0.3 ? '#f0c45a' : '#ff6a4d'; cx.fillRect(x - bw / 2, by, bw * q, 4); }
  }
  function plate(x, y, text, size, color) {
    const fs = size / Z * Math.min(1.3, Math.max(0.85, Z));
    cx.font = `700 ${fs}px "Noto Serif TC",serif`; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    const tw = cx.measureText(text).width + 12 / Z, ty = y + fs + 5 / Z;
    cx.fillStyle = 'rgba(6,7,11,.74)'; cx.beginPath(); cx.roundRect(x - tw / 2, ty - fs - 1 / Z, tw, fs * 1.45, 4 / Z); cx.fill();
    cx.fillStyle = color; cx.fillText(text, x, ty);
  }
  function homeIcon(at, o, t) {
    const [x, y] = center(...at), mine = o.o === N.uid, f = ZL.FACTIONS[o.f], w = (mine ? 58 : 44) * Math.max(1, Math.min(1.9, 0.7 / Z));
    if (mine) { const g = cx.createRadialGradient(x, y, 2, x, y, 44); g.addColorStop(0, 'rgba(255,220,150,.5)'); g.addColorStop(1, 'rgba(255,220,150,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 44 + 3 * Math.sin(t * 3), 0, 7); cx.fill(); }
    base2(x, y, w * 0.46, f.rgb, 0.6);
    cx.strokeStyle = mine ? '#ffd98a' : `rgba(${f.rgb},1)`; cx.lineWidth = mine ? 2.4 : 1.8; cx.beginPath(); cx.ellipse(x, y + 6, w * 0.46, w * 0.19, 0, 0, 7); cx.stroke();
    if (!sprite('camp', x, y, w)) {
      cx.fillStyle = '#0b0c10'; cx.strokeStyle = mine ? '#ffd98a' : f.color; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, 12, 0, 7); cx.fill(); cx.stroke();
    }
    const B = R.lordOf(o.o); if (B && Z > 0.5) lordMark(x + w * 0.3, y - w * 0.3, B, f);
    if (o.np > ZL.now() || o.rs > ZL.now()) { cx.strokeStyle = 'rgba(150,220,255,.75)'; cx.lineWidth = 1.6; cx.beginPath(); cx.arc(x, y - 4, w * 0.52, 0, 7); cx.stroke(); }     // 保護中
    if (mine) plate(x, y + 16, '主城', 11, '#ffe7a8');
    else if (Z > (B ? 0.8 : 0.95)) plate(x, y + 12, o.a, 10.5, B ? '#ffd9a0' : '#e6dcc4');
  }
  /** 著火的地 */
  function flame(x, y, t) { for (const [dx, h, c] of [[-5, 13, 'rgba(255,110,40,.85)'], [4, 16, 'rgba(255,150,50,.9)'], [0, 10, 'rgba(255,225,130,.95)']]) { const w = Math.sin(t * 7 + dx) * 1.6; cx.fillStyle = c; cx.beginPath(); cx.moveTo(x + dx - 4.5, y); cx.quadraticCurveTo(x + dx - 5, y - h * 0.5, x + dx + w, y - h); cx.quadraticCurveTo(x + dx + 5, y - h * 0.4, x + dx + 4.5, y); cx.closePath(); cx.fill(); } }
  /** 諸侯的徽章：一個字 */
  const LI = {}; const lordImg = L => { if (!LI[L.id]) { const i = LI[L.id] = new Image(); i.onload = () => { i.ok = true; redo(); }; i.src = `assets/lord/${L.id}-s.webp`; } return LI[L.id]; };
  function lordMark(x, y, L, f) {
    const im = lordImg(L); if (im.ok) { const r = 12; const oct = q => { cx.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 4 * i + Math.PI / 8; cx[i ? 'lineTo' : 'moveTo'](x + q * Math.cos(a), y + q * Math.sin(a)); } cx.closePath(); }; cx.save(); oct(r); cx.fillStyle = '#12141c'; cx.fill(); cx.clip(); cx.drawImage(im, x - r, y - r, r * 2, r * 2); cx.restore(); oct(r); cx.strokeStyle = f.color; cx.lineWidth = 3; cx.stroke(); cx.strokeStyle = '#f0d08a'; cx.lineWidth = 1.2; cx.stroke(); return; }
    const r = 9.5; cx.fillStyle = 'rgba(8,8,12,.95)'; cx.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 4 * i + Math.PI / 8; cx[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } cx.closePath(); cx.fill(); cx.strokeStyle = '#e9c47a'; cx.lineWidth = 1.3; cx.stroke();
    cx.fillStyle = f.color; cx.font = '900 11.5px "Noto Serif TC",serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(L.ic, x, y + 0.5);
  }
  let homed = false, sig = '';
  ZL.Map = {
    defend: (c, r) => { lookAt(c, r); defend(byKey[key(c, r)]); }, attack: (c, r, i) => { lookAt(c, r); const t = byKey[key(c, r)]; select(t); if (!why(t)) { if (i != null) dlgSq = i; openDlg(t); } },
    show(on) { if (on) sight(); active = on; if (!on) { select(null); closeDlg(); popClose(); clearTimeout(tmr); return; } if (!homed && me()) { homed = true; lookAt(...me().home, 1.15); } hud(); marchList(); ZL.Quest.refresh(true); ZL.Plot.render(); ZL.Meet.sync(); ZL.Boss.sync(); if (ZL.Fest) ZL.Fest.sync(); redo(); },
    refresh() {
      hud(); marchList(); ZL.Quest.refresh(); ZL.Plot.render(); ZL.Meet.sync(); ZL.Boss.sync();
      const v = me(), s = JSON.stringify([v.pl && v.pl.n, v.poi, v.land.length, v.bld.palace, v.sw, v.squads.map(q => q.st + q.tr.join() + q.fm + q.g.join()), v.gens, Math.floor(v.res.糧 / 200), v.bld.strat, v.bld.spy, R.wxAt(ZL.now()).from, ZL.Siege.mine().map(x => x.id + x.n), Object.values(N.live.ct || {}).map(x => x.hp)]);
      if (s !== sig) { sig = s; front(); col = null; stale = true; if (dlgT) renderDlg(); else if (sel) select(sel, true); kick(); } else if (sel && !dlgT) { const l = N.live.sg && N.live.sg[sel.k], g = myGar(sel.k); if (l || (g >= 0 && v.squads[g].arr > ZL.now())) select(sel, true); } else if (dlgT && (D.ra || ZL.Siege.at(dlgT.k))) renderDlg();
    },
    screenOf: (c, r) => { const [x, y] = center(c, r); return [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2]; },
    perf, sees, SEE, mapChanged, lookAt, selectTile: (c, r) => select(byKey[key(c, r)]), frontier: () => [...fr], sel: () => dlgT || sel, unselect: () => { if (sel || dlgT) select(null); }
  };
})();
