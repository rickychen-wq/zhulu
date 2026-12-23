/* 《逐鹿》AI 諸侯：跟玩家用同一套規則（全部走 R.ops），也只看得到玩家看得到的東西，
 * 所以他們一樣會中埋伏、會被偷家。伺服器每分鐘讓輪到的幾位行動，示範模式在本機跑同一份。
 *
 * R.lordFill(ctx)    依各國人數補滿諸侯 → 新角色陣列
 * R.aiTurn(ctx)      一位諸侯行動一次；ctx 同 R.ops，另外要有 bench（玩家平均進度）
 * R.benchOf(players) 算出玩家平均進度，諸侯的強度跟著走 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, HOUR = 3600e3, MIN = 60e3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ================= 個性 =================
   * atk 打其他主公的意願、raid 劫掠、gar 駐守、amb 埋伏、risk 勝率多少才肯打、gap 幾分鐘行動一次 */
  R.LORD_TY = {
    mad: { n: '好戰', d: '每天都在找人打，主力常常不在家。', weak: '趁他出門，直接劫掠主城', atk: 1, raid: 0.35, gar: 0.12, amb: 0, risk: 0.42, gap: [7, 12], wall: 0.4 },
    thief: { n: '貪婪', d: '專挑別人的倉庫下手，不太守自己的地。', weak: '搶他的地最划算；自己主城留一隊看家', atk: 0.35, raid: 1, gar: 0.15, amb: 0, risk: 0.5, gap: [9, 14], wall: 0.5 },
    wall: { n: '穩重', d: '很少主動惹事，但他的地都有人守。', weak: '他不會追擊你。用計策和持續傷害慢慢磨', atk: 0.18, raid: 0.05, gar: 0.75, amb: 0.25, risk: 0.66, gap: [14, 22], wall: 1.15 },
    fox: { n: '狡詐', d: '趁你部隊在外面的時候動手，還會設埋伏。', weak: '打他之前先偵查；他兵力不多，正面硬碰會退', atk: 0.6, raid: 0.6, gar: 0.35, amb: 1, risk: 0.58, gap: [9, 15], wall: 0.7 },
    grudge: { n: '記仇', d: '你不惹他，他不太理你。你打他一次，他會一直回來。', weak: '他一定會回來搶同一塊地，在那裡設埋伏等他', atk: 0.28, raid: 0.4, gar: 0.35, amb: 0.35, risk: 0.42, gap: [10, 16], wall: 0.7 }
  };
  /* 每國五位：實力 k＝3、2、2、1、1；g＝起手就有的武將；ic＝徽章用的字 */
  R.LORDS = [
    { id: 'zhangxiu', n: '張繡', ic: '繡', f: 'wei', ty: 'fox', k: 3, g: ['zhanghe', 'xuhuang', 'jiangwei'], q: { awin: '你出門的時候，門沒關好。', alose: '嘖，家裡居然還有人。', dwin: '路是我故意讓給你走的。', dlose: '地給你，路上小心。' } },
    { id: 'gongsunzan', n: '公孫瓚', ic: '瓚', f: 'wei', ty: 'mad', k: 2, g: ['zhaoyun', 'madai', 'yanliang'], q: { awin: '白馬到了，你才聽見馬蹄聲。', alose: '今天馬累了，明天再來。' } },
    { id: 'yuanshu', n: '袁術', ic: '術', f: 'wei', ty: 'thief', k: 2, g: ['yuanshao', 'huaxiong', 'wenchou'], q: { awin: '好東西放你那邊，浪費了。', alose: '你家倉庫看起來也沒什麼嘛。' } },
    { id: 'taoqian', n: '陶謙', ic: '謙', f: 'wei', ty: 'wall', k: 1, g: ['caoren', 'yujin', 'chengpu'], q: { dwin: '老夫的城牆，不是擺著好看的。', dlose: '唉，再築高一點吧。' } },
    { id: 'gongsundu', n: '公孫度', ic: '度', f: 'wei', ty: 'grudge', k: 1, g: ['xiahoudun', 'yuejin', 'pangde'], q: { awin: '這筆帳，記在本子上很久了。', dlose: '名字我記下了。' } },
    { id: 'menghuo', n: '孟獲', ic: '獲', f: 'shu', ty: 'grudge', k: 3, g: ['zhangfei', 'weiyan', 'zhoucang'], q: { awin: '第一次算你運氣，這次算我的！', alose: '不服！再來一次！', dwin: '回去練練再來！', dlose: '不服！我還會回來！' } },
    { id: 'zhanglu', n: '張魯', ic: '魯', f: 'shu', ty: 'wall', k: 2, g: ['zhangjiao', 'huatuo', 'liaohua'], q: { dwin: '符水喝一碗，回家吧。', dlose: '一塊地而已，換個清淨。' } },
    { id: 'mateng', n: '馬騰', ic: '騰', f: 'shu', ty: 'mad', k: 2, g: ['machao', 'madai', 'pangde'], q: { awin: '西涼的風，吹到你家了。', alose: '守得好，下次多帶點人。' } },
    { id: 'liubiao', n: '劉表', ic: '表', f: 'shu', ty: 'fox', k: 1, g: ['huangzhong', 'guanping', 'lingtong'], q: { awin: '失禮了，這塊地我先借用。', dwin: '等你很久了。' } },
    { id: 'shamoke', n: '沙摩柯', ic: '柯', f: 'shu', ty: 'thief', k: 1, g: ['dingfeng', 'zhoucang', 'ganning'], q: { awin: '糧食歸我，你去種新的。', alose: '跑！東西下次再拿！' } },
    { id: 'zulang', n: '祖郎', ic: '郎', f: 'wu', ty: 'grudge', k: 3, g: ['dianwei', 'zhoutai', 'huaxiong'], q: { awin: '山裡的人，走很遠也會來討債。', alose: '山路我熟，明天見。', dlose: '這座山頭，我會拿回來。' } },
    { id: 'yanbaihu', n: '嚴白虎', ic: '虎', f: 'wu', ty: 'thief', k: 2, g: ['ganning', 'zhoutai', 'lingtong'], q: { awin: '老虎路過，順便吃一口。', alose: '算你家狗兇。' } },
    { id: 'shixie', n: '士燮', ic: '燮', f: 'wu', ty: 'wall', k: 2, g: ['lumeng', 'chengpu', 'huanggai'], q: { dwin: '遠來是客，慢走不送。', dlose: '也罷，南邊還有很多地。' } },
    { id: 'liuyao', n: '劉繇', ic: '繇', f: 'wu', ty: 'mad', k: 1, g: ['taishici', 'dingfeng', 'huanggai'], q: { awin: '江東是我的，這塊也是。', alose: '重整！明天再打！' } },
    { id: 'wanglang', n: '王朗', ic: '朗', f: 'wu', ty: 'fox', k: 1, g: ['luxun', 'dingfeng', 'guanxing'], q: { awin: '兵書第三頁就寫了，你沒看？', dwin: '請君入甕，請。' } }
  ];
  R.LORD = Object.fromEntries(R.LORDS.map(l => [l.id, l]));
  R.LORD_NAMES = new Set(R.LORDS.map(l => l.n));
  R.lordOf = uid => R.isAI(uid) ? R.LORD[uid.slice(3)] || null : null;
  /* 沒有專屬台詞時用個性的台詞 */
  const TQ = {
    mad: { awin: ['痛快！還有誰？', '下一塊！'], alose: ['哈，總算有人會守了。'], dwin: ['就這樣？'], dlose: ['好！等我回來！'] },
    thief: { awin: ['搬得動的都搬走。'], alose: ['虧本了，虧本了。'], dwin: ['我家也沒什麼好拿的。'], dlose: ['拿去拿去，我去搶別人。'] },
    wall: { awin: ['鄰居，失禮了。'], alose: ['還是守著比較好。'], dwin: ['城門一直都關著。'], dlose: ['看來要多派一隊了。'] },
    fox: { awin: ['謝謝你沒回頭看。'], alose: ['被看穿了。'], dwin: ['你沒先偵查吧？'], dlose: ['有兩下子。'] },
    grudge: { awin: ['扯平了，暫時。'], alose: ['還沒完。'], dwin: ['別再來了。'], dlose: ['我記住你了。'] }
  };
  /** 戰報上的一句話：打人的或被打的是諸侯才有 */
  R.lordQuote = (p, foe, b, rnd) => {
    const pick = (uid, ev) => { const L = R.lordOf(uid); if (!L) return null; const c = (L.q[ev] ? [L.q[ev], L.q[ev]] : []).concat(TQ[L.ty][ev] || []); return c.length ? { u: uid, x: c[Math.floor(rnd() * c.length)] } : null; };
    if (b.draw) return null;
    return (foe && pick(foe.uid, b.win ? 'dlose' : 'dwin')) || pick(p.uid, b.win ? 'awin' : 'alose');
  };
  /* 國家頻道的台詞：{a} 對方名字、{t} 目標 */
  const SAY = {
    atk: ['我去拿 {a} 的 {t}，有沒有人要一起？', '{a} 那邊防守很鬆，我先上了。', '往 {t} 出發，幫我看一下家。'],
    lost: ['{a} 搶了我的 {t}，誰幫我討回來？', '{t} 丟了。{a}，我記住了。', '小心 {a}，他往我們這邊推過來了。'],
    raid: ['我去 {a} 家裡搬點糧食，等我好消息。', '{a} 的主城離我們很近，我先去探探路。'],
    city: ['我在打 {t}，守軍受傷了，誰來接力？', '{t} 還剩一口氣，快來！'],
    join: ['{a} 的集結我跟了，{t} 見。', '算我一個，{t} 城下會合。', '{t} 是吧？我的人已經出發了。'],
    call: ['我要打 {t}，按地圖左邊的「加入」就能跟上！', '集結打 {t}！人越多越好打，誰要來？', '{t} 今天一定要拿下來，跟我走！']
  };
  const say = R.lordSay = (ctx, ev, o, must) => {
    const f = ctx.p.fac, l = ctx.live.say = ctx.live.say || {}; if (!must && l[f] && ctx.now - l[f] < (ev === 'join' ? 2 : 40) * MIN) return;
    const c = SAY[ev]; l[f] = ctx.now; ctx.say = { f, m: { u: ctx.p.uid, a: ctx.p.alias, t: ctx.now, x: c[Math.floor(ctx.rnd() * c.length)].replace('{a}', o.a || '').replace('{t}', o.t || ''), ai: 1 } };
  };

  /* ================= 強度跟著玩家走 ================= */
  const med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : null; };
  const avgLv = (p, i) => { const g = p.squads[i].g.filter(Boolean); return g.length ? g.reduce((a, id) => a + R.genLv((p.gens[id] || {}).exp), 0) / g.length : 1; };
  /** 只看 3 天內有上線的玩家；沒有人的話照賽季天數估 */
  R.benchOf = (players, now, season) => {
    const act = Object.values(players).filter(p => !p.ai && now - (p.seen || p.last || 0) < 72 * HOUR), day = season ? Math.max(0, (now - season.start) / 864e5) : 0;
    const v = f => med(act.map(f)), u = {};
    act.forEach(p => { u[p.uid] = { land: p.land.length, seen: p.seen || p.last || 0, pw: Math.max(0, ...p.squads.map((s, i) => s.g[0] ? R.power(R.squadUnits(p, i, true)) : 0)) }; });
    return { pal: v(p => p.bld.palace) || Math.min(12, 3 + Math.floor(day * 0.4)), lv: v(p => Math.max(...p.squads.map((s, i) => s.g[0] ? avgLv(p, i) : 1))) || Math.min(35, 5 + day * 1.5), bar: v(p => p.bld.barracks) || 2, tl: v(p => med(Object.values(p.tac || {})) || 1) || 1, gl: v(p => med([].concat(...p.squads.slice(0, 2).map(s => s.g.filter(Boolean).flatMap(g => ((p.gens[g] || {}).eq || []).map(id => (p.gear && p.gear[id] && p.gear[id].l) || 0))))) || 0) || 0, land: v(p => p.land.length) || 6, u, t: now };
  };
  R.LORD_FILL = 7;      // 每國連玩家總共幾位主公
  R.lordWant = n => clamp(R.LORD_FILL - n, 2, 5);
  /** 建立一位諸侯。強度依照玩家平均進度 */
  R.newLord = (L, map, now, rnd, B) => {
    const home = R.pickHome(L.f, map, rnd, true), uid = 'ai_' + L.id, p = R.newPlayer(uid, L.n, L.f, home, now), off = L.k - 2;
    p.gens = {}; for (const id of [...new Set(L.g.concat(R.STARTER[L.f], ['huaxiong', 'zhangjiao']))]) p.gens[id] = R.newGen();
    const pal = clamp(Math.round(B.pal + off), 3, 18); p.bld.palace = pal;
    for (const id of ['farm', 'lumber', 'mine', 'quarry', 'store']) p.bld[id] = Math.max(p.bld[id], Math.floor(pal * 0.7));
    p.bld.barracks = clamp(Math.round(B.bar + off), 2, pal); p.bld.drill = clamp(1 + Math.floor(pal / 2), 2, Math.min(5, pal)); p.bld.wall = clamp(Math.round(pal * R.LORD_TY[L.ty].wall), 1, pal); p.bld.relay = clamp(Math.floor(pal / 3), 1, pal); p.bld.spy = Math.floor(pal / 3);
    const ex = R.expFor(Math.max(3, B.lv + off * 2)); for (const id of L.g) p.gens[id].exp = ex; for (const id in p.gens) if (!L.g.includes(id)) p.gens[id].exp = Math.round(ex * 0.5);
    p.ai = { id: L.id, ty: L.ty, k: L.k, arr: 0 }; p.aiNext = now + Math.floor(rnd() * 8 * MIN); p.tokens = 40;
    p.tac = {}; const tl = Math.max(1, Math.round(B.tl)); for (const id of L.g) p.tac[R.INHERIT[id]] = tl;
    p.res = { 糧: R.cap(p), 木: R.cap(p), 鐵: R.cap(p) * 0.8 | 0, 石: R.cap(p) * 0.8 | 0 };
    map.t[R.key(...home)] = { o: uid, f: L.f, a: L.n, h: 1 };
    arrange({ p, now, rnd }); p.squads.forEach((s, i) => { if (i < R.squadSlots(p)) s.tr = s.g.map(id => id ? R.troopCap(p) : 0); });
    // 起手有幾塊地
    let n = clamp(Math.round(B.land * 0.6) + off * 2, 2, 12); const q = [home];
    for (let g = 0; g < 200 && n > 0; g++) { const c = q[Math.floor(rnd() * q.length)], nb = R.nbrs(...c), x = nb[Math.floor(rnd() * nb.length)], k = R.key(...x); if (map.t[k] || R.wall(...x) || R.tile(...x).city || nearAlly(map, x, p)) continue; map.t[k] = { o: uid, f: L.f, a: L.n }; p.land.push(k); q.push(x); n--; }
    return p;
  };
  /** 同國玩家主城旁邊的地留給他，諸侯不搶 */
  const nearAlly = (map, c, p) => Object.keys(map.t).some(k => map.t[k].h && map.t[k].f === p.fac && map.t[k].o !== p.uid && !R.isAI(map.t[k].o) && R.hd(R.unkey(k), c) <= 2);
  /** 各國補滿諸侯。ctx：{ map, now, rnd, count 各國玩家數, have 目前在場的諸侯 id, bench } → 新角色 */
  R.lordFill = ctx => {
    const out = [], have = new Set(ctx.have);
    for (const f of ['wei', 'shu', 'wu']) {
      const all = R.LORDS.filter(l => l.f === f), want = ctx.want != null ? ctx.want : R.lordWant((ctx.count || {})[f] || 0); let n = all.filter(l => have.has(l.id)).length;
      for (const l of all.slice().sort((a, b) => b.k - a.k || (ctx.rnd() - 0.5))) { if (n >= want) break; if (have.has(l.id)) continue; try { out.push(R.newLord(l, ctx.map, ctx.now, ctx.rnd, ctx.bench)); n++; } catch (e) { if (!e.user) throw e; break; } }
    }
    return out;
  };

  /* ================= 內政：招募、升級、編隊 ================= */
  const mage = id => R.GEN[id].st[1] > R.GEN[id].st[0];
  const worth = (p, id) => { const g = p.gens[id], s = R.GEN[id].st; return (Math.max(s[0], s[1]) + s[2] * 0.8 + s[3] * 0.2) * (1 + (R.genLv(g.exp) - 1) * 0.012 + (g.up || 0) * 0.04) + R.GEN[id].s * 6; };
  /** 重新編隊、裝戰法、加點：只動在家的隊伍 */
  function arrange(ctx) {
    const p = ctx.p, rnd = ctx.rnd, n = R.squadSlots(p), mx = R.costMax(p), idle = p.squads.map((s, i) => i).filter(i => i < n && p.squads[i].st === 'home');
    const locked = new Set(p.squads.filter((s, i) => !idle.includes(i)).flatMap(s => s.g).filter(Boolean)); let pool = Object.keys(p.gens).filter(id => !locked.has(id)).sort((a, b) => worth(p, b) - worth(p, a));
    for (const i of idle) {
      let best = null; const c = pool.slice(0, 12); if (c.length < 3) break;
      for (let k = 0; k < 60; k++) {
        const g = []; while (g.length < 3) { const id = c[Math.floor(rnd() * rnd() * c.length)]; if (!g.includes(id)) g.push(id); }
        if (R.costOf(g) > mx) continue;
        const b = R.bondFx(g), v = g.reduce((a, id) => a + worth(p, id), 0) * (1 + b.all + b.dmg * 0.8 + b.def * 0.6 + b.int * 0.4) * (g.some(mage) && !g.every(mage) ? 1.04 : 1);
        if (!best || v > best.v) best = { g, v };
      }
      if (!best) continue;
      const g = best.g.sort((a, b) => R.GEN[b].st[2] - R.GEN[a].st[2]), s = p.squads[i]; s.tr = g.map((id, j) => s.g[j] ? s.tr[j] : 0); s.g = g; pool = pool.filter(id => !g.includes(id));
      const arc = g.filter(id => R.GEN[id].tp === 'arc').length, cav = g.filter(id => R.GEN[id].tp === 'cav').length, F = p.forms, has = f => F.includes(f);
      s.fm = arc >= 2 && has('yanxing') ? 'yanxing' : cav >= 2 ? (has('changshe') && rnd() < 0.4 ? 'changshe' : 'fengshi') : has('yulin') && rnd() < 0.5 ? 'yulin' : has('heyi') && rnd() < 0.4 ? 'heyi' : 'fangyuan';
    }
    // 戰法：先給前面的隊伍。計策給智力高的，兵刃給武力高的，指揮和防守給主將
    const used = new Set(p.squads.filter((s, i) => !idle.includes(i)).flatMap(s => s.g.filter(Boolean).flatMap(id => p.gens[id].t || []))), own = Object.keys(p.tac);
    for (const id in p.gens) if (!locked.has(id)) p.gens[id].t = [null, null];
    for (const i of idle) for (let k = 0; k < 2; k++) p.squads[i].g.forEach((id, j) => {
      if (!id || R.genLv(p.gens[id].exp) < R.TAC_SLOT_LV[k]) return;
      const sc = t => { const T = R.TAC[t]; let v = { S: 3, A: 2, B: 1 }[T.q] + p.tac[t] * 0.12; for (const f of T.fx) { if (f.k === 'dmg' || f.k === 'st' && R.ST[f.s].dot) v += (f.i || R.ST[f.s] ? mage(id) : !mage(id)) ? 0.9 : -1.4; if (f.s === 'taunt' || f.s === 'grd' && f.v < 0) v += j === 0 ? 0.6 : 0; } if (T.t === 'cmd') v += j === 0 ? 0.8 : 0; return v + rnd() * 0.5; };
      const t = own.filter(x => !used.has(x)).sort((a, b) => sc(b) - sc(a))[0]; if (t) { p.gens[id].t[k] = t; used.add(t); }
    });
    for (const s of p.squads) s.g.forEach((id, j) => { if (!id || locked.has(id)) return; const q = R.ptsOf(R.genLv(p.gens[id].exp)), a = Math.round(q * (j === 0 ? 0.4 : 0.6)); p.gens[id].pt = mage(id) ? [0, a, q - a, 0] : [a, 0, q - a, 0]; });
  }
  function economy(ctx, B) {
    const p = ctx.p, A = p.ai, off = A.k - 2, now = ctx.now, run = (op, a) => { try { return O[op](ctx, a || {}); } catch (e) { if (!e.user) throw e; return null; } };
    if (p.daily !== R.day(now)) run('daily');
    for (const x of R.questState(p)) if (!x.done && x.cur >= x.q.need) run('claimQuest', { id: x.q.id });
    for (const x of R.dqState(p, now)) if (!x.done && x.cur >= x.q.need) run('claimDaily', { id: x.q.id });
    if ((p.coin || 0) > 900) run('buy', { id: 'token', n: Math.min(3, R.shopLeft(p, now, 'token')) });
    if (p.tokens >= 10) { run('recruit', { n: 10, b: R.bannersAt(ctx.now)[Math.floor(ctx.rnd() * 2)].id }); A.arr = 0; }
    // 將魂：沒學過的戰法先學，主力有魂就突破
    const main = p.squads.flatMap(s => s.g).filter(Boolean);
    for (const id in p.gens) { const g = p.gens[id]; if (R.soulsOf(g) > 0 && !p.tac[R.INHERIT[id]]) { run('inherit', { g: id, n: 1 }); A.arr = 0; } if (main.includes(id) && (g.up || 0) < R.UP_MAX && R.soulsOf(g) >= R.UP_COST[g.up || 0]) run('awaken', { g: id }); if (R.soulsOf(g) > 2) run('inherit', { g: id, n: R.soulsOf(g) - 1 }); }
    for (const [lv, f] of [[4, 'yulin'], [5, 'yanxing'], [6, 'changshe'], [7, 'heyi']]) if (p.bld.palace >= lv && !p.forms.includes(f)) p.forms.push(f);
    // 進度落後玩家就補一點，超前就慢下來
    const goal = clamp(B.lv + off * 2.5, 3, 48), team = main.filter(id => R.genLv(p.gens[id].exp) < goal); team.slice(0, 6).forEach(id => { p.gens[id].exp += Math.round(R.expFor(goal) * 0.04) + 40; });
    for (const id of ['bookL', 'bookS']) while ((p.bag || {})[id] > 0) { const g = main.slice().sort((a, b) => p.gens[a].exp - p.gens[b].exp)[0]; if (!g || !run('useItem', { id, g, n: 1 })) break; }
    const tl = clamp(Math.round(B.tl) + off, 1, 10), eq = main.flatMap(id => (p.gens[id].t || []).filter(Boolean)); for (const t of eq) if (p.tac[t] < tl && ctx.rnd() < 0.3) { p.tp += R.tacUpCost(t, p.tac[t]); run('tacUp', { t }); }
    if ((p.tp || 0) > 60) { const g = main.slice().sort((a, b) => (p.gens[a].il || 1) - (p.gens[b].il || 1))[0]; if (g) run('tacUp', { g }); }
    // 兵器：撿到好的就換，有錢就強化，太多就分解
    if (p.gear) { for (const g of [...new Set(main)]) run('wearBest', { g }); const worn = [...new Set(main)].flatMap(g => p.gens[g].eq || []).filter(Boolean).sort((a, b) => (p.gear[a].l || 0) - (p.gear[b].l || 0)); for (let k = 0; k < 2 && worn[k] && (p.coin || 0) > 1500 && (p.gear[worn[k]].l || 0) < clamp(Math.round(B.gl || 0) + off + 1, 0, 12); k++) run('gearUp', { id: worn[k] });
      if (R.gearN(p) > 50) { const w = new Set(Object.values(p.gens).flatMap(x => x.eq || [])); run('melt', { ids: Object.keys(p.gear).filter(id => !w.has(id) && R.GEAR[p.gear[id].b].q < 4) }); } }
    // 建築：照比例往上蓋，主城府不超過玩家平均太多
    const cap = clamp(Math.round(B.pal + off), 3, 20), pal = p.bld.palace, want = { farm: 0.85, lumber: 0.85, mine: 0.75, quarry: 0.75, store: 0.7, barracks: 0.95, drill: 0.6, wall: R.LORD_TY[A.ty].wall, strat: 0.2, relay: 0.5, spy: 0.35 };
    for (let q = p.queue.length; q < R.QUEUE; q++) {
      const c = Object.keys(want).map(id => [id, Math.min(R.bldMax(p, id), Math.round(want[id] * pal)) - p.bld[id]]).filter(x => x[1] > 0 && !p.queue.some(y => y.id === x[0])).sort((a, b) => b[1] - a[1]), id = c.length ? c[0][0] : pal < cap ? 'palace' : null; if (!id) break;
      const cost = R.bldCost(id, p.bld[id]); if (pal < B.pal + off) for (const r of R.RES) p.res[r] = Math.max(p.res[r], Math.min(cost[r], p.res[r] + cost[r] * 0.5));   // 落後時有外援
      if (!run('build', { id })) break;
    }
    if (now - (A.arr || 0) > 5 * HOUR) { arrange(ctx); A.arr = now; }
    const n = R.squadSlots(p); for (let i = 0; i < n; i++) { const s = p.squads[i], cp = R.troopCap(p) * s.g.filter(Boolean).length; if (s.st === 'home' && s.g[0] && s.tr.reduce((a, b) => a + b, 0) < cp * 0.9) { const c = R.refillCost(p, i); if (p.res.糧 < c.糧 * 1.2) p.res.糧 = Math.min(R.cap(p), p.res.糧 + c.糧 * 0.4); run('refill', { i }); } }
  }

  /* ================= 軍事 ================= */
  /** 諸侯什麼時候可以找真人麻煩：平日放學後和午休、假日白天；只找一天內有上線的人，而且有次數上限 */
  R.lordHours = (now, season) => { const d = new Date(now + 8 * HOUR), h = d.getUTCHours() + d.getUTCMinutes() / 60, w = d.getUTCDay(), off = (season && season.cls === false) || w === 0 || w === 6; return off ? h >= 9 && h < 23.5 : (h >= 12 && h < 13) || (h >= 16.5 && h < 23.5); };
  R.LORD_HIT = { gap: 50 * MIN, day: 4, gapG: 25 * MIN, dayG: 7 };
  function canHit(ctx, uid, B, pw) {
    if (R.isAI(uid)) return ctx.rnd() < 0.35;
    const gt = (ctx.meta || {}).gate; if (gt && gt.on && !(gt.allow || []).includes(uid)) return false;      // 維護中：登不進來的人不會被打
    const u = B.u[uid], p = ctx.p; if (!u || ctx.now - u.seen > 24 * HOUR || !R.lordHours(ctx.now, ctx.season)) return false;
    const g = R.grudge(p, uid, ctx.now); if (!g && pw && u.pw < pw * 0.6) return false;      // 不欺負比自己弱很多的人
    const L = R.LORD_HIT, l = ((ctx.live.hit || {})[uid] || []).filter(t => ctx.now - t < 24 * HOUR), cap = g ? L.dayG : clamp(Math.floor(u.land / 3), 0, L.day);
    if (l.length >= cap || (l.length && ctx.now - l[l.length - 1] < (g ? L.gapG : L.gap))) return false;
    return true;
  }
  const hitLog = (ctx, uid) => { if (R.isAI(uid)) return; const h = ctx.live.hit = ctx.live.hit || {}; h[uid] = (h[uid] || []).filter(t => ctx.now - t < 24 * HOUR).concat([ctx.now]); };
  /** 挑一個目標：在可行的格子裡選「價值 × 勝率」最高的 */
  function pickTarget(ctx, i, B) {
    const p = ctx.p, T = R.LORD_TY[p.ai.ty], map = ctx.map, live = ctx.live, now = ctx.now, U = R.squadUnits(p, i), pw = R.power(U), s = p.squads[i], out = [], days = ctx.season ? (now - ctx.season.start) / 864e5 : 0;
    const full = R.landN(p) >= Math.min(R.landMax(p) - 1, 10 + p.ai.k * 6 + Math.floor(days * 1.5)), going = new Set(Object.values(live.m || {}).filter(m => m.ph === 'go').map(m => R.key(...m.to))), foes = p.foes || {}, war = !R.curfew(now + 12 * MIN);
    for (const k of R.frontier(p, map)) {
      if (going.has(k)) continue; const c = R.unkey(k), t = R.tile(...c), own = map.t[k]; if (own && (R.pal(map, own.f, p.fac) || own.h)) continue;
      if (R.way(p.home, c) > 16) continue;
      if (!own) { if (full && !t.city) continue; if (t.city && (!R.siegeOpen(now, ctx.season, t.city.lv) || ctx.rnd() < 0.6)) continue; if (!t.city && nearAlly(map, c, p)) continue; out.push({ k, c, t, v: t.city ? 9 + t.city.lv * 3 : t.lv, g: R.guardNow(R.guard(t), live, k, now) }); continue; }
      if (!war || ctx.rnd() > T.atk + (foes[own.o] ? 0.7 : 0)) continue;
      const f = foes[own.o]; out.push({ k, c, t, own, v: t.lv * 1.2 + (f ? 4 + f.n * 2 + (f.k === k ? 6 : 0) : 0), g: R.guard(t, true, Math.round(B.pal * 0.6)), gd: own.gd });
    }
    if (war) for (const k of R.raidReach(p, map)) {
      const own = map.t[k]; if (going.has(k) || own.rs > now || R.raidsOut(p, now) >= 3) continue; const f = foes[own.o]; if (ctx.rnd() > T.raid * 0.6 + (f ? 0.35 : 0)) continue;
      // 看他有沒有部隊在外面：出門的越多，家裡越空
      const away = Object.values(live.m || {}).filter(m => m.u === own.o && m.ph === 'go').length; if (p.ai.ty === 'fox' && !away) continue;
      out.push({ k, c: R.unkey(k), t: R.tile(...R.unkey(k)), own, raid: 1, v: 9 + away * 4 + (f ? 5 : 0), g: null, away });
    }
    out.sort((a, b) => b.v * (0.6 + ctx.rnd() * 0.8) - a.v * (0.6 + ctx.rnd() * 0.8));
    let best = null, n = 0;
    for (const x of out) {
      if (n >= 6) break; if (x.own && !canHit(ctx, x.own.o, B, pw)) continue; n++;
      let w; if (x.raid) w = 0.45 + x.away * 0.12; else {
        const dp = R.power(x.g.units); if (dp > pw * 2.2 && !x.t.city) continue;
        const fd = R.field(x.t, now); w = R.simulate(U, x.g.units, { form: [s.fm, x.g.form], terr: fd.terr, wx: fd.wx, night: fd.night, morale: [R.marchMorale(R.way(p.home, x.c)) + R.shrine(p), 100] }, 8, (ctx.rnd() * 1e9) | 0).win; if (x.gd) w *= p.ai.ty === 'mad' || foes[x.own.o] ? 0.8 : 0.5;
      }
      if (w < (x.t.city && !x.raid ? 0.12 : T.risk * (x.own && foes[x.own.o] ? 0.75 : 1))) continue;
      const v = x.v * w; if (!best || v > best.s) best = Object.assign(x, { s: v, w });
    }
    return best;
  }
  /** 一位諸侯行動一次 */
  R.aiTurn = ctx => {
    const p = ctx.p, A = p.ai, T = R.LORD_TY[A.ty], B = ctx.bench, now = ctx.now, night = R.curfew(now), out = []; ctx.live.m = ctx.live.m || {}; ctx.map.t = ctx.map.t || {};
    const run = (op, a) => { try { return O[op](ctx, a || {}); } catch (e) { if (!e.user) throw e; return null; } };
    economy(ctx, B);
    const lost = Object.values(p.foes || {}).filter(f => f.w === 'land' && f.t > (A.lt || 0)).sort((a, b) => b.t - a.t)[0]; if (lost) { A.lt = lost.t; say(ctx, 'lost', { a: lost.a, t: R.tileName(R.tile(...R.unkey(lost.k))) }); }
    const slots = R.squadSlots(p), cap = i => R.troopCap(p) * p.squads[i].g.filter(Boolean).length, sum = i => p.squads[i].tr.reduce((a, b) => a + b, 0);
    // 守太久或殘兵：撤回來補
    p.squads.forEach((s, i) => { if (s.st === 'gar' && s.arr <= now && (sum(i) < cap(i) * 0.5 || now - s.arr > (A.ty === 'wall' ? 6 : 3) * HOUR)) run('recall', { i }); });
    const ready = p.squads.map((s, i) => i).filter(i => i < slots && p.squads[i].st === 'home' && p.squads[i].g[0] && p.squads[i].tr[0] > 0 && sum(i) >= cap(i) * 0.7);
    // 有人在集結就先跟；沒有的話偶爾自己號召一次
    const ra = R.rallies(ctx.live, p.fac, now).find(x => R.rallyWantsAI(x, now) && !x.us[p.uid]);
    if (ra ? R.aiRally(ctx, ra) : A.k > 1 && ctx.rnd() < 0.35 && R.aiCall(ctx, ready)) out.push({ ra: 1 });
    let gar = p.squads.filter(s => s.st === 'gar').length, moves = 0; const keep = A.ty === 'mad' || A.ty === 'thief' ? 0 : 1;
    for (const i of ready.reverse()) {
      if (moves >= 2) break; if (p.squads[i].st !== 'home') continue;
      if (gar < slots - 1 && gar < 3 && ctx.rnd() < T.gar) {
        // 守邊境：旁邊有敵國土地的地，優先守被人盯上的那一塊
        const hot = new Set(Object.values(p.foes || {}).map(f => f.k)), c = p.land.filter(k => !p.squads.some(s => s.st === 'gar' && s.at === k) && R.nbrs(...R.unkey(k)).some(([x, y]) => { const o = ctx.map.t[R.key(x, y)]; return o && o.f !== p.fac; }))
          .map(k => [k, R.tile(...R.unkey(k)).lv + (hot.has(k) ? 6 : 0) + ctx.rnd() * 3]).sort((a, b) => b[1] - a[1])[0];
        if (c) { const amb = ctx.rnd() < T.amb && !p.squads.some(s => s.st === 'gar' && s.amb); if (run('garrison', { i, to: R.unkey(c[0]), amb })) { gar++; moves++; out.push({ gar: c[0], amb }); continue; } }
      }
      if (ready.length - moves <= keep && slots > 1 && ctx.rnd() < 0.7) continue;
      const x = pickTarget(ctx, i, B); if (!x) continue;
      if (x.own && !x.raid && !R.isAI(x.own.o) && ctx.rnd() < 0.3 && R.aiPlot(ctx, x.own.o, x.k)) { hitLog(ctx, x.own.o); moves++; out.push({ feint: x.k }); continue; }      // 狡詐的人偶爾只派假部隊嚇人
      if (run('march', { i, to: x.c, dl: A.ty === 'mad' ? 1 : 0 })) { moves++; out.push({ to: x.k, w: x.w, raid: !!x.raid }); if (x.own) { hitLog(ctx, x.own.o); say(ctx, x.raid ? 'raid' : 'atk', { a: x.own.a, t: x.raid ? '主城' : R.tileName(x.t) }); } else if (x.t.city) say(ctx, 'city', { t: x.t.city.name }); }
    }
    const hot = Object.keys(p.foes || {}).some(u => R.grudge(p, u, now)), g = T.gap[0] + ctx.rnd() * (T.gap[1] - T.gap[0]);
    p.aiNext = now + Math.round((night ? 45 + ctx.rnd() * 25 : A.ty === 'grudge' && hot ? g * 0.5 : g) * MIN / (ctx.fastAI || 1));
    return out;
  };
  /** 諸侯被打：提早行動，並在國家頻道喊一聲（由外層把 ctx.say 寫進頻道） */
  R.aiHit = (foe, by, now, rnd) => { const T = foe.ai.ty === 'grudge' ? [2, 5] : [4, 10]; foe.aiNext = Math.min(foe.aiNext || now, now + (T[0] + rnd() * (T[1] - T[0])) * MIN); };
});
