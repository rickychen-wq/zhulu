/* 《逐鹿》演武場：所有人（連諸侯）排成一條隊，打贏排在前面的人就跟他對調名次。
 * 兵力固定、不會損兵，比的是配將、陣形、戰法和兵器。場地每天換。一天 5 次機會，21:00 照名次發獎。
 * 全服文件 world/arena＝{ l: [uid…照名次], u: { uid: { a 名字, f 國家, g 武將, fm 陣形, w 戰力, E 三個戰鬥單位 } }, log: 最近的對戰, snap: { day, n, s: { uid: 名次 } }, ai: 諸侯今天打了誰幾次 }。
 * 自己的進度 p.ar＝{ d 哪一天, n 用掉幾次, best 歷史最高, cl 領過哪一天的結算, i 防守用第幾隊 }。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, HOUR = 3600e3, fail = m => { throw new R.Err(m); }, hour = now => new Date(now + 8 * HOUR).getUTCHours();
  R.AR = { open: 5, tries: 5, tr: 10000, h: 21, log: 40, hits: 3 };
  /** 第一次打到這個名次，多給的招募令 */
  R.AR_BEST = [[20, 1], [10, 2], [5, 3], [3, 5], [1, 10]];
  R.arOpen = p => R.opn(p, 'arena') || R.trialTop(p) >= R.AR.open;
  /** 每天 21:00 的獎勵 */
  R.arReward = r => r === 1 ? { tokens: 4, coin: 800, bp: 2 } : r <= 3 ? { tokens: 3, coin: 600, bp: 1 } : r <= 10 ? { tokens: 2, coin: 400 } : r <= 20 ? { tokens: 1, coin: 300 } : { coin: 200 };
  /** 今天的場地：地形、天氣、日夜，每天不一樣 */
  R.arField = now => { const r = R.rng(R.seedOf('ar' + R.day(now))), T = ['平原', '森林', '丘陵', '山地', '河岸'], W = ['sun', 'rain', 'east', 'fog', 'snow'].filter(k => R.WX[k]); return { terr: T[Math.floor(r() * T.length)], wx: W[Math.floor(r() * W.length)], night: r() < .35 ? 1 : 0 }; };
  /** 結算時間：現在 → 下一個 21:00 */
  R.arNext = now => { const d = now + 8 * HOUR, z = d - d % (24 * HOUR) - 8 * HOUR + R.AR.h * HOUR; return now < z ? z : z + 24 * HOUR; };
  /** 讀到文件先跑這個：過了 21:00 就把當下的名次記下來當結算 */
  R.arRoll = (doc, now) => {
    const o = doc && doc.l ? doc : { l: [], u: {}, log: [] }, due = hour(now) >= R.AR.h ? R.day(now) : R.day(now - 24 * HOUR);
    if (!o.snap) o.snap = { day: due, n: 0, s: {} }; else if (o.snap.day < due) o.snap = { day: due, n: o.l.length, s: Object.fromEntries(o.l.map((u, i) => [u, i + 1])) };
    return o;
  };
  R.arMe = (p, now) => { const x = p.ar || {}; return { n: x.d === R.day(now) ? x.n || 0 : 0, best: x.best || 0, cl: x.cl || '', i: x.i || 0 }; };
  const book = (p, now) => { const x = p.ar = p.ar || {}, d = R.day(now); if (x.d !== d) { x.d = d; x.n = 0; } return x; };
  const rd = (x, k) => Math.round(x * k) / k;
  /** 防守隊伍的樣子：存在排行文件裡，不用每次去讀對方的資料 */
  R.arCard = (p, i) => {
    let s = p.squads[i]; if (!s || !s.g[0]) { const l = p.squads.map((q, k) => [k, q.g[0] ? R.power(R.trialUnits(p, q.g, 1000).filter(Boolean)) : 0]).sort((a, b) => b[1] - a[1]); s = p.squads[l[0][0]]; } if (!s.g[0]) return null;
    const E = R.trialUnits(p, s.g, R.AR.tr).filter(Boolean); E.forEach((u, j) => { u.slot = j; for (const k of ['atk', 'int', 'def', 'spd']) u[k] = rd(u[k], 10); for (const k in u) if (u[k] === undefined) delete u[k]; });
    return Object.assign(R.fameOf(p) ? { h: R.fameOf(p) } : {}, { a: p.alias, f: p.fac, g: s.g.filter(Boolean), fm: s.fm || null, w: R.power(E), E });
  };
  R.arRank = (doc, uid) => doc.l.indexOf(uid) + 1;
  /** 現在能挑戰誰：前面三位，加一位更前面的 */
  R.arFoes = (doc, uid) => { const r = R.arRank(doc, uid) || doc.l.length + 1, a = [r - 1, r - 2, r - 3, r > 5 ? Math.max(1, Math.floor(r * .55)) : r - 4]; return [...new Set(a)].filter(x => x > 0).sort((x, y) => x - y).map(x => ({ r: x, u: doc.l[x - 1] })); };
  /** 對手那一隊變成一關（跟主線棋局同一種格式） */
  R.arStage = (doc, uid, now) => { const c = doc.u[uid], F = R.arField(now); return { duel: uid, n: R.arRank(doc, uid), name: c.a, lv: Math.max(...c.E.map(u => u.lv || 1)), tr: R.AR.tr, form: c.fm, terr: F.terr, wx: F.wx, night: F.night, E: c.E }; };
  /** 8 回合沒分出勝負，就看誰剩的兵多 */
  const left = l => l.reduce((a, u) => a + u.end, 0); R.arWin = b => b.draw ? left(b.a) > left(b.d) : b.win;
  const swap = (doc, a, b) => { const i = doc.l.indexOf(a), j = doc.l.indexOf(b); doc.l[i] = b; doc.l[j] = a; };
  const note = (doc, x) => { doc.log = [x].concat(doc.log || []).slice(0, R.AR.log); };
  /** 報名，或是換一隊防守：{ i 第幾隊 } */
  O.arSet = (ctx, a) => {
    const p = ctx.p, doc = ctx.ar; if (!p) fail('還沒建立角色'); if (!R.arOpen(p)) fail(`通過百戰試煉第 ${R.AR.open} 關就開放`); const i = a.i | 0, s = p.squads[i]; if (!s || !s.g[0]) fail('這一隊還沒有主將');
    const x = book(p, ctx.now); x.i = i; doc.u[p.uid] = R.arCard(p, i); if (!doc.l.includes(p.uid)) doc.l.push(p.uid); return { i, r: R.arRank(doc, p.uid) };
  };
  /** 挑戰：{ to 對手, g 武將, fm 陣形 } */
  O.arena = (ctx, a) => {
    const p = ctx.p, doc = ctx.ar, now = ctx.now; if (!p) fail('還沒建立角色'); const me = R.arRank(doc, p.uid); if (!me) fail('先報名才能挑戰');
    const x = book(p, now); if (x.n >= R.AR.tries) fail('今天的挑戰次數用完了，明天再來'); const to = String(a.to || ''), r = R.arRank(doc, to); if (!r || !R.arFoes(doc, p.uid).some(q => q.u === to)) fail('名次剛剛變了，請重新選對手');
    const g = [0, 1, 2].map(i => (a.g || [])[i] || null), S = R.arStage(doc, to, now), why = R.trialBan(p, S, g); if (why) fail(why); if (a.fm && !p.forms.includes(a.fm)) fail('還沒學會這個陣形');
    const b = R.battle(R.trialUnits(p, g, S.tr), R.trialFoes(S), Math.floor(ctx.rnd() * 2 ** 31), Object.assign(R.trialOpt(S, a.fm), { duel: R.duelOpt(a.dl, ctx.now) })), win = R.arWin(b), foe = doc.u[to], exp = win ? 260 : 100, got = { coin: win ? 80 : 30 }; x.n++;
    if (win) {
      swap(doc, p.uid, to); const old = x.best || 1e9; if (r < old) { const t = R.AR_BEST.reduce((s, [k, n]) => s + (old > k && r <= k ? n : 0), 0); if (t) got.tokens = t; x.best = r; }
      if (ctx.notes && !R.isAI(to)) ctx.notes.push({ k: 'arena', uid: to, a: p.alias, r: me });
    }
    note(doc, { t: now, a: p.uid, an: p.alias, d: to, dn: foe.a, w: win ? 1 : 0, r, o: me }); R.giveReward(p, got); g.forEach(id => { if (id) p.gens[id].exp = (p.gens[id].exp || 0) + exp; }); R.dqAdd(p, now, 'arena');
    return { n: r, duel: 1, win, draw: false, got: [got], exp, rank: win ? r : me, from: me, left: R.AR.tries - x.n, rounds: b.rounds, a: b.a, d: b.d, bt: R.packBattle(b, [a.fm || null, S.form], S) };
  };
  /** 領 21:00 結算的獎勵 */
  O.arClaim = ctx => {
    const p = ctx.p, s = ctx.ar.snap || {}; if (!p) fail('還沒建立角色'); const r = (s.s || {})[p.uid], x = book(p, ctx.now); if (!r) fail('結算的時候你還沒報名'); if (x.cl === s.day) fail('已經領過了');
    x.cl = s.day; const got = R.arReward(r); R.giveReward(p, got); return { rank: r, of: s.n, r: got };
  };
  /** 普查的時候順便整理：補上諸侯、清掉不在的人、更新每個人的隊伍，再讓一兩位諸侯往前挑戰 */
  R.arTidy = (doc, all, now, rnd, notes) => {
    doc.l = doc.l.filter(u => all[u] && !all[u].ban); for (const u in doc.u) if (!doc.l.includes(u)) delete doc.u[u];
    for (const u of doc.l) { const c = R.arCard(all[u], (all[u].ar || {}).i || 0); if (c) doc.u[u] = c; }
    const fresh = Object.values(all).filter(p => p.ai && !doc.l.includes(p.uid)).map(p => [p.uid, R.arCard(p, 0)]).filter(x => x[1]).sort((a, b) => b[1].w - a[1].w); for (const [u, c] of fresh) { doc.l.push(u); doc.u[u] = c; }
    const h = hour(now), day = R.day(now); if (h < 8 || h >= 22) return doc; if (!doc.ai || doc.ai.d !== day) doc.ai = { d: day, n: {} };
    const L = doc.l.filter(u => R.isAI(u)); for (let k = 0; k < 2 && L.length; k++) {
      const u = L[Math.floor(rnd() * L.length)], me = R.arRank(doc, u), f = R.arFoes(doc, u); if (!f.length) continue; const q = f[Math.floor(rnd() * f.length)], human = !R.isAI(q.u); if (human && (doc.ai.n[q.u] || 0) >= R.AR.hits) continue; if (human) doc.ai.n[q.u] = (doc.ai.n[q.u] || 0) + 1;
      const S = R.arStage(doc, q.u, now), c = doc.u[u], b = R.battle(c.E.map(e => Object.assign({}, e, { tac: e.tac.slice() })), R.trialFoes(S), Math.floor(rnd() * 2 ** 31), Object.assign(R.trialOpt(S, c.fm), { fast: true }));
      note(doc, { t: now, a: u, an: c.a, d: q.u, dn: doc.u[q.u].a, w: R.arWin(b) ? 1 : 0, r: q.r, o: me }); if (R.arWin(b)) { swap(doc, u, q.u); if (human && notes) notes.push({ k: 'arena', uid: q.u, a: c.a, r: me }); }
    }
    return doc;
  };
});
