/* 《逐鹿》儲值商城：遊戲裡的假儲值。「新台幣」只是遊戲幣的名字，只有管理員能從後台或兌換碼送，沒有任何真的付款。
 * p.twd＝手上的新台幣。p.cz＝{ v 一共花了多少, g 領過的累積獎勵 { 代號: 時間 }, k:[最近幾筆的單號（同一筆不會扣兩次）], l:[最近的紀錄：{ t, i 商品, v 價錢 } 或 { t, c 兌換碼, r 獎勵 }] }
 * 兌換碼放在 admin/codes（玩家讀不到）：{ c:{ 代碼:{ r 獎勵, max 幾個人能用（0 不限）, n 用了幾次, end 到期（0 不限）, off 停用, t 建立時間, x 備註, u:{ uid:[名字, 時間] } } } }
 *
 * 幣值：1 元 ≈ 20 銅幣，一張招募令 15 元（拍賣會一張估 300 銅幣）。物資包照行囊商店七折上下、拍賣會估價算，一包都值 2,000 銅幣左右 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, has = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
  R.TWD = { coin: 20, token: 15 };
  /** g 分頁、v 價錢（新台幣）、r 內容、im 圖、q 品質（卡片顏色）、ex 比照原價多送多少 */
  R.CASH = [
    { id: 't1', g: 'token', v: 30, r: { tokens: 2 }, im: 'token', q: 3 },
    { id: 't2', g: 'token', v: 150, r: { tokens: 10 }, im: 'token', q: 4, tag: '剛好十連' },
    { id: 't3', g: 'token', v: 300, r: { tokens: 22 }, im: 'supply', q: 5, ex: 2 },
    { id: 't4', g: 'token', v: 990, r: { tokens: 76 }, im: 'skinbox', q: 6, ex: 10 },
    { id: 'c1', g: 'coin', v: 30, r: { coin: 600 }, im: 'coin', q: 3 },
    { id: 'c2', g: 'coin', v: 150, r: { coin: 3000 }, im: 'coin', q: 4 },
    { id: 'c3', g: 'coin', v: 300, r: { coin: 6600 }, im: 'pouch', q: 5, ex: 600 },
    { id: 'c4', g: 'coin', v: 990, r: { coin: 22800 }, im: 'chest', q: 6, ex: 3000 },
    { id: 'm1', g: 'mat', n: '加速包', v: 100, r: { bag: { spd60: 4, spd15: 4 } }, im: 'spd60', q: 5 },
    { id: 'm2', g: 'mat', n: '練兵包', v: 100, r: { bag: { bookL: 3 } }, im: 'bookL', q: 6 },
    { id: 'm3', g: 'mat', n: '鍛造包', v: 100, r: { xt: 25, bp: 3 }, im: 'bp', q: 3 },
    { id: 'm4', g: 'mat', n: '戰法包', v: 100, r: { tp: 180 }, im: 'tp', q: 4 }
  ];
  R.cashOf = id => R.CASH.find(x => x.id === id) || null;
  /** 發東西：比 giveReward 多認得新台幣 */
  R.cashGive = (p, r) => { if (r.twd) p.twd = (p.twd || 0) + r.twd; R.giveReward(p, r); };
  const MAX = { twd: 9999, tokens: 999, coin: 999999, tp: 9999, bp: 999, xt: 9999 };
  /** 後台填的獎勵：只留認得的，超過上限就壓下來。什麼都沒有回傳 null */
  R.cashClean = a => {
    const r = {}, bag = {}; a = a || {}; for (const k in MAX) { const n = Math.floor(+a[k]) || 0; if (n > 0) r[k] = Math.min(MAX[k], n); }
    for (const id in R.ITEMS) { const n = Math.floor(+(a.bag || {})[id]) || 0; if (n > 0) bag[id] = Math.min(99, n); }
    if (Object.keys(bag).length) r.bag = bag; return Object.keys(r).length ? r : null;
  };
  /** 兌換碼統一寫法：不分大小寫，空格和橫線都不算 */
  R.codeKey = s => String(s == null ? '' : s).normalize('NFKC').toUpperCase().replace(/[\s\-－—_]/g, '').slice(0, 24);
  R.codeOk = k => /^[A-Z0-9\u4e00-\u9fff]{3,16}$/.test(k);
  const log = (p, e) => { const z = p.cz = p.cz || { v: 0, k: [], l: [] }; z.l = [e].concat(z.l || []).slice(0, 12); return z; };

  /** 買一包。a.id 商品、a.k 這一筆的單號：連線斷掉重送同一筆，不會再扣一次 */
  O.cashBuy = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const it = R.cashOf(String(a.id)); if (!it) fail('沒有這個商品');
    const k = String(a.k || '').replace(/[^\w]/g, '').slice(0, 16); if (!k) fail('這筆訂單不完整，請重新按一次');
    if (((p.cz || {}).k || []).includes(k)) return { id: it.id, r: it.r, left: p.twd || 0, dup: 1 };
    if ((p.twd || 0) < it.v) fail(`新台幣不夠，還差 ${it.v - (p.twd || 0)} 元`);
    p.twd -= it.v; const z = log(p, { t: ctx.now, i: it.id, v: it.v }); z.v = (z.v || 0) + it.v; z.k = (z.k || []).concat([k]).slice(-6);
    R.cashGive(p, it.r); return { id: it.id, r: it.r, left: p.twd };
  };
  /** 兌換碼：每個人一組只能用一次 */
  O.redeem = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const k = R.codeKey(a.c), L = (ctx.cd || {}).c || {}; if (!k) fail('先輸入兌換碼');
    const c = R.codeOk(k) && has(L, k) ? L[k] : null; if (!c || c.off) fail('沒有這組兌換碼，看一下有沒有打錯');
    if (has(c.u, p.uid)) fail('這組你已經換過了'); if (c.end && ctx.now > c.end) fail('這組兌換碼過期了'); if (c.max && (c.n || 0) >= c.max) fail('這組兌換碼被換完了');
    (c.u = c.u || {})[p.uid] = [p.alias, ctx.now]; c.n = (c.n || 0) + 1; ctx.cdHit = 1;
    log(p, { t: ctx.now, c: k, r: c.r }); R.cashGive(p, c.r); return { c: k, r: c.r, left: p.twd || 0 };
  };

  /* ================= 累積獎勵 =================
   * 花掉的新台幣（p.cz.v）到了門檻，就能領一個專屬頭像框加一個名號，兩個用同一個代號。只有好看：不送任何資源，也不加戰力。
   * 門檻照商城的包：150 是一次十連、990 是最大的一包，買一包 990 就直接到第三階；3,000 大約是三包 990。
   * 代號: [門檻, 名號, 頭像框, 稀有度] */
  const CZ = { cz1: [150, '出手大方', '紅運當頭', 2], cz2: [500, '家有金山', '金玉滿堂', 3], cz3: [990, '千金散盡', '銀龍吐珠', 4], cz4: [3000, '富甲天下', '紫氣東來', 5] };
  const spent = p => (p.cz || {}).v || 0, took = (p, id) => !!((p.cz || {}).g || {})[id];
  R.CZ = Object.keys(CZ).map(id => ({ id, v: CZ[id][0], n: CZ[id][1], f: CZ[id][2], q: CZ[id][3] })); R.FAME_G.push(['cz', '儲值']);
  for (const x of R.CZ) {
    const d = `儲值累積 ${x.v.toLocaleString('en-US')} 元`; R.FAME_IDS.push(x.id); R.FRAME_IDS.push(x.id);
    R.FAME[x.id] = { id: x.id, g: 'cz', n: x.n, d, q: x.q, need: x.v, cur: spent, tac: 'g_yuanshao', cz: 1 }; R.FRAMES[x.id] = { id: x.id, n: x.f, d, need: x.v, cur: spent, cz: 1 };
  }
  /** 每一階：cur 花了多少、got 領過了、ready 可以領 */
  R.czState = p => R.CZ.map(x => { const got = took(p, x.id), cur = Math.min(x.v, spent(p)); return { x, cur, got, ready: !got && cur >= x.v }; });
  O.cashGift = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const x = R.CZ.find(y => y.id === a.id); if (!x) fail('沒有這個獎勵'); if (took(p, x.id)) fail('這個獎勵已經領過了');
    if (spent(p) < x.v) fail(`還差 ${x.v - spent(p)} 元才能領`); (p.cz.g = p.cz.g || {})[x.id] = ctx.now;
    for (const k of ['fr', 'fa']) { p[k] = p[k] || {}; if (!p[k][x.id]) p[k][x.id] = ctx.now; } return { id: x.id };
  };
  /* 名號頁的領取會送招募令，頭像框頁是達成就能直接換上；累積獎勵兩邊都不走，只能在商城領 */
  const only = f => p => f(p).map(s => s.x.cz && !(s.done || s.own) ? Object.assign(s, { ready: false, wait: s.cur >= s.x.need }) : s); R.fameState = only(R.fameState); R.frameState = only(R.frameState);
  for (const [op, k] of [['fame', 'fa'], ['frame', 'fr']]) { const f = O[op]; O[op] = (ctx, a) => { if (ctx.p && R.CZ.some(x => x.id === a.id) && !(ctx.p[k] || {})[a.id]) fail('到儲值商城的「累積獎勵」領取'); return f(ctx, a); }; }

  /** 示範模式用的兌換碼 */
  R.codeDemo = () => ({ c: { DEMO: { r: { twd: 1280, tokens: 5 }, max: 0, n: 0, end: 0, t: 0, u: {} } } });
});
