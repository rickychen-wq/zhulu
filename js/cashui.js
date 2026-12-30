/* 儲值商城：右上角「儲值」進來。分頁：招募令、銅幣、物資、武將、兵器、戰法、累積獎勵、兌換碼。什麼都沒有次數上限；單買的可以選數量，武將、兵器、戰法自己挑。
 * 用的是遊戲裡的「新台幣」（管理員送的），跟真的付款完全無關；餘額、扣款、兌換都由伺服器決定，這裡只負責畫面。 */
(function () {
  const { $, fmt, esc, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view;
  const TABS = [['token', '招募令'], ['coin', '銅幣'], ['mat', '物資'], ['gen', '武將'], ['gear', '兵器'], ['tac', '戰法'], ['gift', '累積獎勵'], ['code', '兌換碼']], QC = { 3: '98,170,240', 4: '178,132,255', 5: '255,190,84', 6: '255,118,84' };
  const FULL = false, full = () => FULL || !N.isLive(), sold = x => full() || /^[tcm][1-4]$/.test(x.id), tabs = () => TABS.filter(x => full() || !['gen', 'gear', 'tac'].includes(x[0]));      // 先只在示範模式開放
  let el = null, tab = 'token', busy = false, box = null;
  const isOn = () => !!(el && el.isConnected), im = id => `assets/item/${id}.webp`, bal = () => (V() || {}).twd || 0, nt = n => `<i>NT$</i>${fmt(n)}`;
  const wait = ms => new Promise(r => setTimeout(r, ms)), no0 = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(-14);
  /** 名字、n 份一共多少、裡面有什麼 */
  const nameOf = it => it.n || (it.g === 'token' ? '招募令' : '銅幣'), numOf = (it, n) => { n = n || 1; return it.g === 'token' ? '×' + fmt(it.r.tokens * n) : it.g === 'coin' ? fmt(it.r.coin * n) : it.c ? '×' + fmt(it.c * n) : n > 1 ? `×${n}` : ''; };
  /** 圖：武將用卡面，兵器用大圖 */
  const pic = it => it.k === 'gen' ? ZL.face(it.i) : it.k === 'gear' ? `assets/gear/l/${it.i}.webp` : it.k === 'tac' ? `assets/tac/${it.i}.webp` : im(it.im), thumb = it => it.k === 'gen' ? ZL.av(it.i) : it.k === 'gear' ? `assets/gear/${it.i}.webp` : pic(it);
  const inside = r => [r.twd && `新台幣 ${fmt(r.twd)}`, r.tokens && `招募令 ×${r.tokens}`, r.coin && `銅幣 ${fmt(r.coin)}`, r.xt && `玄鐵 ×${r.xt}`, r.bp && `圖紙 ×${r.bp}`, r.tp && `戰法點 ×${r.tp}`].concat(Object.entries(r.bag || {}).map(([k, n]) => `${(R.ITEMS[k] || { n: k }).n} ×${n}`)).filter(Boolean);

  /* ---------- 主畫面 ---------- */
  function shell() {
    document.querySelectorAll('#cash').forEach(x => x.remove()); el = document.createElement('div'); el.id = 'cash';
    el.innerHTML = `<div class="bg"></div><div class="hd"><h2>儲值商城</h2><div class="czt">${tabs().map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('')}</div><div class="czb"><img src="${im('twd')}" alt=""><span><small>新台幣</small><b></b></span></div><button class="x" aria-label="關閉">×</button></div><div class="bd"></div><p class="ftn"></p>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el && el.classList.add('on')); el.addEventListener('click', click);
    el.addEventListener('input', e => { if (e.target.id === 'czIn') { const b = el.querySelector('[data-a=redeem]'); if (b) b.disabled = busy || R.codeKey(e.target.value).length < 3; } });
    el.addEventListener('keydown', e => { if (e.target.id === 'czIn' && e.key === 'Enter') { e.preventDefault(); redeem(); } });
  }
  const pack = (it, i) => `<button class="czp${it.g === 'mat' ? ' mt' : ''}" data-id="${it.id}" style="--q:${QC[it.q]};--d:${i * 45}ms">${it.ex ? `<u>多送 ${fmt(it.ex)}${it.g === 'token' ? ' 張' : ''}</u>` : it.tag ? `<u class="tg">${it.tag}</u>` : it.c ? '<u class="tg">數量自己選</u>' : ''}<span class="art"><i></i><img src="${im(it.im)}" alt=""></span><b>${nameOf(it)}</b>${it.g === 'mat' ? `<small>${inside(it.r).join('<br>')}</small>` : `<strong>${numOf(it)}</strong>`}<em>${nt(it.v)}</em></button>`;
  /** 單買和指定買的小卡。no＝不能買的原因（已經有了、滿了） */
  const mini = (it, i) => {
    const v = V(), no = it.k ? R.cashNo(v, it, 1) : '', own = it.k === 'gen' && v.gens[it.i], sub = it.k === 'gen' ? (own ? '已經有，將魂 +1' : ZL.FACTIONS[R.GEN[it.i].f].full + ' ' + '★'.repeat(it.q)) : it.k === 'gear' ? (R.GEAR[it.i].own ? R.GEN[R.GEAR[it.i].own].n + '專屬' : R.SLOT_N[R.GEAR[it.i].s]) : it.k === 'tac' ? `${R.TAC[it.i].q} 級戰法` : numOf(it), have = /已經/.test(no);
    return `<button class="cms ${it.k || 'it'}${have ? ' own' : ''}" data-id="${it.id}" style="--q:${QC[it.q]};--d:${Math.min(i, 14) * 22}ms"><span class="pi">${it.k === 'tac' ? ZL.tacI(it.i) : `<img src="${it.k === 'gear' ? thumb(it) : pic(it)}" alt="" loading="lazy" decoding="async">`}</span><b>${nameOf(it)}</b><small>${sub}</small><em>${have ? (it.k === 'tac' ? '已學會' : '已擁有') : nt(it.v)}</em></button>`;
  };
  const sec = (t, d, l, c) => l.length ? `<h4 class="csh">${t}<small>${d}</small></h4><div class="cmg ${c || ''}">${l.map(mini).join('')}</div>` : '';
  /** 武將、兵器、戰法：一種價錢一區，貴的在前面 */
  const NOTEB = { gen5: ['五星武將', '自己挑，已經有的會多一份將魂'], gen4: ['四星武將', '自己挑，已經有的會多一份將魂'], gear6: ['神器', '一種只能有一件，給對的人會人器合一'], gear5: ['傳說兵器', '誰裝都有完整效果，可以買很多件'], tacS: ['S 級戰法', '買了馬上學會，任何武將都能裝'], tacA: ['A 級戰法', '買了馬上學會，任何武將都能裝'] };
  function picks(t) {
    const l = R.cashPicks(t), k = x => t === 'tac' ? 'tac' + R.TAC[x.i].q : t + x.q, ks = [...new Set(l.map(k))], loose = R.CASH.filter(x => x.g === t);
    const own = x => /已經/.test(R.cashNo(V(), x, 1)) ? 1 : 0;
    return (loose.length ? sec('隨機', '開出一件八大套裝的史詩兵器', loose) : '') + ks.map(q => sec(NOTEB[q][0], `每${t === 'gen' ? '位' : t === 'gear' ? '件' : '個'} ${fmt(R.CASHV[q])} 元，${NOTEB[q][1]}`, l.filter(x => k(x) === q).sort((a, b) => own(a) - own(b)), t)).join('');
  }
  const when = t => { const d = new Date(t + 8 * 3600e3); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
  function code() {
    const l = ((V().cz || {}).l || []);
    return `<div class="czc glass"><h4>輸入兌換碼</h4><p>管理員給你的代碼打在這裡，馬上就能拿到東西。每個人一組只能用一次</p><div class="czi"><input id="czIn" maxlength="24" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="例如 ABCD2345"><button class="btn gold" data-a="redeem" disabled>兌換</button></div><small>大小寫都可以</small><div class="art"><i></i><img src="${im('hongbao')}" alt=""></div></div>
      <div class="czl glass"><h4>最近的紀錄</h4><div>${l.map(e => { const it = e.i && R.cashOf(e.i); return it ? `<p><img src="${thumb(it)}" alt=""><span><b>${nameOf(it)} ${numOf(it, e.n)}</b><small>${when(e.t)}</small></span><em>−${fmt(e.v)}</em></p>` : e.c ? `<p><img src="${im('hongbao')}" alt=""><span><b>${inside(e.r || {}).join('、')}</b><small>${when(e.t)}　兌換碼 ${esc(e.c)}</small></span></p>` : ''; }).join('') || '<p class="none">還沒有紀錄</p>'}</div></div>`;
  }
  /* ---------- 累積獎勵：花掉的新台幣到門檻，送專屬頭像框和名號 ---------- */
  const CZC = { cz1: '236,84,62', cz2: '246,214,140', cz3: '158,164,255', cz4: '206,104,255' }, wearing = id => R.frameOf(V()) === id && R.fameOf(V()) === id, wait4 = () => V() ? R.czState(V()).filter(x => x.ready) : [];
  const next = () => R.czState(V()).find(x => x.cur < x.x.v), short = s => `再花 <b>${fmt(s.x.v - s.cur)}</b> 元，就能領「${s.x.n}」`;
  function gift() {
    const v = V(), l = R.czState(v), sp = (v.cz || {}).v || 0, ag = R.avatarOf(v), nx = next(), n = l.length, w = l.filter(x => x.ready).length;
    // 節點對齊下面四張卡的中間，兩個節點之間照金額比例填滿
    let at = 100; for (let i = 0, a = 0; i < n; a = l[i++].x.v) if (sp < l[i].x.v) { const x0 = i ? (i - .5) / n : 0, x1 = (i + .5) / n; at = (x0 + (x1 - x0) * (sp - a) / (l[i].x.v - a)) * 100; break; }
    return `<div class="czg"><p><span>已經花了 <b>${nt(sp)}</b></span><span>${w ? `有 <b>${w}</b> 個獎勵可以領` : nx ? short(nx) : '全部的累積獎勵都到手了'}</span></p><div class="rail"><i style="width:${at}%"></i>${l.map(({ x, cur }, i) => `<em class="${cur >= x.v ? 'on' : ''}" style="left:${(i + .5) / n * 100}%">${fmt(x.v)} 元</em>`).join('')}</div></div>
      ${l.map(({ x, cur, got, ready }, i) => `<div class="czp gf${ready ? ' rdy' : got ? ' got' : ''}" style="--q:${CZC[x.id]};--d:${i * 45}ms"><span class="art"><i></i>${ZL.avf(ag, x.id, 96)}</span><p class="me"><b>${esc(v.alias)}</b>${ZL.nmk(x.id)}</p><small>頭像框「${x.f}」</small>${got ? wearing(x.id) ? '<em class="use">使用中</em>' : `<button class="btn ghost" data-a="wear" data-g="${x.id}">換上</button>` : ready ? `<button class="btn gold" data-a="gift" data-g="${x.id}">領取</button>` : `<em class="lk">還差 ${fmt(x.v - cur)} 元</em>`}</div>`).join('')}`;
  }
  /** 領取的演出：整個框砸下來，名號接著落款 */
  function show(x) {
    const s = document.createElement('div'); s.id = 'fgot'; s.className = 'czf'; s.style.setProperty('--q', CZC[x.id]);
    s.innerHTML = `<i class="pry"></i><div class="fbx">${ZL.avf(R.avatarOf(V()), x.id, 104)}</div><h2 class="${ZL.br(x.n).trim()}">${x.n}</h2><p>頭像框「${x.f}」和名號「${x.n}」都是你的了</p><div class="row2"><button class="btn ghost" data-k="x">先收著</button><button class="btn gold" data-k="on">馬上換上</button></div>`; $('#stage').appendChild(s); SFX.whoosh(.5);
    setTimeout(() => { if (!s.isConnected) return; const [cx, cy] = ZL.mid(); SFX.boom(); setTimeout(() => SFX.gong(), 140); FX.shake = 10 + x.q * 3; ZL.pop(cx, cy - 60, 50 + x.q * 24, CZC[x.id], { k: .75 + x.q * .12 }); }, 360);
    s.onclick = async e => { const b = e.target.closest('[data-k]'); if (!b || busy) return; SFX.tap(); if (b.dataset.k === 'on') await wear(x.id); s.classList.add('out'); setTimeout(() => s.remove(), 240); };
  }
  async function claim(id) { if (busy) return; busy = true; try { await N.call('cashGift', { id }); ZL.apply(); busy = false; draw(true); show(R.CZ.find(x => x.id === id)); } catch (e) { busy = false; SFX.bad(); ZL.toast(e.message || '沒有領到，再試一次'); } dot(); }
  async function wear(id) { if (busy) return; busy = true; try { if (R.frameOf(V()) !== id) await N.call('frame', { id }); if (R.fameOf(V()) !== id) await N.call('fameSet', { id }); SFX.chime(4); ZL.toast('頭像框和名號都換上了'); } catch (e) { ZL.toast(e.message || '沒有換成功，再試一次'); } busy = false; ZL.apply(); draw(true); }
  const NOTE = '新台幣是遊戲裡的錢，由管理員發放。這裡不會扣到真的錢', NOTE2 = '之前花掉的也算。頭像框和名號只有好看，不加戰力';
  function draw(keep) {
    if (!isOn() || !V()) return; el.querySelectorAll('.czt button').forEach(b => b.classList.toggle('on', b.dataset.t === tab)); money(); dot(); el.querySelector('.ftn').textContent = tab === 'gift' ? NOTE2 : NOTE; const list = { mat: 1, gen: 1, gear: 1, tac: 1 }[tab], y0 = keep ? el.querySelector('.bd').scrollTop : 0;
    const bd = el.querySelector('.bd'); bd.className = 'bd' + (tab === 'code' ? ' cd' : tab === 'gift' ? ' gfs' : list ? ' ls' : full() ? ' n5' : '') + (keep ? ' keep' : ''); bd.innerHTML = tab === 'code' ? code() : tab === 'gift' ? gift() : tab === 'mat' ? sec('單買', '點一下選數量，想買多少都行', R.CASH.filter(x => x.g === 'mat' && x.c && sold(x))) + `<h4 class="csh">組合包<small>一次補齊，比較省事</small></h4><div class="cpk">${R.CASH.filter(x => x.g === 'mat' && !x.c).map(pack).join('')}</div>` : list ? picks(tab) : R.CASH.filter(x => x.g === tab && sold(x)).map(pack).join('');
    bd.scrollTop = y0; if (!keep) { const on = el.querySelector('.czt .on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  }
  function money() { if (!isOn()) return; const b = el.querySelector('.czb b'), s = nt(bal()); if (b._h === s) return; const had = b._h; b._h = s; b.innerHTML = s; if (had) b.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.2,1.4,.4,1)' }); }

  /* ---------- 付款視窗：確認 → 付款中 → 付款成功 ---------- */
  function sheet(html, cls) { if (box) box.remove(); box = document.createElement('div'); box.id = 'cpay'; box.className = cls || ''; box.innerHTML = `<div class="bk"></div><div class="bx glass">${html}</div>`; $('#stage').appendChild(box); return box; }
  function shut() { if (!box) return; const b = box; box = null; b.style.pointerEvents = 'none'; b.classList.add('out'); setTimeout(() => b.remove(), 220); }
  const side = it => `<div class="art ${it.k || ''}" style="--q:${QC[it.q]}"><i></i><img src="${pic(it)}" alt=""></div>`;
  /** 指定買的東西是做什麼的 */
  const info = it => {
    if (it.k === 'gen') { const G = R.GEN[it.i], h = V().gens[it.i]; return `<p class="ds"><b>${ZL.FACTIONS[G.f].full}武將　${'★'.repeat(G.s)}</b>${h ? '你已經有他了，會多一份將魂，可以拿來突破' : '買了馬上加入你的陣容'}<br>招牌戰法「${R.TAC['g_' + it.i].n}」：${R.tacText('g_' + it.i, 10)}</p>`; }
    if (it.k === 'gear') { const B = R.GEAR[it.i], st = R.gearStat({ b: it.i, l: 0, s: 1 }), x = B.own ? 'y_' + B.own : B.x; return `<p class="ds"><b>${R.GQ[B.q].n}${R.SLOT_N[B.s]}　${['武力', '智力', '統率', '速度'].map((t, i) => st[i] ? `${t} +${st[i]}` : '').filter(Boolean).join('、')}</b>${R.gmText(B.m)}${x && R.TAC[x] ? `<br>${B.own ? `${R.GEN[B.own].n}裝上才有：` : ''}${R.tacText(x, B.own ? 2 : 10)}` : ''}</p>`; }
    if (it.k === 'tac') return `<p class="ds"><b>${R.TAC[it.i].q} 級戰法　Lv1</b>${R.tacText(it.i, 1)}</p>`;
    return it.box ? '<p class="ds">八大套裝的 32 件史詩兵器，隨機開出一件</p>' : it.plot ? `<p class="ds">六種計策隨機一張。最多帶 ${R.PLOT_MAX} 張，你現在有 ${R.plotN(V())} 張</p>` : it.g === 'mat' && !it.c ? `<p class="ds">一包有 ${inside(it.r).join('、')}</p>` : it.r.bag && R.ITEMS[Object.keys(it.r.bag)[0]] ? `<p class="ds">${R.ITEMS[Object.keys(it.r.bag)[0]].d}</p>` : '';
  };
  /** 確認視窗。n 是要買幾份；指定買的一次一件 */
  function ask(it) {
    const have = bal(), no = R.cashNo(V(), it, 1); SFX.tap(); if (no) { SFX.bad(); ZL.toast(no); return; }
    if (have < it.v) {
      const s = sheet(`${side(it)}<div class="tx"><h3>新台幣不夠</h3><dl><dt>${nameOf(it)} ${numOf(it)}</dt><dd>${nt(it.v)}</dd><dt>你的餘額</dt><dd>${nt(have)}</dd><dt>還差</dt><dd class="bad">${nt(it.v - have)}</dd></dl>${info(it)}<div class="rw2"><button class="btn ghost" data-a="code">輸入兌換碼</button><button class="btn gold" data-a="no">知道了</button></div></div>`, 'lack');
      s.onclick = e => { const b = e.target.closest('[data-a],.bk'); if (!b) return; SFX.tap(); shut(); if (b.dataset.a === 'code') { tab = 'code'; draw(); } }; return;
    }
    const top = !full() ? 1 : Math.max(1, Math.min(R.cashMax(V(), it), Math.floor(have / it.v))), big = it.id === 'c0' ? 100 : 10, k = no0(); let n = it.id === 'c0' ? Math.min(top, 100) : 1;
    const s = sheet(`${side(it)}<div class="tx"><h3>${it.k ? nameOf(it) : '確認付款'}</h3>${it.k ? '' : `<div class="qty"><button data-q="${-big}">−${big}</button><button data-q="-1">−</button><b></b><button data-q="1">+</button><button data-q="${big}">+${big}</button><button data-q="max">最多</button></div>`}<dl>${it.k ? '' : `<dt>${nameOf(it)}</dt><dd class="nn"></dd>`}<dt>付款金額</dt><dd class="big"></dd><dt>付完剩下</dt><dd class="lf"></dd></dl>${info(it)}<div class="rw2"><button class="btn ghost" data-a="no">取消</button><button class="btn gold" data-a="pay"></button></div></div>`);
    const $s = q => s.querySelector(q), show = () => { const v = it.v * n; if (!it.k) { $s('.qty b').textContent = fmt(n) + ' 份'; $s('.nn').textContent = numOf(it, n) + (it.ex ? `（含多送 ${fmt(it.ex * n)}）` : '') || '×1'; s.querySelectorAll('[data-q]').forEach(b => { const q = +b.dataset.q; b.disabled = q < 0 ? n <= 1 : n >= top; }); } $s('.big').innerHTML = nt(v); $s('.lf').innerHTML = nt(have - v); $s('[data-a=pay]').innerHTML = `付款 ${nt(v)}`; }; show();
    s.onclick = e => {
      const q = e.target.closest('[data-q]'); if (q) { if (busy || q.disabled) return; SFX.tap(); const d = q.dataset.q; n = d === 'max' ? top : Math.max(1, Math.min(top, (n === 1 && +d === big ? 0 : n) + +d)); show(); return; }
      const b = e.target.closest('[data-a],.bk'); if (!b || busy) return; if (b.dataset.a === 'pay') { const x = $s('.qty'); if (x) x.remove(); pay(it, n, k); } else { SFX.tap(); shut(); }
    };
  }
  /** 收下：武將跳出登場畫面，其他用共用的獲得畫面 */
  const got = (it, r, t) => { if (it.k === 'gen' && ZL.Burst) ZL.Burst(it.i, { note: r.r.soul ? '已經有了，將魂 +1' : '新武將加入！', aw: ZL.awake(it.i) }).catch(() => {}); else ZL.gain([r.r], { t }); };
  /** 同一個視窗按幾次都是同一筆單號 k，連線斷掉再按一次也不會扣兩次。按過付款數量就固定了 */
  async function pay(it, n, k) {
    if (busy) return; busy = true; const b = box; b.classList.add('go'); b.querySelector('.rw2').innerHTML = '<span class="czw"><i></i>付款中…</span>'; SFX.whoosh(.35);
    try {
      const [r] = await Promise.all([N.call('cashBuy', Object.assign({ id: it.id, k }, n > 1 ? { n } : null)), wait(850)]); ZL.apply(); ZL.renderRes(); seen(); busy = false; money();
      if (box !== b) { got(it, r, '付款成功'); return; }
      const wn = wait4().length, nx = next(); b.classList.remove('go'); b.classList.add('ok'); b.querySelector('.tx').innerHTML = `<h3>付款成功</h3><dl><dt>訂單編號</dt><dd>ZL${k.toUpperCase().slice(-10)}</dd><dt>${nameOf(it)}</dt><dd>${numOf(it, n) || '×1'}</dd><dt>付款金額</dt><dd>${nt(it.v * n)}</dd><dt>剩下</dt><dd>${nt(r.left)}</dd></dl><p>${wn ? '累積獎勵可以領了' : nx ? short(nx) : '用的是遊戲幣，沒有扣到真的錢'}</p><div class="rw2">${wn ? '<button class="btn ghost" data-a="go">去看獎勵</button>' : ''}<button class="btn gold" data-a="get">收下</button></div>`;
      const h = document.createElement('div'); h.className = 'czs'; h.textContent = '已付款'; b.querySelector('.bx').appendChild(h); SFX.chime(4); setTimeout(() => { if (!h.isConnected) return; SFX.drum(); FX.shake = 7; FX.spark(...ZL.stagePos(h), 36, '255,214,130', [3, 12]); }, 210);
      let took = false; const take = to => { if (took) return; took = true; if (box === b) shut(); if (to) tab = to; got(it, r, '獲得'); draw(!to); }; b.onclick = e => { const g = e.target.closest('[data-a=get],[data-a=go],.bk'); if (g) { SFX.tap(); take(g.dataset.a === 'go' ? 'gift' : ''); } };
    } catch (e) {
      busy = false; if (box !== b) { ZL.toast(e.message || '付款沒有成功'); return; } SFX.bad(); b.classList.remove('go'); b.querySelector('.rw2').innerHTML = `<button class="btn ghost" data-a="no">取消</button><button class="btn gold" data-a="pay">再試一次</button>`; ZL.toast(e.message || '付款沒有成功，再試一次');
    }
  }
  async function redeem() {
    const i = $('#czIn'), c = i ? i.value : ''; if (busy || R.codeKey(c).length < 3) return; busy = true; i.blur(); const b = el.querySelector('[data-a=redeem]'); b.disabled = true; b.textContent = '兌換中…';
    try { const r = await N.call('redeem', { c }); ZL.apply(); ZL.renderRes(); seen(); busy = false; draw(true); SFX.gong(); ZL.gain([r.r], { t: '兌換成功' }); }
    catch (e) { busy = false; SFX.bad(); ZL.toast(e.message || '兌換沒有成功，再試一次'); b.disabled = false; b.textContent = '兌換'; i.animate([{ translate: '-7px' }, { translate: '7px' }, { translate: '-4px' }, { translate: '0' }], { duration: 260 }); }
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.classList.contains('x')) { SFX.tap(); close(); return; }
    if (b.dataset.t) { if (b.dataset.t === tab) return; SFX.tap(); tab = b.dataset.t; draw(); return; } if (b.dataset.id) { const it = R.cashOf(b.dataset.id); if (it && !busy) ask(it); return; } if (b.dataset.a === 'redeem') redeem(); else if (b.dataset.a === 'gift') { SFX.tap(); claim(b.dataset.g); } else if (b.dataset.a === 'wear') wear(b.dataset.g);
  }
  function open(t) { if (!V()) return; tab = TABS.some(x => x[0] === t) ? t : 'token'; shell(); draw(); seen(); SFX.gong(); }
  function close() { if (!el || busy) return; shut(); const e = el; el = null; e.style.pointerEvents = 'none'; e.classList.remove('on'); setTimeout(() => e.remove(), 240); }

  /* ---------- 右上角的入口：餘額變多了、有累積獎勵可以領就會亮紅點，打開看過就消掉 ---------- */
  const btn = document.createElement('button'); btn.id = 'cashBtn'; btn.setAttribute('aria-label', '儲值商城'); btn.innerHTML = `<img src="${im('twd')}" alt=""><b>儲值</b>`; $('#top').insertBefore(btn, $('#chatBtn')); btn.onclick = () => { SFX.tap(); open(); };
  const key = () => 'zl-twd-' + N.uid, seen = () => { try { localStorage.setItem(key(), bal()); } catch (e) {} dot(); };
  function dot() { let s = 0; try { s = +localStorage.getItem(key()) || 0; } catch (e) {} const g = wait4().length > 0; btn.classList.toggle('dot', bal() > s || g); const t = isOn() && el.querySelector('[data-t=gift]'); if (t) t.classList.toggle('dot', g); }
  N.on(w => { if (w !== 'p' && w !== 'ready') return; setTimeout(() => { if (!V()) return; dot(); if (isOn() && !busy) money(); }, 0); });
  ZL.Cash = { open, close, busy: isOn };
})();
