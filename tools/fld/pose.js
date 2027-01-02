/* 姿勢與動作：手腳用反向運動學（給手、腳、兵器的位置，關節自己算） */
'use strict';
const { V, M } = require('./geo.js'), { B, NB, J, PAR } = require('./model.js');
const D = Math.PI / 180, ypr = a => a ? M.mulR(M.ry(a[0] * D), M.mulR(M.rz(a[1] * D), M.rx((a[2] || 0) * D))) : M.id().r, UP = [0, 1, 0];
const basis = (d, n) => { const y = V.mul(d, -1), z = V.norm(V.sub(n, V.mul(d, V.dot(n, d)))), x = V.cross(y, z); return M.cols(x, y, z); };      // 休息時骨頭朝 -y、鉸鏈是 +z
/** 兩節骨頭：S 起點、T 目標、a b 長度、pole 往哪邊彎 */
function ik(S, T, a, b, pole) {
  let d = V.sub(T, S), L = V.len(d); d = V.mul(d, 1 / (L || 1)); L = Math.max(Math.abs(a - b) + .002, Math.min(a + b - .0015, L)); const c = (a * a + L * L - b * b) / (2 * a * L), s = Math.sqrt(Math.max(0, 1 - c * c)), p = V.norm(V.sub(pole, V.mul(d, V.dot(pole, d)))), E = V.add(S, V.add(V.mul(d, a * c), V.mul(p, a * s))), T2 = V.add(S, V.mul(d, L)); return { E, T: T2, d1: V.norm(V.sub(E, S)), d2: V.norm(V.sub(T2, E)), n: V.cross(d, p) };
}
const len = (a, b) => V.len(V.sub(J[a], J[b])), LU = len('rua', 'rfa'), LF = len('rfa', 'rha'), LT = len('rth', 'rsh'), LS = len('rsh', 'rft');
/** 一個姿勢 → 每根骨頭的世界矩陣（{r,t}）。p 的欄位看 REST */
const REST = { pel: [0, .96, 0], pr: [0, 0, 0], spi: [0, 0, 0], che: [0, 0, 0], hed: [0, 0, 0], fr: [0, .09, .105, 0], fl: [0, .09, -.105, 0], kr: [1, 0, .15], kl: [1, 0, -.15], w: [.1, .9, .3], wu: [0, 1, 0], we: [1, 0, 0], rh: 0, lh: null, lhw: null, hr: null, er: [-1, -.35, .55], el: [-1, -.35, -.55], s: null, sn: [1, 0, 0], str: null, cp: [-8, -4, -2], cz: 0, plm: 0, sk: 0, mv: [0, 0, 0] };
function solve(p, H) {
  const W = new Array(NB); for (let i = 0; i < NB; i++) W[i] = M.id(); const at = (k, v) => V.add(M.ap(W[B[k]].r, v), W[B[k]].t), child = (k, rot) => { const P = PAR[k]; W[B[k]] = { r: M.mulR(W[B[P]].r, rot), t: at(P, V.sub(J[k], J[P])) }; };
  let pel = p.pel, base = M.id().r; if (H) { base = W[B.body].r; }
  if (H) horsePose(H, W, at, child); if (H) { base = W[B.body].r; pel = V.add(at('body', V.sub(p.pel, J.body)), [0, 0, 0]); }
  W[B.pel] = { r: M.mulR(base, ypr(p.pr)), t: pel }; child('spi', ypr(p.spi)); child('che', ypr(p.che)); child('hed', ypr(p.hed));
  const G = v => H ? at('body', V.sub(v, J.body)) : v, GR = v => H ? M.ap(base, v) : v;
  /* 腿 */
  const th = {}; for (const [T, S, F, f, k] of [['rth', 'rsh', 'rft', p.fr, p.kr], ['lth', 'lsh', 'lft', p.fl, p.kl]]) { const hip = at('pel', V.sub(J[T], J.pel)), q = ik(hip, G(f.slice(0, 3)), LT, LS, V.norm(GR(M.ap(M.ry((p.pr[0] || 0) * D * .6), k)))), foot = M.mulR(base, M.mulR(M.ry(((p.pr[0] || 0) * .5 + (f[4] || 0)) * D), M.rz((f[3] || 0) * D))); W[B[T]] = { r: basis(q.d1, q.n), t: hip }; W[B[S]] = { r: basis(q.d2, q.n), t: q.E }; W[B[F]] = { r: foot, t: q.T }; const l = M.ap(M.T(W[B.pel].r), q.d1); th[T] = Math.atan2(l[0], -l[1]) / D; }
  const f1 = Math.max(th.rth, th.lth, 0), f2 = Math.min(th.rth, th.lth, 0); child('skF', M.rz((f1 * .6 + p.sk) * D)); child('skB', M.rz((f2 * .55 - p.sk) * D));
  /* 兵器、手 */
  const u = V.norm(GR(p.wu)), e = V.norm(V.sub(GR(p.we), V.mul(u, V.dot(GR(p.we), u)))), wp = G(p.w); W[B.wp] = { r: M.cols(e, u, V.cross(e, u)), t: wp }; const on = k => V.add(wp, V.mul(u, k));
  const arm = (U, F, h, T, pole) => { const S = at('che', V.sub(J[U], J.che)), q = ik(S, T, LU, LF, V.norm(GR(pole))), n = V.mul(q.n, -1); W[B[U]] = { r: basis(q.d1, n), t: S }; W[B[F]] = { r: basis(q.d2, n), t: q.E }; W[B[h]] = { r: basis(q.d2, n), t: q.T }; return q; };
  const GRIP = .055, sh = (U, T) => { const S = at('che', V.sub(J[U], J.che)), d = V.norm(V.sub(T, S)); return V.sub(T, V.mul(d, GRIP)); };      // 手腕在握的地方前面一點
  arm('rua', 'rfa', 'rha', sh('rua', p.hr ? G(p.hr) : on(p.rh)), p.er);
  let sd = null; if (p.s) { const n = V.norm(GR(p.sn)), up = V.norm(V.sub(GR(p.su || UP), V.mul(n, V.dot(GR(p.su || UP), n)))); sd = { r: M.cols(n, up, V.cross(n, up)), t: G(p.s) }; W[B.sd] = sd; }
  const lt = p.lhw != null ? on(p.lhw) : p.s ? V.sub(sd.t, V.mul(V.norm(GR(p.sn)), .05)) : p.lh ? G(p.lh) : at('che', [.1, -.42, -.3]); arm('lua', 'lfa', 'lha', sh('lua', lt), p.el);
  if (p.str) { W[B.sd] = { r: p.strU ? (() => { const x = V.norm(GR(p.strU)), y = V.norm(V.sub(u, V.mul(x, V.dot(u, x)))); return M.cols(x, y, V.cross(x, y)); })() : W[B.wp].r, t: G(p.str) }; }
  /* 披風、盔纓 */
  const c = p.cp, z = p.cz || 0; child('cp1', M.mulR(M.rz(c[0] * D), M.rx(z * .3 * D))); child('cp2', M.mulR(M.rz(c[1] * D), M.rx(z * .5 * D))); child('cp3', M.mulR(M.rz(c[2] * D), M.rx(z * D))); child('plm', M.rz((p.plm || 0) * D));
  if (p.mv && (p.mv[0] || p.mv[1] || p.mv[2])) for (const m of W) m.t = V.add(m.t, p.mv); return W;
}
const HREST = { b: [0, 1.2, 0], br: [0, 0, 0], rump: 0, nk1: 0, nk2: 0, hd: 0, ny: 0, tl: [0, 0], tz: 0, fr: [0, 0, 0], fl: [0, 0, 0], hr: [0, 0, 0, 0], hl: [0, 0, 0, 0] };
function horsePose(h, W, at, child) {
  W[B.body] = { r: ypr(h.br), t: h.b }; child('rump', M.rz(h.rump * D)); child('nk1', M.mulR(M.ry(h.ny * .4 * D), M.rz(h.nk1 * D))); child('nk2', M.mulR(M.ry(h.ny * .4 * D), M.rz(h.nk2 * D))); child('hhd', M.mulR(M.ry(h.ny * .3 * D), M.rz(h.hd * D))); child('tl1', M.mulR(M.rz(h.tl[0] * D), M.rx(h.tz * D))); child('tl2', M.mulR(M.rz(h.tl[1] * D), M.rx(h.tz * 1.4 * D)));
  for (const k of ['fr', 'fl', 'hr', 'hl']) h[k].forEach((a, i) => child(k + (i + 1), M.rz(a * D)));
}
/* ---------- 關鍵影格 ---------- */
const EASE = { l: t => t, s: t => t * t * (3 - 2 * t), a: t => t * t, d: t => 1 - (1 - t) * (1 - t), A: t => t * t * t, D: t => 1 - Math.pow(1 - t, 3) };
const mixP = (a, b, t) => { const o = {}; for (const k in a) { const x = a[k], y = b[k]; o[k] = x == null || y == null ? (t < .5 ? x : y) : Array.isArray(x) ? x.map((v, i) => v + ((y[i] == null ? v : y[i]) - v) * t) : typeof x === 'number' ? x + (y - x) * t : t < .5 ? x : y; } return o; };
/** keys：[時間, 姿勢, 緩動]…；後面的姿勢會接著前一個改 */
const keys = (base, list) => { let cur = base; const K = list.map(([t, p, e]) => { cur = Object.assign({}, cur, p); return [t, cur, EASE[e || 's']]; }); return t => { if (t <= K[0][0]) return K[0][1]; for (let i = 0; i + 1 < K.length; i++) if (t <= K[i + 1][0]) return mixP(K[i][1], K[i + 1][1], K[i + 1][2]((t - K[i][0]) / (K[i + 1][0] - K[i][0]))); return K[K.length - 1][1]; }; };
/** 一圈的曲線：n 個等距的值，平滑接起來 */
const cyc = (v, p) => { const n = v.length, x = ((p % 1) + 1) % 1 * n, i = Math.floor(x), t = x - i, g = k => v[(i + k + n) % n], a = g(-1), b = g(0), c = g(1), d = g(2); return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
module.exports = { solve, ik, REST, HREST, keys, cyc, mixP, D, EASE };
