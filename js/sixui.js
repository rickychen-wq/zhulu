/* 六星的畫面：武將頁的升六星、六星突破，兵器衝六七星。規則在 six.js、會動的立繪在 live6.js */
(function () {
  const { $, fmt, short, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, G = R.GEAR, V = () => ZL.view, SK = ['atk', 'int', 'def', 'spd'], SN = ['武力', '智力', '統率', '速度'];
  const ic = id => `<img class="mi" src="assets/item/${id}.webp" alt="${R.ITEMS[id].n}">`, has = id => (V().bag || {})[id] || 0;
  /** 材料：有幾個／要幾個 */
  const need = (id, n, h) => `<span class="nd6${(h == null ? has(id) : h) < n ? ' no' : ''}">${ic(id)}<b>${R.ITEMS[id].n}</b><em>${h == null ? has(id) : h}/${n}</em></span>`;
  const coin = n => `<span class="nd6${(V().coin || 0) < n ? ' no' : ''}"><i class="coin"></i><b>銅幣</b><em>${short(n)}</em></span>`;
  const cost = c => Object.keys(c.bag || {}).map(k => need(k, c.bag[k])).join('') + (c.coin ? coin(c.coin) : '');
  const soul = s => `<span class="nd6${s.own + has('msoul') < R.S6_SOUL ? ' no' : ''}"><img class="mi" src="assets/ui/ic-soul.webp" alt=""><b>將魂</b><em>${Math.min(R.S6_SOUL, s.own)}/${R.S6_SOUL}</em></span>${s.ms && has('msoul') ? need('msoul', s.ms) : ''}`;
  const tmHTML = (id, lv, on) => { const T = R.TAC['tm_' + id]; return `<div class="tm6${on ? ' on' : ''}">${ZL.tacI('tm_' + id, { c: 'lgx' })}<div><b>天命「${T.n}」</b><p>${ZL.tacTx('tm_' + id, lv)}</p></div></div>`; };

  /* ================= 武將頁「突破」分頁 ================= */
  /** 五星滿階：升六星的入口；已經六星：六星的突破 */
  function block(id, g) {
    const up = g.up || 0; if (R.GEN[id].s !== 5 || !R.S6_ON && up < R.S6) return '';
    if (up >= R.S6) {
      const k = up - R.S6, top = up >= R.S6_TOP, c = R.S6_UP[k], ok = R.S6_ON && !top && !R.matLack(V(), c).length;
      return `<div class="blk six"><h5>六星突破 <span class="gems g6">${[0, 1, 2, 3, 4].map(i => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</span><button class="btn ${ok ? 'gold' : 'ghost'} sm" data-a="up6" ${ok ? '' : 'disabled'}>${top ? '滿階' : R.S6_ON ? '突破' : '還沒開放'}</button></h5><p>目前 ${k} 階，全屬性 +${Math.round(k * R.UP6_K * 100)}%${top ? '' : `；下一階 +${Math.round((k + 1) * R.UP6_K * 100)}%，天命也會變強`}</p>${top ? '' : `<div class="nds">${cost(c)}</div>`}</div>${tmHTML(id, R.S6_TL(up), 1)}`;
    }
    const s = R.ascendSay(V(), id), ready = up >= R.UP_MAX;
    return `<div class="blk six"><h5>升六星<button class="btn ${s.ok ? 'red' : 'ghost'} sm" data-a="asc" ${ready ? '' : 'disabled'}>${ready ? '升六星' : `先突破滿 ${R.UP_MAX} 階`}</button></h5><p>強很多，換成會動的新立繪，多一個「天命」。等級會從 1 重新練。</p>${ready ? `<div class="nds">${soul(s)}${cost(R.S6_COST)}</div>` : ''}</div>`;
  }
  const nums = (id, o) => { const g = V().gens[id], U = R.mkUnit(id, Object.assign({ lv: R.genLv(g.exp), up: g.up, pt: g.pt, troops: 1, gear: R.gearOf(V(), id) }, o), 0); return SK.map(k => Math.round(U[k])); };
  /** 升之前再問一次：會失去什麼、得到什麼，兩邊的數字都寫出來 */
  function ask(id) {
    const v = V(), g = v.gens[id], n = R.GEN[id].n, s = R.ascendSay(v, id), lv = R.genLv(g.exp), a = nums(id), b = nums(id, { lv: 1, up: 6, pt: [0, 0, 0, 0] }), c = nums(id, { lv: 50, up: 6, pt: lv >= 50 ? g.pt : (q => q.map((x, i) => (i === (q[1] > q[0] ? 1 : 0) ? 60 : i === 2 ? 40 : 0)))(R.GEN[id].st) }), t = (g.t || []).filter(Boolean).map(x => R.TAC[x].n), out = v.squads.some(q => q.st !== 'home' && q.g.includes(id));
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>${n}升六星</h3><div class="ask6"><div class="pv"><img src="assets/card/${id}-6.webp" alt=""><u>${'★'.repeat(6)}</u></div><div class="scy">
      <table><tr><th></th><th>現在<small>Lv${lv}</small></th><th>剛升上去<small>Lv1</small></th><th>練滿<small>Lv50，含屬性點</small></th></tr>${SN.map((x, i) => `<tr><td>${x}</td><td>${a[i]}</td><td class="${b[i] < a[i] ? 'bad' : 'good'}">${b[i]}</td><td class="good">${c[i]}</td></tr>`).join('')}</table>
      ${tmHTML(id, R.S6_TL(6), 1)}
      <div class="wrn6"><b>等級歸零</b>：Lv${lv} 變回 Lv1，屬性點也歸零重點${t.length ? `，裝著的「${t.join('」「')}」會先拆下來（戰法還在）` : ''}。剛升上去會先變弱，大約練到 Lv25 追平。</div></div></div>
      <div class="row6"><div class="nds">${soul(s)}${cost(R.S6_COST)}</div><button class="btn ghost" data-k="no">再想想</button><button class="btn red" data-k="ok" ${s.ok && !out ? '' : 'disabled'}>${out ? '出征中，回城再升' : s.ok ? '確定升六星' : s.why}</button></div>`, e => {
      const k = (e.target.closest('[data-k]') || {}).dataset; if (!k) return; if (k.k === 'no') { SFX.tap(); ZL.pickClose(); return; } if (e.target.closest('[disabled]')) return;
      N.call('ascend', { g: id }).then(() => { ZL.pickClose(); ZL.apply(); ZL.renderRes(); if (ZL.Gen) ZL.Gen.refresh(); const T = R.TAC['tm_' + id]; ZL.Burst(id, { aw: ZL.AWK[id] ? 1 : 0, rite: { asc: 1, tm: T.n, fx: R.tacText('tm_' + id, R.S6_TL(6)), next: { aw: 6, white: true, lv: 5, note: '天命，六星才有' } } }); }).catch(er => ZL.toast(er.message || '操作失敗'));
    });
  }
  function up6(id) { const a = nums(id); N.call('awaken', { g: id }).then(r => { ZL.apply(); ZL.renderRes(); if (ZL.Gen) ZL.Gen.refresh(); const b = nums(id); ZL.Burst(id, { aw: 6, rite: { six: 1, to: r.up - R.S6, st: SN.map((n, i) => [n, a[i], b[i]]) } }); }).catch(e => ZL.toast(e.message || '操作失敗')); }
  /** 武將頁的點擊。回傳 true＝處理掉了 */
  function click(a, id) { if (a === 'asc') { SFX.tap(); ask(id); } else if (a === 'up6') up6(id); else return false; return true; }

  /* ================= 兵器衝星 ================= */
  /* 精鋼（商道）：放幾箱進去，成功率多多少 */
  let jg = 0; const jgOn = () => R.nx && R.nx('trade') && R.whN(V(), 'jg') > 0, jgBar = () => { if (!jgOn()) { jg = 0; return ''; } const h = R.whN(V(), 'jg'); jg = Math.min(jg, h); return `<div class="jgb"><img src="assets/good/jg.webp" alt=""><span>精鋼<small>有 ${h} 箱</small></span><button data-jg="-1">－</button><b>${jg}</b><button data-jg="1">＋</button><em>+${(R.steelK(V(), jg) * 100).toFixed(1)}%</em></div>`; };
  document.addEventListener('click', e => { const q = e.target.closest && e.target.closest('[data-jg]'); if (!q) return; e.stopPropagation(); SFX.tap(); jg = Math.max(0, Math.min(R.whN(V(), 'jg'), 60, jg + +q.dataset.jg)); const w = q.closest('.jgb'); if (w) w.outerHTML = jgBar(); }, true);
  /** 單件詳情下面那一條：機率、要什麼、按鈕 */
  function godBar(id) {
    const v = V(), it = v.gear[id], s = it.s || 1; if (!G[it.b].own || s < 5 || s >= R.STAR_TOP || (it.l || 0) < R.GEAR_LV) return ''; const c = R.GOD[s], why = R.godSay(v, id), food = R.godFood(v, id).length, rate = R.godRate(it), xt = v.xt || 0, bp = v.bp || 0;
    return `<div class="god"><div class="nds"><span class="nd6${food < c.eat ? ' no' : ''}"><img class="mi" src="assets/gear/${it.b}.webp" alt=""><b>同一把</b><em>${food}/${c.eat}</em></span>${c.bag ? cost({ bag: c.bag }) : ''}<span class="nd6${bp < c.bp ? ' no' : ''}">${ZL.bpI}<b>圖紙</b><em>${short(bp)}/${c.bp}</em></span><span class="nd6${xt < c.xt ? ' no' : ''}">${ZL.xtI}<b>玄鐵</b><em>${short(xt)}/${c.xt}</em></span>${coin(c.coin)}</div>${jgBar()}
      <div class="gr6"><div><b class="${rate >= .5 ? 'good' : rate >= .3 ? 'au' : 'bad'}">${Math.round(rate * 100)}%</b><small>${it.sf ? `失敗過 ${it.sf} 次` : '失敗材料會用掉，兵器不會壞'}　每失敗一次 +${Math.round(c.add * 100)}%</small></div>${food < c.eat ? `<button class="btn ghost" data-k="dup">再打一把</button>` : ''}<button class="btn red" data-k="god" ${why ? 'disabled' : ''}>衝${s === 5 ? '六' : '七'}星</button></div></div>`;
  }
  /** 神技、天威的說明。還沒到的寫幾星開 */
  function skills(b, s) {
    const B = G[b]; if (!B.own) return ''; const w = 'w6_' + B.own, k = 'w7_' + R.godKind(b), on6 = s >= 6, on7 = s >= 7;
    return `<div class="gsk${on6 ? ' on' : ''}"><b>神技「${R.TAC[w].n}」</b><span>${on7 ? '七星，效果更強' : on6 ? '六星' : '六星開啟，誰裝都有效'}</span><p>${ZL.tacTx(w, R.W6_LV(s || 6))}</p></div><div class="gsk k7${on7 ? ' on' : ''}"><b>天威「${R.TAC[k].n}」</b><span>${on7 ? '七星' : '七星開啟'}</span><p>${ZL.tacTx(k, 10)}</p></div>`;
  }
  let busy = false;
  /** 衝星的演出：敲三下，光越來越亮；成功換成新的樣子，失敗裂開 */
  async function god(id, back) {
    if (busy) return; busy = true; const it0 = JSON.parse(JSON.stringify(V().gear[id])), b = it0.b, s = it0.s, own = G[b].own, c = ZL.Live6 && ZL.Live6.has(own) ? ZL.Live6.color(own) : s === 5 ? '255,176,84' : '190,150,255', wait = ms => new Promise(r => setTimeout(r, ms)); let r, err;
    const el = document.createElement('div'); el.id = 'god6'; el.style.setProperty('--c', c); el.innerHTML = `<i class="ry"></i><i class="rg"></i><i class="rg b"></i><div class="ob"><img class="o1" src="${ZL.gImg(b, s, 1)}" ${s > 5 ? ZL.gFb(b, 1) : ''} alt=""><img class="o2" alt=""></div><i class="fl"></i><h2></h2><u></u><p></p><small>點一下繼續</small>`; $('#stage').appendChild(el); ZL.pickClose();
    const q = N.call('gearGod', jg ? { id, jg } : { id }).then(x => { r = x; new Image().src = ZL.gImg(b, x.s, 1); }, e => { err = e; }); SFX.swell(.9);
    for (let i = 0; i < 4; i++) { await wait(i ? 420 - i * 50 : 260); el.className = 'k' + (i + 1); SFX.anvil(i); if (i > 1) SFX.drum(); FX.shake = 5 + i * 4; FX.spark(...ZL.mid(), 26 + i * 26, '255,214,140', [4, 12 + i * 4], [.4, 1.1]); if (navigator.vibrate) navigator.vibrate(20 + i * 12); }
    await q; jg = 0; await wait(620); if (err) { el.remove(); busy = false; ZL.toast(err.message || '操作失敗'); back(); return; } ZL.apply(); ZL.renderRes(); const h = el.querySelector('h2'), p = el.querySelector('p');
    if (r.ok) { const o2 = el.querySelector('.o2'); o2.src = ZL.gImg(b, r.s, 1); await (o2.decode ? o2.decode().catch(() => { o2.src = `assets/gear/l/${b}.webp`; return o2.decode().catch(() => {}); }) : 0); el.className = 'ok s' + r.s; SFX.gong(); SFX.boom(); SFX.glass(); FX.shake = 30; const [mx, my] = ZL.mid(); FX.spark(mx * .64, my, 200, c, [6, 28], [.6, 1.7]); if (navigator.vibrate) navigator.vibrate([90, 40, 160]); h.textContent = r.s === 6 ? '六星' : '七星'; h.className = 'br'; el.querySelector('u').textContent = '★'.repeat(r.s); const w = R.TAC['w6_' + own]; p.innerHTML = `<b>${G[b].n}</b>${r.s === 6 ? `神技「${w.n}」：${R.tacText('w6_' + own, 8)}` : `天威「${R.TAC['w7_' + R.godKind(b)].n}」：${R.tacText('w7_' + R.godKind(b), 10)}`}`; setTimeout(() => SFX.chime(5), 500); }
    else { el.className = 'no'; SFX.bad(); SFX.glass(); FX.shake = 10; h.textContent = '差一點'; h.className = ''; p.innerHTML = `<b>${G[b].n}沒有壞</b>下次成功率 ${Math.round(r.rate * 100)}%`; }
    await wait(500); el.classList.add('nx'); await new Promise(z => el.addEventListener('click', z, { once: true })); SFX.tap(); el.classList.add('out'); setTimeout(() => el.remove(), 260); busy = false; back(); ZL.tick();
  }

  ZL.Six = { block, click, ask, godBar, skills, god, need };
})();
