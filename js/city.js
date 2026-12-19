/* 主城：建築升級（費用、時間、上限都照 rules.js，正式模式由伺服器扣資源） */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR, N = ZL.Net, B = ZL.BUILDINGS;
  const byId = id => B.find(b => b.id === id);
  let cur = 'farm', busy = false;
  const icon = b => `assets/bld/${b.id}.webp`;
  const hm = s => s >= 3600 ? `${Math.floor(s / 3600)} 小時 ${Math.round(s % 3600 / 60)} 分` : s >= 60 ? `${Math.floor(s / 60)} 分 ${Math.round(s % 60)} 秒` : `${Math.max(1, Math.round(s))} 秒`;
  ZL.stagePos = el => { const r = el.getBoundingClientRect(), sr = $('#stage').getBoundingClientRect(); return [(r.left + r.width / 2 - sr.left) / ZL.V.s, (r.top + r.height / 2 - sr.top) / ZL.V.s]; };
  const Q = () => (ZL.view ? ZL.view.queue : []);

  function grid() {
    $('#bgrid').innerHTML = B.map(b => {
      const q = Q().find(x => x.id === b.id);
      return `<button class="bld${b.id === cur ? ' sel' : ''}${b.lv ? '' : ' lock'}${q ? ' up' : ''}" data-id="${b.id}">
        <img src="${icon(b)}" alt=""><span class="lv">${b.lv ? 'Lv' + b.lv : '未建造'}</span><b>${b.name}</b><span class="pg"><i></i></span></button>`;
    }).join('');
  }
  function queueUI() {
    const q = Q();
    $('#queue').innerHTML = [0, 1].map(i => q[i]
      ? `<div class="q glass"><span>${byId(q[i].id).name} → Lv${q[i].to}</span><b data-q="${i}"></b><i><em data-qb="${i}"></em></i></div>`
      : `<div class="q glass"><span>建造佇列 ${i + 1}</span><span>空閒</span></div>`).join('');
    tick();
  }
  function detail() {
    const v = ZL.view; if (!v) return;
    const b = byId(cur), c = R.bldCost(b.id, b.lv), q = Q().find(x => x.id === b.id), max = R.bldMax(v, b.id), maxed = b.lv >= max;
    const lack = Object.entries(c).filter(([k, x]) => v.res[k] < x).map(([k]) => k);
    let warn = '';
    if (q) warn = '正在升級中';
    else if (maxed) warn = b.id === 'palace' ? '已達最高等級' : `要先把主城府升到 Lv${b.lv + 1}`;
    else if (Q().length >= R.QUEUE) warn = '兩個建造佇列都在使用中';
    else if (lack.length) warn = `${lack.join('、')}不足`;
    const sec = R.bldSec(b.id, b.lv) / N.speed();
    $('#bdet').innerHTML = `
      <div class="hd"><img src="${icon(b)}" alt=""><div><h2>${b.name}</h2><span>${b.lv ? '目前 Lv' + b.lv : '尚未建造'}　·　上限 Lv${max}</span></div></div>
      <p>${b.desc}</p>
      <dl class="ef"><dt>目前</dt><dd>${b.eff(b.lv)}</dd><dt>升級後</dt><dd class="nx">${maxed ? '—' : b.eff(b.lv + 1)}</dd></dl>
      <div class="cost">${Object.entries(c).map(([k, x]) => `<div class="${v.res[k] < x ? 'no' : ''}"><i style="background:${ZL.RCOL[k]}">${k}</i>${fmt(x)}</div>`).join('')}</div>
      <div class="tm">升級時間 ${hm(sec)}${N.speed() > 1 ? `（內測 ${N.speed()} 倍速）` : ''}</div>
      <button class="btn gold" id="bUp" ${warn || busy ? 'disabled' : ''}>${busy ? '傳令中…' : b.lv ? '升級到 Lv' + (b.lv + 1) : '建造'}</button>
      <div class="warn">${warn}</div>`;
    const up = $('#bUp'); if (up) up.onclick = () => upgrade(b);
  }
  async function upgrade(b) {
    busy = true; detail();
    try {
      await N.call('build', { id: b.id });
      SFX.drum();
      const el = $(`.bld[data-id="${b.id}"]`); if (el) { const [x, y] = ZL.stagePos(el); FX.spark(x, y, 30, '255,214,140', [2, 8]); }
    } catch (e) { ZL.toast(e.message || '升級失敗'); }
    busy = false; ZL.apply(); grid(); queueUI(); detail(); ZL.renderRes();
  }
  // 完工特效：比對建築等級有沒有變高
  let lvSig = null;
  function celebrate() {
    const now = B.map(b => b.lv).join();
    if (lvSig && now !== lvSig) {
      const old = lvSig.split(',').map(Number);
      B.forEach((b, i) => {
        if (b.lv <= old[i]) return;
        ZL.toast(`${b.name} 升級到 Lv${b.lv}！`); SFX.chime(4);
        const el = $(`.bld[data-id="${b.id}"]`);
        if (el && $('#pg-city').classList.contains('on')) { const [x, y] = ZL.stagePos(el); FX.spark(x, y, 80, '255,224,150', [4, 14], [0.6, 1.2]); FX.rise(x, y + 40, 30, '255,214,140'); FX.shake = 6; }
      });
    }
    lvSig = now;
  }
  function tick() {
    const now = Date.now();
    Q().forEach((q, i) => {
      const p = Math.min(1, (now - q.start) / (q.end - q.start)), left = (q.end - now) / 1000;
      const t = document.querySelector(`[data-q="${i}"]`), bb = document.querySelector(`[data-qb="${i}"]`);
      if (t) t.textContent = ZL.fmtT ? ZL.fmtT(left) : Math.ceil(left) + 's';
      if (bb) bb.style.width = p * 100 + '%';
      const pg = document.querySelector(`.bld[data-id="${q.id}"] .pg i`); if (pg) pg.style.width = p * 100 + '%';
    });
  }
  setInterval(tick, 200);
  $('#bgrid').onclick = e => { const b = e.target.closest('.bld'); if (!b) return; cur = b.dataset.id; SFX.tap(); grid(); detail(); };
  let sig = '';
  ZL.City = {
    show(on) { if (on) { sig = ''; grid(); queueUI(); detail(); } },
    refresh() {
      const v = ZL.view; if (!v) return;
      celebrate();
      if (!$('#pg-city').classList.contains('on')) return;
      const b = byId(cur), c = R.bldCost(b.id, b.lv);
      const s = Object.entries(c).map(([k, x]) => v.res[k] < x ? 1 : 0).join('') + JSON.stringify(v.queue.map(q => q.id + q.to)) + B.map(x => x.lv).join();
      if (s !== sig) { sig = s; grid(); queueUI(); detail(); }
    }
  };
})();
