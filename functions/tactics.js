/* 《逐鹿》戰法資料：狀態、陣形、地形、天氣、50 位武將的自帶戰法、40 個可學戰法。
 * 所有說明文字都由這裡的數字自動產生，畫面寫的和實際效果永遠一致。
 *
 * 戰法格式：{ n 名稱, ic 圖示用的一個字, t 類型, q 品階, rate 發動率, prep 準備回合, fx:[效果…] }
 *   t：act 主動｜chase 追擊｜cmd 指揮｜pas 被動
 * 效果格式：{ w 時機, k 種類, to 對象, m 倍率, i 1=計策傷害, p 機率, n 回合, v 數值, s 狀態或屬性, if 條件, xif/x 條件加成, el 屬性 }
 *   w：act 發動｜chase 普攻後｜start 開戰｜round 每回合開始｜hit 被打時｜foeact 敵人發動主動時｜low 兵力首次低於一半｜cast 自己發動主動後｜dodge 閃避後｜death 倒下時 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  /* ================= 狀態 ================= */
  R.ST = {
    stun: { n: '暈眩', ic: '暈', bad: 1, ctl: 1, d: '不能行動' },
    confuse: { n: '混亂', ic: '亂', bad: 1, ctl: 1, d: '攻擊和戰法會打到隨便一個人，包括自己人' },
    silence: { n: '技窮', ic: '默', bad: 1, ctl: 1, d: '不能發動主動戰法' },
    disarm: { n: '繳械', ic: '繳', bad: 1, ctl: 1, d: '不能普通攻擊，也不能追擊' },
    fear: { n: '恐懼', ic: '懼', bad: 1, d: '造成的傷害降低 30%' },
    burn: { n: '灼燒', ic: '火', bad: 1, dot: 1, el: 'fire', d: '每次行動前受到計策傷害。東風更痛，下雨會熄滅' },
    poison: { n: '中毒', ic: '毒', bad: 1, dot: 1, d: '每次行動前受到傷害，受到的治療減半' },
    rout: { n: '潰散', ic: '潰', bad: 1, dot: 1, d: '每次行動前受到傷害，全隊士氣 -3' },
    soak: { n: '水淹', ic: '水', bad: 1, d: '速度 -20、造成的兵刃傷害降低 15%，不會被點燃，但雷擊特別痛' },
    shield: { n: '護盾', ic: '盾', d: '先抵擋一定數量的傷害' },
    taunt: { n: '嘲諷', ic: '嘲', d: '敵人的單體攻擊會被吸引過來' },
    insight: { n: '洞察', ic: '察', d: '不會被控制（暈眩、混亂、技窮、繳械）' },
    first: { n: '先攻', ic: '先', d: '這回合最先行動' },
    double: { n: '連擊', ic: '連', d: '普通攻擊打兩次' },
    dodge: { n: '閃避', ic: '閃', d: '有機率完全躲開攻擊' },
    leech: { n: '倒戈', ic: '吸', d: '造成傷害時恢復兵力' }
  };
  R.MODS = { atk: '武力', int: '智力', def: '統率', spd: '速度', dmg: '造成的傷害', grd: '受到的傷害', rate: '主動戰法發動率', crit: '會心率', heal: '治療效果' };

  /* ================= 陣形：每種剋兩種、被兩種剋 ================= */
  R.FORMS = {
    fengshi: { n: '鋒矢陣', ic: '矢', up: '前 2 回合全軍造成的傷害 +20%', dn: '全軍受到的傷害 +6%', beat: ['heyi', 'fangyuan'], why: '一點突破，撕開包圍' },
    heyi: { n: '鶴翼陣', ic: '翼', up: '群體戰法傷害 +30%', dn: '主將受到的傷害 +4%', beat: ['fangyuan', 'yulin'], why: '兩翼合圍，圓陣動不了' },
    fangyuan: { n: '方圓陣', ic: '圓', up: '全軍受到的傷害 -10%', dn: '造成的傷害 -4%', beat: ['yulin', 'yanxing'], why: '四面都是盾，魚鱗咬不進來' },
    yulin: { n: '魚鱗陣', ic: '鱗', up: '主將受到的傷害 -25%', dn: '副將受到的傷害 +8%', beat: ['yanxing', 'changshe'], why: '層層疊上去，散開的陣一衝就垮' },
    yanxing: { n: '雁行陣', ic: '雁', up: '弓兵造成的傷害 +24%，計策傷害 +13%', dn: '全軍速度 -5', beat: ['changshe', 'fengshi'], why: '箭雨先到，衝過來的都是靶' },
    changshe: { n: '長蛇陣', ic: '蛇', up: '全軍速度 +12，追擊發動率 +12%', dn: '受到的兵刃傷害 +5%', beat: ['fengshi', 'heyi'], why: '繞到側面，咬住就不放' }
  };
  R.FORM_IDS = Object.keys(R.FORMS);
  R.FORM_BEAT = 0.1;    // 剋制：對方傷害 -10%，我方傷害 +5%
  /** 1＝a 剋 b，-1＝被剋，0＝不相剋 */
  R.formVs = (a, b) => !a || !b || a === b ? 0 : R.FORMS[a].beat.includes(b) ? 1 : R.FORMS[b].beat.includes(a) ? -1 : 0;

  /* ================= 地形與天氣 ================= */
  R.TERR = {
    平原: '騎兵傷害 +10%', 農田: '治療效果 +15%', 森林: '弓兵傷害 +10%、火系 +25%，騎兵 -10%',
    丘陵: '步兵傷害 +10%', 山地: '騎兵傷害 -15%，守方受到的傷害 -6%', 河岸: '水淹多 1 回合，守方受到的傷害 -6%', 城池: '守方受到的傷害 -12%'
  };
  R.WX = {
    sun: { n: '晴', ic: '晴', d: '沒有特別影響' },
    rain: { n: '雨', ic: '雨', d: '灼燒會熄滅、火系傷害減半，弓兵 -10%，雷擊 +25%' },
    fog: { n: '大霧', ic: '霧', d: '單體攻擊有 15% 打空，偵查結果不準' },
    east: { n: '東風', ic: '風', d: '火系傷害 +30%，灼燒多 1 回合' },
    snow: { n: '雪', ic: '雪', d: '全軍速度 -10，治療效果 -20%，行軍變慢 20%' }
  };
  const HOUR = 3600e3;
  /** 每天 07:00 起每 3 小時換一次天氣（台灣時間），00:00～07:00 固定一種 */
  R.wxAt = now => {
    const d = new Date(now + 8 * HOUR), h = d.getUTCHours(), day = Math.floor((now + 8 * HOUR) / 864e5);
    const slot = h < 7 ? 0 : 1 + Math.floor((h - 7) / 3), from = h < 7 ? 0 : 7 + (slot - 1) * 3, to = h < 7 ? 7 : Math.min(24, from + 3);
    const x = R.hash(day * 7 + slot, 9176), base = day * 864e5 - 8 * HOUR;
    const id = x < 0.36 ? 'sun' : x < 0.56 ? 'rain' : x < 0.7 ? 'fog' : x < 0.88 ? 'east' : 'snow';
    return { id, night: h >= 19 || h < 7, from: base + from * HOUR, to: base + to * HOUR };
  };
  /** 接下來幾段天氣（預報） */
  R.wxNext = (now, n) => { const out = []; let t = R.wxAt(now).to; for (let i = 0; i < n; i++) { const w = R.wxAt(t + 1000); out.push(w); t = w.to; } return out; };

  /* ================= 自帶戰法（50 位武將） ================= */
  const T = R.TAC = {};
  const inn = (g, o) => { T['g_' + g] = Object.assign({ innate: g, q: 'S' }, o); };
  // --- 五星 ---
  inn('guanyu', { n: '青龍斬', ic: '龍', t: 'act', rate: 0.35, fx: [{ k: 'dmg', to: 'e1', m: 0.7 }, { k: 'dmg', to: 'same', m: 0.85 }, { k: 'dmg', to: 'same', m: 1.15, crit: 1 }] });
  inn('zhugeliang', { n: '八陣圖', ic: '陣', t: 'cmd', fx: [{ k: 'mod', to: 'aa', s: 'grd', v: -0.22, n: 4 }, { w: 'round', k: 'st', to: 'e1', s: 'silence', n: 1, p: 0.45 }] });
  inn('liubei', { n: '仁德', ic: '仁', t: 'pas', fx: [{ w: 'round', k: 'heal', to: 'a1', m: 1.7 }, { w: 'round', k: 'cleanse', to: 'a1', v: 1, p: 0.7 }] });
  inn('caocao', { n: '挾天子以令諸侯', ic: '令', t: 'cmd', fx: [{ k: 'mod', to: 'aa', s: 'dmg', v: 0.22, n: 5 }, { k: 'mod', to: 'ea', s: 'def', v: -0.16, n: 5 }] });
  inn('simayi', { n: '鷹視狼顧', ic: '狼', t: 'pas', fx: [{ w: 'foeact', k: 'dmg', to: 'src', m: 1.25, i: 1, p: 0.65 }, { w: 'foeact', k: 'mod', to: 'src', s: 'int', v: -0.15, n: 2, p: 0.65 }] });
  inn('sunquan', { n: '江東之主', ic: '主', t: 'cmd', fx: [{ k: 'mod', to: 'aa', s: 'dmg', v: 0.12, n: 8 }, { k: 'mod', to: 'aa', s: 'spd', v: 14, n: 8 }, { w: 'round', k: 'st', to: 'ar', s: 'double', n: 1, p: 0.5 }] });
  inn('zhouyu', { n: '赤壁烈焰', ic: '焰', t: 'act', rate: 0.38, fx: [{ k: 'det', to: 'ea', m: 1.25, el: 'fire' }, { k: 'dmg', to: 'ea', m: 0.5, i: 1, el: 'fire' }, { k: 'st', to: 'ea', s: 'burn', v: 0.36, n: 2 }] });
  inn('lubu', { n: '無雙亂舞', ic: '舞', t: 'act', rate: 0.35, fx: [{ k: 'dmg', to: 'ea', m: 0.95 }, { k: 'dmg', to: 'ea', m: 0.95 }, { k: 'mod', to: 'me', s: 'grd', v: 0.1, n: 2 }] });
  inn('sunce', { n: '霸王之怒', ic: '霸', t: 'act', rate: 0.4, fx: [{ k: 'dmg', to: 'ea', m: 0.9 }, { k: 'st', to: 'ea', s: 'fear', n: 1, p: 0.4 }, { k: 'mod', to: 'me', s: 'atk', v: 0.1, n: 3 }] });
  inn('machao', { n: '西涼鐵騎', ic: '騎', t: 'act', rate: 0.38, fx: [{ k: 'dmg', to: 'e1', m: 1.2 }, { k: 'dmg', to: 'same', m: 1.2, xif: { r: [1, 3] }, x: 1.3 }, { w: 'start', k: 'st', to: 'me', s: 'first', n: 2 }] });
  inn('guojia', { n: '十勝十敗', ic: '謀', t: 'cmd', fx: [{ k: 'mod', to: 'ea', s: 'dmg', v: -0.1, n: 3 }, { w: 'round', k: 'dmg', to: 'e2', m: 0.45, i: 1 }, { w: 'round', k: 'st', to: 'e1', s: 'silence', n: 1, p: 0.2 }] });
  inn('sunshangxiang', { n: '弓腰姬', ic: '弓', t: 'pas', fx: [{ w: 'round', k: 'st', to: 'me', s: 'double', n: 1, p: 0.75 }, { w: 'atk', k: 'st', to: 'same', s: 'disarm', n: 1, p: 0.12 }] });
  // --- 四星 ---
  inn('zhangliao', { n: '威震逍遙津', ic: '威', t: 'act', rate: 0.38, q: 'A', fx: [{ k: 'dmg', to: 'e1', m: 1.45 }, { k: 'st', to: 'same', s: 'fear', n: 1 }, { k: 'morale', to: 'e', v: -6 }] });
  inn('zhaoyun', { n: '七進七出', ic: '槍', t: 'chase', rate: 0.45, q: 'A', fx: [{ k: 'dmg', to: 'e1', m: 0.9 }, { k: 'st', to: 'me', s: 'dodge', v: 0.25, n: 1 }] });
  inn('ganning', { n: '百騎劫營', ic: '劫', t: 'act', rate: 0.32, q: 'A', fx: [{ k: 'dmg', to: 'ea', m: 0.66, xif: { night: 1 }, x: 1.35 }, { k: 'st', to: 'ea', s: 'confuse', n: 1, p: 0.15 }, { k: 'morale', to: 'e', v: -3 }] });
  inn('diaochan', { n: '離間', ic: '魅', t: 'act', rate: 0.32, q: 'A', fx: [{ k: 'st', to: 'e2', s: 'confuse', n: 1 }, { k: 'dmg', to: 'same', m: 0.45, i: 1 }] });
  inn('xiahoudun', { n: '拔矢啖睛', ic: '睛', t: 'pas', q: 'A', fx: [{ w: 'hit', k: 'dmg', to: 'src', m: 1.05, p: 0.45 }, { w: 'low', k: 'mod', to: 'me', s: 'atk', v: 0.35, n: 8 }] });
  inn('zhangfei', { n: '據水斷橋', ic: '吼', t: 'act', rate: 0.35, q: 'A', fx: [{ k: 'dmg', to: 'ea', m: 0.5 }, { k: 'st', to: 'ea', s: 'fear', n: 1, p: 0.6 }, { k: 'st', to: 'e1', s: 'stun', n: 1, p: 0.25 }] });
  inn('taishici', { n: '神射', ic: '射', t: 'act', rate: 0.4, q: 'A', fx: [{ k: 'dmg', to: 'e1', m: 1.65, el: 'arrow', sure: 1 }, { k: 'mod', to: 'same', s: 'def', v: -0.1, n: 2 }] });
  inn('huangzhong', { n: '定軍斬將', ic: '斬', t: 'act', rate: 0.42, prep: 1, q: 'A', fx: [{ k: 'dmg', to: 'el', m: 4.2, sure: 1 }] });
  inn('dianwei', { n: '古之惡來', ic: '戟', t: 'pas', q: 'A', fx: [{ k: 'st', to: 'me', s: 'taunt', n: 3 }, { k: 'mod', to: 'me', s: 'grd', v: -0.12, n: 3 }, { w: 'hit', k: 'dmg', to: 'src', m: 1.05, p: 0.45 }] });
  inn('xuchu', { n: '裸衣鬥', ic: '虎', t: 'act', rate: 0.46, q: 'A', fx: [{ k: 'dmg', to: 'e1', m: 2.6 }, { k: 'mod', to: 'me', s: 'atk', v: 0.15, n: 2 }, { k: 'mod', to: 'me', s: 'grd', v: 0.08, n: 2 }] });
  inn('weiyan', { n: '子午谷奇謀', ic: '奇', t: 'act', rate: 0.4, prep: 1, q: 'A', fx: [{ k: 'dmg', to: 'e2', m: 1.95 }, { k: 'morale', to: 'e', v: -6 }] });
  inn('jiangwei', { n: '九伐中原', ic: '伐', t: 'act', rate: 0.4, q: 'A', fx: [{ k: 'dmg', to: 'e1', m: 0.8 }, { k: 'dmg', to: 'same', m: 0.8, i: 1 }, { k: 'mod', to: 'me', s: 'dmg', v: 0.05, n: 8, stack: 5 }] });
  inn('luxun', { n: '火燒連營', ic: '燒', t: 'act', rate: 0.35, q: 'A', fx: [{ k: 'st', to: 'ea', s: 'burn', v: 0.36, n: 2 }, { k: 'dmg', to: 'ea', m: 0.3, i: 1, el: 'fire', xif: { st: 'burn' }, x: 1.3 }] });
  inn('lumeng', { n: '白衣渡江', ic: '渡', t: 'chase', rate: 0.5, q: 'A', fx: [{ k: 'dmg', to: 'e1', m: 1.55 }, { k: 'st', to: 'same', s: 'silence', n: 1, p: 0.75 }] });
  inn('dongzhuo', { n: '暴虐', ic: '虐', t: 'pas', q: 'A', fx: [{ k: 'st', to: 'me', s: 'leech', v: 0.42, n: 8 }, { k: 'mod', to: 'me', s: 'dmg', v: 0.35, n: 8 }] });
  inn('caoren', { n: '樊城固守', ic: '守', t: 'cmd', q: 'A', fx: [{ k: 'mod', to: 'aa', s: 'grd', v: -0.17, n: 3 }, { k: 'st', to: 'me', s: 'taunt', n: 3 }, { k: 'shield', to: 'me', m: 1.6 }] });
  inn('zhanghe', { n: '巧變', ic: '變', t: 'chase', rate: 0.42, q: 'A', fx: [{ k: 'dmg', to: 'e1', m: 0.95 }, { k: 'dispel', to: 'same', v: 1 }, { k: 'mod', to: 'me', s: 'spd', v: 8, n: 3 }] });
  inn('huangyueying', { n: '木牛流馬', ic: '機', t: 'act', rate: 0.4, q: 'A', fx: [{ k: 'shield', to: 'a2', m: 0.65, i: 1 }, { k: 'cleanse', to: 'same', v: 1 }, { k: 'dmg', to: 'e1', m: 0.5, i: 1 }] });
  inn('yuanshao', { n: '四世三公', ic: '袁', t: 'act', rate: 0.44, q: 'A', fx: [{ k: 'dmg', to: 'ea', m: 1.35, el: 'arrow' }, { k: 'morale', to: 'a', v: 8 }] });
  inn('huatuo', { n: '青囊', ic: '醫', t: 'pas', q: 'A', fx: [{ w: 'round', k: 'heal', to: 'a1', m: 1.4 }, { w: 'round', k: 'cleanse', to: 'a1', v: 1, p: 0.35 }] });
  // --- 三星 ---
  inn('yuejin', { n: '先登', ic: '登', t: 'pas', q: 'B', fx: [{ k: 'st', to: 'me', s: 'first', n: 2 }, { k: 'mod', to: 'me', s: 'dmg', v: 0.32, n: 2 }, { k: 'mod', to: 'me', s: 'dmg', v: 0.06, n: 8, tag: 'b' }] });
  inn('liaohua', { n: '先鋒', ic: '先', t: 'cmd', q: 'B', fx: [{ k: 'mod', to: 'aa', s: 'dmg', v: 0.14, n: 4 }, { k: 'morale', to: 'a', v: 12 }] });
  inn('lingtong', { n: '雙刃', ic: '刃', t: 'chase', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 0.8 }, { k: 'st', to: 'same', s: 'disarm', n: 1, p: 0.3 }] });
  inn('zhangjiao', { n: '太平要術', ic: '雷', t: 'act', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'er', m: 0.65, i: 1, el: 'thunder', xif: { st: 'soak' }, x: 1.6 }, { k: 'dmg', to: 'er', m: 0.65, i: 1, el: 'thunder', xif: { st: 'soak' }, x: 1.6 }, { k: 'dmg', to: 'er', m: 0.65, i: 1, el: 'thunder', xif: { st: 'soak' }, x: 1.6 }] });
  inn('yujin', { n: '毅重', ic: '毅', t: 'pas', q: 'B', fx: [{ k: 'mod', to: 'me', s: 'grd', v: -0.16, n: 8 }, { k: 'shield', to: 'aa', m: 0.42 }] });
  inn('zhoucang', { n: '護主', ic: '護', t: 'pas', q: 'B', fx: [{ k: 'guard', to: 'al', v: 0.6 }, { k: 'mod', to: 'me', s: 'grd', v: -0.22, n: 8 }] });
  inn('dingfeng', { n: '雪中奮短兵', ic: '短', t: 'act', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 1.3, xif: { wx: 'snow' }, x: 1.5 }] });
  inn('huaxiong', { n: '猛攻', ic: '猛', t: 'pas', q: 'B', fx: [{ k: 'mod', to: 'me', s: 'dmg', v: 0.25, n: 8 }, { k: 'mod', to: 'me', s: 'crit', v: 0.15, n: 8 }] });
  inn('xuhuang', { n: '斷糧', ic: '斷', t: 'act', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 0.95 }, { k: 'st', to: 'same', s: 'rout', v: 0.28, n: 2 }] });
  inn('pangde', { n: '抬櫬決死', ic: '決', t: 'pas', q: 'B', fx: [{ k: 'mod', to: 'me', s: 'dmg', v: 0.15, n: 8 }, { w: 'low', k: 'mod', to: 'me', s: 'dmg', v: 0.5, n: 8, tag: 'b' }, { w: 'low', k: 'st', to: 'me', s: 'insight', n: 8 }] });
  inn('madai', { n: '斬將', ic: '襲', t: 'chase', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 0.9, xif: { ctl: 1 }, x: 1.7 }] });
  inn('guanping', { n: '父子同心', ic: '子', t: 'act', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 1.3, xif: { ally: 'guanyu' }, x: 1.4 }] });
  inn('huanggai', { n: '苦肉計', ic: '苦', t: 'act', rate: 0.46, q: 'B', fx: [{ k: 'cost', to: 'me', v: 0.03 }, { k: 'st', to: 'ea', s: 'burn', v: 0.5, n: 2 }] });
  inn('chengpu', { n: '老成持重', ic: '重', t: 'cmd', q: 'B', fx: [{ k: 'mod', to: 'aa', s: 'grd', v: -0.07, n: 3 }, { k: 'shield', to: 'aa', m: 0.28 }] });
  inn('yanliang', { n: '河北槍王', ic: '挑', t: 'act', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 1.1, xif: { tp: 'inf' }, x: 1.35 }] });
  inn('wenchou', { n: '河北虎將', ic: '將', t: 'act', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 1.0, xif: { hp: 0.5 }, x: 1.6 }] });
  inn('guanxing', { n: '承父志', ic: '志', t: 'act', rate: 0.4, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 0.58 }, { k: 'dmg', to: 'same', m: 0.66 }] });
  inn('zhoutai', { n: '不屈', ic: '屈', t: 'pas', q: 'B', fx: [{ w: 'hit', k: 'dmg', to: 'src', m: 0.8, p: 0.32 }, { w: 'low', k: 'heal', to: 'me', m: 2.1 }, { w: 'low', k: 'mod', to: 'me', s: 'grd', v: -0.15, n: 3 }] });

  // --- 跨年後加入的六位 ---
  inn('zhenji', { n: '洛水之盟', ic: '洛', t: 'cmd', fx: [{ k: 'mod', to: 'ea', s: 'dmg', v: -0.09, n: 5 }, { w: 'round', k: 'heal', to: 'a1', m: 1.2 }, { w: 'round', k: 'st', to: 'er', s: 'soak', n: 1, p: 0.5 }] });
  inn('pangtong', { n: '連環計', ic: '鏈', t: 'act', rate: 0.4, fx: [{ k: 'dmg', to: 'ea', m: 0.7, i: 1, el: 'fire', xif: { st: 'burn' }, x: 1.5 }, { k: 'st', to: 'ea', s: 'burn', v: 0.36, n: 2 }, { k: 'st', to: 'e1', s: 'stun', n: 1, p: 0.35 }] });
  inn('xiaoqiao', { n: '國色天香', ic: '喬', t: 'act', rate: 0.42, fx: [{ k: 'st', to: 'e2', s: 'confuse', n: 1, p: 0.55 }, { k: 'dmg', to: 'same', m: 0.95, i: 1 }, { k: 'mod', to: 'aa', s: 'dmg', v: 0.09, n: 2 }] });
  inn('xiahouyuan', { n: '千里奔襲', ic: '奔', t: 'act', rate: 0.42, q: 'A', fx: [{ w: 'start', k: 'st', to: 'me', s: 'first', n: 2 }, { k: 'dmg', to: 'e1', m: 1.08, el: 'arrow' }, { k: 'dmg', to: 'er', m: 0.68, el: 'arrow' }] });
  inn('xushu', { n: '擊劍任俠', ic: '劍', t: 'act', rate: 0.42, q: 'A', fx: [{ k: 'dmg', to: 'e1', m: 1.5, i: 1 }, { k: 'mod', to: 'same', s: 'def', v: -0.15, n: 2 }, { k: 'mod', to: 'aa', s: 'int', v: 0.06, n: 3 }] });
  inn('lusu', { n: '榻上對策', ic: '榻', t: 'cmd', q: 'A', fx: [{ k: 'mod', to: 'aa', s: 'grd', v: -0.17, n: 5 }, { k: 'morale', to: 'a', v: 12 }, { w: 'round', k: 'morale', to: 'a', v: 3 }] });

  /* ================= 可學戰法（46 個） ================= */
  const L = (id, from, o) => { T[id] = Object.assign({ from }, o); };
  // S 級：五星武將傳承
  L('shuiyan', ['guanyu'], { n: '水淹七軍', ic: '淹', t: 'act', rate: 0.4, prep: 1, q: 'S', fx: [{ k: 'dmg', to: 'ea', m: 1.55, i: 1, el: 'water', xif: { wx: 'rain' }, x: 1.4 }, { k: 'st', to: 'ea', s: 'soak', n: 2 }] });
  L('jiedongfeng', ['zhugeliang'], { n: '借東風', ic: '風', t: 'cmd', q: 'S', fx: [{ k: 'wx', s: 'east' }, { k: 'mod', to: 'aa', s: 'int', v: 0.25, n: 8 }] });
  L('yiboyuntian', ['liubei'], { n: '義薄雲天', ic: '義', t: 'cmd', q: 'S', fx: [{ k: 'share', to: 'al', v: 0.4 }, { k: 'morale', to: 'a', v: 18 }, { k: 'mod', to: 'aa', s: 'grd', v: -0.06, n: 8 }] });
  L('wangmei', ['caocao'], { n: '望梅止渴', ic: '梅', t: 'cmd', q: 'S', fx: [{ k: 'morale', to: 'a', v: 20 }, { k: 'mod', to: 'aa', s: 'dmg', v: 0.13, n: 8 }] });
  L('yinren', ['simayi'], { n: '隱忍', ic: '忍', t: 'pas', q: 'S', fx: [{ k: 'mod', to: 'me', s: 'grd', v: -0.3, n: 3 }, { w: 'round', k: 'mod', to: 'me', s: 'dmg', v: 0.55, n: 8, if: { r: [4, 4] } }] });
  L('zhiheng', ['sunquan'], { n: '制衡', ic: '衡', t: 'act', rate: 0.42, q: 'S', fx: [{ k: 'dispel', to: 'e2', v: 1 }, { k: 'heal', to: 'a2', m: 0.68 }, { k: 'cleanse', to: 'same', v: 1 }] });
  L('fanjian', ['zhouyu'], { n: '反間計', ic: '間', t: 'act', rate: 0.38, q: 'S', fx: [{ k: 'st', to: 'e1', s: 'confuse', n: 1 }, { k: 'dmg', to: 'same', m: 1.0, i: 1 }] });
  L('yiqidangqian', ['lubu'], { n: '一騎當千', ic: '千', t: 'chase', rate: 0.36, q: 'S', fx: [{ k: 'dmg', to: 'ea', m: 1.0 }] });
  L('qixi', ['sunce'], { n: '奇襲', ic: '迅', t: 'cmd', q: 'S', fx: [{ k: 'st', to: 'aa', s: 'first', n: 1 }, { k: 'mod', to: 'aa', s: 'dmg', v: 0.14, n: 1 }] });
  L('chongzhen', ['machao'], { n: '鐵騎衝陣', ic: '衝', t: 'act', rate: 0.42, q: 'S', fx: [{ k: 'dmg', to: 'e1', m: 1.5, xif: { mt: 'cav' }, x: 1.15 }, { k: 'st', to: 'same', s: 'stun', n: 1, p: 0.33 }] });
  L('yiji', ['guojia'], { n: '遺計', ic: '遺', t: 'pas', q: 'S', fx: [{ w: 'low', k: 'st', to: 'ea', s: 'silence', n: 2 }, { w: 'low', k: 'heal', to: 'aa', m: 0.85 }, { k: 'mod', to: 'me', s: 'int', v: 0.08, n: 8 }] });
  L('baibu', ['sunshangxiang'], { n: '百步穿楊', ic: '楊', t: 'pas', q: 'S', fx: [{ k: 'mod', to: 'me', s: 'crit', v: 0.42, n: 8 }, { k: 'mod', to: 'me', s: 'dmg', v: 0.2, n: 8 }] });
  // A 級：四星武將傳承
  L('weifeng', ['zhangliao'], { n: '威風', ic: '震', t: 'cmd', q: 'A', fx: [{ k: 'morale', to: 'e', v: -17 }, { k: 'st', to: 'ea', s: 'fear', n: 1, p: 0.7 }] });
  L('longdan', ['zhaoyun'], { n: '龍膽', ic: '膽', t: 'pas', q: 'A', fx: [{ k: 'st', to: 'me', s: 'dodge', v: 0.2, n: 8 }, { w: 'dodge', k: 'dmg', to: 'src', m: 1.0 }] });
  L('jieying', ['ganning'], { n: '夜劫敵營', ic: '營', t: 'act', rate: 0.38, q: 'A', fx: [{ k: 'dmg', to: 'e2', m: 0.82, xif: { night: 1 }, x: 1.4 }, { k: 'morale', to: 'e', v: -3 }] });
  L('meiren', ['diaochan'], { n: '美人計', ic: '美', t: 'act', rate: 0.45, q: 'A', fx: [{ k: 'st', to: 'el', s: 'confuse', n: 1 }, { k: 'mod', to: 'same', s: 'dmg', v: -0.17, n: 2 }] });
  L('ganglie', ['xiahoudun'], { n: '剛烈', ic: '烈', t: 'pas', q: 'A', fx: [{ w: 'hit', k: 'dmg', to: 'src', m: 0.85, p: 0.38 }, { k: 'mod', to: 'me', s: 'def', v: 0.1, n: 8 }] });
  L('paoxiao', ['zhangfei'], { n: '咆哮', ic: '哮', t: 'act', rate: 0.36, q: 'A', fx: [{ k: 'st', to: 'ea', s: 'fear', n: 1 }, { k: 'morale', to: 'e', v: -4 }] });
  L('lianzhu', ['taishici'], { n: '連珠箭', ic: '珠', t: 'act', rate: 0.42, q: 'A', fx: [{ k: 'dmg', to: 'er', m: 0.6, el: 'arrow' }, { k: 'dmg', to: 'er', m: 0.6, el: 'arrow' }, { k: 'dmg', to: 'er', m: 0.6, el: 'arrow' }] });
  L('laodang', ['huangzhong'], { n: '老當益壯', ic: '老', t: 'pas', q: 'A', fx: [{ w: 'round', k: 'mod', to: 'me', s: 'dmg', v: 0.12, n: 8, stack: 8 }] });
  L('sizhan', ['dianwei'], { n: '死戰', ic: '死', t: 'pas', q: 'A', fx: [{ w: 'low', k: 'mod', to: 'me', s: 'dmg', v: 0.5, n: 8 }, { w: 'low', k: 'st', to: 'me', s: 'leech', v: 0.4, n: 8 }, { k: 'mod', to: 'me', s: 'dmg', v: 0.12, n: 8, tag: 'b' }] });
  L('huchi', ['xuchu'], { n: '虎痴', ic: '痴', t: 'pas', q: 'A', fx: [{ k: 'st', to: 'me', s: 'taunt', n: 3 }, { k: 'mod', to: 'me', s: 'grd', v: -0.18, n: 3 }, { k: 'st', to: 'me', s: 'insight', n: 3 }] });
  L('chencang', ['weiyan'], { n: '暗度陳倉', ic: '暗', t: 'act', rate: 0.4, prep: 1, q: 'A', fx: [{ k: 'dmg', to: 'el', m: 2.6, sure: 1 }] });
  L('danshi', ['jiangwei'], { n: '膽識過人', ic: '識', t: 'cmd', q: 'A', fx: [{ k: 'mod', to: 'aa', s: 'atk', v: 0.13, n: 8 }, { k: 'mod', to: 'aa', s: 'int', v: 0.13, n: 8 }] });
  L('huoji', ['luxun'], { n: '火計', ic: '炎', t: 'act', rate: 0.44, q: 'A', fx: [{ k: 'st', to: 'e2', s: 'burn', v: 0.45, n: 2 }] });
  L('guamu', ['lumeng'], { n: '刮目相看', ic: '刮', t: 'pas', q: 'A', fx: [{ w: 'cast', k: 'mod', to: 'me', s: 'dmg', v: 0.2, n: 8, stack: 5 }, { k: 'mod', to: 'me', s: 'rate', v: 0.12, n: 8 }] });
  L('fencheng', ['dongzhuo'], { n: '焚城', ic: '焚', t: 'act', rate: 0.38, q: 'A', fx: [{ k: 'dmg', to: 'e2', m: 0.5, el: 'fire' }, { k: 'st', to: 'same', s: 'burn', v: 0.25, n: 2 }, { k: 'morale', to: 'e', v: -2 }] });
  L('tiebi', ['caoren'], { n: '鐵壁', ic: '壁', t: 'cmd', q: 'A', fx: [{ k: 'shield', to: 'aa', m: 0.6 }] });
  L('xushi', ['zhanghe'], { n: '虛實', ic: '虛', t: 'act', rate: 0.44, q: 'A', fx: [{ k: 'dmg', to: 'e1', m: 1.1 }, { k: 'dispel', to: 'same', v: 2 }] });
  L('liannu', ['huangyueying'], { n: '連弩', ic: '弩', t: 'chase', rate: 0.46, q: 'A', fx: [{ k: 'dmg', to: 'er', m: 0.62, el: 'arrow' }, { k: 'dmg', to: 'er', m: 0.62, el: 'arrow' }] });
  L('wanjian', ['yuanshao'], { n: '萬箭齊發', ic: '箭', t: 'act', rate: 0.36, q: 'A', fx: [{ k: 'dmg', to: 'ea', m: 0.9, el: 'arrow' }] });
  L('guagu', ['huatuo'], { n: '刮骨療毒', ic: '療', t: 'act', rate: 0.45, q: 'A', fx: [{ k: 'heal', to: 'a1', m: 1.6 }, { k: 'cleanse', to: 'same', v: 3 }] });
  // B 級：三星武將傳承
  L('luolei', ['zhangjiao'], { n: '落雷', ic: '霆', t: 'act', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 1.25, i: 1, el: 'thunder', xif: { st: 'soak' }, x: 1.6 }] });
  L('gushou', ['yujin', 'chengpu', 'zhoutai'], { n: '固守', ic: '固', t: 'cmd', q: 'B', fx: [{ k: 'mod', to: 'aa', s: 'grd', v: -0.07, n: 8 }] });
  L('tuji', ['yuejin', 'huaxiong', 'yanliang', 'wenchou'], { n: '突擊', ic: '突', t: 'chase', rate: 0.38, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 1.1 }] });
  L('duanliang', ['xuhuang', 'pangde'], { n: '斷糧道', ic: '糧', t: 'act', rate: 0.4, q: 'B', fx: [{ k: 'st', to: 'e2', s: 'rout', v: 0.22, n: 2 }, { k: 'morale', to: 'e', v: -2 }] });
  L('guwu', ['liaohua', 'guanping', 'guanxing'], { n: '擂鼓助威', ic: '鼓', t: 'cmd', q: 'B', fx: [{ k: 'morale', to: 'a', v: 14 }, { k: 'mod', to: 'aa', s: 'dmg', v: 0.07, n: 8 }] });
  L('xiejia', ['lingtong', 'dingfeng', 'madai'], { n: '卸甲', ic: '卸', t: 'act', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 0.82 }, { k: 'mod', to: 'same', s: 'def', v: -0.18, n: 2 }] });
  L('dujian', ['huanggai', 'zhoucang'], { n: '毒箭', ic: '毒', t: 'act', rate: 0.42, q: 'B', fx: [{ k: 'dmg', to: 'e1', m: 0.5, el: 'arrow' }, { k: 'st', to: 'same', s: 'poison', v: 0.3, n: 3 }] });
  // 跨年後加入的六位傳承
  L('luoshen', ['zhenji'], { n: '洛神賦', ic: '賦', t: 'cmd', q: 'S', fx: [{ k: 'mod', to: 'aa', s: 'heal', v: 0.25, n: 8 }, { w: 'round', k: 'heal', to: 'a1', m: 0.95 }] });
  L('lianhuan', ['pangtong'], { n: '鐵索連環', ic: '索', t: 'act', rate: 0.4, q: 'S', fx: [{ k: 'dmg', to: 'e2', m: 0.66, i: 1, el: 'fire' }, { k: 'st', to: 'same', s: 'burn', v: 0.3, n: 2 }, { k: 'mod', to: 'same', s: 'spd', v: -16, n: 2 }] });
  L('guose', ['xiaoqiao'], { n: '春風得意', ic: '春', t: 'act', rate: 0.4, q: 'S', fx: [{ k: 'dmg', to: 'e1', m: 1.1, i: 1 }, { k: 'st', to: 'same', s: 'confuse', n: 1, p: 0.45 }, { k: 'heal', to: 'a1', m: 0.7 }] });
  L('benxi', ['xiahouyuan'], { n: '神速', ic: '速', t: 'cmd', q: 'A', fx: [{ k: 'mod', to: 'aa', s: 'spd', v: 12, n: 8 }, { k: 'mod', to: 'aa', s: 'dmg', v: 0.08, n: 2 }] });
  L('jianxian', ['xushu'], { n: '走馬薦賢', ic: '薦', t: 'cmd', q: 'A', fx: [{ k: 'mod', to: 'al', s: 'rate', v: 0.16, n: 8 }, { k: 'mod', to: 'al', s: 'int', v: 0.1, n: 8 }] });
  L('tashang', ['lusu'], { n: '聯盟抗曹', ic: '盟', t: 'cmd', q: 'A', fx: [{ k: 'mod', to: 'aa', s: 'grd', v: -0.06, n: 8 }, { k: 'mod', to: 'aa', s: 'dmg', v: 0.05, n: 8 }] });
  // 試煉限定
  L('bamen', [], { n: '八門金鎖', ic: '鎖', t: 'act', rate: 0.36, q: 'S', fx: [{ k: 'st', to: 'e1', s: 'stun', n: 1 }, { k: 'dmg', to: 'same', m: 0.95, i: 1 }], src: '百戰試煉第 20 關' });

  R.LEARN = Object.keys(T).filter(id => !T[id].innate && !T[id].gear);
  /** 這位武將可以傳承出哪個戰法 */
  R.INHERIT = {}; R.LEARN.forEach(id => (T[id].from || []).forEach(g => { R.INHERIT[g] = id; }));
  R.TYPE_N = { act: '主動', chase: '追擊', cmd: '指揮', pas: '被動' };

  /* ================= 等級成長 ================= */
  R.TAC_MAX = 10;
  /** 倍率類的數值：Lv1 是滿級的 64%，每級 +4% */
  R.tacK = lv => 0.6 + 0.04 * Math.max(1, Math.min(16, lv || 1));      // 一般戰法最高 10 級；六星兵器的神技才會超過
  R.TAC_COST = { S: 14, A: 10, B: 6 };
  /** 升到下一級要多少戰法點 */
  R.tacUpCost = (id, lv) => R.TAC_COST[T[id].q] * lv;
  R.tacSpent = (id, lv) => { let s = 0; for (let i = 1; i < lv; i++) s += R.tacUpCost(id, i); return s; };

  /* ================= 自動產生說明文字 ================= */
  const pc = x => Math.round(x * 100) + '%';
  const TO = { e1: '敵軍 1 人', er: '敵軍隨機 1 人', e2: '敵軍 2 人', ea: '敵軍全體', el: '敵軍主將', same: '該目標', src: '對方', me: '自己', a1: '我軍兵力最低的 1 人', a2: '我軍兵力最低的 2 人', aa: '我軍全體', al: '我軍主將', ar: '我軍隨機 1 人' };
  const EL = { fire: '火系', thunder: '雷系', water: '水系', arrow: '箭矢' };
  const COND = c => c.st ? `目標正在${R.ST[c.st].n}` : c.ctl ? '目標正被控制' : c.hp ? `目標兵力低於 ${pc(c.hp)}` : c.tp ? `目標是${{ cav: '騎兵', inf: '步兵', arc: '弓兵' }[c.tp]}` : c.mt ? `自己是${{ cav: '騎兵', inf: '步兵', arc: '弓兵' }[c.mt]}` : c.wx ? `天氣是${R.WX[c.wx].n}` : c.night ? '夜晚' : c.r ? (c.r[0] === c.r[1] ? `第 ${c.r[0]} 回合` : c.r[0] === 1 ? `前 ${c.r[1]} 回合` : `第 ${c.r[0]}～${c.r[1]} 回合`) : c.ally ? `${R.GEN[c.ally].n}在同一隊` : '';
  const WHEN = { round: '每回合開始', hit: '被攻擊時', foeact: '敵軍發動主動戰法時', low: '兵力第一次低於一半時', cast: '自己每次發動主動戰法後', dodge: '閃避成功時', death: '倒下時', atk: '普通攻擊命中時' };
  R.tacText = (id, lv) => {
    const t = T[id], K = R.tacK(lv || R.TAC_MAX), out = [];
    const dur = n => n >= 8 ? '，持續整場戰鬥' : `，持續 ${n} 回合`;
    let lastW = null;
    for (const f of t.fx) {
      const w = f.w || { act: 'act', chase: 'chase', cmd: 'start', pas: 'start' }[t.t];
      let s = '', P = f.p ? `有 ${pc(f.p)} 機率` : '', to = TO[f.to] || '';
      if (f.k === 'dmg') s = `${P}對${to}造成 ${pc(f.m * K)} ${f.el ? EL[f.el] : ''}${f.i ? '計策' : '兵刃'}傷害${f.crit ? '（必定會心）' : ''}${f.sure ? '，不會被閃避和嘲諷擋下' : ''}`;
      else if (f.k === 'det') s = `引爆${to}身上的灼燒，立刻結算剩下的傷害並放大到 ${pc(f.m * K)}`;
      else if (f.k === 'st') {
        const S = R.ST[f.s];
        if (S.dot) s = `${P}使${to}${S.n} ${f.n} 回合（每回合 ${pc(f.v * K)} 計策傷害）`;
        else if (f.s === 'dodge') s = `${P}使${to}獲得 ${pc(f.v * K)} 閃避${dur(f.n)}`;
        else if (f.s === 'leech') s = `${P}使${to}獲得 ${pc(f.v * K)} 倒戈（造成傷害時回復兵力）${dur(f.n)}`;
        else s = `${P}使${to}${S.bad ? S.n : '獲得' + S.n} ${f.n >= 8 ? '，持續整場戰鬥' : f.n + ' 回合'}`;
      }
      else if (f.k === 'mod') {
        const v = f.s === 'spd' ? Math.round(Math.abs(f.v) * K) : pc(Math.abs(f.v) * K), up = f.v > 0;
        s = `${P}${to}${f.s === 'grd' ? '受到的傷害' : R.MODS[f.s]}${up ? '提高' : '降低'} ${v}${f.stack ? `（可疊 ${f.stack} 層）` : dur(f.n)}`;
      }
      else if (f.k === 'heal') s = `${P}治療${to}（治療率 ${pc(f.m * K)}）`;
      else if (f.k === 'shield') s = `${P}給${to}護盾（${f.i ? '智力' : '統率'} ${pc(f.m * K)}）`;
      else if (f.k === 'cleanse') s = `${P}清除${to} ${f.v} 個負面狀態`;
      else if (f.k === 'dispel') s = `${P}消除${to} ${f.v} 個增益`;
      else if (f.k === 'morale') s = f.to === 'e' ? `敵軍士氣 -${Math.round(-f.v * K)}` : `我軍士氣 +${Math.round(f.v * K)}`;
      else if (f.k === 'wx') s = `這場戰鬥的天氣變成${R.WX[f.s].n}（${R.WX[f.s].d}）`;
      else if (f.k === 'cost') s = `自己損失 ${pc(f.v)} 兵力`;
      else if (f.k === 'guard') s = `有 ${pc(f.v * K)} 機率替${to}承受攻擊`;
      else if (f.k === 'share') s = `${to}受到的傷害有 ${pc(f.v * K)} 由副將分擔`;
      if (f.if) s = COND(f.if) + s;
      if (f.xif) s += `（${COND(f.xif)}時 ×${f.x}）`;
      if (w === 'round' && f.if && f.if.r && f.if.r[0] === f.if.r[1]) { /* 只有那一回合放，不用再說每回合開始 */ } else if (w !== lastW && WHEN[w]) s = WHEN[w] + '，' + s;
      else if (w !== lastW && w === 'start' && lastW) s = '開戰時' + s;
      lastW = w; out.push(s);
    }
    return out.join('；') + '。';
  };
  R.tacHead = id => { const t = T[id]; return R.TYPE_N[t.t] + (t.rate ? ` · ${pc(t.rate)}` : '') + (t.prep ? ` · 準備 ${t.prep} 回合` : ''); };
  R.innate = g => 'g_' + g;
});
