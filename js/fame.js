/* 《逐鹿》名號：做到某件事就能領一個稱號，可以掛在名字旁邊給大家看。
 * 玩家資料：p.ct 累計次數（R.tally）、p.fa 領過的名號 { 代號: 時間 }、p.nm 現在掛的那一個。跨賽季都保留。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, ct = k => p => (p.ct || {})[k] || 0, stars = p => Object.values((p.trial || {}).s || {}).reduce((a, b) => a + b, 0), num = o => Object.keys(o || {}).length;
  R.FAME_G = [['war', '戰場'], ['wit', '謀略'], ['duel', '爭鋒'], ['own', '收藏']];
  /* 代號: [分類, 名稱, 條件, 稀有度 1～5, 需要多少, 現在多少, 還沒有專屬圖時借用的戰法圖] */
  const F = {
    first: ['war', '初陣', '打贏第一場', 1, 1, p => p.wins || 0, 'tuji'],
    w100: ['war', '百戰不殆', '打贏 100 場', 2, 100, p => p.wins || 0, 'sizhan'],
    w500: ['war', '萬人敵', '打贏 500 場', 4, 500, p => p.wins || 0, 'g_zhangfei'],
    def20: ['war', '不動如山', '守住別人的進攻 20 次', 3, 20, ct('def'), 'tiebi'],
    raid20: ['war', '其疾如風', '劫掠成功 20 次', 3, 20, ct('raid'), 'qixi'],
    city5: ['war', '破城者', '參與攻破 5 座城', 3, 5, ct('city'), 'chongzhen'],
    few10: ['war', '以少勝多', '兵力少三成還打贏，10 次', 3, 10, ct('few'), 'danshi'],
    clean: ['war', '兵不血刃', '打贏 Lv4 以上，折損不到 2%', 2, 1, ct('clean'), 'baibu'],
    lose50: ['war', '屢敗屢戰', '出征輸掉 50 場', 2, 50, ct('lose'), 'yinren'],
    plot20: ['wit', '老謀深算', '計謀得逞 20 次', 3, 20, ct('plotw'), 'fanjian'],
    seen10: ['wit', '明察秋毫', '識破別人的計謀 10 次', 3, 10, ct('seen'), 'xushi'],
    amb10: ['wit', '十面埋伏', '埋伏成功 10 次', 3, 10, ct('amb'), 'jieying'],
    pact3: ['wit', '縱橫家', '派使者或答應結盟，共 3 次', 3, 3, ct('pact'), 'jiedongfeng'],
    brk1: ['wit', '反覆無常', '背棄盟約 1 次', 2, 1, ct('brk'), 'chencang'],
    day10: ['wit', '算無遺策', '每日戰局前三名，10 次', 4, 10, ct('day3'), 'yiji'],
    story: ['wit', '執棋之人', '走完主線八局', 4, 1, p => R.storyOf && R.storyOf(p).end ? 1 : 0, 'q_read'],
    meet50: ['wit', '見多識廣', '處理 50 件奇遇', 2, 50, p => (p.meet || {}).tot || 0, 'guamu'],
    bad10: ['wit', '諸事不順', '奇遇擲出大凶 10 次', 2, 10, ct('bad'), 'dujian'],
    top1: ['duel', '天下第一', '演武場打到第 1 名', 5, 1, p => (p.ar || {}).best === 1 ? 1 : 0, 'g_lubu'],
    top10: ['duel', '登堂入室', '演武場打進前 10 名', 2, 1, p => { const b = (p.ar || {}).best; return b && b <= 10 ? 1 : 0; }, 'guwu'],
    as50: ['duel', '修羅', '修羅場打到第 50 層', 4, 50, ct('as'), 'huchi'],
    star120: ['duel', '滿天星斗', '百戰試煉拿滿 120 顆星', 5, 120, stars, 'bamen'],
    dragon: ['duel', '屠龍者', '討伐燭龍成功', 4, 1, p => ((p.bz || {}).tr || {}).zhulong ? 1 : 0, 'longdan'],
    boss7: ['duel', '七擒七縱', '七個討伐頭目都打倒過', 5, 7, p => num((p.bz || {}).tr), 'weifeng'],
    kill1: ['duel', '最後一擊', '討伐打出最後一擊', 3, 1, ct('kill'), 'yiqidangqian'],
    bz1: ['duel', '一騎當千', '討伐傷害全服第 1 名', 4, 1, ct('bz1'), 'paoxiao'],
    t1: ['duel', '一人之下', '當上大將軍', 4, 1, ct('t1'), 'zhiheng'],
    gold2: ['own', '天選之人', '一次十連抽到兩位五星', 4, 1, ct('gold2'), 'yiboyuntian'],
    dry45: ['own', '時運不濟', '連續 45 抽沒有五星', 3, 45, ct('dry'), 'luolei'],
    gen25: ['own', '伯樂', '收集 25 位武將', 2, 25, p => num(p.gens), 'wangmei'],
    gen50: ['own', '群英會', '收集 50 位武將', 5, 50, p => num(p.gens), 'lianzhu'],
    up5: ['own', '登峰造極', '一位武將突破到頂', 4, R.UP_MAX, p => Math.max(0, ...Object.values(p.gens || {}).map(g => g.up || 0)), 'ganglie'],
    god1: ['own', '神兵在手', '擁有一件神器', 4, 1, p => Object.values(p.gear || {}).some(x => (R.GEAR[x.b] || {}).q === 6) ? 1 : 0, 'g_guanyu'],
    rich: ['own', '富可敵國', '身上有 50,000 銅幣', 3, 50000, p => p.coin || 0, 'g_yuanshao'],
    land60: ['own', '一方之霸', '同時佔有 60 格土地', 3, 60, p => (p.land || []).length, 'laodang'],
    log14: ['own', '風雨無阻', '連續 14 天領每日補給', 3, 14, ct('log'), 'gushou']
  };
  R.FAME = {}; for (const id in F) { const x = F[id]; R.FAME[id] = { id, g: x[0], n: x[1], d: x[2], q: x[3], need: x[4], cur: x[5], tac: x[6] }; }
  R.FAME_IDS = Object.keys(F);
  R.FAME_RW = [null, { tokens: 1 }, { tokens: 2 }, { tokens: 3, xt: 5 }, { tokens: 5, xt: 10 }, { tokens: 10, xt: 20, coin: 2000 }];
  /** 每個名號的進度：領過了 done、可以領 ready */
  R.fameState = p => R.FAME_IDS.map(id => { const x = R.FAME[id], done = !!(p.fa || {})[id], cur = done ? x.need : Math.min(x.need, x.cur(p)); return { x, cur, done, ready: !done && cur >= x.need }; });
  /** 掛著的名號（沒有就空字串） */
  R.fameOf = p => p.nm && R.FAME[p.nm] && (p.fa || {})[p.nm] ? p.nm : '';
  O.fame = (ctx, a) => {
    const p = ctx.p, x = R.FAME[a.id]; if (!p) fail('還沒建立角色'); if (!x) fail('沒有這個名號'); p.fa = p.fa || {}; if (p.fa[a.id]) fail('這個名號已經領過了'); if (x.cur(p) < x.need) fail('還沒達成條件');
    p.fa[a.id] = ctx.now; const r = R.FAME_RW[x.q]; R.giveReward(p, r); if (!R.fameOf(p)) p.nm = a.id; return { id: a.id, r, on: p.nm === a.id };
  };
  O.fameSet = (ctx, a) => { const p = ctx.p; if (!p) fail('還沒建立角色'); if (a.id && !(p.fa || {})[a.id]) fail('還沒有這個名號'); p.nm = a.id || null; return { id: p.nm }; };
});
