/* 《逐鹿》示範資料：之後換成 Firestore */
window.ZL = window.ZL || {};

ZL.FACTIONS = {
  wei: { name: '魏', full: '魏國', color: '#4f86e8', rgb: '79,134,232' },
  shu: { name: '蜀', full: '蜀國', color: '#3fb46f', rgb: '63,180,111' },
  wu:  { name: '吳', full: '吳國', color: '#e0503e', rgb: '224,80,62' },
  qun: { name: '群', full: '群雄', color: '#c9a24a', rgb: '201,162,74' }
};

ZL.TROOPS = { cav: '騎兵', inf: '步兵', arc: '弓兵' };

/* img：立繪檔名（assets/gen/），crop：卡面裁切中心（0~1） */
ZL.GENERALS = [
  { id: 'guanyu', name: '關羽', title: '武聖', fac: 'shu', star: 5, troop: 'cav', img: 'guanyu', own: true, lv: 32,
    st: { 武力: 98, 智力: 75, 統率: 95, 速度: 82, 政治: 62 },
    skill: { name: '青龍斬', type: '主動 · 40%', text: '對敵軍單體連續斬擊 3 次（傷害率 120%、150%、220%），最後一擊必定暴擊。' },
    bond: ['桃園結義：劉備、張飛'] },
  { id: 'zhugeliang', name: '諸葛亮', title: '臥龍', fac: 'shu', star: 5, troop: 'arc', img: 'zhugeliang', own: true, lv: 28,
    st: { 武力: 38, 智力: 100, 統率: 96, 速度: 74, 政治: 95 },
    skill: { name: '八陣圖', type: '指揮', text: '戰鬥前 4 回合，我軍全體受到的傷害降低 32%。' },
    bond: ['三顧茅廬：劉備'] },
  { id: 'liubei', name: '劉備', title: '仁德之主', fac: 'shu', star: 5, troop: 'inf', img: 'liubei', own: true, lv: 25,
    st: { 武力: 73, 智力: 78, 統率: 88, 速度: 72, 政治: 90 },
    skill: { name: '仁德', type: '被動', text: '每回合恢復我軍兵力最低的武將 15% 兵力，效果持續整場戰鬥。' },
    bond: ['桃園結義：關羽、張飛', '三顧茅廬：諸葛亮'] },
  { id: 'caocao', name: '曹操', title: '亂世奸雄', fac: 'wei', star: 5, troop: 'cav', img: 'caocao', own: false,
    st: { 武力: 72, 智力: 91, 統率: 99, 速度: 70, 政治: 94 },
    skill: { name: '挾天子以令諸侯', type: '指揮', text: '戰鬥前 4 回合，我軍全體造成的傷害提高 20%。' },
    bond: ['魏之霸業：司馬懿'] },
  { id: 'simayi', name: '司馬懿', title: '冢虎', fac: 'wei', star: 5, troop: 'inf', img: 'simayi', own: false,
    st: { 武力: 62, 智力: 98, 統率: 93, 速度: 60, 政治: 88 },
    skill: { name: '鷹視狼顧', type: '被動', text: '敵軍主動戰法的發動率降低 45%；我軍全體受到的傷害降低 12%。' },
    bond: ['魏之霸業：曹操'] },
  { id: 'sunquan', name: '孫權', title: '碧眼兒', fac: 'wu', star: 5, troop: 'arc', img: 'sunquan', own: false,
    st: { 武力: 76, 智力: 80, 統率: 92, 速度: 78, 政治: 88 },
    skill: { name: '江東之主', type: '指揮', text: '整場戰鬥，我軍全體速度提高 15、造成的傷害提高 12%。' },
    bond: ['吳國君臣：周瑜'] },
  { id: 'zhouyu', name: '周瑜', title: '美周郎', fac: 'wu', star: 5, troop: 'arc', img: 'zhouyu', own: false,
    st: { 武力: 71, 智力: 97, 統率: 92, 速度: 85, 政治: 82 },
    skill: { name: '赤壁烈焰', type: '主動 · 35%', text: '對敵軍全體施加灼燒，每回合造成智力 80% 的傷害，持續 3 回合。' },
    bond: ['吳國君臣：孫權'] },
  { id: 'lubu', name: '呂布', title: '飛將', fac: 'qun', star: 5, troop: 'cav', img: 'lubu', own: false,
    st: { 武力: 100, 智力: 26, 統率: 80, 速度: 95, 政治: 10 },
    skill: { name: '無雙亂舞', type: '主動 · 35%', text: '對敵軍全體造成 2 次傷害（傷害率 140%），之後自身受到的傷害提高 10%。' },
    bond: [] },

  { id: 'zhangliao', name: '張遼', title: '威震逍遙津', fac: 'wei', star: 4, troop: 'cav', img: 'zhangliao', own: true, lv: 20,
    st: { 武力: 92, 智力: 70, 統率: 90, 速度: 80, 政治: 48 },
    skill: { name: '突襲', type: '主動 · 40%', text: '對敵軍單體造成傷害率 180% 的攻擊，目標速度降低 20，持續 2 回合。' }, bond: ['五子良將：于禁、樂進'] },
  { id: 'zhaoyun', name: '趙雲', title: '常山龍膽', fac: 'shu', star: 4, troop: 'cav', img: 'zhaoyun', own: true, lv: 26,
    st: { 武力: 94, 智力: 72, 統率: 86, 速度: 88, 政治: 60 },
    skill: { name: '七進七出', type: '追擊', text: '普通攻擊後，有 45% 機率再攻擊一個隨機目標（傷害率 110%）。' }, bond: [] },
  { id: 'ganning', name: '甘寧', title: '錦帆賊', fac: 'wu', star: 4, troop: 'inf', img: 'ganning', own: false,
    st: { 武力: 91, 智力: 62, 統率: 82, 速度: 86, 政治: 30 }, skill: { name: '百騎劫營', type: '主動 · 35%', text: '對敵軍全體造成傷害率 100% 的攻擊，並有 30% 機率使其混亂。' }, bond: [] },
  { id: 'diaochan', name: '貂蟬', title: '閉月', fac: 'qun', star: 4, troop: 'arc', img: 'diaochan', own: true, lv: 18,
    st: { 武力: 26, 智力: 86, 統率: 70, 速度: 90, 政治: 72 }, skill: { name: '離間', type: '主動 · 40%', text: '使敵軍 2 名武將互相攻擊 1 回合。' }, bond: [] },
  { id: 'xiahoudun', name: '夏侯惇', title: '剛烈', fac: 'wei', star: 4, troop: 'cav', img: 'xiahoudun', own: false,
    st: { 武力: 90, 智力: 58, 統率: 88, 速度: 72, 政治: 64 }, skill: { name: '拔矢啖睛', type: '被動', text: '受到攻擊時，有 35% 機率立刻反擊（傷害率 120%）。' }, bond: [] },
  { id: 'zhangfei', name: '張飛', title: '萬人敵', fac: 'shu', star: 4, troop: 'inf', img: 'zhangfei', own: true, lv: 22,
    st: { 武力: 97, 智力: 40, 統率: 84, 速度: 76, 政治: 22 }, skill: { name: '據水斷橋', type: '主動 · 40%', text: '對敵軍全體造成傷害率 90% 的攻擊，並使其無法發動主動戰法 1 回合。' }, bond: ['桃園結義：劉備、關羽'] },
  { id: 'taishici', name: '太史慈', title: '信義篤烈', fac: 'wu', star: 4, troop: 'arc', img: 'taishici', own: false,
    st: { 武力: 90, 智力: 66, 統率: 84, 速度: 80, 政治: 50 }, skill: { name: '神射', type: '主動 · 40%', text: '對敵軍單體造成傷害率 200% 的攻擊，必定命中。' }, bond: [] },
  { id: 'huangzhong', name: '黃忠', title: '老當益壯', fac: 'shu', star: 4, troop: 'arc', img: 'huangzhong', own: false,
    st: { 武力: 93, 智力: 60, 統率: 82, 速度: 64, 政治: 52 }, skill: { name: '定軍斬將', type: '主動 · 35%', text: '對敵軍主將造成傷害率 240% 的攻擊。' }, bond: [] },

  { id: 'yuejin', name: '樂進', title: '先登', fac: 'wei', star: 3, troop: 'inf', img: 'yuejin', own: true, lv: 15,
    st: { 武力: 80, 智力: 50, 統率: 74, 速度: 66, 政治: 40 }, skill: { name: '驍果', type: '被動', text: '攻城時對城防的傷害提高 20%。' }, bond: ['五子良將：張遼、于禁'] },
  { id: 'liaohua', name: '廖化', title: '蜀中老將', fac: 'shu', star: 3, troop: 'inf', img: 'liaohua', own: true, lv: 17,
    st: { 武力: 74, 智力: 62, 統率: 72, 速度: 64, 政治: 58 }, skill: { name: '先鋒', type: '指揮', text: '戰鬥前 3 回合，我軍全體傷害提高 10%。' }, bond: [] },
  { id: 'lingtong', name: '凌統', title: '國士', fac: 'wu', star: 3, troop: 'inf', img: 'lingtong', own: true, lv: 14,
    st: { 武力: 82, 智力: 52, 統率: 70, 速度: 78, 政治: 36 }, skill: { name: '雙刃', type: '追擊', text: '普通攻擊後，有 30% 機率再攻擊一次。' }, bond: [] },
  { id: 'zhangjiao', name: '張角', title: '大賢良師', fac: 'qun', star: 3, troop: 'arc', img: 'zhangjiao', own: true, lv: 12,
    st: { 武力: 40, 智力: 84, 統率: 68, 速度: 62, 政治: 70 }, skill: { name: '太平要術', type: '主動 · 40%', text: '對敵軍全體造成智力 95% 的計策傷害。' }, bond: [] },
  { id: 'yujin', name: '于禁', title: '毅重', fac: 'wei', star: 3, troop: 'inf', img: 'yujin', own: true, lv: 13,
    st: { 武力: 76, 智力: 64, 統率: 80, 速度: 58, 政治: 54 }, skill: { name: '嚴整', type: '被動', text: '自身受到的普通攻擊傷害降低 15%。' }, bond: ['五子良將：張遼、樂進'] },
  { id: 'zhoucang', name: '周倉', title: '忠勇', fac: 'shu', star: 3, troop: 'inf', img: 'zhoucang', own: true, lv: 16,
    st: { 武力: 81, 智力: 38, 統率: 66, 速度: 70, 政治: 20 }, skill: { name: '護主', type: '被動', text: '主將受到攻擊時，有 40% 機率代替主將承受；自身受到的傷害降低 10%。' }, bond: ['桃園結義的護衛：關羽'] },
  { id: 'dingfeng', name: '丁奉', title: '雪中奮短兵', fac: 'wu', star: 3, troop: 'arc', img: 'dingfeng', own: false,
    st: { 武力: 78, 智力: 66, 統率: 76, 速度: 68, 政治: 50 }, skill: { name: '短兵', type: '主動 · 40%', text: '對敵軍單體造成傷害率 150% 的攻擊。' }, bond: [] },
  { id: 'huaxiong', name: '華雄', title: '西涼猛將', fac: 'qun', star: 3, troop: 'cav', img: 'huaxiong', own: true, lv: 11,
    st: { 武力: 86, 智力: 30, 統率: 70, 速度: 72, 政治: 18 }, skill: { name: '猛攻', type: '被動', text: '普通攻擊傷害提高 15%。' }, bond: [] },
  { id: 'sunce', name: '孫策', title: '小霸王', fac: 'wu', star: 5, troop: 'cav', img: 'sunce', own: false,
    st: { 武力: 95, 智力: 70, 統率: 92, 速度: 90, 政治: 72 }, skill: { name: '霸王之怒', type: '主動 · 35%', text: '對敵軍全體造成傷害率 120% 的攻擊，自身傷害提高 10%。' }, bond: ["江東雙璧：周瑜"] },
  { id: 'machao', name: '馬超', title: '錦馬超', fac: 'shu', star: 5, troop: 'cav', img: 'machao', own: false,
    st: { 武力: 97, 智力: 44, 統率: 86, 速度: 92, 政治: 30 }, skill: { name: '西涼鐵騎', type: '主動 · 40%', text: '對敵軍單體連續突擊 2 次（傷害率 140%、160%）。' }, bond: [] },
  { id: 'guojia', name: '郭嘉', title: '鬼才', fac: 'wei', star: 5, troop: 'arc', img: 'guojia', own: false,
    st: { 武力: 18, 智力: 98, 統率: 80, 速度: 74, 政治: 84 }, skill: { name: '十勝十敗', type: '主動 · 40%', text: '對敵軍全體造成智力 85% 的計策傷害，並使 1 名敵人混亂 1 回合。' }, bond: ["魏之霸業：曹操"] },
  { id: 'dianwei', name: '典韋', title: '古之惡來', fac: 'wei', star: 4, troop: 'inf', img: 'dianwei', own: false,
    st: { 武力: 95, 智力: 35, 統率: 80, 速度: 62, 政治: 20 }, skill: { name: '古之惡來', type: '被動', text: '受到攻擊時，有 40% 機率立刻反擊（傷害率 130%）。' }, bond: ["虎衛：許褚"] },
  { id: 'xuchu', name: '許褚', title: '虎痴', fac: 'wei', star: 4, troop: 'inf', img: 'xuchu', own: false,
    st: { 武力: 96, 智力: 30, 統率: 78, 速度: 64, 政治: 18 }, skill: { name: '裸衣鬥', type: '主動 · 35%', text: '對敵軍單體造成傷害率 190% 的猛擊。' }, bond: ["虎衛：典韋"] },
  { id: 'weiyan', name: '魏延', title: '子午奇謀', fac: 'shu', star: 4, troop: 'inf', img: 'weiyan', own: false,
    st: { 武力: 92, 智力: 64, 統率: 84, 速度: 76, 政治: 40 }, skill: { name: '子午谷', type: '主動 · 40%', text: '對敵軍單體造成傷害率 170% 的奇襲。' }, bond: [] },
  { id: 'jiangwei', name: '姜維', title: '麒麟兒', fac: 'shu', star: 4, troop: 'cav', img: 'jiangwei', own: false,
    st: { 武力: 88, 智力: 88, 統率: 90, 速度: 80, 政治: 66 }, skill: { name: '九伐中原', type: '主動 · 35%', text: '對敵軍單體造成智力 160% 的計策傷害。' }, bond: ["臥龍傳人：諸葛亮"] },
  { id: 'luxun', name: '陸遜', title: '書生都督', fac: 'wu', star: 4, troop: 'arc', img: 'luxun', own: false,
    st: { 武力: 64, 智力: 95, 統率: 90, 速度: 78, 政治: 86 }, skill: { name: '火燒連營', type: '主動 · 35%', text: '對敵軍全體造成智力 80% 的計策傷害並灼燒 2 回合。' }, bond: ["江東都督：呂蒙"] },
  { id: 'lumeng', name: '呂蒙', title: '吳下阿蒙', fac: 'wu', star: 4, troop: 'inf', img: 'lumeng', own: false,
    st: { 武力: 84, 智力: 86, 統率: 88, 速度: 74, 政治: 70 }, skill: { name: '白衣渡江', type: '追擊', text: '普通攻擊後，有 40% 機率再攻擊一個隨機目標（傷害率 120%）。' }, bond: ["江東都督：陸遜"] },
  { id: 'dongzhuo', name: '董卓', title: '魔王', fac: 'qun', star: 4, troop: 'cav', img: 'dongzhuo', own: false,
    st: { 武力: 86, 智力: 70, 統率: 82, 速度: 58, 政治: 30 }, skill: { name: '暴虐', type: '被動', text: '自身造成的傷害提高 24%。' }, bond: [] },
  { id: 'xuhuang', name: '徐晃', title: '周亞夫之風', fac: 'wei', star: 3, troop: 'inf', img: 'xuhuang', own: false,
    st: { 武力: 84, 智力: 58, 統率: 80, 速度: 66, 政治: 48 }, skill: { name: '斷糧', type: '主動 · 40%', text: '對敵軍單體造成傷害率 150% 的攻擊。' }, bond: [] },
  { id: 'pangde', name: '龐德', title: '抬櫬死戰', fac: 'wei', star: 3, troop: 'cav', img: 'pangde', own: false,
    st: { 武力: 87, 智力: 50, 統率: 74, 速度: 72, 政治: 36 }, skill: { name: '抬櫬決死', type: '被動', text: '自身造成的傷害提高 12%。' }, bond: [] },
  { id: 'madai', name: '馬岱', title: '忠勇西涼', fac: 'shu', star: 3, troop: 'cav', img: 'madai', own: false,
    st: { 武力: 80, 智力: 60, 統率: 72, 速度: 78, 政治: 44 }, skill: { name: '斬魏延', type: '追擊', text: '普通攻擊後，有 30% 機率再攻擊一次。' }, bond: [] },
  { id: 'guanping', name: '關平', title: '虎子', fac: 'shu', star: 3, troop: 'inf', img: 'guanping', own: false,
    st: { 武力: 82, 智力: 62, 統率: 74, 速度: 70, 政治: 52 }, skill: { name: '父子同心', type: '主動 · 40%', text: '對敵軍單體造成傷害率 140% 的攻擊。' }, bond: ["父子：關羽"] },
  { id: 'huanggai', name: '黃蓋', title: '苦肉忠臣', fac: 'wu', star: 3, troop: 'inf', img: 'huanggai', own: false,
    st: { 武力: 80, 智力: 68, 統率: 76, 速度: 60, 政治: 56 }, skill: { name: '苦肉計', type: '主動 · 35%', text: '對敵軍全體造成智力 60% 的計策傷害並灼燒 2 回合。' }, bond: [] },
  { id: 'chengpu', name: '程普', title: '江表老將', fac: 'wu', star: 3, troop: 'cav', img: 'chengpu', own: false,
    st: { 武力: 78, 智力: 70, 統率: 82, 速度: 64, 政治: 66 }, skill: { name: '老成持重', type: '指揮', text: '戰鬥前 3 回合，我軍全體受到的傷害降低 12%。' }, bond: [] },
  { id: 'yanliang', name: '顏良', title: '河北名將', fac: 'qun', star: 3, troop: 'cav', img: 'yanliang', own: false,
    st: { 武力: 90, 智力: 40, 統率: 74, 速度: 70, 政治: 30 }, skill: { name: '河北槍王', type: '主動 · 40%', text: '對敵軍單體造成傷害率 150% 的攻擊。' }, bond: ["河北雙雄：文醜"] },
  { id: 'sunshangxiang', name: '孫尚香', title: '弓腰姬', fac: 'wu', star: 5, troop: 'arc', img: 'sunshangxiang', own: false,
    st: { 武力: 86, 智力: 72, 統率: 78, 速度: 94, 政治: 60 }, skill: { name: '弓腰姬', type: '主動 · 40%', text: '對敵軍全體連射兩輪，每輪造成傷害率 75% 的攻擊。' }, bond: ["弓腰姬：劉備", "孫氏：孫策、孫權"] },
  { id: 'caoren', name: '曹仁', title: '天人之勇', fac: 'wei', star: 4, troop: 'inf', img: 'caoren', own: false,
    st: { 武力: 84, 智力: 62, 統率: 94, 速度: 58, 政治: 60 }, skill: { name: '樊城固守', type: '指揮', text: '戰鬥前 3 回合，我軍全體受到的傷害降低 16%。' }, bond: [] },
  { id: 'zhanghe', name: '張郃', title: '巧變名將', fac: 'wei', star: 4, troop: 'cav', img: 'zhanghe', own: false,
    st: { 武力: 89, 智力: 72, 統率: 86, 速度: 84, 政治: 58 }, skill: { name: '巧變', type: '追擊', text: '普通攻擊後，有 40% 機率再造成傷害率 120% 的攻擊。' }, bond: [] },
  { id: 'huangyueying', name: '黃月英', title: '巧手奇才', fac: 'shu', star: 4, troop: 'arc', img: 'huangyueying', own: false,
    st: { 武力: 52, 智力: 90, 統率: 76, 速度: 70, 政治: 80 }, skill: { name: '木牛流馬', type: '主動 · 40%', text: '對敵軍全體造成智力 100% 的計策傷害。' }, bond: ["臥龍伉儷：諸葛亮"] },
  { id: 'yuanshao', name: '袁紹', title: '四世三公', fac: 'qun', star: 4, troop: 'arc', img: 'yuanshao', own: false,
    st: { 武力: 72, 智力: 74, 統率: 86, 速度: 62, 政治: 80 }, skill: { name: '亂擊', type: '主動 · 40%', text: '對敵軍全體造成傷害率 120% 的攻擊。' }, bond: [] },
  { id: 'huatuo', name: '華佗', title: '神醫', fac: 'qun', star: 4, troop: 'arc', img: 'huatuo', own: false,
    st: { 武力: 20, 智力: 92, 統率: 72, 速度: 66, 政治: 70 }, skill: { name: '青囊', type: '被動', text: '每回合為我軍損傷最重的武將回復 9% 兵力。' }, bond: [] },
  { id: 'xiahouyuan', name: '夏侯淵', title: '虎步關右', fac: 'wei', star: 4, troop: 'arc', img: 'xiahouyuan', own: false,
    st: { 武力: 90, 智力: 46, 統率: 76, 速度: 97, 政治: 36 }, skill: { name: '千里奔襲', type: '', text: '' }, bond: [] },
  { id: 'zhenji', name: '甄姬', title: '洛神', fac: 'wei', star: 5, troop: 'arc', img: 'zhenji', own: false,
    st: { 武力: 26, 智力: 95, 統率: 78, 速度: 84, 政治: 74 }, skill: { name: '洛水之盟', type: '', text: '' }, bond: [] },
  { id: 'pangtong', name: '龐統', title: '鳳雛', fac: 'shu', star: 5, troop: 'arc', img: 'pangtong', own: false,
    st: { 武力: 36, 智力: 97, 統率: 80, 速度: 72, 政治: 86 }, skill: { name: '連環計', type: '', text: '' }, bond: [] },
  { id: 'xushu', name: '徐庶', title: '走馬薦賢', fac: 'shu', star: 4, troop: 'inf', img: 'xushu', own: false,
    st: { 武力: 78, 智力: 87, 統率: 80, 速度: 76, 政治: 80 }, skill: { name: '擊劍任俠', type: '', text: '' }, bond: [] },
  { id: 'lusu', name: '魯肅', title: '榻上定策', fac: 'wu', star: 4, troop: 'inf', img: 'lusu', own: false,
    st: { 武力: 54, 智力: 88, 統率: 90, 速度: 62, 政治: 94 }, skill: { name: '榻上對策', type: '', text: '' }, bond: [] },
  { id: 'xiaoqiao', name: '小喬', title: '國色', fac: 'wu', star: 5, troop: 'arc', img: 'xiaoqiao', own: false,
    st: { 武力: 28, 智力: 93, 統率: 74, 速度: 92, 政治: 68 }, skill: { name: '國色天香', type: '', text: '' }, bond: [] },
  { id: 'wenchou', name: '文醜', title: '河北虎將', fac: 'qun', star: 3, troop: 'cav', img: 'wenchou', own: false,
    st: { 武力: 89, 智力: 36, 統率: 72, 速度: 74, 政治: 28 }, skill: { name: '河北虎將', type: '主動 · 40%', text: '對敵軍單體造成傷害率 150% 的攻擊。' }, bond: ["河北雙雄：顏良"] },
  { id: 'guanxing', name: '關興', title: '少年虎將', fac: 'shu', star: 3, troop: 'cav', img: 'guanxing', own: false,
    st: { 武力: 82, 智力: 60, 統率: 72, 速度: 74, 政治: 50 }, skill: { name: '承父志', type: '主動 · 40%', text: '對敵軍單體造成傷害率 140% 的攻擊。' }, bond: ["虎子：關平"] },
  { id: 'zhoutai', name: '周泰', title: '捨身護主', fac: 'wu', star: 3, troop: 'inf', img: 'zhoutai', own: false,
    st: { 武力: 84, 智力: 44, 統率: 82, 速度: 62, 政治: 40 }, skill: { name: '不屈', type: '反擊', text: '受到攻擊時，有 35% 機率反擊，造成傷害率 110% 的攻擊。' }, bond: [] }
];

