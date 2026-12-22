/* 自動微調：反覆打隨機戰鬥，把每位武將／戰法的倍率往目標勝率推。只在開發時用。 */
const R = require('../js/rules.js'), IT = +process.argv[2] || 8, N = +process.argv[3] || 40000, ids = Object.keys(R.GEN);
const TG = { 5: 0.60, 4: 0.515, 3: 0.425 }, TT = { S: 0.525, A: 0.5, B: 0.48 }, z = {};
const TR = ['平原', '農田', '森林', '丘陵', '山地', '河岸'], WX = ['sun', 'sun', 'rain', 'fog', 'east', 'snow'];
const rnd = R.rng(99), pick = a => a[Math.floor(rnd() * a.length)];
function team(LV) {
  const g = []; while (g.length < 3) { const id = pick(ids); if (!g.includes(id)) g.push(id); }
  if (R.costOf(g) > 17) return team(LV);
  g.sort((a, b) => R.GEN[b].st[2] - R.GEN[a].st[2]);
  const used = new Set(), bond = R.bondFx(g), pts = R.ptsOf(LV), lvT = Math.min(10, 1 + Math.floor(LV / 6)), tac = g.map(() => { const o = []; while (o.length < 2) { const t = pick(R.LEARN); if (!used.has(t)) { used.add(t); o.push([t, lvT]); } } return o; });
  return { g, tac, form: pick(R.FORM_IDS), u: g.map((id, j) => { const st = R.GEN[id].st, mage = st[1] > st[0]; return R.mkUnit(id, { lv: LV, il: lvT, troops: 8000, bond, pt: mage ? [0, pts * .7, pts * .3, 0] : [pts * .7, 0, pts * .3, 0], tac: tac[j] }, j); }) };
}
let G, T;
for (let it = 0; it < IT; it++) {
  G = {}; T = {}; const add = (o, k, w) => { const x = o[k] = o[k] || [0, 0]; x[0] += w; x[1]++; };
  for (let i = 0; i < N; i++) {
    const LV = 10 + Math.floor(rnd() * 31), A = team(LV), D = team(LV);
    const b = R.battle(A.u, D.u, Math.floor(rnd() * 2 ** 31), { form: [A.form, D.form], terr: pick(TR), wx: pick(WX), night: rnd() < .4, fast: true }), w = b.draw ? .5 : b.win ? 1 : 0;
    for (const [t, v] of [[A, w], [D, 1 - w]]) { t.g.forEach(id => add(G, id, v)); t.tac.flat().forEach(x => add(T, x[0], v)); }
  }
  const mean = Object.values(T).reduce((a, x) => a + x[0] / x[1], 0) / R.LEARN.length;
  let e1 = 0, e2 = 0;
  for (const id of ids) { const d = TG[R.GEN[id].s] - G[id][0] / G[id][1], k = 'g_' + id; e1 = Math.max(e1, Math.abs(d)); z[k] = Math.max(.5, Math.min(1.9, (z[k] || 1) * (1 + d * 2.6))); R.TAC[k].z = z[k]; }
  for (const id of R.LEARN) { const d = TT[R.TAC[id].q] - (T[id][0] / T[id][1] - mean + .5); e2 = Math.max(e2, Math.abs(d)); z[id] = Math.max(.5, Math.min(1.9, (z[id] || 1) * (1 + d * 3.2))); R.TAC[id].z = z[id]; }
  console.error(`第 ${it + 1} 輪 最大偏差 武將 ${(e1 * 100).toFixed(1)}% 戰法 ${(e2 * 100).toFixed(1)}%`);
}
const row = (id, wr) => `${R.TAC[id].n} ×${z[id].toFixed(2)} (${(wr * 100).toFixed(0)}%)`;
console.log(ids.map(id => row('g_' + id, G[id][0] / G[id][1])).join('、')); console.log(R.LEARN.map(id => row(id, T[id][0] / T[id][1])).join('、'));
require('fs').writeFileSync('/tmp/z.json', JSON.stringify(z));
