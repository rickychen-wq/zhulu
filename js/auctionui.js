/* 拍賣會畫面：上面一排是今晚四場，下面左邊是這一場拍的東西，右邊是喊價紀錄和出價。別人出價會一筆一筆播出來，時間到落槌「成交」 */
(function () {
  const { $, fmt, esc, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, A = R.AU, HOUR = 3600e3, uid = () => N.uid;
  const doc = () => { if (N.au) N.au = R.auRoll(N.au, ZL.now()); return N.au || R.auRoll(null, ZL.now()); }, F = f => ZL.FACTIONS[f];
  const num = n => n >= 1e5 ? (n / 1e4).toFixed(1).replace(/\.0$/, '') + '萬' : fmt(n), QN = { 3: '#7fb6ff', 4: '#c79bff', 5: '#ffc861', 6: '#ff7f62' };
  const big = L => L.got ? `assets/${L.got.g ? 'gear' : 'item'}/${L.got.i}.webp` : L.k === 'gen' ? (ZL.CUTY[L.i] != null ? ZL.splash(L.i) : `assets/gen/${ZL.GI[L.i].img}.webp`) : L.k === 'gear' ? `assets/gear/${L.i}.webp` : L.k === 'tac' ? `assets/tac/${L.i}.webp` : `assets/item/${L.i}.webp`, thumb = L => L.k === 'gen' ? ZL.av(L.i) : big(L);
  const nm = L => L.got ? L.got.n : L.n.replace('兵法・', '');
  const sub = L => L.bx ? (L.got ? `${L.b && L.b.u === uid() ? '你' : esc((L.b || {}).a || '')}打開了盲盒<br>${L.got.d}` : '可能是神器，也可能是一根草<br>得標才會打開，在那之前誰都不知道') : L.k === 'gen' ? `${'★'.repeat(L.q)}　${F(R.GEN[L.i].f).full}武將${V().gens[L.i] ? '　已經有了，多一份將魂' : ''}` : L.k === 'gear' ? `${R.GQ[L.q].n}${{ w: '武器', a: '防具', m: '坐騎', t: '寶物' }[R.GEAR[L.i].s]}${L.l ? `　+${L.l}` : ''}${L.af ? '　' + L.af.map(x => R.affText ? R.affText(x) : '').join('、') : ''}` : L.k === 'tac' ? `${R.TAC[L.i].q} 級戰法${V().tac[L.i] ? `　已經會了，換成 ${R.TAC_PTS[R.TAC[L.i].q]} 戰法點` : '　標到馬上學會'}<br>${R.tacText(L.i, 1)}` : '直接放進行囊';
  const face = b => R.isAI(b.u) ? ZL.lordI(b.u) : `<i class="lordi me" style="--fc:${F(b.f).color}">${esc(b.a.slice(0, 1))}</i>`;

  const el = document.createElement('div'); el.id = 'auc'; $('#stage').insertBefore(el, $('#pick'));
  let cur = 0, timer = 0, arm = null, busy = false, shown = [], queue = Promise.resolve(), gen = 0, asked = {}, mineSeen = '';
  const isOn = () => el.classList.contains('on'), wait = ms => new Promise(r => setTimeout(r, ms));
  /** 畫面上現在播到第幾筆（跟伺服器的最新一筆分開，才能一筆一筆播） */
  const cnt = L => L.n2 || 0, at = i => shown[i] == null ? cnt(doc().l[i]) : shown[i], top = i => { const L = doc().l[i], k = cnt(L) - at(i); return (L.h || [])[k] || null; };

  /* ---------- 開關 ---------- */
  function open(i) {
    const d = doc(), now = ZL.now(); N.watchAu(); gen++; shown = d.l.map(cnt); queue = Promise.resolve(); arm = null; asked = {};
    const k = d.l.findIndex(L => !L.x && now < L.e), mine = R.auLead(d, uid()), sp = d.l.findIndex(L => L.sp && !L.x && now < L.e); cur = i != null ? i : mine >= 0 && !d.l[mine].x ? mine : sp >= 0 ? sp : k < 0 ? 3 : k;
    el.innerHTML = `<i class="aubg"></i><i class="auli"></i><button class="x" aria-label="關閉">×</button><div class="aus"></div><div class="auh"><div><h2 class="br">拍賣會</h2><span class="aut"></span></div><div class="aul"></div></div><div class="aur glass"><div class="auf"></div><div class="aub"></div></div>`;
    liveN = R.auNow(d, now); el.className = 'on'; SFX.gong(); all(); clearInterval(timer); timer = setInterval(tick, 250);
  }
  function close() { el.classList.remove('on'); clearInterval(timer); gen++; setTimeout(() => { if (!isOn()) el.innerHTML = ''; }, 260); const s = R.auState(doc(), ZL.now()); if (s !== 'live' && N.dropAu) N.dropAu(); pill(); }

  /* ---------- 畫面 ---------- */
  const left = L => Math.max(0, (L.e - ZL.now()) / 1000);
  function stage() {
    const d = doc(), L = d.l[cur], st = R.auLot(L, ZL.now()) === 'soon' ? 'wait' : 'live', b = top(cur), me = b && b.u === uid(), end = !!L.x && at(cur) >= cnt(L), c = L.k === 'gen' && ZL.CUTY[L.i];
    ZL.setHTML(el.querySelector('.aus'), `<div class="aua ${L.k}${L.k === 'gen' && c == null ? ' po' : ''}" style="--q:${QN[(L.got || L).q]}">${L.k === 'gen' ? `<i style="background-image:url(${big(L)})${c != null ? `;background-position:50% ${c}%` : ''}"></i>` : `<i class="ray"></i><img src="${big(L)}" alt="">`}</div>
      <div class="aun"><h3 class="${ZL.br(nm(L)).trim()}" style="color:${QN[(L.got || L).q]}">${L.k === 'item' ? L.n.split('、').join('<br>') : nm(L)}</h3><p>${sub(L)}</p></div>
      <div class="aup${me ? ' me' : ''}${end ? ' end' : ''}"><small>${st === 'wait' || !b ? '底價' : end ? '成交價' : '目前最高'}</small><b><img src="assets/item/coin.webp" alt="">${fmt(b ? b.v : L.p)}</b>${b ? `<span>${face(b)}${me ? (end ? '你標到了' : '你領先') : esc(b.a) + (end ? ' 標走了' : ' 領先')}</span>` : `<span class="no">${end ? '沒有人出價' : st === 'wait' ? `${R.hm(L.s)} 開拍` : '還沒有人出價'}</span>`}</div>`);
  }
  function lots() {
    const d = doc(), now = ZL.now();
    const w = el.querySelector('.aul'); w.classList.toggle('n5', d.l.filter(x => !x.bx).length + d.l.some(x => x.bx) > 4);
    const lb = d.l.filter(x => x.bx).pop(); ZL.setHTML(w, d.l.map((L, i) => [L, i]).filter(([L]) => !L.bx || L === lb).sort((x, y) => (y[0].sp || 0) - (x[0].sp || 0)).map(([L, i]) => { const b = L.b, me = b && b.u === uid(), st = R.auLot(L, now); return `<button class="${i === cur ? 'on ' : ''}${st}${me ? ' me' : ''}${L.sp ? ' sp' : ''}" data-l="${i}" style="--q:${QN[L.q]}"><i class="${L.k}" style="background-image:url(${thumb(L)})"></i><span><b>${R.hm(L.s)}</b><em>${st === 'live' ? '開拍' : st === 'end' ? (me ? '得標' : b ? '成交' : '流標') : '等待'}</em></span><small>${st === 'end' && b ? num(b.v) : nm(L).split('、')[0]}</small><u></u></button>`; }).join(''));
    return now;
  }
  function feed() {
    const L = doc().l[cur], k = cnt(L) - at(cur), l = (L.h || []).slice(k), st = R.auLot(L, ZL.now()) === 'soon' ? 'wait' : 'live';
    ZL.setHTML(el.querySelector('.auf'), l.length ? l.map((e, i) => `${e.q ? `<div class="auq">${ZL.lordI(e.q.u)}<p><b>${esc(e.q.a)}</b>放棄了<em>「${esc(e.q.x)}」</em></p></div>` : ''}<div class="${i ? '' : 'nw'}${e.u === uid() ? ' me' : ''}">${face(e)}<p><b>${e.u === uid() ? '你' : esc(e.a)}</b>出 <u>${fmt(e.v)}</u>${e.x ? `<em>「${esc(e.x)}」</em>` : ''}</p></div>`).join('')
      : st === 'wait' ? `<p class="hp"><b>${R.hm(L.s)} 開拍，${R.hm(L.e)} 落槌</b>出價先扣錢，被超過馬上全部退回<br>${L.bx ? '盲盒限時開拍，不算在一晚一件裡' : L.sp ? '今天限定，不算在一晚一件裡' : '一個晚上只能標一件'}${(ZL.Net.meta || {}).noai ? '' : '<br>諸侯也會來搶'}</p>` : '<p class="hp">還沒有人出價，用底價就能領先</p>');
  }
  /** 三個出價按鈕：剛好超過、多一點、多很多。按第一下變成確認，再按一下才真的出 */
  const nice = v => { const s = v >= 1e4 ? 100 : v >= 1e3 ? 50 : 10; return Math.ceil(v / s) * s; }, asks = L => { const m = R.auMin(L); return [m, nice(m * 1.18), nice(m * 1.45)]; };
  function bar() {
    const d = doc(), L = d.l[cur], v = V(), st = R.auState(d, ZL.now()), lead = R.auLead(d, uid(), L.sp), bx = el.querySelector('.aub'), purse = `<div class="aum">你的銅幣<b><img src="assets/item/coin.webp" alt="">${fmt(v.coin || 0)}</b></div>`;
    if (!R.auOpen(v)) return ZL.setHTML(bx, `<p class="tp">通過百戰試煉第 ${A.open} 關，就能進場出價</p>`);
    if (st === 'over') { const t = R.auLots(R.day(ZL.now() + 24 * HOUR)); return ZL.setHTML(bx, `<div class="aumo"><b>明晚 ${R.hm(t.t0)}</b>${t.l.map(x => `<span style="--q:${QN[x.q]}"><i class="${x.k}" style="background-image:url(${thumb(x)})"></i>${x.n.split('、')[0]}</span>`).join('')}</div>`); }
    if (L.x) return ZL.setHTML(bx, `${purse}<p class="tp">這件已經落槌，看下一場</p>`);
    if (R.auLot(L, ZL.now()) === 'soon') return ZL.setHTML(bx, `${purse}<p class="tp">先把錢準備好，<b data-au="t">${ZL.fmtT((L.s - ZL.now()) / 1000)}</b> 後開拍</p>`);
    if (lead === cur) return ZL.setHTML(bx, `${purse}<p class="tp ok">你領先中。撐到落槌就是你的</p>`);
    if (lead >= 0) return ZL.setHTML(bx, `${purse}<p class="tp">你正在搶「${d.l[lead].n.split('、')[0]}」，一晚只能標一件</p>`);
    const l = asks(L); if (arm != null && (arm.i !== cur || !l.includes(arm.v))) arm = null;
    ZL.setHTML(bx, `${purse}<div class="ab3">${l.map((x, i) => `<button class="btn ${arm && arm.v === x ? 'red' : i ? 'ghost' : 'gold'}" data-v="${x}" ${busy || (v.coin || 0) < x ? 'disabled' : ''}>${arm && arm.v === x ? '確定出價' : `出 ${num(x)}`}</button>`).join('')}</div>`);
  }
  const all = () => { stage(); lots(); feed(); bar(); clock(); };
  function clock() {
    const d = doc(), L = d.l[cur], now = ZL.now(), st = R.auLot(L, now), t = el.querySelector('.aut'), s = left(L), hot = st === 'live' && s <= 20;
    d.l.forEach((q, i) => { const u = el.querySelector(`.aul [data-l="${i}"] u`); if (u) u.style.width = R.auLot(q, now) === 'live' ? Math.max(0, Math.min(100, (q.e - now) / (q.z - q.s) * 100)).toFixed(1) + '%' : '0'; });
    t.classList.toggle('hot', hot); const x = st === 'soon' ? `${R.hm(L.s)} 開拍` : L.x ? '已落槌' : s > 0 ? `落槌 ${ZL.fmtT(s)}` : '落槌中'; if (t.textContent !== x) { t.textContent = x; if (hot && s > 0) { SFX.drum(); t.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 260 }); } }
    const w = el.querySelector('[data-au=t]'); if (w) w.textContent = ZL.fmtT((L.s - now) / 1000);
  }
  let st0 = '', liveN = null;
  function tick() {
    if (!isOn()) { clearInterval(timer); return; } const d = doc(), now = ZL.now(), s = R.auState(d, now) + d.l.map(L => (L.x ? 'x' : R.auLot(L, now))).join(); { const k = R.auNow(d, now); if (k >= 0 && k !== liveN) { const was = liveN; liveN = k; if (was != null && was >= 0 && d.l[cur].x) { cur = k; shown[k] = cnt(d.l[k]); SFX.gong(); } } } if (s !== st0) { st0 = s; all(); } else clock();
    // 時間到了還沒結帳：請伺服器落槌（大家錯開一點點，免得同時叫）
    d.l.forEach((L, i) => { if (!L.x && now >= L.e + 300 && !asked[i]) { asked[i] = 1; setTimeout(() => { if (!doc().l[i].x) N.call('auEnd').catch(() => {}).then(() => { setTimeout(() => { asked[i] = 0; }, 5000); }); }, Math.random() * 900); } });
    if (N.mode !== 'live' && now > d.t0 && (tick.n = (tick.n || 0) + 1) % 14 === 0) N.demoAuTick();
  }

  /* ---------- 演出：新的一筆出價 ---------- */
  function play(i) {
    const g = gen; queue = queue.then(async () => {
      while (g === gen && isOn() && i === cur && at(i) < cnt(doc().l[i])) {
        const was = top(i), miss = cnt(doc().l[i]) - at(i); shown[i] = miss > 4 ? cnt(doc().l[i]) - 3 : at(i) + 1; const e = top(i); stage(); feed(); lots();
        const p = el.querySelector('.aup'), [x, y] = ZL.stagePos(p.querySelector('b')); p.querySelector('b').animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.2,1.4,.4,1)' }); SFX.clang(); FX.spark(x, y, e.u === uid() ? 44 : 22, '255,214,120', [3, 11]);
        if (was && was.u === uid() && e.u !== uid()) { SFX.bad(); el.classList.remove('out'); void el.offsetWidth; el.classList.add('out'); if (navigator.vibrate) navigator.vibrate(60); }
        if (e.x) bubble(e.u, e.a, e.x); else if (e.q) bubble(e.q.u, e.q.a, e.q.x, 1); await wait(e.x || e.q ? 1300 : 700);
      }
      if (g === gen && isOn()) { bar(); if (doc().l[i].x) hammer(i); }
    });
  }
  function bubble(u, a, x, no) { el.querySelectorAll('.aubb').forEach(b => b.remove()); const b = document.createElement('div'); b.className = 'aubb' + (no ? ' no' : ''); b.innerHTML = `${ZL.lordI(u)}<p><b>${esc(a)}${no ? ' 放棄了' : ''}</b>${esc(x)}</p>`; el.appendChild(b); setTimeout(() => { b.classList.add('bye'); setTimeout(() => b.remove(), 300); }, 2300); }
  /** 落槌 */
  const done = {};
  function hammer(i) {
    const d = doc(), L = d.l[i], key = d.day + i + (L.bx ? '-' + L.s : ''); if (!L.x || done[key] || !isOn()) return; done[key] = 1; all(); if (!L.b) { SFX.whoosh(.4); return; }
    const me = L.b.u === uid(), h = document.createElement('div'); h.className = 'auhm'; h.innerHTML = '<b class="br">成交</b>'; el.querySelector('.aus').appendChild(h); SFX.whoosh(.4);
    setTimeout(() => { if (!h.isConnected) return; const [x, y] = ZL.stagePos(h); SFX.boom(); setTimeout(() => SFX.gong(), 130); FX.shake = 14; ZL.pop(x, y, 110, '255,205,105', { k: 1.05 }); }, 300);
    if (me) setTimeout(() => prize(L), 1500); setTimeout(() => { if (!isOn()) return; const k = R.auNow(doc(), ZL.now()); if (k >= 0 && !me) { cur = k; shown[k] = cnt(doc().l[k]); all(); } }, 3600);
  }
  const foe = L => { const z = R.auRival(L); return z ? `。${z.a}盯上你了` : ''; }, wonKey = L => N.au.day + (L.bx ? 'bx' + L.s : (L.sp ? 'sp' : '') + L.i);
  /** 得標：武將用金卡登場，其他的用落章 */
  async function prize(L) {
    const k = wonKey(L); if (mineSeen.includes(k)) return; mineSeen += k; try { localStorage.setItem('zl-auw-' + uid(), k); } catch (e) {}
    if (L.bx) { const g = L.got || { n: '神秘盲盒', q: 3, d: '' }; await ZL.stamp({ img: big(L), n: g.n, d: `盲盒打開是「${g.n}」。${g.d}。你花了 ${fmt(L.b.v)} 銅幣`, q: Math.min(5, g.q), rw: '', share: { hero: ZL.avatarOf(V()), title: '盲盒', sub: g.n, note: `${fmt(L.b.v)} 銅幣` } }); }
    else if (L.k === 'gen' && ZL.Burst.has(L.i)) await ZL.Burst(L.i, { note: `你用 ${fmt(L.b.v)} 銅幣標下${foe(L)}` });
    else await ZL.stamp({ img: L.k === 'gen' ? ZL.av(L.i) : big(L), n: L.n.split('、')[0], d: `${L.n.includes('、') ? '還有' + L.n.split('、').slice(1).join('、') + '。' : ''}你用 ${fmt(L.b.v)} 銅幣標下${foe(L)}`, q: L.q >= 5 ? 5 : L.q, rw: '', share: { hero: L.k === 'gen' ? L.i : ZL.avatarOf(V()), title: '得標', sub: L.n, note: `${fmt(L.b.v)} 銅幣` } });
  }

  /* ---------- 操作 ---------- */
  async function bid(v) {
    if (busy) return; busy = true; arm = null; bar(); const i = cur;
    try { const r = await N.call('bid', { i, v }); ZL.apply(); ZL.renderRes(); if (r && r.ai) setTimeout(() => ZL.toast(`${r.ai.a} 加到 ${fmt(r.ai.v)}，你的錢退回來了`), 1500); } catch (e) { SFX.bad(); ZL.toast(e.message || '出價失敗，再試一次'); }
    busy = false; if (isOn()) { play(i); bar(); }
  }
  el.addEventListener('click', e => {
    if (e.target.closest('.x')) { SFX.tap(); close(); return; }
    const l = e.target.closest('[data-l]'); if (l) { SFX.tap(); cur = +l.dataset.l; shown[cur] = cnt(doc().l[cur]); arm = null; el.querySelectorAll('.aubb,.auhm').forEach(b => b.remove()); all(); return; }
    const b = e.target.closest('[data-v]'); if (!b || b.disabled) return; const v = +b.dataset.v;
    if (arm && arm.v === v && arm.i === cur) { bid(v); return; } SFX.tap(); arm = { i: cur, v, t: Date.now() }; bar(); const a = arm; setTimeout(() => { if (arm === a) { arm = null; if (isOn()) bar(); } }, 3200);
  });

  /* ---------- 地圖上的入口、被超過的提醒 ---------- */
  const btn = document.createElement('button'); btn.id = 'auBtn'; btn.className = 'pill'; btn.style.display = 'none'; $('#mapL').appendChild(btn); btn.onclick = () => { SFX.tap(); open(); };
  let led = [];
  function pill() {
    const v = V(); if (!v) return; const d = doc(), now = ZL.now(), st = R.auState(d, now), lead = R.auLead(d, uid()), k = d.l[R.auNow(d, now)] || d.l.find(L => !L.x && now < L.e); btn.style.display = R.auOpen(v) && st !== 'over' ? '' : 'none'; btn.classList.toggle('hot', st === 'live');
    const sp = d.l.find(x => x.sp && !x.x && now < x.e), hold = lead >= 0 && !d.l[lead].x ? d.l[lead] : sp && sp.b && sp.b.u === uid() ? sp : null, L = hold || (sp && (st === 'live' || st === 'wait') ? sp : st === 'live' ? k || d.l[3] : d.l[0]);
    ZL.setHTML(btn, `<img src="${thumb(L)}" alt=""><b>${hold ? '拍賣 你領先' : L === sp ? `拍賣 ${L.n.replace('招募令 ', '招募令')}` : st === 'live' ? `拍賣 ${R.hm(L.e)} 落槌` : `拍賣 ${R.hm(d.t0)}`}</b>`);
    // 沒開著拍賣頁的時候被超過：跳一條，點地圖上的按鈕就能回去
    const mine = d.l.map((x, i) => (x.b && x.b.u === uid() ? i : -1)).filter(i => i >= 0), lost = led.find(i => !mine.includes(i) && d.l[i] && !d.l[i].x);
    if (lost != null && !isOn()) { SFX.bad(); ZL.toast(`${d.l[lost].b ? d.l[lost].b.a : '有人'} 超過你了，你的錢退回來了`); } led = mine;
    // 沒看到落槌的得標者：回到遊戲時補一次
    if (!isOn() && !document.body.classList.contains('battling') && !(ZL.Brief && ZL.Brief.busy()) && N.au) { let s = ''; try { s = localStorage.getItem('zl-auw-' + uid()) || ''; } catch (e) {} mineSeen += s; const w = d.l.find(q => q.x && q.b && q.b.u === uid() && !mineSeen.includes(wonKey(q))); if (w) prize(w); }
  }
  // 管理員臨時開的盲盒：伺服器在行軍那份資料裡留了記號，看到才去聽拍賣會
  N.on(w => { if ((w === 'live' || w === 'ready') && N.mode === 'live' && (N.live || {}).bx > ZL.now() - 60e3 && V()) N.watchAu(); });
  N.on(w => {
    if (w === 'ready' && V() && R.auOpen(V())) { const h = ((ZL.now() + 8 * HOUR) % (24 * HOUR)) / HOUR; if (h > ((R.auSp(R.day(ZL.now())) || { h: [A.h0] }).h[0]) - .1) N.watchAu(); }
    if (w !== 'au') { if (w === 'ready' || w === 'p') pill(); if (w === 'p' && isOn()) bar(); return; }
    pill(); if (!isOn()) return; lots(); const i = cur; if (at(i) < cnt(doc().l[i]) || doc().l[i].x) play(i); else { stage(); bar(); }
  });
  setInterval(() => { if (document.hidden || !V()) return; const d = doc(), now = ZL.now(); pill(); if (N.mode === 'live' && R.auOpen(V()) && now > d.t0 - 60e3 && !d.done) N.watchAu(); }, 15e3);
  /** 給「軍情」和行囊用 */
  const brief = () => { const v = V(); if (!v || !R.auOpen(v)) return null; const d = doc(), st = R.auState(d, ZL.now()), L = d.l[R.auNow(d, ZL.now())] || d.l[3]; return { st, img: thumb(L), n: L.n, all: d.l, t: R.hm(d.t0) }; };
  ZL.Auction = { open, close, brief, busy: isOn, thumb };
})();
