/* 更新內容：只有文字，一版一段。個人頁打得開；換了大版本，玩過舊版的人第一次進來會自己跳出來（新玩家不跳） */
(function () {
  const { $, SFX } = ZL, N = ZL.Net, VER = '3.1', land = l => ZLR.landMax({ bld: { palace: l } });
  /* 新的放上面：[版本, 日期, [[標題, 一句話]…]] */
  const LIST = [
    ['新台幣什麼都能買', '2026 年 12 月 30 日', [
      ['武將、兵器、戰法', '儲值商城多了三個分頁：五星和四星武將、神器和傳說兵器、S 級和 A 級戰法，全部自己挑'],
      ['單買', '招募令、銅幣和每一種物資都能單買，數量自己選，沒有次數上限'] ]],
    ['儲值商城', '2026 年 12 月 27 日', [
      ['右上角的「儲值」', '用新台幣買招募令、銅幣和物資。新台幣是遊戲裡的錢，由管理員發放，不會扣到真的錢'],
      ['兌換碼', '在儲值商城的「兌換碼」輸入管理員給你的代碼，馬上就能拿到東西'],
      ['累積獎勵', '花掉的新台幣累積到 150、500、990、3,000 元，各送一個專屬頭像框和名號。只有好看，不加戰力'] ]],
    ['領地上限加倍', '2026 年 12 月 25 日', [
      ['能佔的地變兩倍', `主城府 Lv5 能佔 ${land(5)} 塊，Lv8 是 ${land(8)} 塊，Lv10 是 ${land(10)} 塊。之前佔滿的人，現在就可以往別國推進`],
      ['傷害怎麼算', '在武將的「戰法」分頁右上角，看得到兩種傷害各看哪個屬性'],
      ['手機通知', '開著遊戲的時候不會再跳，關掉遊戲才會通知'] ]],
    ['正式版', '2026 年 12 月', [
      ['全部重新開始', '帳號和密碼不變。進來重新取名字、選國家，每個人都從一塊空地開始'],
      ['新手教學', '軍師帶著你從蓋房子做到出征，一共三十步，每一步都會送你要用的東西'],
      ['季末比總分', '一塊地 10 分。縣城算 10 塊地，郡城 15 塊，洛陽 40 塊，總分最高的國家贏'],
      ['大主堡', '每國一座，在地圖上點一下就能捐。捐多少自己選，升級之後全國的人都有加成'],
      ['拍賣會一晚四場', '20:00、20:30、21:00、21:30 各拍一件，每場半小時'],
      ['房子重新算過', '每一級的材料和時間都換了，倉庫一定放得下要用的材料'],
      ['五星更強', '五星的底子更高，每升一級也長得更多'],
      ['每一場都要看完', '試煉和主線不能跳過，抽到五星的時候也不能。戰鬥可以調成兩倍速'],
      ['玩法手冊', '每種東西怎麼拿、怎麼用，什麼時候開放，每天幾點有什麼，都查得到'],
      ['兵器圖鑑', '行囊的兵器庫裡面，可以看到全部的兵器'],
      ['名號一鍵領取', '達成的名號一次領完'],
      ['看得到整個天下', '地圖上的雲霧先拿掉了'] ]],
    ['測試版', '2026 年 12 月', [
      ['戰法、陣形、天氣', '九十種戰法，六種陣形會互相剋制，雨天火燒不起來'],
      ['百戰試煉、修羅場、演武場', '四十關試煉、每週一座新的塔、全服排名'],
      ['全服討伐', '每天晚上七點，全服一起打同一個頭目'],
      ['諸侯', '十二位電腦諸侯會搶地、記仇、偷家'],
      ['兵器與神器', '九十八件兵器，神器給對的人會人器合一'],
      ['外交、國策、官職', '結盟、選路線、當大將軍'] ]]
  ];
  const mark = () => { try { localStorage.setItem('zl-news-' + N.uid, VER); } catch (e) {} };
  function close(el) { mark(); el.style.pointerEvents = 'none'; el.classList.remove('on'); setTimeout(() => el.remove(), 320); }
  function open() {
    document.querySelectorAll('#news').forEach(x => x.remove()); const el = document.createElement('div'); el.id = 'news';
    el.innerHTML = `<div class="bg"></div><div class="hd"><h2 class="br">更新內容</h2><button class="x" aria-label="關閉">×</button></div>
      <div class="ls">${LIST.map(([v, d, l]) => `<section><h3 class="br">${v}</h3><small>${d}</small><div>${l.map(([t, x]) => `<p><b>${t}</b>${x}</p>`).join('')}</div></section>`).join('')}</div>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el.classList.add('on')); SFX.whoosh(.35); el.onclick = e => { if (e.target.closest('.x')) { SFX.tap(); close(el); } };
  }
  ZL.News = { open, maybe() { let s = ''; try { s = localStorage.getItem('zl-news-' + N.uid) || ''; } catch (e) {} if (!s) { mark(); return false; } if (s !== VER && ZL.view && ZL.view.land.length && !ZL.Guide.active()) { setTimeout(() => { if (!document.body.classList.contains('battling') && !$('#fin')) open(); }, 1100); return true; } return false; } };
})();
