/* 儲值商城：買東西、餘額、兌換碼、後台送新台幣，還有傳說兵器的機率。node test/cash.test.js */
process.env.ZL_TEST = '1';
const F = require('./fakebase.js'), assert = require('assert'), fs = require('fs'), path = require('path');
for (const f of ['rules', 'tactics', 'engine', 'trial', 'gear', 'plot', 'siege', 'story', 'lords', 'daily', 'meet', 'arena', 'boss', 'pact', 'fame', 'auction', 'trend', 'social', 'festival', 'policy', 'keep', 'begin', 'mind', 'cash', 'fun', 'gm']) fs.copyFileSync(path.join(__dirname, '../js', f + '.js'), path.join(__dirname, '../functions', f + '.js'));
const fn = require('../functions/index.js'), R = require('../functions/rules.js'); R.bornPlayer = R.newPlayer;
const D = k => { const d = F.docs.get(k); return d && R.fsUnpack(JSON.parse(JSON.stringify(d))); }, P = u => D('players/' + u);
const act = (uid, op, a) => fn.act({ auth: { uid }, data: { op, a, v: null } }), admin = d => fn.admin({ auth: null, data: Object.assign({ pw: 'test-password' }, d) });
let id = 0; const k = () => 'k' + (++id);
(async () => {
  for (const [u, a, f] of [['u1', '玩家一', 'wei'], ['u2', '玩家二', 'shu'], ['u3', '玩家三', 'wu']]) await act(u, 'register', { alias: a, fac: f });

  /* ---------- 商品和幣值 ---------- */
  assert.equal(new Set(R.CASH.map(x => x.id)).size, R.CASH.length);
  for (const it of R.CASH) {
    assert.ok(Number.isInteger(it.v) && it.v > 0 && fs.existsSync(path.join(__dirname, '../assets/item', it.im + '.webp')), it.id);
    const n = it.r.tokens ? it.r.tokens * R.TWD.token : it.r.coin ? it.r.coin / R.TWD.coin : 0, ex = it.ex ? it.ex * (it.r.tokens ? R.TWD.token : 1 / R.TWD.coin) : 0; if (n) assert.ok(Math.abs(n - ex - it.v) <= R.TWD.token / 2, `${it.id} 的價錢和「多送」對得上幣值`);
    if (it.r.coin) assert.ok(it.r.coin / R.SHOP.find(x => x.id === 'token').price * R.TWD.token < it.v * 1.2, '買銅幣再去商店換招募令，不會比直接買划算');
  }

  /* ---------- 買東西 ---------- */
  await assert.rejects(act('u1', 'cashBuy', { id: 't2', k: k() }), /不夠，還差 150 元/); assert.ok(!P('u1').twd && !P('u1').cz, '沒錢買不到，也不會留下紀錄');
  await admin({ op: 'give', uid: 'u1', twd: 400, text: '測試' }); assert.equal(P('u1').twd, 400); assert.equal(P('u1').gift.r.twd, 400);
  const t0 = P('u1').tokens, c0 = P('u1').coin; let r = (await act('u1', 'cashBuy', { id: 't2', k: 'same' })).out; assert.deepEqual([r.left, P('u1').twd, P('u1').tokens], [250, 250, t0 + 10]);
  r = (await act('u1', 'cashBuy', { id: 't2', k: 'same' })).out; assert.ok(r.dup); assert.deepEqual([P('u1').twd, P('u1').tokens], [250, t0 + 10], '同一筆單號重送，不會再扣一次');
  await act('u1', 'cashBuy', { id: 'c2', k: k() }); assert.deepEqual([P('u1').twd, P('u1').coin], [100, c0 + 3000]);
  const b0 = P('u1').bag; await act('u1', 'cashBuy', { id: 'm1', k: k() }); assert.deepEqual([P('u1').twd, P('u1').bag.spd60, P('u1').bag.spd15], [0, (b0.spd60 || 0) + 4, (b0.spd15 || 0) + 4]);
  await assert.rejects(act('u1', 'cashBuy', { id: 'c1', k: k() }), /還差 30 元/); assert.equal(P('u1').cz.v, 400); assert.equal(P('u1').cz.l.length, 3);
  for (const a of [{ id: 'xx', k: 'a' }, { id: '__proto__', k: 'a' }, { k: 'a' }, {}, { id: 'c1' }, { id: 'c1', k: '--' }]) await assert.rejects(act('u1', 'cashBuy', a), /沒有這個商品|訂單不完整|參數不對/);
  await assert.rejects(act('u1', 'cashBuy', { id: 'c1', k: 'z', v: 0, twd: 999 }), /不夠/, '價錢只看伺服器的'); for (const n of [-5, 0, 'x', NaN, .5]) await assert.rejects(act('u1', 'cashBuy', { id: 'c1', k: 'z', n }), /數量不對|參數不對/);
  await admin({ op: 'give', uid: 'u2', twd: 150 }); const two = await Promise.allSettled([act('u2', 'cashBuy', { id: 't2', k: k() }), act('u2', 'cashBuy', { id: 't2', k: k() })]); assert.deepEqual(two.map(x => x.status).sort(), ['fulfilled', 'rejected']); assert.equal(P('u2').twd, 0, '同時按兩筆，錢只夠一筆就只成功一筆');
  for (let i = 0; i < 9; i++) { await admin({ op: 'give', uid: 'u2', twd: 100 }); await act('u2', 'cashBuy', { id: 'm4', k: k() }); } await admin({ op: 'give', uid: 'u2', twd: 100 }); assert.ok(P('u2').cz.k.length <= 6 && P('u2').cz.l.length <= 12, '紀錄不會一直變大');
  const L = { list: [{ op: 'cashBuy', a: { id: 'm4', k: 'b1' } }, { op: 'cashBuy', a: { id: 'm4', k: 'b2' } }] }; const q = await act('u2', 'batch', L); assert.equal(q.outs.length, 1); assert.match(q.err.msg, /不夠/); assert.equal(P('u2').twd, 0);

  /* ---------- 單買選數量、指定買武將、兵器、戰法：不限次數，也不會白花錢 ---------- */
  {
    await act('u5', 'register', { alias: '玩家五', fac: 'wei' }); const me = () => P('u5'), buy = (id, n, kk) => act('u5', 'cashBuy', { id, n, k: kk || k() }), S = x => fs.existsSync(path.join(__dirname, '../assets', x)), fund = n => admin({ op: 'give', uid: 'u5', twd: n });
    // 價目表：他 12/30 談好的價錢
    const PRICE = { t0: 15, c0: 1, s1: 8, s2: 25, s3: 13, s4: 13, s5: 13, s6: 13, s7: 10, s8: 35, s9: 12, s10: 22, s11: 15, s12: 15, box: 80 }; for (const i in PRICE) assert.equal(R.cashOf(i).v, PRICE[i], i); assert.deepEqual(R.CASHV, { gen5: 750, gen4: 130, gear6: 600, gear5: 500, tacS: 210, tacA: 90 });
    assert.deepEqual([R.cashOf('t0').r, R.cashOf('c0').r, R.cashOf('s9').r, R.cashOf('s10').r, R.cashOf('s11').r], [{ tokens: 1 }, { coin: 20 }, { tp: 20 }, { xt: 10 }, { bp: 1 }]);
    const cnt = t => R.cashPicks(t).reduce((o, x) => { o[x.v] = (o[x.v] || 0) + 1; return o; }, {}); assert.deepEqual([cnt('gen'), cnt('gear'), cnt('tac')], [{ 750: 15, 130: 23 }, { 600: 39, 500: 9 }, { 210: 16, 90: 23 }]);
    for (const x of R.cashPicks('gear')) assert.ok(S(`gear/l/${x.i}.webp`), x.id); for (const x of R.cashPicks('tac')) assert.ok(S(`tac/${x.i}.webp`), x.id); for (const t of R.PLOT_IDS) assert.ok(S(`plot/${t}.webp`), t);
    for (const i of ['gen:zhoucang', 'gen:nobody', 'gen:__proto__', 'gen:constructor', 'gear:c0', 'gear:hubao_w', 'tac:g_guanyu', 'tac:y_guanyu', 'gen:', 'gen:lubu:x', 'tac:toString']) assert.equal(R.cashOf(i), null, i);
    await fund(9999); await fund(9999); let o = me(), t = o.twd, sp = 0; const paid = v => { sp += v; const p = me(); assert.equal(p.twd, t - sp); assert.equal(p.cz.v, sp, '累積儲值照算'); return p; };
    let r = (await buy('t0', 7)).out; assert.deepEqual([r.n, r.r.tokens, paid(105).tokens], [7, 7, o.tokens + 7]); assert.deepEqual([me().cz.l[0].n, me().cz.l[0].v], [7, 105]);
    await buy('c0', 1234); assert.equal(paid(1234).coin, (o.coin || 0) + 24680); await buy('t2', 3); assert.equal(paid(450).tokens, o.tokens + 37, '組合包也能一次買好幾包'); for (let i = 0; i < 12; i++) await buy('s1', 1); assert.equal(paid(96).bag.spd15, ((o.bag || {}).spd15 || 0) + 12, '同一樣想買幾次都行');
    for (const [i, b] of [['s2', 'spd60'], ['s3', 'grain'], ['s4', 'wood'], ['s5', 'iron'], ['s6', 'stone'], ['s7', 'bookS'], ['s8', 'bookL']]) { const z = (me().bag || {})[b] || 0; await buy(i, 2); assert.equal(paid(PRICE[i] * 2).bag[b], z + 2, i); }
    for (const [i, f, n] of [['s9', 'tp', 20], ['s10', 'xt', 10], ['s11', 'bp', 1]]) { const z = me()[f] || 0; await buy(i, 3); assert.equal(paid(PRICE[i] * 3)[f], z + 3 * n, i); }
    // 錦囊：最多帶五張，帶滿就不給買，也不會扣錢
    r = (await buy('s12', 5)).out; assert.equal(r.r.plots.length, 5); assert.equal(R.plotN(paid(75)), 5); await assert.rejects(buy('s12', 1), /最多帶 5 張/); paid(0); F.docs.get('players/u5').pl.n = { fire: 3 }; await assert.rejects(buy('s12', 3), /只能再買 2 張/); await buy('s12', 2); paid(30);
    // 武將：新的加入，已經有的多一份將魂
    const has = me().gens.lubu; assert.ok(!has); r = (await buy('gen:lubu')).out; assert.deepEqual(r.r, { gen: 'lubu' }); assert.equal(paid(750).gens.lubu.n, 1); r = (await buy('gen:lubu')).out; assert.deepEqual(r.r, { gen: 'lubu', soul: 1 }); assert.equal(paid(750).gens.lubu.n, 2); await buy('gen:zhaoyun', 1, 'zy'); assert.ok(paid(130).gens.zhaoyun); r = (await buy('gen:zhaoyun', 1, 'zy')).out; assert.ok(r.dup); assert.equal(paid(0).gens.zhaoyun.n, 1, '重送同一筆不會多一份'); await assert.rejects(buy('gen:lubu', 2), /一次最多買 1 份/);
    // 兵器：傳說可以重複買，神器一種只能有一件
    const g = b => Object.values(me().gear || {}).filter(x => x.b === b).length; await buy('gear:yuxi'); await buy('gear:yuxi'); assert.equal(g('yuxi'), 2); paid(1000); await buy('gear:s_lubu'); paid(600); await assert.rejects(buy('gear:s_lubu'), /已經有這件神器/); paid(0); assert.equal(Object.values(me().gear).find(x => x.b === 's_lubu').s, 1);
    r = (await buy('box', 4)).out; paid(320); assert.ok(r.r.gear.length === 4 && r.r.gear.every(b => R.GEAR[b].set)); const G = F.docs.get('players/u5').gear, n0 = Object.keys(G).length; for (let i = n0; i < R.GEAR_MAX - 1; i++) G['z' + i] = { b: 'c0', l: 0 }; await assert.rejects(buy('box', 2), /只放得下 1 件/); await buy('box', 1); paid(80); for (const i of ['box', 'gear:yuxi']) await assert.rejects(buy(i, 1), /兵器庫滿了/); paid(0);
    // 戰法：學過的不給買
    const S0 = R.cashPicks('tac').find(x => x.v === 210).i, A0 = R.cashPicks('tac').find(x => x.v === 90).i; for (const [i, v] of [[S0, 210], [A0, 90]]) { assert.ok(!me().tac[i]); await buy('tac:' + i); assert.equal(paid(v).tac[i], 1); await assert.rejects(buy('tac:' + i), /已經會了/); paid(0); }
    await assert.rejects(buy('t0', 100), /一次最多買 99 份/); await assert.rejects(buy('t4', 99), /還差/); paid(0); assert.ok(me().cz.l.length <= 12 && me().cz.k.length <= 6);
    await admin({ op: 'edit', uid: 'u5', set: { twd: 0 } }); for (const i of ['gen:caocao', 't0', 'c0']) await assert.rejects(buy(i, 1), /不夠/);
  }

  /* ---------- 兌換碼 ---------- */
  await assert.rejects(admin({ op: 'codeNew', r: {} }), /要送什麼/); await assert.rejects(admin({ op: 'codeNew', r: { tokens: 1 }, code: 'a!' }), /3 到 16/); await assert.rejects(fn.admin({ data: { pw: 'wrong-password', op: 'codeNew', r: { twd: 9 } } }), /密碼錯誤/);
  const A = (await admin({ op: 'codeNew', r: { twd: 300, tokens: 5, bag: { bookL: 2, nope: 9 }, hack: 1 }, x: '第一組' })).k; assert.match(A, /^[A-HJ-NP-Z2-9]{8}$/); assert.deepEqual((await admin({ op: 'codes' })).l[0].r, { twd: 300, tokens: 5, bag: { bookL: 2 } });
  const g0 = P('u1'); r = (await act('u1', 'redeem', { c: ' ' + A.slice(0, 4).toLowerCase() + '-' + A.slice(4) })).out; assert.equal(r.left, 300); assert.deepEqual([P('u1').twd, P('u1').tokens, P('u1').bag.bookL], [300, g0.tokens + 5, (g0.bag.bookL || 0) + 2]);
  await assert.rejects(act('u1', 'redeem', { c: A }), /已經換過了/); assert.deepEqual([P('u1').twd, P('u1').tokens], [300, g0.tokens + 5], '同一組不能換兩次');
  const dbl = await Promise.allSettled([act('u2', 'redeem', { c: A }), act('u2', 'redeem', { c: A })]); assert.deepEqual(dbl.map(x => x.status).sort(), ['fulfilled', 'rejected']); assert.equal(P('u2').twd, 300, '連點兩下也只給一次'); assert.equal(D('admin/codes').c[A].n, 2);
  const B = (await admin({ op: 'codeNew', r: { coin: 500 }, code: '跨年 快樂', max: 1, days: 1 })).k; assert.equal(B, '跨年快樂'); await assert.rejects(admin({ op: 'codeNew', r: { coin: 1 }, code: '跨年快樂' }), /已經有了/);
  await act('u1', 'redeem', { c: '跨年快樂' }); await assert.rejects(act('u2', 'redeem', { c: '跨年快樂' }), /被換完了/);
  const C = (await admin({ op: 'codeNew', r: { coin: 500 }, days: 1 })).k; F.docs.get('admin/codes').c[C].end = Date.now() - 1; await assert.rejects(act('u1', 'redeem', { c: C }), /過期/);
  await admin({ op: 'codeOff', code: A, off: true }); await assert.rejects(act('u3', 'redeem', { c: A }), /沒有這組/); await admin({ op: 'codeOff', code: A, off: false }); await act('u3', 'redeem', { c: A }); assert.equal(P('u3').twd, 300);
  await admin({ op: 'codeDel', code: C }); await assert.rejects(admin({ op: 'codeDel', code: C }), /找不到/); await assert.rejects(admin({ op: 'codeOff', code: '__proto__' }), /找不到/);
  for (const c of ['', 'CONSTRUCTOR', '__proto__', 'NOPE1234', null, { a: 1 }]) await assert.rejects(act('u1', 'redeem', { c }), /先輸入|沒有這組|參數不對/);
  for (let i = 0; i < 14; i++) await act('u3', 'redeem', { c: 'GUESS' + i }).catch(() => {}); await assert.rejects(act('u3', 'redeem', { c: A }), /打錯太多次/); await assert.rejects(act('u1', 'redeem', { c: A }), /已經換過了/, '別人不受影響');
  assert.ok(!JSON.stringify(await act('u1', 'redeem', { c: (await admin({ op: 'codeNew', r: { tp: 5 }, code: 'ONLYME' })).k })).includes(A.slice(0, 8) + '":{"r"'), '不會把其他代碼帶出去');
  assert.match(fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8'), /match \/\{path=\*\*\} \{\s*allow read, write: if false/, '玩家讀不到 admin/codes');

  /* ---------- 後台調整、復原、換季 ---------- */
  await admin({ op: 'edit', uid: 'u3', set: { twd: 1000 }, tell: 1 }); assert.equal(P('u3').twd, 1000); assert.equal(P('u3').gift.r.twd, 700);
  const g = (await admin({ op: 'alog' })).l.find(x => x.u === 'u3' && x.k === 'edit'); await admin({ op: 'undo', id: g.id }); assert.equal(P('u3').twd, 300);
  await admin({ op: 'give', uid: 'all', twd: 50 }); assert.deepEqual(['u1', 'u2', 'u3'].map(u => P(u).twd), [350, 350, 350]); assert.equal((await admin({ op: 'overview' })).players.find(x => x.uid === 'u1').twd, 350);
  { const ps = { u1: P('u1') }; R.settleSeason(ps, { t: {} }, { season: R.newSeason(null, Date.now()) }, Date.now(), R.rng(3)); assert.equal(ps.u1.twd, 350, '換季之後新台幣還在'); }

  /* ---------- 累積獎勵：到門檻才能領、只能領一次、只有好看 ---------- */
  {
    await act('u4', 'register', { alias: '玩家四', fac: 'shu' }); const go = id => act('u4', 'cashGift', { id }), cz = () => R.czState(P('u4')).map(x => x.ready ? 'r' : x.got ? 'g' : '-').join('');
    assert.deepEqual(R.CZ.map(x => x.v), [150, 500, 990, 3000]); assert.equal(Math.max(...R.CASH.map(x => x.v)), 990, '買一包最大的剛好到第三階');
    for (const x of R.CZ) { assert.ok(R.FAME[x.id].n === x.n && R.FRAMES[x.id].n === x.f && R.FAME_IDS.includes(x.id) && R.FRAME_IDS.includes(x.id)); for (const d of ['fr', 'fame']) assert.ok(fs.existsSync(path.join(__dirname, `../assets/${d}/${x.id}.webp`)), d + x.id); }
    assert.equal(new Set(R.FAME_IDS.map(i => R.FAME[i].n)).size, 40); assert.equal(new Set(R.FRAME_IDS.map(i => R.FRAMES[i].n)).size, 16);
    await assert.rejects(go('cz1'), /還差 150 元/); await admin({ op: 'give', uid: 'u4', twd: 2000 }); await assert.rejects(go('cz1'), /還差 150 元/, '拿到新台幣不算，要花掉才算'); assert.equal(cz(), '----');
    for (let i = 0; i < 4; i++) await act('u4', 'cashBuy', { id: 't1', k: k() }); await assert.rejects(go('cz1'), /還差 30 元/); await act('u4', 'cashBuy', { id: 't1', k: 'last' }); assert.equal(cz(), 'r---', '剛好 150 元就能領'); await act('u4', 'cashBuy', { id: 't1', k: 'last' }); assert.equal(P('u4').cz.v, 150, '重送同一筆不會多算');
    // 名號頁、一鍵領取、頭像框頁都不能繞過去，也不會送出名號的招募令
    await assert.rejects(act('u4', 'fame', { id: 'cz1' }), /累積獎勵/); await assert.rejects(act('u4', 'frame', { id: 'cz1' }), /累積獎勵/); await assert.rejects(act('u4', 'fameSet', { id: 'cz1' }), /還沒有/); await act('u4', 'fameAll').catch(e => assert.match(e.message, /沒有可以領/)); assert.ok(!(P('u4').fa || {}).cz1);
    const strip = p => { const o = JSON.parse(JSON.stringify(p)); for (const f of ['fr', 'fa', 'cz', 'rev', 'seen', 'out']) delete o[f]; return o; }, b4 = P('u4'); assert.equal((await go('cz1')).out.id, 'cz1'); const af = P('u4');
    for (const f of ['twd', 'tokens', 'coin', 'tp', 'bp', 'xt', 'mr', 'bag', 'gens', 'gear']) assert.deepEqual(af[f], b4[f], f + ' 不會變'); assert.deepEqual(Object.keys(strip(af)).sort(), Object.keys(strip(b4)).sort()); assert.ok(af.fr.cz1 && af.fa.cz1 && af.cz.g.cz1 && af.cz.v === 150 && !af.avf && !af.nm, '不會自己換上');
    await assert.rejects(go('cz1'), /已經領過/); await assert.rejects(go('cz2'), /還差 350 元/); assert.equal(cz(), 'g---');
    await act('u4', 'frame', { id: 'cz1' }); await act('u4', 'fameSet', { id: 'cz1' }); const c = R.cardOf(P('u4'), {}); assert.deepEqual([c.v, c.n], ['cz1', 'cz1'], '聊天和排行看得到');
    await act('u4', 'cashBuy', { id: 'c4', k: k() }); assert.equal(cz(), 'grr-'); const dbl = await Promise.allSettled([go('cz3'), go('cz3')]); assert.deepEqual(dbl.map(x => x.status).sort(), ['fulfilled', 'rejected'], '連點兩下只領一次'); await go('cz2'); assert.equal(cz(), 'ggg-'); await assert.rejects(go('cz4'), /還差 1860 元/);
    const bt = await act('u4', 'batch', { list: [{ op: 'cashGift', a: { id: 'cz3' } }, { op: 'cashGift', a: { id: 'cz4' } }] }); assert.ok(bt.err); assert.ok(!P('u4').fr.cz4);
    for (const x of ['', 'cz9', '__proto__', 'dragon', null, { a: 1 }]) await assert.rejects(go(x), /沒有這個獎勵|參數不對/); await assert.rejects(act('u4', 'cashGift', { id: 'cz4', v: 9999, cz: { v: 9999 } }), /還差|參數不對/, '金額只看伺服器的');
    { const ps = { u4: P('u4') }; R.settleSeason(ps, { t: {} }, { season: R.newSeason(null, Date.now()) }, Date.now(), R.rng(3)); const p = ps.u4; assert.ok(p.cz.v === 1140 && p.cz.g.cz3 && p.fr.cz3 && p.fa.cz3 && p.avf === 'cz1', '換季之後都還在'); }
  }

  /* ---------- 傳說兵器 5% ---------- */
  for (const city of [1, 2, 3]) { const rnd = R.rng(40 + city); let n = 0; for (let i = 0; i < 40000; i++) { const b = R.gearDrop({ lv: 8, terr: '平原', city }, rnd); assert.ok(b); if (R.GEAR[b].q === 5) n++; else assert.equal(R.GEAR[b].set, 'bazhen'); } assert.ok(Math.abs(n / 40000 - 0.05) < 0.005, `城池等級 ${city}：${n / 400}%`); }
  console.log('儲值商城測試通過');
})().catch(e => { console.error(e); process.exit(1); });
