/* 《逐鹿》攻城與集結。
 * 城有城防值：每打贏一場守軍削掉一截，歸零才算破城。打出最後一擊的國家拿到城，但有出力的人都照貢獻分獎勵。
 * 集結：一個人發起，同國的人加入，系統算好時間讓大家同時抵達；人越多士氣越高、對城牆的傷害越大。
 * 資料放在 world/live：ct[格子]＝{ hp, t, d:{ uid:{ a 名字, f 國家, n 傷害, h 次數 } } }，ra[id]＝集結 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, MIN = 60e3, HOUR = 3600e3, fail = m => { throw new R.Err(m); };

  /* ================= 城防 ================= */
  R.CITY_HP = [0, 120, 260, 480];
  R.CITY_REST = 20 * HOUR;      // 這麼久沒人打，城牆就修好了
  R.cityState = (live, k, now) => { const c = ((live && live.ct) || {})[k]; return c && now - c.t < R.CITY_REST ? c : null; };
  R.cityHp = (live, k, now, lv) => { const c = R.cityState(live, k, now); return c ? c.hp : R.CITY_HP[lv]; };
  /** 城牆越破，守軍越少：滿城防 100%，快破的時候剩一半 */
  R.cityThin = (live, k, now, lv) => 0.5 + 0.5 * R.cityHp(live, k, now, lv) / R.CITY_HP[lv];
  R.CITY_CAP = [0, 0.4, 0.25, 0.15];      // 一擊最多削掉幾成：縣城至少 3 擊、郡城 4 擊、洛陽 7 擊，一個人很難單吃
  /** 打贏一場削掉多少城防：看剩下的兵，集結有加成 */
  R.cityHit = (left, n, lv) => Math.min(Math.ceil(R.CITY_HP[lv] * R.CITY_CAP[lv]), Math.max(10, Math.round(left / 230 * (1 + Math.min(0.5, 0.1 * ((n || 1) - 1))))));
  R.CITY_POOL = lv => ({ coin: 1500 * lv, tp: 50 * lv, mr: 160 * lv, xt: 10 * lv, bp: 3 * lv });

  /** 打贏守城部隊之後：記貢獻、扣城防、歸零就破城 */
  R.cityStrike = (ctx, x) => {
    const { p, k, t } = x, now = ctx.now, lv = t.city.lv, hp0 = R.cityHp(ctx.live, k, now, lv), C = ctx.live.ct = ctx.live.ct || {}, c = R.cityState(ctx.live, k, now) || { d: {} };
    const hit = Math.min(hp0, R.cityHit(x.left, x.rn, lv)), me = c.d[p.uid] || { a: p.alias, f: p.fac, n: 0, h: 0 };
    me.n += hit; me.h++; c.d[p.uid] = me; c.hp = hp0 - hit; c.t = now; C[k] = c;
    const out = { hit, hp: c.hp, mx: R.CITY_HP[lv], rn: x.rn, fall: c.hp <= 0 };
    if (out.fall) { R.cityFall(ctx, x, c); delete C[k]; }
    return out;
  };
  /** 破城：換旗、分獎勵、寫進天下大事。ctx.others 要放所有出過力的人 */
  R.cityFall = (ctx, x, c) => {
    const { p, foe, k, t } = x, map = ctx.map.t, lv = t.city.lv, now = ctx.now, pool = R.CITY_POOL(lv), pl = u => u === p.uid ? p : ctx.others[u];
    if (foe) foe.land = foe.land.filter(y => y !== k);
    map[k] = { o: p.uid, f: p.fac, a: p.alias }; p.land.push(k);
    const tot = Object.values(c.d).reduce((a, y) => a + y.n, 0) || 1, top = Object.entries(c.d).map(([u, y]) => ({ u, a: y.a, f: y.f, n: y.n, h: y.h, pc: Math.round(y.n / tot * 100) })).sort((a, b) => b.n - a.n);
    ctx.touched = ctx.touched || new Set();
    for (const y of top) {
      const w = pl(y.u); if (!w) continue; const q = Math.max(0.08, y.n / tot) * (y.f === p.fac ? 1 : 0.5), got = {};      // 幫別國打掉的也有一半獎勵
      for (const r in pool) got[r] = Math.max(1, Math.round(pool[r] * q));
      if (y.pc >= 15 && y.f === p.fac) { const g = R.gearDrop({ lv: t.lv, terr: t.terr, city: lv }, ctx.rnd); if (g) got.gear = [g]; }
      const mr = got.mr; delete got.mr; R.tally(w, 'city'); R.giveReward(w, got); got.mr = R.addMerit(w, mr); ctx.touched.add(y.u);
      ctx.reports.push({ uid: y.u, r: { t: now, kind: 'fall', tile: [t.c, t.r], name: t.city.name, lv: t.lv, clv: lv, win: y.f === p.fac, city: true, f: p.fac, a: p.alias, u: p.uid, top: top.slice(0, 6), pc: y.pc, got, old: foe ? { a: foe.alias, f: foe.fac } : null } });
    }
    R.worldLog(ctx, { k: 'fall', c: t.city.name, lv, f: p.fac, a: p.alias, o: foe ? foe.fac : null, at: [t.c, t.r], top: top.slice(0, 4).map(y => [y.a, y.f, y.pc]) });
  };

  /* ================= 天下大事 ================= */
  R.WLOG = 40;
  R.worldLog = (ctx, e) => { (ctx.wlog = ctx.wlog || []).push(Object.assign({ t: ctx.now }, e)); };
  R.addLog = (meta, l) => { meta.log = (meta.log || []).concat(l).slice(-R.WLOG); return meta.log; };
  R.logText = e => {
    const F = R.FAC_NAME;
    if (e.k === 'fall') return `${F[e.f]} ${e.a} 攻破${e.c}${e.o ? `，從${F[e.o]}手中奪下` : ''}！${e.top.length > 1 ? '出力最多：' + e.top.slice(0, 3).map(x => `${x[0]} ${x[2]}%`).join('、') : ''}`;
    if (e.k === 'raid') return `${F[e.f]} ${e.a} 殺進 ${e.b} 的主城，搬走一批物資`;
    if (e.k === 'amb') return `${F[e.f]} ${e.a} 在${e.c}設伏，把 ${e.b} 打得落荒而逃`;
    if (e.k === 'rally') return `${F[e.f]} ${e.a} 號召攻打${e.c}`;
    return e.x || '';
  };

  /* ================= 集結 ================= */
  R.RALLY_MIN = [2, 5, 10, 20];
  R.RALLY_MAX = 3;              // 一國同時最多幾個
  R.rallyUnit = season => season && season.warn != null ? 6e3 : MIN;      // 示範模式一分鐘只算 6 秒
  R.rallies = (live, fac, now) => Object.values((live && live.ra) || {}).filter(x => (!fac || x.f === fac) && x.t > now).sort((a, b) => a.t - b.t);
  R.rallyOf = (live, id) => ((live && live.ra) || {})[id] || null;
  R.RALLY_MORALE = 4;
  R.canRally = (p, map, t, k) => { const o = (map.t || {})[k]; return !!(o ? o.f !== p.fac && !o.h : t.city); };
  /** 發起集結：{ to, i, min } */
  O.rally = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色');
    const to = [(a.to || [])[0] | 0, (a.to || [])[1] | 0], i = a.i | 0, k = R.key(...to), t = R.tile(...to), L = ctx.live, own = (ctx.map.t || {})[k], s = p.squads[i], mins = R.RALLY_MIN.includes(+a.min) ? +a.min : 5;
    if (!s || !s.g[0]) fail('先選一隊帶頭');
    if (!R.canRally(p, ctx.map, t, k)) fail('集結只能打城池，或敵國的土地');
    if (!R.frontier(p, ctx.map).has(k)) fail('只能集結打和你（或相連的同國盟友）領地相鄰的地方');
    const act = R.rallies(L, p.fac, ctx.now);
    if (act.some(x => x.k === k)) fail('同國已經有人在集結打這裡，直接加入就好');
    if (act.some(x => x.u === p.uid)) fail('你發起的集結還沒出發，一次只能一個');
    if (act.length >= R.RALLY_MAX) fail(`${R.FAC_NAME[p.fac]}同時最多 ${R.RALLY_MAX} 個集結`);
    const need = R.marchPlan(p, i, to, ctx.now).sec * 1000 / ctx.speed + 2500, at = Math.round(ctx.now + Math.max(mins * R.rallyUnit(ctx.season), need, own ? R.warnMs(R.isAI(own.o), false, ctx.season) : 0));
    if (t.city && !R.siegeOpen(at, ctx.season, t.city.lv)) fail(`那個時候${t.city.name}還不能打（${R.SIEGE[t.city.lv].t}）`);
    const id = 'r' + ctx.now.toString(36) + Math.floor(ctx.rnd() * 1e5).toString(36);
    L.ra = L.ra || {}; L.ra[id] = { id, u: p.uid, a: p.alias, f: p.fac, to, k, nm: R.tileName(t), t: at, t0: ctx.now, n: 0, us: {}, ai: 0, lead: s.g[0] };
    let r; try { r = O.march(ctx, { i, to, ra: id }); } catch (e) { delete L.ra[id]; throw e; }
    if (ctx.chat) ctx.chat.m = (ctx.chat.m || []).concat([{ u: 'sys', a: '集結', t: ctx.now, x: `${p.alias} 號召攻打${R.tileName(t)}，${R.hm(at)} 一起到。到地圖左邊按「加入」`, sys: true }]).slice(-60);
    if (!p.ai) (ctx.notes = ctx.notes || []).push({ k: 'rally', uid: p.uid, f: p.fac, a: p.alias, name: R.tileName(t), t1: at });
    return Object.assign(r, { id, t: at });
  };

  /* ================= 諸侯：響應與發起集結 ================= */
  const RAI = 2;                // 一場集結最多幾位諸侯響應
  const run = (ctx, op, a) => { try { return O[op](ctx, a); } catch (e) { if (!e.user) throw e; return null; } };
  R.rallyWantsAI = (ra, now) => ra.t - now > 15e3 && (ra.ai || 0) < RAI && !(ra.no > 5);
  /** 一位諸侯決定要不要加入；成功回傳 true */
  R.aiRally = (ctx, ra) => {
    const p = ctx.p; if (!p.ai || ra.f !== p.fac || ra.us[p.uid] || !R.rallyWantsAI(ra, ctx.now)) return false;
    const cap = R.troopCap(p), l = p.squads.map((s, i) => i).filter(i => i < R.squadSlots(p) && p.squads[i].st === 'home' && p.squads[i].g[0] && p.squads[i].tr[0] > 0 && p.squads[i].tr.reduce((a, b) => a + b, 0) >= cap * p.squads[i].g.filter(Boolean).length * 0.55).sort((a, b) => R.power(R.squadUnits(p, b)) - R.power(R.squadUnits(p, a)));
    for (const i of l.slice(0, 3)) if (run(ctx, 'march', { i, to: ra.to, ra: ra.id })) { R.lordSay(ctx, 'join', { a: ra.a, t: ra.nm }); return true; }
    ra.no = (ra.no || 0) + 1; return false;
  };
  R.AI_CALL = 3 * HOUR;         // 每國諸侯多久才會自己號召一次
  /** 攻城時段裡，諸侯偶爾會自己發起集結，邀玩家一起打 */
  R.aiCall = (ctx, ready) => {
    const p = ctx.p, L = ctx.live, now = ctx.now, last = (L.call || {})[p.fac] || 0, u = R.rallyUnit(ctx.season); if (!ready.length || now - last < R.AI_CALL * (u / MIN) || !R.lordHours(now, ctx.season) || R.rallies(L, p.fac, now).length) return false;
    const c = R.CITIES.filter(x => { const k = R.key(x.c, x.r), o = ctx.map.t[k]; return !(o && o.f === p.fac) && R.siegeOpen(now + 11 * u, ctx.season, x.lv); }).map(x => [x, R.key(x.c, x.r)]), fr = c.length ? R.frontier(p, ctx.map) : null, ok = c.filter(x => fr.has(x[1])).sort((a, b) => a[0].lv - b[0].lv || ctx.rnd() - 0.5)[0];
    if (!ok) return false; const r = run(ctx, 'rally', { to: [ok[0].c, ok[0].r], i: ready[0], min: 10 }); if (!r) return false;
    (L.call = L.call || {})[p.fac] = now; R.lordSay(ctx, 'call', { t: ok[0].name }, true); return true;
  };
});
