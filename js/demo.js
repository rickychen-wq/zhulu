/* 看大招：用真的引擎打一場，只把發動招牌的那幾段剪出來播。沒抽到的武將也看得到。
 * ZL.Demo.play(武將代號、t_戰法代號 或 y_武將代號（神器的人器合一）) → Promise；畫面上任何 data-demo="…" 的按鈕點下去都會播 */
(function () {
  const R = window.ZLR, { SFX } = ZL, memo = {}, LV = 8;
  const S = (n, tp, j, k, tac) => ({ id: k + j, name: n, tp, troops: 14000, max: 14000, atk: 70, int: 60, def: 95, spd: 40 + j, dmg: 0, lv: 40, slot: j, tac: tac && !j ? [{ id: tac, lv: 5 }] : [] });
  const own = e => e.a && !e.a[0] && !e.a[1], has = e => (e.t || []).length;
  /** 找一場招牌出得早、打得到最多人的，剪成：開場生效 → （引發它的那一下）→ 招牌本人 */
  function film(id) {
    const mk = id + (ZL.awake(hero(id)) ? 'x' : ''); if (memo[mk]) return memo[mk]; const who = hero(id), s = skill(id), tk = id.startsWith('t_'), gr = id.startsWith('y_') ? { st: [40, 40, 40, 10], m: {}, tac: [[s, 6]], sets: {}, sig: { s: 3 }, items: [] } : null, fd = { terr: '平原', wx: 'sun', night: false }; let best = null;
    for (const tac of [null, 'huoji', 'huchi']) {      // 司馬懿要等敵人用戰法才會反制，張郃的槍要對面有增益才打得掉，所以後兩輪讓對面會一點東西
      for (let seed = 1; seed <= 40; seed++) {
        const b = R.battle([R.mkUnit(who, { lv: 45, up: ZL.awake(who) ? R.awakeAt(who) : 0, il: LV, pt: [0, 0, 0, 0], tac: tk ? [[s, LV]] : [], troops: seed > 20 ? 7000 : 12000, max: 12000, gear: gr }, 0), S('親兵', 'inf', 1, 'a'), S('弩手', 'arc', 2, 'a')], [S('刀盾兵', 'inf', 0, 'd', tac), S('弩手', 'arc', 1, 'd'), S('西涼騎', 'cav', 2, 'd')], seed, Object.assign({ form: [null, null] }, fd));
        const i = b.log.findIndex(e => e.s === s && e.k !== 'open' && own(e) && has(e)), e = b.log[i], n = e ? new Set(e.t.map(t => t[0] + '-' + t[1])).size : 0, v = e ? 1000 - e.r * 90 + n * 60 : 0;
        if (!best || v > best.v) best = { v, b, i }; if (e && e.r === 1 && (n > 2 || seed > 14)) break;
      }
      if (best.i >= 0) break;
    }
    const { b, i } = best, log = b.log.filter(e => e.s === s && e.k === 'open' && own(e) && has(e)); if (i >= 0) { const p = b.log[i - 1]; if (p && (p.k === 'atk' || p.k === 'cast' && (p.a[0] || gr))) log.push(p); log.push(b.log[i]); } else { const a = b.log.find(e => e.k === 'atk' && own(e) && has(e)); if (a) log.push(a); }
    return memo[mk] = { kind: 'trial', name: '', a: b.a, d: b.d, bt: R.packBattle(Object.assign({}, b, { log: log.map(e => Object.assign({}, e, { r: 0 })), mor0: [100, 100] }), [null, null], fd) };
  }
  /** 學來的戰法找原本會的那位武將來示範 */
  const skill = k => k.startsWith('t_') ? k.slice(2) : k.startsWith('y_') ? k : 'g_' + k, hero = k => k.startsWith('y_') ? k.slice(2) : k.startsWith('t_') ? Object.keys(R.INHERIT).find(g => R.INHERIT[g] === k.slice(2)) || 'liubei' : k;
  let on = false;
  function play(id) {
    const g = hero(id), s = skill(id); if (on || !R.GEN[g] || !R.TAC[s]) return Promise.resolve(); on = true; if (ZL.preBattle) ZL.preBattle([g + (ZL.awake(g) ? ':x' : '')], '平原');
    return ZL.Battle.play(film(id), { silent: true, demo: { id: g, s, lv: LV } }).then(() => { on = false; });
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-demo]'); if (!b) return; e.stopPropagation(); e.preventDefault(); SFX.tap(); play(b.dataset.demo); }, true);
  ZL.Demo = { play, film };
})();
