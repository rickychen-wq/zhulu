/* 六星武將、六七星兵器、星晶。node test/six.test.js */
const assert = require('assert/strict'), R = require('../js/rules.js'), now = Date.parse('2027-01-05T12:00:00+08:00');
const T = (n, f) => { f(); console.log('✓ ' + n); }, bad = (f, re) => assert.throws(f, e => re.test(e.message));
const mk = (seed, uid = 'u') => { const ctx = { now, speed: 1, season: {}, uid, p: null, map: { t: {} }, live: { m: {} }, meta: {}, others: {}, rnd: R.rng(seed || 3), reports: [], notes: [] }; R.ops.register(ctx, { alias: '測試' + uid, fac: 'shu' }); return ctx; };
const run = (ctx, op, a) => R.ops[op](ctx, a);
R.S6_ON = 1;      // 這裡測的是開放之後的規則
T('新武將六位：資料、戰法、傳承、神器、神技都齊', () => {
  assert.equal(Object.keys(R.GEN).length, 56);
  for (const id in R.GEN) { assert.ok(R.TAC['g_' + id] && R.INHERIT[id] && R.GEN[id].cost && R.GEN[id].pol, id); if (R.GEN[id].s > 3) assert.ok(R.GEAR['s_' + id] && R.TAC['w6_' + id], id); if (R.GEN[id].s === 5) assert.ok(R.TAC['tm_' + id], id); }
  for (const k in R.TAC) for (const lv of [1, 8, 16]) assert.doesNotMatch(R.tacText(k, lv), /undefined|NaN/, k);
});
T('升六星：條件、材料、等級歸零', () => {
  const ctx = mk(), p = ctx.p; p.gens.guanyu = R.newGen(); const g = p.gens.guanyu; bad(() => run(ctx, 'ascend', { g: 'guanyu' }), /突破滿 5 階/); p.gens.zhaoyun = R.newGen(); p.gens.zhaoyun.up = 5; bad(() => run(ctx, 'ascend', { g: 'zhaoyun' }), /只有五星/);
  Object.assign(g, { up: 5, n: 1 + 9 + 10, exp: R.expFor(50), pt: [60, 0, 40, 0], t: ['shuiyan', null], il: 7 }); bad(() => run(ctx, 'ascend', { g: 'guanyu' }), /還差 2 個/);
  p.bag = { msoul: 3, xj3: 2, xj4: 2 }; p.coin = 30000; bad(() => run(ctx, 'ascend', { g: 'guanyu' }), /四等星晶不足/); assert.equal(p.coin, 30000); p.bag.xj4 = 4;
  const r = run(ctx, 'ascend', { g: 'guanyu' }); assert.equal(r.up, 6); assert.equal(r.lv, 50); assert.deepEqual([R.genLv(g.exp), g.pt, g.t, g.il, p.coin, R.soulsOf(g)], [1, [0, 0, 0, 0], [null, null], 7, 0, 0]); assert.deepEqual(p.bag, { msoul: 1, xj4: 1 }); bad(() => run(ctx, 'ascend', { g: 'guanyu' }), /已經是六星/);
  assert.equal(R.starOf('guanyu', 6), 6); assert.equal(R.avatarOf(Object.assign({}, p, { avatar: 'guanyu' })), 'guanyu:6');
  // 六星的突破用星晶，不用將魂；到頂就不能再升
  bad(() => run(ctx, 'awaken', { g: 'guanyu' }), /不足/); p.coin = 1e6; for (let i = 1; i < 8; i++) p.bag['xj' + i] = 30; for (let i = 7; i <= 11; i++) assert.equal(run(ctx, 'awaken', { g: 'guanyu' }).up, i); bad(() => run(ctx, 'awaken', { g: 'guanyu' }), /到頂/); assert.equal(R.soulsOf(g), 0); g.n++; assert.equal(R.soulsOf(g), 1);
});
T('武將六星沒開的時候：不能升、不能突破，後台上限是五；已經六星的留著', () => { R.S6_ON = 0; const ctx = mk(), p = ctx.p; p.gens.guanyu = Object.assign(R.newGen(), { up: 5, n: 40 }); p.bag = { xj3: 9, xj4: 9, xj5: 9 }; p.coin = 9e5; bad(() => run(ctx, 'ascend', { g: 'guanyu' }), /還沒開放/); assert.equal(R.upTop('guanyu'), 5); p.gens.guanyu.up = 6; bad(() => run(ctx, 'awaken', { g: 'guanyu' }), /還沒開放/); assert.equal(p.gens.guanyu.up, 6); assert.equal(p.coin, 9e5); R.S6_ON = 1; });
T('出征中不能升六星', () => { const ctx = mk(), p = ctx.p; p.gens.guanyu = R.newGen(); Object.assign(p.gens.guanyu, { up: 5, n: 30 }); p.bag = { xj3: 9, xj4: 9 }; p.coin = 1e6; Object.assign(p.squads[0], { g: ['guanyu', null, null], st: 'out' }); bad(() => run(ctx, 'ascend', { g: 'guanyu' }), /出征中/); });
T('六星比五星強很多，剛升上去會先變弱', () => {
  const s = (id, o) => { const u = R.mkUnit(id, Object.assign({ troops: 1 }, o), 0); return u.atk + u.int + u.def; };
  for (const id in R.GEN) if (R.GEN[id].s === 5) { const a = s(id, { lv: 50, up: 5 }); assert.ok(s(id, { lv: 1, up: 6 }) < a * .8, id); assert.ok(s(id, { lv: 50, up: 6 }) > a * 1.28, id); assert.ok(s(id, { lv: 50, up: 11 }) < a * 1.55, id); const u = R.mkUnit(id, { lv: 1, up: 6, troops: 1 }, 0); assert.equal(u.aw, 6); assert.ok(u.tac.some(t => t.id === 'tm_' + id)); assert.ok(!R.mkUnit(id, { lv: 1, up: 5, troops: 1 }, 0).tac.some(t => /^tm_/.test(t.id))); }
});
T('星晶不能合成，也買不到', () => { assert.equal(R.ops.xjMix, undefined); const bad = JSON.stringify([R.SHOP, R.MSHOP]); assert.ok(!/xj\d|msoul|orb/.test(bad)); });
T('兵器衝六星、七星：條件、吃一把、失敗累加、神技', () => {
  const ctx = mk(), p = ctx.p; p.gear = {}; p.gn = 0; Object.assign(p, { coin: 1e7, bp: 5000, xt: 9000 }); p.res.鐵 = 1e9; p.bld.palace = 14; p.gens.guanyu = R.newGen(); const id = R.addGear(p, 's_guanyu'), it = p.gear[id]; bad(() => run(ctx, 'gearGod', { id }), /先升到五星/); it.s = 5; bad(() => run(ctx, 'gearGod', { id }), /\+15/); bad(() => run(ctx, 'forge', { b: 's_guanyu' }), /已經有/); it.l = 15; bad(() => run(ctx, 'gearGod', { id }), /來融/);
  let n = 0, last = 0; while (it.s === 5) { run(ctx, 'forge', { b: 's_guanyu' }); const r = R.godRate(it); assert.ok(r > last); last = r; const c = p.bp, x = run(ctx, 'gearGod', { id }); n++; assert.equal(p.bp, c - 20); assert.equal(Object.values(p.gear).filter(y => y.b === 's_guanyu').length, 1); assert.equal(x.ok, it.s === 6); } assert.ok(n <= 9); assert.equal(it.sf, undefined);
  p.gens.guanyu.eq = [id, null, null, null]; const E = R.gearOf(p, 'guanyu'); assert.deepEqual(E.tac.filter(t => t[0][0] === 'w'), [['w6_guanyu', 8]]);
  run(ctx, 'forge', { b: 's_guanyu' }); bad(() => run(ctx, 'gearGod', { id }), /戰魂水晶球、四等星晶不足/); p.bag = { orb: 99 }; bad(() => run(ctx, 'gearGod', { id }), /四等星晶不足/); assert.equal(p.bag.orb, 99); p.bag.xj4 = 99; let k = 0; while (it.s === 6) { if (!R.godFood(p, id).length) run(ctx, 'forge', { b: 's_guanyu' }); run(ctx, 'gearGod', { id }); k++; } assert.ok(k <= 14); assert.equal(p.bag.orb, 99 - k); assert.equal(p.bag.xj4, 99 - 2 * k); assert.deepEqual(R.gearOf(p, 'guanyu').tac.filter(t => t[0][0] === 'w'), [['w6_guanyu', 16], ['w7_blade', 10]]); bad(() => run(ctx, 'gearGod', { id }), /七星/); bad(() => run(ctx, 'forge', { b: 's_guanyu' }), /已經有/);
});
T('上鎖的、穿著的不會被吃掉', () => { const ctx = mk(), p = ctx.p; p.gear = { a: { b: 's_lubu', s: 5, l: 15 }, b: { b: 's_lubu', s: 1, l: 0, k: 1 }, c: { b: 's_lubu', s: 1, l: 0 }, d: { b: 's_lubu', s: 6, l: 15 } }; p.gens.lubu = R.newGen(); p.gens.lubu.eq = ['c', null, null, null]; assert.deepEqual(R.godFood(p, 'a'), []); p.gens.lubu.eq = [null, null, null, null]; assert.deepEqual(R.godFood(p, 'a'), ['c']); });
T('試煉 60 關、掉落：每天 30 次、有保底', () => {
  assert.equal(R.TRIALS.length, 60); assert.equal(R.TRIAL_EM.length, 60); for (const S of R.TRIALS) { const E = R.trialFoes(S); assert.ok(E.length && E.every(u => u.troops > 0 && u.tac.every(t => R.TAC[t.id])), S.name); assert.ok(S.tip && S.hint); }
  for (let n = 1; n <= 60; n++) { const d = R.trialXj(n); assert.equal(d.hi, n > 40); assert.ok(+d.i[2] <= 3 === n <= 40); assert.ok(d.p > 0 && d.p < .16); }
  const ctx = mk(9), p = ctx.p; p.bag = {}; let tot = 0; for (let i = 0; i < 40; i++) if (R.trialDrop(p, 50, now, ctx.rnd)) tot++; assert.ok(tot >= 1); assert.equal(R.tfLeft(p, now), 0); assert.equal(R.ops.sweep, undefined);
  // 長期平均：一般關一天不到 2 個，熱門關 2～4 個
  for (const [n, a, b] of [[39, .9, 2.2], [40, 2, 4.2], [49, .8, 2.2], [50, 1.6, 3.6], [60, 1, 3]]) { let c = 0; const D = 400; for (let d = 0; d < D; d++) for (let i = 0; i < R.TF_DAY; i++) if (R.trialDrop(p, n, now + (1000 + d) * 864e5, ctx.rnd) === R.trialXj(n).i) c++; assert.ok(c / D > a && c / D < b, `${n} ${c / D}`); }
});
T('戰魂水晶球：只有打別國的玩家，同一個人一天一次', () => {
  const a = mk(3, 'a').p, b = mk(4, 'b').p; b.fac = 'wei'; const yes = () => 0, no = () => .99; assert.equal(R.orbDrop(a, b, {}, now, yes), false); assert.equal(R.orbDrop(a, Object.assign({}, b, { fac: 'shu' }), { gar: 1 }, now, yes), false); assert.equal(R.orbDrop(a, b, { gar: 1 }, now, no), false); assert.equal(R.orbDrop(a, b, { gar: 1 }, now, yes), false); const c = Object.assign({}, b, { uid: 'c' }); assert.equal(R.orbDrop(a, c, { raid: 1 }, now, yes), true); assert.equal(a.bag.orb, 1); assert.equal(R.orbDrop(a, Object.assign({}, b, { uid: 'd' }), { raid: 1 }, now, yes), false); a.bld.palace = 9; assert.equal(R.orbDrop(a, b, { raid: 1 }, now + 864e5, yes), false); assert.equal(R.orbDrop(a, Object.assign({}, b, { uid: 'ai_x' }), { raid: 1 }, now + 864e5, yes), false);
});
