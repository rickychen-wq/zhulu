/* 主線棋局的難度檢查：不同進度的模擬玩家，「直接派最強三位」和「認真配」各有多少勝率。
 * node test/storysim.js [每種進度幾個玩家] */
const R = require('../js/rules.js'), NA = +process.argv[2] || 5, ids = Object.keys(R.GEN), by = s => ids.filter(i => R.GEN[i].s === s);
function player(L, seed) {
  const rnd = R.rng(seed * 991 + L * 7), sh = a => a.slice().sort(() => rnd() - .5), f = ['wei', 'shu', 'wu'][seed % 3], p = R.newPlayer('u' + seed, '玩家', f, [1, 1], Date.now()), n = Math.min(40, 6 + L);
  Object.assign(p.bld, { palace: Math.min(18, 3 + Math.floor(L / 2.6)), barracks: Math.min(16, 2 + Math.floor(L / 3)) });
  sh(by(3)).slice(0, Math.min(18, n)).concat(sh(by(4)).slice(0, Math.floor(n * 0.5)), sh(by(5)).slice(0, Math.floor(1 + n / 8))).forEach(id => { p.gens[id] = p.gens[id] || R.newGen(); });
  const T = sh(R.LEARN).slice(0, Math.min(40, 3 + Math.floor(L * 0.9))), tl = Math.max(1, Math.round(L / 6)); T.forEach(t => p.tac[t] = tl); p.forms = ['fangyuan', 'fengshi', 'yulin', 'yanxing', 'changshe', 'heyi'].slice(0, L < 5 ? 2 : L < 10 ? 4 : 6);
  const main = Object.keys(p.gens).sort((a, b) => R.GEN[b].s - R.GEN[a].s); main.forEach((id, i) => { const g = p.gens[id]; g.exp = R.expFor(Math.max(1, i < 8 ? L : Math.round(L * 0.6))); g.up = Math.floor(L / 18); g.il = tl; const q = R.ptsOf(R.genLv(g.exp)), s = R.GEN[id].st, m = s[1] > s[0]; g.pt = m ? [0, Math.round(q * .6), Math.round(q * .4), 0] : [Math.round(q * .6), 0, Math.round(q * .4), 0]; g.exp = R.expFor(i < 14 ? L : Math.round(L * 0.7)); });
  const used = new Set(); main.slice(0, 9).forEach(id => { p.gens[id].t = [0, 1].map(k => { if (R.genLv(p.gens[id].exp) < R.TAC_SLOT_LV[k]) return null; const m = R.GEN[id].st[1] > R.GEN[id].st[0], t = T.filter(x => !used.has(x)).sort((a, b) => fit(b, m) - fit(a, m))[0]; if (t) used.add(t); return t || null; }); });
  p.squads[0].g = R.storyAces(p, 3); p.squads[0].fm = 'fangyuan'; return p;
}
const fit = (t, m) => R.TAC[t].fx.reduce((v, f) => v + (f.k === 'dmg' ? (!!f.i === m ? 1 : -1) : 0.3), ({ S: 1.5, A: 1, B: .5 })[R.TAC[t].q]);
let sd = 1; const wr = (p, S, g, fm, n) => { const A = R.trialUnits(p, g, S.tr), o = Object.assign(R.trialOpt(S, fm), { fast: true }); let w = 0; for (let i = 0; i < n; i++) { const b = R.battle(A, R.trialFoes(S), sd += 7919, o); if (b.win || (S.survive && b.draw)) w++; } return w / n; };
/** 認真配：試 40 隊，挑最好的再微調（戰法也重新分配） */
function best(p, S, seed) {
  const rnd = R.rng(seed * 17 + S.n), own = Object.keys(p.gens).sort((a, b) => R.power(R.trialUnits(p, [b], 1000)) - R.power(R.trialUnits(p, [a], 1000))).slice(0, 16), pk = a => a[Math.floor(rnd() * a.length)], T = Object.keys(p.tac); let B = { w: -1 };
  const eq = (g, q) => { for (const id in q.gens) q.gens[id].t = [null, null]; const u = new Set(); g.forEach(id => { q.gens[id].t = [0, 1].map(k => { if (R.genLv(q.gens[id].exp) < R.TAC_SLOT_LV[k]) return null; const l = T.filter(t => !u.has(t)); const t = l.length ? pk(l) : null; if (t) u.add(t); return t; }); }); return JSON.stringify(g.map(id => q.gens[id].t)); };
  const q = JSON.parse(JSON.stringify(p));
  for (let i = 0; i < 90; i++) { const g = B.w > 0 && i > 45 ? B.g.map(x => rnd() < .3 ? pk(own) : x) : [pk(own), pk(own), pk(own)]; if (R.trialBan(q, S, g)) continue; const t = eq(g, q); if (i > 45 && B.t && rnd() < .5 && g.join() === B.g.join()) JSON.parse(B.t).forEach((x, j) => { if (rnd() < .6) q.gens[g[j]].t = x; }); const fm = i > 45 && rnd() < .6 ? B.fm : pk(q.forms), w = wr(q, S, g, fm, 14); if (w > B.w) { const w2 = wr(q, S, g, fm, 30); if (w2 > B.w) B = { w: w2, g, fm, t: JSON.stringify(g.map(id => q.gens[id].t)) }; } }
  return B;
}
const PL = [6, 10, 13, 17, 22, 26, 32, 38], line = (i, L) => { let a = 0, b = 0; for (let s = 1; s <= NA; s++) { const p = player(L, s), S = R.storyStage(p, i), ace = R.storyAces(p, 3); let g = ace; if (S.ban) { const x = Object.keys(p.gens).filter(id => !S.ban.includes(id)).sort((u, v) => R.power(R.trialUnits(p, [v], 1000)) - R.power(R.trialUnits(p, [u], 1000))); g = []; for (const id of x) { if (g.length < 3 && R.costOf(g.concat([id])) + (2 - g.length) * 2 <= R.costMax(p)) g.push(id); } } a += wr(p, S, g, p.squads[0].fm, 60); b += best(p, S, s).w; } return [a / NA, b / NA]; };
for (let i = 0; i < R.STORY.length; i++) { const x = line(i, PL[i]), y = line(i, 30); console.log(`第 ${i + 1} 局 ${R.STORY[i].q}（k ${R.STORY[i].k}）　當時進度 Lv${PL[i]}：直接派 ${Math.round(x[0] * 100)}%、認真配 ${Math.round(x[1] * 100)}%　｜　老玩家 Lv30：直接派 ${Math.round(y[0] * 100)}%、認真配 ${Math.round(y[1] * 100)}%`); }
