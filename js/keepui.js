/* 大主堡的畫面：地圖上那座最大的城，點一下就能捐獻。四個分頁：捐獻、加成、國策、貢獻榜 */
(function () {
  const { $, fmt, short, SFX, FX, esc } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, RES = R.RES, now = () => ZL.now();
  const rimg = r => `assets/ui/${ZL.RIMG[r]}.webp`, TABS = [['give', '捐獻'], ['fx', '加成'], ['pol', '國策'], ['top', '貢獻榜']];
  let tab = 'give', amt = { 糧: 0, 木: 0, 鐵: 0, 石: 0 }, busy = false, el = null;
  const isOn = () => !!(el && el.isConnected && el.classList.contains('on')), P = () => R.kpOf(N.kd, V().fac), lvNow = () => Math.max(P().lv, R.kpLv(V().fac)), pic = (f, lv) => `assets/keep/${f}-${R.kpTier(lv)}.webp`;
  const big = n => n >= 1e8 ? (n / 1e8).toFixed(2).replace(/\.?0+$/, '') + '億' : n >= 1e4 ? (n / 1e4).toFixed(n >= 1e6 ? 0 : 1).replace(/\.0$/, '') + '萬' : fmt(n);
  const stock = r => Math.floor(V().res[r] || 0), sum = () => RES.reduce((a, r) => a + amt[r], 0), need = () => { const v = V(); return !!v && R.kpDue(v) > 0; };

  function shell() {
    document.querySelectorAll('#keep').forEach(x => x.remove()); el = document.createElement('div'); el.id = 'keep';
    el.innerHTML = `<div class="bg"></div><div class="hd"><h2 class="br">大主堡</h2><div class="rtab">${TABS.map(([k, n]) => `<button data-k="${k}">${n}</button>`).join('')}</div><button class="x" aria-label="關閉">×</button></div><div class="bd"></div>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el.classList.add('on')); el.addEventListener('click', click); el.addEventListener('input', e => { const s = e.target.closest('input[data-r]'); if (s) { amt[s.dataset.r] = Math.floor(stock(s.dataset.r) * s.value / 100); sums(); } });
  }
  function draw() {
    if (!isOn() && !(el && el.isConnected)) return; const bd = el.querySelector('.bd');
    el.querySelectorAll('.rtab button').forEach(b => { b.classList.toggle('on', b.dataset.k === tab); b.classList.toggle('dot', b.dataset.k === 'pol' && ZL.Policy.need()); });
    el.classList.toggle('pc', tab === 'pol'); bd.className = 'bd ' + (tab === 'pol' ? 'pol' : tab === 'give' ? 'gv' : 'lst'); bd.innerHTML = tab === 'pol' ? ZL.Policy.html() : tab === 'fx' ? fx() : tab === 'top' ? top() : give(); if (tab === 'give') sums(); ZL.fades();
  }
  /** 下一級會多什麼 */
  const nextFx = lv => lv >= R.KEEP.max ? '已經是最高級了' : `升到 Lv${lv + 1}：全國產量 +${lv + 1}%${R.KP_FX[lv + 1] ? '，' + R.KP_FX[lv + 1][2] : ''}，國力 +${R.kpPt(lv + 1)}`;
  function give() {
    const v = V(), k = P(), lv = lvNow(), n = R.kpNeed(k), due = R.kpDue(v), f = v.fac, day = v.dn && v.dn.d === R.day(now()) ? v.dn.m || 0 : 0;
    return `<div class="kl"><img class="kp t${R.kpTier(lv)}" src="${pic(f, lv)}" alt=""><div class="ktag"><b>Lv${lv}</b><span>${ZL.FACTIONS[f].full}大主堡</span></div>
        <div class="kpb"><i style="width:${n ? Math.min(100, k.xp / n * 100).toFixed(1) : 100}%"></i><em>${n ? `${big(k.xp)} / ${big(n)}` : '滿級'}</em></div><p class="knx">${nextFx(lv)}</p>${due ? `<button class="btn gold kgf" data-a="gift"><img src="assets/item/token.webp" alt="">領賀禮（${due} 級）</button>` : ''}</div>
      <div class="kr glass"><div class="krs"><h4>捐多少自己選<small>想捐幾次都可以</small><small class="kmr">今天戰功 ${day}/${R.KEEP.mr}</small></h4>${RES.map(r => `<div class="ks"><img src="${rimg(r)}" alt="${r}"><div><span><b>${r}</b><small>有 ${short(stock(r))}</small><em data-n="${r}">0</em></span><input type="range" min="0" max="100" step="1" value="${stock(r) ? Math.round(amt[r] / stock(r) * 100) : 0}" data-r="${r}" aria-label="${r}"></div></div>`).join('')}</div>
        <div class="kq"><button data-q="0">歸零</button><button data-q=".1">各一成</button><button data-q=".5">各一半</button><button data-q="1">全部</button></div><button class="btn gold kgo" data-a="go" disabled><span>拉上面的橫條，選要捐多少</span></button></div>`;
  }
  /** 拉桿動的時候只改數字，不重畫整頁（重畫手指會斷掉） */
  function sums() {
    const v = V(), t = sum(), k = P(), n = R.kpNeed(k); if (!isOn() || tab !== 'give') return; for (const r of RES) { amt[r] = Math.min(amt[r], stock(r)); const e = el.querySelector(`[data-n="${r}"]`), i = el.querySelector(`input[data-r="${r}"]`); if (e) e.textContent = big(amt[r]); if (i) i.style.setProperty('--p', (stock(r) ? amt[r] / stock(r) * 100 : 0) + '%'); }
    const mr = R.kpMerit(v, now(), t), g = el.querySelector('.kgo'), full = k.lv >= R.KEEP.max; g.disabled = busy || t < R.KEEP.min || full; g.innerHTML = full ? '已經滿級' : t < R.KEEP.min ? '<span>拉上面的橫條，選要捐多少</span>' : `捐獻<small>共 ${big(t)}${mr ? `・戰功 +${mr}` : ''}${n && k.xp + t >= n ? '・會升級！' : ''}</small>`;
  }
  const fx = () => { const lv = lvNow(); return `<div class="kfx">${Array.from({ length: R.KEEP.max }, (_, i) => { const l = i + 1, x = R.KP_FX[l]; return `<div class="${l <= lv ? 'on' : l === lv + 1 ? 'nx' : ''}${x ? ' big' : ''}"><b>Lv${l}</b><span>產量 +${l}%${x ? `<u>${x[2]}</u>` : ''}</span><small>每人招募令 ×${R.kpGift(l).tokens}、銅幣 ${R.kpGift(l).coin}</small></div>`; }).join('')}</div>`; };
  const top = () => { const l = R.kpRank(P()), me = l.findIndex(x => x[0] === N.uid), log = P().log || []; return `<div class="ktop"><div class="rl">${l.length ? l.map((x, i) => `<div class="rr${x[0] === N.uid ? ' me' : ''}"><em>${i + 1}</em><b>${esc(x[1])}</b><strong>${big(x[2])}</strong></div>`).join('') : '<p class="none">還沒有人捐，你可以當第一個</p>'}</div><div class="kll glass"><h4>最近的捐獻</h4>${log.map(e => `<p><b>${esc(e.a)}</b>捐了 ${big(e.v)}<small>${ZL.Siege.when(e.t)}</small></p>`).join('') || '<p class="dim">還沒有紀錄</p>'}<p class="nt">這一季的排名${me >= 0 ? `：你第 ${me + 1} 名` : ''}。新賽季會重新開始</p></div></div>`; };

  async function donate(b) {
    if (busy) return; busy = true; sums(); const r = Object.assign({}, amt), was = lvNow();
    try {
      const o = await N.call('keepGive', { r }); amt = { 糧: 0, 木: 0, 鐵: 0, 石: 0 }; ZL.apply(); ZL.renderRes(); busy = false; draw(); SFX.gong(); setTimeout(() => SFX.drum(), 180);
      const kp = el.querySelector('.kp'); if (kp) { const [x, y] = ZL.stagePos(kp); fly(b, x, y); setTimeout(() => { if (!isOn()) return; ZL.pop(x, y, 90, '255,206,110', { k: .95, up: 1 }); kp.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.045)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }); }, 520); }
      ZL.toast(`捐了 ${big(o.v)}${o.mr ? `，戰功 +${o.mr}` : ''}`); if (o.ups.length) setTimeout(() => up(was, o.lv), 1100);
    } catch (e) { busy = false; ZL.toast(e.message || '捐獻失敗'); draw(); }
  }
  /** 資源飛進大主堡 */
  function fly(b, x, y) {
    const [x0, y0] = ZL.stagePos(b); for (let i = 0; i < 14; i++) { const m = document.createElement('img'); m.src = rimg(RES[i % 4]); m.className = 'kfly'; m.style.left = x0 + 'px'; m.style.top = y0 + 'px'; el.appendChild(m); const dx = x - x0 + (Math.random() - .5) * 120, dy = y - y0 + (Math.random() - .3) * 70, h = -90 - Math.random() * 90; m.animate([{ transform: 'translate(-50%,-50%) scale(.5)', opacity: 0 }, { transform: `translate(calc(-50% + ${dx * .45}px),calc(-50% + ${dy * .45 + h}px)) scale(1)`, opacity: 1, offset: .45 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.35)`, opacity: .2 }], { duration: 560 + i * 26, delay: i * 22, easing: 'cubic-bezier(.4,.1,.6,1)', fill: 'both' }).onfinish = () => m.remove(); }
  }
  /** 升級的演出：換上新的城 */
  function up(was, lv) {
    const f = V().fac, x = document.createElement('div'); x.id = 'kup'; const fxs = []; for (let l = was + 1; l <= lv; l++) if (R.KP_FX[l]) fxs.push(R.KP_FX[l][2]);
    x.innerHTML = `<div class="bk"></div><i class="ray"></i><img src="${pic(f, lv)}" alt=""><h2 class="br">大主堡　Lv${lv}</h2><p>全國產量 +${lv}%${fxs.length ? '　' + fxs.join('　') : ''}</p><small>全國每個人都能來領賀禮</small>`; $('#stage').appendChild(x); SFX.boom(); setTimeout(() => { SFX.gong(); FX.shake = 14; const [a, b] = ZL.mid(); ZL.pop(a, b, 130, '255,208,110', { k: 1.4, up: 1 }); }, 260);
    let off = false; const end = () => { if (off) return; off = true; x.classList.add('out'); setTimeout(() => x.remove(), 320); draw(); }; setTimeout(() => { x.onclick = end; }, 900); setTimeout(end, 5200);
  }
  async function gift() { if (busy) return; busy = true; try { const o = await N.call('keepGift'); ZL.apply(); ZL.renderRes(); busy = false; draw(); ZL.gain([o.got], { t: '大主堡賀禮', s: o.to > o.from ? `Lv${o.from} 到 Lv${o.to}` : `Lv${o.to}` }); } catch (e) { busy = false; ZL.toast(e.message || '領取失敗'); draw(); } }
  function click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.classList.contains('x')) { SFX.tap(); close(); return; }
    if (b.dataset.k) { SFX.tap(); tab = b.dataset.k; draw(); return; } if (tab === 'pol') { ZL.Policy.click(b, draw); return; }
    if (b.dataset.q != null) { SFX.tap(); for (const r of RES) amt[r] = Math.floor(stock(r) * +b.dataset.q); el.querySelectorAll('input[data-r]').forEach(i => { i.value = +b.dataset.q * 100; }); sums(); return; }
    if (b.dataset.a === 'go') donate(b); else if (b.dataset.a === 'gift') { SFX.tap(); gift(); }
  }
  function open(t) { tab = TABS.some(x => x[0] === t) ? t : 'give'; amt = { 糧: 0, 木: 0, 鐵: 0, 石: 0 }; N.watchKeep(true); shell(); draw(); SFX.gong(); }
  function close() { if (!el) return; const e = el; e.style.pointerEvents = 'none'; e.classList.remove('on'); N.watchKeep(false); setTimeout(() => e.remove(), 260); el = null; pill(); }
  N.on(w => { if (el && (w === 'kd' || w === 'meta')) { if (tab === 'give') { const a = document.activeElement; if (a && a.matches && a.matches('#keep input') && !busy) { sums(); return; } } draw(); } if (w === 'meta' || w === 'p' || w === 'ready') pill(); });

  /* ---------- 地圖上的入口：有賀禮可以領才跳按鈕，平常點地圖上的大主堡或勢力面板 ---------- */
  const btn = document.createElement('button'); btn.id = 'kpBtn'; btn.className = 'pill'; btn.style.display = 'none'; $('#mapL').appendChild(btn); btn.onclick = () => { SFX.tap(); open(); };
  function pill() { const v = V(); if (!v) return; const d = R.kpDue(v), on = d > 0 && !(ZL.Guide && ZL.Guide.active && ZL.Guide.active()); btn.style.display = on ? '' : 'none'; if (on) ZL.setHTML(btn, `<img src="${pic(v.fac, R.kpLv(v.fac))}" alt=""><b>大主堡 有賀禮</b>`); btn.classList.toggle('hot', on); }
  /** 點別國的大主堡：只看得到等級 */
  function peek(f) { const lv = R.kpLv(f); ZL.toast(`${R.FAC_NAME[f]}的大主堡 Lv${lv}：他們全國產量 +${lv}%`); }
  /** 勢力面板裡的一行 */
  const row = () => { const v = V(); if (!v) return ''; const lv = R.kpLv(v.fac); return `<button class="pctb${need() || ZL.Policy.need() ? ' on' : ''}" data-rank="keep"><img src="${pic(v.fac, lv)}" alt=""><span>大主堡 Lv${lv}${need() ? '　有賀禮' : ''}</span><i>›</i></button>`; };
  ZL.Keep = { open, close, peek, need, row, pic, busy: () => !!el || !!$('#kup') };
})();
