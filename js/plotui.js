/* 錦囊介面：地圖左上角的錦囊袋、對敵方土地用計、軍師 */
(function () {
  const { $, fmtT, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view;
  const S = { fire: '一塊敵地停產 4 小時，駐軍折損 12%。雨天不能用，東風更準', lure: '把那塊地的駐軍騙回家，連埋伏也會走', borrow: '從對方倉庫借走一批資源，每種最多 1,500', feint: '派一支假部隊過去，對方會收到敵襲預警', shadow: '下一次攻打別人，對方不會收到預警。行軍慢 30%', empty: '2 小時內，偵查你的人會看到重兵把守' }; for (const k in S) R.PLOTS[k].s = S[k];
  /** 一張錦囊卡。o＝{ n 張數, btn 可以點, off 變暗, foot 底下那一行 } */
  const card = (id, o) => { const P = R.PLOTS[id], T = o.btn ? 'button' : 'div'; return `<${T} class="pcx${o.off ? ' off' : ''}" ${o.btn ? `data-c="${id}"` : ''}><div class="im" style="background-image:url(assets/plot/${id}.webp)">${o.n ? `<em>×${o.n}</em>` : ''}<b class="br">${P.n}</b></div><p>${P.s}</p>${o.foot || ''}</${T}>`; };
  const adv = () => { const v = V(), g = R.advisor(v); return `<div class="advr"><img src="${ZL.av(g)}" alt=""><span>軍師 <b>${R.GEN[g].n}</b>　智力 ${R.wit(v)}</span><button class="btn ghost sm" data-adv="1">換軍師</button></div>`; };
  function chooseAdv(back) {
    const v = V(), gs = Object.keys(v.gens).map(g => [g, (() => { const p = Object.assign({}, v, { adv: g }); return R.wit(p); })()]).sort((a, b) => b[1] - a[1]).slice(0, 24);
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>誰來當軍師？<small>智力越高，用計越容易成功，也越不容易中計</small></h3><div class="ggrid">${gs.map(([g, w]) => ZL.cardOf(g, { tag: '智 ' + w })).join('')}</div>`, e => { const c = e.target.closest('.card'); if (c) N.call('setAdv', { g: c.dataset.id }).then(() => { SFX.chime(3); ZL.apply(); back(); }).catch(er => ZL.toast(er.message)); });
  }
  /** 錦囊袋 */
  function bag() {
    const v = V(), n = (v.pl || {}).n || {}, ms = R.plotMs(v), left = ms && v.pl && v.pl.t ? v.pl.t + ms - ZL.now() : 0, st = [v.sh ? '<span class="g">暗度陳倉已備好：下次攻打不會被發現</span>' : '', v.em > ZL.now() ? `<span class="g">空城計生效中 ${fmtT((v.em - ZL.now()) / 1000)}</span>` : ''].join('');
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>錦囊 ${R.plotN(v)}/${R.PLOT_MAX}<small>${ms ? (R.plotN(v) >= R.PLOT_MAX ? '滿了，用掉才會寫新的' : `下一張 ${fmtT(Math.max(0, left) / 1000)}`) : '在主城蓋「軍機處」，就會慢慢寫出錦囊'}</small></h3>${adv()}${st ? `<div class="fxs">${st}</div>` : ''}<div class="pgr">${R.PLOT_IDS.map(id => { const k = n[id] || 0, me = R.PLOTS[id].to === 'me'; return card(id, { n: k, off: !k, foot: k ? (me ? `<button class="btn gold sm" data-use="${id}">使用</button>` : '<small class="au">在地圖點敵方的地，按「用計」</small>') : '' }); }).join('')}</div>`, e => {
      if (e.target.closest('[data-adv]')) { SFX.tap(); chooseAdv(bag); return; }
      const u = e.target.closest('[data-use]'); if (u) N.call('plot', { c: u.dataset.use }).then(() => { ZL.apply(); SFX.gong(); ZL.toast(u.dataset.use === 'shadow' ? '備好了。下一次攻打其他主公，對方不會收到預警' : '城門大開，2 小時內來偵查的人會看到重兵'); bag(); render(); }).catch(er => ZL.toast(er.message));
    });
  }
  /** 對一塊敵方的地用計 */
  function target(t, name) {
    const v = V(), n = (v.pl || {}).n || {}, k = R.key(t.c, t.r), now = ZL.now(), ids = R.PLOT_IDS.filter(id => R.PLOTS[id].to !== 'me' && n[id]);
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>對${name}用計<small>失敗會被對方知道是你做的</small></h3>${adv()}<div class="pgr">${ids.length ? ids.map(id => { const no = R.plotNo(v, N.map, id, k, now, N.season()), r = R.plotRate(v, id, null, { dist: R.hd(v.home, [t.c, t.r]), wx: R.wxAt(now).id }); return card(id, { n: n[id], btn: !no, off: !!no, foot: no ? `<small class="bad">${no}</small>` : `<small class="${r > .7 ? 'good' : r > .45 ? 'au' : 'bad'}">${r >= 1 ? '一定成功' : `成功率約 ${Math.round(r * 100)}%，對方軍師越聰明越低`}</small>` }); }).join('') : '<p class="none">現在沒有能對敵人用的錦囊</p>'}</div>`, e => {
      if (e.target.closest('[data-adv]')) { SFX.tap(); chooseAdv(() => target(t, name)); return; }
      const c = e.target.closest('[data-c]'); if (!c || c.disabled) return; c.disabled = true; const id = c.dataset.c;
      N.call('plot', { c: id, to: [t.c, t.r] }).then(r => { ZL.apply(); ZL.pickClose(); show(id, r, name); ZL.tick(); }).catch(er => { c.disabled = false; ZL.toast(er.message); });
    });
  }
  /** 結果：一張錦囊翻開 */
  function show(id, r, name) {
    const P = R.PLOTS[id], el = document.createElement('div'); el.className = 'plr3 ' + (r.ok ? 'ok' : 'no'); el.innerHTML = `<div class="cd3" style="background-image:url(assets/plot/${id}.webp)"><b class="br">${P.n}</b><em>${id === 'feint' ? '出發' : r.ok ? '得逞' : '被識破'}</em></div><p>${id === 'feint' ? `假部隊往${name}去了，對方已經收到敵襲預警` : ZL.esc(r.text || '')}</p>${r.got ? `<div class="rw" style="justify-content:center">${ZL.rw({ res: r.got })}</div>` : ''}`;
    $('#stage').appendChild(el); if (r.ok) { SFX.whoosh(0.4); setTimeout(() => { SFX.gong(); ZL.pop(...ZL.mid(), 70, { fire: '255,120,50', borrow: '255,205,105', empty: '120,190,255' }[id] || '176,120,255', { k: .95 }); }, 320); } else setTimeout(() => SFX.bad(), 320); const bye = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); }; el.onclick = bye; setTimeout(bye, 3200);
  }
  function render() { const v = V(), b = $('#plotBtn'); if (!v || !b) return; const n = R.plotN(v), on = n || (v.bld.strat || 0); b.style.display = on ? '' : 'none'; if (on) ZL.setHTML(b, `${ZL.plI}${n ? `<b>${n}</b>` : ''}${v.sh ? '<span class="good">暗度</span>' : ''}${v.em > ZL.now() ? '<span class="good">空城</span>' : ''}`); }
  $('#plotBtn').onclick = () => { SFX.tap(); bag(); };
  ZL.Plot = { bag, target, render, icon: id => `<i class="pi2c" style="background-image:url(assets/plot/${id}.webp)"></i>` };
})();
