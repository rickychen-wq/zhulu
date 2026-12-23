/* 頻道：國家（同國聊天、約打仗）、天下（三國都看得到）、大事（系統紀錄）。文字和武將貼圖都能傳 */
(function () {
  const { $, SFX, FX } = ZL, N = ZL.Net, R = window.ZLR, esc = ZL.esc;
  let open = false, busy = false, tab = 'nat', pan = false, bot = true;
  const key = () => 'zl-chat-' + N.uid;
  const seen = () => { try { return +localStorage.getItem(key()) || 0; } catch (e) { return 0; } };
  const hm = t => { const d = new Date(t + 8 * 3600e3); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };

  /* ---------- 貼圖 ---------- */
  const stk = id => `assets/stk/${id}.webp`;
  /** 貼圖選單：有的排前面，還沒解鎖的壓暗，寫要招募誰 */
  const grid = () => { const v = ZL.view, l = R.STK_IDS.map(id => [id, R.stkOk(v, id)]).sort((a, b) => b[1] - a[1]); return l.map(([id, ok]) => `<button type="button" class="stk1${ok ? '' : ' no'}" data-s="${id}"><img src="${stk(id)}" alt="" loading="lazy" decoding="async"><span>${ok ? R.STK[id].n : '招募' + R.GEN[id].n}</span></button>`).join(''); };
  /** 別的地方也要選貼圖時用（戰報） */
  function pick(title, cb) {
    const el = document.createElement('div'); el.id = 'stkpk'; el.innerHTML = `<div class="bk"></div><div class="glass"><button class="x" aria-label="關閉">×</button><h3>${title}</h3><div class="stkp on">${grid()}</div></div>`; $('#stage').appendChild(el);
    el.onclick = e => { const b = e.target.closest('[data-s]'); if (e.target.closest('.x') || e.target.classList.contains('bk')) { SFX.tap(); el.remove(); return; } if (!b) return; SFX.tap(); if (b.classList.contains('no')) { ZL.toast(`招募到${R.GEN[b.dataset.s].n}就能用這張`); return; } el.remove(); cb(b.dataset.s); };
  }

  /* ---------- 畫面 ---------- */
  function badge() {
    const n = (N.chat.m || []).filter(m => m.t > seen() && m.u !== N.uid).length, b = $('#chatBtn em');
    b.textContent = n && !open ? (n > 9 ? '9+' : n) : '';
  }
  const face = (m, s) => m.u === 'sys' && m.hb ? `<span class="avf" style="--s:${s}px"><img src="assets/boss/nian-s.webp" alt=""></span>` : R.isAI(m.u) ? `<span class="avf" style="--s:${s}px">${ZL.lordI(m.u)}</span>` : m.sys ? '' : ZL.avf(m.g, m.v, s);
  /** 紅包訊息 */
  const hbm = m => { const [t, c] = ZL.Fest.stat(m); return `<button class="hbm ${c}" data-hb="${m.hb.id}"><img src="assets/item/hongbao.webp" alt=""><span><b>${esc(m.x || '恭喜發財')}</b><small>${c === 'go' ? '點開搶紅包，' + t : t}</small></span></button>`; };
  /** 一則訊息；同一個人三分鐘內接著講就併在一起，不重複放頭像 */
  function row(m, i, l) {
    const me = m.u === N.uid, q = l[i - 1], same = q && !m.sys && !m.hb && q.u === m.u && m.t - q.t < 180e3, w = tab === 'talk' && m.f && ZL.FACTIONS[m.f];
    if (m.sys) return `<div class="msg sys"><p>${m.a ? `<b>${esc(m.a)}</b>` : ''}${esc(m.x)}</p></div>`;
    return `<div class="msg${me ? ' me' : ''}${same ? ' same' : ''}">${same ? '<i class="sp"></i>' : face(m, 32)}<div class="mc2">${same ? '' : `<div class="who">${w ? `<img class="emb" src="assets/ui/emb-${m.f}.webp" alt="">` : ''}<b${w ? ` style="color:${w.color}"` : ''}>${esc(m.a)}${ZL.tit(m.r)}${m.n ? ZL.nmk(m.n) : ''}</b><small>${hm(m.t)}</small></div>`}${m.hb ? hbm(m) : m.s && R.STK[m.s] ? `<img class="stk" src="${stk(m.s)}" alt="${R.STK[m.s].n}">` : `<p>${esc(m.x)}</p>`}</div></div>`;
  }
  let lastT = 0;
  function render(keep) {
    const v = ZL.view, f = v ? ZL.FACTIONS[v.fac] : null, L = $('#chat .list'), hd = $('#chat .hd b');
    hd.innerHTML = tab === 'nat' && f ? `<img class="emb" src="assets/ui/emb-${v.fac}.webp" alt="">${f.full}` : tab === 'talk' ? '天下頻道' : '天下大事'; hd.style.color = tab === 'nat' && f ? f.color : '';
    $('#chat').className = $('#chat').className.replace(/\b(world|talk|pan)\b/g, '').trim() + (tab === 'nat' ? '' : ' ' + tab) + (pan && tab !== 'world' ? ' pan' : ''); document.querySelectorAll('#chat .ctab button').forEach(b => b.classList.toggle('on', b.dataset.c === tab));
    $('#chatIn').placeholder = tab === 'talk' ? '對三國喊話…' : '說點什麼…'; $('#stkBtn').classList.toggle('on', pan);
    if (tab === 'world') { L.innerHTML = ZL.Siege.logHTML(); L.scrollTop = 0; return; }
    const ms = ((tab === 'talk' ? N.talk : N.chat).m || []), end = L.scrollHeight - L.scrollTop - L.clientHeight < 60, nt = ms.length ? ms[ms.length - 1].t : 0;
    L.innerHTML = ms.length ? ms.map(row).join('') : `<p class="none">${tab === 'talk' ? '三國都看得到這裡。先來嗆一句？' : '還沒有人說話。約同國的人一起打城吧！'}</p>`;
    if (nt > lastT && lastT) { const e = L.lastElementChild; if (e) e.classList.add('new'); } lastT = nt;
    if (!keep || end) { L.scrollTop = L.scrollHeight; L.querySelectorAll('img.stk').forEach(i => { if (!i.complete) i.onload = () => { if (bot) L.scrollTop = L.scrollHeight; }; }); }
  }
  function panel(on) { pan = on; const p = $('#chat .stkp'); if (on) p.innerHTML = grid(); p.classList.toggle('on', on); render(); }
  function toggle(on) {
    open = on; $('#chat').classList.toggle('on', on); hideTip(); if (!on && pan) panel(false);
    N.talkOpen(on && tab === 'talk');
    if (on) { lastT = 0; render(); try { localStorage.setItem(key(), ZL.now()); } catch (e) {} }
    badge();
  }
  async function say(o) {
    if (busy) return false; busy = true; $('#chatSend').disabled = true; let ok = false; if (tab === 'talk') o.w = 1;
    try { await N.call('say', o); ok = true; SFX.tap(); } catch (err) { ZL.toast(err.message || '送出失敗'); }
    busy = false; $('#chatSend').disabled = false; return ok;
  }
  $('#chat .list').addEventListener('click', e => { const b = e.target.closest('[data-hb]'); if (b) { SFX.tap(); ZL.Fest.pack(b.dataset.hb); } });
  $('#chat .list').addEventListener('scroll', e => { const L = e.currentTarget; bot = L.scrollHeight - L.scrollTop - L.clientHeight < 90; }, { passive: true });
  $('#chatBtn').onclick = e => { e.stopPropagation(); SFX.tap(); toggle(!open); };
  $('#chat .ctab').onclick = e => { const b = e.target.closest('button'); if (!b) return; SFX.tap(); tab = b.dataset.c; lastT = 0; if (tab === 'world' && pan) { pan = false; $('#chat .stkp').classList.remove('on'); } N.talkOpen(tab === 'talk'); render(); };
  $('#chat .x').onclick = () => { SFX.tap(); toggle(false); };
  $('#stkBtn').onclick = () => { SFX.tap(); $('#chatIn').blur(); panel(!pan); };
  $('#chatIn').addEventListener('focus', () => { if (pan) panel(false); });
  $('#chat .stkp').onclick = async e => { const b = e.target.closest('[data-s]'); if (!b) return; if (b.classList.contains('no')) { SFX.tap(); ZL.toast(`招募到${R.GEN[b.dataset.s].n}就能用這張`); return; } b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); if (await say({ s: b.dataset.s })) SFX.chime(2); };
  $('#chat form').onsubmit = async e => { e.preventDefault(); const inp = $('#chatIn'), text = inp.value.trim(); if (text && await say({ text })) inp.value = ''; };
  // 快捷訊息
  $('#chat .quick').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#chatIn').value = b.textContent; $('#chatIn').focus(); };

  /* ---------- 頻道關著時，新訊息在按鈕旁邊冒出來三秒 ---------- */
  let tip = null, tipT = 0, tipAt = 0;
  const hideTip = () => { if (tip) { const x = tip; tip = null; x.classList.add('out'); setTimeout(() => x.remove(), 260); } clearTimeout(tipT); };
  function peek() {
    const m = (N.chat.m || []).slice(-1)[0]; if (!m) return; const old = tipAt; tipAt = Math.max(tipAt, m.t);
    if (!old || m.t <= old || open || m.u === N.uid || ZL.now() - m.t > 20e3 || ZL.page !== 'map' && ZL.page !== 'city' || document.body.classList.contains('pulling') || !ZL.clear()) return;
    hideTip(); const b = $('#chatBtn').getBoundingClientRect(), s = $('#stage').getBoundingClientRect(), k = s.width / ($('#stage').offsetWidth || s.width); tip = document.createElement('button'); tip.id = 'ctip'; tip.innerHTML = `${face(m, 30)}<span><b>${esc(m.a)}</b>${m.s ? '' : `<em>${m.hb ? '發了一包紅包' : esc(m.x)}</em>`}</span>${m.hb ? '<img src="assets/item/hongbao.webp" alt="">' : ''}${m.s && R.STK[m.s] ? `<img src="${stk(m.s)}" alt="">` : ''}`;
    tip.style.top = ((b.bottom - s.top) / k + 8).toFixed(0) + 'px'; tip.style.right = ((s.right - b.right) / k).toFixed(0) + 'px'; $('#stage').appendChild(tip); const me = tip; tip.onclick = () => { SFX.tap(); tab = 'nat'; toggle(true); if (m.hb) ZL.Fest.pack(m.hb.id); }; tipT = setTimeout(() => { if (tip === me) hideTip(); }, 3600); const w = setInterval(() => { if (tip !== me) clearInterval(w); else if (!ZL.clear()) { clearInterval(w); hideTip(); } }, 200);      // 打開全螢幕的頁面就先收起來，不要蓋到上面的分頁
  }

  /* ---------- 打完仗傳來的貼圖 ---------- */
  /** 對手傳來一張貼圖：貼圖從旁邊跳出來，可以回敬 */
  function poked(r) {
    document.querySelectorAll('#poke').forEach(x => x.remove()); const el = document.createElement('div'), ai = R.isAI(r.by.u); el.id = 'poke';
    el.innerHTML = `<img class="s" src="${stk(r.s)}" alt=""><div class="c glass"><div class="w">${face(Object.assign({}, r.by), 34)}<b>${esc(r.by.a)}</b><img class="emb" src="assets/ui/emb-${r.by.f}.webp" alt=""></div><p>${r.re ? '回敬你一張' : r.w ? `打贏你之後傳來的${r.name ? `（${esc(r.name)}）` : ''}` : `輸給你之後傳來的${r.name ? `（${esc(r.name)}）` : ''}`}</p><div class="row">${!r.re && !r.pk && !ai ? '<button class="btn gold sm" data-p="re">回敬一張</button>' : ''}<button class="btn ghost sm" data-p="x">知道了</button></div></div>`;
    $('#stage').appendChild(el); SFX.whoosh(.4); setTimeout(() => { SFX.boom(); const [x, y] = ZL.mid(); FX.spark(x - 120, y, 40, '255,220,150', [3, 11]); }, 260); const off = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, t = setTimeout(off, 9000);
    el.onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; clearTimeout(t); SFX.tap(); off(); if (b.dataset.p === 're') poke(r); };
  }
  /** 選一張貼圖傳給這份戰報的對手 */
  function poke(r) { const foe = R.repFoe(r); if (!foe) return; pick(`傳一張給 ${esc(foe.a)}`, async s => { try { await N.call('poke', { id: r._id, s }); r.pk = s; SFX.chime(3); ZL.toast(`「${R.STK[s].n}」傳過去了`); if (ZL.Report) ZL.Report.redraw(); } catch (e) { ZL.toast(e.message || '沒有傳成功'); } }); }

  N.on(w => { if (w === 'meta' && open && tab === 'world') render(); if (w === 'talk' && open && tab === 'talk') render(1); if (w === 'chat' || w === 'ready') { if (open) { if (tab === 'nat') render(1); try { localStorage.setItem(key(), ZL.now()); } catch (e) {} } badge(); peek(); } });
  ZL.Chat = { toggle, pick, poke, poked, stk, peek };
})();
