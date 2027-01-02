/* 《逐鹿》夜叉局：每天早上八點到晚上八點一局，一個人是夜叉，其他人都是天人。開關在後台（meta.mind.yecha），沒開就完全不會動到。
 *   08:00 發牌、開聊天室；18:00 以前天人可以賭一把直接指認（全部人只有一次，指認了就結束）；18:00～20:00 秘密投票；20:00 開牌
 *   牌隨時都能看。天人的牌上有兩個一定是天人的名字；夜叉的牌只說他是夜叉。夜叉不能投票也不能指認
 *   投中夜叉：投對的人加、夜叉扣。投錯：夜叉加，票最多的那個人每一票加一些，投他的人各扣一樣多（所以串通互投不會賺）
 *
 * 資料放在哪裡：
 *   world/yecha（大家看得到）{ day, no, t, w 今天有誰, m 聊天, end 結果（結束才有）, rec 每個人的紀錄 }
 *   admin/yecha（只有伺服器看得到）{ day, y 夜叉是誰, cl 天人卡上的兩個名字, ok 發完了, eve 六點通知過了, night 結算過了 }
 *   自己的角色 p.yc { d, r 身份, c 卡上的兩個名字, s 翻過牌, v 投給誰, l 上次說話, z 結算了, g 加減多少, tk 扣了幾張招募令 }
 *   p.yb 點數，沒有就是 250，換季也留著。扣到負的從招募令扣 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色'), HOUR = 3600e3, MIN = 60e3, DAY = 24 * HOUR;
  R.MIND.yecha = '夜叉局';
  const Y = R.YC = {
    h0: 8, hv: 18, h1: 20, min: 5, start: 250, per: 5, keep: 160, wait: 10 * MIN, gap: 1200, len: 80, ping: MIN, from: '2027-01-04',      // from＝第一輪是哪一天
    /* 投票：hit 投中的人加、yHit 夜叉被抓扣；hide 夜叉躲過加、bait 票最多的那個人每一票加、miss 投他的人扣
     * 提早指認：acc 猜中加、yEarly 夜叉扣；accX 猜錯扣、yAcc 夜叉加。九個人、一半的日子抓到的話，夜叉平均 +2、天人 +6 */
    pay: { hit: 30, yHit: 60, hide: 80, bait: 15, miss: 15, acc: 100, yEarly: 100, accX: 80, yAcc: 60 }
  };
  /** 現在的比例：後台改過的蓋上去 */
  R.ycPay = meta => { const o = Object.assign({}, Y.pay), m = (meta && meta.yc) || {}; for (const k in o) if (Number.isFinite(m[k])) o[k] = Math.max(0, Math.min(500, Math.round(m[k]))); return o; };
  const on = meta => R.miOn(meta, 'yecha'), t0 = now => Date.parse(R.day(now) + 'T00:00:00+08:00'), has = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
  /** 現在在哪一段：wait 還沒開始、talk 聊天可以指認、vote 投票、end 結束 */
  R.ycPhase = (now, yw) => { const h = (now - t0(now)) / HOUR; return yw && yw.day === R.day(now) && yw.end ? 'end' : h < Y.h0 || R.day(now) < Y.from ? 'wait' : h < Y.hv ? 'talk' : h < Y.h1 ? 'vote' : 'end'; };
  /** 第一輪還沒到 */
  R.ycSoon = now => R.day(now) < Y.from;
  R.ycAt = (now, h) => t0(now) + h * HOUR;
  R.ycBal = p => (p && Number.isFinite(p.yb) ? p.yb : Y.start);
  /** 可以換幾張招募令 */
  R.ycCan = p => Math.max(0, Math.floor((R.ycBal(p) - Y.start) / Y.per));
  /** 加減點數。變成負的就從招募令補，招募令也不夠就先欠著。回傳扣了幾張 */
  const pay = (p, d) => { let b = R.ycBal(p) + d, tk = 0; if (b < 0) { tk = Math.min(Math.ceil(-b / Y.per), p.tokens || 0); p.tokens = (p.tokens || 0) - tk; b += tk * Y.per; } p.yb = b; return tk; };
  const face = p => ({ a: p.alias, f: p.fac, g: R.avatarOf ? R.avatarOf(p) : p.avatar || '' }), rec = (d, u) => { d.rec = d.rec || {}; return (d.rec[u] = d.rec[u] || {}); }, inc = (o, k) => { o[k] = (o[k] || 0) + 1; };
  const mix = (l, rnd) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

  /* ================= 早上八點：發牌 ================= */
  /** 前一天有上線的真人 */
  R.ycPeople = (all, now) => Object.values(all).filter(p => p && p.alias && !p.ai && !p.ban && Math.max(p.seen || 0, p.last || 0) >= t0(now) - DAY);
  /** 發牌。回傳 { yw, yx }；人太少就只有 yw.few，今天不開 */
  R.ycDeal = ({ all, old, now, rnd }) => {
    old = old || {}; const ps = R.ycPeople(all, now), us = ps.map(p => p.uid), day = R.day(now), w = {}; ps.forEach(p => { w[p.uid] = face(p); });
    const yw = { day, no: (old.no || 0) + (us.length < Y.min ? 0 : 1), t: now, w, m: [], end: null, rec: old.rec || {} }; if (us.length < Y.min) { yw.few = 1; yw.w = {}; return { yw, yx: { day, few: 1, ok: now, eve: now, night: now } }; }
    const y = us[Math.floor(rnd() * us.length)], cl = {}; us.forEach(u => { if (u !== y) cl[u] = mix(us.filter(x => x !== u && x !== y), rnd).slice(0, 2); }); return { yw, yx: { day, y, cl, ok: 0, eve: 0, night: 0 } };
  };
  R.ycHand = (p, yx) => { const y = yx.y === p.uid; if (!yx.cl || !(y || yx.cl[p.uid]) || (p.yc && p.yc.d === yx.day)) return false; p.yc = { d: yx.day, r: y ? 'y' : 't', c: y ? [] : yx.cl[p.uid], s: 0 }; return true; };

  /* ================= 白天 ================= */
  const mine = (ctx, look) => { const p = needP(ctx); if (!on(ctx.meta)) fail('夜叉局現在沒有開'); const c = p.yc; if (!c || c.d !== R.day(ctx.now)) fail('你今天沒有拿到牌。前一天有上線，隔天早上八點就會有'); if (look && !c.s) fail('先翻開你的牌'); return c; };
  const room = (ctx, c) => { const w = ctx.yw; if (!w || w.day !== c.d || !has(w.w, ctx.p.uid)) fail('今天的局還沒開始'); if (w.end || R.ycPhase(ctx.now, w) === 'end') fail('這一局已經結束了'); return w; };
  const pickOf = (ctx, w, a) => { const u = String(a.u || ''); if (u === ctx.p.uid || !has(w.w, u)) fail('選一個人'); return u; };
  /** 翻牌。翻過以後隨時都能看 */
  O.ycOpen = ctx => { const c = mine(ctx); if (!c.s) c.s = 1; return {}; };
  /** 說話。u＝點名叫誰回答（@） */
  O.ycSay = (ctx, a) => {
    const c = mine(ctx, 1), w = room(ctx, c), p = ctx.p, x = String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, Y.len), to = a.u == null || a.u === '' ? '' : pickOf(ctx, w, a); if (!x) fail('請輸入內容'); if (c.l && ctx.now - c.l < Y.gap) fail('發言太快了，等一下再說');
    c.l = ctx.now; const m = { u: p.uid, t: ctx.now, x }; if (to) m.to = to; w.m = (w.m || []).concat([m]).slice(-Y.keep);
    if (to) { c.at = c.at || {}; if (!c.at[to] || ctx.now - c.at[to] > Y.ping) { c.at[to] = ctx.now; (ctx.notes = ctx.notes || []).push({ k: 'ycAt', uid: to, a: p.alias, x }); } } return {};
  };
  /** 誰被點名還沒回答：{ 帳號: 什麼時候被點名 }。過了十分鐘才算 */
  R.ycQuiet = (w, now) => { const o = {}; for (const m of (w && w.m) || []) { if (o[m.u]) delete o[m.u]; if (m.to && !o[m.to]) o[m.to] = m.t; } for (const u in o) if (now - o[u] < Y.wait) delete o[u]; return o; };
  O.ycVote = (ctx, a) => { const c = mine(ctx, 1), w = room(ctx, c); if (R.ycPhase(ctx.now, w) !== 'vote') fail('下午六點才開始投票'); if (c.r === 'y') fail('夜叉不能投票，藏好身份就好'); c.v = pickOf(ctx, w, a); return { u: c.v }; };
  /** 直接指認：全部人只有一次，結果馬上算 */
  O.ycAccuse = (ctx, a) => {
    const c = mine(ctx, 1), w = room(ctx, c), yx = ctx.yx, p = ctx.p; if (R.ycPhase(ctx.now, w) !== 'talk') fail('六點以後改成投票'); if (!yx || yx.day !== c.d) fail('今天的局還沒開始'); if (yx.y === p.uid) fail('夜叉不能指認別人'); const u = pickOf(ctx, w, a);
    const Q = R.ycPay(ctx.meta), ok = u === yx.y, d = {}, add = (k, v) => { d[k] = (d[k] || 0) + v; }; if (ok) { add(p.uid, Q.acc); add(yx.y, -Q.yEarly); } else { add(p.uid, -Q.accX); add(yx.y, Q.yAcc); }
    for (const k in d) { const q = k === p.uid ? p : ctx.others[k]; if (!q) continue; const tk = pay(q, d[k]); if (q.yc && q.yc.d === c.d) { q.yc.s = 1; q.yc.z = 1; q.yc.g = d[k]; if (tk) q.yc.tk = tk; } if (q !== p) (ctx.touched = ctx.touched || new Set()).add(k); }
    w.end = { k: 'acc', y: yx.y, by: p.uid, u, ok: ok ? 1 : 0, d, t: ctx.now }; yx.night = ctx.now; inc(rec(w, yx.y), ok ? 'c' : 'h'); inc(rec(w, p.uid), ok ? 'a' : 'x'); if (!ok) inc(rec(w, u), 'b');
    (ctx.notes = ctx.notes || []).push({ k: 'ycEnd', us: Object.keys(w.w).filter(k => k !== p.uid), a: p.alias, b: w.w[u].a, ok }); return { ok };
  };
  /** 超過 250 的部分換招募令 */
  O.ycTake = ctx => { const p = needP(ctx), n = R.ycCan(p); if (!n) fail(`超過 ${Y.start} 的部分才能換，${Y.per} 點換一張`); p.yb = R.ycBal(p) - n * Y.per; p.tokens = (p.tokens || 0) + n; return { n }; };

  /* ================= 晚上八點：開牌 ================= */
  /** 算輸贏。us＝有翻牌的人、v＝{ 誰: 投給誰 }。回傳 { out 最多票的人, tie, d 每個人加減多少, n 每個人幾票 } */
  R.ycCount = (y, us, v, Q) => {
    const n = {}, d = {}, V = us.filter(u => u !== y && v[u]); V.forEach(u => { n[v[u]] = (n[v[u]] || 0) + 1; }); const top = Math.max(0, ...Object.values(n)), l = Object.keys(n).filter(u => n[u] === top), out = l.length === 1 ? l[0] : null, live = us.includes(y);
    if (out === y) { if (live) d[y] = -Q.yHit; V.forEach(u => { if (v[u] === y) d[u] = Q.hit; }); }
    else if (live) { d[y] = Q.hide; if (out) { d[out] = Q.bait * n[out]; V.forEach(u => { if (v[u] === out) d[u] = (d[u] || 0) - Q.miss; }); } }      // 夜叉整天沒有翻牌，就沒有人在躲，這局不算
    return { out, tie: l.length > 1 ? 1 : 0, d, n, live };
  };
  /** 結算。ps＝{ 帳號: 角色 }，直接改角色和 yw、yx */
  R.ycSettle = ({ yw, yx, ps, meta, now, rnd }) => {
    if (!yx || yx.night || yw.end || yw.day !== yx.day) return false; const is = u => ps[u] && ps[u].yc && ps[u].yc.d === yx.day, us = Object.keys(yw.w).filter(u => is(u) && ps[u].yc.s), v = {}; us.forEach(u => { if (ps[u].yc.v) v[u] = ps[u].yc.v; });
    const r = R.ycCount(yx.y, us, v, R.ycPay(meta)); Object.keys(yw.w).forEach(u => { if (!is(u)) return; const c = ps[u].yc; c.z = 1; c.g = r.d[u] || 0; const tk = c.g ? pay(ps[u], c.g) : 0; if (tk) c.tk = tk; });
    yw.end = { k: 'vote', y: yx.y, u: r.out, tie: r.tie, v, d: r.d, n: r.n, t: now }; if (!r.live && r.out !== yx.y) yw.end.no = 1; yx.night = now; us.forEach(u => inc(rec(yw, u), 'n')); if (r.live || r.out === yx.y) inc(rec(yw, yx.y), r.out === yx.y ? 'c' : 'h'); if (r.out && r.out !== yx.y && r.live) inc(rec(yw, r.out), 'b'); us.forEach(u => { if (u !== yx.y && v[u] === yx.y) inc(rec(yw, u), 'r'); }); return true;
  };
  /** 開牌的通知寫什麼 */
  R.ycPush = (p, yw) => {
    const e = yw.end, c = p.yc, n = u => ((yw.w || {})[u] || {}).a || '某人'; if (!e || !c || !c.s) return null; const g = c.g || 0, s = g > 0 ? `點數 +${g}` : g < 0 ? `點數 ${g}` : '點數不變';
    return { title: e.u === e.y ? '【夜叉局】抓到了' : '【夜叉局】夜叉跑掉了', body: `今天的夜叉是${n(e.y)}。${e.u && e.u !== e.y ? `大家投了${n(e.u)}。` : ''}${s}` };
  };
  /** 今天還有什麼沒做：open 還沒翻牌、vote 還沒投、ask 有人點名你 */
  R.ycTodo = (p, meta, yw, now) => {
    const c = p && p.yc; if (!on(meta) || !c || c.d !== R.day(now) || c.z) return ''; const ph = R.ycPhase(now, yw); if (ph === 'end' || ph === 'wait') return ''; if (!c.s) return 'open'; if (ph === 'vote' && !c.v && c.r !== 'y') return 'vote';
    let a = 0; if (yw && yw.day === c.d) for (const m of yw.m || []) { if (m.u === p.uid) a = 0; if (m.to === p.uid) a = 1; } return a ? 'ask' : '';
  };
});
