/* 網路層：正式模式連 Firebase（資料只讀，動作都交給 Cloud Functions）
 * 示範模式在這支手機上跑同一份規則（rules.js），不用連線也能玩。 */
(function () {
  const R = window.ZLR;
  const N = ZL.Net = { mode: 'demo', uid: null, p: null, map: { t: {} }, live: { m: {} }, meta: {}, reports: [], chat: { m: [] }, ready: false };
  const subs = [];
  N.on = f => subs.push(f);
  const emit = what => subs.forEach(f => { try { f(what); } catch (e) { console.error(e); } });
  N.speed = () => (N.meta.season && N.meta.season.speed) || 1;
  N.season = () => N.meta.season || {};
  /** 依目前時間推算的玩家狀態（只用來顯示，不會存回去） */
  N.view = () => N.p ? R.settle(JSON.parse(JSON.stringify(N.p)), Date.now(), N.speed()) : null;
  N.isLive = () => N.mode === 'live';
  N.AUTH_DOMAIN = 'zhulu.game';
  N.email = acct => acct.trim().toLowerCase() + '@' + N.AUTH_DOMAIN;

  /* ================= 正式模式 ================= */
  let fb = null, fns = null;
  N.fb = () => {
    if (fb) return fb;
    if (!window.firebase) return null;
    fb = firebase.apps.length ? firebase.app() : firebase.initializeApp(ZL.FIREBASE);
    fns = fb.functions('asia-east1');
    return fb;
  };
  async function liveCall(op, args) {
    N.fb();
    try { const r = await fns.httpsCallable(op, { timeout: 20000 })(args || {}); return r.data; }
    catch (e) { const m = e && e.message && !/internal|INTERNAL/.test(e.code || '') ? e.message : '連線失敗，請再試一次'; throw new R.Err(m); }
  }
  function liveListen(uid) {
    const db = N.fb().firestore();
    const ready = { p: false, map: false, live: false, meta: false };
    const done = k => { ready[k] = true; if (!N.ready && Object.values(ready).every(Boolean)) { N.ready = true; emit('ready'); } };
    let chatFac = null;
    db.doc('players/' + uid).onSnapshot(s => {
      N.p = s.exists ? s.data() : null; done('p'); emit('p');
      if (N.p && N.p.fac !== chatFac) { chatFac = N.p.fac; db.doc('chat/' + chatFac).onSnapshot(c => { N.chat = c.exists ? c.data() : { m: [] }; emit('chat'); }, e => console.warn(e)); }
    }, e => console.error(e));
    db.doc('world/map').onSnapshot(s => { N.map = s.exists ? s.data() : { t: {} }; done('map'); emit('map'); });
    db.doc('world/live').onSnapshot(s => { N.live = s.exists ? s.data() : { m: {} }; done('live'); emit('live'); });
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

  /* ================= 示範模式（本機） ================= */
  const KEY = 'zl-demo-v1';
  let db = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));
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
      const bp = ctx.p; let frontier = [bp.home];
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
  /** 時間到了（例如部隊抵達），請伺服器結算 */
  let syncing = false;
  N.sync = async () => {
    if (N.mode !== 'live') { demoTick(); return; }
    if (syncing) return; syncing = true;
    try { await liveCall('sync', {}); } catch (e) { console.warn(e); } finally { syncing = false; }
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
      liveListen(u.uid);
      const t = setTimeout(() => resolve('live'), 8000);
      N.on(w => { if (w === 'ready') { clearTimeout(t); if (!N.p) { location.replace('index.html#faction'); return; } resolve('live'); } });
      setInterval(() => { const now = Date.now(); if (Object.values(N.live.m || {}).some(m => m.u === N.uid && m.ph === 'go' && m.t1 <= now)) N.sync(); }, 2000);
    });
  });
})();
