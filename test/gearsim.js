/* 兵器強度：同樣兩隊，一隊穿兵器、一隊沒穿，看勝率；也看哪些神器、套裝太強或太弱。node test/gearsim.js */
const R = require('../js/rules.js'), ids = Object.keys(R.GEN), rnd = R.rng(77), pick = a => a[Math.floor(rnd() * a.length)], G = R.GEAR;
const mage = id => R.GEN[id].st[1] > R.GEN[id].st[0];
function team(lv) { let g; do { g = [pick(ids), pick(ids), pick(ids)]; } while (new Set(g).size < 3 || R.costOf(g) > 17); const T = R.LEARN.slice().sort(() => rnd() - .5); return { g, tac: g.map((_, j) => [[T[j * 2], 6], [T[j * 2 + 1], 6]]), lv }; }
const q = lv => R.ptsOf(lv), pt = id => (id = Math.round, 0);
function units(t, gear, tr) { const bond = R.bondFx(t.g), P = q(t.lv), a = Math.round(P * .6); return t.g.map((id, j) => R.mkUnit(id, { lv: t.lv, il: 6, pt: mage(id) ? [0, a, P - a, 0] : [a, 0, P - a, 0], tac: t.tac[j], troops: tr || 7000, bond, gear: gear ? gear(id, j) : null }, j)); }
/** 幫一位武將配一套：kind＝loose1..3、set、art */
function kit(kind, l) {
  return id => {
    const p = { gens: { [id]: { eq: [] } }, gear: {} }, best = (s, f) => R.GEAR_IDS.filter(b => G[b].s === s && f(G[b])).sort((x, y) => R.gearScore({ b: y, l: 0 }, id) - R.gearScore({ b: x, l: 0 }, id))[0];
    R.SLOTS.forEach((s, i) => { let b; if (kind === 'art') b = i < 4 && G['s_' + id] && G['s_' + id].s === s ? 's_' + id : best(s, x => x.q === 4 || (x.q === 5 && !x.vf)); else if (kind === 'set') { const S = ['hubao', 'xianzhen', 'xiandeng', 'bazhen', 'qingnang', 'tiebi', 'yexing', 'junhun']; const k = mage(id) ? (['huatuo', 'huangyueying', 'liubei'].includes(id) ? 'qingnang' : 'bazhen') : R.GEN[id].tp === 'arc' ? 'xiandeng' : R.GEN[id].tp === 'cav' ? 'hubao' : 'xianzhen'; b = `${k}_${s}`; } else b = best(s, x => x.q === +kind.slice(5)); const it = { b, l }; if (G[b].own) it.s = l >= 15 ? 5 : l >= 10 ? 3 : 1; const n = R.affSlots(it); it.x = []; const K = mage(id) ? ['int', 'def', 'mi'] : ['atk', 'def', 'mw']; for (let k = 0; k < n; k++) { const [a, c] = R.AFF[K[k]]; it.x.push([K[k], K[k] === 'mi' || K[k] === 'mw' ? (a + c) / 2 : (a + c) / 2]); } p.gear['e' + i] = it; p.gens[id].eq[i] = 'e' + i; });
    return R.gearOf(p, id);
  };
}
const WX = ['sun', 'rain', 'fog', 'east', 'snow'];
function run(ga, gb, lv, n, tb) { let w = 0, d = 0; for (let i = 0; i < n; i++) { const t = team(lv), f = [pick(R.FORM_IDS), pick(R.FORM_IDS)], s = i % 2, A = units(t, s ? gb : ga, s ? tb : 0), B = units(t, s ? ga : gb, s ? 0 : tb), r = R.battle(A, B, i * 7919 + 3, { form: f, wx: pick(WX), terr: '平原', night: rnd() < .4, fast: true }); if (r.draw) d++; else if (r.win === !s) w++; } return [(w / n * 100).toFixed(0) + '%', '僵持' + (d / n * 100).toFixed(0) + '%']; }
if (require.main === module) {
  console.log('基準（兩邊都沒兵器）', run(null, null, 30, 3000).join(' '));
  for (const [n, k, l] of [['散件凡品 +0', 'loose1', 0], ['散件精良 +5', 'loose2', 5], ['散件稀有 +5', 'loose3', 5], ['稀有 +10', 'loose3', 10], ['套裝 +5', 'set', 5], ['套裝 +10', 'set', 10], ['神器＋套裝 +10', 'art', 10], ['神器五星＋ +15', 'art', 15]]) console.log(n.padEnd(12, '　'), 'Lv30 對沒穿的', run(kit(k, l), null, 30, 2500).join(' '), '｜對方兵多 30%', run(kit(k, l), null, 30, 2000, 9100)[0], '｜多 60%', run(kit(k, l), null, 30, 2000, 11200)[0], '｜Lv45', run(kit(k, l), null, 45, 1500)[0]);
}
module.exports = { team, units, kit, run, mage };
