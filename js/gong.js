/* 《逐鹿》貢品和大主堡 20 級以後。20 級以後糧、木、鐵、石不收，只收三種貢品：魏的烏金、蜀的天錦、吳的明珠。
 * 貢品是地裡長出來的：離哪一國的大主堡越近，那塊地產的那種貢品越多。算的是「最近的第幾塊」（at＝[到第幾塊, 一天多少]），三國一樣多：水和山多的國家不會吃虧。商店和市集都沒賣，只能去佔地、去搶，或跟別人換。
 * 自己國家的貢品只算 1 分，別國的算 3 分或 5 分，每個星期一對調。
 * 資料：p.gp = { wei, shu, wu } 手上有多少；p.gpt 算到什麼時候；p.ps = { d, n } 今天寄出去多少（寄越多抽越重） */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色'), DAY = 864e5, FS = ['wei', 'shu', 'wu'];
  const G = R.GP = {
    n: { wei: '烏金', shu: '天錦', wu: '明珠' }, at: [[30, 40], [80, 20], [170, 8], [300, 3]], from: 20,
    /* 三個人的國家，每一級要幾分 */ need: [14000, 22000, 30000, 40000, 54000], kv: 3000, raid: .15, fee: [.1, .05, 200, .5]
  };
  const on = () => R.nx('gong'), hd = {}, near = f => { if (hd[f]) return hd[f]; const m = hd[f] = {}, a = R.KEEP.at[f], l = []; for (let c = 0; c < R.COLS; c++) for (let r = 0; r < R.ROWS; r++) if (!R.wall(c, r)) l.push([R.hd([c, r], a), c, r]); l.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]); let i = 0; for (const [n, v] of G.at) for (; i < n && i < l.length; i++) m[R.key(l[i][1], l[i][2])] = v; return m; };
  /** 這塊地一天產多少：{ wei: 40 } */
  R.gpTile = k => { const o = {}; for (const f of FS) { const n = near(f)[k]; if (n) o[f] = n; } return o; };
  /** 一天總共產多少 */
  R.gpRate = p => { const o = { wei: 0, shu: 0, wu: 0 }; for (const k of p.land || []) for (const f of FS) o[f] += near(f)[k] || 0; return o; };
  /** 這個星期，f 國捐 k 國的貢品算幾分 */
  R.gpK = (f, k, now) => { if (f === k) return 1; const w = Math.round(Date.parse(R.week(now) + 'T00:00:00Z') / (7 * DAY)) % 2, five = FS[(FS.indexOf(f) + 1 + w) % 3]; return k === five ? 5 : 3; };
  R.gpHave = (p, k) => Math.floor((p.gp || {})[k] || 0);
  /** 時間過去了，地裡長出來的 */
  const grow = (p, now) => { if (!on()) { delete p.gpt; return; } const t = p.gpt; p.gpt = now; if (!t || now <= t) return; const r = R.gpRate(p), d = (now - t) / DAY; for (const f of FS) if (r[f]) { p.gp = p.gp || {}; p.gp[f] = Math.round(((p.gp[f] || 0) + r[f] * d) * 1000) / 1000; } };
  const st0 = R.settle; R.settle = (p, now, speed) => { grow(p, now); return st0(p, now, speed); };
  /** 劫掠：搶走他手上貢品的一成五 */
  R.gpRaid = (p, foe) => { if (!on() || !foe || !foe.gp) return null; const o = {}; for (const f of FS) { const n = Math.floor((foe.gp[f] || 0) * G.raid); if (n > 0) { foe.gp[f] -= n; p.gp = p.gp || {}; p.gp[f] = (p.gp[f] || 0) + n; o[f] = n; } } return Object.keys(o).length ? o : null; };

  /* ================= 大主堡 ================= */
  R.kpMax = () => (on() ? R.KEEP.max : G.from);
  const nd0 = R.kpNeed; R.kpNeed = P => P.lv < G.from ? nd0(P) : P.lv >= R.KEEP.max ? 0 : Math.round(G.need[P.lv - G.from] * Math.max(3, Math.min(16, P.n || 3)) / 3 / 100) * 100;
  /** 捐貢品：a.r＝{ wei, shu, wu } 各多少 */
  O.keepGong = (ctx, a) => {
    const p = needP(ctx), f = p.fac, d = ctx.kd, P = d[f] = R.kpOf(d, f), r = {}; if (!on()) fail('還沒開放'); if (P.lv < G.from) fail(`大主堡 ${G.from} 級以後才收貢品`); if (P.lv >= R.KEEP.max) fail('大主堡已經蓋到最高了');
    let v = 0, n = 0; for (const k of FS) { const x = Math.max(0, Math.floor(+(a.r || {})[k] || 0)); if (x > R.gpHave(p, k)) fail(`${G.n[k]}不夠`); r[k] = x; n += x; v += x * R.gpK(f, k, ctx.now); } if (!n) fail('選要捐多少');
    for (const k of FS) if (r[k]) p.gp[k] -= r[k]; const day = R.day(ctx.now), u = p.dn && p.dn.d === day ? p.dn.m || 0 : 0, mr = Math.min(R.KEEP.mr - u, Math.floor(v / 10)); if (!p.dn || p.dn.d !== day) p.dn = { d: day, c: {} }; p.dn.m = u + mr; if (mr > 0) R.addMerit(p, mr);
    p.kv = (p.kv || 0) + v * G.kv; R.tally(p, 'keep'); R.dqAdd(p, ctx.now, 'donate'); P.xp += v; P.t = Object.assign({}, P.t, { [p.uid]: [p.alias, p.kv] }); P.log = [{ a: p.alias, v, g: 1, t: ctx.now }].concat(P.log || []).slice(0, R.KEEP.log);
    const ups = R.kpGrow(ctx, f, P, p.alias); return { v, n, mr: Math.max(0, mr), ups, lv: P.lv, xp: P.xp, need: R.kpNeed(P) };
  };

  /* ================= 寄東西給別人 ================= */
  /** 可以寄的東西。別的玩法（商道）會再加 */
  R.POST = { gp: { ok: k => FS.includes(k), n: k => G.n[k], w: () => 1, have: R.gpHave, add: (p, k, n) => { p.gp = p.gp || {}; p.gp[k] = (p.gp[k] || 0) + n; } } };
  /** 今天再寄 n 份要抽幾成：從一成開始，每寄 200 份多抽半成，最多一半 */
  R.postFee = (p, now, n) => { const u = p.ps && p.ps.d === R.day(now) ? p.ps.n : 0; return Math.min(G.fee[3], G.fee[0] + G.fee[1] * Math.floor((u + n) / G.fee[2])); };
  O.post = (ctx, a) => {
    const p = needP(ctx), q = ctx.others[a.u], S = Object.prototype.hasOwnProperty.call(R.POST, a.k) && R.POST[a.k], n = Math.floor(+a.n || 0); if (!q || q.ai) fail('找不到這個人'); if (q.uid === p.uid) fail('不能寄給自己'); if (!S || !S.ok(a.g)) fail('沒有這種東西'); if (n < 1) fail('選要寄多少'); if (S.have(p, a.g) < n) fail(`${S.n(a.g)}不夠`);
    const w = Math.round(n * S.w(a.g)), fee = R.postFee(p, ctx.now, w), got = Math.floor(n * (1 - fee)); if (got < 1) fail('太少了，抽完就沒了'); const d = R.day(ctx.now); p.ps = { d, n: (p.ps && p.ps.d === d ? p.ps.n : 0) + w }; S.add(p, a.g, -n); S.add(q, a.g, got); (ctx.touched = ctx.touched || new Set()).add(q.uid);
    (ctx.notes = ctx.notes || []).push({ k: 'tell', uid: q.uid, tag: 'post', title: `${p.alias} 寄東西給你`, body: `${S.n(a.g)} ×${got}` }); return { got, lost: n - got, n: S.n(a.g) };
  };
});