ZL.PLAYER = {
  alias: '赤壁孤狼', fac: 'shu', season: '第一季 · 群雄割據', daysLeft: 18,
  res: { 糧: [18240, 30000, 2400], 木: [12680, 30000, 1800], 鐵: [9420, 30000, 1500], 石: [7310, 30000, 1200] },
  coin: 4280, tokens: 12, pity: 13,
  home: [9, 16] /* 主城的六角格（col,row） */
};

/* 城池與各國首都：座標定義在 rules.js（伺服器共用） */
ZL.CITIES = ZLR.CITIES.map(c => Object.assign({ fac: null }, c));
ZL.CAPITALS = ZLR.CAPITALS;

/** 自己的領地看得到幾格遠（戰爭迷霧）：密探所 Lv2、5、9 各多一格 */
ZL.seeLand = l => 3 + (l >= 2) + (l >= 5) + (l >= 9);
/* 建築：sheet/idx 對應建築圖示拼圖；eff(lv) 回傳效果文字 */
{
  const R = window.ZLR, num = n => Math.round(n).toLocaleString('en-US'), sp = () => ZL.Net ? ZL.Net.speed() : 20, B = o => ({ bld: Object.assign({ palace: 0, store: 0, barracks: 0, drill: 0 }, o) }), make = (w, l) => l ? `${w} +${num(l * R.BLD_PROD * sp())}／小時` : '還沒開始產';
ZL.BUILDINGS = [
  { id: 'palace', name: '主城府', desc: '主城的核心。其他建築的等級不能超過它；等級越高，能帶的強將越多、能佔的土地越多。', eff: l => `土地上限 ${R.landMax(B({ palace: l }))} 格、每隊統御 ${R.costMax(B({ palace: l }))}` },
  { id: 'farm', name: '農田', desc: '產出糧草。士兵每小時都要吃糧，出征、補兵、蓋房子也要。糧草歸零，全軍傷害 -30%。', eff: l => make('糧', l) },
  { id: 'lumber', name: '伐木場', desc: '產出木材。蓋房子最需要木材，補兵也要一點。', eff: l => make('木', l) },
  { id: 'mine', name: '礦場', desc: '產出鐵礦。蓋兵營、校場要很多，強化和鍛造兵器也要。', eff: l => make('鐵', l) },
  { id: 'quarry', name: '採石場', desc: '產出石材。蓋城牆和倉庫要很多。', eff: l => make('石', l) },
  { id: 'store', name: '倉庫', desc: '每種資源最多能放多少。滿了就不會再增加，要升級大建築之前先把倉庫蓋高。四成是保護量，別人搶不走。', eff: l => `每種資源上限 ${num(R.CAPS[l])}` },
  { id: 'barracks', name: '兵營', desc: '提高每位武將可以帶的兵力。兵越多越強，但是也越會吃糧。', eff: l => `每位武將帶兵 ${num(R.troopCap(B({ barracks: l })))}` },
  { id: 'drill', name: '校場', max: 5, desc: '決定可以同時出征的隊伍數量。', eff: l => `可出征 ${Math.max(1, l)} 隊` },
  { id: 'wall', name: '城牆', desc: '你的土地沒有派部隊駐守時，由屯田兵看守。城牆越高，屯田兵和守城的部隊越強。', eff: l => `屯田兵等級 +${Math.floor(l / 2)}` },
  { id: 'strat', name: '軍機處', desc: '出征和試煉之前先推演，告訴你勝率；軍師每天能獻計三次，幫你挑陣容；還會定時幫你寫錦囊。', eff: l => l ? `每次推演 ${Math.min(200, 20 + 20 * l)} 場` : '只看得到大概的強弱' },
  { id: 'relay', name: '驛站', desc: '提升所有部隊的行軍速度。', eff: l => `行軍速度 +${l * 5}%` },
  { id: 'spy', name: '密探所', desc: '偵查敵國土地上的駐軍，知道對方帶了誰、擺什麼陣，才能換一隊去剋他。', eff: l => l >= 3 ? '看得到武將、陣形、戰法，還能推演勝率' : l ? '看得到武將和陣形（Lv3 看得到戰法）' : '不能偵查' }
];
}

