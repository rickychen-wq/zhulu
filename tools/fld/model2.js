/* 馬與兵器 */
'use strict';
const { V, M, Mesh } = require('./geo.js'), { B, MT, PT, human, b1, b2, ring } = require('./model.js');
/** 馬。o：{ q, gear 0 普通 1 騎兵 2 名將 } */
function horse(o) {
  const g = new Mesh(); g.dec = !!o.sd; const q = o.q || 1, N = n => Math.max(q < .45 ? 3 : 4, Math.round(n * q)), G = o.gear || 0, body = [[-.93, 1.3, .1, .08], [-.84, 1.29, .22, .17], [-.68, 1.25, .315, .265], [-.48, 1.225, .335, .3], [-.24, 1.2, .33, .3], [.04, 1.175, .345, .31], [.3, 1.185, .365, .3], [.52, 1.22, .37, .27], [.7, 1.27, .325, .225], [.83, 1.31, .22, .16], [.89, 1.33, .1, .08]];
  const bb = x => { const w = Math.max(0, Math.min(1, (x + .62) / .42)); return b2('body', 'rump', w); }, at = x => { for (let i = 0; i + 1 < body.length; i++) if (x <= body[i + 1][0]) { const t = (x - body[i][0]) / (body[i + 1][0] - body[i][0]); return V.lerp(body[i].slice(1), body[i + 1].slice(1), Math.max(0, t)); } return body[body.length - 1].slice(1); };
  g.loft(body.map(([x, y, a, c]) => ({ p: [x, y, 0], u: [0, a, 0], v: [0, 0, c], b: bb(x) })), { n: N(14), m: MT.coat, pt: PT.fur, cap0: 1, cap1: 1 });
  /* 脖子：前後扁 */
  const nk = [[.52, 1.36, .31, .185, 'body', 'nk1', .6], [.68, 1.5, .245, .15, 'nk1', 'body', .8], [.82, 1.67, .19, .118, 'nk1', 'nk2', .75], [.95, 1.84, .152, .098, 'nk2', 'nk1', .8], [1.06, 1.97, .13, .086, 'nk2', 'hhd', .7], [1.12, 2.03, .1, .075, 'hhd', 'nk2', .8]], nd = V.norm([.62, .78, 0]), np = [-nd[1], nd[0], 0];
  g.loft(nk.map(([x, y, a, c, A, C, w]) => ({ p: [x, y, 0], u: V.mul(np, a), v: [0, 0, c], b: b2(A, C, w) })), { n: N(11), m: MT.coat, pt: PT.fur });
  /* 頭 */
  const hd = [[1.05, 2.055, .075, .062], [1.12, 2.02, .125, .084], [1.21, 1.955, .13, .086], [1.31, 1.865, .098, .066], [1.41, 1.77, .076, .054], [1.49, 1.695, .076, .057], [1.545, 1.645, .058, .047], [1.565, 1.625, .02, .02]], h = V.norm([.74, -.67, 0]), hp = [-h[1], h[0], 0], H = b1('hhd');
  g.loft(hd.map(([x, y, a, c], i) => ({ p: [x, y, 0], u: V.mul(hp, a), v: [0, 0, c], b: H, m: i > 4 ? MT.coatD : MT.coat })), { n: N(10) });
  for (const s of [1, -1]) { g.tube([[1.06, 2.1, s * .052, .034, .7, H], [1.075, 2.17, s * .06, .03, .7, H], [1.1, 2.245, s * .058, .003, 1, H]], { n: 5, m: MT.coat }); if (q > .7) { g.box([1.185, 1.995, s * .082], [.022, .016, .01], { b: H, m: MT.hair }); g.box([1.52, 1.675, s * .048], [.012, .01, .008], { b: H, m: MT.hair }); } }
  /* 鬃毛：從頭頂披到肩上 */
  const mane = s => g.sheet(Math.max(4, N(8)), 2, (u, v) => { const t = u * (nk.length - 1), i = Math.min(nk.length - 2, Math.floor(t)), k = t - i, a = nk[i], c = nk[i + 1], x = a[0] + (c[0] - a[0]) * k, y = a[1] + (c[1] - a[1]) * k, r = a[2] + (c[2] - a[2]) * k, w = a[3] + (c[3] - a[3]) * k, P = V.add([x, y, 0], V.mul(np, r * (1.12 - v * .5))); return [[P[0], P[1] - v * .05 + (v ? 0 : .02 * (i % 2)), s * (v ? w * (.62 + v * .42) + .012 : .008)], b2(a[4], a[5], a[6])]; }, { m: MT.coatD, pt: PT.fur }); mane(1); mane(-1);
  g.sheet(2, 2, (u, v) => [[1.1 + v * .1, 2.13 - v * .07, (u - .5) * .07 * (1 - v * .6)], H], { m: MT.coatD, pt: PT.fur });
  /* 尾巴 */
  g.tube([[-.88, 1.4, 0, .045, 1, b1('rump')], [-.98, 1.37, 0, .06, 1, b2('tl1', 'rump', .7)], [-1.07, 1.2, 0, .078, 1, b1('tl1')], [-1.1, .98, 0, .082, 1, b2('tl2', 'tl1', .55)], [-1.1, .76, 0, .066, 1, b1('tl2')], [-1.07, .54, 0, .008, 1, b1('tl2')]], { n: N(7), m: MT.coatD, pt: PT.fur });
  /* 腿 */
  for (const [s, k] of [[1, 'r'], [-1, 'l']]) {
    const z = .17 * s, F = i => 'f' + k + i, R = i => 'h' + k + i, mk = L => L.map(([x, y, a, c, b, m, dz]) => ({ p: [x, y, z + (dz || 0) * s], u: [a, 0, 0], v: [0, 0, c], b, m }));
    g.loft(mk([[.46, 1.27, .17, .09, b1('body')], [.49, 1.08, .145, .1, b2('body', F(1), .55)], [.505, .93, .108, .082, b2(F(1), 'body', .75)], [.51, .76, .078, .066, b1(F(1))], [.525, .6, .06, .054, b1(F(1))], [.532, .52, .06, .055, b2(F(1), F(2), .5)], [.53, .44, .046, .043, b1(F(2))], [.525, .3, .037, .036, b1(F(2))], [.52, .18, .049, .045, b2(F(2), F(3), .6)], [.54, .115, .042, .04, b1(F(3))], [.55, .075, .056, .053, b1(F(3)), MT.coatD], [.568, 0, .074, .067, b1(F(3)), MT.coatD]]), { n: N(8), m: MT.coat, cap1: 1 });
    g.loft(mk([[-.62, 1.32, .23, .1, b1('rump'), null, -.02], [-.58, 1.14, .225, .13, b2('rump', R(1), .45)], [-.51, .97, .165, .108, b2(R(1), R(2), .8), null, .015], [-.52, .84, .125, .084, b2(R(2), R(1), .6), null, .02], [-.62, .7, .083, .063, b1(R(2)), null, .015], [-.725, .585, .06, .05, b2(R(2), R(3), .75), null, .01], [-.76, .52, .058, .05, b2(R(3), R(2), .6), null, .01], [-.745, .42, .044, .041, b1(R(3)), null, .01], [-.722, .29, .038, .037, b1(R(3)), null, .01], [-.705, .18, .05, .046, b2(R(3), R(4), .6), null, .01], [-.685, .115, .043, .041, b1(R(4)), null, .01], [-.672, .075, .056, .053, b1(R(4)), MT.coatD, .01], [-.652, 0, .075, .067, b1(R(4)), MT.coatD, .01]]).map(r => { if (r.m == null) delete r.m; return r; }), { n: N(8), m: MT.coat, cap1: 1 });
  }
  /* 鞍具：先一張大鞍毯（隊伍顏色），再一個鞍 */
  const wrap = (xs, k, a, m, pt, trim, uv) => g.loft(xs.map((x, i) => { const [y, r, c] = at(x); return { p: [x, y, 0], u: [0, r + k, 0], v: [0, 0, c + k], b: bb(x), m: trim != null && (i === 0 || i === xs.length - 1) ? trim : m }; }), { n: N(12), a: [-a, a], m, pt, uv: uv || [1, 1] });
  wrap([-.43, -.415, -.2, 0, .235, .25], .022, 1.98, MT.cloth, PT.fold, G > 1 ? MT.gold : MT.clothD);
  g.loft([[-.36, 1.6, .035, .2], [-.31, 1.615, .06, .2], [-.18, 1.565, .035, .19], [0, 1.555, .03, .17], [.1, 1.595, .05, .14], [.15, 1.62, .03, .1]].map(([x, y, a, c]) => ({ p: [x, y, 0], u: [0, a, 0], v: [0, 0, c], b: b1('body') })), { n: N(9), m: MT.lea, cap0: 1, cap1: 1 });
  if (o.sd) return g;
  /* 胸帶、轡頭 */
  const strap = (P, r, m) => g.tube(P.map(p => [p[0], p[1], p[2], r, 1.8, p[3]]), { n: 4, m });
  for (const s of [1, -1]) { strap([[.2, 1.36, s * .315, b1('body')], [.5, 1.3, s * .3, b1('body')], [.74, 1.24, s * .24, b1('body')], [.9, 1.23, s * .09, b1('body')], [.925, 1.23, 0, b1('body')]], .014, G > 1 ? MT.gold : MT.lea); if (q > .7) strap([[1.12, 2.13, s * .03, H], [1.2, 2.02, s * .09, H], [1.33, 1.84, s * .072, H], [1.44, 1.73, s * .062, H]], .009, G > 1 ? MT.gold : MT.lea); g.tube([[1.43, 1.73, s * .068, .006, 1, H], [.9, 1.66, s * .15, .006, 1, b2('nk1', 'nk2', .6)], [.34, 1.79, s * .06, .006, 1, b1('body')]], { n: 3, m: MT.lea }); }
  if (q > .7) for (const z of [-.2, -.1, 0, .1, .2]) g.tube([[.84 + .08 * (1 - Math.abs(z) * 3), 1.21, z, .012, 1, b1('body')], [.86 + .08 * (1 - Math.abs(z) * 3), 1.14, z, .024, 1, b1('body')], [.865 + .08 * (1 - Math.abs(z) * 3), 1.04, z, .003, 1, b1('body')]], { n: 4, m: MT.red });      // 纓子
  if (G) {      // 具裝：胸前、屁股、脖子的甲，臉上的面簾
    wrap([.44, .56, .7, .82, .9], .034, 2.35, MT.arm, PT.lam, G > 1 ? MT.gold : MT.armD, [16, 13]); if (G > 1) wrap([-.94, -.84, -.68, -.5], .032, 2.05, MT.arm, PT.lam, MT.gold, [16, 13]);
    g.loft(nk.slice(1, 5).map(([x, y, a, c, A, C, w], i) => ({ p: [x, y, 0], u: V.mul(np, -(a + .02)), v: [0, 0, c + .02], b: b2(A, C, w) })), { n: N(8), a: [-1.75, 1.75], m: MT.arm, pt: PT.lam, uv: [9, 13] });
    g.loft(hd.slice(1, 6).map(([x, y, a, c], i) => ({ p: [x, y, 0], u: V.mul(hp, a + .012), v: [0, 0, c + .01], b: H })), { n: N(6), a: [-1.25, 1.25], m: G > 1 ? MT.gold : MT.arm }); if (G > 1) g.tube([[1.17, 2.13, 0, .014, 1, H], [1.17, 2.22, 0, .03, 1, H], [1.12, 2.32, 0, .034, 1, H], [1.04, 2.36, 0, .004, 1, H]], { n: 6, m: MT.cape });
  }
  return g;
}
/* ---------- 兵器：握的地方是原點，桿子朝 +y，刃朝 +x ---------- */
const W = b1('wp');
const shaft = (g, y0, y1, r, m, n) => g.loft([y0, y1].map(y => ring(0, y, 0, r, r, W)), { n: n || 6, m: m == null ? MT.wood : m, cap0: 1, cap1: 1 });
const knob = (g, y, r, h, m) => g.loft([ring(0, y - h, 0, r * .5, r * .5, W), ring(0, y - h * .5, 0, r, r, W), ring(0, y + h * .5, 0, r, r, W), ring(0, y + h, 0, r * .5, r * .5, W)], { n: 7, m: m == null ? MT.gold : m });
const tassel = (g, y, r, l, m) => g.loft([ring(0, y, 0, r * .45, r * .45, W), ring(0, y - l * .3, 0, r, r, W), ring(0, y - l * .75, 0, r * .95, r * .95, W), ring(0, y - l, 0, r * .3, r * .3, W)], { n: 7, m: m == null ? MT.red : m });
const arc = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** 兩條邊線夾出來的彎刀：out 是刃（薄），inn 是背（厚） */
function curved(g, out, inn, t, m, mb) { const n = out.length; for (const s of [1, -1]) { g.ng(); const O = out.map(p => g.vert([p[0], p[1], 0], { b: W, m: m == null ? MT.steel : m })), mid = out.map((p, i) => g.vert([p[0] * .62 + inn[i][0] * .38, p[1] * .62 + inn[i][1] * .38, s * t], { b: W, m: m == null ? MT.steel : m })), f0 = g.f.length; for (let i = 0; i + 1 < n; i++) { g.quad(O[i], mid[i], mid[i + 1], O[i + 1]); const c = [(out[i][0] + inn[i][0]) / 2, (out[i][1] + inn[i][1]) / 2, 0]; g.f[g.f.length - 1].c = g.f[g.f.length - 2].c = c; } g.out(f0); g.ng(); const I = inn.map(p => g.vert([p[0], p[1], s * t * .8], { b: W, m: mb == null ? MT.armD : mb })), md = out.map((p, i) => g.vert([p[0] * .62 + inn[i][0] * .38, p[1] * .62 + inn[i][1] * .38, s * t], { b: W, m: mb == null ? MT.armD : mb })), f1 = g.f.length; for (let i = 0; i + 1 < n; i++) { g.quad(md[i], I[i], I[i + 1], md[i + 1]); const c = [(out[i][0] + inn[i][0]) / 2, (out[i][1] + inn[i][1]) / 2, 0]; g.f[g.f.length - 1].c = g.f[g.f.length - 2].c = c; } g.out(f1); } g.ng(); const A = inn.map(p => g.vert([p[0], p[1], t * .8], { b: W, m: MT.armD })), C = inn.map(p => g.vert([p[0], p[1], -t * .8], { b: W, m: MT.armD })); for (let i = 0; i + 1 < n; i++) g.quad(A[i], C[i], C[i + 1], A[i + 1]); g.ng(); }
const WP = {
  /** 環首刀 */
  dao(g) { shaft(g, -.11, .09, .016, MT.lea); knob(g, .1, .034, .014); g.loft(arc(8, t => { const a = t * Math.PI * 2; return { p: [Math.cos(a) * .028, -.14 + Math.sin(a) * .028, 0], u: [Math.cos(a) * .008, Math.sin(a) * .008, 0], v: [0, 0, .008], b: W }; }), { n: 4, m: MT.gold }); curved(g, [[.024, .11], [.03, .4], [.03, .7], [.012, .86]], [[-.02, .11], [-.018, .4], [-.02, .7], [-.022, .8]], .007); },
  /** 長槍 */
  qiang(g) { shaft(g, -1.0, 1.28, .0175); knob(g, 1.27, .03, .03, MT.gold); tassel(g, 1.25, .06, .22); g.blade([[1.29, 0, .012], [1.36, 0, .042], [1.46, 0, .032], [1.62, 0, .001]], .012, { b: W }); },
  /** 馬槊（騎兵） */
  shuo(g) { shaft(g, -.95, 1.62, .02); knob(g, 1.6, .034, .035, MT.gold); tassel(g, 1.57, .07, .26); g.blade([[1.63, 0, .014], [1.74, 0, .05], [1.94, 0, .038], [2.16, 0, .001]], .014, { b: W }); },
  /** 銀槍 */
  lance(g) { shaft(g, -1.0, 1.46, .022, MT.ivory, 7); knob(g, -.98, .03, .04); knob(g, 1.44, .04, .045); tassel(g, 1.4, .085, .32); g.blade([[1.48, 0, .016], [1.58, 0, .062], [1.7, 0, .044], [2.02, 0, .001]], .018, { b: W }); },
  /** 青龍偃月刀 */
  yanyue(g) { shaft(g, -1.0, 1.12, .024, MT.red, 7); knob(g, -.98, .036, .05); knob(g, 1.12, .05, .06); tassel(g, 1.06, .06, .2, MT.red); curved(g, arc(10, t => [.05 + .2 * Math.sin(Math.PI * (t * .82 + .1)) + .02 * t, 1.14 + t * .78]).concat([[.02, 2.02]]), arc(10, t => [-.05 - .045 * Math.sin(Math.PI * t) + (t > .55 && t < .68 ? -.075 : 0), 1.14 + t * .72]).concat([[.012, 2.0]]), .02, MT.steel, MT.gold); },
  /** 方天畫戟 */
  ji(g) { shaft(g, -1.05, 1.34, .024, MT.red, 7); knob(g, -1.02, .036, .05); knob(g, 1.32, .048, .06); tassel(g, 1.27, .085, .3, MT.gold); g.blade([[1.36, 0, .018], [1.48, 0, .06], [1.62, 0, .042], [2.02, 0, .001]], .02, { b: W }); for (const s of [1, -1]) { const Q = p => [p[0] * s, p[1]]; if (s < 0) { g.box([-.07, 1.5, 0], [.06, .014, .01], { b: W, m: MT.gold }); curved(g, arc(6, t => Q([.17 + .06 * Math.sin(Math.PI * t), 1.34 + t * .32])), arc(6, t => Q([.13 + .03 * Math.sin(Math.PI * t), 1.37 + t * .26])), .012, MT.steel, MT.gold); } else { g.box([.1, 1.44, 0], [.1, .016, .012], { b: W, m: MT.gold }); g.box([.1, 1.6, 0], [.1, .016, .012], { b: W, m: MT.gold }); curved(g, arc(9, t => Q([.17 + .155 * Math.sin(Math.PI * t), 1.18 + t * .68])), arc(9, t => Q([.17 + .055 * Math.sin(Math.PI * t), 1.24 + t * .56])), .015, MT.steel, MT.gold); } } },
  /** 丈八蛇矛 */
  she(g) { shaft(g, -1.05, 1.36, .025, MT.armD, 7); knob(g, -1.02, .036, .05); knob(g, 1.34, .046, .05); tassel(g, 1.29, .08, .28); g.blade(arc(14, t => [1.38 + t * .72, Math.sin(t * Math.PI * 3.2) * .048 * (1 - t * .35), t > .97 ? .001 : .05 * (1 - t * .5) + .006]), .017, { b: W }); },
  /** 劍 */
  jian(g) { shaft(g, -.12, .08, .017, MT.lea); knob(g, -.14, .03, .022); g.box([0, .095, 0], [.075, .018, .022], { b: W, m: MT.gold }); g.blade([[.11, 0, .034], [.6, 0, .03], [.88, 0, .025], [1.02, 0, .001]], .01, { b: W }); },
  /** 大斧 */
  axe(g) { shaft(g, -.95, 1.3, .025, MT.wood, 7); knob(g, -.93, .036, .05); knob(g, 1.3, .045, .05); curved(g, arc(9, t => [.32 + .05 * Math.sin(Math.PI * t), .92 + t * .62 - .06 + .0]), arc(9, t => [.03 + .05 * Math.pow(Math.abs(t - .5) * 2, 2), 1.08 + t * .2]), .024, MT.steel, MT.gold); g.blade([[1.34, 0, .016], [1.42, 0, .034], [1.62, 0, .001]], .014, { b: W }); g.plate([[-.02, 1.06], [-.2, 1.14], [-.02, 1.24]], .016, { b: W, m: MT.steel }); },
  /** 雙鐵戟／鐵錘 */
  mace(g) { shaft(g, -.3, .62, .02, MT.wood); knob(g, -.3, .032, .035); g.loft([[.56, .04], [.62, .1], [.72, .135], [.84, .135], [.94, .1], [1.0, .04]].map(([y, r]) => ring(0, y, 0, r, r, W)), { n: 8, m: MT.armD }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = [Math.cos(a), 0, Math.sin(a)]; for (const y of [.7, .86]) g.tube([[d[0] * .12, y, d[2] * .12, .022, 1, W], [d[0] * .2, y, d[2] * .2, .002, 1, W]], { n: 4, m: MT.steel }); } },
  /** 羽扇 */
  fan(g) { shaft(g, -.1, .08, .013, MT.wood); knob(g, .085, .02, .016); for (let i = 0; i < 9; i++) { const a = (i - 4) * .2, c = Math.cos(a), s = Math.sin(a), f = p => [p[0] * c + p[1] * s, .07 + p[1] * c - p[0] * s, p[2] + (i % 2 ? .004 : -.004)]; g.plate([[-.012, .02], [.012, .02], [.036, .2], [.034, .33], [0, .41], [-.034, .33], [-.036, .2]], .003, { b: W, m: i % 4 === 0 ? MT.gold : MT.ivory, f, inn: .9 }); } },
  /** 弓：左手拿，弦的中間跟著 sd 骨頭 */
  bow(g, big) {
    const k = big ? 1.12 : 1, L = [[0, 0, .021], [.018, .14, .02], [.0, .3, .019], [-.07, .47, .016], [-.155, .6, .013], [-.178, .68, .011], [-.158, .74, .008]].map(([x, y, r]) => [x * k, y * k, r * (big ? 1.25 : 1)]); for (const s of [1, -1]) g.tube(L.map(([x, y, r], i) => [x, y * s, 0, r, 1.5, W, big && (i === 0 || i > 4) ? MT.gold : big ? MT.red : MT.wood]), { n: 5, cap1: 1, up: [0, 0, 1] });
    const S = b1('sd'); for (const s of [1, -1]) g.tube([[-.17 * k, .69 * k * s, 0, .0045, 1, W], [-.17 * k, 0, 0, .0045, 1, S]], { n: 3, m: MT.ivory, up: [0, 0, 1] });
    g.tube([[-.17 * k, 0, 0, .007, 1, S], [.6, 0, 0, .007, 1, S]], { n: 4, m: MT.wood, up: [0, 1, 0] }); g.plate([[.6, .02], [.72, 0], [.6, -.02]], .008, { b: S, m: MT.steel }); for (const r of [0, 1]) g.plate([[-.15, 0], [-.17, .035], [-.05, .035], [.0, 0]], .002, { b: S, m: MT.ivory, f: r ? p => [p[0], p[1], p[2]] : p => [p[0], p[2], p[1]] });
  },
  /** 盾：法線朝 +x */
  shield(g, q) {
    const S = b1('sd'), out = (y, w) => [.05 - w * w * .55, y, w], H = .5, Wd = .27, bx = (u, v) => { const y = -H + v * H * 2, top = Math.max(0, (v - .78) / .22), w = (u - .5) * 2 * Wd * (1 - top * top * .55) * (1 - Math.max(0, (.1 - v) / .1) * .18); return out(y, w); };
    g.sheet(q < .7 ? 2 : 4, q < .7 ? 5 : 7, (u, v) => [bx(.06 + u * .88, .035 + v * .93), S], { m: MT.cloth }); g.sheet(q < .7 ? 2 : 4, q < .7 ? 3 : 5, (u, v) => { const p = bx(1 - u, v); return [[p[0] - .022, p[1], p[2]], S]; }, { m: MT.wood });
    const lo = q < .7, per = []; for (let i = 0; i <= 6; i += lo ? 3 : 1) per.push([i / 6, 0]); for (let i = 1; i <= 7; i += lo ? 3 : 1) per.push([1, i / 7]); for (let i = 1; i <= 6; i += lo ? 2 : 1) per.push([1 - i / 6, 1]); for (let i = 1; i <= 7; i += lo ? 3 : 1) per.push([0, 1 - i / 7]); g.tube(per.map(([u, v]) => { const p = bx(u, v); return [p[0], p[1], p[2], .017, 1, S]; }), { n: lo ? 3 : 4, m: MT.armD });
    g.loft([[.055, .115, MT.armD], [.075, .112, MT.gold], [.088, .078, MT.gold], [.11, .06, MT.armD], [.125, .02, MT.armD]].map(([x, r, m]) => ({ p: [x - .012, .04, 0], u: [0, r, 0], v: [0, 0, r], b: S, m })), { n: lo ? 6 : 9, cap1: 1 }); for (const y of [-.3, .34]) g.box([.046, y, 0], [.01, .016, .2], { b: S, m: MT.gold });
  },
  /** 旗桿：手握的地方以上 3.2 公尺 */
  pole(g) { shaft(g, -1.02, 3.12, .024, MT.red, 6); knob(g, 3.1, .045, .05); tassel(g, 3.04, .06, .26); g.blade([[3.14, 0, .014], [3.24, 0, .05], [3.46, 0, .001]], .014, { b: W }); g.box([-.0, 2.98, 0], [.05, .012, .012], { b: W, m: MT.gold }); },
  /** 箭筒 */
  quiver(g, q) { const C = b1('che'); g.tube([[-.2, 1.02, .02, .06, 1, C], [-.22, 1.46, .1, .068, 1, C]], { n: 7, m: MT.lea, cap0: 1 }); for (let i = 0; i < (q < .7 ? 3 : 5); i++) { const a = i * 1.26, x = -.222 + Math.cos(a) * .032, z = .104 + Math.sin(a) * .032; g.tube([[x, 1.44, z, .006, 1, C], [x - .006, 1.6, z + .02, .006, 1, C]], { n: 3, m: MT.wood }); g.plate([[-.022, 0], [.022, 0], [.02, .09], [-.02, .09]], .003, { b: C, m: i % 2 ? MT.red : MT.ivory, f: p => [x + p[0], 1.55 + p[1], z + .015 + p[2]] }); } }
};
module.exports = { horse, WP };
