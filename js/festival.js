/* 《逐鹿》節慶：年獸來襲、搶紅包、新春造型。
 * 活動期間：平常玩什麼都會得到「福氣」和「爆竹」；晚上的全服討伐換成年獸，出戰前丟爆竹傷害會變高；
 * 福氣集到一定的量就能領獎，獎勵裡的「年獸角」用來換武將的新春造型（只換外觀，不影響數值）。
 * 玩家資料：p.ev＝{ id 哪一檔, fu 福氣, fc 爆竹, got 領到第幾格, d 今天, f 今天平常玩得到的福氣, b 今天得到的爆竹 }
 *   p.horn 年獸角、p.hb 還沒發的紅包、p.skn 有的造型 { 武將: 1 }、p.gens[武將].sk＝'n' 正穿著。後面這幾樣跨活動都保留。
 * 紅包放在國家頻道的訊息裡：{ …, hb: { id, v 總共, left 剩多少錢, n 幾包, by: [[帳號, 名字, 多少錢]…] } } */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, HOUR = 3600e3, fail = m => { throw new R.Err(m); }, needP = ctx => ctx.p || fail('還沒建立角色');

  /* ================= 什麼時候 =================
   * 內建的檔期（台灣日期，頭尾都算）。後台可以加開一檔（meta.ev＝{ id, n, from, to }）或全部關掉（meta.ev＝{ off: 1 }） */
  R.EVENTS = [{ id: 'try', n: '搶先試玩', from: '2026-12-23', to: '2026-12-27' }, { id: 'ny27', n: '跨年', from: '2026-12-31', to: '2027-01-04' }, { id: 'cny27', n: '新春', from: '2027-02-04', to: '2027-02-12' }];
  /** 內建檔期要不要自動開。現在是 0：年獸、煙火、跨年倒數、造型都先收起來，要開的時候在後台「活動」選日期加開 */
  R.EV_AUTO = 0;
  let over = null;
  /** 伺服器和手機都用這個告訴規則「後台有沒有改檔期」 */
  R.evSet = meta => { over = (meta || {}).ev || null; };
  R.evList = () => over && over.off ? [] : (over && over.from ? [over] : []).concat(R.EV_AUTO ? R.EVENTS : []);
  R.evAt = day => R.evList().find(e => day >= e.from && day <= e.to) || null;
  R.evOn = now => R.evAt(R.day(now));
  const ms = day => Date.parse(day + 'T00:00:00+08:00');
  R.evTime = e => ({ from: ms(e.from), to: ms(e.to) + 24 * HOUR });
  /** 下一檔（還沒開始的） */
  R.evNext = now => R.evList().filter(e => ms(e.from) > now).sort((a, b) => ms(a.from) - ms(b.from))[0] || null;

  /* ================= 福氣和爆竹 =================
   * 平常玩什麼會得到多少：[福氣, 爆竹]。每天平常玩的有上限，討伐年獸另外算 */
  R.EV = { capFu: 160, capFc: 15, fcMax: 5, fcDmg: 0.08, horn: 6, start: 5 };
  R.EV_GAIN = { win: [5, 1], trial: [3, 1], arena: [4, 1], day: [12, 2], meet: [5, 1], plot: [5, 1], build: [3, 0], donate: [4, 0], gear: [2, 0], pull: [1, 0], boss: [25, 1] };
  R.EV_WAY = [['win', '出征打贏'], ['trial', '挑戰試煉'], ['arena', '演武場挑戰'], ['day', '每日戰局'], ['meet', '處理奇遇'], ['plot', '使用錦囊'], ['donate', '捐獻大主堡']];
  /** 福氣進度的獎勵 */
  R.EV_MILE = [[40, { fc: 3, coin: 500 }], [100, { tokens: 2 }], [180, { hb: 1, tp: 20 }], [280, { frame: 'newyear' }], [400, { horn: 2 }], [540, { tokens: 3, xt: 5 }], [700, { horn: 2, coin: 1500 }], [880, { hb: 1, bp: 2 }], [1080, { horn: 2, tokens: 5 }], [1300, { xt: 15, coin: 2500 }], [1550, { horn: 3, tokens: 5 }], [1850, { horn: 3, bp: 4 }], [2200, { tokens: 10, hb: 2 }]];
  /** 這一檔的進度本；沒有活動就回傳 null */
  R.evBook = (p, now) => {
    const e = R.evOn(now); if (!e) return null; if (!p.ev || p.ev.id !== e.id) p.ev = { id: e.id, fu: 0, fc: R.EV.start, got: 0, d: '', f: 0, b: 0 };
    const d = R.day(now); if (p.ev.d !== d) { p.ev.d = d; p.ev.f = p.ev.b = 0; } return p.ev;
  };
  /** 只看不改（畫面用） */
  R.evView = (p, now) => { const e = R.evOn(now); if (!e) return null; const x = p.ev && p.ev.id === e.id ? p.ev : { id: e.id, fu: 0, fc: R.EV.start, got: 0, d: '', f: 0, b: 0 }, t = x.d === R.day(now); return { e, fu: x.fu, fc: x.fc, got: x.got, f: t ? x.f : 0, b: t ? x.b : 0, due: Math.max(0, R.EV_MILE.filter(m => x.fu >= m[0]).length - x.got) }; };
  const dq0 = R.dqAdd;
  R.dqAdd = (p, now, key, n) => {
    dq0(p, now, key, n); const g = R.EV_GAIN[key]; if (!g || p.ai) return; const x = R.evBook(p, now); if (!x) return; const k = Math.min(10, n || 1);
    if (key === 'boss') x.fu += g[0]; else { const a = Math.min(g[0] * k, Math.max(0, R.EV.capFu - x.f)); x.fu += a; x.f += a; }
    const b = Math.min(g[1] * (key === 'pull' ? 0 : k), Math.max(0, R.EV.capFc - x.b)); x.fc += b; x.b += b;
  };
  /** 領福氣獎勵：一次把到了的全部領完 */
  O.evClaim = ctx => {
    const p = needP(ctx), x = R.evBook(p, ctx.now); if (!x) fail('活動已經結束了'); const got = [];
    while (x.got < R.EV_MILE.length && x.fu >= R.EV_MILE[x.got][0]) { const r = R.EV_MILE[x.got++][1]; R.giveReward(p, r); got.push(r); }
    if (!got.length) fail('還沒有可以領的福氣獎勵'); return { got, n: x.got };
  };

  /** 活動期間抽到五星武將：每一位送一包紅包，請同國的人沾沾喜氣 */
  const pull0 = O.recruit;
  O.recruit = (ctx, a) => { const r = pull0(ctx, a), p = ctx.p, n = p.ai ? 0 : r.res.filter(x => R.GEN[x.id].s === 5).length; if (n && R.evBook(p, ctx.now)) { p.hb = (p.hb || 0) + n; r.hb = n; } return r; };

  /* ================= 年獸（全服討伐） ================= */
  /** 出戰前要丟幾個爆竹 */
  R.evFc = (p, k, n, now) => { if (k !== 'nian') return 0; const x = R.evBook(p, now); return x ? Math.max(0, Math.min(R.EV.fcMax, x.fc, n | 0)) : 0; };
  /** 打完：扣爆竹，照傷害再給一份福氣 */
  R.evBoss = (p, k, fc, q, now) => { if (k !== 'nian') return 0; const x = R.evBook(p, now); if (!x) return 0; x.fc -= fc; const a = Math.min(50, Math.round(50 * q)); x.fu += a; return a + R.EV_GAIN.boss[0]; };

  /* ================= 新春造型 ================= */
  R.SKINS = ['guanyu', 'zhugeliang', 'zhaoyun', 'caocao', 'zhouyu', 'sunshangxiang', 'lubu', 'diaochan'];
  R.SKIN_N = { guanyu: '武財神', zhugeliang: '天燈祈願', zhaoyun: '爆竹銀龍', caocao: '煮酒迎春', zhouyu: '梅下新曲', sunshangxiang: '煙花神射', lubu: '醒獅無雙', diaochan: '紅燈照雪' };
  /** 換造型、穿上、脫下 */
  O.skin = (ctx, a) => {
    const p = needP(ctx), g = a.g, G = p.gens[g]; if (!R.SKINS.includes(g)) fail('沒有這個造型'); if (!G) fail(`你還沒有${R.GEN[g].n}`); p.skn = p.skn || {}; let first = false;
    if (a.k === 'buy') { if (p.skn[g]) fail('這個造型已經有了'); if ((p.horn || 0) < R.EV.horn) fail(`年獸角不夠，要 ${R.EV.horn} 根`); p.horn -= R.EV.horn; p.skn[g] = ctx.now; G.sk = 'n'; first = true; }
    else { if (!p.skn[g]) fail('還沒有這個造型'); if (a.on) G.sk = 'n'; else delete G.sk; }
    return { g, on: !!G.sk, first, horn: p.horn || 0 };
  };

  /* ================= 搶紅包 ================= */
  R.HB = { v: 1500, n: 6, ttl: 24 * HOUR, sys: [12, 18, 21], sysV: 300 };
  /** 剩下的錢分一份出來：最後一包全拿，其他在平均的 0.1～2 倍之間 */
  const cut = (h, rnd) => { const k = h.n - h.by.length; return k <= 1 ? h.left : Math.max(1, Math.min(h.left - (k - 1), Math.round(h.left / k * (0.1 + 1.9 * rnd())))); };
  R.hbLeft = h => h.n - h.by.length;
  R.hbCan = (m, uid, now) => !!(m && m.hb && R.hbLeft(m.hb) > 0 && !m.hb.by.some(x => x[0] === uid) && now - m.t < R.HB.ttl);
  R.hbMsg = (o, id, v, n) => Object.assign(o, { hb: { id, v, left: v, n, by: [] } });
  /** 手氣最好的那一位（全部搶完才算） */
  R.hbBest = h => R.hbLeft(h) > 0 || h.by.length < 2 ? null : h.by.reduce((a, b) => b[2] > a[2] ? b : a);
  O.hbSend = (ctx, a) => {
    const p = needP(ctx); if (!(p.hb > 0)) fail('手上沒有紅包'); if (p.lastHb && ctx.now - p.lastHb < 10e3) fail('剛發過一包，等十秒'); p.hb--; p.lastHb = ctx.now; const x = R.evBook(p, ctx.now); if (x) x.fu += 10;
    const c = ctx.chat, m = R.hbMsg(Object.assign(R.cardOf(p, ctx.meta), { t: ctx.now, x: String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 20) || '恭喜發財' }), 'h' + ctx.now.toString(36) + Math.floor(ctx.rnd() * 1296).toString(36), R.HB.v, R.HB.n); c.m = (c.m || []).concat([m]).slice(-R.SAY.keep);
    return { id: m.hb.id, left: p.hb };
  };
  O.hbGrab = (ctx, a) => {
    const p = needP(ctx), m = ((ctx.chat || {}).m || []).find(x => x.hb && x.hb.id === a.id); if (!m) fail('這包紅包已經不在了'); const h = m.hb;
    if (h.by.some(x => x[0] === p.uid)) fail('你已經搶過這包了'); if (R.hbLeft(h) <= 0) fail('手慢了，已經被搶光'); if (ctx.now - m.t > R.HB.ttl) fail('這包紅包過期了');
    const v = cut(h, ctx.rnd); h.left -= v; h.by.push([p.uid, p.alias, v]); p.coin = (p.coin || 0) + v; const b = R.hbBest(h); return { v, left: R.hbLeft(h), n: h.n, by: h.by, best: !!b && b[0] === p.uid, from: m.a };
  };
  /** 諸侯幫忙搶（示範模式用）、系統整點紅包 */
  R.hbAi = (chat, uid, alias, rnd) => { const m = (chat.m || []).find(x => x.hb && R.hbLeft(x.hb) > 0 && !x.hb.by.some(y => y[0] === uid)); if (!m) return false; const v = cut(m.hb, rnd); m.hb.left -= v; m.hb.by.push([uid, alias, v]); return true; };
  /** 整點紅包：活動期間每天中午、傍晚、晚上各一包。回傳這個時刻要發的代號（沒有就空字串） */
  R.hbHour = now => { if (!R.evOn(now)) return ''; const h = new Date(now + 8 * HOUR).getUTCHours(); return R.HB.sys.includes(h) ? 'sys' + R.day(now) + '-' + h : ''; };
  R.hbSys = (chat, id, now, n) => { if ((chat.m || []).some(m => m.hb && m.hb.id === id)) return false; const k = Math.max(5, n); chat.m = (chat.m || []).concat([R.hbMsg({ u: 'sys', a: '年獸來襲', t: now, x: '整點紅包，手快有手慢無' }, id, k * R.HB.sysV, k)]).slice(-60); return true; };

  /* ================= 賀年：零點倒數、當天送一份賀禮 =================
   * 2027 年的農曆初一是 2 月 6 日（丁未羊年）。活動關掉也照樣賀年 */
  R.GREET = [{ d: '2027-01-01', c: '跨年', t: '新年快樂', y: '2027', r: { coin: 2027, tokens: 2, hb: 1 } }, { d: '2027-02-06', c: '除夕', t: '恭賀新禧', y: '丁未羊年', r: { coin: 8888, tokens: 5, hb: 2 } }];
  R.greetAt = now => !R.EV_AUTO ? null : R.GREET.find(g => g.d === R.day(now)) || null;
  /** 下一個要倒數的零點 */
  R.greetNext = now => { if (!R.EV_AUTO) return null; const g = R.GREET.find(x => ms(x.d) > now); return g ? { g, t: ms(g.d) } : null; };
  O.evGreet = ctx => { const p = needP(ctx), g = R.greetAt(ctx.now); if (!g) fail('賀年的日子過了'); if (p.gr === g.d) fail('賀禮已經收下了'); p.gr = g.d; R.giveReward(p, g.r); return { got: g.r, d: g.d }; };

  /* ================= 新的獎勵種類 ================= */
  const give0 = R.giveReward;
  R.giveReward = (p, r) => { give0(p, r); if (r.horn) p.horn = (p.horn || 0) + r.horn; if (r.hb) p.hb = (p.hb || 0) + r.hb; if (r.fc && p.ev) p.ev.fc += r.fc; if (r.frame) { p.fr = p.fr || {}; if (!p.fr[r.frame]) p.fr[r.frame] = 1; } };
});
