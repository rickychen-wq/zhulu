/* 《逐鹿》社交：貼圖、國家頻道和天下頻道、打完仗傳貼圖給對方、頭像框。
 * 玩家資料：p.fr 拿過的頭像框 { 代號: 時間 }、p.avf 現在用的那一個、p.pk 今天傳了幾張戰後貼圖 { d, n }。跨賽季都保留。
 * 天下頻道是 world/talk，打開那一頁才會訂閱；國家頻道是 chat/{國家}。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色'), num = o => Object.keys(o || {}).length, HOUR = 3600e3;

  /* ================= 貼圖 =================
   * [名稱, 大家都能用]；其他的要有那位武將才能傳 */
  const S = {
    zhangfei: ['笑死', 1], liubei: ['嗚嗚嗚', 1], guanyu: ['准了', 1], zhaoyun: ['讚', 1], caocao: ['呵', 1], sunquan: ['發財了', 1],
    lubu: ['開打'], zhugeliang: ['早就料到'], diaochan: ['比心'], simayi: ['裝病中'], zhouyu: ['氣死我了'], sunce: ['衝啊'], sunshangxiang: ['瞄準你了'], guojia: ['乾杯'],
    machao: ['先走一步'], weiyan: ['驚呆'], xuchu: ['睡著了'], dianwei: ['此路不通'], ganning: ['噓'], luxun: ['不是我燒的'], dongzhuo: ['先吃飽'], huangyueying: ['有主意了'], zhangjiao: ['天打雷劈'], huatuo: ['該吃藥了']
  };
  R.STK = {}; for (const id in S) R.STK[id] = { id, n: S[id][0], free: !!S[id][1] };
  R.STK_IDS = Object.keys(S);
  R.stkOk = (p, id) => !!(R.STK[id] && (R.STK[id].free || (p.gens || {})[id]));
  const stk = (p, id) => { if (!R.STK[id]) fail('沒有這張貼圖'); if (!R.stkOk(p, id)) fail(`招募到${R.GEN[id].n}就能用這張貼圖`); return id; };

  /* ================= 頭像框 =================
   * 代號: [名稱, 怎麼拿, 需要多少, 現在多少]。達成條件就能用，用過一次就永遠是你的（之後條件沒了也不會收回） */
  const ct = k => p => (p.ct || {})[k] || 0, md = l => p => (p.md || []).some(x => l.includes(x.k)) ? 1 : 0, best = p => { const b = (p.ar || {}).best; return b && b <= 10 ? 1 : 0; };
  const F = {
    peach: ['桃園結義', '湊齊劉備、關羽、張飛', 3, p => ['liubei', 'guanyu', 'zhangfei'].filter(x => (p.gens || {})[x]).length],
    scholar: ['羽扇綸巾', '計謀得逞 10 次', 10, ct('plotw')],
    bastion: ['銅牆鐵壁', '守住別人的進攻 10 次', 10, ct('def')],
    treasure: ['聚寶盆', '身上有 30,000 銅幣', 30000, p => p.coin || 0],
    ink: ['潑墨山河', '讓 3 位武將覺醒', 3, p => Object.keys(p.gens || {}).filter(id => R.GEN[id] && (p.gens[id].up || 0) >= R.awakeAt(id)).length],
    tiger: ['寒鐵白虎', '百戰試煉拿到 90 顆星', 90, p => Object.values((p.trial || {}).s || {}).reduce((a, b) => a + b, 0)],
    thunder: ['五雷轟頂', '演武場打進前 10 名', 1, best],
    demon: ['修羅降世', '修羅場打到第 30 層', 30, ct('as')],
    phoenix: ['浴火鳳凰', '季末拿到前三名', 1, md(['r1', 'r2', 'r3'])],
    dragon: ['真龍天子', '季末拿到第一名', 1, md(['r1'])],
    seal: ['受命於天', '你的國家拿下一季', 1, md(['win'])],
    newyear: ['歲歲平安', '年獸活動限定', 1, p => (p.fr || {}).newyear ? 1 : 0]
  };
  R.FRAMES = {}; for (const id in F) R.FRAMES[id] = { id, n: F[id][0], d: F[id][1], need: F[id][2], cur: F[id][3] };
  R.FRAME_IDS = Object.keys(F);
  /** 每個框的進度：own 拿過了、ready 條件達成可以用 */
  R.frameState = p => R.FRAME_IDS.filter(id => id !== 'newyear' || (p.fr || {}).newyear || (R.evList && R.evList().length)).map(id => { const x = R.FRAMES[id], own = !!(p.fr || {})[id], cur = own ? x.need : Math.min(x.need, x.cur(p)); return { x, cur, own, ready: own || cur >= x.need }; });
  R.frameOf = p => p.avf && R.FRAMES[p.avf] && (p.fr || {})[p.avf] ? p.avf : '';
  O.frame = (ctx, a) => {
    const p = needP(ctx), id = a.id; if (!id) { p.avf = null; return { id: '' }; }
    const x = R.FRAMES[id]; if (!x) fail('沒有這個頭像框'); p.fr = p.fr || {}; let first = false;
    if (!p.fr[id]) { if (x.cur(p) < x.need) fail('還沒達成條件'); p.fr[id] = ctx.now; first = true; }
    p.avf = id; return { id, first };
  };

  /* ================= 名片：聊天和排行榜要顯示的那幾樣 ================= */
  /** 頭像用哪位武將（覺醒的加 :x） */
  R.avatarOf = p => { const id = p.avatar || ((p.squads || [])[0] || { g: [] }).g[0] || Object.keys(p.gens || {})[0] || 'guanyu', g = (p.gens || {})[id]; return id + (g && g.sk ? ':n' : g && R.GEN[id] ? ['', ':x'][R.awOf(id, g.up)] || (R.isSix(g) ? ':6' : '') : ''); };
  R.cardOf = (p, meta) => { const o = { u: p.uid, a: p.alias, g: R.avatarOf(p) }, r = R.titleOf ? R.titleOf(meta, p.uid) : 0, n = R.fameOf ? R.fameOf(p) : '', v = R.frameOf(p); if (r) o.r = r; if (n) o.n = n; if (v) o.v = v; return o; };

  /* ================= 頻道 ================= */
  R.SAY = { nat: 3000, world: 8000, keep: 60 };
  /** 說話：w＝1 是天下頻道（三國都看得到），s 是貼圖。ctx.chat 是對應的那份頻道 */
  O.say = (ctx, a) => {
    const p = needP(ctx), w = a.w ? 1 : 0, x = a.s ? '' : String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (a.s) stk(p, a.s); else if (!x) fail('請輸入內容');
    const k = w ? 'lastTalk' : 'lastSay', gap = w ? R.SAY.world : R.SAY.nat, wait = p[k] ? gap - (ctx.now - p[k]) : 0;
    if (wait > 0) fail(w ? `天下頻道要隔 ${Math.ceil(gap / 1000)} 秒，再等 ${Math.ceil(wait / 1000)} 秒` : '發言太快了，等一下再說');
    p[k] = ctx.now;
    const c = ctx.chat; c.m = (c.m || []).concat([Object.assign(R.cardOf(p, ctx.meta), { t: ctx.now }, a.s ? { s: a.s } : { x }, w ? { f: p.fac } : null)]).slice(-R.SAY.keep);
    return {};
  };

  /* ================= 打完仗傳一張貼圖給對方 =================
   * 每份戰報只能傳一次；對方收到之後也可以回一張。諸侯會照心情回你 */
  R.POKE = { day: 30, ttl: 48 * HOUR };
  const DEF = { defend: 1, raided: 1, lost: 1, plotted: 1, poke: 1 };
  /** 這份戰報的對手是誰（查不出來就 null） */
  R.repFoe = r => { const o = r && (DEF[r.kind] ? r.by : r.foe); return o && o.u ? o : null; };
  /** 這份戰報我方贏了沒 */
  R.repWin = r => r.kind === 'poke' ? !r.w : DEF[r.kind] ? !!r.dwin : !!r.win;
  R.canPoke = (r, now) => !!(r && !r.pk && !r.re && R.repFoe(r) && now - r.t < R.POKE.ttl);
  O.poke = (ctx, a) => {
    const p = needP(ctx), r = ctx.rep; if (!r) fail('找不到這份戰報'); stk(p, a.s); const foe = R.repFoe(r);
    if (!foe || foe.u === p.uid) fail('這份戰報沒有對手可以傳'); if (r.pk) fail('這場已經傳過了'); if (!R.canPoke(r, ctx.now)) fail('太久以前的仗，不能傳了');
    const d = R.day(ctx.now); p.pk = p.pk && p.pk.d === d ? p.pk : { d, n: 0 }; if (p.pk.n >= R.POKE.day) fail(`今天已經傳了 ${R.POKE.day} 張，明天再來`); p.pk.n++;
    const me = R.cardOf(p, ctx.meta), base = { t: ctx.now, kind: 'poke', name: r.name || '', tile: r.tile || null }, win = R.repWin(r);
    if (R.isAI && R.isAI(foe.u)) { const l = win ? ['zhouyu', 'liubei', 'weiyan', 'luxun', 'simayi'] : ['zhangfei', 'caocao', 'lubu', 'guojia', 'dongzhuo']; ctx.reports.push({ uid: p.uid, r: Object.assign({}, base, { t: ctx.now + 1, s: l[Math.floor(ctx.rnd() * l.length)], w: win ? 0 : 1, re: 1, by: { u: foe.u, a: foe.a, f: foe.f } }) }); }
    else { ctx.reports.push({ uid: foe.u, r: Object.assign({}, base, { s: a.s, w: win ? 1 : 0, re: r.kind === 'poke' ? 1 : 0, by: Object.assign({ f: p.fac }, me) }) }); (ctx.notes = ctx.notes || []).push({ k: 'poke', uid: foe.u, a: p.alias, n: R.STK[a.s].n }); }
    ctx.repSet = { pk: a.s }; return { s: a.s };
  };
});
