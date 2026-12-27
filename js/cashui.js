/* 儲值商城：右上角「儲值」進來。四個分頁：招募令、銅幣、物資、兌換碼。
 * 用的是遊戲裡的「新台幣」（管理員送的），跟真的付款完全無關；餘額、扣款、兌換都由伺服器決定，這裡只負責畫面。 */
(function () {
  const { $, fmt, esc, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view;
  const TABS = [['token', '招募令'], ['coin', '銅幣'], ['mat', '物資'], ['code', '兌換碼']], QC = { 3: '98,170,240', 4: '178,132,255', 5: '255,190,84', 6: '255,118,84' };
  let el = null, tab = 'token', busy = false, box = null;
  const isOn = () => !!(el && el.isConnected), im = id => `assets/item/${id}.webp`, bal = () => (V() || {}).twd || 0, nt = n => `<i>NT$</i>${fmt(n)}`;
  const wait = ms => new Promise(r => setTimeout(r, ms)), no = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(-14);
  /** 一包的名字、數量、裡面有什麼 */
  const nameOf = it => it.n || (it.g === 'token' ? '招募令' : '銅幣'), numOf = it => it.g === 'token' ? '×' + it.r.tokens : it.g === 'coin' ? fmt(it.r.coin) : '';
  const inside = r => [r.twd && `新台幣 ${fmt(r.twd)}`, r.tokens && `招募令 ×${r.tokens}`, r.coin && `銅幣 ${fmt(r.coin)}`, r.xt && `玄鐵 ×${r.xt}`, r.bp && `圖紙 ×${r.bp}`, r.tp && `戰法點 ×${r.tp}`].concat(Object.entries(r.bag || {}).map(([k, n]) => `${(R.ITEMS[k] || { n: k }).n} ×${n}`)).filter(Boolean);

  /* ---------- 主畫面 ---------- */
  function shell() {
    document.querySelectorAll('#cash').forEach(x => x.remove()); el = document.createElement('div'); el.id = 'cash';
    el.innerHTML = `<div class="bg"></div><div class="hd"><h2>儲值商城</h2><div class="czt">${TABS.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('')}</div><div class="czb"><img src="${im('twd')}" alt=""><span><small>新台幣</small><b></b></span></div><button class="x" aria-label="關閉">×</button></div><div class="bd"></div><p class="ftn">新台幣是遊戲裡的錢，由管理員發放。這裡不會扣到真的錢</p>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el && el.classList.add('on')); el.addEventListener('click', click);
    el.addEventListener('input', e => { if (e.target.id === 'czIn') { const b = el.querySelector('[data-a=redeem]'); if (b) b.disabled = busy || R.codeKey(e.target.value).length < 3; } });
    el.addEventListener('keydown', e => { if (e.target.id === 'czIn' && e.key === 'Enter') { e.preventDefault(); redeem(); } });
  }
  const pack = (it, i) => `<button class="czp${it.g === 'mat' ? ' mt' : ''}" data-id="${it.id}" style="--q:${QC[it.q]};--d:${i * 45}ms">${it.ex ? `<u>多送 ${fmt(it.ex)}${it.g === 'token' ? ' 張' : ''}</u>` : it.tag ? `<u class="tg">${it.tag}</u>` : ''}<span class="art"><i></i><img src="${im(it.im)}" alt=""></span><b>${nameOf(it)}</b>${it.g === 'mat' ? `<small>${inside(it.r).join('<br>')}</small>` : `<strong>${numOf(it)}</strong>`}<em>${nt(it.v)}</em></button>`;
  const when = t => { const d = new Date(t + 8 * 3600e3); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
  function code() {
    const l = ((V().cz || {}).l || []);
    return `<div class="czc glass"><h4>輸入兌換碼</h4><p>管理員給你的代碼打在這裡，馬上就能拿到東西。每個人一組只能用一次</p><div class="czi"><input id="czIn" maxlength="24" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="例如 ABCD2345"><button class="btn gold" data-a="redeem" disabled>兌換</button></div><small>大小寫都可以</small><div class="art"><i></i><img src="${im('hongbao')}" alt=""></div></div>
      <div class="czl glass"><h4>最近的紀錄</h4><div>${l.map(e => { const it = e.i && R.cashOf(e.i); return it ? `<p><img src="${im(it.im)}" alt=""><span><b>${nameOf(it)} ${numOf(it)}</b><small>${when(e.t)}</small></span><em>−${fmt(e.v)}</em></p>` : e.c ? `<p><img src="${im('hongbao')}" alt=""><span><b>${inside(e.r || {}).join('、')}</b><small>${when(e.t)}　兌換碼 ${esc(e.c)}</small></span></p>` : ''; }).join('') || '<p class="none">還沒有紀錄</p>'}</div></div>`;
  }
  function draw(keep) {
    if (!isOn() || !V()) return; el.querySelectorAll('.czt button').forEach(b => b.classList.toggle('on', b.dataset.t === tab)); money();
    const bd = el.querySelector('.bd'); bd.className = 'bd' + (tab === 'code' ? ' cd' : '') + (keep ? ' keep' : ''); bd.innerHTML = tab === 'code' ? code() : R.CASH.filter(x => x.g === tab).map(pack).join('');
  }
  function money() { if (!isOn()) return; const b = el.querySelector('.czb b'), s = nt(bal()); if (b._h === s) return; const had = b._h; b._h = s; b.innerHTML = s; if (had) b.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.2,1.4,.4,1)' }); }

  /* ---------- 付款視窗：確認 → 付款中 → 付款成功 ---------- */
  function sheet(html, cls) { if (box) box.remove(); box = document.createElement('div'); box.id = 'cpay'; box.className = cls || ''; box.innerHTML = `<div class="bk"></div><div class="bx glass">${html}</div>`; $('#stage').appendChild(box); return box; }
  function shut() { if (!box) return; const b = box; box = null; b.style.pointerEvents = 'none'; b.classList.add('out'); setTimeout(() => b.remove(), 220); }
  const side = it => `<div class="art" style="--q:${QC[it.q]}"><i></i><img src="${im(it.im)}" alt=""></div>`;
  function ask(it) {
    const have = bal(), left = have - it.v; SFX.tap();
    if (left < 0) {
      const s = sheet(`${side(it)}<div class="tx"><h3>新台幣不夠</h3><dl><dt>${nameOf(it)} ${numOf(it)}</dt><dd>${nt(it.v)}</dd><dt>你的餘額</dt><dd>${nt(have)}</dd><dt>還差</dt><dd class="bad">${nt(-left)}</dd></dl><p>新台幣由管理員發放，或用兌換碼拿</p><div class="rw2"><button class="btn ghost" data-a="code">輸入兌換碼</button><button class="btn gold" data-a="no">知道了</button></div></div>`, 'lack');
      s.onclick = e => { const b = e.target.closest('[data-a],.bk'); if (!b) return; SFX.tap(); shut(); if (b.dataset.a === 'code') { tab = 'code'; draw(); } }; return;
    }
    const s = sheet(`${side(it)}<div class="tx"><h3>確認付款</h3><dl><dt>${nameOf(it)} ${numOf(it)}</dt><dd>${it.ex ? `含多送 ${fmt(it.ex)}` : it.g === 'mat' ? inside(it.r).join('、') : ''}</dd><dt>付款金額</dt><dd class="big">${nt(it.v)}</dd><dt>付完剩下</dt><dd>${nt(left)}</dd></dl><div class="rw2"><button class="btn ghost" data-a="no">取消</button><button class="btn gold" data-a="pay">付款 ${nt(it.v)}</button></div></div>`), k = no();
    s.onclick = e => { const b = e.target.closest('[data-a],.bk'); if (!b || busy) return; if (b.dataset.a === 'pay') pay(it, k); else { SFX.tap(); shut(); } };
  }
  /** 同一個視窗按幾次都是同一筆單號 k，連線斷掉再按一次也不會扣兩次 */
  async function pay(it, k) {
    if (busy) return; busy = true; const b = box; b.classList.add('go'); b.querySelector('.rw2').innerHTML = '<span class="czw"><i></i>付款中…</span>'; SFX.whoosh(.35);
    try {
      const [r] = await Promise.all([N.call('cashBuy', { id: it.id, k }), wait(850)]); ZL.apply(); ZL.renderRes(); seen(); busy = false; money();
      if (box !== b) { ZL.gain([r.r], { t: '付款成功' }); return; }
      b.classList.remove('go'); b.classList.add('ok'); b.querySelector('.tx').innerHTML = `<h3>付款成功</h3><dl><dt>訂單編號</dt><dd>ZL${k.toUpperCase().slice(-10)}</dd><dt>付款金額</dt><dd>${nt(it.v)}</dd><dt>剩下</dt><dd>${nt(r.left)}</dd></dl><p>用的是遊戲幣，沒有扣到真的錢</p><div class="rw2"><button class="btn gold" data-a="get">收下</button></div>`;
      const h = document.createElement('div'); h.className = 'czs'; h.textContent = '已付款'; b.querySelector('.bx').appendChild(h); SFX.chime(4); setTimeout(() => { if (!h.isConnected) return; SFX.drum(); FX.shake = 7; FX.spark(...ZL.stagePos(h), 36, '255,214,130', [3, 12]); }, 210);
      let took = false; const take = () => { if (took) return; took = true; if (box === b) shut(); ZL.gain([r.r], { t: '獲得' }); draw(true); }; b.onclick = e => { if (e.target.closest('[data-a=get],.bk')) { SFX.tap(); take(); } };
    } catch (e) {
      busy = false; if (box !== b) { ZL.toast(e.message || '付款沒有成功'); return; } SFX.bad(); b.classList.remove('go'); b.querySelector('.rw2').innerHTML = '<button class="btn ghost" data-a="no">取消</button><button class="btn gold" data-a="pay">再試一次</button>'; ZL.toast(e.message || '付款沒有成功，再試一次');
    }
  }
  async function redeem() {
    const i = $('#czIn'), c = i ? i.value : ''; if (busy || R.codeKey(c).length < 3) return; busy = true; i.blur(); const b = el.querySelector('[data-a=redeem]'); b.disabled = true; b.textContent = '兌換中…';
    try { const r = await N.call('redeem', { c }); ZL.apply(); ZL.renderRes(); seen(); busy = false; draw(true); SFX.gong(); ZL.gain([r.r], { t: '兌換成功' }); }
    catch (e) { busy = false; SFX.bad(); ZL.toast(e.message || '兌換沒有成功，再試一次'); b.disabled = false; b.textContent = '兌換'; i.animate([{ translate: '-7px' }, { translate: '7px' }, { translate: '-4px' }, { translate: '0' }], { duration: 260 }); }
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.classList.contains('x')) { SFX.tap(); close(); return; }
    if (b.dataset.t) { if (b.dataset.t === tab) return; SFX.tap(); tab = b.dataset.t; draw(); return; } if (b.dataset.id) { const it = R.cashOf(b.dataset.id); if (it && !busy) ask(it); return; } if (b.dataset.a === 'redeem') redeem();
  }
  function open(t) { if (!V()) return; tab = TABS.some(x => x[0] === t) ? t : 'token'; shell(); draw(); seen(); SFX.gong(); }
  function close() { if (!el || busy) return; shut(); const e = el; el = null; e.style.pointerEvents = 'none'; e.classList.remove('on'); setTimeout(() => e.remove(), 240); }

  /* ---------- 右上角的入口：餘額變多了會亮紅點，打開看過就消掉 ---------- */
  const btn = document.createElement('button'); btn.id = 'cashBtn'; btn.setAttribute('aria-label', '儲值商城'); btn.innerHTML = `<img src="${im('twd')}" alt=""><b>儲值</b>`; $('#top').insertBefore(btn, $('#chatBtn')); btn.onclick = () => { SFX.tap(); open(); }; if (!/[?&]cash/.test(location.search)) btn.style.display = 'none';      // 上線前先藏著
  const key = () => 'zl-twd-' + N.uid, seen = () => { try { localStorage.setItem(key(), bal()); } catch (e) {} dot(); };
  function dot() { let s = 0; try { s = +localStorage.getItem(key()) || 0; } catch (e) {} btn.classList.toggle('dot', bal() > s); }
  N.on(w => { if (w !== 'p' && w !== 'ready') return; setTimeout(() => { if (!V()) return; dot(); if (isOn() && !busy) money(); }, 0); });
  ZL.Cash = { open, close, busy: isOn };
})();
