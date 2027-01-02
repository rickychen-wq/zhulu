/* 花費模擬：25 位假玩家照學生的作息上線，用虛擬時鐘把 functions/index.js 跑好幾天，算出
 * 資料庫讀寫次數（伺服器讀的＋手機同步讀的）、函式次數、傳出去的流量，再換算成一個月多少錢。
 * node test/cost.js [天數，預設 3] [人數，預設 25] [細節 1/0] [人心全開 1/0] */
delete process.env.ZL_TEST;
const fs = require('fs'), path = require('path');
for (const f of ['rules', 'tactics', 'engine', 'trial', 'gear', 'plot', 'siege', 'story', 'lords', 'daily', 'meet', 'arena', 'boss', 'pact', 'fame', 'auction', 'trend', 'social', 'festival', 'policy', 'keep', 'begin', 'mind', 'cash', 'fun', 'gm']) fs.copyFileSync(path.join(__dirname, '../js', f + '.js'), path.join(__dirname, '../functions', f + '.js'));
const F = require('./fakebase.js'), DAYS = +process.argv[2] || 3, N = +process.argv[3] || 25, MORE = process.argv[4] === '1', HEART = process.argv[5] === '1', MIN = 60e3, DAY = 864e5;
let T = Date.parse('2027-01-05T00:00:00+08:00'); const T0 = T; Date.now = () => T;      // 星期二開始
const fn = require('../functions/index.js'), R = require('../functions/rules.js'), rnd = R.rng(11), O = R.ops;
const D = k => { const d = F.docs.get(k); return d && R.fsUnpack(d); }, size = o => Buffer.byteLength(JSON.stringify(o || null));
R.bornPlayer = R.newPlayer;      // 直接用有底子的角色，等於已經玩過新手教學
/* ---------- 記帳 ---------- */
let who = 'tick'; const zero = () => ({ rd: {}, wr: {}, ls: {}, call: {}, out: 0, sync: 0, tickN: 0, heavy: 0, err: {} }); let A = zero();
const add = (o, k, n) => { o[k] = (o[k] || 0) + (n == null ? 1 : n); }, kind = p => p.replace(/^players\/[^/]+\/reports.*/, 'reports').replace(/^players\/.*/, 'players').replace(/^chat\/.*/, 'chat').replace(/^backup.*/, 'backup');
const online = new Map();      // uid → 正在聽哪些資料
F.hook.write = p => {
  add(A.wr, who + '｜' + kind(p));
  for (const [u, L] of online) if (L.has(p) || (p.startsWith(`players/${u}/reports/`))) { add(A.ls, kind(p)); A.sync += size(D(p)); }
};
F.hook.read = p => add(A.rd, who + '｜' + kind(p));
const act = async (uid, op, a) => {
  who = 'act'; add(A.call, op); let r = null; try { r = await fn.act({ auth: { uid }, data: { op, a: a || {}, v: (D('players/' + uid) || {}).rev || 0 } }); A.out += size(r); } catch (e) { add(A.err, op + '：' + e.message.slice(0, 16)); A.out += 200; } who = 'tick'; return r;
};
/* ---------- 作息：很勤 6 位、普通 11 位、偶爾 8 位（比例照人數放大縮小） ---------- */
const KIND = i => (i % 25 < 6 ? 0 : i % 25 < 17 ? 1 : 2);
const PLAN = [[[7.3, 10], [12.1, 15], [17, 20], [18.5, 20], [20, 40], [21.5, 30], [23, 20]], [[12.1, 10], [17.5, 15], [20, 30], [22, 15]], [[12.3, 5], [21, 15]]];
const WEEKEND = [[[9.5, 25], [12, 20], [14.5, 30], [17, 30], [20, 60], [22.3, 40]], [[10.5, 15], [14, 20], [20, 40], [22, 20]], [[13, 10], [20.5, 25]]];
const RATE = [4, 3, 3];      // 一分鐘按幾次會動到伺服器的按鈕
const U = Array.from({ length: N }, (_, i) => ({ uid: 'u' + i, k: KIND(i), f: ['wei', 'shu', 'wu'][i % 3], q: [], did: {} }));
/** 開遊戲：每一份資料先讀一次，戰報最多 30 份 */
function open(u) {
  const L = new Set([`players/${u.uid}`, `chat/${u.f}`, 'world/map', 'world/live', 'world/meta']); online.set(u.uid, L);
  for (const p of L) { add(A.ls, '開遊戲｜' + kind(p)); A.sync += size(D(p)); }
  const all = [...F.docs.keys()].filter(k => k.startsWith(`players/${u.uid}/reports/`)), rp = all.slice(-10).concat(rnd() < .3 ? all.slice(-30) : []); add(A.ls, '開遊戲｜reports', Math.max(1, rp.length)); rp.forEach(k => { A.sync += size(D(k)); });
}
const look = (u, p) => { const L = online.get(u.uid); if (L && !L.has(p)) { L.add(p); add(A.ls, '打開功能｜' + kind(p)); A.sync += size(D(p)); } };
/** 中後期的帳號：12 位武將、三隊、功能全開，文件比新手大、能按的東西也多 */
function rich(u) {
  const p = D('players/' + u.uid), ids = Object.keys(R.GEN).sort(() => rnd() - .5).sort((a, b) => R.GEN[b].star - R.GEN[a].star).slice(0, 24).sort(() => rnd() - .5).slice(0, 14);
  for (const id of ids) p.gens[id] = Object.assign(p.gens[id] || R.newGen(), { exp: 30000 }); for (const k in p.bld) p.bld[k] = k === 'drill' ? 3 : 9 - u.k; p.bld.palace = 10 - u.k; p.trial = { s: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 3])) }; p.coin = 60000; p.tokens = 40; p.gd = 99;
  for (const k of R.RES) p.res[k] = R.cap(p) * .8; const used = new Set(); for (let i = 0; i < 3; i++) { const g = []; for (const id of ids) if (!used.has(id) && g.length < 3 && R.costOf(g.concat(id)) <= R.costMax(p)) { g.push(id); used.add(id); } p.squads[i].g = g.concat([null, null, null]).slice(0, 3); p.squads[i].tr = p.squads[i].g.map(x => (x ? R.troopCap(p) : 0)); }
  p.kd = 0; delete (D('world/map').np || {})[p.home];
}
/** 這個人現在會按什麼：先出兵、補兵，再蓋房子，沒事做就整理武將 */
function next(u) {
  const p = JSON.parse(JSON.stringify(D('players/' + u.uid))), S = D('world/meta').season; R.settle(p, T, S.speed); const live = D('world/live') || { m: {} };
  for (let i = 0; i < R.squadSlots(p); i++) {
    const q = p.squads[i]; if (q.st !== 'home' || !q.g[0]) continue; const cap = R.troopCap(p), low = q.g.some((g, j) => g && q.tr[j] < cap * .7); if (low) { const c = R.refillCost(p, i, T); if (p.res.糧 >= c.糧 && p.res.木 >= c.木) return ['refill', { i }]; continue; }
    if (u.wait > T) continue; const map = R.unpackMap(D('world/map')) || { t: {} }, full = R.landN(p) >= R.landMax(p), me = R.power(R.squadUnits(p, i), p.starve); let best = null, bs = 1e18;
    for (const k of R.frontier(p, map)) { const at = R.unkey(k), t = R.tile(...at), o = map.t[k]; if (R.wall(...at) || (o && o.o === u.uid) || R.whyNot(p, map, k, T, S) || (t.city ? !R.siegeOpen(T, S, t.city.lv) : full) || Object.values(live.m).some(m => R.key(...m.to) === k)) continue; const v = t.lv * 10 + (o ? 14 : 0) + rnd() * 12; if (t.lv * 6000 < me && p.res.糧 >= R.marchPlan(p, i, at, T).grain && v < bs) { bs = v; best = at; } }
    if (best) return ['march', { i, to: best }]; u.wait = T + 8 * MIN;
  }
  if (rnd() < .3) for (const id of Object.keys(R.BLD)) { try { const c = JSON.parse(JSON.stringify(p)); O.build({ now: T, speed: S.speed, season: S, uid: u.uid, p: c, rnd }, { id }); return ['build', { id }]; } catch (e) {} }
  const gs = Object.keys(p.gens); return ['setAvatar', { g: gs[Math.floor(rnd() * gs.length)] }];
}
/** 每日戰局：湊一隊統御裝得下的 */
const dayTeam = C => { const ids = (C.pool || Object.keys(R.GEN)).map(x => x.id || x); for (let i = 0; i < 60; i++) { const g = [0, 0, 0].map(() => ids[Math.floor(rnd() * ids.length)]); if (new Set(g).size === 3 && !R.dayBan(C, { g, tac: [[], [], []], fm: (C.forms || ['yulin'])[0] })) return g; } return ids.slice(0, 3); };
/** 每天的固定行程 */
function routine(u, h) {
  const l = [], once = (k, f) => { if (!u.did[k]) { u.did[k] = 1; f(); } }, p = D('players/' + u.uid), top = R.trialTop(p);
  once('daily', () => l.push(['daily', {}])); once('rank', () => { add(A.ls, '打開功能｜world/rank'); A.sync += size(D('world/rank')); });
  once('trial', () => { for (let i = 0; i < [8, 5, 2][u.k]; i++) l.push(['trial', { n: Math.min(R.TRIALS.length, top - i), g: p.squads[0].g }]); });
  once('day', () => { look(u, 'world/daily'); const C = R.dayMake(R.day(T)); for (let i = 0; i < 3; i++) l.push(['dayPlay', { g: dayTeam(C), fm: C.forms ? C.forms[0] : 'yulin' }]); });
  once('arena', () => { look(u, 'world/arena'); l.push(['arSet', { i: 0 }]); for (let i = 0; i < [5, 3, 1][u.k]; i++) l.push(['arena', () => { const d = D('world/arena'), f = d ? R.arFoes(d, u.uid) : []; return { to: (f[i % Math.max(1, f.length)] || {}).u, g: p.squads[0].g }; }]); });
  once('keep', () => { look(u, 'world/keep'); for (let i = 0; i < [3, 2, 1][u.k]; i++) l.push(['keepGive', { r: { 糧: 2000, 木: 2000 } }]); });
  once('say', () => { for (let i = 0; i < [8, 4, 1][u.k]; i++) l.push(['say', { text: '第 ' + i + ' 句話，等等一起出兵', w: i % 4 === 3 ? 1 : 0 }]); });
  for (let i = 0; i < 4; i++) once('claim' + i + (h > 17 ? 'b' : 'a'), () => l.push(['claimDaily', () => ({ id: (R.dqState(D('players/' + u.uid), T).find(x => !x.done && x.cur >= x.q.need) || { q: { id: 'd_all' } }).q.id })]));
  if (h >= 19 && h < 22) { once('boss', () => { look(u, 'world/boss'); for (let i = 0; i < 3; i++) l.push(['boss', { g: p.squads[0].g }]); }); }
  if (h >= 20 && h < 22) { look(u, 'world/auction'); for (let i = 0; i < [4, 2, 1][u.k]; i++) l.push(['bid', () => { const d = D('world/auction'), j = Math.min(3, Math.floor((k0() - 20) * 2)), L = d && d.l[j]; return { i: j, v: L ? R.auMin(L) + Math.floor(rnd() * 400) : 100 }; }]); }
  if (HEART) {      // 人心：打開桌面看一次，選分贓、蓋邸報，很勤和普通的人每天找人打兩場三路
    once('mind' + (h >= 21 ? 'n' : 'd'), () => { look(u, 'world/mind'); if (h < 21) l.push(['mindSplit', { c: rnd() < .5 ? 'g' : 's' }], ['mindPaper', { i: Math.floor(rnd() * 4) }]); else l.push(['mindLook', {}]); });
    if (h > 16 && u.k < 2) once('lane', () => { for (let i = 0; i < 2; i++) l.push(() => laneGame(u)); });
  }
  return l;
}
/** 一場三路：兩個都在線上的人，從邀請打到分出勝負 */
async function laneGame(u) {
  const v = U.find(x => x !== u && online.has(x.uid) && !R.lnOf(D('world/lanes'), x.uid)); if (!v || R.lnOf(D('world/lanes'), u.uid)) return; look(u, 'world/lanes'); look(v, 'world/lanes'); await act(u.uid, 'lane', { k: 'ask', u: v.uid }); const x = R.lnOf(D('world/lanes'), u.uid); if (!x) return; await act(v.uid, 'lane', { k: 'ok', id: x.id });
  const deal = () => { const o = [0, 0, 0]; for (let i = 0; i < 12; i++) o[Math.floor(rnd() * 3)]++; return o; };
  for (let g = 0; g < 14; g++) { const y = D('world/lanes').r[x.id]; if (!y || y.ph === 'end') break; for (const w of [u, v]) await act(w.uid, 'lane', { k: 'say', id: x.id, v: Math.floor(rnd() * 3), n: y.r }); for (const w of [u, v]) await act(w.uid, 'lane', { k: 'put', id: x.id, p: deal(), n: y.r }); }
}
const k0 = () => ((T + 8 * 3600e3) % DAY) / 3600e3;
(async () => {
  await fn.tick(); for (const u of U) { F.users.push({ uid: u.uid, email: u.uid + '@zhulu.game', metadata: {} }); await act(u.uid, 'register', { alias: '玩家' + u.uid, fac: u.f }); }
  const m = D('world/meta'); m.gate = { on: false, allow: [] }; m.ep = R.EPOCH; m.mapv = R.MAPV; if (HEART) m.mind = { paper: 1, spoil: 1, trap: 1, bluff: 1, lane: 1 }; U.forEach(rich);
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0), tot = [];
  for (let d = 0; d < DAYS; d++) {
    A = zero(); const wd = new Date(T + 8 * 3600e3).getUTCDay(), end = wd === 0 || wd === 6, P = end ? WEEKEND : PLAN; for (const u of U) { u.did = {}; u.ses = P[u.k].map(([h, len]) => { const s = T + (h + (rnd() - .5) * .6) * 3600e3; return [s, s + len * MIN]; }); }
    for (let k = 0; k < 1440; k++, T += MIN) {
      const h = k / 60; who = 'tick'; const w0 = sum(A.wr); await fn.tick(); A.tickN++; if (sum(A.wr) > w0) A.heavy++;
      for (const u of U) {
        const on = u.ses.some(s => T >= s[0] && T < s[1]); if (!on) { if (online.has(u.uid)) { online.delete(u.uid); u.q = []; } continue; }
        if (!online.has(u.uid)) { open(u); add(A.call, 'ping'); u.q = routine(u, h); }
        for (let i = 0; i < RATE[u.k]; i++) { T += 7; const x = i % 2 || !u.q.length ? next(u) : u.q.shift(); if (typeof x === 'function') { await x(); continue; } await act(u.uid, x[0], typeof x[1] === 'function' ? x[1]() : x[1]); }
        const live = D('world/live') || { m: {} }; if (Object.values(live.m).some(m => m.u === u.uid && m.ph === 'go' && m.t1 <= T)) await act(u.uid, 'sync');
      }
    }
    T = T0 + (d + 1) * DAY; online.clear();
    const sr = sum(A.rd), sw = sum(A.wr), lr = sum(A.ls), calls = sum(A.call); tot.push({ end, sr, sw, lr, calls, out: A.out, sync: A.sync });
    const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => k + ' ' + v).join('、');
    console.log(`第 ${d + 1} 天${end ? '（假日）' : ''}：讀 ${sr + lr}（伺服器 ${sr}＋手機 ${lr}）、寫 ${sw}、函式 ${calls}＋排程 ${A.tickN}（有事做 ${A.heavy}）、手機同步 ${(A.sync / 1e6).toFixed(1)}MB、函式回傳 ${(A.out / 1e6).toFixed(1)}MB`);
    if (MORE) { console.log('  伺服器讀：' + top(A.rd, 12)); console.log('  手機讀：' + top(A.ls, 14)); console.log('  寫：' + top(A.wr, 14)); console.log('  操作：' + top(A.call, 24)); console.log('  沒成功：' + top(A.err, 12)); }
  }
  console.log('文件大小 KB：' + ['world/map', 'world/live', 'world/meta', 'world/keep', 'world/boss', 'world/arena', 'world/auction', 'world/daily', 'chat/wei', 'players/u0', 'players/u7'].map(k => k + ' ' + (size(D(k)) / 1024).toFixed(1)).join('、'));
  // 一個月：22 個平日＋8 個假日，用最後看到的平日、假日各一天代表
  const wk = tot.filter(x => !x.end).pop() || tot[0], we = tot.filter(x => x.end).pop() || wk, mon = f => f(wk) * 22 + f(we) * 8, over = (f, free) => Math.max(0, f(wk) - free) * 22 + Math.max(0, f(we) - free) * 8, TWD = 32.5;
  const cost = { 讀: over(x => x.sr + x.lr, 50e3) / 1e5 * .038, 寫: over(x => x.sw, 20e3) / 1e5 * .115, 同步流量: Math.max(0, mon(x => x.sync) / 1.0737e9 - 10) * .12, 回傳流量: mon(x => x.out) / 1.0737e9 * .12, 函式次數: Math.max(0, mon(x => x.calls) + 43200 - 2e6) / 1e6 * .4 };
  console.log('一個月估計：讀 ' + (mon(x => x.sr + x.lr) / 1e6).toFixed(2) + ' 百萬、寫 ' + (mon(x => x.sw) / 1e6).toFixed(2) + ' 百萬、函式 ' + ((mon(x => x.calls) + 43200) / 1e6).toFixed(2) + ' 百萬次、同步 ' + (mon(x => x.sync) / 1.0737e9).toFixed(1) + 'GB、回傳 ' + (mon(x => x.out) / 1.0737e9).toFixed(1) + 'GB');
  console.log('超過免費額度的錢（台幣）：' + Object.entries(cost).map(([k, v]) => k + ' ' + (v * TWD).toFixed(1)).join('、') + '，合計 ' + (Object.values(cost).reduce((a, b) => a + b, 0) * TWD).toFixed(1));
})().catch(e => { console.error(e); process.exit(1); });
