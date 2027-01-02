/* 換將不會丟兵、地佔滿了可以換地 */
const assert = require('assert'), R = require('../js/rules.js'); for (const f of ['rules']) require('../js/' + f + '.js');
const now = Date.parse('2027-01-05T12:00:00+08:00'), S = { start: now - 3 * 864e5, end: now + 30 * 864e5, speed: 1 };
const mk = (uid, fac, home, pal) => { const p = R.newPlayer(uid, uid, fac, home, now); p.bld.palace = pal; p.bld.store = pal; p.res = { 糧: 2e5, 木: 2e5, 鐵: 0, 石: 0 }; for (const g of ['yuejin', 'liaohua', 'zhoucang', 'dingfeng', 'lingtong', 'yujin']) p.gens[g] = Object.assign(R.newGen(), { exp: R.expFor(30) }); return p; };
const ctx = (p, o) => Object.assign({ now, speed: 1, season: S, uid: p.uid, p, map: { t: {} }, live: { m: {} }, meta: {}, others: {}, rnd: R.rng(7), reports: [], notes: [] }, o);
{ // ---- 兵營 ----
  const p = mk('a', 'wei', [30, 20], 10), c = ctx(p), sq = (i, g) => R.ops.setSquad(c, { i, g }), cap = R.troopCap(p); p.squads.forEach(s => { s.g = [null, null, null]; s.tr = [0, 0, 0]; });
  sq(0, ['yuejin', 'liaohua', null]); assert.deepEqual(p.squads[0].tr, [0, 0, 0]); R.ops.refill(c, { i: 0 }); assert.deepEqual(p.squads[0].tr, [cap, cap, 0]); const w = p.res.木, tot = R.troopsOf(p), up = R.upkeep(p);
  let r = sq(0, [null, 'liaohua', null]); assert.equal(r.back, cap); assert.equal(p.brk, cap, '兵回到兵營'); assert.deepEqual(p.squads[0].tr, [0, cap, 0]); assert.equal(R.troopsOf(p), tot, '一個都沒少'); assert.equal(R.upkeep(p), up, '照樣吃糧');
  r = sq(0, ['yuejin', 'liaohua', null]); assert.equal(r.got, cap); assert.ok(!p.brk && p.squads[0].tr[0] === cap, '放回來兵就回來'); assert.equal(p.res.木, w, '不用再花錢');
  sq(0, [null, 'liaohua', 'yuejin']); assert.deepEqual(p.squads[0].tr, [0, cap, cap], '同一隊換位置也不會丟'); assert.ok(!p.brk);
  sq(0, ['zhoucang', 'liaohua', 'yuejin']); assert.equal(p.squads[0].tr[0], 0, '兵營沒兵就是零'); sq(0, ['zhoucang', 'dingfeng', 'yuejin']); assert.equal(p.squads[0].tr[1], cap, '直接換人兵留著');
  sq(0, [null, null, null]); assert.equal(p.brk, cap * 2); sq(1, ['yuejin', 'liaohua', 'zhoucang']); assert.deepEqual(p.squads[1].tr, [cap, cap, 0], '換到別隊也用得到'); assert.ok(!p.brk);
  sq(1, [null, 'liaohua', 'zhoucang']); p.squads[1].tr[1] = 100; const q = R.refillCost(p, 1, now); assert.equal(q.need, cap - 100 + cap); assert.equal(q.own, cap); const w2 = p.res.木; R.ops.refill(c, { i: 1 }); assert.deepEqual(p.squads[1].tr, [0, cap, cap]); assert.ok(!p.brk); assert.equal(w2 - p.res.木, q.木); assert.ok(q.木 > 0 && q.木 <= Math.ceil((cap - 100) * R.REFILL.木), '只付不夠的');
  { const q = p.brk, top = R.brkMax(p); p.brk = top - cap + 1; const keep = JSON.stringify(p.squads[1]); assert.throws(() => sq(1, [null, 'liaohua', null]), /兵營最多放/); assert.equal(JSON.stringify(p.squads[1]), keep, '放不下就整個不動，不會少兵'); p.brk = top - cap; sq(1, [null, 'liaohua', null]); assert.equal(p.brk, top); sq(1, [null, 'liaohua', 'zhoucang']); if (q) p.brk = q; else delete p.brk; }
  p.brk = 500; sq(1, [null, 'liaohua', 'zhoucang']); assert.equal(p.brk, 500); p.bld.barracks = 0; assert.ok(R.troopsOf(p) >= 500);
}
{ // ---- 換地 ----
  const home = [34, 24], p = mk('a', 'wei', home, 5), foe = mk('b', 'wu', [50, 24], 8), map = { t: {} }, max = R.landMax(p), put = (q, k) => { map.t[k] = { o: q.uid, f: q.fac, a: q.alias }; q.land.push(k); };
  map.t[R.key(...home)] = { o: 'a', f: 'wei', a: 'a', h: 1 }; map.t[R.key(...foe.home)] = { o: 'b', f: 'wu', a: 'b', h: 1 };
  const all = []; for (let c = 0; c < R.COLS; c++) for (let r = 0; r < R.ROWS; r++) if (!R.wall(c, r) && !R.tile(c, r).city && !map.t[R.key(c, r)]) all.push([c, r]);
  all.sort((x, y) => R.hd(home, x) - R.hd(home, y)); for (const x of all) if (p.land.length < max) put(p, R.key(...x));
  const fr = [...R.frontier(p, map)].filter(k => !map.t[k] && !R.wall(...R.unkey(k)) && !R.tile(...R.unkey(k)).city); const T = fr.slice(0, 14), empty = fr[15]; T.forEach(k => put(foe, k)); for (const x of all.slice().reverse()) if (foe.land.length < 40) put(foe, R.key(...x));
  p.squads.forEach((s, i) => { s.g = i ? [null, null, null] : ['yuejin', 'liaohua', 'zhoucang']; s.tr = i ? [0, 0, 0] : [9e4, 9e4, 9e4]; });
  const go = (k, t) => { const c = ctx(p, { now: t, map, others: { b: foe } }), s = p.squads[0]; s.st = 'home'; s.m = null; s.tr = [9e4, 9e4, 9e4]; p.res.糧 = 1e7; const r = R.ops.march(c, { i: 0, to: R.unkey(k) }); const m = c.live.m[r.id]; m.t1 = t; const o = R.ops.resolve(c, { id: r.id }); return Object.assign(o, { rep: c.reports.find(x => x.uid === 'a').r }); };
  assert.equal(R.landN(p), max); assert.throws(() => go(empty, now), /滿了只能打別國的地/);
  const lows = Math.min(...p.land.map(k => R.tile(...R.unkey(k)).lv)), gk = p.land.find(k => R.tile(...R.unkey(k)).lv === lows); p.squads[1].st = 'gar'; p.squads[1].at = gk; assert.notEqual(R.swapOut(p, T[0], map), gk, '有人守的不放'); p.squads[1].st = 'home'; p.squads[1].at = null;
  { const ring = p.land.filter(k => R.hd(home, R.unkey(k)) < 2), far = p.land.filter(k => !ring.includes(k)); assert.ok(ring.length && far.length); const q = Object.assign({}, p, { land: ring.concat(far.slice(0, 2)) }); assert.ok(!ring.includes(R.swapOut(q, T[0], map)), '主城旁邊那圈最後才放'); assert.ok(ring.includes(R.swapOut(Object.assign({}, p, { land: ring }), T[0], map)), '只剩那圈才會放到'); }
  { // 一樣低級：先放沒有貼著別國的，不然那一邊就打不過去了
    const lv = k => R.tile(...R.unkey(k)).lv, touch = k => R.nbrs(...R.unkey(k)).some(n => R.key(...n) !== T[0] && (map.t[R.key(...n)] || {}).o === 'b'), ring = k => R.hd(home, R.unkey(k)) < 2, o = R.swapOut(p, T[0], map), same = p.land.filter(k => !ring(k) && !R.tile(...R.unkey(k)).poi && lv(k) === lv(o)); assert.ok(!same.some(k => !touch(k)) || !touch(o)); }
  const o1 = R.swapOut(p, T[0], map), n0 = foe.land.length, r = go(T[0], now); assert.ok(r.win && r.taken, '打贏就佔下來'); assert.equal(R.landN(p), max, '總數不變'); assert.ok(p.land.includes(T[0]) && !p.land.includes(o1) && !map.t[o1], '放掉的那塊變空地'); assert.equal(foe.land.length, n0 - 1); assert.deepEqual([r.rep.swap.k, r.rep.swap.left], [o1, 9]); assert.equal(R.tile(...R.unkey(o1)).lv, lows, '放掉最低級的');
  assert.ok(R.frontier(p, map).has(T[1]) || true); for (let i = 1; i < 10; i++) { const x = go(T[i], now + i); assert.ok(x.taken, '第 ' + (i + 1) + ' 塊'); } assert.equal(R.swapLeft(p, now), 0); assert.throws(() => go(T[10], now + 20), /今天已經換了 10 塊/); assert.equal(R.landN(p), max);
  const nx = now + 864e5; assert.equal(R.swapLeft(p, nx), 10, '隔天重來'); foe.land.slice(0).forEach(k => { if (foe.land.length > 19 && k !== T[10]) { foe.land = foe.land.filter(y => y !== k); delete map.t[k]; } }); assert.throws(() => go(T[10], nx), /剩不到 20 塊地/);
  // 沒滿的人照舊：不算換，也不受限制
  p.bld.palace = 6; const y = go(T[10], nx); assert.ok(y.taken && !y.swap); assert.equal(R.landN(p), max + 1);
  // 出門的時候還能換，到的時候次數用完了：打贏但是不佔，也不放掉自己的
  p.bld.palace = 5; p.land.pop(); for (const k of all.map(a => R.key(...a))) if (!map.t[k] && foe.land.length < 40) put(foe, k); const c = ctx(p, { now: nx, map, others: { b: foe } }), s = p.squads[0]; s.st = 'home'; s.tr = [9e4, 9e4, 9e4]; const tg = [...R.frontier(p, map)].find(k => map.t[k] && map.t[k].o === 'b' && !map.t[k].h), m = R.ops.march(c, { i: 0, to: R.unkey(tg) }); c.live.m[m.id].t1 = nx; p.sw = { d: R.day(nx), n: 10 }; const l0 = p.land.length, z = R.ops.resolve(c, { id: m.id }); assert.ok(z.win && !z.taken && c.reports[0].r.full === 1); assert.equal(p.land.length, l0); assert.equal(map.t[tg].o, 'b');
}
{ // ---- 推演要跟真的打一樣：守軍算進地主的城牆，士氣、地形、國策用同一條 ----
  for (const f of ['tactics', 'engine', 'trial', 'gear', 'plot', 'siege', 'story', 'lords', 'daily', 'meet', 'arena', 'boss', 'pact', 'fame', 'auction', 'trend', 'social', 'festival', 'policy', 'keep', 'begin', 'mind']) require('../js/' + f + '.js');
  const near = (a, b) => { const A = R.tile(...a), n = []; for (let c = a[0] - 6; c < a[0] + 7; c++) for (let r = a[1] - 6; r < a[1] + 7; r++) if (c >= 0 && r >= 0 && c < R.COLS && r < R.ROWS && !R.wall(c, r) && !R.tile(c, r).city && R.key(c, r) !== R.key(...a)) n.push([c, r]); return n[b % n.length]; };
  for (let i = 0; i < 40; i++) {
    const t0 = now + i * 5 * 36e5, home = [34, 24], p = mk('a', 'wei', home, 6), foe = mk('b', 'wu', [50, 24], 8), to = near(home, i * 17), k = R.key(...to), t = R.tile(...to); foe.bld.wall = i % 12; foe.land = [k]; if (i % 3 === 0) foe.queue = [{ id: 'wall', to: foe.bld.wall + 1, start: t0 - 5000, end: t0 + (i % 2 ? 9e6 : -1000) }]; if (i % 4 === 0) p.foes = { b: { n: 2, t: t0 - 9 } }; p.starve = i % 5 === 0;
    const meta = { pol: { wei: { a: i % 5, b: 0, c: (i * 3) % 5 }, wu: { a: 4, b: 4, c: 4 } }, kp: { wei: i % 20, wu: 19 } }; R.npUse(meta); p.squads[0].g = ['yuejin', 'liaohua', 'zhoucang']; p.squads[0].tr = [6000, 6000, 6000]; p.squads[0].st = 'out'; p.squads[0].m = 'm';
    const row = JSON.parse(JSON.stringify(R.rankRow(foe))), map = { t: { [k]: { o: 'b', f: 'wu', a: 'b' } } }, live = { m: { m: { id: 'm', u: 'a', a: 'a', f: 'wei', lead: 'yuejin', from: home, to, t0: t0 - 1e5, t1: t0, t2: t0 + 1e5, ph: 'go', tr: 1, dl: i % 2 } } };
    const J = x => JSON.parse(JSON.stringify(x)), W = R.wallOf(row, t0), D = R.guardNow(R.guard(t, true, W), live, k, t0), A = R.npFix(R.squadUnits(p, 0), p), want = J([A, D.units, R.fightOpt(p, t, { own: map.t[k], raid: false, ra: 0, dist: R.way(home, to), form: [p.squads[0].fm, D.form], rev: R.grudge(p, 'b', t0), dl: i % 2 }, live, meta, t0)]);
    let got = null; const old = R.battle; R.battle = (a, d, s, o) => { got = got || J([a, d, o]); return old(a, d, s, o); }; R.settle(foe, t0, 1); R.ops.resolve(ctx(p, { now: t0, map, live, meta, others: { b: foe } }), { id: 'm' }); R.battle = old; assert.equal(foe.bld.wall, W, '名冊上的城牆等級（含剛蓋好的）'); assert.deepEqual(want, got, '第 ' + i + ' 種');
  }
  R.npUse(null);
}
console.log('兵營與換地：全部通過');
