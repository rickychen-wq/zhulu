/* 貢品的規則測試。node test/gong.test.js */
const R = require('../js/rules.js'), assert = require('assert'), T0 = Date.parse('2027-01-11T08:00:00+08:00'), D = 864e5;
const mk = (u, f) => { const p = R.newPlayer(u, u, f, [20, 20], T0); p.last = T0; return p; }, meta = nx => ({ kp: { shu: 20 }, nx, pol: {} });
{ R.npUse(meta({})); assert.equal(R.kpMax(), 20); assert.equal(R.kpNeed({ lv: 20, n: 3 }) , R.kpNeed({ lv: 20, n: 3 })); const p = mk('a', 'shu'); R.settle(p, T0 + D, 1); assert(!p.gp); }
const M = meta({ gong: T0 }); R.npUse(M); assert.equal(R.kpMax(), 25);
/* 產量：每一國大主堡旁邊三格一塊地 40 */
{ const p = mk('a', 'shu'), all = []; for (let c = 0; c < R.COLS; c++) for (let r = 0; r < R.ROWS; r++) all.push(R.key(c, r)); const F = n => all.find(k => { const o = R.gpTile(k); return o.wu === n && Object.keys(o).length === 1; }); p.land = [F(40), F(8)]; p.gpt = T0; assert.equal(R.gpRate(p).wu, 48); R.settle(p, T0 + D, 1); assert.equal(R.gpHave(p, 'wu'), 48); R.settle(p, T0 + D * 1.5, 1); assert.equal(R.gpHave(p, 'wu'), 72); }
/* 三國產量一樣多，不會因為水和山吃虧 */
{ const t = { wei: 0, shu: 0, wu: 0 }; for (let c = 0; c < R.COLS; c++) for (let r = 0; r < R.ROWS; r++) { const o = R.gpTile(R.key(c, r)); if (R.wall(c, r)) assert.equal(Object.keys(o).length, 0); for (const f in o) t[f] += o[f]; } assert.equal(t.wei, t.shu); assert.equal(t.shu, t.wu); assert.equal(t.wu, 3310); }
/* 三角：每一國都有一個 5 一個 3，隔週對調 */
for (const w of [0, 1]) for (const f of ['wei', 'shu', 'wu']) { const l = ['wei', 'shu', 'wu'].map(k => R.gpK(f, k, T0 + w * 7 * D)); assert.deepEqual(l.slice().sort(), [1, 3, 5]); for (const k of ['wei', 'shu', 'wu']) if (k !== f) assert.equal(R.gpK(f, k, T0) + R.gpK(f, k, T0 + 7 * D), 8); }
/* 捐：20 級收貢品、收到升級；資源不收 */
{ const p = mk('a', 'shu'), kd = { shu: { lv: 20, xp: 0, n: 3, t: {}, log: [] } }, C = { now: T0, p, kd, meta: M, chat: { m: [] }, others: {}, rnd: Math.random }; p.res = { 糧: 1e8, 木: 0, 鐵: 0, 石: 0 }; assert.throws(() => R.ops.keepGive(C, { r: { 糧: 1e6 } }), /只收貢品/); assert.equal(R.kpNeed(kd.shu), 14000); p.gp = { wei: 5000, shu: 100, wu: 5000 }; assert.throws(() => R.ops.keepGong(C, { r: { wei: 6000 } }), /不夠/); const o = R.ops.keepGong(C, { r: { wei: 2000, wu: 2000 } }); assert.equal(o.v, 16000); assert.equal(o.lv, 21); assert.equal(kd.shu.xp, 2000); assert.equal(p.gp.wei, 3000); assert(o.mr <= 40); }
/* 19 升 20：多的資源不會變成貢品分數 */
{ const p = mk('a', 'shu'), kd = { shu: { lv: 19, xp: 0, n: 3, t: {}, log: [] } }; p.res = { 糧: 9e8, 木: 0, 鐵: 0, 石: 0 }; const o = R.ops.keepGive({ now: T0, p, kd, meta: M, chat: { m: [] } }, { r: { 糧: 9e8 } }); assert.equal(o.lv, 20); assert.equal(kd.shu.xp, 0); }
/* 搶、寄 */
{ const p = mk('a', 'shu'), q = mk('b', 'wei'); q.gp = { wei: 1000, shu: 3, wu: 0 }; assert.deepEqual(R.gpRaid(p, q), { wei: 150 }); assert.equal(q.gp.wei, 850); const C = () => ({ now: T0, p, others: { b: q }, meta: M }); p.gp.wei = 2000; const o = R.ops.post(C(), { u: 'b', k: 'gp', g: 'wei', n: 100 }); assert.equal(o.got, 90); const o2 = R.ops.post(C(), { u: 'b', k: 'gp', g: 'wei', n: 1000 }); assert.equal(o2.got, 650); assert.throws(() => R.ops.post(C(), { u: 'b', k: 'gp', g: 'x', n: 1 }), /沒有這種/); assert.throws(() => R.ops.post(C(), { u: 'b', k: 'gp', g: 'wei', n: -5 }), /多少/); }
R.npUse({}); console.log('貢品規則測試通過');
