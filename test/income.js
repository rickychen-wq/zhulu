/* 一季能拿多少東西：四種玩法的人，每天做多少事、拿多少招募令、銅幣、圖紙，最後會有幾位五星。
 * node test/income.js [天數] */
const R = require('../js/rules.js'), D = +process.argv[2] || R.SEASON_DAYS, now = Date.parse('2027-01-01T12:00:00+08:00');
/* on 幾成的日子會上線、dq 每天做完幾個每日任務、wild 打幾塊野地、tr 一天推幾關試煉（到幾關為止）、shop 有錢就買幾張令、ar 演武場名次、bz 討伐拿到第幾階、mr 一天戰功 */
const P = {
  很勤: { on: 1, dq: 11, wild: 12, lv: 6, tr: 1.6, top: 40, st: 2.6, shop: 2, ar: 3, bz: 4, mr: 260, asura: 16, col: 1 },
  認真: { on: .95, dq: 8, wild: 7, lv: 5, tr: 1.1, top: 36, st: 2.2, shop: 2, ar: 9, bz: 3, mr: 140, asura: 9, col: .9 },
  普通: { on: .85, dq: 6, wild: 4, lv: 4, tr: .8, top: 27, st: 1.7, shop: 1, ar: 18, bz: 2, mr: 60, asura: 4, col: .7 },
  偶爾: { on: .5, dq: 3, wild: 2, lv: 3, tr: .5, top: 14, st: 1.4, shop: 1, ar: 30, bz: 1, mr: 15, asura: 0, col: .45 }
};
for (const [n, c] of Object.entries(P)) {
  const got = {}, add = (r, k = 1) => { for (const x of ['tokens', 'coin', 'tp', 'bp', 'xt', 'mr']) if (r && r[x]) got[x] = (got[x] || 0) + r[x] * k; }, src = {}, tk = (k, v) => { src[k] = (src[k] || 0) + v; got.tokens = (got.tokens || 0) + v; };
  tk('教學', 20); got.coin = 1000; let stage = 0; const L = R.DQ.filter(q => q.id !== 'd_all');
  for (let d = 0; d < D; d++) {
    if ((d * .618) % 1 > c.on) continue; tk('補給', R.DAILY.tokens); got.coin += R.DAILY.coin; const done = L.slice().sort((a, b) => R.hash(d * 31 + a.id.length, 5) - .5).slice(0, c.dq); done.forEach(q => add(q.r)); if (c.dq >= 6) { const a = R.DQ.find(q => q.id === 'd_all').r; tk('每日全清', a.tokens); add(Object.assign({}, a, { tokens: 0 })); }
    for (let i = 0; i < c.wild; i++) { const o = R.loot({ lv: c.lv, res: '糧', terr: '平原' }, Math.random, false); got.coin += o.coin; got.tp = (got.tp || 0) + o.tp; got.xt = (got.xt || 0) + (o.xt || 0); }
    const to = Math.min(c.top, stage + c.tr); for (let s = Math.floor(stage) + 1; s <= Math.floor(to); s++) for (let i = 1; i <= Math.round(c.st); i++) { const r = R.trialReward(R.TRIALS[s - 1], i); tk('試煉', r.tokens || 0); add(Object.assign({}, r, { tokens: 0 })); } stage = to;
    if (stage >= R.AR.open) { const r = R.arReward(c.ar); tk('演武場', r.tokens || 0); add(Object.assign({}, r, { tokens: 0 })); } if (stage >= R.BZ.open) R.BZ_TIER.slice(0, c.bz).forEach(([, r]) => { tk('討伐', r.tokens || 0); add(Object.assign({}, r, { tokens: 0 })); });
    if (stage >= R.AS.open) for (let f = 1; f <= c.asura; f++) if (d % 7 === 0) { const r = R.asReward(f); tk('修羅場', r.tokens || 0); add(Object.assign({}, r, { tokens: 0 })); }
    got.mr = (got.mr || 0) + c.mr; const tb = R.SHOP.find(x => x.id === 'token'); for (let i = 0; i < c.shop && got.coin > tb.price * 1.5; i++) { got.coin -= tb.price; tk('商店', 1); } const mt = R.MSHOP.find(x => x.id === 'tok'); if (got.mr > mt.price * 2) { got.mr -= mt.price; tk('戰功商店', 1); }
  }
  tk('目標', R.QUESTS.reduce((a, q) => a + (q.r.tokens || 0), 0) * c.col); tk('大主堡', Array.from({ length: 11 }, (_, i) => R.kpGift(i + 1).tokens).reduce((a, b) => a + b, 0));
  // 真的抽一遍
  let f5 = 0, kinds = 0, u5 = 0, f4 = 0; const N = 60, before = got.tokens; for (let s = 0; s < N; s++) {
    const ctx = { now, speed: 20, season: {}, uid: 'u', p: null, map: { t: {} }, live: { m: {} }, meta: {}, others: {}, rnd: R.rng(s * 77 + 5), reports: [], notes: [] }; R.ops.register(ctx, { alias: '測試', fac: 'wei' }); const p = ctx.p; p.tokens = Math.floor(before); let bq = 0; while (p.tokens >= 10) { R.ops.recruit(ctx, { n: 10 }); for (const q of R.BQ) if (!q['_' + s] && q.cur(p) >= q.need) { q['_' + s] = 1; p.tokens += q.r.tokens; bq += q.r.tokens; } }
    const l5 = Object.keys(p.gens).filter(id => R.GEN[id].s === 5); kinds += Object.keys(p.gens).length; f5 += l5.length; u5 += l5.reduce((a, id) => a + p.gens[id].n, 0); f4 += Object.keys(p.gens).filter(id => R.GEN[id].s === 4).length; src.羈絆 = (src.羈絆 || 0) + bq / N;
  }
  console.log(`${n}：招募令 ${Math.round(got.tokens + src.羈絆)}（一天 ${(got.tokens / D).toFixed(1)}）｜五星 ${(f5 / N).toFixed(1)} 種、共 ${(u5 / N).toFixed(1)} 張，四星 ${(f4 / N).toFixed(1)} 種，總共 ${(kinds / N).toFixed(0)}/${Object.keys(R.GEN).length} 位｜剩銅幣 ${Math.round(got.coin)}、戰法點 ${Math.round(got.tp)}、圖紙 ${Math.round(got.bp || 0)}、玄鐵 ${Math.round(got.xt || 0)}、戰功 ${Math.round(got.mr)}`);
  console.log('   ' + Object.entries(src).map(([k, v]) => `${k} ${Math.round(v)}`).join('、'));
}
