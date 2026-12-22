/* 更新內容：大改版之後第一次進來會跳出來，每一項都能直接點過去。個人頁也打得開 */
(function () {
  const { $, SFX } = ZL, R = window.ZLR, N = ZL.Net, VER = '1.7';
  /* 只放這一版最值得看的四件事：圖、標題、一句話，點了直接過去 */
  const LIST = [
    { img: 'assets/ui/news-city.webp', t: '主城重建', d: '城牆、街道、升級會換樣子', go: () => ZL.go('city') },
    { img: 'assets/meet/zither.webp', p: '34% 50%', t: '奇遇', d: '每天三次，挑武將去處理', go: () => { ZL.go('map'); setTimeout(() => $('#mtBtn').click(), 300); } },
    { img: 'assets/splash/xiahoudun.webp', p: '50% 22%', t: '演武場', d: '全服排名，21:00 結算', go: () => { if (R.arOpen(ZL.view)) ZL.Trial.arena(); else { ZL.go('trial'); ZL.toast(`試煉打過第 ${R.AR.open} 關開放演武場`); } } },
    { img: 'assets/splash/lubu.webp', p: '50% 12%', t: '修羅場', d: '每週一座無盡塔', go: () => { const o = R.asOpen(ZL.view); ZL.go('trial'); if (o) ZL.Trial.asura(); else ZL.toast(`試煉打過第 ${R.AS.open} 關開放修羅場`); } }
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
