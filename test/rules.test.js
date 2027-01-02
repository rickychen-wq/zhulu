/* 規則測試：戰鬥引擎、戰法說明、試煉、守軍。node test/rules.test.js */
const R = require('../js/rules.js'), assert = require('assert'), ids = Object.keys(R.GEN), trendOf = R.trendOf; R.trendOf = () => 'none';      // 今日大勢最後再單獨測
/* 每位武將都有自帶戰法、可傳承的戰法；說明文字都產生得出來，沒有漏字 */
for (const id of ids) { assert.ok(R.TAC['g_' + id], id); assert.ok(R.INHERIT[id], '不能傳承 ' + id); }
for (const id in R.TAC) for (const lv of [1, 10]) { const t = R.tacText(id, lv); assert.ok(!/undefined|NaN|null|\]/.test(t), id + ' ' + t); assert.ok(t.length > 6); }
assert.equal(R.LEARN.length, 46);
const ic = {}; for (const id in R.TAC) (ic[R.TAC[id].ic] = ic[R.TAC[id].ic] || []).push(R.TAC[id].n);
/* 陣形環：每種剋兩種、被兩種剋 */
for (const a of R.FORM_IDS) { assert.equal(R.FORM_IDS.filter(b => R.formVs(a, b) === 1).length, 2); assert.equal(R.FORM_IDS.filter(b => R.formVs(a, b) === -1).length, 2, a); }
/* 戰鬥：同樣的種子結果一模一樣；快速模式和完整模式結果相同；數字都正常 */
const rnd = R.rng(3), pick = a => a[Math.floor(rnd() * a.length)], WX = Object.keys(R.WX), TR = Object.keys(R.TERR);
for (let i = 0; i < 4000; i++) {
  const mk = () => { const g = [pick(ids), pick(ids), pick(ids)].filter((x, j, a) => a.indexOf(x) === j), lv = 1 + Math.floor(rnd() * 50); return g.map((id, j) => R.mkUnit(id, { lv, up: Math.floor(rnd() * (R.upTop(id) + 1)), il: 1 + Math.floor(rnd() * 10), troops: 100 + Math.floor(rnd() * 12000), bond: R.bondFx(g), tac: [[pick(R.LEARN), 5], [pick(R.LEARN), 9]] }, j)); };
  const A = mk(), D = mk(), o = { form: [pick(R.FORM_IDS), rnd() < .2 ? null : pick(R.FORM_IDS)], terr: pick(TR), wx: pick(WX), night: rnd() < .5, amb: rnd() < .1, morale: [70, 100] }, s = i * 77 + 1;
  const b = R.battle(A, D, s, o), f = R.battle(A, D, s, Object.assign({ fast: true }, o));
  assert.deepEqual([b.win, b.draw, b.rounds, b.a, b.d, b.mor], [f.win, f.draw, f.rounds, f.a, f.d, f.mor]);
  for (const u of b.a.concat(b.d)) assert.ok(u.end >= 0 && u.end <= u.start && Number.isInteger(u.end), JSON.stringify(u));
  assert.ok(!JSON.stringify(b).includes('null,null') && !/NaN|Infinity/.test(JSON.stringify(b)));
  // 播放紀錄可以還原出每個人最後的兵力
  if (i < 500) { const hp = [A, D].map(x => x.map(u => u.troops)); for (const e of b.log) { for (const t of e.t) { if (t[2] === 'd') hp[t[0]][t[1]] -= t[3]; else if (t[2] === 'h') hp[t[0]][t[1]] += t[3]; } if (e.h) e.h.forEach((x, s) => x.forEach((v, j) => assert.ok(Math.abs(v - hp[s][j]) <= 1, `第 ${i} 場紀錄對不上 ${v} ${hp[s][j]}`))); } }
}
/* 試煉：敵人組得出來、獎勵沒有寫錯、三星條件文字正常 */
assert.equal(R.TRIALS.length, 60);
for (const S of R.TRIALS) { const E = R.trialFoes(S); assert.ok(E.length >= 1 && E.every(u => u.troops > 0 && u.atk > 0 && u.tac.every(t => R.TAC[t.id])), S.name); assert.equal(R.trialGoal(S).filter(Boolean).length, 3, S.name); for (const i of [1, 2, 3]) { const r = R.trialReward(S, i); if (r.form) assert.ok(R.FORMS[r.form]); if (r.tac) assert.ok(R.TAC[r.tac] && !R.TAC[r.tac].innate, S.name); } }
assert.deepEqual([...new Set(R.TRIALS.map(s => s.rw && s.rw.form).filter(Boolean))].sort(), R.FORM_IDS.filter(f => !['fangyuan', 'fengshi'].includes(f)).sort(), '六種陣形都拿得到');
/* 守軍：每一格都組得出來 */
for (let r = 0; r < R.ROWS; r++) for (let c = 0; c < R.COLS; c++) { const t = R.tile(c, r); if (t.no) continue; const g = R.guard(t, false, 0); assert.ok(g.units.length === 3 && g.units.every(u => u.troops > 0 && Number.isFinite(u.atk))); }
/* 天氣：每 3 小時一段、同一段時間大家看到的一樣 */
const w = R.wxAt(Date.UTC(2026, 11, 23, 4)); assert.ok(R.WX[w.id] && w.to - w.from === 3 * 3600e3); assert.equal(R.wxNext(Date.now(), 4).length, 4);
/* 舊角色可以遷移 */
const old = { uid: 'x', alias: 'x', fac: 'wei', home: [9, 9], last: Date.now() - 1000, res: { 糧: 1, 木: 1, 鐵: 1, 石: 1 }, bld: { palace: 3, farm: 1, lumber: 1, mine: 1, quarry: 1, store: 1, barracks: 1, drill: 2, wall: 0, strat: 0, relay: 0, spy: 0 }, queue: [], gens: { guanyu: { exp: 0, n: 2 } }, squads: [{ g: ['guanyu', null, null], tr: [10, 0, 0], st: 'home' }], land: [], v: 1 };
R.settle(old, Date.now(), 1); assert.deepEqual([old.v, old.squads[0].fm, old.gens.guanyu.t, old.forms.length], [3, 'fangyuan', [null, null], 2]);
/* ---------- 打其他主公的規矩：宵禁、新手保護、劫掠範圍與上限 ---------- */
{
  const day = Date.parse('2026-12-25T19:00:00+08:00'), night = Date.parse('2026-12-26T03:00:00+08:00'), S = { speed: 20, siegeAlways: false, start: day - 864e5 };
  assert.deepEqual([R.curfew(day), R.curfew(night), R.inClass(Date.parse('2026-12-24T10:00:00+08:00'), S), R.inClass(Date.parse('2026-12-25T10:00:00+08:00'), S), R.inClass(Date.parse('2026-12-26T10:00:00+08:00'), S), R.inClass(Date.parse('2026-12-24T10:00:00+08:00'), { cls: false })], [false, true, true, false, false, false]);      // 12/25 是國定假日
  const mk = (uid, f, home) => { const p = R.newPlayer(uid, uid, f, home, day); p.last = day; p.bld.palace = 5; return p; }, a = mk('a', 'wei', [30, 5]), b = mk('b', 'shu', [35, 5]), map = { t: { '30,5': { o: 'a', f: 'wei', a: 'a', h: 1, np: day + 9e9 }, '35,5': { o: 'b', f: 'shu', a: 'b', h: 1 } } }, live = { m: {} };
  const ctx = (p, now) => ({ now, speed: 20, season: S, uid: p.uid, p, map, live, meta: {}, others: { a, b }, rnd: R.rng(5), reports: [], notes: [] });
  assert.match(R.whyNot(a, map, '35,5', day, S), /3 格以內/); a.land.push('32,5'); map.t['32,5'] = { o: 'a', f: 'wei', a: 'a' }; assert.equal(R.whyNot(a, map, '35,5', day, S), ''); assert.match(R.whyNot(a, map, '35,5', night, S), /宵禁/); assert.match(R.whyNot(b, map, '30,5', day, S), /新手保護/);
  a.res.糧 = 1e5; a.squads[0].tr = [20000, 20000, 20000]; b.res = { 糧: 50000, 木: 50000, 鐵: 50000, 石: 5000 };
  const c1 = ctx(a, day), r = R.ops.march(c1, { i: 0, to: [35, 5] }); assert.ok(r.t1 - day >= 10 * 60e3, '劫掠真人主城至少走 10 分鐘'); assert.equal(c1.notes[0].k, 'warn'); assert.ok(!map.t['30,5'].np, '主動攻擊就結束新手保護');
  const c2 = ctx(a, r.t1), o = R.ops.resolve(c2, { id: r.id }); assert.equal(o.raid, true); const rep = c2.reports.find(x => x.uid === 'b').r; assert.equal(rep.kind, 'raided');
  if (o.win) { const keep = R.raidKeep(b); assert.equal(rep.stolen.糧, Math.floor((50000 - keep) * R.RAID_TAKE)); assert.ok(!rep.stolen.石, '保護量以下搶不走'); assert.ok(map.t['35,5'].rs > r.t1 && map.t['35,5'].o === 'b', '主城不會被佔領'); assert.ok(b.foes.a.n === 1 && R.grudge(b, 'a', r.t1)); assert.match(R.whyNot(a, map, '35,5', r.t1, S), /剛被劫掠過/); }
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
  assert.equal(R.GEAR_IDS.length, 104); assert.deepEqual([4, 5, 6].map(q => R.GEAR_IDS.filter(b => R.GEAR[b].q === q).length), [32, 9, 39]);
  assert.deepEqual(R.GEAR_IDS.filter(b => R.GEAR[b].own).map(b => R.GEAR[b].own).sort(), ids.filter(g => R.GEN[g].s >= 4).concat(['zhangjiao']).sort(), '每位四五星武將和張角各一件'); assert.equal(R.LEARN.length, 46);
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
  const S = { speed: 20, start: now - 864e5 }, mk = (uid, f, home) => { const p = R.newPlayer(uid, uid, f, home, now); p.bld.palace = 5; p.last = now; return p; }, a = mk('a', 'wei', [30, 5]), b = mk('b', 'shu', [35, 5]), map = { t: { '30,5': { o: 'a', f: 'wei', a: 'a', h: 1 }, '35,5': { o: 'b', f: 'shu', a: 'b', h: 1 } } }, live = { m: {} };
  const fk = R.nbrs(35, 5).map(x => R.key(...x)).find(k => R.tile(...R.unkey(k)).terr !== '河岸'); map.t[fk] = { o: 'b', f: 'shu', a: 'b', gd: 1 }; b.land.push(fk); Object.assign(b.squads[0], { st: 'gar', at: fk, arr: now - 1, amb: false });
  const run = (p, o, t, r) => { const c = { now: t || now, speed: 20, season: S, uid: p.uid, p, map, live, meta: {}, others: { a, b }, rnd: r || (() => 0.05), reports: [], notes: [] }; const out = R.ops.plot(c, o); return Object.assign(c, { out }); };
  a.bld.strat = 2; a.pl = null; R.settle(a, now + 1000, 20); R.settle(a, now + 40 * 3600e3, 20); assert.equal(R.plotN(a), 5, '軍機處會慢慢寫出錦囊，最多 5 張'); a.last = now; a.pl = { n: { fire: 1, lure: 1, borrow: 1, feint: 1, shadow: 1, empty: 1 }, t: now, k: 0 };
  assert.throws(() => run(a, { c: 'fire', to: [35, 5] }), /對土地用/); const pr = R.prod(b), tr = b.squads[0].tr[0]; const f = run(a, { c: 'fire', to: R.unkey(fk) }); assert.equal(f.out.ok, true); assert.ok(b.squads[0].tr[0] < tr); const res = R.tile(...R.unkey(fk)).res; assert.ok(R.prod(b)[res] < pr[res], '停產'); assert.ok(map.t[fk].fi > now); assert.throws(() => run(a, { c: 'fire', to: R.unkey(fk) }), /沒有「火攻」/);
  const b2 = JSON.parse(JSON.stringify(b)); R.settle(b2, now + 5 * 3600e3, 20); assert.ok(!b2.fi[fk] && R.prod(b2)[res] === pr[res], '四小時後火滅了恢復產量');
  run(a, { c: 'lure', to: R.unkey(fk) }); assert.equal(b.squads[0].st, 'out'); assert.ok(!map.t[fk].gd);
  b.res.糧 = 30000; a.res.糧 = 100; const w0 = a.res.糧, bo = run(a, { c: 'borrow', to: [35, 5] }); assert.equal(bo.out.got.糧, Math.min(Math.round(R.cap(b) * .02), 2400)); assert.ok(a.res.糧 > w0); assert.equal(bo.reports.length, 2);
  const ft = run(a, { c: 'feint', to: [35, 5] }); assert.equal(ft.notes.length, 1); const fm = Object.values(live.m)[0]; assert.ok(R.isFake(a, fm) && !R.isFake(b, fm) && fm.v === 'b', '只有自己知道是假的'); { const w = JSON.parse(JSON.stringify(a)), L = { m: {} }; delete w.sh; w.land.push('32,5'); w.res.糧 = 1e6; w.squads[0].st = 'home'; for (const bluff of [0, 1]) { L.m = {}; const cx = { now, speed: 20, season: S, uid: 'a', p: JSON.parse(JSON.stringify(w)), map: { t: Object.assign({ '32,5': { o: 'a', f: 'wei', a: 'a' } }, map.t) }, live: L, meta: bluff ? { mind: { bluff: 1 } } : {}, others: { b }, rnd: R.rng(5 + bluff), reports: [], notes: [] }; R.ops.march(cx, { i: 0, to: [35, 5], b: 1 }); cx.p.pl = { n: { feint: 1 }, t: now, k: 0 }; R.ops.plot(cx, { c: 'feint', to: [35, 5] }); const [x, y] = Object.values(L.m); assert.deepEqual(Object.keys(x).sort(), Object.keys(y).sort(), '公開的資料分不出真假'); assert.equal(x.id.length, y.id.length); assert.equal(x.tr % 100 === 0, bluff ? true : x.tr % 100 === 0); if (bluff) assert.ok(x.cl === x.tr && y.cl === y.tr && y.tr % 100 === 0); } } const c = { now: fm.t1 + 1, speed: 20, season: S, uid: 'a', p: a, map, live, meta: {}, others: { b }, rnd: R.rng(1), reports: [] }; assert.ok(R.ops.resolve(c, { id: fm.id }).feint); assert.equal(Object.keys(live.m).length, 0); assert.equal(c.reports.length, 2);
  run(a, { c: 'shadow' }); a.land.push('32,5'); map.t['32,5'] = { o: 'a', f: 'wei', a: 'a' }; a.res.糧 = 1e6; const mc = { now, speed: 20, season: S, uid: 'a', p: a, map, live, meta: {}, others: {}, rnd: R.rng(2), reports: [], notes: [] }; R.ops.march(mc, { i: 0, to: [35, 5] }); assert.equal(mc.notes.length, 0, '暗度陳倉不會觸發預警'); assert.ok(!Object.keys(live.m).length && !a.sh, '公開的資料裡看不到'); { const h = Object.values(a.hm)[0]; assert.ok(h.hid && mc.hide.id === h.id && mc.hide.t1 === h.t1); assert.throws(() => R.ops.march(Object.assign({}, mc, { p: Object.assign(a, { squads: a.squads.map((s, i) => i === 1 ? Object.assign({}, a.squads[0], { st: 'home', m: null }) : s) }) }), { i: 1, to: [35, 5] }), /已經有部隊在前往/); const rc = { now: h.t1 - 5, speed: 20, season: S, uid: 'a', p: a, map, live, meta: {}, others: { b }, rnd: R.rng(3), reports: [] }; assert.ok(R.ops.resolve(rc, { id: h.id }).skip && a.hm, '還沒到就不公開'); const a2 = JSON.parse(JSON.stringify(a)), b2 = JSON.parse(JSON.stringify(b)), m2 = JSON.parse(JSON.stringify(map)), l2 = { m: {} }; R.ops.resolve(Object.assign({}, rc, { now: h.t1 + 5, p: a2, map: m2, live: l2, others: { b: b2 } }), { id: h.id }); assert.ok(!a2.hm && l2.m[h.id] && l2.m[h.id].ph === 'back', '到了就公開'); }
  b.pl = { n: { empty: 1 }, t: now, k: 0 }; run(b, { c: 'empty' }); b.squads.forEach(q => { q.st = 'out'; }); a.bld.spy = 1; const sc = R.ops.scout({ now, p: a, map, others: { b } }, { to: [35, 5] }); assert.ok(sc.gar && sc.gar.troops > 5000 && sc.out === 0, '空城計：偵查看到重兵');
}
/* ---------- 主線：八局棋 ---------- */
{
  const now = Date.now(); assert.equal(R.STORY.length, 8); for (const C of R.STORY) for (const g of C.goals) assert.ok(R.QUESTS.some(q => q.id === g), g); assert.equal(new Set(R.STORY.flatMap(c => c.goals)).size, R.STORY.flatMap(c => c.goals).length, '目標不重複');
  for (const lv of [1, 12, 35, 50]) { const p = R.newPlayer('s', '主公', 'shu', [3, 3], now); if (lv > 1) { ids.slice(0, 30).forEach(id => { p.gens[id] = R.newGen(); }); p.bld.palace = 12; } for (const g in p.gens) p.gens[g].exp = R.expFor(lv);
    for (let i = 0; i < 8; i++) { const S = R.storyStage(p, i); assert.ok(S.E.length === 3 && S.E.every((u, j) => u.slot === j && u.troops > 0 && Number.isFinite(u.atk) && u.tac.every(t => R.TAC[t.id])), `第 ${i + 1} 局 Lv${lv}`); const E = R.trialFoes(S); E[0].tac.push(1); assert.ok(S.E[0].tac.length !== E[0].tac.length); } }
  const p = R.newPlayer('s', '主公', 'shu', [3, 3], now), c = (a, op) => R.ops[op || 'story']({ now, speed: 1, season: {}, uid: 's', p, map: { t: {} }, live: { m: {} }, meta: {}, others: {}, rnd: R.rng(77 + (p.story ? p.story.n : 0)), reports: [] }, a);
  assert.throws(() => c({ g: Object.keys(p.gens) }), /先完成這一章的目標/); assert.throws(() => c({ g: 'lubu' }, 'storyPick'), /先把八局棋下完/); p.quests = {}; R.QUESTS.forEach(q => { p.quests[q.id] = true; }); p.bld.palace = 15; ids.forEach(id => { p.gens[id] = p.gens[id] || R.newGen(); });
  const g0 = Object.keys(p.gens).slice(0, 3), l = c({ g: g0, fm: 'fangyuan' }); assert.ok(l.a.length === 3 && l.bt.length > 50 && typeof l.win === 'boolean'); if (!l.win) assert.equal(p.story.try, 1);
  p.story = { n: 4, try: 0 }; const ace = R.storyAces(p, 1)[0]; assert.throws(() => c({ g: [ace, ...g0.filter(x => x !== ace).slice(0, 2)] }), /在對面，這一局不能用他/);
  p.story = { n: 6, try: 0 }; assert.equal(R.storyStage(p, 6).survive, 1); p.story = { n: 8, try: 0 }; assert.ok(R.storyOf(p).end); assert.throws(() => c({ g: 'zhangfei' }, 'storyPick'), /請選一位五星/); const k = p.gens.lubu.n; assert.equal(c({ g: 'lubu' }, 'storyPick').dup, true); assert.equal(p.gens.lubu.n, k + 1); assert.throws(() => c({ g: 'caocao' }, 'storyPick'), /已經選過/);
}
/* ---------- 維護中：諸侯不打登不進來的人 ---------- */
{
  const now = Date.parse('2026-12-26T15:00:00+08:00'), S = { speed: 20, siegeAlways: true, start: now - 9 * 864e5, cls: false }, map = { t: {} }, P = {}, h = P.h = R.newPlayer('h', '同學', 'shu', [57, 37], now); h.seen = now; Object.assign(h.bld, { palace: 12, barracks: 12 }); for (const g in h.gens) h.gens[g].exp = R.expFor(25); map.t['57,37'] = { o: 'h', f: 'shu', a: '同學', h: 1 }; for (const [x, y] of R.nbrs(57, 37).filter(x => !R.tile(...x).city)) { h.land.push(R.key(x, y)); map.t[R.key(x, y)] = { o: 'h', f: 'shu', a: '同學' }; }
  const go = gate => { let n = 0; for (let i = 0; i < 40; i++) { const mp = JSON.parse(JSON.stringify(map)), rnd = R.rng(100 + i), L = R.newLord(R.LORDS.find(l => l.id === 'gongsunzan'), mp, now, rnd, R.benchOf({ h }, now, S)); delete mp.t[R.key(...L.home)]; for (const k of L.land) delete mp.t[k]; const spot = R.nbrs(57, 37).flatMap(x => R.nbrs(...x)).find(x => !mp.t[R.key(...x)] && !R.tile(...x).city); L.home = spot; L.land = []; mp.t[R.key(...spot)] = { o: L.uid, f: 'wei', a: L.alias, h: 1 }; L.res.糧 = 1e6;
    const live = { m: {} }, c = { now, speed: 20, season: S, uid: L.uid, p: L, map: mp, live, meta: { gate }, others: P, rnd, reports: [], notes: [], bench: R.benchOf({ h }, now, S) }; R.aiTurn(c); n += Object.values(live.m).filter(m => m.v === 'h').length; } return n; };
  assert.ok(go(null) > 0, '平常會打'); assert.equal(go({ on: true, allow: ['x'] }), 0, '維護中不打名單外的人'); assert.ok(go({ on: true, allow: ['h'] }) > 0, '名單內的照打');
}
/* ---------- 城防、集結、破城分獎勵 ---------- */
{
  const at = x => Date.parse(x + '+08:00'), S = { speed: 20, siegeAlways: false, start: at('2026-12-20T00:00:00') }, so = (x, l) => R.siegeOpen(at(x), S, l);
  assert.deepEqual([so('2026-12-22T18:00:00', 1), so('2026-12-22T16:00:00', 1), so('2026-12-23T20:30:00', 2), so('2026-12-22T20:30:00', 2), so('2026-12-26T21:00:00', 3), so('2026-12-25T21:00:00', 3)], [true, false, true, false, true, false]);
  assert.equal(R.siegeNext(at('2026-12-22T22:10:00'), 3), at('2026-12-26T20:30:00'));
  const now = at('2026-12-26T20:40:00'), C = R.CITIES.find(c => c.lv === 2), ck = R.key(C.c, C.r), nb = R.nbrs(C.c, C.r).filter(x => !R.tile(...x).city), map = { t: {} }, live = { m: {} }, P = {};
  const mk = (uid, f, n, cell) => { const p = P[uid] = R.newPlayer(uid, n, f, [1, 1], now); Object.assign(p.bld, { palace: 9, barracks: 9, drill: 6 }); p.home = cell; map.t[R.key(...cell)] = { o: uid, f, a: n, h: 1 }; p.res.糧 = 1e7; for (const g in p.gens) p.gens[g].exp = 9e5; p.squads.forEach((q, i) => { q.g = Object.keys(p.gens).slice(0, 3); q.tr = [30000, 30000, 30000]; }); return p; };
  const a = mk('a', 'wei', '甲', nb[0]), b = mk('b', 'wei', '乙', nb[1]), c = mk('c', 'shu', '丙', nb[2]);
  const ctx = (p, t) => ({ now: t, speed: 20, season: S, uid: p.uid, p, map, live, meta: {}, others: Object.fromEntries(Object.values(P).filter(x => x !== p).map(x => [x.uid, x])), rnd: R.rng(9), reports: [], notes: [], chat: { m: [] } });
  // 集結：甲發起，乙加入，丙是別國不能加入；兩隊同時到（差 0.7 秒）
  const c1 = ctx(a, now), ra = R.ops.rally(c1, { to: [C.c, C.r], i: 0, min: 10 }); assert.equal(c1.notes[0].k, 'rally'); assert.match(c1.chat.m[0].x, /號召攻打/); const RA = live.ra[ra.id]; assert.ok(RA.n === 1 && RA.t >= now + 10 * 60e3 - 1);
  assert.throws(() => R.ops.rally(ctx(b, now), { to: [C.c, C.r], i: 0, min: 5 }), /直接加入/); assert.throws(() => R.ops.march(ctx(c, now), { i: 0, ra: ra.id }), /自己國家/);
  const r2 = R.ops.march(ctx(b, now + 1000), { i: 0, ra: ra.id }); assert.equal(r2.t1 - ra.t1, 700); assert.equal(RA.n, 2); assert.throws(() => R.ops.march(ctx(b, RA.t + 1), { i: 1, ra: ra.id }), /已經到了/);
  // 丙自己先打掉一截：別國出力也有獎勵
  const cm = R.ops.march(ctx(c, now), { i: 0, to: [C.c, C.r] }), full = R.guardNow(R.guard(R.tile(C.c, C.r), false, 0), live, ck, now).units[0].troops, c3 = ctx(c, cm.t1), o3 = R.ops.resolve(c3, { id: cm.id }); assert.ok(o3.win && !o3.taken); assert.ok(c3.reports[0].r.siege.hit >= 10); assert.ok(!c.land.includes(ck) && live.ct[ck].d.c.n > 0);
  assert.ok(R.guardNow(R.guard(R.tile(C.c, C.r), false, 0), live, ck, cm.t1).units[0].troops < full, '城防掉了，守軍變少');
  live.ct[ck].hp = 60; const x1 = ctx(a, ra.t1), o1 = R.ops.resolve(x1, { id: Object.values(live.m).find(m => m.u === 'a').id }); assert.ok(o1.win && o1.taken, '城防歸零就破城');
  assert.deepEqual([map.t[ck].o, map.t[ck].f, a.land.includes(ck), !!live.ct[ck]], ['a', 'wei', true, false]); const fr = x1.reports.filter(x => x.r.kind === 'fall'); assert.deepEqual(fr.map(x => x.uid).sort(), ['a', 'c']); assert.ok([...x1.touched].includes('c')); assert.ok(fr.every(x => x.r.got.coin > 0 && x.r.got.mr > 0)); assert.match(R.logText(x1.wlog[0]), /魏國 甲 攻破/);
  // 乙的隊伍晚 0.7 秒到：城已經是自己國家的，原路返回
  const x2 = ctx(b, r2.t1), o2 = R.ops.resolve(x2, { id: r2.id }); assert.ok(o2.miss);
  // 俸祿：佔城的國家每天多領；城池不算土地上限
  assert.deepEqual([R.salary(map, b).coin, R.salary(map, c).n], [48, 0]); assert.equal(R.landN(a), a.land.length - 1);
  // 諸侯響應集結
  const L = R.newLord(R.LORDS.find(l => l.f === 'wei' && l.k === 3), map, now, R.rng(4), R.benchOf({ a, b }, now, S)); P[L.uid] = L; L.home = nb[3] || nb[1]; const C2 = R.CITIES.find(x => x.lv === 1), n2 = R.nbrs(C2.c, C2.r).find(x => !R.tile(...x).city && !map.t[R.key(...x)]); a.land.push(R.key(...n2)); map.t[R.key(...n2)] = { o: 'a', f: 'wei', a: '甲' }; a.squads[1].st = 'home'; live.m = {}; live.ra = {};
  const r5 = R.ops.rally(ctx(a, now), { to: [C2.c, C2.r], i: 1, min: 20 }), c5 = ctx(L, now + 30e3); assert.equal(R.aiRally(c5, live.ra[r5.id]), true); assert.deepEqual([live.ra[r5.id].n, live.ra[r5.id].ai, live.ra[r5.id].us[L.uid].ai], [2, 1, 1]); assert.equal(R.aiRally(ctx(L, now + 31e3), live.ra[r5.id]), false, '同一位只跟一次');
}
/* ---------- 新地圖：走得到、壓縮存檔、特別地點 ---------- */
{
  let n = 0; const seen = new Set([R.key(...R.CAPITALS.wei)]), q = [R.CAPITALS.wei]; while (q.length) for (const x of R.nbrs(...q.pop())) { const k = R.key(...x); if (!seen.has(k) && !R.wall(...x)) { seen.add(k); q.push(x); } }
  for (let r = 0; r < R.ROWS; r++) for (let c = 0; c < R.COLS; c++) if (!R.tile(c, r).no) { n++; assert.ok(seen.has(R.key(c, r)), '走不到 ' + c + ',' + r); }
  assert.ok(n > 2300 && n < 2700, '可以佔的格子 ' + n); for (const c of R.CITIES) { assert.ok(!R.wall(c.c, c.r), c.name); assert.ok(R.CITY_GUARD[c.name], c.name + ' 沒有守將'); }
  const now = Date.now(), m = { rev: 7, t: {} }, rnd = R.rng(3), who = []; for (const f of ['wei', 'shu', 'wu']) for (let i = 0; i < 14; i++) { const h = R.pickHome(f, m, rnd), u = f + i; who.push(u); m.t[R.key(...h)] = { o: u, f, a: '玩家' + u, h: 1, np: now }; for (const x of R.nbrs(...h)) if (!R.wall(...x) && !m.t[R.key(...x)]) m.t[R.key(...x)] = { o: u, f, a: '玩家' + u }; }
  const pk = R.packMap(m); assert.deepEqual(R.unpackMap(pk), m); assert.ok(JSON.stringify(pk).length < 9000, '壓縮後 ' + JSON.stringify(pk).length); assert.equal(R.unpackMap(m), m, '舊格式照樣讀得到');
  assert.throws(() => { const p = R.newPlayer('z', 'z', 'wei', [30, 5], now), w = [32, 22]; R.ops.march({ now, speed: 1, season: {}, uid: 'z', p, map: { t: {} }, live: { m: {} }, others: {}, rnd, reports: [], notes: [] }, { i: 0, to: (() => { for (let r = 0; r < R.ROWS; r++) for (let c = 0; c < R.COLS; c++) if (R.wall(c, r)) return [c, r]; })() }); }, /過不去/);
  // 村落、古戰場第一次佔領有東西，再佔一次沒有；古寺加士氣
  for (const [k, chk] of [['v', x => x.loot.tokens === 2], ['g', x => (x.loot.gear || []).length > 0 && R.GEAR[x.loot.gear[x.loot.gear.length - 1]].q >= 3]]) {
    const at = R.POI[k][0], h = R.nbrs(...at).find(x => !R.tile(...x).no && !R.tile(...x).city), p = R.newPlayer('z', 'z', 'wei', h, now), map = { t: { [R.key(...h)]: { o: 'z', f: 'wei', a: 'z', h: 1 } } }; p.bld.palace = 9; for (const g in p.gens) p.gens[g].exp = 1e6;
    const go = () => { p.squads[0].st = 'home'; p.squads[0].tr = [60000, 60000, 60000]; p.res.糧 = 1e8; const live = { m: {} }, c = { now, speed: 20, season: {}, uid: 'z', p, map, live, meta: {}, others: {}, rnd: R.rng(5), reports: [], notes: [] }, r = R.ops.march(c, { i: 0, to: at }); c.now = r.t1 + 1; const o = R.ops.resolve(c, { id: r.id }); return c.reports[0].r; };
    const r1 = go(); assert.ok(r1.taken && r1.find === k && chk(r1), k + ' ' + JSON.stringify(r1.loot)); p.land = []; delete map.t[R.key(...at)]; const r2 = go(); assert.ok(r2.taken && !r2.find, k + ' 只送一次');
  }
  const p = R.newPlayer('z', 'z', 'wei', [30, 5], now); assert.equal(R.shrine(p), 0); p.land = R.POI.t.map(x => R.key(...x)); assert.equal(R.shrine(p), 6);
}
/* ---------- 內政官 ---------- */
{
  const now = Date.now(), p = R.newPlayer('o', 'o', 'shu', [9, 34], now), c = (a, op) => R.ops[op || 'officer']({ now, speed: 1, season: {}, uid: 'o', p, map: { t: {} }, live: { m: {} }, meta: {}, others: {}, rnd: R.rng(1), reports: [], notes: [] }, a);
  assert.ok(Object.keys(R.GEN).every(id => R.POL[id] >= 1 && R.POL[id] <= 100), '每位武將都有政治'); assert.ok(Object.keys(R.BLD).every(b => R.OF[b] && !/undefined|NaN/.test(R.OF[b].t(12))));
  p.gens.zhugeliang = R.newGen(); assert.throws(() => c({ b: 'farm', g: 'zhugeliang' }), /Lv5 開放/); p.bld.palace = 5; assert.throws(() => c({ b: 'farm', g: p.squads[0].g[0] }), /部隊裡/); assert.throws(() => c({ b: 'strat', g: 'zhugeliang' }), /蓋起來/);
  const a0 = R.prod(p).糧, cap = R.cap(p), t0 = R.bldSec('farm', 3, p), ms = R.marchSecPerHex(p, 0); c({ b: 'farm', g: 'zhugeliang' }); assert.equal(R.prod(p).糧 - a0, Math.round(p.bld.farm * R.BLD_PROD * (1 + 0.8 * 0.95)) - p.bld.farm * R.BLD_PROD);
  c({ b: 'store', g: 'zhugeliang' }); assert.equal(R.prod(p).糧, a0, '同一人只能管一棟'); assert.ok(R.cap(p) > cap && !p.of.farm); c({ b: 'palace', g: 'zhugeliang' }); assert.ok(R.bldSec('farm', 3, p) < t0); c({ b: 'relay', g: 'zhugeliang' }); assert.ok(R.marchSecPerHex(p, 0) < ms);
  c({ i: 1, g: ['zhugeliang', null, null] }, 'setSquad'); assert.deepEqual(p.of, {}, '編進部隊就自動卸任');
}
/* ---------- 群英榜、官職、國家號令 ---------- */
{
  const now = Date.now(), mk = (u, f, mt) => Object.assign(R.newPlayer(u, u, f, [9, 34], now), { mt, seen: now }), all = { a: mk('a', 'shu', 900), b: mk('b', 'shu', 300), c: mk('c', 'shu', 100), d: mk('d', 'shu', 10), e: mk('e', 'wei', 500) };
  const of = R.officersOf(all, now), meta = { of }; assert.deepEqual(of, { wei: ['e'], shu: ['a', 'b', 'c'], wu: [] }); assert.equal(R.titleOf(meta, 'b'), 2); assert.equal(R.titleOf(meta, 'd'), 0);
  const doc = R.rankDoc(all, now); assert.equal(doc.l.length, 5); assert.ok(doc.l.every(x => x.w > 0 && x.a && x.g)); assert.equal(R.boardOf(doc.l, 'm')[0].u, 'a');
  const C = R.CITIES.find(c => c.lv === 1), C2 = R.CITIES.filter(c => c.lv === 1)[1], live = { m: {} }, ctx = (u, t) => ({ now: t || now, speed: 1, season: { siegeAlways: true }, uid: u, p: all[u], map: { t: {} }, live, meta, chat: { m: [] }, others: {}, rnd: R.rng(1), reports: [], notes: [] });
  assert.throws(() => R.ops.decree(ctx('c'), { to: [C.c, C.r] }), /大將軍和軍師/); assert.throws(() => R.ops.decree(ctx('a'), { to: [0, 0] }), /城池/);
  const x = ctx('a'); R.ops.decree(x, { to: [C.c, C.r] }); assert.equal(live.od.shu.k, R.key(C.c, C.r)); assert.equal(x.notes[0].k, 'decree'); assert.ok(/大將軍 a 下令/.test(x.chat.m[0].x)); assert.ok(R.decreeAt(live, 'shu', R.key(C.c, C.r), now) && !R.decreeAt(live, 'wei', R.key(C.c, C.r), now));
  assert.throws(() => R.ops.decree(ctx('b'), { to: [C2.c, C2.r] }), /分鐘後才能改/); R.ops.decree(ctx('b', now + 3 * 3600e3), { to: [C2.c, C2.r] }); assert.equal(live.od.shu.r, 2); R.ops.cleanLive({ now: now + 20 * 3600e3, live }); assert.ok(!live.od.shu, '時間到自動撤掉');
  const say = ctx('a'); R.ops.say(say, { text: '衝' }); assert.equal(say.chat.m[0].r, 1); const p0 = all.a.coin, dd = ctx('a'); dd.live = live; const r = R.ops.daily(dd); assert.equal(r.ti, 1); assert.ok(all.a.coin - p0 >= R.TITLE_COIN[1]);
}
/* ---------- 奇遇 ---------- */
{
  const noon = Date.UTC(2026, 11, 23, 5), p = R.newPlayer('mt', 'mt', 'shu', [20, 20], noon), c = (op, a, u, t) => R.ops[op]({ now: t || noon, speed: 1, season: {}, uid: 'mt', p, map: { t: {} }, live: { m: {} }, meta: {}, others: {}, rnd: () => u, reports: [], notes: [] }, a);
  for (const id of ['zhugeliang', 'zhaoyun', 'lubu', 'caocao']) p.gens[id] = R.newGen();
  for (const k in R.MEETS) { const M = R.MEETS[k]; assert.equal(M.o.length, 3); assert.deepEqual(M.o.map(x => x[2]), [1, 2, 3], k); assert.ok(M.t.length <= 22 && M.o.every(x => x[0].length <= 8 && R.MT_ST[x[1]]), k); for (const o of M.o) assert.ok(Object.keys(R.meetRw(p, o[3], o[2], 1)).length, k + o[3]); }
  // 同一個時段算出來都一樣；一天六件都不同；半夜沒有
  const l = R.meets(p, noon); assert.equal(l.length, 2); assert.deepEqual(l, R.meets(p, noon + 3600e3)); const day = [-4, 0, 6].flatMap(h => R.meets(p, noon + h * 3600e3).map(x => x.k)); assert.equal(new Set(day).size, 6); assert.equal(R.meets(p, noon + 12 * 3600e3).length, 0); assert.ok(R.meetNext(noon) === l[0].end);
  for (const x of l) { const d = R.hd(p.home, x.at), t = R.tile(...x.at); assert.ok(d >= 2 && d <= 6 && !t.no && !t.city); }
  // 能力越高越容易；結果照機率切
  assert.ok(R.meetRate(p, 'zhugeliang', 1, 3) > R.meetRate(p, 'lubu', 1, 3) + .3); assert.equal(R.meetRes(.05, .8), 3); assert.equal(R.meetRes(.7, .8), 2); assert.equal(R.meetRes(.9, .8), 1); assert.equal(R.meetRes(.99, .8), 0);
  p.mt = 777; const r = c('meet', { i: l[0].id, o: 0, g: 'zhugeliang' }, .3); assert.equal(r.res, 2); assert.equal(p.meet.clue, 1); assert.throws(() => c('meet', { i: l[0].id, o: 0, g: 'zhaoyun' }, .3), /處理過/); assert.throws(() => c('meet', { i: l[1].id, o: 0, g: 'zhugeliang' }, .3), /派過/); assert.throws(() => c('meet', { i: '20', o: 0, g: 'lubu' }, .3), /過去了/); assert.throws(() => c('meet', { i: l[1].id, o: 0, g: 'sunquan' }, .3), /還沒有這位/);
  c('meet', { i: l[1].id, o: 2, g: 'lubu' }, .001); assert.equal(p.meet.clue, 3, '大吉給兩條線索'); assert.equal(R.meetLog(p, noon + 86400e3).clue, 3); assert.deepEqual(R.meetLog(p, noon + 86400e3).g, {}, '隔天可以再派');
  assert.throws(() => c('meetBig', { g: ['zhugeliang', 'lubu', 'caocao'] }, .3), /線索/); p.meet.clue = 6; assert.throws(() => c('meetBig', { g: ['lubu', 'lubu', 'caocao'] }, .3), /三位不同/); const tk = p.tokens, b = c('meetBig', { g: ['lubu', 'zhugeliang', 'caocao'] }, .01); assert.equal(b.n, 3); assert.equal(p.meet.clue, 1); assert.equal(p.tokens - tk, 8); assert.ok(R.GEAR[b.r.gear[0]]);
  assert.equal(p.mt, 777, '不能動到戰功'); assert.equal(typeof R.newPlayer('n', 'n', 'wu', [40, 30], noon).meet, 'undefined');
  // 羈絆圖鑑：湊齊才能領、只能領一次
  const q = R.newPlayer('bq', 'bq', 'shu', [20, 20], noon), cq = id => R.ops.claimQuest({ now: noon, uid: 'bq', p: q }, { id }); assert.throws(() => cq('b_0'), /還沒完成/); for (const g of R.BONDS[0].need) q.gens[g] = R.newGen(); const t0 = q.tokens; cq('b_0'); assert.equal(q.tokens - t0, R.BQ[0].r.tokens); assert.throws(() => cq('b_0'), /領過/); assert.ok(R.BONDS.every(b => b.need.every(g => R.GEN[g])) && R.BQ.length === R.BONDS.length);
}
/* ---------- 演武場 ---------- */
{
  const t0 = Date.UTC(2026, 11, 23, 4), day = 864e5, mk = (u, n) => { const p = R.newPlayer(u, u, 'shu', [20, 20], t0); for (let i = 1; i <= n; i++) p.trial.s[i] = 1; return p; }, all = {}; for (const u of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) all[u] = mk(u, 5);
  let doc = R.arRoll(null, t0); const c = (u, op, a, now, notes) => R.ops[op]({ now: now || t0, speed: 1, season: {}, uid: u, p: all[u], ar: doc, map: { t: {} }, live: { m: {} }, meta: {}, others: {}, rnd: R.rng(9), reports: [], notes: notes || [] }, a || {});
  assert.throws(() => R.ops.arSet({ now: t0, p: mk('z', 2), ar: doc }, { i: 0 }), /第 5 關/); assert.throws(() => c('a', 'arena', { to: 'b' }), /先報名/); for (const u of Object.keys(all)) c(u, 'arSet', { i: 0 }); assert.equal(R.arRank(doc, 'h'), 8); assert.deepEqual(R.arFoes(doc, 'h').map(x => x.r), [4, 5, 6, 7]); assert.deepEqual(R.arFoes(doc, 'a'), []); assert.ok(JSON.stringify(doc).length < 14000, '文件大小 ' + JSON.stringify(doc).length);
  // h 很強：打贏就對調，輸家收到通知；名次一直往上
  for (const g in all.h.gens) all.h.gens[g].exp = 90000; const nt = [], g = all.h.squads[0].g, r = c('h', 'arena', { to: 'd', g, fm: 'fangyuan' }, t0, nt); assert.ok(r.win && r.rank === 4 && r.left === 4); assert.equal(doc.l[3], 'h'); assert.equal(doc.l[7], 'd'); assert.equal(nt[0].uid, 'd'); assert.equal(r.got[0].tokens, 6, '第一次進 20、10、5 名'); assert.throws(() => c('h', 'arena', { to: 'g', g }, t0), /名次剛剛變了/);
  const r2 = c('h', 'arena', { to: 'a', g }, t0); assert.equal(r2.rank, 1); assert.equal(all.h.ar.best, 1); assert.equal(doc.log.length, 2); all.h.ar.n = 5; assert.throws(() => c('h', 'arena', { to: 'a', g }, t0), /次數用完/); assert.equal(R.arMe(all.h, t0 + day).n, 0);
  // 21:00 結算：之後才報名的沒有；只能領一次；過了才換下一份
  assert.throws(() => c('h', 'arClaim'), /還沒報名/); const nine = t0 + 9.1 * 3600e3; doc = R.arRoll(doc, nine); assert.equal(doc.snap.s.h, 1); assert.equal(R.arNext(t0), t0 + 9 * 3600e3); assert.equal(c('h', 'arClaim', {}, nine).rank, 1); assert.throws(() => c('h', 'arClaim', {}, nine), /領過/); const sn = JSON.stringify(doc.snap); assert.equal(JSON.stringify(R.arRoll(doc, nine + 3600e3).snap), sn);
  // 諸侯會自己補進來、會往前挑戰；同一個人一天最多被諸侯打三次；不在的人會清掉
  const bench = { land: 14, lv: 8, pal: 4 }, ls = R.lordFill({ map: { t: {} }, now: t0, rnd: R.rng(3), count: { wei: 0, shu: 0, wu: 0 }, have: [], bench: Object.assign(R.benchOf({}, t0, {}), bench) }), A2 = Object.assign({}, all, Object.fromEntries(ls.map(p => [p.uid, p]))); delete A2.g; let hits = 0; const rn = R.rng(5);
  for (let i = 0; i < 60; i++) { const q = []; R.arTidy(doc, A2, t0, rn, q); hits += q.length; } assert.ok(!doc.l.includes('g') && ls.every(p => doc.l.includes(p.uid)) && new Set(doc.l).size === doc.l.length); assert.ok(Object.values(doc.ai.n).every(n => n <= 3) && doc.log.length === 40, JSON.stringify(doc.ai)); assert.ok(R.arTidy(doc, A2, t0 + 14 * 3600e3, rn, []).log.length === 40);
  for (let i = 0; i < 30; i++) { const f = R.arField(t0 + i * day); assert.ok(R.TERR[f.terr] !== undefined && R.WX[f.wx]); }
}
/* ---------- 全服討伐 ---------- */
{
  R.evSet({ ev: { off: 1 } });      // 這一段測平常的七個頭目，先把活動關掉
  const H = 3600e3, T = (d, h, m) => Date.UTC(2026, 11, d, h - 8, m || 0), mk = (u, n) => { const p = R.newPlayer(u, u, 'shu', [20, 20], T(23, 12)); for (let i = 1; i <= n; i++) p.trial.s[i] = 1; for (const g of ['zhaoyun', 'machao', 'guanyu', 'zhugeliang', 'liubei', 'jiangwei', 'zhangfei', 'madai', 'guanping']) p.gens[g] = Object.assign(R.newGen(), { exp: 40000 }); p.seen = T(23, 19); p.bld.palace = 14; return p; };
  for (const [k, B] of Object.entries(R.BOSS)) { assert.equal(B.sk.length, 4); assert.ok(B.sk.every(id => R.TAC['bz_' + id] && R.TAC['bz_' + id].d.length <= 24 && R.TAC[R.TAC['bz_' + id].pic]), k); assert.equal(B.weak.length, 3); assert.ok(B.weak.every(w => (w[3] || w[0]).length <= 8), k); assert.ok(R.WX[B.wx] && R.TERR[B.terr] && R.FORMS[B.form]); assert.ok(!R.tile(...B.at).city); }
  assert.deepEqual([20, 21, 22, 23, 24, 25, 26].map(d => R.bzKey('2026-12-' + d)), ['zhulong', 'dongzhuo', 'lubu', 'zhangjiao', 'wutugu', 'simayi', 'caocao']); assert.ok(!R.LEARN.some(x => /^bz_/.test(x)));
  assert.deepEqual([[18, 59], [19, 0], [21, 59], [22, 0]].map(x => R.bzLive(T(23, ...x))), [false, true, true, false]); assert.equal(R.bzTimes(T(23, 10)).from, T(23, 19)); assert.equal(R.bzTimes(T(23, 20)).to, T(23, 22)); assert.equal(R.bzTimes(T(23, 23)).from, T(24, 19));
  const all = { a: mk('a', 9), b: mk('b', 9), c: mk('c', 3) }; let doc = R.bzRoll(null, T(23, 12)), nt = []; const c = (u, op, a, now) => { doc = R.bzRoll(doc, now); return R.ops[op]({ now, uid: u, p: all[u], bz: doc, rnd: R.rng(now % 9973 + u.charCodeAt(0)), notes: nt }, a || {}); };
  assert.equal(doc.k, 'zhangjiao'); assert.equal(doc.lv, 1); assert.equal(R.bzTidy(doc, all, T(23, 13)).n, 2, '只算打得了討伐的人'); assert.equal(doc.hp, R.bzShare('zhangjiao', 1) * 2); const G1 = { g: ['zhaoyun', 'machao', 'guanyu'], fm: 'fangyuan' }, G2 = { g: ['zhugeliang', 'liubei', 'jiangwei'] }, G3 = { g: ['zhangfei', 'madai', 'guanping'] };
  assert.throws(() => c('a', 'boss', G1, T(23, 18)), /19:00 到 22:00/); assert.throws(() => c('c', 'boss', G1, T(23, 19)), /第 8 關/);
  const h0 = doc.hp, r1 = c('a', 'boss', G1, T(23, 19)); assert.ok(r1.dm > 5000 && doc.hp === h0 - r1.dm && r1.left === 2 && r1.rank === 1, JSON.stringify([r1.dm, doc.hp, h0])); assert.equal(R.unpackBattle(r1).form[1], 'yanxing'); assert.ok(JSON.stringify(doc).length < 3000);
  assert.throws(() => c('a', 'boss', { g: ['zhugeliang', 'zhaoyun', null] }, T(23, 19, 5)), /趙雲 今天已經出戰過/); doc.want = 9; R.bzTidy(doc, all, T(23, 19, 6)); assert.equal(doc.n, 2, '有人動手之後就不改血量');
  // 階段：血越少招越多、破綻加成越大
  assert.deepEqual([1, .7, .5, .34, .2].map(x => R.bzPhase(x * 100, 100)), [0, 0, 1, 1, 2]); assert.deepEqual([0, 1, 2].map(ph => R.bzUnit('lubu', 5, ph, 1e5, 3e5).tac.length), [2, 3, 4]); const W = ph => R.bzWeak(all.a, 'zhangjiao', G3.g, null, ph); assert.ok(W(0).l[0].ok === true && W(0).l[2].ok === false && W(2).v > W(0).v); assert.ok(R.bzWeak(all.a, 'wutugu', ['zhugeliang', 'liubei', 'jiangwei'], null, 0).l[1].ok);
  // 最後一擊：血剩一點點，傷害照打滿血的算；血不會變負的；通知有份的人
  doc.u.b = { a: 'b', f: 'shu', g: 'liubei', d: 100, n: 1, b: 100 }; doc.hp = 500; const tk = all.a.tokens, r2 = c('a', 'boss', G2, T(23, 19, 30)); assert.ok(r2.kill && r2.dm > 3000 && doc.hp === 0 && doc.last.u === 'a', JSON.stringify([r2.kill, r2.dm, doc.hp])); assert.ok(all.a.tokens >= tk + 2); assert.equal(nt[0].k, 'bosskill'); assert.deepEqual(nt[0].us.sort(), ['a', 'b']);
  const r3 = c('a', 'boss', G3, T(23, 20)); assert.ok(r3.dead && r3.dm > 0 && doc.hp === 0 && doc.u.a.n === 3); assert.throws(() => c('a', 'boss', { g: ['huaxiong', null, null] }, T(23, 20)), /三次都打完了/); assert.equal(all.a.bz.t, R.BZ_TIER.filter(x => all.a.bz.dm >= doc.max / doc.n * x[0]).length);
  // 擊破獎馬上能領、只能領一次；戰利品加成；沒出手的人沒有
  const e1 = c('a', 'bzClaim', {}, T(23, 20)); assert.equal(e1.kill.loot, 1); assert.ok(!e1.rank); assert.throws(() => c('a', 'bzClaim', {}, T(23, 20)), /沒有可以領/); assert.equal(R.bzBuff(all.a).int, .01); assert.ok(R.trialUnits(all.a, ['zhugeliang'], 1000)[0].int > R.trialUnits(mk('z', 9), ['zhugeliang'], 1000)[0].int);
  // 22:00 結算：排名獎；隔天換頭目、升級；沒有人打就不變
  doc = R.bzRoll(doc, T(23, 22)); assert.ok(doc.end && doc.snap.win && doc.snap.s.a[1] === 1 && doc.nx > 1); assert.throws(() => c('b', 'boss', G1, T(23, 22, 30)), /19:00 到 22:00/); assert.equal(c('a', 'bzClaim', {}, T(23, 23)).rank.n, 1); const nx = doc.nx; doc = R.bzRoll(doc, T(24, 9)); assert.equal(doc.k, 'wutugu'); assert.equal(doc.lv, nx); assert.equal(doc.n, 2);
  const eb = c('b', 'bzClaim', {}, T(24, 9)); assert.ok(eb.kill && eb.rank.n === 2); assert.throws(() => c('b', 'bzClaim', {}, T(24, 9)), /沒有可以領/); const lv = doc.lv; doc = R.bzRoll(R.bzRoll(doc, T(24, 23)), T(25, 9)); assert.equal(doc.lv, lv, '沒有人打就維持'); assert.deepEqual(R.bzMe(all.a, T(25, 9)).g, {});
  doc.u.a = { a: 'a', f: 'shu', g: 'zhaoyun', d: 10, n: 1, b: 10 }; doc = R.bzRoll(doc, T(26, 9)); assert.equal(doc.lv, Math.max(1, lv - 2)); assert.equal(doc.snap.win, false); assert.ok(R.bzDue(all.a, doc).rank && !R.bzDue(all.a, doc).kill);
  // 頭目不會被打崩士氣、兵力多也不會一拳打死人
  const S = R.bzStage({ k: 'dongzhuo', lv: 1, hp: 9e6, max: 9e6 }); for (let i = 0; i < 40; i++) { const b = R.bzFight(all.a, S, G1.g, 'fengshi', i * 77 + 1); assert.ok(b.why !== 'morale' || !b.win); assert.ok(b.rounds >= 3, '至少撐三回合 ' + b.rounds); }
  R.evSet(null);
}
/* ---------- 節慶：年獸、福氣、造型、紅包 ---------- */
{
  const T = (d, h, m) => Date.UTC(2026, 11, d, h - 8, m || 0), mk = u => { const p = R.newPlayer(u, u, 'wu', [20, 20], T(23, 12)); for (let i = 1; i <= 9; i++) p.trial.s[i] = 1; for (const g of ['zhouyu', 'sunshangxiang', 'guanyu', 'zhangfei', 'zhugeliang', 'zhaoyun']) p.gens[g] = Object.assign(R.newGen(), { exp: 60000 }); p.bld.palace = 14; p.seen = T(23, 19); return p; };
  // 正式服先不自動開活動（年獸、跨年都收著），後台加開才有
  assert.equal(R.EV_AUTO, 0); assert.ok([22, 23, 24, 31].every(d => !R.evOn(T(d, 12)))); R.evSet({ ev: { id: 'x', n: '加開', from: '2026-12-24', to: '2026-12-24' } }); assert.equal(R.evOn(T(24, 9)).id, 'x'); R.evSet(null); R.EV_AUTO = 1;
  // 檔期：內建三檔、後台加開、全部關掉
  assert.deepEqual([22, 23, 27, 28, 30, 31].map(d => !!R.evOn(T(d, 12))), [false, true, true, false, false, true]); assert.ok(R.evOn(Date.UTC(2027, 1, 4)) && !R.evOn(Date.UTC(2027, 1, 13))); assert.equal(R.evNext(T(28, 12)).id, 'ny27'); assert.ok(R.evOn(T(27, 23, 59)) && !R.evOn(T(28, 0, 0)));
  R.evSet({ ev: { off: 1 } }); assert.equal(R.evOn(T(24, 12)), null); assert.equal(R.bzKey('2026-12-24'), 'wutugu'); R.evSet({ ev: { id: 'x', n: '加開', from: '2026-12-28', to: '2026-12-28' } }); assert.equal(R.evOn(T(28, 9)).id, 'x'); assert.equal(R.evOn(T(24, 9)).id, 'try'); R.evSet(null);
  assert.equal(R.bzKey('2026-12-24'), 'nian'); assert.ok(R.SKINS.every(g => R.GEN[g] && R.GEN[g].s >= 4 && R.SKIN_N[g].length >= 3 && R.SKIN_N[g].length <= 4)); assert.equal(R.EV_MILE.reduce((a, m) => a + (m[1].horn || 0), 0), 12); for (let i = 1; i < R.EV_MILE.length; i++) assert.ok(R.EV_MILE[i][0] > R.EV_MILE[i - 1][0]); assert.ok(R.EV_MILE.every(m => !m[1].frame || R.FRAMES[m[1].frame]));
  // 福氣：每天平常玩的有上限，討伐另外算；活動外不會累積；諸侯不算
  const p = mk('a'), now = T(23, 12), run = (op, a, o) => R.ops[op](Object.assign({ now, uid: 'a', p, meta: {}, rnd: R.rng(7), notes: [] }, o), a || {}); assert.equal(R.evView(p, now).fc, R.EV.start); assert.equal(p.ev, undefined, '只看不會寫');
  for (let i = 0; i < 60; i++) R.dqAdd(p, now, 'win'); assert.deepEqual([p.ev.fu, p.ev.f, p.ev.fc, p.ev.b], [160, 160, R.EV.start + 15, 15]); R.dqAdd(p, now, 'boss'); assert.equal(p.ev.fu, 185); R.dqAdd(p, T(24, 12), 'win'); assert.equal(p.ev.fu, 190); const q = mk('z'); R.dqAdd(q, T(29, 12), 'win'); assert.equal(q.ev, undefined); q.ai = 1; R.dqAdd(q, now, 'win'); assert.equal(q.ev, undefined);
  // 領獎：到的一次領完，不能重複
  const tk = p.tokens, r = run('evClaim', {}, { now: T(24, 12) }); assert.equal(r.got.length, 3); assert.deepEqual([p.tokens - tk, p.hb, p.ev.got], [2, 1, 3]); assert.throws(() => run('evClaim', {}, { now: T(24, 12) }), /還沒有可以領/); assert.throws(() => run('evClaim', {}, { now: T(29, 12) }), /結束/); p.ev.fu = 9999; run('evClaim', {}, { now: T(24, 13) }); assert.deepEqual([p.horn, p.ev.got, !!p.fr.newyear], [12, R.EV_MILE.length, true]);
  // 新的一檔重新累積，年獸角和造型留著
  R.dqAdd(p, T(31, 12), 'win'); assert.deepEqual([p.ev.id, p.ev.fu, p.ev.got, p.horn], ['ny27', 5, 0, 12]);
  // 造型：角要夠、武將要有、只換外觀不影響數值
  const pw = R.power(R.trialUnits(p, ['zhouyu', 'guanyu', 'zhangfei'], 1000)); assert.throws(() => run('skin', { g: 'lubu', k: 'buy' }), /還沒有呂布/); assert.throws(() => run('skin', { g: 'zhangfei', k: 'buy' }), /沒有這個造型/); assert.throws(() => run('skin', { g: 'guanyu', on: true }), /還沒有這個造型/); assert.ok(run('skin', { g: 'guanyu', k: 'buy' }).first && p.horn === 6 && p.gens.guanyu.sk === 'n'); assert.throws(() => run('skin', { g: 'guanyu', k: 'buy' }), /已經有了/); run('skin', { g: 'zhouyu', k: 'buy' }); assert.throws(() => run('skin', { g: 'zhaoyun', k: 'buy' }), /年獸角不夠/);
  const U = R.trialUnits(p, ['zhouyu', 'guanyu', 'zhangfei'], 1000); assert.equal(R.power(U), pw); assert.deepEqual(U.map(u => u.aw), ['n', 'n', U[2].aw]); assert.ok(U[2].aw !== 'n'); run('skin', { g: 'zhouyu', on: false }); assert.ok(!p.gens.zhouyu.sk && p.skn.zhouyu);
  // 紅包：六個人分完剛好 1500，一人一次，手氣最佳只有一位
  p.hb = 2; const chat = { m: [] }, id = run('hbSend', { text: '  新年  快樂  ' }, { chat }).id; assert.equal(chat.m[0].x, '新年 快樂'); assert.throws(() => run('hbSend', {}, { chat }), /等十秒/); const got = {}; for (let i = 0; i < 6; i++) { const o = Object.assign(mk('u' + i), { coin: 0 }), x = R.ops.hbGrab({ now: now + 1000, uid: o.uid, p: o, chat, rnd: R.rng(i + 3) }, { id }); got[o.uid] = x.v; assert.ok(x.v >= 1 && o.coin === x.v); if (i < 5) assert.throws(() => R.ops.hbGrab({ now: now + 1001, uid: o.uid, p: o, chat, rnd: R.rng(1) }, { id }), /已經搶過/); }
  assert.equal(Object.values(got).reduce((a, b) => a + b, 0), R.HB.v); assert.throws(() => run('hbGrab', { id }, { chat }), /被搶光/); assert.equal(R.hbBest(chat.m[0].hb)[2], Math.max(...Object.values(got))); assert.throws(() => run('hbGrab', { id: 'nope' }, { chat }), /不在了/);
  for (let s = 0; s < 300; s++) { const c = { m: [] }; R.hbSys(c, 's', now, 6); const rn = R.rng(s); for (let i = 0; i < 9; i++) R.hbAi(c, 'x' + i, 'x', rn); const h = c.m[0].hb; assert.ok(h.by.length === 6 && h.left === 0 && h.by.every(x => x[2] > 0) && h.by.reduce((a, x) => a + x[2], 0) === h.v); }
  assert.equal(R.hbHour(T(23, 12, 5)), 'sys2026-12-23-12'); assert.equal(R.hbHour(T(23, 13)), ''); assert.equal(R.hbHour(T(29, 12)), ''); const c2 = { m: [] }; assert.ok(R.hbSys(c2, 'a', now, 3) && !R.hbSys(c2, 'a', now, 3) && c2.m[0].hb.n === 5);
  // 打年獸：爆竹提高傷害、會扣掉、不能超過手上有的；平常的頭目丟不了
  const S = fc => Object.assign(R.bzStage({ k: 'nian', lv: 3, hp: 9e6, max: 9e6 }), { fc }), G = ['zhouyu', 'sunshangxiang', 'guanyu'], avg = fc => { let d = 0; for (let i = 0; i < 30; i++) { const b = R.bzFight(p, S(fc), G, null, i * 31 + 5, true); d += b.d[0].start - b.d[0].end; } return d / 30; }, d0 = avg(0), d5 = avg(5); assert.ok(d5 > d0 * 1.12 && d5 < d0 * 1.7, [d0, d5].join()); assert.equal(R.evFc(p, 'lubu', 5, now), 0);
  const a2 = mk('b'); let doc = R.bzRoll(null, T(23, 12)); R.bzTidy(doc, { b: a2 }, T(23, 13)); assert.equal(doc.k, 'nian'); a2.ev = { id: 'try', fu: 0, fc: 3, got: 0, d: '', f: 0, b: 0 }; const r3 = R.ops.boss({ now: T(23, 19, 5), uid: 'b', p: a2, bz: doc, rnd: R.rng(4), notes: [] }, { g: G, fc: 5 }); assert.equal(r3.fc, 3); assert.equal(a2.ev.fc, 1, '丟掉三個，打一場又拿到一個'); assert.ok(r3.fu >= 25 && r3.fu <= 75 && a2.ev.fu === r3.fu, JSON.stringify([r3.fu, a2.ev])); doc.hp = 1; const r4 = R.ops.boss({ now: T(23, 19, 9), uid: 'b', p: a2, bz: doc, rnd: R.rng(5), notes: [] }, { g: ['zhangfei', 'zhugeliang', 'zhaoyun'] }); assert.ok(r4.kill); const cl = R.ops.bzClaim({ now: T(23, 19, 10), uid: 'b', p: a2, bz: doc, notes: [] }); assert.deepEqual([a2.horn, a2.hb, cl.kill.loot], [1, 1, 1]);
  // 賀年：只有當天能收、一次一份；活動關掉也收得到；下一個零點算得對
  { const g = mk('g'), N1 = Date.UTC(2026, 11, 31, 16), call = now => R.ops.evGreet({ now, uid: 'g', p: g }), c0 = g.coin || 0; assert.equal(R.greetNext(T(23, 12)).t, N1); assert.throws(() => call(N1 - 1), /過了/); R.evSet({ ev: { off: 1 } }); assert.equal(call(N1).got.coin, 2027); R.evSet(null); assert.deepEqual([(g.coin || 0) - c0, g.hb, g.gr], [2027, 1, '2027-01-01']); assert.throws(() => call(N1 + 3600e3), /已經收下/); assert.throws(() => call(N1 + 864e5), /過了/); assert.equal(R.greetNext(N1).g.d, '2027-02-06'); assert.ok(call(Date.UTC(2027, 1, 6, 3)).got.coin === 8888); assert.equal(R.greetNext(Date.UTC(2027, 1, 6, 3)), null); }
  // 活動臨時加開：今天還沒有人動手就換成年獸，有人打過就不換
  doc = R.bzRoll(null, T(28, 12)); assert.equal(doc.k, 'dongzhuo'); R.evSet({ ev: { id: 'x', n: '加開', from: '2026-12-28', to: '2026-12-28' } }); doc = R.bzRoll(doc, T(28, 13)); assert.equal(doc.k, 'nian'); R.evSet(null); doc.u.q = { a: 'q', f: 'wu', g: 'zhouyu', d: 1, n: 1, b: 1 }; assert.equal(R.bzRoll(doc, T(28, 14)).k, 'nian');
}
/* ---------- 外交 ---------- */
{
  const H = 3600e3, now = Date.UTC(2026, 11, 23, 4), all = {}, map = { t: {} }, meta = { of: { wei: ['a'], shu: ['b'], wu: ['c'] }, log: [] }, free = []; for (let r = 0; r < R.ROWS; r++) for (let c = 0; c < R.COLS; c++) { const t = R.tile(c, r); if (!t.no && !t.city) free.push([c, r]); }
  // 三塊連在一起的地：b 的主城 — c 的地 — c 的地 — 無主
  const line = free.map(x => { const a = R.nbrs(...x).find(y => free.some(z => z[0] === y[0] && z[1] === y[1])); return a ? [x, a] : null; }).filter(Boolean).find(([x, a]) => R.nbrs(...a).some(y => R.hd(x, y) === 2 && free.some(z => z[0] === y[0] && z[1] === y[1]))), far = R.nbrs(...line[1]).find(y => R.hd(line[0], y) === 2 && free.some(z => z[0] === y[0] && z[1] === y[1]));
  const own = (u, f, l) => { const p = all[u] = R.newPlayer(u, u, f, l[0], now); p.land = l.slice(1).map(x => R.key(...x)); l.forEach((x, i) => { map.t[R.key(...x)] = Object.assign({ o: u, f, a: u }, i ? null : { h: 1 }); }); return p; }, rest = free.filter(x => R.hd(x, line[0]) > 6);
  own('b', 'shu', [line[0]]); own('c', 'wu', [rest[60], line[1]]); own('a', 'wei', rest.slice(0, 20)); const call = (u, op, a, t) => { map.al = R.pactNow(meta, t || now); const x = { now: t || now, uid: u, p: all[u], meta, map, rnd: () => .5, notes: [] }, r = R.ops[op](x, a || {}); if (x.wlog) R.addLog(meta, x.wlog); map.al = R.pactNow(meta, t || now); return Object.assign({ notes: x.notes }, r); };
  assert.deepEqual(R.natOrder(map), ['wei', 'wu', 'shu']); assert.throws(() => call('a', 'pactAsk'), /最強的國家/); all.z = R.newPlayer('z', 'z', 'shu', line[0], now); assert.throws(() => call('z', 'pactAsk'), /大將軍和軍師/);
  assert.ok(R.frontier(all.b, map).has(R.key(...line[1])) && !R.frontier(all.b, map).has(R.key(...far)) && !R.whyNot(all.b, map, R.key(...line[1]), now, {}));
  // 派使者 → 對方當官的收到通知 → 答應
  const r = call('b', 'pactAsk'); assert.equal(r.to, 'wu'); assert.deepEqual([r.notes[0].k, r.notes[0].to], ['pactask', 'wu']); assert.throws(() => call('b', 'pactAsk'), /等對方回覆/); assert.throws(() => call('a', 'pactAns', { ok: 1 }), /使者已經走了/); assert.ok(!R.allied(map, 'shu', 'wu')); assert.ok(call('c', 'pactAns', { ok: 1 }).ok); assert.ok(R.allied(map, 'shu', 'wu') && R.allied(map, 'wu', 'shu') && !R.allied(map, 'shu', 'wei') && !R.allied(map, 'shu', 'shu')); assert.ok(/蜀國和吳國結盟，一起對付魏國/.test(R.logText(meta.log[0])));
  // 不能互打、可以借道、打第三國士氣 +6；跑到一半才結盟的部隊原路返回
  assert.match(R.whyNot(all.b, map, R.key(...line[1]), now, {}), /和吳國結盟中/); assert.ok(R.frontier(all.b, map).has(R.key(...far)), '可以借道'); assert.ok(!R.raidReach(all.b, map).has(R.key(...rest[60]))); assert.deepEqual([R.pactMor(meta, 'shu', 'wei', now), R.pactMor(meta, 'wei', 'shu', now), R.pactMor(meta, 'shu', 'wu', now)], [6, 0, 0]); assert.throws(() => call('a', 'pactAsk'), /蜀國和吳國正在結盟/);
  const s = all.b.squads[0], live = { m: { q: { id: 'q', u: 'b', a: 'b', f: 'shu', sq: 0, lead: s.g[0], from: all.b.home, to: line[1], t0: now - 1000, t1: now - 10, t2: now + 1000, ph: 'go' } } }; s.st = 'out'; const rs = R.ops.resolve({ now, speed: 1, season: {}, uid: 'b', p: all.b, map, live, meta, others: { c: all.c }, rnd: () => .5, reports: [] }, { id: 'q' }); assert.match(rs.miss, /已經和吳國結盟了/);
  // 24 小時到期就失效，要休息 12 小時；背盟：自己士氣 -8、對方 +8
  assert.equal(R.pactNow(meta, now + 24 * H), null); assert.throws(() => call('b', 'pactAsk', {}, now + 25 * H), /11 小時後才能再談/); assert.throws(() => call('a', 'pactBreak'), /沒有盟約/); const k = call('c', 'pactBreak'); assert.equal(k.notes[0].k, 'pactbreak'); assert.deepEqual([R.pactMor(meta, 'wu', 'shu', now), R.pactMor(meta, 'shu', 'wu', now), R.pactMor(meta, 'wu', 'wei', now), R.pactMor(meta, 'shu', 'wu', now + 9 * H)], [-8, 8, -8, 0]); assert.ok(!R.allied(map, 'shu', 'wu')); assert.throws(() => call('b', 'pactAsk'), /小時後才能再談/);
  // 對方沒有真人當官：諸侯馬上答應；回絕；三國差不多大就不能結盟
  meta.alc = 0; call('b', 'pactAsk'); assert.equal(call('c', 'pactAns', { ok: 0 }).ok, false); assert.ok(!meta.ask && meta.alc > now); meta.alc = 0; meta.of.wu = []; assert.ok(call('b', 'pactAsk').ok); meta.al = null; meta.alc = 0; const few = { t: Object.fromEntries(Object.entries(map.t).filter(([, o]) => o.f !== 'wei').concat([90, 95].map(i => [R.key(...rest[i]), { o: 'a', f: 'wei', a: 'a' }]))) }; assert.equal(R.pactRoom(few), null);
  // 諸侯作主：兩國都沒真人就自己簽，有一國是真人就派使者，兩國都有真人就不插手
  const ai = (of, n) => { const m = { of, log: [] }; let c = 0, last = null; for (let i = 0; i < 40 && !last; i++) { last = R.pactAI(m, map, now + (i % 5) * 60e3, R.rng(n * 97 + i)); c++; } return [m, last]; }; assert.ok(ai({ wei: ['a'] }, 1)[0].al); const x2 = ai({ shu: ['b'] }, 2); assert.ok(x2[0].ask && x2[0].ask.to === 'shu' && x2[1][0].k === 'pactask' && !x2[0].al); assert.equal(ai({ shu: ['b'], wu: ['c'] }, 3)[1], null);
}
/* ---------- 國策 ---------- */
{
  const fs = require('fs');
  const now = Date.UTC(2026, 11, 29, 4), H = 3600e3, mk = (u, f, x) => { const p = R.newPlayer(u, u, f, R.pickHome(f, { t: {} }, () => .4), now); p.squads[0] = Object.assign(p.squads[0], { g: ['guanyu', null, null], tr: [5000, 0, 0] }); p.gens.guanyu = R.newGen(); p.bld.strat = 3; p.bld.store = 5; return Object.assign(p, x); }, all = { a: mk('a', 'shu', { seen: now, mt: 900 }), b: mk('b', 'shu', { seen: now }) }, meta = { of: { wei: [], shu: ['a'], wu: [] }, log: [], season: { id: 's', n: 1, start: now, end: now + 9e9 } }, chat = { m: [] };
  const call = (u, op, a, t) => { const x = { now: t || now, uid: u, p: all[u], meta, chat, rnd: () => .5 }, r = R.ops[op](x, a || {}); if (x.wlog) R.addLog(meta, x.wlog); R.npUse(meta); return r; }, L = Object.values(R.NPOL).flatMap(b => b.l);
  assert.equal(L.length, 12); assert.equal(new Set(L.map(x => x.k)).size, 12); assert.ok(L.every(x => x.s.length <= 9 && x.d.length <= 22 && x.n.length <= 4 && fs.existsSync(require('path').join(__dirname, '../assets/pol/' + x.id + '.webp'))), '每條國策都有圖');
  // 效果：沒推行都是 0，全部推行之後各個公式都有變
  const f0 = p => [R.prod(p).鐵, R.bldSec('farm', 5, p, now), R.marchSecPerHex(p, 0), R.raidKeep(p), Math.round(R.plotMs(p) / 1000), R.squadUnits(p, 0)[0].dmg, R.squadUnits(p, 0)[0].grd || 0]; R.npUse(null); const z = f0(all.a); R.npUse({ pol: { shu: { a: 4, b: 4, c: 4 }, wei: { a: 0 } } }); const y = f0(all.a); [110, 92, 92, 130, 85].forEach((w, i) => assert.ok(Math.abs(y[i] / z[i] * 100 - w) < 1.2, i + ' ' + y[i] / z[i])); assert.ok(Math.abs(y[5] - z[5] - .04) < 1e-9 && Math.abs(y[6] - z[6] + .03) < 1e-9); assert.equal(R.po(mk('w', 'wei'), 'pr'), 0); assert.ok(R.trialUnits(all.a, ['guanyu'], 1000)[0].dmg === z[5], '試煉、演武場不吃國策'); R.npUse(meta);
  // 捐獻：一天三種各一次；從軍要先打贏三場
  const p = all.a, m0 = p.mr || 0; assert.throws(() => call('a', 'donate', { k: 'war' }), /打贏 3 場/); for (let i = 0; i < 3; i++) R.dqAdd(p, now, 'win'); assert.equal(call('a', 'donate', { k: 'war' }).pt, 10); assert.throws(() => call('a', 'donate', { k: 'war' }), /從軍過了/); assert.equal((p.mr || 0) - m0, 10); assert.throws(() => call('b', 'donate', { k: 'coin' }), /沒有這種/); meta.pol.shu.pt = 40;
  // 推行：要官職、照順序、國力夠；全國頻道和天下大事都有
  assert.throws(() => call('b', 'polSet', { b: 'a' }), /官職/); assert.throws(() => call('a', 'polSet', { b: 'a' }), /還差 30/); meta.pol.shu.pt = 500; assert.equal(call('b', 'polVote', { b: 'c' }).b, 'c'); assert.equal(R.npVotes(meta.pol.shu).c, 1); assert.equal(call('b', 'polVote', { b: 'c' }).b, null); call('b', 'polVote', { b: 'a' }); const e = call('a', 'polSet', { b: 'c' }); assert.deepEqual([e.id, e.pt, meta.pol.shu.c, R.po(p, 'mv')], ['c1', 430, 1, .08]); assert.deepEqual(meta.pol.shu.vt, {}); assert.match(chat.m.at(-1).x, /大將軍 a 推行了「驛道」/); assert.match(R.logText(meta.log.at(-1)), /蜀國推行國策「驛道」/); for (let i = 0; i < 3; i++) { meta.pol.shu.pt = 999; call('a', 'polSet', { b: 'c' }); } assert.throws(() => call('a', 'polSet', { b: 'c' }), /走完了/); assert.throws(() => call('b', 'polVote', { b: 'c' }), /走完了/);
  // 犒賞：一天一次，每個人領一次
  meta.pol.shu.pt = 200; assert.throws(() => call('b', 'polFeast'), /官職/); call('a', 'polFeast'); assert.throws(() => call('a', 'polFeast'), /已經犒賞/); const tk = all.b.tokens; call('b', 'feast'); assert.equal(all.b.tokens, tk + 1); assert.throws(() => call('b', 'feast'), /沒有可以領/); assert.throws(() => call('a', 'feast', {}, now + 24 * H), /沒有可以領/);
  // 價錢跟著人數走：每個人要出的力差不多
  assert.ok([7, 10, 20, 40].every(n => Math.abs(R.npCost({ n }, 3) / n - 35) < 1)); assert.ok(R.npCost({ n: 1 }, 1) === R.npCost({ n: 5 }, 1));
  // 諸侯每個鐘頭捐一點；沒有真人當官的國家自己推行，有真人官員的不插手
  const M = { of: { wei: [], shu: ['a'], wu: [] } }, ais = Object.fromEntries(['wei', 'shu', 'wu'].flatMap(f => [0, 1, 2, 3, 4, 5].map(i => [f + i, { uid: f + i, fac: f, ai: 1, alias: f + i, bld: { palace: 3 } }]))), inf = R.npInfo(Object.assign({}, ais, all), M, now); assert.deepEqual([inf.wei.n, inf.shu.n, inf.shu.of, inf.wei.of], [6, 8, true, false]); const ck = { now, meta: M, chats: { wei: { m: [] }, shu: { m: [] }, wu: { m: [] } } }; R.npTick(ck, inf); assert.equal(M.pol.wei.pt, 0); assert.equal(R.npTick(ck, inf), false, '同一個鐘頭只算一次'); for (let i = 1; i <= 30; i++) { ck.now = now + i * H; R.npTick(ck, inf); } assert.equal(M.pol.shu.pt, 90); assert.equal(M.pol.shu.a + M.pol.shu.b + M.pol.shu.c, 0); assert.ok(M.pol.wei.a === 1 && M.pol.wei.pt === 30, JSON.stringify(M.pol.wei)); assert.equal(ck.chats.wei.m.length, 1); assert.equal(M.pol.wu.b, 1);
  R.npUse(null);
}
/* ---------- 大主堡：想捐多少都可以，滿了就升級，全國都有好處 ---------- */
{
  const now = Date.UTC(2026, 11, 29, 4), H = 3600e3, mk = (u, f) => Object.assign(R.newPlayer(u, u, f, R.pickHome(f, { t: {} }, () => .4), now), { seen: now }), P = { a: mk('a', 'shu'), b: mk('b', 'shu'), w: mk('w', 'wei') }, meta = { log: [] }, kd = {}, chat = { m: [] };
  const call = (u, op, a, t) => { const x = { now: t || now, uid: u, p: P[u], meta, kd, chat, rnd: () => .5 }, r = R.ops[op](x, a || {}); if (x.wlog) R.addLog(meta, x.wlog); R.npUse(meta); return r; }, a = P.a;
  R.npUse(meta); const pr = R.prod(a).糧, pw = R.prod(P.w).糧; for (const r of R.RES) a.res[r] = 1e6; assert.throws(() => call('a', 'keepGive', { r: { 糧: 10 } }), /一次至少捐/); assert.throws(() => call('a', 'keepGive', { r: { 糧: 2e6 } }), /糧不夠/); assert.throws(() => call('a', 'keepGive', { r: { 糧: -5000, 木: 100 } }), /至少/);
  const need = R.kpNeed(R.kpOf(kd, 'shu')); const o1 = call('a', 'keepGive', { r: { 糧: need - 500 } }); assert.equal(o1.lv, 0); assert.equal(a.res.糧, 1e6 - need + 500); assert.ok(o1.mr <= R.KEEP.mr); const o2 = call('a', 'keepGive', { r: { 木: 1000 } }); assert.deepEqual([o2.lv, o2.ups, o2.xp], [1, [1], 500], '多的留到下一級'); assert.equal(meta.kp.shu, 1); assert.equal(R.kpLv('shu'), 1); assert.ok(chat.m.some(x => x.a === '大主堡')); assert.ok(meta.pol.shu.pt === R.kpPt(1));
  assert.ok(R.prod(a).糧 > pr && R.prod(P.w).糧 === pw, '只有自己國家有加成'); assert.ok(R.kpNeed(R.kpOf(kd, 'shu')) > need, '越後面要越多'); assert.equal(R.kpDue(P.b), 1, '沒捐的人也有賀禮'); const t0 = P.b.tokens; call('b', 'keepGift'); assert.ok(P.b.tokens > t0); assert.throws(() => call('b', 'keepGift'), /領過/);
  for (let i = 0; i < 6; i++) { a.res.石 = 5e6; call('a', 'keepGive', { r: { 石: 5e6 } }); } assert.ok(R.kpLv('shu') >= 6); assert.ok(a.dn.m <= R.KEEP.mr, '戰功一天有上限'); assert.deepEqual(R.kpRank(kd.shu).map(x => x[0]), ['a']);
  const inf = R.npInfo(Object.assign({}, P, Object.fromEntries([1, 2, 3].map(i => ['x' + i, { uid: 'x' + i, fac: 'wu', ai: 1, bld: { palace: 5 } }]))), meta, now), ck = { now, meta, kd, chats: { wei: { m: [] }, shu: { m: [] }, wu: { m: [] } } }; assert.equal(R.kpTick(ck, inf), true); assert.equal(R.kpTick(ck, inf), false, '同一個鐘頭不重算'); ck.now += 5 * H; R.kpTick(ck, inf); assert.ok(kd.wu.xp > 0 || kd.wu.lv > 0, '諸侯也會捐');
  for (const f in R.KEEP.at) { const t = R.tile(...R.KEEP.at[f]); assert.ok(!t.city && R.hd(R.KEEP.at[f], R.CAPITALS[f]) <= 13, f + ' 大主堡在國都附近'); } assert.ok(R.KP_NEED.every((x, i, l) => !i || x > l[i - 1])); R.npUse(null);
}
/* ---------- 房子：每一級要的材料，同級的倉庫一定放得下；時間和花費只會越來越多 ---------- */
{
  for (const id in R.BLD) for (let lv = 0; lv < 20; lv++) { const c = R.bldCost(id, lv), top = Math.max(0, ...Object.values(c)), own = Math.max(1, lv); assert.ok(top <= R.CAPS[Math.min(20, own)], `${id} ${lv}→${lv + 1} 要 ${top}，Lv${own} 倉庫只能放 ${R.CAPS[own]}`); if (id === 'store') assert.ok(top <= R.CAPS[lv], `倉庫自己 ${lv}→${lv + 1}`); if (lv) assert.ok(Object.values(R.bldCost(id, lv)).reduce((a, b) => a + b, 0) > Object.values(R.bldCost(id, lv - 1)).reduce((a, b) => a + b, 0)); }
  const p = R.newPlayer('h', 'h', 'wei', [30, 5], Date.now()); p.bld.store = 1; assert.equal(R.storeFor(p, R.bldCost('palace', 1)), 0); assert.ok(R.storeFor(p, R.bldCost('palace', 12)) > 1); p.bld.palace = 14; assert.equal(R.landMax(p), 201, '主城府 14 級可以佔 201 格');
  { // 領地上限要讓人少的時候三國也碰得到：一國 4 個人、主城府 8 級，把首都附近佔滿之後，魏和吳中間剩不到 6 步；10 級就直接接壤
    const C = R.CAPITALS, rad = (f, n) => { const d = []; for (let r = 0; r < R.ROWS; r++) for (let c = 0; c < R.COLS; c++) if (!R.wall(c, r)) d.push(R.way(C[f], [c, r])); d.sort((a, b) => a - b); return d[Math.min(n, d.length) - 1]; }, cap = l => 4 * R.landMax({ bld: { palace: l } }), gap = l => R.way(C.wei, C.wu) - rad('wei', cap(l)) - rad('wu', cap(l));
    assert.ok(gap(8) < 6, '魏吳離太遠：' + gap(8)); assert.ok(gap(10) <= 0, '10 級還碰不到：' + gap(10)); }
}
/* ---------- 新角色全部是零；新手教學一步一步走得完 ---------- */
{
  let now = Date.UTC(2026, 11, 29, 4); const map = { t: {} }, meta = { log: [] }, live = { m: {} }, kd = {}, c = o => Object.assign({ now, speed: 20, season: { speed: 20, siegeAlways: true }, uid: 'n', p, map, live, meta, kd, chat: { m: [] }, others: {}, rnd: R.rng(9), reports: [], notes: [] }, o); let p = null;
  const x = c(); R.ops.register(x, { alias: '新來的', fac: 'wei' }); p = x.p; assert.ok(R.RES.every(r => p.res[r] === 0) && Object.values(p.bld).every(v => v === 0) && !Object.keys(p.gens).length && !p.tokens && !p.coin && !p.land.length && !R.gearN(p), '一開始什麼都沒有'); assert.equal(R.gdAt(p), 0);
  const go = (op, a) => { R.settle(p, now, 20); return R.ops[op](c(), a || {}); }, nx = () => go('guide', { i: R.gdAt(p) }), at = () => R.GD[R.gdAt(p)].id, wait = () => { while (p.queue.length) { now += 30e3; R.settle(p, now, 20); } }, DO = {
    palace: () => { go('build', { id: 'palace' }); wait(); }, farm: () => { go('build', { id: 'farm' }); wait(); }, three: () => { for (const id of ['lumber', 'mine', 'quarry']) { go('build', { id }); wait(); } }, store: () => { go('build', { id: 'store' }); wait(); }, barracks: () => { go('build', { id: 'barracks' }); wait(); }, palace2: () => { go('build', { id: 'palace' }); wait(); },
    pull: () => { const r = go('recruit', { n: 10 }); assert.ok(r.res.some(q => R.GEN[q.id].s === 5), '第一次十連一定有五星'); }, army: () => { const t = R.bestTeam(p, 0); assert.ok(t.g.every(Boolean) && R.costOf(t.g) <= R.costMax(p)); go('setSquad', { i: 0, g: t.g, fm: t.fm }); }, refill: () => go('refill', { i: 0 }), trial: () => { const t = R.bestTeam(p, 0), r = go('trial', { n: 1, g: t.g, fm: t.fm }); assert.ok(r.win, '第一關配推薦的隊伍打得贏'); },
    book: () => go('useItem', { id: 'bookS', g: p.squads[0].g[0], n: 3 }), point: () => go('addPt', { g: p.squads[0].g[0], pt: [5, 0, 5, 0] }), wear: () => go('wearBest', { g: p.squads[0].g[0] }), tac: () => go('equip', { g: p.squads[0].g[0], i: 0, t: 'gushou' }),
    march: () => { const k = [...R.frontier(p, map)].filter(q => !R.tile(...R.unkey(q)).city).sort((a, b) => R.tile(...R.unkey(a)).lv - R.tile(...R.unkey(b)).lv)[0], m = go('march', { i: 0, to: R.unkey(k) }); now = m.t1 + 10; R.settle(p, now, 20); R.ops.resolve(c(), { id: Object.keys(live.m)[0] }); assert.ok(p.land.includes(k), '第一塊地打得下來'); }, daily: () => go('daily'), quest: () => go('claimQuest', { id: R.questState(p).find(q => !q.done && q.cur >= q.q.need).q.id }), keep: () => go('keepGive', { r: { 糧: 1000 } })
  }; let n = 0;
  while (R.gdOn(p) && n++ < 60) { const id = at(), S = R.GD[R.gdAt(p)]; if (S.ok) { assert.throws(nx, /還沒做完/, id + ' 沒做不能過'); assert.ok(DO[id], id); DO[id](); } const g = nx(); assert.throws(() => R.ops.guide(c(), { i: g.i - 1 }), /已經做過|做完了/); }
  assert.equal(R.gdAt(p), R.GD.length); assert.ok(p.tokens >= 10 && p.land.length === 1); assert.throws(nx, /做完了/); assert.equal(new Set(R.GD.map(s => s.id)).size, R.GD.length); const q = R.newPlayer('o', 'o', 'wu', [40, 30], now); assert.equal(R.gdOn(q), false, '沒有紀錄的（諸侯）當作做完');
  // 真的卡住：同一步停了 40 秒以上才能先過
  p.gd = 3; p.gt = now; p.bld.palace = 0; assert.throws(() => R.ops.guide(c(), { i: 3, sk: 1 }), /還沒做完/); now += 41e3; assert.equal(R.ops.guide(c(), { i: 3, sk: 1 }).i, 4);
}
/* ---------- 名號 ---------- */
{
  const now = Date.UTC(2026, 11, 23, 4), p = R.newPlayer('f', '名號人', 'shu', R.pickHome('shu', { t: {} }, () => .4), now), call = (op, a, o) => R.ops[op](Object.assign({ now, uid: 'f', p, rnd: () => .5, notes: [], reports: [] }, o), a || {}); assert.equal(R.FAME_IDS.length, 40); for (const [g] of R.FAME_G) assert.equal(R.FAME_IDS.filter(i => R.FAME[i].g === g).length, g === "cz" ? 4 : 9); for (const id of R.FAME_IDS) { const x = R.FAME[id]; assert.ok(R.TAC[x.tac] && x.n.length <= 5 && x.d.length <= 18 && R.FAME_RW[x.q], id); assert.ok(x.cur(p) >= 0 && x.cur(p) <= 1000 || id === 'rich', id); }
  assert.ok(!R.fameState(p).some(x => x.ready)); assert.throws(() => call('fame', { id: 'first' }), /還沒達成/); p.wins = 1; const tk = p.tokens, r = call('fame', { id: 'first' }); assert.ok(r.on && p.nm === 'first' && p.tokens === tk + 1); assert.throws(() => call('fame', { id: 'first' }), /已經領過/); assert.throws(() => call('fameSet', { id: 'top1' }), /還沒有/); assert.equal(R.rankRow(p).h, 'first'); call('fameSet', { id: '' }); assert.ok(!R.fameOf(p) && !('h' in R.rankRow(p)));
  // 連續領補給、連續沒抽到五星、一次兩金、神器、突破
  p.daily = R.day(now - 864e5); p.ct = { ds: 13 }; call('daily', {}, { map: { t: {} }, meta: { of: { shu: ['f'] } } }); assert.deepEqual([p.ct.log, p.ct.t1], [14, 1]); call('daily', {}, { now: now + 3 * 864e5, map: { t: {} }, meta: {} }); assert.deepEqual([p.ct.ds, p.ct.log], [1, 14]); p.first10 = false; p.tokens = 99; p.pity = 40; for (let i = 0; i < 6; i++) call('recruit', { n: 1 }, { rnd: () => .9 }); assert.equal(p.ct.dry, 46); call('recruit', { n: 10 }, { rnd: () => .001 }); assert.equal(p.ct.gold2, 1);
  R.giveReward(p, { gear: ['s_guanyu'] }); p.gens[Object.keys(p.gens)[0]].up = R.UP_MAX; p.ar = { best: 1 }; p.bz = { tr: { zhulong: 1 } }; const ok = R.fameState(p).filter(x => x.ready).map(x => x.x.id); for (const id of ['god1', 'up5', 'top1', 'top10', 'dragon', 'log14', 't1', 'gold2', 'dry45']) assert.ok(ok.includes(id), id);
  // 計謀被識破，對方得到「明察秋毫」的次數；打贏、守住、輸掉都有算
  { const map = { t: {} }, free = []; for (let r = 5; r < 30; r++) for (let c = 5; c < 40; c++) { const t = R.tile(c, r); if (!t.no && !t.city && !t.poi) free.push([c, r]); } const H = free.find(x => R.nbrs(...x).some(y => free.some(z => z[0] === y[0] && z[1] === y[1]))), L = R.nbrs(...H).find(y => free.some(z => z[0] === y[0] && z[1] === y[1])), far = free[free.length - 1];
    const mk = (u, f, h, tr) => { const x = R.newPlayer(u, u, f, h, now); x.squads[0] = Object.assign(x.squads[0], { g: ['guanyu', null, null], tr: [tr, 0, 0], st: 'home' }); x.gens.guanyu = R.newGen(); return x; }, go = (tA, tD, amb) => { const A = mk('A', 'shu', H, tA), D = mk('D', 'wei', far, tD), k = R.key(...L); A.squads[0].st = 'out'; Object.assign(D.squads[0], { st: 'gar', at: k, arr: now - 1, amb: amb || 0 }); D.land = [k]; map.t = { [R.key(...H)]: { o: 'A', f: 'shu', a: 'A', h: 1 }, [k]: { o: 'D', f: 'wei', a: 'D', gd: 1 } };
      const live = { m: { m1: { id: 'm1', u: 'A', a: 'A', f: 'shu', sq: 0, lead: 'guanyu', from: H, to: L, t0: now - 9, t1: now - 1, t2: now + 9, ph: 'go' } } }, r = R.ops.resolve({ now, speed: 1, season: {}, uid: 'A', p: A, map, live, meta: {}, others: { D }, rnd: () => .5, reports: [], touched: new Set() }, { id: 'm1' }); return [r, A.ct || {}, D.ct || {}]; };
    const [r1, a1, d1] = go(3000, 60), [r2, a2, d2] = go(60, 3000), [r3, , d3] = go(60, 3000, 1); assert.ok(r1.win && !a1.lose && !d1.def); assert.ok(!r2.win && a2.lose === 1 && d2.def === 1 && !d2.amb); assert.ok(!r3.win && d3.amb === 1 && !d3.def); }
  const q = R.newPlayer('g', '對手', 'wei', R.pickHome('wei', { t: {} }, () => .4), now); R.tally(q, 'seen'); assert.equal(R.FAME.seen10.cur(q), 1);
}
/* ---------- 輪換卡池：每兩天一檔，三檔剛好 12 位五星 ---------- */
{
  { const n = Date.UTC(2026, 11, 23, 4); if (R.BN_ON === 2) for (let i = 0; i < 6; i++) assert.deepEqual(R.bannersAt(n + i * 864e5).map(b => b.id), ['b1', 'b2']); } R.BN_ON = 6;
  const D = 864e5, t0 = Date.UTC(2026, 11, 23, 4), s5 = Object.keys(R.GEN).filter(i => R.GEN[i].s === 5), all = [0, 1, 2].flatMap(k => R.bannersAt(t0, k).flatMap(b => b.feat)); assert.equal(new Set(all).size, 12); assert.ok(all.every(i => s5.includes(i)) && s5.length === 15); const end = R.bannerEnd(t0); assert.ok(end > t0 && end - t0 <= 2 * D && (end + 8 * 36e5) % D === 0); assert.deepEqual(R.bannersAt(end - 1), R.bannersAt(t0)); assert.deepEqual(R.bannersAt(end), R.bannersAt(t0, 1)); assert.deepEqual(R.bannersAt(end + 4 * D), R.bannersAt(t0)); assert.ok(R.bannersAt(t0).length === 2 && R.BANNERS.every(b => b.name.length === 4));
  const p = R.newPlayer('b', '抽卡', 'wu', R.pickHome('wu', { t: {} }, () => .4), t0), go = (b, now) => R.ops.recruit({ now, uid: 'b', p, rnd: () => .3 }, { n: 1, b }); p.tokens = 9; go(R.bannersAt(t0)[1].id, t0); assert.throws(() => go(R.bannersAt(t0, 1)[0].id, t0), /剛結束/); assert.equal(p.tokens, 8, '被擋下來不會扣招募令'); go(undefined, t0); p.pity = R.PITY - 1; let i = 0; const f = R.bannersAt(t0)[1]; assert.ok(f.feat.includes(R.ops.recruit({ now: t0, uid: 'b', p, rnd: () => [.4, .7][i++ % 2] }, { n: 1, b: f.id }).res[0].id));
}
/* ---------- 陣前單挑 ---------- */
{
  const mk = (id, i, lv, tr) => R.mkUnit(id, { lv, up: 1, pt: [0, 30, 30, 30], troops: tr || 9000, t: [] }, i), T = (ids, lv) => ids.map((id, i) => mk(id, i, lv || 30)), F = ['fangyuan', 'fangyuan'], du = b => b.log.find(e => e.k === 'duel'), A = T(['zhaoyun', 'zhugeliang', 'liubei']), D = T(['zhangliao', 'simayi', 'caocao']);
  // 不叫陣就跟以前一模一樣；叫陣才有單挑，而且同一個種子結果一樣
  assert.ok(!du(R.battle(A, D, 5, { form: F }))); const o = R.duelOdds(A, D); assert.deepEqual([o.a.id, o.d.id, o.yes], ['zhaoyun', 'zhangliao', true]); let w = 0; for (let s = 1; s <= 300; s++) { const b = R.battle(A, D, s, { form: F, duel: 1 }), e = du(b); assert.deepEqual(e, du(R.battle(A, D, s, { form: F, duel: 1 }))); assert.ok(e.v === 1 || e.v === 2); if (e.v === 1) w++; const side = e.v === 1 ? 1 : 0, hit = e.t.find(x => x[2] === 'd'); assert.ok(hit[0] === side && Math.abs(hit[3] - 1620) < 3); assert.deepEqual(e.t.filter(x => x[2] === 'm').map(x => [x[0], x[3]]), [[side, -15], [1 - side, 10]]); } assert.ok(Math.abs(w / 300 - o.p) < .1, `勝率 ${w / 300} 對 ${o.p}`);
  // 差太多對方不出來（士氣 -6）；受不了激的人一定應戰；頭目不單挑；中了埋伏沒機會
  const no = du(R.battle(T(['lubu', 'diaochan', 'zhangjiao']), T(['liubei', 'huatuo', 'zhugeliang']), 3, { form: F, duel: 1 })); assert.equal(no.v, 0); assert.deepEqual(no.t, [[1, -1, 'm', -6]]); assert.ok(du(R.battle(T(['guanyu', 'liubei', 'zhugeliang'], 45), T(['zhangfei', 'liaohua', 'zhoucang'], 5), 3, { form: F, duel: 1 })).v > 0); assert.ok(!du(R.battle(A, D, 3, { form: F, duel: 1, amb: true }))); const B = T(['lubu']); B[0].pw = 9000; assert.ok(!du(R.battle(A, B, 3, { form: F, duel: 1 }))); assert.equal(R.duelOdds(A, B), null);
  assert.ok(R.duelP(100, 100) === .5 && R.duelP(200, 100) === .92 && R.duelP(50, 100) === .08); assert.ok(R.DUEL_PROUD.every(i => R.GEN[i]));
  // 士氣見底也不會因為單挑直接潰逃
  const low = R.battle(A, D, 9, { form: F, duel: 1, morale: [12, 12] }); assert.ok(du(low).t.filter(x => x[2] === 'm' && x[3] < 0).every(x => x[3] >= -2)); const sim = R.simulate(A, D, { form: F, duel: 1 }, 60, 4); assert.ok(sim.win + sim.draw + sim.lose > .999);
}
/* ---------- 拍賣會 ---------- */
{
  const H = 36e5, now = Date.UTC(2026, 11, 23, 4), day = i => R.day(now + i * 864e5), wd = d => new Date(d + 'T12:00:00Z').getUTCDay();
  // 一晚四場：物資、兵器、兵法、武將，20:00 起每半小時一場；週三週六武將是五星、週五週日是傳說兵器、週一週四是 S 級兵法
  for (let i = 0; i < 14; i++) { const d = R.auLots(day(i)), [, b, t, c] = d.l, w = wd(d.day); assert.deepEqual(d.l.map(x => x.k), ['item', 'gear', 'tac', 'gen']); assert.equal(c.q, [3, 6].includes(w) ? 5 : 4); assert.equal(b.q, [0, 5].includes(w) ? 5 : 4); assert.equal(R.TAC[t.r.tac].q, [1, 4].includes(w) ? 'S' : 'A'); assert.deepEqual(d.l.map(x => R.hm(x.s)), ['20:00', '20:30', '21:00', '21:30']); assert.ok(d.l.every(x => x.e - x.s === 30 * 60e3)); assert.equal(R.day(d.t0), d.day); assert.ok(d.l.every(x => x.p > 100 && x.p < x.v * .3)); assert.deepEqual(R.auLots(day(i)), d); }
  const mk = (u, coin) => { const p = R.newPlayer(u, u, 'shu', R.pickHome('shu', { t: {} }, () => .4), now); p.coin = coin; for (let i = 1; i <= 4; i++) p.trial.s[i] = 1; return p; };
  const P1 = mk('u1', 50000), P2 = mk('u2', 50000), all = { u1: P1, u2: P2 }; let au = R.auRoll(null, now); const T = au.t0, call = (u, op, a, t, rnd) => { const ctx = { now: t, uid: u, p: all[u], others: Object.fromEntries(R.auUsers(au, op, a, u, t).map(x => [x, all[x]])), au, dseed: 5, season: { start: now }, rnd: rnd || (() => .99), notes: [], wlog: null }; const out = R.ops[op](ctx, a || {}); return { out, ctx }; };
  assert.throws(() => call('u1', 'bid', { i: 0, v: 9999 }, T - 1), /20:00 才開始/); assert.throws(() => call('u1', 'bid', { i: 3, v: 9999 }, T + 1), /21:30 才開始/); const low = mk('u3', 9999); low.trial.s = {}; all.u3 = low; assert.throws(() => call('u3', 'bid', { i: 0, v: 9999 }, T + 1), /第 4 關/); assert.equal(R.auNow(au, T + 1), 0); assert.equal(R.auNow(au, T + 95 * 60e3), 3); assert.equal(R.auNow(au, T - 1), -1);
  const L = au.l[0], L2 = au.l[3], T2 = L2.s; assert.throws(() => call('u1', 'bid', { i: 0, v: L.p - 1 }, T + 1), /至少要/);
  // 出價先扣錢；被超過整筆退回
  call('u1', 'bid', { i: 0, v: L.p }, T + 1); assert.equal(P1.coin, 50000 - L.p); assert.throws(() => call('u1', 'bid', { i: 0, v: 9000 }, T + 2), /就是你領先/);
  const m2 = R.auMin(L); assert.ok(m2 > L.p); const o2 = call('u2', 'bid', { i: 0, v: m2 }, T + 3); assert.equal(P1.coin, 50000); assert.equal(P2.coin, 50000 - m2); assert.deepEqual(o2.ctx.touched, ['u1']); assert.equal(o2.ctx.notes[0].uid, 'u1');
  // 最後 20 秒出價會延長，最多延長 3 分鐘
  const e0 = L.e; call('u2', 'auEnd', {}, T + 6); assert.equal(L.x, undefined); const P3 = mk('u4', 1e6); all.u4 = P3; call('u4', 'bid', { i: 0, v: R.auMin(L) }, e0 - 5000); assert.equal(L.e, e0 + 15000); L.e = e0 + 179e3; call('u2', 'bid', { i: 0, v: R.auMin(L) }, e0 + 175e3); assert.equal(L.e, e0 + 180e3); assert.throws(() => call('u4', 'bid', { i: 0, v: 99999 }, L.e), /已經落槌/);
  // 落槌：東西交出去、寫進天下大事；再叫一次不會重複給。標到一件，今晚就不能再標別的
  const xt0 = P2.xt || 0, bp0 = P2.bp || 0, r1 = call('u1', 'auEnd', {}, L.e); assert.deepEqual(r1.out.got.map(x => [x.i, x.u]), [[0, 'u2']]); assert.ok((P2.xt || 0) - xt0 === (L.r.xt || 0) && (P2.bp || 0) - bp0 === (L.r.bp || 0)); assert.equal(P2.ct.auc, 1); assert.match(R.logText(r1.ctx.wlog[0]), /銅幣標下【/); assert.deepEqual(call('u1', 'auEnd', {}, L.e + 5).out.got, []); assert.throws(() => call('u2', 'bid', { i: 3, v: 9000 }, T2 + 2), /只能標一件/);
  // 諸侯跟價：我的錢馬上退回來；出到他心裡的最高價以上，他就認輸
  const ai = R.auAI(au, 3, 5, { start: now }), top = Math.max(...ai.map(x => x.max)); assert.equal(new Set(ai.map(x => x.u)).size, 2); const c1 = call('u1', 'bid', { i: 3, v: L2.p }, T2 + 4, () => .1); assert.ok(c1.out.ai && c1.out.ai.v > L2.p && R.isAI(L2.b.u) && c1.out.ai.x); assert.equal(P1.coin, 50000);
  const big = Math.max(R.auMin(L2), top); const c2 = call('u1', 'bid', { i: 3, v: big }, T2 + 5, () => .1); assert.ok(!c2.out.ai && c2.out.quit && c2.out.quit.x); assert.equal(L2.b.u, 'u1'); assert.equal(P1.coin, 50000 - big);
  // 搶輸的諸侯會記仇
  { const z = R.auRival(L2); assert.ok(z && R.isAI(z.u)); all[z.u] = R.newPlayer(z.u, z.a, z.f, R.pickHome(z.f, { t: {} }, () => .4), now); }
  // 換日的時候還沒結帳就先不換；結完才換新的一批
  assert.equal(R.auRoll(au, now + 864e5), au); const had = P1.gens[L2.r.gen] ? P1.gens[L2.r.gen].n : 0; call('u2', 'auEnd', {}, L2.e + 1); assert.equal(P1.gens[L2.r.gen].n, had + 1); assert.ok(R.grudge(all[R.auRival(L2).u], 'u1', L2.e + 2)); assert.ok(au.done); assert.equal(R.auRoll(au, now), au); assert.notEqual(R.auRoll(au, now + 864e5).day, au.day);
  // 兵器：兵器庫滿了也拿得到，等級和詞條跟拍的時候一樣；兵法：學會那個戰法
  const Q = mk('u5', 0); Q.gear = {}; for (let i = 0; i < R.GEAR_MAX; i++) Q.gear['z' + i] = { b: 'c0', l: 0 }; const g = R.auLots(day(1)).l[1]; R.auGive(Q, g); const it = Object.values(Q.gear).find(x => x.b === g.r.gear[0]); assert.ok(it && it.l === 5 && it.x.length === 1 && it.x[0][0] === g.af[0][0]); const tl = R.auLots(day(1)).l[2]; delete Q.tac[tl.r.tac]; R.auGive(Q, tl); assert.equal(Q.tac[tl.r.tac], 1);
  // 諸侯自己喊價：輪到的那一場才喊，一直喊到心裡的最高價為止，不會超過
  { const d = R.auRoll(null, now), rnd = R.rng(9); for (let q = 0; q < 4; q++) { for (let k = 0; k < 300; k++) R.auWarm({ au: d, now: T + q * 30 * 60e3 + k * 100, dseed: 5, season: { start: now }, rnd }); assert.ok(d.l.every((x, i) => !!x.b === i <= q), '還沒輪到的不喊'); } d.l.forEach((x, i) => { const m = R.auAI(d, i, 5, { start: now }).map(y => y.max); assert.ok(x.b && x.b.v <= Math.max(...m) && x.b.v > x.p && x.h.length <= R.AU.log); }); }
}
/* ---------- 今日大勢：十二天輪一遍、不會連兩天一樣，每一條都真的有用 ---------- */
{
  const DAY = 864e5, t0 = Date.UTC(2026, 11, 23, 4), IDS = Object.keys(R.TREND), at = i => trendOf(R.day(t0 + i * DAY)); assert.equal(IDS.length, 12); for (let i = 1; i < 1500; i++) assert.notEqual(at(i), at(i - 1));
  { let i = 0; while (Math.floor(Date.parse(R.day(t0 + i * DAY) + 'T12:00:00Z') / DAY) % 12) i++; assert.equal(new Set(Array.from({ length: 12 }, (_, k) => at(i + k))).size, 12); }
  // 前後端各自算要一樣：重新載入一份、從不同的日子開始問，答案都相同
  { delete require.cache[require.resolve('../js/trend.js')]; const R2 = { rng: R.rng, seedOf: R.seedOf, day: R.day }; require('../js/trend.js')(R2); for (const i of [400, 3, 90, 12, 11, 24, 0]) assert.equal(R2.trendOf(R.day(t0 + i * DAY)), at(i)); }
  const p = R.newPlayer('t', '大勢人', 'shu', R.pickHome('shu', { t: {} }, () => .4), t0), on = k => { R.trendOf = () => k; }, both = (k, f) => { on('none'); const a = f(); on(k); return [a, f()]; };
  { const [a, b] = both('build', () => R.bldSec('farm', 5, p, t0)); assert.equal(b, Math.round(a * .7)); assert.equal(R.bldSec('farm', 5, p), a); }
  { p.squads[0].tr = [0, 0, 0]; const [a, b] = both('levy', () => R.refillCost(p, 0, t0).糧); assert.ok(Math.abs(b - a * .6) <= 1); }
  { const to = R.nbrs(...p.home).map(x => x)[0], [a, b] = both('rush', () => R.marchPlan(p, 0, to, t0).sec); assert.ok(Math.abs(a / b - 1.4) < .01); }
  { const it = R.SHOP[0], [a, b] = both('fair', () => R.price(it, t0)); assert.equal(a, it.price); assert.equal(b, Math.ceil(it.price * .7 / 10) * 10); p.coin = 1e5; const c0 = p.coin; R.ops.buy({ now: t0, p }, { id: it.id, n: 2 }); assert.equal(c0 - p.coin, b * 2); }
  // 出征打贏：經驗、銅幣、戰法點、戰功照倍率給；其他不受影響
  { const free = []; for (let r = 5; r < 30; r++) for (let c = 5; c < 40; c++) { const t = R.tile(c, r); if (!t.no && !t.city && !t.poi && t.lv === 3) free.push([c, r]); }
    const go = k => { on(k); const q = R.newPlayer('t', '大勢人', 'shu', free[0], t0); q.squads[0] = Object.assign(q.squads[0], { g: ['guanyu', null, null], tr: [9000, 0, 0], st: 'out', m: 'm1' }); q.gens.guanyu = Object.assign(R.newGen(), { exp: 40 * 900 }); q.coin = q.tp = q.mr = 0; const e0 = q.gens.guanyu.exp, map = { t: { [R.key(...free[0])]: { o: 't', f: 'shu', a: '大勢人', h: 1 } } }, live = { m: { m1: { id: 'm1', u: 't', a: '大勢人', f: 'shu', sq: 0, lead: 'guanyu', from: free[0], to: free[1], t0: t0 - 9, t1: t0 - 1, t2: t0 + 9, ph: 'go' } } }, ctx = { now: t0, speed: 1, season: { start: t0 }, uid: 't', p: q, map, live, meta: {}, others: {}, rnd: R.rng(5), reports: [], notes: [] }; R.ops.resolve(ctx, { id: 'm1' }); assert.ok(ctx.reports[0].r.win); return { exp: q.gens.guanyu.exp - e0, coin: q.coin, tp: q.tp, mr: q.mr }; }, z = go('none');
    for (const [k, f, m] of [['drill', 'exp', 1.5], ['bounty', 'coin', 2], ['study', 'tp', 2], ['merit', 'mr', 1.5]]) { const x = go(k); for (const y in z) assert.ok(Math.abs(x[y] - z[y] * (y === f ? m : 1)) <= 1, `${k} ${y} ${z[y]}→${x[y]}`); } }
  // 尋寶：掉兵器的次數變多；尚武：原本不敢應戰的也會應戰，贏了士氣 +20
  { const n = l => { const rnd = R.rng(3); let c = 0; for (let i = 0; i < 4000; i++) if (R.gearDrop({ lv: 5, terr: '平原', lucky: l }, rnd)) c++; return c; }, a = n(1), b = n(1.6); assert.ok(b / a > 1.45 && b / a < 1.75, b / a); }
  { on('duel'); assert.equal(R.duelOpt(1, t0), 2); assert.equal(R.duelOpt(0, t0), 0); on('none'); assert.equal(R.duelOpt(1, t0), 1); const T = l => l.map((id, i) => R.mkUnit(id, { lv: 30, up: 1, pt: [0, 30, 30, 30], troops: 9000, t: [] }, i)), A = T(['lubu', 'diaochan', 'zhangjiao']), B = T(['liubei', 'huatuo', 'zhugeliang']), f = { form: ['fangyuan', 'fangyuan'] }; let w = 0; for (let s = 1; s < 60; s++) { const e = R.battle(A, B, s, Object.assign({ duel: 2 }, f)).log.find(x => x.k === 'duel'); assert.ok(e.v > 0, '尚武日一定應戰'); if (e.v === 1) { w++; assert.ok(e.t.some(x => x[0] === 0 && x[2] === 'm' && x[3] === 20)); } } assert.ok(w > 40); assert.ok(R.duelOdds(A, B, true).yes && !R.duelOdds(A, B).yes); }
  // 破城、異聞
  { const t = R.CITIES.map(c => R.tile(c.c, c.r)).find(x => x.city.lv === 1), k = R.key(t.c, t.r), hit = m => { on(m); const ctx = { now: t0, live: { m: {} }, map: { t: {} }, meta: {}, others: {}, rnd: () => .5, season: {} }; return R.cityStrike(ctx, { p, k, t, rn: 1, left: 9000 }).hit; }, a = hit('none'), b = hit('siege'); assert.equal(b, Math.round(a * 1.3)); }
  { const run = k => { on(k); const q = R.newPlayer('t', '大勢人', 'shu', p.home, t0); q.meet = { clue: 0, tot: 0 }; q.bld.palace = 8; const e = R.meets(q, t0)[0]; R.ops.meet({ now: t0, p: q, rnd: () => .001 }, { i: e.id, o: 0, g: Object.keys(q.gens)[0] }); return [q.meet.clue, q.meet.n[e.id]]; }, a = run('none'), b = run('omen'); if (a[1] > 1) assert.equal(b[0], a[0] + 1); }
  on('none');
}
/* ---------- 本季紀錄、全服大獎、季末回顧 ---------- */
{
  const now = Date.UTC(2026, 11, 23, 4), mk = (u, a, f, home) => { const p = R.newPlayer(u, a, f, home, now); for (const g of ['lubu', 'guanyu', 'zhaoyun']) { p.gens[g] = R.newGen(); p.gens[g].exp = R.expFor(30); } return p; };
  const A = mk('u1', '甲', 'wei', [10, 10]), B = mk('u2', '乙', 'shu', [40, 40]), ai = mk('ai1', '諸侯', 'wu', [60, 20]); ai.ai = { id: 'x' };
  const b = { win: true, draw: false, a: [{ id: 'lubu', start: 3000, end: 2500 }, { id: 'guanyu', start: 3000, end: 3000 }], d: [{ id: 'zhaoyun', start: 5000, end: 0 }, { id: 'npc1', start: 5000, end: 100 }], stat: [[{ d: 8000 }, { d: 1900 }], [{ d: 500 }, { d: 0 }]] };
  R.ssBattle(A, b, 0, { win: true, n: '乙', foe: B, sl: 1200 }); R.ssBattle(B, b, 1, { win: false, n: '甲', foe: A }); R.ssBattle(ai, b, 1, { win: false, n: '甲', foe: A });
  assert.deepEqual([A.ss.w, A.ss.kt, A.ss.lt, A.ss.sl, A.ss.mx.v, A.ss.mx.g, A.ss.fw.r], [1, 9900, 500, 1200, 8000, 'lubu', 60]); assert.deepEqual([B.ss.dl, B.ss.kt, B.ss.mx.g, B.ss.nm.u1[0]], [1, 500, 'zhaoyun', 1]); assert.ok(!B.ss.mg.npc1 && !ai.ss, '小兵和諸侯不記');
  R.tally(A, 'city'); R.tally(A, 'city'); assert.equal(A.ss.c.city, 2); assert.equal(A.ct.city, 2); for (let i = 0; i < 30; i++) R.ssBattle(A, b, 0, { win: false, n: 'x', foe: { uid: 'z' + i, alias: 'n' + i, fac: 'wu' } }); assert.ok(Object.keys(A.ss.nm).length <= 10); assert.ok(JSON.stringify(A.ss).length < 900);
  const row = R.rankRow(A); assert.equal(row.z.x, 8000); assert.ok(!R.rankRow(ai).z); assert.ok(!Object.values(row.z).includes(0) && !JSON.stringify(row).includes('null'));
  A.land = ['1,1', '1,2']; const map = { t: {} }, meta = { season: R.newSeason(null, now - 9e8) }, T0 = A.tokens, all = { u1: A, u2: B, ai1: ai }; const sum = R.settleSeason(all, map, meta, now, R.rng(3)), n = A.seasonNote;
  assert.equal(sum.aw.length, 7); assert.ok(sum.aw.every(x => R.AWARDS[x.k].t(x.v, x.x).length > 1 && !/undefined|NaN/.test(R.AWARDS[x.k].t(x.v, x.x)))); assert.deepEqual(n.my.slice().sort(), sum.aw.filter(x => x.u === 'u1').map(x => x.k).sort());
  assert.equal(n.ss.mg.g, 'lubu'); assert.equal(n.ss.mg.v, 8000 * 31); assert.equal(n.ss.nm.n, 1); assert.equal(n.ss.c.city, 2); assert.equal(A.ss, null, '新賽季歸零'); assert.ok(A.md.length >= n.my.length + 1 && A.md.every(x => x.n === 1)); assert.ok(A.tokens >= T0 + 50 + n.my.length * 10); assert.ok(n.top[0].g); assert.equal(R.ssNote({ gens: {} }), null);
  assert.ok(JSON.stringify(n).length < 2600, '結算資料 ' + JSON.stringify(n).length); JSON.stringify(n, (k, v) => { assert.ok(v !== undefined && !Number.isNaN(v), k); return v; });
  const again = R.settleSeason(all, map, meta, now + 1, R.rng(4)); assert.equal(again.aw.length, 0, '沒打過仗就沒有獎'); assert.equal(A.seasonNote.ss, null);
}
/* ---------- 社交：貼圖、頻道、戰後傳貼圖、頭像框 ---------- */
{
  const now = Date.UTC(2026, 11, 23, 12), p = R.newPlayer('u1', '甲', 'wei', [10, 10], now), meta = { of: { wei: ['u1'] } }, C = (t, x) => Object.assign({ now: t, p, meta, chat: { m: [] }, reports: [], rnd: () => 0 }, x);
  assert.equal(R.STK_IDS.length, 24); assert.ok(R.STK_IDS.every(id => R.GEN[id] && R.STK[id].n)); delete p.gens.lubu; assert.ok(R.stkOk(p, 'zhangfei') && !R.stkOk(p, 'lubu') && !R.stkOk(p, 'nope'));
  const c = C(now); R.ops.say(c, { s: 'zhangfei' }); assert.deepEqual([c.chat.m[0].s, c.chat.m[0].x, c.chat.m[0].r], ['zhangfei', undefined, 1]); assert.throws(() => R.ops.say(C(now + 1000), { text: '快' }), /太快/); assert.throws(() => R.ops.say(C(now + 9000), { s: 'lubu' }), /招募到呂布/); assert.throws(() => R.ops.say(C(now + 9000), { text: '  ' }), /請輸入/);
  const w = C(now + 20000); R.ops.say(w, { text: '三國的都給我聽好', w: 1 }); assert.equal(w.chat.m[0].f, 'wei'); assert.throws(() => R.ops.say(C(now + 24000), { text: '再', w: 1 }), /隔 8 秒/); R.ops.say(C(now + 24000), { text: '國家頻道不受影響' });
  { const f = C(now + 90000); f.chat.m = Array.from({ length: 60 }, (_, i) => ({ t: i })); R.ops.say(f, { text: '滿' }); assert.equal(f.chat.m.length, 60); }
  // 傳貼圖：對手、一份只能一次、諸侯會回、太久不行
  const rep = { kind: 'attack', t: now, win: true, name: '洛陽', foe: { u: 'u2', a: '乙', f: 'shu' } }, q = C(now + 5000, { rep }); R.ops.poke(q, { s: 'zhangfei' }); assert.deepEqual([q.reports[0].uid, q.reports[0].r.kind, q.reports[0].r.w, q.reports[0].r.by.u, q.repSet.pk, q.notes[0].uid], ['u2', 'poke', 1, 'u1', 'zhangfei', 'u2']);
  assert.throws(() => R.ops.poke(C(now, { rep: Object.assign({}, rep, { pk: 'liubei' }) }), { s: 'zhangfei' }), /傳過了/); assert.throws(() => R.ops.poke(C(now + 72 * 3600e3, { rep }), { s: 'zhangfei' }), /太久/); assert.throws(() => R.ops.poke(C(now, { rep: null }), { s: 'zhangfei' }), /找不到/); assert.throws(() => R.ops.poke(C(now, { rep: { kind: 'miss', t: now } }), { s: 'zhangfei' }), /沒有對手/);
  const got = Object.assign({}, q.reports[0].r); assert.ok(R.canPoke(got, now + 6000)); const bk = C(now + 6000, { rep: got }); bk.p = R.newPlayer('u2', '乙', 'shu', [40, 40], now); R.ops.poke(bk, { s: 'liubei' }); assert.equal(bk.reports[0].r.re, 1); assert.ok(!R.canPoke(bk.reports[0].r, now + 7000), '回敬完就結束，不會一直來回');
  const ai = C(now + 7000, { rep: Object.assign({}, rep, { foe: { u: 'ai_menghuo', a: '孟獲', f: 'shu' } }) }); R.ops.poke(ai, { s: 'zhangfei' }); assert.deepEqual([ai.reports[0].uid, ai.reports[0].r.by.a], ['u1', '孟獲']); assert.ok(R.STK[ai.reports[0].r.s] && !ai.notes);
  p.pk = { d: R.day(now), n: R.POKE.day }; assert.throws(() => R.ops.poke(C(now, { rep }), { s: 'zhangfei' }), /今天已經傳了/);
  // 頭像框：沒達成不能用；達成了就永遠是你的；賽季第一名解鎖金龍
  assert.equal(R.FRAME_IDS.length, 16); assert.throws(() => R.ops.frame(C(now), { id: 'dragon' }), /還沒達成/); p.coin = 30000; assert.ok(R.ops.frame(C(now), { id: 'treasure' }).first); p.coin = 0; assert.equal(R.frameOf(p), 'treasure'); assert.ok(!R.ops.frame(C(now), { id: 'treasure' }).first); assert.equal(R.rankRow(p).v, 'treasure'); assert.equal(R.cardOf(p, meta).v, 'treasure');
  p.md = [{ n: 1, k: 'r1' }]; assert.ok(R.frameState(p).find(x => x.x.id === 'dragon').ready && R.frameState(p).find(x => x.x.id === 'phoenix').ready); R.ops.frame(C(now), { id: '' }); assert.equal(R.frameOf(p), ''); assert.ok(!('v' in R.cardOf(p, meta)));
  p.gens.guanyu = Object.assign(R.newGen(), { up: 3 }); p.avatar = 'guanyu'; assert.equal(R.avatarOf(p), 'guanyu:x'); assert.ok(!JSON.stringify(R.cardOf(p, meta)).includes('null'));
}
/* ---------- 勝負比全國總分：洛陽 40 塊地、郡城 15、縣城 10；一座城不會決定輸贏 ---------- */
{
  const now = Date.parse('2027-02-04T17:00:00+08:00'), C = lv => R.CITIES.filter(c => c.lv === lv).map(c => R.key(c.c, c.r)), LY = C(3)[0], land = []; for (let r = 0; r < 70 && land.length < 200; r++) for (let c = 0; c < 70 && land.length < 200; c++) { const t = R.tile(c, r); if (t && !t.city) land.push(R.key(c, r)); }
  assert.deepEqual([1, 2, 3].map(l => R.tilePts(R.tile(...R.unkey(C(l)[0])))), [100, 150, 400]); assert.equal(R.tilePts(R.tile(...R.unkey(land[0]))), 10); assert.deepEqual([1, 2, 3].map(l => R.tileMe(R.tile(...R.unkey(C(l)[0])))), [50, 75, 200], '城是一起打的，個人只算一半');
  const go = give => { const P = {}, map = { t: {} }; for (const f of ['wei', 'shu', 'wu']) { const p = R.newPlayer('u_' + f, f, f, [0, 0], now); p.land = give[f].slice(); P[p.uid] = p; map.t['h' + f] = null; delete map.t['h' + f]; p.land.forEach(k => { map.t[k] = { o: p.uid, f, a: f }; }); } return { P, map, meta: { season: R.newSeason(null, now - 9e8) } }; };
  // 魏國只有洛陽（400 分），蜀國 41 塊地（410 分）：蜀國贏
  let g = go({ wei: [LY], shu: land.slice(0, 41), wu: [C(1)[0], C(2)[0]] }); assert.deepEqual(R.natScore(g.map), { wei: 400, shu: 410, wu: 250 }); let q = R.settleSeason(g.P, g.map, g.meta, now, R.rng(1)); assert.deepEqual([q.winner, q.luo, q.nat], ['shu', 'wei', { wei: 400, shu: 410, wu: 250 }]); assert.equal(g.P.u_shu.seasonNote.won, true); assert.equal(g.P.u_wei.seasonNote.won, false);
  // 同分：洛陽在誰手上算誰贏；主城不算分
  g = go({ wei: [LY], shu: land.slice(0, 40), wu: [] }); g.map.t[land[99]] = { o: 'u_shu', f: 'shu', a: 'shu', h: 1 }; assert.deepEqual(R.natScore(g.map), { wei: 400, shu: 400, wu: 0 }); assert.equal(R.settleSeason(g.P, g.map, g.meta, now, R.rng(1)).winner, 'wei');
}
console.log('規則測試通過；圖示重複的字：', Object.entries(ic).filter(x => x[1].length > 1).map(x => x[0] + '(' + x[1].join('、') + ')').join(' ') || '沒有');
