/* 伺服器測試：在記憶體裡的假 Firebase 上跑 functions/index.js。node test/server.test.js */
process.env.ZL_TEST = '1';
const F = require('./fakebase.js'), assert = require('assert');
const fs = require('fs'), path = require('path');
for (const f of ['rules', 'tactics', 'engine', 'trial']) fs.copyFileSync(path.join(__dirname, '../js', f + '.js'), path.join(__dirname, '../functions', f + '.js'));
const fn = require('../functions/index.js'), R = require('../functions/rules.js');
const act = (uid, op, a) => fn.act({ auth: uid ? { uid } : null, data: { op, a } });
const admin = d => fn.admin({ auth: null, data: Object.assign({ pw: 'test-password' }, d) });
const D = k => F.docs.get(k);
(async () => {
  assert.equal((await fn.act({ auth: null, data: { op: 'ping' } })).ok, 1, '保溫不用登入');
  await assert.rejects(act(null, 'build', { id: 'farm' }), /請先登入/);
  await assert.rejects(act('u1', 'constructor', {}), /沒有這個操作/);
  await assert.rejects(act('u1', 'resolve', {}), /沒有這個操作/);   // 內部操作不能從外面呼叫

  /* ---------- 維護模式 ---------- */
  for (const [u, a, f] of [['u1', 'ADMIN', 'wei'], ['u2', '玉米', 'shu'], ['u3', '寶子', 'wu']]) await act(u, 'register', { alias: a, fac: f });
  await fn.tick();
  assert.deepEqual([D('world/meta').gate.on, D('world/meta').gate.allow], [true, ['u1']]);
  assert.equal(D('pub/status').gate.on, true); assert.ok(D('backup/before-1.0/players/u2'), '有備份');
  await act('u1', 'build', { id: 'farm' });
  await assert.rejects(act('u2', 'build', { id: 'farm' }), /正在更新，等待正式版本/);
  await assert.rejects(act('u9', 'register', { alias: '新人', fac: 'wei' }), /正在更新/);
  await assert.rejects(act('u3', 'scout', { to: [1, 1] }), /正在更新/);
  await assert.rejects(act('u3', 'sync'), /正在更新/);
  D('world/meta').season.end = Date.now() - 1000; await fn.tick(); assert.ok(!D('world/meta').history, '維護中不結算賽季'); D('world/meta').season.end = Date.now() + 1e9;
  await admin({ op: 'gateAllow', uid: 'u2', on: true }); await act('u2', 'build', { id: 'farm' });
  await admin({ op: 'gate', on: false }); await act('u3', 'build', { id: 'farm' });
  await fn.tick(); assert.equal(D('world/meta').gate.on, false, '開放後不會自己又關起來');
  await assert.rejects(admin({ pw: 'wrong-password', op: 'gate', on: true }), /密碼錯誤/);

  /* ---------- 回應直接帶最新資料，版本號會增加 ---------- */
  const r1 = await act('u1', 'daily'); assert.ok(r1.p.rev > 0 && r1.p.tokens === D('players/u1').tokens);
  const m0 = D('world/map').rev; await act('u1', 'refill', { i: 0 }).catch(() => {}); assert.equal(D('world/map').rev, m0, '不相關的操作不會寫地圖');
  F.resetStats(); await act('u1', 'buy', { id: 'spd15', n: 1 }); assert.ok(F.stats().reads <= 2 && F.stats().writes === 1, '簡單操作最多 1 讀 1 寫：' + JSON.stringify(F.stats()));

  /* ---------- 批次：前面成功的算數，失敗的停下來 ---------- */
  { const c0 = D('players/u1').coin, r = await act('u1', 'batch', { list: [{ op: 'buy', a: { id: 'bookS', n: 1 } }, { op: 'buy', a: { id: 'nope' } }, { op: 'buy', a: { id: 'bookS', n: 1 } }] });
    assert.equal(r.err.i, 1); assert.equal(D('players/u1').coin, c0 - 200); await assert.rejects(act('u1', 'batch', { list: [{ op: 'march', a: {} }] }), /沒有這個操作/); }

  /* ---------- 招募、傳承、裝戰法 ---------- */
  const u1 = () => D('players/u1');
  await admin({ op: 'give', uid: 'u1', tokens: 200, coin: 50000 });
  for (let i = 0; i < 12; i++) await act('u1', 'recruit', { n: 10, b: 'b1' });
  const dup = Object.keys(u1().gens).filter(g => R.soulsOf(u1().gens[g]) > 0); assert.ok(dup.length > 5);
  const in1 = await act('u1', 'inherit', { g: dup[0] }); assert.equal(in1.out.fresh, true); const tac = in1.out.t; assert.equal(u1().tac[tac], 1);
  u1().gens[dup[0]].exp = 40 * 400; await act('u1', 'equip', { g: dup[0], i: 0, t: tac }); assert.equal(u1().gens[dup[0]].t[0], tac);
  u1().tp = 500; await act('u1', 'tacUp', { t: tac }); await act('u1', 'tacUp', { g: dup[0] }); assert.deepEqual([u1().tac[tac], u1().gens[dup[0]].il], [2, 2]);
  await act('u1', 'addPt', { g: dup[0], pt: [20, 0, 10, 0] }); await assert.rejects(act('u1', 'addPt', { g: dup[0], pt: [900, 0, 0, 0] }), /屬性點不夠/);
  await assert.rejects(act('u1', 'equip', { g: dup[0], i: 1, t: 'shuiyan' + 'x' }), /還沒學會/);

  /* ---------- 試煉 ---------- */
  const st = R.STARTER.wei; let won = 0; for (let i = 0; i < 8; i++) { const t = await act('u1', 'trial', { n: 1, g: ['xiahoudun', 'huaxiong', 'yuejin'], fm: 'fengshi' }); if (t.out.win) won++; }
  assert.ok(won >= 4, '第一關打得過：' + won + '/8'); assert.ok(u1().trial.s[1] >= 1);
  await assert.rejects(act('u1', 'trial', { n: 9, g: st }), /先通過前一關/);
  await assert.rejects(act('u1', 'trial', { n: 2, g: ['guojia'] }).then(() => { if (!u1().gens.guojia) return; throw Object.assign(new Error('有郭嘉'), {}); }), /./);

  /* ---------- 出征 → 抵達 → 戰報 ---------- */
  D('world/meta').season.speed = 5000; await new Promise(r => setTimeout(r, 5)); await admin({ op: 'season', speed: 100 });
  const p = u1(); p.squads[0].tr = p.squads[0].g.map(g => g ? 4000 : 0); p.res = { 糧: 1e5, 木: 1e5, 鐵: 1e5, 石: 1e5 };
  const to = [...R.frontier(p, D('world/map'))].map(R.unkey).map(k => R.tile(...k)).filter(t => !t.city && !(D('world/map').t || {})[R.key(t.c, t.r)]).sort((a, b) => a.lv - b.lv)[0];
  const mr = await act('u1', 'march', { i: 0, to: [to.c, to.r] }); assert.ok(mr.live.m[mr.out.id]); assert.equal(mr.p.squads[0].st, 'out');
  D('world/live').m[mr.out.id].t1 = Date.now() - 5; const sy = await act('u1', 'sync'); assert.equal(sy.out.resolved, 1);
  const reps = [...F.docs.keys()].filter(k => k.startsWith('players/u1/reports/')); assert.equal(reps.length, 1);
  const rep = D(reps[0]), bt = R.unpackBattle(rep); assert.ok(bt.log.length > 3 && bt.stat.length === 2 && rep.guard); assert.ok(JSON.stringify(rep).length < 60000, '戰報太大 ' + JSON.stringify(rep).length);

  /* ---------- 排程、結算、後台 ---------- */
  await fn.tick(); await admin({ op: 'endSeason' }); assert.equal(u1().land.length, 0); assert.ok(u1().tac[tac], '戰法保留到下一季'); assert.ok(u1().seasonNote);
  const o = await admin({ op: 'overview' }); assert.equal(o.players.length, 3);
  assert.equal(F.logs.filter(x => x[0] === 'error').length, 0);
  console.log('伺服器測試通過；一份戰報約', Math.round(JSON.stringify(rep).length / 102.4) / 10, 'KB');
})().catch(e => { console.error(e); process.exit(1); });
