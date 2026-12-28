/* 《逐鹿》搞事：管理員在後台按一下就開的活動。盲盒拍賣、天降寶箱、限時雙倍資源。
 * world/meta.fun＝{ ch 寶箱 { id, t 落地, e 消失, n 幾個, w:[{ u, a, f, r, t }] 誰搶到什麼 }, dbl 雙倍時段 [{ s, e }…]（不刪，離線的人回來才算得到） }
 * 盲盒是拍賣會加開的一場（L.bx＝1）；裡面是什麼，落槌那一刻伺服器才抽，誰都不可能先知道 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, MIN = 60e3, fail = m => { throw new R.Err(m); };
  const F = R.FUN = { lead: 15e3, dbl: 20 * MIN, chN: 5, chT: 10 * MIN, bxT: 10 * MIN, bxP: 100, keep: 100 * 864e5 };      // lead：按下去到開始隔 15 秒，每台伺服器記著的設定都來得及更新，大家也同時起跑
  /** 照權重抽一個 */
  const roll = (l, rnd) => { let x = rnd() * l.reduce((a, y) => a + y[0], 0); for (const y of l) if ((x -= y[0]) < 0) return y; return l[l.length - 1]; };

  /* ================= 限時雙倍資源 =================
   * settle 照時段切開來算：只有落在時段裡的那幾分鐘加倍，不管那時候有沒有上線、什麼時候回來，都只算一次 */
  let dbl = [];
  R.dblSet = meta => { if (meta && (meta.fun || meta.season)) dbl = (meta.fun || {}).dbl || []; };
  R.dblAt = now => dbl.find(w => now >= w.s && now < w.e) || null;
  /** 接下來會遇到的時段頭尾 */
  R.dblEdges = (t, now) => { const l = []; for (const w of dbl) for (const x of [w.s, w.e]) if (x > t && x < now) l.push(x); return l; };
  const ev = R.evSet; R.evSet = meta => { ev(meta); R.dblSet(meta); };

  /* ================= 天降寶箱 ================= */
  const CHEST = [[24, { tokens: 3 }], [22, { coin: 800 }], [18, { bag: { bookL: 2 } }], [18, { xt: 20, bp: 2 }], [18, { tp: 90 }]];
  /** 現在的寶箱：st＝soon 還在掉、on 可以搶、over 沒了 */
  R.chestOf = (meta, now, uid) => { const c = ((meta || {}).fun || {}).ch; if (!c) return null; const w = c.w || []; return { c, w, left: Math.max(0, c.n - w.length), mine: w.find(x => x.u === uid) || null, st: now >= c.e || w.length >= c.n ? 'over' : now < c.t ? 'soon' : 'on' }; };
  O.chest = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const x = R.chestOf(ctx.meta, ctx.now, p.uid); if (!x || x.c.id !== a.id || ctx.now >= x.c.e) fail('寶箱已經消失了');
    if (x.mine) fail('你已經搶到一個了'); if (!x.left) fail('慢了一步，全部被搶走了'); if (ctx.now < x.c.t) fail('寶箱還沒落地');
    const r = JSON.parse(JSON.stringify(roll(CHEST, ctx.rnd)[1])); x.c.w = x.w.concat([{ u: p.uid, a: p.alias, f: p.fac, r, t: ctx.now }]); R.giveReward(p, r); return { r, no: x.c.w.length, left: x.c.n - x.c.w.length };
  };

  /* ================= 盲盒拍賣 ================= */
  const BOX = [[8, 'god'], [15, 'leg'], [17, 'tok'], [15, 'coin'], [15, 'book'], [30, 'grass']];
  R.boxLot = now => ({ k: 'box', n: '神秘盲盒', q: 5, r: {}, v: 1500, p: F.bxP, i: 'chest', s: now, z: now + F.bxT, e: now + F.bxT, sp: 1, bx: 1, an: 1 });
  /** 打開盲盒：直接放進他的背包，回傳 { n 名字, q 品質, i 圖, g 是不是兵器, d 一句話 } */
  R.boxOpen = (p, rnd) => {
    let k = roll(BOX, rnd)[1]; const pick = a => a[Math.floor(rnd() * a.length)], have = new Set(Object.values(p.gear || {}).map(x => x.b));
    if (k === 'god') { const l = R.GEAR_IDS.filter(b => R.GEAR[b].own && !have.has(b)), m = l.filter(b => p.gens[R.GEAR[b].own]); if (l.length) { const b = pick(m.length ? m : l); R.addGear(p, b, true); return { n: R.GEAR[b].n, q: 6, i: b, g: 1, d: '神器！賺翻了' }; } k = 'leg'; }
    if (k === 'leg') { const b = pick(R.GEAR_IDS.filter(x => R.GEAR[x].q === 5)); R.addGear(p, b, true); return { n: R.GEAR[b].n, q: 5, i: b, g: 1, d: '傳說兵器！' }; }
    const [n, q, i, r, d] = { tok: ['招募令 ×10', 5, 'token', { tokens: 10 }, '剛好一次十連'], coin: ['銅幣 ×1,500', 4, 'coin', { coin: 1500 }, '還不錯'], book: ['兵法大全 ×3', 4, 'bookL', { bag: { bookL: 3 } }, '拿去練兵'], grass: ['一根草', 3, 'grass', { res: { 糧: 1 } }, '真的就是一根草。糧 +1'] }[k];
    R.giveReward(p, r); return { n, q, i, d };
  };
});
