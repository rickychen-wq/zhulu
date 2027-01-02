/* 《逐鹿》錦囊：六張計策。軍機處每隔一段時間寫好一張，最多存 5 張。
 * 對敵人用的會比軍師智力，成功了對方不一定知道是誰做的；失敗會被抓到。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, HOUR = 3600e3, fail = m => { throw new R.Err(m); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RES = R.RES;
  /** to：land 敵方土地｜home 敵方主城｜foe 敵方任何一格｜me 對自己用。base＝基本成功率 */
  R.PLOTS = {
    fire: { n: '火攻', ic: '焚', to: 'land', base: .6, d: '一塊敵方土地停產 4 小時，駐在那裡的部隊折損 12%。河岸燒不起來，下雨天不能用，東風更容易成功' },
    lure: { n: '調虎離山', ic: '虎', to: 'land', base: .55, d: '把那塊地的駐軍騙回家，連看不到的埋伏也會走。沒有部隊就白費' },
    borrow: { n: '草船借箭', ic: '箭', to: 'home', base: .6, d: '從對方倉庫借走一批資源（每種最多是他倉庫上限的 2%），不用出兵' },
    feint: { n: '無中生有', ic: '虛', to: 'foe', base: 1, d: '派一支假部隊過去。對方會收到敵襲預警，跟真的一模一樣，到了才發現是空的' },
    shadow: { n: '暗度陳倉', ic: '暗', to: 'me', base: 1, d: '下一次攻打其他主公時，對方不會收到預警，地圖上也看不到。行軍慢 30%' },
    empty: { n: '空城計', ic: '城', to: 'me', base: 1, d: '2 小時內，別人偵查你的主城會看到重兵把守。真的沒人在家時有人來劫掠，他的士氣 -25' }
  };
  R.PLOT_IDS = Object.keys(R.PLOTS); R.PLOT_MAX = 5;
  R.plotN = p => Object.values((p.pl || {}).n || {}).reduce((a, b) => a + b, 0);
  /** 軍機處寫一張錦囊要多久（真實時間） */
  R.plotMs = p => (p.bld.strat || 0) ? Math.max(3, 8.5 - p.bld.strat * 0.5) * HOUR * (1 - R.ofc(p, 'strat')) * (1 - R.po(p, 'pm')) : 0;
  R.addPlot = (p, id) => { p.pl = p.pl || { n: {}, t: 0, k: 0 }; if (R.plotN(p) >= R.PLOT_MAX) return false; p.pl.n[id] = (p.pl.n[id] || 0) + 1; return true; };
  /** 隨時間寫出新的錦囊（每個人算出來一樣，不用亂數） */
  R.plotGrow = (p, now) => {
    const ms = R.plotMs(p); if (!ms) return; const L = p.pl = p.pl || { n: {}, t: now, k: 0 }; if (!L.t) L.t = now;
    while (now - L.t >= ms) { if (R.plotN(p) >= R.PLOT_MAX) { L.t = now; break; } L.t += ms; L.k = (L.k || 0) + 1; R.addPlot(p, R.PLOT_IDS[Math.floor(R.hash(L.k * 13 + p.uid.length * 7 + p.uid.charCodeAt(p.uid.length - 1), L.k * 5 + 3) * R.PLOT_IDS.length)]); }
  };
  /* ---------- 軍師 ---------- */
  const wit = (p, g) => { const o = p.gens[g]; return R.mkUnit(g, { lv: R.genLv(o.exp), up: o.up, pt: o.pt, troops: 1, gear: R.gearOf(p, g) }, 0).int; };
  R.advisor = p => { if (p.adv && p.gens[p.adv]) return p.adv; return Object.keys(p.gens).sort((a, b) => wit(p, b) - wit(p, a))[0]; };
  R.wit = p => Math.round(wit(p, R.advisor(p)));
  /** 成功率。foeWit 不知道時傳 null（畫面上只能估） */
  R.plotRate = (p, id, foeWit, o) => { const P = R.PLOTS[id]; if (P.base >= 1) return 1; o = o || {}; let r = P.base + (R.wit(p) - (foeWit == null ? 110 : foeWit)) / 260 - Math.max(0, (o.dist || 0) - 6) * .015; if (id === 'fire' && o.wx === 'east') r += .12; r += R.ofc(p, 'spy'); return clamp(r, .15, .92); };
  /** 為什麼不能對這一格用 */
  R.plotNo = (p, map, id, k, now, season) => {
    const P = R.PLOTS[id], o = ((map && map.t) || {})[k]; if (!P) return '沒有這張錦囊'; if (!((p.pl || {}).n || {})[id]) return `沒有「${P.n}」`; if (P.to === 'me') return '';
    if (!o || o.o === p.uid) return '要選敵方的地'; if (R.pal(map, o.f, p.fac)) return '不能對盟友用'; if (R.curfew(now)) return '宵禁中（00:00～07:00），大家都在睡覺';
    const h = R.homeOf(map, o.o); if (h && h.np > now) return `${o.a} 還在新手保護期`; if (P.to === 'home' && !o.h) return '這張要對主城用'; if (P.to === 'land' && o.h) return '這張要對土地用';
    if (id === 'fire') { if (R.tile(...R.unkey(k)).terr === '河岸') return '河岸燒不起來'; if (R.wxAt(now).id === 'rain') return '下雨天放不了火'; if (o.fi > now) return '這裡已經在燒了'; }
    return '';
  };
  O.setAdv = (ctx, a) => { const p = ctx.p; if (!p || !p.gens[a.g]) fail('你還沒有這位武將'); p.adv = a.g; return { adv: a.g }; };
  /** 用計。a：{ c 錦囊, to 目標 } */
  O.plot = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const id = a.c, now = ctx.now, P = R.PLOTS[id], to = a.to ? [a.to[0] | 0, a.to[1] | 0] : null, k = to ? R.key(...to) : null, no = R.plotNo(p, ctx.map, id, k, now, ctx.season); if (no) fail(no);
    const own = k && ctx.map.t[k], foe = own ? ctx.others[own.o] : null; if (P.to !== 'me' && !foe) fail('找不到這位主公');
    if (--p.pl.n[id] <= 0) delete p.pl.n[id]; R.dqAdd(p, now, 'plot'); R.tally(p, 'plot');
    if (id === 'shadow') { p.sh = 1; return { ok: true, id }; } if (id === 'empty') { p.em = now + 2 * HOUR; return { ok: true, id, until: p.em }; }
    const T = R.tile(...to), name = own.h ? `${own.a}的主城` : R.tileName(T), mine = ctx.map.t[R.key(...p.home)]; if (mine && mine.np) delete mine.np;
    if (id === 'feint') {
      // 跟真的部隊一模一樣：編號、主將、人數、回程時間都要看不出來。是假的這件事只記在自己的角色裡（p.fk）
      const g = Object.keys(p.gens), sum = s => s.tr.reduce((x, y) => x + y, 0), rest = p.squads.filter(s => s.st === 'home' && s.g[0]), lead = rest.length ? rest[Math.floor(ctx.rnd() * rest.length)].g[0] : g[Math.floor(ctx.rnd() * g.length)], n = Math.round(Math.max(1200, ...p.squads.map(sum)) * (.7 + .4 * ctx.rnd()));
      const ms = Math.round(R.wayD(R.way(p.home, to)) * 90e3 / ctx.speed), t1 = now + Math.max(ms, R.warnMs(R.isAI(own.o), !!own.h, ctx.season)), mid = R.mid(ctx); if (R.curfew(t1)) { R.addPlot(p, id); fail('抵達時已經宵禁了'); }
      ctx.live.m = ctx.live.m || {}; const m = ctx.live.m[mid] = { id: mid, u: p.uid, a: p.alias, f: p.fac, lead, from: p.home, to, t0: now, t1, t2: t1 + ms, ph: 'go', tr: n, v: own.o }; (p.fk = p.fk || {})[mid] = 1; if (R.miOn(ctx.meta, 'bluff') && !R.isAI(own.o)) m.tr = m.cl = R.claim(n, ctx.rnd() < .4); if (own.h) m.raid = 1;
      (ctx.notes = ctx.notes || []).push({ uid: own.o, k: 'warn', cl: m.cl || 0, a: p.alias, f: p.fac, raid: !!own.h, name: own.h ? '主城' : name, t1 }); return { ok: true, id, t1 };
    }
    const rate = R.plotRate(p, id, R.wit(foe), { dist: R.way(p.home, to), wx: R.wxAt(now).id }), ok = ctx.rnd() < rate, seen = !ok || ctx.rnd() < .25 + (foe.bld.spy || 0) * .05, by = { a: p.alias, f: p.fac, u: p.uid }; let text = '', them = '', got = null;
    if (ok) {
      if (id === 'fire') {
        own.fi = now + 4 * HOUR; foe.fi = foe.fi || {}; foe.fi[k] = own.fi; const gi = R.garAt(foe, k, now); let d = 0; if (gi >= 0) { const s = foe.squads[gi]; s.tr = s.tr.map(x => { const y = Math.floor(x * .12); d += y; return x - y; }); }
        text = `${name} 燒起來了，停產 4 小時${d ? `，駐軍折損 ${d} 兵` : ''}`; them = `${name} 被人放火，停產 4 小時${d ? `，駐軍折損 ${d} 兵` : ''}`;
      } else if (id === 'lure') {
        const gi = foe.squads.findIndex(s => s.st === 'gar' && s.at === k); if (gi < 0) { text = `${name} 本來就沒有部隊，白忙一場`; } else { const s = foe.squads[gi], amb = s.amb; R.sendHome(foe, s, now, R.travelMs(foe, gi, k, ctx.speed)); delete own.gd; text = `${name} 的${amb ? '伏兵' : '駐軍'}被騙走了，現在是空的`; them = `守在 ${name} 的部隊收到假命令，已經往主城撤退`; }
      } else if (id === 'borrow') { got = {}; const cap = R.cap(p); for (const r of RES) { const n = Math.min(Math.round(R.cap(foe) * .02), Math.floor(foe.res[r] * .08)); if (n > 0) { foe.res[r] -= n; p.res[r] = Math.min(Math.max(cap, p.res[r]), p.res[r] + n); got[r] = n; } } text = `從 ${own.a} 的倉庫借走一批資源`; them = '倉庫少了一批資源，帳對不起來'; }
    } else { text = `「${P.n}」被 ${own.a} 識破了`; them = `識破了 ${p.alias} 的「${P.n}」`; }
    R.tally(ok ? p : foe, ok ? 'plotw' : 'seen'); if (seen && them) R.foeAdd(foe, p, 'plot', k, now); if (foe.ai && R.aiHit && ok) R.aiHit(foe, p, now, ctx.rnd);
    const base = { t: now, tile: to, name, lv: T.lv, c: id, stolen: got }; ctx.reports.push({ uid: p.uid, r: Object.assign({}, base, { kind: 'plot', win: ok, text }) }); if (them) ctx.reports.push({ uid: foe.uid, r: Object.assign({}, base, { kind: 'plotted', dwin: !ok, text: them, by: seen ? by : null }) });
    return { ok, id, text, got, rate };
  };
  /** 假部隊抵達：什麼事都沒發生，對方虛驚一場 */
  R.feintEnd = (ctx, m) => {
    delete ctx.live.m[m.id]; const fk = (ctx.p || {}).fk; if (fk) { delete fk[m.id]; if (!Object.keys(fk).length) delete ctx.p.fk; } const o = (ctx.map.t || {})[R.key(...m.to)], T = R.tile(...m.to), name = m.raid ? '主城' : R.tileName(T), foe = o && ctx.others[o.o];
    if (foe && foe.uid === m.v) { R.foeAdd(foe, ctx.p, 'plot', R.key(...m.to), ctx.now); ctx.reports.push({ uid: foe.uid, r: { t: ctx.now, kind: 'plotted', tile: m.to, name, lv: T.lv, c: 'feint', dwin: false, text: `${m.a} 往 ${name} 的部隊是假的，全是稻草人${m.db ? '。你沒有上當' : ''}`, by: { a: m.a, f: m.f, u: m.u } } }); }
    ctx.reports.push({ uid: m.u, r: { t: ctx.now, kind: 'plot', tile: m.to, name, lv: T.lv, c: 'feint', win: true, text: `假部隊到了 ${o ? o.a : '目標'} 那裡，他應該嚇了一跳` } }); return { feint: true };
  };
  /* ---------- 諸侯也會用計（只有狡詐和貪婪的） ---------- */
  R.aiPlot = (ctx, uid, k) => { const p = ctx.p; if (!['fox', 'thief'].includes(p.ai.ty) || R.isAI(uid) || ctx.rnd() > .5) return false; p.pl = { n: { feint: 1 }, t: ctx.now, k: 0 }; try { O.plot(Object.assign({}, ctx, { others: { [uid]: { uid, squads: [], bld: {}, res: {} } } }), { c: 'feint', to: R.unkey(k) }); return true; } catch (e) { if (!e.user) throw e; return false; } };
});
