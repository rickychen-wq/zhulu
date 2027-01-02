/* 《逐鹿》治理：民心、稅率、每天兩件政務、投靠、政績、變法。不出兵也能拿到別人的地。
 * 每天半夜 12 點結算一次（R.ruNight），白天只有做決定。
 * 資料：p.mo = { v 民心 0～100, x 稅率 0 輕 1 中 2 重, pt 政績, d 結算到哪一天, ev:[{ e, c }] 今天的兩件事（c＝選了第幾個）, fu:[{ e, d }] 之後會發生的事, rf:{ a, b, c } 變法學到第幾步, sh 減稅到哪一天, hy:[{ k, t }] 鄉勇守著的地, lg:[…] 最近七天, tk 哪一週領過招募令 }
 *       ec.mo = { 帳號: [民心, 化名, 國] }（大家看得到，昨天半夜的數字）、ec.rn 結算到第幾天 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色'), DAY = 864e5, HOUR = 3600e3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o || {}, k), r1 = v => Math.round(v * 10) / 10;
  const U = R.RU = {
    pal: 8, start: 50, tax: [['輕稅', 1, 3], ['中稅', 2, 0], ['重稅', 3, -4]], per: 100, pull: .1, step: [[50, 3], [35, 2], [20, 1]], keep: 20, max: 3, tok: 2,
    do: { road: ['修路', 5, '自己的商隊一天內快兩成'], clue: ['查線', 8, '多一條抓臥底的線索'], hy: ['鄉勇', 10, '選一塊跟別國相連的地，今天晚上不會投靠別人'], work: ['興工', 15, '正在蓋的東西少等 3 小時'], cut: ['減稅三天', 20, '稅照收，民心不會因為收稅和地太多往下掉'] },
    ref: {
      a: ['農桑', [['特產多產一成', 10], ['特產再多一成', 20], ['特產再多一成', 30], ['每天多 30 份別國的特產', 40]]],
      b: ['百工', [['工坊多做一成', 10], ['工坊再多一成', 20], ['工坊再多一成', 30], ['每做十箱多送一箱半', 40]]],
      c: ['律法', [['別人的民心要再高 5 點，地才會跑', 10], ['每天多一條抓臥底的線索', 20], ['要再高 10 點，地才會跑', 30], ['每天晚上多拉一塊地過來', 40]]]
    }
  };
  /* 政務：每一件兩三個選法。mo 民心、c 銅幣（照主城府等級放大）、g 糧（幾小時的產量）、pt 政績、tk 招募令、gd 貨、fu 幾天後會發生什麼 */
  const E = R.RUE = {
    han: { n: '旱災', d: '南邊三個村子的井都乾了，百姓跪在城門口。', o: [['開倉發糧', { g: -6, mo: 5 }], ['跟商人借錢買糧', { c: 300, mo: 2, fu: ['debt', 2] }], ['不管', { mo: -6, fu: ['bandit', 2] }]] },
    debt: { n: '還錢的日子', d: '上次借錢的商人來了，要你連本帶利還一倍半。', f: 1, o: [['還錢', { c: -450 }], ['賴帳', { mo: -5, pt: -3 }]] },
    bandit: { n: '山裡有土匪', d: '活不下去的人上山當了土匪，開始搶路過的人。', f: 1, o: [['派兵去打', { g: -4, mo: 3, pt: 2 }], ['招安，給他們飯吃', { g: -8, mo: 5 }], ['不管', { mo: -7 }]] },
    refugee: { n: '逃難的人', d: '隔壁國打仗，三百多個人逃到你的城外，想進來住。', o: [['收留他們', { g: -3, mo: 3, pt: 3, fu: ['thief', 3] }], ['給糧食，請他們走', { g: -3, mo: 1 }], ['趕走', { mo: -3 }]] },
    thief: { n: '城裡少東西', d: '最近晚上一直有人家裡被偷，大家都說是新來的人做的。', f: 1, o: [['好好查清楚', { c: -80, mo: 3, pt: 2 }], ['加派人巡邏', { g: -2, mo: 1 }], ['不管', { mo: -4 }]] },
    greed: { n: '有人貪污', d: '帳本對不起來，管倉庫的人家裡多了一棟新房子。', o: [['抓起來，錢還給大家', { mo: 4, pt: 2 }], ['把錢收進自己口袋', { c: 400, mo: -6 }], ['裝沒看到', { mo: -2, fu: ['greed2', 3] }]] },
    greed2: { n: '倉庫空了一半', d: '上次你沒管的那個人，把倉庫搬走一半跑掉了。', f: 1, o: [['追回來', { c: -150, mo: 1 }], ['算了', { g: -8, mo: -2 }]] },
    bridge: { n: '橋斷了', d: '大雨沖斷了城外的橋，菜進不來，價格漲了一倍。', o: [['馬上修', { c: -200, mo: 4, pt: 2 }], ['叫百姓自己修', { mo: -3, pt: 1 }], ['等水退了再說', { mo: -4 }]] },
    wed: { n: '兩個村子搶水', d: '上游的村子把水擋住了，下游的人拿著鋤頭要去打架。', o: [['一人一天輪流用', { mo: 4, pt: 2 }], ['挖一條新的水溝', { c: -260, mo: 6 }], ['讓他們自己解決', { mo: -5, fu: ['fight', 1] }]] },
    fight: { n: '打起來了', d: '兩個村子真的打起來了，傷了十幾個人。', f: 1, o: [['各打五十大板', { mo: -1, pt: 2 }], ['出錢給受傷的人看病', { c: -220, mo: 4 }]] },
    scholar: { n: '讀書人來了', d: '一個有名的讀書人路過，問你想不想請他留下來教書。', o: [['請他留下', { c: -300, mo: 3, pt: 6 }], ['請他吃一頓飯', { c: -60, mo: 1, pt: 1 }], ['沒空見他', { mo: -1 }]] },
    merchant: { n: '外地的商人', d: '商人想在城裡開一間大店，但是附近的小店都不高興。', o: [['讓他開', { c: 350, mo: -3 }], ['只准他賣外地的東西', { c: 150, mo: 1, pt: 1 }], ['不准', { mo: 2 }]] },
    harvest: { n: '今年豐收', d: '糧食多到倉庫放不下，大家想辦一場祭典。', o: [['辦大的', { c: -250, mo: 7 }], ['辦小的', { c: -80, mo: 3 }], ['多的糧食都收上來', { g: 6, mo: -5 }]] },
    sick: { n: '有人生病', d: '東邊的街上病了二十幾個人，大夫說會傳染。', o: [['把藥發下去', { c: -240, mo: 5, pt: 2 }], ['把那條街封起來', { mo: -2, pt: 1 }], ['不管', { mo: -7, fu: ['plague', 1] }]] },
    plague: { n: '病傳開了', d: '半座城的人都病了，街上看不到人。', f: 1, o: [['全城發藥', { c: -500, mo: 5 }], ['只救得了多少算多少', { c: -150, mo: -3 }], ['不管', { mo: -10 }]] },
    old: { n: '老兵沒飯吃', d: '跟你打過仗的老兵，手斷了一隻，現在在街上要飯。', o: [['每個月給他們糧食', { g: -4, mo: 5, pt: 1 }], ['請他們來教新兵', { c: -120, mo: 3, pt: 3 }], ['不管', { mo: -4 }]] },
    gift: { n: '有人送禮', d: '有錢人送來一箱金子，希望他的兒子可以當官。', o: [['退回去', { mo: 3, pt: 2 }], ['收下，讓他當個小官', { c: 450, mo: -4, fu: ['badson', 3] }], ['收下，但是不理他', { c: 450, mo: -2, pt: -2 }]] },
    badson: { n: '那個小官', d: '你收了禮讓他當官的那個人，今天當街打人。', f: 1, o: [['換掉他', { mo: 3, pt: 1 }], ['幫他壓下來', { c: 200, mo: -7 }]] },
    wall: { n: '城牆舊了', d: '工匠說北邊的城牆有一條裂縫，再不修會倒。', o: [['找人來修', { c: -220, mo: 2, pt: 3 }], ['叫百姓來修，不給錢', { mo: -5, pt: 2 }], ['先放著', { mo: -2 }]] },
    tale: { n: '城裡有謠言', d: '說書的到處講你打仗輸給小孩子，大家聽得很開心。', o: [['跟著一起笑', { mo: 4 }], ['請他改講你贏的那場', { c: -100, mo: 2, pt: 1 }], ['抓起來', { mo: -6 }]] }
  };
  const POOL = Object.keys(E).filter(k => !E[k].f), on = () => R.nx('rule');
  const M = R.moOf = p => p.mo || { v: U.start, x: 1, pt: 0, ev: [], fu: [], rf: {} };
  R.moV = p => M(p).v;
  /** 民心對產量的影響 */
  R.moPr = p => { if (!on() || !p || !p.mo) return 0; const v = p.mo.v; return v >= 80 ? .1 : v >= 60 ? .05 : v >= 40 ? 0 : -.1; };
  const po0 = R.po; R.po = (p, k) => po0(p, k) + (k === 'pr' ? R.moPr(p) : 0);
  const floor = p => (R.pjOn && R.pjOn(p.fac, 'cp') ? 40 : 0), rf = (p, l) => (on() && p.mo && p.mo.rf ? p.mo.rf[l] || 0 : 0);
  R.moAdd = (p, n) => { const m = p.mo = M(p); m.v = r1(clamp(m.v + n, floor(p), 100)); return m.v; };
  /** 變法的效果（econ.js、spy.js 會問） */
  const ref0 = R.refK; R.refK = (p, k) => { const a = rf(p, 'a'), b = rf(p, 'b'); return ref0(p, k) + (k === 'tf' ? Math.min(3, a) * .1 : k === 'far' ? (a >= 4 ? 30 : 0) : k === 'ws' ? Math.min(3, b) * .1 : k === 'wx' ? (b >= 4 ? .15 : 0) : k === 'clue' ? (rf(p, 'c') >= 2 ? 1 : 0) : 0); };
  /** 別人要比他高多少，地才會跑 */
  R.moGuard = p => (rf(p, 'c') >= 1 ? 5 : 0) + (rf(p, 'c') >= 3 ? 10 : 0);
  const pick = (m, rnd) => { const l = []; m.fu = (m.fu || []).filter(x => { if (x.d <= m.d && l.length < 2) { l.push({ e: x.e }); return false; } return true; }); const old = (m.ev || []).map(x => x.e), pool = POOL.filter(k => !old.includes(k)); while (l.length < 2) { const k = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; l.push({ e: k }); } m.ev = l; };
  const dn = R.ruDay = now => Math.floor((now + 8 * HOUR) / DAY);
  /** 第一次：民心 50、中稅，馬上有兩件事 */
  const init = (p, now, rnd) => { if (!p.mo) p.mo = { v: U.start, x: 1, pt: 5, d: dn(now), ev: [], fu: [], rf: {}, lg: [] }; if (!p.mo.ev || !p.mo.ev.length) pick(p.mo, rnd); return p.mo; };
  const open = ctx => { const p = needP(ctx); if (!on()) fail('治理還沒開放'); if (p.bld.palace < U.pal) fail(`主城府 ${U.pal} 級開放`); init(p, ctx.now, ctx.rnd); return p; };
  O.ruOpen = ctx => { open(ctx); return {}; };
  O.ruTax = (ctx, a) => { const p = open(ctx), x = a.x | 0; if (!U.tax[x]) fail('沒有這種稅率'); p.mo.x = x; return { x }; };
  /** 一個選項實際上會怎樣（金額照主城府等級放大，糧是幾小時的產量） */
  R.ruFx = (p, o) => { const k = 1 + p.bld.palace * .08, h = o.g ? Math.round(R.prod(p).糧 * Math.abs(o.g)) * Math.sign(o.g) : 0; return { mo: o.mo || 0, pt: o.pt || 0, coin: o.c ? Math.round(o.c * k / 10) * 10 : 0, g: h }; };
  const doEv = (p, x, i, day, force) => { const e = E[x.e], o = e.o[i][1], f = R.ruFx(p, o), m = p.mo; if (!force) { if (f.coin < 0 && (p.coin || 0) < -f.coin) fail(`銅幣不夠，要 ${-f.coin}`); if (f.g < 0 && p.res.糧 < -f.g) fail('糧不夠'); } p.coin = Math.max(0, (p.coin || 0) + f.coin); if (f.g) p.res.糧 = Math.max(0, f.g > 0 ? Math.max(p.res.糧, Math.min(R.cap(p), p.res.糧 + f.g)) : p.res.糧 + f.g); m.v = r1(clamp(m.v + f.mo, floor(p), 100)); m.pt = Math.max(0, r1(m.pt + f.pt)); if (o.fu) m.fu = (m.fu || []).concat([{ e: o.fu[0], d: day + o.fu[1] }]).slice(-6); x.c = i; return f; };
  O.ruEv = (ctx, a) => { const p = open(ctx), x = p.mo.ev[a.i | 0], c = a.c | 0; if (!x) fail('沒有這件事'); if (x.c != null) fail('這件事決定過了'); if (!E[x.e] || !E[x.e].o[c]) fail('沒有這個選法'); return doEv(p, x, c, dn(ctx.now)); };
  /** 花政績 */
  O.ruDo = (ctx, a) => {
    const p = open(ctx), k = a.k, X = has(U.do, k) ? U.do[k] : null, m = p.mo, day = dn(ctx.now); if (!X) fail('沒有這個'); if (m.pt < X[1]) fail(`政績不夠，要 ${X[1]}`);
    if (k === 'road') { p.pv = Object.assign({}, p.pv, { road: Math.max(ctx.now, (p.pv || {}).road || 0) + DAY }); } else if (k === 'clue') { if (!R.spClue || !R.nx('spy')) fail('暗線還沒開放'); if (!R.spClue(ctx, p)) fail('現在沒有線索可以查'); }
    else if (k === 'hy') { const t = String(a.id || ''); if (!(p.land || []).includes(t)) fail('選一塊自己的地'); m.hy = (m.hy || []).filter(x => x.t >= day && x.k !== t).concat([{ k: t, t: day }]); } else if (k === 'work') { const q = p.queue[0]; if (!q) fail('現在沒有在蓋東西'); q.end = Math.max(ctx.now, q.end - 3 * HOUR); } else if (k === 'cut') m.sh = Math.max(day, m.sh || 0) + 3;
    m.pt = r1(m.pt - X[1]); return { k };
  };
  /** 變法：一條路線一步一步學 */
  O.ruRef = (ctx, a) => { const p = open(ctx), l = a.k, X = has(U.ref, l) ? U.ref[l] : null, m = p.mo; if (!X) fail('沒有這條路線'); const n = (m.rf = m.rf || {})[l] || 0, s = X[1][n]; if (!s) fail('這條路線學完了'); if (m.pt < s[1]) fail(`政績不夠，要 ${s[1]}`); m.pt = r1(m.pt - s[1]); m.rf[l] = n + 1; return { k: l, n: n + 1, x: s[0] }; };

  /* ================= 半夜 12 點 ================= */
  /** 明天民心會變多少（照現在的稅率和地），畫面上也用這個 */
  R.ruNext = (p, day) => { const m = M(p), n = (p.land || []).length, cut = (m.sh || 0) > day, t = U.tax[m.x][2], d = cut ? Math.max(0, t) : t, l = cut ? 0 : -n / U.per, b = (50 - (m.v + d + l)) * U.pull; return { tax: d, land: r1(l), back: r1(b), v: r1(clamp(m.v + d + l + b, floor(p), 100)), coin: Math.round(n * U.tax[m.x][1]) }; };
  /** 誰的地會跑去誰那裡：[{ a 得到的人, b 失去的人, k, out 地滿了放掉的那塊 }]。直接改角色和地圖 */
  R.ruLean = ({ ps, map, meta, now, day }) => {
    const T = map.t, l = [], v = u => ps[u].mo.v, ok = u => ps[u] && ps[u].mo && !ps[u].ai, lost = {}, res = [], al = { al: R.pactNow(meta, now) };
    for (const b of Object.keys(ps)) { if (!ok(b)) continue; const p = ps[b], h = T[R.key(...(p.home || [0, 0]))]; if (h && h.np > now) continue; const busy = new Set(p.squads.filter(s => s.st === 'gar').map(s => s.at)), hy = new Set((p.mo.hy || []).filter(x => x.t >= day - 1).map(x => x.k)), c = {};
      for (const k of p.land || []) { if (busy.has(k) || hy.has(k)) continue; const at = R.unkey(k); if (R.tile(...at).city) continue; for (const q of R.nbrs(...at)) { const o = T[R.key(...q)]; if (o && o.o !== b && ok(o.o) && o.f !== p.fac && !R.allied(al, o.f, p.fac)) (c[o.o] = c[o.o] || new Set()).add(k); } }
      for (const a in c) { const d = v(a) - v(b) - R.moGuard(p), s = U.step.find(x => d >= x[0]); if (s) l.push({ a, b, d, n: s[1] + (rf(ps[a], 'c') >= 4 ? 1 : 0), ks: [...c[a]] }); } }
    l.sort((x, y) => y.d - x.d); for (const x of l) { const A = ps[x.a], B = ps[x.b]; x.ks.sort((p, q) => R.tile(...R.unkey(p)).lv - R.tile(...R.unkey(q)).lv); let n = x.n; for (const k of x.ks) { if (n <= 0 || (lost[x.b] || 0) >= U.max || R.landN(B) <= U.keep) break; if (!B.land.includes(k)) continue;
        let out = null; if (R.landN(A) >= R.landMax(A)) { out = R.swapOut(A, k, map); if (!out) break; } B.land = B.land.filter(y => y !== k); if (B.fi) delete B.fi[k]; T[k] = { o: A.uid, f: A.fac, a: A.alias }; if (out) { A.land = A.land.filter(y => y !== out); delete T[out]; } A.land.push(k); lost[x.b] = (lost[x.b] || 0) + 1; n--; res.push({ a: x.a, b: x.b, k, out }); } }
    return res;
  };
  /** 全部人結算一天。ps＝{ 帳號: 角色 }。回傳 { notes, wlog, n } */
  R.ruNight = ({ ps, map, ec, meta, now, rnd }) => {
    const day = dn(now), notes = [], wlog = []; if (!on() || (ec.rn || 0) >= day) return null; ec.rn = day; const live = {};
    for (const u in ps) { const p = ps[u]; if (p.ai || !p.alias || !p.bld || p.bld.palace < U.pal) continue; const m = init(p, now, rnd); live[u] = p; if (m.d >= day) continue; const late = [];
      for (const x of m.ev) if (x.c == null && E[x.e]) { const i = E[x.e].o.length - 1; doEv(p, x, i, day - 1, 1); late.push(E[x.e].n); }
      const t = R.ruNext(p, day - 1), was = m.v; m.v = t.v; p.coin = (p.coin || 0) + t.coin; const g = r1(m.v / 10 * (R.pjOn && R.pjOn(p.fac, 'tx') ? 1.3 : 1)); m.pt = r1(m.pt + g); m.d = day; const L = { d: day, v: m.v, dv: r1(m.v - was), c: t.coin, pt: g, late, get: 0, lose: 0 }; m.lg = [L].concat(m.lg || []).slice(0, 7);
      if (m.v >= 80 && m.tk !== R.week(now)) { m.tk = R.week(now); p.tokens = (p.tokens || 0) + U.tok; L.tk = U.tok; } if (m.hy) m.hy = m.hy.filter(x => x.t >= day - 1);
      if (m.v < 20 && R.landN(p) > U.keep) { const busy = new Set(p.squads.filter(s => s.st === 'gar').map(s => s.at)), k = p.land.filter(x => !busy.has(x) && !R.tile(...R.unkey(x)).city).sort((x, y) => R.tile(...R.unkey(x)).lv - R.tile(...R.unkey(y)).lv)[0]; if (k) { p.land = p.land.filter(x => x !== k); delete map.t[k]; L.yt = R.tileName(R.tile(...R.unkey(k))); } }
      pick(m, rnd); }
    const mv = R.ruLean({ ps: live, map, meta, now, day }), G = {}, B = {}; mv.forEach(x => { live[x.a].mo.lg[0].get++; live[x.b].mo.lg[0].lose++; (G[x.a] = G[x.a] || []).push(x); (B[x.b] = B[x.b] || []).push(x); });
    for (const u in B) { const who = [...new Set(B[u].map(x => live[x.a].alias))]; notes.push({ k: 'tell', uid: u, tag: 'rule', title: `【民心】${B[u].length} 塊地投靠別人`, body: `${who.join('、')}的民心比你高，邊界的百姓跑過去了` }); } for (const u in G) { const who = [...new Set(G[u].map(x => live[x.b].alias))]; notes.push({ k: 'tell', uid: u, tag: 'rule', title: `【民心】${G[u].length} 塊地來投靠你`, body: `${who.join('、')}的百姓覺得跟著你比較好` }); wlog.push({ t: now, k: 'lean', f: live[u].fac, a: live[u].alias, b: who.join('、'), c: G[u].length }); }
    ec.mo = {}; for (const u in live) ec.mo[u] = [live[u].mo.v, live[u].alias, live[u].fac]; const n = { wei: 0, shu: 0, wu: 0 }; for (const u in ps) if (!ps[u].ai && ps[u].fac && now - Math.max(ps[u].seen || 0, ps[u].last || 0) < 4 * DAY) n[ps[u].fac]++; ec.n = Object.assign({}, n, { avg: Math.max(3, Math.round((n.wei + n.shu + n.wu) / 3)) }); return { notes, wlog, mv, us: Object.keys(live) };
  };
  R.moSeason = p => { delete p.mo; delete p.pv; };
  /** 今天有事沒做 */
  R.ruTodo = (p, now) => { if (!on() || !p || !p.bld || p.bld.palace < U.pal) return ''; const m = p.mo; if (!m) return 'new'; if ((m.ev || []).some(x => x.c == null)) return 'ev'; return ''; };
});
