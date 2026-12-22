/* 找最強隊伍與它的剋星：確認沒有無敵隊。node test/meta.js [等級] [統御上限] */
const R = require('../js/rules.js'), LV = +process.argv[2] || 25, CM = +process.argv[3] || 17, rnd = R.rng(5), ids = Object.keys(R.GEN), pick = a => a[Math.floor(rnd() * a.length)];
const pts = R.ptsOf(LV), lvT = Math.min(10, 1 + Math.floor(LV / 5));
const PT = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [.5, 0, .5, 0], [0, .5, .5, 0], [.7, 0, 0, .3], [0, .7, 0, .3]];
const units = t => { const bond = R.bondFx(t.g); return t.g.map((id, j) => R.mkUnit(id, { lv: LV, il: lvT, troops: 8000, bond, pt: PT[t.pt[j]].map(x => x * pts), tac: t.tac[j].map(x => [x, lvT]) }, j)); };
const ok = t => new Set(t.g).size === 3 && R.costOf(t.g) <= CM && new Set(t.tac.flat()).size === 6;
const rand = () => { for (;;) { const t = { g: [pick(ids), pick(ids), pick(ids)], pt: [0, 1, 2].map(() => Math.floor(rnd() * 7)), form: pick(R.FORM_IDS), tac: [0, 1, 2].map(() => [pick(R.LEARN), pick(R.LEARN)]) }; if (ok(t)) return t; } };
const mut = t => { for (;;) { const n = JSON.parse(JSON.stringify({ g: t.g, pt: t.pt, form: t.form, tac: t.tac })), k = rnd(), j = Math.floor(rnd() * 3); if (k < .28) n.g[j] = pick(ids); else if (k < .34) n.g.push(n.g.shift()); else if (k < .72) n.tac[j][rnd() < .5 ? 0 : 1] = pick(R.LEARN); else if (k < .86) n.form = pick(R.FORM_IDS); else n.pt[j] = Math.floor(rnd() * 7); if (ok(n)) return n; } };
const TR = ['平原', '農田', '森林', '丘陵', '山地', '河岸'], WX = ['sun', 'sun', 'rain', 'fog', 'east', 'snow'];
let sd = 1;
const duel = (a, b, n) => { let w = 0; a.u = a.u || units(a); b.u = b.u || units(b); for (let i = 0; i < n; i++) { const f = i & 1, r = R.battle(f ? b.u : a.u, f ? a.u : b.u, sd += 7919, { form: f ? [b.form, a.form] : [a.form, b.form], terr: pick(TR), wx: pick(WX), fast: true }); w += r.draw ? .5 : (r.win ? !f : f) ? 1 : 0; } return w / n; };
const vs = (t, P, n) => P.reduce((a, p) => a + duel(t, p, n), 0) / P.length;
const nm = t => t.g.map((g, j) => `${R.GEN[g].n}(${t.tac[j].map(x => R.TAC[x].n).join('+')})`).join('／') + `［${R.FORMS[t.form].n}］統御${R.costOf(t.g)}`;
const climb = (t, P, it, n) => { let b = vs(t, P, n); for (let i = 0; i < it; i++) { const m = mut(t), v = vs(m, P, n); if (v > b) { t = m; b = vs(m, P, n * 2); } } t.wr = b; return t; };
let pool = Array.from({ length: 30 }, rand); const t0 = Date.now();
for (let g = 0; g < 4; g++) { const next = []; for (let i = 0; i < 12; i++) next.push(climb(i < 6 && g ? pool[i] : rand(), pool.slice(0, 16), 110, 2)); next.sort((a, b) => b.wr - a.wr); pool = next.concat(pool).slice(0, 24); console.log(`第 ${g + 1} 代 最強 ${(next[0].wr * 100).toFixed(0)}%`, ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
const top = pool.slice(0, 8); top.forEach(t => t.m = vs(t, pool.slice(0, 16), 20)); top.sort((a, b) => b.m - a.m);
top.slice(0, 5).forEach(t => console.log((t.m * 100).toFixed(0) + '%', nm(t)));
// 剋星：針對最強隊爬山
const best = top[0]; let c = null; for (let k = 0; k < 4; k++) { const x = climb(rand(), [best], 160, 24); x.v = duel(x, best, 300); if (!c || x.v > c.v) c = x; }
console.log(`最強隊的剋星勝率 ${(c.v * 100).toFixed(0)}%：` + nm(c));
const use = {}; pool.slice(0, 16).forEach(t => { t.g.forEach(g => use[R.GEN[g].n] = (use[R.GEN[g].n] || 0) + 1); }); console.log('強隊常見武將', Object.entries(use).sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x.join('×')).join(' '));
const ut = {}; pool.slice(0, 16).forEach(t => { t.tac.flat().forEach(g => ut[R.TAC[g].n] = (ut[R.TAC[g].n] || 0) + 1); ut['［' + R.FORMS[t.form].n + '］'] = (ut['［' + R.FORMS[t.form].n + '］'] || 0) + 1; }); console.log('常見戰法陣形', Object.entries(ut).sort((a, b) => b[1] - a[1]).slice(0, 20).map(x => x.join('×')).join(' '));
