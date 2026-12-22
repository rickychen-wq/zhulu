/* 網路層：正式模式連 Firebase（資料只讀，動作都交給 Cloud Functions）
 * 示範模式在這支手機上跑同一份規則（rules.js），不用連線也能玩。 */
(function () {
  const R = window.ZLR;
  const N = ZL.Net = { mode: 'demo', uid: null, p: null, map: { t: {} }, live: { m: {} }, meta: {}, reports: [], chat: { m: [] }, ready: false, busy: 0 };
  const subs = [];
  N.on = f => subs.push(f);
  const emit = what => subs.forEach(f => { try { f(what); } catch (e) { console.error(e); } });
  const clone = o => JSON.parse(JSON.stringify(o));
  N.speed = () => (N.meta.season && N.meta.season.speed) || 1;
  N.season = () => N.meta.season || {};
  /** 伺服器時間：手機的時鐘可能不準，用伺服器回傳的時間校正 */
  let skew = 0;
  N.now = ZL.now = () => Date.now() + skew;
  /** 依目前時間推算的玩家狀態（只用來顯示，不會存回去） */
  N.view = () => N.p ? R.settle(clone(N.p), N.now(), N.speed()) : null;
  N.isLive = () => N.mode === 'live';
  N.AUTH_DOMAIN = 'zhulu.game';
  N.email = acct => acct.trim().toLowerCase() + '@' + N.AUTH_DOMAIN;

  /* ================= 正式模式 =================
   * base 是伺服器說的，N.p／N.map／N.live 是「base 加上還在路上的操作」。
   * 能預測結果的操作（升級、編隊、出征……）先在手機上用同一份規則算好，畫面立刻變；
   * 伺服器確認後換成正式資料，伺服器說不行就自動還原。 */
  let fb = null, fns = null;
  N.fb = () => {
    if (fb) return fb;
    if (!window.firebase) return null;
    fb = firebase.apps.length ? firebase.app() : firebase.initializeApp(ZL.FIREBASE);
    fns = fb.functions('asia-east1');
    return fb;
  };
  const base = { p: null, map: { t: {} }, live: { m: {} } };
  const MAPOP = { march: 1, garrison: 1, recall: 1 };
  const LOCAL = new Set(['build', 'setSquad', 'refill', 'buy', 'daily', 'useItem', 'awaken', 'claimQuest', 'claimDaily', 'setAvatar', 'addPt', 'equip', 'tacUp', 'tacReset', 'inherit', 'march', 'garrison', 'recall']);
  let pend = [], pid = 0;
  const rev = d => (d && d.rev) || 0;
  function apply(o, st) {
    const sp = N.speed(); if (st.p) R.settle(st.p, o.t, sp);
    const ctx = { now: o.t, speed: sp, season: N.season(), uid: N.uid, p: st.p, map: st.map, live: st.live, meta: N.meta, others: {}, rnd: R.rng(o.seed), reports: [] };
    const out = R.ops[o.op](ctx, o.a); st.p = ctx.p; return out;
  }
  function rebuild() {
    const st = { p: base.p && (pend.length ? clone(base.p) : base.p), map: base.map, live: base.live };
    if (pend.some(o => MAPOP[o.op])) { st.map = { rev: base.map.rev, t: clone(base.map.t || {}) }; st.live = clone(base.live); st.live.m = st.live.m || {}; }
    for (const o of pend) { const keep = clone(st.p); try { apply(o, st); } catch (e) { st.p = keep; } }
    N.p = st.p; N.map = st.map; N.live = st.live;
  }
  /** 收到伺服器的資料：舊的版本不要蓋掉新的 */
  function take(d) {
    if (d.p && rev(d.p) >= rev(base.p)) base.p = d.p;
    if (d.live && rev(d.live) >= rev(base.live)) base.live = d.live;
  }
  async function post(op, a) {
    N.fb(); const t0 = Date.now();
    try {
      const r = (await fns.httpsCallable('act', { timeout: 20000 })({ op, a: a || {} })).data, t1 = Date.now();
      if (r.now && t1 - t0 < 4000) { const d = r.now - (t0 + t1) / 2; if (Math.abs(d - skew) > 1200) skew = Math.abs(d) > 1200 ? d : 0; }
      return r;
    } catch (e) { const m = e && e.message && !/internal|deadline|unavailable/i.test(e.code || '') ? e.message : '連線不穩，請再試一次'; throw new R.Err(m); }
  }
  /* 先算後送：排隊一次送一包，連點十下也只要一兩趟 */
  let sending = false;
  async function flush() {
    if (sending) return; sending = true;
    try {
      while (pend.length) {
        const first = pend[0], one = MAPOP[first.op]; let lot = [first];
        if (!one) for (const o of pend.slice(1, 20)) { if (MAPOP[o.op]) break; lot.push(o); }
        let r, err = null;
        try { r = lot.length > 1 ? await post('batch', { list: lot.map(o => ({ op: o.op, a: o.a })) }) : await post(first.op, first.a); } catch (e) { err = e; }
        const bad = err ? lot : r.err ? lot.slice(r.err.i) : [];
        if (r) take(r);
        pend = pend.filter(o => !lot.includes(o)); rebuild(); emit('p'); if (one) { emit('map'); emit('live'); }
        if (bad.length) ZL.toast((err || r.err).message || r.err.msg);
      }
    } finally { sending = false; }
  }
  async function liveCall(op, a) {
    if (LOCAL.has(op) && base.p) {
      const o = { id: ++pid, op, a: a || {}, t: N.now(), seed: (Math.random() * 1e9) | 0 };
      const st = { p: clone(N.p), map: MAPOP[op] ? { rev: N.map.rev, t: clone(N.map.t || {}) } : N.map, live: MAPOP[op] ? Object.assign({ m: {} }, clone(N.live)) : N.live };
      const out = apply(o, st);           // 規則說不行就直接丟錯，不用問伺服器
      pend.push(o); N.p = st.p; N.map = st.map; N.live = st.live;
      emit('p'); if (MAPOP[op]) { emit('map'); emit('live'); }
      flush(); return out;
    }
    while (sending || pend.length) await new Promise(r => setTimeout(r, 40));   // 前面的操作先送完
    const r = await post(op, a); take(r); rebuild(); emit('p'); return r.out;
  }
  function liveListen(uid) {
    const db = N.fb().firestore();
    const ready = { p: false, map: false, live: false, meta: false };
    const done = k => { ready[k] = true; if (!N.ready && Object.values(ready).every(Boolean)) { N.ready = true; emit('ready'); } };
    let chatFac = null;
    db.doc('players/' + uid).onSnapshot(s => {
      const d = s.exists ? s.data() : null;
      if (!d || rev(d) >= rev(base.p)) { base.p = d; rebuild(); }
      done('p'); emit('p');
      if (N.p && N.p.fac !== chatFac) { chatFac = N.p.fac; db.doc('chat/' + chatFac).onSnapshot(c => { N.chat = c.exists ? c.data() : { m: [] }; emit('chat'); }, e => console.warn(e)); }
    }, e => console.error(e));
    db.doc('world/map').onSnapshot(s => { base.map = s.exists ? s.data() : { t: {} }; rebuild(); done('map'); emit('map'); });
    db.doc('world/live').onSnapshot(s => { const d = s.exists ? s.data() : { m: {} }; if (rev(d) >= rev(base.live)) { base.live = d; rebuild(); } done('live'); emit('live'); arm(); });
    db.doc('world/meta').onSnapshot(s => {
      N.meta = s.exists ? s.data() : {};
      const g = N.meta.gate; if (g && g.on && !(g.allow || []).includes(uid)) { location.replace('index.html'); return; }   // 維護中：回到公告畫面
      done('meta'); emit('meta');
    });
    let first = true;
    db.collection('players/' + uid + '/reports').orderBy('t', 'desc').limit(30).onSnapshot(s => {
      N.reports = s.docs.map(d => Object.assign({ _id: d.id }, d.data()));
      // 第一次載入的是歷史戰報，不跳橫幅；之後只有「剛剛新增」的才算新戰報
      const fresh = first ? [] : s.docChanges().filter(c => c.type === 'added').map(c => Object.assign({ _id: c.doc.id }, c.doc.data()));
      first = false;
      emit('reports'); N.announce(fresh);
    });
  }
  /** 部隊抵達的那一刻就請伺服器結算，不用等每分鐘的排程 */
  let armT = 0;
  function arm() {
    clearTimeout(armT);
    const now = N.now(), t = Math.min(...Object.values(N.live.m || {}).filter(m => m.u === N.uid && m.ph === 'go').map(m => m.t1));
    if (Number.isFinite(t)) armT = setTimeout(() => N.sync(), Math.max(60, Math.min(2 ** 30, t - now + 120)));
  }

  /* ================= 示範模式（本機） ================= */
  const KEY = 'zl-demo-v2';
  let db = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const BOTS = [['曹營夜梟', 'wei', 9], ['許都狐', 'wei', 7], ['鐵騎無名', 'wei', 11], ['冀州一霸', 'wei', 5], ['錦帆少年', 'wu', 8], ['江東小霸王', 'wu', 10], ['赤壁東風', 'wu', 6],
    ['成都布衣', 'shu', 7], ['臥龍門生', 'shu', 9], ['白帝城下', 'shu', 5], ['西涼孤騎', 'wei', 6], ['柴桑漁夫', 'wu', 7]];
  function seed() {
    const now = Date.now(), rnd = R.rng(20261220);
    db = { p: null, others: {}, chat: { m: [
      { u: 'bot7', a: '成都布衣', t: now - 3600e3, x: '有人要一起打宛城嗎？週三晚上九點' },
      { u: 'bot8', a: '臥龍門生', t: now - 1800e3, x: '魏國那邊鐵騎無名一直在擴地，小心北邊' },
      { u: 'bot9', a: '白帝城下', t: now - 600e3, x: '我先去漢中旁邊卡位' }] }, map: { t: {} }, live: { m: {} }, meta: { season: { id: 's1', name: '第一季 · 群雄割據', start: now - 10 * 864e5, end: now + 18 * 864e5, speed: 60, siegeAlways: true }, count: { wei: 0, shu: 0, wu: 0 }, aliases: {} }, reports: [] };
    BOTS.forEach(([alias, fac, n], i) => {
      const ctx = { now, speed: 60, uid: 'bot' + i, p: null, map: db.map, live: db.live, meta: db.meta, rnd };
      // 示範用的電腦玩家不受國家人數平衡限制
      const keep = Object.assign({}, db.meta.count); db.meta.count = { wei: 0, shu: 0, wu: 0 };
      R.ops.register(ctx, { alias, fac });
      keep[fac]++; db.meta.count = keep;
      const bp = ctx.p; let frontier = [bp.home]; bp.squads[0].fm = R.FORM_IDS[i % 6]; Object.values(bp.gens).forEach(g => { g.exp = 40 * (4 + i) ** 2; });
      for (let k = 0; k < n * 4 && bp.land.length < n; k++) {
        const f = frontier[Math.floor(rnd() * frontier.length)], nb = R.nbrs(...f);
        const t = nb[Math.floor(rnd() * nb.length)], key = R.key(...t);
        if (db.map.t[key] || R.tile(...t).city) continue;
        db.map.t[key] = { o: bp.uid, f: fac, a: alias }; bp.land.push(key); frontier.push(t);
      }
      // 一半的電腦玩家會派兵駐守，其中幾位設了埋伏
      if (i % 2 === 0 && bp.land.length) {
        const k = bp.land[Math.floor(rnd() * bp.land.length)], sq = bp.squads[0], amb = i % 4 === 0;
        sq.st = 'gar'; sq.at = k; sq.amb = amb; sq.arr = now;
        if (!amb) db.map.t[k].gd = 1;
      }
      db.others[bp.uid] = bp;
    });
    save();
  }
  function demoLoad() {
    try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
    if (!db || !db.meta) seed();
  }
  function sync() { db.chat = db.chat || { m: [] }; N.p = db.p; N.map = db.map; N.live = db.live; N.meta = db.meta; N.reports = db.reports; N.chat = db.chat; }
  function demoRun(op, args) {
    const now = Date.now(), season = db.meta.season;
    if (db.p) R.settle(db.p, now, season.speed);
    const ctx = { now, speed: season.speed, season, uid: 'me', p: db.p, map: db.map, live: db.live, meta: db.meta, chat: db.chat || (db.chat = { m: [] }), others: db.others, rnd: R.rng(now % 2147483647), reports: [] };
    const res = R.ops[op](ctx, args || {});
    db.p = ctx.p;
    ctx.reports.forEach(x => { if (x.uid === 'me') { x.r._id = 'r' + now + Math.random().toString(36).slice(2, 6); db.reports.unshift(x.r); } });
    db.reports = db.reports.slice(0, 30);
    save(); sync();
    return { res, fresh: ctx.reports.filter(x => x.uid === 'me').map(x => x.r) };
  }
  function demoTick() {
    const now = Date.now();
    for (const m of Object.values(db.live.m)) if (m.u === 'me' && m.ph === 'go' && m.t1 <= now) {
      const { fresh } = demoRun('resolve', { id: m.id });
      emit('p'); emit('map'); emit('live'); emit('reports'); N.announce(fresh);
    }
    const before = Object.keys(db.live.m).length;
    R.ops.cleanLive({ now, live: db.live });
    if (Object.keys(db.live.m).length !== before) { save(); emit('live'); }
  }
  R.ops.demoTokens = ctx => { ctx.p.tokens += 20; return {}; };
  /** 示範模式：馬上結算賽季（測試用） */
  N.demoEndSeason = () => {
    const now = Date.now(), all = Object.assign({ me: db.p }, db.others);
    R.settleSeason(all, db.map, db.meta, now, R.rng(now % 2147483647));
    db.live = { m: {} }; save(); sync(); emit('p'); emit('map'); emit('meta'); emit('live');
  };

  /** 新戰報只跳一次：記住最後跳過的時間，重新整理或重新登入都不會再跳舊的；同時好幾份只跳最新那份 */
  N.announce = list => {
    const key = 'zl-rban-' + N.uid;
    let last = 0; try { last = +localStorage.getItem(key) || 0; } catch (e) {}
    const now = Date.now();
    const fresh = (list || []).filter(r => r.t > last && now - r.t < 10 * 60e3).sort((a, b) => b.t - a.t);
    if (!fresh.length) return;
    try { localStorage.setItem(key, fresh[0].t); } catch (e) {}
    emit({ report: fresh[0], more: fresh.length - 1 });
  };

  /* ================= 對外介面 ================= */
  N.call = async (op, args) => {
    if (N.mode === 'live') return liveCall(op, args);
    const { res } = demoRun(op, args); emit('p'); if (op === 'march') emit('live'); if (op === 'register' || op === 'garrison' || op === 'recall') emit('map'); if (op === 'say') emit('chat');
    return res;
  };
  let syncing = false;
  N.sync = async () => {
    if (N.mode !== 'live') { demoTick(); return; }
    if (syncing) return; syncing = true;
    try { await post('sync', {}); } catch (e) { console.warn(e); } finally { syncing = false; setTimeout(arm, 900); }
  };
  N.signOut = async () => { if (N.mode === 'live') { await N.fb().auth().signOut(); } try { localStorage.removeItem('zl-mode'); } catch (e) {} location.href = 'index.html'; };
  N.resetDemo = () => { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); };

  N.init = () => new Promise(resolve => {
    let demo = false;
    try { demo = localStorage.getItem('zl-mode') === 'demo'; } catch (e) {}
    if (/[?&]demo/.test(location.search)) demo = true;
    // 維護中連示範模式也一起關（網址帶 ?demo 的是開發測試用）
    if (demo && !/[?&]demo/.test(location.search) && N.fb()) N.fb().firestore().doc('pub/status').get().then(s => { const g = s.exists && s.data().gate; if (g && g.on) { try { localStorage.removeItem('zl-mode'); } catch (e) {} location.replace('index.html'); } }).catch(() => {});
    if (demo || !N.fb()) {
      N.mode = 'demo'; demoLoad();
      if (!db.p) { let alias = '赤壁孤狼'; try { alias = localStorage.getItem('zl-alias') || alias; } catch (e) {} demoRun('register', { alias: db.meta.aliases[alias] ? alias + '2' : alias, fac: 'shu' }); }
      sync(); N.uid = 'me'; N.ready = true;
      setInterval(demoTick, 1000);
      resolve('demo'); emit('ready');
      return;
    }
    N.mode = 'live';
    const off = N.fb().auth().onAuthStateChanged(u => {
      off();
      if (!u) { location.replace('index.html'); return; }
      N.uid = u.uid; N.account = (u.email || '').split('@')[0];
      liveListen(u.uid); post('ping').catch(() => {});   // 叫醒伺服器，順便校正時鐘
      const t = setTimeout(() => resolve('live'), 8000);
      N.on(w => { if (w === 'ready') { clearTimeout(t); if (!N.p) { location.replace('index.html#faction'); return; } resolve('live'); } });
      setInterval(() => { const now = N.now(); if (Object.values(N.live.m || {}).some(m => m.u === N.uid && m.ph === 'go' && m.t1 + 1500 <= now)) N.sync(); }, 3000);
    });
  });
})();
