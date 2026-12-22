/* 規則測試：戰鬥引擎、戰法說明、試煉、守軍。node test/rules.test.js */
const R = require('../js/rules.js'), assert = require('assert'), ids = Object.keys(R.GEN);
/* 每位武將都有自帶戰法、可傳承的戰法；說明文字都產生得出來，沒有漏字 */
for (const id of ids) { assert.ok(R.TAC['g_' + id], id); assert.ok(R.INHERIT[id], '不能傳承 ' + id); }
for (const id in R.TAC) for (const lv of [1, 10]) { const t = R.tacText(id, lv); assert.ok(!/undefined|NaN|null|\]/.test(t), id + ' ' + t); assert.ok(t.length > 6); }
assert.equal(R.LEARN.length, 40);
const ic = {}; for (const id in R.TAC) (ic[R.TAC[id].ic] = ic[R.TAC[id].ic] || []).push(R.TAC[id].n);
/* 陣形環：每種剋兩種、被兩種剋 */
for (const a of R.FORM_IDS) { assert.equal(R.FORM_IDS.filter(b => R.formVs(a, b) === 1).length, 2); assert.equal(R.FORM_IDS.filter(b => R.formVs(a, b) === -1).length, 2, a); }
/* 戰鬥：同樣的種子結果一模一樣；快速模式和完整模式結果相同；數字都正常 */
const rnd = R.rng(3), pick = a => a[Math.floor(rnd() * a.length)], WX = Object.keys(R.WX), TR = Object.keys(R.TERR);
for (let i = 0; i < 4000; i++) {
  const mk = () => { const g = [pick(ids), pick(ids), pick(ids)].filter((x, j, a) => a.indexOf(x) === j), lv = 1 + Math.floor(rnd() * 50); return g.map((id, j) => R.mkUnit(id, { lv, up: Math.floor(rnd() * 6), il: 1 + Math.floor(rnd() * 10), troops: 100 + Math.floor(rnd() * 12000), bond: R.bondFx(g), tac: [[pick(R.LEARN), 5], [pick(R.LEARN), 9]] }, j)); };
  const A = mk(), D = mk(), o = { form: [pick(R.FORM_IDS), rnd() < .2 ? null : pick(R.FORM_IDS)], terr: pick(TR), wx: pick(WX), night: rnd() < .5, amb: rnd() < .1, morale: [70, 100] }, s = i * 77 + 1;
  const b = R.battle(A, D, s, o), f = R.battle(A, D, s, Object.assign({ fast: true }, o));
  assert.deepEqual([b.win, b.draw, b.rounds, b.a, b.d, b.mor], [f.win, f.draw, f.rounds, f.a, f.d, f.mor]);
  for (const u of b.a.concat(b.d)) assert.ok(u.end >= 0 && u.end <= u.start && Number.isInteger(u.end), JSON.stringify(u));
  assert.ok(!JSON.stringify(b).includes('null,null') && !/NaN|Infinity/.test(JSON.stringify(b)));
  // 播放紀錄可以還原出每個人最後的兵力
  if (i < 500) { const hp = [A, D].map(x => x.map(u => u.troops)); for (const e of b.log) { for (const t of e.t) { if (t[2] === 'd') hp[t[0]][t[1]] -= t[3]; else if (t[2] === 'h') hp[t[0]][t[1]] += t[3]; } if (e.h) e.h.forEach((x, s) => x.forEach((v, j) => assert.ok(Math.abs(v - hp[s][j]) <= 1, `第 ${i} 場紀錄對不上 ${v} ${hp[s][j]}`))); } }
}
/* 試煉：敵人組得出來、獎勵沒有寫錯、三星條件文字正常 */
assert.equal(R.TRIALS.length, 40);
for (const S of R.TRIALS) { const E = R.trialFoes(S); assert.ok(E.length >= 1 && E.every(u => u.troops > 0 && u.atk > 0 && u.tac.every(t => R.TAC[t.id])), S.name); assert.equal(R.trialGoal(S).filter(Boolean).length, 3, S.name); for (const i of [1, 2, 3]) { const r = R.trialReward(S, i); if (r.form) assert.ok(R.FORMS[r.form]); if (r.tac) assert.ok(R.TAC[r.tac] && !R.TAC[r.tac].innate, S.name); } }
assert.deepEqual([...new Set(R.TRIALS.map(s => s.rw && s.rw.form).filter(Boolean))].sort(), R.FORM_IDS.filter(f => !['fangyuan', 'fengshi'].includes(f)).sort(), '六種陣形都拿得到');
/* 守軍：每一格都組得出來 */
for (let r = 0; r < R.ROWS; r++) for (let c = 0; c < R.COLS; c++) { const t = R.tile(c, r), g = R.guard(t, false, 0); assert.ok(g.units.length === 3 && g.units.every(u => u.troops > 0 && Number.isFinite(u.atk))); }
/* 天氣：每 3 小時一段、同一段時間大家看到的一樣 */
const w = R.wxAt(Date.UTC(2026, 11, 23, 4)); assert.ok(R.WX[w.id] && w.to - w.from === 3 * 3600e3); assert.equal(R.wxNext(Date.now(), 4).length, 4);
/* 舊角色可以遷移 */
const old = { uid: 'x', alias: 'x', fac: 'wei', home: [9, 9], last: Date.now() - 1000, res: { 糧: 1, 木: 1, 鐵: 1, 石: 1 }, bld: { palace: 3, farm: 1, lumber: 1, mine: 1, quarry: 1, store: 1, barracks: 1, drill: 2, wall: 0, strat: 0, relay: 0, spy: 0 }, queue: [], gens: { guanyu: { exp: 0, n: 2 } }, squads: [{ g: ['guanyu', null, null], tr: [10, 0, 0], st: 'home' }], land: [], v: 1 };
R.settle(old, Date.now(), 1); assert.deepEqual([old.v, old.squads[0].fm, old.gens.guanyu.t, old.forms.length], [2, 'fangyuan', [null, null], 2]);
console.log('規則測試通過；圖示重複的字：', Object.entries(ic).filter(x => x[1].length > 1).map(x => x[0] + '(' + x[1].join('、') + ')').join(' ') || '沒有');
