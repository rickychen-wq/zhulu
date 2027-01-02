/* 四星、三星武將的專屬大招（38 位每人一套）和學來的戰法（t_ 開頭），全部用 vx.js 的積木即時編排（不用圖，最多借用動畫圖集）。
 * 格式跟五星一樣：[全長秒, 打中秒, (o, c, c2) => (g, t, p) => {…}, { c1, c2, fl:[要用到的動畫圖集] }]。座標是 1280×720 的場景，d＝往哪邊打。 */
(function () {
  const { SFX, Vx } = ZL, { arc, ring, rays, pillar, shade, bolt, spark, rise, streak, flip, flame, dome, circle, shoot, line, hitAt, seg, outC, io, mix, env, aft, rnd, rgb, cen, TAU, FEET, FIRE } = Vx.P, W = '255,250,240', PI = Math.PI;

  /* ---------- 常用組合 ---------- */
  /** 一刀：a 開始、n 秒揮完、f 秒淡掉、m 往哪邊揮 */
  const cut = (g, c, x, y, s, r, t, a, o) => { const n = o.n || .15, k = seg(t, a, a + n); if (k > 0) arc(g, c, x, y, s, r, k, (o.a || 1.45) * (1 - seg(t, a + n, a + n + (o.f || .3))), o.m || 1, o.w || .72); };
  /** 地上盪開一圈、正面盪開一圈 */
  const gnd = (g, c, x, y, w, t, a, n, k) => { const q = seg(t, a, a + n); if (q > 0) ring(g, c, x, y + FEET, w, w * .29, .1 + .82 * outC(q), (k || 1.2) * (1 - q) * (1 - q), 24); };
  const hoop = (g, c, x, y, w, t, a, n, k, wd) => { const q = seg(t, a, a + n); if (q > 0) ring(g, c, x, y, w, w, .08 + .86 * outC(q), (k || 1.1) * (1 - q) * (1 - q), wd || 38); };
  /** 一道光射過去，n 秒到底 */
  const beam = (g, c, x0, y0, x1, y1, w, t, a, n, k, f) => { if (t > a) shoot(g, c, x0, y0, x1, y1, w, 1.42 * Math.pow(seg(t, a, a + n), 1.15), (k || 1.4) * (1 - seg(t, a + n, a + n + (f || .16)))); };
  /** 小爆 */
  const pop = (g, c, x, y, t, a, k) => { const s = t - a; if (s < 0 || s > .8) return; rays(g, c, x, y, 640 * k, 1.05 * Math.exp(-s * 10), .1); spark(g, W, x, y, s, { n: 46, v: 2.1 * k, life: .62, a: 1.45 }); };
  /** 殘留的刀線：a 開始、n 秒畫完、停 h 秒、f 秒淡掉 */
  const slit = (g, c, x0, y0, x1, y1, w, t, a, n, h, f, k) => { if (t > a) line(g, c, x0, y0, x1, y1, w, seg(t, a, a + n), (k || 1.3) * (1 - seg(t, a + n + h, a + n + h + f))); };
  /** 打中的收尾，每種樣子不一樣：f 往前噴、u 往上炸、s 四面火星、r 正面大圈、g 只震地面 */
  const fin = (g, p, c, c2, x, y, t, a, k, kind, d) => {
    const s = t - a; if (s < 0 || s > 1.3) return; cen(p, x, y, c); p.flash = Math.max(p.flash, .3 * k * Math.exp(-s * 9)); p.white = Math.max(p.white, .035 * k * Math.exp(-s * 26)); p.zoom = Math.max(p.zoom, .12 * k * Math.exp(-s * 8)); const q = seg(s, 0, .5), z = (1 - q) * (1 - q);
    rays(g, c, x, y, (kind === 'r' ? 1150 : 860) * k, .95 * Math.exp(-s * 8), .22); if (kind !== 's') ring(g, c, x, y + FEET, 1200 * k, 345 * k, .22 + .7 * outC(q), 1.25 * z, 26);
    if (kind === 'r') ring(g, c2, x, y, 1000 * k, 1000 * k, .24 + .7 * outC(seg(s, 0, .42)), seg(s, 0, .07) * Math.pow(1 - seg(s, 0, .42), 2), 40); if (kind === 'g') ring(g, c2, x, y + FEET, 760 * k, 220 * k, .22 + .7 * outC(seg(s, .06, .6)), 1.1 * Math.pow(1 - seg(s, .06, .6), 2), 22);
    if (kind === 'f') { spark(g, c2, x, y, s, { n: 120, dir: d > 0 ? .12 : PI - .12, cone: 1.25, v: 5.2 * k, a: 1.6, life: .8, grav: .9, sz: 1.25 }); streak(g, c, x + d * 260, y, 620, 230, 1.1 * Math.exp(-s * 5), d, { n: 30, v: 3 }); }
    else if (kind === 'u') { spark(g, c, x, y + FEET - 20, s, { n: 120, dir: PI / 2, cone: 1.9, v: 4.6 * k, a: 1.6, life: 1, grav: 2, sz: 1.3 }); pillar(g, c, x, y + FEET + 10, 380 * k, 620 * k, .8 * Math.exp(-s * 5)); }
    else spark(g, c2, x, y, s, { n: 100, v: 3 * k, a: 1.6, life: .9, sz: 1.15 });
  };
  /** 從 (x0,y0) 穿過 (x1,y1) 再往後 l */
  const past = (x0, y0, x1, y1, l) => { const n = Math.hypot(x1 - x0, y1 - y0) || 1; return [x1 + (x1 - x0) / n * l, y1 + (y1 - y0) / n * l]; };
  const boomP = (p, c, x, y, t, a, k) => { if (t < a) return; p.flash = Math.max(p.flash, .3 * k * Math.exp(-(t - a) * 8)); p.zoom = Math.max(p.zoom, .1 * k * Math.exp(-(t - a) * 7)); cen(p, x, y, c); };
  const foes = d => d > 0 ? [[954, 419], [754, 359], [1154, 359]] : [[326, 419], [526, 359], [126, 359]];

  /** 新的五星：大圖從中間轉開，w 水波、f 火、p 花瓣 */
  const big = (id, o, c, c2, kind) => {
    const V = ZL.V, h = Math.max(820, V.VW / V.sk * 1.1 / 1.5), H = kind === 'f' ? .86 : .8; if (kind === 'w') { SFX.chime(5); o.at(.2, () => SFX.swell(.6)); } else if (kind === 'f') { SFX.fire(); o.at(.2, () => SFX.swell(.6)); } else { SFX.whoosh(.7); o.at(.3, () => SFX.chime(4)); } hitAt(o, H, () => { SFX.boom(); kind === 'f' ? SFX.fire() : SFX.glass(); }, 22);
    return (g, t, p) => { const k = seg(t, 0, .62), B = seg(t, 1.1, 1.8), e = env(t, .2, 1.15, 1.8), q = aft(t, H, 6); p.dark = .5 * e; p.dim = 1 - .4 * io(seg(t, H + .1, H + .4));
      Vx.P.plate(g, id, 640, 372 - 20 * t, h * 1.06 * (1 + .05 * t), { fx: o.d, a: .28, rev: [2, 1.3 * outC(k), .25, .6], flow: [kind === 'w' ? .05 : .09, 1.1, 0, 1.2], burn: B, gain: .69, hot: .05 }); Vx.P.plate(g, id, 640, 360 - 12 * t, h * (1 + .05 * t), { fx: o.d, rev: [2, 1.3 * k, .2, .5], flow: [.022, 1.6, 0, .9], gain: .74, hot: .15, burn: B });
      if (kind === 'f') rise(g, c, 640, 400, 1500, 760, 1.2 * e, { n: 80, v: .8, sz: 1.2 }); else streak(g, c2, 640, 360, 1300, 520, .6 * e, o.d, { n: 34, v: 1.6 }); if (t > H) { p.flash = .34 * q; p.white = .06 * aft(t, H, 18); p.fc = rgb(c); p.zoom = .1 * q; }
      o.to.forEach(([a, b]) => { spark(g, c, a, b, t - H, { n: 60, v: 2.6, dir: PI / 2, cone: 3, grav: .8 }); ring(g, c2, a, b + 170, 560, 170, .1 + .8 * outC(seg(t, H, H + .5)), t > H ? 1.25 * (1 - seg(t, H, H + .5)) : 0, 22); }); if (kind !== 'f') o.mine.forEach(([a, b]) => pillar(g, c, a, b + FEET + 8, 150, 460, .5 * env(t - .3, .15, .7, 1.2))); };
  };
  const S = {
    /* 張遼：八百騎一起衝過去 */
    zhangliao: [1.3, .48, (o, c, c2) => {
      const { d, tx, ty } = o, L = Array.from({ length: 9 }, (_, i) => [ty - 170 + i * 44 + rnd(-10, 10), .04 + rnd(0, .2), rnd(50, 110)]); SFX.whoosh(.5); o.at(.06, () => SFX.drum()); o.at(.2, () => SFX.drum()); hitAt(o, .46, () => { SFX.clang(); SFX.boom(); }, 20);
      return (g, t, p) => { p.dark = .5 * env(t, .1, .8, 1.25); streak(g, c, 640, ty + 10, 1700, 340, 1.1 * env(t, .08, .6, .95), d, { n: 60, v: 2.8 });
        for (const [y, a, w] of L) beam(g, c, tx - d * 1300, y, tx + d * 760, y, w, t, a, .34, 1.15); beam(g, c2, tx - d * 1300, ty, tx + d * 760, ty, 200, t, .2, .3, 1.35, .22);
        fin(g, p, c, c2, tx, ty, t, .48, 1, 'f', d); for (const s of [-1, 1]) cut(g, c, tx, ty, 900, d * (1.2 + s * .5), t, .46 + (s + 1) * .03, { m: d * s }); rise(g, '190,205,230', tx, ty + 110, 900, 260, .8 * env(t - .46, .1, .3, .8), { n: 40, v: .8 }); }; }, { c1: '70,150,255', c2: '222,238,255' }],
    /* 趙雲：殺進殺出七次，七條線在敵人身上交成一顆星 */
    zhaoyun: [1.35, .62, (o, c, c2) => {
      const { d, tx, ty } = o, L = Array.from({ length: 7 }, (_, i) => { const a = i * PI * 3 / 7 + .2, s = i % 2 ? -1 : 1; return [Math.cos(a) * 640 * s * d, Math.sin(a) * 420 * s, i * .075]; }); L.forEach((l, i) => o.at(l[2], () => (i % 2 ? SFX.whoosh(.9) : SFX.slash()))); hitAt(o, .6, () => { SFX.clang(); SFX.burst(4); }, 18);
      return (g, t, p) => { p.dark = .48 * env(t, .08, .85, 1.3); for (const [x, y, a] of L) { beam(g, c, tx - x, ty - y, tx + x, ty + y, 120, t, a, .14, 1.3, .2); slit(g, c, tx - x, ty - y, tx + x, ty + y, 110, t, a, .12, .62 - a, .42, .75 + .6 * aft(t, .6, 7)); pop(g, c2, tx, ty, t, a + .08, .36); }
        fin(g, p, c, c2, tx, ty, t, .62, 0.9, 's', d); rise(g, c2, tx, ty, 700, 560, .8 * env(t - .6, .1, .3, .7), { n: 40, v: .6 }); }; }, { c1: '95,200,255', c2: '235,248,255' }],
    /* 甘寧：天黑了才動手，一百騎同時砍 */
    ganning: [1.5, .44, (o, c, c2) => {
      const { to } = o, K = to.flatMap(([x, y], i) => Array.from({ length: 4 }, (_, j) => [x + rnd(-50, 50), y + rnd(-50, 50), .1 + j * .13 + i * .05, rnd(-2.6, 2.6), rnd(620, 900), j % 2 ? 1 : -1])); SFX.chime(2); K.forEach((k, i) => { if (i % 2 === 0) o.at(k[2], () => SFX.slash()); }); hitAt(o, .42, () => SFX.fire(), 12); hitAt(o, .62, () => SFX.boom(), 14);
      return (g, t, p) => { p.dark = .66 * env(t, .08, 1, 1.45); rise(g, '255,90,40', 640, 470, 1500, 420, 1.1 * env(t, .1, .9, 1.4), { n: 70, v: .5, sz: 1.1 }); for (const [x, y, a, r, s, m] of K) cut(g, c, x, y, s, r, t, a, { m, n: .11, f: .34 });
        to.forEach(([x, y], i) => { const e = env(t - .4, .1, .5, .95); flame(g, FIRE, x, y + FEET + 18, 360, 440 * outC(seg(t, .4, .62)), 1.05 * e, i * 2.1); pop(g, c2, x, y, t, .44 + i * .05, .75); }); boomP(p, c, 640, 400, t, .44, .7); }; }, { c1: '255,58,40', c2: '255,205,155' }],
    /* 貂蟬：花瓣捲成漩渦，兩個人轉頭互看 */
    diaochan: [1.7, .7, (o, c, c2) => {
      const { d, tx, ty, to } = o; SFX.chime(4); o.at(.1, () => SFX.ctl()); hitAt(o, .68, () => SFX.chime(5), 6);
      return (g, t, p) => { const e = env(t, .2, 1.15, 1.65), k = outC(seg(t, 0, .6)); p.dark = .46 * e; shade(g, tx, ty, 1000, 800, .4 * e); circle(g, c, tx, ty - 10, 620 * k, 620 * k, .75 * e, t * 1.4); circle(g, c2, tx, ty - 10, 380 * k, 380 * k, .5 * e, -t * 2);
        for (let i = 0; i < 6; i++) arc(g, i % 2 ? c : c2, tx, ty, 520 + i * 60, i * 1.05 + t * 2.2 * (i % 2 ? 1 : -1), seg(t, .1 + i * .09, .75 + i * .09), .62 * e, i % 2 ? 1 : -1, 1.1);
        rise(g, c, tx, ty, 900, 760, 1.2 * e, { n: 120, v: .45, k: 1, sz: 2.1, dx: d * .8 }); rise(g, c2, tx, ty, 620, 640, 1.2 * e, { n: 60, v: .7, k: 1, sz: 1.7, dx: -d * .8 }); to.forEach(([x, y]) => { hoop(g, c, x, y, 640, t, .68, .5); pop(g, c2, x, y, t, .7, .6); }); boomP(p, c, tx, ty, t, .7, .6); }; }, { c1: '255,95,175', c2: '255,215,235' }],
    /* 夏侯惇：眼睛中箭，拔出來，一刀還回去 */
    xiahoudun: [1.4, .66, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o, ex = fx + d * 20, ey = fy - 90; SFX.arrow(); hitAt(o, .16, () => SFX.clang(), 10); o.at(.3, () => SFX.gong()); hitAt(o, .64, () => { SFX.slash(); SFX.boom(); }, 24);
      return (g, t, p) => { p.dark = .6 * env(t, .08, .9, 1.35); beam(g, '255,235,200', tx, ty - 60, ex, ey, 90, t, 0, .15, 1.4); if (t > .14) { rays(g, c, ex, ey, 800, 1.1 * env(t - .14, .05, .3, .6), .08); spark(g, c, ex, ey, t - .16, { n: 80, v: 2.6, a: 1.7, life: .8 }); hoop(g, c, ex, ey, 780, t, .16, .4); rise(g, c, fx, fy + 40, 260, 460, 1.3 * env(t - .2, .1, .5, .9), { n: 40, v: 1.4 }); }
        beam(g, c2, fx, fy, tx + d * 300, ty, 130, t, .5, .16, 1.2); cut(g, c, tx, ty, 1250, d * -.5, t, .6, { m: d, n: .16, f: .42, a: 1.7, w: .8 }); fin(g, p, c, c2, tx, ty, t, .66, 1.05, 'f', d); }; }, { c1: '255,45,40', c2: '255,205,170' }],
    /* 張飛：一聲吼，音浪往前推，地面裂開 */
    zhangfei: [1.55, .36, (o, c, c2) => {
      const { d, fx, fy, tx, ty, to } = o, x = fx + d * 70, y = fy - 40, C = Array.from({ length: 5 }, (_, i) => [rnd(-50, 60), i * 1.9]); SFX.swell(.25); hitAt(o, .16, () => SFX.boom(), 10); hitAt(o, .34, () => { SFX.thunder(); SFX.boom(); }, 28); hitAt(o, .6, () => SFX.boom(), 14);
      return (g, t, p) => { p.dark = .54 * env(t, .1, 1, 1.5); rays(g, c, x, y, 1500, .85 * env(t, .1, .5, 1.1), .12);
        for (let i = 0; i < 6; i++) { const q = seg(t, .1 + i * .11, .8 + i * .11); if (q > 0) ring(g, i % 2 ? c2 : c, x + d * 780 * outC(q), y + 40, 160 + 520 * q, 420 + 900 * q, .82, 1.15 * (1 - q), 26); }
        if (t > .3) for (const [y2, s] of C) bolt(g, c, fx + d * 60, fy + FEET, tx + d * 280, ty + FEET + y2, 130, 1.05 * (1 - seg(t, .6, 1.05)), s); to.forEach(([a, b], i) => { pop(g, c2, a, b, t, .36 + i * .05, .8); gnd(g, c, a, b, 760, t, .36 + i * .05, .5); }); streak(g, c2, 640, fy, 1600, 420, .8 * env(t, .15, .6, 1), d, { n: 40, v: 2 }); boomP(p, c, tx, ty, t, .36, 1.1); }; }, { c1: '255,105,45', c2: '255,225,180' }],
    /* 太史慈：光往弓上收，一箭貫穿 */
    taishici: [1.35, .6, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o, x = fx + d * 90, y = fy - 30, [ex, ey] = past(x, y, tx, ty, 760); SFX.swell(.5); hitAt(o, .48, () => { SFX.arrow(); SFX.thunder(); }, 18); hitAt(o, .6, () => SFX.boom(), 22);
      return (g, t, p) => { const q = seg(t, 0, .46), e = env(t, .15, .5, .62); p.dark = .56 * env(t, .15, .85, 1.3); if (t < .5) for (const k of [0, .3]) { const s = seg(q, k, 1); ring(g, c, x, y, 150 + 900 * (1 - io(s)), 330 + 900 * (1 - io(s)), .8, .8 * s * (1 - seg(s, .9, 1)), 26); } circle(g, c, x, y, 130, 430, 1.1 * e, t * 5); rays(g, c2, x, y, 460, e, .1);
        beam(g, c, x, y, ex, ey, 300, t, .46, .16, 1.7, .36); beam(g, c2, x, y, ex, ey, 110, t, .46, .13, 1.7, .3); for (let i = 1; i < 5; i++) { const h = i / 5, s = seg(t, .47 + h * .12, .95 + h * .12); if (s > 0) ring(g, c, mix(x, tx, h * 1.1), mix(y, ty, h * 1.1), 70 + 200 * s, 240 + 520 * s, .84, 1.1 * (1 - s), 26); } fin(g, p, c, c2, tx, ty, t, .6, 1.1, 'f', d); }; }, { c1: '255,190,60', c2: '255,244,205' }],
    /* 黃忠：落葉裡一刀從天上劈到地下 */
    huangzhong: [1.5, .6, (o, c, c2) => {
      const { d, tx, ty } = o, B = Array.from({ length: 6 }, (_, i) => [(i - 2.5) * 190 + rnd(-40, 40), rnd(-26, 50), i * 2.3]); SFX.whoosh(.6); o.at(.1, () => SFX.swell(.5)); hitAt(o, .56, () => { SFX.slash(); SFX.boom(); SFX.gong(); }, 28);
      return (g, t, p) => { const e = env(t, .2, 1, 1.45); p.dark = .58 * e; shade(g, tx, ty, 900, 900, .4 * e); rise(g, '255,140,40', 640, 330, 1500, 800, e, { n: 70, v: -.38, k: 1, sz: 1.7, dx: -d * .5 }); pillar(g, c, tx, ty + FEET + 20, 150, 940, .75 * env(t, .3, .46, .58));
        beam(g, c, tx, -160, tx, ty + FEET + 200, 300, t, .46, .13, 1.5, .2); slit(g, c2, tx, -140, tx, ty + FEET + 110, 230, t, .48, .08, .12, .55, 1.5); cut(g, c, tx - d * 60, ty - 60, 1500, d * 1.57, t, .5, { m: 1, n: .12, f: .5, a: 1.7, w: .62 }); if (t > .58) for (const [x, y, s] of B) bolt(g, c, tx, ty + FEET, tx + x, ty + FEET + y, 110, 1.1 * (1 - seg(t, .8, 1.15)), s); fin(g, p, c, c2, tx, ty, t, .6, 1.15, 'u', d); spark(g, c, tx, ty + FEET - 10, t - .6, { n: 80, dir: PI / 2, cone: 2.2, v: 3.8, grav: 1.8, life: 1, sz: 1.2 }); }; }, { c1: '255,172,58', c2: '255,240,205' }],
    /* 典韋：雙戟交叉砸下，地面炸裂 */
    dianwei: [1.4, .56, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o, B = Array.from({ length: 7 }, (_, i) => [Math.cos(i * TAU / 7 + .3) * rnd(330, 480), Math.sin(i * TAU / 7 + .3) * rnd(70, 110), i * 1.7]); SFX.gong(); o.at(.1, () => SFX.whoosh(.6)); hitAt(o, .46, () => SFX.slash(), 12); hitAt(o, .54, () => { SFX.clang(); SFX.boom(); }, 28);
      return (g, t, p) => { p.dark = .56 * env(t, .1, .95, 1.35); hoop(g, c, fx, fy, 900, t, .04, .45); rise(g, c, fx, fy, 240, 460, 1.2 * env(t, .08, .4, .7), { n: 40, v: 1.5 }); for (const s of [-1, 1]) cut(g, s > 0 ? c : c2, tx, ty + 40, 1180, s * .9, t, .42 + (s + 1) * .05, { m: s, n: .13, f: .42, a: 1.55, w: .8 });
        if (t > .54) for (const [x, y, s] of B) bolt(g, c, tx, ty + FEET, tx + x, ty + FEET + y, 130, 1.2 * (1 - seg(t, .8, 1.15)), s); fin(g, p, c, c2, tx, ty, t, .56, 1.05, 'u', d); spark(g, '255,190,120', tx, ty + FEET, t - .56, { n: 70, dir: PI / 2, cone: 2.6, v: 3.4, grav: 2, life: .9, sz: 1.3 }); }; }, { c1: '240,140,52', c2: '255,226,176' }],
    /* 許褚：脫了上衣，拳頭像雨一樣，最後一記最重 */
    xuchu: [1.5, .78, (o, c, c2) => {
      const { d, tx, ty } = o, K = Array.from({ length: 8 }, (_, i) => [tx + rnd(-105, 105), ty + rnd(-130, 100), .08 + i * .075]); K.forEach(k => hitAt(o, k[2], () => SFX.drum(), 7)); hitAt(o, .76, () => { SFX.boom(); SFX.gong(); }, 30);
      return (g, t, p) => { p.dark = .5 * env(t, .08, 1.05, 1.45); const i2 = a => Math.round(a / .075) % 2; for (const [x, y, a] of K) { const s = t - a; if (s < 0 || s > .5) continue; rays(g, c, x, y, 560, 1.2 * Math.exp(-s * 9), .16); hoop(g, i2(a) ? c : c2, x, y, 460, t, a, .4, 1.25, 26); spark(g, W, x, y, s, { n: 30, v: 2, life: .5, a: 1.4 }); }
        if (t > .55 && t < .78) ring(g, c, tx, ty, 1000 * (1 - io(seg(t, .55, .78))) + 60, 1000 * (1 - io(seg(t, .55, .78))) + 60, .82, 1.1, 26); fin(g, p, c, c2, tx, ty, t, .78, 1.2, 'r', d); for (const a of [.8, .9]) gnd(g, c, tx, ty, 1500, t, a, .5, 1); }; }, { c1: '255,130,50', c2: '255,232,190' }],
    /* 魏延：伏兵從谷底一路衝上來 */
    weiyan: [1.6, .68, (o, c, c2) => {
      const { d, tx, ty, fx } = o, N = 7, K = Array.from({ length: N }, (_, i) => [mix(fx + d * 60, tx + d * 60, i / (N - 1)), .06 + i * .075, rnd(320, 520), rnd(-20, 26)]), Q = Array.from({ length: 7 }, (_, i) => [rnd(-70, 70), rnd(-60, 60), .58 + i * .07, i * 2.5 + rnd(-.3, .3), rnd(760, 1050), i % 2 ? 1 : -1]); K.forEach((k, i) => hitAt(o, k[1], () => (i % 2 ? SFX.drum() : SFX.boom()), 6)); hitAt(o, .66, () => { SFX.slash(); SFX.clang(); }, 24); o.at(.82, () => SFX.slash()); o.at(.95, () => SFX.slash());
      return (g, t, p) => { p.dark = .58 * env(t, .08, 1.15, 1.55); for (const [x, a, h, y] of K) { const e = env(t - a, .05, .2, .55); pillar(g, c, x, 590 + y, 170, h * outC(seg(t, a, a + .12)), 1.25 * e); ring(g, c2, x, 584 + y, 420, 120, .1 + .8 * outC(seg(t, a, a + .4)), t > a ? 1.1 * Math.pow(1 - seg(t, a, a + .4), 2) : 0, 22); spark(g, c, x, 575 + y, t - a, { n: 26, dir: PI / 2, cone: 1.2, v: 3, grav: 2, life: .6, sz: 1.2 }); }
        for (const [x, y, a, r, z, m] of Q) cut(g, m > 0 ? c : c2, tx + x, ty + y, z, r, t, a, { m, n: .11, f: .42, a: 1.3 }); fin(g, p, c, c2, tx, ty, t, .68, 0.9, 's', d); }; }, { c1: '255,70,45', c2: '255,205,150' }],
    /* 姜維：九刀，一刀比一刀大，開成一朵花 */
    jiangwei: [1.6, .76, (o, c, c2) => {
      const { d, tx, ty } = o, K = Array.from({ length: 9 }, (_, i) => [i * 4 * TAU / 9 + .3, .06 + i * .072, 430 + i * 62]); K.forEach((k, i) => o.at(k[1], () => SFX.slash())); hitAt(o, .74, () => { SFX.clang(); SFX.burst(5); }, 22);
      return (g, t, p) => { const e = env(t, .15, 1.05, 1.5); p.dark = .5 * e; circle(g, c, tx, ty, 520, 520, .55 * e, d * t * 2.4); K.forEach(([r, a, s], i) => cut(g, i % 2 ? c2 : c, tx, ty, s, r, t, a, { m: i % 2 ? 1 : -1, n: .11, f: .8, a: 1.15 }));
        for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + .3; beam(g, c, tx, ty, tx + Math.cos(a) * 620, ty + Math.sin(a) * 620, 90, t, .74, .2, 1.1, .26); } fin(g, p, c, c2, tx, ty, t, .76, 0.95, 's', d); }; }, { c1: '70,230,185', c2: '225,255,244' }],
    /* 陸遜：火從第一座營一路燒到最後一座 */
    luxun: [1.75, .72, (o, c, c2) => {
      const { d, tx, to } = o, N = 12, K = Array.from({ length: N }, (_, i) => [tx + d * mix(-430, 380, i / (N - 1)), 596 + rnd(-34, 26), .06 + i * .055, rnd(300, 420), rnd(430, 720), rnd(0, 9)]).sort((a, b) => a[1] - b[1]); SFX.fire(); for (let i = 1; i < 5; i++) o.at(i * .15, () => SFX.fire()); hitAt(o, .7, () => { SFX.boom(); SFX.fire(); }, 20);
      return (g, t, p) => { const e = env(t, .15, 1.15, 1.7); p.dark = .5 * e; for (const [x, y, a, w, h, s] of K) flame(g, c, x, y, w, h * outC(seg(t, a, a + .28)), 1.3 * env(t - a, .08, .85, 1.35), s); rise(g, '255,180,80', tx, 380, 1000, 720, 1.2 * e, { n: 80, v: .9, sz: 1.15, dx: d * .5 });
        const X = tx + d * mix(-470, 420, seg(t, .04, .72)); if (t < .8) { rays(g, c2, X, 560, 420, .9, .12); spark(g, c2, X, 570, (t * 2.4) % .4, { n: 24, dir: PI / 2, cone: 1.6, v: 2.4, life: .4, grav: 1 }); } to.forEach(([x, y]) => { hoop(g, c, x, y + 40, 560, t, .72, .45); }); boomP(p, c, tx, 420, t, .72, .9); }; }, { c1: '255,112,34', c2: '255,214,130' }],
    /* 呂蒙：白霧裡一道水浪翻過來 */
    lumeng: [1.4, .52, (o, c, c2) => {
      const { d, tx, ty } = o; SFX.water(); o.at(.12, () => SFX.whoosh(.6)); hitAt(o, .5, () => { SFX.water(); SFX.slash(); }, 18);
      return (g, t, p) => { p.dark = .4 * env(t, .12, .9, 1.35); streak(g, c2, 640, ty + 60, 1700, 380, .75 * env(t, .15, .7, 1.2), d, { n: 60, v: .9, sz: 1.5 }); cut(g, c, tx - d * 120, ty + 90, 1500, d * -.32, t, .16, { m: d, n: .3, f: .5, a: 1.35, w: .9 }); cut(g, c2, tx, ty + 30, 1150, d * .35, t, .36, { m: -d, n: .16, f: .42, a: 1.4, w: .8 });
        pillar(g, c, tx, ty + FEET + 14, 380, 560 * outC(seg(t, .5, .72)), 1.25 * env(t - .5, .06, .35, .8)); for (const a of [.5, .62, .76]) gnd(g, c2, tx, ty, 980, t, a, .5, 1); spark(g, '190,230,255', tx, ty + FEET - 20, t - .52, { n: 90, dir: PI / 2, cone: 1.8, v: 3.6, grav: 2.3, life: .9, sz: 1.3 }); fin(g, p, c, c2, tx, ty, t, .52, 0.7, 'g', d); }; }, { c1: '70,170,255', c2: '230,246,255' }],
    /* 董卓：血霧捲起來，把對面的命抽過來 */
    dongzhuo: [1.7, .72, (o, c, c2) => {
      const { d, fx, fy } = o, K = foes(d).flatMap(([x, y], i) => Array.from({ length: 4 }, (_, j) => [x + rnd(-40, 40), y + rnd(-90, 90), .22 + j * .13 + i * .05, rnd(-70, 70)])); SFX.ctl(); o.at(.15, () => SFX.swell(.6)); K.forEach((k, i) => { if (i % 3 === 0) o.at(k[2], () => SFX.whoosh(1.2)); }); hitAt(o, .7, () => { SFX.boom(); SFX.gong(); }, 18);
      return (g, t, p) => { const e = env(t, .15, 1.2, 1.65); p.dark = .7 * e; shade(g, fx, fy, 900, 900, .4 * e); for (let i = 0; i < 9; i++) { const a = (i * .137 + t * .75) % 1, z = 1100 * (1 - a) + 220; arc(g, i % 3 ? c : c2, fx, fy - 10, z, i * 2.4 + t * d * (3 + 4 * a), .86, 1.15 * e * Math.sin(PI * a), d, 1); } for (const [x, y, a, b] of K) { beam(g, c, x, y, fx, fy + b, 86, t, a, .3, 1.25, .16); spark(g, c, x, y, t - a, { n: 18, v: 1.5, life: .5, a: 1.4 }); }
        rise(g, c, fx, fy, 340, 520, 1.3 * e, { n: 60, v: .9, sz: 1.2 }); rays(g, c, fx, fy - 30, 900, .7 * e, .2); hoop(g, c, fx, fy, 1000, t, .72, .5, 1.2); boomP(p, c, fx, fy, t, .72, .9); }; }, { c1: '225,20,45', c2: '255,150,140' }],
    /* 曹仁：一面城牆從地上升起來 */
    caoren: [1.55, .5, (o, c, c2) => {
      const { d, mine, mx, my } = o, N = 7, K = Array.from({ length: N }, (_, i) => [mx + (i - 3) * 100, .05 + Math.abs(i - 3) * .06]); K.forEach(k => hitAt(o, k[1], () => SFX.drum(), 5)); hitAt(o, .48, () => { SFX.gong(); SFX.clang(); }, 16);
      return (g, t, p) => { const e = env(t, .15, 1.05, 1.5); p.dark = .46 * e; for (const [x, a] of K) { const q = outC(seg(t, a, a + .22)); pillar(g, c, x, my + FEET + 20, 150, 640 * q, 1.0 * e); pillar(g, c2, x, my + FEET + 20, 60, 520 * q, .55 * e); } mine.forEach(([x, y]) => dome(g, '255,205,105', x, y + 14, 400, outC(seg(t, .4, 1.1)), 1.05 * env(t - .38, .1, .6, 1.1), -d)); gnd(g, c, mx, my, 1300, t, .48, .6); gnd(g, '255,215,130', mx, my, 1000, t, .58, .6); rise(g, c2, mx, my, 520, 520, e, { n: 40, v: .8 }); boomP(p, c, mx, my, t, .5, .6); }; }, { c1: '80,150,255', c2: '205,228,255' }],
    /* 張郃：四個方向都有他的影子 */
    zhanghe: [1.3, .56, (o, c, c2) => {
      const { d, tx, ty } = o, K = [[-1, -1], [1, 1], [1, -1], [-1, 1]].map(([a, b], i) => [a * d, b, .06 + i * .11]); K.forEach(k => o.at(k[2], () => { SFX.whoosh(1); SFX.slash(); })); hitAt(o, .54, () => { SFX.clang(); SFX.burst(4); }, 18);
      return (g, t, p) => { const e = env(t, .1, .8, 1.25); p.dark = .46 * e; circle(g, c, tx, ty + FEET, 640, 190, .95 * e, t * 3); for (const [a, b, s] of K) { beam(g, c, tx - a * 560, ty - b * 300, tx + a * 420, ty + b * 220, 110, t, s, .16, 1.35, .24); slit(g, c, tx - a * 460, ty - b * 240, tx + a * 380, ty + b * 200, 120, t, s, .1, .56 - s, .4, 1); cut(g, c2, tx + a * 60, ty + b * 40, 620, Math.atan2(b, a), t, s + .06, { m: a * b, n: .1, f: .26, a: 1.2 }); rise(g, c, tx - a * 300, ty - b * 90, 120, 260, .9 * env(t - s, .05, .15, .4), { n: 16, v: 1.4 }); }
        for (const s of [0, PI / 2]) cut(g, c, tx, ty, 980, s + .78, t, .5, { m: d, n: .12, f: .4 }); fin(g, p, c, c2, tx, ty, t, .56, 0.85, 's', d); }; }, { c1: '150,120,255', c2: '226,218,255' }],
    /* 黃月英：三個齒輪轉起來，木牛流馬把盾送到隊友身上 */
    huangyueying: [1.6, .74, (o, c, c2) => {
      const { d, mx, mine, to, tx, ty } = o, x = mx + d * 40, y = 270, G = '255,212,125'; SFX.anvil(); for (let i = 1; i < 6; i++) o.at(i * .1, () => SFX.tick()); o.at(.45, () => SFX.chime(4)); hitAt(o, .72, () => { SFX.clang(); SFX.burst(3); }, 12);
      return (g, t, p) => { const e = env(t, .18, 1.1, 1.55), k = outC(seg(t, 0, .4)), r = Math.floor(t * 12) * .13 + .13 * io((t * 12) % 1); p.dark = .44 * e; shade(g, x, y, 900, 700, .35 * e); circle(g, G, x, y, 430 * k, 430 * k, .95 * e, r); circle(g, c, x + d * 262, y + 74, 250 * k, 250 * k, .95 * e, -r * 1.7); circle(g, c, x - d * 236, y + 96, 210 * k, 210 * k, .85 * e, -r * 2); rays(g, G, x, y, 620, .45 * e, .2);
        mine.forEach(([a, b], i) => { beam(g, c, x, y, a, b, 100, t, .4 + i * .07, .22, 1.3); dome(g, c, a, b + 14, 390, outC(seg(t, .58 + i * .07, 1.2)), 1.05 * env(t - .56 - i * .07, .1, .4, .9), -d); }); if (to.length) { beam(g, G, x, y, tx + d * 160, ty, 130, t, .56, .18, 1.4); fin(g, p, G, c2, tx, ty, t, .74, 0.65, 's', d); } rise(g, c, x, y + 60, 700, 480, .8 * e, { n: 36, v: .6 }); }; }, { c1: '95,232,165', c2: '232,255,238' }],
    /* 袁紹：四世三公的排場，金箭從天上整片落下 */
    yuanshao: [1.7, .56, (o, c, c2) => {
      const { d, to, tx, mine } = o, K = Array.from({ length: 24 }, (_, i) => { const q = to[i % to.length]; return [q[0] + rnd(-130, 130), q[1] + FEET + rnd(-34, 34), .2 + i * .032 + rnd(0, .03)]; }); SFX.gong(); for (let i = 0; i < 6; i++) o.at(.2 + i * .11, () => SFX.arrow()); hitAt(o, .54, () => SFX.boom(), 14); hitAt(o, .84, () => SFX.clang(), 12);
      return (g, t, p) => { const e = env(t, .15, 1.15, 1.65); p.dark = .5 * e; circle(g, c, tx, 96, 1000 * outC(seg(t, 0, .4)), 230 * outC(seg(t, 0, .4)), .95 * e, t * 1.2); rays(g, c, tx, 90, 900, .6 * e, .2); mine.forEach(([x, y], i) => pillar(g, c, x, y + FEET + 10, 150, 460, .6 * env(t - i * .06, .2, .9, 1.4)));
        for (const [x, y, a] of K) { beam(g, c, x - d * 250, y - 720, x, y, 110, t, a, .16, 1.5, .26); const q = seg(t, a + .13, a + .55); if (q > 0) { ring(g, c2, x, y, 300, 88, .1 + .8 * outC(q), 1.1 * (1 - q) * (1 - q), 20); spark(g, c, x, y - 6, t - a - .13, { n: 16, dir: PI / 2, cone: 1.8, v: 2.2, grav: 1.8, life: .5 }); } } boomP(p, c, tx, 380, t, .56, .6); rise(g, c, tx, 400, 900, 640, .9 * env(t - .4, .1, .6, 1.2), { n: 50, v: .7 }); }; }, { c1: '255,200,72', c2: '255,246,215' }],
    /* 夏侯淵：三道風從遠處衝過來，每一道都帶一支箭 */
    xiahouyuan: [1.45, .5, (o, c, c2) => {
      const { d, fx, fy, to, tx, ty } = o; SFX.whoosh(.6); for (let i = 0; i < 3; i++) o.at(.2 + i * .1, () => SFX.arrow()); hitAt(o, .52, () => { SFX.slash(); SFX.burst(3); }, 16);
      return (g, t, p) => { const e = env(t, .12, .95, 1.4); p.dark = .46 * e; streak(g, c, 640, 360, 1500, 560, 1.15 * e, d, { n: 60, v: 4.4 }); circle(g, c, fx + d * 60, fy, 150, 400, .8 * env(t, .1, .4, .7), t * 4);
        to.concat(to).slice(0, 5).forEach(([x, y], i) => { const a = .18 + i * .07, y0 = fy - 60 + (i - 2) * 46, q = past(fx, y0, x, y, 520); beam(g, c2, fx - d * 200, y0, q[0], q[1], 130, t, a, .15, 1.6, .24); beam(g, c, fx - d * 200, y0, q[0], q[1], 260, t, a + .02, .18, .8, .3); }); fin(g, p, c, c2, tx, ty, t, .52, 1, 'f', d); }; }, { c1: '95,160,255', c2: '225,240,255' }],
    /* 徐庶：一劍，先收後放 */
    xushu: [1.45, .62, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o; SFX.swell(.4); hitAt(o, .62, () => { SFX.slash(); SFX.clang(); }, 18);
      return (g, t, p) => { const e = env(t, .14, 1, 1.4), k = io(seg(t, 0, .5)); p.dark = .5 * e; circle(g, c, fx, fy, 420 * (1 - k * .5), 420 * (1 - k * .5), .9 * env(t, .1, .5, .7), -t * 3); rays(g, c2, fx, fy - 20, 420, .7 * env(t, .1, .5, .65), .1); const q = past(fx, fy, tx, ty, 420); beam(g, c2, fx, fy, q[0], q[1], 210, t, .5, .12, 1.8, .22);
        slit(g, c, tx - 420, ty + 150, tx + 420, ty - 150, 170, t, .6, .07, .16, .42, 1.6); slit(g, c2, tx - 420, ty + 150, tx + 420, ty - 150, 60, t, .6, .07, .16, .42, 1.8); fin(g, p, c, c2, tx, ty, t, .64, .95, 's', d); }; }, { c1: '110,225,165', c2: '232,255,240' }],
    /* 魯肅：盟約攤開，三國的光連在一起護著自己人 */
    lusu: [1.6, .6, (o, c, c2) => {
      const { d, mine, mx } = o; SFX.gong(); o.at(.25, () => SFX.drum()); o.at(.55, () => SFX.chime(4));
      return (g, t, p) => { const e = env(t, .18, 1.1, 1.55), k = outC(seg(t, 0, .45)); p.dark = .38 * e; shade(g, mx, 330, 900, 560, .3 * e); circle(g, c, mx, 330, 760 * k, 300 * k, .8 * e, t * .8); rays(g, c2, mx, 250, 720, .5 * e, .2); mine.forEach(([x, y], i) => { const a = .3 + i * .09; pillar(g, c, x, y + FEET + 8, 170, 560, .75 * env(t - a, .1, .5, .9)); dome(g, c2, x, y + 14, 380, outC(seg(t, a, a + .6)), 1.05 * env(t - a, .1, .5, .95), -d); mine.slice(i + 1).forEach(([u, v]) => beam(g, c2, x, y - 40, u, v - 40, 80, t, a + .1, .2, 1.1, .4)); }); rise(g, c, mx, 420, 720, 480, .8 * e, { n: 40, v: .6 }); }; }, { c1: '255,130,90', c2: '255,232,190' }],
    /* 三位五星：一張大圖加上水、火、花 */
    zhenji: [1.85, .8, (o, c, c2) => big('zhenji', o, c, c2, 'w'), { c1: '150,195,255', c2: '235,245,255', pl: 'zhenji' }],
    pangtong: [1.9, .86, (o, c, c2) => big('pangtong', o, c, c2, 'f'), { c1: '255,130,45', c2: '255,232,170', pl: 'pangtong' }],
    xiaoqiao: [1.85, .8, (o, c, c2) => big('xiaoqiao', o, c, c2, 'p'), { c1: '255,110,110', c2: '255,226,190', pl: 'xiaoqiao' }],
    /* 華佗：青蓮在腳下開，藥草和光一起往上飄 */
    huatuo: [1.6, .55, (o, c, c2) => {
      const { mine, fx, fy, d } = o; SFX.heal(); o.at(.3, () => SFX.chime(5));
      return (g, t, p) => { const e = env(t, .2, 1.05, 1.55); p.dark = .34 * e; circle(g, c, fx, fy - 40, 420 * outC(seg(t, 0, .4)), 420 * outC(seg(t, 0, .4)), .7 * e, t * .9); mine.forEach(([x, y], i) => { const a = .16 + i * .08, k = outC(seg(t, a, a + .4)), q = env(t - a, .15, .75, 1.3); beam(g, c2, fx + d * 20, fy - 40, x, y, 80, t, a, .24, 1); circle(g, c, x, y + FEET, 460 * k, 142 * k, 1.15 * q, t * 1.8); circle(g, c2, x, y + FEET, 260 * k, 80 * k, .8 * q, -t * 2.4); pillar(g, c, x, y + FEET + 8, 260, 560, .85 * q); pillar(g, '255,236,170', x, y + FEET + 8, 120, 470, .5 * q); rise(g, '120,235,130', x, y - 10, 230, 460, 1.2 * q, { n: 40, v: .55, k: 1, sz: 1.5 }); rise(g, '255,244,190', x, y - 10, 190, 440, q, { n: 26, v: .9 }); hoop(g, c, x, y, 640, t, .55 + i * .06, .55, .9); }); boomP(p, c, fx, fy, t, .55, .4); }; }, { c1: '95,238,150', c2: '225,255,225' }],

    /* 樂進：三級跳，第一個跳上城頭 */
    yuejin: [1.2, .6, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o, K = [0, 1, 2, 3].map(i => [mix(fx, tx, (i + .5) / 4.4), .04 + i * .1, 220 + 120 * i]); K.forEach(k => hitAt(o, k[1], () => SFX.drum(), 5)); hitAt(o, .56, () => { SFX.slash(); SFX.clang(); }, 18);
      return (g, t, p) => { p.dark = .42 * env(t, .08, .75, 1.15); K.forEach(([x, a, h], i) => { pillar(g, i % 2 ? c2 : c, x, fy + FEET + 10, 150, h * outC(seg(t, a, a + .12)), 1.2 * env(t - a, .05, .2, .5)); gnd(g, c, x, fy, 400, t, a, .36, 1); }); beam(g, c2, fx + d * 40, fy + 30, tx + d * 260, ty - 40, 130, t, .4, .17, 1.4); cut(g, c, tx, ty, 860, d * -.6, t, .52, { m: d }); cut(g, c, tx, ty, 700, d * 1, t, .6, { m: -d }); fin(g, p, c, c2, tx, ty, t, .6, 0.8, 'f', d); }; }, { c1: '255,145,60', c2: '255,232,195' }],
    /* 廖化：大旗一揮，全隊跟上 */
    liaohua: [1.3, .46, (o, c, c2) => {
      const { d, mine, mx, my } = o; SFX.drum(); o.at(.14, () => SFX.drum()); hitAt(o, .42, () => { SFX.gong(); SFX.whoosh(.5); }, 10);
      return (g, t, p) => { p.dark = .38 * env(t, .12, .8, 1.25); mine.forEach(([x, y], i) => { pillar(g, c, x, y + FEET + 10, 210, 640, .95 * env(t - .06 * i, .12, .55, 1.15)); gnd(g, c2, x, y, 520, t, .1 + i * .07, .55, 1); }); for (let i = 0; i < 5; i++) beam(g, i % 2 ? c2 : c, mx - d * 360, my - 150 + i * 72, mx + d * 1150, my - 150 + i * 72 + (i - 2) * 34, 96, t, .34 + i * .035, .32, 1.2); cut(g, c, mx + d * 260, my, 1050, d * .1, t, .32, { m: d, n: .2, f: .4, w: .9 }); streak(g, c, 640, my, 1600, 340, .8 * env(t, .3, .7, 1.1), d, { n: 40, v: 2 }); boomP(p, c, mx, my, t, .46, .5); }; }, { c1: '80,215,130', c2: '222,255,225' }],
    /* 凌統：一刀紅、一刀藍 */
    lingtong: [1.1, .36, (o, c, c2) => {
      const { d, tx, ty } = o; SFX.slash(); o.at(.12, () => SFX.slash()); hitAt(o, .34, () => { SFX.clang(); SFX.burst(3); }, 16); o.at(.44, () => SFX.slash());
      return (g, t, p) => { p.dark = .4 * env(t, .06, .65, 1.05); cut(g, c, tx, ty, 880, d * -.78, t, .04, { m: d, f: .4 }); cut(g, c2, tx, ty, 880, d * .78, t, .14, { m: -d, f: .4 }); beam(g, c, tx - d * 700, ty - 60, tx + d * 380, ty + 20, 90, t, .02, .2, 1.1); beam(g, c2, tx - d * 700, ty + 70, tx + d * 380, ty - 20, 90, t, .1, .2, 1.1); fin(g, p, c, W, tx, ty, t, .36, 0.8, 's', d); cut(g, c, tx, ty, 1080, d * 2.2, t, .38, { m: d, f: .36 }); cut(g, c2, tx, ty, 1080, d * -2.2, t, .42, { m: -d, f: .36 }); }; }, { c1: '255,72,58', c2: '90,185,255' }],
    /* 張角：黃天符陣掛在天上，雷一道一道劈下來 */
    zhangjiao: [2, .5, (o, c, c2) => {
      const { tx, ty, d, to } = o, h = 840, f = ty + FEET + 24, x = mix(640, tx, .86), Y = '255,218,96'; SFX.ctl(); o.at(.05, () => SFX.swell(.4)); hitAt(o, .34, () => { SFX.thunder(); SFX.boom(); }, 24); o.at(.75, () => SFX.thunder());
      return (g, t, p) => { const e = env(t, .15, 1.4, 1.95), k = outC(seg(t, 0, .34)); p.dark = .6 * e; circle(g, Y, x, 92, 1150 * k, 270 * k, 1.1 * e, t * .9); circle(g, c, x, 92, 640 * k, 150 * k, .9 * e, -t * 1.5); flip(g, 'lances', x, f - .3 * h, h, t / 1.85, { fx: d, gain: .95, sm: .25 }); if (t > .34) to.forEach(([a, b], i) => bolt(g, c, x + (a - x) * .5, 110, a, b + FEET, 230, 1.15 * (.5 + .5 * Math.sin(t * 38 + i * 2)) * (1 - seg(t, .9, 1.3)), i * 2.7));
        ring(g, Y, x, f, 1500, 430, .1 + .82 * outC(seg(t, .34, .95)), t > .34 ? 1.2 * Math.pow(1 - seg(t, .34, .95), 2) : 0, 26); rise(g, Y, x, ty, 900, 640, env(t - .3, .1, 1, 1.5), { n: 50, v: .5, k: 1, sz: 1.3 }); boomP(p, Y, x, ty, t, .34, 1); }; }, { c1: '176,120,255', c2: '255,232,150', fl: ['lances'] }],
    /* 于禁：軍令一下，盾牌排成一線 */
    yujin: [1.25, .42, (o, c, c2) => {
      const { d, mine, mx, my } = o; mine.forEach((m, i) => hitAt(o, .08 + i * .1, () => SFX.clang(), 5)); hitAt(o, .4, () => SFX.gong(), 8);
      return (g, t, p) => { p.dark = .36 * env(t, .1, .75, 1.2); mine.forEach(([x, y], i) => { const a = .06 + i * .1; dome(g, c, x, y + 14, 420 + 60 * Math.exp(-(t - a) * 9), outC(seg(t, a, a + .7)), 1.15 * env(t - a, .06, .6, 1.1), -d); gnd(g, c2, x, y, 480, t, a, .45, 1); pop(g, c2, x + d * 150, y, t, a + .02, .4); }); beam(g, c2, mx - d * 420, my + 60, mx + d * 520, my + 60, 90, t, .3, .2, 1); boomP(p, c, mx, my, t, .42, .4); }; }, { c1: '140,185,240', c2: '232,242,255' }],
    /* 周倉：大刀往前一插，擋在主公前面 */
    zhoucang: [1.25, .34, (o, c, c2) => {
      const { d, mx, my, fx, fy } = o, x = fx + d * 175; SFX.whoosh(.5); hitAt(o, .3, () => { SFX.clang(); SFX.boom(); }, 16);
      return (g, t, p) => { p.dark = .42 * env(t, .1, .75, 1.2); beam(g, c, x - d * 60, -140, x, fy + FEET, 250, t, .14, .15, 1.6, .5); beam(g, c2, x - d * 60, -140, x, fy + FEET, 90, t, .14, .13, 1.5, .5); if (t > .3) { rays(g, c, x, fy + 60, 640, 1.1 * Math.exp(-(t - .3) * 7), .1); spark(g, c2, x, fy + FEET, t - .3, { n: 60, dir: PI / 2, cone: 2.4, v: 2.8, grav: 1.8, life: .8 }); } gnd(g, c, x, fy, 900, t, .3, .5); dome(g, c, fx, fy + 14, 440, outC(seg(t, .34, 1)), 1.15 * env(t - .32, .08, .5, .9), -d); boomP(p, c, x, fy, t, .3, .6); }; }, { c1: '60,215,140', c2: '225,255,235' }],
    /* 丁奉：大雪裡貼身短刀 */
    dingfeng: [1.3, .52, (o, c, c2) => {
      const { d, tx, ty } = o, K = Array.from({ length: 6 }, (_, i) => [rnd(-60, 60), rnd(-70, 60), .12 + i * .07, rnd(-2.6, 2.6), i % 2 ? 1 : -1]); SFX.whoosh(.4); K.forEach(k => o.at(k[2], () => SFX.slash())); hitAt(o, .52, () => { SFX.glass(); SFX.clang(); }, 14);
      return (g, t, p) => { const e = env(t, .12, .85, 1.25); p.dark = .46 * e; p.sat = .8; rise(g, W, 640, 330, 1500, 840, 1.25 * e, { n: 170, v: -.5, sz: 1.35, dx: -d * .7 }); streak(g, c2, 640, 330, 1600, 420, .4 * e, -d, { n: 30, v: 1.4 }); for (const [x, y, a, r, m] of K) cut(g, m > 0 ? c : c2, tx + x, ty + y, 660, r, t, a, { m, n: .09, f: .5, a: 1.4, w: .62 }); fin(g, p, c, c2, tx, ty, t, .52, 0.75, 'g', d); ring(g, c2, tx, ty + FEET, 700, 200, .72, .8 * env(t - .5, .1, .3, .7), 14); rise(g, c2, tx, ty + 40, 420, 460, 1.3 * env(t - .5, .08, .3, .75), { n: 60, v: .9, sz: 1.4 }); }; }, { c1: '150,215,255', c2: '240,250,255' }],
    /* 華雄：黑紅色的殺氣，一刀劈到底 */
    huaxiong: [1.3, .52, (o, c, c2) => {
      const { d, fx, fy } = o, x = fx + d * 190; SFX.gong(); o.at(.15, () => SFX.fire()); hitAt(o, .5, () => { SFX.slash(); SFX.boom(); }, 22);
      return (g, t, p) => { const e = env(t, .12, .8, 1.25); p.dark = .64 * e; [[0, 470, 740, 0], [-110, 300, 500, 2], [112, 310, 520, 4]].forEach(([dx, w, h, s], i) => flame(g, c, fx + dx, fy + FEET + 18, w, h * outC(seg(t, i * .04, .3 + i * .04)), 1.25 * e, s)); hoop(g, c, fx, fy, 900, t, .06, .45); rise(g, c, fx, fy, 280, 520, 1.2 * e, { n: 46, v: 1.2 }); cut(g, c, x, fy - 20, 1200, d * -.35, t, .46, { m: d, n: .15, f: .42, a: 1.7, w: .8 }); if (t > .48) flip(g, 'rend', x, fy, 640, (t - .48) / .5, { rot: d * .5, fx: d, c, gain: 1.2 }); boomP(p, c, x, fy, t, .52, .9); spark(g, c2, x, fy, t - .52, { n: 70, v: 2.8, a: 1.6, life: .8 }); }; }, { c1: '255,42,34', c2: '255,190,150', fl: ['rend'] }],
    /* 徐晃：貼地一斧，糧草全部割斷 */
    xuhuang: [1.3, .46, (o, c, c2) => {
      const { d, tx, ty } = o; SFX.whoosh(.5); hitAt(o, .42, () => { SFX.slash(); SFX.clang(); }, 20); o.at(.55, () => SFX.boom());
      return (g, t, p) => { p.dark = .44 * env(t, .1, .8, 1.25); cut(g, c, tx, ty + 120, 1700, d * -.06, t, .26, { m: d, n: .2, f: .46, a: 1.6, w: .8 }); beam(g, c2, tx - d * 760, ty + 96, tx + d * 620, ty + 96, 100, t, .28, .2, 1.3, .3); if (t > .42) { flip(g, 'rend', tx, ty + 60, 560, (t - .42) / .5, { rot: 1.4, fx: d, gain: 1.05 }); spark(g, '255,214,110', tx, ty + 100, t - .44, { n: 110, dir: PI / 2, cone: 2.2, v: 3.4, grav: 1.5, life: 1, sz: 1.15 }); } rise(g, '255,205,95', tx, ty, 820, 560, 1.1 * env(t - .4, .1, .4, .85), { n: 60, v: -.5, k: 1, sz: 1.1 }); gnd(g, c, tx, ty, 1200, t, .44, .5); fin(g, p, c, c2, tx, ty + 60, t, .46, 0.85, 'g', d); }; }, { c1: '105,180,255', c2: '255,240,200', fl: ['rend'] }],
    /* 龐德：抬著棺材上戰場，天地只剩黑白 */
    pangde: [1.55, .6, (o, c, c2) => {
      const { d, fx, fy } = o, x = fx + d * 230; SFX.gong(); o.at(.3, () => SFX.gong()); hitAt(o, .58, () => { SFX.slash(); SFX.boom(); }, 20);
      return (g, t, p) => { const e = env(t, .15, 1, 1.5); p.dark = .74 * e; p.sat = .15; pillar(g, c2, fx, fy + FEET + 10, 330, 760, .95 * e); rise(g, c, 640, 420, 1500, 700, 1.1 * e, { n: 90, v: .4, sz: 1.3 }); for (const s of [-1, 1]) pillar(g, c, fx + s * 210, fy + FEET, 90, 520, .5 * e); hoop(g, c, fx, fy, 1000, t, .06, .6, .9); hoop(g, c, fx, fy, 800, t, .3, .5, .8); beam(g, c2, x - d * 620, fy + 40, x + d * 900, fy - 60, 130, t, .5, .14, 1.4, .3); cut(g, c2, x, fy, 1350, d * -.2, t, .52, { m: d, n: .14, f: .5, a: 1.7, w: .85 }); boomP(p, c2, x, fy, t, .6, .8); }; }, { c1: '205,215,232', c2: '255,255,255' }],
    /* 馬岱：全黑，一條線，然後才裂開 */
    madai: [1.2, .58, (o, c, c2) => {
      const { d, tx, ty } = o; SFX.tick(); o.at(.14, () => SFX.slash()); hitAt(o, .56, () => { SFX.clang(); SFX.burst(5); }, 22);
      return (g, t, p) => { p.dark = .82 * env(t, .05, .66, 1.12); beam(g, c, tx - d * 1100, ty + 150, tx + d * 900, ty - 130, 120, t, .12, .08, 1.2, .12); slit(g, c2, tx - d * 1000, ty + 136, tx + d * 800, ty - 116, 56, t, .12, .06, .4, .3, 1.7); slit(g, c, tx - d * 1000, ty + 136, tx + d * 800, ty - 116, 210, t, .13, .07, .38, .35, .75); if (t > .56) { flip(g, 'rend', tx, ty, 720, (t - .56) / .5, { rot: d * -.14 + 1.45, fx: d, gain: 1.3 }); cut(g, c, tx, ty, 1700, d * -.14, t, .56, { m: d, n: .07, f: .42, a: 1.6, w: .7 }); } fin(g, p, c, c2, tx, ty, t, .58, 0.95, 's', d); }; }, { c1: '150,205,255', c2: '245,250,255', fl: ['rend'] }],
    /* 關平：父親的刀影在前，自己的刀跟在後面 */
    guanping: [1.2, .46, (o, c, c2) => {
      const { d, tx, ty } = o; SFX.whoosh(.6); o.at(.22, () => SFX.slash()); hitAt(o, .44, () => { SFX.slash(); SFX.clang(); }, 18);
      return (g, t, p) => { p.dark = .42 * env(t, .1, .7, 1.15); streak(g, c, 640, ty, 1500, 340, .8 * env(t, .1, .5, .9), d, { n: 36, v: 1.8 }); cut(g, c, tx - d * 40, ty - 40, 1350, d * -.55, t, .16, { m: d, n: .22, f: .5, a: 1.2, w: .82 }); cut(g, c2, tx, ty + 10, 820, d * -.55, t, .32, { m: d, n: .14, f: .4, a: 1.5 }); cut(g, c, tx - d * 20, ty, 1250, d * .7, t, .42, { m: -d, n: .16, f: .4, a: 1.15, w: .82 }); cut(g, c2, tx, ty, 760, d * .7, t, .5, { m: -d, n: .12, f: .34, a: 1.4 }); fin(g, p, c, c2, tx, ty, t, .46, 0.8, 'f', d); }; }, { c1: '60,220,130', c2: '215,255,225' }],
    /* 黃蓋：先打自己，再把火船撞過去 */
    huanggai: [1.75, .84, (o, c, c2) => {
      const { d, fx, fy, tx, ty, to } = o, K = [0, 1, 2].map(i => [.02 + i * .09, rnd(-2, 2), i % 2 ? 1 : -1]); K.forEach(k => hitAt(o, k[0], () => SFX.slash(), 6)); o.at(.3, () => SFX.fire()); o.at(.45, () => SFX.whoosh(.4)); hitAt(o, .82, () => { SFX.boom(); SFX.fire(); }, 26);
      return (g, t, p) => { p.dark = .5 * env(t, .1, 1.2, 1.7); for (const [a, r, m] of K) cut(g, '255,50,40', fx, fy, 420, r, t, a, { m, n: .08, f: .22 }); const q = io(seg(t, .26, .82)), X = mix(fx + d * 60, tx, q), e = env(t, .3, .76, .92); if (t > .22 && t < .95) { [[0, 420, 600], [-d * 130, 340, 450], [-d * 250, 270, 310], [d * 100, 300, 390]].forEach(([dx, w, h], i) => flame(g, c, X + dx, ty + FEET + 24, w, h, 1.3 * e, i * 2.3 + t * .4)); streak(g, c2, X - d * 240, ty + 90, 520, 170, e, d, { n: 26, v: 2 }); beam(g, c2, X - d * 520, ty + FEET, X + d * 120, ty + FEET, 90, t, .3, .5, .8); }
        to.forEach(([x, y], i) => { const a = .84 + i * .05; flame(g, c, x, y + FEET + 20, 440, 660 * outC(seg(t, a, a + .2)), 1.35 * env(t - a, .06, .45, .85), i * 3 + 1); gnd(g, c, x, y, 760, t, a, .5); }); fin(g, p, c, c2, tx, ty, t, .84, 1.05, 'u', d); rise(g, '255,190,90', tx, ty, 900, 620, 1.2 * env(t - .82, .08, .5, .9), { n: 60, v: 1 }); }; }, { c1: '255,112,34', c2: '255,220,140' }],
    /* 程普：一口大鐘罩住全隊 */
    chengpu: [1.35, .4, (o, c, c2) => {
      const { d, mx, my, mine } = o; hitAt(o, .1, () => SFX.gong(), 8); o.at(.42, () => SFX.gong());
      return (g, t, p) => { const e = env(t, .12, .85, 1.3); p.dark = .38 * e; dome(g, c, mx, my + 30, 880 + 60 * Math.exp(-t * 7), outC(seg(t, .08, .95)), 1.0 * e, -d); for (const a of [.1, .42]) { hoop(g, c, mx, my, 1250, t, a, .6, .9); gnd(g, c2, mx, my, 1200, t, a, .6, 1); } circle(g, c, mx, my + FEET, 860, 250, .9 * e, t * 1.2); mine.forEach(([x, y]) => pillar(g, c, x, y + FEET + 8, 160, 520, .5 * e)); rise(g, c2, mx, my, 560, 520, .9 * e, { n: 40, v: .6 }); boomP(p, c, mx, my, t, .4, .4); }; }, { c1: '255,176,84', c2: '255,236,200' }],
    /* 顏良：槍尖一口氣點出八朵槍花 */
    yanliang: [1.15, .5, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o, K = Array.from({ length: 8 }, (_, i) => [fy + (i * 5 % 8 - 3.5) * 58, .04 + i * .05, rnd(-70, 70)]); K.forEach((k, i) => o.at(k[1] + .06, () => (i % 2 ? SFX.clang() : SFX.whoosh(1.3)))); hitAt(o, .48, () => { SFX.clang(); SFX.boom(); }, 20);
      return (g, t, p) => { p.dark = .44 * env(t, .06, .7, 1.1); for (const [y, a, y2] of K) { const [x1, y1] = past(fx + d * 60, y, tx, ty + y2, 260); beam(g, c, fx + d * 60, y, x1, y1, 74, t, a, .13, 1.35, .14); pop(g, c2, tx + y2 * .6, ty + y2, t, a + .1, .4); } beam(g, c2, fx, fy, tx + d * 620, ty, 210, t, .4, .14, 1.5, .3); for (let i = 0; i < 3; i++) { const s = seg(t, .46 + i * .05, .9 + i * .05); if (s > 0) ring(g, c, tx - d * (180 - i * 150), ty, 60 + 170 * s, 220 + 420 * s, .84, 1.05 * (1 - s), 26); } fin(g, p, c, c2, tx, ty, t, .5, 0.95, 'f', d); }; }, { c1: '255,205,80', c2: '255,248,215' }],
    /* 文醜：虎爪左右各撕一次 */
    wenchou: [1.2, .3, (o, c, c2) => {
      const { d, tx, ty } = o; hitAt(o, .1, () => { SFX.slash(); SFX.slash(); }, 12); hitAt(o, .38, () => { SFX.slash(); SFX.clang(); }, 20);
      return (g, t, p) => { p.dark = .5 * env(t, .06, .75, 1.15); for (let i = 0; i < 4; i++) { const k = i - 1.5; cut(g, c, tx + k * 82, ty + k * 14, 800, d * .95, t, .08 + i * .025, { m: d, n: .13, f: .32, a: 1.35, w: .6 }); cut(g, i % 2 ? c2 : c, tx + k * 86, ty - k * 14, 900, d * -.95, t, .36 + i * .025, { m: -d, n: .13, f: .36, a: 1.4, w: .6 }); } fin(g, p, c, c2, tx, ty, t, .42, 0.9, 's', d); pop(g, c, tx, ty, t, .14, .8); spark(g, c, tx, ty, t - .4, { n: 60, v: 2.8, life: .8, a: 1.5, sz: 1.2 }); }; }, { c1: '255,125,40', c2: '255,226,170' }],
    /* 關興：先直劈，再橫掃，畫出一個十字 */
    guanxing: [1.15, .42, (o, c, c2) => {
      const { d, tx, ty } = o; SFX.whoosh(.7); hitAt(o, .16, () => SFX.slash(), 10); hitAt(o, .4, () => { SFX.slash(); SFX.clang(); }, 18);
      return (g, t, p) => { p.dark = .42 * env(t, .08, .7, 1.1); beam(g, c, tx, ty - 620, tx, ty + 420, 190, t, .06, .14, 1.3, .2); slit(g, c, tx, ty - 520, tx, ty + 330, 190, t, .08, .1, .3, .5, 1.25); beam(g, c2, tx - d * 900, ty, tx + d * 700, ty, 190, t, .32, .13, 1.3, .2); slit(g, c2, tx - d * 620, ty, tx + d * 560, ty, 190, t, .34, .09, .12, .5, 1.35); cut(g, c, tx, ty, 900, d * .1, t, .34, { m: d, n: .13, f: .4 }); pop(g, c2, tx, ty, t, .16, .7); fin(g, p, c, c2, tx, ty, t, .42, 0.8, 's', d); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; beam(g, c, tx, ty, tx + Math.cos(a) * 420, ty + Math.sin(a) * 420, 70, t, .42, .16, 1, .24); } }; }, { c1: '95,235,165', c2: '235,255,242' }],
    /* 周泰：身上的刀疤一條一條亮起來，然後爆開 */
    zhoutai: [1.4, .7, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o, K = Array.from({ length: 7 }, (_, i) => [rnd(-70, 70), rnd(-110, 90), rnd(-.9, .9) + (i % 2 ? PI : 0), .04 + i * .055]); K.forEach((k, i) => { if (i % 2 === 0) o.at(k[3], () => SFX.slash()); }); hitAt(o, .46, () => { SFX.gong(); SFX.boom(); }, 16); hitAt(o, .68, () => { SFX.slash(); SFX.clang(); }, 20);
      return (g, t, p) => { p.dark = .58 * env(t, .08, .95, 1.35); for (const [x, y, a, s] of K) { const X = Math.cos(a) * 130, Y = Math.sin(a) * 130; slit(g, c, fx + x - X, fy + y - Y, fx + x + X, fy + y + Y, 62, t, s, .08, .5 - s, .5, 1.5 + 1.2 * aft(t, .44, 6)); } if (t > .44) { rays(g, c, fx, fy, 1000, 1.2 * Math.exp(-(t - .46) * 6), .1); hoop(g, c, fx, fy, 1100, t, .46, .45, 1.2); gnd(g, c2, fx, fy, 900, t, .46, .5); } rise(g, c, fx, fy, 280, 500, 1.3 * env(t - .2, .2, .6, 1), { n: 50, v: 1.3 }); beam(g, c2, fx + d * 60, fy, tx + d * 300, ty, 140, t, .56, .13, 1.3); cut(g, c, tx, ty, 1050, d * -.5, t, .64, { m: d, a: 1.6, f: .4 }); fin(g, p, c, c2, tx, ty, t, .7, 0.9, 'f', d); }; }, { c1: '255,50,58', c2: '255,205,190' }]
  };

  /* ================= 學來的戰法 =================
   * 名字前面加 t_。比招牌短一點，指揮戰法開場就演 */
  const line3 = (o, n) => { const l = []; for (let i = 0; i < n; i++) l.push(o.to[i % o.to.length]); return l; };
  const T = {
    /* 水淹七軍：大浪從自己這邊推過去，把對面整排蓋掉 */
    shuiyan: [2, .82, (o, c, c2) => {
      const { d, tx, ty, to } = o, K = Array.from({ length: 6 }, (_, i) => [i * 120, rnd(-30, 30), 1500 + i * 60, rnd(-.12, .12)]); SFX.water(); o.at(.3, () => SFX.water()); o.at(.2, () => SFX.swell(.5)); hitAt(o, .78, () => { SFX.water(); SFX.boom(); }, 24);
      return (g, t, p) => { const q = seg(t, 0, .84), X = mix(640 - d * 1250, tx + d * 60, Math.pow(q, 1.15)), e = env(t, .12, 1.15, 1.9), f = 1 - seg(t, .95, 1.35); p.dark = .5 * e; streak(g, c, 640, 520, 1700, 210, 1.2 * env(t, .1, 1, 1.6), d, { n: 70, v: 1.8, sz: 1.5 }); if (f > 0) { K.forEach(([b, y, z, r], i) => arc(g, i % 3 ? c : c2, X - d * b, 400 + i * 34 + y + 18 * Math.sin(t * 9 + i), z, d * (-.42 + r), .62, (.92 - i * .1) * f * seg(t, 0, .1), d, .85)); for (let i = 0; i < 5; i++) pillar(g, i % 2 ? c2 : c, X - d * (i * 95 - 60), 610, 230, 420 - i * 40, .5 * f); spark(g, c2, X + d * 90, 380, (t * 1.9) % .6, { n: 60, dir: d > 0 ? .7 : PI - .7, cone: 1.6, v: 3, grav: 2.4, life: .6, sz: 1.3, a: 1.5 * f }); }
        to.forEach(([x, y], i) => { const a = .8 + i * .05; pillar(g, c, x, y + FEET + 14, 340, 620 * outC(seg(t, a, a + .2)), 1.3 * env(t - a, .05, .35, .85)); for (const b of [0, .14, .3]) gnd(g, c2, x, y, 760, t, a + b, .55, 1); spark(g, '200,235,255', x, y + FEET - 20, t - a, { n: 70, dir: PI / 2, cone: 1.7, v: 3.6, grav: 2.3, life: .95, sz: 1.3 }); }); boomP(p, c, tx, 420, t, .82, .8); }; }, { c1: '56,146,255', c2: '212,240,255' }],
    /* 八門金鎖：八道金門圍住一個人，往中間收 */
    bamen: [1.75, .86, (o, c, c2) => {
      const { tx, ty, d } = o, f = ty + FEET; for (let i = 0; i < 8; i++) hitAt(o, .05 + i * .06, () => SFX.drum(), 4); hitAt(o, .82, () => { SFX.gong(); SFX.clang(); }, 20);
      return (g, t, p) => { const e = env(t, .15, 1.2, 1.7), k = io(seg(t, .56, .84)), R = mix(1, .3, k); p.dark = .54 * e; circle(g, c, tx, f, 860 * mix(1, .5, k), 252 * mix(1, .5, k), 1.15 * e, d * t * 1.3); circle(g, c2, tx, f, 460, 135, .6 * e, -d * t * 2); const L = Array.from({ length: 8 }, (_, i) => { const a = i * TAU / 8 + t * .5 * d; return [Math.cos(a), Math.sin(a), .05 + i * .06]; }).sort((a, b) => a[1] - b[1]);
        for (const [x, y, a] of L) { const q = outC(seg(t, a, a + .16)); pillar(g, c, tx + x * 370 * R, f + y * 108 * R + 8, 130, 460 * q, 1.2 * e); pillar(g, c2, tx + x * 370 * R, f + y * 108 * R + 8, 44, 380 * q, .8 * e); } if (t > .8) { hoop(g, c2, tx, ty, 780, t, .84, .45, 1.1); fin(g, p, c, c2, tx, ty, t, .86, .8, 'u', d); } }; }, { c1: '255,196,72', c2: '255,244,206' }],
    /* 鐵騎衝陣：馬蹄一路踏過去，塵土捲起來 */
    chongzhen: [1.3, .52, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o, K = Array.from({ length: 10 }, (_, i) => [mix(fx, tx, i / 9), (i % 2 ? 20 : -16), .02 + i * .045]); K.forEach((k, i) => { if (i % 2 === 0) o.at(k[2], () => SFX.drum()); }); hitAt(o, .5, () => { SFX.clang(); SFX.boom(); }, 24);
      return (g, t, p) => { p.dark = .44 * env(t, .08, .8, 1.25); for (const [x, y, a] of K) { gnd(g, c, x, fy + y, 330, t, a, .36, 1.15); spark(g, '225,190,140', x, fy + FEET + y, t - a, { n: 18, dir: PI / 2, cone: 1.9, v: 1.9, grav: 1.4, life: .5, sz: 1.3 }); } rise(g, '205,165,115', mix(fx, tx, seg(t, 0, .5)), 560, 520, 190, 1.2 * env(t, .08, .6, 1), { n: 60, v: .8, sz: 1.5, dx: -d * .8 });
        for (let i = 0; i < 5; i++) beam(g, i % 2 ? c2 : c, fx - d * 260, fy - 60 + i * 52, tx + d * 520, ty - 60 + i * 52, 120, t, .1 + i * .05, .3, 1.15, .2); beam(g, c2, fx - d * 200, fy + 20, tx + d * 460, ty + 10, 230, t, .3, .2, 1.3, .24); fin(g, p, c, c2, tx, ty, t, .52, 1.05, 'f', d); }; }, { c1: '255,158,72', c2: '255,236,204' }],
    /* 反間計：耳語從一個人傳到另一個人，兩邊頭上都轉起疑心 */
    fanjian: [1.6, .74, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o, B = foes(d).find(q => Math.hypot(q[0] - tx, q[1] - ty) > 80) || [tx + d * 200, ty - 60]; SFX.ctl(); o.at(.28, () => SFX.whoosh(1.2)); o.at(.5, () => SFX.whoosh(1.4)); hitAt(o, .72, () => { SFX.ctl(); SFX.burst(3); }, 12);
      return (g, t, p) => { const e = env(t, .15, 1.1, 1.55); p.dark = .6 * e; beam(g, c, fx, fy - 60, B[0], B[1] - 60, 120, t, .06, .24, 1.3); slit(g, c2, B[0], B[1] - 60, tx, ty - 60, 70, t, .34, .14, .5, .3, 1.1); beam(g, c, tx, ty - 60, B[0], B[1] - 60, 90, t, .52, .16, 1.2); [[tx, ty, .42], B.concat(.26)].forEach(([x, y, a], i) => { const k = outC(seg(t, a, a + .3)); circle(g, i ? c2 : c, x, y - 190, 210 * k, 210 * k, 1.05 * e, (i ? -1 : 1) * t * 5); circle(g, c, x, y + FEET, 420 * k, 124 * k, .9 * e, t * 3); rise(g, c, x, y - 20, 200, 380, 1.1 * env(t - a, .1, .6, 1), { n: 34, v: .8, sz: 1.4 }); }); fin(g, p, c, c2, tx, ty, t, .74, .75, 's', d); }; }, { c1: '186,84,255', c2: '242,212,255' }],
    /* 借東風：風起，火星全部往對面飄 */
    jiedongfeng: [1.6, .5, (o, c, c2) => {
      const { d, fx, fy } = o; SFX.swell(.6); o.at(.1, () => SFX.whoosh(.35)); o.at(.4, () => SFX.whoosh(.3)); o.at(.5, () => SFX.gong());
      return (g, t, p) => { const e = env(t, .18, .95, 1.55); p.dark = .34 * e; circle(g, c, fx, fy - 170, 300 * outC(seg(t, 0, .35)), 300 * outC(seg(t, 0, .35)), .95 * e, d * t * 4); streak(g, c, 640, 300, 1800, 330, 1.15 * e, d, { n: 80, v: 2.2, sz: 1.35 }); streak(g, '255,170,80', 640, 430, 1800, 300, .9 * e, d, { n: 50, v: 1.6, sz: 1.1 }); rise(g, '255,150,60', 640, 400, 1500, 760, 1.2 * e, { n: 90, v: .5, sz: 1.2, dx: d * 1.6 }); for (let i = 0; i < 4; i++) { const a = .08 + i * .13; cut(g, i % 2 ? c2 : c, mix(260, 1020, i / 3), 300 + (i % 2) * 90, 900, d * (-.2 + i * .12), t, a, { m: d, n: .3, f: .4, a: .95, w: .95 }); } }; }, { c1: '110,232,200', c2: '232,255,246' }],
    /* 望梅止渴：梅花落在全隊身上 */
    wangmei: [1.5, .46, (o, c, c2) => {
      const { mine, mx, my, d } = o; SFX.chime(4); o.at(.3, () => SFX.heal());
      return (g, t, p) => { const e = env(t, .18, .95, 1.45); p.dark = .28 * e; mine.forEach(([x, y], i) => { pillar(g, c, x, y + FEET + 8, 250, 600, .46 * env(t - i * .07, .15, .7, 1.2)); gnd(g, c2, x, y, 560, t, .12 + i * .07, .6, 1); }); rise(g, c, mx, my - 30, 680, 680, 1.45 * e, { n: 130, v: -.42, k: 1, sz: 1.8, dx: d * .4 }); rise(g, c2, mx, my, 520, 520, e, { n: 30, v: .7 }); rays(g, c2, mx, 40, 900, .4 * e, .2); boomP(p, c, mx, my, t, .46, .35); }; }, { c1: '255,86,112', c2: '255,226,214' }],
    /* 義薄雲天：雲開了，金光一道一道照在兄弟身上 */
    yiboyuntian: [1.6, .52, (o, c, c2) => {
      const { mine, mx, my } = o; SFX.gong(); o.at(.2, () => SFX.chime(5)); hitAt(o, .5, () => SFX.boom(), 8);
      return (g, t, p) => { const e = env(t, .18, 1.05, 1.55), k = outC(seg(t, 0, .4)); p.dark = .4 * e; circle(g, c, mx, 78, 980 * k, 220 * k, 1.05 * e, t * .9); rays(g, c, mx, 70, 1100, .6 * e, .2); mine.forEach(([x, y], i) => { const a = .18 + i * .08; beam(g, c2, mix(mx, x, .5), -60, x, y + FEET, 190, t, a, .18, 1.35, .3); pillar(g, c, x, y + FEET + 10, 230, 720, 1.05 * env(t - a - .1, .08, .6, 1.05)); gnd(g, c, x, y, 640, t, a + .16, .55, 1.1); }); for (let i = 0; i < 2; i++) slit(g, c2, mine[i % mine.length][0], my + 40, mine[(i + 1) % mine.length][0], my + 40, 60, t, .5, .12, .3, .3, .9); rise(g, c, mx, my, 620, 600, 1.1 * e, { n: 50, v: .7 }); boomP(p, c, mx, my, t, .52, .55); }; }, { c1: '255,200,82', c2: '255,247,220' }],
    /* 奇襲：全隊拖出殘影 */
    qixi: [1.15, .36, (o, c, c2) => {
      const { d, mine } = o; mine.forEach((m, i) => o.at(.04 + i * .07, () => SFX.whoosh(1.1)));
      return (g, t, p) => { const e = env(t, .08, .6, 1.1); p.dark = .56 * e; mine.forEach(([x, y], i) => { const a = .04 + i * .07; for (let j = 0; j < 4; j++) slit(g, j % 2 ? c2 : c, x - d * 260, y - 90 + j * 56, x + d * (420 + j * 40), y - 90 + j * 56, 54, t, a + j * .03, .12, .12, .4, 1.15); beam(g, c2, x - d * 300, y, x + d * 620, y, 150, t, a, .2, 1.15); gnd(g, c, x, y, 460, t, a, .4, 1); }); streak(g, c, 640, 400, 1700, 340, e, d, { n: 60, v: 3 }); }; }, { c1: '120,150,255', c2: '226,234,255' }],
    /* 焚城：火球從天上砸進城裡 */
    fencheng: [1.85, .62, (o, c, c2) => {
      const { d, to, tx } = o, K = line3(o, 7).map((q, i) => [q[0] + rnd(-110, 110), q[1] + FEET + rnd(-20, 24), .1 + i * .1, rnd(0, 9)]); K.forEach((k, i) => { o.at(k[2], () => SFX.whoosh(.5)); hitAt(o, k[2] + .22, () => (i % 2 ? SFX.boom() : SFX.fire()), 10); });
      return (g, t, p) => { const e = env(t, .15, 1.25, 1.8); p.dark = .5 * e; for (const [x, y, a, s] of K) { beam(g, c, x - d * 460, y - 760, x, y, 190, t, a, .23, 1.55, .1); beam(g, c2, x - d * 460, y - 760, x, y, 70, t, a, .22, 1.4, .08); const b = a + .22; if (t > b) { rays(g, c, x, y - 30, 620, 1.1 * Math.exp(-(t - b) * 8), .16); flame(g, c, x, y + 20, 340, 560 * outC(seg(t, b, b + .2)), 1.25 * env(t - b, .05, .5, 1), s); ring(g, c, x, y, 640, 186, .15 + .78 * outC(seg(t, b, b + .5)), 1.15 * Math.pow(1 - seg(t, b, b + .5), 2), 24); spark(g, '255,205,110', x, y - 10, t - b, { n: 44, dir: PI / 2, cone: 2.1, v: 3, grav: 1.9, life: .8, sz: 1.2 }); } } rise(g, '255,170,70', tx, 380, 1000, 720, 1.1 * e, { n: 70, v: .9, sz: 1.1 }); boomP(p, c, tx, 420, t, .62, .6); }; }, { c1: '255,104,30', c2: '255,222,140' }],
    /* 火計：火箭一支一支射過去點著 */
    huoji: [1.35, .42, (o, c, c2) => {
      const { d, fx, fy, to } = o, K = line3(o, 6).map((q, i) => [q[0] + rnd(-60, 60), q[1] + rnd(-20, 130), .02 + i * .06, rnd(0, 9)]); K.forEach((k, i) => { if (i % 2 === 0) o.at(k[2], () => SFX.arrow()); }); hitAt(o, .4, () => SFX.fire(), 8);
      return (g, t, p) => { p.dark = .4 * env(t, .1, .85, 1.3); for (const [x, y, a] of K) { beam(g, c, fx + d * 50, fy - 40, x, y, 120, t, a, .22, 1.4, .1); beam(g, c2, fx + d * 50, fy - 40, x, y, 44, t, a, .21, 1.2, .1); pop(g, c, x, y, t, a + .2, .55); } to.forEach(([x, y], i) => { const a = .3 + i * .1; flame(g, c, x, y + FEET + 18, 400, 540 * outC(seg(t, a, a + .25)), 1.25 * env(t - a, .08, .5, .95), i * 3.1); flame(g, c, x - 80, y + FEET + 18, 200, 280 * outC(seg(t, a + .06, a + .3)), 1.15 * env(t - a, .1, .5, .9), i + 5); }); rise(g, '255,180,80', o.tx, o.ty, 640, 560, 1.2 * env(t - .25, .1, .6, 1), { n: 50, v: 1 }); }; }, { c1: '255,112,34', c2: '255,228,150' }],
    /* 美人計：花瓣和一條綢帶繞著對面主將 */
    meiren: [1.45, .56, (o, c, c2) => {
      const { d, tx, ty } = o; SFX.chime(4); o.at(.25, () => SFX.chime(3)); hitAt(o, .54, () => SFX.ctl(), 4);
      return (g, t, p) => { const e = env(t, .16, .95, 1.4); p.dark = .38 * e; shade(g, tx, ty, 700, 700, .3 * e); for (let i = 0; i < 5; i++) arc(g, i % 2 ? c2 : c, tx, ty + (i - 2) * 46, 520 - Math.abs(i - 2) * 40, (i % 2 ? .3 : -.3) + Math.sin(t * 5 + i) * .25, .62 * seg(t, i * .06, .3 + i * .06), .95 * e, (i % 2 ? 1 : -1) * d, 1.2); rise(g, c, tx, ty, 520, 620, 1.3 * e, { n: 80, v: .5, k: 1, sz: 1.9, dx: Math.sin(t * 2.5) }); rise(g, c2, tx, ty, 420, 560, e, { n: 30, v: .8 }); hoop(g, c, tx, ty, 720, t, .56, .5, 1); ring(g, c2, tx, ty + FEET, 560, 164, .74, .7 * e, 14); boomP(p, c, tx, ty, t, .56, .45); }; }, { c1: '255,112,168', c2: '255,226,236' }],
    /* 咆哮：短促一吼，對面全部倒退 */
    paoxiao: [1.2, .3, (o, c, c2) => {
      const { d, fx, fy, to } = o, x = fx + d * 60, y = fy - 50; hitAt(o, .08, () => { SFX.boom(); SFX.gong(); }, 18); hitAt(o, .3, () => SFX.boom(), 14);
      return (g, t, p) => { p.dark = .42 * env(t, .06, .7, 1.15); rays(g, c, x, y, 1000, 1 * env(t, .05, .3, .7), .14); for (let i = 0; i < 4; i++) { const q = seg(t, .04 + i * .09, .6 + i * .09); if (q > 0) ring(g, i % 2 ? c2 : c, x + d * 700 * outC(q), y + 40, 120 + 440 * q, 300 + 820 * q, .82, 1.15 * (1 - q), 24); } streak(g, c, 640, y + 40, 1600, 360, 1.1 * env(t, .06, .4, .8), d, { n: 50, v: 3 }); to.forEach(([a, b], i) => { pop(g, c2, a, b, t, .28 + i * .05, .55); rise(g, '190,150,255', a, b - 40, 160, 320, 1.1 * env(t - .32, .1, .4, .8), { n: 20, v: .9, sz: 1.3 }); }); boomP(p, c, x, y, t, .08, .9); }; }, { c1: '255,140,56', c2: '255,232,196' }],
    /* 斷糧道：腳下一刀切斷，麥子飛散 */
    duanliang: [1.25, .42, (o, c, c2) => {
      const { d, tx, ty } = o, y = ty + FEET - 6; SFX.whoosh(.7); hitAt(o, .36, () => SFX.slash(), 14);
      return (g, t, p) => { p.dark = .44 * env(t, .08, .75, 1.2); beam(g, c2, tx - d * 900, y, tx + d * 700, y, 110, t, .16, .2, 1.4); slit(g, c, tx - d * 620, y + 4, tx + d * 540, y - 4, 110, t, .2, .14, .3, .4, 1.35); spark(g, c, tx, y, t - .36, { n: 110, dir: PI / 2, cone: 2.4, v: 3.4, grav: 1.6, life: 1, sz: 1.3 }); rise(g, c, tx, ty, 840, 620, 1.3 * env(t - .34, .08, .5, .9), { n: 90, v: -.55, k: 1, sz: 1.4 }); gnd(g, c2, tx, ty, 1100, t, .38, .5, 1.1); boomP(p, c, tx, y, t, .38, .5); }; }, { c1: '245,196,86', c2: '255,244,212' }],
    /* 毒箭：綠箭扎進去，毒霧冒出來 */
    dujian: [1.25, .3, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o, [ex, ey] = past(fx, fy - 30, tx, ty, 240); SFX.arrow(); hitAt(o, .26, () => { SFX.ctl(); SFX.clang(); }, 10);
      return (g, t, p) => { p.dark = .42 * env(t, .06, .75, 1.2); beam(g, c, fx + d * 60, fy - 30, ex, ey, 170, t, .02, .24, 1.6, .16); beam(g, c2, fx + d * 60, fy - 30, ex, ey, 60, t, .02, .22, 1.4, .12); pop(g, c, tx, ty, t, .26, .9); const e = env(t - .26, .1, .5, .95); for (let i = 0; i < 4; i++) { const s = ((t - .26) * .8 + i * .25) % 1; if (t > .26) rays(g, c, tx + (i - 1.5) * 70, ty + 90 - 190 * s, 330, .62 * e * Math.sin(PI * s), .3); } rise(g, c, tx, ty + 20, 300, 420, 1.35 * e, { n: 60, v: .55, sz: 1.7 }); ring(g, c, tx, ty + FEET, 620, 180, .7, .85 * e, 14); boomP(p, c, tx, ty, t, .28, .4); }; }, { c1: '128,232,60', c2: '234,255,190' }],
    /* 卸甲：甲片整片掀飛 */
    xiejia: [1, .28, (o, c, c2) => {
      const { d, tx, ty } = o; SFX.whoosh(.8); hitAt(o, .24, () => { SFX.clang(); SFX.anvil(); }, 16);
      return (g, t, p) => { p.dark = .36 * env(t, .06, .55, .95); cut(g, c, tx, ty, 900, d * -.9, t, .14, { m: d, n: .12, f: .34 }); if (t > .24) flip(g, 'rend', tx, ty, 600, (t - .24) / .5, { rot: d * .4, fx: d, gain: 1.15 }); fin(g, p, c, c2, tx, ty, t, .28, .75, 'f', d); spark(g, '255,214,150', tx, ty, t - .26, { n: 60, v: 2.8, grav: 2.4, life: .8, sz: 1.7, a: 1.5 }); }; }, { c1: '214,206,190', c2: '255,248,230', fl: ['rend'] }],
    /* 暗度陳倉：正面虛晃，人已經在背後 */
    chencang: [1.35, .6, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o, bx = tx + d * 330; SFX.whoosh(.9); o.at(.22, () => SFX.whoosh(1.3)); hitAt(o, .56, () => { SFX.slash(); SFX.boom(); }, 22);
      return (g, t, p) => { p.dark = .58 * env(t, .08, .85, 1.3); beam(g, c, fx, fy, tx - d * 160, ty, 90, t, .02, .18, .8); beam(g, c, fx, fy + FEET, bx, ty + FEET, 90, t, .16, .24, 1.3, .14); pillar(g, c, bx, ty + FEET + 8, 170, 480, 1.2 * env(t - .38, .05, .12, .34)); beam(g, c2, bx + d * 40, ty, tx - d * 620, ty + 20, 190, t, .5, .14, 1.5, .26); cut(g, c, tx, ty, 1150, d * .5, t, .52, { m: -d, n: .13, f: .4, a: 1.6 }); fin(g, p, c, c2, tx, ty, t, .6, 1, 'f', -d); }; }, { c1: '72,226,170', c2: '226,255,242' }],
    /* 夜劫敵營：月光下幾道冷刀 */
    jieying: [1.4, .48, (o, c, c2) => {
      const { d, to, tx } = o, K = line3(o, 8).map((q, i) => [q[0] + rnd(-60, 60), q[1] + rnd(-60, 60), .12 + i * .065, rnd(-2.8, 2.8), i % 2 ? 1 : -1]); SFX.whoosh(.4); K.forEach((k, i) => { if (i % 2) o.at(k[2], () => SFX.slash()); }); hitAt(o, .46, () => SFX.clang(), 14);
      return (g, t, p) => { const e = env(t, .1, .95, 1.35); p.dark = .72 * e; p.sat = .85; circle(g, c2, tx - d * 60, 120, 190, 190, .5 * e, t * .4); rays(g, c2, tx - d * 60, 120, 620, .5 * e, .3); for (const [x, y, a, r, m] of K) cut(g, m > 0 ? c : c2, x, y, 760, r, t, a, { m, n: .1, f: .36, a: 1.4, w: .62 }); to.forEach(([x, y], i) => pop(g, c2, x, y, t, .48 + i * .06, .75)); boomP(p, c, tx, 400, t, .48, .6); }; }, { c1: '104,132,255', c2: '232,240,255' }],
    /* 虛實：第一刀是假的，第二刀才是真的 */
    xushi: [1.15, .5, (o, c, c2) => {
      const { d, tx, ty } = o; SFX.whoosh(1.2); hitAt(o, .46, () => { SFX.slash(); SFX.clang(); }, 18);
      return (g, t, p) => { p.dark = .46 * env(t, .06, .7, 1.1); cut(g, c, tx - d * 90, ty, 940, d * .8, t, .06, { m: -d, n: .16, f: .4, a: .5 }); rise(g, c, tx - d * 90, ty, 220, 380, .8 * env(t - .1, .1, .2, .5), { n: 26, v: .8, sz: 1.3 }); slit(g, c2, tx - d * 560, ty + 180, tx + d * 480, ty - 170, 130, t, .4, .08, .16, .4, 1.4); cut(g, c2, tx, ty, 1100, d * -.5, t, .42, { m: d, n: .12, f: .4, a: 1.5 }); fin(g, p, c, c2, tx, ty, t, .5, .85, 's', d); }; }, { c1: '188,150,255', c2: '246,238,255' }],
    /* 龍膽：閃過去的同時轉一圈 */
    longdan: [1.05, .34, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o; SFX.whoosh(1); hitAt(o, .32, () => { SFX.slash(); SFX.clang(); }, 16);
      return (g, t, p) => { p.dark = .38 * env(t, .06, .6, 1); for (let i = 0; i < 3; i++) cut(g, i % 2 ? c2 : c, fx, fy, 480, i * 2.1 * d, t, .02 + i * .05, { m: d, n: .14, f: .28, a: 1.2, w: .95 }); beam(g, c2, fx, fy, tx + d * 420, ty, 170, t, .2, .14, 1.45, .22); cut(g, c, tx, ty, 980, d * -.65, t, .28, { m: d, f: .38 }); cut(g, c2, tx, ty, 820, d * .75, t, .34, { m: -d, f: .34, a: 1.2 }); fin(g, p, c, c2, tx, ty, t, .34, .8, 'f', d); }; }, { c1: '112,214,255', c2: '236,250,255' }],
    /* 剛烈：挨打就炸回去 */
    ganglie: [1, .3, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o; hitAt(o, .04, () => SFX.gong(), 8); hitAt(o, .28, () => { SFX.slash(); SFX.boom(); }, 16);
      return (g, t, p) => { p.dark = .4 * env(t, .05, .55, .95); rays(g, c, fx, fy, 820, 1.1 * Math.exp(-t * 6), .16); hoop(g, c, fx, fy, 760, t, .02, .38, 1.1); beam(g, c, fx, fy, tx + d * 260, ty, 210, t, .14, .15, 1.45, .2); cut(g, c2, tx, ty, 920, d * -.7, t, .24, { m: d, f: .36 }); fin(g, p, c, c2, tx, ty, t, .3, .85, 'u', d); }; }, { c1: '255,86,48', c2: '255,222,180' }],
    /* 突擊：一頭撞進去 */
    tuji: [.95, .28, (o, c, c2) => {
      const { d, fx, fy, tx, ty } = o; SFX.whoosh(.6); hitAt(o, .26, () => { SFX.clang(); SFX.boom(); }, 16);
      return (g, t, p) => { p.dark = .32 * env(t, .05, .5, .9); beam(g, c, fx - d * 100, fy + 20, tx + d * 340, ty + 10, 260, t, .04, .22, 1.4, .2); beam(g, c2, fx - d * 100, fy + 20, tx + d * 340, ty + 10, 90, t, .04, .2, 1.4, .16); rise(g, '215,180,130', mix(fx, tx, .5), 570, 460, 150, 1.1 * env(t - .05, .08, .3, .7), { n: 46, v: .9, sz: 1.4 }); fin(g, p, c, c2, tx, ty, t, .28, .85, 'f', d); }; }, { c1: '255,182,96', c2: '255,242,214' }],
    /* 連珠箭：同一個人連放七箭 */
    lianzhu: [1.25, .3, (o, c, c2) => {
      const { d, fx, fy } = o, K = line3(o, 8).map((q, i) => [q[0] + rnd(-46, 46), q[1] + rnd(-70, 80), .02 + i * .07]); K.forEach(k => o.at(k[2], () => SFX.arrow())); hitAt(o, .28, () => SFX.clang(), 8);
      return (g, t, p) => { p.dark = .32 * env(t, .06, .75, 1.2); ring(g, c, fx + d * 80, fy - 30, 90, 300, .8, .9 * env(t, .06, .55, .8), 22); for (const [x, y, a] of K) { const [ex, ey] = past(fx + d * 80, fy - 30, x, y, 130); beam(g, c, fx + d * 80, fy - 30, ex, ey, 96, t, a, .16, 1.4, .12); pop(g, c2, x, y, t, a + .13, .5); } }; }, { c1: '255,208,98', c2: '255,250,228' }],
    /* 連弩：一排弩箭平射 */
    liannu: [1, .24, (o, c, c2) => {
      const { d, fx, fy } = o, K = line3(o, 9).map((q, i) => [q[0] + rnd(-30, 30), q[1] - 110 + (i % 5) * 52, .02 + i * .04, (i % 5) * 34 - 68]); K.forEach((k, i) => { if (i % 2 === 0) o.at(k[2], () => SFX.arrow()); }); hitAt(o, .22, () => SFX.clang(), 8);
      return (g, t, p) => { p.dark = .28 * env(t, .05, .55, .95); for (const [x, y, a, b] of K) { beam(g, c, fx + d * 40, fy + b, x + d * 120, y, 74, t, a, .15, 1.35, .1); pop(g, c2, x, y, t, a + .12, .4); } }; }, { c1: '160,205,255', c2: '240,248,255' }],
    /* 擂鼓助威：鼓聲一圈一圈盪出去 */
    guwu: [1.3, .4, (o, c, c2) => {
      const { mine, mx, my } = o; [.02, .2, .38].forEach(a => hitAt(o, a, () => SFX.drum(), 7)); o.at(.4, () => SFX.gong());
      return (g, t, p) => { const e = env(t, .1, .8, 1.25); p.dark = .3 * e; [.02, .2, .38].forEach((a, i) => { hoop(g, i % 2 ? c2 : c, mx, my, 900 + i * 160, t, a, .5, 1.15, 26); gnd(g, c, mx, my, 1000 + i * 160, t, a, .5, 1); }); mine.forEach(([x, y], i) => { pillar(g, c, x, y + FEET + 8, 170, 480, .85 * env(t - .2 - i * .06, .1, .5, .95)); }); rise(g, c2, mx, my, 560, 540, 1.1 * e, { n: 46, v: 1 }); boomP(p, c, mx, my, t, .38, .4); }; }, { c1: '255,138,52', c2: '255,232,190' }],
    /* 鐵壁：一排鐵牆落下來 */
    tiebi: [1.25, .36, (o, c, c2) => {
      const { d, mine } = o; mine.forEach((m, i) => hitAt(o, .14 + i * .08, () => SFX.anvil(), 8)); hitAt(o, .36, () => SFX.gong(), 6);
      return (g, t, p) => { p.dark = .34 * env(t, .08, .75, 1.2); mine.forEach(([x, y], i) => { const a = .02 + i * .08, X = x + d * 130; beam(g, c2, X, -120, X, y + FEET, 200, t, a, .13, 1.4, .18); slit(g, c, X, y - 240, X, y + FEET + 10, 170, t, a + .08, .06, .5, .3, 1.25); gnd(g, c2, X, y, 520, t, a + .12, .42, 1.1); spark(g, '255,226,170', X, y + FEET - 4, t - a - .12, { n: 30, dir: PI / 2, cone: 2.4, v: 2.4, grav: 2, life: .6, sz: 1.1 }); }); }; }, { c1: '158,184,220', c2: '240,246,255' }],
    /* 威風：站著不動，氣勢就壓過去 */
    weifeng: [1.35, .42, (o, c, c2) => {
      const { d, fx, fy, to } = o; SFX.gong(); hitAt(o, .36, () => SFX.boom(), 12);
      return (g, t, p) => { const e = env(t, .14, .8, 1.3); p.dark = .5 * e; rays(g, c, fx, fy - 60, 1300, .85 * e, .2); pillar(g, c, fx, fy + FEET + 10, 330, 780, 1 * e); rise(g, c, fx, fy, 300, 560, 1.2 * e, { n: 50, v: 1.1 }); for (const a of [.3, .46]) { const q = seg(t, a, a + .5); if (q > 0) ring(g, c, mix(fx, 640 + d * 330, outC(q)), fy + 120, 500 + 900 * q, 190 + 260 * q, .82, 1.1 * (1 - q), 22); } to.forEach(([x, y], i) => { shade(g, x, y, 340, 420, .5 * env(t - .4, .1, .4, .8)); rise(g, '170,130,240', x, y - 30, 170, 340, 1.1 * env(t - .42, .1, .4, .85), { n: 22, v: .8, sz: 1.4 }); }); boomP(p, c, fx, fy, t, .36, .5); }; }, { c1: '255,186,66', c2: '255,240,206' }],
    /* 刮骨療毒：先一刀刮掉，再長回來 */
    guagu: [1.4, .52, (o, c, c2) => {
      const { mine, d } = o; SFX.slash(); o.at(.3, () => SFX.heal());
      return (g, t, p) => { p.dark = .3 * env(t, .1, .8, 1.35); mine.forEach(([x, y], i) => { slit(g, c2, x - d * 150, y - 120, x + d * 130, y + 110, 80, t, .04 + i * .05, .1, .14, .3, 1.5); spark(g, '150,90,220', x, y, t - .14, { n: 40, v: 1.8, a: 1.5, life: .6, grav: 1.6, sz: 1.2 }); const e = env(t - .28, .15, .6, 1.05), k = outC(seg(t, .28, .6)); circle(g, c, x, y + FEET, 440 * k, 136 * k, 1.15 * e, t * 2); pillar(g, c, x, y + FEET + 8, 250, 540, .85 * e); rise(g, c, x, y, 210, 440, 1.2 * e, { n: 36, v: .7, k: 1, sz: 1.4 }); rise(g, c2, x, y, 180, 420, e, { n: 20, v: 1 }); }); }; }, { c1: '92,236,150', c2: '236,255,240' }],
    /* 遺計：人倒下之前留下的最後一步棋 */
    yiji: [1.6, .56, (o, c, c2) => {
      const { d, fx, fy, mine } = o; SFX.chime(3); o.at(.2, () => SFX.ctl()); hitAt(o, .54, () => SFX.gong(), 6);
      return (g, t, p) => { const e = env(t, .18, 1.05, 1.55); p.dark = .62 * e; p.sat = .8; circle(g, c, fx, fy - 40, 520 * outC(seg(t, 0, .4)), 520 * outC(seg(t, 0, .4)), .9 * e, -t); rise(g, c2, fx, fy, 320, 620, 1.3 * e, { n: 70, v: .5, sz: 1.4 }); foes(d).forEach(([x, y], i) => { beam(g, c, fx, fy - 60, x, y, 90, t, .26 + i * .06, .24, 1.3); hoop(g, c, x, y, 520, t, .5 + i * .06, .5, 1); }); mine.forEach(([x, y], i) => { beam(g, c2, fx, fy - 60, x, y, 70, t, .3 + i * .06, .24, 1); pillar(g, c2, x, y + FEET + 8, 180, 480, .6 * env(t - .5, .12, .45, .95)); }); }; }, { c1: '118,170,255', c2: '226,240,255' }],
    /* 隱忍：忍了三回合，一次放出來 */
    yinren: [1.35, .42, (o, c, c2) => {
      const { d, fx, fy } = o; SFX.swell(.35); hitAt(o, .38, () => { SFX.boom(); SFX.ctl(); }, 18);
      return (g, t, p) => { const e = env(t, .12, .8, 1.3), q = seg(t, 0, .36); p.dark = .66 * e; if (t < .4) { const z = 1100 * (1 - io(q)) + 120; ring(g, c, fx, fy, z, z, .82, 1.1 * q, 24); rays(g, c, fx, fy, 500, .7 * q, .3); } if (t > .38) { hoop(g, c, fx, fy, 1300, t, .38, .55, 1.25, 26); rays(g, c, fx, fy, 1300, 1.3 * Math.exp(-(t - .38) * 5), .18); for (let i = 0; i < 6; i++) cut(g, i % 2 ? c2 : c, fx, fy, 900, i * 1.05, t, .38 + i * .02, { m: i % 2 ? 1 : -1, n: .18, f: .4, a: 1, w: .8 }); } rise(g, c, fx, fy, 320, 560, 1.3 * env(t - .36, .08, .5, .9), { n: 60, v: 1.2, sz: 1.3 }); boomP(p, c, fx, fy, t, .38, .9); }; }, { c1: '158,84,255', c2: '236,214,255' }],
    /* 死戰：血氣從腳底燒上來 */
    sizhan: [1.2, .34, (o, c, c2) => {
      const { fx, fy } = o; hitAt(o, .06, () => SFX.gong(), 8); hitAt(o, .32, () => SFX.boom(), 14);
      return (g, t, p) => { const e = env(t, .1, .75, 1.15); p.dark = .56 * e; [[0, 480, 700, 0], [-110, 300, 460, 2], [112, 310, 470, 4]].forEach(([dx, w, h, s]) => flame(g, c, fx + dx, fy + FEET + 18, w, h * outC(seg(t, 0, .3)), 1.2 * e, s)); pillar(g, c, fx, fy + FEET + 10, 260, 720, .9 * e); hoop(g, c2, fx, fy, 1000, t, .32, .45, 1.1); rise(g, c2, fx, fy, 280, 520, 1.2 * e, { n: 50, v: 1.5 }); boomP(p, c, fx, fy, t, .32, .7); }; }, { c1: '255,40,36', c2: '255,196,160' }]
  };

  /* ---------- 只有他們會的 ---------- */
  Object.assign(T, {
    /* 制衡：天平一邊壓下去、一邊升起來 */
    zhiheng: [1.45, .5, (o, c, c2) => {
      const { to, mine, fx, fy, d } = o; SFX.chime(3); o.at(.3, () => SFX.gong());
      return (g, t, p) => { const e = env(t, .16, .95, 1.4), k = outC(seg(t, 0, .35)); p.dark = .38 * e; circle(g, c, fx, fy - 40, 420 * k, 420 * k, .85 * e, d * t * 1.6); beam(g, c2, fx - d * 260, fy - 40, fx + d * 260, fy - 40, 70, t, .12, .2, 1.1); mine.forEach(([x, y], i) => { const a = .3 + i * .08; pillar(g, '110,240,160', x, y + FEET + 8, 230, 560, .95 * env(t - a, .12, .5, 1)); circle(g, c, x, y + FEET, 420, 126, .95 * env(t - a, .12, .5, 1), t * 2); rise(g, '190,255,200', x, y, 190, 420, 1.1 * env(t - a, .12, .5, 1), { n: 26, v: .9 }); });
        to.forEach(([x, y], i) => { const a = .26 + i * .1; beam(g, c, x, -160, x, y + FEET, 190, t, a, .17, 1.4, .24); gnd(g, c, x, y, 620, t, a + .16, .5, 1.1); rise(g, c2, x, y - 20, 200, 380, 1.1 * env(t - a - .1, .1, .4, .85), { n: 30, v: -.8, sz: 1.2 }); }); boomP(p, c, fx, fy, t, .5, .4); }; }, { c1: '255,190,80', c2: '255,244,212' }],
    /* 兀突骨：蠻象踐踏，一腳一腳踩過來 */
    bz_wt2: [1.75, .62, (o, c, c2) => {
      const { d, fx, tx, ty, to } = o, K = Array.from({ length: 5 }, (_, i) => [mix(fx - d * 0, tx, i / 4), .06 + i * .14]); K.forEach(k => hitAt(o, k[1], () => { SFX.boom(); SFX.drum(); }, 20));
      return (g, t, p) => { p.dark = .46 * env(t, .1, 1.1, 1.7); for (const [x, a] of K) { const s = t - a; if (s < 0) continue; for (const w of [1500, 1000, 620]) { const q = seg(s, 0, .55); ring(g, w === 1000 ? c2 : c, x, 600, w, w * .28, .2 + .72 * outC(q), 1.05 * Math.pow(1 - q, 2), 24); } spark(g, c, x, 590, s, { n: 90, dir: PI / 2, cone: 2.5, v: 3.8, grav: 2.4, life: .9, sz: 1.7 }); rays(g, c, x, 560, 800, .9 * Math.exp(-s * 9), .2); p.zoom = Math.max(p.zoom, .06 * Math.exp(-s * 9)); }
        rise(g, '190,170,130', mix(fx, tx, seg(t, 0, .65)), 560, 720, 260, 1.4 * env(t, .1, 1, 1.6), { n: 90, v: .7, sz: 1.8 }); to.forEach(([x, y], i) => pop(g, c2, x, y, t, .62 + i * .05, .9)); boomP(p, c, tx, ty, t, .62, .9); }; }, { c1: '226,160,78', c2: '255,236,196' }],
    /* 張角：黃符滿天，每個人頭上都轉起迷陣 */
    bz_zj3: [1.8, .72, (o, c, c2) => {
      const { to, tx, ty } = o, Y = '255,220,96'; SFX.ctl(); for (let i = 0; i < 4; i++) o.at(.1 + i * .12, () => SFX.chime(2)); hitAt(o, .7, () => { SFX.thunder(); SFX.ctl(); }, 18);
      return (g, t, p) => { const e = env(t, .16, 1.25, 1.75); p.dark = .62 * e; rise(g, Y, 640, 340, 1500, 820, 1.35 * e, { n: 150, v: -.4, k: 1, sz: 2 }); to.forEach(([x, y], i) => { const a = .12 + i * .1, k = outC(seg(t, a, a + .35)); circle(g, Y, x, y - 170, 300 * k, 96 * k, 1.1 * e, t * 4); circle(g, c, x, y + FEET, 480 * k, 142 * k, 1.05 * e, -t * 3); for (const s of [0, 1, 2]) arc(g, s % 2 ? Y : c, x, y - 10 + s * 40, 380, Math.sin(t * 4 + s * 2) * .3, .62 * seg(t, a, a + .4), .75 * e, s % 2 ? 1 : -1, 1.15); if (t > .7) bolt(g, c2, x, -60, x, y + FEET, 240, 1.3 * (1 - seg(t, .85, 1.25)), i * 3.3); pop(g, Y, x, y, t, .72, .8); }); boomP(p, c, tx, ty, t, .72, .9); }; }, { c1: '176,110,255', c2: '236,214,255' }],
    /* 燭龍：寒息，整片結霜 */
    bz_zl2: [1.7, .56, (o, c, c2) => {
      const { d, fx, fy, to, tx, ty } = o, y0 = fy - 60, K = Array.from({ length: 16 }, (_, i) => [rnd(-1, 1), .03 + i * .034, rnd(80, 190)]); SFX.whoosh(.35); o.at(.1, () => SFX.whoosh(.3)); hitAt(o, .52, () => { SFX.glass(); SFX.boom(); }, 18);
      return (g, t, p) => { const e = env(t, .12, 1.1, 1.65); p.dark = .5 * e; p.sat = .8; rays(g, c, fx, y0, 700, .9 * env(t, .08, .5, .9), .16); for (const [k, a, w] of K) beam(g, k > 0 ? c : c2, fx + d * 40, y0, tx + d * 420, ty + 40 + k * 260, w, t, a, .26, 1.05, .2); streak(g, c2, 640, ty + 20, 1700, 360, .9 * e, d, { n: 70, v: 2, sz: 1.3 }); rise(g, W, tx, 380, 1100, 760, 1.2 * e, { n: 130, v: -.35, sz: 1.3, dx: d * .8 });
        to.forEach(([x, y], i) => { const a = .52 + i * .06; ring(g, c2, x, y + FEET, 620, 180, .74, 1.15 * env(t - a, .08, .6, 1), 14); pillar(g, c, x, y + FEET + 8, 260, 560, 1.1 * env(t - a, .06, .4, .95)); spark(g, c2, x, y, t - a, { n: 80, v: 2.6, a: 1.6, life: .85, sz: 1.3 }); }); boomP(p, c, tx, ty, t, .54, .7); }; }, { c1: '120,205,255', c2: '236,250,255' }]
  });
  /* ---------- 執棋人：黑白棋盤 ---------- */
  /** 地上的棋盤線，k 0～1 從中間往外畫 */
  const board = (g, c, x, y, w, k, a) => { for (let i = 0; i < 9; i++) { const v = i / 8 - .5; line(g, c, x - w * .5 + v * 160, y + v * w * .30, x + w * .5 + v * 160, y + v * w * .30, 34, k, a); line(g, c, x + v * w - 80, y - w * .15, x + v * w + 80, y + w * .15, 34, k, a); } };
  Object.assign(T, {
    /* 焚棋：棋盤燒起來，兩邊都躲不掉 */
    q_fire: [1.7, .7, (o, c, c2) => {
      const { to, mine } = o, A = to.concat(mine); SFX.chime(2); o.at(.25, () => SFX.fire()); hitAt(o, .66, () => { SFX.fire(); SFX.boom(); }, 16);
      return (g, t, p) => { const e = env(t, .15, 1.15, 1.65); p.dark = .6 * e; board(g, t < .5 ? c2 : c, 640, 585, 1500, outC(seg(t, 0, .4)), .75 * e); A.forEach(([x, y], i) => { const a = .42 + i * .05; flame(g, c, x, y + FEET + 18, 340, 520 * outC(seg(t, a, a + .25)), 1.2 * env(t - a, .08, .5, 1), i * 2.7); }); rise(g, '255,190,90', 640, 400, 1500, 740, 1.2 * env(t - .3, .1, .8, 1.3), { n: 90, v: .8 }); boomP(p, c, 640, 420, t, .68, .6); }; }, { c1: '255,110,34', c2: '240,244,255' }],
    /* 禁聲令：一子落下，全場沒有聲音 */
    q_mute: [1.7, .6, (o, c, c2) => {
      const { to, mine } = o, A = to.concat(mine); hitAt(o, .3, () => SFX.drum(), 16); o.at(.62, () => SFX.ctl());
      return (g, t, p) => { const e = env(t, .12, 1.2, 1.65); p.dark = .7 * e; p.sat = 1 - .95 * e; board(g, c, 640, 585, 1500, outC(seg(t, .3, .7)), .7 * e); beam(g, c2, 640, -160, 640, 585, 260, t, .12, .18, 1.6, .2); for (const a of [.3, .46, .62]) { const q = seg(t, a, a + .7); if (q > 0) { ring(g, c, 640, 585, 2400, 720, .06 + .88 * outC(q), 1.2 * (1 - q) * (1 - q), 30); ring(g, c2, 640, 360, 2000, 2000, .1 + .85 * outC(q), .6 * (1 - q) * (1 - q), 40); } } A.forEach(([x, y], i) => ring(g, c2, x, y - 90, 170, 170, .8, .9 * env(t - .55 - i * .03, .1, .4, .85), 26)); boomP(p, c2, 640, 560, t, .3, .8); }; }, { c1: '214,222,240', c2: '255,255,255' }],
    /* 看穿：一隻眼睛睜開，視線鎖住一個人 */
    q_read: [1.4, .56, (o, c, c2) => {
      const { fx, fy, to, d } = o, X = fx, Y = fy - 230; SFX.ctl(); o.at(.3, () => SFX.chime(3));
      return (g, t, p) => { const e = env(t, .14, .95, 1.35), k = io(seg(t, .04, .3)); p.dark = .5 * e; arc(g, c, X, Y - 40 * k + 26, 420, 0, .62, 1.15 * e, 1, .8); arc(g, c, X, Y + 40 * k - 26, 420, PI, .62, 1.15 * e, 1, .8); circle(g, c2, X, Y, 150 * k, 150 * k, 1.2 * e, t * 5); rays(g, c2, X, Y, 460 * k, .9 * e, .2); to.forEach(([x, y], i) => { beam(g, c, X, Y, x, y - 60, 130, t, .34 + i * .06, .18, 1.35, .3); slit(g, c2, X, Y, x, y - 60, 44, t, .36 + i * .06, .14, .2, .35, 1.1); hoop(g, c, x, y - 60, 520, t, .52 + i * .06, .45, 1.1); ring(g, c2, x, y - 60, 260, 260, .78, .9 * env(t - .5, .1, .35, .75), 22); }); }; }, { c1: '150,190,255', c2: '245,248,255' }],
    /* 心神不寧：腳下的棋盤在轉 */
    q_daze: [1.4, .5, (o, c, c2) => {
      const { mine, to } = o, A = mine.concat(to); SFX.ctl(); o.at(.2, () => SFX.whoosh(1.4));
      return (g, t, p) => { const e = env(t, .14, .95, 1.35); p.dark = .5 * e; p.sat = .5; A.forEach(([x, y], i) => { const k = outC(seg(t, i * .06, .35 + i * .06)); circle(g, c, x, y + FEET, 520 * k, 154 * k, 1.1 * e, t * 5); circle(g, c2, x, y - 170, 200 * k, 64 * k, 1.1 * e, -t * 7); for (const s of [0, 1]) arc(g, s ? c : c2, x, y, 420, t * (s ? 6 : -5) + s * 2, .62, .8 * e, s ? 1 : -1, .9); }); }; }, { c1: '170,160,230', c2: '255,255,255' }]
  });
  /* 頭目借用同一套編排，換顏色 */
  const as = (f, c1, c2, m) => [f[0], f[1], f[2], Object.assign({ c1, c2 }, m)], V5 = Vx.SIG;
  Object.assign(T, {
    bz_dz2: as(S.ganning, '255,58,40', '255,205,155'), bz_dz3: as(S.luxun, '255,96,30', '255,214,130'), bz_lb2: as(V5.lubu, '255,45,55', '255,180,150', { pl: 'lubu' }), bz_lb3: as(S.taishici, '255,66,52', '255,226,196'), bz_zj1: as(S.zhangjiao, '176,120,255', '255,232,150', { fl: ['lances'] }),
    bz_wt3: as(S.xuchu, '232,178,72', '255,244,204'), bz_sm2: as(T.fanjian, '170,80,255', '238,214,255'), bz_sm3: as(V5.simayi, '150,90,235', '215,185,255', { pl: 'simayi' }), bz_cc2: as(S.yuanshao, '110,150,255', '232,240,255'), bz_zl1: as(T.fencheng, '255,84,40', '255,214,130')
  });
  /** 人器合一：神器在頭上放光，要打人的話從神器射出去 */
  const GEAR = [1.35, .42, (o, c, c2) => {
    const { d, fx, fy, to } = o, y = fy - 150, hit = o.hit; SFX.gong(); o.at(.06, () => SFX.chime(4)); if (hit) { o.at(.24, () => SFX.whoosh(1)); hitAt(o, .4, () => { SFX.slash(); SFX.burst(3); }, 14); }
    return (g, t, p) => { const e = env(t, .1, .85, 1.3), k = outC(seg(t, 0, .3)); p.dark = .46 * e; shade(g, fx, y, 520, 520, .45 * e); rays(g, c, fx, y, 900, 1.05 * e, .2); circle(g, c, fx, y, 330 * k, 330 * k, .95 * e, t * 1.8); circle(g, c2, fx, y, 420 * k, 420 * k, .4 * e, -t); hoop(g, c2, fx, y, 820, t, .05, .5, 1.1); rise(g, c, fx, fy - 20, 250, 460, 1.2 * e, { n: 44, v: 1.1 }); pillar(g, c, fx, fy + FEET + 8, 150, 520, .5 * e);
      if (hit) to.forEach(([x, b], i) => { const a = .22 + i * .05, q = past(fx, y, x, b, 260); beam(g, c2, fx, y, q[0], q[1], 180, t, a, .17, 1.5, .2); slit(g, c, x - 250, b + 150, x + 250, b - 150, 130, t, a + .12, .08, .1, .36, 1.3); slit(g, c, x + 250, b + 150, x - 250, b - 150, 130, t, a + .16, .08, .08, .36, 1.3); fin(g, p, c, c2, x, b, t, a + .2, .7, 's', d); }); boomP(p, c, fx, y, t, .06, .35); };
  }, { c1: '255,196,84', c2: '255,246,214' }];
  Object.assign(Vx.SIG, S); for (const k in T) Vx.SIG['t_' + k] = T[k]; Vx.SIG.gear = GEAR;
})();
