/* 《逐鹿》伺服器：所有會改變遊戲狀態的動作都在這裡做，玩家端只能讀資料。
 * 遊戲規則在 rules.js（和前端共用同一份）。 */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { setGlobalOptions, logger } = require('firebase-functions/v2');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, WriteBatch, DocumentSnapshot, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { getMessaging } = require('firebase-admin/messaging');
const crypto = require('crypto');
const R = require('./rules.js'), LG = require('./legacy.js'), ED = require('./edit.js');

initializeApp();
const db = getFirestore();
/* 所有寫入最後都經過 WriteBatch，所有讀取都經過 DocumentSnapshot：在這兩個地方統一轉換「陣列裡的陣列」（Firestore 不收，見 rules.js 的 fsPack） */
for (const k of ['create', 'set', 'update']) { const f = WriteBatch.prototype[k]; WriteBatch.prototype[k] = function (ref, d, ...r) { return f.call(this, ref, R.fsPack(d), ...r); }; }
{ const f = DocumentSnapshot.prototype.data; DocumentSnapshot.prototype.data = function () { const d = f.call(this); return d === undefined ? d : R.fsUnpack(d); }; }
// 花費保護：最多同時開 4 台（一台能同時處理 80 個請求，四十個人一起玩也綽綽有餘），被人亂刷也不會無限長大
setGlobalOptions({ region: 'asia-east1', maxInstances: 4, memory: '256MiB' });

