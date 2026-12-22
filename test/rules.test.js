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
/* ---------- 打其他主公的規矩：宵禁、新手保護、劫掠範圍與上限 ---------- */
{
  const day = Date.parse('2026-12-25T19:00:00+08:00'), night = Date.parse('2026-12-26T03:00:00+08:00'), S = { speed: 20, siegeAlways: false, start: day - 864e5 };
  assert.deepEqual([R.curfew(day), R.curfew(night), R.inClass(Date.parse('2026-12-25T10:00:00+08:00'), S), R.inClass(Date.parse('2026-12-26T10:00:00+08:00'), S), R.inClass(Date.parse('2026-12-25T10:00:00+08:00'), { cls: false })], [false, true, true, false, false]);
  const mk = (uid, f, home) => { const p = R.newPlayer(uid, uid, f, home, day); p.last = day; return p; }, a = mk('a', 'wei', [10, 5]), b = mk('b', 'shu', [15, 5]), map = { t: { '10,5': { o: 'a', f: 'wei', a: 'a', h: 1, np: day + 9e9 }, '15,5': { o: 'b', f: 'shu', a: 'b', h: 1 } } }, live = { m: {} };
  const ctx = (p, now) => ({ now, speed: 20, season: S, uid: p.uid, p, map, live, meta: {}, others: { a, b }, rnd: R.rng(5), reports: [], notes: [] });
  assert.match(R.whyNot(a, map, '15,5', day, S), /3 格以內/); a.land.push('12,5'); map.t['12,5'] = { o: 'a', f: 'wei', a: 'a' }; assert.equal(R.whyNot(a, map, '15,5', day, S), ''); assert.match(R.whyNot(a, map, '15,5', night, S), /宵禁/); assert.match(R.whyNot(b, map, '10,5', day, S), /新手保護/);
  a.res.糧 = 1e5; a.squads[0].tr = [20000, 20000, 20000]; b.res = { 糧: 50000, 木: 50000, 鐵: 50000, 石: 5000 };
  const c1 = ctx(a, day), r = R.ops.march(c1, { i: 0, to: [15, 5] }); assert.ok(r.t1 - day >= 10 * 60e3, '劫掠真人主城至少走 10 分鐘'); assert.equal(c1.notes[0].k, 'warn'); assert.ok(!map.t['10,5'].np, '主動攻擊就結束新手保護');
  const c2 = ctx(a, r.t1), o = R.ops.resolve(c2, { id: r.id }); assert.equal(o.raid, true); const rep = c2.reports.find(x => x.uid === 'b').r; assert.equal(rep.kind, 'raided');
  if (o.win) { const keep = R.raidKeep(b); assert.equal(rep.stolen.糧, Math.floor((50000 - keep) * R.RAID_TAKE)); assert.ok(!rep.stolen.石, '保護量以下搶不走'); assert.ok(map.t['15,5'].rs > r.t1 && map.t['15,5'].o === 'b', '主城不會被佔領'); assert.ok(b.foes.a.n === 1 && R.grudge(b, 'a', r.t1)); assert.match(R.whyNot(a, map, '15,5', r.t1, S), /剛被劫掠過/); }
  else assert.fail('兩萬兵應該打得贏新手');
  // 全軍出門：只剩城防軍
  b.squads.forEach(s => { s.st = 'out'; }); assert.equal(R.homeSquad(b, day), -1); const weak = R.militia(b).units[0].troops; b.bld.wall = 10; assert.ok(R.militia(b).units[0].troops > weak * 3, '城牆越高城防軍越強');
}
/* ---------- AI 諸侯：會行動、不違規、半夜不打人 ---------- */
{
  const now = Date.parse('2026-12-26T19:00:00+08:00'), S = { speed: 20, start: now - 3 * 864e5 }, map = { t: {} }, live = { m: {} }, rnd = R.rng(9), bench = R.benchOf({}, now, S), L = R.lordFill({ map, now, rnd, count: { wei: 0, shu: 3, wu: 9 }, have: [], bench }), n = f => L.filter(p => p.fac === f).length;
  assert.deepEqual([n('wei'), n('shu'), n('wu')], [5, 4, 2], '人越多諸侯越少'); assert.equal(new Set(L.map(p => R.key(...p.home))).size, L.length); for (const p of L) { assert.ok(R.costOf(p.squads[0].g) <= R.costMax(p), p.alias + ' 統御'); assert.ok(p.land.length >= 2 && p.squads[0].g.every(Boolean)); }
  let moves = 0; for (let k = 0; k < 6; k++) for (const p of L) { const t = now + k * 15 * 60e3; R.settle(p, t, 20); const c = { now: t, speed: 20, season: S, uid: p.uid, p, map, live, meta: {}, others: {}, rnd, reports: [], bench }; moves += R.aiTurn(c).length; assert.ok(p.aiNext > t); JSON.stringify(p, (kk, v) => { if (v === undefined || (typeof v === 'number' && !Number.isFinite(v))) throw new Error(p.alias + ' ' + kk + ' 壞掉'); return v; }); }
  assert.ok(moves > 20, '諸侯有在動：' + moves);
  const nt = Date.parse('2026-12-27T02:00:00+08:00'), l2 = { m: {} }; for (const p of L) { R.settle(p, nt, 20); R.aiTurn({ now: nt, speed: 20, season: S, uid: p.uid, p, map, live: l2, meta: {}, others: {}, rnd, reports: [], bench }); } assert.ok(Object.values(l2.m).every(m => !m.v), '宵禁不打其他主公');
}
/* ---------- 每日戰局 ---------- */
for (let i = 0; i < 40; i++) {
  const day = new Date(Date.parse('2027-01-01') + i * 864e5).toISOString().slice(0, 10), C = R.dayMake(day), all = C.pool.concat(C.foe.g), t = C.tac.concat(C.foe.tac.flat());
  assert.ok(C.pool.length === 9 && new Set(all).size === 12 && C.tac.length === 8 && new Set(t).size === 14 && t.every(x => R.TAC[x]), day); assert.ok(C.pool.map(id => R.GEN[id].cost).sort((a, b) => a - b).slice(0, 3).reduce((a, b) => a + b, 0) <= C.lim);
}
console.log('規則測試通過；圖示重複的字：', Object.entries(ic).filter(x => x[1].length > 1).map(x => x[0] + '(' + x[1].join('、') + ')').join(' ') || '沒有');
