/* 《逐鹿》兵器：104 件（神器 39、傳說 9、套裝 8×4、散件 24）、強化、詞條、鍛造、戰功商店。
 * 一件兵器：{ b 種類, l 強化等級, s 神器星數, x 詞條 [[屬性, 數值]…], f 連續失敗次數, k 上鎖 }；穿在武將的 gens[id].eq = [武器, 防具, 坐騎, 寶物]
 * 特效用跟戰法一樣的寫法（x_ 兵器本身、y_ 人器合一、z_ 套裝），引擎不用另外處理，說明也自動產生。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, T = R.TAC, fail = m => { throw new R.Err(m); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  R.SLOTS = ['w', 'a', 'm', 't']; R.SLOT_N = { w: '武器', a: '防具', m: '坐騎', t: '寶物' };
  /* 品質：b＝基本點數、x＝最多幾條詞條、melt＝分解得到的玄鐵 */
  R.GQ = [null, { n: '凡品', c: '#a3abb5', b: 4, x: 1, melt: 1 }, { n: '精良', c: '#74c47c', b: 6, x: 2, melt: 2 }, { n: '稀有', c: '#62aaf0', b: 8.5, x: 3, melt: 5 }, { n: '史詩', c: '#bb90ff', b: 10.5, x: 3, melt: 12 }, { n: '傳說', c: '#ffb454', b: 12, x: 3, melt: 30 }, { n: '神器', c: '#ff7f62', b: 13, x: 3, melt: 40 }];
  /* 百分比類的屬性（引擎裡的 gm） */
  R.GM = { atk: '武力', int: '智力', def: '統率', dmg: '造成的傷害', grd: '受到的傷害', crit: '會心率', heal: '治療效果', rate: '主動戰法發動率', chase: '追擊發動率', mi: '計策傷害', mw: '兵刃傷害', arrow: '箭矢傷害', fire: '火系傷害', thunder: '雷系傷害', water: '水系傷害', vfire: '受到的火系傷害' };
  R.gmText = m => Object.keys(m || {}).map(k => `${R.GM[k]} ${m[k] > 0 ? '+' : '-'}${Math.round(Math.abs(m[k]) * 1000) / 10}%`).join('、');
  const G = R.GEAR = {};
  const add = (id, s, q, n, st, art, o) => { G[id] = Object.assign({ id, s, q, n, st, art }, o); };
  const fx = (id, n, ic, list, t) => { T[id] = { n, ic, t: t || 'pas', q: 'S', fx: list, gear: 1 }; };

  /* ================= 神器：每位四、五星武將和張角各一件 =================
   * st＝[武, 智, 統, 速] 的比例；m＝誰裝都有的效果；最後一個參數＝本人裝上才有的「人器合一」 */
  const own = (g, s, n, ic, st, art, m, sig) => { const id = 's_' + g; add(id, s, 6, n, st, art, { own: g, m }); fx('y_' + g, n, ic, sig); };
  own('guanyu', 'w', '青龍偃月刀', '偃', [.75, 0, .25, 0], ['guandao', 'jade'], { mw: .08 }, [{ w: 'cast', k: 'dmg', to: 'e1', m: .85, crit: 1 }]);
  own('zhugeliang', 'w', '白羽扇', '羽', [0, .75, .25, 0], ['fan', 'silver'], { mi: .07 }, [{ k: 'mod', to: 'aa', s: 'grd', v: -.1, n: 6 }]);
  own('liubei', 'w', '雌雄雙股劍', '雙', [.4, .2, .4, 0], ['dual', 'gold'], { dmg: .04, grd: -.03 }, [{ w: 'round', k: 'heal', to: 'a1', m: .8 }]);
  own('caocao', 'w', '倚天劍', '倚', [.45, .25, .3, 0], ['sword', 'azure'], { crit: .06 }, [{ k: 'mod', to: 'aa', s: 'dmg', v: .08, n: 8 }]);
  own('simayi', 't', '冢虎印', '冢', [0, .6, .4, 0], ['seal', 'dark'], { grd: -.05 }, [{ w: 'foeact', k: 'dmg', to: 'src', m: .75, i: 1, p: .45 }]);
  own('sunquan', 'w', '紫電劍', '電', [.5, .15, .35, 0], ['sword', 'violet'], { dmg: .05 }, [{ k: 'mod', to: 'aa', s: 'crit', v: .1, n: 8 }]);
  own('zhouyu', 't', '赤焰琴', '琴', [0, .8, .2, 0], ['qin', 'fire'], { fire: .14 }, [{ k: 'st', to: 'ea', s: 'burn', v: .22, n: 3 }]);
  own('lubu', 'w', '方天畫戟', '畫', [.85, 0, .15, 0], ['ji', 'fire'], { mw: .09 }, [{ w: 'cast', k: 'st', to: 'ea', s: 'fear', n: 1, p: .4 }]);
  own('sunce', 'w', '霸王槍', '槊', [.75, 0, .25, 0], ['spear', 'fire'], { rate: .04 }, [{ w: 'cast', k: 'mod', to: 'me', s: 'dmg', v: .07, n: 8, stack: 5 }]);
  own('machao', 'w', '虎頭湛金槍', '湛', [.75, 0, .1, .15], ['spear', 'gold'], { dmg: .06 }, [{ k: 'mod', to: 'me', s: 'dmg', v: .28, n: 3 }]);
  own('guojia', 't', '天機策', '策', [0, .85, .15, 0], ['book', 'azure'], { mi: .07 }, [{ w: 'round', k: 'dmg', to: 'e1', m: .45, i: 1 }]);
  own('sunshangxiang', 'w', '鎏金弓', '鎏', [.7, 0, .15, .15], ['bow', 'gold'], { arrow: .12 }, [{ w: 'atk', k: 'dmg', to: 'same', m: .4, el: 'arrow', p: .45 }]);
  own('zhangliao', 'w', '黃龍鉤鐮刀', '鉤', [.7, 0, .3, 0], ['hook', 'gold'], { mw: .07 }, [{ w: 'cast', k: 'morale', to: 'e', v: -5 }]);
  own('zhaoyun', 'w', '龍膽亮銀槍', '銀', [.7, 0, .15, .15], ['spear', 'silver'], { chase: .06 }, [{ w: 'dodge', k: 'dmg', to: 'src', m: .9 }, { k: 'st', to: 'me', s: 'dodge', v: .08, n: 8 }]);
  own('ganning', 't', '錦帆鈴', '鈴', [.6, 0, .15, .25], ['bell', 'gold'], { mw: .06 }, [{ k: 'morale', to: 'e', v: -4 }, { k: 'mod', to: 'me', s: 'dmg', v: .25, n: 8, if: { night: 1 } }]);
  own('diaochan', 'a', '閉月霓裳', '霓', [0, .5, .3, .2], ['silk', 'rose'], { grd: -.05 }, [{ w: 'round', k: 'st', to: 'e1', s: 'confuse', n: 1, p: .14 }]);
  own('xiahoudun', 'a', '啖睛盔', '盔', [.3, 0, .7, 0], ['helm', 'azure'], { grd: -.05 }, [{ w: 'low', k: 'shield', to: 'me', m: 3 }, { w: 'low', k: 'st', to: 'me', s: 'insight', n: 3 }]);
  own('zhangfei', 'w', '丈八蛇矛', '矛', [.8, 0, .2, 0], ['snake', 'dark'], { mw: .07 }, [{ w: 'cast', k: 'st', to: 'e1', s: 'stun', n: 1, p: .25 }]);
  own('taishici', 'w', '穿雲弓', '雲', [.75, 0, .1, .15], ['bow', 'azure'], { arrow: .1 }, [{ w: 'cast', k: 'dmg', to: 'el', m: .6, el: 'arrow' }]);
  own('huangzhong', 'w', '萬石弓', '石', [.8, 0, .2, 0], ['bow', 'bronze'], { arrow: .1 }, [{ k: 'mod', to: 'me', s: 'rate', v: .15, n: 8 }]);
  own('dianwei', 'w', '雙鐵戟', '鐵', [.6, 0, .4, 0], ['twinji', 'dark'], { mw: .06 }, [{ w: 'round', k: 'st', to: 'me', s: 'taunt', n: 3, if: { r: [4, 4] } }, { w: 'round', k: 'mod', to: 'me', s: 'grd', v: -.2, n: 3, if: { r: [4, 4] } }]);
  own('xuchu', 'a', '虎衛鎧', '衛', [.35, 0, .65, 0], ['plate', 'gold'], { grd: -.055 }, [{ w: 'low', k: 'mod', to: 'me', s: 'atk', v: .4, n: 8 }]);
  own('weiyan', 'w', '子午刀', '午', [.75, 0, .25, 0], ['dao', 'violet'], { mw: .07 }, [{ w: 'cast', k: 'morale', to: 'e', v: -7 }]);
  own('jiangwei', 'w', '綠沉槍', '沉', [.45, .35, .2, 0], ['spear', 'jade'], { dmg: .05 }, [{ w: 'cast', k: 'heal', to: 'me', m: 1 }]);
  own('luxun', 't', '燎原火符', '燎', [0, .8, .2, 0], ['charm', 'fire'], { fire: .12 }, [{ w: 'cast', k: 'st', to: 'e1', s: 'burn', v: .4, n: 2 }]);
  own('lumeng', 't', '吳下書', '書', [.35, .35, .3, 0], ['book', 'bronze'], { chase: .06 }, [{ w: 'atk', k: 'st', to: 'same', s: 'silence', n: 1, p: .26 }]);
  own('dongzhuo', 'w', '七星刀', '星', [.7, .1, .2, 0], ['dagger', 'gold'], { dmg: .05 }, [{ w: 'low', k: 'mod', to: 'me', s: 'dmg', v: .35, n: 8 }]);
  own('caoren', 'a', '八門鎖甲', '甲', [.15, 0, .85, 0], ['plate', 'azure'], { grd: -.055 }, [{ k: 'shield', to: 'aa', m: .5 }]);
  own('zhanghe', 'w', '巧變槍', '巧', [.65, 0, .15, .2], ['spear', 'violet'], { chase: .06 }, [{ w: 'atk', k: 'dispel', to: 'same', v: 1, p: .3 }]);
  own('huangyueying', 'w', '諸葛連弩', '連', [0, .7, .3, 0], ['nu', 'bronze'], { mi: .06 }, [{ w: 'round', k: 'shield', to: 'a1', m: .45, i: 1 }]);
  own('yuanshao', 't', '四世玉璧', '璧', [.35, .3, .35, 0], ['jade', 'jade'], { arrow: .1 }, [{ w: 'cast', k: 'morale', to: 'a', v: 8 }]);
  own('huatuo', 't', '青囊書', '囊', [0, .75, .25, 0], ['scroll', 'jade'], { heal: .15 }, [{ w: 'round', k: 'cleanse', to: 'a1', v: 1, p: .45 }, { w: 'round', k: 'heal', to: 'a2', m: .35 }]);
  own('zhangjiao', 'w', '九節杖', '杖', [0, .8, .2, 0], ['staff', 'gold'], { thunder: .14 }, [{ w: 'cast', k: 'st', to: 'er', s: 'soak', n: 1, p: .6 }]);
  own('xiahouyuan', 'w', '疾風鷹弓', '鷹', [.7, 0, .1, .2], ['bow', 'azure'], { arrow: .1 }, [{ w: 'cast', k: 'mod', to: 'me', s: 'dmg', v: .08, n: 8, stack: 4 }]);
  own('zhenji', 't', '洛水琴', '洛', [0, .7, .3, 0], ['qin', 'azure'], { heal: .14 }, [{ w: 'round', k: 'shield', to: 'a1', m: .5, i: 1 }]);
  own('pangtong', 't', '鳳鳴鐵索', '鎖', [0, .85, .15, 0], ['chain', 'fire'], { fire: .14 }, [{ w: 'cast', k: 'mod', to: 'ea', s: 'def', v: -.06, n: 3 }]);
  own('xushu', 'w', '青萍劍', '萍', [.3, .55, .15, 0], ['sword', 'jade'], { mi: .06 }, [{ w: 'cast', k: 'dmg', to: 'e1', m: .55, i: 1 }]);
  own('lusu', 't', '盟約金匱', '匱', [.1, .4, .5, 0], ['scroll', 'fire'], { grd: -.05 }, [{ k: 'mod', to: 'aa', s: 'grd', v: -.06, n: 8 }]);
  own('xiaoqiao', 'w', '落英雙扇', '英', [0, .8, .2, 0], ['fan', 'rose'], { mi: .07 }, [{ w: 'cast', k: 'heal', to: 'a1', m: .7 }]);

  /* ================= 傳說：誰裝都有完整效果 ================= */
  const leg = (id, s, n, ic, st, art, m, list) => { add(id, s, 5, n, st, art, { m, x: list ? 'x_' + id : null }); if (list) fx('x_' + id, n, ic, list); };
  leg('chitu', 'm', '赤兔', '兔', [.35, 0, 0, .65], ['horse', 'fire'], { mw: .05 }, [{ k: 'st', to: 'me', s: 'first', n: 2 }]);
  leg('dilu', 'm', '的盧', '盧', [0, .2, .3, .5], ['horse', 'silver'], { grd: -.02 }, [{ w: 'low', k: 'st', to: 'me', s: 'dodge', v: .6, n: 2 }]);
  leg('jueying', 'm', '絕影', '影', [.2, .2, 0, .6], ['horse', 'dark'], { chase: .04 }, [{ k: 'st', to: 'me', s: 'dodge', v: .12, n: 8 }]);
  leg('zhaohuang', 'm', '爪黃飛電', '飛', [.2, 0, .3, .5], ['horse', 'gold'], { rate: .02 }, [{ k: 'mod', to: 'aa', s: 'spd', v: 10, n: 8 }], 'cmd');
  leg('yuxi', 't', '傳國玉璽', '璽', [.3, .3, .4, 0], ['seal', 'gold'], { dmg: .02 }, [{ k: 'mod', to: 'aa', s: 'dmg', v: .06, n: 8 }]);
  leg('mengde', 't', '孟德新書', '德', [.3, .4, .3, 0], ['book', 'gold'], { rate: .07 }, null);
  leg('dunjia', 't', '遁甲天書', '遁', [0, .7, .3, 0], ['scroll', 'violet'], { mi: .03 }, [{ w: 'round', k: 'st', to: 'e1', s: 'silence', n: 1, p: .16 }]);
  leg('yeming', 't', '夜明珠', '明', [.2, .4, .4, 0], ['pearl', 'azure'], { heal: .06 }, [{ k: 'st', to: 'me', s: 'insight', n: 3 }, { w: 'round', k: 'cleanse', to: 'a1', v: 1, p: .35 }]);
  leg('tengjia', 'a', '藤甲', '藤', [.1, 0, .9, 0], ['vest', 'jade'], { grd: -.12, vfire: .35 }, null);

  /* ================= 套裝：8 套，每套固定在一種地形掉 ================= */
  R.SETS = {
    hubao: { n: '虎豹騎', at: '平原', p: ['虎豹長槊', '虎豹重鎧', '虎豹戰馬', '虎豹令'], a: [['spear', 'bronze'], ['plate', 'bronze'], ['horse', 'bronze'], ['tally', 'bronze']], w: [[.75, 0, .25, 0], [.25, 0, .75, 0], [.35, 0, .15, .5], [.6, 0, .4, 0]], two: { st: [0, 0, 0, 12], m: { dmg: .02 } }, four: [{ k: 'mod', to: 'me', s: 'dmg', v: .18, n: 2 }], ic: '豹' },
    xianzhen: { n: '陷陣營', at: '山地', p: ['陷陣大刀', '陷陣鐵甲', '陷陣黑馬', '陷陣戰旗'], a: [['dao', 'dark'], ['plate', 'dark'], ['horse', 'dark'], ['flag', 'dark']], w: [[.6, 0, .4, 0], [.1, 0, .9, 0], [.2, 0, .4, .4], [.3, 0, .7, 0]], two: { m: { grd: -.03 } }, four: [{ w: 'hit', k: 'dmg', to: 'src', m: .6, p: .3 }], ic: '陷' },
    xiandeng: { n: '先登弩', at: '森林', p: ['先登強弩', '先登輕甲', '先登快馬', '先登箭囊'], a: [['nu', 'jade'], ['vest', 'bronze'], ['horse', 'jade'], ['quiver', 'bronze']], w: [[.8, 0, .2, 0], [.3, 0, .6, .1], [.3, 0, .1, .6], [.7, 0, .3, 0]], two: { m: { crit: .06 } }, fourM: { arrow: .11 }, ic: '弩' },
    bazhen: { n: '八陣', at: '城池', p: ['八陣羽扇', '八陣道袍', '八陣木馬', '八陣圖卷'], a: [['fan', 'azure'], ['robe', 'azure'], ['horse', 'azure'], ['disc', 'azure']], w: [[0, .75, .25, 0], [0, .3, .7, 0], [0, .35, .2, .45], [0, .7, .3, 0]], two: { m: { mi: .035 } }, fourM: { mi: .06, rate: .025 }, ic: '卦' },
    qingnang: { n: '青囊', at: '河岸', p: ['青囊藥杖', '青囊布衣', '青囊白鹿', '青囊藥箱'], a: [['staff', 'jade'], ['robe', 'jade'], ['deer', 'silver'], ['box', 'jade']], w: [[0, .7, .3, 0], [0, .3, .7, 0], [0, .3, .3, .4], [0, .6, .4, 0]], two: { m: { heal: .15 } }, four: [{ w: 'round', k: 'heal', to: 'a1', m: .45 }], ic: '藥' },
    tiebi: { n: '鐵壁', at: '丘陵', p: ['鐵壁長戈', '鐵壁重甲', '鐵壁青牛', '鐵壁盾符'], a: [['ge', 'silver'], ['plate', 'silver'], ['ox', 'dark'], ['shield', 'silver']], w: [[.5, 0, .5, 0], [0, .1, .9, 0], [.1, 0, .6, .3], [.1, .1, .8, 0]], two: { m: { def: .05 } }, four: [{ k: 'shield', to: 'aa', m: .42 }], ic: '盾' },
    yexing: { n: '夜行', at: '夜晚', p: ['夜行短刃', '夜行黑衣', '夜行烏騅', '夜行面具'], a: [['dagger', 'violet'], ['robe', 'dark'], ['horse', 'violet'], ['mask', 'violet']], w: [[.7, .1, .1, .1], [.3, 0, .6, .1], [.3, 0, .1, .6], [.6, .1, .3, 0]], two: { m: { chase: .07 } }, four: [{ k: 'mod', to: 'me', s: 'dmg', v: .15, n: 8, if: { night: 1 } }, { k: 'mod', to: 'me', s: 'dmg', v: .04, n: 8, tag: 'b' }], ic: '夜' },
    junhun: { n: '軍魂', at: '農田', p: ['軍魂戰斧', '軍魂戰袍', '軍魂赤馬', '軍魂戰鼓'], a: [['axe', 'fire'], ['robe', 'fire'], ['horse', 'rose'], ['drum', 'fire']], w: [[.7, 0, .3, 0], [.2, .1, .7, 0], [.3, 0, .3, .4], [.3, .3, .4, 0]], two: { fx: [{ k: 'morale', to: 'a', v: 7 }] }, four: [{ k: 'mod', to: 'aa', s: 'dmg', v: .035, n: 8 }, { w: 'cast', k: 'morale', to: 'e', v: -2 }], ic: '魂' }
  };
  for (const k in R.SETS) { const S = R.SETS[k]; S.id = k; R.SLOTS.forEach((s, i) => add(`${k}_${s}`, s, 4, S.p[i], S.w[i], S.a[i], { set: k })); if (S.four) fx('z_' + k, S.n, S.ic, S.four); if (S.two.fx) fx('zz_' + k, S.n, S.ic, S.two.fx); }

  /* ================= 散件 ================= */
  const W = [.8, 0, .2, 0], I = [0, .8, .2, 0];
  [['w', 1, '環首刀', W, ['dao', 'iron']], ['w', 1, '竹骨扇', I, ['fan', 'iron']], ['w', 2, '鐵脊矛', W, ['spear', 'iron']], ['w', 2, '檀木扇', I, ['fan', 'bronze']], ['w', 3, '百煉刀', W, ['dao', 'azure']], ['w', 3, '星紋扇', I, ['fan', 'violet']],
    ['a', 1, '皮甲', [.1, 0, .9, 0], ['vest', 'iron']], ['a', 1, '布袍', [0, .3, .7, 0], ['robe', 'iron']], ['a', 2, '鐵札甲', [.1, 0, .9, 0], ['plate', 'iron']], ['a', 2, '儒袍', [0, .3, .7, 0], ['robe', 'silver']], ['a', 3, '明光鎧', [.15, 0, .85, 0], ['plate', 'rose']], ['a', 3, '雲紋袍', [0, .35, .65, 0], ['robe', 'violet']],
    ['m', 1, '駑馬', [.2, 0, .3, .5], ['horse', 'iron']], ['m', 1, '青騾', [0, .2, .3, .5], ['ox', 'iron']], ['m', 2, '河曲馬', [.25, 0, .25, .5], ['horse', 'bronze2']], ['m', 2, '灰駿', [0, .25, .25, .5], ['horse', 'silver2']], ['m', 3, '大宛馬', [.35, 0, .1, .55], ['horse', 'rose2']], ['m', 3, '青海驄', [0, .35, .1, .55], ['horse', 'azure2']],
    ['t', 1, '木符', [.6, 0, .4, 0], ['tally', 'iron']], ['t', 1, '竹簡', [0, .6, .4, 0], ['scroll', 'iron']], ['t', 2, '銅虎符', [.6, 0, .4, 0], ['tally', 'gold']], ['t', 2, '兵書殘頁', [0, .6, .4, 0], ['book', 'iron']], ['t', 3, '玉令', [.6, 0, .4, 0], ['tally', 'jade']], ['t', 3, '星盤', [0, .6, .4, 0], ['disc', 'gold']]
  ].forEach(([s, q, n, st, art], i) => add('c' + i, s, q, n, st, art, {}));
  R.GEAR_IDS = Object.keys(G);
  const LOOSE = q => R.GEAR_IDS.filter(b => G[b].q === q && !G[b].set);

  /* ================= 數值 ================= */
  R.GEAR_LV = 15; R.GEAR_MAX = 150; R.STAR_MAX = 5;
  const starK = s => s >= 7 ? 1.9 : s >= 6 ? 1.5 : 1 + 0.05 * ((s || 1) - 1), ownK = s => s >= 7 ? 1.5 : s >= 6 ? 1.12 : 0.5 + 0.06 * (s || 1); R.ownK = ownK;
  /** 一件兵器的四圍加成 */
  R.gearStat = it => { const B = G[it.b], v = R.GQ[B.q].b * (1 + 0.05 * (it.l || 0)) * (B.own ? starK(it.s) : 1); return B.st.map(x => Math.round(v * x * 10) / 10); };
  /* 詞條：前四個是固定數值，其他是百分比 */
  R.AFF = { atk: [2, 5], int: [2, 5], def: [2, 5], spd: [3, 7], crit: [.012, .03], dmg: [.007, .018], grd: [-.018, -.007], heal: [.03, .08], rate: [.008, .02], chase: [.015, .035], mi: [.008, .02], mw: [.008, .02] };
  R.AFF_N = Object.assign({}, R.GM, { atk: '武力', int: '智力', def: '統率', spd: '速度' });
  const FLAT = { atk: 0, int: 1, def: 2, spd: 3 }, AQ = [0, .5, .65, .8, 1, 1.1, 1.2];
  R.affText = ([k, v]) => k in FLAT ? `${R.AFF_N[k]} +${v}` : `${R.AFF_N[k]} ${v > 0 ? '+' : '-'}${Math.round(Math.abs(v) * 1000) / 10}%`;
  const rollAff = (it, rnd, ban) => { const have = new Set((it.x || []).map(x => x[0]).concat(ban || [])), ks = Object.keys(R.AFF).filter(k => !have.has(k)), k = ks[Math.floor(rnd() * ks.length)], [a, b] = R.AFF[k], v = (a + (b - a) * rnd()) * AQ[G[it.b].q]; return [k, k in FLAT ? Math.max(1, Math.round(v * 10) / 10) : Math.round(v * 1000) / 1000 || (v > 0 ? .001 : -.001)]; };
  /** 詞條有多好（0～1），用來顯示顏色 */
  R.affGood = (b, [k, v]) => { const [a, c] = R.AFF[k].map(x => x * AQ[G[b].q]), lo = Math.min(Math.abs(a), Math.abs(c)), hi = Math.max(Math.abs(a), Math.abs(c)); return clamp((Math.abs(v) - lo) / Math.max(1e-6, hi - lo), 0, 1); };
  R.gearN = p => Object.keys(p.gear || {}).length;
  /** 誰穿著這一件 */
  R.gearOwner = (p, id) => Object.keys(p.gens).find(g => (p.gens[g].eq || []).includes(id)) || null;
  /** 一位武將身上全部兵器的加成：{ st, m, tac:[[戰法, 等級]…], sets:{套裝:件數}, sig 有沒有人器合一, items } */
  R.gearOf = (p, gid) => {
    const g = (p.gens || {})[gid], eq = (g && g.eq) || [], st = [0, 0, 0, 0], m = {}, tac = [], sets = {}, items = []; let sig = null;
    const mix = (o, k) => { for (const x in o || {}) m[x] = (m[x] || 0) + o[x] * (k || 1); };
    for (const id of eq) {
      const it = id && p.gear && p.gear[id]; if (!it || !G[it.b]) continue; const B = G[it.b], sk = B.own ? ownK(it.s) : 1; items.push(it);
      R.gearStat(it).forEach((v, i) => { st[i] += v; }); mix(B.m, sk); if (B.x) tac.push([B.x, 10]); if (B.own === gid) { sig = it; tac.push(['y_' + gid, (it.s || 1) * 2]); } if (it.s >= 6) tac.push(...R.godTac(it.b, it.s)); if (B.set) sets[B.set] = (sets[B.set] || 0) + 1;
      for (const [k, v] of it.x || []) if (k in FLAT) st[FLAT[k]] += v; else m[k] = (m[k] || 0) + v;
    }
    for (const k in sets) { const S = R.SETS[k]; if (sets[k] >= 2) { if (S.two.st) S.two.st.forEach((v, i) => { st[i] += v; }); mix(S.two.m); if (S.two.fx) tac.push(['zz_' + k, 10]); } if (sets[k] >= 4) { mix(S.fourM); if (S.four) tac.push(['z_' + k, 10]); } }
    return { st, m, tac, sets, sig, items };
  };
  /** 套裝效果的文字 */
  R.setText = (k, n) => { const S = R.SETS[k]; return n === 2 ? [S.two.st ? S.two.st.map((v, i) => v ? `${['武力', '智力', '統率', '速度'][i]} +${v}` : '').filter(Boolean).join('、') : '', R.gmText(S.two.m), S.two.fx ? R.tacText('zz_' + k, 10).replace(/。$/, '') : ''].filter(Boolean).join('、') : [R.gmText(S.fourM), S.four ? R.tacText('z_' + k, 10).replace(/。$/, '') : ''].filter(Boolean).join('、'); };
  /** 評分：給「一鍵換裝」和排序用。mage＝智力型武將 */
  R.gearScore = (it, gid) => {
    const B = G[it.b], s = R.gearStat(it), mage = gid ? R.GEN[gid].st[1] > R.GEN[gid].st[0] : null, w = mage === null ? [1, 1, 1, .5] : mage ? [.15, 1, .8, .35] : [1, .15, .8, .35]; let v = s.reduce((a, x, i) => a + x * w[i], 0);
    for (const [k, y] of it.x || []) v += k in FLAT ? y * w[FLAT[k]] : Math.abs(y) * 110 * ((mage && k === 'mw') || (mage === false && k === 'mi') ? .2 : 1);
    for (const k in B.m || {}) v += Math.abs(B.m[k]) * 60; if (B.x) v += 8; if (B.own && B.own === gid) v += 30; return v;
  };

  /* ================= 取得 ================= */
  R.rollAff = rollAff;
  /** 放進兵器庫；滿了就直接分解成玄鐵（must：花錢標到的，滿了也要給） */
  R.addGear = (p, b, must) => { p.gear = p.gear || {}; (p.gk = p.gk || {})[b] = 1; if (!must && R.gearN(p) >= R.GEAR_MAX) { p.xt = (p.xt || 0) + R.GQ[G[b].q].melt; return null; } p.gn = (p.gn || 0) + 1; const id = 'e' + p.gn.toString(36), it = { b, l: 0 }; if (G[b].own) it.s = 1; p.gear[id] = it; return id; };
  const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
  R.setAt = terr => Object.keys(R.SETS).find(k => R.SETS[k].at === terr);
  R.CITY_LEG = 0.05;      // 破城那一刻抽到傳說的機率（縣城、郡城、洛陽都一樣），沒抽中就給一件八陣
  /** 打贏一塊地掉什麼兵器。o：{ lv, terr, city, night, raid } */
  R.gearDrop = (o, rnd) => {
    if (o.city) return rnd() < R.CITY_LEG ? pick(LOOSE(5), rnd) : `bazhen_${pick(R.SLOTS, rnd)}`;
    if (rnd() > (o.raid ? 0.5 : 0.22 + o.lv * 0.035) * (o.lucky || 1)) return null;
    const x = rnd(), L = o.lv, s = L >= 8 ? .3 : L >= 6 ? .16 : L >= 5 ? .06 : 0, r = L >= 6 ? .6 : L >= 4 ? .35 : L >= 3 ? .12 : .03;
    if (x < s) return `${o.night && rnd() < 0.4 ? 'yexing' : R.setAt(o.terr) || 'hubao'}_${pick(R.SLOTS, rnd)}`;
    return pick(LOOSE(x < s + r ? 3 : x < s + r + .45 || L >= 6 ? 2 : 1), rnd);
  };

  /* ================= 強化、詞條、鍛造 ================= */
  R.gearUpCost = it => { const l = it.l || 0, q = G[it.b].q; return { coin: Math.round((30 + 26 * l) * (0.6 + q * 0.2)), 鐵: Math.round(900 * Math.pow(1.26, l) * (0.6 + q * 0.2) / 100) * 100, xt: l >= 10 ? (l - 9) * 2 : 0 }; };
  /** 成功率：+5 以前必成；失敗不掉級，每失敗一次下次多 12% */
  R.gearRate = it => { const l = it.l || 0; return l < 5 ? 1 : Math.min(1, [.9, .85, .8, .75, .7, .6, .55, .5, .45, .4][l - 5] + (it.f || 0) * 0.12); };
  R.AFF_AT = [5, 10, 15];
  R.affSlots = it => Math.min(R.GQ[G[it.b].q].x, R.AFF_AT.filter(l => (it.l || 0) >= l).length);
  R.RE_COST = { coin: 300, xt: 3 };
  R.STAR_COST = [0, 15, 20, 25, 30];
  R.FORGE = { 6: { bp: 30, xt: 20, 鐵: 60000, coin: 1200 }, 5: { bp: 20, xt: 50, 鐵: 60000, coin: 2000 }, 4: { bp: 0, xt: 30, 鐵: 30000, coin: 800 } };
  R.meltGain = it => { const B = G[it.b]; let xt = R.GQ[B.q].melt; for (let l = 10; l < (it.l || 0); l++) xt += l - 9; const bp = B.own ? Math.floor(R.STAR_COST.slice(1, it.s || 1).reduce((a, b) => a + b, 30) * 0.5) : 0; let coin = 0; for (let l = 0; l < (it.l || 0); l++) coin += Math.round(R.gearUpCost({ b: it.b, l }).coin * 0.4); return { xt, bp, coin }; };
  const needP = ctx => { if (!ctx.p) fail('還沒建立角色'); return ctx.p; };
  const needI = (p, id) => { const it = (p.gear || {})[id]; if (!it) fail('找不到這件兵器'); return it; };
  const busy = (p, g) => p.squads.some(s => s.st !== 'home' && s.g.includes(g));
  const free = (p, id) => { const o = R.gearOwner(p, id); if (o && busy(p, o)) fail(`${R.GEN[o].n}穿著這一件出征中，回城後才能動`); return o; };
  const pay = (p, c) => { const lack = []; if ((c.coin || 0) > (p.coin || 0)) lack.push('銅幣'); if ((c.xt || 0) > (p.xt || 0)) lack.push('玄鐵'); if ((c.bp || 0) > (p.bp || 0)) lack.push('圖紙'); if ((c.鐵 || 0) > p.res.鐵) lack.push('鐵礦'); if ((c.mr || 0) > (p.mr || 0)) lack.push('戰功'); if (lack.length) fail(lack.join('、') + '不足'); p.coin = (p.coin || 0) - (c.coin || 0); p.xt = (p.xt || 0) - (c.xt || 0); p.bp = (p.bp || 0) - (c.bp || 0); p.res.鐵 -= c.鐵 || 0; if (c.mr) p.mr -= c.mr; };
  /** 穿上（別人穿著就換過來）或脫下（id 空的，s＝哪一格） */
  O.wear = (ctx, a) => {
    const p = needP(ctx), g = p.gens[a.g]; if (!g) fail('你還沒有這位武將'); if (busy(p, a.g)) fail(`${R.GEN[a.g].n}出征中，回城後才能換裝`);
    g.eq = g.eq || [null, null, null, null];
    if (!a.id) { const i = R.SLOTS.indexOf(a.s); if (i < 0) fail('沒有這個欄位'); g.eq[i] = null; return { g: a.g }; }
    const it = needI(p, a.id), i = R.SLOTS.indexOf(G[it.b].s), o = free(p, a.id); if (o) p.gens[o].eq[i] = o === a.g ? null : g.eq[i];
    g.eq[i] = a.id; return { g: a.g, id: a.id, from: o };
  };
  /** 一鍵換裝：從沒人穿的兵器裡挑分數最高的，已經穿著的比較好就不換 */
  O.wearBest = (ctx, a) => {
    const p = needP(ctx), g = p.gens[a.g]; if (!g) fail('你還沒有這位武將'); if (busy(p, a.g)) fail(`${R.GEN[a.g].n}出征中，回城後才能換裝`);
    g.eq = g.eq || [null, null, null, null]; const worn = new Set(Object.values(p.gens).flatMap(x => x.eq || []).filter(Boolean)); let n = 0;
    R.SLOTS.forEach((s, i) => { const c = Object.keys(p.gear || {}).filter(id => G[p.gear[id].b].s === s && (!worn.has(id) || id === g.eq[i]) && !(G[p.gear[id].b].own && G[p.gear[id].b].own !== a.g && p.gens[G[p.gear[id].b].own])).sort((x, y) => R.gearScore(p.gear[y], a.g) - R.gearScore(p.gear[x], a.g))[0]; if (c && c !== g.eq[i]) { g.eq[i] = c; n++; } });
    if (!n) fail('身上已經是最好的了'); return { n };
  };
  O.gearLock = (ctx, a) => { const it = needI(needP(ctx), a.id); if (it.k) delete it.k; else it.k = 1; return { k: !!it.k }; };
  O.melt = (ctx, a) => {
    const p = needP(ctx), ids = [...new Set((a.ids || []).slice(0, 150))]; if (!ids.length) fail('沒有選兵器'); const s = { xt: 0, bp: 0, coin: 0 };
    for (const id of ids) { const it = needI(p, id); if (it.k) fail(G[it.b].n + '上鎖了'); if (R.gearOwner(p, id)) fail(G[it.b].n + '還穿在身上'); }
    for (const id of ids) { const r = R.meltGain(p.gear[id]); for (const k in s) s[k] += r[k]; delete p.gear[id]; }
    p.xt = (p.xt || 0) + s.xt; p.bp = (p.bp || 0) + s.bp; p.coin = (p.coin || 0) + s.coin; return Object.assign({ n: ids.length }, s);
  };
  /** 強化。結果由伺服器決定 */
  O.gearUp = (ctx, a) => {
    const p = needP(ctx), it = needI(p, a.id); if ((it.l || 0) >= R.GEAR_LV) fail('已經強化到最高了'); free(p, a.id);
    pay(p, R.gearUpCost(it)); const ok = ctx.rnd() < R.gearRate(it); R.dqAdd(p, ctx.now, 'gear');
    if (!ok) { it.f = (it.f || 0) + 1; return { ok, l: it.l || 0, rate: R.gearRate(it) }; }
    it.l = (it.l || 0) + 1; delete it.f; let aff = null; if (R.affSlots(it) > (it.x || []).length) { aff = rollAff(it, ctx.rnd); it.x = (it.x || []).concat([aff]); p.gear[a.id] = it; }
    return { ok, l: it.l, aff };
  };
  /** 洗鍊：重抽一條詞條 */
  O.gearRe = (ctx, a) => { const p = needP(ctx), it = needI(p, a.id), i = a.i | 0; if (!it.x || !it.x[i]) fail('這條詞條還沒開啟'); free(p, a.id); pay(p, R.RE_COST); const old = it.x[i], rest = it.x.filter((_, j) => j !== i); it.x[i] = rollAff({ b: it.b, x: rest }, ctx.rnd); return { i, old, now: it.x[i] }; };
  O.forge = (ctx, a) => { const p = needP(ctx), B = G[a.b]; if (!B || B.q < 4) fail('這件不能鍛造'); if (p.bld.palace < R.FORGE_PALACE) fail(`主城府 Lv${R.FORGE_PALACE} 開放鍛造`); if (R.gearN(p) >= R.GEAR_MAX) fail('兵器庫滿了，先分解一些'); if (B.own && !R.dupOk(p, a.b)) fail('已經有這件神器了，用圖紙升星'); pay(p, R.FORGE[B.q]); const id = R.addGear(p, a.b); p.forged = (p.forged || 0) + 1; return { id, b: a.b }; };
  O.gearStar = (ctx, a) => { const p = needP(ctx), it = needI(p, a.id); if (!G[it.b].own) fail('只有神器可以升星'); const s = it.s || 1; if (s >= R.STAR_MAX) fail('已經五星了'); pay(p, { bp: R.STAR_COST[s], xt: s * 5 }); it.s = s + 1; return { s: it.s }; };

  /* ================= 戰功商店 ================= */
  R.MSHOP = [
    { id: 'bp', n: '神兵圖紙 ×2', price: 120, limit: 2, r: { bp: 2 } }, { id: 'xt', n: '玄鐵 ×10', price: 90, limit: 2, r: { xt: 10 } }, { id: 'tok', n: '招募令', price: 120, limit: 1, r: { tokens: 1 } },
    { id: 'plot', n: '隨機錦囊', price: 60, limit: 2, r: { plot: 1 } }, { id: 'tp', n: '戰法點 ×20', price: 80, limit: 3, r: { tp: 20 } }, { id: 'book', n: '兵法大全', price: 110, limit: 2, r: { bag: { bookL: 1 } } }, { id: 'box', n: '史詩兵器箱', price: 260, limit: 1, box: 1 }
  ];
  R.mshopLeft = (p, now, id) => { const it = R.MSHOP.find(x => x.id === id), b = p.ms && p.ms.day === R.day(now) ? p.ms.b : {}; return it ? it.limit - (b[id] || 0) : 0; };
  O.meritBuy = (ctx, a) => {
    const p = needP(ctx), it = R.MSHOP.find(x => x.id === a.id); if (!it) fail('沒有這個商品'); if (R.mshopLeft(p, ctx.now, it.id) < 1) fail('今天換完了，明天再來'); if (it.box && R.gearN(p) >= R.GEAR_MAX) fail('兵器庫滿了，先分解一些');
    pay(p, { mr: it.price }); const d = R.day(ctx.now); if (!p.ms || p.ms.day !== d) p.ms = { day: d, b: {} }; p.ms.b[it.id] = (p.ms.b[it.id] || 0) + 1;
    if (it.box) { const b = pick(R.GEAR_IDS.filter(x => G[x].set), ctx.rnd); R.addGear(p, b); return { id: it.id, gear: [b] }; } R.giveReward(p, it.r); return { id: it.id, r: it.r };
  };
});
