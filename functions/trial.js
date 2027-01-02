/* 《逐鹿》百戰試煉：60 關單人關卡。前 10 關每關教一個系統，後面每關都是一道「看情報 → 換配將」的題目。
 * 雙方兵力由關卡指定，不損兵、可以一直重打。等級、戰法、加點、陣形用玩家自己的。
 * 敵軍兵力倍率 EM 由 test/calib.js 用模擬玩家校準：配得好才會贏，亂配很難贏。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const N = (name, tp, st, tac, img) => ({ npc: 1, name, tp, st, tac: tac || [], img });
  const G = (id, tac, o) => Object.assign({ id, tac: tac || [] }, o);
  R.CHAPS = [
    { n: '第一章 · 黃巾之亂', y: '西元 184 年', d: '蒼天已死，黃天當立。十關，學會打仗的每一件事。' },
    { n: '第二章 · 諸侯討董', y: '西元 190 年', d: '十八路諸侯會盟，虎牢關前沒有人敢出戰。' },
    { n: '第三章 · 群雄逐鹿', y: '西元 194 年', d: '強者都有弱點，找到它。' },
    { n: '第四章 · 三分天下', y: '西元 208 年', d: '能走到這裡的人，已經知道沒有無敵的隊伍。' },
    { n: '第五章 · 秋風北伐', y: '西元 228 年', d: '從這裡開始會掉高階星晶。五星滿階的隊伍，剛好夠用。' },
    { n: '第六章 · 天命之局', y: '史書以外', d: '對面也有六星。史書沒有寫過這些仗，因為沒有人打贏過。' }
  ];
  const ST = [
    /* ---------- 第一章 ---------- */
    { name: '黃巾前哨', terr: '平原', wx: 'sun', e: [N('黃巾什長', 'inf', [58, 30, 60, 48]), N('黃巾步卒', 'inf', [54, 28, 56, 46]), N('黃巾步卒', 'inf', [54, 28, 56, 44])],
      teach: '兵種相剋', tip: '敵人全是步兵。騎兵剋步兵、步兵剋弓兵、弓兵剋騎兵，相剋時傷害 +15%。', hint: '把騎兵放進隊伍，例如華雄。', s3: { keep: 0.6 } },
    { name: '鉅鹿刀盾', terr: '丘陵', wx: 'sun', e: [N('刀盾校尉', 'inf', [56, 22, 104, 40]), N('刀盾手', 'inf', [52, 20, 98, 38], ['gushou']), N('刀盾手', 'inf', [52, 20, 98, 38])],
      teach: '武力與智力', tip: '他們的統率很高，刀砍不太動；但智力很低。兵刃傷害看對方的統率，計策傷害看對方的智力。', hint: '帶智力高的武將，例如張角，把屬性點加在智力。', s3: { r: 7 }, rw: { tac: 'tuji' } },
    { name: '方圓大陣', terr: '平原', wx: 'sun', form: 'fangyuan', e: [N('黃巾力士', 'inf', [66, 34, 78, 50], ['gushou']), N('黃巾弓手', 'arc', [66, 36, 62, 54], ['dujian']), N('黃巾弓手', 'arc', [66, 36, 62, 52])],
      teach: '陣形相剋', tip: '敵人擺了方圓陣，全軍受到的傷害 -10%。每種陣形都剋兩種、也被兩種剋。', hint: '出戰前把陣形換成鋒矢陣或鶴翼陣，它們剋方圓陣。', s3: { r: 6 }, rw: { form: 'yulin' } },
    { name: '擒賊先擒王', terr: '森林', wx: 'sun', form: 'fengshi', e: [N('黃巾渠帥', 'arc', [80, 44, 46, 56], ['chencang']), N('黃巾死士', 'inf', [64, 30, 96, 48], ['huchi']), N('黃巾死士', 'inf', [64, 30, 96, 46], ['ganglie'])],
      teach: '主將倒下就輸', tip: '主將兵力歸零就直接分出勝負。這個渠帥很脆，但會「暗度陳倉」直接打你的主將。', hint: '把統率最高的武將放在主將，並使用魚鱗陣保護他。', s3: { alive: 1, r: 6 } },
    { name: '圍而不攻', terr: '城池', wx: 'sun', form: 'fangyuan', mor: [100, 62], e: [N('守城校尉', 'inf', [66, 40, 100, 44], ['tiebi']), N('守城弩手', 'arc', [70, 40, 88, 50], ['gushou']), N('守城弩手', 'arc', [70, 40, 88, 50])],
      teach: '士氣', tip: '城裡斷糧很久了，敵軍士氣只有 62。士氣歸零就會全軍潰逃，不用把人打光。', hint: '用會扣士氣的戰法，或是集中打倒一位副將（倒下一人士氣 -14）。', s3: { why: 'morale' }, rw: { tac: 'guwu' } },
    { name: '長社火攻', terr: '森林', wx: 'east', form: 'yanxing', e: [N('放火校尉', 'arc', [52, 88, 70, 60], ['huoji']), N('火箭手', 'arc', [74, 66, 62, 60], ['fencheng']), N('火箭手', 'arc', [74, 66, 62, 58], ['dujian'])],
      teach: '灼燒與天氣', tip: '今天吹東風，火系傷害 +30%；又在森林裡，再 +25%。被點燃的人每次行動前都會掉兵。', hint: '帶會「清除負面狀態」的武將（華佗、黃月英、劉備），或是比他更快分出勝負。', s3: { keep: 0.45 }, rw: { form: 'yanxing' } },
    { name: '妖術惑人', terr: '平原', wx: 'fog', form: 'heyi', e: [N('張寶', 'arc', [44, 92, 74, 72], ['fanjian', 'meiren']), N('符水道人', 'arc', [40, 82, 66, 60], ['luolei']), N('黃巾力士', 'inf', [78, 34, 84, 50], ['ganglie'])],
      teach: '控制與洞察', tip: '混亂的人會打自己人，技窮的人不能發動主動戰法。大霧天，單體攻擊有 15% 打空。', hint: '混亂會讓「主動戰法」變成災難。改帶指揮、被動戰法的武將，或是先打倒張寶。', s3: { alive: 1 }, rw: { tac: 'huoji' } },
    { name: '夜襲營寨', terr: '山地', wx: 'sun', night: 1, form: 'fengshi', e: [N('夜襲隊長', 'cav', [90, 50, 72, 92], ['jieying', 'tuji']), N('夜襲騎', 'cav', [84, 40, 66, 88], ['tuji']), N('夜襲騎', 'cav', [84, 40, 66, 88], ['xiejia'])],
      teach: '日夜與速度', tip: '晚上「夜劫敵營」威力 ×1.4。鋒矢陣前兩回合最兇，撐過去就好打了；山地對騎兵不利。', hint: '弓兵剋騎兵。前三回合有減傷的指揮戰法很有用。', s3: { keep: 0.5 } },
    { name: '毒霧沼澤', terr: '河岸', wx: 'fog', form: 'changshe', e: [N('毒蠱師', 'arc', [70, 82, 78, 66], ['dujian', 'guagu']), N('毒箭手', 'arc', [84, 60, 66, 70], ['dujian', 'liannu']), N('毒箭手', 'arc', [84, 60, 66, 68], ['liannu'])],
      teach: '中毒與治療', tip: '中毒的人受到的治療減半，拖越久越慘。', hint: '步兵剋弓兵。不要帶補血，帶爆發，越快結束越好。', s3: { r: 5 }, rw: { form: 'changshe' } },
    { name: '大賢良師', terr: '河岸', wx: 'rain', form: 'heyi', boss: 1, e: [G('zhangjiao', ['luolei', 'shuiyan'], { up: 3, pt: [0, 30, 20, 10] }), N('張梁', 'inf', [94, 46, 88, 66], ['huchi', 'sizhan']), N('張寶', 'arc', [44, 96, 76, 74], ['fanjian', 'shuiyan'])],
      teach: '連鎖', tip: '被水淹的人，受到的雷擊 ×1.6，下雨天雷擊再 +25%。先淹、再劈，這就是連鎖。', hint: '讓施法的人技窮（諸葛亮、呂蒙、郭嘉），或是開場就全力打張角。', s3: { keep: 0.35 }, rw: { tokens: 5 } },
    /* ---------- 第二章 ---------- */
    { name: '汜水關前', terr: '平原', wx: 'sun', form: 'fengshi', e: [G('huaxiong', ['tuji', 'baibu'], { up: 2 }), N('西涼騎', 'cav', [92, 40, 80, 84], ['chongzhen']), N('西涼騎', 'cav', [92, 40, 80, 82], ['tuji'])],
      tip: '「猛攻」讓華雄的普通攻擊又痛又容易會心。全是騎兵，又在平原，他們佔盡便宜。', hint: '弓兵。或是用繳械，讓他打不出普通攻擊。', s3: { r: 5 } },
    { name: '西涼鐵騎', terr: '平原', wx: 'sun', form: 'fengshi', e: [G('pangde', ['chongzhen', 'sizhan'], { up: 2 }), G('madai', ['tuji', 'xiejia'], { up: 2 }), G('huaxiong', ['chongzhen'], { up: 1 })],
      tip: '馬岱對「被控制」的目標傷害 ×1.7，而隊友的衝陣會暈人。這兩個是一套的。', hint: '龐德殘血時會爆發，不要讓他剩半條命，要一口氣打掉。', s3: { no5: 1 }, rw: { form: 'heyi' } },
    { name: '固若金湯', terr: '城池', wx: 'sun', form: 'fangyuan', e: [G('caoren', ['tiebi', 'gushou'], { up: 1 }), G('yujin', ['ganglie', 'guwu'], { up: 2 }), G('chengpu', ['guagu', 'huchi'], { up: 2 })],
      tip: '他們根本不想贏，只想撐滿 8 回合。打不完就是僵持，僵持不算過關。', hint: '破甲、增傷、持續傷害。士氣也是一條路：帶會扣士氣的戰法。', s3: { r: 7 }, rw: { tac: 'tiebi' } },
    { name: '連環計', terr: '城池', wx: 'fog', form: 'heyi', e: [G('diaochan', ['meiren', 'fanjian'], { up: 1 }), G('dongzhuo', ['fencheng', 'huchi'], { up: 1 }), N('李儒', 'arc', [40, 96, 78, 74], ['luolei', 'yiji'])],
      tip: '離間一次混亂兩個人。你的武將越強，打自己人就越痛。', hint: '洞察可以免疫控制（虎痴、龐德）。指揮和被動戰法不怕混亂。', s3: { alive: 1 } },
    { name: '三英戰呂布', terr: '平原', wx: 'sun', form: 'fengshi', boss: 1, e: [G('lubu', ['yiqidangqian', 'baibu'], { up: 2, k: 1.08 }), G('zhangliao', ['weifeng', 'tuji']), N('并州狼騎', 'cav', [98, 42, 88, 90], ['chongzhen', 'gushou'])],
      tip: '呂布武力 100，智力只有 26。「無雙亂舞」打兩輪全體，放完之後他自己受到的傷害會變多。', hint: '用計策打他，比用刀快一倍。', s3: { keep: 0.3 }, rw: { tokens: 5 } },
    { name: '步卒之道', terr: '山地', wx: 'sun', form: 'changshe', lim: { tp: 'inf' }, e: [G('zhanghe', ['tuji', 'xushi'], { up: 1 }), G('madai', ['liannu', 'xiejia'], { up: 2 }), G('guanxing', ['tuji', 'laodang'], { up: 2 })],
      tip: '只能帶步兵，但敵人全是剋步兵的騎兵。好在這裡是山地，騎兵傷害 -15%。', hint: '長蛇陣靠追擊，追擊要先普通攻擊。繳械或嘲諷都有用。魚鱗陣剋長蛇陣。', s3: { keep: 0.35 } },
    { name: '江東猛虎', terr: '河岸', wx: 'east', form: 'yulin', e: [G('sunce', ['qixi', 'danshi']), G('huanggai', ['fencheng', 'huoji'], { up: 2 }), G('chengpu', ['tiebi', 'gushou'], { up: 2 })],
      tip: '黃蓋會先扣自己的血，再把你全隊點燃。東風天灼燒多燒一回合。', hint: '黃蓋兵力掉得很快，先收掉他士氣就會崩。水淹可以滅火。', s3: { r: 6 }, rw: { tac: 'longdan' } },
    { name: '以弱勝強', terr: '丘陵', wx: 'sun', form: 'yulin', lim: { cost: 9 }, e: [G('xuhuang', ['duanliang', 'tuji'], { up: 1 }), G('zhoutai', ['ganglie', 'gushou'], { up: 1 }), G('dingfeng', ['lianzhu', 'dujian'], { up: 1 })],
      tip: '統御上限只有 9，只帶得動三星武將。這一關看的不是誰的武將強。', hint: '三星武將也有自己的組合：黃蓋燒、馬岱收控制、程普和于禁很硬。', s3: { alive: 1 } },
    { name: '反擊之牆', terr: '丘陵', wx: 'sun', form: 'yulin', e: [G('dianwei', ['ganglie', 'sizhan'], { up: 1 }), G('xiahoudun', ['ganglie', 'gushou'], { up: 1 }), G('zhoutai', ['huchi', 'sizhan'], { up: 2 })],
      tip: '他們自己不太攻擊，但你打一下，他們就還一下。多段攻擊會把自己打死。', hint: '灼燒、中毒、潰散不會被反擊，被暈眩的人也不會反擊。', s3: { keep: 0.4 } },
    { name: '八門金鎖陣', terr: '城池', wx: 'fog', form: 'heyi', boss: 1, e: [G('caoren', ['bamen', 'tiebi'], { up: 2 }), G('xuhuang', ['duanliang', 'weifeng'], { up: 3 }), G('guojia', ['fanjian', 'bamen'])],
      tip: '暈眩、技窮、降攻、扣士氣。這個陣會讓你什麼都做不了，然後慢慢輸掉。', hint: '控制類狀態解除後有 1 回合免疫。洞察、清除、先攻都能破陣；或是帶會加士氣的指揮。', s3: { keep: 0.3 }, rw: { tac: 'bamen', tokens: 5 } },
    /* ---------- 第三章 ---------- */
    { name: '濮陽大火', terr: '城池', wx: 'east', form: 'fengshi', e: [G('zhangliao', ['fencheng', 'weifeng'], { up: 1 }), G('lubu', ['fencheng', 'yiqidangqian']), N('陳宮', 'arc', [46, 100, 86, 78], ['huoji', 'yiji'])],
      tip: '「威震」和「焚城」都會扣士氣，再加上火。撐到後面你的人會先跑光。', hint: '義薄雲天、望梅止渴、擂鼓助威、袁紹，都能把士氣拉回來。', s3: { r: 6 } },
    { name: '百步之外', terr: '森林', wx: 'sun', form: 'yanxing', e: [G('taishici', ['lianzhu', 'baibu'], { up: 1 }), G('sunshangxiang', ['liannu', 'baibu']), G('huangzhong', ['laodang', 'lianzhu'], { up: 1 })],
      tip: '三個弓兵配雁行陣，又在森林。箭雨三回合就能清光一隊。', hint: '步兵剋弓兵；魚鱗陣和方圓陣剋雁行陣。龍膽、趙雲可以閃避箭。', s3: { keep: 0.4 } },
    { name: '宛城死鬥', terr: '城池', wx: 'sun', night: 1, form: 'yulin', e: [G('dianwei', ['sizhan', 'huchi'], { up: 3 }), G('pangde', ['sizhan', 'ganglie'], { up: 3 }), G('xuchu', ['sizhan', 'tuji'], { up: 1 })],
      tip: '兵力低於一半之後，他們的傷害會暴增，還會吸血。', hint: '不要平均打。用集火把一個人從 60% 直接打到 0%，或是先繳械、暈眩再收。', s3: { r: 6 } },
    { name: '疾如風', terr: '平原', wx: 'sun', form: 'changshe', e: [G('zhaoyun', ['longdan', 'tuji'], { up: 2 }), G('machao', ['chongzhen', 'qixi']), G('zhanghe', ['tuji', 'xushi'], { up: 1 })],
      tip: '他們永遠比你先動，還會閃避和追擊。', hint: '必中的戰法（神射、暗度陳倉、定軍斬將）閃不掉。雁行陣和魚鱗陣剋長蛇陣。下雪會讓所有人變慢，但這裡沒有雪。', s3: { alive: 1 } },
    { name: '官渡', terr: '平原', wx: 'sun', form: 'heyi', mor: [100, 74], e: [G('yuanshao', ['wanjian', 'guwu'], { up: 2 }), G('yanliang', ['tuji', 'xushi'], { up: 3 }), G('wenchou', ['chongzhen', 'sizhan'], { up: 3 })],
      tip: '河北軍的兵多很多，但烏巢的糧剛被燒掉，士氣只剩 74。袁紹會一直喊話拉士氣。', hint: '讓袁紹技窮，他就喊不出來。', s3: { why: 'morale' }, rw: { tac: 'chongzhen' } },
    { name: '同鄉子弟', terr: '丘陵', wx: 'rain', form: 'fangyuan', lim: { fac: 1 }, e: [G('caocao', ['wangmei', 'danshi']), G('yujin', ['tiebi', 'gushou'], { up: 3 }), G('yuejin', ['tuji', 'weifeng'], { up: 3 })],
      tip: '只能用你自己國家的武將。', hint: '羈絆：同國武將常常有羈絆加成，去武將頁看看。', s3: { keep: 0.4 } },
    { name: '不死之軍', terr: '農田', wx: 'sun', form: 'fangyuan', e: [G('liubei', ['guagu', 'yiboyuntian']), G('huatuo', ['guagu', 'zhiheng'], { up: 1 }), G('huangyueying', ['tiebi', 'zhiheng'], { up: 1 })],
      tip: '三個人都在補血，農田還讓治療 +15%。你打掉的，他們下一回合就補回來。', hint: '中毒讓治療減半。或是用暈眩、技窮讓他們停手，在同一回合集中打掉劉備。', s3: { r: 6 } },
    { name: '雪夜奇兵', terr: '山地', wx: 'snow', night: 1, form: 'changshe', e: [G('ganning', ['jieying', 'weifeng'], { up: 2 }), G('dingfeng', ['tuji', 'laodang'], { up: 4 }), G('lingtong', ['tuji', 'xiejia'], { up: 4 })],
      tip: '下雪：所有人速度 -10、治療 -20%，丁奉的戰法 ×1.5。又是晚上，甘寧的戰法 ×1.35。', hint: '今晚天時全在他們那邊，那就換掉天時：「借東風」會把天氣改成東風。', s3: { keep: 0.35 } },
    { name: '天下無雙', terr: '平原', wx: 'sun', form: 'fengshi', boss: 1, solo: 1, e: [G('lubu', ['yiqidangqian', 'sizhan'], { up: 5, k: 1.3, x: 2.6 })],
      tip: '只有他一個人。', hint: '一個人就沒有人替他解除狀態。繳械、恐懼、混亂……混亂的時候他沒有人可以打，除了你。', s3: { keep: 0.35 } },
    { name: '水淹七軍', terr: '河岸', wx: 'rain', form: 'yulin', boss: 1, e: [G('guanyu', ['shuiyan', 'baibu'], { up: 1 }), G('guanping', ['luolei', 'guwu'], { up: 4 }), G('zhoucang', ['luolei', 'gushou'], { up: 4 })],
      tip: '周倉會替關羽擋刀。河岸的水淹多一回合，雨天的雷又更痛。關平在關羽旁邊時戰法 ×1.4。', hint: '群體攻擊不會被護主擋下。先解決周倉和關平，或是用必中的戰法直接打關羽。', s3: { keep: 0.3 }, rw: { tac: 'shuiyan', tokens: 5 } },
    /* ---------- 第四章 ---------- */
    { name: '長坂坡', terr: '河岸', wx: 'fog', form: 'changshe', e: [G('zhaoyun', ['longdan', 'yiqidangqian'], { up: 3 }), G('zhangfei', ['paoxiao', 'huchi'], { up: 3 }), G('liubei', ['yiboyuntian', 'guwu'])],
      tip: '張飛吸引你的攻擊，趙雲一直閃，劉備在後面補。', hint: '計策和群體戰法不管嘲諷。大霧天單體攻擊本來就會打空。', s3: { r: 7 } },
    { name: '火燒赤壁', terr: '河岸', wx: 'east', form: 'heyi', boss: 1, e: [G('zhouyu', ['jiedongfeng', 'huoji'], { up: 1 }), G('huanggai', ['fencheng', 'huoji'], { up: 5 }), G('luxun', ['huoji', 'guamu'], { up: 2 })],
      tip: '黃蓋點火、陸遜加柴、周瑜一次引爆。身上的火越多，那一下越痛。', hint: '被水淹的人點不燃。清除也行。最好的防守是在第三回合前打掉黃蓋。', s3: { keep: 0.3 }, rw: { tokens: 5 } },
    { name: '定軍山', terr: '山地', wx: 'sun', form: 'yanxing', e: [G('huangzhong', ['chencang', 'laodang'], { up: 4 }), G('weiyan', ['chencang', 'tuji'], { up: 3 }), N('法正', 'arc', [48, 104, 92, 82], ['danshi', 'bamen'])],
      tip: '他們每一招都要準備一回合，準備好就直接砍你的主將，擋不住也閃不掉。', hint: '準備中的人被技窮，戰法就會中斷。魚鱗陣讓主將受到的傷害 -25%。', s3: { alive: 1 } },
    { name: '無名之師', terr: '森林', wx: 'rain', form: 'yanxing', lim: { star: 4 }, e: [G('jiangwei', ['danshi', 'xushi'], { up: 3 }), G('taishici', ['lianzhu', 'baibu'], { up: 3 }), G('luxun', ['luolei', 'shuiyan'], { up: 2 })],
      tip: '不能帶五星武將。', hint: '雨天弓兵 -10%、火系減半。步兵很適合這裡。', s3: { keep: 0.4 } },
    { name: '鷹視狼顧', terr: '城池', wx: 'fog', form: 'fangyuan', boss: 1, e: [G('simayi', ['yinren', 'fanjian'], { up: 3 }), G('zhanghe', ['xushi', 'longdan'], { up: 3 }), G('guojia', ['yiji', 'bamen'], { up: 1 })],
      tip: '你每發動一次主動戰法，司馬懿就反擊一次。前三回合他很硬，第四回合開始反擊會變得很痛。', hint: '帶一隊「不需要主動戰法」的人：追擊、被動、指揮、普通攻擊。', s3: { keep: 0.3 }, rw: { tac: 'fanjian' } },
    { name: '五子良將', terr: '丘陵', wx: 'sun', form: 'yulin', e: [G('zhangliao', ['weifeng', 'tuji'], { up: 4 }), G('yujin', ['tiebi', 'huchi'], { up: 5 }), G('yuejin', ['qixi', 'chongzhen'], { up: 5 })],
      tip: '三個人之間有「五子良將」羈絆，統率 +10%。樂進前兩回合的爆發是全遊戲前幾名。', hint: '前兩回合用控制把樂進關住，他後面就沒什麼威脅了。', s3: { r: 6 } },
    { name: '桃園結義', terr: '農田', wx: 'sun', form: 'fangyuan', e: [G('liubei', ['yiboyuntian', 'guagu'], { up: 3 }), G('guanyu', ['baibu', 'xushi'], { up: 3 }), G('zhangfei', ['huchi', 'paoxiao'], { up: 4 })],
      tip: '劉備受到的傷害會由兩位義弟分擔。羈絆讓他們全屬性 +10%。', hint: '分擔的意思是三個人一起掉血。群體傷害和持續傷害會讓他們一起倒。', s3: { keep: 0.3 } },
    { name: '江東都督', terr: '河岸', wx: 'rain', form: 'heyi', e: [G('zhouyu', ['fanjian', 'yiji'], { up: 3 }), G('lumeng', ['guamu', 'tuji'], { up: 4 }), G('luxun', ['shuiyan', 'luolei'], { up: 4 })],
      tip: '下雨不能用火，所以他們換了一套打法。這才是都督。', hint: '呂蒙的追擊會讓人技窮。鋒矢陣和長蛇陣剋鶴翼陣。', s3: { r: 6 } },
    { name: '虎衛', terr: '城池', wx: 'sun', night: 1, form: 'fangyuan', boss: 1, e: [G('caocao', ['wangmei', 'danshi'], { up: 4 }), G('dianwei', ['huchi', 'ganglie'], { up: 5 }), G('xuchu', ['huchi', 'sizhan'], { up: 5 })],
      tip: '要碰到曹操，得先過兩個人。他們同時嘲諷，還有洞察，你沒辦法控制。', hint: '嘲諷只持續 3 回合。先發展，等嘲諷結束再打曹操；或是用無視嘲諷的戰法直接打主將。', s3: { keep: 0.3 }, rw: { tokens: 10 } },
    { name: '八陣圖', terr: '山地', wx: 'fog', form: 'heyi', boss: 1, e: [G('zhugeliang', ['jiedongfeng', 'bamen'], { up: 5 }), G('jiangwei', ['fencheng', 'danshi'], { up: 5 }), G('luxun', ['huoji', 'guamu'], { up: 5 })],
      tip: '功蓋三分國，名成八陣圖。', hint: '沒有提示了。你知道的，已經比我多。', s3: { keep: 0.25 }, rw: { tokens: 30, tp: 200 } },
    /* ---------- 第五章：40 關之後，守軍穿著滿的突破；打贏會掉高階星晶 ---------- */
    { name: '街亭', terr: '山地', wx: 'sun', form: 'yanxing', e: [G('zhanghe', ['xushi', 'tuji'], { up: 5 }), G('xiahouyuan', ['benxi', 'lianzhu'], { up: 5 }), N('郭淮', 'inf', [108, 84, 112, 80], ['duanliang', 'tiebi'])],
      tip: '他們把山下的水源斷了，拖越久你的士氣掉越快。', hint: '帶會加士氣的指揮，或是前三回合就把郭淮打掉。山地對騎兵不利，張郃其實沒那麼可怕。', s3: { r: 6 } },
    { name: '陳倉道', terr: '城池', wx: 'fog', form: 'fangyuan', e: [N('郝昭', 'inf', [96, 88, 138, 58], ['tiebi', 'huchi']), G('caoren', ['tiebi', 'gushou'], { up: 5 }), G('yujin', ['ganglie', 'gushou'], { up: 5 })],
      tip: '一千人守住了幾萬人二十天。城池又讓守方受到的傷害 -12%。', hint: '計策傷害看的是智力和統率的平均，比硬砍划算。破甲之後再集火。', s3: { r: 7 } },
    { name: '洛水之濱', terr: '河岸', wx: 'rain', form: 'heyi', e: [G('zhenji', ['luoshen', 'shuiyan'], { up: 3 }), G('caocao', ['wangmei', 'fanjian'], { up: 4 }), G('guojia', ['yiji', 'luolei'], { up: 4 })],
      tip: '甄姬一直把人泡進水裡，郭嘉和曹操等著劈雷。', hint: '水淹是負面狀態，清除就沒事。甄姬在補血，先打她。', s3: { keep: 0.35 } },
    { name: '木牛流馬', terr: '丘陵', wx: 'sun', form: 'fangyuan', lim: { cost: 12 }, e: [G('huangyueying', ['tiebi', 'liannu'], { up: 5 }), G('jiangwei', ['danshi', 'xushi'], { up: 5 }), G('liaohua', ['guwu', 'gushou'], { up: 5 })],
      tip: '統御上限 12。黃月英每回合都在發護盾。', hint: '護盾擋不住灼燒以外的士氣流失。四星武將的羈絆，比一位孤單的五星有用。', s3: { alive: 1 } },
    { name: '鐵索連環', terr: '河岸', wx: 'east', form: 'heyi', boss: 1, e: [G('pangtong', ['lianhuan', 'huoji'], { up: 5 }), G('zhouyu', ['jiedongfeng', 'fencheng'], { up: 4 }), G('huanggai', ['huoji', 'dujian'], { up: 5 })],
      tip: '龐統先把你們鎖在一起，再點火。身上已經著火的人，連環計打得更痛。', hint: '下雨火就熄了，被水淹也點不燃。沒有這些，就要會清除。', s3: { keep: 0.3 }, rw: { tac: 'lianhuan', bag: { msoul: 2 } } },
    { name: '單刀赴會', terr: '城池', wx: 'sun', form: 'yulin', e: [G('guanyu', ['weifeng', 'yiqidangqian'], { up: 5, k: 1.06 }), G('zhoucang', ['huchi', 'gushou'], { up: 5 }), G('lusu', ['tashang', 'guwu'], { up: 5 })],
      tip: '關羽放完戰法會再補一刀給你的主將。魯肅讓他們的士氣一直往上。', hint: '主將換一位統率高的，擺魚鱗陣。打散士氣這一套在這裡沒有用。', s3: { r: 7 } },
    { name: '落鳳坡', terr: '森林', wx: 'fog', form: 'yanxing', night: 1, e: [N('張任', 'arc', [122, 74, 96, 104], ['lianzhu', 'chencang']), G('huangzhong', ['chencang', 'baibu'], { up: 5 }), G('taishici', ['lianzhu', 'laodang'], { up: 5 })],
      tip: '他們只認得騎白馬的那個人，也就是你的主將。', hint: '大霧有 15% 會打空，但神射和定軍斬將不會。護盾、護主、替主將分擔，都有用。', s3: { alive: 1 } },
    { name: '白帝託孤', terr: '山地', wx: 'sun', form: 'fangyuan', e: [G('liubei', ['yiboyuntian', 'guagu'], { up: 5, k: 1.05 }), G('zhugeliang', ['jiedongfeng', 'zhiheng'], { up: 5 }), G('zhaoyun', ['longdan', 'huchi'], { up: 5 })],
      tip: '諸葛亮讓全隊很難打，劉備把血補回來，趙雲擋在前面。', hint: '這一隊的輸出不高，贏在拖。中毒加上集火，一次帶走一個。', s3: { r: 7 } },
    { name: '一騎絕塵', terr: '平原', wx: 'sun', form: 'fengshi', lim: { tp: 'arc' }, e: [G('machao', ['chongzhen', 'qixi'], { up: 5, k: 1.04 }), G('madai', ['tuji', 'xiejia'], { up: 5 }), G('pangde', ['sizhan', 'chongzhen'], { up: 5 })],
      tip: '只能帶弓兵。他們前兩回合的衝鋒，會讓你沒有第三回合。', hint: '弓兵剋騎兵。先手控制住馬超，或是用減傷撐過鋒矢陣的前兩回合。', s3: { keep: 0.35 } },
    { name: '秋風五丈原', terr: '丘陵', wx: 'fog', night: 1, form: 'heyi', boss: 1, e: [G('zhugeliang', ['bamen', 'jiedongfeng'], { up: 6 }), G('jiangwei', ['fencheng', 'danshi'], { up: 5 }), G('weiyan', ['chencang', 'sizhan'], { up: 5 })],
      tip: '六星的諸葛亮。每一回合開始，天上的星都會替他打你一次。', hint: '從這裡開始，要靠六星七星的神器。全體傷害躲不掉，那就比誰先倒。', s3: { keep: 0.25 }, rw: { tokens: 10, bag: { msoul: 3 } } },
    /* ---------- 第六章 ---------- */
    { name: '江東不夜天', terr: '河岸', wx: 'sun', night: 1, form: 'changshe', e: [G('xiaoqiao', ['guose', 'meiren'], { up: 5 }), G('zhouyu', ['fanjian', 'huoji'], { up: 6 }), G('sunce', ['qixi', 'danshi'], { up: 5 })],
      tip: '小喬讓人迷路，周瑜讓人著火，孫策負責收尾。', hint: '洞察可以免疫混亂。帶一位有洞察的當主將。', s3: { alive: 1 } },
    { name: '魏武揮鞭', terr: '平原', wx: 'sun', form: 'fengshi', e: [G('caocao', ['wangmei', 'weifeng'], { up: 6 }), G('zhangliao', ['weifeng', 'tuji'], { up: 5 }), G('xiahoudun', ['ganglie', 'sizhan'], { up: 5 })],
      tip: '曹操每放一次戰法，你全隊的統率就往下掉一點。', hint: '前期搶攻。拖到第五回合，你的統率已經被他扣掉一截了。', s3: { r: 6 } },
    { name: '東風不與', terr: '河岸', wx: 'rain', form: 'heyi', e: [G('luxun', ['shuiyan', 'luolei'], { up: 5, k: 1.12 }), G('sunquan', ['zhiheng', 'guwu'], { up: 6 }), G('ganning', ['jieying', 'weifeng'], { up: 5 })],
      tip: '下雨天，火攻沒有用，這次換他們用水。', hint: '六星的孫權每回合都在補人。先用技窮關住陸遜，再慢慢處理。', s3: { r: 7 } },
    { name: '布衣將軍', terr: '丘陵', wx: 'sun', form: 'yulin', lim: { star: 4 }, e: [G('guanyu', ['baibu', 'xushi'], { up: 5 }), G('zhangfei', ['paoxiao', 'huchi'], { up: 5 }), G('zhaoyun', ['longdan', 'yiqidangqian'], { up: 5 })],
      tip: '不能帶五星武將，六星當然也不行。', hint: '四星滿階加上好的神器，不會輸給他們。這一關考的是你有沒有只養一隊。', s3: { keep: 0.3 } },
    { name: '人中呂布', terr: '平原', wx: 'sun', form: 'fengshi', boss: 1, solo: 1, e: [G('lubu', ['yiqidangqian', 'sizhan'], { up: 9, k: 1.24, x: 2.7 })],
      tip: '又是他，又是一個人。這一次，他每回合會打你兩次。', hint: '繳械之後就沒有連擊。前三回合是他最強的時候。', s3: { keep: 0.3 }, rw: { bag: { msoul: 3 } } },
    { name: '冢虎', terr: '城池', wx: 'fog', form: 'fangyuan', e: [G('simayi', ['yinren', 'fanjian'], { up: 8 }), G('zhenji', ['luoshen', 'zhiheng'], { up: 5 }), G('caoren', ['tiebi', 'huchi'], { up: 5 })],
      tip: '你每放一次主動戰法，他有兩種方式反擊你。', hint: '全被動、全指揮、全追擊。三十五關教過你的事，這裡再考一次。', s3: { keep: 0.3 } },
    { name: '小霸王', terr: '山地', wx: 'sun', form: 'changshe', e: [G('sunce', ['qixi', 'xushi'], { up: 8 }), G('taishici', ['lianzhu', 'baibu'], { up: 5 }), G('zhoutai', ['ganglie', 'huchi'], { up: 5 })],
      tip: '孫策前三回合一定先動，而且每放一次戰法就更痛一點。', hint: '不要讓他放第四次。恐懼、技窮、暈眩都可以。', s3: { r: 6 } },
    { name: '三顧', terr: '森林', wx: 'snow', form: 'fangyuan', e: [G('liubei', ['yiboyuntian', 'jianxian'], { up: 7 }), G('zhugeliang', ['jiedongfeng', 'bamen'], { up: 8 }), G('pangtong', ['lianhuan', 'fencheng'], { up: 7 })],
      tip: '臥龍、鳳雛，兩個人都在他那裡。', hint: '得一人可安天下，他有兩個。你要有滿階的隊伍和最好的神器，才有資格坐下來談。', s3: { r: 7 } },
    { name: '三國', terr: '城池', wx: 'sun', form: 'heyi', e: [G('caocao', ['wangmei', 'danshi'], { up: 9 }), G('sunquan', ['zhiheng', 'tashang'], { up: 9 }), G('liubei', ['yiboyuntian', 'guagu'], { up: 9 })],
      tip: '三個人這輩子只有在這裡會站在同一邊。', hint: '三個人都在幫隊友，沒有一個人專心打你。那就由你來專心。', s3: { r: 7 } },
    { name: '天命', terr: '平原', wx: 'fog', night: 1, form: 'yulin', boss: 1, e: [G('guanyu', ['baibu', 'yiqidangqian'], { up: 11 }), G('zhugeliang', ['bamen', 'jiedongfeng'], { up: 11 }), G('lubu', ['sizhan', 'yiqidangqian'], { up: 11 })],
      tip: '史書上沒有這一場。', hint: '走到這裡的人，自己就是天命。', s3: { keep: 0.2 }, rw: { tokens: 30, tp: 300, bag: { msoul: 4 } } }
  ];
  // 推薦等級：1 → 50
  const LV = [1, 1, 2, 3, 4, 6, 7, 8, 10, 12, 13, 14, 15, 17, 18, 19, 20, 21, 23, 25, 26, 27, 28, 29, 31, 32, 33, 34, 36, 38, 39, 40, 41, 42, 43, 44, 45, 46, 48, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50];
  /** 敵軍兵力倍率（test/calib.js 校準，有算進兵器）。同等級、認真配隊的勝率：第二章 6 成降到 5 成、第三章 4 成降到 3 成、第四章 2 成多、最後一關不到一成。第五章用五星滿階配一件五星神器校準；第六章用一位六星武將，或五星滿階配兩三把六星神器校準，兩種都要過得去 */
  const EM = R.TRIAL_EM = [1.1, 1.02, 1.18, 1.13, 1.17, 1.44, 1.29, 1.44, 1.44, 0.99, 1.54, 1.54, 1.5, 1.28, 1.08, 1.22, 1.21, 1.46, 1.6, 1.27, 1.23, 1.31, 1.38, 1.25, 1.71, 1.65, 1.29, 1.76, 1.18, 1.44, 1.49, 1.6, 1.82, 1.55, 1.15, 1.91, 1.36, 2.02, 1.63, 1.57, 1.75, 2.1, 1.06, 1.6, 1.5, 1.4, 1.9, 1.05, 1.8, 1.6, 1.49, 1.85, 1.51, 1.61, 1.22, 0.94, 1.68, 0.76, 0.8, 1.25];
  R.TRIALS = ST.map((s, i) => Object.assign({ n: i + 1, ch: Math.floor(i / 10), lv: LV[i], tl: Math.max(1, Math.min(10, Math.round(LV[i] / 5))), tr: Math.round((3000 + i * 210) / 100) * 100, form: null }, s));
  R.trialFoes = S => {
    if (S.E) return S.E.map(u => Object.assign({}, u, { tac: u.tac.slice() }));      // 主線棋局：敵軍已經擺好了
    const ids = S.e.filter(u => u.id).map(u => u.id), bond = R.bondFx(ids), base = S.tr * EM[S.n - 1], pts = R.ptsOf(S.lv);
    return S.e.map((u, j) => {
      const troops = Math.round(base * (u.x || 1) / 10) * 10, tac = u.tac.slice(0, S.lv < 15 && !S.boss ? 1 : 2).map(t => [t, S.tl]);
      if (u.npc) { const m = 1 + (S.lv - 1) * 0.012, q = pts * 0.5; return { id: 'npc' + j, k: u.tp, name: u.name, tp: u.tp, troops, max: troops, atk: u.st[0] * m + (u.st[0] >= u.st[1] ? q : 0), int: u.st[1] * m + (u.st[1] > u.st[0] ? q : 0), def: u.st[2] * m + q * 0.6, spd: u.st[3] * (1 + (m - 1) * 0.5), dmg: 0, lv: S.lv, slot: j, tac: tac.map(t => ({ id: t[0], lv: t[1] })) }; }
      const st = R.GEN[u.id].st, mage = st[1] > st[0], pt = u.pt || (mage ? [0, pts * 0.6, pts * 0.4, 0] : [pts * 0.6, 0, pts * 0.4, 0]);
      return R.mkUnit(u.id, { lv: S.lv, up: u.up || 0, k: u.k, il: S.tl, tac, troops, bond, pt }, j);
    });
  };
  R.trialOpt = (S, fm) => ({ form: [fm || null, S.form], terr: S.terr, wx: S.wx, night: !!S.night, morale: S.mor || [100, 100] });
  const TPN = { cav: '騎兵', inf: '步兵', arc: '弓兵' };
  /** 這一關的限制文字 */
  R.trialLim = (S, p) => { const l = S.lim; return !l ? '' : l.tp ? `只能帶${TPN[l.tp]}` : l.cost ? `統御上限 ${l.cost}` : l.star ? `不能帶五星武將` : l.fac ? `只能帶${p ? R.FAC_NAME[p.fac] : '自己國家'}的武將` : ''; };
  R.trialCost = (S, p) => (S.lim && S.lim.cost) || R.costMax(p);
  /** 隊伍不合規定時回傳原因 */
  R.trialBan = (p, S, g) => {
    const ids = g.filter(Boolean); if (!g[0]) return '還沒選主將';
    if (new Set(ids).size !== ids.length) return '同一位武將不能放兩次';
    if (ids.some(id => !p.gens[id])) return '你還沒有這位武將';
    const bn = S.ban && ids.find(id => S.ban.includes(id)); if (bn) return `${R.GEN[bn].n} 在對面，這一局不能用他`;
    const l = S.lim || {}, c = R.costOf(g), mx = R.trialCost(S, p); if (c > mx) return `統御 ${c} 超過上限 ${mx}`;
    for (const id of ids) { const x = R.GEN[id]; if (l.tp && x.tp !== l.tp) return `這一關只能帶${TPN[l.tp]}`; if (l.star && x.s > l.star) return '這一關不能帶五星武將'; if (l.fac && x.f !== p.fac) return `這一關只能帶${R.FAC_NAME[p.fac]}的武將`; }
    return '';
  };
  /** 三星條件的文字 */
  R.trialGoal = S => { const c = S.s3; const o = []; if (c.keep) o.push(`剩餘兵力 ${Math.round(c.keep * 100)}% 以上`); if (c.r) o.push(`${c.r} 回合內獲勝`); if (c.why) o.push('打崩敵軍士氣獲勝'); if (c.no5) o.push('不帶五星武將'); if (c.alive && !c.r) o.push('三位武將都剩一半以上兵力'); return ['通關', S.solo ? '至少兩位武將活著' : '沒有武將倒下', o.join('，')]; };
  R.trialStar = (S, b, g) => {
    if (!b.win) return 0;
    const left = b.a.reduce((x, u) => x + u.end, 0) / b.a.reduce((x, u) => x + u.start, 0), dead = b.a.filter(u => u.end <= 0).length, c = S.s3; let n = 1;
    if (S.solo ? dead <= 1 : dead === 0) n++; else return n;
    if ((!c.keep || left >= c.keep) && (!c.r || b.rounds <= c.r) && (!c.why || b.why === c.why) && (!c.no5 || !g.some(id => id && R.GEN[id].s === 5)) && (!c.alive || c.r || b.a.every(u => u.end >= u.start / 2))) n++;
    return n;
  };
  R.trialReward = (S, i) => {
    const n = S.n; if (i === 2) return { tp: 5 + Math.floor(n / 2), coin: 100 + n * 10 };
    if (i === 3) return { tokens: 1, tp: 5 + Math.floor(n / 2) };
    const r = { tp: 10 + n * 2, coin: 150 + n * 30, tokens: n % 10 === 0 ? 6 : n % 5 === 0 ? 3 : 1, bag: n % 5 === 0 ? { bookL: 1 } : { bookS: 1 + Math.floor(n / 12) } };
    const w = S.rw || {}; r.xt = 2 + Math.floor(n / 4); if (n % 10 === 0) r.bp = 15; else if (n % 5 === 0) r.bp = 8; for (const k of ['tp', 'tokens']) if (w[k]) r[k] += w[k]; if (w.bag) r.bag = Object.assign({}, r.bag, w.bag); if (w.form) r.form = w.form; if (w.tac) r.tac = w.tac;
    return r;
  };

  /* ================= 修羅場 =================
   * 每週一換一座新的塔，全服面對一樣的敵人。一層比一層強，沒有盡頭；每天只有 5 次戰敗的機會（打贏不扣）。
   * 文件 world/asura：{ wk, s:{ uid:{a,f,n,t,g} }, last:{ wk, n, top:[…], s:{uid:名次} } }，玩家身上 p.as＝{ wk, n 已通過幾層, d, f 今天敗幾次, cl 領過哪一週 } */
  R.AS = { open: 10, tries: 5 };
  R.asOpen = p => R.opn(p, 'asura') || R.trialTop(p) >= R.AS.open;
  /** 這一週是哪一週：用星期一的日期當代號（台灣時間） */
  R.week = now => R.day(now - ((new Date(now + 8 * 3600e3).getUTCDay() + 6) % 7) * 864e5);
  const ASN = ['血戰', '死局', '殺陣', '絕境', '鬼門', '刀山', '火海', '冥河', '無間', '修羅道'], AC = {}, BEAT = { cav: '弓兵', inf: '騎兵', arc: '步兵' };
  const mage = id => R.GEN[id].st[1] > R.GEN[id].st[0], suit = (t, id) => { let v = 0; for (const f of R.TAC[t].fx) if (f.k === 'dmg' || f.k === 'det' || (f.k === 'st' && R.ST[f.s].dot)) v += (f.i || f.k !== 'dmg') === mage(id) ? 1 : -1; return v; };
  /** 第 f 層的敵人（同一週每個人看到的都一樣） */
  R.asuraS = (wk, f) => {
    const key = wk + '/' + f; if (AC[key]) return AC[key]; if (Object.keys(AC).length > 80) for (const k in AC) delete AC[k];
    const rnd = R.rng(R.seedOf('as' + key)), pk = a => a[Math.floor(rnd() * a.length)], boss = f % 10 === 0, lv = Math.min(50, 14 + f), tl = Math.min(10, 2 + Math.floor(f / 4)), up = Math.min(5, Math.floor(f / 7)), by = s => Object.keys(R.GEN).filter(id => R.GEN[id].s === s);
    const n5 = f <= 4 ? 1 : f <= 12 ? 2 : 3, five = by(5), four = by(4), g = []; while (g.length < 3) { const id = pk(g.length < n5 ? five : four); if (!g.includes(id)) g.push(id); } if (!boss) g.sort((a, b) => R.GEN[b].st[2] - R.GEN[a].st[2]);
    const T = R.LEARN.filter(t => R.TAC[t].q !== 'B'), used = new Set(), tac = g.map(id => [0, 1].slice(0, f < 3 ? 1 : 2).map(() => { const l = []; for (let i = 0; i < 9; i++) { const t = pk(T); if (!used.has(t)) l.push(t); } const t = l.sort((a, b) => suit(b, id) - suit(a, id) || (R.TAC[b].q === 'S' ? 1 : 0) - (R.TAC[a].q === 'S' ? 1 : 0))[0] || pk(T); used.add(t); return t; }));
    const form = pk(R.FORM_IDS), terr = pk(['平原', '農田', '森林', '丘陵', '山地', '河岸', '城池']), wx = pk(['sun', 'sun', 'rain', 'fog', 'east', 'snow']), night = rnd() < 0.3, lim = f % 5 === 0 && !boss ? pk([{ tp: 'inf' }, { tp: 'cav' }, { tp: 'arc' }, { star: 4 }, { fac: 1 }, { cost: 12 }]) : null;
    const tr = Math.round((3600 + Math.min(f, 40) * 170) / 100) * 100, m = R.asEM(f) * (lim ? (lim.star || lim.cost ? 0.66 : 0.84) : 1), q = R.ptsOf(lv), a = Math.round(q * 0.6), bond = R.bondFx(g), lead = R.GEN[g[0]];
    const E = g.map((id, j) => R.mkUnit(id, { lv, up, il: tl, k: boss && !j ? 1.12 : 1, pt: mage(id) ? [0, a, q - a, 0] : [a, 0, q - a, 0], tac: tac[j].map(t => [t, tl]), troops: Math.round(tr * m * (boss && !j ? 1.25 : 1) / 10) * 10, bond }, j));
    const cf = R.FORM_IDS.filter(x => R.formVs(x, form) > 0).map(x => R.FORMS[x].n);
    return AC[key] = { as: 1, n: f, name: boss ? `修羅王・${lead.n}` : `${lead.n}・${ASN[(f - 1) % 10]}`, terr, wx, night, form, lv, tl, tr, E, boss, lim, tip: `主將${lead.n}帶著「${tac[0].map(t => R.TAC[t].n).join('」「')}」。他們擺${R.FORMS[form].n}，${cf.length ? '用' + cf.join('、') + '可以剋住' : '沒有陣形剋得住'}；主將是${TPN[lead.tp]}，${BEAT[lead.tp]}打他比較痛。` };
  };
  /** 敵軍兵力倍率：前面好爬，越後面漲越快 */
  R.asEM = f => 0.8 + 0.021 * f + 0.0006 * f * f;
  R.asReward = f => { const r = { coin: 60 + 12 * f, tp: 4 + Math.floor(f / 2) }; if (f % 5 === 0) { r.xt = 4; r.bp = 1; r.tokens = 1; } if (f % 10 === 0) { r.bp = 2; r.tokens = 3; r.bag = { bookL: 1 }; } return r; };
  R.asRank = doc => Object.keys((doc && doc.s) || {}).map(u => Object.assign({ u }, doc.s[u])).sort((a, b) => b.n - a.n || a.t - b.t);
  R.asRankReward = (rank, n) => rank === 1 ? { tokens: 8, bp: 5, coin: 2000 } : rank <= 3 ? { tokens: 5, bp: 3, coin: 1200 } : rank <= Math.ceil(n / 2) ? { tokens: 2, coin: 600 } : { coin: 300 };
  /** 換週：把上週的名次收起來，開一座新的塔 */
  R.asRoll = (doc, wk) => {
    if (doc && doc.wk === wk) return doc; const out = { wk, s: {}, last: null, rev: (doc && doc.rev) || 0 };
    if (doc && doc.wk) { const l = R.asRank(doc), s = {}; l.forEach((x, i) => { s[x.u] = i + 1; }); if (l.length) out.last = { wk: doc.wk, n: l.length, top: l.slice(0, 5), s }; } return out;
  };
  /** 新的一週從上次最高層的一半開始，跳過的樓層獎勵在第一場一起給 */
  R.asHalf = p => Math.floor(((p.as || {}).n || 0) / 2);
  R.asSkip = n => { const o = {}; for (let f = 1; f <= n; f++) { const r = R.asReward(f); for (const k in r) if (k === 'bag') { o.bag = o.bag || {}; for (const i in r.bag) o.bag[i] = (o.bag[i] || 0) + r.bag[i]; } else o[k] = (o[k] || 0) + r[k]; } return o; };
  R.asMe = (p, now) => { const wk = R.week(now), d = R.day(now), x = p.as && p.as.wk === wk ? p.as : { wk, n: R.asHalf(p), sk: R.asHalf(p), d, f: 0, cl: (p.as || {}).cl || '' }; if (x.d !== d) { x.d = d; x.f = 0; } return x; };
});
