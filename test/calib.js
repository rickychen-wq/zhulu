/* 試煉難度校準：模擬不同進度的玩家帳號，找他們配得出來的最好隊伍，調整敵軍兵力倍率，
 * 讓「中等玩家認真配」剛好打得過、「隨便帶戰力最高的三個」多半會輸。
 * node test/calib.js [起始關] [結束關] → 印出每關倍率 */
const R = require('../js/rules.js'), from = +process.argv[2] || 1, to = +process.argv[3] || 40, ids = Object.keys(R.GEN), by = s => ids.filter(i => R.GEN[i].s === s);
const PT = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [.5, 0, .5, 0], [0, .5, .5, 0], [.7, 0, 0, .3]];
let sd = 1;
/** 一個模擬玩家：武將池、戰法池、陣形都依照關卡進度給 */
function account(S, seed) {
  const n = S.n, rnd = R.rng(seed * 977 + n), shuf = a => a.slice().sort(() => rnd() - .5), fac = ['wei', 'shu', 'wu'][seed % 3];
  let own = shuf(by(5)).slice(0, 1).concat(shuf(by(4)).slice(0, 1), shuf(by(3)).slice(0, 5));      // 教學那一次十連：保證一位五星
  if (n > 2) own = own.concat(shuf(by(3)).slice(0, Math.min(18, 3 + n * 2)), shuf(by(4)).slice(0, Math.min(20, Math.floor(n * 0.8))), shuf(by(5)).slice(0, Math.min(12, Math.floor(n / 4))));
  if (n > 40) own = shuf(by(5)).slice(0, 9).concat(by(4));      // 四十關以後的人：五星抽到九位、四星全有
  own = [...new Set(own)];
  const q = { B: shuf(R.LEARN.filter(t => R.TAC[t].q === 'B')), A: shuf(R.LEARN.filter(t => R.TAC[t].q === 'A')), S: shuf(R.LEARN.filter(t => R.TAC[t].q === 'S')) };
  const tac = {}, tl = Math.max(1, Math.round(S.lv / 6)); [].concat(q.B.slice(0, n < 4 ? 0 : 2 + n), q.A.slice(0, Math.floor(n * 0.45)), q.S.slice(0, Math.floor(n * 0.2))).forEach(t => tac[t] = tl);
  for (let i = 1; i < n; i++) { const r = R.TRIALS[i - 1].rw; if (r && r.tac) tac[r.tac] = tl; }
  const forms = ['fangyuan', 'fengshi'].concat(n > 3 ? ['yulin'] : [], n > 6 ? ['yanxing'] : [], n > 9 ? ['changshe'] : [], n > 12 ? ['heyi'] : []);
  const palace = Math.min(14, 3 + Math.floor(n / 3)), ace = n > 40 && own.find(i => R.GEN[i].s === 5), up = id => n > 50 && id === ace ? (n > 57 ? 9 : n > 54 ? 8 : 6) : n > 40 ? (R.GEN[id].s === 4 ? 4 : id === ace ? 5 : 2) : R.GEN[id].s === 3 ? Math.min(4, Math.floor(n / 7)) : R.GEN[id].s === 4 ? Math.min(3, Math.floor(n / 14)) : Math.floor(n / 25);
  return { fac, own, tac, tl, forms, up, p: { fac, bld: { palace }, gens: Object.fromEntries(own.map(i => [i, 1])) } };
}
const slots = lv => lv >= 15 ? 2 : lv >= 5 ? 1 : 0;
function mk(acc, S, rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)], T = Object.keys(acc.tac), ns = slots(S.lv);
  for (let k = 0; k < 400; k++) {
    const g = [pick(acc.own), pick(acc.own), pick(acc.own)]; if (R.trialBan(acc.p, S, g)) continue;
    const used = new Set(), tac = g.map(() => { const o = []; for (let i = 0; i < ns && T.length > used.size; i++) { let t; do t = pick(T); while (used.has(t)); used.add(t); o.push(t); } return o; });
    return { g, tac, form: pick(acc.forms), pt: [0, 1, 2].map(() => Math.floor(rnd() * PT.length)) };
  }
  return null;
}
function mut(t, acc, S, rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)], T = Object.keys(acc.tac);
  for (let k = 0; k < 80; k++) {
    const n = JSON.parse(JSON.stringify(t)), x = rnd(), j = Math.floor(rnd() * 3);
    if (x < .4) n.g[j] = pick(acc.own); else if (x < .5) n.g.push(n.g.shift()); else if (x < .72 && n.tac[j].length) { const nt = pick(T), i = Math.floor(rnd() * n.tac[j].length), o = n.tac[j][i]; n.tac = n.tac.map(a => a.map(v => v === nt ? o : v)); n.tac[j][i] = nt; } else if (x < .86) n.form = pick(acc.forms); else n.pt[j] = Math.floor(rnd() * PT.length);
    if (!R.trialBan(acc.p, S, n.g)) return n;
  }
  return t;
}
/** 走到這一關的人大概穿什麼（兵器系統上線後的實際進度） */
const { kit } = require('./gearsim.js'), KIT = [[5, 'loose1', 0], [10, 'loose1', 3], [15, 'loose2', 5], [20, 'loose3', 5], [25, 'loose3', 8], [30, 'set', 5], [35, 'set', 8], [40, 'set', 10], [50, 'set', 13], [99, 'set', 15]], KC = {};
const gearFor = (n, id, j) => { const [, k, l] = KIT.find(x => n <= x[0]), kk = n > 35 && j === 0 ? 'art' : k, key = kk + l + id; return KC[key] || (KC[key] = kit(kk, l)(id)); };
const units = (t, acc, S) => { const bond = R.bondFx(t.g), q = R.ptsOf(S.lv); return t.g.map((id, j) => R.mkUnit(id, { lv: S.lv, up: acc.up(id), il: acc.tl, pt: PT[t.pt[j]].map(v => v * q), tac: t.tac[j].map(x => [x, acc.tac[x]]), troops: S.tr, bond, gear: gearFor(S.n, id, j) }, j)); };
const wr = (t, acc, S, n) => { const A = units(t, acc, S), E = R.trialFoes(S), o = Object.assign(R.trialOpt(S, t.form), { fast: true }); let w = 0; for (let i = 0; i < n; i++) if (R.battle(A, E, sd += 7919, o).win) w++; return w / n; };
/** 認真配：隨機 24 隊挑最好的 3 隊再爬山 */
function best(acc, S, seed) {
  const rnd = R.rng(seed * 31 + S.n); let P = []; for (let i = 0; i < 24; i++) { const t = mk(acc, S, rnd); if (t) { t.w = wr(t, acc, S, 8); P.push(t); } }
  P.sort((a, b) => b.w - a.w); let b = P[0]; if (!b) return { w: 0 };
  for (const s of P.slice(0, 2)) { let t = s, w = wr(t, acc, S, 24); for (let i = 0; i < 45; i++) { const m = mut(t, acc, S, rnd), v = wr(m, acc, S, 16); if (v >= w) { const v2 = wr(m, acc, S, 24); if (v2 > w) { t = m; w = v2; } } if (w > .97) break; } t.w = w; if (w > b.w || b === s) b = t; }
  b.w = wr(b, acc, S, 80); return b;
}
/** 隨便配：戰力最高的三位（統御內），方圓陣 */
function naive(acc, S) {
  const ok = acc.own.slice().sort((a, b) => { const v = i => { const s = R.GEN[i].st; return Math.max(s[0], s[1]) + s[2] + R.GEN[i].s * 8; }; return v(b) - v(a); }); let g = [];
  for (const id of ok) { if (g.length === 3) break; const n = g.concat([id]); const l = S.lim || {}; const rest = (3 - n.length) * 2; if (R.costOf(n) + rest <= R.trialCost(S, acc.p) && !(l.tp && R.GEN[id].tp !== l.tp) && !(l.star && R.GEN[id].s > l.star) && !(l.fac && R.GEN[id].f !== acc.p.fac)) g = n; }
  while (g.length < 3) g.push(ok.find(x => !g.includes(x)));
  const T = Object.keys(acc.tac), ns = slots(S.lv); let k = 0; return { g, tac: g.map(() => T.slice(k, k += ns)), form: 'fangyuan', pt: g.map(id => R.GEN[id].st[1] > R.GEN[id].st[0] ? 1 : 0) };
}
if (require.main === module) {
  const NA = +process.argv[4] || 9, out = [];
  for (let n = from; n <= to; n++) {
    const S = R.TRIALS[n - 1], A = Array.from({ length: NA }, (_, i) => account(S, i + 1));
    // 目標：教學關很寬鬆，後面越來越緊，王關更緊
    const goal = n <= 3 ? .93 : n <= 9 ? .85 : n <= 10 ? .74 : n <= 15 ? .62 : n <= 20 ? .52 : n <= 25 ? .42 : n <= 30 ? .34 : n <= 35 ? .27 : n < 40 ? .2 : n === 40 ? .15 : n <= 45 ? .42 : n <= 49 ? .34 : n <= 50 ? .3 : n <= 54 ? .36 : n <= 57 ? .3 : n <= 59 ? .24 : .2, tg = goal - (S.boss ? .07 : 0);
    let lo = .35, hi = n < 10 ? 1.6 : n > 40 ? 3 : 2.4, info;
    for (let k = 0; k < 7; k++) {
      const m = (lo + hi) / 2; R.TRIAL_EM[n - 1] = m;
      const w = A.map((a, i) => best(a, S, i + 1).w).sort((x, y) => x - y), h = NA >> 1, md = (w[h - 1] + w[h] + w[h + 1]) / 3; info = { md, w, nv: A.reduce((x, a) => x + wr(naive(a, S), a, S, 60), 0) / NA };
      if (md > tg) lo = m; else hi = m; if (Math.abs(md - tg) < .035) { lo = hi = m; break; }
    }
    R.TRIAL_EM[n - 1] = (lo + hi) / 2; const em = Math.round(R.TRIAL_EM[n - 1] * 100) / 100; out.push(em);
    console.log(`${n} ${S.name} 倍率 ${em} 認真配 中位 ${(info.md * 100).toFixed(0)}%（${info.w.map(x => (x * 100).toFixed(0)).join(' ')}）隨便配 ${(info.nv * 100).toFixed(0)}%`);
  }
  console.log(JSON.stringify(out));
}
module.exports = { account, best, naive, wr, units };
