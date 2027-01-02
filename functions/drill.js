/* 《逐鹿》養兵：每位武將帶的兵不一樣，還可以花糧、木、銅幣慢慢練上去。
 * 這個檔案也放新玩法的開關（meta.nx）。開關沒開，數字跟以前一模一樣。
 *   天生：看統率，93 以上 +5%、85 以上 +3%、75 以上 +1%
 *   練兵：10 級，每級 +1.5%，最多 +15%。第 3、6、9 級要殺夠敵人才能往上，順便選特長
 * 資料：p.gens[id] = { dl 練兵等級, dk 殺敵數, ds [特長一, 特長二, 加倍哪一個(0/1)] }；p.tn = [{ g, t0, t1 }] 正在練的；p.tx = { d, u:{ 對手: 今天算過幾場 }, x 今天交接過 } */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色'), MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
  /* ================= 新玩法的開關 ================= */
  R.NX = { drill: '養兵', gong: '貢品', trade: '商道', rule: '治理', spy: '暗線和密約', road: '四條路的計分' };
  let cur = {}; const use0 = R.npUse; R.npUse = meta => { use0(meta); cur = (meta || {}).nx || {}; };
  /** 這個玩法有沒有開。值是打開的時間 */
  R.nx = k => cur[k] || 0; R.nxUse = o => { cur = o || {}; };

  /* ================= 數字 ================= */
  const D = R.DR = {
    k: .015, born: [[93, .05], [85, .03], [75, .01]], max: 10,
    cost: [[5e4, 2e4, 0, 10], [10e4, 4e4, 0, 30], [20e4, 8e4, 50, 60], [40e4, 16e4, 50, 120], [70e4, 28e4, 100, 240], [100e4, 40e4, 150, 480], [140e4, 56e4, 200, 720], [180e4, 72e4, 250, 1080], [230e4, 92e4, 300, 1440], [300e4, 120e4, 400, 2160]],
    gate: [3, 6, 9], kill: [2e4, 10e4, 30e4], same: 3, swap: 500, re: 300, slot: [1, 15, 20]
  };
  /** 特長：每個兵種三種 */
  D.sk = {
    cav: { cf: ['衝鋒', '第一回合，他造成的傷害 +6%', .06], jx: ['疾行', '整隊走路快 4%，一隊只算一次', .04], zj: ['追擊', '對方剩不到一半的兵，傷害 +4%', .04] },
    inf: { dq: ['盾牆', '受到的普通攻擊 -4%', .04], zy: ['紮營', '駐守或守城時，受到的傷害 -4%', .04], ss: ['死守', '自己剩不到一半的兵，受到的傷害 -5%', .05] },
    arc: { qs: ['齊射', '前兩回合，他造成的傷害 +4%', .04], cj: ['穿甲', '打人的時候，把對方的統率當成少 3%', .03], yz: ['壓制', '打騎兵的傷害再 +4%', .04] }
  };
  R.drSk = {}; for (const t in D.sk) for (const k in D.sk[t]) R.drSk[k] = Object.assign({ tp: t }, { n: D.sk[t][k][0], d: D.sk[t][k][1], v: D.sk[t][k][2] });

  /* ================= 帶多少兵 ================= */
  R.drBorn = id => { const s = R.GEN[id] ? R.GEN[id].st[2] : 0, x = D.born.find(b => s >= b[0]); return x ? x[1] : 0; };
  const G = (p, id) => (p.gens || {})[id] || {};
  R.drK = (p, id) => R.nx('drill') ? R.drBorn(id) + D.k * (G(p, id).dl || 0) : 0;
  /** 這位武將最多帶多少兵 */
  R.troopCapG = (p, id) => { const c = R.troopCap(p), k = R.drK(p, id); return k ? Math.round(c * (1 + k) / 10) * 10 : c; };
  /** 一隊滿兵是多少 */
  R.squadCap = (p, i) => p.squads[i].g.reduce((a, id) => a + (id ? R.troopCapG(p, id) : 0), 0);
  /** 現在有用的特長：{ cf: 倍數 } */
  R.drSkills = (p, id) => { if (!R.nx('drill')) return null; const g = G(p, id), l = g.dl || 0, s = g.ds || [], o = {}; if (l >= 3 && s[0]) o[s[0]] = 1; if (l >= 6 && s[1]) o[s[1]] = 1; if (l >= 9 && s[2] != null && s[s[2]]) o[s[s[2]]] = 2; return Object.keys(o).length ? o : null; };
  const V = (t, k) => (t && t[k] ? R.drSk[k].v * t[k] : 0);
  /** 戰鬥引擎問的：他打人的倍數、挨打的倍數、把對方統率當成多少 */
  R.drHit = (a, d, o, rd) => { let x = 1; const t = a.tr, u = d.tr; if (t) { if (rd === 1) x += V(t, 'cf'); if (rd <= 2) x += V(t, 'qs'); if (d.hp < d.start * .5) x += V(t, 'zj'); if (d.tp === 'cav') x += V(t, 'yz'); } if (u) { if (o.tid === 'atk') x *= 1 - V(u, 'dq'); if (d.s === 1) x *= 1 - V(u, 'zy'); if (d.hp < d.start * .5) x *= 1 - V(u, 'ss'); } return x; };
  R.drPierce = a => 1 - V(a.tr, 'cj');
  const sp0 = R.marchSecPerHex; R.marchSecPerHex = (p, i) => { let k = 0; if (R.nx('drill')) for (const id of p.squads[i].g) if (id) k = Math.max(k, V(R.drSkills(p, id), 'jx')); return sp0(p, i) * (1 - k); };

  /* ================= 練兵 ================= */
  R.drSlots = p => D.slot.filter(l => p.bld.barracks >= l).length;
  /** 這個玩法開了幾天：滿一週 1～3 級半價半時間，滿兩週 1～6 級，晚加入的才追得上 */
  R.drHalf = (l, now) => { const t = R.nx('drill'), d = t > 1 ? (now - t) / DAY : 0; return l <= (d >= 14 ? 6 : d >= 7 ? 3 : 0); };
  /** 練到第 l 級要多少：{ 糧, 木, coin, ms } */
  R.drCost = (l, now) => { const c = D.cost[l - 1], k = R.drHalf(l, now) ? .5 : 1; return c ? { 糧: c[0] * k, 木: c[1] * k, coin: c[2] * k, ms: c[3] * k * MIN, half: k < 1 } : null; };
  /** 卡在哪一關：null 沒卡；{ i 第幾關, need, have, ok 殺夠了可以選 } */
  R.drGate = (p, id) => { const g = G(p, id), l = g.dl || 0, s = g.ds || [], i = D.gate.findIndex((x, k) => l >= x && s[k] == null); return i < 0 ? null : { i, need: D.kill[i], have: g.dk || 0, ok: (g.dk || 0) >= D.kill[i] }; };
  const own = (p, id) => { if (!R.nx('drill')) fail('養兵還沒開放'); if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(p.gens, id) || !R.GEN[id]) fail('你還沒有這位武將'); return p.gens[id]; }, training = (p, id) => (p.tn || []).find(x => x.g === id);
  /** 練完的收成等級。看時間算的，手機不用開著 */
  R.drTick = (p, now) => { if (!p.tn || !p.tn.length) return []; const l = p.tn.filter(x => x.t1 <= now); l.forEach(x => { const g = p.gens[x.g]; if (g) g.dl = Math.min(D.max, Math.max(g.dl || 0, x.l)); }); if (l.length) { p.tn = p.tn.filter(x => x.t1 > now); if (!p.tn.length) delete p.tn; } return l; };
  const st0 = R.settle; R.settle = (p, now, speed) => { const r = st0(p, now, speed); R.drTick(p, now); return r; };
  O.drill = (ctx, a) => {
    const p = needP(ctx), id = a.g, g = own(p, id), l = (g.dl || 0) + 1; if (training(p, id)) fail('他正在練'); if (l > D.max) fail('已經練到最高了'); const k = R.drGate(p, id); if (k) fail(k.ok ? '先幫他選一個特長' : `要先殺敵 ${k.need.toLocaleString('en-US')}，他現在 ${k.have.toLocaleString('en-US')}`);
    const n = R.drSlots(p); if ((p.tn || []).length >= n) fail(n < 3 ? `練兵的位置滿了。兵營 ${D.slot[n]} 級會多一個` : '練兵的位置滿了'); const c = R.drCost(l, ctx.now); if (p.res.糧 < c.糧) fail('糧不夠'); if (p.res.木 < c.木) fail('木不夠'); if ((p.coin || 0) < c.coin) fail('銅幣不夠');
    p.res.糧 -= c.糧; p.res.木 -= c.木; p.coin -= c.coin; (p.tn = p.tn || []).push({ g: id, l, t0: ctx.now, t1: ctx.now + c.ms }); return { g: id, l, t1: ctx.now + c.ms };
  };
  /** 用加速令 */
  O.drillFast = (ctx, a) => { const p = needP(ctx), it = R.ITEMS[a.id], n = Math.max(1, Math.min(99, a.n | 0 || 1)); own(p, a.g); const t = training(p, a.g); if (!t) fail('他沒有在練'); if (!it || !it.min) fail('這個不能用來加速'); if (((p.bag || {})[a.id] || 0) < n) fail(it.n + '不夠'); p.bag[a.id] -= n; t.t1 = Math.max(ctx.now, t.t1 - it.min * MIN * n); R.drTick(p, ctx.now); return { g: a.g, done: !training(p, a.g) }; };
  /** 殺夠了，選特長。第三關是選哪一個加倍（s＝0 或 1） */
  O.drillPick = (ctx, a) => {
    const p = needP(ctx), id = a.g, g = own(p, id), k = R.drGate(p, id); if (!k) fail('他現在沒有特長可以選'); if (!k.ok) fail(`要先殺敵 ${k.need.toLocaleString('en-US')}`); const s = g.ds = (g.ds || []).slice();
    if (k.i === 2) { const i = a.s | 0; if (i !== 0 && i !== 1) fail('選一個加倍'); s[2] = i; } else { if (typeof a.s !== 'string' || !D.sk[R.GEN[id].tp][a.s] || !Object.prototype.hasOwnProperty.call(D.sk[R.GEN[id].tp], a.s)) fail('沒有這個特長'); if (s.includes(a.s)) fail('這個特長選過了'); s[k.i] = a.s; } return { g: id, i: k.i, s: a.s };
  };
  /** 重選特長：全部重來，練兵等級不變 */
  O.drillRe = (ctx, a) => { const p = needP(ctx), g = own(p, a.g); if (!(g.ds || []).length) fail('他還沒有特長'); if (training(p, a.g)) fail('他正在練，練完再換'); if ((p.coin || 0) < D.re) fail(`要 ${D.re} 銅幣`); p.coin -= D.re; delete g.ds; return { g: a.g }; };
  const today = (p, now) => { const d = R.day(now); return p.tx && p.tx.d === d ? p.tx : (p.tx = { d, u: {} }); };
  /** 交接：兩個同兵種的武將，練的東西整個對調 */
  O.drillSwap = (ctx, a) => {
    const p = needP(ctx), x = own(p, a.a), y = own(p, a.b); if (a.a === a.b) fail('選兩個不一樣的人'); if (R.GEN[a.a].tp !== R.GEN[a.b].tp) fail('要同一個兵種才能交接'); if (training(p, a.a) || training(p, a.b)) fail('有人正在練，練完再交接');
    if (p.squads.some(s => s.st !== 'home' && (s.g.includes(a.a) || s.g.includes(a.b)))) fail('有人在外面，回城才能交接'); const t = today(p, ctx.now); if (t.x) fail('今天交接過了'); if (!(x.dl || x.dk || y.dl || y.dk)) fail('兩個人都還沒練過'); if ((p.coin || 0) < D.swap) fail(`要 ${D.swap} 銅幣`);
    p.coin -= D.swap; t.x = 1; for (const k of ['dl', 'dk', 'ds']) { const v = x[k]; if (y[k] === undefined) delete x[k]; else x[k] = y[k]; if (v === undefined) delete y[k]; else y[k] = v; } R.drOver(p); return { a: a.a, b: a.b };
  };
  /** 帶不了的兵回到兵營 */
  R.drOver = p => { let n = 0; p.squads.forEach(s => { if (s.st === 'home') s.g.forEach((id, j) => { if (!id) return; const m = s.tr[j] - R.troopCapG(p, id); if (m > 0) { s.tr[j] -= m; n += m; } }); }); if (n) p.brk = (p.brk || 0) + n; return n; };
  /** 打完一場：殺掉的敵人平分給有上場的人。同一個玩家一天只算三場 */
  R.drKill = (p, b, i, foe, now) => {
    if (!R.nx('drill') || !p || p.ai) return 0; const me = i ? b.d : b.a, he = i ? b.a : b.d, k = he.reduce((x, u) => x + Math.max(0, (u.start || 0) - (u.end || 0)), 0), l = me.filter(u => p.gens[u.id]); if (!k || !l.length) return 0;
    if (foe && !foe.ai) { const t = today(p, now); if ((t.u[foe.uid] || 0) >= D.same) return 0; t.u[foe.uid] = (t.u[foe.uid] || 0) + 1; } const n = Math.floor(k / l.length); l.forEach(u => { const g = p.gens[u.id]; g.dk = (g.dk || 0) + n; }); return n;
  };
  /** 換季：練兵等級重來，殺敵數和特長留著（之後練到了直接有用） */
  R.drSeason = p => { delete p.tn; delete p.tx; for (const id in p.gens || {}) delete p.gens[id].dl; };
  /** 有事可以做：有空位而且練得起，或是可以選特長 */
  R.drTodo = (p, now) => { if (!R.nx('drill') || !p) return ''; const l = p.squads.flatMap(s => s.g).filter(Boolean); if (Object.keys(p.gens).some(id => { const k = R.drGate(p, id); return k && k.ok; })) return 'pick'; if ((p.tn || []).length < R.drSlots(p) && l.some(id => { const c = R.drCost((G(p, id).dl || 0) + 1, now); return c && !training(p, id) && !R.drGate(p, id) && p.res.糧 >= c.糧 && p.res.木 >= c.木 && (p.coin || 0) >= c.coin; })) return 'go'; return ''; };
});
