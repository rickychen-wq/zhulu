/* 人心：配對、套話、分贓、邸報、吹牛、三路的規則測試。node test/mind.test.js [印幾天的邸報] */
const R = require('../js/rules.js'), assert = require('assert'), SHOW = +process.argv[2] || 0, H = 3600e3;
const NM = ['ADMIN', '阿傑', '小明', '夜行者', '王大錘', '陳同學', '林沖', '不想寫作業', '諸葛村夫', '喵喵大帝', '赤壁孤狼', '三國第一帥', '半夜偷家', '早餐店阿姨', '吃貨', '不要打我', '路過', '小白', '張三', '李四'];
const T0 = Date.parse('2027-01-05T07:00:30+08:00'), META = { mind: { paper: 1, spoil: 1, trap: 1, bluff: 1, lane: 1 }, log: [] };
const mk = (i, now) => ({ uid: 'u' + i, alias: NM[i], fac: ['wei', 'shu', 'wu'][i % 3], land: Array.from({ length: 5 + i }, (_, k) => k + ',1'), mt: 100 * i, wins: i, coin: 0, seen: now, gens: {}, squads: [{ g: ['guanyu'] }], bld: { palace: 3 + (i % 5) } });
const chat = () => ({ m: [] }), ctxOf = (o, now, p, rnd) => Object.assign({ now, p, meta: META, others: {}, rnd, notes: [], reports: [], chat: chat() }, o);
let seed = 1; const say = (p, x, mx) => R.miCaught(mx, p.uid, x, now => now);
for (const N of [2, 3, 4, 5, 8, 13, 20]) {
  const rnd = R.rng(N * 977 + 5), all = {}; for (let i = 0; i < N; i++) { const p = mk(i, T0); all[p.uid] = p; } let mw = null, mx = null; const byes = {};
  for (let d = 0; d < 12; d++) {
    const now = T0 + d * 24 * H, day = R.miDay(now); assert.equal(day, new Date(now + 8 * H).toISOString().slice(0, 10)); Object.values(all).forEach(p => { p.seen = now - 3 * H; if (d) { const k = Math.floor(rnd() * 6); for (let z = 0; z < k; z++) p.land.push('x' + d + z + p.uid); p.mt += Math.floor(rnd() * 400); p.wins += Math.floor(rnd() * 5); } });
    const before = mx, o = R.miMorning({ all, mw, mx, meta: META, now, rnd }); mw = o.mw; mx = o.mx; assert.equal(mw.no, d + 1); const us = Object.keys(mw.w); assert.equal(us.length, N);
    // 分贓：每個人剛好出現一次；單數輪空一位，而且不會連兩天
    const flat = mx.pr.flat().filter(Boolean); assert.equal(new Set(flat).size, N); assert.equal(flat.length, N); const bye = mx.pr.find(x => !x[1]); assert.equal(!!bye, N % 2 === 1); if (bye && N > 3) { assert.notEqual(bye[0], byes.last, '連兩天輪空'); byes.last = bye[0]; }
    if (N > 5 && before) for (const [a, b] of mx.pr) if (b) assert(!before.pr.some(x => x.includes(a) && x.includes(b)), '跟昨天同一個人');
    // 套話：繞一圈，每個人身上剛好有一個人；詞不重複
    if (N > 2) { const v = Object.values(mx.tg).map(t => t.v); assert.equal(new Set(v).size, N); for (const h in mx.tg) assert.notEqual(mx.tg[h].v, h); assert.equal(new Set(Object.values(mx.tg).map(t => t.w)).size, N); } else assert.deepEqual(mx.tg, {});
    if (N > 2) { assert(mw.pa, `${N} 人第 ${d + 1} 天沒有邸報`); const z = mw.pa.it.length; assert(z === 4 || z === 3 && N < 5, z + ' 則'); assert.equal(new Set(mw.pa.it.map(x => x.x)).size, z, '兩則一樣 ' + JSON.stringify(mw.pa.it)); assert(mx.ans >= 0 && mx.ans < z); assert.equal(mw.pa.ans, null); assert(mw.pa.it.every(x => !/undefined|NaN|null|某人/.test(x.x)), JSON.stringify(mw.pa.it)); if (SHOW && d < SHOW && N >= 8) console.log(`${N} 人第 ${d + 1} 天`, mw.pa.it.map((x, i) => (i === mx.ans ? '【假】' : '') + x.x)); } else assert.equal(mw.pa, null);
    for (const p of Object.values(all)) { assert.equal(R.miDeal(p, mw, mx), true); assert.equal(R.miDeal(p, mw, mx), false, '同一天不能發兩次'); assert.equal(p.mi.d, day); assert(!p.mi.t || !('ans' in p.mi)); }
    // 白天：選擇、猜邸報、聊天、指認
    const t1 = now + 5 * H; for (const p of Object.values(all)) {
      const c = ctxOf({ mx, mw }, t1, p, rnd), r = rnd(); if (p.mi.s && r < .85) R.ops.mindSplit(c, { c: rnd() < .45 ? 'g' : 's' }); else if (!p.mi.s) assert.throws(() => R.ops.mindSplit(c, { c: 's' }));
      if (N > 2 && rnd() < .8) { R.ops.mindPaper(c, { i: Math.floor(rnd() * 4) }); assert.throws(() => R.ops.mindPaper(c, { i: 0 }), /蓋下去/); }
    }
    if (N > 2) for (const p of Object.values(all)) {
      if (rnd() < .3) { const h = Object.keys(mx.tg).find(u => mx.tg[u].v === p.uid), w = mx.tg[h].w; assert.equal(R.miCaught(mx, p.uid, '今天天氣不錯啊', t1), /天氣/.test(w) ? h : null); if (mx.tg[h].x) continue; const got = R.miCaught(mx, p.uid, `我想要 ${w[0]} ${w.slice(1)}！`, t1); assert.equal(got, h); const c = ctxOf({ mx, mw }, t1, p, rnd), hp = all[h], c0 = hp.coin; R.miSpring(c, h, hp); assert.equal(hp.coin, c0 + R.MI.trap); assert.equal(hp.mi.t.x, 1); assert.equal(p.mi.h, h); assert.equal(c.chat.m.length, 1); assert.equal(R.miCaught(mx, p.uid, w, t1), null, '中過就不會再中'); assert.throws(() => R.ops.mindSeen(ctxOf({ mx, mw, others: all }, t1, p, rnd), { u: h }), /已經中計/); }
      else if (rnd() < .5) { const h = Object.keys(mx.tg).find(u => mx.tg[u].v === p.uid), right = rnd() < .5, u = right ? h : us.find(x => x !== h && x !== p.uid); if (!u) continue; const c = ctxOf({ mx, mw, others: all }, t1, p, rnd), c0 = p.coin, r = R.ops.mindSeen(c, { u }); assert.equal(r.ok, right && mx.tg[h].x === 2 || false); if (r.ok) { assert.equal(p.coin, c0 + R.MI.seen); assert.equal(all[h].mi.t.x, 2); assert.equal(R.miCaught(mx, p.uid, mx.tg[h].w, t1), null, '被識破就作廢'); } assert.throws(() => R.ops.mindSeen(c, { u }), /指認過/); }
    }
    // 晚上九點
    const t2 = R.miShow(now) + 30e3, sum0 = Object.values(all).reduce((a, p) => a + p.coin, 0); let want = 0; for (const p of Object.values(all)) assert.throws(() => R.ops.mindSplit(ctxOf({}, t2, p, rnd), { c: 's' }));
    for (const [a, b] of mx.pr) { if (b) { const v = R.miSplit(all[a].mi.c || 'n', all[b].mi.c || 'n'); want += v[0] + v[1]; } assert.equal(R.miClose(all[a], b && all[b], mx), true); assert.equal(R.miClose(all[a], b && all[b], mx), false, '結過不能再結'); }
    for (const p of Object.values(all)) if (p.mi.a != null && p.mi.a === mx.ans) want += R.MI.paper; assert.equal(Object.values(all).reduce((a, p) => a + p.coin, 0) - sum0, want);
    R.miNight(mw, mx, Object.values(all), t2); if (mw.pa) assert.equal(mw.pa.ans, mx.ans); for (const p of Object.values(all)) { const x = R.miPush(p, mw); if (x) assert(!/undefined|null/.test(x.title + x.body), JSON.stringify(x)); R.ops.mindLook(ctxOf({}, t2, p, rnd)); assert.deepEqual(R.miTodo(p, META, t2), {}); }
    assert(JSON.stringify(mw).length < 9000, '大家看得到的那份太大'); assert(!JSON.stringify(mw).includes('"tg"') && !JSON.stringify(mw).includes('"pr"'), '不能把祕密放出去');
    mx.ev.push({ k: 'br', a: us[0], b: us[1], cl: 24000, lie: 1, db: rnd() < .5 ? 1 : 0 }, { k: 'ln', a: us[1], b: us[0], x: 5, y: 2, n: 3 });
  }
}
// 吹牛
assert.deepEqual(R.bluffMor(1, 0), [0, -12]); assert.deepEqual(R.bluffMor(1, 1), [-15, 0]); assert.deepEqual(R.bluffMor(0, 1), [0, -8]); assert.deepEqual(R.bluffMor(0, 0), [0, 0]);
// 三路：隨便打 300 場，包含逾時、認輸
{
  const rnd = R.rng(77); let end = 0, quit = 0, late = 0; const d = R.lnRoll(null, T0), P = [mk(0, T0), mk(1, T0)], all = { u0: P[0], u1: P[1] }; let now = T0;
  const act = (s, a) => { const c = Object.assign(ctxOf({ ln: d }, now, P[s], rnd), { others: { ['u' + (1 - s)]: P[1 - s] } }); return R.ops.lane(c, a); }, put = () => { const o = [0, 0, 0]; for (let i = 0; i < 12; i++) o[Math.floor(rnd() * 3)]++; return o; };
  for (let g = 0; g < 300; g++) {
    now += 3600e3; R.lnRoll(d, now); const c0 = P[0].coin + P[1].coin, { id } = act(0, { k: 'ask', u: 'u1' }); assert.equal(P[1].inv.id, id); assert.throws(() => act(0, { k: 'ask', u: 'u1' }), /沒打完/); if (rnd() < .1) { act(1, { k: 'no', id }); assert(!d.r[id]); assert(!P[1].inv); continue; } act(1, { k: 'ok', id }); assert(!P[1].inv); const x = d.r[id];
    for (let k = 0; k < 40 && x.ph !== 'end'; k++) {
      now += 5000; if (rnd() < .03) { act(rnd() < .5 ? 0 : 1, { k: 'quit', id }); quit++; break; }
      if (rnd() < .08) { assert.deepEqual(act(0, { k: 'late', id }), { wait: 1 }); now = x.dl + 2000; const one = rnd() < .5 ? 0 : 1; if (rnd() < .7) { if (x.ph === 'say') act(one, { k: 'say', id, v: 1 }); else act(one, { k: 'put', id, n: x.r, p: put() }); } if (x.ph !== 'end') act(one, { k: 'late', id }); late++; continue; }
      if (x.ph === 'say') { act(0, { k: 'say', id, v: Math.floor(rnd() * 3) }); act(1, { k: 'say', id, v: Math.floor(rnd() * 3) }); }
      if (x.ph === 'put') { const r = x.r; assert.throws(() => act(0, { k: 'put', id, n: r, p: [5, 5, 5] })); assert.throws(() => act(0, { k: 'put', id, n: r, p: [13, -1, 0] })); act(0, { k: 'put', id, n: r, p: put() }); assert(!JSON.stringify(d).includes('"ln"')); assert.throws(() => act(0, { k: 'put', id, n: r, p: put() }), /已經佈好/); act(1, { k: 'put', id, n: r, p: put() }); }
    }
    assert.equal(x.ph, 'end', JSON.stringify(x)); end++; assert(x.w === 0 || x.w === 1); if (!x.why) { assert(x.f[x.w] >= 5); assert(x.f[1 - x.w] < x.f[x.w]); } assert(P[0].coin + P[1].coin - c0 <= R.MI.lane);
  }
  const r = d.rec; assert.equal(r.u0.w + r.u0.q + 0, end); console.log(`三路 ${end} 場打完，認輸 ${quit}、逾時 ${late}，紀錄`, JSON.stringify(r));
}
console.log('人心規則測試通過');
