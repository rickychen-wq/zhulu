/* 網路層：正式模式連 Firebase（資料只讀，動作都交給 Cloud Functions）
 * 示範模式在這支手機上跑同一份規則（rules.js），不用連線也能玩。 */
(function () {
  const R = window.ZLR, un = R.fsUnpack;      // 從資料庫直接讀到的東西都要先過 un
  const N = ZL.Net = { mode: 'demo', uid: null, p: null, map: { t: {} }, live: { m: {} }, meta: {}, reports: [], chat: { m: [] }, talk: { m: [] }, day: null, as: null, ready: false, busy: 0 };
  const subs = [];
  N.on = f => subs.push(f);
  /* 盟約掛在地圖上（能不能打、能不能借道都看它）；盟約一變，地圖的前線就要重算 */
  let alSig = ''; const pact = () => { const R = window.ZLR; if (!R.pactNow || !N.map || !N.now) return; const a = R.pactNow(N.meta, N.now()); N.map.al = a; const s = a ? a.a + a.b + a.e : ''; if (s !== alSig) { alSig = s; setTimeout(() => emit('map'), 0); } };
  const emit = what => { pact(); subs.forEach(f => { try { f(what); } catch (e) { console.error(e); } }); };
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
    // Firebase 10.14.1 的壓縮版有個錯：手機只要允許過通知，每次呼叫伺服器都會先去拿通知權杖，而且拿不到的時候沒有接住錯誤，整個操作就失敗。我們用不到這個權杖，直接關掉
    const cp = (fns._delegate || fns).contextProvider; if (cp) cp.getMessagingToken = () => Promise.resolve(undefined);
    return fb;
  };
  const base = { p: null, map: { t: {} }, live: { m: {} } };
  const MAPOP = { march: 1, garrison: 1, recall: 1, rally: 1, daily: 1 };      // 會用到地圖的操作，一次只送一個
  const LOCAL = new Set(['build', 'setSquad', 'refill', 'buy', 'daily', 'useItem', 'awaken', 'claimQuest', 'claimDaily', 'setAvatar', 'addPt', 'equip', 'tacUp', 'tacReset', 'inherit', 'march', 'rally', 'garrison', 'recall', 'setQuiet', 'setAdv', 'officer', 'wear', 'wearBest', 'gearLock', 'melt', 'forge', 'gearStar', 'guide']);
  let pend = [], pid = 0;
  const rev = d => (d && d.rev) || 0;
  /* 管理員模式：真的帳號那份帶著 gm 記號的時候，畫面改看分身 gm/{uid}（見 gm.js）。別人的帳號永遠不會走到這裡 */
  let realRev = 0, gmOff = null, last = null; const gmStop = () => { if (gmOff) { const f = gmOff; gmOff = null; f(); } };
  function gmWatch(uid) { if (gmOff) return; let dead = false; const f = N.fb().firestore().doc('gm/' + uid).onSnapshot(s => { if (dead || !s.exists) return; const c = un(s.data()); if (R.isGm(base.p) && rev(c) < rev(base.p)) return; base.p = c; rebuild(); emit('gm'); }, e => { console.warn(e); if (!base.p) { base.p = last; rebuild(); emit('gm'); } }); gmOff = () => { dead = true; if (f) f(); }; }
  /** 收到真的帳號那份。回傳 false＝這一份不用管 */
  function real(d, uid) {
    if (d && rev(d) < realRev) return false; realRev = rev(d); last = d;
    if (d && d.gm) { gmWatch(uid); return false; }
    gmStop(); if (d && !R.isGm(base.p) && rev(d) < rev(base.p)) return false; base.p = d; rebuild(); return true;
  }
  N.gmOn = () => R.isGm(base.p);
  /** 誰看得到按鈕（真正能不能開由伺服器決定） */
  N.gmCan = () => { const p = base.p; return N.mode === 'live' && !!p && (p.gmok != null ? p.gmok === 1 : N.account === 'tester' || String(p.alias).toLowerCase() === 'tester'); };
  N.gm = async (k, set) => {
    while (sending || pend.length) await new Promise(r => setTimeout(r, 40));
    const r = await post('gm', { k, set }); if (r.rr < realRev && !r.p.gm) return r; realRev = Math.max(realRev, r.rr); if (R.isGm(r.p)) gmWatch(N.uid); else gmStop(); base.p = r.p; rebuild(); emit('p'); emit('gm'); return r;
  };
  function apply(o, st) {
    const sp = N.speed(); if (st.p) R.settle(st.p, o.t, sp);
    if (st.map) st.map.al = R.pactNow(N.meta, o.t);
    const ctx = { now: o.t, speed: sp, season: N.season(), uid: N.uid, p: st.p, map: st.map, live: st.live, meta: N.meta, others: {}, rnd: R.rng(o.seed), reports: [], notes: [] };
    const out = R.ops[o.op](ctx, o.a); st.p = ctx.p; return out;
  }
  function rebuild() {
    const st = { p: base.p && (pend.length ? clone(base.p) : base.p), map: base.map, live: base.live };
    if (pend.some(o => MAPOP[o.op])) { st.map = { rev: base.map.rev, t: clone(base.map.t || {}) }; st.live = clone(base.live); st.live.m = st.live.m || {}; }
    for (const o of pend) { const keep = clone(st.p); try { apply(o, st); } catch (e) { st.p = keep; } }
    N.p = st.p; N.map = st.map; N.live = mix(st.live, st.p);
  }
  /** 暗度陳倉的部隊只記在自己的角色裡：自己的畫面要看得到，別人的看不到 */
  const mix = (l, p) => (p && p.hm && Object.keys(p.hm).length ? Object.assign({}, l, { m: Object.assign({}, (l || {}).m, p.hm) }) : l);
  /** 收到伺服器的資料：舊的版本不要蓋掉新的 */
  function take(d) {
    // 伺服器只回傳有變的欄位：手上還是同一版才補上去；已經從資料庫收到更新的就不用動
    if (d.pd && base.p && rev(base.p) === d.pv) { d.p = Object.assign({}, base.p, d.pd); (d.px || []).forEach(k => { delete d.p[k]; }); }
    if (d.p && rev(d.p) >= rev(base.p)) base.p = d.p;
    if (d.live && rev(d.live) >= rev(base.live)) base.live = d.live;
    if (d.day) { N.day = d.day; emit('day'); }
    if (d.as) { N.as = d.as; emit('as'); }
    if (d.ar) { N.ar = d.ar; emit('ar'); }
    if (d.bz) { N.bz = d.bz; emit('bz'); }
    if (d.mind && (!N.mind || rev(d.mind) >= rev(N.mind))) { N.mind = d.mind; emit('mind'); }
    if (d.yc && (!N.yc || d.yc.day !== N.yc.day || rev(d.yc) >= rev(N.yc))) { N.yc = d.yc; emit('yc'); }
    if (d.ec) { if (!N.ec || rev(d.ec) >= rev(N.ec)) { N.ec = d.ec; emit('ec'); } }
    if (d.ln && (!N.ln || rev(d.ln) >= rev(N.ln))) { N.ln = d.ln; emit('ln'); }
    if (d.kd) { N.kd = d.kd; if (d.kp) { N.meta.kp = d.kp; R.npUse(N.meta); } emit('kd'); }
    if (d.au && (!N.au || d.au.day !== N.au.day || rev(d.au) >= rev(N.au))) { N.au = d.au; emit('au'); }
  }
  /** 每日戰局的題目與排行：打開那一頁才開始聽 */
  let dayOn = false;
  N.watchDay = () => {
    if (N.mode !== 'live') { demoDay(); N.day = db.day; emit('day'); return; }
    if (dayOn) return; dayOn = true;
    N.fb().firestore().doc('world/daily').onSnapshot(s => { const d = s.exists ? un(s.data()) : null; if (d && (!N.day || N.day.day !== d.day || rev(d) >= rev(N.day))) { N.day = d; emit('day'); } }, e => { dayOn = false; console.warn(e); });
  };
  /** 修羅場的排行：打開那一頁才開始聽 */
  let asOn = false;
  N.watchAs = () => {
    if (N.mode !== 'live') { N.as = db.as = R.asRoll(db.as, R.week(Date.now())); emit('as'); return; }
    if (asOn) return; asOn = true;
    N.fb().firestore().doc('world/asura').onSnapshot(s => { const d = R.asRoll(s.exists ? un(s.data()) : null, R.week(ZL.now())); if (!N.as || N.as.wk !== d.wk || rev(d) >= rev(N.as)) { N.as = d; emit('as'); } }, e => { asOn = false; console.warn(e); });
  };
  /** 演武場：打開那一頁才開始聽 */
  let arOn = false;
  N.watchAr = () => {
    if (N.mode !== 'live') { demoAr(); emit('ar'); return; }
    if (arOn) return; arOn = true;
    N.fb().firestore().doc('world/arena').onSnapshot(s => { const d = R.arRoll(s.exists ? un(s.data()) : null, ZL.now()); if (!N.ar || rev(d) >= rev(N.ar)) { N.ar = d; emit('ar'); } }, e => { arOn = false; console.warn(e); });
  };
  /** 全服討伐：進遊戲就聽（地圖上看得到頭目剩多少血） */
  let bzOn = false;
  N.watchBz = () => {
    if (N.mode !== 'live') { demoBz(); emit('bz'); return; }
    if (bzOn) return; bzOn = true;
    N.fb().firestore().doc('world/boss').onSnapshot(s => { const d = R.bzRoll(s.exists ? un(s.data()) : null, ZL.now()); if (!N.bz || d.day !== N.bz.day || rev(d) >= rev(N.bz)) { N.bz = d; emit('bz'); } }, e => { bzOn = false; console.warn(e); });
  };
  /** 大主堡的進度和貢獻榜：打開那一頁才聽，關掉就停 */
  let kdOff = null;
  N.watchKeep = on => {
    if (N.mode !== 'live') { db.kd = db.kd || {}; N.kd = db.kd; if (on) emit('kd'); return; }
    if (!on) { if (kdOff) { kdOff(); kdOff = null; } return; } if (kdOff) return;
    kdOff = N.fb().firestore().doc('world/keep').onSnapshot(s => { const d = s.exists ? un(s.data()) : {}; if (rev(d) >= rev(N.kd)) { N.kd = d; emit('kd'); } }, e => { kdOff = null; console.warn(e); });
  };
  /** 人心（邸報、套話的動靜、每個人的紀錄）和三路的房間：打開那一頁、正在打的時候才聽，關掉就停 */
  const hear = (doc, key, ev) => { let off = null; return on => { if (N.mode !== 'live') return; if (!on) { if (off) { off(); off = null; } return; } if (off) return; off = N.fb().firestore().doc(doc).onSnapshot(s => { const d = s.exists ? un(s.data()) : {}; if (!N[key] || rev(d) >= rev(N[key]) || (d.day && d.day !== N[key].day)) { N[key] = d; emit(ev); } }, e => { off = null; console.warn(e); }); }; };
  N.watchMind = hear('world/mind', 'mind', 'mind'); N.watchLn = hear('world/lanes', 'ln', 'ln'); N.watchYc = hear('world/yecha', 'yc', 'yc'); N.watchEc = hear('world/econ', 'ec', 'ec');
  /** 拍賣會：打開那一頁，或是正在拍的那半小時才聽 */
  let auOff = null;
  N.watchAu = () => {
    if (N.mode !== 'live') { demoAu(); emit('au'); return; }
    if (auOff) return;
    auOff = N.fb().firestore().doc('world/auction').onSnapshot(s => { const d = R.auRoll(s.exists ? un(s.data()) : null, ZL.now()); if (!N.au || d.day !== N.au.day || rev(d) >= rev(N.au)) { N.au = d; emit('au'); } }, e => { auOff = null; console.warn(e); });
  };
  N.dropAu = () => { if (auOff) { auOff(); auOff = null; } };
  const demoAu = () => { db.au = R.auRoll(db.au, Date.now()); N.au = db.au; };
  /** 示範模式沒有伺服器：這裡代替它讓諸侯喊價、落槌 */
  N.demoAuTick = () => { if (N.mode === 'live') return; demoAu(); const now = Date.now(), ctx = { now, uid: 'me', p: db.p, au: db.au, others: db.others, season: db.meta.season, dseed: R.seedOf('demo' + R.day(now)), rnd: Math.random, notes: [] }, s = JSON.stringify(db.au); R.auSettle(ctx); R.auWarm(ctx); if (ctx.wlog) R.addLog(db.meta, ctx.wlog); if (JSON.stringify(db.au) !== s) { db.au.rev = (db.au.rev || 0) + 1; save(); sync(); emit('p'); emit('au'); } };
  const demoBz = () => { db.bz = R.bzRoll(db.bz, Date.now()); N.bz = db.bz; };
  const demoAr = () => { const now = Date.now(), first = !db.ar; db.ar = R.arRoll(db.ar, now); if (first) R.arTidy(db.ar, Object.assign({}, db.others, db.p ? { me: db.p } : {}), now, R.rng(7), []); N.ar = db.ar; };
  /** 群英榜：打開才讀一次 */
  N.rank = async () => {
    if (N.mode !== 'live') { const all = Object.assign({ me: db.p }, db.others); db.meta.of = R.officersOf(all, Date.now()); save(); sync(); return R.rankDoc(all, Date.now(), true); }
    const s = await N.fb().firestore().doc('world/rank').get(); if (!s.exists) throw new Error('no rank'); return un(s.data());
  };
  /* ---------- 在不在遊戲裡：伺服器送手機通知之前會先看，開著遊戲的人就不送 ----------
   * 打開和切回來的時候說「我在」；沒有操作的時候大約每 60 秒再說一次；切走或關掉的那一刻說「我走了」 */
  let said = 0, lastIn = Date.now(), gone = false, idt = '';
  const IDLE = matchMedia('(pointer:fine)').matches ? 10 * 60e3 : Infinity;      // 電腦開著沒人用十分鐘就當作離開；手機螢幕會自己關
  const tokenNow = () => N.fb().auth().currentUser.getIdToken().then(t => { idt = t; }).catch(() => {});
  N.actUrl = () => `https://asia-east1-${ZL.FIREBASE.projectId}.cloudfunctions.net/act`;
  function here() { gone = false; said = Date.now(); tokenNow(); return post('here').catch(() => {}); }
  /** 頁面要關了，一般的連線會被手機切斷，用 keepalive 才送得出去 */
  function away() { if (gone || !idt) return; gone = true; try { fetch(N.actUrl(), { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idt }, body: '{"data":{"op":"away"}}' }).catch(() => {}); } catch (e) {} }
  function presence() {
    const back = () => { if (document.hidden) { away(); return; } const quick = gone && Date.now() - said < 15e3; lastIn = Date.now(); here(); if (quick) setTimeout(() => { if (!document.hidden) here(); }, 6e3); if (ZL.Push) ZL.Push.clear(); };
    document.addEventListener('visibilitychange', back); addEventListener('pagehide', away); addEventListener('pageshow', e => { if (e.persisted) back(); });
    for (const k of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(k, () => { lastIn = Date.now(); if (gone && !document.hidden) here(); }, { passive: true, capture: true });
    let n = 0; setInterval(() => { if (document.hidden) return; if (++n % 40 === 0) tokenNow(); if (Date.now() - lastIn > IDLE) { away(); return; } if (!gone && Date.now() - said > 60e3) here(); }, 15e3);
    return here();
  }
  async function post(op, a) {
    N.fb(); const t0 = Date.now(); if (op !== 'ping' && op !== 'sync') said = t0;      // 任何操作都算「我在」
    try {
      const r = (await fns.httpsCallable('act', { timeout: 20000 })({ op, a: a || {}, v: base.p ? rev(base.p) : null })).data, t1 = Date.now();
      if (document.hidden && op !== 'here' && op !== 'sync' && op !== 'ping') { gone = false; away(); }      // 切走之後才送到的操作，不能算成還在遊戲裡
      if (r.now && t1 - t0 < 4000) { const d = r.now - (t0 + t1) / 2; if (Math.abs(d - skew) > 1200) skew = Math.abs(d) > 1200 ? d : 0; }
      return r;
    } catch (e) { console.warn('act', op, e); const m = e && /[\u4e00-\u9fff]/.test(e.message || '') && !/internal|deadline|unavailable/i.test(e.code || '') ? e.message : '連線不穩，請再試一次'; throw new R.Err(m); }      // 只有伺服器自己寫的中文訊息才給玩家看
  }
  /* 先算後送：排隊一次送一包，連點十下也只要一兩趟 */
  let sending = false;
  N.pending = () => sending || pend.length > 0;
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
      pend.push(o); N.p = st.p; N.map = st.map; N.live = mix(st.live, st.p);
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
      const d = s.exists ? un(s.data()) : null;
      real(d, uid); if (!d && N.ready) { location.replace('index.html#faction'); return; }      // 全部歸零了：回去重新取名選國
      if (N.p || !d) got();
    }, e => console.error(e));
    N.on(w => { if (w === 'gm' && N.p) got(); });
    function got() {
      done('p'); emit('p');
      if (N.p && N.p.fac !== chatFac) { chatFac = N.p.fac; db.doc('chat/' + chatFac).onSnapshot(c => { N.chat = c.exists ? un(c.data()) : { m: [] }; emit('chat'); }, e => console.warn(e)); }
    }
    db.doc('world/map').onSnapshot(s => { base.map = (s.exists && R.unpackMap(un(s.data()))) || { t: {} }; rebuild(); done('map'); emit('map'); });
    db.doc('world/live').onSnapshot(s => { const d = s.exists ? un(s.data()) : { m: {} }; if (rev(d) >= rev(base.live)) { base.live = d; rebuild(); } done('live'); emit('live'); arm(); });
    db.doc('world/meta').onSnapshot(s => {
      N.meta = s.exists ? un(s.data()) : {}; R.evSet(N.meta); R.npUse(N.meta);
      const g = N.meta.gate; if (g && g.on && !(g.allow || []).includes(uid)) { location.replace('index.html'); return; }   // 維護中：回到公告畫面
      N.moving = (N.meta.mapv || 1) < R.MAPV; document.documentElement.classList.toggle('moving', N.moving);      // 伺服器正在換地圖：蓋一層說明
      // 伺服器已經是更新的地圖，這支手機還停在舊版：清掉快取重開一次
      if ((N.meta.mapv || 1) > R.MAPV) { let c = 0; try { c = +sessionStorage.getItem('zl-stale') || 0; sessionStorage.setItem('zl-stale', c + 1); } catch (e) { c = 9; } if (c < 2) { const go = () => location.reload(); if (window.caches) caches.keys().then(k => Promise.all(k.filter(x => /^zhulu-v/.test(x)).map(x => caches.delete(x)))).then(go, go); else go(); return; } }
      done('meta'); emit('meta');
    });
    reports(10);
  }
  /** 戰報：一份算一次讀取，所以平常只聽最近 10 份；離開期間的不只 10 份、或打開戰報頁，才改聽 30 份 */
  let rpOff = null, rpN = 0;
  function reports(n) {
    if (N.mode !== 'live' || rpN >= n) return; if (rpOff) rpOff(); rpN = n; let first = true, away = 0; const had = new Set(N.reports.map(r => r._id)), t0 = (N.reports[0] || {}).t || 0;
    try { away = (JSON.parse(localStorage.getItem('zl-away-' + N.uid) || 'null') || {}).t || 0; } catch (e) {}
    rpOff = N.fb().firestore().collection('players/' + N.uid + '/reports').orderBy('t', 'desc').limit(n).onSnapshot(s => {
      N.reports = s.docs.map(d => Object.assign({ _id: d.id }, un(d.data())));
      // 第一次載入的是歷史戰報，不跳橫幅；之後只有「剛剛新增」的才算新戰報
      const fresh = first ? N.reports.filter(r => t0 && r.t > t0 && !had.has(r._id)) : s.docChanges().filter(c => c.type === 'added').map(c => Object.assign({ _id: c.doc.id }, un(c.doc.data())));
      const more = first && n < 30 && N.reports.length >= n && N.reports[n - 1].t > away; first = false;
      emit('reports'); N.announce(fresh); if (more) reports(30);
    });
  }
  N.moreReports = () => reports(30);
  /** 部隊抵達的那一刻就請伺服器結算，不用等每分鐘的排程 */
  let armT = 0;
  function arm() {
    clearTimeout(armT);
    const now = N.now(), t = Math.min(...Object.values(N.live.m || {}).filter(m => (m.u === N.uid || m.v === N.uid) && m.ph === 'go').map(m => m.t1));
    if (Number.isFinite(t)) armT = setTimeout(() => N.sync(), Math.max(60, Math.min(2 ** 30, t - now + 120)));
  }

  /* ================= 示範模式（本機） ================= */
  const KEY = 'zl-demo-v4';
  let db = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const demoBench = () => R.benchOf(db.p ? { me: db.p } : {}, Date.now(), db.meta.season);
  function seed() {
    const now = Date.now(), rnd = R.rng(20261222);
    db = { p: null, others: {}, chat: { m: [
      { u: 'ai_zhanglu', a: '張魯', t: now - 3600e3, x: '有人要一起打漢中嗎？守軍受傷會留一陣子，輪流磨', ai: 1 },
      { u: 'ai_liubiao', a: '劉表', t: now - 1800e3, x: '北邊的張繡很狡猾，你出門他就來偷家', ai: 1 },
      { u: 'ai_menghuo', a: '孟獲', t: now - 600e3, x: '誰敢搶我的地，我記他一輩子', ai: 1 }] }, map: { t: {} }, live: { m: {} }, meta: { season: { id: 's1', n: 1, name: '第一季 · 群雄割據', start: now - 4 * 864e5, end: now + 24 * 864e5, speed: 60, siegeAlways: true, warn: 25, cls: false }, count: { wei: 0, shu: 0, wu: 0 }, aliases: {} }, reports: [] };
    for (const p of R.lordFill({ map: db.map, now, rnd, count: { wei: 0, shu: 0, wu: 0 }, have: [], bench: Object.assign(demoBench(), { land: 14, lv: 8, pal: 4 }) })) db.others[p.uid] = p;
    save();
  }
  function demoLoad() {
    try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
    if (!db || !db.meta) seed();
  }
  function sync() { R.npUse(db.meta); if (db.ec) N.ec = db.ec; db.chat = db.chat || { m: [] }; N.day = db.day || N.day; N.p = db.p; N.map = db.map; N.live = mix(db.live, db.p); N.meta = db.meta; N.reports = db.reports; N.chat = db.chat; }
  const demoTalk = () => db.talk || (db.talk = { m: [{ u: 'ai_zhangxiu', a: '張繡', f: 'wei', t: Date.now() - 2400e3, s: 'ganning' }, { u: 'ai_menghuo', a: '孟獲', f: 'shu', t: Date.now() - 1500e3, x: '北邊的，城門有沒有關好？' }, { u: 'ai_zulang', a: '祖郎', f: 'wu', t: Date.now() - 900e3, s: 'zhangfei' }] });
  N.emit = emit; N.demoExt = []; N.demoDB = () => db; N.demoSave = () => { save(); sync(); };      // 示範模式：新玩法自己把需要的資料放進來
  function demoRun(op, args) {
    const now = Date.now(), season = db.meta.season;
    if (db.p) { R.settle(db.p, now, season.speed); db.p.seen = now; }
    if (op === 'dayPlay' || op === 'dayClaim') demoDay(); if (op === 'asura' || op === 'asClaim') db.as = R.asRoll(db.as, R.week(now)); if (op === 'arSet' || op === 'arena' || op === 'arClaim') demoAr(); if (op === 'boss' || op === 'bzClaim') demoBz(); if (op === 'bid' || op === 'auEnd') demoAu();
    if ((op === 'march' || op === 'rally' || op === 'scout' || op === 'plot') && args.to) { const o = db.map.t[R.key(...args.to)]; if (o && db.others[o.o]) R.settle(db.others[o.o], now, season.speed); }
    db.map.al = R.pactNow(db.meta, now);
    const ctx = { now, speed: season.speed, season, uid: 'me', p: db.p, map: db.map, live: db.live, meta: db.meta, chat: op === 'say' && args && args.w ? demoTalk() : db.chat || (db.chat = { m: [] }), rep: op === 'poke' ? db.reports.find(x => x._id === args.id) : null, others: db.others, day: db.day, as: db.as, ar: db.ar, bz: db.bz, au: db.au, kd: db.kd || (db.kd = {}), cd: db.cd || (db.cd = R.codeDemo()), dseed: R.seedOf('demo' + R.day(now)), rnd: R.rng(now % 2147483647), reports: [] };
    if (R.nx && (R.nx('trade') || R.nx('rule') || R.nx('spy'))) { db.ec = db.ec || R.ecNew(now, { avg: 3 }); db.ex = db.ex || R.exNew(); ctx.ec = db.ec; ctx.ex = db.ex; N.ec = db.ec; setTimeout(() => emit('ec'), 0); } for (const f of N.demoExt) f(ctx, op, args || {}); const res = R.ops[op](ctx, args || {});
    db.p = ctx.p; if (ctx.rep && ctx.repSet) Object.assign(ctx.rep, ctx.repSet);
    ctx.reports.forEach(x => { if (x.uid === 'me') { x.r._id = 'r' + now + Math.random().toString(36).slice(2, 6); db.reports.unshift(x.r); } });
    db.reports = db.reports.slice(0, 30);
    if (ctx.wlog) { R.addLog(db.meta, ctx.wlog); setTimeout(() => emit('meta'), 0); }
    save(); sync();
    return { res, fresh: ctx.reports.filter(x => x.uid === 'me').map(x => x.r) };
  }
  function demoDay() { const d = R.day(Date.now()), x = R.dayRoll(db.day, d, R.seedOf('demo' + d), db.dayTeam); if (x.team) { db.day = x.doc; db.dayTeam = x.team; } }
  /** 諸侯的部隊抵達：跟伺服器一樣用 R.ops.resolve */
  function demoFoe(m, now) {
    const S = db.meta.season, p = db.others[m.u]; if (!p) { delete db.live.m[m.id]; return; }
    const all = Object.assign({ me: db.p }, db.others), o = db.map.t[R.key(...m.to)]; R.settle(p, now, S.speed); if (o && all[o.o]) R.settle(all[o.o], now, S.speed);
    const ctx = { now, speed: S.speed, season: S, uid: m.u, p, map: db.map, live: db.live, meta: db.meta, others: all, rnd: R.rng((now + m.t0) % 2147483647), reports: [] };
    R.ops.resolve(ctx, { id: m.id }); const mine = ctx.reports.filter(x => x.uid === 'me').map(x => x.r); if (ctx.wlog) { R.addLog(db.meta, ctx.wlog); setTimeout(() => emit('meta'), 0); }
    mine.forEach(r => { r._id = 'r' + now + Math.random().toString(36).slice(2, 6); db.reports.unshift(r); }); db.reports = db.reports.slice(0, 30);
    save(); sync(); emit('p'); emit('map'); emit('live'); if (mine.length) { emit('reports'); N.announce(mine); }
  }
  /** 有人集結：同國的諸侯過幾秒會跟上 */
  function demoRally(now) {
    const S = db.meta.season;
    for (const ra of R.rallies(db.live, null, now)) {
      if (now - ra.t0 < 2500 || !R.rallyWantsAI(ra, now) || Math.random() > 0.3) continue; const l = Object.values(db.others).filter(p => p.ai && p.fac === ra.f && !ra.us[p.uid]), p = l[Math.floor(Math.random() * l.length)]; if (!p) continue;
      R.settle(p, now, S.speed); const ctx = { now, speed: S.speed, season: S, uid: p.uid, p, map: db.map, live: db.live, meta: db.meta, others: {}, rnd: R.rng((now * 3) % 2147483647), reports: [], notes: [] };
      if (R.aiRally(ctx, ra)) { if (ctx.say && db.p && ctx.say.f === db.p.fac) { db.chat.m = db.chat.m.concat([ctx.say.m]).slice(-60); emit('chat'); } save(); sync(); emit('live'); }
    }
  }
  /** 輪到哪位諸侯就讓他行動（一次最多一位，不會卡畫面） */
  function demoLords(now) {
    const S = db.meta.season, p = Object.values(db.others).filter(x => x.ai && x.aiNext <= now).sort((a, b) => a.aiNext - b.aiNext)[0]; if (!p) return;
    const ctx = { now, speed: S.speed, season: S, uid: p.uid, p, map: db.map, live: db.live, meta: db.meta, others: {}, rnd: R.rng((now * 7 + p.uid.length) % 2147483647), reports: [], bench: demoBench(), fastAI: 5 };
    R.settle(p, now, S.speed); const t0 = Object.keys(db.live.m).length; try { R.aiTurn(ctx); } catch (e) { console.warn(e); p.aiNext = now + 60e3; }
    if (ctx.say && db.p && ctx.say.f === db.p.fac) { db.chat.m = db.chat.m.concat([ctx.say.m]).slice(-60); emit('chat'); }
    save(); sync(); emit('map'); if (Object.keys(db.live.m).length !== t0) emit('live');
  }
  let polAt = 0;
  function demoTick() {
    const now = Date.now();
    for (const m of Object.values(db.live.m).concat(Object.values((db.p || {}).hm || {}))) if (m.ph === 'go' && m.t1 <= now) {
      if (m.u !== 'me') { demoFoe(m, now); continue; }
      const { fresh } = demoRun('resolve', { id: m.id });
      emit('p'); emit('map'); emit('live'); emit('reports'); N.announce(fresh);
    }
    if (db.p) { demoRally(now); demoLords(now); }
    // 國策：諸侯每個鐘頭捐一點，別的國家會自己推行
    if (db.p && now - polAt > 20e3) { polAt = now; const c = { now, meta: db.meta, chats: { [db.p.fac]: db.chat } }; c.kd = db.kd || (db.kd = {}); const info = R.npInfo(Object.assign({ me: db.p }, db.others), db.meta, now), k1 = R.kpTick(c, info); if (R.npTick(c, info) || k1) { if (c.wlog) R.addLog(db.meta, c.wlog); save(); sync(); emit('meta'); emit('chat'); } }
    // 紅包：整點會發一包，同國的諸侯也會來搶
    if (db.p && db.chat) { const id = R.hbHour(now), l = Object.values(db.others).filter(p => p.ai && p.fac === db.p.fac); let ch = id && R.hbSys(db.chat, id, now, 6); if (l.length && Math.random() < .4 && db.chat.m.some(x => x.hb && R.hbLeft(x.hb) > 1 && now - x.t > 3000)) { const p = l[Math.floor(Math.random() * l.length)]; ch = R.hbAi(db.chat, p.uid, p.alias, Math.random) || ch; } if (ch) { save(); sync(); emit('chat'); } }
    const before = Object.keys(db.live.m).length;
    R.ops.cleanLive({ now, live: db.live });
    if (Object.keys(db.live.m).length !== before) { save(); emit('live'); }
  }
  R.ops.demoTokens = ctx => { ctx.p.tokens += 20; return {}; };
  /** 示範模式：馬上結算賽季（測試用） */
  N.demoEndSeason = () => {
    const now = Date.now(), all = Object.assign({ me: db.p }, db.others), rnd = R.rng(now % 2147483647);
    R.settleSeason(all, db.map, db.meta, now, rnd); db.others = {};
    for (const p of R.lordFill({ map: db.map, now, rnd, count: { wei: 0, shu: 0, wu: 0 }, have: [], bench: demoBench() })) db.others[p.uid] = p;
    db.live = { m: {} }; save(); sync(); emit('p'); emit('map'); emit('meta'); emit('live');
  };

  /** 天下頻道：打開那一頁才訂閱，關掉就停 */
  let talkOff = null;
  N.talkOpen = on => {
    if (N.mode !== 'live') { if (on && db) { N.talk = demoTalk(); emit('talk'); } return; }
    if (on && !talkOff) talkOff = N.fb().firestore().doc('world/talk').onSnapshot(s => { N.talk = s.exists ? un(s.data()) : { m: [] }; emit('talk'); }, e => console.warn(e));
    else if (!on && talkOff) { talkOff(); talkOff = null; }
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
    if (N.gmOn() && !R.GM_OK.has(op) && !R.GM_REAL.has(op)) throw new R.Err(R.GM_NO);
    if (N.mode === 'live') return liveCall(op, args);
    const { res } = demoRun(op, args); emit('p'); if (op === 'march' || op === 'plot' || op === 'rally' || op === 'decree') emit('live'); if (op === 'rally' || op === 'decree') emit('chat'); if (op === 'plot') { emit('map'); emit('reports'); } if (op === 'register' || op === 'garrison' || op === 'recall') emit('map'); if (op === 'say') { if (args.w) { N.talk = db.talk; emit('talk'); } else emit('chat'); } if (op === 'poke') emit('reports'); if (op === 'hbSend' || op === 'hbGrab') emit('chat'); if (op === 'dayPlay' || op === 'dayClaim') { N.day = db.day; emit('day'); } if (op === 'asura' || op === 'asClaim') { N.as = db.as; emit('as'); } if (op === 'arSet' || op === 'arena' || op === 'arClaim') { N.ar = db.ar; emit('ar'); } if (op === 'boss' || op === 'bzClaim') { N.bz = db.bz; emit('bz'); } if (op === 'keepGive') { N.kd = db.kd; R.npUse(db.meta); emit('kd'); emit('meta'); emit('chat'); } if (op === 'bid' || op === 'auEnd') { db.au.rev = (db.au.rev || 0) + 1; save(); N.au = db.au; emit('au'); }
    return res;
  };
  let syncing = false;
  N.sync = async () => {
    if (N.mode !== 'live') { demoTick(); return; }
    if (syncing) return; syncing = true;
    const h = Object.values((N.p || {}).hm || {}).find(m => m.t1 <= N.now());      // 自己藏起來的部隊到了，伺服器的公開資料裡沒有，要告訴它是哪一支
    try { await post('sync', h ? { id: h.id } : {}); } catch (e) { console.warn(e); } finally { syncing = false; setTimeout(arm, 900); }
  };
  N.signOut = async () => { if (N.mode === 'live') { await N.fb().auth().signOut(); } try { localStorage.removeItem('zl-mode'); } catch (e) {} location.href = 'index.html'; };
  N.resetDemo = () => { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); };

  /** 換了一個新角色（全服歸零、重新開始）：這支手機上記的「看過了」都清掉 */
  function reborn() { const k = 'zl-born-' + N.uid, b = String((N.p || {}).created || 0); try { if (localStorage.getItem(k) === b) return; Object.keys(localStorage).filter(x => x.startsWith('zl-') && x.endsWith(N.uid)).forEach(x => localStorage.removeItem(x)); localStorage.setItem(k, b); } catch (e) {} }

  N.init = () => new Promise(resolve => {
    let demo = false;
    try { demo = localStorage.getItem('zl-mode') === 'demo'; } catch (e) {}
    if (/[?&]demo/.test(location.search)) demo = true;
    // 維護中連示範模式也一起關（只有在自己電腦上開發測試時例外）
    if (demo && !/^(localhost|127\.|\[?::1)/.test(location.hostname) && N.fb()) N.fb().firestore().doc('pub/status').get().then(s => { const g = s.exists && s.data().gate; if (g && g.on) { try { localStorage.removeItem('zl-mode'); } catch (e) {} location.replace('index.html'); } }).catch(() => {});
    if (demo || !N.fb()) {
      N.mode = 'demo'; demoLoad(); if (/[?&]skip/.test(location.search) && db.p && R.gdOn(db.p)) seed();
      if (!db.p) { let alias = '赤壁孤狼'; try { alias = localStorage.getItem('zl-alias') || alias; } catch (e) {} if (/[?&]skip/.test(location.search)) R.bornPlayer = R.newPlayer;      /* 示範模式加 &skip：跳過教學，直接拿有底子的角色（看畫面用） */ demoRun('register', { alias: db.meta.aliases[alias] ? alias + '2' : alias, fac: 'shu' }); }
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
      liveListen(u.uid); presence();   // 叫醒伺服器，順便校正時鐘
      const t = setTimeout(() => resolve('live'), 8000);
      N.on(w => { if (w === 'ready') { clearTimeout(t); if (!N.p) { location.replace('index.html#faction'); return; } reborn(); resolve('live'); } });
      setInterval(() => { const now = N.now(); if (Object.values(N.live.m || {}).some(m => (m.u === N.uid || m.v === N.uid) && m.ph === 'go' && m.t1 + 1500 <= now)) N.sync(); }, 3000);
    });
  });
})();
