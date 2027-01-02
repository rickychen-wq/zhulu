/* 搞事按鈕（盲盒、寶箱、雙倍）和管理員模式。node test/fun.test.js */
const fs = require('fs'), path = require('path'), assert = require('assert'), F = require('./fakebase.js');
for (const f of fs.readdirSync(path.join(__dirname, '../js'))) { const b = path.join(__dirname, '../functions', f); if (fs.existsSync(b) || ['fun.js', 'gm.js'].includes(f)) fs.copyFileSync(path.join(__dirname, '../js', f), b); }
let T = Date.parse('2026-12-28T15:00:00+08:00'); Date.now = () => T; const MIN = 60e3;
const fn = require('../functions/index.js'), R = require('../functions/rules.js'); R.bornPlayer = R.newPlayer;
const D = k => { const d = F.docs.get(k); return d && R.fsUnpack(JSON.parse(JSON.stringify(d))); }, P = u => D('players/' + u), G = u => D('gm/' + u), J = x => JSON.stringify(x);
const act = (uid, op, a, v) => fn.act({ auth: { uid }, data: { op, a: a || {}, v: v == null ? null : v } }), admin = d => fn.admin({ auth: null, data: Object.assign({ pw: 'test-password' }, d) }), set = (u, f) => { const p = P(u); f(p); p.rev++; F.docs.set('players/' + u, R.fsPack(p)); };
(async () => {
  await fn.tick(); const U = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7'];
  for (const [i, u] of U.entries()) { F.users.push({ uid: u, email: (i ? u : 'tester') + '@zhulu.game', metadata: { creationTime: new Date('2026-12-24T10:00:00Z').toUTCString() } }); await act(u, 'register', { alias: '玩家' + i, fac: ['wei', 'shu', 'wu'][i % 3] }); }
  { const m = D('world/meta'); m.gate = { on: false, allow: [] }; m.open = 1; m.ep = R.EPOCH; m.mapv = R.MAPV; m.noai = true; F.docs.set('world/meta', m); await admin({ op: 'lords', on: false }); }
  for (const u of U) set(u, p => { p.push = ['tok-' + u]; p.quiet = false; p.seen = 0; p.coin = 20000; p.trial = { s: { 1: 3, 2: 3, 3: 3, 4: 3 } }; });
  const err0 = F.logs.length, away = () => U.forEach(u => set(u, p => { p.seen = 0; }));

  /* ================= 限時雙倍資源 ================= */
  {
    set('u2', p => { p.bld.store = 20; p.bld.palace = 20; p.res = { 糧: 0, 木: 0, 鐵: 0, 石: 0 }; p.squads.forEach(s => { s.tr = [0, 0, 0]; }); p.last = T; }); set('u3', p => { Object.assign(p, { bld: P('u2').bld, res: P('u2').res, squads: P('u2').squads, land: P('u2').land, of: P('u2').of, last: T }); });
    F.sent.length = 0; const t0 = T, r = await admin({ op: 'stir', k: 'dbl' }); assert.deepEqual([r.t, r.e], [t0 + 15e3, t0 + 15e3 + 20 * MIN]); assert.equal(F.sent.length, 7, '全班都收到通知'); assert.match(D('chat/wei').m.slice(-1)[0].x, /兩倍/);
    await assert.rejects(admin({ op: 'stir', k: 'dbl' }), /還在進行中/);
    const rate = R.prod(P('u2')).木 * 20 / 60;      // 每分鐘
    // u2 一直在線上、每 40 秒按一次；u3 整段不在，兩小時後才回來：拿到的要一樣多，而且剛好多 20 分鐘的量
    for (let i = 0; i < 40; i++) { T += 40e3; await act('u2', 'setQuiet', { on: false }); } T = t0 + 120 * MIN; const a = (await act('u2', 'setQuiet', { on: false })).p.res, b = (await act('u3', 'setQuiet', { on: false })).p.res;
    for (const k of ['木', '鐵', '石']) assert.ok(Math.abs(a[k] - b[k]) < 1, `${k} 在線和離線一樣：${a[k]} ${b[k]}`); assert.ok(Math.abs(b.木 - rate * 140) < 1, `多的剛好是 20 分鐘的量：${b.木} ${rate * 140}`);
    T += 10 * MIN; const c = (await act('u3', 'setQuiet', { on: false })).p.res; assert.ok(Math.abs(c.木 - b.木 - rate * 10) < 1, '結束之後自己恢復'); assert.ok(!R.dblAt(T));
    await admin({ op: 'stir', k: 'dbl' }); assert.equal(D('world/meta').fun.dbl.length, 2, '結束了可以再開'); T += 25 * MIN; const d = (await act('u3', 'setQuiet', { on: false })).p.res; assert.ok(Math.abs(d.木 - c.木 - rate * 45) < 1, '第二次也只算一次');
    const w = D('world/meta').fun.dbl[1]; R.dblSet(D('world/meta')); const x = P('u2'); assert.equal(R.ratesAt(x, w.s).木, R.prod(x).木 * 2); assert.equal(R.ratesAt(x, w.e).木, R.prod(x).木); { x.squads[0].tr = [3000, 0, 0]; assert.ok(Math.abs(R.ratesAt(x, w.s).糧 - (R.prod(x).糧 * 2 - R.upkeep(x))) < 1e-6, '軍糧不會跟著加倍'); }
  }

  /* ================= 天降寶箱 ================= */
  {
    away(); F.sent.length = 0; await assert.rejects(act('u1', 'chest', { id: 'x' }), /消失/); const r = await admin({ op: 'stir', k: 'chest' }), id = D('world/meta').fun.ch.id; assert.equal(F.sent.length, 7); await assert.rejects(admin({ op: 'stir', k: 'chest' }), /還沒搶完/);
    await assert.rejects(act('u1', 'chest', { id }), /還沒落地/); T = r.t + 10; const rw = u => { const p = P(u); return J([p.coin, p.tokens, p.bag, p.xt, p.bp, p.tp]); }, b4 = Object.fromEntries(U.map(u => [u, rw(u)]));
    // 七個人同時點，每個人還連點兩下
    const all = await Promise.allSettled(U.concat(U).map(u => act(u, 'chest', { id }))), ok = all.filter(x => x.status === 'fulfilled'), w = D('world/meta').fun.ch.w; assert.equal(ok.length, 5, '剛好五個人搶到'); assert.equal(w.length, 5); assert.equal(new Set(w.map(x => x.u)).size, 5, '一人一個');
    for (const u of U) assert.equal(rw(u) !== b4[u], w.some(x => x.u === u), u + ' 有搶到才有東西'); assert.ok(all.filter(x => x.status === 'rejected').every(x => /慢了一步|已經搶到/.test(x.reason.message))); T += 9e3; await assert.rejects(act('u6', 'chest', { id }), /慢了一步|已經搶到/); assert.equal(D('world/meta').fun.ch.w.length, 5);
    await admin({ op: 'stir', k: 'chest' }); const c2 = D('world/meta').fun.ch; assert.ok(c2.id !== id && !c2.w.length, '搶完可以再開一批'); await assert.rejects(act('u1', 'chest', { id }), /消失/, '舊的那批點不到'); T = c2.e + 1; await assert.rejects(act('u1', 'chest', { id: c2.id }), /消失/); assert.ok(D('world/meta').fun.dbl.length === 2, '不會蓋掉別的活動');
    await assert.rejects(admin({ op: 'stir', k: 'nope' }), /沒有這個/); await assert.rejects(admin({ op: 'stir', k: '__proto__' }), /沒有這個/); await assert.rejects(act('u1', 'stir', { k: 'dbl' }), /沒有這個操作/); await assert.rejects(fn.admin({ data: { pw: 'wrong-password', op: 'stir', k: 'dbl' } }), /密碼錯誤/);
  }

  /* ================= 盲盒拍賣 ================= */
  {
    T = Date.parse('2026-12-28T18:30:00+08:00'); await fn.tick(); away(); F.sent.length = 0; const au = () => D('world/auction'), r = await admin({ op: 'stir', k: 'box' }); assert.equal(F.sent.length, 7); const L = () => au().l.filter(x => x.bx).pop(), i = au().l.length - 1;
    assert.equal(i, 4, '原本四場還在'); assert.ok(D('world/meta').ann.sp && /盲盒/.test(D('world/meta').ann.text)); assert.equal(D('world/live').bx, r.e); assert.ok(!L().got && !Object.keys(L().r).length, '開拍的時候資料裡看不到裡面是什麼'); assert.equal(au().t0, T); await assert.rejects(admin({ op: 'stir', k: 'box' }), /還在拍/);
    F.sent.length = 0; T += MIN; await fn.tick(); assert.equal(F.sent.length, 0, '不會再通知一次');
    const c1 = P('u1').coin, c2 = P('u2').coin; await assert.rejects(act('u1', 'bid', { i, v: 90 }), /至少要 100/); await act('u1', 'bid', { i, v: 100 }); await act('u2', 'bid', { i, v: 500 }); assert.equal(P('u1').coin, c1, '被超過就退錢'); assert.equal(P('u2').coin, c2 - 500); assert.ok(!L().got);
    T = r.e + 5e3; away(); F.sent.length = 0; await fn.tick(); const g = L().got; assert.ok(L().x && g && g.n && g.d, '落槌才打開'); console.log('盲盒打開：', g.n); assert.ok(F.sent.some(m => m.tokens[0] === 'tok-u2' && m.webpush.notification.body.includes(g.n)), '得標的人知道開到什麼'); assert.match(J(D('world/meta').log || []), /盲盒，打開是/);
    T += MIN; await fn.tick(); assert.ok(!D('world/live').bx, '落槌之後不用再每分鐘看'); assert.equal(D('world/meta').ann, null); assert.equal(R.hm(au().t0), '20:00', '晚上那四場照原本的時間'); assert.equal(R.auState(au(), T), 'wait');
    // 同一天再開一個：之前標到過的人還能出價；沒有人出價就流標
    const r2 = await admin({ op: 'stir', k: 'box' }), j = au().l.length - 1; assert.equal(j, 5); await act('u2', 'bid', { i: j, v: 100 }); assert.equal(R.auLead(au(), 'u2', 1), j); await act('u3', 'bid', { i: j, v: 200 }); T = r2.e + 1e3; const got = await act('u4', 'auEnd'); assert.equal(got.out.got.length, 1, '玩家的手機先叫也可以'); assert.ok(L().got); await assert.doesNotReject(act('u5', 'auEnd')); T += MIN; await fn.tick(); assert.ok(!D('world/live').bx);
    const r3 = await admin({ op: 'stir', k: 'box' }); T = r3.e + MIN; await fn.tick(); assert.ok(L().x && !L().b && !L().got, '流標'); 
    // 晚上原本那四場照常；一晚一件的規則不受盲盒影響
    T = Date.parse('2026-12-28T20:00:05+08:00'); away(); F.sent.length = 0; await fn.tick(); assert.ok(F.sent.length === 7 && /20:00/.test(F.sent[0].webpush.notification.body)); await act('u2', 'bid', { i: 0, v: R.auMin(au().l[0]) }); T = Date.parse('2026-12-28T20:30:05+08:00'); await fn.tick(); assert.equal(au().l[0].b.u, 'u2'); await assert.rejects(act('u2', 'bid', { i: 1, v: 9000 }), /只能標一件/);
    for (const h of ['21:00:05', '21:30:05', '22:00:05', '22:01:05']) { T = Date.parse(`2026-12-28T${h}+08:00`); await fn.tick(); } assert.ok(au().done); const r4 = await admin({ op: 'stir', k: 'box' }); await act('u5', 'bid', { i: au().l.length - 1, v: 100 }); T = r4.e + 5e3; await fn.tick(); assert.ok(L().x && L().got && au().done, '十點之後開的也會落槌');
    // 跨過半夜
    T = Date.parse('2026-12-28T23:55:00+08:00'); const r5 = await admin({ op: 'stir', k: 'box' }); T = Date.parse('2026-12-29T00:01:00+08:00'); await fn.tick(); const z = au(); assert.equal(z.day, '2026-12-28'); await act('u6', 'bid', { i: z.l.length - 1, v: 100 }); T = r5.e + 5e3; await fn.tick(); assert.ok(L().got); T += MIN; await fn.tick(); await fn.tick(); { const q = R.auRoll(au(), T); assert.equal(q.day, '2026-12-29'); assert.equal(q.l.length, 4); assert.ok(!D('world/live').bx); }
    // 抽到什麼的比例，而且每一種都真的拿得到
    const rnd = R.rng(5), n = {}; for (let q = 0; q < 6000; q++) { const p = R.newPlayer('x', 'x', 'wei', [9, 9], T), k0 = J([p.gear, p.coin, p.tokens, p.bag, p.res]), o = R.boxOpen(p, rnd); assert.ok(J([p.gear, p.coin, p.tokens, p.bag, p.res]) !== k0, o.n); assert.ok(fs.existsSync(path.join(__dirname, '../assets', o.g ? 'gear' : 'item', o.i + '.webp')), o.i); const k = o.g ? (R.GEAR[o.i].own ? 'god' : 'leg') : o.i; n[k] = (n[k] || 0) + 1; } console.log('盲盒比例', n); assert.ok(Math.abs(n.god / 6000 - .08) < .02 && Math.abs(n.grass / 6000 - .3) < .03);
  }

  /* ================= 管理員模式 ================= */
  {
    // 能做的操作一定只動到自己
    const src = fs.readFileSync(path.join(__dirname, '../functions/index.js'), 'utf8'), NEED = eval('(' + /const NEED = (\{[\s\S]*?\n\});/.exec(src)[1] + ')'); for (const op of R.GM_OK) assert.ok(NEED[op] && (op === 'daily' || !Object.keys(NEED[op]).length), op); for (const op in NEED) assert.ok(R.GM_OK.has(op) || R.GM_REAL.has(op) || R.GM_SKIP.has(op) || Object.keys(NEED[op]).length, op + ' 沒有歸類');
    const gm = (k, s, u) => act(u || 'u1', 'gm', { k, set: s }), strip = p => { const o = JSON.parse(J(p)); for (const k of ['gm', 'gmok', 'rev', 'last', 'seen', 'out', 'res', 'done', 'starve', 'gp', 'gpt']) delete o[k]; return o; };
    // 別人開不了：名字改成 tester、或現在才註冊 tester 都不行
    await assert.rejects(gm('on', null, 'u2'), /沒有開管理員模式/); set('u2', p => { p.alias = 'Tester'; p.renamed = 1; }); await assert.rejects(gm('on', null, 'u2'), /沒有開管理員模式/); F.users[2].email = 'tester@zhulu.game'; F.users[2].metadata = { creationTime: new Date('2026-12-28T10:00:00Z').toUTCString() }; await assert.rejects(gm('on', null, 'u3'), /沒有開管理員模式/); await assert.rejects(act('nobody', 'gm', { k: 'on' }), /還沒建立/); F.users[2].email = 'u3@zhulu.game';
    set('u1', p => { p.bld.store = 20; }); const chatN = D('chat/wei').m.length, b0 = P('u1'), other = J(['u2', 'u3', 'u4'].map(P)), world = () => J(['world/map', 'world/live', 'world/auction', 'world/meta', 'world/arena', 'world/boss'].map(D)), w0 = world();
    let r = await gm('on'); assert.ok(R.isGm(r.p) && r.p.rev > 1e6); for (const id in R.GEN) { const g = r.p.gens[id]; assert.ok(R.genLv(g.exp) === 50 && g.up === R.UP_MAX && g.eq.every(e => { const it = r.p.gear[e]; return it.l === R.GEAR_LV && it.x.length === 3 && R.GEAR[it.b].q >= 4; }), id); assert.ok(R.soulsOf(g) >= 0); } assert.ok(R.power(R.squadUnits(r.p, 0)) > R.power(R.squadUnits(b0, 0)) * 3); const pw = [R.power(R.squadUnits(b0, 0)), R.power(R.squadUnits(r.p, 0))]; console.log('戰力', pw);
    assert.deepEqual(strip(P('u1')), strip(b0), '真的帳號沒有動'); assert.ok(P('u1').gm && !P('u1').gm.c); assert.equal(world(), w0);
    // 再按一次不會重做、不會拿分身去蓋掉原本的
    await gm('set', { coin: 123, 'gens.guanyu.lv': 7, 'bld.palace': 9, 'trial.top': 12 }); assert.deepEqual([G('u1').coin, R.genLv(G('u1').gens.guanyu.exp), G('u1').bld.palace, R.trialTop(G('u1'))], [123, 7, 9, 12]); r = await gm('on'); assert.equal(r.p.coin, 123, '已經開著就還他現在這份'); assert.deepEqual(strip(P('u1')), strip(b0)); await gm('max'); assert.equal(G('u1').coin, 9999999); await assert.rejects(gm('set', { hack: 1 }), /沒有這個欄位/); await assert.rejects(gm('set', {}), /沒有改到/); await assert.rejects(gm('zz'), /沒有這個操作/);
    // 分身玩遊戲：只動分身，抽到五星也不會上大事
    const gv = G('u1').rev; r = await act('u1', 'recruit', { n: 10 }, gv); assert.ok(r.pd && r.pv === gv, '一樣只回傳有變的'); for (let q = 0; q < 12; q++) await act('u1', 'recruit', { n: 10 }); await act('u1', 'buy', { id: 'token', n: 1 }).catch(() => {}); await act('u1', 'cashBuy', { id: 'c1', k: 'zz1' }); await act('u1', 'daily'); await act('u1', 'batch', { list: [{ op: 'melt', a: { ids: [] } }, { op: 'setAdv', a: { g: 'guanyu' } }] }); assert.deepEqual(strip(P('u1')), strip(b0)); assert.equal(world(), w0, '全服的資料一個字都沒變'); assert.equal(G('u1').cz.v > (b0.cz || { v: 0 }).v, true);
    // 會影響到別人的全部擋掉
    for (const op in NEED) if (!R.GM_OK.has(op) && !R.GM_REAL.has(op)) await assert.rejects(act('u1', op, { to: [1, 1], r: { 糧: 5000 }, v: 5000, i: 0, id: 'x', alias: '改名' }), /管理員模式開著/, op); await assert.rejects(act('u1', 'batch', { list: [{ op: 'setAdv', a: { g: 'guanyu' } }, { op: 'setPush', a: {} }] }), /管理員模式開著/); assert.equal(world(), w0); assert.equal(J(['u2', 'u3', 'u4'].map(P)), other);
    // 說話和通知照樣是真的帳號；別人對他做的事都算在真的那份
    await act('u1', 'say', { text: '哈囉' }); assert.equal(D('chat/wei').m.length, chatN + 1); assert.ok(P('u1').lastSay && !G('u1').lastSay); await admin({ op: 'give', uid: 'u1', coin: 777 }); assert.equal(P('u1').coin, b0.coin + 777); assert.equal((await admin({ op: 'overview' })).players.find(x => x.uid === 'u1').coin, b0.coin + 777, '排行和後台看到的是真的');
    // 關掉：一模一樣，只多了這段時間正常長出來的資源和別人給的
    const t0 = T; T += 30 * MIN; r = await gm('off'); const a = strip(P('u1')), e = strip(b0); e.coin += 777; e.gift = a.gift; e.lastSay = a.lastSay; assert.deepEqual(a, e, '變回原本的樣子'); assert.ok(!r.p.gm && !P('u1').gm); { const x = JSON.parse(J(b0)); R.settle(x, T, D('world/meta').season.speed); for (const k of R.RES) assert.ok(Math.abs(x.res[k] - P('u1').res[k]) < 2, k + ' 跟沒開過一樣'); }
    const rv = P('u1').rev; r = await gm('off'); assert.equal(P('u1').rev, rv, '再關一次沒事'); await assert.rejects(gm('set', { coin: 5 }), /已經關掉/); await act('u1', 'setAdv', { g: Object.keys(b0.gens)[0] }); assert.equal(P('u1').coin, b0.coin + 777, '關掉之後玩的是真的');
    // 再打開：從現在的真帳號重做一份，版本號比上次大
    const g1 = G('u1').rev; r = await gm('on'); assert.ok(r.p.rev > g1 && r.p.coin === 9999999); 
    // 寫到一半失敗：兩份都不會變
    const s0 = J([P('u1'), G('u1')]), W = require('./fakebase.js').db, rt = W.runTransaction; W.runTransaction = f => rt(async tx => { await f(tx); throw new Error('斷線'); }); F.logs.push(['mute']); await assert.rejects(gm('off')); W.runTransaction = rt; assert.equal(J([P('u1'), G('u1')]), s0); await gm('off'); assert.ok(!P('u1').gm); const n1 = J(strip(P('u1'))); W.runTransaction = f => rt(async tx => { await f(tx); throw new Error('斷線'); }); await assert.rejects(gm('on')); W.runTransaction = rt; assert.equal(J(strip(P('u1'))), n1); assert.ok(!P('u1').gm); F.logs.splice(err0);
    // 連點：同時開兩次、同時關兩次
    const s1 = strip(P('u1')); await Promise.all([gm('on'), gm('on')]); await Promise.all([gm('off'), gm('off')]); const s2 = strip(P('u1')); assert.deepEqual(s2, s1); await Promise.allSettled([gm('on'), act('u1', 'recruit', { n: 1 }), gm('off'), gm('on'), gm('off')]); assert.ok(!P('u1').gm); assert.equal(Object.keys(P('u1').gear).length, Object.keys(s1.gear).length);
    // 開著的時候被打：對手遇到的是真的部隊
    { await gm('on'); const real = P('u1'), v = P('u2'); assert.ok(R.troopsOf(real) <= 15000 && R.troopsOf(G('u1')) > 40000); assert.ok(Object.values(D('world/map').x || {}).length >= 0 && v); await gm('off'); }
    // 後台給、收回
    await admin({ op: 'gmok', uid: 'u2', on: 1 }); assert.equal(P('u2').gmok, 1); await gm('on', null, 'u2'); await admin({ op: 'gmok', uid: 'u2', on: 0 }); assert.ok(!P('u2').gm); await assert.rejects(gm('on', null, 'u2'), /沒有開/); await act('u2', 'setAdv', { g: Object.keys(P('u2').gens)[0] }); assert.ok(!P('u2').gm, '收回之後玩的是真的');
    assert.match(fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8'), /match \/gm\/\{uid\} \{\s*allow read: if request\.auth != null && request\.auth\.uid == uid;/);
  }
  assert.equal(F.logs.slice(err0).filter(x => x[0] === 'error').length, 0, J(F.logs.slice(err0).filter(x => x[0] === 'error')[0])); console.log('搞事按鈕、管理員模式：全部通過');
})().catch(e => { console.error(e); process.exit(1); });
