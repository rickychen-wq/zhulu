/* 維護模式：關閉入口後只有名單內的帳號能操作 */
const F = require('./fakebase.js'), assert = require('assert');
const fn = require('../functions/index.js');
const as = uid => ({ auth: { uid }, data: {} });
const call = (name, uid, data) => fn[name]({ auth: uid ? { uid } : null, data: data || {} });
(async () => {
  // 舊資料：三國各有人、ADMIN 是管理員自己的角色
  for (const [u, a, f] of [['u1', 'ADMIN', 'wei'], ['u2', '玉米', 'shu'], ['u3', '寶子', 'wu']]) await call('register', u, { alias: a, fac: f });
  assert.equal(F.docs.get('world/meta').gate, undefined);
  await fn.tick();
  const g = F.docs.get('world/meta').gate;
  assert.deepEqual([g.on, g.allow], [true, ['u1']]);
  assert.equal(F.docs.get('pub/status').gate.on, true);
  assert.ok(F.docs.get('backup/before-1.0/players/u2'), '有備份');
  await call('build', 'u1', { id: 'farm' });
  await assert.rejects(call('build', 'u2', { id: 'farm' }), /正在更新，等待正式版本/);
  await assert.rejects(call('register', 'u9', { alias: '新人', fac: 'wei' }), /正在更新/);
  await assert.rejects(call('scout', 'u3', { to: [1, 1] }), /正在更新/);
  // 維護中時間到也不結算賽季
  F.docs.get('world/meta').season.end = Date.now() - 1000; await fn.tick();
  assert.ok(!F.docs.get('world/meta').history);
  F.docs.get('world/meta').season.end = Date.now() + 1e9;
  // 後台：放行一個人、開放、再關閉
  await call('admin', null, { pw: 'test-password', op: 'gateAllow', uid: 'u2', on: true });
  await call('build', 'u2', { id: 'farm' });
  await call('admin', null, { pw: 'test-password', op: 'gate', on: false });
  await call('build', 'u3', { id: 'farm' });
  assert.equal(F.docs.get('pub/status').gate.on, false);
  await fn.tick(); assert.equal(F.docs.get('world/meta').gate.on, false, '開放後不會自己又關起來');
  const o = await call('admin', null, { pw: 'test-password', op: 'overview' });
  assert.ok(o.meta.gate); assert.equal(o.players.length, 3);
  await assert.rejects(call('admin', null, { pw: 'wrong-password', op: 'gate', on: true }), /密碼錯誤/);
  console.log('維護模式測試通過', F.stats());
})().catch(e => { console.error(e); process.exit(1); });
