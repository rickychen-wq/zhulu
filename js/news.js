/* 更新內容：大改版之後第一次進來會跳出來，每一項都能直接點過去。個人頁也打得開 */
(function () {
  const { $, SFX } = ZL, R = window.ZLR, N = ZL.Net, VER = '2.8';
  /* 只放這一版最值得看的幾件事：圖、標題、一句話，點了直接過去 */
  const LIST = [
    { img: 'assets/ui/news-nian.webp', p: '50% 22%', t: '年獸來襲', d: '打年獸、搶紅包', go: () => ZL.Fest.open('fu') },
    { img: 'assets/ui/news-skin.webp', p: '40% 24%', t: '新春造型', d: '八位武將換新衣', go: () => ZL.Fest.open('skin') },
    { img: 'assets/ui/news-field.webp', p: '50% 40%', t: '覺醒上陣', d: '戰場換新模樣', go: () => ZL.Gen.open((Object.keys(ZL.view.gens).filter(id => ZL.AWK[id]).sort((a, b) => (ZL.view.gens[b].up || 0) - (ZL.view.gens[a].up || 0))[0]) || 'lubu', 'up') },
    { img: 'assets/ui/news-tri.webp', p: '50% 30%', t: '三國主城', d: '三種不同風景', go: () => ZL.go('city') },
    { img: 'assets/ui/news-stk.webp', p: '50% 20%', t: '武將貼圖', d: '聊天直接傳', go: () => { ZL.go('map'); setTimeout(() => ZL.Chat.toggle(true), 300); } },
    { img: 'assets/ui/news-ny.webp', p: '50% 46%', t: '跨年倒數', d: '零點放煙火秀', go: () => { ZL.go('map'); setTimeout(() => ZL.Fest.newyear(), 300); } }
  ];
  function close(el) { try { localStorage.setItem('zl-news-' + N.uid, VER); } catch (e) {} el.classList.remove('on'); setTimeout(() => el.remove(), 320); }
  function open() {
    document.querySelectorAll('#news').forEach(x => x.remove());
    const el = document.createElement('div'); el.id = 'news';
    el.innerHTML = `<div class="bg"></div><div class="hd"><h2 class="br">新版登場</h2><span>逐鹿 ${VER} 測試版</span><button class="btn gold" data-x="1">開始玩</button></div>
      <div class="ls">${LIST.map((x, i) => `<button class="nc" data-i="${i}" style="--i:${i}"><i style="background-image:url(${x.img})${x.p ? `;background-position:${x.p}` : ''}"></i><b class="br">${x.t}</b><span>${x.d}</span></button>`).join('')}</div>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el.classList.add('on')); SFX.gong();
    el.onclick = e => { const b = e.target.closest('button'); if (!b) return; SFX.tap(); if (b.dataset.x) { close(el); return; } const x = LIST[+b.dataset.i]; close(el); setTimeout(x.go, 160); };
  }
  ZL.News = { open, maybe() { let s = ''; try { s = localStorage.getItem('zl-news-' + N.uid) || ''; } catch (e) {} if (s !== VER && ZL.view && ZL.view.land.length) { setTimeout(() => { if (!document.body.classList.contains('battling') && !$('#fin')) open(); }, 1100); return true; } return false; } };
})();
