/* 捏模型用的小工具：環狀放樣、板子、旋轉體、刀刃。座標：x 朝前、y 朝上、z 朝右手邊，單位公尺。 */
'use strict';
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)
};
/* 3×4 矩陣（列優先）：r＝[9]，t＝[3] */
const M = {
  id: () => ({ r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] }),
  mulR: (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; },
  ap: (r, v) => [r[0] * v[0] + r[1] * v[1] + r[2] * v[2], r[3] * v[0] + r[4] * v[1] + r[5] * v[2], r[6] * v[0] + r[7] * v[1] + r[8] * v[2]],
  T: r => [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]],
  rx: a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }, ry: a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, rz: a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; },
  /** 直行是三個軸 */
  cols: (x, y, z) => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]
};
class Mesh {
  constructor() { this.v = []; this.f = []; this.g = 0; }
  /** 新的平滑群組：群組之間是硬邊 */
  ng() { this.g++; return this; }
  vert(p, o) { this.v.push(Object.assign({ p, g: this.g, m: 0, b: [0, 0, 1], uv: [0, 0], pt: 0 }, o)); return this.v.length - 1; }
  tri(a, b, c) { this.f.push([a, b, c]); }
  quad(a, b, c, d) { this.f.push([a, b, c], [a, c, d]); }
  /** 從第 f0 面開始，讓面都朝外（c＝這一面的中心參考點） */
  out(f0, c0) { let q = 0; const F = this.f.slice(f0); for (const t of F) { const [A, B, C] = t.map(i => this.v[i].p), n = V.cross(V.sub(B, A), V.sub(C, A)), m = V.mul(V.add(A, V.add(B, C)), 1 / 3); q += V.dot(n, V.sub(m, t.c || c0)); } if (q < 0) for (let i = f0; i < this.f.length; i++) this.f[i].reverse(); }
  /** 環狀放樣。rings：{ p 中心, u 半軸向量, v 半軸向量, b 骨頭[甲,乙,甲的比重], m 材質 }；o：{ n 幾邊, a:[起,迄] 角度, cap0, cap1, m, b, pt 花紋, uv:[橫,直] } */
  loft(rings, o) {
    o = o || {}; if (this.dec) { if (rings.length > 3) rings = rings.filter((_, i) => i === 0 || i === rings.length - 1 || i % 2 === 0); o = Object.assign({}, o, { n: Math.min(o.n || 8, 5) }); }      // 影子用：少一半的環
    const n = o.n || 8, A = o.a || [0, Math.PI * 2], open = !!o.a, ids = [], cnt = open ? n + 1 : n; let L = 0;
    rings.forEach((r, k) => {
      if (k) L += V.len(V.sub(r.p, rings[k - 1].p)); const row = [];
      for (let i = 0; i < cnt; i++) {
        const a = A[0] + (A[1] - A[0]) * i / n, c = Math.cos(a), s = Math.sin(a), e = r.e || o.e || 1, cs = Math.sign(c) * Math.pow(Math.abs(c), e), sn = Math.sign(s) * Math.pow(Math.abs(s), e), P = V.add(r.p, V.add(V.mul(r.u, cs), V.mul(r.v, sn)));
        const f = r.f || o.f; row.push(this.vert(P, { b: r.b || (o.bf ? o.bf(P, a) : o.b) || [0, 0, 1], m: r.m != null ? r.m : o.m || 0, pt: r.pt != null ? r.pt : o.pt || 0, uv: [i / n * (o.uv ? o.uv[0] : 1), o.uv ? L * o.uv[1] : k], fx: f }));
      } ids.push(row);
    });
    const f0 = this.f.length; for (let k = 0; k + 1 < ids.length; k++) for (let i = 0; i < n; i++) { const j = open ? i + 1 : (i + 1) % n; this.quad(ids[k][i], ids[k][j], ids[k + 1][j], ids[k + 1][i]); this.f[this.f.length - 1].c = this.f[this.f.length - 2].c = V.lerp(rings[k].p, rings[k + 1].p, .5); }
    this.out(f0);
    const cap = (row, r, flip) => { this.g++; const c = this.vert(r.p, { b: r.b || (o.bf ? o.bf(r.p, 0) : o.b) || [0, 0, 1], m: r.m != null ? r.m : o.m || 0 }), rr = row.map(i => { const q = Object.assign({}, this.v[i], { g: this.g }); this.v.push(q); return this.v.length - 1; }); const f1 = this.f.length; for (let i = 0; i < n; i++) this.tri(c, rr[i], rr[(i + 1) % n]); this.out(f1, V.lerp(rings[flip ? 1 : rings.length - 2].p, r.p, .5)); };
    if (o.cap0) cap(ids[0], rings[0], true); if (o.cap1) cap(ids[ids.length - 1], rings[rings.length - 1], false);
    this.g++; return ids;
  }
  /** 沿著一條線的圓管。pts：[x,y,z,半徑]，o.sq 橢圓比例 */
  tube(pts, o) {
    o = o || {}; const rings = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = V.norm(V.sub(b, a)), up = o.up || (Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]), z = V.norm(V.cross(d, up)), x = V.cross(z, d), R = p[3], q = p[4] || 1; return { p: p.slice(0, 3), u: V.mul(x, R * q), v: V.mul(z, R), b: p[5], m: p[6] }; }); return this.loft(rings, o);
  }
  /** 方塊：中心 c、半邊長 h、可以給三軸 ax */
  box(c, h, o) {
    o = o || {}; const X = o.ax || [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P = (i, j, k) => V.add(c, V.add(V.mul(X[0], i * h[0] * (o.tp && j > 0 ? o.tp : 1)), V.add(V.mul(X[1], j * h[1]), V.mul(X[2], k * h[2] * (o.tp && j > 0 ? o.tp : 1)))));
    for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { this.g++; const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const v = [0, 0, 0]; v[ax] = s; v[(ax + 1) % 3] = a; v[(ax + 2) % 3] = b * s; return this.vert(P(...v), { b: o.b || [0, 0, 1], m: o.m || 0, uv: [(a + 1) / 2, (b + 1) / 2], pt: o.pt || 0 }); }); const f1 = this.f.length; this.quad(...q); this.out(f1, c); } this.g++;
  }
  /** 有厚度的刀刃：中線點 pts [y, x中心, 半寬]，厚 t；邊緣是薄的（菱形斷面） */
  blade(pts, t, o) {
    o = o || {}; const mk = s => pts.map(([y, x, w, tt]) => { const T = tt == null ? t : tt; return [[x - w, y, 0], [x, y, s * T], [x + w, y, 0]].map(p => this.vert(o.f ? o.f(p) : p, { b: o.b || [0, 0, 1], m: o.m == null ? 6 : o.m, uv: [0, y] })); });
    for (const s of [1, -1]) { for (const [a, b] of [[0, 1], [1, 2]]) { this.g++; const rows = mk(s), f1 = this.f.length; for (let k = 0; k + 1 < rows.length; k++) { this.quad(rows[k][a], rows[k][b], rows[k + 1][b], rows[k + 1][a]); const q = [pts[k][1], (pts[k][0] + pts[k + 1][0]) / 2, 0], cc = o.f ? o.f(q) : q; this.f[this.f.length - 1].c = this.f[this.f.length - 2].c = cc; } this.out(f1); } } this.g++;
  }
  /** 平面多邊形擠出成有厚度的板（輪廓 xy，沿 z 厚 ±t），邊緣收薄 */
  plate(poly, t, o) {
    o = o || {}; const inn = o.inn || .8, c = poly.reduce((a, p) => [a[0] + p[0] / poly.length, a[1] + p[1] / poly.length], [0, 0]), f = o.f || (p => p), q = { b: o.b || [0, 0, 1], m: o.m == null ? 6 : o.m };
    for (const s of [1, -1]) {
      this.g++; const C = this.vert(f([c[0], c[1], s * t]), q), I = poly.map(p => this.vert(f([c[0] + (p[0] - c[0]) * inn, c[1] + (p[1] - c[1]) * inn, s * t]), q)), n = poly.length; const mid = f([c[0], c[1], 0]), f1 = this.f.length; for (let i = 0; i < n; i++) this.tri(C, I[i], I[(i + 1) % n]); this.out(f1, mid);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.g++; const pt = k => [c[0] + (poly[k][0] - c[0]) * inn, c[1] + (poly[k][1] - c[1]) * inn, s * t], a = this.vert(f(pt(i)), q), b = this.vert(f(pt(j)), q), d = this.vert(f([poly[j][0], poly[j][1], 0]), q), e = this.vert(f([poly[i][0], poly[i][1], 0]), q); const f2 = this.f.length; this.quad(a, e, d, b); this.out(f2, mid); }
    } this.g++;
  }
  /** 用多邊形的條帶（適合彎的刀）：兩條邊線之間 */
  strip(A, B, t, o) { const n = A.length; for (let i = 0; i + 1 < n; i++) this.plateQ(A[i], A[i + 1], B[i + 1], B[i], t, o); }
  /** 布：格點函式 f(u,v) → [位置, 骨頭] */
  sheet(nu, nv, f, o) { o = o || {}; this.g++; const id = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const r = f(i / nu, j / nv); id.push(this.vert(r[0], { b: r[1] || [0, 0, 1], m: r[2] != null ? r[2] : o.m || 0, uv: [i / nu, j / nv], pt: o.pt || 0 })); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; this.quad(id[a], id[a + 1], id[a + nu + 2], id[a + nu + 1]); } this.g++; }
  /** 併進另一個模型 */
  merge(m, f, o) { const k = this.v.length, g = this.g + 1; m.v.forEach(v => this.v.push(Object.assign({}, v, { p: f ? f(v.p) : v.p, g: v.g + g }, o))); m.f.forEach(t => this.f.push(t.map(i => i + k))); this.g = g + m.g + 1; return this; }
  /** 算法線（同位置、同群組的平均）、去掉重複的點 */
  done() {
    const key = v => v.g + ':' + v.p.map(x => Math.round(x * 5000)).join(), acc = new Map();
    for (const [a, b, c] of this.f) { const A = this.v[a].p, B = this.v[b].p, C = this.v[c].p, n = V.cross(V.sub(B, A), V.sub(C, A)); for (const i of [a, b, c]) { const k = key(this.v[i]), q = acc.get(k) || [0, 0, 0]; q[0] += n[0]; q[1] += n[1]; q[2] += n[2]; acc.set(k, q); } }
    for (const v of this.v) v.n = V.norm(acc.get(key(v)) || [0, 1, 0]);
    const seen = new Map(), out = [], re = this.v.map(v => { const k = key(v) + '|' + v.uv.map(x => Math.round(x * 500)).join() + '|' + v.m + '|' + v.b.join(); if (!seen.has(k)) { seen.set(k, out.length); out.push(v); } return seen.get(k); });
    this.f = this.f.map(t => t.map(i => re[i])).filter(([a, b, c]) => a !== b && b !== c && a !== c && V.len(V.cross(V.sub(out[b].p, out[a].p), V.sub(out[c].p, out[a].p))) > 1e-9); this.v = out; return this;
  }
}
module.exports = { V, M, Mesh };
