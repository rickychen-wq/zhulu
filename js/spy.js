/* 《逐鹿》暗線和密約。
 * 暗線：派一位閒著的武將去某一個別國玩家那裡臥底，待越久看到越多，但他每天會撿到一條線索。
 * 密約：兩個人私下簽，別人看不到。雙方先押錢，到期自動算，毀約的押金賠給對方，信譽也會掉（大家看得到）。
 * 資料：
 *   ex.sp[id] = { u 派的人, a, f, v 被看的人, g 武將, t0, ac 動過手, st 'in' 臥底中／'jail' 被關, jt 關到什麼時候, cs [線索順序], cn 已經給幾條 }
 *   ex.ct[id] = { k 種類, a 甲方, b 乙方, an, bn, af, bf, dep 押金, c 錢, n, g, d 幾天, t0, end, st 'ask' 等對方答應／'on', by 誰提的, dn 做了幾次, msg 消息 }
 *   ec.cr = { 帳號: 信譽 }（沒有就是 60）
 *   角色：p.sp = { id: { v, a 對方化名, f, g, t0, ac, st, jt } } 自己派出去的；p.cl = [{ id, t, l:[線索] }] 有人在看你；p.cb 指認錯了，什麼時候才能再指認；p.pk = { 帳號: 停戰到什麼時候 } */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色'), HOUR = 3600e3, DAY = 24 * HOUR, has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o || {}, k), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), fmt = n => Math.round(n).toLocaleString('en-US');
  const S = R.SP = {
    pal: 10, fee: 500, jail: 2 * DAY, ransom: 1500, wrong: 3, block: 2 * DAY, ask: DAY, cr0: 60, cr: { ok: 3, bad: -20 }, act: { rumor: ['造謠', '他的民心 -8'], burn: ['燒貨棧', '他的特產少一成'], steal: ['偷成品', '拿走他一成的成品'] },
    see: ['他的部隊和兵力', '他的商隊、貨棧，還有下一件行情', '他簽的密約', '可以動手一次'],
    ct: {
      peace: ['停戰', '約好幾天之內不打對方，也不搶對方的商隊'], pass: ['借道', '甲方付錢，商隊去乙方國家賣東西不用付過路費'], supply: ['供貨', '乙方每天給甲方一批貨，甲方照約好的價錢付'], loan: ['借錢', '甲方先借給乙方，乙方到期以前還'], hire: ['僱用', '乙方在期限內搶到一次指定國家的商隊，甲方付錢'], intel: ['賣消息', '乙方把臥底看到的東西交給甲方，甲方付錢']
    }
  };
  const on = () => R.nx('spy');
  const open = (ctx, pal) => { const p = needP(ctx); if (!on()) fail('暗線還沒開放'); if (p.bld.palace < (pal || S.pal)) fail(`主城府 ${pal || S.pal} 級開放`); if (!ctx.ec || !ctx.ex) fail('請再試一次'); ctx.ex.sp = ctx.ex.sp || {}; ctx.ex.ct = ctx.ex.ct || {}; (ctx.notes2 = ctx.notes2 || []).push(...R.ecRun(ctx.ec, ctx.ex, ctx.now, ctx.rnd)); const r = (ctx.ex.rt || {})[p.uid]; if (r) { delete ctx.ex.rt[p.uid]; if (ctx.ec.rt) delete ctx.ec.rt[p.uid]; p.coin = (p.coin || 0) + Math.floor(r.coin); for (const k in r.gd) R.whAdd(p, k, r.gd[k]); } free(p, ctx); return p; };
  const touch = (ctx, u) => { (ctx.touched = ctx.touched || new Set()).add(u); }, tell = (ctx, uid, title, body, tag) => { (ctx.notes = ctx.notes || []).push({ k: 'tell', uid, tag: tag || 'spy', title, body }); }, nid = (ctx, c) => c + ctx.now.toString(36) + Math.floor(ctx.rnd() * 46656).toString(36);

  /* ================= 臥底 ================= */
  /** 自己派出去的武將（econ.js 問誰閒著的時候用） */
  R.spMine = p => { const o = {}; for (const id in p.sp || {}) o[id] = p.sp[id].g; return o; };
  R.spMax = p => 1 + (p.bld.spy >= 10 ? 1 : 0) + (p.bld.spy >= 20 ? 1 : 0);
  /** 待到第幾天 */
  R.spDay = (s, now) => Math.floor((now - s.t0) / DAY) + 1;
  /** 關滿兩天自動放回來；對方那邊不見的也收掉 */
  const free = (p, ctx) => { for (const id in p.sp || {}) { const s = p.sp[id], x = ctx.ex.sp[id]; if (!x) { delete p.sp[id]; continue; } if (x.st === 'jail') { s.st = 'jail'; s.jt = x.jt; if (x.jt <= ctx.now) { delete p.sp[id]; delete ctx.ex.sp[id]; } } } if (p.sp && !Object.keys(p.sp).length) delete p.sp; };
  O.spySend = (ctx, a) => {
    const p = open(ctx), q = ctx.others[a.u], g = a.g; if (!q || q.ai) fail('找不到這個人'); if (q.fac === p.fac) fail('不能派去自己國家'); if (!has(p.gens, g)) fail('選一位武將'); if (R.idleG(p, ctx.ec, g)) fail(`${R.GEN[g].n}在忙，換一位閒著的`); const my = Object.values(p.sp || {}); if (my.length >= R.spMax(p)) fail(`一次最多 ${R.spMax(p)} 個臥底，密探所 10 級和 20 級各多一個`); if (my.some(s => s.v === q.uid)) fail('你已經有人在他那裡了'); if ((p.coin || 0) < S.fee) fail(`要 ${S.fee} 銅幣`);
    p.coin -= S.fee; const id = nid(ctx, 's'); ctx.ex.sp[id] = { u: p.uid, a: p.alias, f: p.fac, v: q.uid, g, t0: ctx.now, ac: 0, st: 'in', cs: clues(p, g, q, ctx.rnd), cn: 0 }; p.sp = Object.assign({}, p.sp, { [id]: { v: q.uid, a: q.alias, f: q.fac, g, t0: ctx.now, ac: 0, st: 'in' } }); return { id };
  };
  O.spyBack = (ctx, a) => { const p = open(ctx), id = String(a.id || ''), s = has(p.sp, id) ? p.sp[id] : fail('找不到這個臥底'); if (s.st === 'jail') fail('他被關起來了'); delete p.sp[id]; if (!Object.keys(p.sp).length) delete p.sp; delete ctx.ex.sp[id]; return { g: s.g }; };
  const mineOf = (p, ctx, a) => { const id = String(a.id || ''), s = has(p.sp, id) ? p.sp[id] : fail('找不到這個臥底'), x = ctx.ex.sp[id] || fail('他已經不在那裡了'), q = ctx.others[s.v]; if (x.st === 'jail') fail('他被關起來了'); if (a.u !== s.v || !q) fail('找不到這個人'); return { id, s, x, q, d: R.spDay(s, ctx.now) }; };
  /** 看得到什麼。待越久越多 */
  const report = (ctx, q, d) => {
    const o = { a: q.alias, f: q.fac, t: ctx.now, d, sq: q.squads.filter(s => s.g[0]).map(s => ({ g: s.g.filter(Boolean), tr: s.tr.reduce((x, y) => x + y, 0), st: s.st })), brk: q.brk || 0 };
    if (d >= 2) { o.wh = Object.fromEntries(Object.keys(q.wh || {}).map(k => [k, R.whN(q, k)]).filter(x => x[1])); o.cv = Object.entries(ctx.ec.cv || {}).filter(([, c]) => c.u === q.uid).map(([id, c]) => ({ to: c.to, g: c.g, t1: c.t1, gd: c.gd, ld: ((ctx.ex.cv[id] || {}).dn ? ctx.ex.cv[id].gt : (ctx.ex.cv[id] || {}).ld) || {} })); o.nev = ctx.ex.nev ? { m: ctx.ex.nev.m, g: ctx.ex.nev.g, k: ctx.ex.nev.k } : null; }
    if (d >= 3) o.ct = Object.values(ctx.ex.ct).filter(c => c.st === 'on' && (c.a === q.uid || c.b === q.uid)).map(c => ({ k: c.k, an: c.an, bn: c.bn, c: c.c, n: c.n, g: c.g, d: c.d, end: c.end })); return o;
  };
  O.spyLook = (ctx, a) => { const p = open(ctx), { q, d } = mineOf(p, ctx, a); return { r: report(ctx, q, d) }; };
  O.spyAct = (ctx, a) => {
    const p = open(ctx), { id, s, x, q, d } = mineOf(p, ctx, a), k = a.k; if (!has(S.act, k)) fail('沒有這個'); if (d < 4) fail('要待到第 4 天才能動手'); if (x.ac) fail('他動過手了，一次只能動一次'); let out = {};
    if (k === 'rumor') { if (!R.nx('rule')) fail('治理開放以後才能造謠'); out.mo = R.moAdd(q, -8); } else { const l = k === 'burn' ? R.GOOD_SP : R.GOOD_PR, got = {}; for (const g of l) { const n = k === 'burn' ? Math.floor(R.whN(q, g) * .1) : Math.ceil(R.whN(q, g) * .1); if (n > 0) { R.whAdd(q, g, -n); got[g] = n; if (k === 'steal') R.whAdd(p, g, n); } } if (!Object.keys(got).length) fail('他的貨棧是空的'); out.got = got; }
    x.ac = s.ac = 1; clue(ctx.ex, q, id, 2); touch(ctx, q.uid); tell(ctx, q.uid, '【暗線】出事了', { rumor: '有人到處講你壞話，民心 -8', burn: '貨棧失火，特產少了一成', steal: '工坊的成品不見了一成' }[k] + '。身邊有人不對勁'); return Object.assign(out, { k });
  };

  /* ================= 線索、抓臥底 ================= */
  /** 這個臥底會留下的線索，順序是打散的。前面幾條講派他來的人，比較好對照 */
  const clues = (p, g, q, rnd) => {
    const G = R.GEN[g], TP = { cav: '騎兵', inf: '步兵', arc: '弓兵' }, av = R.GEN[String(R.avatarOf ? R.avatarOf(p) : p.avatar || g).split(':')[0]] || G, l = [`派他來的人是${R.FAC_NAME[p.fac]}的`, `派他來的人，化名有 ${[...String(p.alias)].length} 個字`, `派他來的人，地比你${(p.land || []).length >= (q.land || []).length ? '多' : '少'}`, `派他來的人，頭像是${TP[av.tp]}武將`, `派他來的人，主城府${p.bld.palace >= q.bld.palace ? '比你高，或跟你一樣' : '比你低'}`, `派他來的人，頭像是 ${av.s} 星武將`], m = [`他是一位${TP[G.tp]}武將`, `他是 ${G.s} 星武將`];
    const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }; const x = mix(l); return [mix(m)[0]].concat(x.slice(0, 3), m[1] === m[0] ? [] : [], x.slice(3)); };
  /** 被看的人多拿到 n 條線索。第一次會多一筆「有人在看你」 */
  const clue = (ex, q, id, n) => { const s = ex.sp[id]; if (!s || s.st !== 'in') return 0; q.cl = q.cl || []; let c = q.cl.find(x => x.id === id); if (!c) q.cl.push(c = { id, t: s.t0, l: [] }); let k = 0; while (n-- > 0 && s.cn < s.cs.length) { c.l = c.l.concat([s.cs[s.cn++]]); k++; } return k; };
  /** 花政績查線（rule.js 會叫） */
  R.spClue = (ctx, p) => { const l = Object.keys((ctx.ex || {}).sp || {}).filter(id => ctx.ex.sp[id].v === p.uid && ctx.ex.sp[id].st === 'in' && ctx.ex.sp[id].cn < ctx.ex.sp[id].cs.length); if (!l.length) return 0; return clue(ctx.ex, p, l[Math.floor(ctx.rnd() * l.length)], 1); };
  /** 半夜：每個臥底留下一條線索（律法、烽火台再多一條）；人走了的收掉。ps＝全部的角色 */
  R.spNight = (ex, ps, now) => { const out = []; for (const id in ex.sp || {}) { const s = ex.sp[id], q = ps[s.v]; if (!q || !ps[s.u]) { delete ex.sp[id]; continue; } if (s.st === 'jail' || now - s.t0 < 6 * HOUR) continue; const first = !(q.cl || []).some(x => x.id === id), n = clue(ex, q, id, 1 + R.refK(q, 'clue') + (R.pjOn(q.fac, 'fh') ? 1 : 0)); if (n) out.push({ k: 'tell', uid: s.v, tag: 'spy', title: first ? '【暗線】好像有人在看你' : '【暗線】撿到新的線索', body: '點開「暗線」對照看看是誰派來的' }); } for (const u in ps) { const p = ps[u]; if (p.cl) { p.cl = p.cl.filter(c => (ex.sp || {})[c.id] && ex.sp[c.id].st === 'in'); if (!p.cl.length) delete p.cl; } } return out; };
  /** 指認：i＝第幾組線索、u＝懷疑誰 */
  O.spyCatch = (ctx, a) => {
    const p = open(ctx, 1), c = (p.cl || [])[a.i | 0], q = ctx.others[a.u]; if (!c) fail('沒有這組線索'); if (p.cb > ctx.now) fail('上次指認錯了，還要等一下才能再指認'); if (!q || q.fac === p.fac) fail('選一個別國的人'); const x = ctx.ex.sp[c.id]; if (!x || x.st !== 'in') { p.cl = p.cl.filter(y => y !== c); return { gone: 1 }; }
    if (x.u === q.uid) { x.st = 'jail'; x.jt = ctx.now + S.jail; if (q.sp && q.sp[c.id]) { q.sp[c.id].st = 'jail'; q.sp[c.id].jt = x.jt; } p.cl = p.cl.filter(y => y !== c); if (!p.cl.length) delete p.cl; if (R.nx('rule')) R.moAdd(p, 3); touch(ctx, q.uid); p.ct = p.ct || {}; p.ct.sp = (p.ct.sp || 0) + 1; ctx.ec.sc = Object.assign({}, ctx.ec.sc); ctx.ec.sc[p.uid] = (ctx.ec.sc[p.uid] || 0) + 3; tell(ctx, q.uid, '【暗線】臥底被抓了', `${R.GEN[x.g].n}在${p.alias}那裡被抓到。拿 ${fmt(S.ransom)} 銅幣贖，或等兩天放回來`); return { ok: true, g: x.g, a: q.alias }; }
    p.cb = ctx.now + S.block; if (R.nx('rule')) R.moAdd(p, -S.wrong); tell(ctx, q.uid, '【暗線】有人冤枉你', `${p.alias}說你派臥底去他那裡，但是他猜錯了`); return { ok: false, a: q.alias };
  };
  /** 贖人：錢給抓到他的人 */
  O.spyFree = (ctx, a) => { const p = open(ctx, 1), id = String(a.id || ''), s = has(p.sp, id) ? p.sp[id] : fail('找不到這個臥底'), x = ctx.ex.sp[id]; if (s.st !== 'jail') fail('他沒有被關'); if ((p.coin || 0) < S.ransom) fail(`要 ${fmt(S.ransom)} 銅幣`); p.coin -= S.ransom; R.ecGive(ctx.ec, ctx.ex, s.v, { coin: S.ransom }); delete p.sp[id]; if (!Object.keys(p.sp).length) delete p.sp; if (x) delete ctx.ex.sp[id]; tell(ctx, s.v, '【暗線】收到贖金', `${p.alias} 付了 ${fmt(S.ransom)} 銅幣，把人帶回去了`); return { g: s.g }; };

  /* ================= 密約 ================= */
  R.crOf = (ec, u) => { const c = ((ec || {}).cr || {})[u]; return c == null ? S.cr0 : c; };
  const cr = (ec, u, d) => { ec.cr = Object.assign({}, ec.cr); ec.cr[u] = clamp(R.crOf(ec, u) + d, 0, 100); };
  /** 至少要押多少：看這張約值多少錢，信譽低的人要押更多 */
  R.ctDep = (ec, u, k, v) => { const c = R.crOf(ec, u), m = c >= 50 ? 1 : 1 + (50 - c) / 25; return Math.round(Math.max(k === 'peace' ? 500 : 100, v * .3) * m / 10) * 10; };
  const total = x => (x.k === 'supply' ? x.c * x.n * x.d : x.c || 0), role = (x, u) => (x.a === u ? 'a' : x.b === u ? 'b' : ''), other = (x, u) => (x.a === u ? x.b : x.a);
  /** 這個人答應的時候要先拿出多少：押金，加上甲方要付的錢 */
  R.ctPay = (x, r) => x.dep[r] + (r === 'a' ? total(x) : 0);
  /** 提出一張約。r＝1 表示自己當乙方 */
  O.ctNew = (ctx, a) => {
    const p = open(ctx), q = ctx.others[a.u], k = a.k, num = (v, lo, hi, n) => { v = Math.floor(+v || 0); if (v < lo || v > hi) fail(`${n}要在 ${fmt(lo)} 到 ${fmt(hi)} 之間`); return v; }; if (!q || q.ai) fail('找不到這個人'); if (q.uid === p.uid) fail('不能跟自己簽'); if (!has(S.ct, k)) fail('沒有這種約'); if (Object.values(ctx.ex.ct).filter(x => x.by === p.uid && x.st === 'ask').length >= 5) fail('還有五張在等對方回答'); const r = a.r ? 1 : 0, me = r ? 'b' : 'a';
    if (k === 'peace' && q.fac === p.fac) fail('自己人不用簽停戰'); if (k === 'pass' && q.fac === p.fac) fail('自己國家本來就不用過路費'); if ((k === 'pass' || k === 'hire') && r) fail('這種約要當甲方'); const x = { k, a: r ? q.uid : p.uid, b: r ? p.uid : q.uid, an: r ? q.alias : p.alias, bn: r ? p.alias : q.alias, af: r ? q.fac : p.fac, bf: r ? p.fac : q.fac, d: num(a.d, 1, 7, '天數'), st: 'ask', by: p.uid, t0: ctx.now, dn: 0 };
    if (k !== 'peace') x.c = num(a.c, 1, 1e6, '錢'); if (k === 'supply') { if (!has(R.GOOD, a.g)) fail('選一種貨'); x.g = a.g; x.n = num(a.n, 1, 500, '一天幾份'); } if (k === 'loan') { x.n = num(a.n, x.c, x.c * 3, '要還的錢'); } if (k === 'hire') { if (!['wei', 'shu', 'wu'].includes(a.f)) fail('選哪一國的商隊'); if (a.f === q.fac) fail('他不能搶自己國家的商隊'); x.f = a.f; }
    const v = k === 'loan' ? x.n : total(x); x.dep = { a: Math.max(R.ctDep(ctx.ec, x.a, k, v), 0), b: Math.max(R.ctDep(ctx.ec, x.b, k, v), 0) }; if (k === 'hire' || k === 'intel' || k === 'pass') x.dep = { a: 0, b: k === 'intel' ? x.dep.b : 0 }; if (k === 'supply' || k === 'loan') x.dep.a = 0;
    const m = R.ctPay(x, me); if ((p.coin || 0) < m) fail(`銅幣不夠，要先拿出 ${fmt(m)}`); p.coin -= m; const id = nid(ctx, 'k'); ctx.ex.ct[id] = x; tell(ctx, q.uid, `【密約】${p.alias} 想跟你簽${S.ct[k][0]}`, '點開「密約」看內容，一天之內回答', 'pact2'); return { id, m };
  };
  const back = (ctx, x, r) => { const m = R.ctPay(x, r); if (m) R.ecGive(ctx.ec, ctx.ex, x[r], { coin: m }); };
  O.ctNo = (ctx, a) => { const p = open(ctx, 1), id = String(a.id || ''), x = has(ctx.ex.ct, id) ? ctx.ex.ct[id] : fail('這張約不見了'); if (x.st !== 'ask' || !role(x, p.uid)) fail('不能取消'); back(ctx, x, role(x, x.by)); delete ctx.ex.ct[id]; if (x.by !== p.uid) tell(ctx, x.by, '【密約】對方沒有答應', `${p.alias} 拒絕了${S.ct[x.k][0]}`, 'pact2'); return {}; };
  O.ctOk = (ctx, a) => {
    const p = open(ctx, 1), id = String(a.id || ''), x = has(ctx.ex.ct, id) ? ctx.ex.ct[id] : fail('這張約不見了'), r = role(x, p.uid), q = ctx.others[a.u]; if (x.st !== 'ask' || !r || x.by === p.uid) fail('這張約不是等你回答的'); if (!q || a.u !== x.by) fail('找不到對方'); const m = R.ctPay(x, r); if ((p.coin || 0) < m) fail(`銅幣不夠，要先拿出 ${fmt(m)}`); p.coin -= m; x.st = 'on'; x.t0 = ctx.now; x.end = ctx.now + x.d * DAY;
    if (x.k === 'peace') { for (const [s, o] of [[p, q], [q, p]]) { s.pk = Object.assign({}, s.pk, { [o.uid]: x.end }); } touch(ctx, q.uid); } if (x.k === 'loan') R.ecGive(ctx.ec, ctx.ex, x.b, { coin: x.c }); if (x.k === 'pass') R.ecGive(ctx.ec, ctx.ex, x.b, { coin: x.c }); tell(ctx, x.by, '【密約】簽好了', `${p.alias} 答應了${S.ct[x.k][0]}`, 'pact2'); return { id };
  };
  const done = (ctx, id, x, ok) => { if (ok) { cr(ctx.ec, x.a, S.cr.ok); cr(ctx.ec, x.b, S.cr.ok); for (const r of ['a', 'b']) if (x.dep[r]) R.ecGive(ctx.ec, ctx.ex, x[r], { coin: x.dep[r] }); } delete ctx.ex.ct[id]; };
  /** 毀約：w＝毀約的那一方。押金全部給對方 */
  const bad = (ctx, id, x, w) => { const o = w === 'a' ? 'b' : 'a'; R.ecGive(ctx.ec, ctx.ex, x[o], { coin: x.dep.a + x.dep.b }); cr(ctx.ec, x[w], S.cr.bad); delete ctx.ex.ct[id]; R.ecLog(ctx.ec, ctx.now, 'bad', { a: x[w + 'n'], f: x[w + 'f'] }); return { k: 'tell', uid: x[o], tag: 'pact2', title: '【密約】對方毀約了', body: `${x[w + 'n']} 違反${S.ct[x.k][0]}，押金 ${fmt(x.dep[w])} 銅幣賠給你` }; };
  /** 乙方交貨、還錢、交消息 */
  O.ctDo = (ctx, a) => {
    const p = open(ctx, 1), id = String(a.id || ''), x = has(ctx.ex.ct, id) ? ctx.ex.ct[id] : fail('這張約不見了'); if (x.st !== 'on' || x.b !== p.uid) fail('現在沒有要你做的事');
    if (x.k === 'supply') { const day = Math.floor((ctx.now - x.t0) / DAY); if (x.dn >= x.d) fail('都交完了'); if (x.dn > day) fail('今天的交過了，明天再交'); if (R.whN(p, x.g) < x.n) fail(`要 ${x.n} 份${R.GOOD[x.g].n}`); R.whAdd(p, x.g, -x.n); R.ecGive(ctx.ec, ctx.ex, x.a, { gd: { [x.g]: x.n } }); p.coin = (p.coin || 0) + x.c * x.n; x.dn++; tell(ctx, x.a, '【密約】貨到了', `${R.GOOD[x.g].n} ×${x.n}`, 'pact2'); if (x.dn >= x.d) done(ctx, id, x, 1); return { left: x.d - x.dn }; }
    if (x.k === 'loan') { if ((p.coin || 0) < x.n) fail(`要 ${fmt(x.n)} 銅幣`); p.coin -= x.n; R.ecGive(ctx.ec, ctx.ex, x.a, { coin: x.n }); tell(ctx, x.a, '【密約】錢還了', `${p.alias} 還了 ${fmt(x.n)} 銅幣`, 'pact2'); done(ctx, id, x, 1); return {}; }
    if (x.k === 'intel') { const s = has(p.sp, String(a.g || '')) ? p.sp[a.g] : fail('選一個臥底'), q = ctx.others[a.u]; if (!q || a.u !== s.v || s.st !== 'in') fail('這個臥底現在看不到東西'); const r = report(ctx, q, R.spDay(s, ctx.now)); p.coin = (p.coin || 0) + x.c; (ctx.ex.msg = ctx.ex.msg || {})[x.a] = [{ t: ctx.now, by: p.alias, r }].concat((ctx.ex.msg || {})[x.a] || []).slice(0, 5); tell(ctx, x.a, '【密約】消息來了', `${p.alias} 把${q.alias}的底細交給你了`, 'pact2'); ctx.ec.sc = Object.assign({}, ctx.ec.sc); ctx.ec.sc[p.uid] = (ctx.ec.sc[p.uid] || 0) + 1; done(ctx, id, x, 1); return {}; } fail('這種約不用交東西');
  };
  /** 自己的約、買到的消息 */
  O.ctList = ctx => { const p = open(ctx, 1), o = {}; for (const id in ctx.ex.ct) if (role(ctx.ex.ct[id], p.uid)) o[id] = ctx.ex.ct[id]; return { ct: o, msg: (ctx.ex.msg || {})[p.uid] || [] }; };
  /** 時間到了：沒回答的退錢，做完的退押金，沒做到的算毀約。跟著 ecRun 一起跑 */
  const run0 = R.ecRun; R.ecRun = (ec, ex, now, rnd) => {
    const out = run0(ec, ex, now, rnd), ctx = { ec, ex, now }; for (const id in ex.ct || {}) { const x = ex.ct[id]; if (x.st === 'ask') { if (now - x.t0 > S.ask) { back(ctx, x, role(x, x.by)); delete ex.ct[id]; } continue; } if (now < x.end) continue;
      if (x.k === 'peace' || x.k === 'pass') { done(ctx, id, x, 1); if (x.k === 'peace') for (const r of ['a', 'b']) out.push({ k: 'tell', uid: x[r], tag: 'pact2', title: '【密約】停戰到期了', body: `和${x[r === 'a' ? 'bn' : 'an']}的停戰結束，押金退回來了` }); } else if (x.k === 'hire') { R.ecGive(ec, ex, x.a, { coin: x.c }); delete ex.ct[id]; } else if (x.k === 'supply') { const rest = (x.d - x.dn) * x.n * x.c; if (rest > 0) { R.ecGive(ec, ex, x.a, { coin: rest }); out.push(bad(ctx, id, x, 'b')); } else done(ctx, id, x, 1); } else if (x.k === 'intel') { R.ecGive(ec, ex, x.a, { coin: x.c }); out.push(bad(ctx, id, x, 'b')); } else out.push(bad(ctx, id, x, 'b')); }
    return out;
  };
  /** 換季之前退錢 */
  R.ctBack = (x, ad) => { if (x.st === 'ask') { const r = role(x, x.by); ad(x[r], R.ctPay(x, r)); return; } ad(x.a, x.dep.a + (x.k === 'supply' ? (x.d - x.dn) * x.n * x.c : x.k === 'hire' || x.k === 'intel' ? x.c : 0)); ad(x.b, x.dep.b); };
  /** 打了停戰的人（出兵、搶商隊）：算毀約 */
  R.ctHit = (ctx, p, u) => { if (!p.pk || !(p.pk[u] > ctx.now) || !ctx.ex) return 0; delete p.pk[u]; if (!Object.keys(p.pk).length) delete p.pk; let n = 0; for (const id in ctx.ex.ct || {}) { const x = ctx.ex.ct[id]; if (x.k === 'peace' && x.st === 'on' && role(x, p.uid) && other(x, p.uid) === u) { n += x.dep[role(x, p.uid)]; (ctx.notes = ctx.notes || []).push(bad(ctx, id, x, role(x, p.uid))); } } return n; };
  /** 被僱用的人搶到了 */
  R.ctSee = (ctx, k, u, v, win) => { if (k !== 'rob' || !win) return; const f = ctx.others[v] && ctx.others[v].fac; for (const id in ctx.ex.ct || {}) { const x = ctx.ex.ct[id]; if (x.k === 'hire' && x.st === 'on' && x.b === u && x.f === f) { R.ecGive(ctx.ec, ctx.ex, u, { coin: x.c }); tell(ctx, x.a, '【密約】他做到了', `${x.bn} 搶了${R.FAC_NAME[f]}的商隊，${fmt(x.c)} 銅幣付給他了`, 'pact2'); done(ctx, id, x, 1); return; } } };
  /** 有沒有跟那一國的人借道 */
  R.ctPass = (ex, u, f) => Object.values((ex || {}).ct || {}).some(x => x.k === 'pass' && x.st === 'on' && x.a === u && x.bf === f);
  R.spSeason = p => { for (const k of ['sp', 'cl', 'cb', 'pk']) delete p[k]; };
  /** 有事可以做：有新線索、有人等你回答 */
  R.spTodo = (p, now) => { if (!on() || !p) return ''; if ((p.cl || []).length && !(p.cb > now)) return 'cl'; if (Object.values(p.sp || {}).some(s => s.st === 'jail')) return 'jail'; return ''; };
});
