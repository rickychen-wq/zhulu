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
R.settle(old, Date.now(), 1); assert.deepEqual([old.v, old.squads[0].fm, old.gens.guanyu.t, old.forms.length], [3, 'fangyuan', [null, null], 2]);
/* ---------- 打其他主公的規矩：宵禁、新手保護、劫掠範圍與上限 ---------- */
{
  const day = Date.parse('2026-12-25T19:00:00+08:00'), night = Date.parse('2026-12-26T03:00:00+08:00'), S = { speed: 20, siegeAlways: false, start: day - 864e5 };
  assert.deepEqual([R.curfew(day), R.curfew(night), R.inClass(Date.parse('2026-12-25T10:00:00+08:00'), S), R.inClass(Date.parse('2026-12-26T10:00:00+08:00'), S), R.inClass(Date.parse('2026-12-25T10:00:00+08:00'), { cls: false })], [false, true, true, false, false]);
  const mk = (uid, f, home) => { const p = R.newPlayer(uid, uid, f, home, day); p.last = day; p.bld.palace = 5; return p; }, a = mk('a', 'wei', [10, 5]), b = mk('b', 'shu', [15, 5]), map = { t: { '10,5': { o: 'a', f: 'wei', a: 'a', h: 1, np: day + 9e9 }, '15,5': { o: 'b', f: 'shu', a: 'b', h: 1 } } }, live = { m: {} };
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
/* ---------- 兵器：資料完整、穿脫、強化、鍛造、分解、套裝與人器合一 ---------- */
{
  assert.equal(R.GEAR_IDS.length, 98); assert.deepEqual([4, 5, 6].map(q => R.GEAR_IDS.filter(b => R.GEAR[b].q === q).length), [32, 9, 33]);
  assert.deepEqual(R.GEAR_IDS.filter(b => R.GEAR[b].own).map(b => R.GEAR[b].own).sort(), ids.filter(g => R.GEN[g].s >= 4).concat(['zhangjiao']).sort(), '每位四五星武將和張角各一件'); assert.equal(R.LEARN.length, 40);
  for (const b of R.GEAR_IDS) { const g = R.GEAR[b]; assert.ok(Math.abs(g.st.reduce((x, y) => x + y, 0) - 1) < .011, b); for (const k in g.m || {}) assert.ok(R.GM[k], b + k); if (g.own) assert.ok(R.tacText('y_' + g.own, 10).length > 6); }
  const now = Date.now(), p = R.newPlayer('g', 'g', 'shu', [5, 15], now), ctx = o => Object.assign({ now, speed: 20, p, uid: 'g', rnd: R.rng(4), reports: [] }, o); assert.equal(R.gearN(p), 3); const zf = p.gens.zhangfei; assert.equal(zf.eq.filter(Boolean).length, 3);
  const pw0 = R.power(R.squadUnits(p, 0)); p.gens.guanyu = R.newGen(); assert.throws(() => R.ops.forge(ctx(), { b: 's_guanyu' }), /Lv4 開放/); p.bld.palace = 4; Object.assign(p, { bp: 200, xt: 500, coin: 1e5 }); p.res.鐵 = 1e6;
  const f = R.ops.forge(ctx(), { b: 's_guanyu' }); assert.equal(p.bp, 170); assert.throws(() => R.ops.forge(ctx(), { b: 's_guanyu' }), /已經有這件神器/); assert.throws(() => R.ops.forge(ctx(), { b: 'c0' }), /不能鍛造/);
  R.ops.wear(ctx(), { g: 'guanyu', id: f.id }); let e = R.gearOf(p, 'guanyu'); assert.ok(e.sig && e.tac.some(t => t[0] === 'y_guanyu' && t[1] === 2)); R.ops.wear(ctx(), { g: 'zhangfei', id: f.id }); assert.ok(!R.gearOf(p, 'zhangfei').sig, '別人裝沒有人器合一'); assert.equal(p.gens.guanyu.eq[0], 'e1', '兩個人的武器互換'); assert.ok(R.power(R.squadUnits(p, 0)) > pw0);
  R.ops.gearStar(ctx(), { id: f.id }); assert.equal(p.gear[f.id].s, 2);
  const c = ctx(); let n = 0; while ((p.gear[f.id].l || 0) < 15 && n++ < 200) { p.res.鐵 = 1e6; p.coin = 1e6; p.xt = 500; R.ops.gearUp(c, { id: f.id }); } assert.equal(p.gear[f.id].l, 15); assert.ok(n < 45, '有保底，不會一直失敗：' + n); assert.equal(p.gear[f.id].x.length, 3); assert.equal(new Set(p.gear[f.id].x.map(x => x[0])).size, 3); assert.throws(() => R.ops.gearUp(c, { id: f.id }), /最高/);
  const o1 = JSON.stringify(p.gear[f.id].x[1]); R.ops.gearRe(c, { id: f.id, i: 1 }); assert.notEqual(JSON.stringify(p.gear[f.id].x[1]), o1);
  assert.throws(() => R.ops.melt(ctx(), { ids: [f.id] }), /穿在身上/); R.ops.wear(ctx(), { g: 'zhangfei', s: 'w' }); R.ops.gearLock(ctx(), { id: f.id }); assert.throws(() => R.ops.melt(ctx(), { ids: [f.id] }), /上鎖/); R.ops.gearLock(ctx(), { id: f.id }); const x0 = p.xt; R.ops.melt(ctx(), { ids: [f.id] }); assert.ok(p.xt > x0 && !p.gear[f.id]);
  const st = R.SLOTS.map(s => R.addGear(p, 'tiebi_' + s)); st.forEach(id => R.ops.wear(ctx(), { g: 'zhangfei', id })); e = R.gearOf(p, 'zhangfei'); assert.ok(e.sets.tiebi === 4 && e.tac.some(t => t[0] === 'z_tiebi') && e.m.def > 0); const u = R.squadUnits(p, 0), b = R.battle(u, u, 5, {}); assert.ok(b.log.some(x => x.s === 'z_tiebi'), '套裝效果有在打仗時發動');
  p.squads[0].st = 'out'; assert.throws(() => R.ops.wear(ctx(), { g: 'zhangfei', s: 'a' }), /出征中/); p.squads[0].st = 'home';
  p.mr = 300; R.ops.meritBuy(ctx(), { id: 'bp' }); assert.equal(p.mr, 180); const g0 = R.gearN(p); for (let i = 0; i < 200; i++) R.addGear(p, 'c0'); assert.equal(R.gearN(p), R.GEAR_MAX, '兵器庫有上限'); assert.ok(g0 > 0);
  const dr = R.rng(8), cnt = {}; for (let i = 0; i < 4000; i++) { const d = R.gearDrop({ lv: 8, terr: '山地', night: false }, dr); if (d) { const k = R.GEAR[d].set || R.GEAR[d].q; cnt[k] = (cnt[k] || 0) + 1; } } assert.ok(cnt.xianzhen > 300 && !cnt.hubao, '山地只掉陷陣營 ' + JSON.stringify(cnt));
}
/* ---------- 錦囊 ---------- */
{
  let now = Date.parse('2026-12-25T19:00:00+08:00'); while (R.wxAt(now).id === 'rain' || R.curfew(now + 3600e3)) now += 3 * 3600e3;
  const S = { speed: 20, start: now - 864e5 }, mk = (uid, f, home) => { const p = R.newPlayer(uid, uid, f, home, now); p.bld.palace = 5; p.last = now; return p; }, a = mk('a', 'wei', [10, 5]), b = mk('b', 'shu', [15, 5]), map = { t: { '10,5': { o: 'a', f: 'wei', a: 'a', h: 1 }, '15,5': { o: 'b', f: 'shu', a: 'b', h: 1 } } }, live = { m: {} };
  const fk = R.nbrs(15, 5).map(x => R.key(...x)).find(k => R.tile(...R.unkey(k)).terr !== '河岸'); map.t[fk] = { o: 'b', f: 'shu', a: 'b', gd: 1 }; b.land.push(fk); Object.assign(b.squads[0], { st: 'gar', at: fk, arr: now - 1, amb: false });
  const run = (p, o, t, r) => { const c = { now: t || now, speed: 20, season: S, uid: p.uid, p, map, live, meta: {}, others: { a, b }, rnd: r || (() => 0.05), reports: [], notes: [] }; const out = R.ops.plot(c, o); return Object.assign(c, { out }); };
  a.bld.strat = 2; a.pl = null; R.settle(a, now + 1000, 20); R.settle(a, now + 40 * 3600e3, 20); assert.equal(R.plotN(a), 5, '軍機處會慢慢寫出錦囊，最多 5 張'); a.last = now; a.pl = { n: { fire: 1, lure: 1, borrow: 1, feint: 1, shadow: 1, empty: 1 }, t: now, k: 0 };
  assert.throws(() => run(a, { c: 'fire', to: [15, 5] }), /對土地用/); const pr = R.prod(b), tr = b.squads[0].tr[0]; const f = run(a, { c: 'fire', to: R.unkey(fk) }); assert.equal(f.out.ok, true); assert.ok(b.squads[0].tr[0] < tr); const res = R.tile(...R.unkey(fk)).res; assert.ok(R.prod(b)[res] < pr[res], '停產'); assert.ok(map.t[fk].fi > now); assert.throws(() => run(a, { c: 'fire', to: R.unkey(fk) }), /沒有「火攻」/);
  const b2 = JSON.parse(JSON.stringify(b)); R.settle(b2, now + 5 * 3600e3, 20); assert.ok(!b2.fi[fk] && R.prod(b2)[res] === pr[res], '四小時後火滅了恢復產量');
  run(a, { c: 'lure', to: R.unkey(fk) }); assert.equal(b.squads[0].st, 'out'); assert.ok(!map.t[fk].gd);
  b.res.糧 = 30000; a.res.糧 = 100; const w0 = a.res.糧, bo = run(a, { c: 'borrow', to: [15, 5] }); assert.equal(bo.out.got.糧, 1500); assert.ok(a.res.糧 > w0); assert.equal(bo.reports.length, 2);
  const ft = run(a, { c: 'feint', to: [15, 5] }); assert.equal(ft.notes.length, 1); const fm = Object.values(live.m)[0]; assert.ok(fm.fake && fm.v === 'b'); const c = { now: fm.t1 + 1, speed: 20, season: S, uid: 'a', p: a, map, live, meta: {}, others: { b }, rnd: R.rng(1), reports: [] }; assert.ok(R.ops.resolve(c, { id: fm.id }).feint); assert.equal(Object.keys(live.m).length, 0); assert.equal(c.reports.length, 2);
  run(a, { c: 'shadow' }); a.land.push('12,5'); map.t['12,5'] = { o: 'a', f: 'wei', a: 'a' }; a.res.糧 = 1e6; const mc = { now, speed: 20, season: S, uid: 'a', p: a, map, live, meta: {}, others: {}, rnd: R.rng(2), reports: [], notes: [] }; R.ops.march(mc, { i: 0, to: [15, 5] }); assert.equal(mc.notes.length, 0, '暗度陳倉不會觸發預警'); assert.ok(Object.values(live.m)[0].hid && !a.sh);
  b.pl = { n: { empty: 1 }, t: now, k: 0 }; run(b, { c: 'empty' }); b.squads.forEach(q => { q.st = 'out'; }); a.bld.spy = 1; const sc = R.ops.scout({ now, p: a, map, others: { b } }, { to: [15, 5] }); assert.ok(sc.gar && sc.gar.troops > 5000 && sc.out === 0, '空城計：偵查看到重兵');
}
console.log('規則測試通過；圖示重複的字：', Object.entries(ic).filter(x => x[1].length > 1).map(x => x[0] + '(' + x[1].join('、') + ')').join(' ') || '沒有');
