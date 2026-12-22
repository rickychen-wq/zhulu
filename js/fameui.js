/* 名號：四頁各九個徽章，達成就能領、領了就能掛在名字旁邊。領取的時候有一段落章的演出 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view;
  let tab = 'war', busy = false, known = null;
  /** 名字旁邊的小牌子 */
  ZL.nmk = id => { const x = R.FAME[id]; return x ? `<span class="nmk n${x.q}">${x.n}</span>` : ''; };
  const img = id => ZL.art('fame', id) ? `assets/fame/${id}.webp` : `assets/tac/${R.FAME[id].tac}.webp`;
  const st = () => R.fameState(V()), ready = l => l.filter(x => x.ready).length;
  function draw() {
    const el = $('#fame'); if (!el) return; const v = V(), l = st(), on = R.fameOf(v), own = l.filter(x => x.done).length;
    el.querySelector('.tabs').innerHTML = R.FAME_G.map(([k, n]) => { const r = ready(l.filter(x => x.x.g === k)); return `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}${r ? `<i>${r}</i>` : ''}</button>`; }).join('');
    el.querySelector('.fmy').innerHTML = `${ZL.esc(v.alias)}${on ? ZL.nmk(on) : '<small>還沒掛名號</small>'}<em>${own}/${l.length}</em>`;
    el.querySelector('.fgd').innerHTML = l.filter(x => x.x.g === tab).sort((a, b) => a.x.q - b.x.q).map(({ x, cur, done, ready: rd }) => `<${done || rd ? 'button' : 'div'} class="fcd n${x.q}${done ? ' own' : rd ? ' rdy' : ''}${on === x.id ? ' on' : ''}" data-f="${x.id}"><span class="fic"><img src="${img(x.id)}" alt=""></span><span class="ftx"><b class="${ZL.br(x.n).trim()}">${x.n}</b><small>${x.d}</small>${done ? `<em>${on === x.id ? '掛著' : '點一下掛上'}</em>` : rd ? '<em class="go">領取</em>' : `<span class="fpg"><i style="width:${cur / x.need * 100}%"></i></span><em class="pr">${fmt(cur)}/${fmt(x.need)}</em>`}</span></${done || rd ? 'button' : 'div'}>`).join('');
  }
  function open(t) {
    document.querySelectorAll('#fame').forEach(x => x.remove()); const l = st(), f = l.find(x => x.ready); if (t || f) tab = t || f.x.g;
    const el = document.createElement('div'); el.id = 'fame'; el.innerHTML = '<div class="bg"></div><div class="hd"><h2 class="br">名號</h2><div class="tabs"></div><div class="fmy"></div><button class="x" aria-label="關閉">×</button></div><div class="fgd"></div>'; $('#stage').appendChild(el); draw(); requestAnimationFrame(() => el.classList.add('on')); SFX.whoosh(.35);
    el.onclick = async e => {
      if (e.target.closest('.x')) { SFX.tap(); el.classList.remove('on'); setTimeout(() => el.remove(), 260); return; } const t2 = e.target.closest('[data-t]'); if (t2) { SFX.tap(); tab = t2.dataset.t; draw(); return; }
      const b = e.target.closest('button[data-f]'); if (!b || busy) return; const id = b.dataset.f, x = st().find(q => q.x.id === id); busy = true; SFX.tap();
      try { if (x.ready) { const r = await N.call('fame', { id }); ZL.apply(); ZL.renderRes(); draw(); got(id, r); } else { await N.call('fameSet', { id: R.fameOf(V()) === id ? '' : id }); ZL.apply(); draw(); SFX.chime(3); } } catch (er) { ZL.toast(er.message); } busy = false; dot();
    };
  }
  /** 落章：徽章從天上砸下來 */
  function got(id, r) {
    const x = R.FAME[id], el = document.createElement('div'); el.id = 'fgot'; el.className = 'n' + x.q; el.innerHTML = `<i class="pry"></i><div class="fbg"><img src="${img(id)}" alt=""></div><h2 class="${ZL.br(x.n).trim()}">${x.n}</h2><p>${x.d}</p><span class="rw">${ZL.rw(r.r)}</span><div class="row2"><button class="btn ghost" data-g="x">收下</button>${ZL.Share.btn('', 'data-g="s"')}</div>`; $('#stage').appendChild(el); SFX.whoosh(.5);
    setTimeout(() => { if (!el.isConnected) return; const [cx, cy] = ZL.mid(); SFX.boom(); setTimeout(() => SFX.gong(), 140); FX.shake = 10 + x.q * 3; FX.spark(cx, cy - 60, 50 + x.q * 22, ['', '216,160,110', '126,226,150', '196,140,255', '255,214,130', '255,130,90'][x.q], [4, 12 + x.q * 2]); }, 360);
    el.onclick = e => { const b = e.target.closest('[data-g]'); if (b && b.dataset.g === 's') { ZL.Share.open({ hero: ZL.avatarOf(V()), title: x.n, sub: x.d, note: `名號 ${st().filter(q => q.done).length}/${R.FAME_IDS.length}`, stats: [] }); return; } if (!b) return; SFX.tap(); el.classList.add('out'); setTimeout(() => el.remove(), 240); };
  }
  /** 頭像上的紅點；剛達成的時候跳一條提示 */
  function dot() {
    if (!V()) return; const l = st(), now = l.filter(x => x.ready).map(x => x.x.id); $('#me').classList.toggle('dot', now.length > 0);
    if (known) { const n = now.find(id => !known.includes(id)); if (n && !$('#fame') && !document.body.classList.contains('battling')) ZL.toast(`達成名號「${R.FAME[n].n}」，點左上角頭像領取`); } known = now;
  }
  N.on(w => { if (w === 'p' || w === 'ready') { dot(); if ($('#fame') && !busy) draw(); } });
  ZL.Fame = { open, dot, img, need: () => !!V() && ready(st()) > 0 };
})();
