/* 換地和兵營走一遍真的伺服器流程（記憶體裡的假 Firebase）。node test/swapsrv.test.js */
process.env.ZL_TEST = '1';
const F = require('./fakebase.js'), assert = require('assert'), fs = require('fs'), path = require('path');
for (const f of fs.readdirSync(path.join(__dirname, '../functions')).filter(f => f.endsWith('.js') && f !== 'index.js' && fs.existsSync(path.join(__dirname, '../js', f)))) fs.copyFileSync(path.join(__dirname, '../js', f), path.join(__dirname, '../functions', f));
const fn = require('../functions/index.js'), R = require('../functions/rules.js'); R.bornPlayer = R.newPlayer; R.trendOf = () => 'none';
let now = Date.parse('2027-01-10T19:10:00+08:00'); Date.now = () => now;
const D = k => { const d = F.docs.get(k); return d && R.fsUnpack(d); }, P = u => D('players/' + u), edit = (u, f) => { const p = P(u); f(p); F.docs.set('players/' + u, R.fsPack(p)); }, M = () => R.unpackMap(D('world/map')), saveMap = m => F.docs.set('world/map', R.packMap(m));
/** 帶著手上那份的版本去問，伺服器只回有變的欄位，補回去要跟資料庫一模一樣 */
const act = async (u, op, a) => { const old = P(u) ? JSON.parse(JSON.stringify(P(u))) : null, r = await fn.act({ auth: { uid: u }, data: { op, a, v: old ? old.rev || 0 : null } }); if (r && r.pd) { r.p = Object.assign({}, old, r.pd); r.px.forEach(k => { delete r.p[k]; }); assert.deepEqual(r.p, P(u), op + ' 合併後要跟資料庫一樣'); } return r; };
const admin = d => fn.admin({ auth: null, data: Object.assign({ pw: 'test-password' }, d) }), reps = u => [...F.docs.keys()].filter(k => k.startsWith(`players/${u}/reports/`)).map(D);
(async () => {
  for (const [u, a, f] of [['u1', '阿傑', 'wei'], ['u2', '小明', 'shu'], ['u3', '林沖', 'wu']]) await act(u, 'register', { alias: a, fac: f });
  D('world/meta').ep = R.EPOCH; await fn.tick(); await admin({ op: 'gate', on: false }); await admin({ op: 'lords', on: false }); await fn.tick();      // 諸侯關掉，不然放掉的空地可能馬上被他們佔走
  /* ---- 兵營：換將不丟兵，欄位存得進去、清得掉 ---- */
  const G = ['yuejin', 'liaohua', 'zhoucang']; edit('u1', p => { G.concat('dingfeng').forEach(g => { p.gens[g] = Object.assign(R.newGen(), { exp: R.expFor(60) }); }); p.bld.palace = 5; p.bld.drill = 5; p.res = { 糧: 1e6, 木: 1e6, 鐵: 0, 石: 0 }; p.squads.forEach(s => { s.g = [null, null, null]; s.tr = [0, 0, 0]; }); });
  await act('u1', 'setSquad', { i: 0, g: G }); await act('u1', 'refill', { i: 0 }); const cap = R.troopCap(P('u1')); assert.deepEqual(P('u1').squads[0].tr, [cap, cap, cap]);
  let r = await act('u1', 'setSquad', { i: 0, g: ['yuejin', null, 'zhoucang'] }); assert.equal(r.out.back, cap); assert.equal(P('u1').brk, cap); assert.equal(r.p.brk, cap);
  r = await act('u1', 'setSquad', { i: 0, g: ['yuejin', 'dingfeng', 'zhoucang'] }); assert.equal(r.out.got, cap); assert.ok(!('brk' in P('u1')) && !('brk' in r.p), '用完就清掉'); assert.deepEqual(P('u1').squads[0].tr, [cap, cap, cap]);
  await act('u1', 'setSquad', { i: 0, g: G });
  /* ---- 換地 ---- */
  const m = M(), me = P('u1'), all = []; for (let c = 0; c < R.COLS; c++) for (let q = 0; q < R.ROWS; q++) if (!R.wall(c, q) && !R.tile(c, q).city && !(m.t[R.key(c, q)] || {}).h) all.push([c, q]); all.sort((a, b) => R.hd(me.home, a) - R.hd(me.home, b));
  for (const k of Object.keys(m.t)) if (!m.t[k].h) delete m.t[k]; else delete m.t[k].np; const max = R.landMax(me), mine = all.slice(0, max).map(x => R.key(...x)), his = all.slice(max).filter(x => x[0] > me.home[0]).slice(0, 30).map(x => R.key(...x));
  mine.forEach(k => { m.t[k] = { o: 'u1', f: 'wei', a: '阿傑' }; }); his.forEach(k => { m.t[k] = { o: 'u2', f: 'shu', a: '小明' }; }); saveMap(m); edit('u1', p => { p.land = mine.slice(); }); edit('u2', p => { p.land = his.slice(); p.squads.forEach(s => { s.g = [null, null, null]; s.tr = [0, 0, 0]; }); });
  const fr = [...R.frontier(P('u1'), M())], T = fr.filter(k => M().t[k] && M().t[k].o === 'u2'), E = fr.find(k => !M().t[k] && !R.tile(...R.unkey(k)).no && !R.tile(...R.unkey(k)).city); assert.ok(T.length >= 3 && E);
  await assert.rejects(act('u1', 'march', { i: 0, to: R.unkey(E) }), /滿了只能打別國的地/);
  const tgt = T[0], out = R.swapOut(P('u1'), tgt, M()), take = async k => { edit('u1', p => { p.res.糧 = 1e6; p.squads[0].tr = [cap, cap, cap]; }); const x = await act('u1', 'march', { i: 0, to: R.unkey(k) }), q = x.live.m[x.out.id]; now = q.t1 + 1000; await fn.tick(); now = P('u1').squads[0].back + 2000; await fn.tick(); await act('u1', 'sync'); };
  await take(tgt); const p1 = P('u1'), m1 = M().t, rp = reps('u1').find(x => x.kind === 'attack'); assert.ok(rp.win && rp.taken, '打贏'); assert.equal(R.landN(p1), max, '總數不變'); assert.ok(p1.land.includes(tgt) && !p1.land.includes(out)); assert.equal(m1[tgt].o, 'u1'); assert.ok(!m1[out], '放掉的變空地'); assert.ok(!P('u2').land.includes(tgt)); assert.deepEqual([rp.swap.k, rp.swap.left], [out, R.SWAP_DAY - 1]); assert.equal(p1.sw.n, 1);
  const lost = reps('u2').find(x => x.kind === 'lost' || x.kind === 'defend'); assert.ok(lost && !lost.swap, '對方的戰報看不到我換掉哪一塊'); const cnt = {}; Object.values(m1).forEach(x => { if (!x.h) cnt[x.o] = (cnt[x.o] || 0) + 1; }); assert.deepEqual([cnt.u1, cnt.u2], [max, his.length - 1], '地圖上的數量也對');
  await take(T[1]); assert.equal(P('u1').sw.n, 2); assert.equal(R.landN(P('u1')), max);
  /* 路上的時候對方只剩 20 塊以下：打贏但不佔，也不放掉自己的 */
  const x = await act('u1', 'march', { i: 0, to: R.unkey(T[2]) }), keep = P('u1').land.slice(), m2 = M(), gone = P('u2').land.filter(k => k !== T[2]).slice(0, P('u2').land.length - 19); gone.forEach(k => { delete m2.t[k]; }); saveMap(m2); edit('u2', p => { p.land = p.land.filter(k => !gone.includes(k)); });
  now = x.live.m[x.out.id].t1 + 1000; await fn.tick(); assert.deepEqual(P('u1').land, keep, '自己的地都還在'); assert.equal(M().t[T[2]].o, 'u2', '對方的也還在'); assert.ok(reps('u1').some(q => q.full && q.win)); assert.equal(P('u1').sw.n, 2, '不扣次數');
  now = P('u1').squads[0].back + 5000; await fn.tick(); await act('u1', 'sync'); await assert.rejects(act('u1', 'march', { i: 0, to: R.unkey(T[2]) }), /剩不到 20 塊地/);
  /* 名冊帶著每個人的城牆等級：推演別人地上的守軍要用 */
  edit('u2', p => { p.bld.wall = 7; }); now += 46 * 60e3; await fn.tick(); const rk = D('world/rank').l.find(q => q.u === 'u2'); assert.equal(R.wallOf(rk, now), 7); assert.equal(R.wallOf({ l: 3, e: now + 5 }, now), 3); assert.equal(R.wallOf({ l: 3, e: now - 5 }, now), 4); assert.equal(R.wallOf(null, now), 0);
  /* 換季全部歸零 */
  await admin({ op: 'endSeason' }); assert.ok(!('sw' in P('u1')) && !('brk' in P('u1')));
  assert.equal(F.logs.filter(l => l[0] === 'error').length, 0); console.log('兵營與換地的伺服器測試：全部通過');
})().catch(e => { console.error(e); process.exit(1); });
