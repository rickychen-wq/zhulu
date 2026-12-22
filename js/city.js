/* 主城：建築升級。按下去馬上生效（先在手機算好，伺服器再確認） */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR, N = ZL.Net, B = ZL.BUILDINGS, byId = id => B.find(b => b.id === id), V = () => ZL.view;
  let cur = 'palace';
  const hm = s => s >= 3600 ? `${Math.floor(s / 3600)} 小時 ${Math.round(s % 3600 / 60)} 分` : s >= 60 ? `${Math.floor(s / 60)} 分 ${Math.round(s % 60)} 秒` : `${Math.max(1, Math.round(s))} 秒`;
  const lack = (v, c) => Object.keys(c).filter(k => v.res[k] < c[k]);
  function grid() {
    const v = V(), full = v.queue.length >= R.QUEUE;
    ZL.setHTML($('#bgrid'), B.map(b => { const lv = v.bld[b.id], q = v.queue.find(x => x.id === b.id), can = !q && !full && lv < R.bldMax(v, b.id) && !lack(v, R.bldCost(b.id, lv)).length; return `<button class="bld${b.id === cur ? ' sel' : ''}${lv ? '' : ' lock'}${q ? ' up' : ''}${can ? ' can' : ''}" data-id="${b.id}"><img src="assets/bld/${b.id}.webp" alt=""><span class="lv">${lv ? 'Lv' + lv : '未建'}${can ? ' ↑' : ''}</span><b>${b.name}</b><span class="pgx"><i data-pg="${b.id}"></i></span></button>`; }).join(''));
  }
  function queue() {
    const v = V(); ZL.setHTML($('#queue'), [0, 1].map(i => { const q = v.queue[i]; return q ? `<div class="q"><span>${byId(q.id).name} → Lv${q.to}</span><b data-q="${i}"></b><i data-qb="${i}"></i></div>` : `<div class="q"><span class="dim">建造佇列 ${i + 1}</span><span class="dim">空閒</span></div>`; }).join('')); tick();
  }
  function detail() {
    const v = V(), b = byId(cur), lv = v.bld[b.id], c = R.bldCost(b.id, lv), q = v.queue.find(x => x.id === b.id), max = R.bldMax(v, b.id), no = lack(v, c);
    const warn = q ? '升級中' : lv >= max ? (b.id === 'palace' || max === (R.BLD[b.id].max || 0) ? '已達最高等級' : `先把主城府升到 Lv${lv + 1}`) : v.queue.length >= R.QUEUE ? '兩個佇列都在使用' : no.length ? `${no.join('、')}不足` : '';
    ZL.setHTML($('#bdet'), `<div class="hd"><img src="assets/bld/${b.id}.webp" alt=""><div><h2>${b.name}</h2><span>${lv ? '目前 Lv' + lv : '尚未建造'} · 上限 Lv${max}</span></div></div><p>${b.desc}</p>
      <dl class="ef"><dt>現在</dt><dd>${b.eff(lv)}</dd>${lv < (R.BLD[b.id].max || 20) ? `<dt>升級後</dt><dd class="nx">${b.eff(lv + 1)}</dd>` : ''}</dl>
      <div class="cost">${Object.entries(c).map(([k, x]) => `<div class="${v.res[k] < x ? 'no' : ''}">${ZL.ri(k)}${fmt(x)}</div>`).join('')}</div><div class="tm"><span>需要 ${hm(R.bldSec(b.id, lv) / N.speed())}</span>${q && (v.bag || {}).spd15 ? `<button class="btn ghost sm" data-a="spd"><img class="rimg" src="assets/item/spd15.webp" alt="">加速 15 分 ×${v.bag.spd15}</button>` : ''}</div>
      <button class="btn gold" data-a="up" ${warn ? 'disabled' : ''}>${warn || (lv ? '升級到 Lv' + (lv + 1) : '建造')}</button>`);
  }
  $('#bdet').onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    if (b.dataset.a === 'spd') { const i = V().queue.findIndex(q => q.id === cur); if (i > 0) { ZL.toast('加速令只對佇列第一項有效'); return; } N.call('useItem', { id: 'spd15', n: 1 }).then(() => { SFX.whoosh(0.4); ZL.apply(); all(); }).catch(er => ZL.toast(er.message)); return; }
    N.call('build', { id: cur }).then(() => { SFX.drum(); const el = $(`.bld[data-id="${cur}"]`); if (el) FX.spark(...ZL.stagePos(el), 30, '255,214,140', [2, 8]); ZL.apply(); all(); ZL.renderRes(); }).catch(er => ZL.toast(er.message || '升級失敗'));
  };
  let lvs = null;
  /** 完工特效：在任何頁面都會提示 */
  function celebrate() {
    const v = V(), now = Object.assign({}, v.bld);
    if (lvs) for (const id in now) if (now[id] > lvs[id]) { ZL.toast(`${byId(id).name} 升級到 Lv${now[id]}！`); SFX.chime(4); const el = $(`.bld[data-id="${id}"]`); if (el && ZL.page === 'city') { const [x, y] = ZL.stagePos(el); FX.spark(x, y, 80, '255,224,150', [4, 14], [0.6, 1.2]); FX.rise(x, y + 30, 30, '255,214,140', 50); FX.shake = 5; } }
    lvs = now;
  }
  function tick() {
    const now = ZL.now();
    V().queue.forEach((q, i) => { const p = Math.min(1, (now - q.start) / (q.end - q.start)) * 100 + '%', t = $(`[data-q="${i}"]`), b = $(`[data-qb="${i}"]`), g = $(`[data-pg="${q.id}"]`); if (t) t.textContent = ZL.fmtT((q.end - now) / 1000); if (b) b.style.width = p; if (g) g.style.width = p; });
  }
  $('#bgrid').onclick = e => { const b = e.target.closest('.bld'); if (!b) return; cur = b.dataset.id; SFX.tap(); grid(); detail(); };
  const all = () => { if (V()) { grid(); queue(); detail(); } };
  ZL.City = { show(on) { if (on) all(); }, refresh: all, watch: celebrate, open(id) { cur = id; ZL.go('city'); } };
  N.on(w => { if (w === 'p' || w === 'ready') setTimeout(() => V() && celebrate(), 0); });
  setInterval(() => { if (V() && !document.hidden) celebrate(); }, 1000);
})();
