/* 《逐鹿》人心：猜人的玩法。每一種都有開關（全服設定 meta.mind，後台開），沒開就完全不會動到。
 *   paper 邸報　每天早上七點一份，四則裡面有一則是假的
 *   spoil 分贓　每天配一個人，平分還是獨吞，晚上九點揭曉
 *   trap  套話　每天給你一個人和一個詞，讓他在頻道打出來；有人在套你，也可以反過來指認
 *   bluff 吹牛　打別人的時候可以多報一倍兵力，對方猜你有沒有吹牛
 *   lane  三路　兩個人偷偷分兵，同時翻開
 * 都不看等級，獎勵只有銅幣，而且不多。
 *
 * 資料放在哪裡：
 *   world/mind（大家看得到）{ day, no, w 今天有誰, tr 套中和指認, pa 邸報, rp 每個人的紀錄 }
 *   admin/mind（只有伺服器看得到）{ day, pr 今天怎麼配對, tg 誰在套誰的什麼詞, ans 假的是哪一則, ev 今天發生的事, snap 昨天的數字, ok, night }
 *   自己的角色 p.mi（只有自己看得到）{ d, s 分贓對象, c 選了什麼, t 套話的任務, q 指認過誰, h 今天被套中, a 邸報猜哪一則, r 分贓結果, g 邸報結果 }
 *   world/lanes（大家看得到）{ r 對戰房間, rec 每個人的三路紀錄 }；偷偷分的兵放在自己的角色 p.ln，翻開之前對手讀不到 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色'), HOUR = 3600e3, MIN = 60e3;
  const MI = R.MI = { pot: 400, trap: 200, seen: 200, paper: 150, bye: 100, lane: 100, laneMax: 3, h0: 7, h1: 21, live: 48 * HOUR, news: 4 };
  R.MIND = { paper: '邸報', spoil: '分贓', trap: '套話', lane: '三路', bluff: '吹牛', feast: '鴻門宴' };
  /** 這種玩法現在開著嗎 */
  const on = R.miOn = (meta, k) => !!(meta && meta.mind && meta.mind[k]), daily = R.miDaily = meta => on(meta, 'paper') || on(meta, 'spoil') || on(meta, 'trap');
  /** 人心的一天從早上七點算起 */
  const dayOf = R.miDay = now => R.day(now - MI.h0 * HOUR), hourOf = now => ((now + 8 * HOUR) % (24 * HOUR)) / HOUR;
  /** 今天揭曉的時間（晚上九點） */
  R.miShow = now => Date.parse(dayOf(now) + 'T00:00:00+08:00') + MI.h1 * HOUR;
  const live = (p, now) => !!(p && p.mi && p.mi.d === dayOf(now)), shown = (p, now) => live(p, now) && !!p.mi.z, closed = now => now >= R.miShow(now);

  /* ================= 詞 =================
   * 平常聊天會打的詞，太常見（真的、哈哈）的不放 */
  const WORDS = R.MI_WORDS = ('火鍋 早餐 宵夜 便當 珍奶 雞排 拉麵 炸雞 餅乾 冰淇淋 麥當勞 水餃 壽司 巧克力 西瓜 香菜 泡麵 咖啡 蛋糕 滷肉飯 披薩 鹹酥雞 薯條 草莓 芒果 ' +
    '數學 英文 物理 化學 地理 作業 考試 段考 老師 教室 遲到 午休 社團 體育課 成績 課本 鉛筆 值日 福利社 ' +
    '睡覺 起床 下雨 好冷 公車 捷運 週末 放假 電影 手機 充電 耳機 洗澡 剪頭髮 生日 跨年 煙火 紅包 腳踏車 天氣 ' +
    '籃球 撞球 羽球 游泳 跑步 吉他 唱歌 動漫 小說 電腦 鍵盤 貓咪 小狗 排球 魔術方塊 ' +
    '呂布 曹操 關羽 諸葛亮 貂蟬 洛陽 赤壁 糧草 五星 拍賣 銅幣 騎兵 空城 火攻 桃園 ' +
    '好煩 隨便 沒差 等一下 謝謝 晚安 早安 加油 厲害 無聊 肚子餓 好累 忘記 明天 昨天').split(' ');
  const flat = s => String(s || '').toLowerCase().replace(/[\s,.!?~，。！？、～…「」『』()（）]/g, '');
  const pick = (l, rnd) => l[Math.floor(rnd() * l.length)], mix = (l, rnd) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const num = n => Math.round(n).toLocaleString('en-US'), face = p => ({ a: p.alias, f: p.fac, g: R.avatarOf ? R.avatarOf(p) : p.avatar || '' });
  const rec = (d, u) => { d.rp = d.rp || {}; return (d.rp[u] = d.rp[u] || {}); }, inc = (o, k, n) => { o[k] = (o[k] || 0) + (n || 1); };
  /** 發生了一件事：記下來，明天的邸報可能會寫 */
  const note = (mx, e) => { mx.ev = (mx.ev || []).concat([e]).slice(-60); };

  /* ================= 早上七點：出邸報、配分贓的對象、發套話的任務 ================= */
  /** 今天算在裡面的人：真人、沒被停權、兩天內有上線 */
  R.miPeople = (all, now) => Object.values(all).filter(p => p && p.alias && !p.ai && !p.ban && now - Math.max(p.seen || 0, p.last || 0) < MI.live);
  /** 兩兩配對：盡量不要跟昨天一樣；單數就輪空一位（昨天輪空過的不要再輪空） */
  function pairs(us, old, rnd) {
    const last = {}; for (const [a, b] of (old && old.pr) || []) { last[a] = b || 1; if (b) last[b] = a; } let best = null;
    for (let k = 0; k < 40; k++) { const l = mix(us, rnd), out = [], odd = l.length % 2 ? l.pop() : null; let bad = odd && last[odd] === 1 ? 2 : 0; for (let i = 0; i < l.length; i += 2) { out.push([l[i], l[i + 1]]); if (last[l[i]] === l[i + 1]) bad++; } if (odd) out.push([odd, null]); if (!best || bad < best.bad) best = { bad, out }; if (!bad) break; }
    return best ? best.out : [];
  }
  /** 繞一圈：每個人套下一位的話，所以每個人身上都剛好有一個人在套他 */
  function traps(us, old, rnd) {
    const last = (old && old.tg) || {}; let l = us; for (let k = 0; k < 40; k++) { l = mix(us, rnd); if (l.every((u, i) => !last[u] || last[u].v !== l[(i + 1) % l.length])) break; }
    const ws = mix(WORDS, rnd), tg = {}; l.forEach((u, i) => { tg[u] = { v: l[(i + 1) % l.length], w: ws[i % ws.length], x: 0 }; }); return tg;
  }
  /** 出題。all＝所有角色，mw、mx＝昨天的那兩份（沒有就空的）。回傳新的兩份，角色要另外用 R.miDeal 發 */
  R.miMorning = ({ all, mw, mx, meta, now, rnd }) => {
    mw = mw || {}; mx = mx || {}; const day = dayOf(now), ps = R.miPeople(all, now), us = ps.map(p => p.uid), w = {}; ps.forEach(p => { w[p.uid] = face(p); }); const snap = {}; ps.forEach(p => { snap[p.uid] = [(p.land || []).length, p.mt || 0, p.wins || 0]; });
    const N = { day, no: (mw.no || 0) + 1, t: now, w, tr: { l: [], c: [] }, pa: null, rp: mw.rp || {} }, X = { day, pr: [], tg: {}, ans: null, ev: [], snap, ok: 0, night: 0 };
    if (on(meta, 'spoil') && us.length > 1) X.pr = pairs(us, mx, rnd); if (on(meta, 'trap') && us.length > 2) X.tg = traps(us, mx, rnd);
    if (on(meta, 'paper')) { const pa = R.miNews({ ps, w, mx, log: (meta && meta.log) || [], now, rnd }); if (pa) { N.pa = { it: pa.it, ans: null }; X.ans = pa.ans; } }
    return { mw: N, mx: X };
  };
  /** 把今天的題目放進一個人的角色。昨天的結果一起清掉。沒有份就回傳 false */
  R.miDeal = (p, mw, mx) => {
    if (!mw.w[p.uid] || (p.mi && p.mi.d === mx.day)) return false; const m = p.mi = { d: mx.day }, pr = (mx.pr || []).find(x => x.includes(p.uid)), t = (mx.tg || {})[p.uid];
    if (pr) m.s = pr[0] === p.uid ? pr[1] : pr[0]; if (t) m.t = { v: t.v, w: t.w, x: t.x || 0 }; if (pr && !m.s) p.coin = (p.coin || 0) + MI.bye; return true;
  };

  /* ================= 分贓 ================= */
  O.mindSplit = (ctx, a) => {
    const p = needP(ctx), m = p.mi || {}; if (!on(ctx.meta, 'spoil')) fail('分贓現在沒有開'); if (!live(p, ctx.now) || m.s === undefined) fail('今天還沒有配到人，早上七點會重新配'); if (!m.s) fail('今天人數是單數，你輪空了');
    if (m.z || closed(ctx.now)) fail('今天的已經揭曉了，明天早上七點再來'); if (a.c !== 's' && a.c !== 'g') fail('選平分或獨吞'); m.c = a.c; return { c: a.c };
  };
  /** 兩個人的選擇 → 各拿多少。沒選的當作平分 */
  R.miSplit = (x, y) => x === 'g' && y === 'g' ? [0, 0] : x === 'g' ? [MI.pot, 0] : y === 'g' ? [0, MI.pot] : [MI.pot / 2, MI.pot / 2];

  /* ================= 邸報 ================= */
  O.mindPaper = (ctx, a) => {
    const p = needP(ctx), i = a.i | 0; if (!on(ctx.meta, 'paper')) fail('邸報現在沒有開'); if (!live(p, ctx.now)) fail('今天的邸報還沒送到，早上七點出刊'); if (p.mi.z || closed(ctx.now)) fail('今天的已經揭曉了');
    if (p.mi.a != null) fail('章已經蓋下去了，不能改'); if (i < 0 || i >= MI.news) fail('沒有這一則'); p.mi.a = i; return { i };
  };

  /* ================= 晚上九點：揭曉 =================
   * 一對一對結（每次只動兩個人的角色），最後才寫大家看得到的那份。每一步都可以重做：結過的有記號 z */
  /** 結一對（b 可能是 null：輪空或只有邸報）。ans＝假的是哪一則 */
  R.miClose = (a, b, mx) => {
    const day = mx.day, ps = [a, b].filter(p => p && p.mi && p.mi.d === day); if (!ps.length || ps.every(p => p.mi.z)) return false;
    if (a && b && ps.length === 2 && a.mi.s === b.uid && !a.mi.r) { const x = a.mi.c || 'n', y = b.mi.c || 'n', g = R.miSplit(x, y); [[a, x, y, g[0]], [b, y, x, g[1]]].forEach(([p, me, he, v]) => { p.mi.r = { me, he, v }; p.coin = (p.coin || 0) + v; }); }
    for (const p of ps) { if (p.mi.z) continue; p.mi.z = 1; if (mx.ans != null && p.mi.a != null) { const ok = p.mi.a === mx.ans; p.mi.g = ok ? 1 : 2; if (ok) p.coin = (p.coin || 0) + MI.paper; } }
    return true;
  };
  /** 全部結完：公布答案、記進每個人的紀錄。ps＝今天有份的角色 */
  R.miNight = (mw, mx, ps, now) => {
    const by = {}; ps.forEach(p => { if (p && p.mi && p.mi.d === mx.day) by[p.uid] = p; });
    for (const [a, b] of mx.pr || []) { const x = by[a], y = b && by[b]; if (!x || !y || !x.mi.r) continue; const r = [x.mi.r.me, x.mi.r.he]; [[a, r[0]], [b, r[1]]].forEach(([u, c]) => { if (c !== 'n') inc(rec(mw, u), c); }); note(mx, { k: 'sp', a, b, x: r[0], y: r[1] }); }
    if (mw.pa && mx.ans != null) { const g = Object.values(by).filter(p => p.mi.a != null); mw.pa.ans = mx.ans; mw.pa.n = g.length; mw.pa.ok = g.filter(p => p.mi.a === mx.ans).map(p => p.uid); g.forEach(p => { if (p.mi.a === mx.ans) inc(rec(mw, p.uid), 'p'); }); }
    mx.night = now;
  };
  /** 九點的手機通知要寫什麼 */
  R.miPush = (p, mw) => {
    const m = p.mi, r = m && m.r, he = r && ((mw.w || {})[m.s] || {}).a; if (!r && !m.g) return null;
    if (r) { const b = r.me === 'g' ? (r.he === 'g' ? '兩個人都想獨吞，誰都沒拿到' : `你獨吞了 ${r.v} 銅幣`) : r.he === 'g' ? `${he}獨吞了，你一毛都沒拿到` : `${he}跟你平分，各拿 ${r.v}`; return { title: r.he === 'g' && r.me !== 'g' ? '【分贓】你被擺了一道' : '【分贓】九點揭曉', body: b + (m.g === 1 ? '。邸報的假消息也被你抓到了' : m.g === 2 ? '。邸報你猜錯了，點開看答案' : '') }; }
    return m.g === 1 ? { title: '【邸報】你抓到假消息了', body: `銅幣 +${MI.paper}` } : { title: '【邸報】你被騙了', body: '點開看哪一則才是假的' };
  };

  /* ================= 套話 ================= */
  /** 這句話有沒有中計：回傳在套他的那個人，沒有就 null */
  R.miCaught = (mx, uid, text, now) => { if (!mx || mx.day !== dayOf(now)) return null; const s = flat(text); for (const h in mx.tg || {}) { const t = mx.tg[h]; if (t.v === uid && !t.x && s.includes(flat(t.w))) return h; } return null; };
  /** 中計了。hp＝套話的那個人的角色（要一起存） */
  R.miSpring = (ctx, h, hp) => {
    const { p, mx, mw, now } = ctx, t = mx.tg[h]; t.x = 1; if (live(p, now)) p.mi.h = h; if (hp && hp.mi && hp.mi.t) { hp.mi.t.x = 1; hp.coin = (hp.coin || 0) + MI.trap; }
    if (mw) { mw.tr = mw.tr || { l: [], c: [] }; mw.tr.l.push({ h, v: p.uid, w: t.w, t: now }); inc(rec(mw, h), 'h'); inc(rec(mw, p.uid), 'b'); } note(mx, { k: 'tr', h, v: p.uid, w: t.w });
    const who = hp ? hp.alias : ((mw && mw.w[h]) || {}).a || '有人'; if (ctx.chat) ctx.chat.m = ctx.chat.m.concat([{ u: 'sys', a: '中計', t: now + 1, x: `${p.alias} 說出了「${t.w}」，${who} 等這句話等很久了`, sys: true }]).slice(-R.SAY.keep);
    (ctx.notes = ctx.notes || []).push({ k: 'trap', uid: h, a: p.alias, w: t.w }); return { h, a: who, w: t.w };
  };
  /** 指認：我覺得是他在套我的話。一天一次，猜中他的任務就作廢 */
  O.mindSeen = (ctx, a) => {
    const p = needP(ctx), u = String(a.u || ''), { mx, mw } = ctx; if (!on(ctx.meta, 'trap')) fail('套話現在沒有開'); if (!live(p, ctx.now) || !mx || mx.day !== p.mi.d || !p.mi.t) fail('今天還沒有開始，早上七點再來');
    if (p.mi.h) fail('你今天已經中計了'); if (p.mi.q) fail('今天已經指認過了，明天再來'); if (u === p.uid || !(mw.w || {})[u]) fail('選一個人');
    const t = (mx.tg || {})[u], ok = !!(t && t.v === p.uid && !t.x); p.mi.q = u; mw.tr = mw.tr || { l: [], c: [] }; const e = { g: p.uid, h: u, ok: ok ? 1 : 0, t: ctx.now }; if (ok) e.w = t.w; mw.tr.c.push(e);
    if (ok) { t.x = 2; p.mi.k = t.w; p.coin = (p.coin || 0) + MI.seen; inc(rec(mw, p.uid), 'c'); const h = ctx.others[u]; if (h && h.mi && h.mi.t && h.mi.d === mx.day) { h.mi.t.x = 2; (ctx.touched = ctx.touched || new Set()).add(u); } note(mx, { k: 'ac', g: p.uid, h: u, w: t.w }); (ctx.notes = ctx.notes || []).push({ k: 'seen', uid: u, a: p.alias, w: t.w }); }
    else inc(rec(mw, p.uid), 'm'); return { ok, w: ok ? t.w : '' };
  };

  /* ================= 吹牛（出兵報多少人） =================
   * 打別人的時候畫面上會寫「號稱 N 人」，可以多報一倍。對方按「不信」就是拆穿：吹牛被拆穿，自己士氣掉；老實報卻被懷疑，是對方士氣掉；吹牛沒被拆穿，對方被嚇到 */
  R.MB = { k: 2, scare: 12, burst: 15, wrong: 8 };
  /** 畫面上寫多少人：吹牛就多報一倍 */
  R.claim = (n, lie) => Math.max(100, Math.round(n * (lie ? R.MB.k : 1) / 100) * 100);
  /** [攻方士氣, 守方士氣] 加多少 */
  R.bluffMor = (lie, db) => lie ? (db ? [-R.MB.burst, 0] : [0, -R.MB.scare]) : db ? [0, -R.MB.wrong] : [0, 0];
  O.doubt = (ctx, a) => {
    const p = needP(ctx), m = (ctx.live.m || {})[a.id]; if (!m || m.ph !== 'go' || m.v !== p.uid || !m.cl) fail('這支部隊已經到了'); if (m.t1 - ctx.now < 2000) fail('來不及了，他們已經到門口了'); if (a.v) m.db = 1; else delete m.db; return { v: a.v ? 1 : 0 };
  };
  /** 一場吹牛的結果記進大家看得到的紀錄 */
  R.miBluff = (mw, mx, e) => { const r = rec(mw, e.a); if (e.lie) { inc(r, 'br'); if (e.db) inc(r, 'bc'); } else inc(r, 'bh'); if (mx) note(mx, Object.assign({ k: 'br' }, e)); };

  /* ================= 三路 =================
   * 各 12 隊兵偷偷分三路，同時翻開，人多的那一路插一面旗，先插滿 5 面而且比對方多的贏。每回合先放話（可以騙人）再佈兵 */
  const LN = R.LN = { n: 12, win: 5, ask: 60e3, say: 40e3, put: 60e3, show: 11e3, keep: 10 * MIN };
  const top = p => { const m = Math.max(...p); return p.filter(x => x === m).length === 1 ? p.indexOf(m) : -1; };
  /** 放的話是不是真的：那一路是（或並列）最多人 */
  R.lnTrue = (p, v) => p[v] === Math.max(...p);
  const deal = rnd => { const o = [0, 0, 0]; for (let i = 0; i < LN.n; i++) o[Math.floor(rnd() * 3)]++; return o; }, okPut = v => Array.isArray(v) && v.length === 3 && v.every(x => Number.isInteger(x) && x >= 0 && x <= LN.n) && v[0] + v[1] + v[2] === LN.n;
  /** 清掉過期的房間 */
  R.lnRoll = (d, now) => { d = d || {}; d.r = d.r || {}; d.rec = d.rec || {}; for (const id in d.r) { const x = d.r[id]; if (x.ph === 'end' ? now - x.t1 > LN.keep : now - x.dl > (x.ph === 'ask' ? 5e3 : LN.keep)) delete d.r[id]; } return d; };
  R.lnOf = (d, uid) => Object.values((d && d.r) || {}).find(x => x.ph !== 'end' && x.u.includes(uid)) || null;
  const over = (ctx, x, w, why) => {
    x.ph = 'end'; x.w = w; x.t1 = ctx.now; if (why) x.why = why; const d = ctx.ln; x.u.forEach((u, s) => { const r = d.rec[u] = d.rec[u] || {}; inc(r, s === w ? 'w' : 'q'); x.h.forEach(h => { if (h.say[s] != null) inc(r, h.ok[s] ? 'y' : 'l'); }); });
    const u = x.u[w], p = u === ctx.p.uid ? ctx.p : ctx.others[u], D = R.day(ctx.now); if (p && x.h.length) { p.lw = p.lw && p.lw.d === D ? p.lw : { d: D, n: 0 }; if (p.lw.n < MI.laneMax) { p.lw.n++; p.coin = (p.coin || 0) + MI.lane; x.got = MI.lane; } if (p !== ctx.p) (ctx.touched = ctx.touched || new Set()).add(u); }
    if (x.h.length) (ctx.mev = ctx.mev || []).push({ k: 'ln', a: x.u[w], b: x.u[1 - w], x: x.f[w], y: x.f[1 - w], n: x.h.filter(h => h.say[w] != null && !h.ok[w]).length });
  };
  /** 兩邊都佈好了：翻開，算旗子 */
  const turn = (ctx, x, ps) => {
    const w = [0, 0]; for (let i = 0; i < 3; i++) if (ps[0][i] !== ps[1][i]) w[ps[0][i] > ps[1][i] ? 0 : 1]++; x.h.push({ p: ps, say: x.say, ok: ps.map((p, s) => (x.say[s] == null ? 1 : R.lnTrue(p, x.say[s]) ? 1 : 0)) });
    x.f = x.f.map((v, s) => v + w[s]); const [a, b] = x.f; if (Math.max(a, b) >= LN.win && a !== b) { over(ctx, x, a > b ? 0 : 1); return; }      // 同時到 5 面就看誰多，一樣多再打一回合
    x.r++; x.ph = 'say'; x.say = [null, null]; x.in = [0, 0]; x.dl = ctx.now + LN.show + LN.say;
  };
  /** a.k：ask 找人打、ok 接受、no 不要、say 放話、put 佈兵、late 對方超過時間、quit 認輸 */
  O.lane = (ctx, a) => {
    const p = needP(ctx), d = ctx.ln, now = ctx.now, me = p.uid; if (!on(ctx.meta, 'lane')) fail('三路現在沒有開');
    if (a.k === 'ask') {
      const u = String(a.u || ''), o = ctx.others[u]; if (!o || u === me || o.ai) fail('選一個人'); if (R.lnOf(d, me)) fail('你還有一場沒打完'); if (R.lnOf(d, u)) fail(`${o.alias} 正在跟別人打`);
      const id = now.toString(36) + Math.floor(ctx.rnd() * 1e5).toString(36); d.r[id] = { id, t0: now, ph: 'ask', u: [me, u], c: [face(p), face(o)], f: [0, 0], r: 1, say: [null, null], in: [0, 0], h: [], dl: now + LN.ask, late: [0, 0] };
      o.inv = { id, u: me, a: p.alias, g: face(p).g, t: now }; (ctx.touched = ctx.touched || new Set()).add(u); (ctx.notes = ctx.notes || []).push({ k: 'lane', uid: u, a: p.alias }); return { id };
    }
    const x = d.r[a.id], s = x ? x.u.indexOf(me) : -1; if (p.inv && (!x || p.inv.id === a.id)) delete p.inv; if (!x || s < 0) fail('這一場已經結束了'); const o = ctx.others[x.u[1 - s]];
    if (a.k === 'no') { if (x.ph === 'ask') delete d.r[a.id]; return {}; }
    if (a.k === 'ok') { if (x.ph !== 'ask' || s !== 1) fail('這一場已經開始了'); if (now > x.dl + 4e3) fail('太久了，他已經不等了'); x.ph = 'say'; x.dl = now + LN.say + 4e3; return { id: x.id }; }
    if (x.ph === 'end') return { end: 1 }; if (a.k === 'quit') { if (x.ph === 'ask') { delete d.r[a.id]; return {}; } over(ctx, x, 1 - s, 'quit'); return {}; }
    if (a.k === 'say') { if (x.ph !== 'say') fail('現在不是放話的時候'); const v = a.v | 0; if (v < 0 || v > 2) fail('選一路'); if (x.say[s] == null) { x.say[s] = v; x.late[s] = 0; } if (x.say.every(z => z != null)) { x.ph = 'put'; x.dl = now + LN.put; } return {}; }
    if (a.k === 'put') {
      if (x.ph !== 'put' || (a.n | 0) !== x.r) fail('這一回合已經結束了'); if (!okPut(a.p)) fail(`三路加起來要剛好 ${LN.n} 隊`); if (x.in[s]) fail('已經佈好了'); p.ln = { id: x.id, r: x.r, p: a.p.slice() }; x.in[s] = 1; x.late[s] = 0;
      if (x.in[1 - s]) { const q = o && o.ln && o.ln.id === x.id && o.ln.r === x.r ? o.ln.p : deal(ctx.rnd); turn(ctx, x, s ? [q, a.p.slice()] : [a.p.slice(), q]); } return {};
    }
    if (a.k === 'late') {      // 有人太久沒動：幫他隨便選，連續兩次就算他輸
      if (now < x.dl + 1500) return { wait: 1 }; const put = x.ph === 'put', idle = [0, 1].filter(i => put ? !x.in[i] : x.say[i] == null); if (idle.length === 2) { over(ctx, x, s, 'gone'); return {}; }
      for (const i of idle) if (++x.late[i] >= 2) { over(ctx, x, 1 - i, 'gone'); return {}; }
      if (!put) { for (const i of idle) x.say[i] = Math.floor(ctx.rnd() * 3); x.ph = 'put'; x.dl = now + LN.put; } else { const i = idle[0], h = i === s ? o : p, q = h && h.ln && h.ln.id === x.id && h.ln.r === x.r ? h.ln.p : deal(ctx.rnd), z = deal(ctx.rnd); turn(ctx, x, i ? [q, z] : [z, q]); }
      return {};
    }
    fail('沒有這個操作');
  };

  /* ================= 邸報寫什麼 ================= */
  /** 昨天的事變成一句話。n(uid)＝名字 */
  const LINE = {
    sp: (e, n) => { const g = c => c === 'g'; return g(e.x) && g(e.y) ? `昨晚分贓，${n(e.a)}和${n(e.b)}都想獨吞，兩個人都空手回家` : g(e.x) || g(e.y) ? `昨晚分贓，${n(g(e.x) ? e.a : e.b)}獨吞了全部銅幣，${n(g(e.x) ? e.b : e.a)}一毛都沒拿到` : `昨晚分贓，${n(e.a)}和${n(e.b)}老老實實平分，誰也沒騙誰`; },
    tr: (e, n) => `${n(e.v)}在頻道說溜嘴，一句「${e.w}」正好中了${n(e.h)}的計`,
    ac: (e, n) => `${n(e.g)}發現${n(e.h)}在套他的話，對方想聽的是「${e.w}」`,
    br: (e, n) => e.lie ? (e.db ? `${n(e.a)}號稱帶了 ${num(e.cl)} 人，被${n(e.b)}一眼看穿，其實只有一半` : `${n(e.a)}號稱帶了 ${num(e.cl)} 人，把${n(e.b)}嚇了一跳，其實只有一半`) : `${n(e.b)}不信${n(e.a)}真的有 ${num(e.cl)} 人，結果是真的`,
    ln: (e, n) => `三路對決，${n(e.a)}用 ${e.x} 比 ${e.y} 打敗${n(e.b)}${e.n ? `，放話騙了他 ${e.n} 次` : '，而且從頭到尾沒說謊'}`,
    land: (e, n) => `昨天搶地最兇的是${n(e.a)}，一口氣多了 ${e.n} 塊`, mt: (e, n) => `昨天戰功最多的是${n(e.a)}，一天賺了 ${num(e.n)} 點`, win: (e, n) => `昨天打贏最多場的是${n(e.a)}，贏了 ${e.n} 場`,
    land0: (e, n) => `現在地最多的是${n(e.a)}，手上有 ${e.n} 塊`, land1: (e, n) => `${n(e.a)}和${n(e.b)}的地一樣多，都是 ${e.n} 塊，並列第一`, mt0: (e, n) => `這一季戰功最高的是${n(e.a)}，已經有 ${num(e.n)} 點`,
    pal0: (e, n) => `主城府蓋得最高的是${n(e.a)}，已經 Lv${e.n}`, pal1: e => `主城府最高的是 Lv${e.n}，現在有 ${e.m} 個人蓋到了`, tot0: e => `大家的地全部加起來，現在是 ${num(e.n)} 塊`, log: e => e.x
  };
  /** 插圖（assets/mind/cuts.webp 的第幾格）：0 搶錢袋 1 說悄悄話 2 燒城 3 稻草人 4 兵器 5 三面旗 */
  const CUT = { sp: 0, tr: 1, ac: 1, br: 3, ln: 5, land: 5, mt: 4, win: 4, land0: 5, land1: 5, mt0: 4, pal0: 2, pal1: 2, tot0: 5, log: 2 }, PER = { sp: 1, tr: 1, ac: 1, br: 1, ln: 1 };
  /** 四則新聞，其中一則是編的。人太少（不到三個）就不出刊 */
  R.miNews = ({ ps, w, mx, log, now, rnd }) => {
    const us = ps.map(p => p.uid); if (us.length < 3) return null; const n = u => (w[u] || {}).a || '某人', two = () => mix(us, rnd).slice(0, 2), known = e => ['a', 'b', 'h', 'v', 'g'].every(k => typeof e[k] !== 'string' || w[e[k]]), line = e => LINE[e.k](e, n);
    /* 昨天真的發生過的事：同一種最多挑兩則 */
    const ev = ((mx && mx.ev) || []).filter(e => LINE[e.k] && known(e)), seen = {}, T = mix(ev, rnd).filter(e => (seen[e.k] = (seen[e.k] || 0) + 1) <= 2);
    /* 數字：S 跟昨天早上比、G 現在的總數。並列第一就換一種寫法 */
    const old = (mx && mx.snap) || {}, rank = {}, S = [], G = [], top2 = f => ps.map(p => ({ a: p.uid, n: f(p) })).filter(x => x.n > 0).sort((x, y) => y.n - x.n);
    [['land', p => (p.land || []).length], ['mt', p => p.mt || 0], ['win', p => p.wins || 0]].forEach(([k, f], i) => { const l = top2(p => old[p.uid] ? f(p) - old[p.uid][i] : 0); if (l.length && (l.length < 2 || l[0].n > l[1].n)) { S.push(Object.assign({ k }, l[0])); rank[k] = l; } });
    { const l = top2(p => (p.land || []).length); if (l.length > 1) { G.push(l[0].n > l[1].n ? Object.assign({ k: 'land0' }, l[0]) : { k: 'land1', a: l[0].a, b: l[1].a, n: l[0].n }); rank.land0 = l; } const n0 = l.reduce((a, x) => a + x.n, 0); if (n0 > 9) G.push({ k: 'tot0', n: n0 }); }
    { const l = top2(p => p.mt || 0); if (l.length > 1 && l[0].n > l[1].n) { G.push(Object.assign({ k: 'mt0' }, l[0])); rank.mt0 = l; } }
    { const l = top2(p => (p.bld || {}).palace || 1), m = l.filter(x => x.n === l[0].n).length; G.push(m > 1 ? { k: 'pal1', n: l[0].n, m } : Object.assign({ k: 'pal0' }, l[0])); rank.pal0 = l; }
    const L = (log || []).filter(e => now - e.t < 24 * HOUR && /^(fall|raid|amb|auc)$/.test(e.k)).slice(-6).map(e => ({ k: 'log', x: R.logText(e) }));
    const real = T.slice(0, 2).concat(mix(S, rnd).slice(0, 1), mix(L, rnd).slice(0, 1), T.slice(2), mix(S, rnd), mix(G, rnd)), truth = new Set(ev.concat(S, G).map(line));
    /* 編一則假的：寫法跟真的一樣，不能剛好是真的。昨天沒有人玩過的玩法不要編，一看就知道是假的 */
    const kinds = [...new Set(ev.map(e => e.k))]; if (kinds.length) kinds.push('sp', 'tr'); kinds.push(...S.map(e => e.k)); if (!kinds.length) kinds.push(...G.map(e => e.k)); if (ev.length && !((mx && mx.pr) || []).length) kinds.splice(0, kinds.length, ...kinds.filter(k => k !== 'sp'));
    const make = k => {
      const [a, b] = two(); if (k === 'sp') { const pr = ((mx && mx.pr) || []).filter(x => x[1] && w[x[0]] && w[x[1]]); if (!pr.length) return null; const q = pick(pr, rnd), [x, y] = pick([['g', 's'], ['s', 'g'], ['g', 'g'], ['s', 's']], rnd); return { k, a: q[0], b: q[1], x, y }; }
      if (k === 'tr') return { k, v: a, h: b, w: pick(WORDS, rnd) }; if (k === 'ac') return { k, g: a, h: b, w: pick(WORDS, rnd) }; if (k === 'ln') return { k, a, b, x: LN.win, y: Math.floor(rnd() * 5), n: Math.floor(rnd() * 4) };
      if (k === 'br') { const lie = rnd() < .7 ? 1 : 0; return { k, a, b, cl: (60 + Math.floor(rnd() * 260)) * 100, lie, db: lie ? (rnd() < .5 ? 1 : 0) : 1 }; }
      if (k === 'pal1') { const g = G.find(x => x.k === k), m = 1 + Math.floor(rnd() * Math.max(3, us.length - 1)); return m === g.m || m < 2 ? null : { k, n: g.n, m }; } if (k === 'tot0') { const g = G.find(x => x.k === k), v = Math.round(g.n * (.65 + rnd() * .8)); return v === g.n || Math.abs(v - g.n) < 3 ? null : { k, n: v }; }
      const l = rank[k === 'land1' ? 'land0' : k]; if (!l) return null; const o = us.filter(u => u !== l[0].a && !(l[1] && l[1].n === l[0].n && l[1].a === u)); return o.length ? { k: k === 'land1' ? 'land0' : k, a: pick(o, rnd), n: Math.max(1, Math.round(l[0].n * (.75 + rnd() * .6))) } : null;
    };
    /* 旁邊那幾則不能跟假的打架：同一種數字只留一則、同一對分贓只留一則、同一個人套同一個人只留一則 */
    const clash = (e, f) => !PER[f.k] ? e.k.slice(0, 3) === f.k.slice(0, 3) && /^(lan|mt|win|pal|tot)/.test(f.k) : e.k === f.k && (f.k === 'sp' ? e.a === f.a || e.b === f.a : f.k === 'tr' ? e.v === f.v : f.k === 'ac' ? e.g === f.g : e.a === f.a && e.b === f.b);
    for (let i = 0; i < 80; i++) {
      const f = make(pick(kinds, rnd)); if (!f || truth.has(line(f)) || ev.some(e => clash(e, f) && f.k !== 'sp')) continue; const out = [], used = new Set(); for (const e of real) { const x = line(e); if (out.length >= MI.news - 1) break; if (used.has(x) || clash(e, f) || !PER[e.k] && e.k !== 'log' && out.some(o => o.k.slice(0, 3) === e.k.slice(0, 3))) continue; used.add(x); out.push(e); }
      if (out.length < 2) continue; const ans = Math.floor(rnd() * (out.length + 1)); out.splice(ans, 0, f); return { it: out.map(e => ({ c: CUT[e.k], x: line(e) })), ans };
    }
    return null;
  };

  /* ================= 給畫面用的 ================= */
  /** 這個人是哪一種人：看紀錄給一個稱號 */
  R.miTag = (r, l) => { r = r || {}; l = l || {}; const g = r.g || 0, s = r.s || 0; if (g >= 3 && g > s) return '吃獨食'; if ((r.bc || 0) >= 3) return '牛皮王'; if ((r.b || 0) >= 3) return '大嘴巴'; if ((r.h || 0) >= 3) return '套話高手'; if ((r.c || 0) >= 2) return '照妖鏡'; if ((l.l || 0) >= 6 && (l.l || 0) > (l.y || 0)) return '滿嘴謊話'; if (s >= 4 && !g) return '老實人'; if ((r.p || 0) >= 3) return '火眼金睛'; return ''; };
  /** 今天還有什麼沒做：{ spoil, paper, seen 結果還沒看 } */
  R.miTodo = (p, meta, now) => { const o = {}; if (!live(p, now)) return o; const m = p.mi, open = !m.z && !closed(now); if (on(meta, 'spoil') && m.s && !m.c && open) o.spoil = 1; if (on(meta, 'paper') && m.a == null && open) o.paper = 1; if (m.z && !m.v) o.show = 1; return o; };
  /** 看過今天的揭曉了 */
  O.mindLook = ctx => { const p = needP(ctx); if (p.mi && p.mi.z) p.mi.v = 1; return {}; };
  R.miHour = hourOf;
});
