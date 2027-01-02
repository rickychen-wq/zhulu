/* 《逐鹿》商道：六種特產、六種成品、四個市集、工坊、商隊、商號、大工程、皇商訂單。
 * 每一國只產兩種特產，一箱成品要用兩國的特產，所以一定要買賣、談條件或去搶。
 * 市場價格照庫存漲跌：有人一直買就漲，一直賣就跌；百姓和諸侯每天把庫存往平常的量拉回兩成五。星晶不會出現在這裡的任何地方。
 *
 * 資料：
 *   world/econ（大家看得到）ec = { rev, h 算到第幾個小時, dn 第幾天, n:{ 國: 幾個人 }, mk:{ 市集:{ 貨: 庫存 } }, ev 現在的行情, sh:{ 市集:[{ u,a,f,v }] } 商號, hd:{ 市集:{ g, s } } 行首調價, tl:{ 市集: 過路費% },
 *     cv:{ id:{ u,a,f,g,to,t0,tm,t1,gd,rb } } 路上的商隊, pj:{ 國:{ x:{ 工程: 箱 }, dn:[工程], t } }, rt:{ 帳號: 1 } 誰有東西可以領, bn:{ 市集: 幾個人出價 }, sw 哪一週競標過, lg 最近的事 }
 *   admin/econ（只有伺服器）ex = { nev 下一件行情, cv:{ id:{ ld 載的貨, by 要買的, bud 預算, sq 護送第幾隊 } }, bd:{ 市集:{ 帳號:{ a,f,v,n,t } } }, rt:{ 帳號:{ coin, goods } }, sp 臥底, ct 密約 }
 *   角色：p.wh 貨棧 { 貨: 幾份 }、p.wt 特產算到什麼時候、p.tfk 第一種特產佔幾成（0～10）、p.ws { l 工坊等級, q:[{ g,n,t0,t1 }] }、p.od { w, d:[做完的訂單] }、squads[i].kt 出征要帶的成品 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色'), MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR, FS = ['wei', 'shu', 'wu'], has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o || {}, k), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), fmt = n => Math.round(n).toLocaleString('en-US');
  R.GOOD = {
    ma: { n: '戰馬', f: 'wei', b: 15 }, tan: { n: '石炭', f: 'wei', b: 15 }, jin: { n: '蜀錦', f: 'shu', b: 15 }, yao: { n: '藥材', f: 'shu', b: 15 }, yan: { n: '海鹽', f: 'wu', b: 15 }, you: { n: '桐油', f: 'wu', b: 15 },
    gc: { n: '工程車', m: ['ma', 'you'], b: 240, d: '蓋房子或練兵少等 1 小時' }, jc: { n: '金瘡藥', m: ['yao', 'tan'], b: 240, d: '出征帶著，打贏補回這一場折損的一半，回城也快一半' }, mk: { n: '馬鎧', m: ['ma', 'jin'], b: 240, d: '出征帶著，這一趟全隊受到的傷害 -8%' },
    jg: { n: '精鋼', m: ['tan', 'yan'], b: 240, d: '神器衝六星、七星，這一次成功率 +3%，每多一箱效果少一成' }, hy: { n: '火油罐', m: ['you', 'jin'], b: 240, d: '攻城帶著，這一場打掉的城防多一半' }, zj: { n: '賑濟車', m: ['yao', 'yan'], b: 240, d: '民心 +3' }
  };
  const GD = R.GOOD, SP = Object.keys(GD).filter(k => GD[k].f), PR = Object.keys(GD).filter(k => GD[k].m), MK = ['wei', 'shu', 'wu', 'luo']; R.GOOD_SP = SP; R.GOOD_PR = PR;
  const E = R.EC = {
    mk: MK, mn: { wei: '魏國市集', shu: '蜀國市集', wu: '吳國市集', luo: '洛陽市集' }, s0: 150, p0: 14, home: 1.9, away: .5, pull: .25, lo: .35, hi: 3, fee: .04, cut: .6, tf: 120, keep: 300, rot: .1, tpal: 8,
    per: { 糧: 3e4, 木: 2e4, 鐵: 1e4 }, use: 5, ws: 10, evd: 2, evs: .35, shops: 5, bidMin: 50, head: .1, toll: 3, tollMax: 10,
    trip: { luo: 90 * MIN, near: 150 * MIN, far: 240 * MIN }, box: 8, rob: .4, robWait: 20 * MIN, robIn: 5 * MIN, buy: 300, spt: 15,
    pj: { yh: ['運河', '全國的商隊快三成，別國的商隊來這裡賣東西，過路費加倍'], tx: ['太學', '每天的政績多三成'], fh: ['烽火台', '護送的隊伍強兩成，每天多一條抓臥底的線索'], jq: ['軍器監', '馬鎧、金瘡藥、火油罐、精鋼的效果多一半'], cp: ['常平倉', '全國的民心不會低於 40'], tq: ['銅雀台', '每人每週多 2 張招募令'] }, pjn: [80, 160, 240]
  };
  const on = () => R.nx('trade');
  R.gdW = k => (GD[k].f ? 1 : E.box);
  R.whN = (p, k) => Math.floor((p.wh || {})[k] || 0);
  const add = R.whAdd = (p, k, n) => { p.wh = p.wh || {}; p.wh[k] = Math.max(0, Math.round(((p.wh[k] || 0) + n) * 1000) / 1000); if (!p.wh[k]) delete p.wh[k]; };
  if (R.POST) R.POST.gd = { ok: k => has(GD, k), n: k => GD[k].n, w: k => (GD[k].f ? .5 : 4), have: R.whN, add };
  /* 治理的變法、大工程會改這些（rule.js、下面的 pjOn） */
  R.refK = () => 0;
  let PJ = {}; const use0 = R.npUse; R.npUse = meta => { use0(meta); PJ = (meta || {}).pj || {}; };
  /** 這一國蓋好這座工程了沒 */
  R.pjOn = (f, id) => on() && (PJ[f] || []).includes(id);

  /* ================= 特產坊、貨棧、工坊 ================= */
  R.mine2 = p => SP.filter(k => GD[k].f === p.fac);
  /** 特產地：地圖上 18 塊，佔到一塊一天多 15 份，通常是別國的特產 */
  let spt = null; R.sptOf = k => { if (!spt) { spt = {}; const l = []; for (let c = 1; c < R.COLS - 1; c++) for (let r = 1; r < R.ROWS - 1; r++) { const t = R.tile(c, r); if (t.no || t.city || t.poi || t.lv < 4) continue; let h = Math.imul(c * 73856093 ^ r * 19349663, 2654435761) >>> 0; l.push([h, c, r]); } l.sort((a, b) => a[0] - b[0]); const got = []; for (const [, c, r] of l) { if (got.length >= 18) break; if (got.some(x => R.hd(x, [c, r]) < 7)) continue; const near = FS.slice().sort((a, b) => R.hd(R.KEEP.at[a], [c, r]) - R.hd(R.KEEP.at[b], [c, r]))[0], o = SP.filter(k => GD[k].f !== near), n = got.length; spt[R.key(c, r)] = o[n % o.length]; got.push([c, r]); } } return spt[k] || null; };
  R.sptAll = () => { R.sptOf('0,0'); return spt; };
  /** 一天產多少：{ 貨: 份 } */
  R.tfRate = p => { const [a, b] = R.mine2(p), s = clamp(p.tfk == null ? 5 : p.tfk, 0, 10) / 10, n = E.tf * (1 + R.refK(p, 'tf')), o = { [a]: n * s, [b]: n * (1 - s) }; for (const k of p.land || []) { const g = R.sptOf(k); if (g) o[g] = (o[g] || 0) + E.spt; } const x = R.refK(p, 'far'); if (x) for (const g of SP) if (GD[g].f !== p.fac) o[g] = (o[g] || 0) + x / 4; return o; };
  const grow = (p, now) => {
    if (!on() || p.ai) { delete p.wt; return; } const t = p.wt; p.wt = now; if (!t || now <= t) return; const d = (now - t) / DAY, r = R.tfRate(p); if (p.bld && p.bld.palace >= E.tpal) for (const k in r) if (r[k] > 0) add(p, k, r[k] * d);
    for (const k of SP) { const n = (p.wh || {})[k] || 0; if (n > E.keep) add(p, k, -(n - E.keep) * (1 - Math.pow(1 - E.rot, d))); }
    const w = p.ws; if (w && w.q && w.q.length) { const l = w.q.filter(x => x.t1 <= now); l.forEach(x => { add(p, x.g, Math.floor(x.n * (1 + R.refK(p, 'wx')) + (x.n * R.refK(p, 'wx') % 1 ? .5 : 0))); p.wm = (p.wm || 0) + x.n; }); if (l.length) w.q = w.q.filter(x => x.t1 > now); }
  };
  const st0 = R.settle; R.settle = (p, now, speed) => { grow(p, now); return st0(p, now, speed); };
  const open = ctx => { const p = needP(ctx); if (!on()) fail('商道還沒開放'); if (p.bld.palace < E.tpal) fail(`主城府 ${E.tpal} 級開放`); return p; };
  O.tfSet = (ctx, a) => { const p = open(ctx), v = Math.round(+a.v); if (!(v >= 0 && v <= 10)) fail('比例不對'); p.tfk = v; return { v }; };
  R.wsLv = p => (p.ws && p.ws.l) || 1;
  /** 一天做幾箱 */
  R.wsDay = p => Math.round((4 + (R.wsLv(p) - 1) * 16 / (E.ws - 1)) * (1 + R.refK(p, 'ws')) * 10) / 10;
  R.wsUp = l => ({ coin: 150 * l * l, 木: 3e5 * l, 鐵: 3e5 * l });
  O.wsUp = ctx => { const p = open(ctx), l = R.wsLv(p); if (l >= E.ws) fail('工坊已經最高了'); const c = R.wsUp(l); if ((p.coin || 0) < c.coin) fail('銅幣不夠'); if (p.res.木 < c.木) fail('木不夠'); if (p.res.鐵 < c.鐵) fail('鐵不夠'); p.coin -= c.coin; p.res.木 -= c.木; p.res.鐵 -= c.鐵; p.ws = Object.assign({ q: [] }, p.ws, { l: l + 1 }); return { l: l + 1 }; };
  /** 做 n 箱要什麼 */
  R.wsCost = (g, n) => { const o = { gd: {}, res: {} }; GD[g].m.forEach(m => { o.gd[m] = E.use * n; }); for (const r in E.per) o.res[r] = E.per[r] * n; return o; };
  O.wsGo = (ctx, a) => {
    const p = open(ctx), g = a.g, n = Math.floor(+a.n || 0); if (!PR.includes(g)) fail('工坊不會做這個'); if (n < 1 || n > 60) fail('一次做 1 到 60 箱'); p.ws = Object.assign({ l: 1, q: [] }, p.ws); if (p.ws.q.length >= 3) fail('排三批就滿了，等做完再排'); const c = R.wsCost(g, n);
    for (const m in c.gd) if (R.whN(p, m) < c.gd[m]) fail(`${GD[m].n}不夠，要 ${c.gd[m]} 份`); for (const r in c.res) if (p.res[r] < c.res[r]) fail(r + '不夠'); for (const m in c.gd) add(p, m, -c.gd[m]); for (const r in c.res) p.res[r] -= c.res[r];
    const t0 = Math.max(ctx.now, ...p.ws.q.map(x => x.t1)), t1 = t0 + Math.round(n * DAY / R.wsDay(p)); p.ws.q = p.ws.q.concat([{ g, n, t0, t1 }]); return { g, n, t1 };
  };

  /* ================= 市集：價格 ================= */
  /** 平常的庫存 */
  R.ecStd = (ec, m, g) => { const n = Math.max(3, ((ec.n || {}).avg) || 3); return GD[g].f ? E.s0 * n : E.p0 * n; };
  const mid0 = (ec, m, g) => R.ecStd(ec, m, g) * (GD[g].m ? .95 : m === 'luo' ? 1 : GD[g].f === m ? E.home : E.away), aim = (ec, m, g) => mid0(ec, m, g) * (ec.ev && ec.ev.m === m && ec.ev.g === g ? (ec.ev.k ? 2.4 : E.evs) : 1);
  R.ecPrice = (ec, m, g, d) => { const s = Math.max(1, ((ec.mk[m] || {})[g] || 0) + (d || 0)), h = (ec.hd || {})[m]; return GD[g].b * clamp(R.ecStd(ec, m, g) / s, E.lo, E.hi) * (h && h.g === g ? 1 + h.s * E.head : 1); };
  /** 買或賣 n 份一共多少（一份一份算，買越多越貴），手續費還沒算 */
  R.ecSum = (ec, m, g, n, buy) => { let t = 0; for (let i = 0; i < n; i++) t += R.ecPrice(ec, m, g, buy ? -i : i + 1); return t; };
  /** 他的手續費：信譽低的人比較貴 */
  R.ecFee = (ec, u) => { const c = (ec.cr || {})[u]; return E.fee * (c == null || c >= 50 ? 1 : 1 + (50 - c) / 50); };
  const give = (ec, ex, u, o) => { const r = (ex.rt = ex.rt || {})[u] = ex.rt[u] || { coin: 0, gd: {} }; r.coin += o.coin || 0; for (const k in o.gd || {}) r.gd[k] = (r.gd[k] || 0) + o.gd[k]; (ec.rt = ec.rt || {})[u] = 1; }; R.ecGive = give;
  /** 手續費和過路費：六成分給那個市集的五個商號，沒人的空位就沒有了 */
  const cut = (ec, ex, m, v) => { const l = (ec.sh || {})[m] || []; for (const s of l) if (s && s.u) give(ec, ex, s.u, { coin: v * E.cut / E.shops }); };
  const trade = (ec, ex, m, g, n, buy, u, bonus) => { const x = R.ecSum(ec, m, g, n, buy) * (1 + (bonus || 0)), fee = x * R.ecFee(ec, u); ec.mk[m][g] = Math.max(1, ec.mk[m][g] + (buy ? -n : n)); cut(ec, ex, m, fee); return buy ? x + fee : x - fee; };
  const log = R.ecLog = (ec, now, k, o) => { ec.lg = [Object.assign({ t: now, k }, o)].concat(ec.lg || []).slice(0, 24); };
  R.ecNew = (now, n) => { const ec = { h: Math.floor(now / HOUR), dn: Math.floor((now + 8 * HOUR) / DAY), n: Object.assign({ avg: 3 }, n), mk: {}, ev: null, sh: {}, hd: {}, tl: {}, cv: {}, pj: {}, rt: {}, bn: {}, sw: '', lg: [] }; for (const m of MK) { ec.mk[m] = {}; for (const g in GD) ec.mk[m][g] = Math.round(mid0(ec, m, g)); } return ec; };
  R.exNew = () => ({ nev: null, cv: {}, bd: {}, rt: {}, sp: {}, ct: {} });
  /** 行情：哪一個市集、哪一種貨、k 1＝太多（便宜）0＝缺貨（貴） */
  const roll = rnd => { const m = MK[Math.floor(rnd() * 4)], l = SP.filter(g => GD[g].f !== m), k = rnd() < .3 ? 1 : 0; return { m, g: l[Math.floor(rnd() * l.length)], k }; };
  const EVT = { ma: ['馬瘟', '馬群剛到'], tan: ['礦坑淹水', '挖到新礦脈'], jin: ['織坊失火', '新絲收成'], yao: ['疫病流行', '藥農豐收'], yan: ['海上起大風', '鹽船進港'], you: ['油庫走水', '新油上市'] }; R.ecEvN = e => (e ? `${E.mn[e.m]}：${EVT[e.g][e.k]}，${GD[e.g].n}變${e.k ? '便宜' : '貴'}了` : '');
  /** 時間往前走：百姓的買賣、行情、競標、商隊。誰碰到都會先跑這個，跑幾次結果都一樣。回傳要通知的人 */
  R.ecRun = (ec, ex, now, rnd) => {
    const out = []; if (ec.end) return out; const h = Math.floor(now / HOUR), k = Math.min(240, h - ec.h), q = 1 - Math.pow(1 - E.pull, 1 / 24);
    for (const c of Object.entries(ec.cv).filter(([, c]) => c.tm <= now || c.t1 <= now).sort((a, b) => a[1].tm - b[1].tm)) run1(ec, ex, c[0], now, out);
    if (k > 0) { ec.h = h; for (const m of MK) for (const g in GD) { const a = aim(ec, m, g), v = ec.mk[m][g]; ec.mk[m][g] = Math.round((v + (a - v) * (1 - Math.pow(1 - q, k))) * 100) / 100; } }
    const dn = Math.floor((now + 8 * HOUR) / DAY); if (!ex.nev) ex.nev = roll(rnd); if (dn > ec.dn) {
      ec.dn = dn; if (dn % E.evd === 0) { ec.ev = Object.assign(ex.nev, { t: now }); ex.nev = roll(rnd); ec.mk[ec.ev.m][ec.ev.g] *= ec.ev.k ? 1.8 : .5; log(ec, now, 'ev', { m: ec.ev.m, g: ec.ev.g, v: ec.ev.k }); }
      const w = R.week(now); if (ec.sw !== w) { ec.sw = w; bids(ec, ex, now, out); }
    } return out;
  };

  /* ================= 自己國家的市集：直接買賣 ================= */
  const need = ctx => { const p = open(ctx); if (!ctx.ec || !ctx.ex) fail('市集還沒開張'); (ctx.notes2 = ctx.notes2 || []).push(...R.ecRun(ctx.ec, ctx.ex, ctx.now, ctx.rnd)); pull(ctx); return p; }; R.ecNeed = need;
  /** 有東西可以領就自動領：商隊回來的貨、商號的收入、沒標到退回來的錢 */
  const pull = ctx => { const p = ctx.p, r = (ctx.ex.rt || {})[p.uid]; if (!r) return null; delete ctx.ex.rt[p.uid]; if (ctx.ec.rt) delete ctx.ec.rt[p.uid]; const c = Math.floor(r.coin); p.coin = (p.coin || 0) + c; for (const k in r.gd) if (has(GD, k)) add(p, k, r.gd[k]); ctx.got = { coin: c, gd: r.gd }; return ctx.got; };
  O.ecSync = ctx => { need(ctx); return { got: ctx.got || null }; };
  /** 這星期賣了多少（新計分的「商道」看這個） */
  const sold = (ec, u, v) => { (ec.tw = ec.tw || {})[u] = Math.floor((ec.tw[u] || 0) + v); };
  O.mkt = (ctx, a) => {
    const p = need(ctx), g = a.g, n = Math.floor(+a.n || 0), m = p.fac, buy = !!a.b; if (!has(GD, g)) fail('沒有這種貨'); if (n < 1 || n > 500) fail('一次 1 到 500 份'); if (buy) { if (ctx.ec.mk[m][g] - n < 1) fail('市集沒有這麼多'); } else if (R.whN(p, g) < n) fail(`${GD[g].n}不夠`);
    const pre = R.ecSum(ctx.ec, m, g, n, buy) * (1 + (buy ? 1 : -1) * R.ecFee(ctx.ec, p.uid)); if (a.x && (buy ? pre > a.x * 1.06 : pre < a.x * .94)) fail('價格剛剛變了，再看一次'); if (buy && (p.coin || 0) < Math.ceil(pre)) fail(`銅幣不夠，要 ${fmt(pre)}`);
    const v = trade(ctx.ec, ctx.ex, m, g, n, buy, p.uid); if (buy) { p.coin -= Math.ceil(v); add(p, g, n); } else { p.coin = (p.coin || 0) + Math.floor(v); add(p, g, -n); sold(ctx.ec, p.uid, v); } pull(ctx); return { g, n, v: buy ? Math.ceil(v) : Math.floor(v), b: buy ? 1 : 0 };
  };

  /* ================= 商隊 ================= */
  R.cvMax = p => 1 + (p.bld.relay >= 10 ? 1 : 0) + (p.bld.relay >= 20 ? 1 : 0) + R.refK(p, 'cv');
  /** 帶得動多少（特產一份算 1，成品一箱算 8） */
  R.cvCap = (p, g) => Math.round(50 + R.polOf(p, g) * .7);
  /** 賣東西多賺幾成：政治 60 剛好不賺不賠，100 多一成 */
  R.cvSell = (p, g) => clamp((R.polOf(p, g) - 60) / 400, -.1, .15);
  /** 來回要多久 */
  R.cvMs = (p, to, now) => Math.round((to === 'luo' ? E.trip.luo : p.fac === 'shu' || to === 'shu' ? E.trip.far : E.trip.near) * (R.pjOn(p.fac, 'yh') ? .7 : 1) * (p.pv && p.pv.road > now ? .8 : 1));
  const wt = l => Object.entries(l || {}).reduce((s, [k, n]) => s + R.gdW(k) * n, 0), busyG = (p, ec, g) => p.squads.some(s => s.g.includes(g)) || Object.values(p.of || {}).includes(g) || Object.values(ec.cv).some(c => c.u === p.uid && c.g === g) || Object.values((R.spMine ? R.spMine(p) : {})).includes(g); R.idleG = busyG;
  const list = (x, lim) => { const o = {}; if (x && typeof x === 'object') for (const k of Object.keys(x)) { const n = Math.floor(+x[k] || 0); if (has(GD, k) && n > 0) o[k] = Math.min(n, lim); } return o; };
  O.cvGo = (ctx, a) => {
    const p = need(ctx), ec = ctx.ec, g = a.g, to = a.m, ld = list(a.ld, 999), by = list(a.by, 999), bud = Math.floor(+a.v || 0), sq = a.sq == null || a.sq === '' ? -1 : a.sq | 0; if (!MK.includes(to) || to === p.fac) fail('選一個別的市集'); if (!has(p.gens, g)) fail('選一位武將帶隊'); if (busyG(p, ec, g)) fail(`${R.GEN[g].n}在忙，換一位閒著的`);
    if (Object.values(ec.cv).filter(c => c.u === p.uid).length >= R.cvMax(p)) fail(`一次最多 ${R.cvMax(p)} 支商隊，驛站 10 級和 20 級各多一支`); if (!Object.keys(ld).length && !Object.keys(by).length) fail('選要帶什麼、買什麼'); const cap = R.cvCap(p, g); if (wt(ld) > cap || wt(by) > cap) fail(`${R.GEN[g].n}最多帶 ${cap}`);
    for (const k in ld) if (R.whN(p, k) < ld[k]) fail(`${GD[k].n}不夠`); if (bud < 0 || bud > (p.coin || 0)) fail('銅幣不夠'); let gd = 0; if (sq >= 0) { const s = p.squads[sq]; if (!s || sq >= R.squadSlots(p) || s.st !== 'home' || !s.g[0] || s.tr[0] <= 0) fail('這一隊不能護送'); gd = 1; }
    for (const k in ld) add(p, k, -ld[k]); p.coin -= bud; const ms = R.cvMs(p, to, ctx.now), id = 'c' + ctx.now.toString(36) + Math.floor(ctx.rnd() * 1296).toString(36), t1 = ctx.now + ms; ec.cv[id] = { u: p.uid, a: p.alias, f: p.fac, g, to, t0: ctx.now, tm: ctx.now + Math.round(ms / 2), t1, gd };
    ctx.ex.cv[id] = { ld, by, bud, sq, k: R.cvSell(p, g) }; if (R.ctPass && R.ctPass(ctx.ex, p.uid, to)) ctx.ex.cv[id].fr = 1; if (gd) { const s = p.squads[sq]; R.sendHome(p, s, ctx.now, ms); s.cv = 1; } p.ct = p.ct || {}; p.ct.cv = (p.ct.cv || 0) + 1; return { id, t1 };
  };
  /** 一支商隊走到一半（賣、買）、走完（東西放到可以領的地方） */
  const run1 = (ec, ex, id, now, out) => {
    const c = ec.cv[id], x = ex.cv[id]; if (!x) { delete ec.cv[id]; return; }
    if (c.tm <= now && !x.dn) {
      let got = 0; for (const k in x.ld) got += trade(ec, ex, c.to, k, x.ld[k], false, c.u, x.k); if (c.to !== 'luo' && c.to !== c.f && !x.fr) { let t = ((ec.tl || {})[c.to] == null ? E.toll : ec.tl[c.to]) / 100; if (R.pjOn(c.to, 'yh')) t *= 2; const v = got * t; got -= v; x.tl = Math.round(v); cut(ec, ex, c.to, v / E.cut * .9); }
      x.sold = Math.round(got); sold(ec, c.u, got); let bag = got + x.bud, sp = 0; x.gt = {}; for (const k in x.by) { let n = 0; while (n < x.by[k]) { const v = R.ecPrice(ec, c.to, k) * (1 + R.ecFee(ec, c.u)); if (v > bag || ec.mk[c.to][k] <= 2) break; bag -= v; sp += v; ec.mk[c.to][k] -= 1; cut(ec, ex, c.to, v * E.fee); n++; } if (n) x.gt[k] = n; } x.coin = Math.floor(bag); x.sp = Math.round(sp); x.dn = 1;
    }
    if (c.t1 <= now) { give(ec, ex, c.u, { coin: x.coin, gd: x.gt }); const n = x.coin - x.bud; out.push({ k: 'tell', uid: c.u, tag: 'cv', title: '【商隊】回來了', body: `${E.mn[c.to]}：賣了 ${fmt(x.sold)} 銅幣${Object.keys(x.gt).length ? `，買回${Object.entries(x.gt).map(([k, v]) => `${GD[k].n} ${v}`).join('、')}` : ''}${c.rb ? '。路上被搶過' : ''}`, v: n }); (ex.his = ex.his || {})[c.u] = [{ t: c.t1, to: c.to, g: c.g, sold: x.sold, sp: x.sp, gt: x.gt, tl: x.tl || 0, rb: c.rb || 0 }].concat(ex.his[c.u] || []).slice(0, 5); delete ec.cv[id]; delete ex.cv[id]; }
  };
  /** 看自己的商隊載了什麼、最近五趟的帳（公開的資料裡沒有） */
  O.cvMine = ctx => { const p = need(ctx), o = {}; for (const id in ctx.ec.cv) if (ctx.ec.cv[id].u === p.uid) o[id] = ctx.ex.cv[id]; return { cv: o, his: (ctx.ex.his || {})[p.uid] || [], bid: Object.fromEntries(MK.map(m => [m, ((ctx.ex.bd || {})[m] || {})[p.uid] || null]).filter(x => x[1])) }; };
  /** 能不能搶：null＝可以 */
  R.cvRobWhy = (p, c, now, meta) => { const h = (now / HOUR + 8) % 24; return !c ? '這支商隊已經走了' : c.f === p.fac ? '自己國家的商隊' : R.allied({ al: R.pactNow(meta, now) }, c.f, p.fac) ? '盟國的商隊' : h < 7 ? '半夜 12 點到早上 7 點不能搶商隊' : c.rb ? '已經被搶過一次了' : now - c.t0 < E.robIn ? '剛出城，還追不到' : c.t1 - now < 60e3 ? '快到家了，追不上' : p.rk > now ? `你的人剛搶完，${Math.ceil((p.rk - now) / MIN)} 分鐘後再來` : null; };
  O.cvRob = (ctx, a) => {
    const p = need(ctx), id = String(a.id || ''), c = has(ctx.ec.cv, id) ? ctx.ec.cv[id] : null, why = R.cvRobWhy(p, c, ctx.now, ctx.meta); if (why) fail(why); const q = ctx.others[c.u], x = ctx.ex.cv[id], i = a.i | 0, s = p.squads[i]; if (!q || !x || a.u !== c.u) fail('找不到這支商隊'); if (!s || i >= R.squadSlots(p) || s.st !== 'home' || !s.g[0] || s.tr[0] <= 0) fail('這一隊不能出門'); if (R.ctHit) R.ctHit(ctx, p, c.u);
    const gs = x.sq >= 0 && q.squads[x.sq] && q.squads[x.sq].cv ? q.squads[x.sq] : null, A = R.squadUnits(p, i), M = gs ? null : R.militia(q), D = gs ? R.squadUnits(q, x.sq) : M.units; if (gs && R.pjOn(q.fac, 'fh')) D.forEach(u => { u.dmg += .1; u.grd = (u.grd || 0) - .1; }); const seed = Math.floor(ctx.rnd() * 2 ** 31), form = [s.fm || null, gs ? gs.fm || null : M.form], fd = { terr: '平原', wx: R.wxAt(ctx.now).id, night: R.wxAt(ctx.now).night }, b = R.battle(A, D, seed, { form, terr: fd.terr, wx: fd.wx, night: fd.night });
    b.a.forEach(u => { s.tr[A.find(y => y.id === u.id).slot] = u.end; }); if (gs) b.d.forEach(u => { gs.tr[D.find(y => y.id === u.id).slot] = u.end; }); R.drKill(p, b, 0, q, ctx.now); if (gs) R.drKill(q, b, 1, p, ctx.now); p.rk = ctx.now + E.robWait; const got = {}, bag = x.dn ? x.gt : x.ld;
    if (b.win) { c.rb = 1; for (const k in bag) { const n = Math.floor(bag[k] * E.rob); if (n > 0) { bag[k] -= n; got[k] = n; add(p, k, n); } } R.foeAdd(q, p, 'raid', R.key(...p.home), ctx.now); p.wins = (p.wins || 0) + 1; log(ctx.ec, ctx.now, 'rob', { a: p.alias, f: p.fac, b: q.alias, g: q.fac }); } if (R.ctSee) R.ctSee(ctx, 'rob', p.uid, c.u, b.win);
    const rep = { t: ctx.now, kind: 'raid', cv: 1, tile: p.home, name: `${q.alias}的商隊`, lv: q.bld.palace, win: b.win, draw: b.draw, rounds: b.rounds, a: b.a, d: b.d, foe: { a: q.alias, f: q.fac, u: q.uid }, bt: R.packBattle(b, form, fd), guard: M ? '護衛' : null, gar: gs ? { amb: false, a: q.alias, f: q.fac, home: false } : null, loot: null, got, mr: 0 };
    ctx.reports.push({ uid: p.uid, r: rep }, { uid: q.uid, r: Object.assign({}, rep, { kind: 'raided', by: { a: p.alias, f: p.fac, u: p.uid }, dwin: !b.win && !b.draw }) }); (ctx.touched = ctx.touched || new Set()).add(q.uid); (ctx.notes = ctx.notes || []).push({ k: 'tell', uid: q.uid, tag: 'cv', title: b.win ? '【商隊】被搶了' : '【商隊】擋下搶匪', body: b.win ? `${p.alias} 搶走${Object.entries(got).map(([k, v]) => `${GD[k].n} ${v}`).join('、') || '一點東西'}` : `${p.alias} 想搶你的商隊，沒有成功` });
    return { win: b.win, got };
  };

  /* ================= 商號 ================= */
  /** 出價：每個市集一張單，v＝一個商號出多少，n＝要幾個。錢先收，沒標到退回 */
  O.shopBid = (ctx, a) => {
    const p = need(ctx), m = a.m, v = Math.floor(+a.v || 0), n = Math.floor(+a.n || 0); if (!MK.includes(m)) fail('沒有這個市集'); const B = (ctx.ex.bd = ctx.ex.bd || {})[m] = ctx.ex.bd[m] || {}, old = B[p.uid], back = old ? old.v * old.n : 0; if (n < 0 || n > E.shops) fail(`一個市集最多 ${E.shops} 個商號`);
    if (!n) { if (!old) fail('你沒有出價'); p.coin += back; delete B[p.uid]; } else { if (v < E.bidMin) fail(`一個最少出 ${E.bidMin}`); if ((p.coin || 0) + back < v * n) fail('銅幣不夠'); p.coin += back - v * n; B[p.uid] = { a: p.alias, f: p.fac, v, n, t: ctx.now }; } (ctx.ec.bn = ctx.ec.bn || {})[m] = Object.keys(B).length; return { m, v, n, back };
  };
  const bids = (ec, ex, now, out) => {
    for (const m of MK) { const B = (ex.bd || {})[m] || {}, l = []; for (const u in B) for (let i = 0; i < B[u].n; i++) l.push(Object.assign({ u }, B[u])); l.sort((a, b) => b.v - a.v || a.t - b.t); const win = l.slice(0, E.shops), n = {}; win.forEach(x => { n[x.u] = (n[x.u] || 0) + 1; });
      for (const u in B) { const lost = B[u].n - (n[u] || 0); if (lost > 0) give(ec, ex, u, { coin: lost * B[u].v }); out.push({ k: 'tell', uid: u, tag: 'shop', title: '【商號】競標結果', body: n[u] ? `${E.mn[m]}標到 ${n[u]} 個${n[u] >= 3 ? '，你是這裡的行首' : ''}` : `${E.mn[m]}沒有標到，錢退給你了` }); }
      ec.sh[m] = win.map(x => ({ u: x.u, a: x.a, f: x.f, v: x.v })); const hd = Object.keys(n).find(u => n[u] >= 3); if (!hd || !ec.hd[m] || ec.hd[m].u !== hd) { delete ec.hd[m]; if (ec.tl) delete ec.tl[m]; } if (win.length) log(ec, now, 'shop', { m, l: Object.keys(n).map(u => [B[u].a, B[u].f, n[u]]) }); }
    ex.bd = {}; ec.bn = {};
  };
  /** 這個市集的行首是誰（三個商號以上） */
  R.ecHead = (ec, m) => { const n = {}; for (const s of (ec.sh || {})[m] || []) n[s.u] = (n[s.u] || 0) + 1; return Object.keys(n).find(u => n[u] >= 3) || null; };
  /** 行首：一種貨貴一成或便宜一成、過路費幾% */
  O.shopSet = (ctx, a) => { const p = need(ctx), m = a.m; if (!MK.includes(m) || R.ecHead(ctx.ec, m) !== p.uid) fail('你不是這裡的行首'); if (a.g != null) { if (a.g === '') delete ctx.ec.hd[m]; else { if (!has(GD, a.g)) fail('沒有這種貨'); ctx.ec.hd[m] = { u: p.uid, g: a.g, s: a.k ? 1 : -1 }; } } if (a.v != null) { const v = Math.round(+a.v); if (!(v >= 0 && v <= E.tollMax)) fail(`過路費 0 到 ${E.tollMax}%`); (ctx.ec.tl = ctx.ec.tl || {})[m] = v; } return {}; };

  /* ================= 成品怎麼用 ================= */
  const KIT = ['jc', 'mk', 'hy'], kx = p => (R.pjOn(p.fac, 'jq') ? 1.5 : 1);
  /** 出征要帶什麼：設定好以後每次出征自動帶，沒貨就不帶 */
  O.kit = (ctx, a) => { const p = open(ctx), s = p.squads[a.i | 0], g = a.g; if (!s) fail('沒有這一隊'); if (!KIT.includes(g)) fail('這個不能帶去打仗'); s.kt = Object.assign({}, s.kt); if (s.kt[g]) delete s.kt[g]; else s.kt[g] = 1; if (!Object.keys(s.kt).length) delete s.kt; return { on: !!(s.kt && s.kt[g]) }; };
  /** 出發的時候真的從貨棧拿走。city＝要去攻城（火油罐只有攻城才帶） */
  R.kitLoad = (p, s, city) => { delete s.ku; if (!on() || !s.kt) return null; const u = {}; for (const g of KIT) if (s.kt[g] && (g !== 'hy' || city) && R.whN(p, g) >= 1) { add(p, g, -1); u[g] = 1; } if (Object.keys(u).length) s.ku = u; return s.ku || null; };
  R.kitGuard = (p, s) => (s.ku && s.ku.mk ? .08 * kx(p) : 0); R.kitSiege = (p, s) => (s.ku && s.ku.hy ? 1 + .5 * kx(p) : 1); R.kitHeal = (p, s) => (s.ku && s.ku.jc ? Math.min(.75, .5 * kx(p)) : 0);
  /** 精鋼 n 箱加多少成功率 */
  R.steelK = (p, n) => { let v = 0; for (let i = 0; i < n; i++) v += .03 * Math.pow(.9, i); return v * kx(p); };
  O.goodUse = (ctx, a) => {
    const p = open(ctx), g = a.g, n = clamp(Math.floor(+a.n || 1), 1, 99); if (R.whN(p, g) < n) fail(`${(GD[g] || {}).n || '這個'}不夠`);
    if (g === 'gc') { const ms = n * HOUR; if (a.k === 'drill') { const t = (p.tn || []).find(x => x.g === a.id); if (!t) fail('他沒有在練'); t.t1 = Math.max(ctx.now, t.t1 - ms); } else { const q = p.queue.find(x => x.id === a.id) || p.queue[0]; if (!q) fail('現在沒有在蓋東西'); q.end = Math.max(ctx.now, q.end - ms); } add(p, g, -n); if (R.drTick) R.drTick(p, ctx.now); return { g, n }; }
    if (g === 'zj') { if (!R.nx('rule')) fail('治理開放以後才用得到，現在可以拿去交訂單'); if (!R.moAdd) fail('還不能用'); add(p, g, -n); return { g, n, mo: R.moAdd(p, 3 * n) }; } fail('這個不是這樣用的');
  };

  /* ================= 皇商訂單：每人每週三張 ================= */
  R.odList = (u, now) => { const w = R.week(now), rnd = R.rng(R.seedOf('od' + u + w)), l = PR.slice(); return [[4, { tokens: 1, coin: 300 }], [6, { tokens: 2 }], [10, { tokens: 3, coin: 500 }]].map(([n, r]) => { const g = l.splice(Math.floor(rnd() * l.length), 1)[0]; return { g, n, r }; }); };
  R.odDone = (p, now) => (p.od && p.od.w === R.week(now) ? p.od.d : []);
  O.odGive = (ctx, a) => { const p = open(ctx), i = a.i | 0, o = R.odList(p.uid, ctx.now)[i], d = R.odDone(p, ctx.now); if (!o) fail('沒有這張訂單'); if (d.includes(i)) fail('這張交過了'); if (R.whN(p, o.g) < o.n) fail(`要 ${o.n} 箱${GD[o.g].n}`); add(p, o.g, -o.n); p.od = { w: R.week(ctx.now), d: d.concat(i) }; R.giveReward(p, o.r); return { r: o.r }; };

  /* ================= 大工程 ================= */
  R.pjOf = (ec, f) => Object.assign({ x: {}, dn: [], t: {} }, ((ec || {}).pj || {})[f]);
  /** 下一座要幾箱：三個人的國家 80、160、240 */
  R.pjNeed = (ec, f) => { const n = R.pjOf(ec, f).dn.length; return n >= E.pjn.length ? 0 : Math.round(E.pjn[n] * Math.max(3, ((ec.n || {})[f]) || 3) / 3); };
  O.pjGive = (ctx, a) => {
    const p = need(ctx), id = a.id, f = p.fac, P = R.pjOf(ctx.ec, f), nd = R.pjNeed(ctx.ec, f), g = list(a.r, 999); if (!has(E.pj, id)) fail('沒有這座工程'); if (P.dn.includes(id)) fail('已經蓋好了'); if (!nd) fail('一季只能蓋三座'); let n = 0; for (const k in g) { if (!GD[k].m) fail('只收成品'); if (R.whN(p, k) < g[k]) fail(`${GD[k].n}不夠`); n += g[k]; } if (!n) fail('選要捐幾箱');
    for (const k in g) add(p, k, -g[k]); P.x = Object.assign({}, P.x, { [id]: (P.x[id] || 0) + n }); P.t = Object.assign({}, P.t, { [p.uid]: [p.alias, ((P.t[p.uid] || [])[1] || 0) + n] }); R.addMerit(p, Math.min(60, n * 4)); let done = 0;
    if (P.x[id] >= nd) { done = 1; delete P.x[id]; P.dn = P.dn.concat(id); const m = ctx.meta; m.pj = Object.assign({}, m.pj, { [f]: P.dn }); PJ = m.pj; R.worldLog(ctx, { k: 'pj', f, a: p.alias, c: E.pj[id][0] }); log(ctx.ec, ctx.now, 'pj', { f, id }); if (ctx.chat) ctx.chat.m = (ctx.chat.m || []).concat([{ u: 'sys', a: '大工程', t: ctx.now, x: `${E.pj[id][0]}蓋好了！${E.pj[id][1]}`, sys: true }]).slice(-60); }
    ctx.ec.pj = Object.assign({}, ctx.ec.pj, { [f]: P }); return { n, done, id };
  };
  /** 銅雀台：每週 2 張招募令 */
  R.tqDue = (p, now) => R.pjOn(p.fac, 'tq') && p.tq !== R.week(now); O.tqTake = ctx => { const p = open(ctx); if (!R.tqDue(p, ctx.now)) fail('這星期領過了'); p.tq = R.week(ctx.now); p.tokens = (p.tokens || 0) + 2; return { n: 2 }; };
  /** 換季之前要還給誰多少銅幣 */
  R.ecRefund = (ec, ex) => { const o = {}, ad = (u, v) => { o[u] = (o[u] || 0) + Math.floor(v || 0); }; for (const id in ex.cv || {}) if (ec.cv[id]) ad(ec.cv[id].u, ex.cv[id].dn ? ex.cv[id].coin : ex.cv[id].bud); for (const m in ex.bd || {}) for (const u in ex.bd[m]) ad(u, ex.bd[m][u].v * ex.bd[m][u].n); for (const u in ex.rt || {}) ad(u, ex.rt[u].coin); for (const id in ex.ct || {}) if (R.ctBack) R.ctBack(ex.ct[id], ad); return o; };
  /** 換季：貨棧清空，工坊等級和商號重來 */
  R.ecSeason = p => { for (const k of ['wh', 'wt', 'ws', 'od', 'tq', 'rk', 'wm']) delete p[k]; (p.squads || []).forEach(s => { delete s.kt; delete s.ku; delete s.cv; }); };
  /** 有事可以做：商隊回來了、工坊空著、訂單可以交 */
  R.ecTodo = (p, ec, now) => { if (!on() || !p || p.bld.palace < E.tpal) return ''; if (ec && (ec.rt || {})[p.uid]) return 'got'; if (R.tqDue(p, now)) return 'tq'; const d = R.odDone(p, now); if (R.odList(p.uid, now).some((o, i) => !d.includes(i) && R.whN(p, o.g) >= o.n)) return 'od'; if (ec && !Object.values(ec.cv || {}).some(c => c.u === p.uid)) return 'cv'; return ''; };
});
