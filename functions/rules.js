/* 《逐鹿》共用規則引擎
 * 伺服器（Cloud Functions）與本機示範模式跑的是同一份邏輯，數值只改這裡。
 * 純函式：不碰網路、不碰畫面。所有時間都是毫秒時間戳。 */
(function (root) {
  const R = {};
  R.VERSION = 1;

  /* ================= 基本工具 ================= */
  R.Err = class extends Error { constructor(msg) { super(msg); this.user = true; } };
  const fail = m => { throw new R.Err(m); };
  R.rng = seed => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) ^ 0x5bd1e995; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  R.hash = hash;
  const RES = R.RES = ['糧', '木', '鐵', '石'];
  const HOUR = 3600000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ================= 地圖 ================= */
  R.COLS = 31; R.ROWS = 24;
  R.CITIES = [
    { name: '洛陽', c: 15, r: 11, lv: 3 },
    { name: '許昌', c: 19, r: 8, lv: 2 }, { name: '鄴城', c: 17, r: 4, lv: 2 },
    { name: '長安', c: 9, r: 9, lv: 2 }, { name: '成都', c: 5, r: 18, lv: 2 },
    { name: '襄陽', c: 14, r: 16, lv: 2 }, { name: '建業', c: 25, r: 17, lv: 2 },
    { name: '虎牢關', c: 17, r: 10, lv: 1 }, { name: '漢中', c: 7, r: 13, lv: 1 },
    { name: '宛城', c: 13, r: 13, lv: 1 }, { name: '濮陽', c: 21, r: 6, lv: 1 },
    { name: '下邳', c: 23, r: 11, lv: 1 }, { name: '江陵', c: 11, r: 19, lv: 1 },
    { name: '柴桑', c: 20, r: 19, lv: 1 }, { name: '天水', c: 4, r: 10, lv: 1 },
    { name: '北平', c: 24, r: 3, lv: 1 }, { name: '吳郡', c: 27, r: 20, lv: 1 }
  ];
  R.CAPITALS = { wei: [19, 6], shu: [7, 17], wu: [24, 18] };
  R.FAC_NAME = { wei: '魏國', shu: '蜀國', wu: '吳國', qun: '群雄' };
  const TERR = ['平原', '平原', '農田', '森林', '丘陵', '山地', '河岸'];
  const TERR_RES = { 平原: '糧', 農田: '糧', 河岸: '糧', 森林: '木', 山地: '鐵', 丘陵: '石' };
  R.key = (c, r) => c + ',' + r;
  R.unkey = k => k.split(',').map(Number);
  const cube = (c, r) => { const x = c - (r - (r & 1)) / 2; return [x, r, -x - r]; };
  R.hd = (a, b) => { const p = cube(a[0], a[1]), q = cube(b[0], b[1]); return Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])); };
  R.nbrs = (c, r) => ((r & 1) ? [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]] : [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]])
    .map(([dc, dr]) => [c + dc, r + dr]).filter(([x, y]) => x >= 0 && y >= 0 && x < R.COLS && y < R.ROWS);
  const LUO = R.CITIES[0];
  const cityAt = {}; R.CITIES.forEach(k => cityAt[R.key(k.c, k.r)] = k);
  /** 格子的固定屬性（每個人算出來都一樣） */
  R.tile = (c, r) => {
    const d = R.hd([c, r], [LUO.c, LUO.r]), n = hash(c, r), city = cityAt[R.key(c, r)] || null;
    let lv = clamp(Math.round(9 - d * 0.55 + (n - 0.5) * 2), 1, 9);
    if (city) lv = Math.max(lv, 5 + city.lv);
    const terr = TERR[Math.floor(hash(c + 3, r + 11) * TERR.length)];
    return { c, r, lv, terr, city, res: TERR_RES[terr] };
  };
  /** 各國的起始勢力範圍（新玩家出生的區域） */
  R.zone = (c, r) => {
    let fac = null, best = 99;
    for (const [f, cap] of Object.entries(R.CAPITALS)) {
      const dd = R.hd([c, r], cap) + (hash(c + 7, r + 3) - 0.5) * 2.4, rad = f === 'wei' ? 6.6 : 5.6;
      if (dd < rad && dd < best) { best = dd; fac = f; }
    }
    return fac;
  };
  /** 佔領一格每小時的產出 */
  R.tileProd = t => ({ res: t.res, n: 40 + t.lv * 25 });

  /* ================= 攻城時段（台灣時間 週三、週六 21:00–21:30） ================= */
  R.siegeOpen = (now, season) => {
    if (season && season.siegeAlways) return true;
    const d = new Date(now + 8 * HOUR), wd = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes();
    return (wd === 3 || wd === 6) && m >= 21 * 60 && m < 21 * 60 + 30;
  };

  /* ================= 建築 ================= */
  R.BLD = {
    palace: { name: '主城府' }, farm: { name: '農田', res: '糧' }, lumber: { name: '伐木場', res: '木' },
    mine: { name: '礦場', res: '鐵' }, quarry: { name: '採石場', res: '石' }, store: { name: '倉庫' },
    barracks: { name: '兵營' }, drill: { name: '校場', max: 5 }, wall: { name: '城牆' },
    strat: { name: '軍機處' }, relay: { name: '驛站' }, spy: { name: '密探所' }
  };
  R.bldMax = (p, id) => id === 'palace' ? 20 : Math.min(R.BLD[id].max || 20, p.bld.palace);
  R.bldCost = (id, lv) => { const k = Math.pow(1.55, lv), m = id === 'palace' ? 1.6 : 1; return { 糧: Math.round(400 * k * m), 木: Math.round(500 * k * m), 鐵: Math.round(350 * k * m), 石: Math.round(280 * k * m) }; };
  /** 升級需要的「遊戲秒數」（真實時間 = 遊戲秒數 ÷ 賽季倍速） */
  R.bldSec = (id, lv) => Math.round(60 * Math.pow(2, lv) * (id === 'palace' ? 1.5 : 1));
  R.cap = p => 10000 + p.bld.store * 6000;
  R.troopCap = p => 2000 + p.bld.barracks * 1000;
  R.squadSlots = p => clamp(p.bld.drill, 1, 5);
  R.landMax = p => 10 + p.bld.palace * 5;
  R.QUEUE = 2;

  /* ================= 糧草 ================= */
  R.UPKEEP = 0.02;      // 每 1 兵每小時吃 0.02 糧（5,000 兵 = 100 糧/時）
  R.MARCH_GRAIN = 0.05; // 出征：每 1 兵每走 1 格（從主城算）吃 0.05 糧
  R.REFILL = { 糧: 0.5, 木: 0.3 }; // 補 1 兵的花費
  R.STARVE = 0.7;       // 斷糧時戰力只剩 70%
  R.troopsOf = p => p.squads.reduce((a, s) => a + s.tr.reduce((x, y) => x + y, 0), 0);
  R.upkeep = p => R.troopsOf(p) * R.UPKEEP + p.squads.reduce((a, s) => a + (s.st === 'gar' && s.amb ? s.tr.reduce((x, y) => x + y, 0) * R.UPKEEP * (R.AMB_UPKEEP - 1) : 0), 0);
  /** 每小時產量（還沒扣軍糧） */
  R.prod = p => {
    const o = { 糧: 200, 木: 200, 鐵: 200, 石: 200 };
    for (const id of ['farm', 'lumber', 'mine', 'quarry']) o[R.BLD[id].res] += p.bld[id] * 300;
    for (const k of p.land || []) { const t = R.tile(...R.unkey(k)), tp = R.tileProd(t); o[tp.res] += tp.n; }
    return o;
  };
  R.rates = p => { const o = R.prod(p); o.糧 -= R.upkeep(p); return o; };

  /** 把玩家狀態推進到 now：資源產出、軍糧消耗、建築完工、部隊回城 */
  R.settle = (p, now, speed) => {
    speed = speed || 1;
    p.queue = p.queue || [];
    const finish = t => { for (let i = p.queue.length - 1; i >= 0; i--) { const q = p.queue[i]; if (q.end <= t) { p.bld[q.id] = q.to; p.queue.splice(i, 1); (p.done = p.done || []).push({ id: q.id, to: q.to, t: q.end }); } } };
    if (!p.last || now <= p.last) { p.last = Math.max(p.last || 0, now); finish(p.last); return p; }
    let t = p.last;
    while (t < now) {
      const nx = p.queue.filter(q => q.end > t && q.end <= now).map(q => q.end).sort((a, b) => a - b)[0] || now;
      const h = (nx - t) / HOUR * speed, cap = R.cap(p), rt = R.rates(p);
      for (const k of RES) {
        const v = p.res[k], d = rt[k] * h;
        p.res[k] = d >= 0 ? (v >= cap ? v : Math.min(cap, v + d)) : Math.max(0, v + d);
      }
      t = nx;
      finish(t);
    }
    p.done = (p.done || []).slice(-6);
    for (const s of p.squads) if (s.st === 'out' && s.ok && s.back && s.back <= now) { s.st = 'home'; s.m = null; s.back = 0; s.ok = false; }
    // 駐守的地已經不是自己的（例如還在路上時就被搶走）：自動撤回
    for (const s of p.squads) if (s.st === 'gar' && !(p.land || []).includes(s.at)) R.sendHome(p, s, now, 60e3);
    p.starve = p.res.糧 <= 0 && R.rates(p).糧 < 0;
    p.last = now;
    return p;
  };

  /* ================= 武將 ================= */
  // st：武力、智力、統率、速度
  R.GEN = {
    guanyu: { n: '關羽', s: 5, f: 'shu', tp: 'cav', st: [98, 75, 95, 82], k: { t: 'act', rate: 0.4, hits: [1.2, 1.5, 2.2], name: '青龍斬' } },
    zhugeliang: { n: '諸葛亮', s: 5, f: 'shu', tp: 'arc', st: [38, 100, 96, 74], k: { t: 'cmd', guard: 0.32, rounds: 4, name: '八陣圖' } },
    liubei: { n: '劉備', s: 5, f: 'shu', tp: 'inf', st: [73, 78, 88, 72], k: { t: 'pas', heal: 0.06, name: '仁德' } },
    caocao: { n: '曹操', s: 5, f: 'wei', tp: 'cav', st: [72, 91, 99, 70], k: { t: 'cmd', buff: 0.2, rounds: 4, name: '挾天子以令諸侯' } },
    simayi: { n: '司馬懿', s: 5, f: 'wei', tp: 'inf', st: [62, 98, 93, 60], k: { t: 'pas', seal: 0.45, guard: 0.12, name: '鷹視狼顧' } },
    sunquan: { n: '孫權', s: 5, f: 'wu', tp: 'arc', st: [76, 80, 92, 78], k: { t: 'cmd', buff: 0.12, spd: 15, rounds: 8, name: '江東之主' } },
    zhouyu: { n: '周瑜', s: 5, f: 'wu', tp: 'arc', st: [71, 97, 92, 85], k: { t: 'act', rate: 0.35, aoe: true, int: true, hits: [0.9], dot: 0.6, dur: 3, name: '赤壁烈焰' } },
    lubu: { n: '呂布', s: 5, f: 'qun', tp: 'cav', st: [100, 26, 80, 95], k: { t: 'act', rate: 0.35, aoe: true, hits: [1.4, 1.4], name: '無雙亂舞' } },
    zhangliao: { n: '張遼', s: 4, f: 'wei', tp: 'cav', st: [92, 70, 90, 80], k: { t: 'act', rate: 0.4, hits: [1.8], name: '突襲' } },
    zhaoyun: { n: '趙雲', s: 4, f: 'shu', tp: 'cav', st: [94, 72, 86, 88], k: { t: 'chase', rate: 0.45, m: 1.1, name: '七進七出' } },
    ganning: { n: '甘寧', s: 4, f: 'wu', tp: 'inf', st: [91, 62, 82, 86], k: { t: 'act', rate: 0.35, aoe: true, hits: [1.0], name: '百騎劫營' } },
    diaochan: { n: '貂蟬', s: 4, f: 'qun', tp: 'arc', st: [26, 86, 70, 90], k: { t: 'act', rate: 0.4, int: true, hits: [0.9], stun: 2, name: '離間' } },
    xiahoudun: { n: '夏侯惇', s: 4, f: 'wei', tp: 'cav', st: [90, 58, 88, 72], k: { t: 'counter', rate: 0.35, m: 1.2, name: '拔矢啖睛' } },
    zhangfei: { n: '張飛', s: 4, f: 'shu', tp: 'inf', st: [97, 40, 84, 76], k: { t: 'act', rate: 0.4, aoe: true, hits: [0.9], silence: true, name: '據水斷橋' } },
    taishici: { n: '太史慈', s: 4, f: 'wu', tp: 'arc', st: [90, 66, 84, 80], k: { t: 'act', rate: 0.4, hits: [2.0], name: '神射' } },
    huangzhong: { n: '黃忠', s: 4, f: 'shu', tp: 'arc', st: [93, 60, 82, 64], k: { t: 'act', rate: 0.35, hits: [2.4], lead: true, name: '定軍斬將' } },
    yuejin: { n: '樂進', s: 3, f: 'wei', tp: 'inf', st: [80, 50, 74, 66], k: { t: 'pas', buff: 0.1, self: true, name: '驍果' } },
    liaohua: { n: '廖化', s: 3, f: 'shu', tp: 'inf', st: [74, 62, 72, 64], k: { t: 'cmd', buff: 0.1, rounds: 3, name: '先鋒' } },
    lingtong: { n: '凌統', s: 3, f: 'wu', tp: 'inf', st: [82, 52, 70, 78], k: { t: 'chase', rate: 0.3, m: 1.0, name: '雙刃' } },
    zhangjiao: { n: '張角', s: 3, f: 'qun', tp: 'arc', st: [40, 84, 68, 62], k: { t: 'act', rate: 0.4, aoe: true, int: true, hits: [0.95], name: '太平要術' } },
    yujin: { n: '于禁', s: 3, f: 'wei', tp: 'inf', st: [76, 64, 80, 58], k: { t: 'pas', guard: 0.15, self: true, name: '嚴整' } },
    zhoucang: { n: '周倉', s: 3, f: 'shu', tp: 'inf', st: [81, 38, 66, 70], k: { t: 'pas', protect: 0.4, guard: 0.1, self: true, name: '護主' } },
    dingfeng: { n: '丁奉', s: 3, f: 'wu', tp: 'arc', st: [78, 66, 76, 68], k: { t: 'act', rate: 0.4, hits: [1.5], name: '短兵' } },
    huaxiong: { n: '華雄', s: 3, f: 'qun', tp: 'cav', st: [86, 30, 70, 72], k: { t: 'pas', buff: 0.15, self: true, name: '猛攻' } },
    sunce: { n: '孫策', s: 5, f: 'wu', tp: 'cav', st: [95, 70, 92, 90], k: { t: 'act', rate: 0.35, aoe: true, hits: [1.2], name: '霸王之怒' } },
    machao: { n: '馬超', s: 5, f: 'shu', tp: 'cav', st: [97, 44, 86, 92], k: { t: 'act', rate: 0.4, hits: [1.4, 1.6], name: '西涼鐵騎' } },
    guojia: { n: '郭嘉', s: 5, f: 'wei', tp: 'arc', st: [18, 98, 80, 74], k: { t: 'act', rate: 0.4, aoe: true, int: true, hits: [0.85], stun: 1, name: '十勝十敗' } },
    dianwei: { n: '典韋', s: 4, f: 'wei', tp: 'inf', st: [95, 35, 80, 62], k: { t: 'counter', rate: 0.4, m: 1.3, name: '古之惡來' } },
    xuchu: { n: '許褚', s: 4, f: 'wei', tp: 'inf', st: [96, 30, 78, 64], k: { t: 'act', rate: 0.35, hits: [1.9], name: '裸衣鬥' } },
    weiyan: { n: '魏延', s: 4, f: 'shu', tp: 'inf', st: [92, 64, 84, 76], k: { t: 'act', rate: 0.4, hits: [1.7], name: '子午谷' } },
    jiangwei: { n: '姜維', s: 4, f: 'shu', tp: 'cav', st: [88, 88, 90, 80], k: { t: 'act', rate: 0.35, int: true, hits: [1.6], name: '九伐中原' } },
    luxun: { n: '陸遜', s: 4, f: 'wu', tp: 'arc', st: [64, 95, 90, 78], k: { t: 'act', rate: 0.35, aoe: true, int: true, hits: [0.8], dot: 0.5, dur: 2, name: '火燒連營' } },
    lumeng: { n: '呂蒙', s: 4, f: 'wu', tp: 'inf', st: [84, 86, 88, 74], k: { t: 'chase', rate: 0.4, m: 1.2, name: '白衣渡江' } },
    dongzhuo: { n: '董卓', s: 4, f: 'qun', tp: 'cav', st: [86, 70, 82, 58], k: { t: 'pas', buff: 0.24, self: true, name: '暴虐' } },
    xuhuang: { n: '徐晃', s: 3, f: 'wei', tp: 'inf', st: [84, 58, 80, 66], k: { t: 'act', rate: 0.4, hits: [1.5], name: '斷糧' } },
    pangde: { n: '龐德', s: 3, f: 'wei', tp: 'cav', st: [87, 50, 74, 72], k: { t: 'pas', buff: 0.12, self: true, name: '抬櫬決死' } },
    madai: { n: '馬岱', s: 3, f: 'shu', tp: 'cav', st: [80, 60, 72, 78], k: { t: 'chase', rate: 0.3, m: 1.0, name: '斬魏延' } },
    guanping: { n: '關平', s: 3, f: 'shu', tp: 'inf', st: [82, 62, 74, 70], k: { t: 'act', rate: 0.4, hits: [1.4], name: '父子同心' } },
    huanggai: { n: '黃蓋', s: 3, f: 'wu', tp: 'inf', st: [80, 68, 76, 60], k: { t: 'act', rate: 0.35, aoe: true, int: true, hits: [0.6], dot: 0.4, dur: 2, name: '苦肉計' } },
    chengpu: { n: '程普', s: 3, f: 'wu', tp: 'cav', st: [78, 70, 82, 64], k: { t: 'cmd', guard: 0.12, rounds: 3, name: '老成持重' } },
    yanliang: { n: '顏良', s: 3, f: 'qun', tp: 'cav', st: [90, 40, 74, 70], k: { t: 'act', rate: 0.4, hits: [1.5], name: '河北槍王' } },
    sunshangxiang: { n: '孫尚香', s: 5, f: 'wu', tp: 'arc', st: [86, 72, 78, 94], k: { t: 'act', rate: 0.4, aoe: true, hits: [0.75, 0.75], name: '弓腰姬' } },
    caoren: { n: '曹仁', s: 4, f: 'wei', tp: 'inf', st: [84, 62, 94, 58], k: { t: 'cmd', guard: 0.16, rounds: 3, name: '樊城固守' } },
    zhanghe: { n: '張郃', s: 4, f: 'wei', tp: 'cav', st: [89, 72, 86, 84], k: { t: 'chase', rate: 0.4, m: 1.2, name: '巧變' } },
    huangyueying: { n: '黃月英', s: 4, f: 'shu', tp: 'arc', st: [52, 90, 76, 70], k: { t: 'act', rate: 0.4, aoe: true, int: true, hits: [1.0], name: '木牛流馬' } },
    yuanshao: { n: '袁紹', s: 4, f: 'qun', tp: 'arc', st: [72, 74, 86, 62], k: { t: 'act', rate: 0.4, aoe: true, hits: [1.2], name: '亂擊' } },
    huatuo: { n: '華佗', s: 4, f: 'qun', tp: 'arc', st: [20, 92, 72, 66], k: { t: 'pas', heal: 0.09, name: '青囊' } },
    wenchou: { n: '文醜', s: 3, f: 'qun', tp: 'cav', st: [89, 36, 72, 74], k: { t: 'act', rate: 0.4, hits: [1.5], name: '河北虎將' } },
    guanxing: { n: '關興', s: 3, f: 'shu', tp: 'cav', st: [82, 60, 72, 74], k: { t: 'act', rate: 0.4, hits: [1.4], name: '承父志' } },
    zhoutai: { n: '周泰', s: 3, f: 'wu', tp: 'inf', st: [84, 44, 82, 62], k: { t: 'counter', rate: 0.35, m: 1.1, name: '不屈' } }
  };
  R.BONDS = [
    { name: '桃園結義', need: ['liubei', 'guanyu', 'zhangfei'], all: 0.1 },
    { name: '三顧茅廬', need: ['liubei', 'zhugeliang'], int: 0.12 },
    { name: '五子良將', need: ['zhangliao', 'yujin', 'yuejin'], def: 0.1 },
    { name: '魏之霸業', need: ['caocao', 'simayi'], dmg: 0.08 },
    { name: '吳國君臣', need: ['sunquan', 'zhouyu'], spd: 10 },
    { name: '江東雙璧', need: ['sunce', 'zhouyu'], dmg: 0.1 },
    { name: '虎衛', need: ['dianwei', 'xuchu'], def: 0.12 },
    { name: '江東都督', need: ['luxun', 'lumeng'], int: 0.12 },
    { name: '臥龍傳人', need: ['zhugeliang', 'jiangwei'], int: 0.1 },
    { name: '父子', need: ['guanyu', 'guanping'], all: 0.08 },
    { name: '弓腰姬', need: ['liubei', 'sunshangxiang'], spd: 10 },
    { name: '河北雙雄', need: ['yanliang', 'wenchou'], dmg: 0.1 },
    { name: '臥龍伉儷', need: ['zhugeliang', 'huangyueying'], int: 0.12 },
    { name: '虎子', need: ['guanping', 'guanxing'], all: 0.06 },
    { name: '孫氏', need: ['sunce', 'sunquan', 'sunshangxiang'], all: 0.1 }
  ];
  /* 突破：重複抽到的武將變成將魂，用來突破，每階全屬性 +5% */
  R.UP_COST = [1, 1, 2, 2, 3];
  R.UP_MAX = 5;
  R.soulsOf = g => (g.n || 1) - 1 - R.UP_COST.slice(0, g.up || 0).reduce((a, b) => a + b, 0);
  R.genLv = exp => Math.min(50, 1 + Math.floor(Math.sqrt((exp || 0) / 40)));
  R.STARTER = { shu: ['zhangfei', 'liaohua', 'zhoucang'], wei: ['xiahoudun', 'yuejin', 'yujin'], wu: ['taishici', 'lingtong', 'dingfeng'] };
  R.TROOP_SPEED = { cav: 0.8, inf: 1.15, arc: 1 };
  const COUNTER = { cav: 'inf', inf: 'arc', arc: 'cav' };

  /** 估算一隊的戰力（顯示用，也用來給勝算提示） */
  R.power = (units, starve) => Math.round(units.reduce((a, u) => a + u.troops * (u.atk + u.int * 0.5 + u.def + u.spd * 0.3) / 100, 0) * (starve ? R.STARVE : 1));

  function bondFx(ids) {
    const o = { all: 0, int: 0, def: 0, dmg: 0, spd: 0, names: [] };
    for (const b of R.BONDS) if (b.need.every(n => ids.includes(n))) { for (const k of ['all', 'int', 'def', 'dmg', 'spd']) o[k] += b[k] || 0; o.names.push(b.name); }
    return o;
  }
  /** 把玩家的一隊轉成戰鬥單位 */
  R.squadUnits = (p, i) => {
    const s = p.squads[i], ids = s.g.filter(Boolean), bf = bondFx(ids);
    return s.g.map((id, j) => {
      if (!id) return null;
      const G = R.GEN[id], pg = p.gens[id] || {}, lv = R.genLv(pg.exp), m = 1 + (lv - 1) * 0.012 + (pg.up || 0) * 0.05 + bf.all;
      return { id, name: G.n, tp: G.tp, troops: s.tr[j], max: R.troopCap(p), atk: G.st[0] * m, int: G.st[1] * (m + bf.int), def: G.st[2] * (m + bf.def), spd: G.st[3] * m + bf.spd, k: G.k, dmg: bf.dmg, lv, slot: j };
    }).filter(Boolean);
  };
  /** 野地守軍 */
  R.npcUnits = (lv, city, owned) => {
    const L = lv + (city ? 2 : 0), s = 45 + L * 6, tr = 300 + L * 450;
    const names = city ? ['守將', '城防軍', '弓弩手'] : owned ? ['屯田校尉', '屯田兵', '屯田兵'] : ['山賊頭目', '山賊', '山賊'];
    return [0, 1, 2].map(j => ({ id: 'npc' + j, name: names[j], tp: ['inf', 'arc', 'cav'][j], troops: tr, max: tr, atk: s, int: s * 0.7, def: s, spd: s * 0.8, k: null, dmg: 0, lv: L, slot: j }));
  };

  /* ================= 戰鬥模擬 ================= */
  /** 回傳 {win, draw, log, a, d}；log 是之後播放戰鬥動畫用的腳本 */
  R.battle = (A, D, seed, opt) => {
    opt = opt || {};
    const rnd = R.rng(seed), log = [];
    const side = (us, s) => us.map((u, i) => Object.assign({}, u, { s, i, hp: u.troops, start: u.troops, dot: [], stun: 0, mute: 0 }));
    const T = [side(A, 0), side(D, 1)];
    const starve = [opt.starveA ? R.STARVE : 1, opt.starveD ? R.STARVE : 1];
    const alive = s => T[s].filter(u => u.hp > 0);
    const team = s => T[s].filter(u => u.hp > 0);
    const seal = s => team(1 - s).some(u => u.k && u.k.seal) ? 1 - team(1 - s).find(u => u.k && u.k.seal).k.seal : 1;
    function buffOf(u, rd) {
      let b = u.dmg || 0;
      for (const m of team(u.s)) if (m.k && m.k.buff && (m.k.self ? m === u : true) && (!m.k.rounds || rd <= m.k.rounds)) b += m.k.buff;
      return b;
    }
    function guardOf(u, rd) {
      let g = 0;
      for (const m of team(u.s)) if (m.k && m.k.guard && (m.k.self ? m === u : true) && (!m.k.rounds || rd <= m.k.rounds)) g += m.k.guard;
      return Math.min(0.6, g);
    }
    function hit(a, d, mult, int, aoe, rd) {
      // 護主：主將被打時周倉代受
      if (d.i === 0) { const pr = team(d.s).find(m => m.k && m.k.protect && m !== d); if (pr && rnd() < pr.k.protect) d = pr; }
      // 謀士普攻也會用上智力（指揮部隊），避免智將只能靠戰法
      const sa = int ? a.int : Math.max(a.atk, a.int * 0.8), sd = int ? (d.int + d.def) / 2 : d.def;
      let x = (60 + a.hp * 0.1) * mult * clamp(Math.pow(sa / Math.max(10, sd), 0.7), 0.5, 2);
      if (COUNTER[a.tp] === d.tp) x *= 1.15; else if (COUNTER[d.tp] === a.tp) x *= 0.87;
      if (aoe) x *= 0.6;
      x *= (1 + buffOf(a, rd)) * (1 - guardOf(d, rd)) * starve[a.s] * (0.92 + rnd() * 0.16);
      x = Math.max(1, Math.round(Math.min(d.hp, x)));
      d.hp -= x;
      return [d.s, d.i, x];
    }
    const pick = s => { const a = alive(s); return a[Math.floor(rnd() * a.length)]; };
    let rd = 0;
    for (rd = 1; rd <= 8; rd++) {
      const order = T[0].concat(T[1]).filter(u => u.hp > 0).map(u => ({ u, v: u.spd + buffSpd(u) + rnd() * 8 })).sort((a, b) => b.v - a.v).map(o => o.u);
      for (const u of order) {
        if (u.hp <= 0) continue;
        if (!alive(1 - u.s).length) break;
        // 持續傷害
        if (u.dot.length) { for (const d of u.dot) { const x = Math.max(1, Math.round(Math.min(u.hp, d.v))); u.hp -= x; log.push({ r: rd, a: [d.from[0], d.from[1]], k: 'dot', s: d.name, t: [[u.s, u.i, x]] }); d.n--; } u.dot = u.dot.filter(d => d.n > 0); if (u.hp <= 0) continue; }
        if (u.stun > 0) { u.stun--; log.push({ r: rd, a: [u.s, u.i], k: 'stun', t: [] }); continue; }
        // 仁德
        if (u.k && u.k.heal) { const low = team(u.s).sort((a, b) => a.hp / a.start - b.hp / b.start)[0]; if (low && low.hp < low.start) { const h = Math.round(Math.min(low.start - low.hp, low.start * u.k.heal)); low.hp += h; log.push({ r: rd, a: [u.s, u.i], k: 'heal', s: u.k.name, t: [[low.s, low.i, -h]] }); } }
        const k = u.k;
        if (k && k.t === 'act' && !u.mute && rnd() < k.rate * seal(u.s)) {
          const ev = { r: rd, a: [u.s, u.i], k: 'skill', s: k.name, t: [] };
          for (const m of k.hits) {
            const targets = k.aoe ? alive(1 - u.s) : [k.lead ? (alive(1 - u.s).find(x => x.i === 0) || pick(1 - u.s)) : pick(1 - u.s)];
            for (const d of targets) { if (d && d.hp > 0) ev.t.push(hit(u, d, m, k.int, k.aoe, rd)); }
          }
          if (k.dot) for (const d of alive(1 - u.s)) d.dot.push({ v: (60 + u.hp * 0.1) * k.dot * 0.6 * starve[u.s], n: k.dur, name: k.name, from: [u.s, u.i] });
          if (k.stun) alive(1 - u.s).sort(() => rnd() - 0.5).slice(0, k.stun).forEach(d => { d.stun = 1; });
          if (k.silence) alive(1 - u.s).forEach(d => { d.mute = 1; });
          log.push(ev);
        } else {
          const d = pick(1 - u.s); if (!d) break;
          const ev = { r: rd, a: [u.s, u.i], k: 'atk', t: [hit(u, d, 1, false, false, rd)] };
          if (k && k.t === 'chase' && rnd() < k.rate && alive(1 - u.s).length) { ev.t.push(hit(u, pick(1 - u.s), k.m, false, false, rd)); ev.s = k.name; }
          log.push(ev);
          if (d.hp > 0 && d.k && d.k.t === 'counter' && rnd() < d.k.rate) log.push({ r: rd, a: [d.s, d.i], k: 'counter', s: d.k.name, t: [hit(d, u, d.k.m, false, false, rd)] });
        }
        if (u.mute) u.mute = 0;
      }
      if (!alive(0).length || !alive(1).length) break;
    }
    function buffSpd(u) { let s = 0; for (const m of team(u.s)) if (m.k && m.k.spd) s += m.k.spd; return s; }
    const win = alive(1).length === 0 && alive(0).length > 0;
    const draw = alive(0).length > 0 && alive(1).length > 0;
    const out = s => T[s].map(u => ({ id: u.id, name: u.name, lv: u.lv, start: u.start, end: Math.max(0, Math.round(u.hp)) }));
    return { win, draw, rounds: Math.min(rd, 8), log, a: out(0), d: out(1) };
  };

  /* ================= 行軍 ================= */
  R.marchSecPerHex = (p, i) => {
    const s = p.squads[i], slow = Math.max(...s.g.filter(Boolean).map(id => R.TROOP_SPEED[R.GEN[id].tp]));
    return Math.round(90 * slow / (1 + p.bld.relay * 0.05));
  };
  R.marchPlan = (p, i, to) => {
    const s = p.squads[i], dist = R.hd(p.home, to), troops = s.tr.reduce((a, b) => a + b, 0);
    return { dist, troops, grain: Math.ceil(troops * dist * R.MARCH_GRAIN), sec: dist * R.marchSecPerHex(p, i) };
  };
  /* ================= 駐守與埋伏 ================= */
  R.AMB_MAX = 1;        // 同時只能有一隊埋伏
  R.AMB_UPKEEP = 2;     // 埋伏部隊糧草消耗 ×2
  R.AMB_CHASE = 0.25;   // 中伏打輸：倖存兵力再折損 25%
  R.AMB_STEAL = 0.12;   // 中伏打輸：被搶走 12% 的資源
  R.AMB_STEAL_MAX = 4000;
  /** 部隊回城：ms 毫秒後回到主城 */
  R.sendHome = (p, s, now, ms) => { s.st = 'out'; s.ok = true; s.m = null; s.back = now + Math.max(1000, ms); s.at = null; s.amb = false; s.arr = 0; };
  /** 這一格目前生效中的駐守部隊（抵達之後才算） */
  R.garAt = (p, k, now) => p ? p.squads.findIndex(s => s.st === 'gar' && s.at === k && s.arr <= now && s.tr.some(x => x > 0)) : -1;
  R.travelMs = (p, i, k, speed) => R.hd(p.home, R.unkey(k)) * R.marchSecPerHex(p, i) * 1000 / (speed || 1);
  /** 可以進攻的格子：從自己的領地出發，可以穿過「相連的同國盟友土地」，
   *  再往外一格就是前線（同國的地可以一起走，不會卡路線） */
  R.frontier = (p, map) => {
    const t = (map && map.t) || {}, seen = new Set(), out = new Set();
    const ally = k => { const o = t[k]; return o && o.f === p.fac; };
    const q = p.land.concat([R.key(...p.home)]);
    q.forEach(k => seen.add(k));
    while (q.length) {
      const k = q.pop();
      for (const [x, y] of R.nbrs(...R.unkey(k))) {
        const kk = R.key(x, y);
        if (seen.has(kk)) continue;
        if (ally(kk)) { seen.add(kk); q.push(kk); } else out.add(kk);
      }
    }
    return out;
  };
  R.odds = (mine, foe) => { const r = mine / Math.max(1, foe); return r > 1.8 ? '壓制' : r > 1.25 ? '優勢' : r > 0.85 ? '勢均力敵' : r > 0.55 ? '劣勢' : '以卵擊石'; };

  /* ================= 招募 ================= */
  R.PITY = 50;
  R.FEATURED = ['guanyu', 'lubu'];
  /* 卡池：同時開放兩個限定卡池，五星出現時有一半機率是該池的兩位主打 */
  R.BANNERS = [
    { id: 'b1', name: '武聖飛將', feat: ['guanyu', 'lubu'], img: 'banner', clash: [0.215, 0.225] },
    { id: 'b2', name: '江東霸王', feat: ['sunce', 'machao'], img: 'banner2', clash: [0.352, 0.469] }
  ];
  const pool = s => Object.keys(R.GEN).filter(id => R.GEN[id].s === s);
  R.roll = (p, rnd, guarantee4, feat) => {
    feat = feat || R.FEATURED;
    let s;
    if (p.pity >= R.PITY - 1) s = 5; else { const r = rnd(); s = r < 0.02 ? 5 : r < 0.12 ? 4 : 3; }
    if (guarantee4 && s < 4) s = 4;
    if (s === 5) { p.pity = 0; if (rnd() < 0.5) return feat[Math.floor(rnd() * feat.length)]; } else p.pity++;
    const a = pool(s); return a[Math.floor(rnd() * a.length)];
  };

  /* ================= 道具、商店、每日補給 ================= */
  R.ITEMS = {
    spd15: { n: '加速令', d: '建造佇列第一項縮短 15 分鐘', i: 1, min: 15 },
    spd60: { n: '大加速令', d: '建造佇列第一項縮短 60 分鐘', i: 2, min: 60 },
    grain: { n: '糧草車', d: '立即獲得糧草 5,000', i: 3, res: '糧', v: 5000 },
    wood: { n: '木材', d: '立即獲得木材 5,000', i: 4, res: '木', v: 5000 },
    iron: { n: '鐵礦', d: '立即獲得鐵礦 5,000', i: 5, res: '鐵', v: 5000 },
    stone: { n: '石料', d: '立即獲得石材 5,000', i: 6, res: '石', v: 5000 },
    bookS: { n: '兵書', d: '一位武將經驗 +400', i: 7, exp: 400 },
    bookL: { n: '兵法大全', d: '一位武將經驗 +2,500', i: 8, exp: 2500 }
  };
  R.SHOP = [
    { id: 'token', price: 300, limit: 5 }, { id: 'spd15', price: 150, limit: 10 }, { id: 'spd60', price: 500, limit: 3 },
    { id: 'grain', price: 250, limit: 5 }, { id: 'wood', price: 250, limit: 5 }, { id: 'iron', price: 250, limit: 5 },
    { id: 'stone', price: 250, limit: 5 }, { id: 'bookS', price: 200, limit: 10 }, { id: 'bookL', price: 1000, limit: 2 }
  ];
  R.DAILY = { tokens: 3, coin: 300, items: { spd15: 1, bookS: 1 } };
  R.day = now => new Date(now + 8 * HOUR).toISOString().slice(0, 10);
  R.expFor = lv => 40 * (lv - 1) * (lv - 1);
  const RES_ITEM = { 糧: 'grain', 木: 'wood', 鐵: 'iron', 石: 'stone' };
  /** 打贏野地的戰利品 */
  R.loot = (t, rnd) => {
    const o = { coin: 15 * t.lv + (t.city ? 120 : 0), items: {} };
    const add = (id, n) => o.items[id] = (o.items[id] || 0) + n;
    if (rnd() < 0.35 + t.lv * 0.05) {
      const x = rnd();
      if (x < 0.5) add(RES_ITEM[t.res], 1);
      else if (x < 0.75) add('bookS', 1);
      else if (x < 0.95) add('spd15', 1);
      else add(t.lv >= 6 ? 'bookL' : 'bookS', 1);
    }
    if (t.city) add('bookL', 1);
    return o;
  };
  const shopDay = (p, now) => { const d = R.day(now); if (!p.shop || p.shop.day !== d) p.shop = { day: d, bought: {} }; return p.shop; };
  R.shopLeft = (p, now, id) => { const it = R.SHOP.find(x => x.id === id); const sh = (p.shop && p.shop.day === R.day(now)) ? p.shop.bought : {}; return it ? it.limit - (sh[id] || 0) : 0; };

  /* ================= 新手目標（任務） ================= */
  const sq = (p, i) => (p.squads[i] && p.squads[i].g[0]) ? 1 : 0;
  R.QUESTS = [
    { id: 'daily1', n: '領取一次每日補給', need: 1, cur: p => p.daily ? 1 : 0, r: { coin: 200 } },
    { id: 'land1', n: '出征佔領第 1 塊土地', need: 1, cur: p => p.land.length, r: { tokens: 2 } },
    { id: 'farm3', n: '把農田升到 Lv3', need: 3, cur: p => p.bld.farm, r: { bag: { spd15: 2 } } },
    { id: 'pull1', n: '完成一次名將招募', need: 1, cur: p => p.pulls || 0, r: { coin: 200 } },
    { id: 'sq2', n: '編成第二隊', need: 1, cur: p => sq(p, 1), r: { bag: { bookS: 2 } } },
    { id: 'refill1', n: '打完仗後補兵一次', need: 1, cur: p => p.refills || 0, r: { bag: { grain: 1, wood: 1 } } },
    { id: 'palace4', n: '主城府升到 Lv4', need: 4, cur: p => p.bld.palace, r: { tokens: 3 } },
    { id: 'land5', n: '擁有 5 塊土地', need: 5, cur: p => p.land.length, r: { tokens: 5, coin: 300 } },
    { id: 'book1', n: '讓武將讀一本兵書', need: 1, cur: p => p.books || 0, r: { coin: 150 } },
    { id: 'barracks4', n: '兵營升到 Lv4，帶更多兵', need: 4, cur: p => p.bld.barracks, r: { bag: { spd60: 1 } } },
    { id: 'drill3', n: '校場升到 Lv3，解鎖第三隊', need: 3, cur: p => p.bld.drill, r: { tokens: 3 } },
    { id: 'win10', n: '累積打贏 10 場', need: 10, cur: p => p.wins || 0, r: { tokens: 5 } },
    { id: 'up1', n: '突破一位武將', need: 1, cur: p => Object.values(p.gens).some(g => g.up) ? 1 : 0, r: { coin: 500 } },
    { id: 'land10', n: '擁有 10 塊土地', need: 10, cur: p => p.land.length, r: { tokens: 5, bag: { bookL: 1 } } },
    { id: 'palace6', n: '主城府升到 Lv6', need: 6, cur: p => p.bld.palace, r: { tokens: 10, coin: 1000 } },
    { id: 'col10', n: '收集 10 位武將', need: 10, cur: p => Object.keys(p.gens).length, r: { tokens: 5 } },
    { id: 'col20', n: '收集 20 位武將', need: 20, cur: p => Object.keys(p.gens).length, r: { tokens: 10 } },
    { id: 'col30', n: '收集 30 位武將', need: 30, cur: p => Object.keys(p.gens).length, r: { tokens: 10, bag: { bookL: 2 } } },
    { id: 'col40', n: '收集 40 位武將', need: 40, cur: p => Object.keys(p.gens).length, r: { tokens: 20, bag: { bookL: 3 } } },
    { id: 'land20', n: '擁有 20 塊土地，稱霸一方', need: 20, cur: p => p.land.length, r: { tokens: 10, bag: { bookL: 2, spd60: 2 } } }
  ];
  /* 每日任務：每天 00:00（台灣時間）重置 */
  R.DQ = [
    { id: 'd_march', n: '出征 3 次', need: 3, key: 'march', r: { coin: 150 } },
    { id: 'd_win', n: '打贏 2 場', need: 2, key: 'win', r: { bag: { spd15: 1 } } },
    { id: 'd_build', n: '升級建築 1 次', need: 1, key: 'build', r: { coin: 100 } },
    { id: 'd_pull', n: '名將招募 1 次', need: 1, key: 'pull', r: { bag: { grain: 1 } } },
    { id: 'd_refill', n: '補兵 1 次', need: 1, key: 'refill', r: { bag: { bookS: 1 } } },
    { id: 'd_all', n: '領完上面 5 個每日任務', need: 5, key: '_got', r: { tokens: 3 } }
  ];
  const dqDay = (p, now) => { const d = R.day(now); if (!p.dq || p.dq.day !== d) p.dq = { day: d, c: {}, got: {} }; return p.dq; };
  R.dqAdd = (p, now, key, n) => { const q = dqDay(p, now); q.c[key] = (q.c[key] || 0) + (n || 1); };
  R.dqState = (p, now) => {
    const q = (p.dq && p.dq.day === R.day(now)) ? p.dq : { c: {}, got: {} };
    const got = Object.keys(q.got).filter(k => k !== 'd_all').length;
    return R.DQ.map(d => ({ q: d, cur: Math.min(d.need, d.key === '_got' ? got : (q.c[d.key] || 0)), done: !!q.got[d.id] }));
  };
  R.questState = p => R.QUESTS.map(q => ({ q, cur: Math.min(q.need, q.cur(p)), done: (p.quests || {})[q.id] === true }));
  R.giveReward = (p, r) => {
    if (r.coin) p.coin = (p.coin || 0) + r.coin;
    if (r.tokens) p.tokens += r.tokens;
    if (r.bag) { p.bag = p.bag || {}; for (const id in r.bag) p.bag[id] = (p.bag[id] || 0) + r.bag[id]; }
  };

  /* ================= 新玩家 ================= */
  R.newPlayer = (uid, alias, fac, home, now) => {
    const g = R.STARTER[fac].concat(['huaxiong', 'zhangjiao']), gens = {};
    g.forEach(id => gens[id] = { exp: 0, n: 1 });
    const bld = { palace: 3, farm: 2, lumber: 2, mine: 1, quarry: 1, store: 2, barracks: 2, drill: 2, wall: 1, strat: 0, relay: 1, spy: 0 };
    const tc = 2000 + bld.barracks * 1000;
    const squads = [0, 1, 2, 3, 4].map(i => ({ g: i === 0 ? R.STARTER[fac].slice() : [null, null, null], tr: i === 0 ? [tc, tc, tc] : [0, 0, 0], st: 'home', m: null, back: 0, ok: false }));
    return { uid, alias, fac, home, created: now, last: now, res: { 糧: 12000, 木: 12000, 鐵: 9000, 石: 8000 }, coin: 1000, tokens: 30, pity: 0, first10: true, bld, queue: [], gens, squads, land: [], starve: false, wins: 0, bag: { spd15: 2, bookS: 3, grain: 1 }, shop: null, daily: null, v: R.VERSION };
  };
  /** 選出生點：自己國家的勢力範圍內、沒人、附近也沒人的低等級格子 */
  R.pickHome = (fac, map, rnd) => {
    const taken = map.t || {}, cand = [];
    for (let r = 0; r < R.ROWS; r++) for (let c = 0; c < R.COLS; c++) {
      if (R.zone(c, r) !== fac || r < 2 || c < 2 || r > R.ROWS - 4 || c > R.COLS - 3) continue;
      const t = R.tile(c, r); if (t.city || t.lv > 4) continue;
      if (R.CITIES.some(k => R.hd([k.c, k.r], [c, r]) < 2)) continue;
      if (taken[R.key(c, r)]) continue;
      if (R.nbrs(c, r).some(([x, y]) => taken[R.key(x, y)])) continue;
      if (Object.keys(taken).some(k => taken[k].h && R.hd(R.unkey(k), [c, r]) < 3)) continue;
      cand.push([c, r]);
    }
    if (!cand.length) fail('這個國家的出生地已經滿了，換一國試試');
    return cand[Math.floor(rnd() * cand.length)];
  };

  /* ================= 賽季 ================= */
  R.SEASON_DAYS = 28;
  R.CITY_PTS = [0, 30, 60, 200];   // 縣城、郡城、洛陽（天下之中）
  R.SEASON_NAMES = ['群雄割據', '天下三分', '烽火連天', '逐鹿中原', '龍爭虎鬥', '赤壁風雲', '問鼎天下'];
  /** 個人賽季分數：每格土地 10 分，城池另外加分 */
  R.seasonScore = p => (p.land || []).reduce((a, k) => { const t = R.tile(...R.unkey(k)); return a + 10 + (t.city ? R.CITY_PTS[t.city.lv] : 0); }, 0);
  /** 排名獎勵 */
  R.rankReward = rank => rank === 1 ? { tokens: 50, coin: 5000, bag: { bookL: 3 } } : rank === 2 ? { tokens: 40, coin: 3500, bag: { bookL: 2 } } : rank === 3 ? { tokens: 30, coin: 2500, bag: { bookL: 2 } } : rank <= 10 ? { tokens: 20, coin: 1500, bag: { bookL: 1 } } : { tokens: 10, coin: 800 };
  R.NATION_REWARD = { tokens: 20, bag: { bookL: 2, spd60: 1 } };
  R.newSeason = (prev, now, days) => {
    const n = ((prev && prev.n) || 1) + (prev ? 1 : 0), d = days || (prev && prev.days) || R.SEASON_DAYS;
    return { id: 's' + n, n, name: `第${'一二三四五六七八九十'[n - 1] || n}季 · ${R.SEASON_NAMES[(n - 1) % R.SEASON_NAMES.length]}`, start: now, end: now + d * 864e5, days: d, speed: (prev && prev.speed) || 1, siegeAlways: !!(prev && prev.siegeAlways) };
  };
  /** 賽季結算：計分、發獎勵、重置土地與主城，回傳結果摘要。players 是 { uid: player } */
  R.settleSeason = (players, map, meta, now, rnd) => {
    const season = meta.season || R.newSeason(null, now);
    const list = Object.values(players).map(p => ({ p, score: R.seasonScore(p) })).sort((a, b) => b.score - a.score || (b.p.wins || 0) - (a.p.wins || 0));
    const nat = { wei: 0, shu: 0, wu: 0 };
    list.forEach(x => { nat[x.p.fac] = (nat[x.p.fac] || 0) + x.score; });
    const luo = (map.t || {})[R.key(LUO.c, LUO.r)];
    const winner = luo && !luo.h ? luo.f : Object.keys(nat).sort((a, b) => nat[b] - nat[a])[0];
    const top = list.slice(0, 10).map((x, i) => ({ r: i + 1, a: x.p.alias, f: x.p.fac, s: x.score }));
    const sum = { id: season.id, n: season.n || 1, name: season.name, end: now, winner, byLuo: !!(luo && !luo.h), nat, top, players: list.length };
    // 重置地圖：先清空，再幫每位玩家重新找出生點
    map.t = {};
    list.forEach((x, i) => {
      const p = x.p, rank = i + 1, rw = R.rankReward(rank), won = p.fac === winner;
      R.giveReward(p, rw); if (won) R.giveReward(p, R.NATION_REWARD);
      p.seasonNote = { id: season.id, name: season.name, rank, of: list.length, score: x.score, winner, won, byLuo: sum.byLuo, reward: rw, nation: won ? R.NATION_REWARD : null, nat, top: top.slice(0, 5), t: now };
      p.history = (p.history || []).concat([{ id: season.id, name: season.name, rank, score: x.score, won }]).slice(-12);
    });
    list.forEach(x => {
      const p = x.p, fresh = R.newPlayer(p.uid, p.alias, p.fac, [0, 0], now);
      const home = R.pickHome(p.fac, map, rnd);
      map.t[R.key(...home)] = { o: p.uid, f: p.fac, a: p.alias, h: 1 };
      const tc = R.troopCap(fresh);
      Object.assign(p, { home, last: now, res: fresh.res, bld: fresh.bld, queue: [], land: [], starve: false, done: [], dq: null, shop: null });
      p.squads = p.squads.map((s, i) => ({ g: s.g, tr: s.g.map(id => (i === 0 && id ? tc : 0)), st: 'home', m: null, back: 0, ok: false }));
      // 校場重置成 Lv2，只保留前兩隊的編成
      p.squads.forEach((s, i) => { if (i >= R.squadSlots(p)) { s.g = [null, null, null]; s.tr = [0, 0, 0]; } });
    });
    meta.history = (meta.history || []).concat([sum]).slice(-20);
    meta.season = R.newSeason(season, now, season.days);
    return sum;
  };

  /* ================= 玩家操作 =================
   * ctx：{ now, speed, season, uid, p, map, live, meta, others:{uid:player}, rnd, reports:[] }
   * 每個操作只改 ctx 裡的物件，由外層負責讀寫資料庫。 */
  const O = R.ops = {};
  const needP = ctx => { if (!ctx.p) fail('還沒建立角色'); return ctx.p; };
  const pay = (p, cost) => {
    const lack = Object.keys(cost).filter(k => p.res[k] < cost[k]);
    if (lack.length) fail(lack.join('、') + '不足');
    for (const k in cost) p.res[k] -= cost[k];
  };

  O.register = (ctx, a) => {
    if (ctx.p) fail('你已經有角色了');
    const alias = String(a.alias || '').trim(), fac = a.fac;
    if (!/^[^\s/.\\$#\[\]]{2,8}$/.test(alias)) fail('化名要 2 到 8 個字，不能有空白或符號');
    if (!R.CAPITALS[fac]) fail('請選擇國家');
    const meta = ctx.meta; meta.aliases = meta.aliases || {}; meta.count = meta.count || { wei: 0, shu: 0, wu: 0 };
    if (meta.aliases[alias]) fail('這個化名已經有人用了');
    const min = Math.min(...Object.values(meta.count));
    if (meta.count[fac] > min) fail(R.FAC_NAME[fac] + '目前人數較多，暫時鎖住了，請先加入人少的國家');
    const home = R.pickHome(fac, ctx.map, ctx.rnd);
    const p = R.newPlayer(ctx.uid, alias, fac, home, ctx.now);
    ctx.map.t = ctx.map.t || {};
    ctx.map.t[R.key(...home)] = { o: ctx.uid, f: fac, a: alias, h: 1 };
    meta.aliases[alias] = ctx.uid; meta.count[fac]++;
    ctx.p = p;
    return { home };
  };

  O.build = (ctx, a) => {
    const p = needP(ctx), id = a.id, B = R.BLD[id];
    if (!B) fail('沒有這個建築');
    if (p.queue.some(q => q.id === id)) fail('這個建築正在升級');
    if (p.queue.length >= R.QUEUE) fail('兩個建造佇列都在使用中');
    const lv = p.bld[id];
    if (lv >= R.bldMax(p, id)) fail(id === 'palace' ? '已達最高等級' : `要先把主城府升到 Lv${lv + 1}`);
    pay(p, R.bldCost(id, lv));
    const dur = Math.round(R.bldSec(id, lv) * 1000 / ctx.speed);
    p.queue.push({ id, to: lv + 1, start: ctx.now, end: ctx.now + dur });
    R.dqAdd(p, ctx.now, 'build');
    return { end: ctx.now + dur };
  };

  O.setSquad = (ctx, a) => {
    const p = needP(ctx), i = a.i | 0, g = (a.g || []).slice(0, 3);
    if (i < 0 || i >= R.squadSlots(p)) fail('這一隊還沒解鎖');
    const s = p.squads[i];
    if (s.st !== 'home') fail('部隊出征中，回城後才能調整');
    while (g.length < 3) g.push(null);
    const seen = new Set();
    g.forEach((id, j) => {
      if (!id) return;
      if (!p.gens[id]) fail('你還沒有這位武將');
      if (seen.has(id)) fail('同一位武將不能放兩次'); seen.add(id);
      p.squads.forEach((o, k) => { if (k !== i && o.g.includes(id)) fail(`${R.GEN[id].n} 已經在第${'一二三四五'[k]}隊`); });
    });
    // 換人時，那個位置的兵力保留給新武將；位置空了兵就退回兵營（不見了）
    g.forEach((id, j) => { if (!id) s.tr[j] = 0; });
    s.g = g;
    return {};
  };

  R.refillCost = (p, i) => {
    const s = p.squads[i], cap = R.troopCap(p);
    const need = s.g.reduce((a, id, j) => a + (id ? Math.max(0, cap - s.tr[j]) : 0), 0);
    return { need, 糧: Math.ceil(need * R.REFILL.糧), 木: Math.ceil(need * R.REFILL.木) };
  };
  O.refill = (ctx, a) => {
    const p = needP(ctx), i = a.i | 0, s = p.squads[i];
    if (!s || i >= R.squadSlots(p)) fail('這一隊還沒解鎖');
    if (s.st !== 'home') fail('部隊不在城內，不能補兵');
    const c = R.refillCost(p, i);
    if (!c.need) fail('兵力已經是滿的');
    pay(p, { 糧: c.糧, 木: c.木 });
    const cap = R.troopCap(p);
    s.g.forEach((id, j) => { if (id) s.tr[j] = cap; });
    p.refills = (p.refills || 0) + 1; R.dqAdd(p, ctx.now, 'refill');
    return { need: c.need };
  };

  O.march = (ctx, a) => {
    const p = needP(ctx), i = a.i | 0, s = p.squads[i], to = [a.to[0] | 0, a.to[1] | 0];
    if (!s || i >= R.squadSlots(p)) fail('這一隊還沒解鎖');
    if (s.st !== 'home') fail('這一隊已經出征了');
    if (!s.g[0]) fail('這一隊沒有主將');
    if (s.tr.reduce((x, y) => x + y, 0) < 100) fail('兵力太少，先補兵');
    if (to[0] < 0 || to[1] < 0 || to[0] >= R.COLS || to[1] >= R.ROWS) fail('目標超出地圖');
    const k = R.key(...to), own = (ctx.map.t || {})[k];
    if (own && own.o === p.uid) fail('這是你自己的土地');
    if (own && own.h) fail('對方主城要在攻城戰開放後才能進攻');
    if (own && own.f === p.fac) fail('不能攻擊同國的盟友');
    const t = R.tile(...to);
    if (t.city && !R.siegeOpen(ctx.now, ctx.season)) fail('城池只能在攻城時段進攻（週三、週六 21:00–21:30）');
    if (!R.frontier(p, ctx.map).has(k)) fail('只能進攻和你（或相連的同國盟友）領地相鄰的格子');
    if (p.land.length >= R.landMax(p)) fail(`土地已達上限 ${R.landMax(p)} 格，先升級主城府`);
    if (Object.values(ctx.live.m || {}).some(m => m.u === p.uid && m.ph === 'go' && m.to[0] === to[0] && m.to[1] === to[1])) fail('已經有部隊在前往這一格');
    const plan = R.marchPlan(p, i, to);
    pay(p, { 糧: plan.grain });
    const id = (ctx.now.toString(36) + Math.floor(ctx.rnd() * 1e6).toString(36));
    const t1 = ctx.now + Math.round(plan.sec * 1000 / ctx.speed), t2 = t1 + Math.round(plan.sec * 1000 / ctx.speed);
    ctx.live.m = ctx.live.m || {};
    ctx.live.m[id] = { id, u: p.uid, a: p.alias, f: p.fac, sq: i, lead: s.g[0], from: p.home, to, t0: ctx.now, t1, t2, ph: 'go', tr: plan.troops };
    s.st = 'out'; s.m = id; s.back = t2; s.ok = false;
    R.dqAdd(p, ctx.now, 'march');
    return { id, t1, t2, grain: plan.grain };
  };

  /** 推播通知：登記這台裝置的通知權杖，或關閉通知 */
  O.setPush = (ctx, a) => {
    const p = needP(ctx), t = String(a.token || '').slice(0, 400);
    p.push = p.push || [];
    if (a.off) { p.pushOff = true; return {}; }
    if (!t) fail('沒有拿到通知權限');
    p.push = [t].concat(p.push.filter(x => x !== t)).slice(0, 5); p.pushOff = false;
    return {};
  };
  /** 派部隊去駐守／埋伏自己的土地 */
  O.garrison = (ctx, a) => {
    const p = needP(ctx), i = a.i | 0, s = p.squads[i], to = [(a.to || [])[0] | 0, (a.to || [])[1] | 0], k = R.key(...to), amb = !!a.amb;
    if (!s || i >= R.squadSlots(p)) fail('這一隊還沒解鎖');
    if (s.st !== 'home') fail('這一隊不在城內');
    if (!s.g[0]) fail('這一隊沒有主將');
    if (s.tr.reduce((x, y) => x + y, 0) < 100) fail('兵力太少，先補兵');
    if (!p.land.includes(k)) fail('只能駐守自己的土地（主城不用駐守）');
    if (p.squads.some(o => o.st === 'gar' && o.at === k)) fail('這一格已經有部隊駐守了');
    if (amb && p.squads.filter(o => o.st === 'gar' && o.amb).length >= R.AMB_MAX) fail(`同時只能有 ${R.AMB_MAX} 隊埋伏，先撤回原本的埋伏`);
    const plan = R.marchPlan(p, i, to);
    pay(p, { 糧: plan.grain });
    s.st = 'gar'; s.at = k; s.amb = amb; s.m = null; s.back = 0; s.ok = false;
    s.arr = ctx.now + Math.round(plan.sec * 1000 / ctx.speed);
    if (!amb && ctx.map && ctx.map.t[k]) ctx.map.t[k].gd = 1;
    return { arr: s.arr, grain: plan.grain };
  };
  /** 撤回駐守／埋伏的部隊 */
  O.recall = (ctx, a) => {
    const p = needP(ctx), i = a.i | 0, s = p.squads[i];
    if (!s || s.st !== 'gar') fail('這一隊沒有在駐守');
    const k = s.at, ms = s.arr > ctx.now ? Math.max(1000, ctx.now - (s.arr - R.travelMs(p, i, k, ctx.speed))) : R.travelMs(p, i, k, ctx.speed);
    if (ctx.map && ctx.map.t[k] && ctx.map.t[k].o === p.uid) delete ctx.map.t[k].gd;
    R.sendHome(p, s, ctx.now, ms);
    return { back: s.back };
  };

  /** 部隊抵達：打仗、換地主、寫戰報。ctx.others 要放目標格原本的主人 */
  O.resolve = (ctx, a) => {
    const m = (ctx.live.m || {})[a.id];
    if (!m || m.ph !== 'go' || m.t1 > ctx.now) return { skip: true };
    const p = ctx.p; if (!p || p.uid !== m.u) return { skip: true };
    const s = p.squads[m.sq], k = R.key(...m.to), t = R.tile(...m.to);
    const ownR = (ctx.map.t || {})[k], foe = ownR ? ctx.others[ownR.o] : null;
    const A = R.squadUnits(p, m.sq);
    // 有駐守／埋伏：跟對方的部隊打；沒有：跟屯田兵（會隨對方城牆等級變強）打
    const gi = foe ? R.garAt(foe, k, ctx.now) : -1, gs = gi >= 0 ? foe.squads[gi] : null, amb = !!(gs && gs.amb);
    const D = gs ? R.squadUnits(foe, gi) : R.npcUnits(t.lv + (foe ? Math.floor((foe.bld.wall || 0) / 2) : 0), !!t.city, !!foe);
    const seed = Math.floor(ctx.rnd() * 2 ** 31);
    const b = R.battle(A, D, seed, { starveA: p.starve, starveD: gs ? foe.starve : false });
    // 兵力結算
    b.a.forEach(u => { const j = A.find(x => x.id === u.id).slot; s.tr[j] = u.end; });
    if (gs) b.d.forEach(u => { const j = D.find(x => x.id === u.id).slot; gs.tr[j] = u.end; });
    let taken = false, loot = null, chase = 0, stolen = null;
    if (b.win) {
      if (ownR && ownR.f === p.fac) { /* 抵達時已變盟友的地，不搶 */ }
      else if (p.land.length < R.landMax(p)) {
        if (foe) foe.land = foe.land.filter(x => x !== k);
        ctx.map.t[k] = { o: p.uid, f: p.fac, a: p.alias };
        p.land.push(k); taken = true;
      }
      if (gs) { R.sendHome(foe, gs, ctx.now, R.travelMs(foe, gi, k, ctx.speed)); if (!taken && ctx.map.t[k]) delete ctx.map.t[k].gd; }
      p.wins = (p.wins || 0) + 1; R.dqAdd(p, ctx.now, 'win');
      A.forEach(u => { const g = p.gens[u.id]; g.exp = (g.exp || 0) + 40 * t.lv * (gs ? 1.5 : 1); });
      loot = R.loot(t, ctx.rnd);
      p.coin = (p.coin || 0) + loot.coin; p.bag = p.bag || {};
      for (const id in loot.items) p.bag[id] = (p.bag[id] || 0) + loot.items[id];
    } else {
      A.forEach(u => { const g = p.gens[u.id]; g.exp = (g.exp || 0) + 10 * t.lv; });
      if (amb && !b.draw) {
        // 中了埋伏：被追殺折損兵力，資源也被搶走一部分
        s.tr = s.tr.map(x => { const d = Math.floor(x * R.AMB_CHASE); chase += d; return x - d; });
        stolen = {}; const cap = R.cap(foe);
        for (const r of RES) { const n = Math.min(R.AMB_STEAL_MAX, Math.floor(p.res[r] * R.AMB_STEAL)); if (n > 0) { p.res[r] -= n; foe.res[r] = Math.min(Math.max(cap, foe.res[r]), foe.res[r] + n); stolen[r] = n; } }
      }
    }
    if (gs) D.forEach(u => { const g = foe.gens[u.id]; if (g) g.exp = (g.exp || 0) + (b.win ? 10 : 30) * t.lv; });
    m.ph = 'back'; m.win = b.win; m.draw = b.draw;
    s.ok = true;
    const name = t.city ? t.city.name : `${t.terr} Lv${t.lv}`;
    const gar = gs ? { amb, a: foe.alias, f: foe.fac } : null;
    const rep = { t: ctx.now, kind: 'attack', tile: m.to, name, lv: t.lv, win: b.win, draw: b.draw, taken, rounds: b.rounds, a: b.a, d: b.d, foe: ownR ? { a: ownR.a, f: ownR.f } : null, log: b.log, seed, mid: m.id, loot, city: !!t.city, gar, chase, stolen };
    ctx.reports.push({ uid: p.uid, r: rep });
    if (foe && gs) ctx.reports.push({ uid: foe.uid, r: Object.assign({}, rep, { kind: 'defend', by: { a: p.alias, f: p.fac }, loot: null, dwin: !b.win && !b.draw }) });
    else if (foe && taken) ctx.reports.push({ uid: foe.uid, r: Object.assign({}, rep, { kind: 'lost', by: { a: p.alias, f: p.fac }, log: [] }) });
    return { win: b.win, taken, name, loot };
  };

  /** 清掉已經回城的行軍 */
  O.cleanLive = ctx => { let n = 0; for (const id in (ctx.live.m || {})) { const m = ctx.live.m[id]; if (m.ph === 'back' && m.t2 <= ctx.now) { delete ctx.live.m[id]; n++; } } return n; };

  O.recruit = (ctx, a) => {
    const p = needP(ctx), n = a.n === 10 ? 10 : 1, bn = R.BANNERS.find(b => b.id === a.b) || R.BANNERS[0];
    if (p.tokens < n) fail('招募令不足');
    p.tokens -= n;
    const out = [];
    for (let i = 0; i < n; i++) {
      let id;
      if (n === 10 && p.first10 && i === 9 && !out.some(x => R.GEN[x].s === 5)) { p.pity = R.PITY - 1; id = R.roll(p, ctx.rnd, false, bn.feat); }
      else id = R.roll(p, ctx.rnd, n === 10 && i === 9 && !out.some(x => R.GEN[x].s >= 4), bn.feat);
      out.push(id);
    }
    if (n === 10) p.first10 = false;
    p.pulls = (p.pulls || 0) + n; R.dqAdd(p, ctx.now, 'pull', n);
    const res = out.map(id => { const had = !!p.gens[id]; if (had) p.gens[id].n++; else p.gens[id] = { exp: 0, n: 1 }; return { id, dup: had }; });
    return { res, pity: p.pity, tokens: p.tokens };
  };

  /** 國家頻道：同國才看得到 */
  O.say = (ctx, a) => {
    const p = needP(ctx), x = String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!x) fail('請輸入內容');
    if (p.lastSay && ctx.now - p.lastSay < 3000) fail('發言太快了，等一下再說');
    p.lastSay = ctx.now;
    const c = ctx.chat; c.m = (c.m || []).concat([{ u: p.uid, a: p.alias, t: ctx.now, x }]).slice(-60);
    return {};
  };
  O.awaken = (ctx, a) => {
    const p = needP(ctx), g = p.gens[a.g];
    if (!g) fail('你還沒有這位武將');
    const up = g.up || 0;
    if (up >= R.UP_MAX) fail('已經突破到最高階');
    const need = R.UP_COST[up];
    if (R.soulsOf(g) < need) fail(`將魂不足，需要 ${need} 個（重複招募到同一位武將就會得到將魂）`);
    g.up = up + 1;
    return { g: a.g, up: g.up };
  };
  /** 偵查敵方玩家：要有密探所，花一點糧草 */
  R.SCOUT_GRAIN = 300;
  O.scout = (ctx, a) => {
    const p = needP(ctx), k = R.key(a.to[0] | 0, a.to[1] | 0), o = (ctx.map.t || {})[k];
    if (!p.bld.spy) fail('要先在主城蓋密探所');
    if (!o || o.o === p.uid) fail('這裡沒有可以偵查的敵人');
    const foe = ctx.others[o.o]; if (!foe) fail('找不到這位主公');
    pay(p, { 糧: R.SCOUT_GRAIN });
    const pw = foe.squads.map((s, i) => s.g[0] ? R.power(R.squadUnits(foe, i), foe.starve) : 0);
    const gi = R.garAt(foe, k, ctx.now), gs = gi >= 0 ? foe.squads[gi] : null;
    const gar = gs && !gs.amb ? { power: R.power(R.squadUnits(foe, gi), foe.starve), lead: gs.g[0], troops: gs.tr.reduce((x, y) => x + y, 0) } : null;
    return { tile: k, gar, alias: foe.alias, fac: foe.fac, land: foe.land.length, palace: foe.bld.palace, wall: foe.bld.wall, best: Math.max(0, ...pw), squads: pw.filter(Boolean).length, troops: R.troopsOf(foe), gens: Object.keys(foe.gens).length, starve: !!foe.starve, lead: (foe.squads[0] || {}).g ? foe.squads[0].g[0] : null };
  };
  O.claimDaily = (ctx, a) => {
    const p = needP(ctx), st = R.dqState(p, ctx.now).find(x => x.q.id === a.id);
    if (!st) fail('沒有這個每日任務');
    if (st.done) fail('今天已經領過了');
    if (st.cur < st.q.need) fail('任務還沒完成');
    dqDay(p, ctx.now).got[st.q.id] = true; R.giveReward(p, st.q.r);
    return { id: st.q.id, r: st.q.r };
  };
  O.claimQuest = (ctx, a) => {
    const p = needP(ctx), q = R.QUESTS.find(x => x.id === a.id);
    if (!q) fail('沒有這個目標');
    p.quests = p.quests || {};
    if (p.quests[q.id]) fail('這個目標的獎勵已經領過了');
    if (q.cur(p) < q.need) fail('目標還沒完成');
    p.quests[q.id] = true; R.giveReward(p, q.r);
    return { id: q.id, r: q.r };
  };
  O.setAvatar = (ctx, a) => {
    const p = needP(ctx);
    if (!p.gens[a.g]) fail('只能用已經擁有的武將當頭像');
    p.avatar = a.g; return { avatar: a.g };
  };
  R.RENAME_COST = 500;
  O.rename = (ctx, a) => {
    const p = needP(ctx), alias = String(a.alias || '').trim(), meta = ctx.meta;
    if (!/^[^\s/.\\$#\[\]]{2,8}$/.test(alias)) fail('化名要 2 到 8 個字，不能有空白或符號');
    if (alias === p.alias) fail('跟現在的化名一樣');
    meta.aliases = meta.aliases || {};
    if (meta.aliases[alias] && meta.aliases[alias] !== p.uid) fail('這個化名已經有人用了');
    const cost = (p.renamed || 0) ? R.RENAME_COST : 0;
    if ((p.coin || 0) < cost) fail(`改名需要 ${cost} 銅幣`);
    p.coin -= cost; p.renamed = (p.renamed || 0) + 1;
    delete meta.aliases[p.alias]; meta.aliases[alias] = p.uid;
    for (const k in (ctx.map.t || {})) if (ctx.map.t[k].o === p.uid) ctx.map.t[k].a = alias;
    p.alias = alias;
    return { alias, cost };
  };
  O.daily = ctx => {
    const p = needP(ctx), d = R.day(ctx.now);
    if (p.daily === d) fail('今天的補給已經領過了，明天再來');
    p.daily = d; p.tokens += R.DAILY.tokens; p.coin = (p.coin || 0) + R.DAILY.coin; p.bag = p.bag || {};
    for (const id in R.DAILY.items) p.bag[id] = (p.bag[id] || 0) + R.DAILY.items[id];
    return Object.assign({}, R.DAILY);
  };
  O.buy = (ctx, a) => {
    const p = needP(ctx), it = R.SHOP.find(x => x.id === a.id), n = Math.max(1, Math.min(10, a.n | 0 || 1));
    if (!it) fail('沒有這個商品');
    if (R.shopLeft(p, ctx.now, it.id) < n) fail('今天的購買次數用完了');
    const cost = it.price * n;
    if ((p.coin || 0) < cost) fail('銅幣不足');
    p.coin -= cost; const sh = shopDay(p, ctx.now); sh.bought[it.id] = (sh.bought[it.id] || 0) + n;
    if (it.id === 'token') p.tokens += n; else { p.bag = p.bag || {}; p.bag[it.id] = (p.bag[it.id] || 0) + n; }
    return { id: it.id, n, coin: p.coin };
  };
  O.useItem = (ctx, a) => {
    const p = needP(ctx), id = a.id, it = R.ITEMS[id], n = Math.max(1, Math.min(99, a.n | 0 || 1));
    if (!it) fail('沒有這個道具');
    p.bag = p.bag || {};
    if ((p.bag[id] || 0) < n) fail(it.n + '不夠');
    let out = {};
    if (it.min) {
      const q = p.queue[0]; if (!q) fail('建造佇列是空的，先去主城升級建築');
      q.end = Math.max(ctx.now, q.end - Math.round(it.min * 60000 * n / ctx.speed));
      out = { end: q.end, id: q.id };
    } else if (it.res) {
      p.res[it.res] += it.v * n; out = { res: it.res, v: it.v * n };
    } else if (it.exp) {
      const g = p.gens[a.g]; if (!g) fail('請選擇一位武將');
      const before = R.genLv(g.exp); if (before >= 50) fail('已經滿級了');
      g.exp = (g.exp || 0) + it.exp * n; p.books = (p.books || 0) + n; out = { g: a.g, from: before, to: R.genLv(g.exp) };
    }
    p.bag[id] -= n; if (!p.bag[id]) delete p.bag[id];
    if (it.min) R.settle(p, ctx.now, ctx.speed);
    return out;
  };

  if (typeof module === 'object' && module.exports) module.exports = R;
  else root.ZLR = R;
})(typeof window !== 'undefined' ? window : globalThis);
