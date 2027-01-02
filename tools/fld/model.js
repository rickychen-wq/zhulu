/* 逐鹿戰場的模型：兵、將、馬、兵器。骨頭編號見 B；材質編號見 MT。休息姿勢＝站直、手自然下垂（馬上的人兩腿跨著馬） */
'use strict';
const { V, M, Mesh } = require('./geo.js');
const B = {}; 'pel spi che hed rua rfa rha lua lfa lha rth rsh rft lth lsh lft wp sd skF skB cp1 cp2 cp3 plm body rump nk1 nk2 hhd tl1 tl2 fr1 fr2 fr3 fl1 fl2 fl3 hr1 hr2 hr3 hr4 hl1 hl2 hl3 hl4'.split(' ').forEach((k, i) => { B[k] = i; });
const NB = Object.keys(B).length;
const MT = { skin: 0, cloth: 1, clothD: 2, arm: 3, armD: 4, lea: 5, steel: 6, gold: 7, hair: 8, wood: 9, coat: 10, coatD: 11, red: 12, ivory: 13, cape: 14, pants: 15 };
/* 關節位置（休息姿勢） */
const J = { pel: [0, .96, 0], spi: [0, 1.06, 0], che: [0, 1.22, 0], hed: [.01, 1.48, 0], rua: [0, 1.42, .215], rfa: [0, 1.14, .215], rha: [0, .88, .215], lua: [0, 1.42, -.215], lfa: [0, 1.14, -.215], lha: [0, .88, -.215], rth: [0, .93, .105], rsh: [0, .5, .105], rft: [0, .09, .105], lth: [0, .93, -.105], lsh: [0, .5, -.105], lft: [0, .09, -.105], wp: [0, 0, 0], sd: [0, 0, 0], skF: [.05, 1, 0], skB: [-.05, 1, 0], cp1: [-.13, 1.44, 0], cp2: [-.19, 1.1, 0], cp3: [-.24, .74, 0], plm: [-.02, 1.9, 0] };
const PAR = { pel: null, spi: 'pel', che: 'spi', hed: 'che', rua: 'che', rfa: 'rua', rha: 'rfa', lua: 'che', lfa: 'lua', lha: 'lfa', rth: 'pel', rsh: 'rth', rft: 'rsh', lth: 'pel', lsh: 'lth', lft: 'lsh', wp: null, sd: null, skF: 'pel', skB: 'pel', cp1: 'che', cp2: 'cp1', cp3: 'cp2', plm: 'hed' };
/* 馬：站著的休息姿勢，馬背高 1.52 */
Object.assign(J, { body: [0, 1.2, 0], rump: [-.38, 1.24, 0], nk1: [.62, 1.36, 0], nk2: [.9, 1.72, 0], hhd: [1.12, 2.02, 0], tl1: [-.9, 1.36, 0], tl2: [-1.06, 1.02, 0],
  fr1: [.5, .94, .17], fr2: [.53, .52, .17], fr3: [.52, .16, .17], fl1: [.5, .94, -.17], fl2: [.53, .52, -.17], fl3: [.52, .16, -.17],
  hr1: [-.58, 1.16, .17], hr2: [-.46, .86, .19], hr3: [-.76, .54, .18], hr4: [-.7, .16, .18], hl1: [-.58, 1.16, -.17], hl2: [-.46, .86, -.19], hl3: [-.76, .54, -.18], hl4: [-.7, .16, -.18] });
Object.assign(PAR, { body: null, rump: 'body', nk1: 'body', nk2: 'nk1', hhd: 'nk2', tl1: 'rump', tl2: 'tl1', fr1: 'body', fr2: 'fr1', fr3: 'fr2', fl1: 'body', fl2: 'fl1', fl3: 'fl2', hr1: 'rump', hr2: 'hr1', hr3: 'hr2', hr4: 'hr3', hl1: 'rump', hl2: 'hl1', hl3: 'hl2', hl4: 'hl3' });

