/* 《逐鹿》拍賣會：每晚四場，20:00、20:30、21:00、21:30，一場半小時拍一件。
 * 出價當下先扣錢，被別人超過就整筆退回來；最後 20 秒有人出價會再延長 20 秒，最多延長 3 分鐘。一個晚上只能得標一件。
 * 諸侯也會來搶：每位諸侯心裡有個最高價（只有伺服器知道），超過了他就放棄，但是會記仇，接下來一天比較會來找得標的人。
 * 資料放在 world/auction：{ day, t0 開始, l:[{ k 種類, r 獎勵, n 名字, q 品階, p 底價, s 開拍時間, z 原本的落槌時間, e 落槌時間（可能延長）, b 最高價 { u, a, f, v, t }, h 出價紀錄, x 落槌了 }], done, an 通知過了 } */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, MIN = 60e3, HOUR = 3600e3, DAY = 24 * HOUR, fail = m => { throw new R.Err(m); };
  const A = R.AU = { open: 4, h0: 20, len: .5, n: 4, h1: 22, snipe: 20e3, ext: 3 * MIN, step: 0.05, log: 14 };
  const midnight = now => { const d = now + 8 * HOUR; return d - d % DAY - 8 * HOUR; }, nice = v => { const s = v >= 1e4 ? 100 : v >= 1e3 ? 50 : 10; return Math.ceil(v / s) * s; };
  R.auOpen = p => R.opn(p, 'auc') || R.trialTop(p) >= A.open;

  /* ================= 今晚拍什麼 ================= */
  const S5 = Object.keys(R.GEN).filter(i => R.GEN[i].s === 5), S4 = Object.keys(R.GEN).filter(i => R.GEN[i].s === 4), GEN = Object.keys(R.GEAR), LEG = GEN.filter(i => R.GEAR[i].q === 5), SET = GEN.filter(i => R.GEAR[i].q === 4);
  /** 物資（第一場）：每天輪一種 */
  const GOODS = [['招募令 ×10', { tokens: 10 }, 3000, 'token'], ['兵法大全 ×5', { bag: { bookL: 5 } }, 2000, 'bookL'], ['玄鐵 ×25、圖紙 ×3', { xt: 25, bp: 3 }, 2000, 'xt'], ['戰法點 ×150', { tp: 150 }, 1700, 'tp']];
  /* 兵法（第三場）：學得到的戰法，S 級平常要抽到那位武將才拿得到 */
  const TS = R.LEARN.filter(t => R.TAC[t].q === 'S'), TA = R.LEARN.filter(t => R.TAC[t].q === 'A');
  /** v 大約值多少銅幣，底價是它的四分之一左右；諸侯心裡的最高價也照它算 */
  R.auLots = day => {
    const rnd = R.rng(R.seedOf('auction' + day)), w = new Date(day + 'T12:00:00Z').getUTCDay(), z = midnight(Date.parse(day + 'T12:00:00Z') - 8 * HOUR), pick = a => a[Math.floor(rnd() * a.length)], G = GOODS[Math.floor(Date.parse(day + 'T12:00:00Z') / DAY) % GOODS.length];
    const big = w === 3 || w === 6, leg = w === 0 || w === 5, top = w === 1 || w === 4, g = pick(big ? S5 : S4), b = pick(leg ? LEG : SET), t = pick(top ? TS : TA), lot = (k, n, q, r, v, o) => Object.assign({ k, n, q, r, v, p: nice(v * 0.26) }, o);
    const l = [lot('item', G[0], 3, G[1], G[2], { i: G[3] }), lot('gear', R.GEAR[b].n, R.GEAR[b].q, { gear: [b] }, leg ? 7000 : 2200, leg ? { i: b } : { i: b, l: 5, af: [R.rollAff({ b, x: [] }, rnd)] }), lot('tac', '兵法・' + R.TAC[t].n, top ? 5 : 4, { tac: t }, top ? 4200 : 1800, { i: t }), lot('gen', R.GEN[g].n, R.GEN[g].s, { gen: g }, big ? 9000 : 2600, { i: g })];
    l.forEach((x, i) => { x.s = z + (A.h0 + i * A.len) * HOUR; x.z = x.e = x.s + A.len * HOUR; }); return { day, t0: z + A.h0 * HOUR, l };
  };
  /** 管理員臨時加開的場次：哪一天、幾點到幾點、拍什麼、底價多少。跟原本四場同時進行，不算在「一晚一件」裡。放在 l 的最後面，原本四場的編號不變 */
  const SP = { '2026-12-26': { h: [19.5, 21], k: 'item', n: '招募令 ×100', q: 5, r: { tokens: 100 }, v: 30000, p: 1500, i: 'token' },
    '2026-12-27': { h: [22.5, 23], k: 'item', n: '招募令 ×1', q: 5, r: { tokens: 1 }, v: 300, p: 100, i: 'token' } };
  R.auSp = day => SP[day] || null;
  const addSp = doc => { const x = SP[doc.day]; if (!x || doc.l.some(L => L.sp && !L.bx)) return doc; const z = doc.l[0].s - A.h0 * HOUR, e = z + x.h[1] * HOUR; doc.l.push({ k: x.k, n: x.n, q: x.q, r: Object.assign({}, x.r), v: x.v, p: x.p, i: x.i, s: z + x.h[0] * HOUR, z: e, e, sp: 1 }); doc.t0 = Math.min(doc.t0, z + x.h[0] * HOUR); delete doc.done; return doc; };
  /** 換日就換一批；前一晚還沒結完帳的先不換，等伺服器把東西交出去 */
  R.auRoll = (doc, now) => { const day = R.day(now); if (doc && doc.day !== day && !doc.done && doc.l.some(x => !x.x && (x.b || (x.bx && now < x.e)))) return doc; return addSp(doc && doc.day === day ? doc : Object.assign(R.auLots(day), { rev: (doc && doc.rev) || 0 })); };
  /** wait 還沒開始、live 有東西在拍、over 今晚結束了 */
  R.auState = (doc, now) => now < doc.t0 ? 'wait' : doc.l.some(x => !x.x && now < x.e) ? 'live' : 'over';
  /** 某一場的狀態：soon 還沒輪到、live 正在拍、end 結束了 */
  R.auLot = (L, now) => L.x || now >= L.e ? 'end' : now < L.s ? 'soon' : 'live';
  /** 現在輪到第幾場（-1 沒有） */
  R.auNow = (doc, now) => doc.l.findIndex(x => !x.x && now >= x.s && now < x.e);
  /** 現在至少要出多少 */
  R.auMin = L => L.b ? nice(L.b.v + Math.max(20, L.b.v * A.step)) : L.p;
  /** 我現在領先哪一件（-1 沒有）。sp：看加開的那一場 */
  R.auLead = (doc, uid, sp) => doc.l.findIndex(x => !x.sp === !sp && x.b && x.b.u === uid && !(x.bx && x.x));

  /* ================= 諸侯 ================= */
  /** 每件東西有兩位諸侯想要，心裡各有一個最高價。賽季越後面大家越有錢 */
  R.auAI = (doc, i, seed, season, off) => {
    if (off) return [];      // 後台把諸侯關掉了，只剩真人出價
    const rnd = R.rng((seed + i * 7919 + R.seedOf(doc.day)) % 2147483647), d = season && season.start ? Math.max(0, (doc.t0 - season.start) / DAY) : 0, w = 1 + Math.min(1.4, d * 0.05), l = R.LORDS.slice(), out = [];
    for (let k = 0; k < 2; k++) { const L = l.splice(Math.floor(rnd() * l.length), 1)[0]; out.push({ u: 'ai_' + L.id, a: L.n, f: L.f, max: nice(doc.l[i].v * w * (0.5 + rnd() * 0.6)) }); }
    return out;
  };
  const Q = {
    up: {
      fox: ['有意思，我再加一點。', '你先出，我不急。', '跟到這裡，剛剛好。', '你的臉告訴我，你還會再加。', '我只是隨便出出。'],
      mad: ['加！錢不是問題！', '再來！', '誰怕誰！', '少囉嗦，再加！', '看你跟不跟！'],
      thief: ['搶都搶了，還差這點錢？', '這錢本來就不是我的。', '昨晚剛好有進帳。', '大不了再搶一趟。', '手癢，加了。'],
      wall: ['老夫很久沒花錢了。', '這件，我要了。', '慢慢來，我有的是時間。', '城牆少修一段就有了。', '年輕人，再想想。'],
      grudge: ['誰跟我搶，我記住誰。', '不讓。', '上次輸你，這次不會。', '你加一次，我加一次。', '本子還有空位。']
    },
    no: {
      fox: ['讓給你。反正我知道你住哪。', '你買貴了。', '我只是想看你肯花多少。', '錢留著，下一件見。'],
      mad: ['不玩了！沒意思！', '拿去！', '哼，戰場上見！', '算你狠！'],
      thief: ['買不起。晚上再來拿。', '我換個方法拿到手。', '先寄放在你那裡。', '你家的門，鎖幾道？'],
      wall: ['罷了，留著錢修城牆。', '年輕人有錢。', '東西好，價錢不好。', '老夫認輸。'],
      grudge: ['你的名字，我寫下來了。', '先記在帳上。', '這件算你欠我的。', '別讓我在路上遇到你。']
    }
  };
  /** 挑一句最近沒講過的 */
  const line = (u, k, rnd, L) => { const o = R.lordOf(u); if (!o) return ''; const all = Q[k][o.ty], used = new Set((L.h || []).slice(0, 8).map(e => e.x)), l = all.filter(x => !used.has(x)); return (l.length ? l : all)[Math.floor(rnd() * (l.length || all.length))]; };

  /* ================= 出價 ================= */
  const put = (L, who, v, now, x) => { L.b = { u: who.u, a: who.a, f: who.f, v, t: now }; L.n2 = (L.n2 || 0) + 1; L.h = [Object.assign({ u: who.u, a: who.a, f: who.f, v, t: now }, x ? { x } : null)].concat(L.h || []).slice(0, A.log); };
  /** 把錢還給前一位 */
  const back = (ctx, b) => { if (!b || R.isAI(b.u)) return; const q = b.u === ctx.uid ? ctx.p : (ctx.others || {})[b.u]; if (!q) return; q.coin = (q.coin || 0) + b.v; if (q !== ctx.p) (ctx.touched = ctx.touched || []).push(b.u); };
  /** 跟得標者搶到最後的那位諸侯。他會記仇 */
  R.auRival = L => (L.h || []).find(e => R.isAI(e.u)) || null;
  /** 這個操作會動到哪些玩家（伺服器要先把他們的資料讀進來）：bid＝那一件現在的領先者、auEnd＝要落槌的得標者、tick＝全部 */
  R.auUsers = (doc, op, a, uid, now) => { const s = new Set(); if (op === 'bid') { const L = doc.l[(a || {}).i | 0]; if (L && L.b) s.add(L.b.u); } else doc.l.forEach(L => { if (!L.x && (op === 'tick' || now >= L.e) && L.b) { s.add(L.b.u); if (now >= L.e && !R.isAI(L.b.u)) { const x = R.auRival(L); if (x) s.add(x.u); } } }); return [...s].filter(u => u !== uid && (op !== 'bid' || !R.isAI(u))); };
  O.bid = (ctx, a) => {
    const p = ctx.p, d = ctx.au, now = ctx.now, i = a.i | 0, L = d && d.l[i]; if (!p) fail('還沒建立角色'); if (!R.auOpen(p)) fail(`通過百戰試煉第 ${A.open} 關就開放`); if (!L) fail('沒有這件東西');
    if (now < L.s) fail(`這一場 ${R.hm(L.s)} 才開始`); if (L.x || now >= L.e) fail('已經落槌了'); if (L.b && L.b.u === p.uid) fail('現在就是你領先');
    if (!L.sp && d.l.some((x, j) => j !== i && !x.sp && x.b && x.b.u === p.uid)) fail('一個晚上只能標一件，等別人超過你才能換');
    const min = R.auMin(L), v = Math.floor(+a.v || 0); if (v < min) fail(`有人先加價了，現在至少要 ${min.toLocaleString('en-US')}`); if ((p.coin || 0) < v) fail('銅幣不夠');
    const old = L.b; p.coin -= v; back(ctx, old); put(L, { u: p.uid, a: p.alias, f: p.fac }, v, now); if (L.e - now < A.snipe) L.e = Math.min(L.z + A.ext, now + A.snipe);
    if (old && !R.isAI(old.u) && ctx.notes) ctx.notes.push({ k: 'outbid', uid: old.u, a: p.alias, n: L.n, v, i });
    // 諸侯跟價：還沒超過心裡的最高價，多半會加；超過了就認輸
    const ai = R.auAI(d, i, ctx.dseed, ctx.season, ctx.noai).filter(x => x.max > v * (1 + A.step)).sort((x, y) => y.max - x.max)[0], out = { v, i };
    if (ai && ctx.rnd() < 0.72) {
      const w = Math.min(ai.max, nice(v * (1.05 + ctx.rnd() * 0.17))); if (w >= R.auMin(L)) { const x = line(ai.u, 'up', ctx.rnd, L); p.coin += v; put(L, ai, w, now + 1, x); out.ai = { u: ai.u, a: ai.a, f: ai.f, v: w, x }; }
    } else if (!ai && old && R.isAI(old.u)) { const x = line(old.u, 'no', ctx.rnd, L); L.h[0].q = { u: old.u, a: old.a, x }; out.quit = { u: old.u, a: old.a, x }; }
    return out;
  };
  /** 伺服器每分鐘叫一次：諸侯自己把價錢喊起來，被玩家超過也可能再加回來 */
  R.auWarm = ctx => {
    const doc = ctx.au, now = ctx.now, rnd = ctx.rnd; if (now < doc.t0) return;
    doc.l.forEach((L, i) => {
      const old = L.b, man = old && !R.isAI(old.u); if (L.x || now < L.s || now >= L.e || rnd() > (man ? 0.35 : 0.55)) return;
      const c = R.auAI(doc, i, ctx.dseed, ctx.season, ctx.noai).filter(x => !(old && old.u === x.u) && x.max >= R.auMin(L)); if (!c.length) return; const x = c[Math.floor(rnd() * c.length)];
      put(L, x, Math.min(x.max, nice(R.auMin(L) * (1 + rnd() * 0.12))), now, man || rnd() < 0.5 ? line(x.u, 'up', rnd, L) : ''); back(ctx, old); if (man && ctx.notes) ctx.notes.push({ k: 'outbid', uid: old.u, a: x.a, n: L.n, v: L.b.v, i });
    });
  };

  /* ================= 落槌 ================= */
  /** 把東西交給得標的人 */
  R.auGive = (p, L, rnd) => {
    if (L.bx) L.got = R.boxOpen(p, rnd || Math.random);
    else if (L.r.gen) { const g = L.r.gen; if (p.gens[g]) p.gens[g].n = (p.gens[g].n || 1) + 1; else p.gens[g] = R.newGen(); }
    else if (L.r.gear) { const it = p.gear[R.addGear(p, L.r.gear[0], true)]; if (L.l) { it.l = L.l; it.x = (L.af || []).map(x => x.slice()); } }
    else R.giveReward(p, L.r);
    R.tally(p, 'auc');
  };
  /** 時間到的都結帳。誰來叫都可以，做過的不會再做一次 */
  R.auSettle = ctx => {
    const d = ctx.au, now = ctx.now, got = [];
    d.l.forEach((L, i) => {
      if (L.x || now < L.e) return; L.x = now; const b = L.b; if (!b) return;
      if (!R.isAI(b.u)) { const q = b.u === ctx.uid ? ctx.p : (ctx.others || {})[b.u]; if (!q) { L.b = null; got.push({ i, gone: 1 }); return; } R.auGive(q, L, ctx.rnd); if (q !== ctx.p) (ctx.touched = ctx.touched || []).push(b.u); R.worldLog(ctx, { k: 'auc', f: b.f, a: b.a, c: L.got ? `盲盒，打開是${L.got.n}` : L.n, v: b.v }); const z = R.auRival(L), zp = z && (ctx.others || {})[z.u]; if (zp) { R.foeAdd(zp, q, 'auc', R.key(...q.home), now); (ctx.touched = ctx.touched || []).push(z.u); } if (ctx.notes) ctx.notes.push({ k: 'aucwin', uid: b.u, n: L.n, v: b.v, g: L.got ? `${L.got.n}（${L.got.d}）` : '' }); }
      got.push({ i, u: b.u, a: b.a, v: b.v });
    });
    if (d.l.some(x => x.bx)) { const l = d.l.filter(x => !x.x); if (l.length) d.t0 = Math.min(...l.map(x => x.s)); }      // 白天開過盲盒，晚上那四場還是照原本的時間
    if (d.l.every(x => x.x)) d.done = now; return got;
  };
  O.auEnd = ctx => { if (!ctx.p) fail('還沒建立角色'); if (!ctx.au.l.some(x => !x.x && ctx.now >= x.e)) return { got: [] }; return { got: R.auSettle(ctx) }; };
});
