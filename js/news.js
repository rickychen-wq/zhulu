/* 更新內容：大改版之後第一次進來會跳出來，每一項都能直接點過去。個人頁也打得開 */
(function () {
  const { $, SFX } = ZL, R = window.ZLR, N = ZL.Net, VER = '2.7';
  /* 只放這一版最值得看的幾件事：圖、標題、一句話，點了直接過去 */
  const LIST = [
    { img: 'assets/ui/news-film.webp', p: '66% 50%', t: '開場動畫', d: '記得把聲音打開', go: () => ZL.film() },
    { img: 'assets/ui/news-awake.webp', t: '全員覺醒', d: '50 位都有新立繪', go: () => ZL.Gen.open((Object.keys(ZL.view.gens).filter(id => ZL.AWK[id]).sort((a, b) => (ZL.view.gens[b].up || 0) - (ZL.view.gens[a].up || 0))[0]) || 'lubu', 'up') },
    { img: 'assets/ui/news-gear.webp', t: '神兵現世', d: '98 件重新畫過', go: () => ZL.Gear.openForge('s_guanyu') },
    { img: 'assets/ui/news-vs.webp', t: '戰報對決', d: '一眼看懂輸在哪', go: () => { if ((N.reports || []).length) ZL.Report.open(); else { ZL.go('map'); ZL.toast('打一場就有戰報了'); } } },
    { img: 'assets/ui/news-fame.webp', t: '全服大獎', d: '季末頒八個獎', go: () => { ZL.go('map'); ZL.Rank.open('best'); } },
    { img: 'assets/boss/lubu.webp', p: '30% 50%', t: '全服討伐', d: '每晚七點打頭目', go: () => { ZL.go('map'); ZL.Boss.open(); } }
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
