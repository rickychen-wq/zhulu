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
    skill: { name: '八陣圖', type: '指揮', text: '戰鬥前 2 回合，我軍全體受到的傷害降低 35%，並有 30% 機率反彈敵方計策。' },
    bond: ['三顧茅廬：劉備'] },
  { id: 'liubei', name: '劉備', title: '仁德之主', fac: 'shu', star: 5, troop: 'inf', img: 'liubei', own: true, lv: 25,
    st: { 武力: 73, 智力: 78, 統率: 88, 速度: 72, 政治: 90 },
    skill: { name: '仁德', type: '被動', text: '每回合恢復我軍兵力最低的武將 15% 兵力，效果持續整場戰鬥。' },
    bond: ['桃園結義：關羽、張飛', '三顧茅廬：諸葛亮'] },
  { id: 'caocao', name: '曹操', title: '亂世奸雄', fac: 'wei', star: 5, troop: 'cav', img: 'caocao', own: false,
    st: { 武力: 72, 智力: 91, 統率: 99, 速度: 70, 政治: 94 },
    skill: { name: '挾天子以令諸侯', type: '指揮', text: '戰鬥開始時，我軍全體統率提高 20%，持續 3 回合；敵軍主將有 40% 機率陷入混亂 1 回合。' },
    bond: ['魏之霸業：司馬懿'] },
  { id: 'simayi', name: '司馬懿', title: '冢虎', fac: 'wei', star: 5, troop: 'inf', img: 'simayi', own: false,
    st: { 武力: 62, 智力: 98, 統率: 93, 速度: 60, 政治: 88 },
    skill: { name: '鷹視狼顧', type: '被動', text: '敵軍每次發動戰法時，有 50% 機率使其失效，並造成智力 100% 的計策傷害。' },
    bond: ['魏之霸業：曹操'] },
  { id: 'sunquan', name: '孫權', title: '碧眼兒', fac: 'wu', star: 5, troop: 'arc', img: 'sunquan', own: false,
    st: { 武力: 76, 智力: 80, 統率: 92, 速度: 78, 政治: 88 },
    skill: { name: '江東之主', type: '指揮', text: '我軍全體速度提高 15；隊伍中每有一位吳國武將，傷害再提高 5%。' },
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
    st: { 武力: 74, 智力: 62, 統率: 72, 速度: 64, 政治: 58 }, skill: { name: '先鋒', type: '指揮', text: '戰鬥第 1 回合，我軍全體傷害提高 10%。' }, bond: [] },
  { id: 'lingtong', name: '凌統', title: '國士', fac: 'wu', star: 3, troop: 'inf', img: 'lingtong', own: true, lv: 14,
    st: { 武力: 82, 智力: 52, 統率: 70, 速度: 78, 政治: 36 }, skill: { name: '雙刃', type: '追擊', text: '普通攻擊後，有 30% 機率再攻擊一次。' }, bond: [] },
  { id: 'zhangjiao', name: '張角', title: '大賢良師', fac: 'qun', star: 3, troop: 'arc', img: 'zhangjiao', own: true, lv: 12,
    st: { 武力: 40, 智力: 84, 統率: 68, 速度: 62, 政治: 70 }, skill: { name: '太平要術', type: '主動 · 35%', text: '對敵軍全體造成智力 70% 的計策傷害。' }, bond: [] },
  { id: 'yujin', name: '于禁', title: '毅重', fac: 'wei', star: 3, troop: 'inf', img: 'yujin', own: true, lv: 13,
    st: { 武力: 76, 智力: 64, 統率: 80, 速度: 58, 政治: 54 }, skill: { name: '嚴整', type: '被動', text: '自身受到的普通攻擊傷害降低 15%。' }, bond: ['五子良將：張遼、樂進'] },
  { id: 'zhoucang', name: '周倉', title: '忠勇', fac: 'shu', star: 3, troop: 'inf', img: 'zhoucang', own: true, lv: 16,
    st: { 武力: 81, 智力: 38, 統率: 66, 速度: 70, 政治: 20 }, skill: { name: '護主', type: '被動', text: '主將受到攻擊時，有 30% 機率代替主將承受。' }, bond: ['桃園結義的護衛：關羽'] },
  { id: 'dingfeng', name: '丁奉', title: '雪中奮短兵', fac: 'wu', star: 3, troop: 'arc', img: 'dingfeng', own: false,
    st: { 武力: 78, 智力: 66, 統率: 76, 速度: 68, 政治: 50 }, skill: { name: '短兵', type: '主動 · 40%', text: '對敵軍單體造成傷害率 150% 的攻擊。' }, bond: [] },
  { id: 'huaxiong', name: '華雄', title: '西涼猛將', fac: 'qun', star: 3, troop: 'cav', img: 'huaxiong', own: true, lv: 11,
    st: { 武力: 86, 智力: 30, 統率: 70, 速度: 72, 政治: 18 }, skill: { name: '猛攻', type: '被動', text: '普通攻擊傷害提高 15%。' }, bond: [] }
];

ZL.PLAYER = {
  alias: '赤壁孤狼', fac: 'shu', season: '第一季 · 群雄割據', daysLeft: 18,
  res: { 糧: [18240, 30000, 2400], 木: [12680, 30000, 1800], 鐵: [9420, 30000, 1500], 石: [7310, 30000, 1200] },
  coin: 4280, tokens: 12, pity: 13,
  home: [9, 16] /* 主城的六角格（col,row） */
};

/* 城池：col,row 為六角格座標；lv: 1 縣城 2 郡城 3 洛陽 */
ZL.CITIES = [
  { name: '洛陽', c: 15, r: 11, lv: 3, fac: null },
  { name: '許昌', c: 19, r: 8, lv: 2, fac: 'wei' }, { name: '鄴城', c: 17, r: 4, lv: 2, fac: 'wei' },
  { name: '長安', c: 9, r: 9, lv: 2, fac: null }, { name: '成都', c: 5, r: 18, lv: 2, fac: 'shu' },
  { name: '襄陽', c: 14, r: 16, lv: 2, fac: 'shu' }, { name: '建業', c: 25, r: 17, lv: 2, fac: 'wu' },
  { name: '虎牢關', c: 17, r: 10, lv: 1, fac: null }, { name: '漢中', c: 7, r: 13, lv: 1, fac: 'shu' },
  { name: '宛城', c: 13, r: 13, lv: 1, fac: null }, { name: '濮陽', c: 21, r: 6, lv: 1, fac: 'wei' },
  { name: '下邳', c: 23, r: 11, lv: 1, fac: 'wu' }, { name: '江陵', c: 11, r: 19, lv: 1, fac: 'shu' },
  { name: '柴桑', c: 20, r: 19, lv: 1, fac: 'wu' }, { name: '天水', c: 4, r: 10, lv: 1, fac: null },
  { name: '北平', c: 24, r: 3, lv: 1, fac: 'wei' }, { name: '吳郡', c: 27, r: 20, lv: 1, fac: 'wu' }
];
ZL.CAPITALS = { wei: [19, 6], shu: [7, 17], wu: [24, 18] };
