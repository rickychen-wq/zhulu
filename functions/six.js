/* 《逐鹿》六星武將、兵器六星七星、星晶。
 *
 * 六星武將：五星武將突破滿 5 階之後再往上。g.up 5 → 6 就是六星（7～11＝六星的突破 1～5 階），所以存檔不用多加欄位。
 *   升上去等級歸零，屬性點退回、裝的戰法拆下來，重新練；每一級長得比較多，還多一個「天命」（tm_武將）。
 * 兵器：神器五星 +15 之後可以衝六星、七星，會失敗，失敗的次數累加機率（it.sf）。六星開「神技」（w6_），七星神技變強再多一招「天威」（w7_）。
 * 星晶：一到七等。試煉 1～40 掉低階（一～三等）、41～60 掉高階（四～七等），打贏一次最多掉一個，每天算 30 次。不能合成、買不到，只有試煉會掉。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, T = R.TAC, G = R.GEAR, fail = m => { throw new R.Err(m); }, NO = '零一二三四五六七';
  const needP = ctx => { if (!ctx.p) fail('還沒建立角色'); return ctx.p; };
  const busy = (p, g) => p.squads.some(s => s.st !== 'home' && s.g.includes(g)), bagOf = (p, id) => (p.bag || {})[id] || 0;

  /* ================= 材料 ================= */
  R.xjName = i => `${NO[i]}等星晶`;
  for (let i = 1; i <= 7; i++) R.ITEMS['xj' + i] = { n: R.xjName(i), d: i < 4 ? `低階星晶。試煉第 1～40 關打贏會掉。武將升星的材料，還沒開放，先收著` : `高階星晶。試煉第 41～60 關打贏會掉。${i === 4 ? '神器衝七星要用，' : ''}武將升星也會用到，武將的還沒開放，先收著`, i: 20 + i, mat: 1 };
  R.ITEMS.msoul = { n: '天命將魂', d: '武將升星的材料，可以代替任何一位武將的將魂。還沒開放，先收著', i: 28, mat: 1 };
  R.ITEMS.orb = { n: '戰魂水晶球', d: '神器衝七星要用，還要四等星晶。打贏別的玩家守著的地、劫掠別的玩家才有機會掉', i: 29, mat: 1 };
  /** 付材料：c＝{ coin, bp, xt, bag:{ id: 幾個 } }。不夠的一次講完 */
  R.matLack = (p, c) => [].concat((c.coin || 0) > (p.coin || 0) ? ['銅幣'] : [], (c.bp || 0) > (p.bp || 0) ? ['圖紙'] : [], (c.xt || 0) > (p.xt || 0) ? ['玄鐵'] : [], Object.keys(c.bag || {}).filter(k => c.bag[k] > bagOf(p, k)).map(k => R.ITEMS[k].n));
  const pay = (p, c) => { const l = R.matLack(p, c); if (l.length) fail(l.join('、') + '不足'); for (const k of ['coin', 'bp', 'xt']) if (c[k]) p[k] = (p[k] || 0) - c[k]; for (const k in c.bag || {}) { p.bag[k] -= c.bag[k]; if (!p.bag[k]) delete p.bag[k]; } };

  /* ================= 六星武將 ================= */
  /** 武將升六星要不要開：0＝先收起來（不能升、畫面不出現），已經是六星的人留著。兵器的六七星不受影響 */
  R.S6_ON = 0;
  R.S6 = 6; R.S6_TOP = 11; R.S6_SOUL = R.UP_COST[5];
  R.isSix = g => ((g && g.up) || 0) >= R.S6;
  /** 畫面上的星數：六星武將是 6 */
  R.starOf = (id, up) => (up || 0) >= R.S6 ? 6 : R.GEN[id].s;
  /** 換哪一張立繪：6 六星、1 覺醒、0 原本；檔名後面接什麼 */
  R.awOf = (id, up) => (up || 0) >= R.S6 ? 6 : (up || 0) >= R.awakeAt(id) ? 1 : 0; R.awSfx = (id, up) => ({ 6: '-6', 1: '-x', 0: '' })[R.awOf(id, up)];
  /** 這位武將最高能突破到第幾階 */
  R.upTop = id => R.S6_ON && R.GEN[id].s === 5 ? R.S6_TOP : R.UP_MAX;
  /** 升六星要的東西（將魂另外算） */
  R.S6_COST = { coin: 30000, bag: { xj3: 2, xj4: 3 } };
  /** 六星的突破：第 1～5 階 */
  R.S6_UP = [
    { coin: 8000, bag: { xj1: 3, xj4: 2 } }, { coin: 12000, bag: { xj2: 3, xj5: 2 } }, { coin: 16000, bag: { xj3: 3, xj5: 3 } },
    { coin: 22000, bag: { xj5: 2, xj6: 3 } }, { coin: 30000, bag: { xj6: 3, xj7: 2 } }
  ];
  /** 能不能升六星：回傳 { ok, why, own 自己的將魂, ms 要補幾個天命將魂 } */
  R.ascendSay = (p, id) => {
    const g = p.gens[id], own = g ? Math.max(0, R.soulsOf(g)) : 0, ms = Math.max(0, R.S6_SOUL - own), say = why => ({ ok: !why, why, own, ms });
    if (!g) return say('你還沒有這位武將'); if (R.GEN[id].s !== 5) return say('只有五星武將可以升六星'); if (R.isSix(g)) return say('已經是六星了'); if ((g.up || 0) < R.UP_MAX) return say(`要先突破滿 ${R.UP_MAX} 階`);
    if (ms > bagOf(p, 'msoul')) return say(`將魂不足，還差 ${ms - bagOf(p, 'msoul')} 個`); const l = R.matLack(p, R.S6_COST); return say(l.length ? l.join('、') + '不足' : '');
  };
  O.ascend = (ctx, a) => {
    const p = needP(ctx), g = p.gens[a.g]; if (g && busy(p, a.g)) fail(`${R.GEN[a.g].n}出征中，回城後才能升`);
    if (!R.S6_ON) fail('武將升六星還沒開放'); const s = R.ascendSay(p, a.g); if (!s.ok) fail(s.why);
    const lv = R.genLv(g.exp); pay(p, s.ms ? { coin: R.S6_COST.coin, bag: Object.assign({ msoul: s.ms }, R.S6_COST.bag) } : R.S6_COST); g.n = (g.n || 1) + s.ms;      // 天命將魂先變成他的將魂，再一起用掉
    g.up = R.S6; g.exp = 0; g.pt = [0, 0, 0, 0]; g.t = [null, null]; g.s6 = ctx.now; return { g: a.g, up: g.up, lv };
  };
  const awaken = O.awaken;
  O.awaken = (ctx, a) => {
    const p = needP(ctx), g = p.gens[a.g]; if (!R.isSix(g)) return awaken(ctx, a); if (!R.S6_ON) fail('六星突破還沒開放'); if (g.up >= R.S6_TOP) fail('六星已經突破到頂了');
    pay(p, R.S6_UP[g.up - R.S6]); g.up++; return { g: a.g, up: g.up };
  };

  /* 天命：六星才有，每位五星武將一個。剛升六星是 8 級，每突破一階多 1 級 */
  R.S6_TL = up => up + 2;
  const tm = (g, n, ic, fx) => { T['tm_' + g] = { n, ic, t: 'pas', q: 'S', fx, gear: 1, tm: g }; };
  tm('guanyu', '武聖臨凡', '聖', [{ k: 'mod', to: 'me', s: 'crit', v: .16, n: 8 }, { w: 'cast', k: 'dmg', to: 'el', m: .95 }]);
  tm('zhugeliang', '借天之局', '天', [{ k: 'mod', to: 'aa', s: 'int', v: .1, n: 8 }, { w: 'round', k: 'dmg', to: 'ea', m: .3, i: 1 }]);
  tm('liubei', '漢室正統', '漢', [{ k: 'shield', to: 'aa', m: .9 }, { w: 'low', k: 'heal', to: 'aa', m: 1.5 }]);
  tm('caocao', '魏武揮鞭', '武', [{ k: 'mod', to: 'aa', s: 'dmg', v: .1, n: 8 }, { w: 'cast', k: 'mod', to: 'ea', s: 'def', v: -.05, n: 8, stack: 3 }]);
  tm('simayi', '冢虎出柙', '柙', [{ k: 'mod', to: 'me', s: 'grd', v: -.16, n: 8 }, { w: 'foeact', k: 'dmg', to: 'src', m: .8, i: 1, p: .5 }]);
  tm('sunquan', '坐斷東南', '斷', [{ k: 'mod', to: 'aa', s: 'grd', v: -.09, n: 8 }, { w: 'round', k: 'heal', to: 'a1', m: .9 }]);
  tm('zhouyu', '談笑灰飛', '灰', [{ k: 'mod', to: 'me', s: 'dmg', v: .14, n: 8 }, { w: 'round', k: 'st', to: 'er', s: 'burn', v: .34, n: 2 }]);
  tm('lubu', '天下無雙', '雙', [{ k: 'mod', to: 'me', s: 'dmg', v: .14, n: 8 }, { k: 'st', to: 'me', s: 'double', n: 3 }]);
  tm('sunce', '霸王再世', '王', [{ k: 'st', to: 'me', s: 'first', n: 3 }, { w: 'cast', k: 'mod', to: 'me', s: 'dmg', v: .09, n: 8, stack: 4 }]);
  tm('machao', '神威天降', '神', [{ k: 'st', to: 'me', s: 'dodge', v: .16, n: 8 }, { w: 'atk', k: 'dmg', to: 'same', m: .55, p: .6 }]);
  tm('guojia', '遺計定遼', '遺', [{ k: 'st', to: 'e2', s: 'silence', n: 1, p: .6 }, { w: 'round', k: 'dmg', to: 'e1', m: .85, i: 1 }]);
  tm('sunshangxiang', '紅妝烈馬', '妝', [{ k: 'mod', to: 'me', s: 'crit', v: .16, n: 8 }, { w: 'atk', k: 'dmg', to: 'er', m: .5, el: 'arrow' }]);
  tm('zhenji', '凌波微步', '波', [{ k: 'mod', to: 'aa', s: 'grd', v: -.07, n: 8 }, { w: 'round', k: 'heal', to: 'a2', m: .75 }]);
  tm('pangtong', '鳳鳴九霄', '鳳', [{ k: 'mod', to: 'ea', s: 'spd', v: -14, n: 8 }, { w: 'cast', k: 'st', to: 'ea', s: 'burn', v: .22, n: 2 }]);
  tm('xiaoqiao', '傾國之舞', '舞', [{ k: 'mod', to: 'aa', s: 'dmg', v: .07, n: 8 }, { w: 'round', k: 'st', to: 'e1', s: 'confuse', n: 1, p: .2 }]);

  /* ================= 兵器六星、七星 ================= */
  R.STAR_TOP = 7;
  /** 衝星：一次要吃幾把同樣的神器、多少材料、基本機率、每失敗一次加多少 */
  R.GOD = { 5: { eat: 1, bp: 20, xt: 40, coin: 5000, p: .22, add: .1 }, 6: { eat: 1, bp: 40, xt: 100, coin: 15000, bag: { orb: 1, xj4: 2 }, p: .1, add: .07 } };
  R.godRate = it => { const c = R.GOD[it.s]; return c ? Math.min(1, c.p + (it.sf || 0) * c.add) : 0; };
  /** 這一件可以吃掉哪些：同樣的神器、沒上鎖、沒人穿、不是自己，星數低的先吃 */
  R.godFood = (p, id) => { const it = p.gear[id], worn = new Set(Object.values(p.gens).flatMap(g => g.eq || [])); return Object.keys(p.gear).filter(x => x !== id && p.gear[x].b === it.b && !p.gear[x].k && !worn.has(x) && (p.gear[x].s || 1) < 6).sort((x, y) => (p.gear[x].s || 1) - (p.gear[y].s || 1) || (p.gear[x].l || 0) - (p.gear[y].l || 0)); };
  /** 可不可以再拿一把一樣的神器：手上有五星 +15、還沒七星的才需要 */
  R.dupOk = (p, b) => { const l = Object.values(p.gear || {}).filter(x => x.b === b); return !l.length || l.some(x => (x.s || 1) >= 5 && (x.s || 1) < R.STAR_TOP && (x.l || 0) >= R.GEAR_LV); };
  R.godSay = (p, id) => {
    const it = (p.gear || {})[id]; if (!it) return '找不到這件兵器'; if (!G[it.b].own) return '只有神器可以衝六星'; if ((it.s || 1) >= R.STAR_TOP) return '已經七星了'; if ((it.s || 1) < 5) return '要先升到五星'; if ((it.l || 0) < R.GEAR_LV) return `要先強化到 +${R.GEAR_LV}`;
    const c = R.GOD[it.s]; if (R.godFood(p, id).length < c.eat) return `還要一把${G[it.b].n}來融`; const l = R.matLack(p, c); return l.length ? l.join('、') + '不足' : '';
  };
  O.gearGod = (ctx, a) => {
    const p = needP(ctx), why = R.godSay(p, a.id); if (why) fail(why); const it = p.gear[a.id], c = R.GOD[it.s], o = R.gearOwner(p, a.id), jg = Math.max(0, Math.min(60, Math.floor(+a.jg || 0))); if (o && busy(p, o)) fail(`${R.GEN[o].n}穿著這一件出征中，回城後才能動`); if (jg && (!R.steelK || !R.nx('trade') || R.whN(p, 'jg') < jg)) fail('精鋼不夠');
    R.godFood(p, a.id).slice(0, c.eat).forEach(x => { delete p.gear[x]; }); pay(p, c); if (jg) R.whAdd(p, 'jg', -jg); const rate = Math.min(1, R.godRate(it) + (jg ? R.steelK(p, jg) : 0)), ok = ctx.rnd() < rate;
    if (ok) { it.s++; delete it.sf; } else it.sf = (it.sf || 0) + 1; return { ok, s: it.s, rate: R.godRate(it), was: rate };
  };

  /* 神技：六星 8 級、七星 16 級，誰裝都有效。天威：七星才有，看兵器的類型，第 3 回合放 */
  R.W6_LV = s => (s >= 7 ? 16 : 8);
  const w6 = (g, n, ic, fx) => { T['w6_' + g] = { n, ic, t: 'pas', q: 'S', fx, gear: 1 }; };
  const me = (s, v, n) => ({ k: 'mod', to: 'me', s, v, n: n || 8 }), aa = (s, v, n) => ({ k: 'mod', to: 'aa', s, v, n: n || 8 });
  w6('guanyu', '斬顏誅醜', '斬', [{ w: 'cast', k: 'dmg', to: 'el', m: .8, crit: 1 }]);
  w6('zhugeliang', '七星續命', '續', [{ w: 'round', k: 'dmg', to: 'ea', m: .2, i: 1 }, { w: 'low', k: 'heal', to: 'me', m: 2 }]);
  w6('liubei', '仁者無敵', '仁', [aa('grd', -.07)]);
  w6('caocao', '天子劍', '天', [{ k: 'mod', to: 'ea', s: 'dmg', v: -.07, n: 8 }]);
  w6('simayi', '隱忍待發', '忍', [{ w: 'low', k: 'heal', to: 'me', m: 2.4 }, { w: 'low', k: 'mod', to: 'me', s: 'dmg', v: .25, n: 8 }]);
  w6('sunquan', '號令江東', '令', [aa('dmg', .07)]);
  w6('zhouyu', '曲有誤', '曲', [{ w: 'round', k: 'st', to: 'er', s: 'burn', v: .3, n: 2 }]);
  w6('lubu', '人中呂布', '轅', [me('dmg', .13), me('crit', .1)]);
  w6('sunce', '小霸王', '霸', [{ w: 'round', k: 'mod', to: 'me', s: 'atk', v: .05, n: 8, stack: 6 }]);
  w6('machao', '獅盔錦甲', '獅', [{ k: 'st', to: 'me', s: 'dodge', v: .16, n: 8 }]);
  w6('guojia', '鬼才', '鬼', [{ w: 'round', k: 'st', to: 'e1', s: 'silence', n: 1, p: .22 }]);
  w6('sunshangxiang', '梟姬', '梟', [{ w: 'atk', k: 'dmg', to: 'er', m: .45, el: 'arrow', p: .6 }]);
  w6('zhangliao', '小兒止啼', '啼', [{ k: 'st', to: 'ea', s: 'fear', n: 2, p: .6 }]);
  w6('zhaoyun', '一身是膽', '膽', [{ k: 'st', to: 'me', s: 'dodge', v: .1, n: 8 }, me('dmg', .1)]);
  w6('ganning', '鈴響城破', '響', [{ k: 'st', to: 'me', s: 'first', n: 3 }, me('dmg', .1)]);
  w6('diaochan', '傾城', '傾', [{ k: 'st', to: 'e2', s: 'confuse', n: 1, p: .5 }]);
  w6('xiahoudun', '剛烈不屈', '烈', [{ w: 'hit', k: 'dmg', to: 'src', m: .7, p: .4 }]);
  w6('zhangfei', '萬人敵', '敵', [{ w: 'cast', k: 'st', to: 'ea', s: 'fear', n: 1, p: .5 }, me('dmg', .07)]);
  w6('taishici', '神亭酣戰', '亭', [{ w: 'cast', k: 'dmg', to: 'er', m: .7, el: 'arrow' }]);
  w6('huangzhong', '寶刀未老', '寶', [me('atk', .12)]);
  w6('dianwei', '死戰不退', '死', [{ w: 'low', k: 'shield', to: 'me', m: 4 }, { w: 'low', k: 'mod', to: 'me', s: 'dmg', v: .2, n: 8 }]);
  w6('xuchu', '虎癡', '癡', [me('grd', -.13)]);
  w6('weiyan', '反骨', '骨', [me('dmg', .22, 4)]);
  w6('jiangwei', '膽大如斗', '斗', [me('atk', .08), me('int', .08)]);
  w6('luxun', '野火燎原', '燎', [{ w: 'round', k: 'st', to: 'er', s: 'burn', v: .3, n: 2, p: .7 }]);
  w6('lumeng', '士別三日', '士', [{ w: 'round', k: 'mod', to: 'me', s: 'atk', v: .035, n: 8, stack: 8 }, { w: 'round', k: 'mod', to: 'me', s: 'int', v: .035, n: 8, stack: 8 }]);
  w6('dongzhuo', '暴君', '暴', [{ k: 'st', to: 'me', s: 'leech', v: .18, n: 8 }]);
  w6('caoren', '金湯', '湯', [{ k: 'shield', to: 'aa', m: .6 }, me('grd', -.06)]);
  w6('zhanghe', '隨機應變', '應', [{ w: 'atk', k: 'st', to: 'same', s: 'disarm', n: 1, p: .2 }]);
  w6('huangyueying', '萬弩齊發', '弩', [{ w: 'round', k: 'dmg', to: 'e2', m: .3, i: 1 }]);
  w6('yuanshao', '一呼百應', '呼', [{ k: 'morale', to: 'a', v: 12 }, aa('dmg', .04)]);
  w6('huatuo', '妙手回春', '春', [{ w: 'round', k: 'heal', to: 'a2', m: .45 }]);
  w6('zhangjiao', '太平要術', '黃', [{ w: 'round', k: 'dmg', to: 'er', m: .5, i: 1, el: 'thunder' }]);
  w6('xiahouyuan', '虎步關右', '步', [me('spd', 25), { w: 'atk', k: 'dmg', to: 'same', m: .35, el: 'arrow', p: .5 }]);
  w6('zhenji', '翩若驚鴻', '鴻', [{ w: 'round', k: 'heal', to: 'a1', m: .7 }, { w: 'round', k: 'cleanse', to: 'a1', v: 1, p: .5 }]);
  w6('pangtong', '鐵索橫江', '索', [{ k: 'mod', to: 'ea', s: 'spd', v: -12, n: 8 }, { w: 'cast', k: 'st', to: 'e1', s: 'stun', n: 1, p: .2 }]);
  w6('xushu', '一劍封喉', '喉', [{ w: 'cast', k: 'dmg', to: 'e1', m: .5 }, { w: 'cast', k: 'mod', to: 'same', s: 'def', v: -.06, n: 3 }]);
  w6('lusu', '單刀赴會', '會', [{ k: 'mod', to: 'al', s: 'grd', v: -.13, n: 8 }]);
  w6('xiaoqiao', '春深銅雀', '雀', [{ w: 'round', k: 'st', to: 'e1', s: 'confuse', n: 1, p: .13 }]);
  const r3 = { r: [3, 3] }, w7 = (k, n, ic, fx) => { T['w7_' + k] = { n, ic, t: 'pas', q: 'S', fx, gear: 1 }; };
  w7('blade', '破軍', '破', [{ w: 'round', k: 'dmg', to: 'ea', m: 1.15, if: r3 }, { w: 'round', k: 'morale', to: 'e', v: -8, if: r3 }]);
  w7('bow', '落日', '日', [{ w: 'round', k: 'dmg', to: 'el', m: 2.1, el: 'arrow', crit: 1, if: r3 }]);
  w7('mage', '天罰', '罰', [{ w: 'round', k: 'dmg', to: 'ea', m: 1.05, i: 1, el: 'thunder', if: r3 }, { w: 'round', k: 'st', to: 'ea', s: 'silence', n: 1, p: .4, if: r3 }]);
  w7('guard', '不滅', '滅', [{ w: 'round', k: 'shield', to: 'aa', m: 1.3, if: r3 }, { w: 'round', k: 'st', to: 'aa', s: 'insight', n: 2, if: r3 }]);
  R.godKind = b => { const B = G[b]; return B.s === 'a' ? 'guard' : ['bow', 'nu'].includes(B.art[0]) && B.st[0] > B.st[1] ? 'bow' : B.st[1] > B.st[0] ? 'mage' : 'blade'; };
  /** 這一件（星數 s）帶的神技、天威：[[戰法, 等級]…] */
  R.godTac = (b, s) => !G[b].own || (s || 1) < 6 ? [] : [['w6_' + G[b].own, R.W6_LV(s)]].concat(s >= 7 ? [['w7_' + R.godKind(b), 10]] : []);

  /* ================= 試煉掉星晶 ================= */
  R.TF_DAY = 30;            // 每天前 30 次打贏才算
  R.TF_PITY = 22;           // 連續這麼多次沒掉，下一次一定掉
  const HOT = { 10: 1, 20: 1, 30: 1, 40: 1, 45: 1, 50: 1, 55: 1, 60: 1 };
  /** 第 n 關掉什麼：{ i 幾等、p 機率、hot 比較容易掉 } */
  R.trialXj = n => { const i = n <= 15 ? 1 : n <= 30 ? 2 : n <= 40 ? 3 : n <= 47 ? 4 : n <= 53 ? 5 : n <= 58 ? 6 : 7, p = [0, .07, .06, .045, .04, .035, .03, .025][i]; return { i: 'xj' + i, p: HOT[n] ? Math.round(p * 2.2 * 1000) / 1000 : p, hot: !!HOT[n], hi: n > 40 }; };
  R.TF_SOUL = .008;         // 41 關以後，每次打贏另外有這個機會掉天命將魂
  const tfOf = (p, now) => { const d = R.day(now), x = p.tf || {}; if (x.d !== d) { x.d = d; x.n = 0; } return p.tf = x; };
  R.tfLeft = (p, now) => { const x = p.tf; return x && x.d === R.day(now) ? Math.max(0, R.TF_DAY - x.n) : R.TF_DAY; };
  /** 打贏一次：算一次掉落。回傳掉的東西或 null */
  R.trialDrop = (p, n, now, rnd) => {
    const x = tfOf(p, now); if (x.n >= R.TF_DAY) return null; x.n++; const D = R.trialXj(n), k = D.hi ? 'h' : 'l'; let id = null;
    if (rnd() < D.p || (x[k] || 0) >= R.TF_PITY) { id = D.i; x[k] = 0; } else { x[k] = (x[k] || 0) + 1; if (D.hi && rnd() < R.TF_SOUL) id = 'msoul'; }
    if (id) { p.bag = p.bag || {}; p.bag[id] = bagOf(p, id) + 1; } return id;
  };
  const trial = O.trial;
  O.trial = (ctx, a) => { const r = trial(ctx, a); if (r.win) { const d = R.trialDrop(ctx.p, r.n, ctx.now, ctx.rnd); if (d) r.xj = d; } return r; };

  /* ================= 戰魂水晶球：只有打玩家才會掉 ================= */
  R.ORB = { p: .12, day: 1 };
  /** 打贏玩家（要真的打到守軍或劫掠）。同一個人一天只算一次，差太多的不算 */
  R.orbDrop = (p, foe, o, now, rnd) => {
    if (!foe || foe.uid === p.uid || R.isAI(foe.uid) || foe.fac === p.fac || !(o.gar || o.raid) || foe.bld.palace < p.bld.palace - 3) return false;
    const d = R.day(now), x = p.ob && p.ob.d === d ? p.ob : { d, n: 0, u: [] }; p.ob = x; if (x.n >= R.ORB.day || x.u.includes(foe.uid)) return false; x.u.push(foe.uid);
    if (rnd() >= R.ORB.p) return false; x.n++; p.bag = p.bag || {}; p.bag.orb = bagOf(p, 'orb') + 1; return true;
  };
});
