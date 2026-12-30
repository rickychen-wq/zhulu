/* 測試用的假 Firebase：在記憶體裡跑 Firestore、Auth、推播，讓 functions/index.js 不用連線也能測。
 * 刻意照 Firestore 的規矩來：交易要先讀完才能寫、不能存 undefined、陣列裡面不能直接放陣列。 */
const Module = require('module');
const docs = new Map();
const sent = [];
const users = [];
const clone = o => JSON.parse(JSON.stringify(o));
let reads = 0, writes = 0, auto = 0;
/* 真的 Firestore 會拒絕的格式，這裡也一樣拒絕 */
class Inc { constructor(n) { this.n = n; } }      // FieldValue.increment
const plain = v => { const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null; };
const bad = m => { throw new Error('Firestore 不收：' + m); };
function check(v, path) {
  if (v === undefined) bad('undefined ' + path);
  if (typeof v === 'number' && !Number.isFinite(v)) bad('數字壞掉 ' + path + '=' + v);
  if (typeof v === 'string' && /[\ud800-\udbff](?![\udc00-\udfff])|(?:[^\ud800-\udbff]|^)[\udc00-\udfff]/.test(v)) bad('表情符號被切成一半 ' + path);
  if (Array.isArray(v)) { v.forEach((x, i) => { if (Array.isArray(x)) bad('陣列裡直接放陣列 ' + path + ' ' + JSON.stringify(v).slice(0, 80)); check(x, path + '.' + i); }); return; }
  if (v instanceof Inc) { if (!Number.isFinite(v.n)) bad('加的數字壞掉 ' + path); return; }
  if (v && typeof v === 'object') { if (!plain(v)) bad('不是單純的物件 ' + path); for (const k of Object.keys(v)) { if (!k || /^__.*__$/.test(k)) bad('欄位名稱 ' + path + '.' + JSON.stringify(k)); check(v[k], path + '.' + k); } }
}
/** 一份文件：最多 1 MB、四萬筆索引（每個欄位兩筆，陣列一個元素一筆） */
const entries = v => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.values(v).reduce((a, x) => a + entries(x), 0) : 2);
const big = {}; const limit = (d, path) => { const n = Buffer.byteLength(JSON.stringify(d)), e = entries(d), k = path.replace(/[^/]+$/, x => (/^(players|reports)$/.test(path.split('/').slice(-2)[0]) ? '*' : x)); const b = big[k] = big[k] || { n: 0, e: 0 }; b.n = Math.max(b.n, n); b.e = Math.max(b.e, e); if (n > 1e6) bad('太大 ' + path + ' ' + n); if (e > 40000) bad('索引太多 ' + path + ' ' + e); };
class DocumentSnapshot { constructor(ref, d) { this.ref = ref; this.id = ref.id; this.exists = d !== undefined; this.d = d; } data() { return this.d === undefined ? undefined : clone(this.d); } }
/** 跟官方套件一樣：ref.set、交易、批次寫入最後都走這裡 */
class WriteBatch {
  constructor() { this.ops = []; }
  create(r, d) { check(d, r.path); d = clone(d); this.ops.push(() => { if (docs.has(r.path)) throw new Error('已存在 ' + r.path); put(r.path, d); }); return this; }
  set(r, d, o) { check(d, r.path); d = clone(d); this.ops.push(() => { if (o && o.merge && docs.has(r.path)) patch(r.path, d); else put(r.path, d); }); return this; }
  update(r, d) { for (const k of Object.keys(d)) if (!k || /[~*/[\]]|\.\.|^\.|\.$/.test(k)) bad('欄位路徑 ' + r.path + ' ' + k); check(d, r.path); d = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v instanceof Inc ? v : clone(v)])); this.ops.push(() => patch(r.path, d)); return this; }
  delete(r) { this.ops.push(() => { writes++; docs.delete(r.path); }); return this; }
  async commit() { if (this.ops.length > 500) bad('一次超過 500 筆'); for (const f of this.ops) await f(); }
}
const snap = (ref, d) => new DocumentSnapshot(ref, d);
const hook = { write: null, read: null };      // 花費模擬用：每次寫入、讀取都通知一聲
function put(path, d) { check(d, path); limit(d, path); writes++; docs.set(path, clone(d)); if (hook.write) hook.write(path); }
function patch(path, p) {
  const o = docs.get(path); if (!o) throw new Error('更新不存在的文件：' + path);
  check(p, path); writes++;
  for (const k in p) { const ks = k.split('.'); let t = o; while (ks.length > 1) { const x = ks.shift(); t = t[x] = t[x] || {}; } t[ks[0]] = p[k] instanceof Inc ? (typeof t[ks[0]] === 'number' ? t[ks[0]] : 0) + p[k].n : clone(p[k]); }
  if (hook.write) hook.write(path);
}
function doc(path) {
  const id = path.split('/').pop();
  const ref = { path, id,
    get: async () => { reads++; if (hook.read) hook.read(path); return snap(ref, docs.get(path)); },
    set: async (...a) => new WriteBatch().set(ref, ...a).commit(), create: async d => new WriteBatch().create(ref, d).commit(),
    update: async p => new WriteBatch().update(ref, p).commit(), delete: async () => new WriteBatch().delete(ref).commit(),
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
  return Object.assign(q(() => true), { path, doc: id => doc(path + '/' + (id || 'auto' + (++auto))), listDocuments: async () => list().map(doc), add: async d => { const r = doc(path + '/auto' + (++auto)); await r.create(d); return r; } });
}
const db = { doc, collection: col,
  getAll: async (...rs) => rs.map(r => { reads++; return snap(r, docs.get(r.path)); }),
  batch: () => new WriteBatch(),
  /** 真的資料庫會讓搶同一份資料的交易排隊，這裡就一個做完才做下一個 */
  runTransaction: fn => { const r = line.then(() => one(fn)); line = r.catch(() => {}); return r; } };
let line = Promise.resolve();
const one = async fn => {
    const b = new WriteBatch(); let wrote = false;
    const tx = {
      get: async r => { if (wrote) throw new Error('交易裡寫入之後不能再讀：' + (r.path || '')); return r.get(); },
      getAll: async (...rs) => { if (wrote) throw new Error('交易裡寫入之後不能再讀'); return db.getAll(...rs); },
      set: (r, ...a) => { wrote = true; b.set(r, ...a); return tx; }, create: (r, d) => { wrote = true; b.create(r, d); return tx; },
      update: (r, d) => { wrote = true; b.update(r, d); return tx; }, delete: r => { wrote = true; b.delete(r); return tx; }
    };
    const res = await fn(tx); await b.commit(); return res;
  };
class HttpsError extends Error { constructor(code, m) { super(m); this.code = code; } }
const logs = [];
const log = k => (...a) => { logs.push([k, ...a]); if (k === 'error') console.log('  [server error]', a.map(x => (x && x.stack) || x).join(' ')); };
const fakes = {
  'firebase-functions/v2/https': { onCall: (o, h) => (typeof o === 'function' ? o : h), onRequest: (o, h) => (typeof o === 'function' ? o : h), HttpsError },
  'firebase-functions/v2/scheduler': { onSchedule: (o, h) => h },
  'firebase-functions/v2': { setGlobalOptions() {}, logger: { info: log('info'), warn: log('warn'), error: log('error') } },
  'firebase-admin/app': { initializeApp() {} },
  'firebase-admin/firestore': { getFirestore: () => db, WriteBatch, DocumentSnapshot, FieldValue: { increment: n => new Inc(n) } },
  'firebase-admin/auth': { getAuth: () => ({ listUsers: async () => ({ users }), getUser: async uid => { const u = users.find(x => x.uid === uid); if (!u) throw Object.assign(new Error('no user'), { code: 'auth/user-not-found' }); return Object.assign({ metadata: {} }, u); }, deleteUser: async uid => { const i = users.findIndex(u => u.uid === uid); if (i >= 0) users.splice(i, 1); }, updateUser: async (uid, o) => { const u = users.find(x => x.uid === uid); if (!u) throw Object.assign(new Error('no user'), { code: 'auth/user-not-found' }); if (o.password) u.pw = o.password; return u; } }) },
  'firebase-admin/messaging': { getMessaging: () => ({ sendEachForMulticast: async m => { sent.push(m); return { responses: m.tokens.map(() => ({ success: true })) }; } }) }
};
const orig = Module._load;
Module._load = function (id, ...r) { return fakes[id] || orig.call(this, id, ...r); };
module.exports = { big, docs, sent, users, logs, db, hook, stats: () => ({ reads, writes }), resetStats() { reads = writes = 0; }, restore() { Module._load = orig; } };
