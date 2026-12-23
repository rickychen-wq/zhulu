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
  R.FAME_RW = [null, { tokens: 1 }, { tokens: 1, coin: 300 }, { tokens: 2, xt: 5 }, { tokens: 3, xt: 10 }, { tokens: 6, xt: 20, coin: 2000 }];
  /** 每個名號的進度：領過了 done、可以領 ready */
  R.fameState = p => R.FAME_IDS.map(id => { const x = R.FAME[id], done = !!(p.fa || {})[id], cur = done ? x.need : Math.min(x.need, x.cur(p)); return { x, cur, done, ready: !done && cur >= x.need }; });
  /** 掛著的名號（沒有就空字串） */
  R.fameOf = p => p.nm && R.FAME[p.nm] && (p.fa || {})[p.nm] ? p.nm : '';
  O.fame = (ctx, a) => {
    const p = ctx.p, x = R.FAME[a.id]; if (!p) fail('還沒建立角色'); if (!x) fail('沒有這個名號'); p.fa = p.fa || {}; if (p.fa[a.id]) fail('這個名號已經領過了'); if (x.cur(p) < x.need) fail('還沒達成條件');
    p.fa[a.id] = ctx.now; const r = R.FAME_RW[x.q]; R.giveReward(p, r); if (!R.fameOf(p)) p.nm = a.id; return { id: a.id, r, on: p.nm === a.id };
  };
  /** 一鍵領取：達成條件的全部一起領 */
  O.fameAll = ctx => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const l = R.fameState(p).filter(x => x.ready).map(x => x.x), r = {}; if (!l.length) fail('現在沒有可以領的名號'); p.fa = p.fa || {};
    for (const x of l) { p.fa[x.id] = ctx.now; const w = R.FAME_RW[x.q]; for (const k in w) r[k] = (r[k] || 0) + w[k]; } R.giveReward(p, r); if (!R.fameOf(p)) p.nm = l.slice().sort((a, b) => b.q - a.q)[0].id; return { ids: l.map(x => x.id), r };
  };
  /* ================= 本季紀錄與季末大獎 =================
   * p.ss 是這一季的數字，結算後歸零：w/l 出征勝敗、dw/dl 守住與失守、kt 殲敵、lt 折兵、sl 搶到的資源、ml 同時最多幾格地、
   * mx 單場最高傷害 { v, g 武將, n 對手 }、mg 每位武將 { 代號: [總傷害, 場數] }、nm 交手過的主公 { 帳號: [次數, 名字, 國家] }、
   * fw 最懸殊的勝仗 { r 我方兵力是對方的百分之幾, n }、c 這一季做過幾次（代號跟 p.ct 一樣） */
  const ssOf = p => p.ss && p.ss.mg ? p.ss : (p.ss = { w: 0, l: 0, dw: 0, dl: 0, kt: 0, lt: 0, sl: 0, ml: 0, mg: {}, nm: {}, c: {} });
  R.ssTally = (p, k) => { if (p.ai) return; const c = ssOf(p).c; c[k] = (c[k] || 0) + 1; };
  /** 打完一場：i 我是第幾邊（0 攻、1 守）；o { win, n 對手名字, foe 對方玩家, sl 搶到多少 } */
  R.ssBattle = (p, b, i, o) => {
    if (!p || p.ai) return; const s = ssOf(p), me = i ? b.d : b.a, en = i ? b.a : b.d, st = (b.stat || [])[i] || [], sum = (l, k) => l.reduce((x, u) => x + (u[k] || 0), 0), A = sum(me, 'start'), B = sum(en, 'start');
    if (!b.draw) s[i ? (o.win ? 'dw' : 'dl') : (o.win ? 'w' : 'l')]++;
    s.kt += Math.max(0, Math.round(B - sum(en, 'end'))); s.lt += Math.max(0, Math.round(A - sum(me, 'end')));
    me.forEach((u, j) => { if (!R.GEN[u.id]) return; const d = Math.round((st[j] || {}).d || 0), g = s.mg[u.id] = s.mg[u.id] || [0, 0]; g[0] += d; g[1]++; if (d > ((s.mx || {}).v || 0)) s.mx = { v: d, g: u.id, n: o.n || '' }; });
    if (o.win && A < B * .9) { const r = Math.max(1, Math.round(A / B * 100)); if (!s.fw || r < s.fw.r) s.fw = { r, n: o.n || '' }; }
    if (o.foe && !o.foe.ai) { const q = s.nm[o.foe.uid] || [0]; s.nm[o.foe.uid] = [q[0] + 1, o.foe.alias, o.foe.fac]; const l = Object.keys(s.nm); if (l.length > 10) delete s.nm[l.sort((x, y) => s.nm[x][0] - s.nm[y][0])[0]]; }
    s.sl += Math.round(o.sl || 0); s.ml = Math.max(s.ml, (p.land || []).length);
  };
  /** 榜單和大獎要用的幾個數字（是 0 的不放） */
  R.ssRow = p => { const s = p.ss; if (!s || !s.mg) return null; const o = { w: s.w, l: s.l, dw: s.dw, kt: s.kt, sl: s.sl, ct: (s.c || {}).city || 0, f: s.fw ? s.fw.r : 0 }; for (const k in o) if (!o[k]) delete o[k]; if (s.mx) { o.x = s.mx.v; o.xg = s.mx.g; } return Object.keys(o).length ? o : null; };
  const nf = n => Math.round(n).toLocaleString('en-US');
  /* 全服大獎：v 怎麼比、t 怎麼寫 */
  R.AWARD = [
    { k: 'w', n: '常勝將軍', d: '出征打贏最多場', v: z => z.w || 0, t: v => `${v} 場勝仗` },
    { k: 'x', n: '力拔山河', d: '一場仗打出最高傷害', v: z => z.x || 0, t: (v, g) => `${R.GEN[g] ? R.GEN[g].n + ' ' : ''}${nf(v)}` },
    { k: 'kt', n: '萬人斬', d: '殲滅最多敵軍', v: z => z.kt || 0, t: v => `${nf(v)} 人` },
    { k: 'ct', n: '攻城拔寨', d: '參與攻破最多城池', v: z => z.ct || 0, t: v => `${v} 座城` },
    { k: 'dw', n: '固若金湯', d: '守住最多次進攻', v: z => z.dw || 0, t: v => `守住 ${v} 次` },
    { k: 'sl', n: '滿載而歸', d: '搶到最多資源', v: z => z.sl || 0, t: v => nf(v) },
    { k: 'f', n: '以弱勝強', d: '用最少的兵打贏', v: z => z.f ? 100 - z.f : 0, t: v => `${100 - v}% 兵力打贏` },
    { k: 'l', n: '屢敗屢戰', d: '輸最多場還繼續打', v: z => z.l || 0, t: v => `輸了 ${v} 場` }
  ];
  R.AWARDS = Object.fromEntries(R.AWARD.map(x => [x.k, x]));
  R.AWARD_RW = { tokens: 10 };
  /** 從榜單挑出每個獎的得主：rows 是 [{ u, a, f, g, s, z }] */
  R.awardsOf = rows => R.AWARD.map(w => { const b = rows.filter(r => r.z && w.v(r.z) > 0).sort((x, y) => w.v(y.z) - w.v(x.z) || y.s - x.s || (x.u < y.u ? -1 : 1))[0]; return b ? Object.assign({ k: w.k, u: b.u, a: b.a, f: b.f, g: b.g, v: w.v(b.z) }, w.k === 'x' ? { x: b.z.xg } : null) : null; }).filter(Boolean);
  /** 個人回顧要用的摘要 */
  R.ssNote = p => {
    const s = p.ss; if (!s || !s.mg) return null; const o = { w: s.w, l: s.l, dw: s.dw, dl: s.dl, kt: s.kt, lt: s.lt, sl: s.sl, ml: Math.max(s.ml, (p.land || []).length), c: {} };
    const g = Object.keys(s.mg).sort((a, b) => s.mg[b][0] - s.mg[a][0])[0], u = Object.keys(s.nm).sort((a, b) => s.nm[b][0] - s.nm[a][0])[0];
    if (g) o.mg = { g, v: s.mg[g][0], n: s.mg[g][1], up: ((p.gens || {})[g] || {}).up || 0 }; if (u) o.nm = { n: s.nm[u][0], a: s.nm[u][1], f: s.nm[u][2] }; if (s.mx) o.mx = s.mx; if (s.fw) o.fw = s.fw;
    for (const k of ['city', 'raid', 'plotw', 'seen', 'amb', 'duel', 'kill', 'bz1', 'day3', 'few', 'clean']) if ((s.c || {})[k]) o.c[k] = s.c[k]; return o;
  };
  O.fameSet = (ctx, a) => { const p = ctx.p; if (!p) fail('還沒建立角色'); if (a.id && !(p.fa || {})[a.id]) fail('還沒有這個名號'); p.nm = a.id || null; return { id: p.nm }; };
});
