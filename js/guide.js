/* 新手導覽：第一次進遊戲時，一步一步帶玩家認識畫面 */
(function () {
  const { $, SFX } = ZL, N = ZL.Net;
  const STEPS = [
    { page: 'map', at: () => home(), t: '這是你的主城', d: '你的國家顏色就是你的領土。主城旁邊有<b>虛線框</b>的格子，就是現在可以進攻的地方。' },
    { page: 'map', at: () => near(), t: '點一格出征', d: '點格子會看到守軍是誰、擺什麼陣、用什麼戰法。等級的顏色代表難度：<b>綠色穩贏、黃色要拚、紅色先別</b>。' },
    { page: 'map', sel: '#res', t: '糧草最重要', d: '士兵每小時都要吃糧，出征也扣糧。糧草歸零全軍傷害 <b>-30%</b>，記得升級農田、佔農地。' },
    { page: 'map', sel: '#quest', t: '跟著目標走', d: '右上角的目標會一路帶你變強，完成就能領招募令、戰法點和道具。' },
    { page: 'map', sel: '#nav', t: '開始逐鹿吧', d: '先去<b>試煉</b>打前十關，一關教一件事：兵種、陣形、戰法、天氣。學會了再出征，同樣的兵可以打贏強很多的對手。' }
  ];
  let i = 0;
  const key = () => 'zl-guide-' + N.uid;
  /** 先把地圖移到那一格再算位置，不然地圖滑到別的地方時，圈圈和說明會跑到畫面外按不到 */
  const see = k => { ZL.Map.lookAt(...k, 1.15); return ZL.Map.screenOf(...k); };
  function home() { const v = ZL.view; return v ? see(v.home) : ZL.mid(); }
  function near() { const h = ZL.view ? ZL.view.home : [0, 0], f = ZL.Map.frontier().map(k => k.split(',').map(Number)).sort((a, b) => Math.hypot(a[0] - h[0], a[1] - h[1]) - Math.hypot(b[0] - h[0], b[1] - h[1]))[0]; return f ? see(f) : home(); }
  function show() {
    const s = STEPS[i], g = $('#guide');
    if (ZL.go) ZL.go(s.page);
    let x, y, w, h;
    if (s.sel) { const r = $(s.sel).getBoundingClientRect(), k = ZL.V.s; x = r.left / k - 5; y = r.top / k - 5; w = r.width / k + 10; h = r.height / k + 10; }
    else { const [cx, cy] = s.at(); x = cx - 42; y = cy - 42; w = 84; h = 84; }
    x = Math.max(4, Math.min(ZL.V.VW - w - 4, x)); y = Math.max(4, Math.min(ZL.V.VH - h - 4, y)); const hole = g.querySelector('.hole'); Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: s.sel ? '18px' : '50%' });
    const tip = g.querySelector('.tip');
    tip.innerHTML = `<small>${i + 1} / ${STEPS.length}</small><b>${s.t}</b><p>${s.d}</p><div class="row"><button class="skip">跳過導覽</button><button class="btn gold nx">${i === STEPS.length - 1 ? '開始' : '下一步'}</button></div>`;
    g.classList.add('on'); const V = ZL.V, tw = tip.offsetWidth, th = tip.offsetHeight, cl = (v, a, b) => Math.max(a, Math.min(b, v)), my = cl(y + h / 2 - th / 2, 12, V.VH - th - 12);      // 說明框用實際大小排：先放下面，再來上面，都放不下就放旁邊
    let left = cl(x + w / 2 - tw / 2, V.sl + 14, V.VW - V.sr - tw - 14), top = y + h + 12;
    if (h > V.VH * .6) { left = x + w + 14; top = my; } else if (top + th > V.VH - 8) { top = y - th - 12; if (top < 8) { top = my; left = x + w + 14 + tw < V.VW - V.sr ? x + w + 14 : x - tw - 14; } }
    Object.assign(tip.style, { left: left + 'px', top: top + 'px' });
    tip.querySelector('.nx').onclick = () => { SFX.tap(); i++; if (i >= STEPS.length) done(); else show(); };
    tip.querySelector('.skip').onclick = () => { SFX.tap(); done(); };
  }
  function done() { $('#guide').classList.remove('on'); try { localStorage.setItem(key(), '1'); } catch (e) {} ZL.SFX.chime(4); setTimeout(() => ZL.Story.first(), 700); }
  ZL.Guide = {
    maybe() { let seen = false; try { seen = !!localStorage.getItem(key()); } catch (e) {} if (!seen && ZL.view && !ZL.view.land.length) setTimeout(() => { i = 0; show(); }, 900); },
    start() { i = 0; show(); }
  };
})();
