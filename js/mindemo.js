/* 樣品用（遊戲裡不會載入）：沒有伺服器，自己扮演另外十個人。規則跟正式的一樣（mind.js），只是時間可以快轉。
 * ZL.MindDemo.night() 快轉到晚上九點、morning() 到隔天早上 */
(function () {
  const R = window.ZLR, N = ZL.Net, H = 3600e3, real = Date.now.bind(Date), rnd = Math.random, pick = l => l[Math.floor(rnd() * l.length)], wait = ms => new Promise(r => setTimeout(r, ms));
  ZL.apply = ZL.apply || (() => N.p); ZL.setHTML = ZL.setHTML || ((e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } }); let off = 0; const setTo = t => { off = t - real(); }, hm = (h, m) => Date.parse(R.day(real()) + 'T00:00:00+08:00') + h * H + m * 60e3; ZL.now = () => real() + off; setTo(hm(17, 17) + 50e3);
  const WHO = [['阿傑', 'wei', 'zhangliao'], ['小明', 'shu', 'zhaoyun'], ['夜行者', 'wu', 'ganning'], ['王大錘', 'wei', 'xuchu'], ['陳同學', 'shu', 'huangzhong'], ['林沖', 'shu', 'machao'], ['喵喵大帝', 'wu', 'sunshangxiang'], ['不想寫作業', 'wei', 'simayi'], ['諸葛村夫', 'wei', 'zhugeliang'], ['半夜偷家', 'wu', 'zhouyu'], ['早餐店阿姨', 'wu', 'dianwei']];
  const mk = (uid, alias, fac, g, i) => ({ uid, alias, fac, avatar: g, gens: { [g]: { exp: 9000, up: 5, t: [] } }, land: Array.from({ length: 18 + i * 3 }, (_, k) => `${k},${i}`), mt: 300 + i * 170, wins: 9 + i * 2, coin: 1200, bld: { palace: 5 + i % 4 }, squads: [{ g: [g, null, null] }], seen: 0 });
  const db = { all: {}, mw: null, mx: null, ln: R.lnRoll(null, ZL.now()) }; db.all.me = mk('me', '你', 'shu', 'guanyu', 4); WHO.forEach((w, i) => { db.all['u' + i] = mk('u' + i, ...w, i); });
  const emit = w => N.subs.forEach(f => { try { f(w); } catch (e) { console.error(e); } }), ctxOf = u => ({ now: ZL.now(), uid: u, p: db.all[u], meta: N.meta, others: db.all, mx: db.mx, mw: db.mw, ln: db.ln, live: N.live, chat: { m: [] }, rnd, notes: [], reports: [] });
  const sync = () => { N.p = db.all.me; N.mind = db.mw; N.ln = db.ln; }, bots = () => Object.values(db.all).filter(p => p.uid !== 'me');
  function morning() {
    const now = ZL.now(); Object.values(db.all).forEach(p => { p.seen = now; }); const o = R.miMorning({ all: db.all, mw: db.mw, mx: db.mx, meta: N.meta, now, rnd }); db.mw = o.mw; db.mx = o.mx; Object.values(db.all).forEach(p => R.miDeal(p, db.mw, db.mx));
    for (const p of bots()) { if (p.mi.s) p.mi.c = rnd() < .46 ? 'g' : 's'; if (db.mw.pa) p.mi.a = Math.floor(rnd() * db.mw.pa.it.length); }
  }
  function night() { const day = db.mx.day, ps = Object.values(db.all); for (const [a, b] of db.mx.pr) R.miClose(db.all[a], b && db.all[b], db.mx); ps.forEach(p => R.miClose(p, null, db.mx)); R.miNight(db.mw, db.mx, ps, ZL.now()); return day; }
  /** 白天發生的事：有人中計、有人指認錯人、有人吹牛、有人打三路 */
  function noon(n) {
    for (let i = 0; i < n; i++) { const p = pick(bots()), h = Object.keys(db.mx.tg).find(u => db.mx.tg[u].v === p.uid); if (h && h !== 'me' && !db.mx.tg[h].x) R.miSpring(ctxOf(p.uid), h, db.all[h]); } const g = pick(bots()); if (!g.mi.q && !g.mi.h) { const o = pick(bots().filter(x => x !== g)); try { R.ops.mindSeen(ctxOf(g.uid), { u: o.uid }); } catch (e) {} }
    for (let i = 0; i < 2; i++) { const a = pick(bots()), b = pick(bots().filter(x => x !== a)), lie = rnd() < .6 ? 1 : 0; R.miBluff(db.mw, db.mx, { a: a.uid, b: b.uid, cl: (80 + Math.floor(rnd() * 200)) * 100, lie, db: rnd() < .5 ? 1 : 0 }); }
    { const a = pick(bots()), b = pick(bots().filter(x => x !== a)); db.mx.ev.push({ k: 'ln', a: a.uid, b: b.uid, x: 5, y: Math.floor(rnd() * 5), n: Math.floor(rnd() * 4) }); [a, b].forEach((p, i) => { const r = db.ln.rec[p.uid] = db.ln.rec[p.uid] || {}; r[i ? 'q' : 'w'] = (r[i ? 'q' : 'w'] || 0) + 1; r.l = (r.l || 0) + 2; r.y = (r.y || 0) + 1 + i; }); }
  }
  /* 先過三天，大家身上才有紀錄可以看 */
  const t1 = off; for (let d = 3; d > 0; d--) { off = t1 - d * 24 * H; morning(); noon(4); if (db.all.me.mi.s) db.all.me.mi.c = 's'; off = t1 - d * 24 * H + 4 * H; night(); Object.values(db.all).forEach((p, i) => { p.land.push(...Array.from({ length: i % 5 }, (_, k) => 'z' + d + k + i)); p.mt += 40 + (i * 37 + d * 53) % 190; p.wins += (i * 3 + d) % 6; }); } off = t1; morning(); noon(2); sync();
  N.live.m.x1 = { id: 'x1', u: 'u2', a: '夜行者', f: 'wu', v: 'me', cl: 24000, ph: 'go', t1: ZL.now() + 30 * 60e3, to: [1, 1] };
  N.call = async (op, a) => { await wait(140); const c = ctxOf('me'), o = R.ops[op](c, a || {}); if (op === 'lane' && a.k === 'ask') o.on = true; db.ln.rev = (db.ln.rev || 0) + 1; sync(); emit('p'); if (/^mind/.test(op)) emit('mind'); if (op === 'doubt') emit('live'); if (op === 'lane') { emit('ln'); foe(a.id || o.id); } return JSON.parse(JSON.stringify(o)); };
  N.rank = async () => ({ l: Object.values(db.all).map(p => ({ u: p.uid, a: p.alias, f: p.fac, g: p.avatar + ':x' })) }); N.watchMind = () => {}; N.watchLn = () => {};
  /** 對手：想一下再動 */
  let think = 0; function foe(id) {
    const x = db.ln.r[id]; if (!x || x.ph === 'end') return; const u = x.u.find(y => y !== 'me'), s = x.u.indexOf(u), t = ++think, go = async (ms, a) => { await wait(ms); if (t !== think || !db.ln.r[id]) return; try { R.ops.lane(ctxOf(u), Object.assign({ id }, a)); } catch (e) { return; } sync(); emit('ln'); foe(id); };
    if (x.ph === 'ask' && s === 1) { go(1700, { k: 'ok' }); return; } const h = { hist: x.h.map(z => ({ p: s ? z.p : [z.p[1], z.p[0]], say: z.say && (s ? z.say : [z.say[1], z.say[0]]), ok: s ? z.ok : [z.ok[1], z.ok[0]] })), say: x.say && (s ? x.say : [x.say[1], x.say[0]]) };
    const gap = x.h.length && x.dl - ZL.now() > R.LN.say ? 9000 : 0; if (x.ph === 'say' && x.say[s] == null) go(gap + 1500 + rnd() * 2500, { k: 'say', v: Math.floor(rnd() * 3) }); else if (x.ph === 'put' && !x.in[s]) go(2500 + rnd() * 3500, { k: 'put', n: x.r, p: ZL.Sanlu.brainOf(h) });
  }
  /** 套話那一頁看一陣子，目標就會說溜嘴 */
  setInterval(() => { const m = db.all.me.mi, e = ZL.Mind && ZL.Mind.el; if (!e || !e.querySelector('.lt') || !m.t || m.t.x) { talk = 0; return; } if (++talk < 14) return; const v = db.all[m.t.v]; R.miSpring(ctxOf(v.uid), 'me', db.all.me); sync(); ZL.SFX.gong(); ZL.toast(`${v.alias} 在頻道說出了「${m.t.w}」，你套中了`); emit('mind'); emit('p'); }, 1000); let talk = 0;
  ZL.MindDemo = {
    night() { setTo(R.miShow(ZL.now()) + 4000); night(); sync(); emit('mind'); emit('p'); }, morning() { setTo(R.miShow(ZL.now()) + 10 * H + 9000); noon(3); morning(); noon(1); setTo(R.miShow(ZL.now()) - 3 * H - 42 * 60e3); N.live.m.x1.t1 = ZL.now() + 30 * 60e3; delete N.live.m.x1.db; sync(); emit('mind'); emit('p'); }, db
  };
  /* 右上角的快轉鈕：只在樣品出現 */
  const b = document.createElement('button'); b.id = 'mdf'; b.style.cssText = 'position:absolute;z-index:70;display:none;right:calc(var(--sr) + 178px);top:calc(var(--st) + 10px);height:40px;padding:0 18px;border-radius:20px;font:700 14.5px var(--sans);color:#ffe6b0;background:rgba(120,36,20,.92);border:1.5px solid rgba(255,196,110,.7)'; document.getElementById('stage').appendChild(b);
  setInterval(() => { const o = !!(ZL.Mind && ZL.Mind.el) && !(ZL.Sanlu && ZL.Sanlu.busy), z = db.all.me.mi.z; b.style.display = o ? '' : 'none'; b.textContent = z ? '樣品：到明天早上' : '樣品：快轉到晚上九點'; }, 250); b.onclick = () => { ZL.SFX.gong(); if (db.all.me.mi.z) ZL.MindDemo.morning(); else ZL.MindDemo.night(); };
})();