const b1 = k => [B[k], B[k], 1], b2 = (a, b, w) => [B[a], B[b], w], ring = (x, y, z, rx, rz, b, m) => ({ p: [x, y, z], u: [rx, 0, 0], v: [0, 0, rz], b, m });
/** 花紋：1 札甲鱗片、2 布紋直褶、3 毛流 */
const PT = { lam: 1, fold: 2, fur: 3 };

/** 人。o：{ q 細緻度, arm 0 皮甲 1 札甲 2 將軍甲, hat, beard, ride 騎馬（腿另外擺）, cape, bare 沒有頭盔 } */
function human(o) {
  const g = new Mesh(); g.dec = !!o.sd; const q = o.q || 1, N = n => Math.max(q < .45 ? 3 : 4, Math.round(n * q)), gen = o.arm === 2, A = gen ? 1.06 : 1, trim = gen ? MT.gold : MT.armD;
  /* 軀幹 */
  g.loft([ring(0, .9, 0, .15, .175, b1('pel')), ring(0, 1.0, 0, .145 * A, .172 * A, b2('pel', 'spi', .7)), ring(0, 1.1, 0, .142 * A, .172 * A, b2('spi', 'che', .7)), ring(.008, 1.22, 0, .162 * A, .196 * A, b2('che', 'spi', .75)), ring(.012, 1.33, 0, .168 * A, .212 * A, b1('che')), ring(0, 1.42, 0, .142 * A, .2 * A, b1('che')), ring(-.005, 1.475, 0, .085, .12, b1('che')), ring(0, 1.5, 0, .06, .066, b2('che', 'hed', .5))], { n: N(12), m: o.arm ? MT.arm : MT.lea, pt: PT.lam, uv: [14, 11] });
  if (gen) { g.loft([ring(.176, 1.3, .085, .016, .062, b1('che')), ring(.19, 1.3, .085, .002, .04, b1('che'))].map((r, i) => ({ p: [.17 + i * .022, 1.3, .085], u: [0, i ? .03 : .064, 0], v: [0, 0, i ? .03 : .064], b: b1('che') })), { n: N(8), m: MT.gold, cap1: 1 }); g.loft([0, 1].map(i => ({ p: [.17 + i * .022, 1.3, -.085], u: [0, i ? .03 : .064, 0], v: [0, 0, i ? .03 : .064], b: b1('che') })), { n: N(8), m: MT.gold, cap1: 1 }); }      // 護心鏡
  const X = !!o.sd;      // 影子用：小零件都不要
  /* 腰帶 */
  if (!X) g.loft([ring(0, .975, 0, .158 * A, .186 * A, b1('pel')), ring(0, 1.045, 0, .154 * A, .183 * A, b2('pel', 'spi', .6))], { n: N(12), m: gen ? MT.gold : MT.lea });
  if (gen) g.box([.165, 1.01, 0], [.018, .045, .055], { b: b1('pel'), m: MT.gold });
  /* 戰裙：前後兩片跟著大腿走 */
  const sk = (P, a) => { const c = Math.cos(a), w = Math.min(1, Math.abs(c) * 1.25), d = Math.min(1, (1 - P[1]) / .25); return c >= 0 ? b2('skF', 'pel', w * d) : b2('skB', 'pel', w * d); }, SL = o.ride ? .74 : gen ? .46 : .565;
  if (!o.ride) g.loft([ring(0, 1.0, 0, .15, .178), ring(0, .88, 0, .182, .208), ring(0, .74, 0, .206, .232), ring(0, .64, 0, .222, .246), ring(0, SL, 0, .23, .254)].map(r => { delete r.b; return r; }), { n: N(14), m: MT.cloth, pt: PT.fold, uv: [1, 1], bf: sk });
  else { for (const s of [1, -1]) g.sheet(3, 3, (u, v) => { const a = (u - .5) * 1.9, r = .19 + v * .16; return [[.02 + Math.sin(a) * (.17 + v * .16), 1.0 - v * .34, s * (.12 + r * .42 * Math.cos(a) + v * .1)], b2('pel', s > 0 ? 'rth' : 'lth', 1 - v * .75)]; }, { m: MT.cloth, pt: PT.fold }); }
  /* 甲裙：四片 */
  if (o.arm && !X) for (const [c, w, dir] of [[0, .82, 'skF'], [Math.PI, .82, 'skB'], [Math.PI / 2, .62, 'rth'], [-Math.PI / 2, .62, 'lth']]) {
    const top = 1.01, low = gen ? .62 : .72, k = gen ? 1.03 : 1, bb = d => b2(dir, 'pel', Math.min(1, d) * (dir[1] === 't' ? .45 : 1)); g.loft([ring(0, top, 0, .166 * k, .192 * k, bb(.1)), ring(0, (top + low) / 2, 0, .2 * k, .226 * k, bb(.6)), ring(0, low + .03, 0, .224 * k, .248 * k, bb(1)), ring(0, low, 0, .228 * k, .252 * k, bb(1), trim)], { n: Math.max(2, N(4)), a: [c - w / 2, c + w / 2], m: MT.arm, pt: PT.lam, uv: [4, 11] });
  }
  /* 手臂、護肩、護腕、手 */
  for (const [s, U, F, H] of [[1, 'rua', 'rfa', 'rha'], [-1, 'lua', 'lfa', 'lha']]) {
    const z = .215 * s;
    g.loft([ring(0, 1.45, z * .9, .052, .05, b2(U, 'che', .4)), ring(0, 1.4, z, .068, .066, b2(U, 'che', .8)), ring(0, 1.28, z, .064, .062, b1(U)), ring(0, 1.17, z, .058, .056, b2(U, F, .75)), ring(0, 1.12, z, .055, .054, b2(U, F, .4)), ring(0, 1.07, z, .056, .054, b1(F))], { n: N(8), m: MT.cloth });
    g.loft([ring(0, 1.1, z, .062, .06, b2(F, U, .8)), ring(0, 1.0, z, .056, .054, b1(F)), ring(0, .9, z, .046, .044, b1(F))], { n: N(8), m: gen ? MT.arm : MT.lea }); if (gen) g.loft([ring(0, .925, z, .053, .051, b1(F)), ring(0, .9, z, .051, .049, b1(F))], { n: N(8), m: MT.gold });
    g.loft([ring(0, .905, z, .03, .036, b1(H)), ring(.005, .865, z, .046, .044, b1(H)), ring(.008, .825, z, .046, .042, b1(H)), ring(.008, .79, z, .024, .024, b1(H))], { n: N(6), m: gen ? MT.skin : MT.lea, cap1: 1 });
    /* 護肩：像屋簷一樣往外蓋 */
    const pd = gen ? 1.18 : 1; if (o.arm && !X) { const R = (y, r, w, m) => ({ p: [0, y, z * (gen ? 1.03 : 1.02) + s * (1.47 - y) * .1], u: [r * pd, 0, 0], v: [0, 0, r * .92 * pd], b: b2(U, 'che', w), m }); g.loft([R(1.485, .02, .3), R(1.472, .07, .35), R(1.43, .108, .5), R(1.365, .122, .65), R(1.3, .13, .75), R(1.285, .131, .75, trim)], { n: N(10), m: MT.arm, pt: PT.lam, uv: [7, 13] }); if (gen) g.loft([R(1.27, .124, .8), R(1.22, .13, .85), R(1.208, .131, .85, MT.gold)], { n: N(10), m: MT.arm, pt: PT.lam, uv: [7, 13] }); }
  }
  /* 腿：馬上的人大腿往前、往外 */
  for (const [s, T, S, F] of [[1, 'rth', 'rsh', 'rft'], [-1, 'lth', 'lsh', 'lft']]) {
    const z = .105 * s;
    g.loft([ring(0, .96, z, .1, .098, b2(T, 'pel', .5)), ring(0, .84, z, .096, .094, b1(T)), ring(0, .66, z, .08, .078, b1(T)), ring(0, .55, z, .068, .066, b2(T, S, .7)), ring(0, .5, z, .066, .064, b2(T, S, .5)), ring(0, .44, z, .064, .062, b1(S))], { n: N(8), m: MT.pants });
    g.loft([ring(0, .475, z, .072, .07, b2(S, T, .75)), ring(-.008, .36, z, .07, .066, b1(S)), ring(-.004, .2, z, .052, .05, b1(S)), ring(0, .09, z, .05, .048, b2(S, F, .5)), ring(.01, .055, z, .055, .05, b1(F))], { n: N(8), m: MT.lea });
    if (gen) g.loft([ring(.012, .5, z, .078, .07, b2(S, T, .7)), ring(.012, .34, z, .074, .066, b1(S)), ring(.006, .17, z, .058, .054, b1(S), MT.gold)], { n: Math.max(3, N(5)), a: [-1.2, 1.2], m: MT.arm });
    g.loft([[-.075, .035, .03, .034], [-.03, .05, .048, .046], [.06, .045, .045, .05], [.14, .032, .033, .046], [.19, .024, .018, .03]].map(([x, y, ry, rz]) => ({ p: [x, y, z], u: [0, ry, 0], v: [0, 0, rz], b: b1(F) })), { n: N(6), m: MT.lea, cap0: 1, cap1: 1 });
  }
  if (!o.nohead) head(g, o, N); if (o.cape) cape(g, o); return g;
}

