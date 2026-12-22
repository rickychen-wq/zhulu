/* 更新內容：大改版之後第一次進來會跳出來，每一項都能直接點過去。個人頁也打得開 */
(function () {
  const { $, SFX } = ZL, R = window.ZLR, N = ZL.Net, VER = '2.2';
  /* 只放這一版最值得看的幾件事：圖、標題、一句話，點了直接過去 */
  const LIST = [
    { img: 'assets/bg-market.webp', p: '46% 50%', t: '拍賣會', d: '每晚 20:30 喊價', go: () => { if (R.auOpen(ZL.view)) { ZL.go('map'); ZL.Auction.open(); } else { ZL.go('trial'); ZL.toast(`試煉打過第 ${R.AU.open} 關開放拍賣會`); } } },
    { img: 'assets/ui/news-trend.webp', t: '今日大勢', d: '每天一條加成', go: () => { ZL.go('map'); setTimeout(() => { if (!$('#wxbox').classList.contains('on')) $('#wx').click(); }, 300); } },
    { img: 'assets/splash/lubu.webp', p: '50% 12%', t: '全服討伐', d: '每晚七點打頭目', go: () => { ZL.go('map'); ZL.Boss.open(); } },
    { img: 'assets/ui/news-duel.webp', t: '單挑', d: '出戰前叫陣', go: () => { if (R.arOpen(ZL.view)) ZL.Trial.arena(); else { ZL.go('trial'); ZL.toast(`試煉打過第 ${R.AR.open} 關開放演武場`); } } },
    { img: 'assets/ui/news-pact.webp', t: '外交', d: '兩國聯手打最強', go: () => { ZL.go('map'); ZL.Rank.open('pact'); } },
    { img: 'assets/ui/news-fame.webp', t: '名號', d: '36 個稱號', go: () => ZL.Fame.open() }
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
  ZL.News = { open, maybe() { let s = ''; try { s = localStorage.getItem('zl-news-' + N.uid) || ''; } catch (e) {} if (s !== VER && ZL.view && ZL.view.land.length) { setTimeout(() => { if (!document.body.classList.contains('battling') && !$('#snote')) open(); }, 1100); return true; } return false; } };
})();
