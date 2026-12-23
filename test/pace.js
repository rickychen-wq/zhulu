/* 進度模擬：四種玩家（很勤、認真、普通、偶爾）照真實作息上線蓋房子、佔地、補兵，看幾天蓋到幾級、卡在哪裡。
 * 用的是遊戲真正的規則（產量、軍糧、花費、時間、倉庫上限）。
 * node test/pace.js [天數] */
const R = require('../js/rules.js'), DAYS = +process.argv[2] || 28, HOUR = 3600e3, SPEED = 20, V = process.argv.includes('-v');
const T0 = Date.parse('2026-12-28T17:00:00+08:00');
/* 每天幾點上線（週一到週五／假日） */
const every = (a, b, s) => { const o = []; for (let h = a; h <= b + 1e-9; h += s) o.push(h); return o; };
const TYPES = {
  很勤: { wd: [7.3, 10, 12.2, 15, 16.5].concat(every(17.5, 23.5, .5)), we: every(9, 23.5, .5), land: 4 },
  認真: { wd: [7.3, 12.2, 17.5, 19, 20.5, 22, 23.3], we: every(10, 23, 1.5), land: 4 },
  普通: { wd: [12.2, 18, 21, 23], we: [11, 15, 19, 22], land: 4 },
  偶爾: { wd: [21.5], we: [14, 21.5], land: 5 }
};
const W = { store: .9, farm: 1, lumber: .95, mine: .9, quarry: .9, barracks: 1, drill: 1, relay: .55, wall: .5, strat: .4, spy: .3 };
const out = {};
for (const ty in TYPES) {
  const Y = TYPES[ty], home = R.pickHome('wei', { t: {} }, R.rng(5)), p = R.newPlayer('u', '測試員', 'wei', home, T0), near = [];
  for (let r = 0; r < R.ROWS; r++) for (let c = 0; c < R.COLS; c++) { const t = R.tile(c, r); if (!t.no && !t.city) near.push([R.key(c, r), t.lv, R.way(home, [c, r])]); }
  near.sort((a, b) => a[2] - b[2] || b[1] - a[1]);
  // 教學結束的樣子
  Object.assign(p.bld, { palace: Math.max(3, p.bld.palace), farm: 2, lumber: 2, mine: 1, quarry: 1, store: 1, barracks: 1, drill: 1 });
  for (const r of R.RES) p.res[r] = 8000;
  let idle = 0, q0 = T0, blocked = { store: 0, res: 0, q: 0 }, spent = { 糧: 0, 木: 0, 鐵: 0, 石: 0 }, made = { 糧: 0, 木: 0, 鐵: 0, 石: 0 }, waste = 0, starve = 0, rows = [];
  const slots = []; for (let d = 0; d < DAYS; d++) { const day = new Date(T0 + d * 864e5 + 8 * HOUR), w = day.getUTCDay(), base = Date.parse(day.toISOString().slice(0, 10) + 'T00:00:00+08:00'); for (const h of (w === 0 || w === 6 ? Y.we : Y.wd)) if (base + h * HOUR >= T0) slots.push(base + h * HOUR); }
  let dayN = -1; const WK = [];
  for (const now of slots) {
    const rt = R.prod(p), dh = Math.max(0, now - (p._l || T0)) / HOUR * SPEED; p._l = now; const wk = Math.min(3, Math.floor((now - T0) / 864e5 / 7)); for (const r of R.RES) { made[r] += rt[r] * dh; (WK[wk] = WK[wk] || { m: 0, s: 0 }).m += rt[r] * dh; } R.settle(p, now, SPEED); if (p.starve) starve++;
    for (const r of R.RES) if (p.res[r] >= R.cap(p) * .999) waste++;
    // 佔地：一次上線打幾塊，等級跟主城府走
    for (let k = 0; k < Y.land && R.landN(p) < R.landMax(p); k++) { const mx = 1 + p.bld.palace * .5, n = near.find(x => x[1] <= mx && !p.land.includes(x[0])); if (n) p.land.push(n[0]); }
    // 編滿部隊、打仗損失三成要補
    const sl = R.squadSlots(p), cap = R.troopCap(p); p.squads.forEach((s, i) => { if (i < sl) { if (!s.g[0]) s.g = ['guanyu', 'zhangfei', 'liubei']; const need = i < 2 ? cap * 3 * .3 * Y.land / 2 : cap * 3 - s.tr.reduce((a, b) => a + b, 0), g = Math.min(need * R.REFILL.糧, p.res.糧 * .4), k = g / (need * R.REFILL.糧 || 1); p.res.糧 -= g; p.res.木 = Math.max(0, p.res.木 - need * R.REFILL.木 * k); spent.糧 += g; if (k > .99) s.tr = [cap, cap, cap]; } });
    // 蓋房子：先看主城府，再照比例補最落後的
    while (p.queue.length < R.QUEUE) {
      const pal = p.bld.palace, c = Object.keys(W).filter(id => !p.queue.some(q => q.id === id) && p.bld[id] < R.bldMax(p, id)).map(id => [id, p.bld[id] / W[id]]).sort((a, b) => a[1] - b[1]);
      let list = c.map(x => x[0]); if (pal < 20 && !p.queue.some(q => q.id === 'palace')) { const low = c.length ? c[0][1] : 99; if (low >= pal - 1.5) list.unshift('palace'); else list.splice(3, 0, 'palace'); }
      const id = list.find(x => { const k = R.bldCost(x, p.bld[x]); return R.RES.every(r => p.res[r] >= k[r]); }); if (!id) { if (list[0]) blocked[R.storeFor(p, R.bldCost(list[0], p.bld[list[0]])) > p.bld.store ? 'store' : 'res']++; break; }
      const k = R.bldCost(id, p.bld[id]); for (const r of R.RES) { p.res[r] -= k[r]; spent[r] += k[r]; const w = Math.min(3, Math.floor((now - T0) / 864e5 / 7)); if (WK[w]) WK[w].s += k[r]; } const dur = R.bldSec(id, p.bld[id], p) * 1000 / SPEED; p.queue.push({ id, to: p.bld[id] + 1, start: now, end: now + dur }); if (dur < 60e3) { R.settle(p, now + dur, SPEED); p.last = now; }
    }
    if (p.queue.length < 2) idle++;
    const d = Math.floor((now - T0 + 17 * HOUR) / 864e5); if (d !== dayN) { dayN = d; rows.push([d + 1, p.bld.palace, Math.round(Object.keys(W).filter(x => x !== 'drill').reduce((a, x) => a + p.bld[x], 0) / 10 * 10) / 10, p.land.length, R.landMax(p), Math.round(p.res.木 / R.cap(p) * 100)]); } else rows[rows.length - 1] = [d + 1, p.bld.palace, Math.round(Object.keys(W).filter(x => x !== 'drill').reduce((a, x) => a + p.bld[x], 0) / 10 * 10) / 10, p.land.length, R.landMax(p), Math.round(p.res.木 / R.cap(p) * 100)];
  }
  out[ty] = rows; const pr = R.prod(p);
  console.log(`【${ty}】第 1、2、3、5、7、10、14、21、28 天（主城府／其他平均／領地）：` + [1, 2, 3, 5, 7, 10, 14, 21, 28].map(d => rows.filter(x => x[0] <= d).pop()).filter(Boolean).map(x => `${x[1]}/${x[2]}/${x[3]}`).join('  '));
  console.log(`   最後 ${JSON.stringify(p.bld).replace(/"/g, '')}　每小時產量 ${R.RES.map(r => Math.round(pr[r] * SPEED / 1000) + 'k').join('/')}　吃糧 ${Math.round(R.upkeep(p) * SPEED / 1000)}k　上限 ${Math.round(R.cap(p) / 1000)}k　佇列有空 ${idle}/${slots.length}　卡資源 ${blocked.res}　卡倉庫 ${blocked.store}　斷糧 ${starve}　滿倉 ${waste}　每週蓋房子用掉產量的 ${WK.map(x => Math.round(x.s / x.m * 100) + '%').join('、')}`);
  if (V) console.log(rows.map(x => x.join(':')).join(' '));
}
