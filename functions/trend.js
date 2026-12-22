/* 《逐鹿》今日大勢：每天全服一起換一條加成，十二天輪一遍，每一輪的順序都不同。
 * 只影響「按下去那一刻」的事（出征、蓋房子、補兵、買東西…），所以不用另外存資料，前後端照日期各自算就會一樣。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const DAY = 864e5;
  /* n 名字、d 效果、i 圖、k 倍率、say 軍師在「軍情」裡會講的話 */
  const T = R.TREND = {
    drill: { n: '練兵日', d: '出征打贏，武將經驗 +50%', i: 'item/bookL', k: 1.5, say: '今天練兵日，出去打一場，經驗多一半。' },
    build: { n: '營造日', d: '蓋房子快 30%', i: 'item/spd60', k: 0.7, say: '今天營造日，工匠手腳快，房子趁今天蓋。' },
    levy: { n: '徵兵日', d: '補兵的花費 -40%', i: 'item/grain', k: 0.6, say: '今天徵兵日，補兵省四成，趁現在補滿。' },
    rush: { n: '急行日', d: '出征的路程快 40%', i: 'gear/c17', k: 1.4, say: '今天急行日，路程快四成，遠一點的地也去得了。' },
    merit: { n: '論功日', d: '打贏、守住的戰功 +50%', i: 'item/mr', k: 1.5, say: '今天論功日，戰功多一半，該出門了。' },
    relic: { n: '尋寶日', d: '打地更容易掉兵器', i: 'item/chest', k: 1.6, say: '今天尋寶日，地上容易撿到兵器。' },
    study: { n: '講學日', d: '出征打贏，戰法點 ×2', i: 'item/tp', k: 2, say: '今天講學日，打贏一場，戰法點拿兩份。' },
    fair: { n: '大集日', d: '商店全部七折', i: 'item/token', k: 0.7, say: '今天大集日，商店七折，缺什麼趕快補。' },
    siege: { n: '破城日', d: '對城牆的傷害 +30%', i: 'ui/fall-1', k: 1.3, say: '今天破城日，城牆特別脆，約人一起打。' },
    omen: { n: '異聞日', d: '奇遇成功，多拿一個線索', i: 'ui/tmap', k: 1, say: '今天異聞日，奇遇做成了，線索多一個。' },
    bounty: { n: '懸賞日', d: '出征打贏，銅幣 ×2', i: 'item/coin', k: 2, say: '今天懸賞日，打贏一場，銅幣拿兩份。' },
    duel: { n: '尚武日', d: '叫陣一定會應戰，單挑贏了士氣 +20', i: 'ui/news-duel', k: 2, say: '今天尚武日，叫陣沒有人敢躲。' }
  };
  const IDS = Object.keys(T), blk = {};
  /** 第 b 輪洗牌的結果，只跟 b 有關 */
  const mix = b => { if (blk[b]) return blk[b]; const l = IDS.slice(), rnd = R.rng(R.seedOf('trend' + b)); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return (blk[b] = l); };
  /** 跟上一輪接起來剛好連兩天一樣的話，頭兩個對調（最後一個不會動到，所以前後端怎麼算都一樣） */
  const order = b => { const l = mix(b), z = mix(b - 1); return z[z.length - 1] === l[0] ? [l[1], l[0]].concat(l.slice(2)) : l; };
  /** 這一天（2026-12-23 這種寫法）是哪一條 */
  R.trendOf = day => { const n = Math.floor(Date.parse(day + 'T12:00:00Z') / DAY), b = Math.floor(n / IDS.length); return order(b)[n % IDS.length]; };
  R.trend = now => R.trendOf(R.day(now));
  /** 今天有 k 這一條就回傳倍率，沒有就是 1 */
  R.tr = (now, k) => now && R.trend(now) === k ? T[k].k : 1;
  R.isTr = (now, k) => !!now && R.trend(now) === k;
  /** 商店今天的價錢 */
  R.price = (it, now) => Math.ceil(it.price * R.tr(now, 'fair') / 10) * 10;
  /** 叫陣傳給引擎的值：0 不叫、1 一般、2 尚武日（一定應戰） */
  R.duelOpt = (on, now) => on ? (R.isTr(now, 'duel') ? 2 : 1) : 0;
});
