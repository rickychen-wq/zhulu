/* 主城：建築升級（示範：實際倒數縮短成幾秒） */
(function () {
  const { $, fmt, FX, SFX } = ZL, P = ZL.PLAYER, B = ZL.BUILDINGS;
  const byId = id => B.find(b => b.id === id);
  const queue = []; let cur = 'farm';
  const icon = b => `assets/bld/${b.id}.webp`;
  const cap = b => b.id === 'palace' ? 20 : Math.min(b.max || 20, byId('palace').lv);
  function cost(b) {
    const k = Math.pow(1.55, b.lv), m = b.id === 'palace' ? 1.6 : 1;
    return { 糧: 400 * k * m, 木: 500 * k * m, 鐵: 350 * k * m, 石: 280 * k * m };
  }
  const realSec = b => 60 * Math.pow(2, b.lv);
  const hm = s => s >= 3600 ? `${Math.floor(s / 3600)} 小時 ${Math.round(s % 3600 / 60)} 分` : `${Math.ceil(s / 60)} 分鐘`;
  ZL.stagePos = el => { const r = el.getBoundingClientRect(), sr = $('#stage').getBoundingClientRect(); return [(r.left + r.width / 2 - sr.left) / ZL.V.s, (r.top + r.height / 2 - sr.top) / ZL.V.s]; };

  function grid() {
    $('#bgrid').innerHTML = B.map(b => {
      const q = queue.find(x => x.id === b.id);
      return `<button class="bld${b.id === cur ? ' sel' : ''}${b.lv ? '' : ' lock'}${q ? ' up' : ''}" data-id="${b.id}">
        <img src="${icon(b)}" alt=""><span class="lv">${b.lv ? 'Lv' + b.lv : '未建造'}</span><b>${b.name}</b><span class="pg"><i></i></span></button>`;
    }).join('');
  }
  function queueUI() {
    $('#queue').innerHTML = [0, 1].map(i => {
      const q = queue[i];
      return q ? `<div class="q glass"><span>${byId(q.id).name} → Lv${byId(q.id).lv + 1}</span><b data-q="${i}"></b><i><em data-qb="${i}"></em></i></div>`
        : `<div class="q glass"><span>建造佇列 ${i + 1}</span><span>空閒</span></div>`;
    }).join('');
    tick();
  }
  function detail() {
    const b = byId(cur), c = cost(b), q = queue.find(x => x.id === b.id), maxed = b.lv >= cap(b);
    const lack = Object.entries(c).filter(([k, v]) => P.res[k][0] < v).map(([k]) => k);
    let warn = '';
    if (q) warn = '正在升級中';
    else if (maxed) warn = b.id === 'palace' ? '已達最高等級' : `要先把主城府升到 Lv${b.lv + 1}`;
    else if (queue.length >= 2) warn = '兩個建造佇列都在使用中';
    else if (lack.length) warn = `${lack.join('、')}不足`;
    $('#bdet').innerHTML = `
      <div class="hd"><img src="${icon(b)}" alt=""><div><h2>${b.name}</h2><span>${b.lv ? '目前 Lv' + b.lv : '尚未建造'}　·　上限 Lv${cap(b)}</span></div></div>
      <p>${b.desc}</p>
      <dl class="ef"><dt>目前</dt><dd>${b.eff(b.lv)}</dd><dt>升級後</dt><dd class="nx">${maxed ? '—' : b.eff(b.lv + 1)}</dd></dl>
      <div class="cost">${Object.entries(c).map(([k, v]) => `<div class="${P.res[k][0] < v ? 'no' : ''}"><i style="background:${ZL.RCOL[k]}">${k}</i>${fmt(v)}</div>`).join('')}</div>
      <div class="tm">升級時間 ${hm(realSec(b))}（示範版縮短為幾秒）</div>
      <button class="btn gold" id="bUp" ${warn ? 'disabled' : ''}>${b.lv ? '升級到 Lv' + (b.lv + 1) : '建造'}</button>
      <div class="warn">${warn}</div>`;
    const up = $('#bUp'); if (up) up.onclick = () => upgrade(b);
  }
  function upgrade(b) {
    const c = cost(b);
    Object.entries(c).forEach(([k, v]) => P.res[k][0] -= v);
    const dur = (5 + b.lv) * 1000;
    queue.push({ id: b.id, start: Date.now(), dur });
    SFX.drum(); ZL.renderRes(); grid(); queueUI(); detail();
    const el = $(`.bld[data-id="${b.id}"]`); if (el) { const [x, y] = ZL.stagePos(el); FX.spark(x, y, 30, '255,214,140', [2, 8]); }
  }
  function done(q) {
    const b = byId(q.id); b.lv++;
    if (b.id === 'store') Object.values(P.res).forEach(r => r[1] = b.lv * 6000 + 0);
    const map = { farm: '糧', lumber: '木', mine: '鐵', quarry: '石' };
    if (map[b.id]) P.res[map[b.id]][2] = b.lv * 300;
    ZL.toast(`${b.name} 升級到 Lv${b.lv}！`); SFX.chime(4);
    const el = $(`.bld[data-id="${b.id}"]`);
    if (el && $('#pg-city').classList.contains('on')) { const [x, y] = ZL.stagePos(el); FX.spark(x, y, 80, '255,224,150', [4, 14], [0.6, 1.2]); FX.rise(x, y + 40, 30, '255,214,140'); FX.shake = 6; }
    grid(); queueUI(); detail(); ZL.renderRes(); if (ZL.Army) ZL.Army.refresh();
  }
  function tick() {
    const now = Date.now();
    for (let i = queue.length - 1; i >= 0; i--) if (now - queue[i].start >= queue[i].dur) { const q = queue.splice(i, 1)[0]; done(q); return; }
    queue.forEach((q, i) => {
      const p = Math.min(1, (now - q.start) / q.dur), left = (q.dur - (now - q.start)) / 1000;
      const t = document.querySelector(`[data-q="${i}"]`), bb = document.querySelector(`[data-qb="${i}"]`);
      if (t) t.textContent = `00:${String(Math.max(0, Math.ceil(left))).padStart(2, '0')}`;
      if (bb) bb.style.width = p * 100 + '%';
      const pg = document.querySelector(`.bld[data-id="${q.id}"] .pg i`); if (pg) pg.style.width = p * 100 + '%';
    });
  }
  setInterval(tick, 200);
  $('#bgrid').onclick = e => { const b = e.target.closest('.bld'); if (!b) return; cur = b.dataset.id; SFX.tap(); grid(); detail(); };
  let sig = '';
  ZL.City = { show(on) { if (on) { grid(); queueUI(); detail(); } }, refresh: () => {
    if (!$('#pg-city').classList.contains('on')) return;
    const b = byId(cur), c = cost(b), s = Object.entries(c).map(([k, v]) => P.res[k][0] < v ? 1 : 0).join('') + queue.length + b.lv;
    if (s !== sig) { sig = s; detail(); }
  } };
})();
