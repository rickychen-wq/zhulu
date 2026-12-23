/* 攻城畫面：城防條、集結（發起與加入）、破城演出、天下大事 */
(function () {
  const { $, A, fmt, fmtT, SFX, FX, SET } = ZL, R = window.ZLR, N = ZL.Net, F = f => ZL.FACTIONS[f];
  const now = () => ZL.now(), me = () => ZL.view, WK = '日一二三四五六';
  const FLAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M6 21V3.5"/><path d="M6 4.5c4-2 7 2 12 0v8c-5 2-8-2-12 0" fill="currentColor" fill-opacity=".35"/></svg>';
  /** 「今天 20:00」「週六 20:30」 */
  const when = t => { const d = new Date(t + 288e5), a = Math.floor((t + 288e5) / 864e5), b = Math.floor((now() + 288e5) / 864e5); return `${a === b ? '今天' : a === b + 1 ? '明天' : '週' + WK[d.getUTCDay()]} ${R.hm(t)}`; };
  const mine = () => { const v = me(); return v ? R.rallies(N.live, v.fac, now()) : []; };
  const at = k => mine().find(x => x.k === k);
  const joined = x => !!x.us[N.uid];
  const bonus = n => Math.min(20, R.RALLY_MORALE * Math.max(0, n - 1));

  /* ---------- 格子卡片上的城防 ---------- */
  function cityHTML(t) {
    const lv = t.city.lv, mx = R.CITY_HP[lv], st = R.cityState(N.live, t.k, now()), hp = st ? st.hp : mx, open = R.siegeOpen(now(), N.season(), lv), top = st ? Object.values(st.d).sort((a, b) => b.n - a.n).slice(0, 3) : [];
    return `<div class="cty"><div class="h"><b>城防</b><span>${hp} / ${mx}</span>${open ? '<em class="good">可以攻城</em>' : `<em>${when(R.siegeNext(now(), lv))} 開打</em>`}</div><div class="cbar"><i style="width:${hp / mx * 100}%"></i></div>${top.length ? `<div class="ct3">${top.map(x => `<span style="--c:${F(x.f).color}">${ZL.esc(x.a)}<b>${x.n}</b></span>`).join('')}</div>` : ''}<p>打贏一場削一截，至少要 ${Math.ceil(1 / R.CITY_CAP[lv])} 場才會破。最後一擊的國家拿到城，出力的人都分獎勵</p></div>${decHTML(t)}`;
  }
  /** 國家號令：這座城是目標就說明加成；自己有權下令就給按鈕 */
  function decHTML(t) {
    const v = me(); if (!v) return ''; const d = R.decreeAt(N.live, v.fac, t.k, now());
    if (d) return `<div class="odb"><b>國家號令</b><span>${ZL.tit(d.r)}${ZL.esc(d.a)}　剩 ${fmtT((d.e - now()) / 1000)}</span><p>士氣 +${R.DEC.mor}、戰功 ${R.DEC.mr} 倍、城防傷害 +15%，打下來每人招募令 ×${R.DEC.tok}</p></div>`;
    const r = R.titleOf(N.meta, N.uid); if (!r || r > R.DEC.who) return ''; const no = R.decreeNo(N.meta, N.live, N.map, v, t, now());
    return `<button class="btn ghost odx" data-a="dec" ${no ? 'disabled' : ''}>${FLAG}${no || '發布國家號令：全軍攻打這裡'}</button>`;
  }

  /* ---------- 地圖左邊的集結卡片 ---------- */
  function cards() {
    const v = me(), d = v && R.decree(N.live, v.fac, now());
    return (d ? `<button class="mc ra od" data-od="${d.to.join()}"><i class="rf" style="--c:${F(v.fac).color}"><img src="assets/ui/emb-${v.fac}.webp" alt=""></i><div><div class="h"><b>攻打${d.n}</b><span>${fmtT((d.e - now()) / 1000)}</span></div><div class="s">國家號令</div></div><em>前往</em></button>` : '') + mine().slice(0, 3).map(x => `<button class="mc ra${joined(x) ? ' in' : ''}" data-ra="${x.id}"><i class="rf" style="--c:${F(x.f).color}">${FLAG}</i><div><div class="h"><b>集結 ${x.nm}</b><span>${fmtT((x.t - now()) / 1000)}</span></div><div class="s">${ZL.esc(x.a)} · ${x.n} 隊${x.n > 1 ? ` · 士氣 +${bonus(x.n)}` : ''}</div></div><em>${joined(x) ? '已加入' : '加入'}</em></button>`).join('');
  }
  /** 出征視窗最上面：單獨出征／發起集結／加入集結 */
  function modeHTML(t, d) {
    const x = at(t.k); if (!x && !R.canRally(me(), N.map, t, t.k)) return '';
    if (x) return `<div class="gmode ram"><button data-rm="join" class="${d.ra ? 'on' : ''}"><i class="rf" style="--c:${F(x.f).color}">${FLAG}</i><b>加入集結</b><span>${ZL.esc(x.a)} 號召 · ${x.n} 隊 · ${fmtT((x.t - now()) / 1000)} 後一起到</span></button><button data-rm="solo" class="ni ${d.ra ? '' : 'on'}"><b>自己打</b><span>不等別人，現在就去</span></button></div>`;
    return `<div class="gmode ram"><button data-rm="solo" class="ni ${d.mk ? '' : 'on'}"><b>自己打</b><span>現在就出發</span></button><button data-rm="new" class="${d.mk ? 'on' : ''}"><i class="rf">${FLAG}</i><b>發起集結</b><span>等同國的人，一起到</span></button></div>${d.mk ? `<div class="rmin"><span>幾分鐘後抵達</span>${R.RALLY_MIN.map(m => `<button data-min="${m}" class="${d.min === m ? 'on' : ''}">${m} 分</button>`).join('')}</div><p class="hint2">每多一隊，士氣 +${R.RALLY_MORALE}、對城牆的傷害 +10%。同國的人不用挨著目標也能加入，附近的諸侯會來幫忙</p>` : ''}`;
  }

  /* ---------- 破城演出 ---------- */
  let playing = false; const queue = [];
  function fall(r) { queue.push(r); if (!playing) next(); }
  async function next() {
    const r = queue.shift(); if (!r) { playing = false; return; } playing = true;
    while (document.body.classList.contains('battling') || $('#burst') || $('#news') || $('#gacha').style.display === 'block') await new Promise(x => setTimeout(x, 600));
    await scene(r); next();
  }
  /** 結盟：兩面國徽撞在一起；背盟：國徽從中間裂開 */
  function treaty(e) {
    return new Promise(done => {
      const bad = e.k === 'unpact', A = F(e.f), B = F(e.g), m = me() || {}, us = m.fac === e.f || m.fac === e.g, el = document.createElement('div'), [cx, cy] = ZL.mid(), P = R.PACT; el.id = 'pfx'; el.className = bad ? 'bad' : ''; el.style.cssText = `--a:${A.rgb};--b:${B.rgb}`;
      const line = !bad ? (us ? `24 小時互不侵犯，一起對付${F(e.c).full}` : m.fac === e.c ? '他們聯手對付我們了！撐過 24 小時' : `一起對付${F(e.c).full}`) : m.fac === e.g ? `我們上下同仇敵愾，打他們士氣 +${P.bad}` : m.fac === e.f ? `8 小時內我們打人士氣 -${P.bad}` : '他們拆夥了，機會來了';
      el.innerHTML = `<i class="pry"></i><div class="ems"><img class="l" src="assets/ui/emb-${e.f}.webp" alt=""><img class="r" src="assets/ui/emb-${e.g}.webp" alt=""><i class="crk"></i></div><h2 class="br">${bad ? '背盟' : '結盟'}</h2><b>${bad ? `${A.full}${e.a ? ' ' + ZL.esc(e.a) : ''} 撕毀和${B.full}的盟約` : `${A.full} × ${B.full}`}</b><p>${line}</p>`;
      $('#stage').appendChild(el); SFX.gong(); let end = 0; const off = () => { if (end) return; end = 1; el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 320); };
      setTimeout(() => { if (end) return; SFX.boom(); FX.shake = bad ? 20 : 15; if (bad) ZL.pop(cx, cy - 40, 150, '255,80,50', { k: 1.35 }); else { ZL.pop(cx, cy - 40, 80, '255,205,105', { k: 1.25 }); FX.spark(cx, cy - 40, 80, A.rgb, [5, 18]); FX.spark(cx, cy - 40, 80, B.rgb, [5, 18]); FX.spark(cx, cy - 40, 50, '255,226,150', [3, 12]); } }, bad ? 620 : 430);
      setTimeout(() => { el.onclick = () => { SFX.tap(); off(); }; }, 900); setTimeout(off, 4600);
    });
  }
  function scene(r) {
    if (r.k) return treaty(r);
    return new Promise(done => {
      const f = F(r.f), my = me(), won = my && r.f === my.fac, el = document.createElement('div'); el.id = 'fall'; if (ZL.Vx) ZL.Vx.warm(['zhouyu']); el.style.cssText = `--f:${f.rgb};--fc:${f.color}`;
      el.innerHTML = `<div class="bk"></div><div class="pic" style="background-image:url(assets/ui/fall-${r.clv === 3 ? 2 : 1}.webp)"></div><div class="brh"></div><div class="scene"><div class="fxh"></div><div class="cy"><img src="assets/ui/city-${r.clv}.webp" alt=""><canvas width="620" height="620"></canvas></div>
        <div class="win"><img class="emb" src="assets/ui/emb-${r.f}.webp" alt=""><h2 class="br">${won ? '攻破' + r.name : r.name + '易主'}</h2><p>${f.full} <b>${ZL.esc(r.a)}</b> 打出最後一擊${r.old ? `，從${R.FAC_NAME[r.old.f]} ${ZL.esc(r.old.a)} 手中奪下` : ''}</p>
          <div class="bars">${r.top.map(x => `<div class="${x.u === N.uid ? 'me' : ''}"><span>${ZL.esc(x.a)}</span><i><u style="width:${x.pc}%;background:${F(x.f).color}"></u></i><b>${x.pc}%</b></div>`).join('')}</div>
          <div class="got"><span>你出了 ${r.pc}% 的力${r.win ? '' : '（別國拿下，獎勵減半）'}</span><div class="rw">${ZL.rw(r.got)}</div></div><button class="btn gold">收下</button></div></div><div class="wh"></div>`;
      $('#stage').appendChild(el); const cy = el.querySelector('.cy'), cv = cy.querySelector('canvas'), g = cv.getContext('2d'), wh = el.querySelector('.wh'); let fast = false, wk = [];
      const wait = ms => fast ? Promise.resolve() : new Promise(x => { const t = setTimeout(x, ms); wk.push(() => { clearTimeout(t); x(); }); });
      const close = () => { SFX.tap(); el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 320); };
      let br = null; el.onclick = e => { if (e.target.closest('.btn')) { if (br) br.end(); return close(); } if (!fast && !el.classList.contains('open')) { fast = true; if (br) br.skip(); wk.splice(0).forEach(x => x()); } };
      // 城牆的裂痕：從底下往上長
      const L = Array.from({ length: 15 }, (_, i) => { const p = [[90 + i * 31 + Math.random() * 24, 560]]; let a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9; for (let j = 0; j < 11; j++) { const q = p[p.length - 1]; a += (Math.random() - 0.5) * 0.9; p.push([q[0] + Math.cos(a) * 36, q[1] + Math.sin(a) * 40]); } return p; });
      const crack = k => { g.clearRect(0, 0, 620, 620); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; for (const [w, c] of [[9, 'rgba(255,90,20,.35)'], [3, 'rgba(255,190,90,.95)']]) { g.strokeStyle = c; g.lineWidth = w; for (const p of L) { const n = Math.floor(p.length * k); if (n < 2) continue; g.beginPath(); p.slice(0, n).forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](v[0], v[1])); g.stroke(); } } g.globalCompositeOperation = 'destination-in'; g.drawImage(cy.querySelector('img'), 0, 0, 620, 620); g.globalCompositeOperation = 'source-over'; };
      (async () => {
        // 有 WebGL：城牆正面被砸到裂開、整面炸碎；沒有就用原本的樣式
        const bh = el.querySelector('.brh'), B = ZL.Breach && SET.fx !== 'low' && ZL.GL.ok() ? await Promise.race([ZL.Breach.load(r).catch(() => null), new Promise(x => setTimeout(() => x(null), 2500))]) : null; if (!el.isConnected) return; br = B && ZL.Breach.play(bh, B);
        if (br) {
          cy.style.display = 'none'; await Promise.race([br.blow, new Promise(x => wk.push(x))]); el.querySelector('.pic').style.opacity = 1; await new Promise(x => setTimeout(x, fast ? 420 : 980)); if (!el.isConnected) { br.end(); return; } el.classList.add('open'); SFX.gong(); setTimeout(() => { A(bh, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 }); setTimeout(() => br.end(), 520); }, 1500); return;
        }
        SFX.whoosh(0.8); A(cy, [{ opacity: 0, transform: 'scale(1.25)' }, { opacity: 1, transform: 'none' }], { duration: 520 }); await wait(620);
        for (const k of [0.35, 0.65, 1]) { crack(k); if (!fast) { SFX.drum(); SFX.boom(); FX.shake = 10 + k * 14; FX.spark(...ZL.sc(640, 430), 34, '255,170,90', [4, 15]); A(cy, [{ transform: 'translate(0,0)' }, { transform: 'translate(-9px,5px)' }, { transform: 'translate(8px,-3px)' }, { transform: 'none' }], { duration: 230 }); } await wait(k === 1 ? 480 : 520); }
        SFX.boom(); if (!fast) SFX.glass(); FX.shake = 30; FX.spark(...ZL.sc(640, 380), 190, '255,200,110', [7, 26], [0.6, 1.5]); FX.rise(...ZL.sc(640, 560), 70, '255,150,70', 300); A(wh, [{ opacity: 1 }, { opacity: 0 }], { duration: 520 });
        if (!fast && SET.fx !== 'low' && ZL.Sig) ZL.Sig.play('zhouyu', { host: el.querySelector('.fxh'), side: 0, from: [300, 400], to: [[640, 400]], sp: 0.7 });
        A(cy, [{ opacity: 1, transform: 'none', filter: 'brightness(2.4)' }, { opacity: 0.2, transform: 'translateY(90px) scale(1.16)', filter: 'brightness(.5)' }], { duration: 760 }); A(el.querySelector('.pic'), [{ opacity: 0, transform: 'scale(1.22)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 1500, easing: 'cubic-bezier(.1,.8,.2,1)' }); el.classList.add('open'); await wait(260); SFX.gong();
      })();
    });
  }

  /* ---------- 天下大事：不是自己參與的，用一條橫幅帶過 ---------- */
  let last = 0; const skey = () => 'zl-wlog-' + N.uid;
  const seenLog = () => { try { return +localStorage.getItem(skey()) || 0; } catch (e) { return 0; } }, markLog = t => { try { localStorage.setItem(skey(), t); } catch (e) {} };
  function ribbon(e) {
    if (document.body.classList.contains('battling')) return; document.querySelectorAll('#wrib').forEach(x => x.remove());
    const el = document.createElement('button'); el.id = 'wrib'; el.style.setProperty('--fc', F(e.f).color); el.innerHTML = `<b class="br">天下</b><span>${ZL.esc(R.logText(e))}</span>`; $('#stage').appendChild(el); SFX.gong();
    el.onclick = () => { SFX.tap(); el.remove(); if (e.at) { ZL.go('map'); ZL.Map.lookAt(...e.at, 1.2); } }; setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 6500);
  }
  function news() {
    const l = (N.meta && N.meta.log) || []; if (!l.length || !me()) return; const t = l[l.length - 1].t; if (!last) last = Math.max(seenLog(), now() - 6 * 3600e3);
    const f = l.filter(e => e.t > last && (e.k === 'fall' || e.k === 'boss' || e.k === 'auc' || e.k === 'pact' || e.k === 'unpact') && !(e.a && e.a === me().alias)); last = Math.max(last, t); markLog(last);
    // 自己有出力的會看到完整的破城演出，這裡就不重複
    const e = f.filter(x => !(x.top || []).some(y => y[0] === me().alias)).pop(); if (e && !ZL.Brief.busy() && !(e.k === 'auc' && ZL.Auction.busy())) setTimeout(() => (/pact/.test(e.k) ? fall(e) : ribbon(e)), 900);
  }
  N.on(w => { if (w === 'meta' || w === 'ready') setTimeout(news, 400); });
  /** 頻道裡的「天下」分頁 */
  function logHTML() { const l = ((N.meta && N.meta.log) || []).slice().reverse(); return l.length ? l.map(e => `<div class="wl"><i style="background:${F(e.f) ? F(e.f).color : '#999'}"></i><div><small>${when(e.t)}</small><p>${ZL.esc(R.logText(e))}</p></div></div>`).join('') : '<p class="none">還沒有大事發生。<br>第一座城會被誰打下來？</p>'; }
  ZL.Siege = { cityHTML, cards, modeHTML, at, mine, joined, fall, logHTML, when, bonus, FLAG };
})();
