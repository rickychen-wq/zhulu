/* 《逐鹿》伺服器：所有會改變遊戲狀態的動作都在這裡做，玩家端只能讀資料。
 * 遊戲規則在 rules.js（和前端共用同一份）。 */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { setGlobalOptions, logger } = require('firebase-functions/v2');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const crypto = require('crypto');
const R = require('./rules.js');

initializeApp();
const db = getFirestore();
setGlobalOptions({ region: 'asia-east1', maxInstances: 10, memory: '256MiB' });

const MAP = db.doc('world/map'), LIVE = db.doc('world/live'), META = db.doc('world/meta');
const P = uid => db.doc('players/' + uid);
const DEFAULT_SEASON = now => ({ id: 's1', name: '第一季 · 群雄割據', start: now, end: now + 28 * 864e5, speed: 20, siegeAlways: true });
const rnd = () => R.rng(crypto.randomInt(1, 2 ** 31 - 1));
const data = s => (s.exists ? s.data() : null);

/** 跑一個玩家操作：讀需要的文件 → 結算 → 執行規則 → 寫回 */
async function run(uid, op, args, need) {
  return db.runTransaction(async tx => {
    const now = Date.now();
    const [ms, ps, mps, ls] = await Promise.all([tx.get(META), tx.get(P(uid)), need.map ? tx.get(MAP) : null, need.live ? tx.get(LIVE) : null]);
    const meta = data(ms) || { season: DEFAULT_SEASON(now), count: { wei: 0, shu: 0, wu: 0 }, aliases: {} };
    const season = meta.season || DEFAULT_SEASON(now);
    const p = data(ps);
    if (p) R.settle(p, now, season.speed);
    const CH = need.chat && p ? db.doc('chat/' + p.fac) : null;
    const chat = CH ? (data(await tx.get(CH)) || { m: [] }) : null;
    const ctx = { now, speed: season.speed, season, uid, p, meta, chat, map: mps ? (data(mps) || { t: {} }) : null, live: ls ? (data(ls) || { m: {} }) : null, others: {}, rnd: rnd(), reports: [] };
    const res = R.ops[op](ctx, args || {});
    if (ctx.p) tx.set(P(uid), ctx.p);
    if (need.map) tx.set(MAP, ctx.map);
    if (need.live) tx.set(LIVE, ctx.live);
    if (CH) tx.set(CH, ctx.chat);
    if (op === 'register' || op === 'rename' || !ms.exists) tx.set(META, ctx.meta);
    return res;
  });
}

/** 一支部隊抵達目標 */
async function resolveMarch(id) {
  return db.runTransaction(async tx => {
    const now = Date.now();
    const [ls, mps, ms] = await Promise.all([tx.get(LIVE), tx.get(MAP), tx.get(META)]);
    const live = data(ls) || { m: {} }, map = data(mps) || { t: {} }, meta = data(ms) || {};
    const m = live.m[id];
    if (!m || m.ph !== 'go' || m.t1 > now) return { skip: true };
    const season = meta.season || DEFAULT_SEASON(now);
    const own = map.t[R.key(...m.to)];
    const [ps, fs] = await Promise.all([tx.get(P(m.u)), own && own.o !== m.u ? tx.get(P(own.o)) : null]);
    const p = data(ps); if (!p) { delete live.m[id]; tx.set(LIVE, live); return { skip: true }; }
    R.settle(p, now, season.speed);
    const others = {};
    const foe = fs ? data(fs) : null;
    if (foe) { R.settle(foe, now, season.speed); others[foe.uid] = foe; }
    const ctx = { now, speed: season.speed, season, uid: m.u, p, meta, map, live, others, rnd: rnd(), reports: [] };
    const res = R.ops.resolve(ctx, { id });
    R.ops.cleanLive(ctx);
    tx.set(P(p.uid), p);
    if (foe) tx.set(P(foe.uid), foe);
    tx.set(MAP, map); tx.set(LIVE, live);
    for (const r of ctx.reports) tx.set(db.collection(`players/${r.uid}/reports`).doc(), r.r);
    return res;
  });
}

