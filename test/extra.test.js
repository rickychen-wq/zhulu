/* 管理員加開的拍賣（2026-12-26 19:30～21:00）：開始通知所有人、可以跟原本四場同時標、時間到交東西 */
process.env.ZL_TEST = ''; delete process.env.ZL_TEST;
const fs = require('fs'), path = require('path'), assert = require('assert'), F = require('./fakebase.js');
for (const f of fs.readdirSync(path.join(__dirname, '../functions'))) { const a = path.join(__dirname, '../js', f); if (f.endsWith('.js') && fs.existsSync(a)) fs.copyFileSync(a, path.join(__dirname, '../functions', f)); }
let T = Date.parse('2026-12-26T19:10:00+08:00'); Date.now = () => T;
const fn = require('../functions/index.js'), R = require('../functions/rules.js'), D = k => { const d = F.docs.get(k); return d && R.fsUnpack(d); }, act = (uid, op, a) => fn.act({ auth: { uid }, data: { op, a: a || {} } }).then(r => r, e => ({ err: e.message }));
(async () => {
  await fn.tick(); const U = ['u1', 'u2', 'u3', 'u4']; for (const [i, u] of U.entries()) { F.users.push({ uid: u, email: u + '@zhulu.game', metadata: {} }); const r = await act(u, 'register', { alias: '玩家' + i, fac: ['wei', 'shu', 'wu', 'wei'][i] }); assert.ok(!r.err, r.err); }
  const m = D('world/meta'); m.gate = { on: false, allow: [] }; m.open = 1; m.ep = R.EPOCH; m.mapv = R.MAPV; m.noai = true; F.docs.set('world/meta', m);
  const set = (u, f) => { const p = D('players/' + u); f(p); p.rev = (p.rev || 0) + 1; F.docs.set('players/' + u, R.fsPack(p)); };
  for (const u of U) set(u, p => { p.coin = 20000; p.push = ['tok-' + u]; p.seen = 0; p.trial = { s: u === 'u4' ? {} : { 1: 3, 2: 3, 3: 3, 4: 3 } }; if (u !== 'u4') p.gd = 99; });
  F.logs.length = 0;
  const run = async t => { T = Date.parse(`2026-12-26T${t}+08:00`); for (const u of U) set(u, p => { p.seen = 0; }); await fn.tick(); }, n0 = () => (F.sent || []).length;
  // 舊版本寫好的今天的資料（只有四場）也要接得上
  const old = R.auLots('2026-12-26'); old.rev = 3; F.docs.set('world/auction', R.fsPack ? R.fsPack(old) : old);
  let a = n0(); await run('19:29:30'); assert.equal(n0(), a, '還沒開始不通知'); let r = await act('u1', 'bid', { i: 4, v: 1500 }); assert.ok(/19:30 才開始/.test(r.err), r.err);
  await run('19:30:05'); const S = (F.sent || []).slice(a); console.log('19:30 通知', S.map(x => JSON.stringify(x)).join('\n').slice(0, 900)); assert.equal(S.length, 4, '四個人都收到'); console.log('公告', D('world/meta').ann, '頻道', ['wei', 'shu', 'wu'].map(f => D('chat/' + f).m.slice(-1)[0].x)); assert.ok(D('world/meta').ann.sp);
  const au = () => D('world/auction'); assert.equal(au().l.length, 5); assert.deepEqual(au().l.slice(0, 4).map(x => [x.n, x.s]), old.l.map(x => [x.n, x.s]), '原本四場不變'); const sp = au().l[4]; assert.equal(R.hm(sp.s) + R.hm(sp.e), '19:3021:00'); assert.equal(sp.p, 1500);
  a = n0(); await run('19:31:05'); assert.equal(n0(), a, '只通知一次');
  r = await act('u1', 'bid', { i: 4, v: 1400 }); assert.ok(/至少要 1,500/.test(r.err)); r = await act('u1', 'bid', { i: 4, v: 1500 }); assert.ok(!r.err, r.err); assert.equal(D('players/u1').coin, 18500);
  r = await act('u2', 'bid', { i: 4, v: 2000 }); assert.ok(!r.err, r.err); assert.equal(D('players/u1').coin, 20000, '被超過就退錢'); r = await act('u4', 'bid', { i: 4, v: 3000 }); assert.ok(/第 4 關/.test(r.err), r.err);
  a = n0(); await run('20:00:05'); console.log('20:00 通知', (F.sent || []).slice(a).map(x => JSON.stringify(x)).join('\n').slice(0, 420)); assert.equal(n0(), a + 3, '原本的開場通知照舊');
  r = await act('u2', 'bid', { i: 0, v: R.auMin(au().l[0]) }); assert.ok(!r.err, '領先加開的還可以標原本的：' + r.err); r = await act('u2', 'bid', { i: 1, v: 9000 }); assert.ok(r.err); await run('20:30:05'); assert.ok(au().l[0].x && au().l[0].b.u === 'u2'); r = await act('u2', 'bid', { i: 1, v: R.auMin(au().l[1]) }); assert.ok(/只能標一件/.test(r.err), '原本四場還是一晚一件'); r = await act('u1', 'bid', { i: 4, v: 5000 }); assert.ok(!r.err, r.err); r = await act('u2', 'bid', { i: 4, v: 6000 }); assert.ok(!r.err, '標到原本的還可以搶加開的：' + r.err);
  const k0 = D('players/u2').tokens; T = Date.parse('2026-12-26T20:59:50+08:00'); r = await act('u1', 'bid', { i: 4, v: 7000 }); assert.ok(!r.err, r.err); assert.equal(au().l[4].e, T + 20e3, '最後 20 秒延長'); r = await act('u2', 'bid', { i: 4, v: 8000 }); assert.ok(!r.err, r.err);
  a = n0(); await run('21:01:05'); assert.ok(au().l[4].x); assert.equal(D('players/u2').tokens, k0 + 100, '拿到 100 張'); assert.equal(D('players/u1').coin, 20000); console.log('落槌', (F.sent || []).slice(a).map(x => JSON.stringify(x)).join('\n').slice(0, 300)); await run('21:02:05'); assert.equal(D('world/meta').ann, null, '公告收掉');
  await run('21:30:05'); await run('22:01:05'); assert.ok(au().done && au().l.every(x => x.x)); const nx = R.auRoll(au(), Date.parse('2026-12-27T00:01:00+08:00')); assert.equal(nx.l.filter(x => !x.sp).length, 4, '明天恢復四場'); assert.equal(R.hm(nx.t0), '20:00');
  assert.ok(!F.logs.some(x => x[0] === 'error'), JSON.stringify(F.logs.filter(x => x[0] === 'error')[0])); console.log('加開的拍賣：全部通過');
})().catch(e => { console.error(e); process.exit(1); });
