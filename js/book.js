/* 玩法手冊：每種東西怎麼拿、能做什麼；什麼時候開放；每天幾點有什麼；打仗和國家的規則。數字都從規則檔讀，改規則這裡跟著變 */
(function () {
  const { $, fmt, SFX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, it = id => `assets/item/${id}.webp`, ui = id => `assets/ui/${id}.webp`, rs = r => ui(ZL.RIMG[r]);
  const TABS = [['cur', '資源與材料'], ['open', '什麼時候開放'], ['day', '每天的時間'], ['war', '打仗'], ['nat', '國家']];
  let tab = 'cur', el = null;
  const map = f => () => { ZL.go('map'); if (f) setTimeout(f, 280); }, page = (p, f) => () => { ZL.go(p); if (f) setTimeout(f, 280); }, city = id => () => ZL.City.open(id), shop = t => () => ZL.Shop.open(t);

  /* ================= 資源與材料 =================
   * [圖, 名字, 現在有多少, 做什麼用, 怎麼拿, 按鈕, 去哪裡] */
  const CUR = v => { const b = v.bag || {}, H = r => ZL.PLAYER.res[r][2], hr = r => `每小時 ${H(r) >= 0 ? '+' : ''}${fmt(H(r))}`, st = R.SHOP.find(x => x.id === 'token'); return [
    ['每小時會自己長', [
      [rs('糧'), '糧草', v.res.糧, '補兵、出征、蓋房子。每個兵每小時也要吃，留在兵營的也一樣。歸零就是<b>斷糧</b>，全軍傷害少三成', '農田；佔<b>農田、河岸、平原</b>；國家有城就有俸祿；劫掠', '農田', city('farm'), hr('糧')],
      [rs('木'), '木材', v.res.木, '蓋房子、補兵', '伐木場；佔<b>森林、平原</b>；劫掠', '伐木場', city('lumber'), hr('木')],
      [rs('鐵'), '鐵礦', v.res.鐵, '蓋房子、鍛造兵器', '礦場；佔<b>山地、平原</b>；劫掠', '礦場', city('mine'), hr('鐵')],
      [rs('石'), '石材', v.res.石, '蓋房子，越高級的房子吃越多', '採石場；佔<b>丘陵、平原</b>；劫掠', '採石場', city('quarry'), hr('石')] ]],
    ['武將', [
      [it('token'), '招募令', v.tokens, '招募武將。十連一定有四星以上，最多 50 抽一定有五星', `每日補給 ${R.DAILY.tokens} 張、每日任務全清 ${R.DQ.find(q => q.id === 'd_all').r.tokens} 張、商店每天 ${st.limit} 張；試煉、目標、大主堡賀禮`, '招募', page('rec')],
      [ui('ic-soul'), '將魂', null, '<b>突破</b>：四圍往上加，到第 3 階換新立繪。多的可以在武將的戰法頁<b>拆掉</b>換戰法點', '抽到已經有的武將就會變成將魂', '武將', page('gen')],
      [it('xj4'), '星晶', [1, 2, 3, 4, 5, 6, 7].reduce((a, i) => a + (b['xj' + i] || 0), 0), R.S6_ON ? `分一到七等。五星升<b>六星</b>要三等和四等，六星再突破要更高的。不能合成，也買不到` : `分一到七等。神器衝七星每次要 ${R.GOD[6].bag.xj4} 個四等，其他的是武將升星的材料，還沒開放，先收著。不能合成，也買不到`, `試煉打贏有機會掉一個：40 關以前掉一到三等，41 關以後掉四到七等。每天前 ${R.TF_DAY} 次算`, '試煉', page('trial')],
      [it('msoul'), '天命將魂', b.msoul || 0, R.S6_ON ? '升六星的時候，將魂不夠可以用它補，哪一位都行' : '武將升星的材料，還沒開放，先收著', '試煉 45、50、55、60 關第一次通關；41 關以後偶爾會掉', '試煉', page('trial')],
      [it('bookS'), '兵書', b.bookS || 0, `一位武將經驗 +${fmt(R.ITEMS.bookS.exp)}`, '每日補給、每日任務、試煉、打野地、商店', '背包', shop('bag')],
      [it('twd'), '新台幣', v.twd || 0, '在儲值商城什麼都能買：招募令、銅幣、物資、武將、兵器、戰法，沒有次數上限。花得夠多還有專屬頭像框和名號。只是遊戲裡的錢，跟真的錢無關', '管理員發放、兌換碼', '儲值商城', () => ZL.Cash.open()],
      [it('bookL'), '兵法大全', b.bookL || 0, `一位武將經驗 +${fmt(R.ITEMS.bookL.exp)}`, '試煉每五關、攻城、高等野地、商店', '背包', shop('bag')],
      [it('tp'), '戰法點', v.tp || 0, '升戰法。戰法越高級，效果越強', '打野地、試煉、每日任務、演武場', '戰法庫', () => ZL.Gen.openTac('gushou')] ]],
    ['兵器', [
      [it('xt'), '玄鐵', v.xt || 0, '強化、鍛造兵器', '試煉、六級以上的野地、攻城、劫掠；分解用不到的兵器', '兵器庫', shop('gear')],
      [it('bp'), '圖紙', v.bp || 0, '鍛造神器、把神器升星。神器給對的人用，會<b>人器合一</b>', '每日任務全清、試煉每五關、攻城、演武場前三名、戰功商店', '鍛造', shop('forge')],
      [it('orb'), '戰魂水晶球', b.orb || 0, '神器衝<b>七星</b>每次要用一顆，再加四等星晶', '打贏別國玩家的守軍、劫掠，有機會掉，一天最多一顆', '地圖', map()],
      [it('mr'), '戰功', v.mr || 0, '在商店的「戰功兌換」換圖紙、玄鐵、招募令、兵器箱', '打贏其他主公、守住土地、伏擊、劫掠、攻城；捐獻大主堡每天最多 40', '戰功商店', shop('merit')] ]],
    ['其他', [
      [it('coin'), '銅幣', v.coin, '商店、拍賣會喊價、強化兵器、重新配點', '每日補給、每日任務、試煉、打野地、演武場、討伐', '商店', shop('shop')],
      [it('spd15'), '加速令', (b.spd15 || 0) + (b.spd60 || 0), '讓正在蓋的房子少等 15 分鐘，大加速令是 60 分鐘', '每日補給、每日任務、打野地、商店', '背包', shop('bag')],
      [it('pouch'), '錦囊', R.plotN(v), '對敵人用計：燒他的地、把駐軍騙走、借他的糧。不用出兵', '軍機處每隔一陣子給一個，最多放 5 個；每日任務全清、戰功商店', '軍機處', city('strat')],
      [it('edict'), '國力', null, '當官的拿來推行<b>國策</b>，全國的人都有加成', '大主堡升級；每天打贏幾場之後按「從軍」', '大主堡', map(() => ZL.Keep.open('pol'))] ]]
  ]; };

  /* ================= 什麼時候開放 ================= */
  const OPEN = v => { const B = v.bld, t = R.trialTop(v), b = (id, l, n, d, go) => ({ ok: B[id] >= l, c: `${ZL.BUILDINGS.find(x => x.id === id).name} Lv${l}`, n, d, go: city(id) }), tr = (k, n, d) => ({ ok: t >= k, c: `試煉第 ${k} 關`, n, d, go: page('trial') }), hi = Math.max(1, ...Object.values(v.gens).map(g => R.genLv(g.exp))), w = (l, n, d) => ({ ok: hi >= l, c: `武將 Lv${l}`, n, d, go: page('gen') }); return [
    ['主城', [b('barracks', 1, '帶兵', '兵營越高，一位武將帶越多兵'), b('drill', 2, '第二隊', '校場每升一級多一隊，最多五隊'), b('strat', 1, '沙盤推演、錦囊', '出兵前先算勝率；每隔一陣子得到一個錦囊'), b('spy', 1, '偵查', '看其他主公的守軍。Lv3 連戰法都看得到'), b('palace', R.FORGE_PALACE, '鍛造、戰功商店', '打造神器和套裝'), b('palace', R.OF_PALACE, '內政官', '派閒著的武將管房子，政治越高加越多')]],
    ['試煉', [tr(3, '每日戰局', '全服打同一題，比誰剩的兵多'), tr(R.AU.open, '拍賣會', '每晚四場，出價最高的人帶走'), tr(R.AR.open, '演武場', '打贏排在你前面的人，名次就對調'), tr(R.BZ.open, '全服討伐', '每晚全服一起打同一個頭目'), tr(R.AS.open, '修羅場', '一週一座新的塔，越高越難')]],
    ['武將', [w(R.TAC_SLOT_LV[0], '第二個戰法、屬性點', '每升 5 級多 10 點'), w(R.TAC_SLOT_LV[1], '第三個戰法', '戰法庫裡的都能裝'), { ok: Object.keys(v.gens).some(id => (v.gens[id].up || 0) >= R.awakeAt(id)), c: '突破第 3 階', n: '覺醒', d: '四星、五星換上新的立繪，三星要突破到第 5 階', go: page('gen') }, ...(R.S6_ON ? [{ ok: Object.keys(v.gens).some(id => R.isSix(v.gens[id])), c: '五星突破到頂', n: '六星', d: '全新立繪和天命戰法，等級從 1 重新練，練滿比五星強很多', go: page('gen') }] : [])]]
  ]; };

  /* ================= 每天的時間 ================= */
  const DAY = () => [
    ['00:00', '新的一天', '每日補給、每日任務、商店、試煉的機會都重新算'],
    ['00:00～07:00', '宵禁', '不能攻打其他主公，睡覺不用怕'],
    ['17:00～22:00', '攻打縣城', '週末從早上 10:00 就能打'],
    [`${R.BZ.h0}:00～${R.BZ.h1}:00`, '全服討伐', `每個人 ${R.BZ.tries} 次，換不同的武將上`],
    ['20:00～22:00', '拍賣會', '20:00、20:30、21:00、21:30 各拍一件，每場半小時'],
    ['20:00～22:00', '攻打郡城', '週三、週五、週六、週日'],
    ['20:30～22:00', '攻打洛陽', '只有週六'],
    [`${R.AR.h}:00`, '演武場結算', '照名次發獎勵'],
    ['19:00～07:00', '夜晚', '攻方前三回合傷害 +5%'],
    ['週一 00:00', '修羅場換新塔', '上週的名次獎勵在修羅場領']
  ];

  /* ================= 打仗、國家 ================= */
  const TRI = () => `<div class="bktri">${[['cav', 'inf'], ['inf', 'arc'], ['arc', 'cav']].map(([a, b]) => `<span>${ZL.tyI(a)}<b>${R.TROOP_N[a]}</b><i>剋</i>${ZL.tyI(b)}<b>${R.TROOP_N[b]}</b></span>`).join('')}</div>`;
  const WAR = () => [
    ['兵種', `剋到的時候傷害多 15%。先看對面帶什麼兵，再決定誰上。${TRI()}`],
    ['陣形', `每種剋兩種、也被兩種剋。剋到：我方傷害 +5%、對方 -10%。<div class="bkfm">${R.FORM_IDS.map(f => `<span>${ZL.formI(f)}<b>${R.FORMS[f].n}</b><small>${R.FORMS[f].up}<br>剋 ${R.FORMS[f].beat.map(x => R.FORMS[x].n).join('、')}</small></span>`).join('')}</div>`],
    ['怎麼算輸', '<b>主將倒下</b>就輸，所以主將放最耐打的。<b>士氣</b>掉光整隊也會跑，副將倒下、中恐懼都會掉士氣。'],
    ['傷害怎麼算', `<b>兵刃傷害</b>看自己的武力，對方用統率擋，普通攻擊都是這種。<b>計策傷害</b>看自己的智力，對方用智力和統率的平均擋，灼燒、中毒也是。對面統率很高的時候，換計策去打。<br>傷害＝兵力 × 戰法寫的 % × 屬性差距。屬性跟對方一樣是 1 倍，1.5 倍時 ×${R.dmgK(150, 100).toFixed(2)}，2 倍時 ×${R.dmgK(200, 100).toFixed(2)}，最多 ×2。打全體的戰法，每個人吃到寫的 ${Math.round(R.AOE_K * 100)}%。`],
    ['武力、智力、統率、速度', '<b>武力</b>：兵刃傷害、單挑。<b>智力</b>：計策傷害、補血，也比較不怕計策。<b>統率</b>：受到的傷害變少，大部分的護盾也看它。<b>速度</b>：每回合誰先出手，跟行軍快慢沒關係。另外還有<b>政治</b>：派去管建築的時候，加成更多。'],
    ['五星、四星、三星', `五星的武力、智力、統率底子多一成，每升一級也長最多；三星比較低，但統御便宜。統御上限不夠的時候，一位五星帶兩位三星就很好用。`],
    [R.S6_ON ? '六星、七星' : '神器衝星', `${R.S6_ON ? '五星武將突破到頂可以升<b>六星</b>：等級歸零重練，練滿之後比五星強很多，還多一個天命戰法。神器也能衝六星和七星：' : '五星、+15 的神器，再吃一把一樣的，可以衝六星和七星，會失敗但兵器不會壞：'}六星多一個神技，誰裝都有效；七星在第 3 回合放天威。`],
    ['距離', '走越遠，出手的時候士氣越低。同國的地可以借路走，大河只有渡口能過。'],
    ['地形', Object.entries(R.TERR).map(([k, d]) => `<b>${k}</b>　${d}`).join('<br>')],
    ['天氣', Object.values(R.WX).filter(w => w.n !== '晴').map(w => `<b>${w.n}</b>　${w.d}`).join('<br>')]
  ];
  const NAT = () => [
    ['怎麼贏', `一季 ${(ZL.Net.season() || {}).days || R.SEASON_DAYS} 天，季末<b>全國總分</b>最高的國家贏。一塊地 10 分；一座縣城算 ${R.CITY_N[1]} 塊地，郡城算 ${R.CITY_N[2]} 塊，洛陽算 ${R.CITY_N[3]} 塊。個人的功業也是一塊地 10 分，自己名下的城算一半，因為城是大家一起打下來的。`],
    ['土地', '跟自己或同國相連的格子才能打。能佔幾塊看主城府等級。平原四種資源都給，其他地形專門出一種，但給得多。'],
    ['換地', `地佔滿了，還是可以打別國的地。打贏那塊變成你的，同時放掉你後面最低級的一塊（主城旁邊那一圈最後才放），總數不變。一天最多換 ${R.SWAP_DAY} 塊；對方剩不到 ${R.SWAP_KEEP} 塊地，就不能用換的打他。放掉的地會變成空地，同國還沒滿的人可以去佔。`],
    ['大主堡', `每國一座，點地圖上最大的那座城就能捐。每升一級全國產量 +1%，國力也會增加，每個人都能領賀禮。`],
    ['國策', '三條路線各四步：謀略、民生、軍旅。由當官的決定先走哪一條，大家可以請願。'],
    ['當官', `每國這一季戰功最高的四位當官：${R.TITLES.slice(1).join('、')}。當官的可以發國家號令、推行國策、談結盟，每天的補給也多領俸祿。`],
    ['集結', '攻城一個人打不下來。發起集結，同國的人選隊伍加入，時間到一起抵達，不怕路遠。'],
    ['結盟', '兩個比較弱的國家可以結盟 24 小時，互相不能打。背盟的一方士氣會掉。'],
    ['新手保護', '前 48 小時沒有人能打你。你先動手打其他主公，保護就沒了。'],
    ['劫掠', `打贏別人的主城，搬走他倉庫多出來的 ${Math.round(R.RAID_TAKE * 100)}%。主城不會被佔走，倉庫越高、保住的越多。`]
  ];

  /* ================= 新玩法：後台開了哪個才列哪個 ================= */
  const NEW = () => [
    [R.miOn(ZL.Net.meta, 'yecha'), '夜叉局', `每天早上八點發牌，一個人是夜叉，其他人都是天人。晚上六點開始秘密投票，八點開牌。投對的人加分，投錯的話夜叉和被投最多票的人加分。六點以前天人也可以直接指認，全部人一天只有一次。每人從 ${R.YC.start} 點開始，超過的部分 ${R.YC.per} 點換一張招募令。`, () => ZL.Yecha.open()],
    [R.nx('drill'), '養兵', '兵營裡進練兵場。統率高的武將天生帶比較多兵，還可以花糧、木、銅幣練上去，最多多 20%。3、6、9 級要殺夠敵人才能突破，每次選一個特長。', () => ZL.Drill.open()],
    [R.nx('gong'), '貢品', `大主堡 ${R.GP.from} 級以後只收貢品：魏國的烏金、蜀國的天錦、吳國的明珠。離那一國的大主堡越近，地產得越多。自己的算 1 分，別國的算 3 分或 5 分，每個星期一對調。`, () => ZL.Keep.open('gong')],
    [R.nx('trade'), '商道', '六種特產、六種成品、四個市集。自己國家的特產便宜，拿去別國賣就貴。派閒著的武將帶商隊，政治越高越好。成品可以賣、自己用、交訂單，或捐去蓋大工程。', () => ZL.Trade.open('mk')],
    [R.nx('rule'), '治理', '每天兩件政務要你決定。半夜 12 點，民心比你高 20 的鄰國，會把你邊界的地拉過去。稅收越重，民心掉越快。', () => ZL.Rule.open('ev')],
    [R.nx('spy'), '暗線和密約', '派閒著的武將去別國的人那裡臥底，待越久看到越多，但他每天會撿到一條線索。也可以跟任何人私下簽約：停戰、借道、供貨、借錢、僱用、賣消息。毀約要賠押金，信譽也會掉。', () => ZL.Spy.open()],
    [R.rdOn(ZL.Net.meta), '四條路', '這一季不只比地盤。霸業、商道、民心、暗線，每個星期天半夜三國各自排名次拿分，一季加起來最高的國家贏。', null]
  ].filter(x => x[0]);

  /* ================= 畫面 ================= */
  const n1 = n => n == null ? '' : `<em>${n >= 1e5 ? ZL.short(n) : fmt(Math.floor(n))}</em>`;
  let acts = []; const act = f => acts.push(f) - 1;
  function body() {
    const v = V(); acts = [];
    if (tab === 'cur') return CUR(v).map(([h, l]) => `<h4>${h}</h4><div class="bkc">${l.map(([img, n, have, use, get, b, go, sub]) => `<div class="bki"><i style="background-image:url(${img})"></i><div class="h"><b>${n}</b>${n1(have)}${sub ? `<small>${sub}</small>` : ''}</div><p><u>用途</u><span>${use}</span></p><p><u>來源</u><span>${get}</span></p><button class="btn ghost sm" data-b="${act(go)}">${b}</button></div>`).join('')}</div>`).join('');
    if (tab === 'open') return OPEN(v).map(([h, l]) => `<h4>${h}</h4><div class="bko">${l.map(x => `<button class="${x.ok ? 'ok' : ''}" data-b="${act(x.go)}"><em>${x.ok ? '已開放' : x.c}</em><b>${x.n}</b><small>${x.d}</small></button>`).join('')}</div>`).join('');
    if (tab === 'day') return `<div class="bkd">${DAY().map(([t, n, d]) => `<div><em>${t}</em><b>${n}</b><small>${d}</small></div>`).join('')}</div>`;
    if (tab === 'nx') return `<div class="bkt">${NEW().map(([, n, d, go]) => `<div><b>${n}</b><p>${d}</p>${go ? `<button class="btn ghost sm" style="margin-top:8px" data-b="${act(go)}">去看看</button>` : ''}</div>`).join('')}</div>`;
    return `<div class="bkt">${(tab === 'war' ? WAR() : NAT()).map(([n, d]) => `<div><b>${n}</b><p>${d}</p></div>`).join('')}</div>`;
  }
  function draw() { el.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.k === tab)); const b = el.querySelector('.bkb'); b.innerHTML = body(); b.scrollTop = 0; ZL.fades(); }
  function close() { if (!el) return; const x = el; el = null; x.style.pointerEvents = 'none'; x.classList.remove('on'); setTimeout(() => x.remove(), 260); }
  function open(t) {
    document.querySelectorAll('#book').forEach(x => x.remove()); if (t) tab = t; el = document.createElement('div'); el.id = 'book';
    el.innerHTML = `<div class="bg"></div><div class="hd"><h2 class="${ZL.br('玩法手冊').trim()}">玩法手冊</h2><div class="tabs">${TABS.concat(NEW().length ? [['nx', '新玩法']] : []).map(([k, n]) => `<button data-k="${k}">${n}</button>`).join('')}</div><button class="x" aria-label="關閉">×</button></div><div class="bkb"></div>`;
    $('#stage').appendChild(el); draw(); requestAnimationFrame(() => el && el.classList.add('on')); SFX.whoosh(.35);
    el.onclick = e => { if (e.target.closest('.x')) { SFX.tap(); close(); return; } const k = e.target.closest('[data-k]'); if (k) { SFX.tap(); tab = k.dataset.k; draw(); return; } const b = e.target.closest('[data-b]'); if (b) { SFX.tap(); const f = acts[+b.dataset.b]; close(); setTimeout(f, 120); } };
  }
  ZL.Book = { open, close, busy: () => !!el };
})();
