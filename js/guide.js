/* 新手教學的畫面：軍師帶著從一塊空地開始，每件事都真的做一次。
 * 每一步要做到什麼、送什麼寫在 begin.js；做到第幾步由伺服器記，重新整理、換手機都會接著做。
 * 不能跳過；但同一個地方停太久會出現「幫我按」，按了還是過不去，就讓這一步先過，絕對不會卡死 */
(function () {
  const { $, SFX, FX, fmt } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, now = () => ZL.now();
  const WHO = { wei: 'guojia', shu: 'zhugeliang', wu: 'zhouyu' }, G = id => R.GEN[id].n, B = id => ZL.BUILDINGS.find(b => b.id === id).name, res = r => `${ZL.ri(r, 'sm')}`, ROLE = ['主將', '第一位副將', '第二位副將'];
  const root = $('#guide'); let on = false, at = -1, spot = 0, said = false, busy = false, key = '', since = 0, helps = 0, lost = 0, tm = 0, talk = null, team = null, cell = null, stay = 0, cov = 0;

  /* ================= 指到哪裡 =================
   * q＝畫面上的東西、c＝地圖上的格子、go＝要先到哪一頁、end＝在等（倒數到什麼時候） */
  const PG = { map: '地圖', city: '主城', army: '部隊', gen: '武將', trial: '試煉', shop: '行囊', store: '商店', rec: '招募' };
  const page = p => ZL.page === p ? null : { q: `#nav [data-p="${p}"]`, do: `點${(n => n.width > n.height ? '下面' : '左邊')($('#nav').getBoundingClientRect())}的「${PG[p]}」`, r: 14 };
  const lead = v => v.squads[0].g[0] || Object.keys(v.gens)[0];
  /** 蓋一棟房子：到主城 → 點那一棟 → 按建造。已經在蓋就等 */
  const build = (id, lv) => v => {
    const q = v.queue.find(x => x.id === id); if (q) return { end: q.end, w: `工匠在蓋${B(id)}` }; const p = page('city'); if (p) return p;
    if (v.queue.length >= R.QUEUE) return { end: Math.min(...v.queue.map(x => x.end)), w: '兩位工匠都在忙' };
    const c = ZL.City.cur(); if (c && c !== id) ZL.City.off(); if (c !== id) return { b: id, q: `#cscene .cyb[data-id="${id}"]`, do: `點「${B(id)}」`, r: 30 };
    return { q: '#bdet [data-a="up"]', do: lv > 1 ? `按「升級到 Lv${lv}」` : '按「建造」' };
  };
  const gen = (v, tab) => { const p = page('gen'); if (p) return p; const id = lead(v), s = ZL.Gen.at(); if (s[0] !== 'gen' || s[1] !== id) { ZL.Gen.open(id, 'st'); return null; } return s[2] === tab ? null : { q: `#gdetail .tabs [data-tab="${tab}"]`, do: `點「${{ st: '屬性', tac: '戰法', eq: '兵器', up: '突破' }[tab]}」`, r: 12 }; };
  /** 主城旁邊最好打的一塊地 */
  function easy(v) {
    if (cell && !(N.map.t || {})[R.key(...cell)]) return cell; const l = ZL.Map.frontier().map(k => R.tile(...R.unkey(k))).filter(t => t && !t.no && !t.city && !(N.map.t || {})[R.key(t.c, t.r)]);
    l.sort((a, b) => a.lv - b.lv || R.way(v.home, [a.c, a.r]) - R.way(v.home, [b.c, b.r]) || (b.terr === '農田') - (a.terr === '農田')); return cell = l[0] ? [l[0].c, l[0].r] : null;
  }
  const myMarch = () => Object.values((N.live || {}).m || {}).find(m => m.u === N.uid && now() < m.t2);
  /** 出征、補兵、選地：第一塊地 */
  function march(v) {
    const m = myMarch(), s = v.squads[0]; if (m) return m.ph === 'go' ? { end: m.t1, w: '部隊在路上', d: '路越遠走越久，士氣也會掉。關掉遊戲，他們一樣會走到。' } : { end: m.t2, w: '部隊正在回城' };
    if (s.st !== 'home') return { end: s.back || now() + 3e3, w: '部隊正在回城' };
    if (s.tr[0] < R.troopCap(v) * .4) return page('army') || { q: '#sqsum [data-a="refill"]', do: '先按「補滿」把兵補回來' };
    const p = page('map'); if (p) return p; if ($('#mdlg.on')) return { q: '#mdlg [data-a="ok"]', do: '看好對面是誰，再按「出征」', o: 'l', lite: 1 }; const t = easy(v); if (!t) return null;
    if ($('#tile.on')) { const c = ZL.Map.sel(); if (c && c.c === t[0] && c.r === t[1]) return { q: '#tile [data-a="go"]', do: '按「出征」', o: 'l', lite: 1 }; ZL.Map.unselect(); }
    return { c: t, do: '點這一格' };
  }

  /* ================= 三十步 =================
   * T 標題、d 說明（一直掛著）、L 軍師先說的話（一句一頁）、S 一個一個介紹（按「知道了」）、to 要玩家動手的 */
  const ST = {
    hi: { L: v => [`${ZL.esc(v.alias)}，久等了。我是${G(WHO[v.fac])}，以後由我替你出主意。`, `天下分成魏、蜀、吳三國，你是<b>${ZL.FACTIONS[v.fac].full}</b>的人。同國都是夥伴，一起搶地、一起攻城。`, `這一季有 ${(N.season() || {}).days || R.SEASON_DAYS} 天，季末<b>總分最高</b>的國家贏。一塊地 10 分。縣城算 ${R.CITY_N[1]} 塊地，郡城 ${R.CITY_N[2]} 塊，洛陽 ${R.CITY_N[3]} 塊。`, '我帶你把每件事都做一次，大概十分鐘。要用的東西我會先送你，跟著發亮的地方點就好。'] },
    home: { S: v => [{ p: 'map', c: v.home, z: 1.15, T: '你的主城', d: '這裡是你的家。房子、倉庫、部隊都在裡面。別人可以來搶東西，但主城不會被佔走。' }] },
    res: { S: () => [{ p: 'map', q: '#res', T: '四種資源', d: `由左到右是<b>糧草、木材、鐵礦、石材</b>。糧草養兵，其他拿來蓋房子。我先送你每種 3,000。點圖示可以看每小時會多多少。` }] },
    palace: { T: '先蓋主城府', d: '主城府是最重要的房子。其他房子不能蓋得比它高，能佔幾塊地也是看它。', to: build('palace') },
    farm: { T: '農田', d: '農田每小時會自己長出糧草，關掉遊戲也會。', to: build('farm') },
    three: { T: '木材、鐵礦、石材', d: '另外三種也要有人生產。工匠有兩位，可以同時蓋兩間。', to: v => { const id = ['lumber', 'mine', 'quarry'].find(k => !v.bld[k] && !v.queue.some(q => q.id === k)); return id ? build(id)(v) : { end: Math.min(...v.queue.map(q => q.end)), w: '工匠在趕工' }; } },
    store: { T: '倉庫', d: '倉庫決定每種資源<b>最多能放多少</b>。放滿了就不會再增加，要記得花掉或升倉庫。', to: build('store') },
    barracks: { T: '兵營', d: '兵營決定一位武將<b>最多帶幾個兵</b>。', to: build('barracks') },
    palace2: { T: '主城府升到 Lv2', d: '越後面蓋越久，一次要好幾個小時。按下去就能去做別的事，不用在這裡等。', to: build('palace', 2) },
    token: { L: () => ['房子有了，接下來找人。這是十張<b>招募令</b>，一張可以招募一次。', '之後的招募令從<b>每日補給、每日任務、試煉</b>拿。'], show: () => ({ tokens: 10 }) },
    pull: { T: '招募武將', d: '第一次十連<b>一定有一位五星</b>。', to: () => page('rec') || { q: '#recbox [data-n="10"]', do: '按「招募 10 次」' } },
    star: { S: () => [{ p: 'gen', q: '#glist', T: '你的武將', d: '星星越多越難抽到，也越強。<b>五星</b>的底子最高，升級的時候也長得最多。' }, { p: 'gen', q: '#gdetail .tabs [data-tab="up"]', T: '抽到一樣的人', d: '不會浪費，會變成他的<b>將魂</b>。在「突破」裡面用掉，四圍會一直往上加。' }] },
    army: { T: '編第一隊', d: '一隊三個人。第一個放的是<b>主將</b>，主將倒下整隊就輸了，所以放最耐打的。', to: v => { const p = page('army'); if (p) return p; team = team || R.bestTeam(v, 0); const g = v.squads[0].g, id = team && team.g.find(x => x && !g.includes(x)) || Object.keys(v.gens).find(x => !g.includes(x)); return id ? { q: `#poolRow .card[data-id="${id}"]`, do: `點「${G(id)}」當${ROLE[g.filter(Boolean).length] || '副將'}` } : null; } },
    form: { S: () => [{ p: 'army', q: '#sqsum .cst', T: '統御', d: '越強的武將統御越高，三個人加起來<b>不能超過上限</b>。主城府越高，上限越高。' }, { p: 'army', q: '#sqsum .fmb', T: '陣形', d: '陣形像猜拳，一種剋兩種、也被兩種剋。打之前看對面擺什麼，再從這裡換成剋他的。' }] },
    refill: { T: '補兵', d: `沒有兵不能出門。補兵要${res('糧')}和${res('木')}，打仗少掉的兵也是在這裡補回來。`, to: () => page('army') || { q: '#sqsum [data-a="refill"]', do: '按「補滿」' } },
    trial: { T: '打第一場仗', d: '先去<b>試煉</b>練一場。試煉不會少兵，輸了可以一直重打。', to: v => {
      const r = $('.res'); if (r) return r.classList.contains('win') ? { q: '.res [data-r="next"]', T: '打贏了', d: '這裡看得到誰打得最多、為什麼贏。', do: '按「下一關」回去', o: 'bl', lite: 1 } : { q: '.res [data-r="again"]', T: '差一點', d: '沒關係，試煉不會少兵。', do: '按「再戰」', o: 'bl', lite: 1 };
      const p = page('trial'); if (p) return p; if ($('#tprep.on')) return { q: '#tprep [data-a="go"]', T: '看清楚再打', d: '<b>騎兵剋步兵、步兵剋弓兵、弓兵剋騎兵</b>。對面三個都是步兵。戰鬥要整場看完，下面的按鈕可以調成兩倍速。', do: '按「開戰」', o: 'l', lite: 1 };
      return { q: '#tdet [data-a="prep"]', do: '按「配將出戰」' };
    } },
    book: { T: '讓武將升級', d: '打仗會升級，讀<b>兵書</b>也會。送你三本，先把主將升到 Lv5。', to: v => gen(v, 'st') || { q: '#gdetail [data-book="bookS"]', do: '點兵書，連點兩次', r: 14 } },
    point: { T: '屬性點', d: '每升 5 級有 10 點可以自己加。不知道加哪裡，就按「推薦加點」。', to: v => gen(v, 'st') || ($('#gdetail [data-a="save"]') ? { q: '#gdetail [data-a="save"]', do: '按「確定」' } : { q: '#gdetail [data-a="auto"]', do: '按「推薦加點」' }) },
    wear: { T: '穿上兵器', d: '武器、防具、坐騎、寶物，一人最多穿四件。打野地、攻城都會掉。送你三件先穿。', to: v => gen(v, 'eq') || { q: '#gdetail [data-a="best"]', do: '按「一鍵換裝」' } },
    tac: { T: '裝上戰法', d: '每個人自己帶一個戰法。Lv5、Lv15 會各多一格，可以裝別的。送你一個「固守」。', to: v => $('#pick.on') ? { q: '#pick [data-t="gushou"]', do: '選「固守」' } : gen(v, 'tac') || { q: '#gdetail [data-eq="0"]', do: '點「裝上戰法」' } },
    march: { T: '搶第一塊地', d: '跟你的地<b>連在一起</b>的格子才能打。格子上的數字是等級，先從低的打起。', to: march },
    land: { S: v => { const k = v.land[0], t = k && R.tile(...R.unkey(k)), tp = t && R.tileProd(t); return [t ? { p: 'map', c: [t.c, t.r], z: 1.15, T: '這塊地是你的了', d: `它每小時多給你${tp.all ? '四種資源各' : R.FULL && R.FULL[tp.res] || { 糧: '糧草', 木: '木材', 鐵: '鐵礦', 石: '石材' }[tp.res]} <b>${fmt(Math.round(tp.n * N.speed()))}</b>。等級越高的地給越多。` } : null, { p: 'map', q: '#me', T: '能佔幾塊地', d: `名字下面寫著領地 ${R.landN(v)}/${R.landMax(v)}。主城府越高，可以佔的越多。` }].filter(Boolean); } },
    daily: { T: '每日補給', d: '每天都能來這裡領一次，半夜十二點重新算。', to: () => page('store') || { q: '#dGet', do: '按「領取」' } },
    purse: { S: () => [{ p: 'store', q: '#res', T: '銅幣', d: '在這裡的<b>商店</b>買東西用的。每日補給、每日任務、試煉都會給。' }, { p: 'shop', q: '#purse .pu4', T: '養成用的四種', d: '<b>戰法點</b>升戰法，<b>玄鐵</b>強化兵器，<b>圖紙</b>打造神器，<b>戰功</b>在商店的「戰功兌換」換東西。點一下會說怎麼拿。' }] },
    quest: { T: '領目標獎勵', d: '不知道要做什麼，就看右上角這張卡。旁邊的「每日」每天都會換新的一輪。', to: () => page('map') || ($('#qGet') ? { q: '#qGet', do: '按「領取」' } : $('#qlist.on') ? { q: '#qlist [data-q],#qlist [data-all]', do: '按「領取」' } : { q: '#qNm', do: '點開目標' }) },
    keep: { T: '大主堡', d: '這是我們國家的<b>大主堡</b>。全國一起捐資源把它升級，每個人的產量都會變多。', to: v => { const k = $('#keep'); if (k) return [...k.querySelectorAll('.ks input')].some(i => +i.value > 0) ? { q: '#keep .kgo', do: '按「捐獻」' } : { q: `#keep [data-q="${R.RES.reduce((a, r) => a + v.res[r], 0) * .1 > R.KEEP.min * 1.2 ? '.1' : '.5'}"]`, do: '先選捐多少，這次捐一點就好' }; return page('map') || { c: R.KEEP.at[v.fac], z: 1, rad: 62, do: '點我們的大主堡' }; } },
    nation: { S: () => [{ p: 'map', q: '#chatBtn', T: '國家頻道', d: '跟同國的人說話、約時間一起出兵。大城要好幾隊<b>集結</b>才打得下來。' }, { p: 'map', q: '#lgTog', T: '天下形勢', d: '三國各佔幾格、誰最強，還有大主堡和國策，都從這裡進去。' }] },
    push: { P: 1 },
    rule: { L: () => ['最後幾條規矩。<b>新手保護有兩天</b>，這段時間沒有人能打你。但你要是先去打別的主公，保護馬上就沒了。', '每天記得三件事：<b>領補給、打試煉、出去搶地</b>。其他玩法等你變強會自己開放，到時候我再跟你說。', '哪裡忘記了，點左上角的頭像，裡面有一本<b>玩法手冊</b>。每種東西怎麼拿、能做什麼，都寫在裡面。'] },
    end: { L: () => ['該教的都教了。這些你帶著，剩下的路，我們一起打。'] }
  };

  /* ================= 畫面 ================= */
  const HAND = '<svg viewBox="0 0 48 48"><path d="M19.500 5.500a3.600 3.600 0 0 1 3.600 3.600v11.300l12.200 2.500c2.700.6 4.600 3 4.400 5.700l-.7 7.600c-.5 5-4.600 8.800-9.600 8.800h-6.200c-3 0-5.900-1.400-7.700-3.800L7.100 30.600c-1.300-1.700-1-4.100.7-5.400 1.600-1.200 3.800-1 5.200.4l2.900 2.900V9.100a3.600 3.600 0 0 1 3.600-3.600z" fill="#fff8e6" stroke="#6b4312" stroke-width="2.600" stroke-linejoin="round"/></svg>';
  root.className = ''; root.innerHTML = `${'<i class="gb"></i>'.repeat(4)}<div class="hole"></div><div class="fg">${HAND}</div><div class="tip glass"></div><div class="gw glass"></div><div class="gt"></div>`;
  const bl = [...root.querySelectorAll('.gb')], hole = root.querySelector('.hole'), fg = root.querySelector('.fg'), tip = root.querySelector('.tip'), gw = root.querySelector('.gw'), gt = root.querySelector('.gt');
  const cls = (e, c, x) => { if (e.classList.contains(c) !== !!x) e.classList.toggle(c, !!x); }, set = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } }, face = () => `assets/face/${WHO[V().fac]}.webp`;
  const no = () => `<small class="ct">${Math.min(R.GD.length, at + 1)}／${R.GD.length}</small>`, bar = () => `<i class="pb"><u style="width:${((at + 1) / R.GD.length * 100).toFixed(1)}%"></u></i>`;
  function hide() { cls(root, 'sp', 0); cls(root, 'wt', 0); cls(document.body, 'gwait', 0); }
  /** 目標在畫面上的位置 */
  function rectOf(t) {
    const { VW, VH, s } = ZL.V; let x, y, w, h, e = null;
    if (t.c) { const [a, b] = ZL.Map.screenOf(...t.c), r = t.rad || 40; x = a - r; y = b - r; w = h = r * 2; }
    else if (t.b) { const q = ZL.City.rect(t.b); if (!q) return null;[x, y, w, h] = q; e = $(t.q); }
    else { e = $(t.q); if (!e) return null; const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return null; const p = t.p2 == null ? 5 : t.p2; x = b.left / s - p; y = b.top / s - p; w = b.width / s + p * 2; h = b.height / s + p * 2; }
    const x2 = Math.min(VW - 3, x + w), y2 = Math.min(VH - 3, y + h); x = Math.max(3, x); y = Math.max(3, y); return x2 - x < 12 || y2 - y < 12 ? null : { x, y, w: x2 - x, h: y2 - y, e };
  }
  /** 把目標捲到看得到的地方、地圖移過去 */
  function reveal(t) { if (t.c) { ZL.Map.lookAt(...t.c, t.z || 1.15); return; } const e = $(t.q); if (e && e.scrollIntoView && !e.closest('#cscene,#nav')) try { e.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (x) {} }
  /** 說明卡放哪裡：下面、上面、右邊、左邊，挑放得下、又不會蓋到目標的 */
  function place(a, pf) {
    const { VW, VH, sl, sr, st, sb } = ZL.V, w = tip.offsetWidth, h = tip.offsetHeight, L = sl + 10, T = st + 8, X = VW - sr - 10 - w, Y = VH - Math.max(sb, 8) - 4 - h, cl = (v, p, q) => Math.max(p, Math.min(Math.max(p, q), v)), mx = cl(a.x + a.w / 2 - w / 2, L, X), my = cl(a.y + a.h / 2 - h / 2, T, Y), g = 16;
    if (pf === 'bl') return [L, Y]; const c = [[mx, a.y + a.h + g], [mx, a.y - h - g], [a.x + a.w + g + 6, my], [a.x - w - g - 6, my]].sort((p, q) => pf === 'l' ? (q[0] < a.x - w) - (p[0] < a.x - w) : 0).filter(([x, y]) => x >= L - 1 && x <= X + 1 && y >= T - 1 && y <= Y + 1); if (c.length) return c[0];
    const far = [[L, T], [X, T], [L, Y], [X, Y]].map(([x, y]) => [x, y, Math.max(0, Math.min(x + w, a.x + a.w) - Math.max(x, a.x)) * Math.max(0, Math.min(y + h, a.y + a.h) - Math.max(y, a.y)) - Math.hypot(x + w / 2 - a.x - a.w / 2, y + h / 2 - a.y - a.h / 2) * .01]).sort((p, q) => p[2] - q[2])[0]; return far;
  }
  function draw(t, P, see) {
    const k = [at, spot, t.q || '', (t.c || '').toString(), t.do || ''].join('|'), fresh = k !== key; if (fresh) { key = k; since = Date.now(); helps = 0; reveal(t); }
    const a = rectOf(t); if (!a) { if (!lost) lost = Date.now(); cls(root, 'sp', 0); if (Date.now() - lost > 2500) { lost = Date.now(); tidy(); reveal(t); if (t.pg && ZL.page !== t.pg) ZL.go(t.pg); } return; } lost = 0;
    if (!fresh && !see && Date.now() - since > 700) {      // 目標上面被別的東西蓋住（手滑點開別的畫面）：收掉
      const s = ZL.V.s, hit = document.elementFromPoint((a.x + a.w / 2) * s, (a.y + a.h / 2) * s), fine = !hit || root.contains(hit) || (t.c ? !!hit.closest('#pg-map') : a.e.contains(hit) || hit.contains(a.e)); if (fine) cov = 0; else if (!cov) cov = Date.now(); else if (Date.now() - cov > 600) { cov = 0; tidy(); }
    }
    cls(root, 'wt', 0); cls(document.body, 'gwait', 0); cls(root, 'sp', 1); cls(root, 'mp', !!t.c || !!t.lite); const old = Date.now() - since > (see ? 9e9 : helps ? 6000 : 15000);
    set(tip, `<img class="fa" src="${face()}" alt="">${bar()}<div class="tx">${no()}<b class="${ZL.br(t.T || P.T || '').trim()}">${t.T || P.T || ''}</b><p>${t.d || P.d || ''}</p>${t.do ? `<div class="do">${t.do}</div>` : ''}${see ? `<button class="btn gold ok">知道了</button>` : ''}${old ? `<button class="hp">${helps > 1 ? '這一步先過' : '卡住了？幫我按'}</button>` : ''}</div>`);
    const r = t.c ? 999 : Math.min(t.r || 14, a.h / 2 + 4), S = `${a.x.toFixed(0)},${a.y.toFixed(0)},${a.w.toFixed(0)},${a.h.toFixed(0)},${tip.offsetHeight}`; if (hole._s === S && !fresh) return; hole._s = S;
    Object.assign(hole.style, { left: a.x + 'px', top: a.y + 'px', width: a.w + 'px', height: a.h + 'px', borderRadius: r + 'px' }); const { VW, VH } = ZL.V, box = [[0, 0, VW, a.y], [0, a.y + a.h, VW, VH - a.y - a.h], [0, a.y, a.x, a.h], [a.x + a.w, a.y, VW - a.x - a.w, a.h]];
    if (see) box[0] = [0, 0, VW, VH]; bl.forEach((e, i) => { const [x, y, w, h] = box[i]; Object.assign(e.style, { left: x + 'px', top: y + 'px', width: Math.max(0, w) + 'px', height: Math.max(0, h) + 'px' }); });
    const [lx, ly] = place(a, t.o); Object.assign(tip.style, { left: lx + 'px', top: ly + 'px' }); cls(fg, 'no', see);
    const fx = Math.min(VW - 46, a.x + Math.min(a.w * .62, a.w - 14)), fy = Math.min(VH - 46, a.y + Math.min(a.h * .6, a.h - 10)); Object.assign(fg.style, { left: fx + 'px', top: fy + 'px' });
    if (fresh) { tip.classList.remove('in'); void tip.offsetWidth; tip.classList.add('in'); SFX.tap(); }
  }
  /** 在等的時候：上面一條小小的，不擋畫面 */
  function wait(t) { cls(root, 'sp', 0); cls(root, 'wt', 1); cls(document.body, 'gwait', 1); key = ''; const s = Math.max(0, Math.ceil((t.end - now()) / 1000)); set(gw, `<i></i><div><b>${t.w}</b>${t.d ? `<small>${t.d}</small>` : ''}</div><em>${s > 0 ? ZL.fmtT(s) : '好了'}</em>`); }

  /* ---------- 軍師說話：大立繪、一句一頁 ---------- */
  function speak(l, o) {
    const id = WHO[V().fac]; let i = -1, tt = 0, full = true; talk = 1; hide(); o = o || {};
    gt.innerHTML = `<div class="po"><img src="assets/gen/${id}.webp" alt=""></div><div class="bx"><div class="nm">${G(id)}</div>${no()}<p></p>${o.html || ''}<i class="nx"></i></div>`; cls(root, 'tk', 1); SFX.whoosh(.3); const p = gt.querySelector('p');
    return new Promise(ok => {
      const type = s => { clearInterval(tt); full = false; cls(gt, 'full', 0); const h = document.createElement('div'); h.innerHTML = s; const T = h.textContent.length; let n = 0; const cut = () => { let left = n; const go = q => { let out = ''; q.childNodes.forEach(c => { if (left <= 0) return; if (c.nodeType === 3) { out += c.textContent.slice(0, left); left -= c.textContent.length; } else { const a = go(c); out += `<${c.nodeName.toLowerCase()}>${a}</${c.nodeName.toLowerCase()}>`; } }); return out; }; return go(h); };
        const end = () => { clearInterval(tt); p.innerHTML = s; full = true; cls(gt, 'full', 1); }; gt._end = end; tt = setInterval(() => { n += 2; if (n >= T) { end(); return; } p.innerHTML = cut(); }, 34); };
      const next = () => { if (!full) { gt._end(); return; } i++; if (i >= l.length) { if (o.html) return; clearInterval(tt); gt.onclick = null; cls(root, 'tk', 0); talk = null; ok(); return; } if (o.show && i === (o.at || 0)) give(o.show); type(l[i]); };
      const give = r => { let e = gt.querySelector('.gv'); if (!e) { e = document.createElement('div'); e.className = 'gv rw'; gt.querySelector('.bx').prepend(e); } e.innerHTML = ZL.rw(r); SFX.chime(4); };
      gt.onclick = e => { const b = e.target.closest('[data-g]'); if (b) { SFX.tap(); if (!b.disabled) o.act(b, () => { clearInterval(tt); gt.onclick = null; cls(root, 'tk', 0); talk = null; ok(); }); return; } SFX.tap(); next(); }; next();
    });
  }
  /** 開手機通知：已經開了就不問；iPhone 要先加到主畫面 */
  async function push() {
    const s = ZL.Push.state(); if (s === 'on' || s === 'unsupported' || s === 'demo') { done(); return; }
    const ins = s === 'install', no = s === 'denied', html = `<div class="ga">${ins ? '<ol><li>按瀏覽器的<b>分享</b>按鈕（方框加一個往上的箭頭）</li><li>往下找到<b>加入主畫面</b>，按下去</li><li>以後從主畫面的「逐鹿」圖示打開，就能開通知</li></ol><button class="btn gold" data-g="no">知道了</button>' : no ? '<button class="btn gold" data-g="no">知道了</button>' : '<button class="btn ghost" data-g="no">之後再說</button><button class="btn gold" data-g="on">開啟通知</button>'}</div>`;
    await speak([ins ? '有人打你的時候，我想馬上通知你。iPhone 要先把遊戲<b>加到主畫面</b>，照這三步做：' : no ? '手機把我們的通知擋住了。到手機的<b>設定 → 通知</b>，找到逐鹿打開，有人打你我才叫得到你。' : '有人打你、部隊走到了，我會傳通知到你手機。按下面的按鈕，跳出來的視窗選<b>允許</b>。'], { html, act: async (b, end) => { try { localStorage.setItem('zl-push-ask', now()); } catch (e) {} if (b.dataset.g === 'on') { b.disabled = true; b.textContent = '在跳出的視窗按「允許」'; await Promise.race([ZL.Push.enable().catch(() => {}), new Promise(r => setTimeout(r, 25e3))]); } end(); } }); done();
  }

  /* ================= 一步一步走 ================= */
  const cover = () => document.body.classList.contains('battling') || ['#burst', '#gain', '#kup', '#fall', '#broke', '.unite', '#fgot', '.rban', '#rotate.on'].some(q => $(q)) || $('#gacha').style.display === 'block';
  /** 收掉不相干的視窗，回到這一步該在的畫面 */
  function tidy() { document.querySelectorAll('#gal,#book,#news,#fame,#shr,#hero5,#story.on').forEach(e => { const x = e.querySelector('.x'); if (x) x.click(); else e.remove(); }); document.querySelectorAll('.ov.on').forEach(e => e.classList.remove('on')); ['#chat', '#legend', '#wxbox', '#boss', '#meet', '#auc'].forEach(q => { const e = $(q + '.on'); if (e) e.classList.remove('on'); }); if ($('#keep') && R.GD[at].id !== 'keep') ZL.Keep.close(); if (ZL.Cash) ZL.Cash.close(); if (ZL.sceneOff) ZL.sceneOff(); if ($('#rank')) $('#rank').remove(); if (ZL.Map.unselect && R.GD[at].id !== 'march') ZL.Map.unselect(); }
  /** 目標被別的視窗蓋住就把那些收掉 */
  function clearFor(t) { if (!t.q) return; const e = $(t.q); if (e && !e.closest('.ov,#keep,#tprep,.res,#mdlg,#tile') && ($('.ov.on') || $('#chat.on') || $('#keep') || $('#rank') || $('#tprep.on'))) { if ($('#tprep.on')) { const b = $('#tprep [data-a="back"]'); if (b) b.click(); } tidy(); } }
  function enter(i) { at = i; spot = 0; said = false; key = ''; lost = 0; team = null; stay = Date.now(); }
  async function done(sk) {
    if (busy) return; busy = true; const i = at, S = R.GD[i], last = i === R.GD.length - 1;
    try {
      const r = await N.call('guide', sk ? { i, sk: 1 } : { i }); ZL.apply(); ZL.renderRes(); if (S.id === 'keep') ZL.Keep.close(); hide();
      if (last) { finish(r.got); busy = false; return; } if (S.ok) { SFX.chime(4); const [x, y] = ZL.mid(); FX.spark(x, y, 26, '255,220,140', [3, 10]); } if (r.got) ZL.gain(r.got, { mini: 1 }); if (r.got) await new Promise(q => setTimeout(q, 900)); enter(R.gdAt(V()));
    } catch (e) { if (!/已經做過/.test(e.message || '')) { console.warn('guide', e.message); if (Date.now() - stay > 8000) ZL.toast(e.message || '連線不穩，再試一次'); } await new Promise(q => setTimeout(q, 900)); ZL.apply(); if (R.gdAt(V()) !== at) enter(R.gdAt(V())); }
    busy = false;
  }
  function finish(got) {
    on = false; clearInterval(tm); hide(); cls(root, 'on', 0); document.body.classList.remove('guiding'); ZL.go('map'); const [x, y] = ZL.mid(); SFX.gong(); ZL.pop(x, y, 110, '255,206,110', { k: 1.2, up: 1 }); const next = () => setTimeout(() => { ZL.Story.first(); if (ZL.afterGuide) ZL.afterGuide(); }, 500); if (got) ZL.gain(got, { t: '出師', s: '這些給你帶著走', then: next }); else next();
  }
  async function step() {
    if (!on || busy || talk || document.hidden) return; const v = V(); if (!v) return; const i = R.gdAt(v); if (i >= R.GD.length) { finish(); return; } if (i !== at) enter(i);
    if (cover()) { hide(); return; } const S = R.GD[at], P = ST[S.id] || {};
    if (P.P) { busy = true; tidy(); busy = false; push(); return; }
    if (P.L && !said) { said = true; tidy(); await speak(P.L(v), { show: P.show && P.show() }); if (!P.S && !P.to) { done(); return; } }
    if (P.S) { const l = P.S(v); if (spot >= l.length) { done(); return; } const t = l[spot]; if (t.p && ZL.page !== t.p) { tidy(); ZL.go(t.p); return; } clearFor(t); draw(Object.assign({ pg: t.p }, t), P, true); return; }
    if (!P.to) { done(); return; } if (S.ok && S.ok(v) && !$('.res')) { done(); return; }
    const t = P.to(v); if (!t) { hide(); if (Date.now() - stay > 20e3) { stay = Date.now(); tidy(); } return; } if (t.w) { wait(t); return; } clearFor(t); draw(t, P, false);
  }
  /** 沒點到發亮的地方：閃一下提醒 */
  const nudge = () => { SFX.tap(); hole.classList.remove('ghit'); tip.classList.remove('ghit'); void hole.offsetWidth; hole.classList.add('ghit'); tip.classList.add('ghit'); };
  bl.forEach(e => e.addEventListener('click', ev => { const h = hole.getBoundingClientRect(); if (tip.querySelector('.ok') && ev.clientX > h.left && ev.clientX < h.right && ev.clientY > h.top && ev.clientY < h.bottom) { tip.querySelector('.ok').click(); return; } nudge(); }));
  tip.addEventListener('click', async e => {
    if (e.target.closest('.ok')) { SFX.chime(2); spot++; key = ''; step(); return; } if (!e.target.closest('.hp')) return; SFX.tap(); const P = ST[R.GD[at].id], t = P.to && P.to(V()); if (helps > 1) { helps = 0; done(1); return; } helps++; since = Date.now(); if (!t) { tidy(); return; }
    if (t.c) { if (R.GD[at].id === 'keep') ZL.Keep.open(); else ZL.Map.selectTile(...t.c); return; } const q = $(t.q); if (q) q.click();
  });
  function start() { if (on || !V() || !R.gdOn(V())) return; on = true; at = -1; cls(root, 'on', 1); document.body.classList.add('guiding'); clearInterval(tm); tm = setInterval(() => { step().catch(e => { console.warn('guide', e); talk = null; busy = false; }); }, 160); }
  N.on(w => { if (w === 'p' && !on && N.ready && V() && V().gd != null && R.gdOn(V())) setTimeout(start, 400); });
  ZL.Guide = { maybe() { if (V() && R.gdOn(V())) setTimeout(start, 500); return !!V() && R.gdOn(V()); }, active: () => on || (!!V() && R.gdOn(V())), at: () => at, start };
})();