function head(g, o, N) {
  const H = b1('hed'), r = (y, x, rx, rz, m) => ring(x, y, 0, rx, rz, H, m), gen = o.arm === 2, only = o.only;
  if (!only || only === 'face') {
  g.loft([ring(0, 1.44, 0, .056, .056, b2('che', 'hed', .6)), ring(.005, 1.54, 0, .053, .053, H)], { n: N(7), m: MT.skin });
  g.loft([r(1.512, .03, .035, .032), r(1.535, .026, .068, .056), r(1.575, .02, .092, .076), r(1.625, .014, .104, .086), r(1.68, .006, .108, .09), r(1.735, 0, .098, .084), r(1.775, 0, .066, .058), r(1.79, 0, .02, .02)], { n: N(10), m: MT.skin });
  if ((o.q || 1) > .7) g.plate([[0, -.022], [.03, -.018], [.008, .03]], .012, { m: MT.skin, b: H, f: p => [.112 + p[0], 1.628 + p[1], p[2]] });      // 鼻子
  if ((o.q || 1) > .7) for (const s of [1, -1]) { g.box([.104, 1.652, s * .038], [.01, .0075, .02], { b: H, m: MT.hair, ax: [[1, 0, 0], V.norm([0, 1, s * .22]), V.norm([-.25, -s * .22, 1])] }); g.box([.108, 1.634, s * .038], [.004, .006, .011], { b: H, m: MT.ivory }); g.box([.1115, 1.634, s * .037], [.002, .0055, .005], { b: H, m: MT.hair }); }
  }
  const bd = o.beard; if (bd && (!only || only === 'beard')) {      // 鬍子：long 美髯、full 絡腮、short 短鬚
    const L = { long: .4, full: .13, short: .08 }[bd]; g.sheet(4, 4, (u, v) => { const a = (u - .5) * (bd === 'full' ? 2.6 : 1.5), w = 1 - v * (bd === 'long' ? .62 : .55), rr = bd === 'full' ? .1 : .088; return [[.022 + Math.cos(a) * rr * (1 - v * .1) + v * (bd === 'long' ? .07 : .02), 1.565 - v * L - (1 - Math.cos(a)) * .02 * (1 - v), Math.sin(a) * rr * .92 * w], v > .3 && bd === 'long' ? b2('hed', 'che', 1 - v * .45) : H]; }, { m: MT.hair, pt: PT.fur });
    if (bd === 'full') g.loft([r(1.51, .03, .05, .05), r(1.53, .026, .078, .068), r(1.575, .02, .1, .083), r(1.62, .008, .106, .09)], { n: N(10), m: MT.hair, a: [-1.45, 1.45] });
    g.box([.116, 1.594, 0], [.008, .009, .04], { b: H, m: MT.hair });
  }
  if (only && only !== 'hat') return;
  const h = o.hat || 'helm', rim = gen ? MT.gold : MT.armD;
  if (h !== 'helm' && h !== 'pheas' && h !== 'wing') g.loft([r(1.6, -.03, .092, .092), r(1.68, -.012, .118, .098), r(1.745, -.006, .108, .094), r(1.795, -.006, .07, .064), r(1.81, -.006, .015, .015)], { n: N(10), m: MT.hair, a: h === 'bun' ? null : null });
  if (h === 'helm' || h === 'pheas' || h === 'wing') {
    g.loft([r(1.668, 0, .128, .118, rim), r(1.685, 0, .131, .121, rim), r(1.7, 0, .126, .116), r(1.755, 0, .115, .105), r(1.805, -.002, .082, .075), r(1.838, -.004, .036, .034), r(1.86, -.004, .02, .02, rim), r(1.905, -.006, .012, .012, rim), r(1.93, -.006, .002, .002, rim)], { n: N(12), m: MT.arm });
    g.loft([[1.69, .126, .117], [1.6, .134, .128], [1.52, .16, .158], [1.505, .164, .162]].map(([y, a, b], i) => ring(-.01, y, 0, a, b, i > 1 ? b2('hed', 'che', .55) : H, i === 3 ? rim : null)).map(x => { if (x.m == null) delete x.m; return x; }), { n: N(10), a: [1.0, Math.PI * 2 - 1.0], m: MT.arm, pt: PT.lam, uv: [9, 13] });      // 護頸
    g.sheet(4, 1, (u, v) => { const a = (u - .5) * 1.5; return [[Math.cos(a) * (.128 + v * .045), 1.685 - v * .012, Math.sin(a) * (.12 + v * .02)], H]; }, { m: rim });
    if (gen) g.plate([[-.02, 0], [.02, 0], [.034, .05], [0, .11], [-.034, .05]], .012, { m: MT.gold, b: H, f: p => [.128 + p[2] - p[1] * .18, 1.69 + p[1], p[0]] });
    /* 盔纓 */
    const P = b1('plm'), Q = b2('plm', 'hed', .6); g.tube(gen ? [[-.005, 1.9, 0, .016, 1, Q], [-.03, 1.965, 0, .036, 1, Q], [-.095, 1.975, 0, .048, 1, P], [-.17, 1.91, 0, .05, 1, P], [-.225, 1.79, 0, .042, 1, P], [-.245, 1.64, 0, .028, 1, P], [-.24, 1.52, 0, .006, 1, P]] : [[-.005, 1.895, 0, .014, 1, Q], [-.03, 1.94, 0, .032, 1, Q], [-.085, 1.935, 0, .038, 1, P], [-.14, 1.86, 0, .034, 1, P], [-.17, 1.75, 0, .022, 1, P], [-.175, 1.67, 0, .004, 1, P]], { n: N(6), m: gen ? MT.cape : MT.red });
    if (h === 'pheas') for (const s of [1, -1]) { const L = []; for (let i = 0; i <= 9; i++) { const t = i / 9; L.push([.02 - .1 * t - .62 * t * t, 1.83 + .62 * Math.sin(t * 2.2) * (1 - t * .25), s * (.05 + .2 * t), .008 + .017 * Math.sin(Math.PI * Math.min(1, t * 1.05)), 1, b2('plm', 'hed', Math.min(1, t * 2)), i % 2 ? MT.red : MT.gold]); } g.tube(L, { n: 4 }); g.loft([ring(.02, 1.76, s * .055, .025, .025, H), ring(.018, 1.84, s * .058, .014, .014, H)], { n: 5, m: MT.gold }); }      // 翎子
    if (h === 'wing') for (const s of [1, -1]) g.plate([[0, 0], [.03, -.03], [-.05, .02], [-.13, .13], [-.17, .27], [-.09, .2], [-.03, .1]], .008, { m: MT.gold, b: H, f: p => [p[0] - .01, 1.72 + p[1], s * (.118 + p[1] * .22) + p[2]] });
  } else if (h === 'scholar') {      // 綸巾
    g.loft([r(1.7, 0, .122, .108), r(1.79, -.008, .116, .1), r(1.86, -.02, .098, .084), r(1.9, -.034, .05, .045), r(1.905, -.036, .01, .01)], { n: N(10), m: MT.ivory }); g.loft([r(1.69, 0, .126, .112), r(1.72, 0, .125, .111)], { n: N(10), m: MT.cloth }); for (const s of [1, -1]) g.sheet(1, 4, (u, v) => [[-.115 - v * .05 - Math.sin(v * 3) * .012, 1.72 - v * .34, s * (.03 + u * .045 + v * .02)], b2('hed', 'plm', 1 - v * .8)], { m: MT.ivory });
  } else if (h === 'crown') {      // 冠
    g.loft([r(1.74, -.01, .1, .09), r(1.77, -.012, .096, .086), r(1.8, -.02, .06, .056), r(1.87, -.03, .052, .05), r(1.9, -.034, .038, .038)], { n: N(8), m: MT.gold, cap1: 1 }); g.box([-.03, 1.85, 0], [.008, .008, .15], { b: H, m: MT.gold }); g.loft([r(1.695, 0, .114, .1), r(1.73, 0, .11, .097)], { n: N(10), m: MT.cape });
  } else if (h === 'bun') {      // 女將：高髻、髮簪、長髮
    g.loft([r(1.79, -.03, .05, .045), r(1.84, -.045, .062, .056), r(1.89, -.055, .05, .046), r(1.915, -.06, .01, .01)], { n: N(8), m: MT.hair }); g.loft([r(1.785, -.028, .056, .05), r(1.805, -.032, .056, .05)], { n: N(8), m: MT.gold }); g.box([-.05, 1.85, 0], [.006, .006, .13], { b: H, m: MT.gold });
    g.sheet(4, 6, (u, v) => { const a = Math.PI + (u - .5) * 2.4 * (1 - v * .45); return [[Math.cos(a) * (.115 + v * .03) - v * .05, 1.72 - v * .62, Math.sin(a) * .1 * (1 - v * .25)], v > .4 ? b2('plm', 'hed', (v - .4) * 1.4) : H]; }, { m: MT.hair, pt: PT.fur });
  } else if (h === 'band') {      // 頭巾
    g.loft([r(1.69, 0, .121, .102), r(1.735, 0, .117, .1)], { n: N(10), m: MT.cloth }); for (const s of [1, -1]) g.sheet(1, 3, (u, v) => [[-.115 - v * .09, 1.715 - v * .2 - u * .03, s * .02 + s * v * .05], b2('hed', 'plm', 1 - v * .8)], { m: MT.cloth }); g.loft([r(1.79, -.03, .04, .04), r(1.85, -.045, .05, .046), r(1.89, -.05, .01, .01)], { n: N(6), m: MT.hair });
  }
}
function cape(g, o) {
  const nu = Math.max(4, Math.round(7 * (o.q || 1))), nv = Math.max(5, Math.round(9 * (o.q || 1))), L = o.ride ? .98 : 1.16; g.sheet(nu, nv, (u, v) => {
    const a = (u - .5), y = 1.455 - v * L, w = .21 + v * .2, x = -.135 - .05 * Math.sin(Math.min(1, v * 2) * 1.57) - v * .13 + Math.cos(a * 3) * .02 - (o.ride ? v * v * .1 : 0), fold = Math.sin(u * 15.5) * .022 * v, z = a * 2 * w, f = Math.max(0, 1 - v * 4) * Math.abs(a) * 2;
    const t = v * L / .36, i = Math.min(2, Math.floor(t)), k = Math.min(1, t - i), bn = ['cp1', 'cp2', 'cp3']; return [[x + fold + f * .12, y - f * .015, z], i < 2 ? b2(bn[i], bn[i + 1], 1 - k * k * .5 * (k > .5 ? 2 : 1) * .9) : b1('cp3')];
  }, { m: MT.cape, pt: PT.fold });
  if (!o.sd) g.loft([ring(0, 1.435, 0, .15, .2, b1('che')), ring(0, 1.48, 0, .105, .14, b1('che')), ring(0, 1.51, 0, .09, .1, b1('che'))], { n: Math.max(7, Math.round(11 * (o.q || 1))), m: MT.cape });
}
module.exports = { B, NB, MT, J, PAR, PT, human, b1, b2, ring, head, cape };
