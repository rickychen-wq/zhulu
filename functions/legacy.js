/* 換新地圖＋測試服資料紀錄（只有伺服器會用到）
 * snapshot：把每位真人玩家在測試服投入了多少記下來，存在 admin/legacy（玩家讀不到，後台「紀錄」頁看得到）
 * relocate：換上新地圖時，幫每個人重新找主城，土地數量照舊補在主城旁邊；武將、兵器、資源全部不動 */
const R = require('./rules.js');
const sum = a => a.reduce((x, y) => x + y, 0), HOUR = 3600e3;
/** 舊地圖（28×24）的城池座標：算紀錄的時候要用 */
const OLD = { '15,11': '洛陽', '19,8': '許昌', '17,4': '鄴城', '9,9': '長安', '5,18': '成都', '14,16': '襄陽', '25,17': '建業', '17,10': '虎牢關', '7,13': '漢中', '13,13': '宛城', '21,6': '濮陽', '23,11': '下邳', '11,19': '江陵', '20,19': '柴桑', '4,10': '天水', '24,3': '北平', '27,20': '吳郡' };
const BASE = R.newPlayer('x', 'x', 'wei', [0, 0], 0).bld;
/** 蓋房子一共花了多少資源 */
const spent = p => { const o = {}; for (const id in p.bld) for (let l = BASE[id] || 0; l < p.bld[id]; l++) { const c = R.bldCost(id, l); for (const k in c) o[k] = (o[k] || 0) + c[k]; } return o; };

/** 投入分數的比重：土地、名將、武將養成、建設、試煉、兵器、戰功 */
const WEIGHT = { land: 20, star: 20, gen: 15, bld: 15, trial: 10, gear: 10, war: 10 };

exports.snapshot = (players, meta, acct, now) => {
  const L = Object.values(players).filter(p => p && p.uid && !p.ai && p.fac), land = sum(L.map(p => p.land.length)) || 1;
  const rows = L.map(p => {
    const G = Object.entries(p.gens || {}), lv = G.map(([, g]) => R.genLv(g.exp)), by = s => G.filter(([id]) => R.GEN[id] && R.GEN[id].s === s), T = p.trial && p.trial.s ? p.trial.s : {}, W = Object.values(p.gear || {}), sp = spent(p);
    const seen = p.seen || p.last || p.created, q = {}; W.forEach(g => { const z = R.GEAR[g.b] ? R.GEAR[g.b].q : 1; q[z] = (q[z] || 0) + 1; });
    return {
      uid: p.uid, a: p.alias, f: p.fac, acct: (acct || {})[p.uid] || '', made: p.created || 0, seen, days: Math.max(1, Math.ceil((seen - (p.created || seen)) / (24 * HOUR))),
      land: p.land.length, share: Math.round(p.land.length / land * 1000) / 10, city: p.land.map(k => OLD[k]).filter(Boolean),
      s5: by(5).length, s4: by(4).length, s5list: by(5).map(([id, g]) => [id, R.genLv(g.exp), g.up || 0, g.n || 1]), cards: sum(G.map(([, g]) => g.n || 1)), up: sum(G.map(([, g]) => g.up || 0)), up5: sum(by(5).map(([, g]) => g.up || 0)),
      maxLv: Math.max(1, ...lv), lvSum: sum(lv.map(x => x - 1)), exp: sum(G.map(([, g]) => g.exp || 0)), tac: Object.keys(p.tac || {}).length, tacLv: sum(Object.values(p.tac || {})),
      gear: q, gearN: W.length, gearLv: sum(W.map(g => g.l || 0)), palace: p.bld.palace, bld: sum(Object.keys(p.bld).map(k => p.bld[k] - (BASE[k] || 0))), spent: Math.round(sum(Object.values(sp))),
      res: Object.fromEntries(R.RES.map(k => [k, Math.round(p.res[k] || 0)])), coin: p.coin || 0, tokens: p.tokens || 0, tp: p.tp || 0, bp: p.bp || 0, xt: p.xt || 0, mr: p.mr || 0,
      stage: Object.keys(T).length, stars: sum(Object.values(T).map(x => +x || 0)), wins: p.wins || 0, mt: p.mt || 0
    };
  });
  // 每一項跟全服最高的人比，乘上比重加起來；最投入的人＝100
  const raw = { land: r => r.land, star: r => r.s5 * 3 + r.up5 * 2 + r.s4, gen: r => r.lvSum, bld: r => r.bld, trial: r => r.stars, gear: r => sum(Object.keys(r.gear).map(z => z * z * r.gear[z])) + r.gearLv, war: r => r.mt + r.wins * 10 };
  const top = {}; for (const k in raw) top[k] = Math.max(1, ...rows.map(raw[k]));
  rows.forEach(r => { r.part = {}; for (const k in raw) r.part[k] = Math.round(raw[k](r) / top[k] * WEIGHT[k] * 10) / 10; r.sc = sum(Object.values(r.part)); });
  const best = Math.max(1, ...rows.map(r => r.sc)); rows.forEach(r => { r.pct = Math.round(r.sc / best * 100); r.sc = Math.round(r.sc * 10) / 10; }); rows.sort((a, b) => b.sc - a.sc);
  return { t: now, season: (meta.season || {}).name || '', speed: (meta.season || {}).speed || 1, land, n: rows.length, weight: WEIGHT, rows };
};

/** 回傳 { map }；players 會直接被改。主城先排好，再輪流一人一格往外拿地，誰都不會被圍死 */
exports.relocate = (players, now, rnd) => {
  const map = { t: {} }, L = Object.values(players).filter(p => p && p.uid && p.fac).sort((a, b) => (a.ai ? 1 : 0) - (b.ai ? 1 : 0) || (b.land || []).length - (a.land || []).length), st = [];
  for (const p of L) {
    const n = (p.land || []).length, home = R.pickHome(p.fac, map, rnd), old = p.home; p.home = home; p.land = [];
    map.t[R.key(...home)] = Object.assign({ o: p.uid, f: p.fac, a: p.alias, h: 1 }, p.ai ? {} : { np: now + 24 * HOUR });
    p.squads.forEach(s => { Object.assign(s, { st: 'home', m: null, back: 0, ok: false, at: null, amb: false, arr: 0 }); });
    p.foes = {}; p.fi = {}; p.poi = {}; delete p.hm; delete p.fk; if (p.ai) p.aiNext = now + Math.floor(rnd() * 6 * 60e3);
    st.push({ p, want: Math.min(n, R.landMax(p)), seen: new Set([R.key(...home)]), q: [home], old });
  }
  for (let go = true, g = 0; go && g < 200; g++) {
    go = false;
    for (const s of st) {
      if (s.p.land.length >= s.want) continue;
      while (s.q.length) {
        // 從已經有的地往外找一格：先近後遠、不拿城池和特別地點（留著自己打）
        const c = s.q[0], x = R.nbrs(...c).find(h => { const k = R.key(...h); if (s.seen.has(k)) return false; s.seen.add(k); const t = R.tile(...h); return !t.no && !t.city && !t.poi && !map.t[k]; });
        if (!x) { s.q.shift(); continue; }
        const k = R.key(...x); map.t[k] = { o: s.p.uid, f: s.p.fac, a: s.p.alias }; s.p.land.push(k); s.q.push(x); go = true; break;
      }
    }
  }
  return { map };
};
