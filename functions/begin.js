/* 《逐鹿》新手教學：從一塊空地開始，一步一步做一次，每一步都會送下一步要用的東西。
 * 進度在 p.gd（做到第幾步，伺服器記的，換手機、重新整理都會接著做）。沒有 p.gd 的角色（諸侯、測試）當作做完了。
 * 每一步：id、give 開始這一步的時候先給什麼、ok 做到了沒（沒寫＝看完就好）、rw 做完送什麼。畫面上的字和指引在 guide.js */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, all4 = n => ({ 糧: n, 木: n, 鐵: n, 石: n });
  const b = (id, lv) => p => (p.bld[id] || 0) >= lv, some = f => p => Object.values(p.gens || {}).some(f), fought = p => Object.keys((p.trial || {}).s || {}).length > 0;
  R.GD = [
    { id: 'hi' },
    { id: 'home' },
    { id: 'res', give: { res: all4(3000) } },
    { id: 'palace', ok: b('palace', 1) },
    { id: 'farm', ok: b('farm', 1) },
    { id: 'three', ok: p => p.bld.lumber && p.bld.mine && p.bld.quarry },
    { id: 'store', ok: b('store', 1) },
    { id: 'barracks', ok: b('barracks', 1) },
    { id: 'palace2', ok: b('palace', 2), rw: { bag: { spd15: 2 } } },
    { id: 'token', give: { tokens: 10 } },
    { id: 'pull', ok: p => (p.pulls || 0) >= 10 },
    { id: 'star' },
    { id: 'army', give: { form: 'fengshi' }, ok: p => p.squads[0].g.filter(Boolean).length >= Math.min(3, Object.keys(p.gens).length) },
    { id: 'form' },
    { id: 'refill', give: { res: { 糧: 6000, 木: 4000, 鐵: 0, 石: 0 } }, ok: p => p.squads[0].tr[0] > 0 || p.squads[0].st !== 'home' },
    { id: 'trial', ok: p => fought(p) || ((p.trial || {}).c || 0) >= 3 },
    { id: 'book', give: { bag: { bookS: 3 } }, ok: some(g => R.genLv(g.exp) >= 5), rw: { tp: 20 } },
    { id: 'point', ok: some(g => (g.pt || []).some(Boolean)) },
    { id: 'wear', give: { gear: ['c0', 'c6', 'c12'] }, ok: some(g => (g.eq || []).some(Boolean)) },
    { id: 'tac', give: { tac: 'gushou' }, ok: some(g => (g.t || []).some(Boolean)) },
    { id: 'march', give: { res: { 糧: 2000, 木: 0, 鐵: 0, 石: 0 } }, ok: p => (p.land || []).length > 0, rw: { coin: 200 } },
    { id: 'land' },
    { id: 'daily', ok: p => !!p.daily },
    { id: 'purse' },
    { id: 'quest', ok: p => Object.keys(p.quests || {}).length > 0 },
    { id: 'keep', give: { res: all4(1000) }, ok: p => (p.kv || 0) > 0 },
    { id: 'nation' },
    { id: 'push' },
    { id: 'rule' },
    { id: 'end', rw: { tokens: 10, coin: 800, res: all4(10000), bag: { spd60: 1, spd15: 3, bookS: 2 } } }
  ];
  /** 做到第幾步；做完了回傳步數 */
  R.gdAt = p => p.gd == null ? R.GD.length : Math.min(p.gd, R.GD.length);
  R.gdOn = p => R.gdAt(p) < R.GD.length;
  /** 完成現在這一步，拿獎勵，順便先給下一步要用的東西。a.i＝現在是第幾步（避免連點算兩次）；a.sk＝真的做不下去，這一步停了 40 秒以上可以先過 */
  R.GD_STUCK = 40e3;
  O.guide = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const i = R.gdAt(p), S = R.GD[i]; if (!S) fail('教學已經做完了'); if ((a.i | 0) !== i) fail('這一步已經做過了');
    if (S.ok && !S.ok(p) && !(a.sk && ctx.now - (p.gt || 0) > R.GD_STUCK)) fail('這一步還沒做完');
    p.gd = i + 1; p.gt = ctx.now; const got = S.rw || null, X = R.GD[i + 1]; if (got) R.giveReward(p, got); if (X && X.give) R.giveReward(p, X.give); if (!X) delete p.gt; return { i: p.gd, got, give: (X && X.give) || null };
  };
  /** 推薦編成：從沒有在別隊的武將裡，挑統御放得下、加起來最強的三位，順便換上適合的陣形。i＝第幾隊 */
  R.bestTeam = (p, i) => {
    const busy = new Set(p.squads.flatMap((s, k) => k === i ? [] : s.g).filter(Boolean)), one = {}, mx = R.costMax(p);
    const l = Object.keys(p.gens).filter(id => !busy.has(id)).sort((x, y) => (one[y] || (one[y] = R.power(R.trialUnits(p, [y], 1000)))) - (one[x] || (one[x] = R.power(R.trialUnits(p, [x], 1000))))).slice(0, 16); let best = null;
    for (let a = 0; a < l.length; a++) for (let c = a + 1; c < l.length + 1; c++) for (let d = c + 1; d < l.length + 2; d++) {
      const g = [l[a], l[c], l[d]].filter(Boolean); if (g.length < Math.min(3, l.length) || new Set(g).size < g.length || R.costOf(g) > mx) continue;
      const v = R.power(R.trialUnits(p, g, 1000)) * (1 + g.filter(x => R.GEN[x].tp === 'cav').length * .05); if (!best || v > best.v) best = { g, v };
    }
    if (!best) return null; const g = best.g.sort((x, y) => R.GEN[y].st[2] - R.GEN[x].st[2]), n = t => g.filter(x => R.GEN[x].tp === t).length, has = f => p.forms.includes(f), fm = n('arc') >= 2 && has('yanxing') ? 'yanxing' : n('cav') >= 2 && has('fengshi') ? 'fengshi' : has('yulin') && n('inf') >= 2 ? 'yulin' : 'fangyuan';
    return { g: [0, 1, 2].map(k => g[k] || null), fm: has(fm) ? fm : p.forms[0] };
  };
});
