/* 新手目標：地圖右上角的目標卡、全部目標清單、領獎 */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR, N = ZL.Net;
  const DGO = { d_march: 'map', d_win: 'map', d_build: 'city', d_pull: 'rec', d_refill: 'army' };
  const GO = { daily1: 'shop', land1: 'map', farm3: 'city', pull1: 'rec', sq2: 'army', refill1: 'army', palace4: 'city', land5: 'map', book1: 'shop', barracks4: 'city', drill3: 'city', win10: 'map', up1: 'gen', land10: 'map', palace6: 'city', land20: 'map', col10: 'rec', col20: 'rec', col30: 'rec' };
  let busy = false, sig = '', tab = 'new';
  const rw = r => [r.coin ? `<em><i class="coin"></i>${fmt(r.coin)}</em>` : '', r.tokens ? `<em><img src="assets/item/token.webp" alt="">×${r.tokens}</em>` : '']
    .concat(Object.entries(r.bag || {}).map(([id, n]) => `<em><img src="assets/item/${id}.webp" alt="">×${n}</em>`)).join('');
  function pick(st) { return st.find(x => !x.done && x.cur >= x.q.need) || st.find(x => !x.done) || null; }
  function card() {
    const v = ZL.view; if (!v) return;
    const st = R.questState(v), x = pick(st), done = st.filter(s => s.done).length;
    const el = $('#quest');
    if (!x) { el.innerHTML = `<div class="hd"><b>目標</b><button class="lk" id="qAll">每日任務</button></div><p class="all">新手目標全部完成！每日任務記得每天回來領。</p>`; $('#qAll').onclick = () => { SFX.tap(); tab = 'daily'; list(); }; return; }
    const ready = x.cur >= x.q.need;
    const dq = R.dqState(v, Date.now()), dr = dq.filter(s => !s.done && s.cur >= s.q.need).length;
    el.innerHTML = `<div class="hd"><b>目標</b><button class="lk${dr ? ' hot' : ''}" id="qAll">每日 ${dq.filter(s => s.done).length}/${dq.length} · 全部 ${done}/${st.length}</button></div>
      <div class="nm">${x.q.n}</div>
      <div class="pg"><i style="width:${x.cur / x.q.need * 100}%"></i></div>
      <div class="ft"><span class="rw">${rw(x.q.r)}</span>${ready ? `<button class="btn gold" id="qGet" ${busy ? 'disabled' : ''}>領取</button>` : `<span class="n">${x.cur}/${x.q.need}</span><button class="btn ghost" id="qGo">前往</button>`}</div>`;
    el.classList.toggle('ready', ready);
    const g = $('#qGet'); if (g) g.onclick = () => claim(x.q.id, g);
    const o = $('#qGo'); if (o) o.onclick = () => { SFX.tap(); ZL.go(GO[x.q.id] || 'map'); };
    $('#qAll').onclick = () => { SFX.tap(); list(); };
  }
  function list() {
    const v = ZL.view, daily = tab === 'daily', st = daily ? R.dqState(v, Date.now()) : R.questState(v);
    const dn = R.dqState(v, Date.now()).filter(x => !x.done && x.cur >= x.q.need).length, nn = R.questState(v).filter(x => !x.done && x.cur >= x.q.need).length;
    $('#qlist .box').innerHTML = `<button class="x" aria-label="關閉">×</button>
      <div class="tabs"><button data-t="new" class="${daily ? '' : 'on'}">新手目標${nn ? `<i>${nn}</i>` : ''}</button><button data-t="daily" class="${daily ? 'on' : ''}">每日任務${dn ? `<i>${dn}</i>` : ''}</button><small>${daily ? '每天 00:00 重置' : '完成目標領獎勵，一路變強'}</small></div>
      <div class="ql">${st.map(x => {
        const ready = !x.done && x.cur >= x.q.need;
        return `<div class="qi${x.done ? ' done' : ready ? ' ready' : ''}"><div><b>${x.q.n}</b><div class="pg"><i style="width:${x.cur / x.q.need * 100}%"></i></div><small>${x.cur}/${x.q.need}</small></div>
          <span class="rw">${rw(x.q.r)}</span>
          ${x.done ? '<span class="ok">已領取</span>' : ready ? `<button class="btn gold" data-q="${x.q.id}" ${busy ? 'disabled' : ''}>領取</button>` : (GO[x.q.id] || DGO[x.q.id]) ? `<button class="btn ghost" data-go="${x.q.id}">前往</button>` : '<span class="ok" style="color:#8f887b">進行中</span>'}</div>`;
      }).join('')}</div>`;
    $('#qlist').classList.add('on');
  }
  async function claim(id, btn) {
    busy = true; if (btn) btn.disabled = true;
    try {
      const r = await N.call(id.startsWith('d_') ? 'claimDaily' : 'claimQuest', { id });
      SFX.chime(5); setTimeout(() => SFX.gong(), 200); ZL.toast('目標完成，獎勵到手！');
      const [x, y] = btn ? ZL.stagePos(btn) : [1100, 140]; FX.spark(x, y, 80, '255,214,140', [4, 14]); FX.rise(x, y + 30, 40, '255,214,140');
    } catch (e) { ZL.toast(e.message || '領取失敗'); }
    busy = false; ZL.apply(); sig = ''; card(); if ($('#qlist').classList.contains('on')) list(); ZL.renderRes();
  }
  $('#qlist').addEventListener('click', e => {
    if (e.target.closest('.x') || e.target.classList.contains('bk')) { SFX.tap(); $('#qlist').classList.remove('on'); return; }
    const b = e.target.closest('[data-q]'); if (b && !b.disabled) { claim(b.dataset.q, b); return; }
    const t = e.target.closest('.tabs button'); if (t) { SFX.tap(); tab = t.dataset.t; list(); return; }
    const g = e.target.closest('[data-go]'); if (g) { SFX.tap(); $('#qlist').classList.remove('on'); ZL.go(GO[g.dataset.go] || DGO[g.dataset.go] || 'map'); }
  });
  ZL.Quest = {
    refresh() {
      const v = ZL.view; if (!v) return;
      const s = JSON.stringify([busy, R.questState(v).map(x => x.cur + (x.done ? 'd' : '')), R.dqState(v, Date.now()).map(x => x.cur + (x.done ? 'd' : ''))]);
      if (s !== sig) { sig = s; card(); }
      const n = R.questState(v).concat(R.dqState(v, Date.now())).filter(x => !x.done && x.cur >= x.q.need).length, b = $('#nav button[data-p=map] .qd');
      if (b) b.style.display = n ? '' : 'none';
    }
  };
})();
