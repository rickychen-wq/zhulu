/* 《逐鹿》國策：全國一起捐獻攢「國力」，由當官的決定推行哪一條。三條路線各四步，要照順序走，一季只夠走完一部分，所以先走哪條很重要。
 * 國家資料：meta.pol[國家]＝{ pt 國力, a, b, c 三條路線走到第幾步, n 算價錢用的人數, vt { 帳號: 路線 } 請願, d 今天, dn 今天捐獻次數, log 最近的事, last { b, s, a, t } 上一次推行, fe { d, a } 今天有沒有犒賞, ah 諸侯上次捐獻的鐘頭 }
 * 玩家資料：p.dn＝{ d 今天, c { coin, food, war } }、p.fe 領過哪一天的犒賞。
 * 效果不抄到玩家身上：規則用 R.po(p, 種類) 直接查 R.npUse 記住的那一份（伺服器每次讀到 meta、手機每次收到 meta 都會更新）。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, HOUR = 3600e3, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色');

  /* ================= 三條路線 ================= */
  const N = (n, s, d, k, v) => ({ n, s, d, k, v });
  R.NPOL = {
    a: { n: '軍略', l: [N('嚴訓', '經驗 +15%', '出征和守城，武將得到的經驗 +15%', 'xp', .15), N('精甲', '受傷 -3%', '地圖上的戰鬥，全隊受到的傷害 -3%', 'tk', .03), N('銳兵', '傷害 +4%', '地圖上的戰鬥，全隊造成的傷害 +4%', 'dm', .04), N('虎狼之師', '士氣 +6', '地圖上的戰鬥，開場士氣 +6', 'mo', 6)] },
    b: { n: '民生', l: [N('屯田', '產量 +10%', '糧、木、鐵、石的產量 +10%', 'pr', .1), N('興工', '建築 -8%', '蓋房子的時間 -8%', 'bl', .08), N('通商', '補給銅幣 ×2', '每天領補給，銅幣變成兩倍', 'dy', 1), N('常平倉', '倉庫 +30%', '倉庫保護量 +30%，被劫掠時少賠很多', 'kp', .3)] },
    c: { n: '謀攻', l: [N('驛道', '行軍 -8%', '部隊走路的時間 -8%', 'mv', .08), N('衝車', '城防 +10%', '攻城時，打掉的城防 +10%', 'sg', .1), N('細作', '錦囊快 15%', '軍機處寫錦囊快 15%', 'pm', .15), N('知天', '守軍 +6%', '打無主地和城池的守軍，傷害 +6%', 'np', .06)] }
  };
  const IDX = {}; for (const b in R.NPOL) R.NPOL[b].l.forEach((x, i) => { x.id = b + (i + 1); x.b = b; x.i = i + 1; IDX[x.k] = x; });
  R.NP_COST = [80, 160, 280, 420]; R.NP_FEAST = 200; R.NP_DN = 10; R.NP_PREF = { wei: 'acb', shu: 'cab', wu: 'bca' };
  let cur = null;
  R.npUse = meta => { cur = (meta || {}).pol || null; };
  const blank = () => ({ pt: 0, a: 0, b: 0, c: 0, n: 7, vt: {}, log: [] });
  /** 一個國家的國策（只看不改） */
  R.npOf = (meta, f) => ((meta || {}).pol || {})[f] || blank();
  /** 這位玩家的國家有沒有這個效果：有就回傳數值，沒有就是 0 */
  R.po = (p, k) => { const x = IDX[k], P = cur && p && cur[p.fac]; return x && P && (P[x.b] || 0) >= x.i ? x.v : 0; };
  /** 人越多，要的國力越多，三國每個人要出的力差不多 */
  const scale = P => Math.max(5, Math.min(40, P.n || 7)) / 8, five = x => Math.round(x / 5) * 5;
  R.npCost = (P, step) => five(R.NP_COST[step - 1] * scale(P)); R.npFeast = P => five(R.NP_FEAST * scale(P));
  R.npNext = (P, b) => { const s = (P[b] || 0) + 1; return s > 4 ? null : Object.assign({ cost: R.npCost(P, s) }, R.NPOL[b].l[s - 1]); };
  const pol = (meta, f) => { meta.pol = meta.pol || {}; return meta.pol[f] = Object.assign(blank(), meta.pol[f]); }, note = (P, e) => { P.log = [e].concat(P.log || []).slice(0, 8); };
  const today = (P, now) => { const d = R.day(now); if (P.d !== d) { P.d = d; P.dn = 0; } };

  /* ================= 捐獻：每天三種各一次 ================= */
  R.DN = { coin: { n: '獻金', mr: 6 }, food: { n: '獻糧', mr: 6 }, war: { n: '從軍', mr: 10, need: 3 } }; R.DN_COIN = 500;
  R.dnFood = p => 600 * Math.max(1, p.bld.palace);
  R.dnUsed = (p, now) => p.dn && p.dn.d === R.day(now) ? p.dn.c : {};
  R.dnWins = (p, now) => p.dq && p.dq.day === R.day(now) ? (p.dq.c || {}).win || 0 : 0;
  O.donate = (ctx, a) => {
    const p = needP(ctx), k = a.k, D = R.DN[k]; if (!D) fail('沒有這種捐獻'); const d = R.day(ctx.now); if (!p.dn || p.dn.d !== d) p.dn = { d, c: {} }; if (p.dn.c[k]) fail('今天這一項已經捐過了，明天再來');
    if (k === 'coin') { if ((p.coin || 0) < R.DN_COIN) fail('銅幣不夠'); p.coin -= R.DN_COIN; }
    else if (k === 'food') { const n = R.dnFood(p); for (const r of R.RES) if (p.res[r] < n) fail(`${r}不夠，四種各要 ${n}`); for (const r of R.RES) p.res[r] -= n; }
    else if (R.dnWins(p, ctx.now) < D.need) fail(`今天出征打贏 ${D.need} 場才能從軍`);
    p.dn.c[k] = 1; const P = pol(ctx.meta, p.fac); today(P, ctx.now); P.pt += R.NP_DN; P.dn++; note(P, { t: ctx.now, k: 'dn', a: p.alias, w: k }); R.addMerit(p, D.mr); R.dqAdd(p, ctx.now, 'donate'); return { pt: P.pt, mr: D.mr, k };
  };

  /* ================= 請願、推行、犒賞 ================= */
  O.polVote = (ctx, a) => { const p = needP(ctx); if (!R.NPOL[a.b]) fail('沒有這條路線'); const P = pol(ctx.meta, p.fac); if (!R.npNext(P, a.b)) fail('這條路線已經走完了'); P.vt = P.vt || {}; if (P.vt[p.uid] === a.b) delete P.vt[p.uid]; else P.vt[p.uid] = a.b; return { b: P.vt[p.uid] || null }; };
  R.npVotes = P => { const o = { a: 0, b: 0, c: 0 }; for (const u in P.vt || {}) if (o[P.vt[u]] != null) o[P.vt[u]]++; return o; };
  /** 推行下一步（who＝誰決定的） */
  const enact = (ctx, f, b, who) => {
    const P = pol(ctx.meta, f), x = R.npNext(P, b); if (!x) fail('這條路線已經走完了'); if (P.pt < x.cost) fail(`國力不夠，還差 ${x.cost - P.pt}`); P.pt -= x.cost; P[b] = x.i; P.vt = {}; P.last = { b, s: x.i, a: who, t: ctx.now }; note(P, { t: ctx.now, k: 'pol', a: who, w: x.n });
    R.worldLog(ctx, { k: 'pol', f, a: who, c: x.n }); const C = ctx.chats ? ctx.chats[f] : ctx.chat; if (C) C.m = (C.m || []).concat([{ u: 'sys', a: '國策頒行', t: ctx.now, x: `${who} 推行了「${x.n}」：${x.d}`, sys: true }]).slice(-60); return x;
  };
  O.polSet = (ctx, a) => { const p = needP(ctx), r = R.titleOf(ctx.meta, p.uid); if (!r) fail('要有官職才能推行國策，先請願吧'); if (!R.NPOL[a.b]) fail('沒有這條路線'); const x = enact(ctx, p.fac, a.b, `${R.TITLES[r]} ${p.alias}`); return { id: x.id, n: x.n, pt: ctx.meta.pol[p.fac].pt }; };
  R.FEAST_RW = { tokens: 1, coin: 400 };
  O.polFeast = ctx => { const p = needP(ctx), r = R.titleOf(ctx.meta, p.uid); if (!r) fail('要有官職才能犒賞三軍'); const P = pol(ctx.meta, p.fac), d = R.day(ctx.now), c = R.npFeast(P); if (P.fe && P.fe.d === d) fail('今天已經犒賞過了'); if (P.pt < c) fail(`國力不夠，還差 ${c - P.pt}`); P.pt -= c; P.fe = { d, a: `${R.TITLES[r]} ${p.alias}` }; note(P, { t: ctx.now, k: 'fe', a: P.fe.a }); if (ctx.chat) ctx.chat.m = (ctx.chat.m || []).concat([{ u: 'sys', a: '犒賞三軍', t: ctx.now, x: `${P.fe.a} 犒賞三軍，今天每個人都能到國策頁領賞`, sys: true }]).slice(-60); return { pt: P.pt }; };
  R.feastDue = (p, meta, now) => { const P = R.npOf(meta, p.fac), d = R.day(now); return !!(P.fe && P.fe.d === d && p.fe !== d); };
  O.feast = ctx => { const p = needP(ctx); if (!R.feastDue(p, ctx.meta, ctx.now)) fail('現在沒有可以領的賞'); p.fe = R.day(ctx.now); R.giveReward(p, R.FEAST_RW); return { got: R.FEAST_RW }; };

  /* ================= 諸侯幫忙捐、沒有人當官就自己決定 =================
   * 每個鐘頭最多算一次。info＝{ 國家: { n 活躍人數（含諸侯）, ai 諸侯人數, of 有沒有常上線的真人官員 } } */
  R.npInfo = (all, meta, now) => { const o = {}; for (const f of ['wei', 'shu', 'wu']) { const l = Object.values(all).filter(p => p.fac === f && !p.ban), ai = l.filter(p => p.ai).length, on = l.filter(p => !p.ai && now - (p.seen || 0) < 72 * HOUR), of = ((meta || {}).of || {})[f] || []; o[f] = { n: ai + on.length, ai, of: on.some(p => of.includes(p.uid) && now - p.seen < 36 * HOUR) }; } return o; };
  R.npTick = (ctx, info) => {
    const h = Math.floor(ctx.now / HOUR); let ch = false;
    for (const f in info) { const I = info[f], P = pol(ctx.meta, f); today(P, ctx.now); if (P.n !== I.n) { P.n = I.n; ch = true; } if (P.ah == null) P.ah = h; const k = Math.min(24, h - P.ah); if (k > 0) { P.ah = h; P.pt = Math.round((P.pt + I.ai * .5 * k) * 10) / 10; ch = true; }
      if (I.of) continue; const vt = R.npVotes(P), pf = R.NP_PREF[f], b = ['a', 'b', 'c'].filter(x => R.npNext(P, x)).sort((x, y) => vt[y] - vt[x] || (P[x] || 0) - (P[y] || 0) || pf.indexOf(x) - pf.indexOf(y))[0], x = b && R.npNext(P, b); if (x && P.pt >= x.cost) { enact(ctx, f, b, '眾諸侯'); ch = true; } }
    return ch;
  };
});
