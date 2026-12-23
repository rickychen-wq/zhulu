/* 《逐鹿》全服討伐：每晚 19:00～22:00，全服一起打同一個頭目，血量共用。星期幾就是哪一個，七個頭目七種打法。
 * 每人一天三次，出戰過的武將當天不能再上，所以要三隊不同的人。兵力固定、不會損兵。
 * 頭目有三個階段，血越少招式越多、也越痛，但「破綻」的加成也越大。
 * 打倒了，隔天的頭目升級（打得越輕鬆升越多）；沒打倒就降級。戰利品收集起來，全軍永久加成。
 *
 * 全服文件 world/boss＝{ day, k 哪個頭目, lv, n 幾個人的份, hp, max, u: { uid: { a, f, g 主將, d 總傷害, n 次數, b 最高一次 } }, log: 最近的攻擊, last: 最後一擊,
 *   end: 1＝已結算, nx 明天的等級, snap: { day, k, lv, win, max, n, last, top: 前十, s: { uid: [傷害, 名次] } } }。
 * 自己的進度 p.bz＝{ d 哪一天, n 打了幾次, g: { 武將: 1 }, dm 今天總傷害, t 拿到第幾階, kd 領過哪天的擊破獎, rd 領過哪天的排名獎, tr: { 頭目: 戰利品階級 } }。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, T = R.TAC, HOUR = 3600e3, fail = m => { throw new R.Err(m); }, hour = now => new Date(now + 8 * HOUR).getUTCHours();
  R.BZ = { open: 8, tries: 3, tr: 10000, h0: 19, h1: 22, log: 12, lvMax: 60 };
  const BZ = R.BZ;

  /* ================= 頭目的招式 ================= */
  const sk = (id, n, ic, pic, t, rate, d, fx) => { T['bz_' + id] = { n, ic, t, q: 'S', rate, fx, boss: 1, gear: 1, pic, d }; };
  sk('dz1', '酒池肉林', '酒', 'gushou', 'pas', 0, '每回合把打掉的兵補回自己身上', [{ w: 'round', k: 'st', to: 'me', s: 'leech', v: 0.45, n: 1 }]);
  sk('dz2', '縱兵劫掠', '掠', 'tuji', 'act', 0.7, '砍我方全體，士氣 -5', [{ k: 'dmg', to: 'ea', m: 0.62 }, { k: 'morale', to: 'e', v: -5 }]);
  sk('dz3', '火燒洛陽', '焚', 'fencheng', 'act', 0.55, '我方全體灼燒 2 回合', [{ k: 'st', to: 'ea', s: 'burn', v: 0.3, n: 2 }]);
  sk('dz4', '暴怒', '怒', 'paoxiao', 'pas', 0, '傷害 +25%，每回合攻擊兩次', [{ k: 'mod', to: 'me', s: 'dmg', v: 0.25, n: 9 }, { w: 'round', k: 'st', to: 'me', s: 'double', n: 1 }]);
  sk('lb1', '方天畫戟', '戟', 'yiqidangqian', 'pas', 0, '常常攻擊兩次，被打會反手一戟', [{ w: 'round', k: 'st', to: 'me', s: 'double', n: 1, p: 0.6 }, { w: 'hit', k: 'dmg', to: 'src', m: 0.45, p: 0.3 }]);
  sk('lb2', '人中呂布', '布', 'chongzhen', 'act', 0.65, '重砍一個人，必定會心', [{ k: 'dmg', to: 'e1', m: 1.3, crit: 1 }]);
  sk('lb3', '轅門射戟', '射', 'baibu', 'act', 0.45, '直接射我方主將，躲不掉也擋不住', [{ k: 'dmg', to: 'el', m: 1.15, sure: 1, el: 'arrow' }]);
  sk('lb4', '飛將', '飛', 'tuji', 'pas', 0, '會心 +25%、傷害 +15%、一定先動手', [{ k: 'mod', to: 'me', s: 'crit', v: 0.25, n: 9 }, { k: 'mod', to: 'me', s: 'dmg', v: 0.15, n: 9 }, { k: 'mod', to: 'me', s: 'spd', v: 40, n: 9 }]);
  sk('zj1', '五雷轟頂', '雷', 'luolei', 'act', 0.75, '兩道天雷，打我方兩人', [{ k: 'dmg', to: 'e2', m: 0.95, i: 1, el: 'thunder' }]);
  sk('zj2', '符水', '符', 'guagu', 'pas', 0, '每回合清掉自己兩個負面狀態，再套一層護盾', [{ w: 'round', k: 'cleanse', to: 'me', v: 2 }, { w: 'round', k: 'shield', to: 'me', m: 0.5, i: 1 }]);
  sk('zj3', '妖術惑人', '惑', 'fanjian', 'act', 0.5, '一個人陷入混亂，全體再挨一道雷', [{ k: 'st', to: 'er', s: 'confuse', n: 1 }, { k: 'dmg', to: 'ea', m: 0.45, i: 1, el: 'thunder' }]);
  sk('zj4', '黃天當立', '黃', 'jiedongfeng', 'cmd', 0, '開戰就下雨，我方士氣 -12，他的智力 +20%', [{ k: 'wx', s: 'rain' }, { k: 'morale', to: 'e', v: -12 }, { k: 'mod', to: 'me', s: 'int', v: 0.2, n: 9 }]);
  sk('wt1', '藤甲', '藤', 'tiebi', 'pas', 0, '兵刃傷害砍半，但碰到火特別痛', [{ k: 'mod', to: 'me', s: 'grd', v: -0.08, n: 9 }]);
  sk('wt2', '蠻象踐踏', '象', 'huchi', 'act', 0.62, '踩過我方全體，有人會嚇到（恐懼）', [{ k: 'dmg', to: 'ea', m: 0.6 }, { k: 'st', to: 'er', s: 'fear', n: 2, p: 0.5 }]);
  sk('wt3', '巨力', '力', 'ganglie', 'act', 0.5, '一拳打在一個人身上，可能暈眩', [{ k: 'dmg', to: 'e1', m: 1.5 }, { k: 'st', to: 'same', s: 'stun', n: 1, p: 0.45 }]);
  sk('wt4', '越戰越勇', '勇', 'sizhan', 'pas', 0, '每回合武力再加一截', [{ w: 'round', k: 'mod', to: 'me', s: 'atk', v: 0.07, n: 9, stack: 8 }]);
  sk('sm1', '韜光養晦', '晦', 'yinren', 'pas', 0, '前三回合幾乎打不動，第四回合起傷害 +40%', [{ k: 'mod', to: 'me', s: 'grd', v: -0.4, n: 3 }, { w: 'round', if: { r: [4, 4] }, k: 'mod', to: 'me', s: 'dmg', v: 0.4, n: 9 }]);
  sk('sm2', '反間', '間', 'fanjian', 'act', 0.62, '計策打一個人，可能讓他打自己人', [{ k: 'dmg', to: 'e1', m: 1.1, i: 1 }, { k: 'st', to: 'same', s: 'confuse', n: 1, p: 0.5 }]);
  sk('sm3', '狼顧', '狼', 'yiji', 'pas', 0, '我方每發動主動戰法，他有機會還手', [{ w: 'foeact', k: 'dmg', to: 'src', m: 0.5, i: 1, p: 0.45 }]);
  sk('sm4', '高平陵', '陵', 'bamen', 'pas', 0, '全體統率下降，每回合可能封住一個人的戰法', [{ k: 'mod', to: 'ea', s: 'def', v: -0.12, n: 9 }, { w: 'round', k: 'st', to: 'er', s: 'silence', n: 1, p: 0.6 }]);
  sk('cc1', '鐵索連舟', '索', 'tiebi', 'pas', 0, '每回合套一層厚護盾，但船連在一起，最怕火', [{ w: 'round', k: 'shield', to: 'me', m: 0.65 }]);
  sk('cc2', '八十萬大軍', '軍', 'wanjian', 'act', 0.72, '箭雨打我方全體', [{ k: 'dmg', to: 'ea', m: 0.64, el: 'arrow' }]);
  sk('cc3', '奉詔討逆', '詔', 'wangmei', 'pas', 0, '每回合可能讓一個人繳械，我方士氣 -3', [{ w: 'round', k: 'st', to: 'er', s: 'disarm', n: 1, p: 0.45 }, { w: 'round', k: 'morale', to: 'e', v: -3 }]);
  sk('cc4', '對酒當歌', '歌', 'guamu', 'pas', 0, '每過一回合，傷害再加 7%', [{ w: 'round', k: 'mod', to: 'me', s: 'dmg', v: 0.07, n: 9, stack: 8 }]);
  sk('zl1', '燭火', '燭', 'huoji', 'act', 0.62, '噴火燒我方全體，有人會持續灼燒', [{ k: 'dmg', to: 'ea', m: 0.55, i: 1, el: 'fire' }, { k: 'st', to: 'er', s: 'burn', v: 0.4, n: 2, p: 0.6 }]);
  sk('zl2', '寒息', '寒', 'shuiyan', 'act', 0.5, '凍住兩個人，可能動彈不得', [{ k: 'dmg', to: 'e2', m: 0.8, i: 1, el: 'water' }, { k: 'st', to: 'same', s: 'stun', n: 1, p: 0.3 }]);
  sk('zl3', '視為晝', '晝', 'jiedongfeng', 'pas', 0, '每回合瞪一個人，讓他恐懼', [{ w: 'round', k: 'st', to: 'er', s: 'fear', n: 1, p: 0.7 }]);
  sk('zl4', '逆鱗', '鱗', 'ganglie', 'pas', 0, '傷害 +20%，被打有機會反噬', [{ k: 'mod', to: 'me', s: 'dmg', v: 0.2, n: 9 }, { w: 'hit', k: 'dmg', to: 'src', m: 0.5, p: 0.3 }]);

  sk('ny1', '歲寒', '寒', 'shuiyan', 'pas', 0, '每回合寒氣逼人，有人可能被凍住', [{ w: 'round', k: 'st', to: 'er', s: 'stun', n: 1, p: 0.28 }, { k: 'mod', to: 'ea', s: 'spd', v: -12, n: 9 }]);
  sk('ny2', '獸吼', '吼', 'paoxiao', 'act', 0.6, '震得我方全體掉血、士氣 -4，有人會嚇到', [{ k: 'dmg', to: 'ea', m: 0.5 }, { k: 'morale', to: 'e', v: -4 }, { k: 'st', to: 'er', s: 'fear', n: 1, p: 0.5 }]);
  sk('ny3', '撲咬', '咬', 'huchi', 'act', 0.55, '撲到一個人身上，把打掉的兵補回自己', [{ k: 'dmg', to: 'e1', m: 1.45 }, { k: 'st', to: 'me', s: 'leech', v: 0.35, n: 2 }]);
  sk('ny4', '守歲', '歲', 'sizhan', 'pas', 0, '拖越久越兇：每過一回合，傷害再加 7%', [{ w: 'round', k: 'mod', to: 'me', s: 'dmg', v: 0.07, n: 9, stack: 8 }]);

  /* ================= 破綻的條件 ================= */
  const has = (...l) => ({ ids }) => l.some(x => ids.includes(x)), cnt = (tp, n) => ({ ids }) => ids.filter(x => R.GEN[x].tp === tp).length >= n, fac = (f, n) => ({ ids }) => ids.filter(x => R.GEN[x].f === f).length >= n;
  const kinds = (k, n) => ({ ids }) => ids.length === 3 && new Set(ids.map(x => R.GEN[x][k])).size >= n, tac = q => ({ A }) => A.some(u => u.tac.some(t => T[t.id] && T[t.id].fx.some(q)));
  const fire = tac(f => f.el === 'fire' || f.s === 'burn'), st = s => tac(f => f.k === 'st' && f.s === s && f.to !== 'me'), form = f => x => x.fm === f, no5 = ({ ids }) => ids.length === 3 && !ids.some(x => R.GEN[x].s === 5);

  /* ================= 七個頭目 =================
   * g 用哪位武將的立繪、at 地圖上的位置、st 武智統速、hp 血量倍率、weak 破綻 [條件文字, 加成, 判定, 短的文字]、loot 戰利品 [名稱, 加成的屬性, 說明] */
  const P = R.BOSS = {
    dongzhuo: { n: '董卓', t: '暴虐無道', w: 1, at: [20, 21], city: '長安', g: 'dongzhuo', tp: 'inf', terr: '城池', wx: 'sun', night: 1, form: 'fangyuan', st: [122, 66, 112, 70], pw: 1.02, hp: 1.1, gm: {}, sk: ['dz1', 'dz2', 'dz3', 'dz4'], say: '天下事在我！我今為之，誰敢不從？',
      tip: '他每回合都會把兵吸回來。讓他中毒，回血就少一半。', weak: [['貂蟬上場', 0.3, has('diaochan')], ['三人來自三個勢力', 0.2, kinds('f', 3), '三個勢力'], ['帶會「中毒」的戰法', 0.2, st('poison'), '會「中毒」']], loot: ['傳國玉璽', 'def', '全軍統率'] },
    lubu: { n: '呂布', t: '人中呂布', w: 2, at: [35, 20], city: '虎牢關', g: 'lubu', tp: 'cav', terr: '平原', wx: 'sun', night: 0, form: 'fengshi', st: [150, 36, 96, 112], pw: 0.92, hp: 0.9, gm: {}, sk: ['lb1', 'lb2', 'lb3', 'lb4'], say: '誰敢與我一戰？',
      tip: '他靠的是普通攻擊。繳了他的械，等於少掉一半傷害；智力很低，計策打起來特別痛。', weak: [['劉備、關羽、張飛上兩位', 0.3, ({ ids }) => ids.filter(x => ['liubei', 'guanyu', 'zhangfei'].includes(x)).length >= 2, '劉關張上兩位'], ['帶會「繳械」的戰法', 0.2, st('disarm'), '會「繳械」'], ['擺魚鱗陣', 0.15, form('yulin'), '魚鱗陣']], loot: ['赤兔馬鈴', 'atk', '全軍武力'] },
    zhangjiao: { n: '張角', t: '大賢良師', w: 3, at: [41, 14], city: '鉅鹿', g: 'zhangjiao', tp: 'arc', terr: '山地', wx: 'rain', night: 0, form: 'yanxing', st: [60, 130, 92, 84], pw: 0.92, hp: 0.95, gm: {}, sk: ['zj1', 'zj2', 'zj3', 'zj4'], say: '蒼天已死，黃天當立。',
      tip: '全部都是計策傷害，還會一直清掉自己身上的狀態。封住他的戰法最有用。', weak: [['三位都不是五星武將', 0.35, no5, '沒有五星武將'], ['帶會「技窮」的戰法', 0.2, st('silence'), '會「技窮」'], ['兩位以上騎兵', 0.15, cnt('cav', 2), '兩位騎兵']], loot: ['太平要術', 'int', '全軍智力'] },
    wutugu: { n: '兀突骨', t: '藤甲兵主', w: 4, at: [8, 43], city: '南中', g: 'wutugu', tp: 'inf', terr: '森林', wx: 'sun', night: 0, form: 'yulin', st: [134, 40, 104, 62], pw: 1.02, hp: 0.78, gm: { rw: 0.45, vfire: 0.7 }, sk: ['wt1', 'wt2', 'wt3', 'wt4'], say: '刀槍不入，誰傷得了我！',
      tip: '藤甲擋得住刀劍，擋不住火。', weak: [['帶「火系」戰法', 0.25, fire, '火系戰法'], ['諸葛亮上場', 0.25, has('zhugeliang')], ['兩位以上弓兵', 0.15, cnt('arc', 2), '兩位弓兵']], loot: ['藤甲', 'def', '全軍統率'] },
    simayi: { n: '司馬懿', t: '鷹視狼顧', w: 5, at: [18, 25], city: '五丈原', g: 'simayi', tp: 'inf', terr: '山地', wx: 'fog', night: 1, form: 'heyi', st: [70, 144, 104, 90], pw: 0.96, hp: 0.92, gm: {}, sk: ['sm1', 'sm2', 'sm3', 'sm4'], say: '忍，就是為了這一刻。',
      tip: '前三回合先疊加成、保命，第四回合他不忍了，你也別忍。', weak: [['諸葛亮或姜維上場', 0.3, has('zhugeliang', 'jiangwei'), '諸葛亮或姜維'], ['隊裡有蜀國也有吳國', 0.2, ({ ids }) => ['shu', 'wu'].every(f => ids.some(x => R.GEN[x].f === f)), '蜀吳聯手'], ['帶會「洞察」的戰法', 0.2, tac(f => f.k === 'st' && f.s === 'insight'), '會「洞察」']], loot: ['兵符', 'spd', '全軍速度'] },
    caocao: { n: '曹操', t: '橫槊賦詩', w: 6, at: [36, 33], city: '赤壁', g: 'caocao', tp: 'arc', terr: '河岸', wx: 'sun', night: 1, form: 'changshe', st: [126, 112, 106, 84], pw: 0.98, hp: 1.3, gm: { vfire: 0.6 }, sk: ['cc1', 'cc2', 'cc3', 'cc4'], say: '寧教我負天下人，休教天下人負我。',
      tip: '萬事俱備，只欠東風。', weak: [['周瑜或黃蓋上場', 0.3, has('zhouyu', 'huanggai'), '周瑜或黃蓋'], ['帶「火系」戰法', 0.2, fire, '火系戰法'], ['兩位以上吳國武將', 0.15, fac('wu', 2), '兩位吳國']], loot: ['青釭劍', 'atk', '全軍武力'] },
    zhulong: { n: '燭龍', t: '視為晝，瞑為夜', w: 0, at: [22, 8], city: '北境', g: 'zhulong', tp: 'cav', terr: '山地', wx: 'snow', night: 1, form: 'heyi', st: [120, 134, 110, 96], pw: 1.02, hp: 1.35, gm: {}, sk: ['zl1', 'zl2', 'zl3', 'zl4'], big: 1, say: '……',
      tip: '一週一次的大傢伙，血特別厚，獎勵也多一半。', weak: [['統御加起來 12 以下', 0.35, ({ ids }) => ids.length === 3 && R.costOf(ids) <= 12, '統御 12 以下'], ['騎兵、步兵、弓兵各一', 0.2, kinds('tp', 3), '三種兵種'], ['有湊成羈絆', 0.15, ({ ids }) => R.bondFx(ids).names.length > 0, '湊成羈絆']], loot: ['龍鱗', 'all', '全軍全屬性'] },
    // 年獸：活動期間（festival.js）取代當天的頭目，平常不會出現
    nian: { n: '年獸', t: '歲末之獸', w: 8, ev: 1, at: [37, 26], city: '洛陽郊外', g: 'nian', tp: 'inf', terr: '平原', wx: 'snow', night: 1, form: 'yulin', st: [140, 66, 112, 86], pw: 1.0, hp: 1.05, gm: {}, sk: ['ny1', 'ny2', 'ny3', 'ny4'], say: '吼——！',
      tip: '年獸怕紅色、火光和巨響。出戰前記得丟爆竹。', weak: [['吳國武將上場（紅色）', 0.2, fac('wu', 1), '吳國武將'], ['帶「火系」戰法（火光）', 0.25, fire, '火系戰法'], ['帶咆哮、擂鼓、落雷', 0.2, ({ A }) => A.some(u => u.tac.some(t => ['paoxiao', 'guwu', 'luolei', 'g_zhangfei', 'g_zhangjiao'].includes(t.id))), '咆哮、擂鼓、落雷']], loot: ['歲獸之角', 'all', '全軍全屬性'] }
  };
  R.BZ_IDS = Object.keys(P).sort((a, b) => (P[a].w || 7) - (P[b].w || 7));
  R.bzOpen = p => R.opn(p, 'boss') || R.trialTop(p) >= BZ.open;
  R.bzKey = day => { if (R.evAt && R.evAt(day)) return 'nian'; const w = new Date(day + 'T12:00:00Z').getUTCDay(); return R.BZ_IDS.find(k => P[k].w === w); };
  /** 這一刻是不是討伐時間 */
  R.bzLive = now => { const h = hour(now); return h >= BZ.h0 && h < BZ.h1; };
  /** 下一次開始／這一場結束的時間 */
  R.bzTimes = now => { const d = now + 8 * HOUR, z = d - d % (24 * HOUR) - 8 * HOUR, a = z + BZ.h0 * HOUR, b = z + BZ.h1 * HOUR; return now < b ? { from: a, to: b } : { from: a + 24 * HOUR, to: b + 24 * HOUR }; };

  /* ================= 血量與強度 ================= */
  /** 一個人的份：三次出戰大約打得完的血量 */
  R.bzShare = (k, lv) => Math.round(BZ.hp0 * P[k].hp * (1 + 0.075 * (lv - 1)) / 100) * 100;
  BZ.hp0 = 90000;
  /** 第幾階段（0、1、2）：剩 2/3 以上、1/3 以上、剩下的 */
  R.bzPhase = (hp, max) => { const x = hp / max; return x > 2 / 3 ? 0 : x > 1 / 3 ? 1 : 2; };
  const WK = [1, 1.25, 1.6];
  /** 頭目變成一個戰鬥單位 */
  R.bzUnit = (k, lv, ph, hp, max) => {
    const B = P[k], m = 1 + 0.03 * (lv - 1);
    return { id: B.g, boss: k, name: B.n, tp: B.tp, troops: hp, max: hp, fl: max, pw: Math.round(11500 * B.pw * (1 + 0.035 * (lv - 1))), atk: B.st[0] * m, int: B.st[1] * m, def: B.st[2] * m, spd: B.st[3] * (1 + (m - 1) * 0.4), dmg: ph === 2 ? 0.2 : 0, lv, slot: 0, gm: Object.keys(B.gm).length ? B.gm : undefined, tac: B.sk.slice(0, 2 + ph).map(id => ({ id: 'bz_' + id, lv: 10 })) };
  };
  /** 破綻：哪幾條成立、總共加多少傷害 */
  R.bzWeakOf = (k, ids, A, fm, ph) => { const c = { ids, A, fm }, l = P[k].weak.map(w => ({ t: w[0], s: w[3] || w[0], v: w[1] * WK[ph], ok: !!ids.length && !!w[2](c) })); return { l, v: l.reduce((a, x) => a + (x.ok ? x.v : 0), 0) }; };
  R.bzWeak = (p, k, g, fm, ph) => { const ids = g.filter(Boolean); return R.bzWeakOf(k, ids, ids.length ? R.trialUnits(p, ids, BZ.tr) : [], fm, ph); };
  /** 現在要打的這一關（跟試煉同一種格式） */
  R.bzStage = doc => {
    const B = P[doc.k], dead = doc.hp <= 0, ph = dead ? 2 : R.bzPhase(doc.hp, doc.max), hp = dead ? doc.max : doc.hp;
    return { bz: doc.k, n: 0, name: B.n, lv: doc.lv, tr: BZ.tr, form: B.form, terr: B.terr, wx: B.wx, night: B.night, ph, dead, E: [R.bzUnit(doc.k, doc.lv, ph, hp, doc.max)] };
  };
  R.bzMe = (p, now) => { const x = p.bz || {}, t = x.d === R.day(now); return { n: t ? x.n || 0 : 0, g: t ? x.g || {} : {}, dm: t ? x.dm || 0 : 0, t: t ? x.t || 0 : 0, kd: x.kd || '', rd: x.rd || '', tr: x.tr || {} }; };
  const book = (p, now) => { const x = p.bz = p.bz || {}, d = R.day(now); if (x.d !== d) { x.d = d; x.n = 0; x.g = {}; x.dm = 0; x.t = 0; } return x; };
  /** 今天出戰過的武將不能再上 */
  R.bzBan = (p, S, g, now) => { const u = R.bzMe(p, now).g, t = g.find(id => id && u[id]); return R.trialBan(p, S, g) || (t ? `${R.GEN[t].n} 今天已經出戰過了` : ''); };

  /* ================= 獎勵 ================= */
  /** 今天累積傷害達到「一個人的份」的幾成，當場就給 */
  R.BZ_TIER = [[0.25, { coin: 300, tp: 10 }], [0.6, { coin: 300, xt: 2 }], [1, { tokens: 1, tp: 10 }], [1.6, { bp: 1, xt: 2 }]];
  const big = (r, k) => { if (!P[k].big) return r; const o = {}; for (const x in r) o[x] = Math.ceil(r[x] * 1.5); return o; };
  R.bzKill = (k, lv) => P[k].ev ? { horn: 1, hb: 1, tokens: 1, coin: 400 + 30 * Math.min(20, lv) } : big({ tokens: 1, coin: 400 + 30 * Math.min(20, lv), xt: 2 }, k);
  R.BZ_LAST = { tokens: 2 };
  R.bzRank = (r, k) => big(r === 1 ? { tokens: 2, bp: 1, coin: 500 } : r <= 3 ? { tokens: 2, coin: 400 } : r <= 10 ? { tokens: 1, coin: 300 } : { coin: 200 }, k);
  /** 戰利品的階級：打倒幾級的頭目才有 */
  R.BZ_LOOT = [1, 5, 10];
  R.bzLoot = lv => R.BZ_LOOT.filter(x => lv >= x).length;
  /** 戰利品的永久加成：每一階 +1%（龍鱗是全屬性 +0.5%） */
  R.bzBuff = p => { const o = { atk: 0, int: 0, def: 0, spd: 0 }, t = (p.bz || {}).tr; if (!t) return o; for (const k in t) if (P[k]) { const s = P[k].loot[1]; if (s === 'all') for (const x in o) o[x] += 0.005 * t[k]; else o[s] += 0.01 * t[k]; } return o; };

  /* ================= 換日與結算 ================= */
  /** 明天升幾級：打得越輕鬆升越多（次數只用掉三分之一就打倒 +3），沒打倒就降 */
  R.bzStep = (o, used) => { const q = used / (BZ.tries * o.n), left = o.hp / o.max; return o.hp <= 0 ? (q <= 0.35 ? 3 : q <= 0.6 ? 2 : 1) : left > 0.5 ? -2 : -1; };
  const board = doc => Object.keys(doc.u).map(u => Object.assign({ u }, doc.u[u])).sort((a, b) => b.d - a.d || (a.u < b.u ? -1 : 1));
  R.bzBoard = board;
  function settle(o) {
    const l = board(o), win = o.hp <= 0; o.end = 1; o.nx = l.length ? Math.max(1, Math.min(BZ.lvMax, o.lv + R.bzStep(o, l.reduce((a, x) => a + x.n, 0)))) : o.lv;
    o.snap = { day: o.day, k: o.k, lv: o.lv, win, max: o.max, left: Math.max(0, o.hp), n: l.length, last: o.last || null, top: l.slice(0, 10).map(x => ({ u: x.u, a: x.a, f: x.f, g: x.g, d: x.d })), s: Object.fromEntries(l.map((x, i) => [x.u, [x.d, i + 1]])) };
  }
  /** 讀到文件先跑這個：過了 22:00 就結算，隔天換下一個頭目 */
  R.bzRoll = (doc, now) => {
    let o = doc && doc.day ? doc : null; const today = R.day(now);
    if (o && !o.end && (o.day < today || (o.day === today && hour(now) >= BZ.h1))) settle(o);
    // 活動臨時開或關：今天還沒有人動手，就直接換成該出現的那一個
    if (o && o.day === today && !o.end && !Object.keys(o.u).length && o.k !== R.bzKey(today)) { o.k = R.bzKey(today); o.max = o.hp = R.bzShare(o.k, o.lv) * o.n; delete o.an; }
    if (!o || o.day < today) { const k = R.bzKey(today), lv = o ? o.nx || o.lv : 1, n = o ? o.want || o.n : 1; o = { day: today, k, lv, n, hp: 0, max: 0, u: {}, log: [], want: n, snap: o ? o.snap || null : null, rev: o ? o.rev : 0 }; o.max = o.hp = R.bzShare(k, lv) * n; }
    return o;
  };
  /** 普查的時候更新「有幾個人在玩」：今天還沒有人動手就直接照新的人數算血量 */
  R.bzTidy = (doc, all, now) => {
    doc.want = Math.max(1, Object.values(all).filter(p => p && !p.ai && !p.ban && R.bzOpen(p) && now - (p.seen || p.last || 0) < 3 * 24 * HOUR).length);
    if (!Object.keys(doc.u).length && !doc.end && doc.n !== doc.want) { doc.n = doc.want; doc.max = doc.hp = R.bzShare(doc.k, doc.lv) * doc.n; }
    return doc;
  };

  /* ================= 出戰、領獎 ================= */
  /** 一場討伐的戰鬥。seed 固定結果就固定 */
  R.bzFight = (p, S, g, fm, seed, fast) => { const W = R.bzWeak(p, S.bz, g, fm, S.ph), A = R.trialUnits(p, g, S.tr); A.forEach(u => { u.dmg += W.v + (S.fc || 0) * R.EV.fcDmg; }); return R.battle(A, R.trialFoes(S), seed, Object.assign(R.trialOpt(S, fm), fast ? { fast: true } : null)); };
  /** 推演：平均能打多少傷害 */
  R.bzGuess = (p, S, g, fm, n, seed) => { const Q = Object.assign({}, S, { E: [Object.assign({}, S.E[0], { troops: S.E[0].fl, max: S.E[0].fl })] }); let d = 0, r = 0; for (let i = 0; i < n; i++) { const b = R.bzFight(p, Q, g, fm, (seed + i * 7919) >>> 0, true); d += b.d[0].start - b.d[0].end; r += b.rounds; } return { n, d: Math.round(d / n), r: r / n }; };
  O.boss = (ctx, a) => {
    const p = ctx.p, doc = ctx.bz, now = ctx.now; if (!p) fail('還沒建立角色'); if (!R.bzOpen(p)) fail(`通過百戰試煉第 ${BZ.open} 關就開放`); if (!R.bzLive(now) || doc.end) fail(`討伐時間是每晚 ${BZ.h0}:00 到 ${BZ.h1}:00`);
    const x = book(p, now); if (x.n >= BZ.tries) fail('今天的三次都打完了'); const S = R.bzStage(doc), g = [0, 1, 2].map(i => (a.g || [])[i] || null); S.fc = R.evFc(p, doc.k, a.fc, now); const why = R.bzBan(p, S, g, now); if (why) fail(why); if (a.fm && !p.forms.includes(a.fm)) fail('還沒學會這個陣形');
    const seed = Math.floor(ctx.rnd() * 2 ** 31), b = R.bzFight(p, S, g, a.fm, seed), real = b.d[0].start - b.d[0].end, kill = !S.dead && b.d[0].end <= 0; let dm = real;
    // 最後一擊：血只剩一點點也不會吃虧，傷害照「打滿血的他」來算
    if (kill) { const f = R.bzFight(p, Object.assign({}, S, { E: [Object.assign({}, S.E[0], { troops: doc.max, max: doc.max })] }), g, a.fm, seed, true); dm = Math.max(real, f.d[0].start - f.d[0].end); }
    const got = [], add = r => { R.giveReward(p, r); got.push(r); }, lead = g[0]; if (!S.dead) doc.hp = Math.max(0, doc.hp - real);
    x.n++; g.forEach(id => { if (id) { x.g[id] = 1; p.gens[id].exp = (p.gens[id].exp || 0) + 300; } }); x.dm += dm;
    const u = doc.u[p.uid] = doc.u[p.uid] || { d: 0, n: 0, b: 0 }; Object.assign(u, { a: p.alias, f: p.fac, g: lead }); u.d += dm; u.n++; u.b = Math.max(u.b, dm);
    if (kill) { doc.last = { u: p.uid, a: p.alias, f: p.fac, g: lead, t: now }; add(R.BZ_LAST); R.tally(p, 'kill'); if (ctx.notes) ctx.notes.push({ k: 'bosskill', uid: p.uid, a: p.alias, n: P[doc.k].n, us: Object.keys(doc.u) }); if (R.worldLog) R.worldLog(ctx, { k: 'boss', c: P[doc.k].n, lv: doc.lv, f: p.fac, a: p.alias, at: P[doc.k].at, n: Object.keys(doc.u).length }); }
    const share = doc.max / doc.n, fu = R.evBoss(p, doc.k, S.fc, dm / share, now); while (x.t < R.BZ_TIER.length && x.dm >= share * R.BZ_TIER[x.t][0]) add(R.BZ_TIER[x.t++][1]);
    doc.log = [{ t: now, u: p.uid, a: p.alias, f: p.fac, g: lead, d: dm, k: kill ? 1 : 0 }].concat(doc.log || []).slice(0, BZ.log); R.dqAdd(p, now, 'boss');
    return { bz: doc.k, dm, kill, dead: !!S.dead, hp: doc.hp, max: doc.max, tot: x.dm, share, tier: x.t, rank: board(doc).findIndex(y => y.u === p.uid) + 1, of: Object.keys(doc.u).length, left: BZ.tries - x.n, got, fu, fc: S.fc, exp: 300, win: kill, draw: !kill && b.draw, rounds: b.rounds, a: b.a, d: b.d, bt: R.packBattle(b, [a.fm || null, S.form], S) };
  };
  /** 有什麼可以領：{ kill: 擊破獎, rank: 排名獎 } */
  R.bzDue = (p, doc) => {
    const o = {}, x = p.bz || {}, s = doc && doc.snap; if (!doc) return o;
    if (doc.hp <= 0 && doc.last && doc.u[p.uid] && x.kd !== doc.day) o.kill = { day: doc.day, k: doc.k, lv: doc.lv }; else if (s && s.win && s.s[p.uid] && (x.kd || '') < s.day) o.kill = { day: s.day, k: s.k, lv: s.lv };
    if (s && s.s[p.uid] && (x.rd || '') < s.day) o.rank = { day: s.day, k: s.k, r: s.s[p.uid][1], of: s.n };
    return o;
  };
  O.bzClaim = ctx => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const o = R.bzDue(p, ctx.bz), x = book(p, ctx.now), out = {}; if (!o.kill && !o.rank) fail('沒有可以領的獎勵');
    if (o.kill) { const r = R.bzKill(o.kill.k, o.kill.lv), t = R.bzLoot(o.kill.lv); x.kd = o.kill.day; R.giveReward(p, r); x.tr = x.tr || {}; const up = t > (x.tr[o.kill.k] || 0); if (up) x.tr[o.kill.k] = t; out.kill = { k: o.kill.k, lv: o.kill.lv, r, loot: up ? t : 0 }; }
    if (o.rank) { const r = R.bzRank(o.rank.r, o.rank.k); if (o.rank.r === 1 && o.rank.of >= 3) R.tally(p, 'bz1'); x.rd = o.rank.day; R.giveReward(p, r); out.rank = { k: o.rank.k, n: o.rank.r, of: o.rank.of, r }; }
    return out;
  };
});
