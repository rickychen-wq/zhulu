/* 伺服器測試：在記憶體裡的假 Firebase 上跑 functions/index.js。node test/server.test.js */
process.env.ZL_TEST = '1';
const F = require('./fakebase.js'), assert = require('assert');
const fs = require('fs'), path = require('path');
for (const f of ['rules', 'tactics', 'engine', 'trial', 'gear', 'plot', 'siege', 'story', 'lords', 'daily', 'meet', 'arena', 'boss', 'pact', 'fame', 'auction', 'trend', 'social', 'festival', 'policy', 'keep', 'begin', 'mind', 'cash', 'fun', 'gm']) fs.copyFileSync(path.join(__dirname, '../js', f + '.js'), path.join(__dirname, '../functions', f + '.js'));
const fn = require('../functions/index.js'), R = require('../functions/rules.js');
const born = R.bornPlayer; R.bornPlayer = R.newPlayer;      // 測試用有底子的角色，全部是零的新角色在最後面測
const trendOf = R.trendOf; R.trendOf = () => 'none';      // 今日大勢每天不同，會讓數字變來變去，這裡先關掉
/** 照手機的做法呼叫：帶著手上那份的版本號去，伺服器只回傳有變的欄位，補回去要跟資料庫裡的一模一樣 */
const D = k => { const d = F.docs.get(k); return d && R.fsUnpack(d); };      // 資料庫裡存的是轉換過的格式，看的時候還原
let deltas = 0; const act = async (uid, op, a) => {
  const b = uid && D('players/' + uid), old = b ? JSON.parse(JSON.stringify(b)) : null, r = await fn.act({ auth: uid ? { uid } : null, data: { op, a, v: old ? old.rev || 0 : null } });
  if (r && r.pd) { assert.equal(r.pv, old.rev || 0); r.p = Object.assign({}, old, r.pd); r.px.forEach(k => { delete r.p[k]; }); assert.deepEqual(r.p, D('players/' + uid), op + ' 合併後要跟資料庫一樣'); deltas++; } return r;
};
const admin = d => fn.admin({ auth: null, data: Object.assign({ pw: 'test-password' }, d) });
/** 地圖在資料庫裡是壓縮格式：測試要改的時候先解開，改完自動存回去 */
const M = () => R.unpackMap(D('world/map')) || { t: {} };
const map = () => { const m = M(), save = () => F.docs.set('world/map', R.packMap(m)), deep = o => (o && typeof o === 'object' ? new Proxy(o, { get: (t, k) => deep(t[k]), set: (t, k, v) => { t[k] = v; save(); return true; }, deleteProperty: (t, k) => { delete t[k]; save(); return true; } }) : o); return deep(m.t); };
(async () => {
  assert.equal((await fn.act({ auth: null, data: { op: 'ping' } })).ok, 1, '保溫不用登入');
  await assert.rejects(act(null, 'build', { id: 'farm' }), /請先登入/);
  await assert.rejects(act('u1', 'constructor', {}), /沒有這個操作/);
  await assert.rejects(act('u1', 'resolve', {}), /沒有這個操作/);   // 內部操作不能從外面呼叫

  /* ---------- 維護模式 ---------- */
  for (const [u, a, f] of [['u1', 'ADMIN', 'wei'], ['u2', '玉米', 'shu'], ['u3', '寶子', 'wu']]) await act(u, 'register', { alias: a, fac: f });
  assert.equal(D('world/meta').season.days, R.SEASON_DAYS); D('world/meta').ep = R.EPOCH;      // 歸零留到最後面才測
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

  /* ---------- 後台幫忘記密碼的人重設：太短不行、密碼錯不行、諸侯不行；回傳和紀錄裡都不能出現新密碼 ---------- */
  { const n0 = F.logs.length, NEW = 'temp-pass-88'; if (!F.users.some(u => u.uid === 'u2')) F.users.push({ uid: 'u2', email: 'corn@zhulu.game', metadata: {} });
    await assert.rejects(admin({ op: 'userPw', uid: 'u2', newPw: '123' }), /6 到 32/); await assert.rejects(admin({ op: 'userPw', uid: 'nobody', newPw: NEW }), /找不到/);
    await assert.rejects(admin({ pw: 'wrong-password', op: 'userPw', uid: 'u2', newPw: NEW }), /密碼錯誤/); assert.notEqual(F.users.find(u => u.uid === 'u2').pw, NEW);
    const r = await admin({ op: 'userPw', uid: 'u2', newPw: NEW }), u = F.users.find(x => x.uid === 'u2'); assert.equal(u.pw, NEW); assert.equal(r.acct, u.email.replace('@zhulu.game', '')); assert.ok(!JSON.stringify(r).includes(NEW));
    assert.ok(!JSON.stringify(F.logs.slice(n0)).includes(NEW), '紀錄裡沒有密碼'); assert.ok(![...F.docs.values()].some(d => JSON.stringify(d).includes(NEW)), '資料庫裡沒有密碼'); }

  /* ---------- 回應直接帶最新資料，版本號會增加 ---------- */
  const r1 = await act('u1', 'daily'); assert.ok(r1.p.rev > 0 && r1.p.tokens === D('players/u1').tokens);
  const m0 = D('world/map').rev; await act('u1', 'refill', { i: 0 }).catch(() => {}); assert.equal(D('world/map').rev, m0, '不相關的操作不會寫地圖');
  F.resetStats(); await act('u1', 'buy', { id: 'spd15', n: 1 }); assert.ok(F.stats().reads <= 2 && F.stats().writes === 1, '簡單操作最多 1 讀 1 寫：' + JSON.stringify(F.stats()));

  /* ---------- 批次：前面成功的算數，失敗的停下來 ---------- */
  { const c0 = D('players/u1').coin, r = await act('u1', 'batch', { list: [{ op: 'buy', a: { id: 'bookS', n: 1 } }, { op: 'buy', a: { id: 'nope' } }, { op: 'buy', a: { id: 'bookS', n: 1 } }] });
    assert.equal(r.err.i, 1); assert.equal(D('players/u1').coin, c0 - 200); await assert.rejects(act('u1', 'batch', { list: [{ op: 'march', a: {} }] }), /沒有這個操作/); }

  /* ---------- 招募、傳承、裝戰法 ---------- */
  const u1 = () => D('players/u1');
  /* ---------- 後台直接調整：改什麼就是什麼、範圍外的擋下來、留紀錄、可以復原、會跳出來告訴玩家 ---------- */
  { const n0 = F.logs.length, q0 = u1(), coin0 = q0.coin, tk0 = q0.tokens, rev0 = q0.rev, no = Object.keys(R.GEN).find(g => !q0.gens[g] && R.GEN[g].s === 5);
    await assert.rejects(admin({ op: 'edit', uid: 'u1', set: { 'gens.nobody.own': 1 } }), /沒有這個欄位/); await assert.rejects(admin({ op: 'edit', uid: 'u1', set: { ['gens.' + no + '.up']: 3 } }), /先送給他/);
    await assert.rejects(admin({ op: 'edit', uid: 'u1', set: { __proto__x: 1 } }), /沒有這個欄位/); await assert.rejects(admin({ op: 'edit', uid: 'u1', set: { 'uid': 'x' } }), /沒有這個欄位/); await assert.rejects(admin({ op: 'edit', uid: 'u1', set: {} }), /沒有改到/); await assert.rejects(admin({ op: 'edit', uid: 'zz', set: { coin: 1 } }), /找不到/);
    const r = await admin({ op: 'edit', uid: 'u1', tell: 1, text: '測試', set: { ['gens.' + no + '.own']: 1, ['gens.' + no + '.up']: 3, ['gens.' + no + '.lv']: 30, coin: coin0 + 500, 'open.arena': 1, ['gear.+.s_' + (R.GEAR['s_' + no] ? no : 'guanyu')]: 1, 'tac.shuiyan': 4 } }), q = u1();
    assert.equal(q.gens[no].up, 3); assert.equal(R.genLv(q.gens[no].exp), 30); assert.equal(R.soulsOf(q.gens[no]), 0); assert.equal(q.coin, coin0 + 500); assert.ok(R.arOpen(q)); assert.equal(q.tac.shuiyan, 4); assert.ok(q.rev > rev0); assert.deepEqual(q.gift.r.gens, [no]); assert.equal(q.gift.r.coin, 500); assert.equal(typeof r.p.push, 'number', '推播代碼不帶出去');
    const L = (await admin({ op: 'alog', uid: 'u1' })).l[0]; assert.equal(L.k, 'edit'); assert.ok(L.ch.some(c => c[0] === 'gens.' + no + '.own')); q.coin -= 200; await admin({ op: 'undo', id: L.id }); const z = u1(); assert.ok(!z.gens[no]); assert.equal(z.coin, coin0 - 200, '復原是扣回多給的，他自己花掉的不管'); assert.ok(!R.opn(z, 'arena')); assert.ok(!z.tac.shuiyan); await assert.rejects(admin({ op: 'undo', id: L.id }), /已經復原過/); await assert.rejects(admin({ op: 'undo', id: 'x/y' }), /不能復原/);
    await admin({ op: 'give', uid: 'u1', tokens: 5, text: '補償' }); const G = (await admin({ op: 'alog' })).l[0]; assert.deepEqual(G.ch, [['tokens', tk0, tk0 + 5]]); await admin({ op: 'undo', id: G.id }); assert.equal(u1().tokens, tk0); await admin({ op: 'give', uid: 'all', coin: 10 }); await assert.rejects(admin({ op: 'undo', id: (await admin({ op: 'alog' })).l[0].id }), /不能復原/);
    const w = await admin({ op: 'player', uid: 'u1' }); assert.equal(w.p.alias, 'ADMIN'); assert.ok(Array.isArray(w.rep)); assert.ok(!JSON.stringify(w.rep).includes('"bt"')); const ov = (await admin({ op: 'overview' })).players.find(x => x.uid === 'u1'); assert.ok(ov.g && ov.trial >= 0 && ov.face);
    await act('u1', 'build', { id: 'farm' }).catch(e => assert.match(e.message, /不足|佇列|升級|最高|主城府/)); assert.equal(F.logs.slice(n0).filter(x => x[0] === 'error').length, 0); }
  await admin({ op: 'give', uid: 'u1', tokens: 200, coin: 50000 });
  for (let i = 0; i < 12; i++) await act('u1', 'recruit', { n: 10, b: R.bannersAt(Date.now())[0].id });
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
  const to = [...R.frontier(p, M())].map(R.unkey).map(k => R.tile(...k)).filter(t => !t.city && !M().t[R.key(t.c, t.r)] && !t.poi).sort((a, b) => a.lv - b.lv)[0];
  const mr = await act('u1', 'march', { i: 0, to: [to.c, to.r] }); assert.ok(mr.live.m[mr.out.id]); assert.equal(mr.p.squads[0].st, 'out');
  D('world/live').m[mr.out.id].t1 = Date.now() - 5; const sy = await act('u1', 'sync'); assert.equal(sy.out.resolved, 1);
  const reps = [...F.docs.keys()].filter(k => k.startsWith('players/u1/reports/')); assert.equal(reps.length, 1);
  const rep = D(reps[0]), bt = R.unpackBattle(rep); if (process.env.V) console.log(JSON.stringify(rep).slice(0, 900)); assert.ok(bt.log.length >= 2 && bt.stat.length === 2 && rep.guard); assert.ok(JSON.stringify(rep).length < 60000, '戰報太大 ' + JSON.stringify(rep).length);

  /* ---------- AI 諸侯進場、行動；打真人會預警 ---------- */
  await fn.tick(); const ais = () => [...F.docs.entries()].filter(([k, x]) => k.startsWith('players/') && x && x.ai && x.squads).map(x => x[1]); assert.ok(ais().length >= 9, '諸侯數量 ' + ais().length);
  for (const f of ['wei', 'shu', 'wu']) assert.ok(ais().filter(x => x.fac === f).length >= 2, f + ' 有諸侯');
  assert.ok(!('bench' in D('world/meta')) && D('admin/ai').bench, '玩家平均進度不公開');
  for (let i = 0; i < 6; i++) { ais().forEach(x => { x.aiNext = 1; }); await fn.tick(); Object.values(D('world/live').m).forEach(m => { if (m.ph === 'go') m.t1 = Date.now() - 1; }); }
  assert.equal([...F.docs.keys()].filter(k => /^players\/ai_.*\/reports/.test(k)).length, 0, '諸侯不存戰報');
  // 把一位諸侯的主城搬到 u1 旁邊：劫掠
  const foe = ais().find(x => x.fac !== 'wei'), hk = Object.keys(map()).find(k => map()[k].h && map()[k].o === foe.uid), q1 = u1();
  const near = R.nbrs(...R.unkey(hk)).map(x => R.key(...x)).filter(k => !map()[k] || !map()[k].h)[0]; if (map()[near]) { const o = D('players/' + map()[near].o); o.land = o.land.filter(x => x !== near); }
  map()[near] = { o: 'u1', f: 'wei', a: 'ADMIN' }; q1.land.push(near); q1.squads[0].st = 'home'; q1.squads[0].m = null; q1.squads[0].tr = [30000, 30000, 30000]; q1.bld.palace = 6; q1.res.糧 = 1e8; map()[hk].np = Date.now() + 1e6;
  const S = D('world/meta').season; S.warn = 0.01; const day = R.curfew(Date.now()); await admin({ op: 'season', speed: 100 });
  if (!day) {
    await assert.rejects(act('u1', 'march', { i: 0, to: R.unkey(hk) }), /新手保護/); delete map()[hk].np; foe.res = { 糧: 90000, 木: 90000, 鐵: 90000, 石: 90000 };
    const rd = await act('u1', 'march', { i: 0, to: R.unkey(hk) }); assert.ok(rd.live.m[rd.out.id].raid && rd.live.m[rd.out.id].v === foe.uid); D('world/live').m[rd.out.id].t1 = Date.now() - 1; await act('u1', 'sync');
    const rr = [...F.docs.keys()].filter(k => k.startsWith('players/u1/reports/')).map(D).find(r => r.kind === 'raid'); assert.ok(rr && rr.win && rr.stolen.糧 > 1000, '劫掠成功 ' + JSON.stringify([rr && rr.win, rr && rr.stolen])); assert.ok(map()[hk].rs > Date.now()); assert.ok(u1().mr > 0 && rr.q);
    u1().squads[0].st = 'home'; u1().squads[0].m = null; await assert.rejects(act('u1', 'march', { i: 0, to: R.unkey(hk) }), /剛被劫掠過/);
    // 換 u2 打 u1 的地：u1 收到敵襲預警（上課時段會先收著）
    u1().push = ['tok']; const p2 = D('players/u2'), open = k => !R.tile(...R.unkey(k)).no, nb = R.nbrs(...u1().home).map(x => R.key(...x)).find(k => !map()[k] && open(k)) || near; if (!u1().land.includes(nb)) { u1().land.push(nb); map()[nb] = { o: 'u1', f: 'wei', a: 'ADMIN' }; }
    const n2 = R.nbrs(...R.unkey(nb)).map(x => R.key(...x)).find(k => k !== R.key(...u1().home) && !(map()[k] || {}).h && open(k)); if (map()[n2]) { const o = D('players/' + map()[n2].o); if (o) o.land = o.land.filter(x => x !== n2); } map()[n2] = { o: 'u2', f: 'shu', a: '玉米' }; p2.land.push(n2); delete map()[R.key(...u1().home)].np; p2.squads[0].tr = [9000, 9000, 9000]; p2.res.糧 = 1e8;
    u1().seen = 0; F.sent.length = 0; const mw = await act('u2', 'march', { i: 0, to: R.unkey(nb) }); assert.ok(F.sent.length === 1 || u1().pqn === 1, '有預警'); if (F.sent.length) assert.match(F.sent[0].webpush.notification.title, /敵襲/);
    assert.ok(!(map()[R.key(...p2.home)] || {}).np, '主動攻擊就結束自己的新手保護'); D('world/live').m[mw.out.id].t1 = Date.now() - 1; await act('u1', 'sync'); assert.equal(D('world/live').m[mw.out.id].ph, 'back', '守方也能觸發結算');
    if (!u1().land.includes(nb)) assert.ok(u1().foes.u2.n >= 1, '記仇');
    u1().pq = [{ t: 1, x: '失守 甲' }, { t: 2, x: '守住 乙' }]; u1().pqn = 2; u1().quiet = false; u1().seen = 0; F.sent.length = 0; await fn.tick(); assert.ok(F.sent.some(x => /發生了 2 件事/.test(x.webpush.notification.title)) && u1().pqn === 0, '收著的通知合併成一則');
  }
  /* ---------- 兵器 ---------- */
  { await admin({ op: 'give', uid: 'u1', bp: 60, xt: 200, mr: 500, coin: 20000 }); const g0 = u1(); g0.res.鐵 = 9e4; assert.ok(Object.keys(g0.gear).length >= 3, '有起手兵器');
    const f1 = await act('u1', 'forge', { b: 's_xiahoudun' }); g0.squads.forEach(s => { s.st = 'home'; }); await act('u1', 'wear', { g: 'xiahoudun', id: f1.out.id }); assert.equal(u1().gens.xiahoudun.eq[1], f1.out.id);
    const up = await act('u1', 'gearUp', { id: f1.out.id }); assert.equal(up.out.ok, true); assert.equal(u1().gear[f1.out.id].l, 1); await act('u1', 'meritBuy', { id: 'bp' }); await act('u1', 'meritBuy', { id: 'box' }); await assert.rejects(act('u1', 'meritBuy', { id: 'box' }), /今天換完了/);
    await assert.rejects(act('u1', 'gearUp', { id: 'nope' }), /找不到這件兵器/); await act('u1', 'batch', { list: [{ op: 'gearLock', a: { id: f1.out.id } }, { op: 'wearBest', a: { g: 'yuejin' } }] }); assert.equal(u1().gear[f1.out.id].k, 1); }
  /* ---------- 錦囊 ---------- */
  if (!R.curfew(Date.now())) { const q = u1(); q.pl = { n: { borrow: 2, feint: 1, empty: 1 }, t: Date.now(), k: 0 }; const hk2 = R.key(...D('players/u2').home); D('players/u2').res = { 糧: 30000, 木: 30000, 鐵: 30000, 石: 30000 }; delete map()[hk2].np; await act('u1', 'plot', { c: 'empty' }); assert.ok(u1().em > Date.now()); const n0 = [...F.docs.keys()].filter(k => k.startsWith('players/u2/reports/')).length, r = await act('u1', 'plot', { c: 'borrow', to: R.unkey(hk2) }); assert.equal([...F.docs.keys()].filter(k => k.startsWith('players/u2/reports/')).length, n0 + 1, '對方也會收到一份'); if (r.out.ok) assert.ok(D('players/u2').res.糧 < 30000);
    const ft = await act('u1', 'plot', { c: 'feint', to: R.unkey(hk2) }); const fid = Object.keys(u1().fk)[0], fk = ft.live.m[fid]; assert.ok(fk && !/fake|"sq"/.test(JSON.stringify(D('world/live').m)), '公開的資料看不出是假的'); D('world/live').m[fid].t1 = Date.now() - 1; await act('u2', 'sync'); assert.ok(!D('world/live').m[fid] && !u1().fk, '假部隊到了就消失');
    // 暗度陳倉：公開的資料裡完全沒有，到了由排程或自己的手機結算
    for (const by of ['tick', 'sync']) { const w = u1(); w.sh = 1; w.res.糧 = 1e7; w.squads[0].st = 'home'; w.squads[0].m = null; w.squads[0].tr = [900, 900, 900]; const i0 = Object.keys(D('world/live').m).length, tg = R.unkey(hk2); w.land.push(R.key(tg[0] + 1, tg[1])); map()[R.key(tg[0] + 1, tg[1])] = { o: 'u1', f: 'wei', a: 'ADMIN' }; delete map()[hk2].np; delete map()[hk2].rs; w.rd = null; w.bld.palace = Math.max(w.bld.palace, 6);
      const mr = await act('u1', 'march', { i: 0, to: tg }), hid = Object.keys(u1().hm)[0]; assert.ok(hid === mr.out.id && !D('world/live').m[hid] && Object.keys(D('world/live').m).length <= i0, '公開的資料裡沒有'); assert.equal(D('admin/hid').m[hid].u, 'u1'); assert.ok(!JSON.stringify(mr.live).includes(hid));
      u1().hm[hid].t1 = D('admin/hid').m[hid].t1 = Date.now() - 1; if (by === 'tick') await fn.tick(); else { await act('u2', 'sync', { id: hid }); assert.ok(u1().hm, '別人叫不動'); await act('u1', 'sync', { id: hid }); } assert.ok(!u1().hm && !D('admin/hid').m[hid] && D('world/live').m[hid].ph === 'back', by + ' 結算完就公開'); u1().squads[0].st = 'home'; delete D('world/live').m[hid]; w.land.pop(); delete map()[R.key(tg[0] + 1, tg[1])]; }
     await assert.rejects(act('u1', 'plot', { c: 'fire', to: [1, 1] }), /沒有「火攻」/); }
  /* ---------- 攻城與集結 ---------- */
  { const now = Date.now(), C = R.CITIES.find(c => c.lv === 1), ck = R.key(C.c, C.r), nb = R.nbrs(C.c, C.r).filter(x => !R.tile(...x).city), put = (uid, f, a, x) => { const kk = R.key(...x), o = map()[kk]; if (o && !o.h) { const w = D('players/' + o.o); if (w) w.land = w.land.filter(y => y !== kk); } map()[kk] = { o: uid, f, a }; D('players/' + uid).land.push(kk); }, free = nb.filter(x => !(map()[R.key(...x)] || {}).h);
    { const o = map()[ck]; if (o) { const w = D('players/' + o.o); if (w) w.land = w.land.filter(y => y !== ck); delete map()[ck]; } }
    put('u1', 'wei', 'ADMIN', free[0]); put('u2', 'shu', '玉米', free[1]); for (const u of ['u1', 'u2']) { const q = D('players/' + u); q.res.糧 = 1e7; for (const g in q.gens) q.gens[g].exp = 9e5; q.squads.forEach((x, i) => { if (i < 2) { x.st = 'home'; x.m = null; if (!x.g[0]) x.g = Object.keys(q.gens).filter(g => !q.squads[0].g.includes(g)).slice(0, 3).concat([null, null, null]).slice(0, 3); x.tr = [40000, 40000, 40000]; } }); }
    D('world/live').ra = {}; D('world/live').ct = {}; D('players/u1').push = ['tok']; D('players/u1').seen = 0; F.sent.length = 0; const chat0 = (D('chat/wei') || { m: [] }).m.length;
    const rl = await act('u1', 'rally', { to: [C.c, C.r], i: 0, min: 5 }); assert.ok(rl.out.id && rl.live.ra[rl.out.id].n === 1); assert.ok(D('chat/wei').m.length === chat0 + 1 && D('chat/wei').m.at(-1).sys, '國家頻道有集結訊息');
    await assert.rejects(act('u2', 'march', { i: 0, ra: rl.out.id }), /自己國家/);
    ais().filter(q => q.fac === 'wei').forEach(q => { q.res.糧 = 1e6; q.squads.forEach((x, i) => { if (i < R.squadSlots(q) && x.g[0]) { x.st = 'home'; x.m = null; x.tr = x.g.map(g => g ? R.troopCap(q) : 0); } }); });
    await fn.tick(); const RA = D('world/live').ra[rl.out.id]; assert.ok(RA.ai >= 1 && RA.n >= 2, '諸侯會響應集結');
    // u2 先打一場，再把城防調到快破，讓集結打出最後一擊
    let ct = null; for (let t = 0; t < 8 && !(ct && ct.d.u2 && ct.d.u2.n > 0); t++) {      // 運氣不好會輸給守軍，就重打一場
      const x = D('players/u2').squads[0]; x.st = 'home'; x.m = null; x.tr = [40000, 40000, 40000]; D('players/u2').res.糧 = 1e7; const m2 = await act('u2', 'march', { i: 0, to: [C.c, C.r] }); D('world/live').m[m2.out.id].t1 = Date.now() - 1; await act('u2', 'sync'); ct = D('world/live').ct[ck]; }
    assert.ok(ct && ct.d.u2 && ct.d.u2.n > 0, '有記貢獻'); const coin2 = D('players/u2').coin; ct.hp = 5;
    const mine = Object.values(D('world/live').m).find(m => m.u === 'u1' && m.ra); mine.t1 = Date.now() - 1; await act('u1', 'sync'); assert.equal(map()[ck].o, 'u1', '破城換旗'); assert.ok(!D('world/live').ct[ck]);
    assert.ok(D('players/u2').coin > coin2, '別國有出力也分得到'); assert.equal(D('world/meta').log.at(-1).k, 'fall'); const rp = u => [...F.docs.keys()].filter(k => k.startsWith(`players/${u}/reports/`)).map(k => D(k)).filter(r => r.kind === 'fall'); assert.equal(rp('u1').length, 1); assert.equal(rp('u2').length, 1); assert.ok(rp('u2')[0].pc > 0 && !rp('u2')[0].win);
    u1().daily = null; const c0 = u1().coin, dl = await act('u1', 'daily'); assert.ok(dl.out.pay.n >= 1 && u1().coin >= c0 + R.DAILY.coin + 24, '國家俸祿'); await assert.rejects(act('u1', 'batch', { list: [{ op: 'daily' }] }), /沒有這個操作/); }
  /* ---------- 每日戰局 ---------- */
  { const C = R.dayMake(R.day(Date.now())); let g; const rn = R.rng(3); do { g = C.pool.slice().sort(() => rn() - .5).slice(0, 3); } while (R.costOf(g) > C.lim);
    const t = { g, tac: [C.tac.slice(0, 2), C.tac.slice(2, 4), C.tac.slice(4, 6)], fm: 'fangyuan' }, d1 = await act('u1', 'dayPlay', t); assert.ok(d1.out.v >= 0 && d1.out.rs.length === 7 && d1.out.left === 4 && d1.day.s.u1.v === d1.out.v);
    await assert.rejects(act('u1', 'dayPlay', Object.assign({}, t, { g: ['guanyu', 'lubu', 'zhouyu'] })), /只能用今天提供的武將|統御/); const d2 = await act('u1', 'dayPlay', t); assert.equal(d2.out.v, d1.out.v, '同一隊每次分數一樣'); for (let i = 0; i < 3; i++) await act('u1', 'dayPlay', t); await assert.rejects(act('u1', 'dayPlay', t), /機會用完了/);
    await assert.rejects(act('u2', 'dayPlay', t), /第 3 關就開放/); D('players/u2').bld.palace = 6; await act('u2', 'dayPlay', t); const doc = D('world/daily'); assert.equal(Object.keys(doc.s).length, 2); doc.day = '2020-01-01'; await assert.rejects(act('u3', 'dayClaim'), /沒有參加/); await act('u1', 'dayClaim'); await assert.rejects(act('u1', 'dayClaim'), /領過了/); }

  /* ---------- 修羅場 ---------- */
  { await assert.rejects(act('u1', 'asura', { g: ['xiahoudun'] }), /第 10 關就開放/); for (let i = 1; i <= 10; i++) u1().trial.s[i] = 1; const g = ['lubu', 'caocao', 'zhangliao']; u1().bld.palace = 16; g.forEach(x => { u1().gens[x] = Object.assign(u1().gens[x] || R.newGen(), { exp: 1e6 }); });
    let r = null; for (let i = 0; i < 4 && !(r && r.out.win); i++) r = await act('u1', 'asura', { g, fm: 'fengshi' }); u1().as.f = 0; assert.ok(r.as && r.as.wk === R.week(Date.now())); assert.equal(r.out.win, true, '滿級打第一層'); assert.deepEqual([u1().as.n, r.as.s.u1.n, r.out.rank], [1, 1, 1]); assert.ok(D('world/asura').s.u1 && r.out.got.length === 1); await assert.rejects(act('u1', 'asura', { g, n: 1 }), /已經通過/);
    const rv = D('world/asura').rev; u1().as.n = 60; for (let i = 0; i < 5; i++) { const x = await act('u1', 'asura', { g }); assert.equal(x.out.win, false, '第 61 層打不過'); } assert.equal(D('world/asura').rev, rv, '沒打贏不寫排行'); await assert.rejects(act('u1', 'asura', { g }), /戰敗機會用完了/);
    const doc = D('world/asura'); doc.wk = '2020-01-06'; u1().as = { wk: '2020-01-06', n: 11, d: '', f: 0, cl: '' }; const c = await act('u1', 'asClaim'); assert.deepEqual([c.out.rank, c.out.of], [1, 1]); await assert.rejects(act('u1', 'asClaim'), /領過了/); assert.equal(u1().as.n, 5, '換週從一半開始'); const co = u1().coin, z = await act('u1', 'asura', { g }); assert.equal(z.out.n, 6); assert.ok(z.out.got.length >= 1); assert.ok(u1().coin > co, '跳過的樓層獎勵一起給'); assert.equal(u1().as.sk, 0);
    // 第三章以後每天十次戰敗
    for (let i = 1; i <= 20; i++) u1().trial.s[i] = 1; const weak = [Object.keys(u1().gens).find(x => R.GEN[x].s === 3 && !g.includes(x))]; u1().gens[weak[0]].exp = 0; for (let i = 0; i < 10; i++) assert.equal((await act('u1', 'trial', { n: 21, g: weak })).out.win, false); await assert.rejects(act('u1', 'trial', { n: 21, g: weak }), /10 次戰敗機會用完了/); await act('u1', 'trial', { n: 1, g: weak }); }
  { const r = await act('u1', 'arSet', { i: 0 }); assert.ok(r.ar && r.out.r >= 1); const d = D('world/arena'); assert.ok(d.l.includes('u1') && d.u.u1.E.length && d.rev >= 1); await assert.rejects(act('u1', 'arena', { to: 'nobody', g: ['lubu'] }), /名次剛剛變了/); await assert.rejects(act('u1', 'arClaim'), /還沒報名/); }

  /* ---------- 排程、結算、後台 ---------- */
  await fn.tick(); await admin({ op: 'endSeason' }); assert.equal(u1().land.length, 0); assert.ok(u1().tac[tac], '戰法保留到下一季'); assert.ok(u1().seasonNote);
  assert.equal(ais().length, 0, '結算後諸侯離開'); await fn.tick(); assert.ok(ais().length >= 9, '新賽季諸侯再進場');
  const o = await admin({ op: 'overview' }); assert.equal(o.players.filter(x => !x.ai).length, 3); assert.equal((await admin({ op: 'lords', on: false })).ai.on, false); assert.equal(ais().length, 0, '關掉諸侯'); await admin({ op: 'lords', on: true, want: 2 }); assert.equal(ais().length, 6);
  assert.equal(D('world/map').z, 2, '地圖壓縮存檔');

  /* ---------- 換新地圖：先備份、記錄測試服投入，再搬家；玩家的東西都還在 ---------- */
  { const old = { rev: 50, t: {} }, me = u1(); [['u1', 'wei', 'ADMIN', [19, 7], 12], ['u2', 'shu', '玉米', [6, 16], 5], ['u3', 'wu', '寶子', [25, 19], 0]].forEach(([u, f, a, h, n]) => { const p = D('players/' + u); p.home = h; p.land = []; old.t[R.key(...h)] = { o: u, f, a, h: 1 }; for (let i = 0; i < n; i++) { const k = R.key(h[0] - 3 + (i % 6), h[1] + 1 + Math.floor(i / 6)); p.land.push(k); old.t[k] = { o: u, f, a }; } });
    me.squads[0].st = 'gar'; me.squads[0].at = '1,1'; const g0 = JSON.stringify(me.gens), gear0 = JSON.stringify(me.gear), coin0 = me.coin, tr0 = me.squads[0].tr.slice(); F.docs.set('world/map', old); D('world/meta').mapv = 1; await new Promise(r => setTimeout(r, 5)); await admin({ op: 'season', speed: 100 });
    await assert.rejects(act('u1', 'build', { id: 'farm' }), /換上新地圖/); await fn.tick();
    assert.equal(D('world/meta').mapv, R.MAPV); assert.ok(D('backup/before-map2/players/u1') && D('backup/before-map2/world/map').t, '搬家前有備份'); const t = M().t;
    for (const [u, n] of [['u1', 12], ['u2', 5], ['u3', 0]]) { const p = D('players/' + u); assert.equal(p.land.length, n, u + ' 土地數量照舊'); assert.equal(R.zone(...p.home), p.fac, '主城在自己國家'); assert.equal(t[R.key(...p.home)].o, u); p.land.forEach(k => { assert.equal(t[k].o, u); assert.ok(!R.tile(...R.unkey(k)).no && !R.tile(...R.unkey(k)).city); }); }
    assert.deepEqual([JSON.stringify(u1().gens), JSON.stringify(u1().gear), u1().coin, u1().squads[0].st, u1().squads[0].tr], [g0, gear0, coin0, 'home', tr0], '養成的東西都不動'); assert.deepEqual(D('world/live').m, {});
    for (const p of ais()) assert.equal(t[R.key(...p.home)].o, p.uid); const lg = await admin({ op: 'legacy' }); assert.equal(lg.rows.length, 3); assert.equal(lg.rows.find(x => x.uid === 'u1').land, 12); assert.equal(lg.land, 17); assert.ok(lg.rows[0].pct === 100 && lg.rows.every(x => x.pct > 0 && x.pct <= 100 && x.res.糧 >= 0)); assert.ok(!('legacy' in D('world/meta')), '紀錄不公開');
    await act('u1', 'build', { id: 'farm' }).catch(e => assert.match(e.message, /不足|佇列|升級|最高|主城府/)); await fn.tick(); assert.equal(D('world/meta').mapv, R.MAPV); const l2 = await admin({ op: 'legacy', redo: true }); assert.ok(l2.first && l2.first.t === lg.t, '重新記錄時留著第一份'); }
  /* 對不到部隊的行軍（資料壞掉）：排程收掉它，不會一直報錯 */
  { const n = Date.now(), me = u1(), sq0 = JSON.stringify(me.squads); D('world/live').m.lost = { id: 'lost', u: 'u1', a: 'ADMIN', f: 'wei', from: me.home, to: [me.home[0] + 2, me.home[1]], t0: n - 9e3, t1: n - 1, t2: n + 9e3, ph: 'go', tr: 100 }; await fn.tick(); assert.ok(!D('world/live').m.lost, '收掉'); assert.equal(JSON.stringify(u1().squads), sq0, '部隊沒被動到'); }
  assert.equal(F.logs.filter(x => x[0] === 'error').length, 0);
  await assert.rejects(act('u1', 'meet', { i: 'x' }), /過去了/); await assert.rejects(act('u1', 'meetBig', {}), /線索/);
  { const d = D('world/arena'); assert.ok(d.l.some(u => u.startsWith('ai_')) && d.l.every(u => d.u[u] && d.u[u].E.length), '普查會把諸侯排進演武場'); }
  /* ---------- 外交：派使者、答應、背盟，都寫在 world/meta ---------- */
  { const m = D('world/meta'), g = M(), fac = u => D('players/' + u).fac; m.of = { wei: [], shu: [], wu: [] }; for (const u of ['u1', 'u2', 'u3']) m.of[fac(u)].push(u); m.al = m.ask = null; m.alc = 0; const ord = R.natOrder(g), n = R.natLand(g), top = ord[0]; let need = Math.ceil(n[ord[1]] * 1.2) - n[top]; for (let r = 0; r < R.ROWS && need > 0; r++) for (let c = 0; c < R.COLS && need > 0; c++) { const t = R.tile(c, r), k = R.key(c, r); if (!t.no && !t.city && !g.t[k]) { g.t[k] = { o: m.of[top][0], f: top, a: 'x' }; need--; } } F.docs.set('world/map', R.packMap(g)); await new Promise(r => setTimeout(r, 5)); await admin({ op: 'season', speed: 100 });
    const o2 = R.natOrder(M()), [x, y] = [m.of[o2[1]][0], m.of[o2[2]][0]]; await assert.rejects(act(m.of[o2[0]][0], 'pactAsk'), /最強的國家/); await act(x, 'pactAsk'); assert.equal(D('world/meta').ask.to, o2[2]); await act(y, 'pactAns', { ok: true }); assert.ok(R.pactNow(D('world/meta'), Date.now())); assert.equal(D('world/meta').log.slice(-1)[0].k, 'pact'); assert.ok(!('al' in D('world/map')), '盟約不會寫進地圖文件'); await act(y, 'pactBreak'); assert.ok(!D('world/meta').al && D('world/meta').bt.f === o2[2]); assert.ok(D('world/meta').season && D('world/meta').aliases, '其他設定都還在'); }
  /* ---------- 全服討伐：19:00 出現、共用血量、22:00 結算（把時鐘撥到明天晚上） ---------- */
  { const real = Date.now, b = real(), z = b - (b + 8 * 3600e3) % 864e5 + 864e5, clock = h => { Date.now = () => z + Math.round(h * 3600e3); }, bz = () => D('world/boss'), t0 = F.logs.length;
    try {
      assert.ok(bz() && bz().hp === bz().max && bz().n >= 1, '普查就會先準備好今天的頭目'); D('world/meta').season.end = z + 9e8; for (const u of ['u1', 'u2']) { const p = D('players/' + u); for (let i = 1; i <= 8; i++) p.trial.s[i] = 1; p.bld.palace = 14; p.seen = p.last = z; for (const g of ['zhaoyun', 'liaohua', 'zhoucang', 'madai', 'guanping', 'yujin']) p.gens[g] = Object.assign(R.newGen(), { exp: 40000 }); }
      clock(12); await assert.rejects(act('u1', 'boss', { g: ['zhaoyun', 'liaohua', 'zhoucang'] }), /19:00 到 22:00/); clock(19.01); F.pushed && (F.pushed.length = 0); await fn.tick(); assert.equal(bz().an, 1, '19:00 通知過了'); const rv = bz().rev; await fn.tick(); assert.ok(bz().rev <= rv + 1, '不會每分鐘都寫');
      const r = await act('u1', 'boss', { g: ['zhaoyun', 'liaohua', 'zhoucang'], fm: 'fangyuan' }); assert.ok(r.out.dm > 0 && r.bz.hp === bz().hp && bz().hp === bz().max - r.out.dm && r.p.bz.n === 1); await assert.rejects(act('u1', 'boss', { g: ['madai', 'zhaoyun', null] }), /已經出戰過/);
      bz().hp = 200; const CR = require('crypto'), ri = CR.randomInt; let k; CR.randomInt = () => 20261228; try { k = await act('u2', 'boss', { g: ['madai', 'guanping', 'yujin'] }); } finally { CR.randomInt = ri; } // 這一場的亂數固定，不然主將偶爾會先被秒掉，測試就看運氣
      assert.ok(k.out.kill && bz().hp === 0 && bz().last.u === 'u2'); const c = await act('u1', 'bzClaim'); assert.ok(c.out.kill && c.out.kill.loot === 1 && c.p.bz.tr[bz().k] === 1); await assert.rejects(act('u1', 'bzClaim'), /沒有可以領/);
      clock(22.02); await fn.tick(); assert.ok(bz().end && bz().ed && bz().snap.win && bz().snap.n === 2); assert.ok((await act('u1', 'bzClaim')).out.rank); clock(24 + 9); await fn.tick(); assert.ok(bz().day === R.day(Date.now()) && !bz().end && bz().lv > 1 && bz().snap.s.u2, '隔天換新的頭目');
      assert.equal(F.logs.slice(t0).filter(x => x[0] === 'error').length, 0, JSON.stringify(F.logs.slice(t0).filter(x => x[0] === 'error')).slice(0, 300));
    } finally { Date.now = real; } }

  /* ---------- 拍賣會：20:00 開場、一晚四場、兩個人互相加價、依序落槌、退錢、交貨（把時鐘撥到後天晚上） ---------- */
  { const real = Date.now, b = real(), z = b - (b + 8 * 3600e3) % 864e5 + 2 * 864e5, clock = h => { Date.now = () => z + Math.round(h * 3600e3); }, au = () => D('world/auction'), t0 = F.logs.length, C = u => D('players/' + u).coin;
    try {
      D('world/meta').season.end = z + 9e8; for (const u of ['u1', 'u2', 'u3']) { const p = D('players/' + u); for (let i = 1; i <= 4; i++) p.trial.s[i] = p.trial.s[i] || 1; p.coin = 60000; p.seen = p.last = z; }
      clock(19.9); await assert.rejects(act('u1', 'bid', { i: 0, v: 5000 }), /20:00 才開始/); clock(20.01); await fn.tick(); assert.equal(au().an, 1, '開場通知過了'); assert.ok(au().l.length === 4 && !au().done); await assert.rejects(act('u1', 'bid', { i: 3, v: 30000 }), /21:30 才開始/);
      // u1 出價、u2 超過：u1 的錢要一毛不差退回來
      const top = 30000, r1 = await act('u1', 'bid', { i: 0, v: top }); assert.equal(au().l[0].b.u, 'u1'); assert.equal(C('u1'), 60000 - top); assert.ok(r1.au && r1.p.coin === 60000 - top);
      const m = R.auMin(au().l[0]); await act('u2', 'bid', { i: 0, v: m }); assert.equal(C('u1'), 60000); assert.equal(C('u2'), 60000 - m); await assert.rejects(act('u1', 'bid', { i: 0, v: m }), /至少要/);
      // 第二場。兩支手機同時出一樣的價：只有一個成功
      clock(20.6); await fn.tick(); assert.ok(au().l[0].x && !au().l[1].x); await assert.rejects(act('u2', 'bid', { i: 1, v: 50000 }), /只能標一件/); const n = R.auMin(au().l[1]) + 20000, two = await Promise.allSettled([act('u1', 'bid', { i: 1, v: n }), act('u1', 'bid', { i: 1, v: n })]); assert.equal(two.filter(x => x.status === 'fulfilled').length, 1); assert.equal(C('u1'), 60000 - n);
      // 落槌：伺服器自己會結帳；東西和天下大事都要有
      const gn = Object.keys(D('players/u1').gear || {}).length; clock(21.01); await fn.tick(); assert.ok(au().l[1].x && !au().l[2].x && !au().done); assert.equal(Object.keys(D('players/u1').gear).length, gn + 1); assert.equal(C('u1'), 60000 - n);
      const g = au().l[3].r.gen, had = (D('players/u3').gens[g] || {}).n || 0; clock(21.55); await fn.tick(); await act('u3', 'bid', { i: 3, v: 40000 }); clock(22.001); const e = await act('u1', 'auEnd'); assert.ok(e.out.got.length === 1 && au().done, JSON.stringify(e.out)); assert.equal(D('players/u3').gens[g].n, had + 1); assert.deepEqual((await act('u2', 'auEnd')).out.got, []); assert.equal(D('world/meta').log.filter(x => x.k === 'auc').length, 3); const rv = au().rev; await fn.tick(); assert.equal(au().rev, rv, '結完就不再寫');
      assert.equal(F.logs.slice(t0).filter(x => x[0] === 'error').length, 0, JSON.stringify(F.logs.slice(t0).filter(x => x[0] === 'error')).slice(0, 300));
    } finally { Date.now = real; } }
  /* ---------- 頻道、貼圖、傳貼圖給對手、頭像框 ---------- */
  { const p1 = D('players/u1'), p2 = D('players/u2'); p1.lastSay = p1.lastTalk = 0; await act('u1', 'say', { s: 'zhangfei' }); const l = D('chat/' + p1.fac).m.slice(-1)[0]; assert.equal(l.s, 'zhangfei'); assert.ok(!D('world/talk'), '國家頻道不會跑到天下頻道');
    await act('u1', 'say', { text: '三國的都給我聽好', w: 1 }); assert.deepEqual([D('world/talk').m[0].x, D('world/talk').m[0].f], ['三國的都給我聽好', p1.fac]); await assert.rejects(act('u1', 'say', { text: '再來', w: 1 }), /8 秒/);
    F.docs.set('players/u1/reports/rr1', { kind: 'attack', t: Date.now(), win: true, name: '洛陽', tile: [1, 1], foe: { u: 'u2', a: p2.alias, f: p2.fac } }); const n0 = [...F.docs.keys()].filter(k => k.startsWith('players/u2/reports/')).length; p2.seen = 0;
    await act('u1', 'poke', { id: 'rr1', s: 'zhangfei' }); const k = [...F.docs.keys()].filter(x => x.startsWith('players/u2/reports/')); assert.equal(k.length, n0 + 1); const g = k.map(D).find(x => x.kind === 'poke'); assert.deepEqual([g.s, g.by.u, g.w], ['zhangfei', 'u1', 1]); assert.equal(D('players/u1/reports/rr1').pk, 'zhangfei');
    await assert.rejects(act('u1', 'poke', { id: 'rr1', s: 'liubei' }), /傳過了/); await assert.rejects(act('u1', 'poke', { id: '../u2', s: 'liubei' }), /找不到/); await assert.rejects(act('u1', 'poke', { id: 'nope', s: 'liubei' }), /找不到/);
    D('players/u1').coin = 40000; const f = await act('u1', 'frame', { id: 'treasure' }); assert.ok(f.out.first && D('players/u1').avf === 'treasure'); assert.equal(F.logs.filter(x => x[0] === 'error').length, 0, JSON.stringify(F.logs.filter(x => x[0] === 'error')).slice(0, 300)); }
  /* ---------- 節慶：後台開關、整點紅包、同時搶、造型 ---------- */
  { const real = Date.now, t0 = F.logs.length, day = R.day(real()), base = Date.parse(day + 'T00:00:00+08:00'); let T = base + 12 * 3600e3 + 3e5; Date.now = () => T;
    try {
      D('world/meta').season.end = T + 9e9; await assert.rejects(admin({ op: 'event', from: '2027-01-05', to: '2027-01-01' }), /日期不對/); await assert.rejects(admin({ op: 'event', from: 'x', to: '2027-01-01' }), /日期不對/); await assert.rejects(admin({ op: 'event', from: '2027-01-01', to: '2027-03-01' }), /31 天/);
      const p1 = D('players/u1'), f1 = p1.fac, hb = f => ((D('chat/' + f) || {}).m || []).filter(m => m.hb); for (const f of ['wei', 'shu', 'wu']) if (D('chat/' + f)) D('chat/' + f).m = D('chat/' + f).m.filter(m => !m.hb);
      await admin({ op: 'event', off: 1 }); await fn.tick(); assert.equal(hb(f1).length, 0, '關掉就沒有整點紅包'); await assert.rejects(act('u1', 'evClaim'), /結束/); assert.deepEqual((await admin({ op: 'overview' })).meta.ev, { off: 1 });
      await admin({ op: 'event', n: '測試', from: day, to: day }); await fn.tick(); await fn.tick(); assert.deepEqual(['wei', 'shu', 'wu'].map(f => hb(f).length), [1, 1, 1], '三國各一包，不會重複'); const id = hb(f1)[0].hb.id, c0 = D('players/u1').coin;
      const two = await Promise.allSettled([act('u1', 'hbGrab', { id }), act('u1', 'hbGrab', { id })]); assert.equal(two.filter(x => x.status === 'fulfilled').length, 1); const v = two.find(x => x.status === 'fulfilled').value.out.v; assert.equal(D('players/u1').coin, c0 + v); assert.deepEqual(hb(f1)[0].hb.by.map(x => [x[0], x[2]]), [['u1', v]]); assert.equal(hb(f1)[0].hb.left, hb(f1)[0].hb.v - v);
      D('players/u1').hb = D('players/u1').horn = 0; await assert.rejects(act('u1', 'hbSend', {}), /沒有紅包/); await admin({ op: 'give', uid: 'u1', horn: 7, hb: 1 }); assert.deepEqual([D('players/u1').horn, D('players/u1').hb], [7, 1]); await act('u1', 'hbSend', { text: '恭喜發財' }); assert.equal(hb(f1).length, 2); assert.ok(D('players/u1').ev.fu >= 10);
      D('players/u1').gens.guanyu = D('players/u1').gens.guanyu || R.newGen(); const sk = await act('u1', 'skin', { g: 'guanyu', k: 'buy' }); assert.ok(sk.out.first && D('players/u1').horn === 1 && D('players/u1').gens.guanyu.sk === 'n'); D('players/u1').ev.fu = 120; assert.equal((await act('u1', 'evClaim')).out.got.length, 2);
      await admin({ op: 'event', reset: 1 }); assert.equal(D('world/meta').ev, null); assert.equal(F.logs.slice(t0).filter(x => x[0] === 'error').length, 0, JSON.stringify(F.logs.slice(t0).filter(x => x[0] === 'error')).slice(0, 300));
    } finally { Date.now = real; } }
  /* ---------- 國策：捐獻寫進國家、官員推行、同國的人馬上有效果 ---------- */
  { const t0 = F.logs.length, p1 = D('players/u1'), f = p1.fac, m = D('world/meta'); m.pol = null; m.of = Object.assign({ wei: [], shu: [], wu: [] }, { [f]: ['u1'] }); p1.dn = null; p1.dq = { day: R.day(Date.now()), c: { win: 3 }, got: {} }; await act('u1', 'donate', { k: 'war' }); assert.equal(D('world/meta').pol[f].pt, 10); const two = await Promise.allSettled([act('u1', 'donate', { k: 'war' }), act('u1', 'donate', { k: 'war' })]); assert.ok(two.every(x => x.status === 'rejected')); assert.equal(D('world/meta').pol[f].pt, 10);
    D('world/meta').pol[f].pt = 300; const r0 = R.prod(D('players/u1')).鐵; await act('u1', 'polSet', { b: 'b' }); assert.equal(D('world/meta').pol[f].b, 1); assert.ok(R.prod(D('players/u1')).鐵 > r0); assert.match(D('chat/' + f).m.at(-1).x, /屯田/); assert.match(R.logText(D('world/meta').log.at(-1)), /屯田/); await assert.rejects(act('u2', 'polSet', { b: 'b' }), /官職/); await act('u1', 'polFeast'); await act('u1', 'feast'); await assert.rejects(act('u1', 'feast'), /沒有可以領/); assert.equal(F.logs.slice(t0).filter(x => x[0] === 'error').length, 0, JSON.stringify(F.logs.slice(t0).filter(x => x[0] === 'error')).slice(0, 300)); R.npUse(null); }
  /* ---------- 大主堡：捐獻寫進 world/keep；沒升級就不動全服設定（省流量），升級才寫；賀禮、一鍵領取名號 ---------- */
  { const t0 = F.logs.length, p1 = D('players/u1'), f = p1.fac; F.docs.delete('world/keep'); D('world/meta').kp = null; for (const r of R.RES) p1.res[r] = 1e7; p1.kv = p1.kg = 0; const ms = JSON.stringify(D('world/meta')), c0 = JSON.stringify(D('chat/' + f)); F.resetStats();
    const r1 = await act('u1', 'keepGive', { r: { 糧: 5000, 木: 5000 } }); assert.equal(r1.out.v, 10000); assert.equal(r1.kd[f].xp, 10000); assert.equal(JSON.stringify(D('world/meta')), ms, '沒升級不寫全服設定'); assert.equal(JSON.stringify(D('chat/' + f)), c0); assert.ok(F.stats().writes === 2, '只寫自己和大主堡：' + JSON.stringify(F.stats()));
    const r2 = await act('u1', 'keepGive', { r: { 石: 3e6 } }); assert.ok(r2.out.ups.length >= 1 && D('world/meta').kp[f] === r2.out.lv && r2.kp[f] === r2.out.lv); assert.equal(D('chat/' + f).m.at(-1).a, '大主堡'); assert.ok(D('world/keep').rev >= 2);
    const tk = D('players/u1').tokens; await act('u1', 'keepGift'); assert.ok(D('players/u1').tokens > tk); await assert.rejects(act('u1', 'keepGift'), /領過/); await assert.rejects(act('u1', 'keepGive', { r: { 糧: 1 } }), /至少/);
    const two = await Promise.allSettled([act('u1', 'keepGive', { r: { 鐵: D('players/u1').res.鐵 | 0 } }), act('u1', 'keepGive', { r: { 鐵: D('players/u1').res.鐵 | 0 } })]); assert.equal(two.filter(x => x.status === 'fulfilled').length, 1, '不能同時捐兩次');
    D('players/u1').fa = {}; const rd = R.fameState(D('players/u1')).filter(x => x.ready).length; if (rd) { const q = await act('u1', 'fameAll'); assert.equal(q.out.ids.length, rd); await assert.rejects(act('u1', 'fameAll'), /沒有可以領/); }
    assert.equal(F.logs.slice(t0).filter(x => x[0] === 'error').length, 0, JSON.stringify(F.logs.slice(t0).filter(x => x[0] === 'error')).slice(0, 300)); R.npUse(null); }

  /* ---------- 全部歸零：先備份、只留帳號；同一個帳號重新取名選國，從零開始；入口照舊關著 ---------- */
  { const t0 = F.logs.length, acc = F.users.map(u => u.uid).sort(), chatN = D('chat/wei') ? 1 : 0; R.bornPlayer = born; await admin({ op: 'gate', on: true }); const gate = JSON.stringify(D('world/meta').gate.allow), rev0 = D('world/map').rev; D('world/meta').ep = 0; await fn.tick();
    const bk = 'before-ep' + R.EPOCH; assert.ok(D('backup/' + bk) && D(`backup/${bk}/players/u1`), '有備份'); assert.equal([...F.docs.keys()].filter(k => k.startsWith('players/')).length, 0, '角色和戰報都清掉'); assert.deepEqual(F.users.map(u => u.uid).sort(), acc, '登入帳號沒有動到'); assert.ok(chatN && !D('chat/wei') && !D('world/arena') && !D('world/auction') && !D('world/talk'));
    const m = D('world/meta'); assert.deepEqual([m.ep, m.count, m.aliases, m.season.n, m.season.days, m.gate.on, JSON.stringify(m.gate.allow), m.wiping, m.season.ending], [R.EPOCH, { wei: 0, shu: 0, wu: 0 }, {}, 1, R.SEASON_DAYS, true, gate, undefined, undefined]); assert.ok(D('world/map').rev > rev0); assert.equal(Object.keys(M().t).length, 0);
    await act('u1', 'register', { alias: '重新來過', fac: 'wu' }); const p = D('players/u1'); assert.ok(p.fac === 'wu' && p.gd === 0 && R.RES.every(r => p.res[r] === 0) && !Object.keys(p.gens).length && !p.tokens && !p.land.length); await assert.rejects(act('u1', 'recruit', { n: 10 }), /招募令/); await assert.rejects(act('u1', 'guide', { i: 3 }), /已經做過/);
    const g1 = await act('u1', 'guide', { i: 0 }); assert.equal(g1.p.gd, 1); await act('u1', 'guide', { i: 1 }); assert.equal(D('players/u1').res.糧 >= 3000, true); await act('u1', 'guide', { i: 2 }); await assert.rejects(act('u1', 'guide', { i: 3 }), /還沒做完/); await act('u1', 'build', { id: 'palace' }); D('players/u1').queue[0].end = Date.now() - 1; assert.equal((await act('u1', 'guide', { i: 3 })).p.gd, 4);
    await assert.rejects(act('u3', 'register', { alias: '還不能進', fac: 'wei' }), /正在更新/); await fn.tick(); await fn.tick(); assert.ok(D('players/u1'), '不會再清一次'); assert.ok([...F.docs.keys()].filter(k => /^players\/ai_[^/]+$/.test(k)).length >= 3, '諸侯重新進場');
    // 正式開服：要打字確認；再歸零一次、第一季現在開始、入口打開
    await assert.rejects(admin({ op: 'launch' }), /開服/); const L = await admin({ op: 'launch', sure: '開服' }); assert.equal(L.gate.on, false); assert.ok(L.wiped >= 1 && D('backup/' + L.tag)); assert.ok(!D('players/u1')); assert.equal(D('pub/status').gate.on, false); assert.ok(Date.now() - D('world/meta').season.start < 5000 && D('world/meta').open); for (const [u, n, f] of [['u1', '主公一號', 'wei'], ['u2', '主公二號', 'shu'], ['u3', '主公三號', 'wu']]) await act(u, 'register', { alias: n, fac: f }); assert.deepEqual(D('world/meta').count, { wei: 1, shu: 1, wu: 1 });
    await admin({ op: 'launch', sure: '開服', keep: 1, days: 30 }); assert.ok(D('players/u1'), '選了保留就不清'); { const s = D('world/meta').season; assert.equal(s.days, 30); assert.equal(s.end - s.start, 30 * 864e5, '第一季照填的天數'); } assert.equal((await admin({ op: 'overview' })).meta.gate.on, false); assert.equal(F.logs.slice(t0).filter(x => x[0] === 'error').length, 0, JSON.stringify(F.logs.slice(t0).filter(x => x[0] === 'error')).slice(0, 400)); }
  // 後台和排程是兩台機器：後台關掉諸侯，排程那台（記憶體裡還是「開著」）不能再把他們補回來；真人人數不能被扣掉
  { delete require.cache[require.resolve('../functions/index.js')]; const fn2 = require('../functions/index.js'), adm2 = a => fn2.admin({ auth: null, data: Object.assign({ pw: 'test-password' }, a) });
    await admin({ op: 'lords', on: true, want: 2 }); await fn.tick(); assert.ok(ais().length >= 6, '先有諸侯'); const cnt = JSON.stringify(D('world/meta').count), li = D('world/live'), u0 = ais()[0].uid; li.m.zz = { id: 'zz', u: u0, ph: 'go', t0: Date.now(), t1: Date.now() + 9e5, to: [1, 1], from: [2, 2] };
    const r = await adm2({ op: 'lords', on: false }); assert.equal(r.ai.on, false); assert.equal(ais().length, 0); assert.ok(!D('world/live').m.zz, '路上的部隊也收掉'); assert.ok(!/ai_/.test(JSON.stringify(D('world/map'))), '地圖上沒有諸侯的地'); assert.equal(JSON.stringify(D('world/meta').count), cnt, '真人人數沒有被扣掉'); assert.equal(D('world/meta').noai, true);
    D('admin/ai').at = 0; for (let i = 0; i < 4; i++) await fn.tick(); assert.equal(ais().length, 0, '排程不會再補回來');
    // 漏網的（剛好同時進場）下一輪會清掉；人數被改壞會自己改正
    F.docs.set('players/ai_test', { uid: 'ai_test', ai: { id: 'test' }, aiNext: 5, fac: 'wei', land: [], squads: [], alias: '漏網' }); D('world/meta').count = { wei: 0, shu: 0, wu: 0 }; await fn.tick(); await fn.tick(); assert.ok(!D('players/ai_test')); assert.equal(JSON.stringify(D('world/meta').count), cnt, '人數改正回來');
    const au = R.auRoll(null, Date.now()); assert.ok(R.auAI(au, 0, 1, null).length === 2 && R.auAI(au, 0, 1, null, true).length === 0); await adm2({ op: 'lords', on: true, want: 2 }); assert.ok(ais().length >= 6 && D('world/meta').noai === false, '要開還是開得起來'); await fn.tick(); assert.ok(ais().length >= 6); }
  // 手機通知：開著遊戲的人不送，切走、關掉或超過 90 秒沒消息才送
  { const p = u1(), hit = async () => { F.sent.length = 0; await admin({ op: 'give', uid: 'u1', coin: 1, text: '測試' }); return F.sent.length; }; p.push = ['tok']; p.pushOff = false; p.quiet = false; p.seen = 0; assert.equal(await hit(), 1, '沒在玩要送');
    await act('u1', 'here'); assert.equal(await hit(), 0, '開著遊戲不送'); assert.equal(u1().out, 0); await act('u1', 'away'); assert.equal(await hit(), 1, '關掉遊戲馬上恢復'); await act('u1', 'here'); assert.equal(await hit(), 0, '切回來又不送');
    u1().seen = Date.now() - 95e3; assert.equal(await hit(), 1, '沒說再見就斷線：90 秒後恢復'); u1().out = Date.now() - 200e3; u1().seen = Date.now(); assert.equal(await hit(), 0, '離開之後又有操作，算回來了'); const rv = u1().rev; await act('u1', 'here'); assert.equal(u1().rev, rv, '只改時間，不動版本'); await act('nobody', 'here'); }
  // 沒預料到的錯誤：後台看得到內容，公開的狀態只有地方和次數
  { const o = R.ops.setAvatar, n0 = (await admin({ op: 'errs' })).l.length; R.ops.setAvatar = () => { throw new TypeError('測試用的錯誤 abc'); }; F.logs.push(['mute']); await assert.rejects(act('u1', 'setAvatar', { id: 'x' }), /忙碌/); R.ops.setAvatar = o; const l = (await admin({ op: 'errs' })).l; assert.ok(l.length === n0 + 1 && l[0].w === 'setAvatar' && /abc/.test(l[0].m) && l[0].n === 1); assert.equal(D('pub/status').err.n.setAvatar, 1); assert.ok(!/abc/.test(JSON.stringify(D('pub/status')))); assert.ok(D('pub/status').gate, '不會蓋掉入口狀態'); }
  // 自動開服：時間沒到不開、可以改、可以取消、時間到只開一次
  { const t0 = F.logs.length; await admin({ op: 'gate', on: true }); delete D('world/meta').open; await assert.rejects(admin({ op: 'openAt', at: Date.now() - 1 }), /時間/); await assert.rejects(admin({ op: 'openAt', at: Date.now() + 61 * 864e5 }), /時間/);
    const at = Date.now() + 36e5; await admin({ op: 'openAt', at, days: 35 }); assert.deepEqual([D('pub/status').openAt, D('pub/status').gate.on, (await admin({ op: 'overview' })).meta.openAt], [at, true, at]); await fn.tick(); assert.ok(D('world/meta').gate.on && !D('world/meta').open && D('players/u1'), '時間還沒到');
    await admin({ op: 'openAt', at: 0 }); assert.equal(D('pub/status').openAt, 0); await fn.tick(); assert.ok(D('world/meta').gate.on, '取消了就不會開'); await admin({ op: 'openAt', at, days: 35 }); await admin({ op: 'gate', film: true }); assert.equal(D('pub/status').openAt, at, '改別的設定不會弄丟倒數');
    D('world/meta').openAt = Date.now() - 1; const old = R.day(Date.now()); await fn.tick(); const m = D('world/meta'); assert.ok(!m.gate.on && m.open && !D('players/u1') && D('backup/before-open-' + old), '時間到：備份、歸零、打開'); assert.deepEqual([m.season.days, m.season.end - m.season.start, m.season.n], [35, 35 * 864e5, 1]); assert.deepEqual([D('pub/status').gate.on, D('pub/status').openAt], [false, 0]);
    for (const [u, n, f] of [['u1', '主公一號', 'wei'], ['u2', '主公二號', 'shu'], ['u3', '主公三號', 'wu']]) await act(u, 'register', { alias: n, fac: f }); await fn.tick(); await fn.tick(); assert.ok(D('players/u1') && D('world/meta').open === m.open, '不會再開第二次'); await assert.rejects(admin({ op: 'openAt', at }), /已經開服/); assert.equal(F.logs.slice(t0).filter(x => x[0] === 'error').length, 0, JSON.stringify(F.logs.slice(t0).filter(x => x[0] === 'error')).slice(0, 400)); }
  // 後台：別人一直亂猜把後台鎖住，登入成功過的手機照樣進得去；沒登入過的、換過密碼的都要重新認
  { const DEV = 'a'.repeat(32), NEW = 'b'.repeat(32); await admin({ op: 'errs', dev: DEV }); for (let i = 0; i < 9; i++) await assert.rejects(admin({ pw: 'guess-' + i, op: 'errs' }), i < 8 ? /密碼錯誤/ : /10 分鐘/);
    await assert.rejects(admin({ op: 'errs', dev: NEW }), /10 分鐘/); assert.ok((await admin({ op: 'errs', dev: DEV })).l, '記過的手機不受影響'); await assert.rejects(admin({ pw: 'wrong-one', op: 'errs', dev: DEV }), /密碼錯誤/, '鑰匙不能代替密碼');
    assert.ok(!JSON.stringify(D('admin/config')).includes(DEV), '只存雜湊'); F.docs.get('admin/config').fails = []; await admin({ op: 'setPw', newPw: 'test-password', dev: DEV }); assert.deepEqual(D('admin/config').dev, [], '換密碼後要重新認'); }
  // 拍賣：領先的人被移除，那一件流標，拍賣會照樣結束，隔天照樣開
  { const now = Date.now(), au = R.auRoll(null, now); au.l.forEach((L, i) => { L.s = now - 9e5; L.e = now - 1000; L.b = i ? null : { u: 'gone1', a: '不見的人', f: 'wei', v: 500 }; delete L.x; }); const ctx = { au, now, uid: 'u1', p: D('players/u1'), others: {}, rnd: () => .5, notes: [], season: D('world/meta').season };
    R.auSettle(ctx); assert.ok(au.done && au.l.every(L => L.x), '拍賣會有結束'); assert.equal(au.l[0].b, null, '流標'); assert.equal(R.auRoll(au, now + 864e5).day, R.day(now + 864e5), '隔天會換新'); }
  // 賽季結算：先備份；玩家的獎勵、地圖、新賽季在同一批寫入，中途斷掉不會只發一半
  { const real = F.db.batch, list = []; F.db.batch = () => { const b = real(), l = []; list.push(l); for (const k of ['set', 'delete', 'update']) { const f = b[k].bind(b); b[k] = (r, ...x) => { l.push(r.path); f(r, ...x); return b; }; } return b; };
    const id = D('world/meta').season.id, ps = [...F.docs.keys()].filter(k => /^players\/[^/]+$/.test(k)); await admin({ op: 'gate', on: false }); await admin({ op: 'endSeason' }); F.db.batch = real;
    assert.ok(D('backup/season-' + id), '結算前有備份'); const w = list.find(l => l.includes('world/meta')); assert.ok(w && w.includes('world/map') && ps.every(p => w.includes(p)), '全部在同一批'); assert.equal(list.filter(l => l.some(p => /^players\//.test(p))).length, 1, '玩家只寫一次'); }
  assert.ok(deltas > 60, '大部分操作都只回傳有變的部分：' + deltas);
  { const p = [...F.docs.entries()].filter(([k]) => /^players\/u[^/]*$/.test(k)).map(x => x[1])[0]; if (p) { const r = await fn.act({ auth: { uid: p.uid }, data: { op: 'setQuiet', a: { on: 1 }, v: (p.rev || 0) + 5 } }).catch(e => ({ e })); assert.ok(r.e || (r.p && !r.pd), '版本對不上要給整份'); } }
  console.log('伺服器測試通過；一份戰報約', Math.round(JSON.stringify(rep).length / 102.4) / 10, 'KB');
})().catch(e => { console.error(e); process.exit(1); });
