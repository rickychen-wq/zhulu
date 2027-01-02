/* 《逐鹿》大主堡：每一國一座，全國一起捐糧、木、鐵、石把它蓋高。想捐多少就捐多少，一天捐幾次都可以，只是越高級要的越多。
 * 每升一級：全國產量 +1%、國力增加（拿去推行國策）、同國每個人都能領一份賀禮；到了特定的等級還有額外加成。
 * 資料：world/keep＝{ rev, 國家: { lv 等級, xp 這一級累積多少, n 算需求用的人數, t { 帳號: [化名, 這一季捐了多少] }, log 最近幾筆 } }
 *       world/meta.kp＝{ 國家: 等級 }（加成看這個，手機一直都有）；玩家身上 p.kv 這一季捐了多少、p.kg 賀禮領到第幾級、p.dn 今天靠捐獻拿了多少戰功 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, HOUR = 3600e3, RES = R.RES, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色');
  const K = R.KEEP = { at: { wei: [51, 3], shu: [19, 28], wu: [59, 22] }, max: 25, min: 1000, mr: 40, log: 8, top: 40 };
  /** 升下一級要多少（四種資源一比一加起來），以一國八個人為準 */
  R.KP_NEED = [100e3, 250e3, 500e3, 900e3, 1500e3, 2400e3, 3800e3, 5500e3, 8e6, 11e6, 15e6, 20e6, 26e6, 33e6, 41e6, 50e6, 60e6, 72e6, 86e6, 102e6, 120e6, 140e6, 162e6, 186e6, 212e6];
  /** 特定等級的加成（種類跟國策共用，R.po 會一起算） */
  R.KP_FX = {
    2: ['rf', .05, '補兵花費 -5%'], 4: ['tc', .03, '每位武將帶兵 +3%'], 6: ['bl', .04, '蓋房子時間 -4%'], 8: ['dm', .02, '地圖上的戰鬥，傷害 +2%'], 10: ['tc', .04, '每位武將帶兵再 +4%'],
    12: ['mv', .05, '行軍時間 -5%'], 14: ['tk', .02, '地圖上的戰鬥，受傷 -2%'], 16: ['tc', .05, '每位武將帶兵再 +5%'], 18: ['mo', 4, '地圖上的戰鬥，開場士氣 +4'], 20: ['dm', .04, '地圖上的戰鬥，傷害再 +4%'],
    22: ['rf', .07, '補兵花費再 -7%'], 24: ['tk', .03, '地圖上的戰鬥，受傷再 -3%'], 25: ['tc', .06, '每位武將帶兵再 +6%']
  };
  /** 現在最高到幾級：20 級以後要開「貢品」才能蓋（gong.js） */
  R.kpMax = () => K.max;
  let cur = null;
  /** 跟著 meta 一起更新（policy.js 的 npUse 會叫） */
  R.kpUse = meta => { cur = (meta || {}).kp || null; };
  R.kpLv = f => (cur && cur[f]) || 0;
  /** 這位玩家的大主堡給的某一種加成 */
  R.kpFx = (p, k) => { const lv = p ? R.kpLv(p.fac) : 0; if (!lv) return 0; let v = k === 'pr' ? lv * .01 : 0; for (const l in R.KP_FX) if (+l <= lv && R.KP_FX[l][0] === k) v += R.KP_FX[l][1]; return v; };
  /** 圖用哪一張：0～6 級一張、7 級換、14 級再換 */
  R.kpTier = lv => lv >= 14 ? 3 : lv >= 7 ? 2 : 1;
  const nice = x => { const k = Math.pow(10, Math.max(3, Math.floor(Math.log10(x)) - 1)); return Math.round(x / k) * k; };
  const blank = () => ({ lv: 0, xp: 0, n: 8, t: {}, log: [] });
  /** 一個國家的大主堡（只看不改） */
  R.kpOf = (doc, f) => Object.assign(blank(), (doc || {})[f]);
  /** 升下一級總共要多少。人少的國家要的也少 */
  R.kpNeed = P => P.lv >= R.kpMax() ? 0 : nice(R.KP_NEED[P.lv] * Math.max(3, Math.min(16, P.n || 8)) / 8);
  /** 升到第 l 級的時候：全國加多少國力、每個人領什麼 */
  R.kpPt = l => 40 + 20 * l;
  R.kpGift = l => ({ tokens: l % 2 ? 1 : 2, coin: 100 + 50 * l });
  /** 還有幾級的賀禮沒領 */
  R.kpDue = p => Math.max(0, R.kpLv(p.fac) - (p.kg || 0));
  /** 升級：可能一次升好幾級。會動到 meta（國力、等級）和頻道 */
  const grow = R.kpGrow = (ctx, f, P, who) => {
    const ups = []; for (let need = R.kpNeed(P); P.lv < R.kpMax() && P.xp >= need; need = R.kpNeed(P)) { P.xp -= need; P.lv++; ups.push(P.lv); if (P.lv === 20) { P.xp = 0; break; } } if (P.lv >= R.kpMax()) P.xp = 0; if (!ups.length) return ups;
    const m = ctx.meta; m.kp = Object.assign({}, m.kp, { [f]: P.lv }); R.npAdd(m, f, ups.reduce((a, l) => a + R.kpPt(l), 0)); R.kpUse(m);
    R.worldLog(ctx, { k: 'keep', f, a: who, c: P.lv }); const C = ctx.chats ? ctx.chats[f] : ctx.chat, fx = ups.map(l => R.KP_FX[l]).filter(Boolean).map(x => x[2]);
    if (C) C.m = (C.m || []).concat([{ u: 'sys', a: '大主堡', t: ctx.now, x: `大主堡蓋到 Lv${P.lv} 了！全國產量 +${P.lv}%${fx.length ? '，' + fx.join('，') : ''}。每個人都有賀禮，到大主堡領`, sys: true }]).slice(-60); return ups;
  };
  /** 今天靠捐獻還能拿多少戰功：前兩個小時的產量給滿，之後捐只算貢獻 */
  R.kpMerit = (p, now, v) => { const u = p.dn && p.dn.d === R.day(now) ? p.dn.m || 0 : 0, h = RES.reduce((a, r) => a + R.prod(p)[r], 0) * 20; return Math.max(0, Math.min(K.mr - u, Math.floor(v / Math.max(1, h) * K.mr / 2))); };
  /** 捐獻：a.r＝{ 糧, 木, 鐵, 石 } 各多少 */
  O.keepGive = (ctx, a) => {
    const p = needP(ctx), f = p.fac, d = ctx.kd, P = d[f] = R.kpOf(d, f), r = {}; if (P.lv >= 20 && R.kpMax() > 20) fail('20 級以後只收貢品'); if (P.lv >= R.kpMax()) fail('大主堡已經蓋到最高了');
    let v = 0; for (const k of RES) { const n = Math.max(0, Math.floor(+(a.r || {})[k] || 0)); if (n > p.res[k]) fail(k + '不夠'); r[k] = n; v += n; } if (v < K.min) fail(`一次至少捐 ${K.min.toLocaleString('en-US')}`);
    const day = R.day(ctx.now), mr = R.kpMerit(p, ctx.now, v); for (const k of RES) p.res[k] -= r[k];
    if (!p.dn || p.dn.d !== day) p.dn = { d: day, c: {} }; p.dn.m = (p.dn.m || 0) + mr; if (mr) R.addMerit(p, mr); p.kv = (p.kv || 0) + v; R.tally(p, 'keep'); R.dqAdd(p, ctx.now, 'donate');
    P.xp += v; P.t = Object.assign({}, P.t, { [p.uid]: [p.alias, p.kv] }); const l = Object.keys(P.t); if (l.length > K.top) { l.sort((x, y) => P.t[y][1] - P.t[x][1]).slice(K.top).forEach(u => delete P.t[u]); }
    P.log = [{ a: p.alias, v, t: ctx.now }].concat(P.log || []).slice(0, K.log); const ups = grow(ctx, f, P, p.alias); return { v, mr, ups, lv: P.lv, xp: P.xp, need: R.kpNeed(P) };
  };
  /** 領賀禮：把還沒領的等級一次領完 */
  O.keepGift = ctx => { const p = needP(ctx), n = R.kpDue(p), got = { tokens: 0, coin: 0 }; if (!n) fail('賀禮都領過了'); const from = p.kg || 0; for (let l = from + 1; l <= from + n; l++) { const g = R.kpGift(l); got.tokens += g.tokens; got.coin += g.coin; } p.kg = from + n; R.giveReward(p, got); return { got, from: from + 1, to: from + n }; };
  /** 貢獻榜：[[帳號, 化名, 多少], …] */
  R.kpRank = P => Object.keys(P.t || {}).map(u => [u, P.t[u][0], P.t[u][1]]).sort((a, b) => b[2] - a[2]);
  /** 諸侯每個鐘頭也會捐一點；順便更新人數。info 從 R.npInfo 來 */
  R.kpTick = (ctx, info) => {
    const h = Math.floor(ctx.now / HOUR), d = ctx.kd; let ch = false;
    for (const f in info) { const I = info[f], P = d[f] = R.kpOf(d, f), n = Math.round((I.n - I.ai + I.ai * .25) * 4) / 4; if (P.n !== n) { P.n = n; ch = true; } if (P.ah == null) { P.ah = h; ch = true; } const k = Math.min(24, h - P.ah); if (k <= 0) continue; P.ah = h; ch = true; if (P.lv >= Math.min(20, R.kpMax()) || !I.ai) continue; P.xp += Math.round(800 * Math.pow(I.pal || 3, 1.5) * I.ai * k); grow(ctx, f, P, '眾諸侯'); }
    return ch;
  };
});