/* 部隊：每隊 3 個位置（主將、副將、副將） */
ZL.SQUADS = [['guanyu', 'zhangfei', 'liubei'], ['zhaoyun', 'zhugeliang', null], [null, null, null], [null, null, null], [null, null, null]];
/* 羈絆：直接用規則那一份，才不會兩邊不一樣 */
ZL.BONDS = ((window.ZLR || {}).BONDS || []).map(b => ({ name: b.name, need: b.need, eff: [['all', '全屬性'], ['int', '智力'], ['def', '統率'], ['dmg', '傷害']].filter(x => b[x[0]]).map(x => `${x[1]} +${Math.round(b[x[0]] * 100)}%`).concat(b.spd ? [`速度 +${b.spd}`] : []).join('、') }));
ZL.RIMG = { 糧: 'res-grain', 木: 'res-wood', 鐵: 'res-iron', 石: 'res-stone' };
ZL.ri = (k, cls) => `<img class="rimg ${cls || ''}" src="assets/ui/${ZL.RIMG[k]}.webp" alt="${k}">`;
ZL.RCOL = { 糧: '#e9c47a', 木: '#9bc57a', 鐵: '#a9b8c9', 石: '#c9b49a' };

/* 立繪臉部位置（x, y, 臉寬，皆為比例），用來對齊卡片、詳情與招募演出 */
ZL.FOCUS = {"xiahouyuan": [0.58, 0.31, 0.17], "zhenji": [0.565, 0.13, 0.16], "pangtong": [0.57, 0.13, 0.17], "xushu": [0.474, 0.108, 0.16], "lusu": [0.516, 0.133, 0.17], "xiaoqiao": [0.468, 0.255, 0.16], "guanyu": [0.61, 0.278, 0.152], "zhugeliang": [0.571, 0.136, 0.189], "liubei": [0.533, 0.142, 0.21], "caocao": [0.582, 0.161, 0.208], "simayi": [0.518, 0.216, 0.247], "sunquan": [0.546, 0.151, 0.225], "zhouyu": [0.496, 0.144, 0.227], "lubu": [0.458, 0.224, 0.219], "zhangliao": [0.465, 0.294, 0.18], "zhaoyun": [0.562, 0.214, 0.184], "ganning": [0.488, 0.188, 0.137], "diaochan": [0.609, 0.22, 0.24], "xiahoudun": [0.545, 0.235, 0.212], "zhangfei": [0.556, 0.316, 0.19], "taishici": [0.51, 0.174, 0.212], "huangzhong": [0.463, 0.346, 0.211], "yuejin": [0.521, 0.261, 0.219], "liaohua": [0.616, 0.172, 0.19], "lingtong": [0.505, 0.234, 0.161], "zhangjiao": [0.567, 0.22, 0.155], "yujin": [0.547, 0.179, 0.208], "zhoucang": [0.56, 0.17, 0.17], "dingfeng": [0.653, 0.189, 0.199], "huaxiong": [0.57, 0.18, 0.2], "sunce": [0.583, 0.21, 0.15], "machao": [0.52, 0.278, 0.156], "guojia": [0.58, 0.203, 0.199], "dianwei": [0.479, 0.274, 0.171], "xuchu": [0.538, 0.204, 0.154], "weiyan": [0.468, 0.196, 0.165], "jiangwei": [0.549, 0.249, 0.164], "luxun": [0.57, 0.185, 0.18], "lumeng": [0.57, 0.163, 0.199], "dongzhuo": [0.585, 0.151, 0.142], "xuhuang": [0.624, 0.224, 0.181], "pangde": [0.5, 0.289, 0.18], "madai": [0.632, 0.2, 0.189], "guanping": [0.607, 0.191, 0.163], "huanggai": [0.581, 0.185, 0.201], "chengpu": [0.542, 0.28, 0.171], "yanliang": [0.632, 0.224, 0.14], "sunshangxiang": [0.664, 0.179, 0.216], "caoren": [0.574, 0.197, 0.156], "zhanghe": [0.593, 0.221, 0.178], "huangyueying": [0.628, 0.191, 0.224], "yuanshao": [0.588, 0.191, 0.171], "huatuo": [0.533, 0.194, 0.195], "wenchou": [0.546, 0.234, 0.155], "guanxing": [0.546, 0.229, 0.159], "zhoutai": [0.604, 0.209, 0.194]};
