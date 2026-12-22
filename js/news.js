/* 更新內容：大改版之後第一次進來會跳出來，每一項都能直接點過去。個人頁也打得開 */
(function () {
  const { $, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, VER = '1.5';
  const own5 = () => Object.keys(R.GEN).filter(id => R.GEN[id].s === 5 && ZL.view.gens[id]);
  const lvl = () => ZL.view.bld.palace || 0;
  /* img：圖（kind：full＝滿版插畫、obj＝去背物件）　t：標題　d：一句話　lock：還沒開放時顯示的條件　go：點了去哪裡 */
  const LIST = [
    { img: 'assets/splash/caocao.webp', kind: 'full', t: '群英榜與官職', d: '功業、戰力、戰功、試煉四個榜。每國戰功前四名任官，大將軍和軍師可以發布國家號令，帶全國一起打同一座城。', b: '看我第幾名', go: () => ZL.Rank.open() },
    { img: 'assets/ui/news-map.webp', kind: 'full', t: '天下大地圖', d: '2,490 格土地、49 座城。黃河長江只有渡口能過，秦嶺要走關隘，部隊會照著路走。還有村落、古戰場、古寺等你去搶。', b: '看天下', go: () => { ZL.go('map'); setTimeout(() => ZL.Map.lookAt(33, 23, 0.34), 80); } },
    { img: 'assets/ui/news-city.webp', kind: 'full', t: '看得到的主城', d: '十二棟建築都放進城裡了。點一下鏡頭就拉近，晚上會點燈。閒著的武將可以派去當內政官：諸葛亮管農田，產量多七成。', b: '回主城', go: () => ZL.go('city') },
    { img: 'assets/splash/guanyu.webp', kind: 'full', t: '修羅場', d: '每週一座新塔，全服打一樣的敵人，一層比一層強，沒有盡頭。每天只能輸 5 次，看誰爬得最高。試煉第二章以後也變難了。', lock: () => !R.asOpen(ZL.view) && `試煉打過第 ${R.AS.open} 關開放`, b: '去爬塔', go: () => ZL.Trial.asura() },
    { img: 'assets/splash/zhouyu.webp', kind: 'full', t: '美術翻新', d: '98 件兵器、主線八章的場景和劇情圖全部換成正式插畫。12 位五星的登場和大招特寫，也都有自己的動作大圖。', b: '看五星登場', go: () => { const a = own5(), id = a.length ? a[Math.floor(Math.random() * a.length)] : 'zhouyu'; ZL.Burst(id, { note: '招牌戰法' }); } },
    { img: 'assets/story/cg8.webp', kind: 'full', t: '主線 執棋人', d: '有人半夜在你的帳篷裡放了一副棋盤。八章故事、八局規則都不一樣的棋，下完自選一位五星。', b: () => R.storyOf(ZL.view).end ? '重看故事' : '開始第' + '一二三四五六七八'[R.storyOf(ZL.view).i] + '章', go: () => ZL.Story.open() },
    { img: 'assets/splash/lubu.webp', kind: 'full', t: '戰鬥重做', d: '三個武將一起打：戰法、六種陣形、士氣、天氣、地形。同樣的兵，排法不同就能以少打多。', b: '去試煉練手', go: () => ZL.go('trial') },
    { img: 'assets/splash/sunshangxiang.webp', kind: 'full', t: '次元突破', d: '抽到五星會把整個畫面打碎。12 位五星武將的招牌戰法，也各有自己的大招特效。', b: () => own5().length ? '看我的五星登場' : '去招募', go: () => { const a = own5(); if (a.length) { const id = a[Math.floor(Math.random() * a.length)]; ZL.Burst(id, { note: '招牌戰法' }); } else ZL.go('rec'); } },
    { img: 'assets/lord/menghuo.webp', kind: 'full', t: '15 位諸侯', d: '地圖上多了會自己發展的對手。他們會搶你的地，會記仇，也各有弱點，留言和戰報看得出個性。', b: '看地圖', go: () => ZL.go('map') },
    { img: 'assets/lord/gongsunzan.webp', kind: 'full', t: '劫掠與反擊', d: '可以殺進敵人主城搶資源。被打之前會看到倒數，來得及回防；被打之後戰報上可以直接反擊。', lock: () => lvl() < 4 && '主城府 Lv4 開放劫掠', b: '找目標', go: () => ZL.go('map') },
    { img: 'assets/ui/fall-1.webp', kind: 'full', t: '集結攻城', d: '城池有城防了，一個人打不下來。發起集結，同國的人一鍵加入、同時抵達；破城照出力分獎勵。', b: '找一座城', go: () => { ZL.go('map'); const v = ZL.view, c = R.CITIES.slice().sort((a, b) => R.hd([a.c, a.r], v.home) - R.hd([b.c, b.r], v.home))[0]; setTimeout(() => { ZL.Map.lookAt(c.c, c.r, 1.3); ZL.Map.selectTile(c.c, c.r); }, 80); } },
    { img: 'assets/ch/3.webp', kind: 'full', t: '每日戰局', d: '每天一題，全服打同一關，看誰剩的兵多。隔天公布軍師的解法。', lock: () => !R.dayOpen(ZL.view) && '試煉打過第 3 關開放', b: '打今天這題', go: () => { ZL.go('trial'); setTimeout(() => ZL.Day.open(), 350); } },
    { img: 'assets/gear/s_lubu.webp', kind: 'obj', t: '兵器鍛造', d: '98 件兵器。33 位名將有專屬神器，裝對人就會「人器合一」。', lock: () => lvl() < R.FORGE_PALACE && `主城府 Lv${R.FORGE_PALACE} 開放鍛造`, b: '看兵器', go: () => ZL.Gear.openForge('s_' + (own5()[0] || Object.keys(ZL.view.gens).find(id => R.GEAR['s_' + id]) || 'guanyu')) },
    { img: 'assets/plot/fire.webp', kind: 'full', t: '錦囊六計', d: '火攻、調虎離山、草船借箭、無中生有、暗度陳倉、空城計。用得好，不打仗也能贏。', lock: () => !(ZL.view.bld.strat > 0) && '蓋好軍機處開始有錦囊', b: '看錦囊', go: () => { ZL.go('map'); setTimeout(() => ZL.Plot.bag(), 300); } },
    { img: 'assets/story/s2.webp', kind: 'full', t: '晚上不能打', d: '半夜宵禁，誰都不能打你的主城；上課時間的通知會先收著，下課一次告訴你。', b: '通知設定', go: () => ZL.Profile.open() }
  ];
  const val = x => typeof x === 'function' ? x() : x;
  function close(el) { try { localStorage.setItem('zl-news-' + N.uid, VER); } catch (e) {} el.classList.remove('on'); setTimeout(() => el.remove(), 320); }
  function open() {
    document.querySelectorAll('#news').forEach(x => x.remove());
    const el = document.createElement('div'); el.id = 'news'; const h5 = own5()[0], who = h5 ? ZL.splash(h5) : `assets/gen/${ZL.GI.zhaoyun.img}.webp`;
    el.innerHTML = `<div class="bg"></div><img class="who${h5 ? ' sp5' : ''}" src="${who}" alt=""><div class="hd"><b class="br">大改版</b><span>逐鹿 ${VER} 測試版</span><p>左右滑看全部，點下面的按鈕直接過去。</p><button class="btn gold" data-x="1">開始玩</button></div>
      <div class="ls">${LIST.map((x, i) => { const lk = x.lock && x.lock(); return `<div class="nc" style="--i:${i}"><div class="pi2 ${x.kind || ''}"><img src="${x.img}" alt="" loading="lazy"></div><b class="br">${x.t}</b><p>${x.d}</p>${lk ? `<span class="lk">${lk}</span>` : `<button class="btn ghost sm" data-i="${i}">${val(x.b)}</button>`}</div>`; }).join('')}</div>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el.classList.add('on')); SFX.gong(); setTimeout(() => { const [x, y] = ZL.mid(); FX.spark(x * 0.42, y * 0.8, 70, '255,214,140', [4, 14]); }, 260);
    el.onclick = e => { const b = e.target.closest('button'); if (!b) return; SFX.tap(); if (b.dataset.x) { close(el); return; } const x = LIST[+b.dataset.i]; close(el); setTimeout(x.go, 160); };
  }
  ZL.News = { open, maybe() { let s = ''; try { s = localStorage.getItem('zl-news-' + N.uid) || ''; } catch (e) {} if (s !== VER && ZL.view && ZL.view.land.length) { setTimeout(() => { if (!document.body.classList.contains('battling') && !$('#snote')) open(); }, 1100); return true; } return false; } };
})();
