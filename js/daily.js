/* 《逐鹿》每日戰局：全服每天同一題。武將、戰法、等級都由系統發，誰都一樣，只比誰會配。
 * 每次出戰連打 7 場取平均分，一天 5 次機會，取最高分排名。隔天公布名次。
 * 文件 world/daily：{ day, em 敵軍倍率, ref 軍師分數, s:{ uid:{a,f,v,g,fm,rs,t} }, prev:{ day, n, top:[…], s:{uid:名次} } } */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); };
  R.DAY = { lv: 30, tl: 6, tr: 6000, tries: 5, runs: 7 };
  const num = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  R.seedOf = num;
  const mage = id => R.GEN[id].st[1] > R.GEN[id].st[0];
  const WXN = { sun: '烈日', rain: '驟雨', fog: '迷霧', east: '東風', snow: '大雪' }, TRN = { 平原: '平原會戰', 農田: '麥田遭遇', 森林: '林間伏兵', 丘陵: '高地爭奪', 山地: '山道死守', 河岸: '渡口之戰', 城池: '攻城' };
  /** 這個戰法適不適合這位武將（計策給智力高的、兵刃給武力高的） */
  const fit = (t, id) => { let v = 0; for (const f of R.TAC[t].fx) if (f.k === 'dmg' || f.k === 'det' || (f.k === 'st' && R.ST[f.s].dot)) v += (f.i || f.k !== 'dmg') === mage(id) ? 1 : -1; return v; };
  const cache = {};
  /** 某一天的題目（每個人算出來都一樣） */
  R.dayMake = day => {
    if (cache[day]) return cache[day];
    const rnd = R.rng(num('zl' + day)), shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, by = s => shuf(Object.keys(R.GEN).filter(id => R.GEN[id].s === s)), five = by(5), four = by(4), three = by(3), n5 = rnd() < 0.5 ? 3 : 2;
    const pool = [...five.slice(0, n5), ...four.slice(0, 6 - n5), ...three.slice(0, 3)], rest = shuf([...five.slice(n5, n5 + 2), ...four.slice(6 - n5, 11 - n5)]);
    const g = rest.slice(0, 3).sort((a, b) => R.GEN[b].st[2] - R.GEN[a].st[2]), T = shuf(R.LEARN), q = (x, n) => T.filter(t => R.TAC[t].q === x).slice(0, n), tac = [...q('S', 2), ...q('A', 3), ...q('B', 3)], left = T.filter(t => !tac.includes(t) && R.TAC[t].q !== 'B'), used = new Set();
    const ft = g.map(id => [0, 1].map(() => { const t = left.filter(x => !used.has(x)).slice(0, 12).sort((a, b) => fit(b, id) - fit(a, id))[0]; used.add(t); return t; }));
    const wx = ['sun', 'rain', 'fog', 'east', 'snow'][Math.floor(rnd() * 5)], terr = Object.keys(TRN)[Math.floor(rnd() * 7)], form = R.FORM_IDS[Math.floor(rnd() * 6)];
    return cache[day] = { day, pool, tac, lim: 12 + Math.floor(rnd() * 5), foe: { g, tac: ft, form }, terr, wx, night: rnd() < 0.3, name: `${WXN[wx]} · ${TRN[terr]}` };
  };
  const mk = (ids, tac, tr) => { const D = R.DAY, bond = R.bondFx(ids), q = R.ptsOf(D.lv), a = Math.round(q * 0.6); return ids.map((id, j) => R.mkUnit(id, { lv: D.lv, il: D.tl, pt: mage(id) ? [0, a, q - a, 0] : [a, 0, q - a, 0], tac: (tac[j] || []).filter(Boolean).map(t => [t, D.tl]), troops: tr, bond }, j)); };
  R.dayFoes = (C, em) => mk(C.foe.g, C.foe.tac, Math.round(R.DAY.tr * em / 10) * 10);
  R.dayUnits = a => mk(a.g, a.tac || [], R.DAY.tr);
  /** 隊伍不合規定的原因 */
  R.dayBan = (C, a) => {
    const g = (a.g || []).filter(Boolean); if (g.length < 3) return '要選三位武將';
    if (new Set(g).size < 3) return '同一位武將不能放兩次'; if (g.some(id => !C.pool.includes(id))) return '只能用今天提供的武將';
    const c = R.costOf(g); if (c > C.lim) return `統御 ${c} 超過今天的上限 ${C.lim}`;
    const t = (a.tac || []).flat().filter(Boolean); if (t.some(x => !C.tac.includes(x))) return '只能用今天提供的戰法'; if (new Set(t).size < t.length) return '同一個戰法只能裝一次'; if ((a.tac || []).some(x => (x || []).length > 2)) return '每位武將最多兩個戰法';
    return R.FORMS[a.fm] ? '' : '還沒選陣形';
  };
  /** 一場的分數：贏 60 分＋剩餘兵力，僵持和落敗看打掉敵軍多少 */
  const point = b => { const r = (u, k) => u.reduce((a, x) => a + x[k], 0), keep = r(b.a, 'end') / r(b.a, 'start'), hurt = 1 - r(b.d, 'end') / r(b.d, 'start'); return b.win ? 60 + 40 * keep : b.draw ? 15 + 30 * hurt : 28 * hurt; };
  R.dayRun = (C, em, a, seed, full) => {
    const A = R.dayUnits(a), E = R.dayFoes(C, em), opt = { form: [a.fm, C.foe.form], terr: C.terr, wx: C.wx, night: C.night }, rs = []; let v = 0, show = null;
    for (let i = 0; i < R.DAY.runs; i++) { const b = R.battle(A, E, (seed + i * 104729) >>> 0, Object.assign({ fast: !full }, opt)), p = point(b); v += p; rs.push(b.win ? 2 : b.draw ? 1 : 0); if (full && (!show || p > show.p)) show = { p, b }; }
    return { v: Math.round(v / R.DAY.runs * 10) / 10, rs, show: show && show.b, opt };
  };
  /** 調整今天的敵軍強度，順便算出「軍師」的分數（一天只算一次） */
  R.dayTune = (C, seed) => {
    const rnd = R.rng(num('t' + C.day)), pk = a => a[Math.floor(rnd() * a.length)];
    const team = () => { for (let k = 0; k < 200; k++) { const g = []; while (g.length < 3) { const x = pk(C.pool); if (!g.includes(x)) g.push(x); } if (R.costOf(g) > C.lim) continue; const t = C.tac.slice().sort(() => rnd() - 0.5); return { g, tac: [t.slice(0, 2), t.slice(2, 4), t.slice(4, 6)], fm: pk(R.FORM_IDS) }; } return null; };
    const mut = t => { for (let k = 0; k < 40; k++) { const n = JSON.parse(JSON.stringify(t)), x = rnd(), j = Math.floor(rnd() * 3); if (x < 0.35) n.g[j] = pk(C.pool); else if (x < 0.5) n.g.push(n.g.shift()); else if (x < 0.85) { const a = pk(C.tac), i = Math.floor(rnd() * 2), o = n.tac[j][i]; n.tac = n.tac.map(l => l.map(v => v === a ? o : v)); n.tac[j][i] = a; } else n.fm = pk(R.FORM_IDS); if (!R.dayBan(C, n)) return n; } return t; };
    /** 找出不錯的隊伍，回傳前 5 名 */
    const climb = (em, n, m) => { const all = []; let b = null; const add = (t, v) => { all.push({ t, v }); if (!b || v > b.v) b = { t, v }; }; for (let i = 0; i < n; i++) { const t = team(); if (t) add(t, R.dayRun(C, em, t, 9000 + i).v); } for (let i = 0; i < m; i++) { const t = mut(b.t), v = (R.dayRun(C, em, t, 500 + i).v + R.dayRun(C, em, t, 7700 + i).v) / 2; add(t, v); } return all.sort((x, y) => y.v - x.v).slice(0, 5).map(x => x.t); };
    const first = climb(1, 24, 20).slice(0, 2), av = e => first.reduce((v, t, j) => v + R.dayRun(C, e, t, 31 + j).v + R.dayRun(C, e, t, 977 + j).v, 0) / first.length / 2;
    let em, lo = 0.5, hi = 2.6; for (let i = 0; i < 6; i++) { em = (lo + hi) / 2; if (av(em) > 58) lo = em; else hi = em; }
    // 軍師＝同樣試 5 次的高手；把敵軍調到他剛好拿 62～82 分
    const five = climb(em, 14, 24), top = e => five.map(t => ({ t, v: R.dayRun(C, e, t, seed).v })).sort((x, y) => y.v - x.v)[0]; let b = top(em);
    for (let i = 0; i < 12 && b.v < 62 && em > 0.4; i++) b = top(em -= 0.04); for (let i = 0; i < 12 && b.v > 82; i++) b = top(em += 0.04);
    em = Math.round(em * 100) / 100; b = top(em); return { em, ref: b.v, team: b.t };
  };
  /** 換日：把昨天的名次收起來，開新的一題。回傳 { doc, team }：team 是軍師的隊伍，今天要保密、明天才公布（old＝昨天軍師的隊伍） */
  R.dayRoll = (doc, day, seed, old) => {
    if (doc && doc.day === day) return { doc, team: null };
    const C = R.dayMake(day), T = R.dayTune(C, seed), out = { day, em: T.em, ref: T.ref, s: {}, prev: null, rev: ((doc && doc.rev) || 0) };
    if (doc && doc.day) { const l = R.dayRank(doc), s = {}; l.forEach((x, i) => { s[x.u] = i + 1; }); out.prev = { day: doc.day, n: l.length, ref: doc.ref, top: l.slice(0, 5), s, team: old || null }; }
    return { doc: out, team: T.team };
  };
  R.dayRank = doc => Object.keys((doc && doc.s) || {}).map(u => Object.assign({ u }, doc.s[u])).sort((a, b) => b.v - a.v || a.t - b.t);
  /** 名次獎勵（隔天領） */
  R.dayReward = (rank, n) => rank === 1 ? { tokens: 4, bp: 5, coin: 800 } : rank <= 3 ? { tokens: 3, bp: 3, coin: 500 } : rank <= Math.ceil(n / 2) ? { tokens: 1, coin: 300 } : { coin: 200 };
  R.DAY_TIER = [[0, { coin: 150, tp: 8 }], [50, { tokens: 1 }], [70, { tokens: 1, bp: 2 }]];
  R.DAY_REF = { tokens: 1, bp: 5 };        // 贏過軍師
  /** 出戰。ctx.day＝world/daily 文件、ctx.dseed＝只有伺服器知道的亂數種子 */
  O.dayPlay = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); if (!R.dayOpen(p)) fail('通過百戰試煉第 3 關就開放');
    const today = R.day(ctx.now), doc = ctx.day; if (!doc || doc.day !== today) fail('題目剛換新，請重新整理');
    const C = R.dayMake(today), team = { g: (a.g || []).slice(0, 3), tac: [0, 1, 2].map(i => ((a.tac || [])[i] || []).filter(Boolean).slice(0, 2)), fm: a.fm }, why = R.dayBan(C, team); if (why) fail(why);
    const D = p.dl && p.dl.day === today ? p.dl : { day: today, n: 0, v: 0, got: 0, ref: 0, st: p.dl && p.dl.day === R.day(ctx.now - 864e5) ? (p.dl.st || 1) + 1 : 1, claim: (p.dl || {}).claim || null };
    if (D.n >= R.DAY.tries) fail(`今天的 ${R.DAY.tries} 次機會用完了，明天有新題目`);
    const r = R.dayRun(C, doc.em, team, ctx.dseed, true), first = D.n === 0, got = []; D.n++;
    const best = r.v > D.v; if (best) { D.v = r.v; D.team = team; doc.s[p.uid] = { a: p.alias, f: p.fac, v: r.v, rs: r.rs, g: team.g, fm: team.fm, t: ctx.now }; }
    else if (first) doc.s[p.uid] = { a: p.alias, f: p.fac, v: r.v, rs: r.rs, g: team.g, fm: team.fm, t: ctx.now };
    while (D.got < R.DAY_TIER.length && D.v >= R.DAY_TIER[D.got][0]) got.push(R.DAY_TIER[D.got++][1]);
    if (!D.ref && D.v > doc.ref) { D.ref = 1; got.push(R.DAY_REF); }
    if (first && D.st % 7 === 0) got.push({ tokens: 3, bag: { bookL: 1 } }); else if (first && D.st % 3 === 0) got.push({ tokens: 1 });
    got.forEach(x => R.giveReward(p, x)); p.dl = D; R.tally(p, 'day'); if (first) R.dqAdd(p, ctx.now, 'day');
    const l = R.dayRank(doc);
    return { v: r.v, rs: r.rs, best, left: R.DAY.tries - D.n, rank: l.findIndex(x => x.u === p.uid) + 1, of: l.length, ref: doc.ref, beat: r.v > doc.ref, got, st: D.st, win: r.show.win, draw: r.show.draw, rounds: r.show.rounds, a: r.show.a, d: r.show.d, bt: R.packBattle(r.show, r.opt.form, { terr: C.terr, wx: C.wx, night: C.night }) };
  };
  /** 領昨天的名次獎勵 */
  O.dayClaim = ctx => {
    const p = ctx.p, v = ctx.day && ctx.day.prev, rk = v && v.s[p.uid]; if (!rk) fail('昨天沒有參加每日戰局');
    p.dl = p.dl || {}; if (p.dl.claim === v.day) fail('昨天的名次獎勵領過了');
    const r = R.dayReward(rk, v.n); if (rk <= 3 && v.n >= 4) R.tally(p, 'day3'); p.dl.claim = v.day; R.giveReward(p, r); return { rank: rk, of: v.n, r };
  };
});
