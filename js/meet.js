/* 《逐鹿》奇遇：每天 07、12、18 點，主城附近各冒出兩件事，下一個時段就換掉。
 * 挑一位武將去處理，看他的能力決定機率，轉司南定吉凶。每位武將一天只能派一次。
 * 成功會得到線索，5 條線索湊成一張藏寶圖。
 * 進度在 p.meet＝{ d 哪一天, n: { 事件: 結果 0～3 }, g: { 今天派過的武將: 1 }, clue 線索, tot 總共處理幾件 }。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, HOUR = 3600e3, fail = m => { throw new R.Err(m); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  R.MT_ST = ['武力', '智力', '統率', '速度', '政治']; R.MT_CLUE = 5;
  /** n 名稱、t 一句話、o 三種做法：[怎麼做, 看哪個能力, 難度 1～3, 成功拿到什麼] */
  R.MEETS = {
    refugee: { n: '流民', t: '上百個流民攔住你的馬，求一口飯吃。', o: [['收留他們', 4, 1, 'wood'], ['挑壯丁從軍', 2, 2, 'exp'], ['問出誰在追他們', 1, 3, 'plot']] },
    tomb: { n: '古墓', t: '大雨沖開一座古墓，裡面有光。', o: [['封好上報', 4, 1, 'coin'], ['破解機關', 1, 2, 'bp'], ['直接闖進去', 0, 3, 'gear']] },
    caravan: { n: '商隊', t: '西域商隊被山賊團團圍住。', o: [['跟山賊談條件', 4, 1, 'coin'], ['繞到後面偷襲', 3, 2, 'xt'], ['正面殺進去', 0, 3, 'tokens']] },
    bridge: { n: '斷橋', t: '橋斷了，糧車全卡在對岸。', o: [['找船家幫忙', 4, 1, 'grain'], ['連夜搭浮橋', 1, 2, 'grain'], ['繞山路搶時間', 3, 3, 'tokens']] },
    horse: { n: '烈馬', t: '一匹白馬踢翻了三個馴馬人。', o: [['用草料引牠', 1, 1, 'coin'], ['追到牠跑不動', 3, 2, 'exp'], ['翻身騎上去', 0, 3, 'mount']] },
    chess: { n: '殘局', t: '白髮老人擺好棋盤，等一個對手。', o: [['陪他聊聊天', 4, 1, 'tp'], ['請教兵法', 2, 2, 'book'], ['把這局下完', 1, 3, 'tp']] },
    well: { n: '毒井', t: '村裡沒有炊煙，井水是黑的。', o: [['開倉送水', 4, 1, 'stone'], ['封村防疫', 2, 2, 'coin'], ['找出下毒的人', 1, 3, 'plot']] },
    arena: { n: '擂台', t: '鐵塔一樣的大漢站在台上，沒人敢上去。', o: [['看出他的破綻', 1, 1, 'tp'], ['勸他入伍', 2, 2, 'exp'], ['上台打一場', 0, 3, 'coin']] },
    pigeon: { n: '飛鴿', t: '信鴿掉在你腳邊，腿上綁著一封信。', o: [['原樣放走', 4, 1, 'coin'], ['追上收信的人', 3, 2, 'xt'], ['破解密文', 1, 3, 'plot']] },
    ore: { n: '山中異光', t: '樵夫說，後山的石頭晚上會發光。', o: [['向村民買下', 4, 1, 'iron'], ['找出礦脈', 1, 2, 'xt'], ['連夜挖到底', 0, 3, 'xt']] },
    fire: { n: '夜火', t: '遠處山上有火光，卻沒有人聲。', o: [['派人探路', 1, 1, 'wood'], ['埋伏等他們下山', 2, 2, 'coin'], ['直接衝上去', 3, 3, 'bp']] },
    zither: { n: '琴聲', t: '江邊有人彈琴，琴聲裡有殺氣。', o: [['坐下來聽', 4, 1, 'tp'], ['聽出弦外之音', 1, 2, 'book'], ['拔刀斷弦', 0, 3, 'tokens']] },
    deserter: { n: '逃兵', t: '三個敵軍逃兵跪在營門口。', o: [['給盤纏放他們走', 4, 1, 'grain'], ['收編到隊裡', 2, 2, 'exp'], ['問出敵營佈防', 1, 3, 'bp']] },
    boat: { n: '沉船', t: '水退了，河底露出一艘大船。', o: [['請漁夫打撈', 4, 1, 'iron'], ['算準漲潮時間', 1, 2, 'coin'], ['潛下去搬', 0, 3, 'gear']] },
    smith: { n: '鐵匠', t: '老鐵匠說，他這輩子只差最後一把劍。', o: [['陪他喝一杯', 4, 1, 'coin'], ['幫他拉風箱', 0, 2, 'xt'], ['指出劍身的瑕疵', 1, 3, 'bp']] },
    wolf: { n: '狼群', t: '雪夜裡，十幾雙綠眼睛圍住營火。', o: [['點火把驅趕', 1, 1, 'wood'], ['設陷阱', 2, 2, 'exp'], ['衝進去打跑', 0, 3, 'mount']] },
    wedding: { n: '搶親', t: '花轎停在路中間，新娘說她不想嫁。', o: [['勸兩家談談', 4, 1, 'coin'], ['帶她連夜離開', 3, 2, 'tp'], ['跟新郎比武', 0, 3, 'tokens']] },
    ghost: { n: '鬼屋', t: '廢宅半夜有人讀書，鄰居說沒人住。', o: [['燒香送走', 4, 1, 'tp'], ['點燈查看', 1, 2, 'book'], ['在裡面睡一晚', 0, 3, 'xt']] },
    dam: { n: '洪水', t: '上游的堤防裂了，下面有三個村子。', o: [['通知村民撤離', 3, 1, 'grain'], ['帶兵堵住', 2, 2, 'stone'], ['挖山改道', 1, 3, 'bp']] },
    cook: { n: '神廚', t: '伙夫說，他一碗麵就能讓全軍士氣回滿。', o: [['讓他試試', 4, 1, 'grain'], ['偷學做法', 1, 2, 'tp'], ['跟他比食量', 0, 3, 'coin']] },
    market: { n: '黑市', t: '巷子底有人問你，要不要買真的青龍刀。', o: [['舉報他', 4, 1, 'coin'], ['殺價', 1, 2, 'xt'], ['搶了就跑', 3, 3, 'gear']] },
    kid: { n: '神童', t: '七歲小孩出了一題，十個謀士答不出來。', o: [['送他一本書', 4, 1, 'book'], ['跟他比背書', 2, 2, 'tp'], ['答出來', 1, 3, 'tokens']] },
    drunk: { n: '醉漢', t: '路邊醉漢說認得你，還說你會死在五丈原。', o: [['扶他回家', 4, 1, 'coin'], ['問他怎麼知道', 1, 2, 'plot'], ['跟他喝到天亮', 0, 3, 'tp']] }
  };
  /** 這幾件的圖還沒到，先不出現 */
  R.MEET_HOLD = ['wolf', 'wedding', 'ghost', 'dam', 'cook', 'market', 'kid', 'drunk'];
  R.MEET_IDS = Object.keys(R.MEETS).filter(k => !R.MEET_HOLD.includes(k));
  /** 藏寶圖的三道關卡 */
  R.MT_BIG = [['推開石門', 0, 2], ['看破機關', 1, 2], ['穩住人心', 4, 2]];
  const HRS = [7, 12, 18, 24], RES_K = { grain: '糧', wood: '木', iron: '鐵', stone: '石' };
  const slotOf = now => { const h = new Date(now + 8 * HOUR).getUTCHours(); return h < 7 ? -1 : h < 12 ? 0 : h < 18 ? 1 : 2; };
  const at = (now, h) => { const d = now + 8 * HOUR; return d - d % (24 * HOUR) + h * HOUR - 8 * HOUR; };
  const book = (p, day) => { const m = p.meet = p.meet || { clue: 0, tot: 0 }; if (m.d !== day) { m.d = day; m.n = {}; m.g = {}; } return m; };
  /** 今天派過的武將、處理過的事（不會改到玩家資料） */
  R.meetLog = (p, now) => { const m = p.meet || {}; return m.d === R.day(now) ? { n: m.n, g: m.g, clue: m.clue || 0, tot: m.tot || 0 } : { n: {}, g: {}, clue: m.clue || 0, tot: m.tot || 0 }; };
  /** 下一批什麼時候出現 */
  R.meetNext = now => { const s = slotOf(now); return s === 2 ? at(now, 24 + HRS[0]) : at(now, HRS[s + 1]); };
  /** 現在地圖上有哪些奇遇（同一個人、同一個時段，手機和伺服器算出來一樣） */
  R.meets = (p, now) => {
    const s = slotOf(now); if (s < 0 || !p.home) return []; const day = R.day(now), deck = R.MEET_IDS.slice(), r1 = R.rng(R.seedOf(p.uid + day)); for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r1() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const rnd = R.rng(R.seedOf(p.uid + day + s)), L = R.meetLog(p, now), used = new Set(), out = [];
    for (let j = 0; j < 2; j++) {
      let spot = null; for (let t = 0; t < 90 && !spot; t++) { const c = p.home[0] + Math.floor(rnd() * 13) - 6, r = p.home[1] + Math.floor(rnd() * 13) - 6, d = c < 0 || r < 0 || c >= R.COLS || r >= R.ROWS ? 0 : R.hd(p.home, [c, r]); if (d < 2 || d > 6 || used.has(R.key(c, r))) continue; const T = R.tile(c, r); if (!T.no && !T.city) spot = [c, r]; }
      if (!spot) continue; used.add(R.key(...spot)); const id = s + '' + j; out.push({ id, k: deck[s * 2 + j], at: spot, end: at(now, HRS[s + 1]), done: L.n[id] });
    }
    return out;
  };
  /** 這位武將的這項能力（本身底子＋等級＋突破） */
  R.meetSt = (p, g, i) => { const G = p.gens[g]; return i === 4 ? R.polOf(p, g) : R.GEN[g].st[i] + Math.floor(R.genLv(G.exp) / 5) + (G.up || 0) * 2; };
  const top = p => Math.max(1, ...Object.values(p.gens).map(g => R.genLv(g.exp)));
  /** 成功率：能力比難度高越多越穩。難度會跟著你最強的武將一起變高 */
  R.meetRate = (p, g, st, tier) => clamp(.58 + (R.meetSt(p, g, st) - [0, 64, 82, 100][tier] - Math.floor(top(p) / 5)) / 62, .08, .95);
  /** 司南指到哪裡：0 大凶、1 不成、2 成、3 大吉 */
  R.meetRes = (u, rate) => u < rate * .16 ? 3 : u < rate ? 2 : u > .97 ? 0 : 1;
  /** 獎勵（m 大吉是 2 倍）。rnd 沒給的時候只是預告 */
  R.meetRw = (p, k, tier, m, rnd) => {
    const L = p.bld.palace, r = {}, x = a => a[tier] * m;
    if (RES_K[k]) r.res = { [RES_K[k]]: Math.round((500 + 280 * L) * [0, .8, 1.3, 2][tier] / 50) * 50 * m };
    else if (k === 'coin') r.coin = Math.round((60 + 14 * L) * [0, 1, 1.7, 2.8][tier] / 5) * 5 * m;
    else if (k === 'tp') r.tp = x([0, 8, 14, 24]); else if (k === 'xt') r.xt = x([0, 3, 5, 9]); else if (k === 'bp') r.bp = x([0, 1, 2, 3]); else if (k === 'tokens') r.tokens = x([0, 1, 2, 3]);
    else if (k === 'book') r.bag = tier > 2 ? { bookL: m } : { bookS: tier * m };
    else if (k === 'exp') r.exp = 500 * tier * m;
    else if (k === 'plot') { r.plot = 1; if (m > 1) r.tokens = 1; }
    else { const q = rnd && rnd() < .22 * m ? 4 : 3, l = R.GEAR_IDS.filter(i => R.GEAR[i].q === q && !R.GEAR[i].own && (k !== 'mount' || R.GEAR[i].s === 'm')); if (rnd) r.gear = [l[Math.floor(rnd() * l.length)]]; else r.pick = k; if (m > 1) r.xt = 6; }
    return r;
  };
  /** 處理一件奇遇：{ i 哪一件, o 第幾種做法, g 派誰 } */
  O.meet = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const e = R.meets(p, ctx.now).find(x => x.id === a.i); if (!e) fail('這件事已經過去了'); if (e.done != null) fail('這件事已經處理過了');
    const op = R.MEETS[e.k].o[a.o]; if (!op) fail('沒有這個做法'); if (!p.gens[a.g]) fail('你還沒有這位武將'); const m = book(p, R.day(ctx.now)); if (m.g[a.g]) fail(`${R.GEN[a.g].n}今天已經派過了`);
    const rate = R.meetRate(p, a.g, op[1], op[2]), u = ctx.rnd(), res = R.meetRes(u, rate), win = res > 1, r = win ? R.meetRw(p, op[3], op[2], res === 3 ? 2 : 1, ctx.rnd) : {}, exp = (win ? 160 : 60) + (r.exp || 0);
    if (!res) R.tally(p, 'bad'); m.n[e.id] = res; m.g[a.g] = 1; m.tot = (m.tot || 0) + 1; if (win) m.clue = Math.min(9, (m.clue || 0) + (res === 3 ? 2 : 1) + (R.isTr(ctx.now, 'omen') ? 1 : 0));
    if (win) R.giveReward(p, r); p.gens[a.g].exp = (p.gens[a.g].exp || 0) + exp; R.dqAdd(p, ctx.now, 'meet');
    return { i: e.id, k: e.k, o: a.o, g: a.g, rate, u, res, r, exp, clue: m.clue || 0 };
  };
  /** 藏寶圖：派三位武將各過一關，過幾關拿幾份 */
  O.meetBig = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const m = book(p, R.day(ctx.now)), g = (a.g || []).slice(0, 3); if ((m.clue || 0) < R.MT_CLUE) fail('線索還不夠'); if (g.length < 3 || g.some(x => !p.gens[x]) || new Set(g).size < 3) fail('要派三位不同的武將');
    const st = R.MT_BIG.map((s, i) => { const rate = R.meetRate(p, g[i], s[1], s[2]), u = ctx.rnd(); return { rate, u, res: R.meetRes(u, rate) }; }), n = st.filter(x => x.res > 1).length;
    const r = [{ tokens: 1, coin: 100 }, { tokens: 3, coin: 250, xt: 5 }, { tokens: 5, coin: 500, xt: 10, bp: 3 }, { tokens: 8, coin: 1000, xt: 15, bp: 5 }][n]; const out = Object.assign({}, r); if (n === 3) out.gear = R.meetRw(p, 'gear', 3, 3, ctx.rnd).gear;
    m.clue -= R.MT_CLUE; m.big = (m.big || 0) + 1; R.giveReward(p, out); g.forEach(x => { p.gens[x].exp = (p.gens[x].exp || 0) + 300; }); return { st, n, g, r: out, clue: m.clue };
  };
});
