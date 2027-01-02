/* 亂送參數測試：每一種操作、每一個參數都塞進奇怪的東西，伺服器要擋得住。node test/fuzz.test.js
 * 檢查四件事：不會弄壞伺服器的 JavaScript 物件、不會把壞資料存下來、同一位武將不能重複上場、有一個人的資料壞掉也不會拖垮其他人。
 * 以後加新操作，在 CASES 加一行平常會送的參數，忘了加這裡會列出名字 */
process.env.ZL_TEST = '1';
const clock = Date.now.bind(Date); let ahead = 0; Date.now = () => clock() + ahead;      // 時鐘每 100 次往前撥，才不會被「十秒最多 120 次」擋在門口，後面都沒測到
const F = require('./fakebase.js'), assert = require('assert'), fs = require('fs'), path = require('path');
for (const f of fs.readdirSync(path.join(__dirname, '../js'))) if (fs.existsSync(path.join(__dirname, '../functions', f)) && !/^(index|legacy|edit)\.js$/.test(f)) fs.copyFileSync(path.join(__dirname, '../js', f), path.join(__dirname, '../functions', f));
const fn = require('../functions/index.js'), R = require('../functions/rules.js');
const D = k => { const d = F.docs.get(k); return d && R.fsUnpack(JSON.parse(JSON.stringify(d))); }, S = (k, d) => F.docs.set(k, R.fsPack(d));
const act = (uid, op, a) => fn.act({ auth: { uid }, data: { op, a } }), admin = d => fn.admin({ auth: null, data: Object.assign({ pw: 'test-password' }, d) });
const T3 = ['yuejin', 'caoren', 'zhangliao'], CASES = {
  register: { alias: '新人', fac: 'wei' }, rename: { alias: '改名' }, march: { i: 0, to: [40, 9] }, rally: { i: 0, to: [40, 9], min: 5 }, garrison: { i: 0, to: [40, 9], amb: 0 }, recall: { i: 0 }, say: { text: '嗨', w: 0, s: null }, scout: { to: [40, 9] }, decree: { to: [32, 22] },
  build: { id: 'farm' }, setSquad: { i: 1, g: T3, fm: null }, refill: { i: 0 }, recruit: { n: 1, b: 'b1' }, buy: { id: 'bookS', n: 1 }, daily: {}, useItem: { id: 'bookS', n: 1, g: 'yuejin' }, awaken: { g: 'yuejin' }, claimQuest: { id: 'q1' }, claimDaily: { id: 'win' }, setAvatar: { g: 'yuejin' }, setPush: { token: 'abc', off: 0 },
  addPt: { g: 'yuejin', pt: [1, 0, 0, 0] }, equip: { g: 'yuejin', i: 0, t: 'yaowu' }, tacUp: { g: 'yuejin', t: 'yaowu' }, tacReset: { g: 'yuejin', t: 'yaowu' }, inherit: { g: 'yuejin', n: 1 }, trial: { n: 1, g: T3, fm: null }, story: { g: T3, fm: null }, storyPick: { g: 'zhaoyun' }, meet: { i: 'x', o: 0, g: 'yuejin' }, meetBig: { g: T3 },
  mindSplit: { c: 's' }, mindPaper: { i: 0 }, mindLook: {}, mindSeen: { u: 'u2' }, doubt: { id: 'x', v: 1 }, lane: { k: 'ask', u: 'u2', id: 'r1' }, spySend: { u: 'u2', g: 'caocao' }, spyBack: { id: 's1' }, spyLook: { u: 'u2', id: 's1' }, spyAct: { u: 'u2', id: 's1', k: 'burn' }, spyCatch: { u: 'u2', i: 0 }, spyFree: { id: 's1' }, ctNew: { u: 'u2', k: 'peace', d: 2, c: 100, n: 100, g: 'ma', f: 'wu' }, ctNo: { id: 'k1' }, ctOk: { u: 'u2', id: 'k1' }, ctDo: { u: 'u2', id: 'k1' }, ctList: {}, ruOpen: {}, ruTax: { x: 1 }, ruEv: { i: 0, c: 1 }, ruDo: { k: 'road' }, ruRef: { k: 'a' }, tfSet: { v: 3 }, wsUp: {}, wsGo: { g: 'jc', n: 2 }, kit: { i: 0, g: 'mk' }, goodUse: { g: 'gc', n: 1, k: 'drill', id: 'zhaoyun' }, odGive: { i: 0 }, tqTake: {}, ecSync: {}, mkt: { g: 'ma', n: 5, b: 1 }, cvGo: { g: 'caocao', m: 'luo', ld: { ma: 5 }, by: { yan: 5 }, v: 100, sq: -1 }, cvMine: {}, cvRob: { u: 'u2', id: 'c1', i: 0 }, shopBid: { m: 'luo', v: 60, n: 1 }, shopSet: { m: 'luo', g: 'ma', k: 1, v: 3 }, pjGive: { id: 'yh', r: { jc: 1 } }, keepGong: { r: { wei: 5, shu: 5, wu: 5 } }, post: { u: 'u2', k: 'gp', g: 'wei', n: 10 }, drill: { g: 'guanyu' }, drillFast: { g: 'zhaoyun', id: 'spd15', n: 1 }, drillPick: { g: 'zhangfei', s: 'dq' }, drillRe: { g: 'zhangfei' }, drillSwap: { a: 'guanyu', b: 'zhangliao' }, ycOpen: {}, ycKeep: {}, ycShow: { k: 'y' }, ycTake: {}, ycSay: { text: '你是夜叉嗎', u: 'u2' }, ycVote: { u: 'u2' }, ycAccuse: { u: 'u2' },
  arSet: { i: 0 }, arena: { to: 'u2', g: T3, fm: null, dl: 1 }, arClaim: {}, boss: { g: T3, fm: null, fc: 0 }, bzClaim: {}, bid: { i: 0, v: 1000 }, auEnd: {}, pactAsk: {}, pactAns: { ok: 1 }, pactBreak: {}, fame: { id: 'win100' }, fameAll: {}, fameSet: { id: 'win100' }, guide: { i: 0, sk: 0 }, keepGive: { r: { 糧: 1000, 木: 1000, 鐵: 0, 石: 0 } }, keepGift: {}, frame: { id: 'gold' }, cashBuy: { id: 't0', n: 1, k: 'k1' }, cashGift: { id: 'cz1' }, chest: { id: 'c1' }, redeem: { c: 'DEMO' },
  donate: { k: 'grain' }, polVote: { b: 'war' }, polSet: { b: 'war' }, polFeast: {}, feast: {}, evClaim: {}, evGreet: {}, skin: { g: 'lubu', k: 'buy', on: 1 }, hbSend: { text: '恭喜' }, hbGrab: { id: 'x' }, poke: { id: 'rep1', s: 'lubu' }, setQuiet: { on: 1 }, setAdv: { g: 'yuejin' }, officer: { b: 'farm', g: 'xunyu' }, plot: { c: 'fire', to: [40, 9] },
  wear: { g: 'yuejin', id: 'g1', s: 'w' }, wearBest: { g: 'yuejin' }, gearLock: { id: 'g1' }, melt: { ids: ['g2'] }, gearUp: { id: 'g1' }, gearRe: { id: 'g1', i: 0 }, forge: { b: 'x' }, gearStar: { id: 'g1' }, gearGod: { id: 'g1' }, ascend: { g: 'yuejin' }, meritBuy: { id: 'tp' }, dayPlay: { g: T3, tac: [['yaowu'], [], []], fm: null }, dayClaim: {}, asura: { g: T3, n: 1, fm: null }, asClaim: {}
};
const NAMES = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf'], BAD = [...NAMES, ...NAMES.slice(0, 2).map(x => [x]), [['yuejin']], { __proto__: null, a: 1 }, [[[1]]], -1, 1e12, 0.5, true, null, '', 'x'.repeat(5000), { yuejin: 1 }];
const okGen = (p, g) => typeof g === 'string' && Object.prototype.hasOwnProperty.call(p.gens, g) && !!R.GEN[g];
/** 角色資料有沒有壞掉：回傳哪裡不對 */
function broken(p) {
  const bad = []; (p.squads || []).forEach((s, i) => { const g = (s.g || []).filter(Boolean); g.forEach(x => { if (!okGen(p, x)) bad.push(`第 ${i + 1} 隊有 ${JSON.stringify(x)}`); }); });
  const all = p.squads.flatMap(s => s.g.filter(Boolean).map(String)); if (new Set(all).size < all.length) bad.push('同一位武將編了兩次');
  for (const k in p.of || {}) if (!R.OF[k] || !okGen(p, p.of[k])) bad.push('內政官 ' + k + '=' + JSON.stringify(p.of[k])); if (p.adv && !okGen(p, p.adv)) bad.push('軍師 ' + JSON.stringify(p.adv)); if (p.avatar && !okGen(p, p.avatar)) bad.push('頭像 ' + JSON.stringify(p.avatar));
  for (const g in p.gens) { if (!R.GEN[g]) bad.push('武將 ' + g); (p.gens[g].t || []).forEach(t => { if (t && (typeof t !== 'string' || !R.TAC[t] || !Object.prototype.hasOwnProperty.call(p.tac, t))) bad.push('戰法 ' + JSON.stringify(t)); }); (p.gens[g].eq || []).forEach(q => { if (q && (typeof q !== 'string' || !Object.prototype.hasOwnProperty.call(p.gear, q))) bad.push('兵器 ' + JSON.stringify(q)); }); }
  for (const k in p.tac) if (!R.TAC[k] || !Number.isFinite(p.tac[k])) bad.push('學會 ' + k); for (const k in p.bag || {}) if (!R.ITEMS[k]) bad.push('道具 ' + k);
  for (const k of ['twd', 'coin', 'tokens', 'tp', 'xt', 'bp', 'merit']) if (p[k] != null && !(Number.isFinite(p[k]) && p[k] >= 0)) bad.push(k + '=' + p[k]); for (const k in p.res) if (!Number.isFinite(p.res[k]) || p.res[k] < 0) bad.push(k + '=' + p.res[k]);
  for (const k of ['nm', 'avf']) if (p[k] && typeof p[k] !== 'string') bad.push(k + '=' + JSON.stringify(p[k])); return bad;
}
(async () => {
  const src = fs.readFileSync(path.join(__dirname, '../functions/index.js'), 'utf8'), i0 = src.indexOf('const NEED = {'), NEED = eval('(' + src.slice(i0 + 13, src.indexOf('\n};', i0) + 2) + ')');
  assert.deepEqual(Object.keys(NEED).filter(k => !CASES[k]), [], '這些新操作還沒加進 CASES');
  for (const [u, a, f] of [['u1', '甲甲', 'wei'], ['u2', '乙乙', 'shu'], ['u3', '丙丙', 'wu']]) await act(u, 'register', { alias: a, fac: f });
  const now = Date.now(), meta = D('world/meta'); meta.gate = { on: false, msg: '', allow: [] }; meta.ep = R.EPOCH; meta.mapv = R.MAPV; meta.open = now; meta.season = Object.assign(meta.season || {}, { start: now, end: now + 30 * 864e5 }); meta.mind = { paper: 1, spoil: 1, trap: 1, bluff: 1, lane: 1, yecha: 1 }; meta.nx = { drill: now, gong: now, trade: now, rule: now, spy: now }; meta.fun = { ch: { id: 'c1', t: now - 1000, e: now + 9e8, n: 5, w: [] } }; S('world/meta', meta); S('admin/codes', { c: { DEMO: { r: { twd: 5 }, max: 0, n: 0, end: 0, off: 0, t: now, u: {} } } });
  // 人心：今天的題目已經出好，三路有一場打到一半
  { const day = R.miDay(now), w = {}; for (const u of ['u1', 'u2', 'u3']) w[u] = { a: u, f: 'wei', g: 'lubu' }; S('world/mind', { day, no: 1, w, tr: { l: [], c: [] }, pa: { it: [{ c: 0, x: 'a' }, { c: 0, x: 'b' }], ans: null }, rp: {} }); S('admin/mind', { day, pr: [['u1', 'u2'], ['u3', null]], tg: { u1: { v: 'u2', w: '早餐', x: 0 }, u2: { v: 'u1', w: '火鍋', x: 0 }, u3: { v: 'u3', w: '數學', x: 0 } }, ans: 0, ev: [], snap: {}, ok: 1, night: 0 });
    S('world/yecha', { day: R.day(now), no: 1, t: now, w, m: [], end: null, rec: {} }); S('admin/yecha', { day: R.day(now), y: 'u2', cl: {}, ok: 1, eve: 0, night: 0 });
    S('world/lanes', { r: { r1: { id: 'r1', t0: now, ph: 'put', u: ['u1', 'u3'], c: [{ a: 'u1' }, { a: 'u3' }], f: [0, 0], r: 1, say: [0, null], in: [0, 0], h: [], dl: now + 9e8, late: [0, 0] } }, rec: {} }); }
  // 什麼都有的帳號，每個操作才走得到底
  const rich = p => { Object.keys(R.GEN).forEach(g => { p.gens[g] = Object.assign(R.newGen(), p.gens[g], { exp: 20000, n: 20 }); }); Object.keys(R.TAC).filter(t => !/^(x|y|zz?|bz|g)_/.test(t)).forEach(t => { p.tac[t] = 1; }); for (const b in p.bld) p.bld[b] = b === 'palace' ? 20 : 8; for (const k in p.res) p.res[k] = 5e4;
    Object.assign(p, { twd: 9e4, cz: { v: 5e3, k: [], l: [] }, coin: 9e5, tokens: 90, tp: 9000, xt: 900, bp: 90, merit: 9e4, mr: 9e4, gd: 99, forms: Object.keys(R.FORMS), bag: Object.fromEntries(Object.keys(R.ITEMS).map(k => [k, 9])) }); p.trial = p.trial || {}; p.trial.s = {}; for (let n = 1; n <= 40; n++) p.trial.s[n] = 3; p.gear = {}; R.GEAR_IDS.slice(0, 6).forEach((b, k) => { p.gear['g' + (k + 1)] = { b, l: 5, x: [['atk', 3]] }; });
    p.squads[0].g = ['guanyu', 'zhangfei', 'liubei']; p.squads.forEach(s => { s.tr = s.g.map(g => (g ? 2000 : 0)); }); p.mi = { d: R.miDay(now), s: 'u2', t: { v: 'u2', w: '早餐', x: 0 } }; p.yc = { d: R.day(now), r: 't', c: ['u2', 'u3'], s: 1, sh: 't' }; p.yb = 300; p.wh = Object.fromEntries(Object.keys(R.GOOD).map(k => [k, 200])); p.bld.palace = Math.max(p.bld.palace, 9); p.gp = { wei: 900, shu: 900, wu: 900 }; p.gens.zhangfei = Object.assign(p.gens.zhangfei || R.newGen(), { dl: 6, dk: 2e5, ds: ['zy'] }); p.gens.zhaoyun = p.gens.zhaoyun || R.newGen(); p.tn = [{ g: 'zhaoyun', l: 1, t0: now, t1: now + 9e8 }]; return p; };
  const base = { u1: rich(D('players/u1')), u2: rich(D('players/u2')), u3: rich(D('players/u3')) }, world = [...F.docs.keys()].filter(k => !/^players\//.test(k)), keep = Object.fromEntries(world.map(k => [k, JSON.stringify(F.docs.get(k))]));
  const reset = () => { for (const k of [...F.docs.keys()]) if (!keep[k] && !/^players\/u[123]$/.test(k)) F.docs.delete(k); for (const k in keep) F.docs.set(k, JSON.parse(keep[k])); for (const u in base) S('players/' + u, JSON.parse(JSON.stringify(base[u]))); S('players/u1/reports/rep1', { t: Date.now(), kind: 'attack', name: '地', win: true, gar: { u: 'u2', a: '乙乙', f: 'shu' } }); };
  const ERR = console.error, LOG = F.logs; let sent = 0, crash = 0; const why = {}, pol = [], dirty = [], twice = [], wild = [], seen0 = LOG.length;
  const oneTry = async (op, a, what) => {
    reset(); if (++sent % 100 === 0) ahead += 11e3; let out = null; try { out = await act('u1', op, a); } catch (e) { assert.ok(!/操作太快/.test(e.message), '測試被防連點擋住了'); if (/伺服器忙碌/.test(e.message)) { crash++; wild.push(op + ' ' + what); } else if (what === '平常的參數') why[op] = e.message; }
    const extra = [...Object.keys(Object.prototype), ...Object.keys(Array.prototype), ...Object.keys(Function.prototype)]; if (extra.length) { pol.push(op + ' ' + what); for (const P of [Object.prototype, Array.prototype, Function.prototype]) for (const k of Object.keys(P)) delete P[k]; for (const N of [Object, Object.prototype.toString, Object.prototype.hasOwnProperty, Object.prototype.valueOf]) for (const k of Object.keys(N)) delete N[k]; }
    for (const u of ['u1', 'u2']) { const p = D('players/' + u); if (p) { const b = broken(p); if (b.length) dirty.push(op + ' ' + what + ' → ' + b[0]); } }
    const team = out && out.out && out.out.a; if (Array.isArray(team)) { const l = team.map(x => x && (x.id || x.g)).filter(Boolean).map(String); if (new Set(l).size < l.length) twice.push(op + ' ' + what + ' → ' + l.join('、')); }
    return out;
  };
  const MORE = [['lane', { k: 'put', id: 'r1', n: 1, p: [4, 4, 4] }], ['lane', { k: 'say', id: 'r1', v: 1 }], ['march', { i: 0, to: [40, 9], b: 1 }], ['say', { text: '我想吃火鍋', w: 0 }], ['cashBuy', { id: 'gen:lubu', n: 1, k: 'k2' }], ['cashBuy', { id: 'gear:' + R.GEAR_IDS.find(b => R.GEAR[b].q === 5), k: 'k3' }], ['cashBuy', { id: 's12', n: 2, k: 'k4' }]];      // 同一個操作還有別種用法
  for (const [op, b] of Object.entries(CASES).concat(MORE)) { await oneTry(op, b, '平常的參數');
    for (const k in b) {
      for (const v of BAD) { await oneTry(op, Object.assign({}, b, { [k]: v }), k + '=' + JSON.stringify(v).slice(0, 30)); if (Array.isArray(b[k])) for (let i = 0; i < Math.min(3, b[k].length); i++) { const l = b[k].slice(); l[i] = v; await oneTry(op, Object.assign({}, b, { [k]: l }), `${k}[${i}]=` + JSON.stringify(v).slice(0, 30)); } }
      if (k === 'g' && Array.isArray(b.g)) await oneTry(op, Object.assign({}, b, { g: ['yuejin', ['yuejin'], [['yuejin']]] }), 'g=同一位包三層');
      if (typeof b[k] === 'object' && b[k] && !Array.isArray(b[k])) for (const q in b[k]) for (const v of [-1e6, 1e12, '1e3', [5], NaN]) await oneTry(op, Object.assign({}, b, { [k]: Object.assign({}, b[k], { [q]: v }) }), `${k}.${q}=${v}`);
    }
    for (const n of NAMES.slice(0, 2)) await oneTry(op, JSON.parse(JSON.stringify(b).replace(/\}$/, (Object.keys(b).length ? ',' : '') + JSON.stringify(n) + ':{"x":1}}')), '多一個欄位 ' + n);
  }
  const show = (n, l) => { console.log(`${n}：${l.length}`); [...new Set(l)].slice(0, +process.env.SHOW || 6).forEach(x => console.log('   ' + x)); };
  if (process.env.LOOK) console.log('平常的參數也過不了的', JSON.stringify(why));
  console.log(`送出 ${sent} 個亂七八糟的請求`); show('弄壞伺服器物件', pol); show('存進壞資料', dirty); show('同一位武將重複上場', twice); show('伺服器自己當掉（有擋住，但不漂亮）', wild);
  if (!process.env.LOOK) { assert.equal(pol.length, 0); assert.equal(dirty.length, 0); assert.equal(twice.length, 0); assert.equal(wild.length, 0); }

  /* 已經有一個人的資料壞掉：排行榜、普查、後台總覽都還要活著，他自己下次操作就修好 */
  reset(); const x = D('players/u2'); x.squads[0].g = ['guanyu', 'constructor', ['x']]; S('players/u2', x); S('world/rank', { t: 1 }); const n1 = LOG.length; let ov = null, bad = [];
  try { ov = await admin({ op: 'overview' }); } catch (e) { bad.push('後台總覽：' + e.message); } try { await fn.tick(); } catch (e) { bad.push('排程：' + e.message); } if (!((D('world/rank') || {}).l || []).length) bad.push('排行榜沒有算出來');
  try { await act('u2', 'setQuiet', { on: 1 }); } catch (e) { bad.push('他自己：' + e.message); } const fixed = broken(D('players/u2')); if (fixed.length) bad.push('資料還是壞的：' + fixed[0]);
  show('一個人的壞資料拖垮別人', bad); if (!process.env.LOOK) assert.equal(bad.length, 0);
  console.log(process.env.LOOK ? '（只看不擋）' : '亂送參數測試通過');
})().catch(e => { console.error(e); process.exit(1); });
