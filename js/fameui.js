/* 名號：四頁各九個徽章，達成就能領、領了就能掛在名字旁邊。領取的時候有一段落章的演出 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view;
  let tab = 'war', busy = false, known = null;
  /** 名字旁邊的小牌子 */
  ZL.nmk = id => { const x = R.FAME[id]; return x ? `<span class="nmk n${x.q}${x.cz ? ' ' + id : ''}">${x.n}</span>` : ''; };
  const img = id => ZL.art('fame', id) ? `assets/fame/${id}.webp` : `assets/tac/${R.FAME[id].tac}.webp`;
  const st = () => R.fameState(V()), ready = l => l.filter(x => x.ready).length;
  function draw() {
    const el = $('#fame'); if (!el) return; const v = V(), l = st(), on = R.fameOf(v), own = l.filter(x => x.done).length;
    el.querySelector('.tabs').innerHTML = R.FAME_G.map(([k, n]) => { const r = ready(l.filter(x => x.x.g === k)); return `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}${r ? `<i>${r}</i>` : ''}</button>`; }).join('');
    el.querySelector('.fmy').innerHTML = `${ZL.esc(v.alias)}${on ? ZL.nmk(on) : '<small>還沒掛名號</small>'}<em>${own}/${l.length}</em>`;
    const rn = ready(l), al = el.querySelector('.fal'); al.style.display = rn ? '' : 'none'; al.textContent = `一鍵領取 ${rn}`; al.disabled = busy;
    el.querySelector('.fgd').innerHTML = l.filter(x => x.x.g === tab).sort((a, b) => a.x.q - b.x.q).map(({ x, cur, done, ready: rd, wait }) => `<${done || rd || x.cz ? 'button' : 'div'} class="fcd n${x.q}${done ? ' own' : rd ? ' rdy' : ''}${on === x.id ? ' on' : ''}" data-f="${x.id}"><span class="fic"><img src="${img(x.id)}" alt=""></span><span class="ftx"><b class="${ZL.br(x.n).trim()}">${x.n}</b><small>${x.d}</small>${done ? `<em>${on === x.id ? '掛著' : '點一下掛上'}</em>` : rd ? '<em class="go">領取</em>' : `<span class="fpg"><i style="width:${cur / x.need * 100}%"></i></span>${wait ? '<em class="go">去領取</em>' : `<em class="pr">${fmt(cur)}/${fmt(x.need)}</em>`}`}</span></${done || rd || x.cz ? 'button' : 'div'}>`).join('');
  }
  function open(t) {
    document.querySelectorAll('#fame').forEach(x => x.remove()); const l = st(), f = l.find(x => x.ready); if (t || f) tab = t || f.x.g;
    const el = document.createElement('div'); el.id = 'fame'; el.innerHTML = '<div class="bg"></div><div class="hd"><h2 class="br">名號</h2><div class="tabs"></div><button class="btn gold sm fal" data-all="1"></button><div class="fmy"></div><button class="x" aria-label="關閉">×</button></div><div class="fgd"></div>'; $('#stage').appendChild(el); draw(); requestAnimationFrame(() => el.classList.add('on')); SFX.whoosh(.35);
    el.onclick = async e => {
      if (e.target.closest('.x')) { SFX.tap(); el.classList.remove('on'); setTimeout(() => el.remove(), 260); return; } const t2 = e.target.closest('[data-t]'); if (t2) { SFX.tap(); tab = t2.dataset.t; draw(); return; }
      if (e.target.closest('[data-all]')) { if (busy) return; busy = true; draw(); SFX.tap(); try { const r = await N.call('fameAll'); ZL.apply(); ZL.renderRes(); busy = false; draw(); ZL.gain(r.r, { t: '名號', s: `一次領了 ${r.ids.length} 個：${r.ids.slice(0, 5).map(id => R.FAME[id].n).join('、')}${r.ids.length > 5 ? '…' : ''}` }); } catch (er) { busy = false; ZL.toast(er.message); draw(); } dot(); return; }
      const b = e.target.closest('button[data-f]'); if (!b || busy) return; const id = b.dataset.f, x = st().find(q => q.x.id === id); if (x.x.cz && !x.done) { SFX.tap(); el.remove(); ZL.Cash.open('gift'); return; } busy = true; SFX.tap();
      try { if (x.ready) { const r = await N.call('fame', { id }); ZL.apply(); ZL.renderRes(); draw(); got(id, r); } else { await N.call('fameSet', { id: R.fameOf(V()) === id ? '' : id }); ZL.apply(); draw(); SFX.chime(3); } } catch (er) { ZL.toast(er.message); } busy = false; dot();
    };
  }
  /** 落章：一枚徽章（或一件戰利品）從天上砸下來。o＝{ img, n 名稱, d 說明, q 1～5 的顏色, rw 獎勵, share 炫耀卡內容 }，收下之後才結束 */
  const COL = { 1: '216,160,110', 2: '126,226,150', 3: '196,140,255', 4: '255,214,130', 5: '255,130,90', 6: '214,226,245' };
  ZL.stamp = o => new Promise(done => {
    const el = document.createElement('div'); el.id = 'fgot'; el.className = 'n' + o.q; el.innerHTML = `<i class="pry"></i><div class="fbg"><img src="${o.img}" alt=""></div><h2 class="${ZL.br(o.n).trim()}">${o.n}</h2><p>${o.d}</p>${o.rw ? `<span class="rw">${o.rw}</span>` : ''}<div class="row2"><button class="btn ghost" data-g="x">收下</button>${o.share ? ZL.Share.btn('', 'data-g="s"') : ''}</div>`; $('#stage').appendChild(el); SFX.whoosh(.5); const w = o.q > 5 ? 3 : o.q;
    setTimeout(() => { if (!el.isConnected) return; const [cx, cy] = ZL.mid(); SFX.boom(); setTimeout(() => SFX.gong(), 140); FX.shake = 10 + w * 3; ZL.pop(cx, cy - 60, 50 + w * 22, COL[o.q], { k: .75 + w * .11 }); }, 360);
    el.onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; if (b.dataset.g === 's') { ZL.Share.open(o.share); return; } SFX.tap(); el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 240); };
  });
  const got = (id, r) => { const x = R.FAME[id]; return ZL.stamp({ img: img(id), n: x.n, d: x.d, q: x.q, rw: ZL.rw(r.r), share: { hero: ZL.avatarOf(V()), title: x.n, sub: x.d, note: `名號 ${st().filter(q => q.done).length}/${R.FAME_IDS.length}` } }); };
  /** 頭像上的紅點；剛達成的時候跳一條提示 */
  function dot() {
    if (!V()) return; const l = st(), now = l.filter(x => x.ready).map(x => x.x.id); $('#me').classList.toggle('dot', now.length > 0);
    if (known) { const n = now.find(id => !known.includes(id)); if (n && !$('#fame') && !ZL.Guide.active() && !document.body.classList.contains('battling')) ZL.toast(`達成名號「${R.FAME[n].n}」，點左上角頭像領取`); } known = now;
  }
  N.on(w => { if (w === 'p' || w === 'ready') { dot(); if ($('#fame') && !busy) draw(); } });
  ZL.Fame = { open, dot, img, need: () => !!V() && ready(st()) > 0 };
})();
