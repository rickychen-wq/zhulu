/* 全服討伐的數值：模擬不同進度的玩家，一天三隊（武將不重複），看平均打掉多少血、撐幾回合、破綻差多少。
 * node test/bosssim.js [頭目等級] */
const R = require('../js/rules.js'), C = require('./calib.js'), LV = +process.argv[2] || 1;
const units = (t, acc, S) => { const A = C.units(t, acc, S); return A; };
const POOL = {};
function fight(k, lv, t, acc, S, ph, seed, noWeak) {
  const max = 1e7, st = { k, lv, hp: ph === 0 ? max : ph === 1 ? max * .5 : max * .2, max }, Q = R.bzStage(st); Q.E[0].troops = Q.E[0].max = max;
  const A = units(t, acc, S), W = R.bzWeakOf(k, t.g, A, t.form, ph); if (!noWeak) A.forEach(u => { u.dmg += W.v; });
  const b = R.battle(A, Q.E, seed, Object.assign(R.trialOpt(Q, t.form), { fast: true })); return { d: b.d[0].start - b.d[0].end, r: b.rounds, w: W.l.filter(x => x.ok).length, why: b.why };
}
const avg = (k, lv, t, acc, S, n, nw) => { let d = 0, r = 0, w = 0; for (let i = 0; i < n; i++) { const x = fight(k, lv, t, acc, S, i % 3, 17 + i * 7919, nw); d += x.d; r += x.r; w = x.w; } return { d: d / n, r: r / n, w }; };
/** 從剩下的武將裡找傷害最高的一隊 */
function search(k, lv, acc, S, seed, tries) {
  const rnd = R.rng(seed), pick = a => a[Math.floor(rnd() * a.length)], T = Object.keys(acc.tac), ns = S.lv >= 15 ? 2 : 1; let B = null;
  const rand = () => { for (let i = 0; i < 300; i++) { const g = [pick(acc.own), pick(acc.own), pick(acc.own)]; if (R.trialBan(acc.p, S, g)) continue; const used = new Set(), tac = g.map(() => { const o = []; for (let j = 0; j < ns && T.length > used.size; j++) { let t; do t = pick(T); while (used.has(t)); used.add(t); o.push(t); } return o; }); return { g, tac, form: pick(acc.forms), pt: g.map(id => R.GEN[id].st[1] > R.GEN[id].st[0] ? 4 : 3) }; } return null; };
  for (let i = 0; i < tries; i++) { const t = rand(); if (!t) return null; t.v = avg(k, lv, t, acc, S, 3).d; if (!B || t.v > B.v) B = t; }
  for (let i = 0; i < tries; i++) { const t = JSON.parse(JSON.stringify(B)), j = Math.floor(rnd() * 3), x = rnd(); if (x < .45) t.g[j] = pick(acc.own); else if (x < .8) { const a = pick(T); t.tac = t.tac.map(l => l.map(v => v === a ? t.tac[j][0] : v)); t.tac[j][0] = a; } else t.form = pick(acc.forms); if (R.trialBan(acc.p, S, t.g)) continue; t.v = avg(k, lv, t, acc, S, 6).d; if (t.v > avg(k, lv, B, acc, S, 6).d) B = t; }
  return B;
}
if (require.main === module) {
  const only = process.argv[3], NA = 3, out = {};
  for (const n of (process.argv[4] || '9,16,24,32,40').split(',').map(Number)) {
    const S0 = R.TRIALS[n - 1], S = { n, lv: S0.lv, tr: R.BZ.tr, terr: S0.terr }, line = [];
    for (const k of R.BZ_IDS.filter(x => !only || only === 'all' || x === only)) {
      let tot = 0, rs = 0, ws = 0, naive = 0, c = 0, one = [0, 0, 0];
      for (let a = 1; a <= NA; a++) {
        const acc = C.account(S0, a); acc.own = acc.own.slice(); let used = [];
        for (let q = 0; q < 3; q++) { const A = Object.assign({}, acc, { own: acc.own.filter(x => !used.includes(x)) }); if (A.own.length < 3) break; const t = search(k, LV, A, S, a * 31 + q, 40); if (!t) break; const v = avg(k, LV, t, A, S, 18); tot += v.d; one[q] += v.d / NA; rs += v.r; ws += v.w; c++; used = used.concat(t.g); }
        const nv = C.naive(acc, S); naive += avg(k, LV, nv, acc, S, 18).d;
      }
      line.push(`${R.BOSS[k].n} 一人份 ${(R.bzShare(k, LV) / 1000).toFixed(0)}k 三隊共 ${(tot / NA / 1000).toFixed(0)}k（${one.map(x => (x / 1000).toFixed(0)).join('/')}）撐 ${(rs / c).toFixed(1)} 回合 破綻 ${(ws / c).toFixed(1)} 隨便配一隊 ${(naive / NA / 1000).toFixed(0)}k`); (out[k] = out[k] || []).push(tot / NA / 1000);
    }
    console.log(`【試煉 ${n} 關、Lv${S.lv}】頭目 Lv${LV}`); line.forEach(x => console.log('  ' + x));
  }
}
