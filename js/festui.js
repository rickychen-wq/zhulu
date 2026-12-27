/* 節慶活動的畫面：活動頁（福氣、造型、紅包）、開紅包的演出、地圖和主城上空的煙火 */
(function () {
  const { $, fmt, SFX, FX, SET } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, esc = ZL.esc, E = R.EV;
  let tab = 'fu', sel = '', busy = false, timer = 0, wish = 0;
  const WISH = ['恭喜發財', '新年快樂', '今晚一起打年獸', '贏了再發一包'];
  const el = document.createElement('div'); el.id = 'fest'; $('#stage').appendChild(el);
  const view = () => V() ? R.evView(V(), ZL.now()) : null, isOn = () => el.classList.contains('on');
  const left = e => { const x = R.greetNext(ZL.now()); if (x && x.t - ZL.now() < 864e5) return `${x.g.c}倒數 ${ZL.fmtT((x.t - ZL.now()) / 1000)}`; const s = Math.max(0, (R.evTime(e).to - ZL.now()) / 1000); return s > 86400 ? `還有 ${Math.floor(s / 86400)} 天 ${Math.floor(s % 86400 / 3600)} 小時` : `剩 ${ZL.fmtT(s)}`; };
  /** 頻道裡還可以搶的紅包 */
  const packs = () => ((N.chat || {}).m || []).filter(m => m.hb && ZL.now() - m.t < R.HB.ttl).reverse(), can = () => packs().filter(m => R.hbCan(m, N.uid, ZL.now()));

  /* ---------- 地圖上的按鈕 ---------- */
  const pill = document.createElement('button'); pill.id = 'evBtn'; pill.className = 'pill'; pill.style.display = 'none'; $('#mapL').appendChild(pill); pill.onclick = () => { SFX.tap(); open(); };
  function sync() { const x = view(); pill.style.display = x ? '' : 'none'; if (!x) return; const c = can().length, hot = x.due > 0 || c > 0; pill.classList.toggle('hot', hot); pill.classList.toggle('ic', !hot); pill.setAttribute('aria-label', '年獸來襲活動'); ZL.setHTML(pill, `<img src="assets/item/${c && !x.due ? 'hongbao' : 'baozhu'}.webp" alt=""><b>${x.due ? '福氣可領' : c ? '有紅包' : `福氣 ${fmt(x.fu)}`}</b>`); }

  /* ---------- 活動頁 ---------- */
  function open(t, id) {
    const x = view(); if (!x) { const n = R.evNext(ZL.now()); ZL.toast(n ? `年獸還沒來，${n.from.slice(5).replace('-', '/')} 開始` : '現在沒有活動'); if (!(t === 'skin' && Object.keys((V() || {}).skn || {}).length)) return; }
    if (t) tab = t; if (id) sel = id; if (!sel) sel = R.SKINS.find(g => V().gens[g] && !(V().skn || {})[g]) || R.SKINS[0];
    el.innerHTML = `<div class="bg"></div><div class="hd"><h2 class="br">年獸來襲</h2><span data-l="1"></span><div class="tabs"></div><button class="x" aria-label="關閉">×</button></div><div class="fl"></div><div class="fr2 glass"></div>`;
    el.className = 'on'; draw(); SFX.gong(); clearInterval(timer); timer = setInterval(() => { if (!isOn()) { clearInterval(timer); return; } const l = el.querySelector('[data-l]'), y = view(); if (l) l.textContent = y ? `${y.e.n}　${left(y.e)}` : ''; }, 1000);
  }
  function close() { el.classList.remove('on'); clearInterval(timer); setTimeout(() => { if (!isOn()) el.innerHTML = ''; }, 260); sync(); }
  const PIC = { fc: 'baozhu', hb: 'hongbao', horn: 'horn', tokens: 'token', coin: 'coin', tp: 'tp', bp: 'bp', xt: 'xt' };
  const bits = r => Object.keys(r).map(k => k === 'frame' ? `<span><img class="f" src="assets/fr/${r[k]}.webp" alt="頭像框"></span>` : `<span><img src="assets/item/${PIC[k]}.webp" alt=""><b>${r[k] >= 1000 ? ZL.short(r[k]) : r[k]}</b></span>`).join('');
  function draw() {
    if (!isOn()) return; const v = V(), x = view(), l = el.querySelector('[data-l]'); l.textContent = x ? `${x.e.n}　${left(x.e)}` : '活動已經結束';
    ZL.setHTML(el.querySelector('.tabs'), [['fu', '福氣', x && x.due], ['skin', '造型', (v.horn || 0) >= E.horn], ['hb', '紅包', can().length]].map(([k, n, d]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}${d ? '<i class="dt"></i>' : ''}</button>`).join(''));
    const L = el.querySelector('.fl'), B = el.querySelector('.fr2'); el.dataset.t = tab;
    if (tab === 'fu') {
      const live = R.bzLive(ZL.now()), top = B.querySelector('.fms'), y = top ? top.scrollLeft : -1, i = x ? x.got : 0, next = R.EV_MILE.find(m => m[0] > (x ? x.fu : 0)), prev = R.EV_MILE.filter(m => m[0] <= (x ? x.fu : 0)).pop();
      ZL.setHTML(L, `<img class="ny" src="assets/boss/nian-f.webp" alt=""><div class="cap"><b class="br">年獸</b><p>${live ? '已經闖到洛陽郊外了' : `每晚 ${R.BZ.h0}:00 闖進洛陽郊外`}</p><button class="btn red" data-a="boss">${live ? '去打年獸' : '看看牠怕什麼'}</button></div>`);
      ZL.setHTML(B, x ? `<div class="fu1"><div><small>福氣</small><b>${fmt(x.fu)}</b></div><div class="bar"><i style="width:${next ? (x.fu - (prev ? prev[0] : 0)) / (next[0] - (prev ? prev[0] : 0)) * 100 : 100}%"></i></div><span>${next ? `再 ${next[0] - x.fu} 拿下一個` : '全部拿到了'}</span><button class="btn ${x.due ? 'gold' : 'ghost'}" data-a="claim" ${x.due && !busy ? '' : 'disabled'}>${x.due ? `領取 ${x.due} 份` : '領取'}</button></div>
        <div class="fms">${R.EV_MILE.map(([n, r], k) => `<div class="fm ${k < i ? 'got' : x.fu >= n ? 'rdy' : ''}${r.horn || r.frame ? ' big' : ''}"><em>${fmt(n)}</em><div>${bits(r)}</div></div>`).join('')}</div>
        <div class="fw"><h5>平常玩就會有福氣和爆竹<span>今天 ${x.f}/${E.capFu}　<img src="assets/item/baozhu.webp" alt="爆竹">${x.b}/${E.capFc}</span></h5><div>${R.EV_WAY.map(([k, n]) => `<button data-w="${k}"><b>${n}</b><span>福氣 +${R.EV_GAIN[k][0]}${R.EV_GAIN[k][1] ? `　爆竹 +${R.EV_GAIN[k][1]}` : ''}</span></button>`).join('')}<button data-w="boss" class="hot"><b>打年獸</b><span>福氣 +${R.EV_GAIN.boss[0]}～${R.EV_GAIN.boss[0] + 50}</span></button></div></div>` : '<p class="none">活動已經結束，沒領完的獎勵下次再來</p>');
      const f = B.querySelector('.fms'); if (f) { if (y >= 0) f.scrollLeft = y; else { const c = f.children[Math.max(0, i - 1)]; if (c) f.scrollLeft = c.offsetLeft - 20; } }
    } else if (tab === 'skin') {
      const own = !!(v.skn || {})[sel], g = v.gens[sel], on = own && g && g.sk, h = v.horn || 0;
      ZL.setHTML(L, `<img class="sp" data-g="1" src="assets/splash/${sel}-n.webp" alt="" style="--fx:${ZL.SKN[sel][0]};--fy:${ZL.SKN[sel][1]}"><div class="cap"><b class="${ZL.br(R.SKIN_N[sel]).trim()}">${R.SKIN_N[sel]}</b><p>${R.GEN[sel].n}　新春造型</p>${!g ? '<button class="btn ghost" disabled>還沒有這位武將</button>' : own ? `<button class="btn ${on ? 'ghost' : 'gold'}" data-a="wear">${on ? '換回原本的樣子' : '換上'}</button>` : `<button class="btn ${h >= E.horn ? 'gold' : 'ghost'}" data-a="buy" ${h >= E.horn && x && !busy ? '' : 'disabled'}>${ZL.rw({ horn: E.horn })}換這一套</button>`}</div>`);
      ZL.setHTML(B, `<div class="sk1"><h5>年獸角 <img src="assets/item/horn.webp" alt=""><b>${h}</b></h5><span>${E.horn} 根換一套，永久擁有。福氣獎勵和打倒年獸都會給</span></div><div class="sks">${R.SKINS.map(k => `<button class="skc${k === sel ? ' on' : ''}${(v.skn || {})[k] ? ' own' : ''}${v.gens[k] ? '' : ' no'}" data-s="${k}"><img src="assets/card/${k}-n.webp" alt="" loading="lazy"><b>${R.GEN[k].n}</b>${(v.skn || {})[k] ? `<i>${v.gens[k] && v.gens[k].sk ? '穿著中' : '已擁有'}</i>` : ''}</button>`).join('')}</div>`);
    } else {
      const n = v.hb || 0, l2 = packs();
      ZL.setHTML(L, `<img class="ev" src="assets/ev/env0.webp" alt=""><div class="cap"><b class="n">${n}</b><p>手上的紅包</p><button class="btn ${n ? 'gold' : 'ghost'}" data-a="send" ${n && !busy ? '' : 'disabled'}>發到國家頻道</button></div>`);
      ZL.setHTML(B, `<div class="ws">${WISH.map((w, i) => `<button data-wi="${i}" class="${i === wish ? 'on' : ''}">${w}</button>`).join('')}</div><p class="tip3">一包 ${fmt(R.HB.v)} 銅幣，同國前 ${R.HB.n} 個人搶。抽到五星武將、打倒年獸、福氣獎勵都會送紅包；活動期間每天 ${R.HB.sys.join('、')} 點還有整點紅包。</p>
        <div class="hbl">${l2.length ? l2.slice(0, 12).map(m => row(m)).join('') : '<p class="none">現在沒有紅包可以搶</p>'}</div>`);
    }
    if (ZL.fades) ZL.fades();
  }
  const stat = m => { const h = m.hb, me = h.by.find(x => x[0] === N.uid), n = R.hbLeft(h); return me ? [`你搶到 ${fmt(me[2])}`, 'me'] : n <= 0 ? ['搶光了', 'no'] : ZL.now() - m.t > R.HB.ttl ? ['過期了', 'no'] : [`剩 ${n} 包`, 'go']; };
  const row = m => { const [t, c] = stat(m); return `<button class="hbr ${c}" data-hb="${m.hb.id}"><img src="assets/item/hongbao.webp" alt=""><span><b>${esc(m.a)}</b><small>${esc(m.x || '恭喜發財')}</small></span><em>${c === 'go' ? '搶' : ''}</em><i>${t}</i></button>`; };
  const GO = { win: () => ZL.go('map'), trial: () => ZL.go('trial'), arena: () => ZL.Trial.arena(), day: () => { ZL.go('trial'); setTimeout(() => ZL.Day.open(), 260); }, meet: () => { ZL.go('map'); setTimeout(() => $('#mtBtn').click(), 260); }, plot: () => ZL.go('map'), build: () => ZL.go('city'), donate: () => { ZL.go('map'); ZL.Rank.open('pol'); }, boss: () => { ZL.go('map'); ZL.Boss.open('weak'); } };
  const run = async (op, a, ok) => { if (busy) return; busy = true; draw(); try { const r = await N.call(op, a); ZL.apply(); ZL.renderRes(); busy = false; ok(r); } catch (e) { busy = false; ZL.toast(e.message || '操作失敗'); } draw(); sync(); };
  el.addEventListener('click', e => {
    if (e.target.closest('.x')) { SFX.tap(); close(); return; } const t = e.target.closest('[data-t]'); if (t && t !== el) { SFX.tap(); tab = t.dataset.t; draw(); return; }
    const w = e.target.closest('[data-w]'); if (w) { SFX.tap(); close(); GO[w.dataset.w](); return; } const s = e.target.closest('[data-s]'); if (s) { SFX.tap(); sel = s.dataset.s; draw(); return; }
    const wi = e.target.closest('[data-wi]'); if (wi) { SFX.tap(); wish = +wi.dataset.wi; draw(); return; } const h = e.target.closest('[data-hb]'); if (h) { SFX.tap(); pack(h.dataset.hb); return; }
    if (tab === 'skin' && e.target.closest('.fl') && !e.target.closest('button')) { ZL.Gal.open(sel, 'n'); return; }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const k = b.dataset.a; SFX.tap();
    if (k === 'boss') { close(); GO.boss(); } else if (k === 'claim') run('evClaim', {}, r => ZL.gain(r.got, { t: '福氣滿滿' }));
    else if (k === 'send') run('hbSend', { text: WISH[wish] }, () => { SFX.chime(4); ZL.toast('紅包發出去了，福氣 +10'); });
    else if (k === 'buy') { const id = sel; run('skin', { g: id, k: 'buy' }, () => ZL.Burst(id, { aw: 'n', lv: 5, white: true, note: `${R.SKIN_N[id]}，已經換上` })); }
    else if (k === 'wear') { const id = sel, on = !V().gens[id].sk; run('skin', { g: id, on }, () => { SFX.chime(4); if (on) ZL.Burst(id, { aw: 'n', lv: 5, white: true, note: R.SKIN_N[id] }); }); }
  });

  /* ---------- 開紅包 ---------- */
  const find = id => ((N.chat || {}).m || []).find(m => m.hb && m.hb.id === id);
  /** 誰搶了多少 */
  const lines = h => { const b = R.hbBest(h); return `<h5>${R.hbLeft(h) ? `${h.n} 包，還剩 ${R.hbLeft(h)} 包` : `${h.n} 包都搶光了`}</h5>${h.by.slice().reverse().map(x => `<div class="${x[0] === N.uid ? 'me' : ''}"><span>${esc(x[1])}</span>${b && b[0] === x[0] ? '<i>手氣最佳</i>' : ''}<b>${fmt(x[2])}</b></div>`).join('')}`; };
  function pack(id) {
    const m = find(id); if (!m) { ZL.toast('這包紅包已經不在了'); return; } document.querySelectorAll('#hbo').forEach(x => x.remove());
    const h = m.hb, me = h.by.find(x => x[0] === N.uid), go = R.hbCan(m, N.uid, ZL.now()), o = document.createElement('div'); o.id = 'hbo'; o.className = go ? 'wait' : 'open';
    o.innerHTML = `<div class="bk"></div><div class="hbx"><i class="ry"></i><img class="a" src="assets/ev/env0.webp" alt=""><img class="b" src="assets/ev/env1.webp" alt=""><div class="fm2"><b>${esc(m.a)}</b><span>${esc(m.x || '恭喜發財')}</span></div>${go ? '<button class="op br">開</button>' : ''}</div><div class="hbs glass"><div class="got">${me ? `<small>你搶到</small><b>${fmt(me[2])}</b><i class="coin"></i>` : go ? '' : `<p>${R.hbLeft(h) ? '這包過期了' : '手慢了，已經搶光'}</p>`}</div><div class="ls2">${lines(h)}</div><button class="btn gold" data-x="1">${go ? '等一下再搶' : '知道了'}</button></div>`;
    $('#stage').appendChild(o); SFX.whoosh(.4); let run1 = false; const off = () => { o.classList.add('out'); setTimeout(() => o.remove(), 260); };
    o.onclick = async e => {
      if (e.target.closest('.op') || (o.classList.contains('wait') && e.target.closest('.hbx'))) {
        if (run1) return; run1 = true; SFX.tap(); o.classList.add('shk'); SFX.swell(.5); const t0 = performance.now(); let r; try { r = await N.call('hbGrab', { id }); } catch (er) { o.classList.remove('shk'); ZL.toast(er.message || '沒搶到'); const m2 = find(id); if (m2) o.querySelector('.ls2').innerHTML = lines(m2.hb); o.classList.remove('wait'); o.classList.add('open'); o.querySelector('[data-x]').textContent = '知道了'; const p = o.querySelector('.op'); if (p) p.remove(); return; }
        await new Promise(q => setTimeout(q, Math.max(0, 620 - (performance.now() - t0)))); ZL.apply(); ZL.renderRes(); if (!o.isConnected) return; o.classList.remove('wait', 'shk'); o.classList.add('open', 'win'); const p = o.querySelector('.op'); if (p) p.remove(); o.querySelector('[data-x]').textContent = '收下';
        o.querySelector('.ls2').innerHTML = lines({ n: r.n, by: r.by }); const g = o.querySelector('.got'); g.innerHTML = `<small>${r.best ? '手氣最佳！你搶到' : '你搶到'}</small><b>0</b><i class="coin"></i>`; const nb = g.querySelector('b'), t1 = performance.now(); (function f(t) { const k = Math.min(1, Math.max(0, (t - t1) / 720)); nb.textContent = fmt(Math.round(r.v * (1 - Math.pow(1 - k, 3)))); if (k < 1 && o.isConnected) requestAnimationFrame(f); })(t1);
        const c = o.querySelector('.hbx').getBoundingClientRect(), [x, y] = ZL.stagePos ? ZL.stagePos(o.querySelector('.hbx')) : ZL.mid(); SFX.burst(5); setTimeout(() => SFX.gong(), 120); FX.shake = 14; ZL.pop(x, y - 40, 120, '255,206,96', { k: 1.05, up: 1 }); for (let i = 0; i < 3; i++) setTimeout(() => { if (o.isConnected) { SFX.chime(3 + i); FX.spark(x + (i - 1) * 60, y - 60, 40, i % 2 ? '255,120,90' : '255,220,130', [4, 15], [.6, 1.5], .22); } }, 160 + i * 170); if (isOn()) draw(); sync(); return;
      }
      if (e.target.closest('[data-x]') || e.target.classList.contains('bk')) { SFX.tap(); off(); }
    };
  }

  /* ---------- 煙火：活動期間的晚上，在地圖和主城的天空放；放著沒動就停，省電 ---------- */
  let act = Date.now(); document.addEventListener('pointerdown', () => { act = Date.now(); }, { capture: true, passive: true });
  const quiet = () => document.hidden || SET.fx === 'low' || !V() || Date.now() - act > 60e3 || !(ZL.page === 'map' || ZL.page === 'city') || /battling|pulling/.test(document.body.className) || document.querySelector('.ov.on,#fest.on,#boss.on,#auc.on,#rank.on,#fin,#hbo,#brief,#news,#ny,#gal,.res,#guide.on,#talk.on') || !R.evOn(ZL.now()) || !R.wxAt(ZL.now()).night;
  const night = () => ZL.FW.salvo($('#pg-' + ZL.page), Math.random() < .35 ? 3 : Math.random() < .6 ? 2 : 1, { a: ZL.page === 'map' ? [.16, .74, .2, .46] : [.2, .9, .16, .38] });
  (function loop() { setTimeout(() => { if (!quiet()) night(); loop(); }, 6000 + Math.random() * 6500); })();
  setInterval(() => { if (isOn() && !document.hidden && SET.fx !== 'low' && !document.querySelector('#hbo,#burst,#gain,#ny')) ZL.FW.salvo(el.querySelector('.bg'), 1, { a: [.08, .5, .16, .4], w: .15 + Math.random() * .1 }); }, 3400);

  /* ---------- 跨年：最後十秒倒數，零點放煙火、收賀禮 ---------- */
  let shown = '';      // 這次打開遊戲已經放過哪一天的，不要一直跳出來
  /** g：哪一個年節（沒給就是預覽）；t：零點的時間（沒給就直接賀年） */
  function newyear(g, t) {
    if ($('#ny')) return; const demo = !g; if (g) shown = g.d; if (demo) { g = (R.greetNext(ZL.now()) || { g: R.GREET[0] }).g; t = ZL.now() + 6400; }
    const o = document.createElement('div'); o.id = 'ny'; o.innerHTML = `<div class="bg"></div><div class="sky"></div><div class="cdn"></div><div class="tt"><b class="br">${[...g.t].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</b><span class="br">${g.y}</span><button class="btn gold">${demo ? '關閉預覽' : '收下賀禮'}</button></div>`;
    $('#stage').appendChild(o); document.body.classList.add('pulling'); if (ZL.Music) ZL.Music.dim(.3); ZL.FW.load([0, 1, 2, 3, 4, 5, 6, 7]); let n = 99, end = false, on = true;
    const go = () => { end = true; o.classList.add('go'); SFX.burst(5); SFX.gong(); FX.shake = 18; ZL.FW.grand(o.querySelector('.sky'), { s: 1, more: 1 }); setTimeout(() => SFX.chime(5), 700); let k = 0; const again = setInterval(() => { if (!on || !o.isConnected || document.hidden || ++k > 14) { clearInterval(again); return; } if (k > 3) ZL.FW.salvo(o.querySelector('.sky'), 2, { s: k % 2, a: [.08, .92, .16, .4] }); }, 2700); };
    const cd = () => { if (!o.isConnected || end) return; const left = t - ZL.now(); if (left <= 0) { o.querySelector('.cdn').innerHTML = ''; go(); return; } const k = Math.ceil(left / 1000); if (k !== n && k <= 10) { n = k; o.querySelector('.cdn').innerHTML = `<b class="br">${k}</b>`; if (k < 4) { SFX.boom(); FX.shake = 8; } else SFX.drum(); } setTimeout(cd, Math.max(20, Math.min(200, left % 1000 || 1000))); };
    if (t) cd(); else setTimeout(go, 260);
    const off = () => { on = false; o.classList.add('out'); document.body.classList.remove('pulling'); if (ZL.Music) ZL.Music.dim(1); setTimeout(() => o.remove(), 500); };
    o.onclick = async e => { if (!e.target.closest('button') || !end) return; SFX.tap(); if (demo) { off(); return; } e.target.disabled = true; try { const r = await N.call('evGreet'); ZL.apply(); ZL.renderRes(); off(); ZL.gain([r.got], { t: g.t }); } catch (er) { off(); ZL.toast(er.message || '晚一點再試'); } sync(); };
  }
  /** 年獸被打倒：牠縮成一團逃走，全城放煙火慶祝，點一下就跳過 */
  const gone = () => new Promise(ok => {
    const o = document.createElement('div'); o.id = 'ny'; o.className = 'go kill'; o.innerHTML = '<div class="bg"></div><div class="sky"></div><img class="run" src="assets/boss/nian-f.webp" alt=""><div class="tt"><b class="br">' + [...'年獸退散'].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('') + '</b></div>';
    $('#stage').appendChild(o); SFX.swell(.6); let done = false; const end = () => { if (done) return; done = true; o.classList.add('out'); setTimeout(() => o.remove(), 420); setTimeout(ok, 160); };
    setTimeout(() => { if (done) return; SFX.burst(5); SFX.gong(); FX.shake = 18; ZL.FW.grand(o.querySelector('.sky'), { s: 1, sp: .6 }); }, 700); setTimeout(() => { o.onclick = end; }, 900); setTimeout(end, 6200);
  });
  const calm = () => !!V() && V().land.length > 0 && !document.hidden && !/battling|pulling/.test(document.body.className) && !document.querySelector('#burst,#fall,#fin,#hbo,#ny,#gal,#news,#brief,#talk.on,#gift,#gain,#cash,.res,#guide.on');
  (function watch() {
    const now = ZL.now(), x = R.greetNext(now), g = R.greetAt(now), ms = x ? x.t - now : 9e9; if (x && ms < 10400 && ms > 1500 && calm()) newyear(x.g, x.t); else if (g && shown !== g.d && V() && V().gr !== g.d && calm()) newyear(g);
    setTimeout(watch, ms < 60e3 ? 500 : 15e3);
  })();

  N.on(w => { if (w === 'p' || w === 'chat' || w === 'meta' || w === 'ready') { if (ZL.page === 'map') sync(); if (isOn() && !busy) draw(); } });
  setInterval(() => { if (ZL.page === 'map' && !document.hidden) sync(); }, 30e3);
  ZL.Fest = { open, close, sync, pack, stat, show: night, newyear, gone, on: () => !!view(), busy: isOn, need: () => { const x = view(); return !!x && (x.due > 0 || can().length > 0); } };
})();
