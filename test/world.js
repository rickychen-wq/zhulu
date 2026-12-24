/* 世界模擬：9 位假玩家（各國 3 位，有的很勤勞有的很懶）＋AI 諸侯，跑好幾天，看平衡、攻擊次數、有沒有錯。
 * node test/world.js [天數] [種子] [每國幾位真人，預設 3] */
const R = require('../js/rules.js'), DAYS = +process.argv[2] || 5, SEED = +process.argv[3] || 7, rnd = R.rng(SEED), MIN = 60e3, HOUR = 3600e3;
let now = Date.parse('2026-12-28T07:00:00+08:00'); const t0 = now;
const map = { t: {} }, live = { m: {} }, meta = { count: { wei: 0, shu: 0, wu: 0 }, aliases: {}, season: { id: 's1', n: 1, start: now, end: now + 28 * 864e5, speed: 20, siegeAlways: false } }, S = meta.season, P = {};
const NH = +process.argv[4] || 3, HUM = Array.from({ length: NH }, (_, j) => j).flatMap(j => ['wei', 'shu', 'wu'].map((f, i) => ({ uid: `u${i}${j}`, f, gap: [15, 45, 150][j % 3], ty: ['mad', 'fox', 'wall'][j % 3] })));
const base = (uid, p) => ({ now, speed: S.speed, season: S, uid, p, map, live, meta, others: P, rnd, reports: [], bench });
let bench = { pal: 3, lv: 3, bar: 2, tl: 1, land: 3, u: {} };
for (const h of HUM) { const c = base(h.uid, null); c.meta = meta; R.ops.register(c, { alias: '玩家' + h.uid, fac: h.f }); P[h.uid] = c.p; c.p.seen = now; c.p.aiNext = now + rnd() * 30 * MIN; }
const st = { hit: {}, lost: {}, def: {}, raided: {}, rep: 0, amb: 0, turns: 0, ms: 0, err: 0, say: [] , aiLost: 0, aiAtk: 0, warn: 0, fall: [], siege: { w: 0, l: 0 }, rally: 0, join: 0 };
const isH = u => u[0] === 'u';
function fill() { bench = R.benchOf(P, now, S); const have = Object.values(P).filter(p => p.ai).map(p => p.ai.id); for (const p of R.lordFill({ map, now, rnd, count: meta.count, have, bench })) P[p.uid] = p; }
for (; now < t0 + DAYS * 864e5; now += MIN) {
  if ((now - t0) % (30 * MIN) === 0) fill();
  for (const m of Object.values(live.m)) if (m.ph === 'go' && m.t1 <= now) {
    const p = P[m.u], own = map.t[R.key(...m.to)]; R.settle(p, now, S.speed); if (own && P[own.o]) R.settle(P[own.o], now, S.speed);
    const c = base(m.u, p); R.ops.resolve(c, { id: m.id }); R.ops.cleanLive(c);
    for (const { uid, r } of c.reports) if (isH(uid)) { if (r.kind === 'lost' || (r.kind === 'defend' && !r.dwin && r.taken)) st.lost[uid] = (st.lost[uid] || 0) + 1; if (r.kind === 'defend' && r.dwin) st.def[uid] = (st.def[uid] || 0) + 1; if (r.kind === 'raided' && r.win) st.raided[uid] = (st.raided[uid] || 0) + 1; }
    for (const e of c.wlog || []) { if (e.k === 'fall') { st.fall.push(`${new Date(now + 8 * HOUR).toISOString().slice(5, 16).replace('T', ' ')} ${e.c} → ${R.FAC_NAME[e.f]} ${e.a}（${e.top.map(x => x[0] + x[2] + '%').join(' ')}）`); } }
    if (R.tile(...m.to).city && c.reports[0]) st.siege[c.reports[0].r.win ? 'w' : 'l']++;
    const a = c.reports[0]; if (a) { st.rep++; if (a.r.gar && a.r.gar.amb && !a.r.win) st.amb++; if (!isH(m.u) && own && isH(own.o)) st.aiAtk++; if (isH(m.u) && own && !isH(own.o) && a.r.win) st.aiLost++; }
  }
  R.ops.cleanLive({ now, live });
  for (const ra of R.rallies(live, null, now)) { if (!ra._c) { ra._c = 1; st.rally++; } if (!R.rallyWantsAI(ra, now)) continue; for (const p of Object.values(P).filter(x => x.ai && x.fac === ra.f && !ra.us[x.uid]).sort(() => rnd() - .5)) { if (!R.rallyWantsAI(ra, now)) break; R.settle(p, now, S.speed); if (R.aiRally(base(p.uid, p), ra)) st.join++; } }
  const h = new Date(now + 8 * HOUR).getUTCHours();
  for (const p of Object.values(P)) {
    if (p.aiNext > now) continue; const H = isH(p.uid) && HUM.find(x => x.uid === p.uid);
    if (H && (h < 7 || h >= 24 || (h >= 8 && h < 12) || (h >= 13 && h < 17))) { p.aiNext = now + 30 * MIN; continue; }
    R.settle(p, now, S.speed); if (H) { p.seen = now; p.ai = { id: 'x', ty: H.ty, k: 2, arr: p._arr || 0 }; }
    const c = base(p.uid, p), t = process.hrtime.bigint(), was = c.bench; if (H) c.bench = Object.assign({}, bench, { pal: 20, u: bench.u, lv: 1, tl: bench.tl + 1 });
    try { const o = R.aiTurn(c); st.turns++; if (process.env.V) for (const x of o) console.log(new Date(now + 8 * HOUR).toISOString().slice(5, 16), p.alias, JSON.stringify(x)); } catch (e) { st.err++; console.log(e); process.exit(1); }
    st.ms += Number(process.hrtime.bigint() - t) / 1e6; if (c.say) st.say.push(`[${c.say.f}] ${c.say.m.a}：${c.say.m.x}`);
    if (H) { p._arr = p.ai.arr; delete p.ai; p.aiNext = now + H.gap * MIN * (0.6 + rnd() * 0.8); }
  }
  if ((now - t0) % (24 * HOUR) === 23 * HOUR) {
    const L = Object.values(P), f = R.natScore(map);
    console.log(`第 ${Math.floor((now - t0) / 864e5) + 1} 天 平均主城府 ${bench.pal} 等級 ${bench.lv.toFixed(1)}｜玩家 ` + L.filter(p => isH(p.uid)).map(p => `${p.uid}:${p.land.length}地/府${p.bld.palace}/${Math.round(Math.max(...p.squads.map((s, i) => s.g[0] ? R.power(R.squadUnits(p, i, true)) : 0)) / 1000)}k`).join(' '));
    console.log('   諸侯 ' + L.filter(p => !isH(p.uid)).map(p => `${p.alias}${p.land.length}/府${p.bld.palace}/${Math.round(Math.max(...p.squads.map((s, i) => s.g[0] ? R.power(R.squadUnits(p, i, true)) : 0)) / 1000)}k`).join(' ') + `｜國家分數 ${JSON.stringify(f)} 佔地 ${Object.keys(map.t).length}`);
    { const c = { wei: [0, 0, 0, 0], shu: [0, 0, 0, 0], wu: [0, 0, 0, 0] }, l = { wei: 0, shu: 0, wu: 0 }; for (const k in map.t) { const o = map.t[k], t = R.tile(...R.unkey(k)); if (o.h) continue; l[o.f]++; if (t.city) c[o.f][t.city.lv]++; } console.log('   城池（縣／郡／洛陽） ' + ['wei', 'shu', 'wu'].map(x => `${R.FAC_NAME[x]} ${l[x]} 地，城 ${c[x].slice(1).join('/')}，城的分數佔 ${Math.round((c[x][1] * R.CITY_N[1] + c[x][2] * R.CITY_N[2] + c[x][3] * R.CITY_N[3]) * 1000 / Math.max(1, f[x]))}%`).join('；')); }
  }
}
const d = o => JSON.stringify(o);
console.log(`\n${DAYS} 天：諸侯行動 ${st.turns} 次、平均 ${(st.ms / st.turns).toFixed(1)}ms；戰報 ${st.rep}；諸侯打真人 ${st.aiAtk} 次（每人每天 ${(st.aiAtk / 9 / DAYS).toFixed(1)}）、真人搶到諸侯的地 ${st.aiLost}、中埋伏 ${st.amb}`);
console.log('真人丟地', d(st.lost), '守住', d(st.def), '被劫掠', d(st.raided));
console.log('地圖文件', Math.round(JSON.stringify(map).length / 1024), 'KB；live', Math.round(JSON.stringify(live).length / 1024), 'KB；一位諸侯', Math.round(JSON.stringify(P['ai_menghuo'] || {}).length / 1024), 'KB');
console.log(`集結 ${st.rally} 次、諸侯響應 ${st.join} 次；攻城 勝 ${st.siege.w} 敗 ${st.siege.l}；破城 ${st.fall.length} 次`); console.log(st.fall.slice(-24).join('\n')); console.log('目前城主', R.CITIES.map(x => { const o = map.t[R.key(x.c, x.r)]; return x.name + ':' + (o ? R.FAC_NAME[o.f][0] + o.a : '－'); }).join(' '));
console.log(st.say.slice(-6).join('\n'));
