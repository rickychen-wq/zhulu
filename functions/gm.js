/* 《逐鹿》管理員模式：只有管理員自己的帳號能開。
 * 打開的時候，伺服器另外做一份「滿級的分身」放在 gm/{uid}，玩的、改的都是分身；players/{uid} 那份真的帳號完全不動，別人看到的、打到的也一直是真的那份。
 * 關掉就是把分身丟掉，所以一定是原本的樣子。真的那份 p.gm＝{ t 什麼時候開的 }；分身的 p.gm＝{ t, c: 1 } */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const REV = 1e6;      // 分身的版本號從一百萬起跳，永遠不會跟真的那份撞到
  /** 分身能做的：只動到自己的。會碰到地圖、排行、拍賣、頻道這些大家共用的都不行 */
  R.GM_OK = new Set(['ruOpen', 'ruTax', 'ruEv', 'ruRef', 'tfSet', 'wsUp', 'wsGo', 'kit', 'goodUse', 'odGive', 'tqTake', 'drill', 'drillFast', 'drillPick', 'drillRe', 'drillSwap', 'daily', 'build', 'setSquad', 'refill', 'recruit', 'buy', 'useItem', 'awaken', 'claimQuest', 'claimDaily', 'setAvatar', 'addPt', 'equip', 'tacUp', 'tacReset', 'inherit', 'trial', 'story', 'storyPick', 'meet', 'meetBig', 'fame', 'fameAll', 'fameSet', 'guide', 'keepGift', 'cashBuy', 'cashGift', 'frame', 'evClaim', 'evGreet', 'skin', 'setAdv', 'officer', 'wear', 'wearBest', 'gearLock', 'melt', 'gearUp', 'gearRe', 'forge', 'gearStar', 'gearGod', 'ascend', 'meritBuy']);
  /** 這幾個照樣作用在真的帳號上：說話、手機通知 */
  R.GM_REAL = new Set(['say', 'setPush', 'setQuiet']);
  /** 人心的題目：晚上結算看的是真的帳號，分身選了也沒有用，所以直接擋掉，免得以為自己選過了 */
  R.GM_SKIP = new Set(['mindSplit', 'mindPaper', 'mindLook', 'ycOpen', 'ycKeep', 'ycShow', 'ycTake']);
  R.GM_NO = '管理員模式開著，這個會影響到同學。先關掉再用';
  R.isGm = p => !!(p && p.gm && p.gm.c);

  const mage = id => R.GEN[id].st[1] > R.GEN[id].st[0], AQ = { 4: 1, 5: 1.1, 6: 1.2 };
  /** 強化到頂、詞條全滿的一件 */
  const best = (b, id) => { const B = R.GEAR[b], it = { b, l: R.GEAR_LV, x: (mage(id) ? ['int', 'mi', 'dmg'] : ['atk', 'mw', 'dmg']).map(k => { const v = R.AFF[k][1] * AQ[B.q]; return [k, v > 1 ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000]; }) }; if (B.own) it.s = R.STAR_MAX; return it; };
  /** 全部拉滿：武將全到齊、50 級、滿階、四件滿裝，建築、戰法、道具也都滿 */
  R.gmMax = (p, now) => {
    p.bld = p.bld || {}; for (const b in R.BLD) p.bld[b] = R.BLD[b].max || 20; p.queue = [];
    const pool = R.GEAR_IDS.filter(b => !R.GEAR[b].own && R.GEAR[b].q >= 4); p.gear = {}; p.gn = 0; p.gk = p.gk || {};
    for (const id in R.GEN) {
      const g = p.gens[id] = p.gens[id] || R.newGen(); g.exp = R.expFor(R.LV_MAX); g.up = R.UP_MAX; g.n = Math.max(g.n || 1, 1 + R.UP_COST.reduce((a, b) => a + b, 0)); g.il = R.TAC_MAX; g.pt = mage(id) ? [0, 60, 40, 0] : [60, 0, 40, 0]; g.t = g.t || [null, null];
      const own = R.GEAR_IDS.find(b => R.GEAR[b].own === id);
      g.eq = R.SLOTS.map(s => { const b = own && R.GEAR[own].s === s ? own : pool.filter(x => R.GEAR[x].s === s).sort((x, y) => R.gearScore(best(y, id), id) - R.gearScore(best(x, id), id))[0], e = 'e' + (++p.gn).toString(36); p.gear[e] = best(b, id); p.gk[b] = 1; return e; });
    }
    p.tac = p.tac || {}; for (const t of R.LEARN) p.tac[t] = R.TAC_MAX; p.forms = R.FORM_IDS.slice(); p.skn = p.skn || {}; for (const id of R.SKINS || []) p.skn[id] = p.skn[id] || now;
    for (const s of p.squads) s.tr = [0, 1, 2].map(i => (s.g[i] ? R.troopCapG(p, s.g[i]) : 0));
    for (const k of R.RES) p.res[k] = R.cap(p); Object.assign(p, { coin: 9999999, tokens: 9999, twd: 99999, tp: 99999, bp: 9999, xt: 9999, mr: 99999 }); p.bag = p.bag || {}; for (const id in R.ITEMS) p.bag[id] = 999;
    p.starve = false; return p;
  };
  /** 照真的那份做一個分身。old：上一個分身的版本號 */
  R.gmMake = (real, now, old) => {
    const p = JSON.parse(JSON.stringify(real)); p.gm = { t: now, c: 1 }; p.rev = Math.max(REV + (real.rev || 0), old || 0); if (p.gd != null) p.gd = 99; delete p.fi; delete p.hm;
    for (const s of p.squads) { s.st = 'home'; s.m = null; s.back = 0; s.ok = false; delete s.at; delete s.amb; }      // 真的部隊照樣在外面走，分身這邊全部在城裡
    return R.gmMax(p, now);
  };
});
