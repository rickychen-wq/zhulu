/* 測試用的假 Firebase：在記憶體裡跑 Firestore、Auth、推播，讓 functions/index.js 不用連線也能測。
 * 刻意照 Firestore 的規矩來：交易要先讀完才能寫、不能存 undefined。 */
const Module = require('module');
const docs = new Map();
const sent = [];
const users = [];
const clone = o => JSON.parse(JSON.stringify(o));
let reads = 0, writes = 0, auto = 0;
function check(v, path) {
  if (v === undefined) throw new Error('Firestore 不能存 undefined：' + path);
  if (typeof v === 'number' && !Number.isFinite(v)) throw new Error('數字壞掉：' + path + '=' + v);
  if (v && typeof v === 'object') for (const k of Object.keys(v)) check(v[k], path + '.' + k);
}
const snap = (ref, d) => ({ exists: d !== undefined, id: ref.id, ref, data: () => (d === undefined ? undefined : clone(d)) });
const hook = { write: null, read: null };      // 花費模擬用：每次寫入、讀取都通知一聲
function put(path, d) { check(d, path); writes++; docs.set(path, clone(d)); if (hook.write) hook.write(path); }
function patch(path, p) {
  const o = docs.get(path); if (!o) throw new Error('更新不存在的文件：' + path);
  check(p, path); writes++;
  for (const k in p) { const ks = k.split('.'); let t = o; while (ks.length > 1) { const x = ks.shift(); t = t[x] = t[x] || {}; } t[ks[0]] = clone(p[k]); }
  if (hook.write) hook.write(path);
}
function doc(path) {
  const id = path.split('/').pop();
  const ref = { path, id,
    get: async () => { reads++; if (hook.read) hook.read(path); return snap(ref, docs.get(path)); },
    set: async (d, o) => { if (o && o.merge && docs.has(path)) patch(path, d); else put(path, d); },
    create: async d => { if (docs.has(path)) throw new Error('已存在 ' + path); put(path, d); },
    update: async p => patch(path, p), delete: async () => { writes++; docs.delete(path); },
    collection: n => col(path + '/' + n) };
  return ref;
}
function col(path) {
  const list = () => [...docs.keys()].filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/'));
  const q = (f, s, n) => ({
    where: (k, op, v) => q(x => f(x) && (op === '==' ? x[k] === v : op === '<=' ? x[k] <= v : op === '<' ? x[k] < v : op === '>=' ? x[k] >= v : op === '>' ? x[k] > v : op === 'array-contains' ? (x[k] || []).includes(v) : false), s, n),
    orderBy: (k, d) => q(f, (a, b) => (a[k] - b[k]) * (d === 'desc' ? -1 : 1), n), limit: m => q(f, s, m), offset: () => q(f, s, n),
    get: async () => { let r = list().map(k => ({ k, d: docs.get(k) })).filter(x => f(x.d)); if (s) r.sort((a, b) => s(a.d, b.d)); if (n) r = r.slice(0, n); reads += Math.max(1, r.length); const ds = r.map(x => snap(doc(x.k), x.d)); return { docs: ds, size: ds.length, empty: !ds.length, forEach: fn => ds.forEach(fn) }; }
  });
  return Object.assign(q(() => true), { path, doc: id => doc(path + '/' + (id || 'auto' + (++auto))), listDocuments: async () => list().map(doc), add: async d => { const r = doc(path + '/auto' + (++auto)); put(r.path, d); return r; } });
}
const db = { doc, collection: col,
  getAll: async (...rs) => rs.map(r => { reads++; return snap(r, docs.get(r.path)); }),
  batch: () => { const ops = []; const b = { set: (r, d, o) => (ops.push(() => r.set(d, o)), b), update: (r, d) => (ops.push(() => r.update(d)), b), delete: r => (ops.push(() => r.delete()), b), commit: async () => { for (const f of ops) await f(); } }; return b; },
  /** 真的資料庫會讓搶同一份資料的交易排隊，這裡就一個做完才做下一個 */
  runTransaction: fn => { const r = line.then(() => one(fn)); line = r.catch(() => {}); return r; } };
let line = Promise.resolve();
const one = async fn => {
    const ops = []; let wrote = false;
    const tx = {
      get: async r => { if (wrote) throw new Error('交易裡寫入之後不能再讀：' + (r.path || '')); return r.get(); },
      getAll: async (...rs) => { if (wrote) throw new Error('交易裡寫入之後不能再讀'); return db.getAll(...rs); },
      set: (r, d, o) => { wrote = true; const c = (check(d, r.path), clone(d)); ops.push(() => r.set(c, o)); return tx; },
      update: (r, d) => { wrote = true; const c = clone(d); ops.push(() => r.update(c)); return tx; },
      delete: r => { wrote = true; ops.push(() => r.delete()); return tx; }
    };
    const res = await fn(tx); for (const f of ops) await f(); return res;
  };
class HttpsError extends Error { constructor(code, m) { super(m); this.code = code; } }
const logs = [];
const log = k => (...a) => { logs.push([k, ...a]); if (k === 'error') console.log('  [server error]', a.map(x => (x && x.stack) || x).join(' ')); };
const fakes = {
  'firebase-functions/v2/https': { onCall: (o, h) => (typeof o === 'function' ? o : h), onRequest: (o, h) => (typeof o === 'function' ? o : h), HttpsError },
  'firebase-functions/v2/scheduler': { onSchedule: (o, h) => h },
  'firebase-functions/v2': { setGlobalOptions() {}, logger: { info: log('info'), warn: log('warn'), error: log('error') } },
  'firebase-admin/app': { initializeApp() {} },
  'firebase-admin/firestore': { getFirestore: () => db, FieldValue: { increment: n => n } },
  'firebase-admin/auth': { getAuth: () => ({ listUsers: async () => ({ users }), getUser: async uid => { const u = users.find(x => x.uid === uid); if (!u) throw Object.assign(new Error('no user'), { code: 'auth/user-not-found' }); return Object.assign({ metadata: {} }, u); }, deleteUser: async uid => { const i = users.findIndex(u => u.uid === uid); if (i >= 0) users.splice(i, 1); }, updateUser: async (uid, o) => { const u = users.find(x => x.uid === uid); if (!u) throw Object.assign(new Error('no user'), { code: 'auth/user-not-found' }); if (o.password) u.pw = o.password; return u; } }) },
  'firebase-admin/messaging': { getMessaging: () => ({ sendEachForMulticast: async m => { sent.push(m); return { responses: m.tokens.map(() => ({ success: true })) }; } }) }
};
const orig = Module._load;
Module._load = function (id, ...r) { return fakes[id] || orig.call(this, id, ...r); };
module.exports = { docs, sent, users, logs, db, hook, stats: () => ({ reads, writes }), resetStats() { reads = writes = 0; }, restore() { Module._load = orig; } };
