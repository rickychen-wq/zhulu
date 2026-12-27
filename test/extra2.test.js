/* 12/27 深夜加開（招募令 ×1，100 起拍，23:00 落槌）：原本四場都結完帳、標記成今晚結束之後才加進去 */
delete process.env.ZL_TEST;
const fs = require('fs'), path = require('path'), assert = require('assert'), F = require('./fakebase.js');
for (const f of fs.readdirSync(path.join(__dirname, '../functions'))) { const a = path.join(__dirname, '../js', f); if (f.endsWith('.js') && fs.existsSync(a)) fs.copyFileSync(a, path.join(__dirname, '../functions', f)); }
const at = t => Date.parse(`2026-12-27T${t}+08:00`); let T = at('19:10:00'); Date.now = () => T;
const fn = require('../functions/index.js'), R = require('../functions/rules.js'), D = k => { const d = F.docs.get(k); return d && R.fsUnpack(d); }, act = (uid, op, a) => fn.act({ auth: { uid }, data: { op, a: a || {} } }).then(r => r, e => ({ err: e.message }));
(async () => {
  await fn.tick(); const U = ['u1', 'u2', 'u3']; for (const [i, u] of U.entries()) { F.users.push({ uid: u, email: u + '@zhulu.game', metadata: {} }); const r = await act(u, 'register', { alias: '玩家' + i, fac: ['wei', 'shu', 'wu'][i] }); assert.ok(!r.err, r.err); }
  const m = D('world/meta'); m.gate = { on: false, allow: [] }; m.open = 1; m.ep = R.EPOCH; m.mapv = R.MAPV; m.noai = true; F.docs.set('world/meta', m);
  const set = (u, f) => { const p = D('players/' + u); f(p); p.rev = (p.rev || 0) + 1; F.docs.set('players/' + u, R.fsPack(p)); };
  for (const u of U) set(u, p => { p.coin = 5000; p.push = ['tok-' + u]; p.seen = 0; p.trial = { s: { 1: 3, 2: 3, 3: 3, 4: 3 } }; p.gd = 99; });
  // 今晚四場已經結束：第一場 u1 得標、東西也給過了
  const old = R.auLots('2026-12-27'); old.rev = 9; old.an = 1; old.done = at('22:01:00'); old.l.forEach((L, i) => { L.x = L.e + 5e3; if (!i) L.b = { u: 'u1', a: '玩家0', f: 'wei', v: 900, t: L.e - 9e3 }; }); F.docs.set('world/auction', R.fsPack(old));
  const p0 = D('players/u1'), n0 = () => (F.sent || []).length, au = () => D('world/auction'), run = async t => { T = at(t); for (const u of U) set(u, p => { p.seen = 0; }); await fn.tick(); };
  F.logs.length = 0; let a = n0(); await run('22:36:05'); assert.equal(n0() - a, 3, '三個人各收到一則'); assert.match(JSON.stringify(F.sent[a]), /加開拍賣.*招募令 ×1.*100 銅幣起拍，23:00 落槌/); assert.ok(D('world/meta').ann.sp); console.log(D('world/meta').ann.text);
  assert.equal(au().l.length, 5); assert.ok(!au().done); assert.deepEqual(au().l.slice(0, 4).map(x => [x.n, x.x, x.b && x.b.u]), old.l.map(x => [x.n, x.x, x.b && x.b.u]), '原本四場不變'); const S = au().l[4]; assert.deepEqual([S.r.tokens, S.p, R.hm(S.e)], [1, 100, '23:00']);
  a = n0(); await run('22:37:05'); assert.equal(n0(), a, '只通知一次');
  let r = await act('u1', 'bid', { i: 4, v: 90 }); assert.match(r.err, /至少要 100/); r = await act('u1', 'bid', { i: 4, v: 100 }); assert.ok(!r.err, '標過原本的也能出價 ' + r.err); r = await act('u2', 'bid', { i: 4, v: 300 }); assert.ok(!r.err, r.err); assert.equal(D('players/u1').coin, p0.coin, '被超過就全退');
  T = at('22:59:50'); r = await act('u3', 'bid', { i: 4, v: 500 }); assert.ok(!r.err); assert.equal(au().l[4].e, T + 20e3); const k3 = D('players/u3').tokens, k1 = D('players/u1').tokens;
  await run('23:01:05'); assert.ok(au().l[4].x && au().done); assert.equal(D('players/u3').tokens, k3 + 1, '得標的人剛好拿到 1 張'); assert.equal(D('players/u1').tokens, k1, '前面得標的不會再領一次'); assert.deepEqual([D('players/u2').coin, D('players/u3').coin], [5000, 4500]);
  await run('23:02:05'); assert.equal(D('world/meta').ann, null, '公告收掉'); await run('23:05:05'); assert.equal(D('players/u3').tokens, k3 + 1);
  assert.equal(R.auRoll(au(), Date.parse('2026-12-28T00:01:00+08:00')).l.length, 4, '明天恢復四場'); assert.ok(!F.logs.some(x => x[0] === 'error')); console.log('深夜加開：全部通過');
})().catch(e => { console.error(e); process.exit(1); });