function guard(fn) {
  return async req => {
    if (!req.auth) throw new HttpsError('unauthenticated', '請先登入');
    try { return await fn(req.auth.uid, req.data || {}); }
    catch (e) {
      if (e.user) throw new HttpsError('failed-precondition', e.message);
      logger.error(e); throw new HttpsError('internal', '伺服器忙碌，請再試一次');
    }
  };
}
const opts = { cors: true };

exports.register = onCall(opts, guard((uid, a) => run(uid, 'register', a, { map: true })));
exports.build = onCall(opts, guard((uid, a) => run(uid, 'build', a, {})));
exports.setSquad = onCall(opts, guard((uid, a) => run(uid, 'setSquad', a, {})));
exports.refill = onCall(opts, guard((uid, a) => run(uid, 'refill', a, {})));
exports.recruit = onCall(opts, guard((uid, a) => run(uid, 'recruit', a, {})));
for (const op of ['buy', 'daily', 'useItem', 'awaken', 'claimQuest', 'setAvatar', 'claimDaily']) exports[op] = onCall(opts, guard((uid, a) => run(uid, op, a, {})));
/** 偵查：要讀目標格主人的資料 */
exports.scout = onCall(opts, guard((uid, a) => db.runTransaction(async tx => {
  const now = Date.now();
  const [ms, ps, mps] = await Promise.all([tx.get(META), tx.get(P(uid)), tx.get(MAP)]);
  const meta = data(ms) || {}, season = meta.season || DEFAULT_SEASON(now), map = data(mps) || { t: {} }, p = data(ps);
  if (p) R.settle(p, now, season.speed);
  const o = map.t[R.key((a.to || [])[0] | 0, (a.to || [])[1] | 0)];
  const others = {};
  if (o && o.o !== uid) { const f = data(await tx.get(P(o.o))); if (f) { R.settle(f, now, season.speed); others[f.uid] = f; } }
  const res = R.ops.scout({ now, speed: season.speed, season, uid, p, meta, map, others, rnd: rnd() }, a);
  tx.set(P(uid), p);
  return res;
})));
exports.rename = onCall(opts, guard((uid, a) => run(uid, 'rename', a, { map: true })));
exports.say = onCall(opts, guard((uid, a) => run(uid, 'say', a, { chat: true })));
exports.march = onCall(opts, guard((uid, a) => run(uid, 'march', a, { map: true, live: true })));

/** 玩家端計時到了會呼叫：結算自己的資源、處理已抵達的部隊 */
exports.sync = onCall(opts, guard(async uid => {
  const out = [];
  const ls = await LIVE.get(), live = data(ls) || { m: {} }, now = Date.now();
  for (const m of Object.values(live.m)) if (m.u === uid && m.ph === 'go' && m.t1 <= now) out.push(await resolveMarch(m.id));
  await run(uid, 'noop', {}, {});
  return { resolved: out };
}));
R.ops.noop = () => ({});

/** 每分鐘：處理所有已抵達的部隊、清掉已回城的行軍 */
exports.tick = onSchedule({ schedule: 'every 1 minutes', timeZone: 'Asia/Taipei', region: 'asia-east1' }, async () => {
  const ls = await LIVE.get(), live = data(ls) || { m: {} }, now = Date.now();
  const due = Object.values(live.m).filter(m => m.ph === 'go' && m.t1 <= now);
  for (const m of due) { try { await resolveMarch(m.id); } catch (e) { logger.error('resolve', m.id, e); } }
  const stale = Object.values(live.m).some(m => m.ph === 'back' && m.t2 <= now);
  if (stale) await db.runTransaction(async tx => { const s = await tx.get(LIVE), l = data(s) || { m: {} }; R.ops.cleanLive({ now: Date.now(), live: l }); tx.set(LIVE, l); });
});
