/* 遊玩時數。node test/playtime.test.js */
const fs = require('fs'), path = require('path'), assert = require('assert'), F = require('./fakebase.js');
for (const f of fs.readdirSync(path.join(__dirname, '../js'))) { const b = path.join(__dirname, '../functions', f); if (fs.existsSync(b) || ['fun.js', 'gm.js'].includes(f)) fs.copyFileSync(path.join(__dirname, '../js', f), b); }
let T = Date.parse('2026-12-31T15:00:00+08:00'); Date.now = () => T; const S = 1e3, MIN = 60e3, H = 60 * MIN;
const fn = require('../functions/index.js'), R = require('../functions/rules.js'); R.bornPlayer = R.newPlayer;
const D = k => { const d = F.docs.get(k); return d && R.fsUnpack(JSON.parse(JSON.stringify(d))); }, P = u => D('players/' + u), J = x => JSON.stringify(x);
const act = (uid, op, a, v) => fn.act({ auth: { uid }, data: { op, a: a || {}, v: v == null ? null : v } }), admin = d => fn.admin({ auth: null, data: Object.assign({ pw: 'test-password' }, d) });
const tot = u => (P(u).ptm || {}).t || 0, near = (a, b, m) => assert.ok(Math.abs(a - b) < 1, `${m}：${a / 1e3} 秒，應該是 ${b / 1e3} 秒`), op = u => act(u, 'setQuiet', { on: false });
(async () => {
  await fn.tick(); for (const [i, u] of ['u1', 'u2', 'u3', 'u4'].entries()) { F.users.push({ uid: u, email: (i ? u : 'tester') + '@zhulu.game', metadata: { creationTime: new Date('2026-12-24T10:00:00Z').toUTCString() } }); await act(u, 'register', { alias: '玩家' + i, fac: ['wei', 'shu', 'wu'][i % 3] }); }
  { const m = D('world/meta'); m.gate = { on: false, allow: [] }; m.open = 1; m.ep = R.EPOCH; m.mapv = R.MAPV; m.noai = true; F.docs.set('world/meta', m); await admin({ op: 'lords', on: false }); }
  T += H; const err0 = F.logs.filter(x => x[0] === 'error').length;
  // 打開就放著看：一小時剛好一小時，離開的那一刻也算到秒
  { const s0 = T, b = tot('u1'); await act('u1', 'here'); near(tot('u1'), b, '離開很久才打開，中間不算'); while (T < s0 + H - 75 * S) { T += 75 * S; await act('u1', 'here'); } T = s0 + H; await act('u1', 'away'); near(tot('u1') - b, H, '放著看一小時'); T += 40 * S; await act('u1', 'here'); near(tot('u1') - b, H, '離開 40 秒不算'); T += 30 * S; await act('u1', 'away'); near(tot('u1') - b, H + 30 * S, '回來 30 秒有算'); T += 5 * S; await act('u1', 'away'); near(tot('u1') - b, H + 30 * S, '連說兩次我走了不會多算'); }
  // 一直操作、操作和「我在」混著來：一樣準，不會重複算
  { const s0 = T, b = tot('u2'), rnd = R.rng(3); await act('u2', 'here'); for (let i = 0; i < 400; i++) { T += Math.round(1 + rnd() * 70) * S; if (rnd() < .5) await op('u2'); else await act('u2', 'here'); } near(tot('u2') - b, T - s0, '混著來'); const x = P('u2').ptm; near(Object.values(x.d).reduce((a, c) => a + c, 0), x.t, '每天加起來等於總共'); assert.ok(Object.keys(x.d).length >= 1); }
  // 一次送好幾個操作、只回傳有變的部分：玩家那邊的資料對得起來
  { const p = P('u2'); T += 20 * S; const r = await act('u2', 'batch', { list: [{ op: 'setQuiet', a: { on: false } }, { op: 'setQuiet', a: { on: true } }] }, p.rev); assert.equal(r.outs.length, 2); const c = Object.assign({}, p, r.pd); for (const k of r.px || []) delete c[k]; assert.equal(J(c.ptm), J(P('u2').ptm)); }
  // 斷線、手機沒電：沒說再見，隔很久才回來，那一段不算
  { await act('u3', 'here'); T += 60 * S; await act('u3', 'here'); const b = tot('u3'); T += 3 * H; await op('u3'); near(tot('u3'), b, '斷線三小時不算'); T += 20 * S; await op('u3'); near(tot('u3') - b, 20 * S, '回來就接著算'); }
  // 操作失敗：手機那邊會晚一點才說「我在」，這一段還是要算
  { await act('u3', 'here'); const b = tot('u3'); T += 58 * S; await assert.rejects(act('u3', 'upgrade', { id: 'nope' })); T += 74 * S; await act('u3', 'here'); near(tot('u3') - b, 132 * S, '操作失敗也不漏'); }
  // 跨過半夜：分開記在兩天
  { T = Date.parse('2027-01-01T23:30:00+08:00'); await act('u4', 'here'); const b = tot('u4'); for (let i = 0; i < 60; i++) { T += MIN; await act('u4', 'here'); } const d = P('u4').ptm.d; near(tot('u4') - b, H, '跨日一小時'); assert.ok(Math.abs(d.d20270101 - 30 * MIN) <= MIN && Math.abs(d.d20270102 - 30 * MIN) <= MIN, J(d)); }
  // 用量：放著看一次只寫一筆、不讀；第一次打開才多讀一次；版本不動，手機不用重抓
  { const rv = P('u4').rev; F.resetStats(); T += MIN; await act('u4', 'here'); assert.deepEqual(F.stats(), { reads: 0, writes: 1 }); assert.equal(P('u4').rev, rv); F.resetStats(); await act('nobody', 'here'); assert.equal(F.stats().writes, 0); assert.ok(!D('players/nobody')); }
  // 沒有時數的舊帳號（上線那一刻大家都是）：從第一次開始記，不會把以前的也算進來
  { const p = P('u3'); delete p.ptm; F.docs.set('players/u3', R.fsPack(p)); T += 5 * H; await op('u3'); let m = P('u3').ptm; assert.deepEqual([m.s, m.t], [T, 0]); T += 50 * S; await act('u3', 'here'); assert.equal(tot('u3'), 50 * S); }
  // 只留 35 天
  { for (let i = 0; i < 40; i++) { T += 24 * H; await op('u2'); T += 30 * S; await op('u2'); } const k = Object.keys(P('u2').ptm.d); assert.ok(k.length <= 35, k.length); assert.ok(k.every(x => /^d\d{8}$/.test(x))); }
  // 管理員模式玩的是分身：分身裡的操作不會寫進真的帳號，關掉之後照常
  { await op('u1'); const b = tot('u1'); await act('u1', 'gm', { k: 'on' }); for (let i = 0; i < 6; i++) { T += 60 * S; await act('u1', 'recruit', { n: 1 }); } assert.ok(D('gm/u1')); assert.equal(tot('u1'), b); await act('u1', 'gm', { k: 'off' }); assert.equal(tot('u1'), b); await act('u1', 'here'); const c = tot('u1'); T += 60 * S; await act('u1', 'here'); near(tot('u1') - c, 60 * S, '關掉之後照常'); }
  // 後台：看得到每個人的時數、現在在不在；同學那邊的排行沒有這些
  { await act('u2', 'here'); await act('u4', 'here'); T += 10 * S; await act('u4', 'away'); const o = (await admin({ op: 'overview' })).players, x = o.find(p => p.uid === 'u2'), y = o.find(p => p.uid === 'u4'); assert.equal(x.pt.t, tot('u2')); assert.ok(x.pt.s > 0 && Object.keys(x.pt.d).every(k => /^\d{8}$/.test(k))); assert.deepEqual([x.on, y.on], [true, false]); await fn.tick(); assert.ok(!/ptm/.test(J(D('world/rank') || {})), '排行裡沒有'); }
  assert.equal(F.logs.filter(x => x[0] === 'error').length, err0);
  console.log('遊玩時數：全部通過');
})().catch(e => { console.error(e); process.exit(1); });
