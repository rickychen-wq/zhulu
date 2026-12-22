/* 戰法平衡：隨機組隊互打，看每位武將、每個戰法、每種陣形的勝率。node test/balance.js [場數] [等級] */
const R = require('../js/rules.js');
const N = +process.argv[2] || 60000, LV = +process.argv[3] || 20, rnd = R.rng(+process.argv[4] || 7);
const ids = Object.keys(R.GEN), pick = a => a[Math.floor(rnd() * a.length)], TR = ['平原', '農田', '森林', '丘陵', '山地', '河岸'], WX = ['sun', 'sun', 'rain', 'fog', 'east', 'snow'];
const G = {}, T = {}, F = {}, FV = {}; let draw = 0, rounds = 0, why = {}, atkW = 0, dec = 0;
const add = (o, k, w) => { const x = o[k] = o[k] || [0, 0]; x[0] += w; x[1]++; };
function team() {
  const g = []; while (g.length < 3) { const id = pick(ids); if (!g.includes(id)) g.push(id); }
  if (R.costOf(g) > 17) return team();
  g.sort((a, b) => R.GEN[b].st[2] - R.GEN[a].st[2]);
  const used = new Set(), bond = R.bondFx(g), pts = R.ptsOf(LV), lvT = Math.min(10, 1 + Math.floor(LV / 6));
  return { g, form: pick(R.FORM_IDS), tac: g.map(() => { const o = []; while (o.length < 2) { const t = pick(R.LEARN); if (!used.has(t)) { used.add(t); o.push([t, lvT]); } } return o; }),
    units() { return this.g.map((id, j) => { const st = R.GEN[id].st, mage = st[1] > st[0]; return R.mkUnit(id, { lv: LV, il: lvT, troops: 8000, bond, pt: mage ? [0, pts * .7, pts * .3, 0] : [pts * .7, 0, pts * .3, 0], tac: this.tac[j] }, j); }); } };
}
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const A = team(), D = team(), wx = pick(WX), terr = pick(TR);
  const b = R.battle(A.units(), D.units(), Math.floor(rnd() * 2 ** 31), { form: [A.form, D.form], terr, wx, night: rnd() < .4, fast: true });
  rounds += b.rounds; why[b.why] = (why[b.why] || 0) + 1; if (b.draw) draw++; else { dec++; if (b.win) atkW++; }
  const w = b.draw ? 0.5 : b.win ? 1 : 0;
  for (const [t, v] of [[A, w], [D, 1 - w]]) { t.g.forEach(id => add(G, id, v)); t.tac.flat().forEach(x => add(T, x[0], v)); add(F, t.form, v); }
  add(FV, A.form + '>' + D.form, w);
}
const pc = x => (x * 100).toFixed(1);
console.log(`${N} 場，${((Date.now() - t0) / N * 1000).toFixed(0)}µs/場，僵持 ${pc(draw / N)}%，平均 ${(rounds / N).toFixed(1)} 回合，攻方勝 ${pc(atkW / dec)}%`, JSON.stringify(why));
const show = (o, nm) => Object.entries(o).map(([k, x]) => [k, x[0] / x[1], x[1]]).sort((a, b) => b[1] - a[1]).map(([k, v, n]) => `${nm(k)} ${pc(v)}`);
for (const s of [5, 4, 3]) console.log(`${s}★ 平均 ${pc(ids.filter(i => R.GEN[i].s === s).reduce((a, i) => a + G[i][0] / G[i][1], 0) / ids.filter(i => R.GEN[i].s === s).length)}｜` + show(Object.fromEntries(Object.entries(G).filter(([k]) => R.GEN[k].s === s)), k => R.GEN[k].n).join('、'));
for (const q of ['S', 'A', 'B']) console.log(`戰法 ${q}｜` + show(Object.fromEntries(Object.entries(T).filter(([k]) => R.TAC[k].q === q)), k => R.TAC[k].n).join('、'));
console.log('陣形｜' + show(F, k => R.FORMS[k].n).join('、'));
console.log('陣形剋制｜' + R.FORM_IDS.map(a => R.FORMS[a].n[0] + R.FORMS[a].n[1] + '：' + R.FORMS[a].beat.map(b => { const x = FV[a + '>' + b], y = FV[b + '>' + a]; return R.FORMS[b].n.slice(0, 2) + ' ' + pc((x[0] + y[1] - y[0]) / (x[1] + y[1])); }).join(' ')).join('、'));
if (process.argv[5]) console.log(JSON.stringify({ G: Object.fromEntries(Object.entries(G).map(([k, x]) => [k, x[0] / x[1]])), T: Object.fromEntries(Object.entries(T).map(([k, x]) => [k, x[0] / x[1]])) }));
