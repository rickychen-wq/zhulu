/* 新手導覽：第一次進遊戲時，一步一步帶玩家認識畫面 */
(function () {
  const { $, SFX } = ZL, N = ZL.Net;
  const STEPS = [
    { page: 'map', at: () => home(), t: '這是你的主城', d: '你的國家顏色就是你的領土。主城旁邊有<b>閃爍虛線</b>的格子，就是現在可以進攻的地方。' },
    { page: 'map', at: () => near(), t: '點一格出征', d: '點那些格子會看到守軍戰力和勝算。打贏就佔領，佔越多地產量越高、排名越前面。' },
    { page: 'map', sel: '#res', t: '糧草最重要', d: '每 1 兵每小時吃糧，出征也扣糧。糧草歸零全軍戰力 <b>-30%</b>，記得升級農田、佔農地。' },
    { page: 'map', sel: '#quest', t: '跟著目標走', d: '右上角的目標會一路帶你變強，完成就能領招募令跟道具。' },
    { page: 'map', sel: '#nav', t: '開始逐鹿吧', d: '主城升建築、部隊編武將、招募抽名將、行囊領每日補給。打完仗記得看戰報、播放戰鬥！' }
  ];
  let i = 0;
  const key = () => 'zl-guide-' + N.uid;
  function home() { const v = ZL.view; return v ? ZL.Map.screenOf(...v.home) : [640, 360]; }
  function near() { const f = ZL.Map.frontier()[0]; return f ? ZL.Map.screenOf(...f.split(',').map(Number)) : home(); }
  function show() {
    const s = STEPS[i], g = $('#guide');
    if (ZL.go) ZL.go(s.page);
    let x, y, w, h;
    if (s.sel) { const el = $(s.sel), r = el.getBoundingClientRect(), sr = $('#stage').getBoundingClientRect(), k = ZL.V.s; x = (r.left - sr.left) / k - 8; y = (r.top - sr.top) / k - 8; w = r.width / k + 16; h = r.height / k + 16; }
    else { const [cx, cy] = s.at(); x = cx - 60; y = cy - 60; w = 120; h = 120; }
    const hole = g.querySelector('.hole'); Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: s.sel ? '18px' : '50%' });
    const tip = g.querySelector('.tip');
    tip.innerHTML = `<small>${i + 1} / ${STEPS.length}</small><b>${s.t}</b><p>${s.d}</p><div class="row"><button class="skip">跳過導覽</button><button class="btn gold nx">${i === STEPS.length - 1 ? '開始' : '下一步'}</button></div>`;
    const below = y + h + 200 < 720, left = Math.max(20, Math.min(1280 - 380, x + w / 2 - 180));
    Object.assign(tip.style, { left: left + 'px', top: (below ? y + h + 16 : Math.max(20, y - 196)) + 'px' });
    g.classList.add('on');
    tip.querySelector('.nx').onclick = () => { SFX.tap(); i++; if (i >= STEPS.length) done(); else show(); };
    tip.querySelector('.skip').onclick = () => { SFX.tap(); done(); };
  }
  function done() { $('#guide').classList.remove('on'); try { localStorage.setItem(key(), '1'); } catch (e) {} ZL.SFX.chime(4); }
  ZL.Guide = {
    maybe() { let seen = false; try { seen = !!localStorage.getItem(key()); } catch (e) {} if (!seen && ZL.view && !ZL.view.land.length) setTimeout(() => { i = 0; show(); }, 900); },
    start() { i = 0; show(); }
  };
})();