const MAP = db.doc('world/map'), LIVE = db.doc('world/live'), META = db.doc('world/meta'), DAY = db.doc('world/daily'), DAYX = db.doc('admin/day'), ASU = db.doc('world/asura'), ARE = db.doc('world/arena'), BOS = db.doc('world/boss'), AUC = db.doc('world/auction'), RANK = db.doc('world/rank'), KEEP = db.doc('world/keep'), MIND = db.doc('world/mind'), MINDX = db.doc('admin/mind'), LANES = db.doc('world/lanes'), YC = db.doc('world/yecha'), YCX = db.doc('admin/yecha'), EC = db.doc('world/econ'), EX = db.doc('admin/econ'), HID = db.doc('admin/hid'), CODES = db.doc('admin/codes');
const P = uid => db.doc('players/' + uid), GMD = uid => db.doc('gm/' + uid);
const PT = require('./playtime.js')({ P, data: s => (s.exists ? s.data() : null), R, inc: n => FieldValue.increment(n) });      // 遊玩時數
const DEFAULT_SEASON = now => Object.assign(R.newSeason(null, now), { speed: 20, siegeAlways: !!process.env.ZL_TEST });      // 攻城照時段開（縣城每天傍晚、郡城和洛陽有固定的日子）
const rnd = () => R.rng(crypto.randomInt(1, 2 ** 31 - 1));
const data = s => (s.exists ? s.data() : null);
/* 沒預料到的錯誤都記下來：內容放 admin/errs（後台「紀錄 → 伺服器錯誤」看），公開的 pub/status 只放今天哪裡出過錯、幾次，不放內容 */
const errs = new Map(); let errAt = 0;
function oops(w, ...r) {
  logger.error(w, ...r); if (w instanceof Error) { r = [w]; w = 'admin'; }
  const m = r.map(x => String((x && x.message) || x)).join(' ').slice(0, 300), k = w + m, x = errs.get(k) || { w: String(w).slice(0, 30), m, n: 0, t: 0, at: String((r[r.length - 1] || {}).stack || '').split('\n').slice(1, 4).map(y => y.trim().replace(/^at /, '').replace(/\(?\/.*\//, '(')).join(' < ').slice(0, 240) }; x.n++; x.t = Date.now(); if (errs.size < 40) errs.set(k, x);
}
async function flushErrs(gap) {
  const now = Date.now(); if (!errs.size || now - errAt < (gap || 0)) return; errAt = now; const l = [...errs.values()], day = R.day(now); errs.clear();
  try {
    await db.runTransaction(async tx => {
      const ref = db.doc('admin/errs'), [a, b] = [await tx.get(ref), await tx.get(PUB)], d = data(a) || { l: [] }, h = {};
      for (const x of l) { const o = d.l.find(y => y.w === x.w && y.m === x.m && R.day(y.t) === day); if (o) { o.n += x.n; o.t = x.t; } else d.l.push(x); }
      d.l = d.l.sort((x, y) => y.t - x.t).slice(0, 40); tx.set(ref, d); d.l.filter(x => R.day(x.t) === day).forEach(x => { h[x.w] = (h[x.w] || 0) + x.n; });
      if (b.exists) tx.update(PUB, { err: { day, t: now, n: h } });
    });
  } catch (e) { logger.warn('errs', e.message); }
}
/* ================= 玩家傳來的參數 =================
 * 只收單純的值，會送清單的只有下面這幾個（新操作要送清單就加在這裡，test/fuzz.test.js 會提醒）。
 * 名字不能是 JavaScript 內建的，不然查表會查到內建的東西，被當成「有這位武將」 */
const named = v => typeof v === 'string' && !(v in Object.prototype), has = (o, k) => named(k) && Object.prototype.hasOwnProperty.call(o || {}, k);
const bare = v => v == null || v === true || v === false || (typeof v === 'number' ? Number.isFinite(v) : named(v) && v.length <= 500);
const listOf = (n, ok) => v => Array.isArray(v) && v.length <= n && v.every(ok);
const SQUAD = { setSquad: 1, trial: 1, story: 1, arena: 1, boss: 1, dayPlay: 1, asura: 1, meetBig: 1, };      // 這幾個的 g 是一隊三位，其他操作的 g 是一位
const SHAPE = {
  to: v => bare(v) || listOf(2, bare)(v), pt: listOf(4, bare), ids: listOf(400, bare), tac: listOf(3, v => v == null || listOf(3, bare)(v)), text: v => v == null || (typeof v === 'string' && v.length <= 500),
  p: listOf(3, bare),      // 三路佈兵
  r: v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 12 && Object.keys(v).every(named) && Object.values(v).every(bare)
}; SHAPE.ld = SHAPE.by = SHAPE.r;      // 商隊帶的貨、要買的貨
function argsOf(op, a) {
  const o = {}; if (a == null) return o; if (typeof a !== 'object' || Array.isArray(a)) fail('參數不對');
  for (const k of Object.keys(a)) { if (!named(k) || !(k === 'g' && SQUAD[op] ? v => v == null || listOf(3, bare)(v) : SHAPE[k] || bare)(a[k])) fail('參數不對'); o[k] = a[k]; }
  return o;
}
/** 角色資料裡有不存在的武將、戰法、兵器就拿掉並記一筆：一個人的資料壞掉，不能拖垮排行榜和其他人 */
function tidy(p) {
  if (!p || !p.gens || !Array.isArray(p.squads)) return p; const bad = [], seen = new Set();
  for (const s of p.squads) (s.g || []).forEach((g, i) => { if (!g) return; if (has(p.gens, g) && has(R.GEN, g) && !seen.has(g)) { seen.add(g); return; } bad.push(g); s.g[i] = null; if (s.tr) s.tr[i] = 0; });
  for (const b in p.of || {}) if (!has(p.gens, p.of[b])) { bad.push(p.of[b]); delete p.of[b]; }
  if (p.adv && !has(p.gens, p.adv)) { bad.push(p.adv); p.adv = null; } if (p.avatar && !has(R.GEN, p.avatar)) { bad.push(p.avatar); p.avatar = Object.keys(p.gens).find(g => has(R.GEN, g)) || null; }
  for (const k of ['nm', 'avf']) if (p[k] && !named(p[k])) { bad.push(p[k]); p[k] = null; }
  for (const g in p.gens) { const G = p.gens[g]; (G.t || []).forEach((t, i) => { if (t && !has(R.TAC, t)) { bad.push(t); G.t[i] = null; } }); (G.eq || []).forEach((q, i) => { if (q && !named(q)) { bad.push(q); G.eq[i] = null; } }); }
  if (bad.length) oops('壞掉的角色', `${p.uid} ${JSON.stringify(bad).slice(0, 160)}`);
  return p;
}
const who = s => tidy(data(s));
/** 整張地圖存成壓縮格式（不到 10KB），每位玩家收到的更新才省流量 */
const mapOf = s => R.unpackMap(data(s)) || { t: {} }, mapDoc = m => R.packMap(bump(m));
const SITE = 'https://rickychen-wq.github.io/zhulu/';
const fail = m => { const e = new Error(m); e.user = true; throw e; };

/* ================= 維護中（關閉入口） =================
 * world/meta.gate = { on, msg, allow:[uid], at }；pub/status 是給還沒登入的人看的公開副本。
 * 關閉時只有名單內的帳號能進遊戲，其他人的任何操作都會被擋下來，也不會收到推播。 */
const PUB = db.doc('pub/status');
const GATE_MSG = '正在更新，等待正式版本';
let gateNow = null;
const gated = (meta, uid) => { gateNow = (meta && meta.gate) || null; return !!(gateNow && gateNow.on && !(gateNow.allow || []).includes(uid)); };
/** 還沒登入的人也看得到的狀態：入口開著還關著、幾點自動開服（等待頁倒數用） */
const pubStatus = m => { const g = m.gate || {}; return PUB.set({ gate: { on: !!g.on, msg: g.msg || GATE_MSG, at: g.at || 0, film: !!g.film }, openAt: g.on && !m.open && m.openAt ? m.openAt : 0 }, { merge: true }); };
async function setGate(patch) {
  const m = data(await META.get()) || {}, g = Object.assign({ on: false, msg: GATE_MSG, allow: [] }, m.gate, patch, { at: Date.now() });
  await META.update({ gate: g });
  await pubStatus(Object.assign({}, m, { gate: g }));
  gateNow = g; metaVal = null;
  return g;
}
/** 大改版之前把所有資料備份一份（玩家讀不到） */
async function backup(tag) {
  const root = db.doc('backup/' + tag), b = db.batch(); let n = 0;
  for (const c of ['players', 'world', 'chat']) (await db.collection(c).get()).forEach(d => { b.set(root.collection(c).doc(d.id), d.data()); n++; });
  b.set(root, { t: Date.now(), n }); await b.commit();
  logger.info('backup', tag, n);
}

/* ================= 推播通知 ================= */
let seasonNow = null;
/** 上課和半夜不吵人：先收著，下課（或早上）再合併成一則 */
const quiet = (p, now) => p.quiet === true && (R.curfew(now) || R.inClass(now, seasonNow));
async function hold(n, now) {
  await db.runTransaction(async tx => { const p = data(await tx.get(P(n.p.uid))); if (!p) return; p.pq = (p.pq || []).concat([{ t: now, x: n.title.replace(/[【】]/g, m => m === '【' ? '' : ' ').trim() }]).slice(-20); p.pqn = p.pq.length; tx.set(P(p.uid), bump(p)); });
}
/** 安靜時段結束：把收著的通知合併成一則 */
async function flushHeld(now) {
  const q = await db.collection('players').where('pqn', '>', 0).limit(40).get(), out = [];
  for (const d of q.docs) {
    if (quiet(d.data(), now)) continue;
    await db.runTransaction(async tx => { const p = data(await tx.get(P(d.id))); if (!p || !p.pq || !p.pq.length) return; out.push({ p, tag: 'digest', title: `【這段時間發生了 ${p.pq.length} 件事】`, body: p.pq.slice(-3).map(x => x.x).join('、') + (p.pq.length > 3 ? '……' : '') }); p.pq = []; p.pqn = 0; tx.set(P(p.uid), bump(p)); });
  }
  if (out.length) await push(out);
}
/** 現在是不是開著遊戲：打開時每 60 秒左右會說一次「我在」（here），關掉或切走的那一刻會說「我走了」（away）。做任何操作也算在 */
const inGame = (p, now) => now - (p.seen || 0) < 90e3 && !(p.out && p.out >= p.seen);
/** list：[{ p: 玩家資料, title, body, tag }]，玩家沒開通知就略過 */
async function push(list, force) {
  for (const n of list) {
    const p = n.p; if (!p || !p.push || !p.push.length || p.pushOff) continue;
    if (inGame(p, Date.now())) continue;      // 正開著遊戲：畫面上本來就看得到，不再跳手機通知
    if (!force && gateNow && gateNow.on && !(gateNow.allow || []).includes(p.uid)) continue;   // 維護中不打擾其他玩家
    if (!force && quiet(p, Date.now())) { try { await hold(n, Date.now()); } catch (e) { logger.warn('hold', e.message); } continue; }
    try {
      const r = await getMessaging().sendEachForMulticast({
        tokens: p.push,
        webpush: { notification: { title: n.title, body: n.body, icon: SITE + 'icon-192.png', badge: SITE + 'icon-192.png', tag: n.tag || 'zhulu' }, fcmOptions: { link: SITE + 'game.html' } }
      });
      const bad = p.push.filter((t, i) => !r.responses[i].success && /not-registered|invalid-registration|invalid-argument/.test((r.responses[i].error || {}).code || ''));
      if (bad.length) await P(p.uid).update({ push: p.push.filter(t => !bad.includes(t)) }).catch(() => {});
    } catch (e) { logger.warn('push', p.uid, e.message); }
  }
}
const NUM = '一二三四五';
/** 從戰報產生推播內容 */
function pushOfReports(reports, players) {
  return reports.map(({ uid, r }) => {
    const p = players[uid]; if (!p) return null;
    if (r.kind === 'attack') return { p, tag: 'atk', title: `【戰鬥打響】${r.name}`, body: `部隊抵達 ${r.name}，和${r.gar ? r.gar.a + '的部隊' : '守軍'}打起來了。點開看結果` };
    if (r.kind === 'fall') return { p, tag: 'fall', title: `【破城】${r.name}`, body: `${R.FAC_NAME[r.f]} ${r.a} 攻破${r.name}！你出了 ${r.pc}% 的力，獎勵已經入袋` };
    if (r.kind === 'plotted') return { p, tag: 'plot', title: '【虛驚一場】', body: r.text };
    if (r.kind === 'raid') return { p, tag: 'atk', title: `【劫掠】${r.name}`, body: `部隊殺進 ${r.name} 了。點開看搶到什麼` };
    if (r.kind === 'raided') return { p, tag: 'def', title: r.dwin ? '【守住主城】' : r.draw ? '【主城激戰】' : '【主城被劫掠】', body: r.win ? `${r.by.a} 闖進主城搬走了一批物資。點開看損失，可以馬上反擊` : `${r.by.a} 來劫掠主城，被擋下來了` };
    if (r.kind === 'defend') return { p, tag: 'def', title: r.dwin ? `【${r.gar.amb ? '伏擊成功' : '守住了'}】${r.name}` : `【失守】${r.name}`, body: `${r.by.a} 來犯，${r.dwin ? '你的部隊把敵軍擊退了' : '你的駐守部隊被打敗了'}` };
    if (r.kind === 'lost') return { p, tag: 'def', title: `【失守】${r.name}`, body: `你的土地被 ${r.by.a} 攻佔了，快去搶回來！` };
    return null;
  }).filter(Boolean);
}
/** 敵襲預警：有人（或諸侯）往你的地出兵 */
async function pushWarn(notes) {
  const out = [];
  // 集結號令：同國的人都通知
  for (const n of (notes || []).filter(x => x.k === 'rally')) (await db.collection('players').where('fac', '==', n.f).get()).forEach(d => { const p = d.data(); if (p && !p.ai && p.uid !== n.uid) out.push({ p, tag: 'rally', title: `【集結】${n.name}`, body: `${n.a} 號召攻打${n.name}，${R.hm(n.t1)} 一起到。點開按「加入」` }); });
  for (const n of (notes || []).filter(x => x.k === 'arena')) { const p = data(await P(n.uid).get()); if (p) out.push({ p, tag: 'arena', title: '【演武場】名次被搶了', body: `${n.a} 打贏你的防守隊，你掉到第 ${n.r} 名。去搶回來！` }); }
  // 外交：使者、回絕、背盟，只通知當官的人
  for (const n of (notes || []).filter(x => /^pact/.test(x.k))) { const m = data(await META.get()) || {}, to = n.k === 'pactno' ? [n.u] : ((m.of || {})[n.to] || []).slice(0, R.PACT.who); for (const u of to) if (u) { const p = data(await P(u).get()); if (p) out.push({ p, tag: 'pact', title: n.k === 'pactask' ? `【使者來訪】${R.FAC_NAME[n.f]}想結盟` : n.k === 'pactno' ? `【外交】${R.FAC_NAME[n.to]}回絕了` : `【背盟】${R.FAC_NAME[n.f]}翻臉了`, body: n.k === 'pactask' ? '一起對付最強的那一國，24 小時互不侵犯。到群英榜的「外交」回覆，6 小時內有效' : n.k === 'pactno' ? `${n.a} 沒有答應結盟` : `${n.a} 撕毀了盟約，現在可以互相攻打了。你們打他們士氣 +${R.PACT.bad}` }); } }
  // 拍賣
  for (const n of (notes || []).filter(x => x.k === 'outbid' || x.k === 'aucwin')) { const p = data(await P(n.uid).get()); if (p) out.push({ p, tag: 'auc', title: n.k === 'outbid' ? '【拍賣會】有人超過你了' : `【得標】${n.n}是你的了`, body: n.k === 'outbid' ? `${n.a} 出 ${n.v.toLocaleString('en-US')} 搶${n.n}。你的錢已經退回來了，要不要再加？` : n.g ? `花了 ${n.v.toLocaleString('en-US')} 銅幣，打開是……${n.g}` : `你用 ${n.v.toLocaleString('en-US')} 銅幣標下${n.n}，已經放進你的背包` }); }
  // 打完仗傳來的貼圖
  for (const n of (notes || []).filter(x => x.k === 'poke')) { const p = data(await P(n.uid).get()); if (p) out.push({ p, tag: 'poke', title: `【${n.a}】傳了一張貼圖給你`, body: `「${n.n}」　點開看看，還可以回敬一張` }); }
  for (const n of (notes || []).filter(x => x.k === 'bosskill')) for (const u of n.us) if (u !== n.uid) { const p = data(await P(u).get()); if (p) out.push({ p, tag: 'boss', title: `【擊破】${n.n}倒下了`, body: `${n.a} 打出最後一擊！你也有份，點開領擊破獎` }); }
  for (const n of (notes || []).filter(x => x.k === 'decree')) (await db.collection('players').where('fac', '==', n.f).get()).forEach(d => { const p = d.data(); if (p && !p.ai && p.uid !== n.uid) out.push({ p, tag: 'decree', title: `【國家號令】攻打${n.name}`, body: `${n.a} 下令攻打${n.name}，8 小時內去打有戰功加成。點開看地圖` }); });
  // 人心：套中了、被識破、有人找你打三路
  for (const n of (notes || []).filter(x => x.k === 'trap' || x.k === 'seen' || x.k === 'lane')) { const p = data(await P(n.uid).get()); if (p) out.push({ p, tag: 'mind', title: n.k === 'trap' ? '【套中了】' : n.k === 'seen' ? '【被識破】' : '【三路】有人找你', body: n.k === 'trap' ? `${n.a} 說出了「${n.w}」，銅幣 +${R.MI.trap}` : n.k === 'seen' ? `${n.a} 發現你在套他的話，「${n.w}」作廢了` : `${n.a} 找你打一場三路，一分鐘內點開就能接` }); }
  for (const n of (notes || []).filter(x => x.k === 'tell')) { const p = data(await P(n.uid).get()); if (p) out.push({ p, tag: n.tag || 'nx', title: n.title, body: n.body }); }
  // 夜叉局：有人點名你、有人提早指認
  for (const n of (notes || []).filter(x => x.k === 'ycAt')) { const p = data(await P(n.uid).get()); if (p) out.push({ p, tag: 'yecha', title: `【夜叉局】${n.a} 點名你`, body: n.x }); }
  for (const n of (notes || []).filter(x => x.k === 'ycEnd')) for (const u of n.us) { const p = data(await P(u).get()); if (p) out.push({ p, tag: 'yecha', title: '【夜叉局】提早結束', body: `${n.a} 直接指認${n.b}，${n.ok ? '猜對了，他就是夜叉' : '猜錯了，夜叉跑掉了'}。點開看結果` }); }
  for (const n of notes || []) { if (n.k !== 'warn' || R.isAI(n.uid)) continue; const p = data(await P(n.uid).get()); if (p) out.push({ p, tag: 'warn', title: `【敵襲】${n.a}`, body: n.ra ? `${n.a} 正在集結大軍，要打你的 ${n.name}，${R.hm(n.t1)} 抵達。快派兵駐守！` : `${n.a} 的部隊${n.cl ? `號稱 ${n.cl.toLocaleString('en-US')} 人，` : ''}往你的${n.raid ? '主城' : ' ' + n.name + ' '}前進，${R.hm(n.t1)} 抵達。${n.cl ? '他有沒有吹牛？點開選信不信' : n.raid ? '快把部隊叫回家守城！' : '快派兵駐守，或在那裡設埋伏！'}` }); }
  if (out.length) await push(out);
}

/* ================= 玩家操作 =================
 * 所有操作共用一個入口 act：{ op, a }。只有一個服務，每分鐘有人幫忙保溫，按下去不用等冷啟動。
 * NEED：這個操作除了自己的角色之外還要動到哪些資料 */
const NEED = {
  register: { map: 1, meta: 1 }, rename: { map: 1, meta: 1 }, march: { map: 1, live: 1 }, rally: { map: 1, live: 1, chat: 1 }, garrison: { map: 1 }, recall: { map: 1 }, say: { chat: 1 }, scout: { map: 1, foe: 1 },
  decree: { map: 1, live: 1, chat: 1 }, build: {}, setSquad: {}, refill: {}, recruit: {}, buy: {}, daily: { map: 1 }, useItem: {}, awaken: {}, claimQuest: {}, claimDaily: {}, setAvatar: {}, setPush: {},
  addPt: {}, equip: {}, tacUp: {}, tacReset: {}, inherit: {}, trial: {}, story: {}, storyPick: {}, meet: {}, meetBig: {}, arSet: { ar: 1 }, arena: { ar: 1 }, arClaim: { ar: 1 }, boss: { bz: 1 }, bzClaim: { bz: 1 }, bid: { au: 1 }, auEnd: { au: 1 }, pactAsk: { meta: 1, map: 1 }, pactAns: { meta: 1, map: 1 }, pactBreak: { meta: 1, map: 1 }, fame: {}, fameAll: {}, fameSet: {}, guide: {}, keepGive: { meta: 1, kd: 1, chat: 1 }, keepGift: {}, cashBuy: {}, cashGift: {}, chest: { meta: 1 }, redeem: { cd: 1 }, frame: {}, donate: { meta: 1 }, polVote: { meta: 1 }, polSet: { meta: 1, chat: 1 }, polFeast: { meta: 1, chat: 1 }, feast: { meta: 1 }, evClaim: {}, evGreet: {}, skin: {}, hbSend: { chat: 1 }, hbGrab: { chat: 1 }, poke: { rep: 1 }, setQuiet: {}, setAdv: {}, officer: {}, plot: { map: 1, live: 1, foe: 1 }, wear: {}, wearBest: {}, gearLock: {}, melt: {}, gearUp: {}, gearGod: {}, ascend: {}, gearRe: {}, forge: {}, gearStar: {}, meritBuy: {}, mindSplit: {}, mindPaper: {}, mindLook: {}, mindSeen: { mi: 1 }, doubt: { live: 1 }, lane: { ln: 1 }, spySend: { ec: 1, u: 1 }, spyBack: { ec: 1 }, spyLook: { ec: 1, u: 1 }, spyAct: { ec: 1, u: 1 }, spyCatch: { ec: 1, u: 1 }, spyFree: { ec: 1 }, ctNew: { ec: 1, u: 1 }, ctNo: { ec: 1 }, ctOk: { ec: 1, u: 1 }, ctDo: { ec: 1, u: 1 }, ctList: { ec: 1 }, ruOpen: {}, ruTax: {}, ruEv: {}, ruDo: { ec: 1 }, ruRef: {}, tfSet: {}, wsUp: {}, wsGo: {}, kit: {}, goodUse: {}, odGive: {}, tqTake: {}, ecSync: { ec: 1 }, mkt: { ec: 1 }, cvGo: { ec: 1 }, cvMine: { ec: 1 }, cvRob: { ec: 1, u: 1 }, shopBid: { ec: 1 }, shopSet: { ec: 1 }, pjGive: { ec: 1, meta: 1, chat: 1 }, keepGong: { meta: 1, kd: 1, chat: 1 }, post: { u: 1 }, drill: {}, drillFast: {}, drillPick: {}, drillRe: {}, drillSwap: {}, ycOpen: {}, ycTake: {}, ycSay: { yc: 1 }, ycVote: { yc: 1 }, ycAccuse: { yc: 2 }, dayPlay: { day: 1 }, dayClaim: { day: 1 }, asura: { as: 1 }, asClaim: { as: 1 }
};
/** 每日戰局的亂數種子：每天不同，只有伺服器知道 */
let secret = null;
async function daySeed(day) {
  if (!secret) { const ref = db.doc('admin/secret'); let d = data(await ref.get()); if (!d) { d = { k: crypto.randomBytes(12).toString('hex') }; await ref.create(d).catch(async () => { d = data(await ref.get()); }); } secret = d.k; }
  return R.seedOf(secret + day);
}
/** 今天的題目；換日的時候順便把昨天軍師的隊伍公布出來 */
async function dayOf(tx, today, seed) { const d = data(await tx.get(DAY)); if (d && d.day === today) return { doc: d, team: null }; const x = data(await tx.get(DAYX)); return R.dayRoll(d, today, seed, d && x && x.day === d.day ? x.team : null); }
/** 賽季與入口設定很少變，放在記憶體裡 8 秒，每次操作少等一次讀取 */
let metaAt = 0, metaVal = null;
async function metaNow(fresh) { if (fresh || !metaVal || Date.now() - metaAt > 8000) { metaVal = data(await META.get()); metaAt = Date.now(); if (metaVal) { R.evSet(metaVal); R.npUse(metaVal); } } return metaVal; }
const bump = d => { d.rev = (d.rev || 0) + 1; return d; };
function check(meta, p, uid) {
  if (gated(meta, uid)) fail(gateNow.msg || GATE_MSG);
  if (meta && (meta.mapv || 1) < R.MAPV) fail('正在換上新地圖，請等一分鐘再試');
  if (((meta || {}).season || {}).ending) fail('賽季結算中，請稍候一分鐘再試');
  if (p && p.ban) fail('這個帳號已被管理員停權');
}
/* 省流量：手機帶著自己手上那份的版本號（v）來，跟資料庫裡的一樣，就只回傳有變的欄位（pd）和不見的欄位（px）；版本對不上才整份給 */
const partsOf = p => { const o = {}; for (const k in p) o[k] = JSON.stringify(p[k]); return o; };
const diffOf = (o, p) => { const pd = {}, px = []; for (const k in p) if (p[k] !== undefined && JSON.stringify(p[k]) !== o[k]) pd[k] = p[k]; for (const k in o) if (p[k] === undefined) px.push(k); return { pd, px }; };
async function run(uid, op, args, list, v) {
  const need = list ? {} : NEED[op], cached = need.meta ? null : await metaNow();
  if (cached) check(cached, null, uid);
  const dseed = need.day || need.au ? await daySeed(R.day(Date.now())) : 0; let notes = [], held = [], real = false;
  const done = await db.runTransaction(async tx => {
    const now = Date.now(); notes = [];
    const [ms, ps, mps, ls] = await Promise.all([cached ? null : tx.get(META), tx.get(P(uid)), need.map ? tx.get(MAP) : null, need.live ? tx.get(LIVE) : null]);
    const meta = cached || data(ms) || { season: DEFAULT_SEASON(now), count: { wei: 0, shu: 0, wu: 0 }, aliases: {}, mapv: R.MAPV };
    const season = meta.season || DEFAULT_SEASON(now); let p = data(ps), REF = P(uid), gm = false; R.evSet(meta); R.npUse(meta);
    check(meta, p, uid);
    // 管理員模式：玩的是分身，真的帳號那份不動。會影響到別人的操作全部擋掉
    if (p && p.gm && !(R.GM_REAL.has(op) && !list)) { const c = data(await tx.get(GMD(uid))); if (c) { if (!(list ? list.map(x => x.op) : [op]).every(x => R.GM_OK.has(x))) fail(R.GM_NO); p = c; REF = GMD(uid); gm = true; } } const parts = p && v != null && (p.rev || 0) === v ? partsOf(p) : null; tidy(p);
    if (p) { R.settle(p, now, season.speed); if (!gm && !p.ai) PT.op(p, now); p.seen = now; }
    const DR = need.day ? await dayOf(tx, R.day(now), dseed) : null, day = DR && DR.doc, as = need.as ? R.asRoll(data(await tx.get(ASU)), R.week(now)) : null, as0 = as && JSON.stringify(as), ar = need.ar ? R.arRoll(data(await tx.get(ARE)), now) : null, bz = need.bz ? R.bzRoll(data(await tx.get(BOS)), now) : null, bz0 = bz && JSON.stringify(bz), au = need.au ? R.auRoll(data(await tx.get(AUC)), now) : null, au0 = au && JSON.stringify(au), kd = need.kd ? data(await tx.get(KEEP)) || {} : null, ln = need.ln ? R.lnRoll(data(await tx.get(LANES)), now) : null, ln0 = ln && JSON.stringify(ln), cd = need.cd ? data(await tx.get(CODES)) || { c: {} } : null;
    const map = mps ? mapOf(mps) : null, live = ls ? (data(ls) || { m: {} }) : null, others = {}; if (map) map.al = R.pactNow(meta, now);
    if (need.foe) { const o = map.t[R.key((args.to || [])[0] | 0, (args.to || [])[1] | 0)]; if (o && o.o !== uid) { const f = who(await tx.get(P(o.o))); if (f) { R.settle(f, now, season.speed); others[f.uid] = f; } } }
    if (au) for (const u of R.auUsers(au, op, args, uid, now)) { const f = who(await tx.get(P(u))); if (f) { R.settle(f, now, season.speed); others[f.uid] = f; } }
    // 三路：對手的角色要一起讀（他偷偷佈的兵在他自己那裡、贏的人可能是他）
    if (ln && p) { const x = ln.r[args.id], u = args.k === 'ask' ? String(args.u || '') : x ? x.u.find(y => y !== uid) : ''; if (u && named(u) && u.length < 60 && !u.includes('/') && u !== uid) { const f = who(await tx.get(P(u))); if (f) { R.settle(f, now, season.speed); others[f.uid] = f; } } }
    // 套話：說話的時候看有沒有中計；指認的時候要看那個人的任務
    let mx = null, mw = null, trap = null; if (need.mi || (op === 'say' && args.text && R.miOn(meta, 'trap'))) { mx = data(await tx.get(MINDX)); trap = op === 'say' ? R.miCaught(mx, uid, args.text, now) : null; if (need.mi || trap) { mw = data(await tx.get(MIND)) || {}; const h = trap || String(args.u || ''); if (h !== uid && has((mx || {}).tg, h)) { const f = who(await tx.get(P(h))); if (f) { R.settle(f, now, season.speed); others[f.uid] = f; } } } }
    // 夜叉局：聊天和投票讀大家看得到的那份；指認要知道夜叉是誰，也要動到夜叉和被指認的人
    const yw = need.yc ? data(await tx.get(YC)) : null, yw0 = yw && JSON.stringify(yw), yx = need.yc === 2 ? data(await tx.get(YCX)) : null; if (yx && yx.y) for (const u of new Set([yx.y, String(args.u || '')])) if (u !== uid && has((yw || {}).w, u)) { const f = who(await tx.get(P(u))); if (f) { R.settle(f, now, season.speed); others[f.uid] = f; } }
    // 要動到另一個人的（寄東西、簽約）：a.u＝他的帳號
    if (need.u && p) { const u = String(args.u || ''); if (u && named(u) && u.length < 60 && !u.includes('/') && u !== uid && !others[u]) { const f = who(await tx.get(P(u))); if (f) { R.settle(f, now, season.speed); others[f.uid] = f; } } }
    // 商道、治理、暗線：公開的市集和只有伺服器看得到的那份一起讀
    const E2 = need.ec || (op === 'march' && p && p.pk) ? await econ(tx, now) : null, ec = E2 && E2.ec, ex = E2 && E2.ex, ec0 = ec && JSON.stringify(ec), ex0 = ex && JSON.stringify(ex);
    const CH = need.chat && p ? db.doc(op === 'say' && args.w ? 'world/talk' : 'chat/' + p.fac) : null, chat = CH ? (data(await tx.get(CH)) || { m: [] }) : null, chat0 = chat && JSON.stringify(chat), meta0 = need.meta ? JSON.stringify(meta) : '';
    const RP = need.rep && p && /^[\w-]{1,40}$/.test(String(args.id || '')) ? P(uid).collection('reports').doc(args.id) : null, rep = RP ? data(await tx.get(RP)) : null;
    const t0 = map && JSON.stringify(map.t);
    const ctx = { now, speed: season.speed, season, uid, p, meta, chat, rep, map, live, others, day, as, ar, bz, au, kd, cd, dseed, ln, mx, mw, yw, yx, ec, ex, noai: !!meta.noai, rnd: rnd(), reports: [], notes }, res = { now }; real = !gm && !!p;
    if (list) {
      // 一次送來好幾個操作：照順序做，做到不行的那個就停，前面成功的照樣算數
      res.outs = [];
      for (let i = 0; i < list.length; i++) { const keep = JSON.stringify(ctx.p); try { res.outs.push(R.ops[list[i].op](ctx, list[i].a || {})); } catch (e) { ctx.p = JSON.parse(keep); if (!e.user) oops(list[i].op, e); res.err = { i, msg: e.user ? e.message : '伺服器忙碌，請再試一次' }; break; } }
    } else res.out = R.ops[op](ctx, args);
    if (gm) { ctx.wlog = null; notes.length = 0; }
    if (trap && p) { res.trap = R.miSpring(ctx, trap, others[trap]); (ctx.touched = ctx.touched || new Set()).add(trap); }
    const lm = (ctx.mev || []).length && ln ? data(await tx.get(MINDX)) : null;      // 三路打完：記一筆給明天的邸報（要在開始寫之前讀）
    const hx = ctx.hide ? data(await tx.get(HID)) || { m: {} } : null;      // 暗度陳倉：公開的資料裡沒有這支部隊，另外記下哪一刻要結算誰
    const ml = ctx.wlog && !need.meta ? data(await tx.get(META)) : null;      // 要寫天下大事：重讀最新的（手上那份可能是幾秒前的，直接寫會蓋掉別人剛寫的）；要在開始寫之前讀
    if (ctx.p) { tx.set(REF, bump(ctx.p)); if (parts) { Object.assign(res, diffOf(parts, ctx.p)); res.pv = v; } else res.p = ctx.p; }
    if (need.u) for (const r of ctx.reports) if (!R.isAI(r.uid)) tx.set(db.collection(`players/${r.uid}/reports`).doc(), r.r);
    if (op === 'plot') { for (const f of Object.values(others)) tx.set(P(f.uid), bump(f)); for (const r of ctx.reports) if (!R.isAI(r.uid)) tx.set(db.collection(`players/${r.uid}/reports`).doc(), r.r); held = ctx.reports.filter(r => r.uid !== uid).map(r => ({ p: others[r.uid], r: r.r })); }
    if (RP && ctx.repSet) { tx.update(RP, ctx.repSet); for (const r of ctx.reports) if (!R.isAI(r.uid)) tx.set(db.collection(`players/${r.uid}/reports`).doc(), r.r); }
    if (map && JSON.stringify(map.t) !== t0) { tx.set(MAP, mapDoc(map)); res.mapRev = map.rev; }
    if (live) { R.ops.cleanLive({ now, live }); tx.set(LIVE, bump(live)); res.live = live; }
    if (hx) { hx.m[ctx.hide.id] = { u: ctx.hide.u, t1: ctx.hide.t1 }; tx.set(HID, hx); }
    if (CH && JSON.stringify(chat) !== chat0) tx.set(CH, chat);
    if (kd) { tx.set(KEEP, bump(kd)); res.kd = kd; res.kp = ctx.meta.kp || {}; }
    if (cd && ctx.cdHit) tx.set(CODES, bump(cd));      // 兌換碼：誰用過、用了幾次
    if (day) { tx.set(DAY, bump(day)); if (DR.team) tx.set(DAYX, { day: day.day, team: DR.team }); res.day = day; }
    if (as) { if (JSON.stringify(as) !== as0) tx.set(ASU, bump(as)); res.as = as; }      // 有打贏、名次變了才寫
    if (ar) { tx.set(ARE, bump(ar)); res.ar = ar; }
    if (bz) { if (JSON.stringify(bz) !== bz0) tx.set(BOS, bump(bz)); res.bz = bz; }
    if (au) { if (JSON.stringify(au) !== au0) tx.set(AUC, bump(au)); res.au = au; for (const u of new Set(ctx.touched || [])) if (others[u]) tx.set(P(u), bump(others[u])); }
    if (ln) { if (JSON.stringify(ln) !== ln0) tx.set(LANES, bump(ln)); res.ln = ln; }
    if (mw) { tx.set(MIND, bump(mw)); if (mx) tx.set(MINDX, mx); res.mind = mw; }
    if (yw && JSON.stringify(yw) !== yw0) { tx.set(YC, bump(yw)); res.yc = yw; } if (yx && yx.night) tx.set(YCX, yx);
    if (ec) { if (E2.fresh || JSON.stringify(ec) !== ec0) tx.set(EC, bump(ec)); if (E2.fresh || JSON.stringify(ex) !== ex0) tx.set(EX, ex); res.ec = ec; if (ctx.notes2) notes.push(...ctx.notes2); }
    if (lm && lm.day) tx.update(MINDX, { ev: (lm.ev || []).concat(ctx.mev).slice(-60) });
    if (ln || mw || yx || need.u) for (const u of new Set(ctx.touched || [])) if (others[u] && u !== uid) tx.set(P(u), bump(others[u]));
    if (ctx.wlog && need.meta) R.addLog(ctx.meta, ctx.wlog);
    if (ml) { tx.update(META, { log: R.addLog(ml, ctx.wlog) }); metaVal = null; }
    // 全服設定每個人的手機都在聽，沒有變就不要寫（寫一次等於線上每個人各讀一次）
    if ((need.meta && JSON.stringify(ctx.meta) !== meta0) || (ms && !ms.exists)) { tx.set(META, Object.assign({ season }, ctx.meta)); metaVal = null; }
    return res;
  });
  if (real) PT.mark(uid, done.now);
  if (notes.length) await pushWarn(notes).catch(e => logger.warn('warn', e.message));
  if (held.length) await push(held.map(x => ({ p: x.p, tag: 'plot', title: x.r.dwin ? '【識破計謀】' : '【中計】', body: x.r.text }))).catch(e => logger.warn('plot', e.message));
  return done;
}

/** 一支部隊抵達目標。暗度陳倉的部隊不在公開的資料裡，要帶 u（誰的），從他的角色裡拿 */
async function resolveMarch(id, u) {
  let notes = [], logged = false; const meta = Object.assign({}, await metaNow());
  const res = await db.runTransaction(async tx => {
    notes = []; logged = false;
    const now = Date.now();
    const [ls, mps, hs0, ps0] = await Promise.all([tx.get(LIVE), tx.get(MAP), u ? tx.get(HID) : null, u ? tx.get(P(u)) : null]);
    const live = data(ls) || { m: {} }, map = mapOf(mps), hx = hs0 ? data(hs0) || { m: {} } : null, mine = !!u && !live.m[id], done = () => { if (hx && hx.m[id]) { delete hx.m[id]; tx.set(HID, hx); } };
    const m = mine ? ((data(ps0) || {}).hm || {})[id] : live.m[id]; map.al = R.pactNow(meta, now);
    if (!m) { done(); return { skip: true }; }
    if (m.ph !== 'go' || m.t1 > now || (meta.season || {}).ending) return { skip: true };
    gated(meta, m.u);
    const season = meta.season || DEFAULT_SEASON(now);
    const own = map.t[R.key(...m.to)];
    const kk = R.key(...m.to), helped = R.tile(...m.to).city ? Object.keys((R.cityState(live, kk, now) || { d: {} }).d).filter(u => u !== m.u && !(own && own.o === u)) : [];      // 破城時要分獎勵的人
    const [ps, fs, ...hs] = await Promise.all([mine ? ps0 : tx.get(P(m.u)), own && own.o !== m.u ? tx.get(P(own.o)) : null].concat(helped.map(u => tx.get(P(u)))));
    const p = who(ps); if (!p) { delete live.m[id]; tx.set(LIVE, bump(live)); done(); return { skip: true }; }
    R.settle(p, now, season.speed);
    const others = {};
    const foe = fs ? who(fs) : null;
    if (foe) { R.settle(foe, now, season.speed); others[foe.uid] = foe; }
    for (const h of hs) { const q = h && who(h); if (q) { R.settle(q, now, season.speed); others[q.uid] = q; } }
    const t0 = JSON.stringify(map.t);
    const ctx = { now, speed: season.speed, season, uid: m.u, p, meta, map, live, others, rnd: rnd(), reports: [] };
    const out = R.ops.resolve(ctx, { id });
    R.ops.cleanLive(ctx); const ml = ctx.wlog ? data(await tx.get(META)) : null;      // 要先讀完才能開始寫
    const br = (ctx.mev || []).find(x => x.k === 'br'), [bw, bx] = br ? [data(await tx.get(MIND)) || {}, data(await tx.get(MINDX))] : [], b9 = bx && bx.day ? bx : null; if (br) { R.miBluff(bw, b9, br); tx.set(MIND, bump(bw)); if (b9) tx.set(MINDX, b9); }
    tx.set(P(p.uid), bump(p)); done();
    if (foe) tx.set(P(foe.uid), bump(foe));
    for (const u of ctx.touched || []) if (u !== p.uid && !(foe && u === foe.uid) && others[u]) tx.set(P(u), bump(others[u]));
    if (ml) { tx.update(META, { log: R.addLog(ml, ctx.wlog) }); logged = true; }
    if (JSON.stringify(map.t) !== t0) tx.set(MAP, mapDoc(map));
    tx.set(LIVE, bump(live));
    for (const r of ctx.reports) if (!R.isAI(r.uid)) tx.set(db.collection(`players/${r.uid}/reports`).doc(), r.r);
    notes = pushOfReports(ctx.reports, Object.assign({ [p.uid]: p }, others));
    return out;
  });
  if (logged) metaVal = null;
  if (notes.length) await push(notes);
  return res;
}
/** 時間到了：把跟自己有關、已抵達的部隊打完（自己出去的、打過來的） */
async function syncMine(uid, id) {
  const meta = await metaNow(); check(meta, null, uid);
  const live = data(await LIVE.get()) || { m: {} }, now = Date.now(), out = [];
  for (const m of Object.values(live.m)) if ((m.u === uid || m.v === uid) && m.ph === 'go' && m.t1 <= now) out.push(await resolveMarch(m.id));
  if (id && !live.m[id]) out.push(await resolveMarch(id, uid));      // 自己藏起來的那一支
  return { out: { resolved: out.length } };
}

/* ================= 換新地圖（一次性） =================
 * 先備份、記錄測試服每個人的投入，再把所有人搬到新地圖。玩家的武將、兵器、資源都不動。 */
const LEGACY = db.doc('admin/legacy');
async function everyone() { const all = {}; (await db.collection('players').get()).forEach(d => { const p = who(d); if (p && p.uid) all[p.uid] = p; }); return all; }
async function accts() { const o = {}; try { (await getAuth().listUsers(1000)).users.forEach(u => { o[u.uid] = (u.email || '').replace(/@zhulu\.game$/, ''); }); } catch (e) { logger.warn('accts', e.message); } return o; }
async function moveMap() {
  const go = await db.runTransaction(async tx => { const m = data(await tx.get(META)), now = Date.now(); if (!m || (m.mapv || 1) >= R.MAPV || (m.moving && now - m.moving < 5 * 60e3)) return false; m.moving = now; tx.set(META, m); return true; });
  if (!go) return false; metaVal = null;
  await backup('before-map' + R.MAPV);
  const now = Date.now(), all = await everyone(), meta = data(await META.get()), LG0 = data(await LEGACY.get());
  if (!LG0) await LEGACY.set(LG.snapshot(all, meta, await accts(), now));
  const { map } = LG.relocate(all, now, rnd()), ps = Object.values(all), rv = async ref => (data(await ref.get()) || {}).rev || 0;
  map.rev = await rv(MAP); const live = { m: {}, rev: await rv(LIVE) };
  for (let i = 0; i < ps.length; i += 200) { const b = db.batch(); ps.slice(i, i + 200).forEach(p => b.set(P(p.uid), bump(p))); await b.commit(); }
  meta.mapv = R.MAPV; meta.mapAt = now; meta.moving = null; meta.log = [];
  await db.batch().set(MAP, mapDoc(map)).set(LIVE, bump(live)).set(META, meta).delete(HID).commit(); metaVal = null; aiVal = null; await AI.set({ at: 0 }, { merge: true });
  logger.info('new map', ps.length, Object.keys(map.t).length);
  return true;
}

/* ================= 全部歸零 =================
 * 正式服用：只留登入的帳號和密碼（在 Firebase Auth，這裡不會動到）。角色、戰報、地圖、排行、頻道、賽季全部重來，大家重新取名、選國家。
 * 先把會改變資料的操作擋下來，備份完才清。入口開著還是關著（gate）、名單、地圖版本照舊。回傳備份的名字 */
const nap = ms => (process.env.ZL_TEST ? null : new Promise(r => setTimeout(r, ms)));
async function wipe(tag) {
  const go = await db.runTransaction(async tx => { const m = data(await tx.get(META)), now = Date.now(); if (!m || (m.wiping && now - m.wiping < 8 * 60e3)) return false; m.wiping = now; m.season = Object.assign(m.season || DEFAULT_SEASON(now), { ending: now }); tx.set(META, m); return true; });
  if (!go) return null; metaVal = null; await nap(10e3);
  await backup(tag);
  const drop = async q => { for (;;) { const r = await q.limit(300).get(); if (r.empty) return; const b = db.batch(); r.docs.forEach(d => b.delete(d.ref)); await b.commit(); } };
  let n = 0; for (const ref of await db.collection('players').listDocuments()) { await drop(ref.collection('reports')); await ref.delete(); n++; }
  const now = Date.now(), old = data(await META.get()) || {}, rv = async ref => (data(await ref.get()) || {}).rev || 0, b = db.batch();
  for (const x of [DAY, ASU, ARE, BOS, AUC, RANK, DAYX, MIND, MINDX, LANES, YC, YCX, EC, EX, HID, db.doc('world/talk'), db.doc('chat/wei'), db.doc('chat/shu'), db.doc('chat/wu')]) b.delete(x);
  b.set(MAP, mapDoc({ t: {}, rev: await rv(MAP) })).set(LIVE, bump({ m: {}, rev: await rv(LIVE) })).set(KEEP, bump({ rev: await rv(KEEP) }));
  const meta = { season: DEFAULT_SEASON(now), count: { wei: 0, shu: 0, wu: 0 }, aliases: {}, log: [], mapv: R.MAPV, ep: R.EPOCH, born: now }; if (old.gate) meta.gate = old.gate; for (const k of ['openAt', 'openDays', 'openKeep', 'noai', 'rel', 'nx', 'mind']) if (old[k] != null) meta[k] = old[k]; b.set(META, meta); await b.commit();
  await AI.set({ at: 0, bench: null }, { merge: true }); aiVal = null; metaVal = null; dayDone = bossDone = aucDone = hbDone = mindDone = ''; rankAt = 0; logger.info('wiped', tag, n); return { tag, n };
}

/* ================= 賽季結算 ================= */
async function endSeason(force) {
  const go = await db.runTransaction(async tx => {
    const m = data(await tx.get(META)); if (!m || !m.season) return false;
    const now = Date.now();
    if (m.season.ending && now - m.season.ending < 10 * 60e3) return false;
    if (!force && now < m.season.end) return false;
    m.season.ending = now; tx.set(META, m); return true;
  });
  if (!go) return null;
  if (!process.env.ZL_TEST) await new Promise(r => setTimeout(r, 10e3));   // 等其他機器記憶體裡的賽季設定過期，確定沒有人還在操作
  try {
    const meta = data(await META.get()), map = mapOf(await MAP.get()), now = Date.now(); await backup('season-' + meta.season.id);
    const players = await everyone(), rv = async ref => (data(await ref.get()) || {}).rev; for (const u in players) R.settle(players[u], now, meta.season.speed);
    // 商道：路上的本錢、出的價、還沒領的銅幣先還給大家，市集下一季重開
    const x0 = data(await EX.get()), c0 = data(await EC.get()); if (x0 && c0) for (const u in R.ecRefund(c0, x0)) if (players[u]) players[u].coin = (players[u].coin || 0) + R.ecRefund(c0, x0)[u];
    const sum = R.settleSeason(players, map, meta, now, rnd());
    const docs = Object.values(players);
    // 玩家的獎勵、地圖、新賽季放在同一批寫：要嘛全部成功，要嘛全部沒發生。中途斷掉重跑一次，才不會發兩次獎（一批最多 500 筆，人多到放不下才分批）
    let b = db.batch(), n = 0; const put = async f => { if (++n > 480) { await b.commit(); b = db.batch(); n = 1; } f(b); };
    for (const u of sum.gone) await put(x => x.delete(P(u))); for (const p of docs) await put(x => x.set(P(p.uid), bump(p)));
    b.set(MAP, mapDoc(map)).set(LIVE, bump({ m: {}, rev: await rv(LIVE) })).set(KEEP, bump({ rev: await rv(KEEP) })).set(META, meta).delete(HID).delete(EC).delete(EX); await b.commit(); metaVal = null; ecHour = 0;
    if (sum.gone.length) { await AI.set({ at: 0 }, { merge: true }); aiVal = null; }
    await push(docs.map(p => ({ p, tag: 'season', title: `【${sum.name}】落幕`, body: `你排名第 ${p.seasonNote.rank} 名，${R.FAC_NAME[sum.winner]}總分最高，稱霸天下。新賽季開始了！` })));
    logger.info('season settled', sum.id, sum.players);
    return sum;
  } catch (e) {
    oops('endSeason', e);
    await META.update({ 'season.ending': null }).catch(() => {});
    throw e;
  }
}

/* ================= AI 諸侯 =================
 * 設定和玩家平均進度放在 admin/ai（玩家讀不到）。每 30 分鐘普查一次，人不夠就補；每分鐘讓輪到的幾位行動。 */
const AI = db.doc('admin/ai');
let aiVal = null;
/* 後台和每分鐘的排程是不同的機器，不能用記在記憶體裡的設定：以前後台關掉了，排程那台還以為開著，過一陣子又把諸侯補回來。
 * AI_OFF 加一＝上線後強制關一次（之後要不要再開由後台決定） */
const AI_OFF = 1;
async function aiCfg() {
  aiVal = Object.assign({ on: true, want: null, at: 0 }, data(await AI.get()));
  if ((aiVal.off || 0) < AI_OFF && !process.env.ZL_TEST) { aiVal.off = AI_OFF; aiVal.on = false; await AI.set({ on: false, off: AI_OFF }, { merge: true }); }
  return { on: aiVal.on !== false, want: aiVal.want == null ? null : aiVal.want, at: aiVal.at || 0 }; }
/** 群英榜與官職：跟著諸侯普查一起算（不多花讀取次數）；諸侯關掉的時候自己每 45 分鐘算一次 */
let rankAt = 0;
async function rankUp(now, all) {
  if (!all) { if (!rankAt) { const d = data(await RANK.get()) || {}, r = (d.l || [])[0]; rankAt = r && r.l === undefined ? 1 : d.t || 1; } if (now - rankAt < 45 * 60e3) return; all = await everyone(); }
  rankAt = now; await RANK.set(R.rankDoc(all, now));
  // 各國真人人數（註冊時決定哪一國鎖住）跟實際對一次，對不上就改正
  try { const c = { wei: 0, shu: 0, wu: 0 }; Object.values(all).forEach(p => { if (!p.ai && c[p.fac] != null) c[p.fac]++; }); await db.runTransaction(async tx => { const m = data(await tx.get(META)); if (!m || !m.count || (m.season || {}).ending || m.wiping || ['wei', 'shu', 'wu'].every(f => m.count[f] === c[f])) return; logger.warn('count', JSON.stringify(m.count), JSON.stringify(c)); tx.update(META, { count: c }); metaVal = null; }); } catch (e) { oops('count', e); }
  try { const nt = []; await db.runTransaction(async tx => { nt.length = 0; const d = R.arRoll(data(await tx.get(ARE)), now); tx.set(ARE, bump(R.arTidy(d, all, now, rnd(), nt))); }); if (nt.length) await pushWarn(nt); } catch (e) { oops('arena', e); }
  try { await db.runTransaction(async tx => { tx.set(BOS, bump(R.bzTidy(R.bzRoll(data(await tx.get(BOS)), now), all, now))); }); } catch (e) { oops('boss', e); }
  // 大主堡：諸侯每個鐘頭捐一點、更新人數。國策：沒有真人當官的國家，國力夠了就照請願自己推行
  try { const m0 = data(await META.get()) || {}, info = R.npInfo(all, m0, now); let hit = false; await db.runTransaction(async tx => { const m = data(await tx.get(META)); if (!m || !m.season || m.season.ending) return; const chats = {}, had = {}; for (const f in info) { chats[f] = data(await tx.get(db.doc('chat/' + f))) || { m: [] }; had[f] = chats[f].m; } const kd = data(await tx.get(KEEP)) || {}, m1 = JSON.stringify(m), c = { now, meta: m, chats, kd }, k = R.kpTick(c, info); hit = R.npTick(c, info) || JSON.stringify(m) !== m1; if (k) tx.set(KEEP, bump(kd)); if (!hit && !k) return; if (c.wlog) R.addLog(m, c.wlog); if (JSON.stringify(m) !== m1) tx.set(META, m); for (const f in info) if (chats[f].m !== had[f]) tx.set(db.doc('chat/' + f), chats[f]); }); if (hit) metaVal = null; } catch (e) { oops('policy', e); }
  const of = R.officersOf(all, now), old = (data(await META.get()) || {}).of || {}; if (JSON.stringify(of) === JSON.stringify(old)) return;
  await META.update({ of }); metaVal = null;
  for (const f in of) if (of[f][0] && of[f][0] !== (old[f] || [])[0]) await db.runTransaction(async tx => { const CH = db.doc('chat/' + f), c = data(await tx.get(CH)) || { m: [] }; c.m = (c.m || []).concat([{ u: 'sys', a: '任命', t: now, x: `${all[of[f][0]].alias} 戰功第一，升任${R.FAC_NAME[f]}${R.TITLES[1]}！可以在地圖點一座城發布國家號令`, sys: true }]).slice(-60); tx.set(CH, c); });
}
async function census(meta, now) {
  const all = await everyone(); try { await rankUp(now, all); } catch (e) { oops('rank', e); }
  const season = meta.season || DEFAULT_SEASON(now), bench = R.benchOf(all, now, season), have = Object.values(all).filter(p => p.ai).map(p => p.ai.id), cfg = await aiCfg();
  const added = await db.runTransaction(async tx => {
    const map = mapOf(await tx.get(MAP)), fresh = R.lordFill({ map, now, rnd: rnd(), count: meta.count, have, bench, want: cfg.want });
    if (fresh.length) { fresh.forEach(p => tx.set(P(p.uid), bump(p))); tx.set(MAP, mapDoc(map)); }
    return fresh.map(p => p.alias);
  });
  // 外交：沒有真人當官的國家由諸侯作主
  try { let nt = null; await db.runTransaction(async tx => { nt = null; const [a, b] = await Promise.all([tx.get(META), tx.get(MAP)]), m = data(a); if (!m || !m.season) return; nt = R.pactAI(m, mapOf(b), now, rnd()); if (nt) tx.update(META, { al: m.al || null, ask: m.ask || null, alc: m.alc || 0, askAt: m.askAt || 0, log: m.log || [] }); }); if (nt) { metaVal = null; if (nt.length) await pushWarn(nt); } } catch (e) { oops('pact', e); }
  aiVal = Object.assign(aiVal || {}, { at: now, bench }); await AI.set({ at: now, bench }, { merge: true });
  if (added.length) logger.info('諸侯進場', added.join('、'));
}
/** 諸侯關掉：角色、土地、路上的部隊一次清乾淨。沒有諸侯的時候只讀一筆 */
async function lordGone() {
  const ids = (await db.collection('players').where('aiNext', '>', 0).get()).docs.map(d => d.id).filter(R.isAI); if (!ids.length) return 0;
  await db.runTransaction(async tx => {
    const [mps, ls] = await Promise.all([tx.get(MAP), tx.get(LIVE)]), map = mapOf(mps), live = data(ls) || { m: {} }, l0 = JSON.stringify(live); let ch = false;
    for (const k in map.t) if (R.isAI(map.t[k].o)) { delete map.t[k]; ch = true; }
    for (const id in live.m) if (R.isAI(live.m[id].u)) delete live.m[id];
    for (const id in live.ra || {}) for (const u in live.ra[id].us || {}) if (R.isAI(u)) { delete live.ra[id].us[u]; live.ra[id].n = Math.max(0, (live.ra[id].n || 1) - 1); }
    ids.forEach(u => tx.delete(P(u))); if (ch) tx.set(MAP, mapDoc(map)); if (JSON.stringify(live) !== l0) tx.set(LIVE, bump(live));
  });
  rankAt = 1; logger.info('諸侯離開', ids.length); return ids.length;      // 排行、演武場、官職下一輪馬上重算
}
/** 諸侯太多：先請最弱的離開（want＝每國留幾位） */
async function lordTrim(want) {
  const ls = (await db.collection('players').get()).docs.map(d => d.data()).filter(p => p && p.ai);
  for (const f of ['wei', 'shu', 'wu']) for (const p of ls.filter(x => x.fac === f).sort((a, b) => a.land.length - b.land.length).slice(0, Math.max(0, ls.filter(x => x.fac === f).length - want))) await ADMIN_OPS.remove({ uid: p.uid });
}
async function lordTurn(uid, meta, bench) {
  let notes = [];
  await db.runTransaction(async tx => {
    notes = []; const now = Date.now(), [ps, mps, ls] = await Promise.all([tx.get(P(uid)), tx.get(MAP), tx.get(LIVE)]), p = data(ps); if (!p || !p.ai || p.aiNext > now) return;
    const map = mapOf(mps), live = data(ls) || { m: {} }, season = meta.season;
    R.settle(p, now, season.speed);
    map.al = R.pactNow(meta, now); const t0 = JSON.stringify(map.t), l0 = JSON.stringify(live), ctx = { now, speed: season.speed, season, uid, p, map, live, meta, others: {}, rnd: rnd(), reports: [], notes, bench };
    R.aiTurn(ctx); const CH = db.doc('chat/' + p.fac), chat = ctx.say ? data(await tx.get(CH)) || { m: [] } : null;      // 有話要說才讀頻道
    tx.set(P(uid), bump(p));
    if (JSON.stringify(map.t) !== t0) tx.set(MAP, mapDoc(map));
    if (JSON.stringify(live) !== l0) tx.set(LIVE, bump(live));
    if (ctx.say) { chat.m = (chat.m || []).concat([ctx.say.m]).slice(-60); tx.set(CH, chat); }
  });
  if (notes.length) await pushWarn(notes);
}
/** 有人在集結：請同國還有空的諸侯跟上（最多兩位） */
async function lordJoin(uid, id, meta) {
  return db.runTransaction(async tx => {
    const now = Date.now(), [ps, mps, ls] = await Promise.all([tx.get(P(uid)), tx.get(MAP), tx.get(LIVE)]), p = data(ps), live = data(ls) || { m: {} }, ra = R.rallyOf(live, id), map = mapOf(mps); if (!p || !p.ai || !ra) return false; map.al = R.pactNow(meta, now);
    const CH = db.doc('chat/' + p.fac), chat = data(await tx.get(CH)) || { m: [] }, season = meta.season; R.settle(p, now, season.speed);
    const ctx = { now, speed: season.speed, season, uid, p, map, live, meta, others: {}, rnd: rnd(), reports: [], notes: [] }, ok = R.aiRally(ctx, ra);
    tx.set(LIVE, bump(live)); if (ok) { tx.set(P(uid), bump(p)); if (ctx.say) { chat.m = (chat.m || []).concat([ctx.say.m]).slice(-60); tx.set(CH, chat); } }
    return ok;
  });
}
async function rallyAI(live, meta, now) {
  for (const ra of R.rallies(live, null, now)) {
    if (!R.rallyWantsAI(ra, now)) continue; let left = 2 - (ra.ai || 0);
    const ls = (await db.collection('players').where('fac', '==', ra.f).get()).docs.map(d => d.data()).filter(p => p && p.ai && !ra.us[p.uid]).sort(() => Math.random() - 0.5);
    for (const p of ls) { if (left <= 0) break; try { if (await lordJoin(p.uid, ra.id, meta)) left--; } catch (e) { oops('join', p.uid, e); } }
  }
}
async function lords(meta, now, live) {
  if (!meta.season || meta.season.ending) return;
  const cfg = await aiCfg(); if (!!meta.noai !== !cfg.on) { await META.update({ noai: !cfg.on }); meta.noai = !cfg.on; metaVal = null; }
  if (!cfg.on) { const n = await lordGone(); if (n || pubAi !== 'off') { pubAi = 'off'; await PUB.update({ ai: { on: false, t: Date.now(), n } }).catch(() => {}); } return; }
  if (pubAi !== 'on') { pubAi = 'on'; await PUB.update({ ai: { on: true, t: Date.now() } }).catch(() => {}); }
  if (live && live.ra) await rallyAI(live, meta, now);
  if (!aiVal.bench || now - cfg.at > 30 * 60e3) await census(meta, now);
  const due = await db.collection('players').where('aiNext', '<=', now).limit(4).get();
  for (const d of due.docs) { try { await lordTurn(d.id, meta, aiVal.bench); } catch (e) { oops('lord', d.id, e); } }
}

/* ================= 管理員 =================
 * 後台用一組密碼登入（不用遊戲帳號）。密碼只存雜湊在 admin/config（玩家讀不到），程式碼裡沒有密碼。
 * 第一次在後台輸入的密碼會成為後台密碼；之後可以在後台「賽季」頁最下面改。 */
const ADMIN_CFG = db.doc('admin/config');
const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 32).toString('hex');
/* 密碼錯 8 次鎖 10 分鐘是擋亂猜的，但別人一直亂猜會連管理員一起鎖住：登入成功過的手機會記一把鑰匙（只存雜湊），鎖住的時候照樣進得去。鑰匙不能代替密碼 */
async function checkPw(pw, dev) {
  pw = String(pw || ''); const dh = /^[0-9a-f]{32}$/.test(dev || '') ? crypto.createHash('sha256').update(dev).digest('hex') : '';
  if (pw.length < 6) fail('密碼至少 6 個字');
  return db.runTransaction(async tx => {
    const c = data(await tx.get(ADMIN_CFG)), now = Date.now();
    if (!c || !c.hash) { const salt = crypto.randomBytes(16).toString('hex'); tx.set(ADMIN_CFG, { salt, hash: hashPw(pw, salt), made: now, fails: [], dev: dh ? [dh] : [] }); return 'new'; }
    const known = !!dh && (c.dev || []).includes(dh), fk = known ? 'kf' : 'fails', fails = (c[fk] || []).filter(t => now - t < 10 * 60e3);
    if (fails.length >= 8) fail('密碼錯太多次，10 分鐘後再試');
    const ok = crypto.timingSafeEqual(Buffer.from(hashPw(pw, c.salt), 'hex'), Buffer.from(c.hash, 'hex'));
    if (!ok) { tx.update(ADMIN_CFG, { [fk]: fails.concat([now]) }); return false; }
    if (fails.length || (dh && !known)) tx.update(ADMIN_CFG, Object.assign({ [fk]: [] }, dh && !known ? { dev: [dh].concat(c.dev || []).slice(0, 6) } : null));
    return 'ok';
  });
}
/** 後台做過的調整：{ t, u 帳號, a 化名, k 做了什麼, c 改了哪些（JSON 字串）, x 附的話, un 復原時間 }。不會有密碼 */
const msOf = v => (v ? Date.parse(v) || 0 : 0);
const ALOG = db.collection('alog');
/** 給後台看的玩家資料：推播代碼不用帶出去，只要知道開了幾支手機 */
const seeP = p => Object.assign({}, p, { push: (p.push || []).length });
const alog = o => ALOG.add(Object.assign({ t: Date.now(), x: '' }, o)).catch(e => logger.warn('alog', e.message));
const ADMIN_OPS = {
  async overview() {
    const [pss, ms, mps, ls, us] = await Promise.all([db.collection('players').get(), META.get(), MAP.get(), LIVE.get(), getAuth().listUsers(1000)]);
    const meta = data(ms) || {}, map = mapOf(mps), live = data(ls) || { m: {} }, now = Date.now(); R.evSet(meta); R.npUse(meta);
    const acct = {}; us.users.forEach(u => { acct[u.uid] = { a: (u.email || '').replace(/@zhulu\.game$/, ''), seen: msOf(u.metadata.lastRefreshTime || u.metadata.lastSignInTime), made: msOf(u.metadata.creationTime) }; });
    const players = [];
    pss.forEach(d => {
      const p = who(d); if (!p || !p.uid) return;
      R.settle(p, now, (meta.season || {}).speed || 1);
      const pw = p.squads.map((s, i) => s.g[0] ? R.power(R.squadUnits(p, i), p.starve) : 0);
      players.push({
        uid: p.uid, acct: (acct[p.uid] || {}).a || '', alias: p.alias, fac: p.fac, land: p.land.length, score: R.seasonScore(p), palace: p.bld.palace,
        power: Math.max(0, ...pw), troops: R.troopsOf(p), gens: Object.keys(p.gens).length, tokens: p.tokens, coin: p.coin || 0, res: p.res,
        wins: p.wins || 0, starve: !!p.starve, ban: !!p.ban, push: !!(p.push && p.push.length && !p.pushOff), created: p.created, last: Math.max(p.last || 0, (acct[p.uid] || {}).seen || 0),
        gar: p.squads.filter(s => s.st === 'gar').map(s => ({ at: s.at, amb: !!s.amb })), home: p.home, ai: p.ai ? p.ai.ty : null, mt: p.mt || 0,
        ...(p.ai ? {} : { g: Object.fromEntries(Object.entries(p.gens).map(([id, g]) => [id, R.genLv(g.exp) * 100 + (g.up || 0)])), trial: R.trialTop(p), gear: Object.keys(p.gear || {}).length, god: Object.values(p.gear || {}).filter(x => (R.GEAR[x.b] || {}).own).length, tp: p.tp || 0, twd: p.twd || 0, bp: p.bp || 0, xt: p.xt || 0, mr: p.mr || 0, face: R.avatarOf(p), pt: PT.view(p), on: inGame(p, now), gmok: p.gmok === 1 })
      });
    });
    const orphans = us.users.filter(u => !players.some(p => p.uid === u.uid)).map(u => ({ uid: u.uid, acct: (u.email || '').replace(/@zhulu\.game$/, ''), made: acct[u.uid].made }));
    const cities = R.CITIES.map(c => { const o = map.t[R.key(c.c, c.r)]; return { name: c.name, lv: c.lv, f: o ? o.f : null, a: o ? o.a : null }; });
    return { now, meta: { season: meta.season, count: meta.count, history: meta.history || [], ann: meta.ann || null, gate: meta.gate || null, ev: meta.ev || null, mind: meta.mind || {}, ai: await aiCfg(), open: meta.open || 0, openAt: meta.openAt || 0, openDays: meta.openDays || 0, openKeep: !!meta.openKeep, born: meta.born || 0, wiping: meta.wiping || 0, fun: Object.assign({}, meta.fun, { bx: live.bx || 0 }) }, players, orphans, cities, nat: R.natScore(map), tiles: Object.keys(map.t).length, marches: Object.values(live.m).filter(m => m.ph === 'go').length };
  },
  /** 一位玩家的全部資料＋最近的戰報（只留看得懂的欄位，不帶整場戰鬥） */
  async player(a) {
    const uid = String(a.uid || '-'), [ps, ms, rs] = await Promise.all([P(uid).get(), META.get(), db.collection(`players/${uid}/reports`).orderBy('t', 'desc').limit(12).get()]), p = data(ps), meta = data(ms) || {}; if (!p) fail('找不到這位玩家');
    R.evSet(meta); R.npUse(meta); R.settle(p, Date.now(), (meta.season || {}).speed || 1); let acct = '', made = 0, last = 0; if (!p.ai) try { const u = await getAuth().getUser(uid); acct = (u.email || '').replace(/@zhulu\.game$/, ''); made = msOf(u.metadata.creationTime); last = msOf(u.metadata.lastRefreshTime || u.metadata.lastSignInTime); } catch (e) { logger.warn('getUser', e.code || 'error'); }
    const KEEP = ['t', 'kind', 'name', 'lv', 'win', 'draw', 'dwin', 'taken', 'text', 'by', 'foe', 'mr'], n = v => (v === undefined ? null : v);
    return { p: seeP(p), acct, made, last, title: R.titleOf(meta, uid) || 0, rep: rs.docs.map(d => { const r = d.data(), o = {}; for (const k of KEEP) if (r[k] != null) o[k] = n(r[k]); return o; }) };
  },
  /** 直接調整一位玩家。a.set＝{ 路徑: 新的值 }（寫法和範圍在 edit.js），a.tell＝進遊戲時跳出來告訴他 */
  async edit(a) {
    const meta = data(await META.get()) || {}, speed = (meta.season || DEFAULT_SEASON(Date.now())).speed || 1; let ch = null, p = null, told = null;
    await db.runTransaction(async tx => {
      const now = Date.now(); p = data(await tx.get(P(String(a.uid || '-')))); told = null; if (!p) fail('找不到這位玩家'); if (p.ai) fail('AI 諸侯只能看，不能調整');
      R.evSet(meta); R.npUse(meta); R.settle(p, now, speed); ch = ED.apply(p, a.set, { now, rnd: rnd() }); if (!ch.length) fail('沒有改到任何東西');
      const text = String(a.text || '').trim().slice(0, 60), r = a.tell ? ED.gain(ch) : null; if (r) { p.gift = { t: now, text: text || '管理員送你的東西', r }; told = p; }
      tx.set(P(p.uid), bump(p)); tx.set(ALOG.doc(), { t: now, u: p.uid, a: p.alias, k: 'edit', c: JSON.stringify(ch), x: text });
    });
    if (told) await push([{ p: told, tag: 'gift', title: '【獎勵】管理員送你禮物', body: told.gift.text }]).catch(e => logger.warn('gift', e.message));
    return { ch, p: seeP(p) };
  },
  /** 伺服器錯誤：最近 40 種 */
  async errs() { return { l: (data(await db.doc('admin/errs').get()) || { l: [] }).l }; },
  /** 調整紀錄：a.uid 只看一個人。復原：照那一筆改回去，只能復原一次 */
  async alog(a) {
    const q = await (a.uid ? ALOG.where('u', '==', String(a.uid)) : ALOG.orderBy('t', 'desc').limit(80)).get();
    return { l: q.docs.map(d => { const x = d.data(); return { id: d.id, t: x.t, u: x.u, a: x.a, k: x.k, ch: x.c ? JSON.parse(x.c) : null, x: x.x || '', un: x.un || 0 }; }).sort((x, y) => y.t - x.t).slice(0, 80) };
  },
  async undo(a) {
    const id = String(a.id || '').replace(/[^\w-]/g, '') || '-', meta = data(await META.get()) || {}, speed = (meta.season || DEFAULT_SEASON(Date.now())).speed || 1; let n = 0, p = null;
    await db.runTransaction(async tx => {
      const ref = ALOG.doc(id), x = data(await tx.get(ref)), now = Date.now(); if (!x || !x.c || !x.u || x.u === 'all') fail('這一筆不能復原'); if (x.un) fail('這一筆已經復原過了');
      p = data(await tx.get(P(x.u))); if (!p) fail('找不到這位玩家'); R.evSet(meta); R.npUse(meta); R.settle(p, now, speed); n = ED.undo(p, JSON.parse(x.c), { now, rnd: rnd() });
      tx.set(P(p.uid), bump(p)); tx.update(ref, { un: now });
    });
    return { n, p: seeP(p) };
  },
  /** 忘記密碼：換一組新的。舊密碼查不到也不需要；新密碼不寫進任何紀錄。換完之後，原本登入的手機要重新登入 */
  async userPw(a) {
    const pw = String(a.newPw || ''); if (pw.length < 6 || pw.length > 32) fail('新密碼要 6 到 32 個字');
    const p = data(await P(String(a.uid || '-')).get()); if (!p || p.ai) fail('找不到這位玩家');
    let u; try { u = await getAuth().updateUser(p.uid, { password: pw }); } catch (e) { logger.warn('userPw', e.code || 'error'); fail(e.code === 'auth/user-not-found' ? '這個角色沒有登入帳號' : '重設失敗，請再試一次'); }
    await alog({ u: p.uid, a: p.alias, k: 'pw' }); return { acct: (u.email || '').replace(/@zhulu\.game$/, '') };
  },
  /** 發獎勵：a.uid 為 'all' 時發給所有人 */
  async give(a) {
    const r = { tokens: Math.max(0, a.tokens | 0), coin: Math.max(0, a.coin | 0), res: {}, bag: {} }, MT = ['twd', 'tp', 'bp', 'xt', 'mr', 'horn', 'hb'];
    for (const k of MT) if (a[k] > 0) r[k] = Math.min(9999, a[k] | 0);
    for (const k of R.RES) if (a.res && a.res[k] > 0) r.res[k] = a.res[k] | 0;
    for (const id in (a.bag || {})) if (R.ITEMS[id] && a.bag[id] > 0) r.bag[id] = a.bag[id] | 0;
    if (!r.tokens && !r.coin && !MT.some(k => r[k]) && !Object.keys(r.res).length && !Object.keys(r.bag).length) fail('沒有要發的東西');
    const text = String(a.text || '').slice(0, 60) || '管理員發放的獎勵';
    const uids = a.uid === 'all' ? (await db.collection('players').get()).docs.map(d => d.id).filter(u => !R.isAI(u)) : [a.uid];
    const got = [], one = a.uid !== 'all'; let ch = null;
    for (const uid of uids) {
      await db.runTransaction(async tx => {
        const p = data(await tx.get(P(uid))); if (!p) return;
        if ((p.v || 1) < R.VERSION) R.migrate(p);
        if (one) { const f = (k, o, key, n) => [k, Math.round((o || {})[key] || 0), Math.round((o || {})[key] || 0) + n]; ch = MT.concat(['tokens', 'coin']).filter(k => r[k]).map(k => f(k, p, k, r[k])).concat(Object.keys(r.res).map(k => f('res.' + k, p.res, k, r.res[k])), Object.keys(r.bag).map(k => f('bag.' + k, p.bag, k, r.bag[k]))); }
        for (const k of MT) if (r[k]) p[k] = (p[k] || 0) + r[k];
        if (r.tokens) p.tokens += r.tokens;
        if (r.coin) p.coin = (p.coin || 0) + r.coin;
        for (const k in r.res) p.res[k] = (p.res[k] || 0) + r.res[k];
        p.bag = p.bag || {}; for (const id in r.bag) p.bag[id] = (p.bag[id] || 0) + r.bag[id];
        p.gift = { t: Date.now(), text, r };
        tx.set(P(uid), bump(p)); got.push(p);
      });
    }
    await alog(one ? { u: a.uid, a: (got[0] || {}).alias || '', k: 'give', c: JSON.stringify(ch || []), x: text } : { u: 'all', a: `所有玩家（${got.length} 位）`, k: 'give', c: JSON.stringify(MT.concat(['tokens', 'coin']).filter(k => r[k]).map(k => [k, 0, r[k]]).concat(Object.keys(r.res).map(k => ['res.' + k, 0, r.res[k]]), Object.keys(r.bag).map(k => ['bag.' + k, 0, r.bag[k]]))), x: text });
    await push(got.map(p => ({ p, tag: 'gift', title: '【獎勵】管理員送你禮物', body: text })));
    return { n: got.length };
  },
  async ban(a) { await P(a.uid).update({ ban: !!a.on }); await alog({ u: a.uid, a: String(a.alias || '').slice(0, 12), k: a.on ? 'ban' : 'unban' }); return {}; },
  /** 刪除玩家（測試帳號）：放掉他的土地、國家人數 -1、名字釋出 */
  async remove(a) {
    let gone = '';
    await db.runTransaction(async tx => {
      const [ps, ms, mps] = await Promise.all([tx.get(P(a.uid)), tx.get(META), tx.get(MAP)]);
      const p = data(ps), meta = data(ms) || {}, map = mapOf(mps);
      if (p) {
        gone = p.alias; for (const k in map.t) if (map.t[k].o === p.uid) delete map.t[k];
        if (!p.ai && meta.count && meta.count[p.fac] > 0) meta.count[p.fac]--;      // 各國人數只算真人
        if (meta.aliases && meta.aliases[p.alias] === p.uid) delete meta.aliases[p.alias];
        tx.delete(P(a.uid)); tx.set(MAP, mapDoc(map)); tx.set(META, meta);
      }
    });
    const rs = await db.collection(`players/${a.uid}/reports`).listDocuments();
    for (let i = 0; i < rs.length; i += 400) { const b = db.batch(); rs.slice(i, i + 400).forEach(d => b.delete(d)); await b.commit(); }
    if (a.auth) await getAuth().deleteUser(a.uid).catch(() => {});
    if (!R.isAI(a.uid)) await alog({ u: a.uid, a: gone, k: 'del' });
    return {};
  },
  /** 公告：顯示在所有玩家畫面上，也發到三國頻道 */
  async announce(a) {
    const text = String(a.text || '').trim().slice(0, 120); if (!text) fail('公告內容是空的');
    const now = Date.now();
    await META.update({ ann: { t: now, text } });
    for (const f of ['wei', 'shu', 'wu']) await db.runTransaction(async tx => { const c = data(await tx.get(db.doc('chat/' + f))) || { m: [] }; c.m = (c.m || []).concat([{ u: 'sys', a: '公告', t: now, x: text, sys: true }]).slice(-60); tx.set(db.doc('chat/' + f), c); });
    if (a.push) { const ps = await db.collection('players').get(); await push(ps.docs.map(d => ({ p: d.data(), tag: 'ann', title: '【公告】逐鹿', body: text })), true); }
    return {};
  },
  async clearAnn() { await META.update({ ann: null }); return {}; },
  /** 正式開服：測試的進度再清一次、第一季從現在開始算、入口打開。a.keep＝不要清（只把入口打開）；a.days＝第一季幾天 */
  async launch(a) {
    if (String(a.sure || '') !== '開服') fail('請輸入「開服」兩個字確認'); let r = null; const d = Math.min(90, Math.max(7, Math.floor(+a.days) || R.SEASON_DAYS));
    if (!a.keep) { try { r = await wipe('before-open-' + R.day(Date.now())); } catch (e) { await META.update({ wiping: null, 'season.ending': null }).catch(() => {}); throw e; } if (!r) fail('正在清除資料，等一分鐘再試'); }
    const now = Date.now(); await META.update({ 'season.start': now, 'season.end': now + d * 864e5, 'season.days': d, 'season.ending': null }); metaVal = null;
    await META.update({ open: Date.now() }); const gate = await setGate({ on: false }); await alog({ u: 'all', a: '全服', k: 'open' }); return { gate, wiped: r ? r.n : 0, tag: r ? r.tag : '' };
  },
  /** 自動開服：{ at 幾點（毫秒，0＝取消）, days 第一季幾天, keep 留住管理員現在的進度 } */
  async openAt(a) {
    const m = data(await META.get()) || {}, at = Math.floor(+a.at) || 0, now = Date.now(); if (m.open) fail('已經開服了');
    if (at && (at < now + 60e3 || at > now + 60 * 864e5)) fail('時間要在一分鐘之後、六十天以內');
    const p = { openAt: at, openDays: Math.min(90, Math.max(7, Math.floor(+a.days) || R.SEASON_DAYS)), openKeep: !!a.keep }; await META.update(p); metaVal = null; await pubStatus(Object.assign(m, p)); await alog({ u: 'all', a: '全服', k: at ? 'openAt' : 'openNo' }); return p;
  },
  /** 開放或關閉遊戲入口 */
  async gate(a) { const g = {}; if (a.on != null) g.on = !!a.on; if (a.film != null) g.film = !!a.film; if (a.msg) g.msg = String(a.msg).trim().slice(0, 40); return { gate: await setGate(g) }; },
  /** 猜人的玩法：{ on: { 代號: 開不開 } }。早上七點到晚上九點之間打開，馬上出今天的題 */
  async mind(a) {
    const m = data(await META.get()) || {}, o = Object.assign({}, m.mind); for (const k of Object.keys(R.MIND)) if (a.on && a.on[k] != null) { if (a.on[k]) o[k] = 1; else delete o[k]; }
    await META.update({ mind: o }); metaVal = null; mindDone = ''; const meta = Object.assign({}, m, { mind: o }), now = Date.now(), x = data(await MINDX.get());
    // 今天的題已經出了，但是剛打開的那一種沒有題：還沒有人動過的話，重新出一次
    if (x && x.day === R.miDay(now) && now < R.miShow(now) && ((o.paper && x.ans == null) || (o.spoil && !(x.pr || []).length) || (o.trap && !Object.keys(x.tg || {}).length))) { const mine = Object.values(await everyone()).filter(p => p.mi && p.mi.d === x.day); if (!mine.some(p => p.mi.c || p.mi.a != null || p.mi.q || p.mi.h)) { for (const p of mine) await P(p.uid).update({ mi: null, rev: (p.rev || 0) + 1 }); x.day = ''; await MINDX.set(x); } }
    ycDone = ''; if (o.yecha) await ycTick(now, meta, true); if (R.miDaily(meta)) await mindTick(now, meta, true); await alog({ u: 'all', a: '全服', k: 'mind', x: Object.keys(o).map(k => R.MIND[k]).join('、') || '全部關掉' }); return { mind: o };
  },
  /** 新玩法的開關：{ on: { drill: 1 } }。值記的是打開的時間 */
  async nx(a) { const nx = Object.assign({}, (data(await META.get()) || {}).nx), l = []; for (const k in R.NX) if (a.on && a.on[k] !== undefined) { if (a.on[k]) nx[k] = nx[k] || Date.now(); else delete nx[k]; l.push(`${R.NX[k]}${a.on[k] ? '開' : '關'}`); } if (!l.length) fail('沒有要改的'); await META.update({ nx }); metaVal = null; R.nxUse(nx); await alog({ u: 'all', a: '全服', k: 'mind', x: '新玩法 ' + l.join('、') }); return { nx }; },
  /** 夜叉局的比例：{ pay: { hit: 30, … } }，沒給的用原本的；reset＝全部改回原本的 */
  async yecha(a) { const y = {}; if (!a.reset) for (const k in R.YC.pay) { const v = Number((a.pay || {})[k]); if ((a.pay || {})[k] != null && Number.isFinite(v)) y[k] = v; } const o = R.ycPay({ yc: y }); await META.update({ yc: a.reset ? null : o }); metaVal = null; await alog({ u: 'all', a: '全服', k: 'mind', x: a.reset ? '夜叉局比例改回原本的' : '夜叉局比例 ' + Object.values(o).join('、') }); return { yc: o }; },
  /** 節慶活動：off＝全部關掉、reset＝照內建的檔期、給日期＝加開一檔（台灣日期，頭尾都算） */
  async event(a) {
    let ev = null; const D = /^\d{4}-\d\d-\d\d$/;
    if (a.off) ev = { off: 1 }; else if (!a.reset) { if (!D.test(a.from || '') || !D.test(a.to || '') || a.to < a.from) fail('日期不對'); if (Date.parse(a.to) - Date.parse(a.from) > 31 * 864e5) fail('一檔最多 31 天'); ev = { id: 'm' + a.from.replace(/-/g, '').slice(2), n: String(a.n || '').trim().slice(0, 8) || '加開', from: a.from, to: a.to }; }
    await META.update({ ev }); metaVal = null; hbDone = ''; return { ev };
  },
  /** 維護中也能進來的帳號 */
  async gateAllow(a) {
    const m = data(await META.get()) || {}, al = new Set((m.gate && m.gate.allow) || []);
    if (a.on) al.add(a.uid); else al.delete(a.uid);
    return { gate: await setGate({ allow: [...al].filter(Boolean) }) };
  },
  /** 調整賽季設定 */
  async season(a) {
    const m = data(await META.get()) || {}, s = m.season || DEFAULT_SEASON(Date.now());
    if (a.end) { const t = +a.end; if (!(t > Date.now())) fail('結束時間要在未來'); s.end = t; }
    if (a.name) s.name = String(a.name).slice(0, 20);
    if (a.speed) s.speed = Math.max(1, Math.min(100, +a.speed));
    if (a.days) s.days = Math.max(1, Math.min(90, a.days | 0));
    if (a.siege != null) s.siegeAlways = !!a.siege;
    if (a.cls != null) s.cls = !!a.cls;
    await META.update({ season: s }); metaVal = null;
    return { season: s };
  },
  /** AI 諸侯：開關、每國幾位（auto＝自動補滿） */
  async lords(a) {
    const c = { at: 0 }; if (a.on != null) c.on = !!a.on; if (a.want !== undefined) c.want = a.want === null || a.want === 'auto' ? null : Math.max(0, Math.min(5, a.want | 0));
    await AI.set(c, { merge: true }); const cfg = await aiCfg(); await META.update({ noai: !cfg.on }); metaVal = null;
    if (!cfg.on) await lordGone(); else if (c.want != null) await lordTrim(c.want);
    if (cfg.on) await census(data(await META.get()) || {}, Date.now());
    return { ai: await aiCfg() };
  },
  /** 測試服紀錄：每個人投入了多少。a.redo 重新記錄一次（換地圖之前的那份會留在 first） */
  async legacy(a) {
    let d = data(await LEGACY.get());
    if (!d || a.redo) { const x = LG.snapshot(await everyone(), data(await META.get()) || {}, await accts(), Date.now()); if (d) x.first = d.first || Object.assign({}, d, { first: null }); await LEGACY.set(x); d = x; }
    return d;
  },
  async endSeason() { const s = await endSeason(true); if (!s) fail('已經在結算中了'); return s; },
  async ping() { return { ok: true }; },
  async setPw(a) {
    const pw = String(a.newPw || ''); if (pw.length < 6) fail('新密碼至少 6 個字');
    const salt = crypto.randomBytes(16).toString('hex');
    await ADMIN_CFG.set({ salt, hash: hashPw(pw, salt), made: Date.now(), fails: [], dev: [] });      // 換密碼：記過的手機全部重新認
    return {};
  }
};
Object.assign(ADMIN_OPS, require('./codes.js')({ db, data, fail, alog, bump, R, crypto }), require('./stir.js')({ db, data, fail, alog, bump, R, P, META, AUC, LIVE, push, stale: () => { metaVal = null; } }));
const GMR = require('./gmrun.js')({ db, data, fail, bump, R, P, GMD, ED, rnd, getAuth, metaNow, check, logger });
exports.admin = onCall({ cors: true, timeoutSeconds: 300, memory: '512MiB', maxInstances: 1 }, async req => {
  const a = req.data || {};
  try {
    const st = await checkPw(a.pw, a.dev);
    if (!st) throw new HttpsError('permission-denied', '後台密碼錯誤');
    const fn = ADMIN_OPS[a.op];
    if (!fn) throw new HttpsError('invalid-argument', '沒有這個管理功能');
    const r = await fn(a);
    return st === 'new' ? Object.assign({ firstPw: true }, r) : r;
  } catch (e) {
    if (e instanceof HttpsError) throw e;
    if (e.user) throw new HttpsError('failed-precondition', e.message);
    oops('後台 ' + ((req.data || {}).op || ''), e); await flushErrs(); throw new HttpsError('internal', e.message || '伺服器錯誤');
  }
});

/** 防連點、防腳本亂刷：同一個人 10 秒內最多 120 次，超過就直接擋掉，不碰資料庫 */
const HOT = new Map();
function tooFast(uid) { const now = Date.now(), h = HOT.get(uid); if (!h || now - h.t > 10e3) { if (HOT.size > 500) HOT.clear(); HOT.set(uid, { t: now, n: 1 }); return false; } return ++h.n > 120; }
/** 兌換碼亂猜：十分鐘內打錯 12 次就先停，不碰資料庫 */
const BADC = new Map();
const badCode = (uid, add) => { const now = Date.now(); let h = BADC.get(uid); if (!h || now - h.t > 10 * 60e3) { if (BADC.size > 500) BADC.clear(); BADC.set(uid, h = { t: now, n: 0 }); } if (add) h.n++; return h.n >= 12; };
/** 玩家的唯一入口：{ op, a } → { out, p, live, mapRev } */
exports.act = onCall({ cors: true }, async req => {
  const { op, a, v } = req.data || {};
  if (op === 'ping') return { ok: 1, now: Date.now() };           // 保溫、校正時鐘用，不碰資料庫
  if (!req.auth) throw new HttpsError('unauthenticated', '請先登入');
  if (tooFast(req.auth.uid)) throw new HttpsError('resource-exhausted', '操作太快了，休息十秒再試');
  try {
    if (op === 'here' || op === 'away') { await PT.beat(req.auth.uid, op === 'away'); return { now: Date.now() }; }      // 只寫一筆，順便把這段時間記進遊玩時數
    if (op === 'sync') return await syncMine(req.auth.uid, argsOf(op, a).id);
    if (op === 'gm') return await GMR(req.auth.uid, a && typeof a === 'object' ? a : {});      // 管理員模式：開、關、改數據
    if (op === 'chest') { const x = R.chestOf(await metaNow(), Date.now(), req.auth.uid); if (x && x.c.id === argsOf(op, a).id && !x.left) fail('慢了一步，全部被搶走了'); }      // 已經搶完就不用再碰資料庫
    if (op === 'batch') { const l0 = (a || {}).list, list = (Array.isArray(l0) ? l0 : []).slice(0, 20); if (!list.length || !list.every(x => x && has(NEED, x.op) && !Object.keys(NEED[x.op]).length)) fail('沒有這個操作'); list.forEach((x, i) => { list[i] = { op: x.op, a: argsOf(x.op, x.a) }; }); const r = await run(req.auth.uid, op, {}, list, v); await flushErrs(15e3); return r; }
    if (!has(NEED, op)) fail('沒有這個操作');
    if (op === 'redeem' && badCode(req.auth.uid)) fail('打錯太多次了，過十分鐘再試');
    return await run(req.auth.uid, op, argsOf(op, a), null, v);
  } catch (e) {
    if (op === 'redeem' && /沒有這組/.test(e.message || '')) badCode(req.auth.uid, 1);
    if (e.user) throw new HttpsError('failed-precondition', e.message);
    oops(op, e); await flushErrs(15e3); throw new HttpsError('internal', '伺服器忙碌，請再試一次');
  }
});
/* 省用量：每分鐘只醒來看一眼有沒有部隊抵達（讀兩份資料，不到 0.1 秒）。
 * 諸侯行動、普查、排行這些重的工作看時段：晚上五點到半夜和假日白天每 2 分鐘，平日白天每 5 分鐘，半夜宵禁每 15 分鐘；維護中沒有人玩，最快也是每 5 分鐘。
 * 不再每分鐘戳 act 保溫：玩家打開遊戲時自己會先叫醒伺服器（net.js 的 post('ping')）。 */
const paceOf = (now, shut) => { const d = new Date(now + 8 * 3600e3), h = d.getUTCHours(), off = R.dayOff(now); return process.env.ZL_TEST ? 1 : h < 7 ? 15 : h >= 17 || off ? (shut ? 5 : 2) : shut ? 15 : 5; };

/** 每分鐘：處理所有已抵達的部隊、清掉已回城的行軍、時間到就結算賽季 */
exports.tick = onSchedule({ schedule: 'every 1 minutes', timeZone: 'Asia/Taipei', region: 'asia-east1', timeoutSeconds: 300, memory: '512MiB', cpu: 0.5, concurrency: 1, maxInstances: 1 }, async () => {      // 每分鐘都要跑，規格減半就省一半
  try { await beat(); } catch (e) { oops('tick', e); throw e; } finally { await flushErrs(); }
});
async function beat() {
  const now = Date.now(), min = Math.floor(now / 60e3), m0 = metaVal, rest = R.curfew(now) && R.curfew(now - 5 * 60e3);      // 宵禁的時候不會有人打人，不用看有沒有藏起來的部隊
  const [ls, hs] = await Promise.all([LIVE.get(), rest ? null : HID.get()]), live = data(ls) || { m: {} }, hid = Object.entries(((hs && data(hs)) || {}).m || {}).filter(([, x]) => x.t1 <= now);
  const due = Object.values(live.m).filter(m => m.ph === 'go' && m.t1 <= now), back = Object.values(live.m).filter(m => m.ph === 'back' && m.t2 <= now);
  // 回到城裡的部隊，手機自己會看時間收掉；為了清它寫一次等於線上每個人各讀一次，所以累積 12 隊或放了 20 分鐘才清（平常有人出兵、打仗時會順便清）
  const stale = back.length >= 12 || back.some(m => now - m.t2 > 20 * 60e3) || Object.values(live.sg || {}).some(x => x.e <= now) || Object.values(live.ra || {}).some(x => x.t + 5 * 60e3 < now) || Object.values(live.ct || {}).some(x => now - x.t > R.CITY_REST);
  // 這一分鐘沒有任何事要做，而且 10 分鐘內確認過一切正常：連全服設定都不用讀。只要有事做，下面一定重讀最新的（清空、結算賽季的時候才不會寫壞）
  const calm = m0 && !process.env.ZL_TEST && now - metaAt < 10 * 60e3 && m0.open && m0.gate && m0.season && !m0.season.ending && !m0.wiping && !m0.moving && (m0.ep || 0) >= R.EPOCH && (m0.mapv || 1) >= R.MAPV && now < m0.season.end - 11 * 60e3;
  if (calm && !due.length && !hid.length && !stale && !auNow(now) && !mindDue(m0, now) && !live.bx && min % paceOf(now, !!m0.gate.on) && !R.rallies(live, null, now).length) return;
  const ms = await META.get(), meta = data(ms) || {}; if (ms.exists) { metaVal = meta; metaAt = now; }
  // 大改版開始：先備份，再關閉入口，只留管理員自己的角色（化名 ADMIN）
  if (ms.exists && !meta.gate) {
    try { await backup('before-1.0'); await setGate({ on: true, allow: [(meta.aliases || {}).ADMIN].filter(Boolean) }); logger.info('gate closed'); } catch (e) { oops('gate', e); }
    return;
  }
  if (meta.born && meta.born !== bornSeen) { if (bornSeen) { dayDone = bossDone = aucDone = hbDone = mindDone = ''; rankAt = 0; } bornSeen = meta.born; }      // 後台按了歸零或開服：這台記著的「今天做過了」全部重來
  gated(meta, ''); seasonNow = meta.season || null; R.evSet(meta); R.npUse(meta);
  // 正式服的規則上線：測試服的進度全部歸零一次（先備份）
  if (ms.exists && (meta.ep || 0) < R.EPOCH) { try { await wipe('before-ep' + R.EPOCH); } catch (e) { oops('wipe', e); await META.update({ wiping: null, 'season.ending': null }).catch(() => {}); } return; }
  if (ms.exists && (meta.mapv || 1) < R.MAPV) { try { await moveMap(); } catch (e) { oops('moveMap', e); await META.update({ moving: null }).catch(() => {}); } return; }
  if (meta.season && !meta.season.ending && now >= meta.season.end && !(meta.gate && meta.gate.on)) { try { await endSeason(false); } catch (e) { oops('season', e); } return; }
  // 正在結算或清空：什麼都不要寫。超過 12 分鐘還沒好就是中途斷掉了，解開讓下一分鐘重做
  const busy = (meta.season || {}).ending || meta.wiping; if (busy) { if (now - busy > 12 * 60e3) { await META.update({ 'season.ending': null, wiping: null }); metaVal = null; logger.warn('unlock', busy); } return; }
  // 這一版要打開的玩法：貢品和大主堡 20～25、夜叉局（第一輪哪一天看 R.YC.from）。只做一次，之後後台怎麼開關都算數
  if (ms.exists && !(meta.rel || {}).v124) { const nx = Object.assign({}, meta.nx, { gong: (meta.nx || {}).gong || now }), mind = Object.assign({}, meta.mind, { yecha: 1 }), rel = Object.assign({}, meta.rel, { v124: now }); await META.update({ nx, mind, rel, yc: null }); Object.assign(meta, { nx, mind, rel, yc: null }); metaVal = null; R.npUse(meta); await alog({ u: 'all', a: '全服', k: 'mind', x: '新玩法 貢品開、夜叉局開' }).catch(() => {}); }
  // 還沒正式開服：平常等管理員在後台按。有設定開服時間的話，時間到就自己開
  if (ms.exists && meta.gate && meta.gate.on && !meta.open) {
    if (meta.openAt && now >= meta.openAt) { try { await ADMIN_OPS.launch({ sure: '開服', days: meta.openDays, keep: meta.openKeep }); logger.info('auto open'); } catch (e) { oops('auto open', e); } return; }
  }
  for (const m of due) { try { await resolveMarch(m.id); } catch (e) { oops('resolve', m.id, e); } }
  for (const [id, x] of hid) { try { await resolveMarch(id, x.u); } catch (e) { oops('resolve', id, e); } }
  if (stale) await db.runTransaction(async tx => { const s = await tx.get(LIVE), l = data(s) || { m: {} }; R.ops.cleanLive({ now: Date.now(), live: l }); tx.set(LIVE, bump(l)); });
  try { await auctionTick(now, meta, live.bx); } catch (e) { oops('auction', e); }
  try { await mindTick(now, meta); } catch (e) { oops('mind', e); }
  try { await ecTick(now, meta); } catch (e) { oops('econ', e); }
  try { await ruTick(now, meta); } catch (e) { oops('rule', e); }
  try { await ycTick(now, meta); } catch (e) { oops('yecha', e); }
  // 每日戰局：今天的題目還沒有就馬上出（剛過 00:00、剛開服、剛歸零），有了就不會再讀資料
  try { const today = R.day(now); if (dayDone !== today) { const seed = await daySeed(today); await db.runTransaction(async tx => { const x = await dayOf(tx, today, seed); if (x.team) { tx.set(DAY, bump(x.doc)); tx.set(DAYX, { day: today, team: x.team }); } }); dayDone = today; await PUB.update({ dayq: today }).catch(() => {}); } } catch (e) { oops('daily', e); }
  if (min % paceOf(now, !!(meta.gate && meta.gate.on)) && !R.rallies(live, null, now).length) return;      // 還沒輪到：這一分鐘就到這裡
  try { await lords(meta, now, live); } catch (e) { oops('lords', e); }
  try { await rankUp(now); } catch (e) { oops('rank', e); }
  // 收著的通知每 10 分鐘看一次能不能送了
  try { await bossTick(now); } catch (e) { oops('boss', e); }
  try { await redPackets(now); } catch (e) { oops('hb', e); }
  if (min % 10 === 0 || process.env.ZL_TEST) { try { await flushHeld(now); } catch (e) { oops('held', e); } }
}
/* ================= 人心 =================
 * 早上七點出題（邸報、分贓的對象、套話的任務），晚上九點揭曉。mindDone 記著今天做到哪裡，做過就不再讀資料。
 * 每一步都能重做：中途斷掉，下一分鐘接著做，不會發兩次 */
let mindDone = '';
const mindStep = now => R.miDay(now) + (now >= R.miShow(now) ? '晚' : '早');
const mindDue = (meta, now) => R.miDaily(meta) && mindDone !== mindStep(now);
async function mindTick(now, meta, force) {
  if (!force && !mindDue(meta, now)) return null; const day = R.miDay(now), night = now >= R.miShow(now), step = mindStep(now); let mx = data(await MINDX.get());
  // 早上：出題。九點以後才打開的，等明天早上再開始
  if (!mx || mx.day !== day) {
    if (night) { mindDone = step; return null; }
    const all = await everyone(), old = data(await MIND.get()), o = R.miMorning({ all, mw: old, mx, meta, now, rnd: rnd() });
    const go = await db.runTransaction(async tx => { const x = data(await tx.get(MINDX)); if (x && x.day === day) return false; tx.set(MINDX, o.mx); tx.set(MIND, bump(Object.assign(o.mw, { rev: (old || {}).rev || 0 }))); return true; });
    mx = go ? o.mx : data(await MINDX.get());
  }
  if (!mx.ok) { const mw = data(await MIND.get()); for (const u of Object.keys(mw.w || {})) await db.runTransaction(async tx => { const p = who(await tx.get(P(u))); if (p && R.miDeal(p, mw, mx)) tx.set(P(u), bump(p)); }); await MINDX.update({ ok: now }); logger.info('mind', day, Object.keys(mw.w || {}).length); }
  // 晚上：一對一對結，最後公布
  if (night && !mx.night) {
    const mw = data(await MIND.get()) || {}, us = Object.keys(mw.w || {}), pr = mx.pr || [], done = {};
    for (const [a, b] of pr.concat(us.filter(u => !pr.some(x => x.includes(u))).map(u => [u, null]))) await db.runTransaction(async tx => { const pa = who(await tx.get(P(a))), pb = b ? who(await tx.get(P(b))) : null; if (R.miClose(pa, pb, mx)) for (const p of [pa, pb]) if (p) tx.set(P(p.uid), bump(p)); for (const p of [pa, pb]) if (p) done[p.uid] = p; });
    await db.runTransaction(async tx => { const w = data(await tx.get(MIND)), x = data(await tx.get(MINDX)); if (!x || x.day !== day || x.night) return; R.miNight(w, x, Object.values(done), now); tx.set(MIND, bump(w)); tx.set(MINDX, x); });
    const w = data(await MIND.get()) || {}, out = Object.values(done).map(p => { const n = R.miPush(p, w); return n ? { p, tag: 'mind', title: n.title, body: n.body } : null; }).filter(Boolean); if (out.length) await push(out);
  }
  mindDone = step; return { day, night };
}
/* ================= 商道、治理、暗線 =================
 * 第一次有人用到的時候才開張；季末兩份都刪掉 */
async function econ(tx, now) { const [a, b] = await Promise.all([tx.get(EC), tx.get(EX)]); let ec = data(a), ex = data(b), fresh = false; if (!ec || !ex) { ec = R.ecNew(now); ex = R.exNew(); fresh = true; } return { ec, ex, fresh }; }
let ecHour = 0, ecDue = 0;
/** 每分鐘：只有整點、或有商隊要到了才讀資料 */
async function ecTick(now, meta) {
  if (!R.miOn || !((meta.nx || {}).trade || (meta.nx || {}).spy)) return; const h = Math.floor(now / 3600e3); if (ecHour === h && now < ecDue) return; let out = [];
  await db.runTransaction(async tx => { const { ec, ex } = await econ(tx, now); out = R.ecRun(ec, ex, now, rnd()); tx.set(EC, bump(ec)); tx.set(EX, ex); const l = Object.values(ec.cv).flatMap(c => [c.tm, c.t1]).filter(t => t > now); ecDue = Math.min(now + 5 * 60e3, ...l); });
  ecHour = h; await tell(out);
}
/** 半夜 12 點的治理結算：地圖和所有人一次讀、一次寫，中途斷掉就等於沒發生，下一分鐘再來 */
let ruDone = 0;
async function ruTick(now, meta) {
  if (!((meta.nx || {}).rule || (meta.nx || {}).spy || R.rdOn(meta))) return; const day = R.ruDay(now); if (ruDone === day) return; const ids = (await db.collection('players').listDocuments()).map(r => r.id); let o = null;
  await db.runTransaction(async tx => { o = null; const [mp, ls] = await Promise.all([tx.get(MAP), tx.get(META)]), { ec, ex, fresh } = await econ(tx, now), m = data(ls), ps = {}; if ((ec.rn || 0) >= day || (m.season || {}).ending) return; for (const u of ids) { const p = who(await tx.get(P(u))); if (p && p.uid && !p.ai) { R.settle(p, now, (m.season || {}).speed); ps[u] = p; } } const map = mapOf(mp); if (!ec.rn) { ec.rn = day; o = { notes: [] }; tx.set(EC, bump(ec)); if (fresh) tx.set(EX, ex); return; }
    o = R.ruNight({ ps, map, ec, meta: m, now, rnd: rnd() }); if (!o) { ec.rn = day; o = { notes: [], wlog: [], mv: [], us: [] }; } if ((m.nx || {}).spy) { o.notes.push(...R.spNight(ex, ps, now)); tx.set(EX, ex); o.us = [...new Set(o.us.concat(Object.keys(ps).filter(u => ps[u].cl)))]; } const wk = R.rdWeek({ ps, map, ec, meta: m, now }), md = {}; if (m.rd) md.rd = m.rd; if (wk) o.wlog.push({ t: now, k: 'road', c: Object.entries(m.rd.tot).map(([f, n]) => `${R.FAC_NAME[f]} ${n}`).join('、') }); if (o.wlog.length) md.log = R.addLog(m, o.wlog);
    tx.set(EC, bump(ec)); if (fresh) tx.set(EX, ex); if (o.mv.length || o.us.some(u => (ps[u].mo.lg[0] || {}).yt)) tx.set(MAP, mapDoc(map)); for (const u of o.us) tx.set(P(u), bump(ps[u])); if (Object.keys(md).length) tx.update(META, md); });
  ruDone = day; if (o && o.mv) logger.info('rule', day, o.us.length, o.mv.length); metaVal = null; if (o) await tell(o.notes);
}
const tell = async l => { const out = []; for (const n of l || []) if (n.k === 'tell') { const p = data(await P(n.uid).get()); if (p) out.push({ p, tag: n.tag || 'nx', title: n.title, body: n.body }); } if (out.length) await push(out); };
/* ================= 夜叉局 =================
 * 八點發牌、十八點通知投票、二十點開牌。ycDone 記著今天做到哪裡，做過就不再讀資料；每一步都能重做 */
let ycDone = '';
async function ycTick(now, meta, force) {
  if (!R.miOn(meta, 'yecha')) return; const day = R.day(now), ph = R.ycPhase(now), key = day + ph; if (ph === 'wait' || (!force && ycDone === key)) return; let yx = data(await YCX.get());
  if (!yx || yx.day !== day) {      // 下午四點以後才打開的，明天再開始
    if (now >= R.ycAt(now, 16)) { ycDone = key; return; } const all = await everyone(), old = data(await YC.get()), o = R.ycDeal({ all, old, now, rnd: rnd() });
    const go = await db.runTransaction(async tx => { const x = data(await tx.get(YCX)); if (x && x.day === day) return false; tx.set(YCX, o.yx); tx.set(YC, bump(Object.assign(o.yw, { rev: (old || {}).rev || 0 }))); return true; }); yx = go ? o.yx : data(await YCX.get());
  }
  if (!yx.ok) { const us = [...new Set(Object.keys(yx.cl || {}).concat(yx.y || []))], out = []; for (const u of us) await db.runTransaction(async tx => { const p = who(await tx.get(P(u))); if (p && R.ycHand(p, yx)) { tx.set(P(u), bump(p)); out.push(p); } }); await YCX.update({ ok: now }); logger.info('yecha', day, us.length); if (out.length) await push(out.map(p => ({ p, tag: 'yecha', title: '【夜叉局】今天的牌發好了', body: '點開翻牌，看你是天人還是夜叉。晚上六點開始投票' }))); }
  if (ph !== 'talk' && !yx.eve && !yx.night) { const w = data(await YC.get()) || {}, out = []; await YCX.update({ eve: now }); if (ph === 'vote') for (const u of Object.keys(w.w || {})) { const p = data(await P(u).get()); if (p) out.push({ p, tag: 'yecha', title: p.yc && p.yc.r === 'y' ? '【夜叉局】大家開始投票了' : '【夜叉局】開始投票', body: p.yc && p.yc.r === 'y' ? '你不能投票。撐到晚上八點就贏了' : '晚上八點開牌，八點以前都可以改' }); } if (out.length) await push(out); }
  if (ph === 'end' && !yx.night) {
    const done = await db.runTransaction(async tx => { const w = data(await tx.get(YC)), x = data(await tx.get(YCX)); if (!w || !x || x.day !== day || x.night) return null; const ps = {}; for (const u of Object.keys(w.w || {})) { const p = who(await tx.get(P(u))); if (p) ps[u] = p; } if (!R.ycSettle({ yw: w, yx: x, ps, meta, now, rnd: rnd() })) return null; for (const u in ps) tx.set(P(u), bump(ps[u])); tx.set(YC, bump(w)); tx.set(YCX, x); return { w, ps }; });
    if (done) { const out = Object.values(done.ps).map(p => { const n = R.ycPush(p, done.w); return n ? { p, tag: 'yecha', title: n.title, body: n.body } : null; }).filter(Boolean); if (out.length) await push(out); }
  }
  ycDone = key;
}
/** 現在是不是要顧拍賣會 */
const auNow = now => { const h = ((now + 8 * 3600e3) % 864e5) / 3600e3, sp = R.auSp(R.day(now)); return (process.env.ZL_TEST || (h >= (sp ? sp.h[0] : R.AU.h0) && h <= Math.max(R.AU.h1, sp ? sp.h[1] : 0) + .25)) && aucDone !== R.day(now); };
/** 拍賣會：20:00 開場通知大家；到 22:00 為止每分鐘看一次，讓諸侯喊價、時間到就落槌。其他時間不讀資料 */
async function auctionTick(now, meta, bx) {
  const day = R.day(now); if (!auNow(now) && !bx) return;
  const dseed = await daySeed(day), season = meta.season || DEFAULT_SEASON(now); let notes = [];
  const r = await db.runTransaction(async tx => {
    notes = []; const au = R.auRoll(data(await tx.get(AUC)), now), au0 = JSON.stringify(au), others = {};
    for (const u of R.auUsers(au, 'tick', null, '', now)) { const f = who(await tx.get(P(u))); if (f) { R.settle(f, now, season.speed); others[f.uid] = f; } }
    const ctx = { now, uid: '', p: null, au, others, season, dseed, noai: !!meta.noai, rnd: rnd(), notes }, first = !au.an && now >= au.l[0].s, sp = au.l.find(x => x.sp && !x.bx), extra = sp && !sp.an && now >= sp.s && now < sp.e ? sp : null; if (first) au.an = 1; if (extra) sp.an = 1;
    R.auSettle(ctx); R.auWarm(ctx);
    for (const u of new Set(ctx.touched || [])) if (others[u]) tx.set(P(u), bump(others[u]));
    if (JSON.stringify(au) !== au0) tx.set(AUC, bump(au));
    if (ctx.wlog) { tx.update(META, { log: R.addLog(Object.assign({}, meta), ctx.wlog) }); metaVal = null; }
    return { au, first, extra };
  });
  if (r.au.done && r.au.day === day) aucDone = day;
  if (bx && r.au.l.every(x => !x.bx || x.x)) await db.runTransaction(async tx => { const l = data(await tx.get(LIVE)); if (l && l.bx && l.bx <= now) { delete l.bx; tx.set(LIVE, bump(l)); } });      // 盲盒落槌了，不用再每分鐘看
  const spl = r.au.l.filter(x => x.sp); if (r.extra) await extraAuction(r.extra, now); else if (spl.length && spl.every(x => x.x) && ((data(await META.get()) || {}).ann || {}).sp) { await META.update({ ann: null }); metaVal = null; }      // 加開的那一場：開始就通知所有人，結束就把畫面上的公告收掉
  if (r.first && !r.au.done) { const all = (await db.collection('players').get()).docs.map(q => q.data()).filter(p => p && !p.ai && !p.ban && R.auOpen(p)); await push(all.map(p => ({ p, tag: 'auc', title: '【拍賣會】開始了', body: `今晚四場：${r.au.l.filter(x => !x.sp).map(x => R.hm(x.s) + ' ' + x.n.split('、')[0]).join('、')}。一場半小時，出價最高的人帶走` }))); }
  if (notes.length) await pushWarn(notes);
}
/** 管理員加開的拍賣開始了：畫面上方、三國頻道、手機通知都說一次 */
async function extraAuction(L, now) {
  const what = `${L.n}，${L.p.toLocaleString('en-US')} 銅幣起拍`, text = `加開拍賣：${what}，現在開始，${R.hm(L.z)} 落槌，只有今天有`;
  await META.update({ ann: { t: now, text, sp: 1 } }); metaVal = null;
  for (const f of ['wei', 'shu', 'wu']) await db.runTransaction(async tx => { const c = data(await tx.get(db.doc('chat/' + f))) || { m: [] }; c.m = (c.m || []).concat([{ u: 'sys', a: '公告', t: now, x: text + '。點地圖上的「拍賣」就能出價', sys: true }]).slice(-60); tx.set(db.doc('chat/' + f), c); });
  const all = (await db.collection('players').get()).docs.map(q => q.data()).filter(p => p && !p.ai && !p.ban);
  await push(all.map(p => ({ p, tag: 'auc', title: `【加開拍賣】${L.n}`, body: `${L.p.toLocaleString('en-US')} 銅幣起拍，${R.hm(L.z)} 落槌，只有今天有。${R.auOpen(p) ? '現在就能出價' : `先通過百戰試煉第 ${R.AU.open} 關就能出價`}` })), true);
}
/** 整點紅包：活動期間中午、傍晚、晚上各發一包到三國的頻道，同一個時刻只發一次 */
async function redPackets(now) {
  const id = R.hbHour(now); if (!id || hbDone === id) return; const l = (data(await RANK.get()) || {}).l || [];
  for (const f of ['wei', 'shu', 'wu']) await db.runTransaction(async tx => { const CH = db.doc('chat/' + f), c = data(await tx.get(CH)) || { m: [] }; if (R.hbSys(c, id, now, l.filter(x => x.f === f).length)) tx.set(CH, c); });
  hbDone = id;
}
let pubAi = '', dayDone = '', bossDone = '', aucDone = '', hbDone = '', bornSeen = 0;
/** 全服討伐：19:00 通知大家頭目出現了，22:00 結算並通知有打的人。一天只做這兩次 */
async function bossTick(now) {
  const h = new Date(now + 8 * 3600e3).getUTCHours(), k = R.bzLive(now) ? 'an' : h >= R.BZ.h1 ? 'ed' : '', key = R.day(now) + k; if (!k || bossDone === key) return;
  const x = await db.runTransaction(async tx => { const d = R.bzRoll(data(await tx.get(BOS)), now); if (d[k]) return { d }; d[k] = 1; tx.set(BOS, bump(d)); return { d, first: true }; }); bossDone = key; if (!x.first) return;
  const d = x.d, B = R.BOSS[d.k], s = d.snap, all = (await db.collection('players').get()).docs.map(q => q.data()).filter(p => p && !p.ai && !p.ban);
  if (k === 'an') await push(all.filter(p => R.bzOpen(p)).map(p => ({ p, tag: 'boss', title: `【全服討伐】${B.n} Lv${d.lv}`, body: `${B.n}出現在${B.city}，晚上 ${R.BZ.h1} 點前全服一起打倒他！你有 ${R.BZ.tries} 次機會` })));
  else if (s && s.day === d.day) await push(all.filter(p => s.s[p.uid]).map(p => ({ p, tag: 'boss', title: s.win ? `【討伐成功】${B.n}` : `【討伐結束】${B.n}跑了`, body: `${s.win ? '' : `還剩 ${Math.ceil(s.left / s.max * 100)}% 的血。`}你打出第 ${s.s[p.uid][1]} 名的傷害，點開領獎` })));
}
