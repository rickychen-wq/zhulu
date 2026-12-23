/* 奇遇：地圖上的驚嘆號、處理視窗、司南 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, TAU = Math.PI * 2;
  const FB = { refugee: 'story/s3', tomb: 'ch/4', caravan: 'bg-market', bridge: 'ch/4', horse: 'story/s3', chess: 'story/s8', well: 'story/s3', arena: 'story/s4', pigeon: 'story/s2', ore: 'ch/1', fire: 'ui/amb-scene', zither: 'story/s8', deserter: 'bg-camp', boat: 'ch/4', smith: 'bg-market', big: 'bg-hall' };
  const pic = k => ZL.art('mt', k) ? `assets/meet/${k}.webp` : `assets/${FB[k]}.webp`, pics = k => ZL.art('mt', k) ? `assets/meet/${k}-s.webp` : pic(k);
  const RN = ['大凶', '不成', '成了', '大吉'], RC = ['255,84,60', '170,178,196', '122,226,170', '255,214,120'], pc = x => Math.round(x * 100);
  const SAY = [['快走！快走！', '出大事了……', '別問，先跑。'], ['末將無能。', '差一點。', '下次一定行。'], ['辦好了。', '小事一件。', '沒讓主公失望。'], ['天助我也！', '比想的還順利。', '這次賺大了！']];
  const prize = r => ZL.rw(r) + (r.exp ? `<em class="xp">經驗 ${fmt(r.exp)}</em>` : '') + (r.pick ? `<em class="xp">${r.pick === 'mount' ? '一匹好馬' : '一件兵器'}</em>` : '');

  /* ---------- 地圖上的標記 ---------- */
  const lay = document.createElement('div'); lay.id = 'mtL'; $('#mapcv').after(lay);
  const pill = document.createElement('button'); pill.id = 'mtBtn'; pill.className = 'pill'; pill.style.display = 'none'; $('#mapL').appendChild(pill);
  let list = [], sig = '', proj = null;
  const left = () => { const v = V(); return v ? R.meets(v, ZL.now()).filter(x => x.done == null) : []; }, clue = () => (V().meet || {}).clue || 0, big = () => clue() >= R.MT_CLUE;
  function sync() {
    const v = V(); if (!v) return; const l = left(), s = l.map(x => x.id + x.k + x.at).join() + R.day(ZL.now());
    if (s !== sig) { sig = s; list = l; lay.innerHTML = l.map((x, i) => `<button class="mtm" data-i="${x.id}" style="--d:${i * 0.9}s" aria-label="奇遇：${R.MEETS[x.k].n}"><span style="background-image:url(${pics(x.k)})"></span><i></i></button>`).join(''); spot(); }
    pill.style.display = big() || l.length ? '' : 'none'; pill.classList.toggle('hot', big()); ZL.setHTML(pill, big() ? '<img src="assets/ui/tmap.webp" alt=""><b>藏寶圖</b>' : `<i class="mtx">!</i><b>${l.length}</b>`); pill.setAttribute('aria-label', `奇遇 ${l.length}`);
  }
  function spot() { if (!proj) return; const [f, W, H] = proj; [...lay.children].forEach((b, i) => { const x = list[i], [px, py] = f(...x.at), off = px < -40 || py < -10 || px > W + 40 || py > H + 80; b.style.display = off ? 'none' : ''; if (!off) b.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; }); }
  lay.addEventListener('click', e => { const b = e.target.closest('.mtm'); if (b) { SFX.tap(); open(b.dataset.i); } });
  pill.onclick = () => { SFX.tap(); if (big()) { open('big'); return; } const x = left()[0]; if (x) { ZL.Map.lookAt(...x.at, 1.15); setTimeout(() => open(x.id), 260); return; } ZL.toast(`下一批奇遇 ${R.hm(R.meetNext(ZL.now()))} 出現　線索 ${clue()}/${R.MT_CLUE}`); };

  /* ---------- 處理視窗 ---------- */
  const el = document.createElement('div'); el.id = 'meet'; $('#stage').insertBefore(el, $('#pick')); let cur = null, busy = false;
  const G = g => R.GEN[g], used = g => !cur.big && !!R.meetLog(V(), ZL.now()).g[g];
  /** 最適合的人：成功率最高；一樣高就派星等低的，把強的留給難的 */
  const rank = (st, tier) => { const v = V(); return Object.keys(v.gens).filter(g => !used(g)).map(g => [g, R.meetRate(v, g, st, tier)]).sort((a, b) => b[1] - a[1] || G(a[0]).s - G(b[0]).s || R.meetSt(v, a[0], st) - R.meetSt(v, b[0], st)).map(x => x[0]); };
  const ops = () => cur.big ? R.MT_BIG.map(s => [s[0], s[1], s[2], null]) : R.MEETS[cur.k].o;
  function open(id) {
    const v = V(); if (id === 'big') { if (!big()) return; cur = { big: 1, k: 'big', end: 0 }; } else { const x = left().find(q => q.id === id); if (!x) { ZL.toast('這件事已經過去了'); sync(); return; } cur = Object.assign({}, x); }
    if (!cur.big && !rank(0, 1).length) { ZL.toast('所有武將今天都派過了'); return; }
    if (cur.big && Object.keys(v.gens).length < 3) { ZL.toast('要有三位武將才能進去'); return; }
    cur.g = []; ops().forEach((o, i) => { cur.g[i] = rank(o[1], o[2]).find(g => !cur.big || !cur.g.includes(g)); }); busy = false; img('mt-plate'); img('mt-spoon'); draw(); el.classList.add('on'); SFX.whoosh(0.4);
  }
  function close() { el.classList.remove('on'); cur = null; busy = false; sync(); ZL.Quest.refresh(true); }
  function row(o, i) {
    const v = V(), g = cur.g[i], p = R.meetRate(v, g, o[1], o[2]), s = cur.st && cur.st[i];
    return `<div class="mo${s ? (s.res > 1 ? ' ok' : ' ng') : ''}" data-o="${i}"><div class="a"><b>${o[0]}</b><span class="rw">${cur.big ? `<em class="xp">考${R.MT_ST[o[1]]}</em>` : prize(R.meetRw(v, o[3], o[2], 1))}</span></div>
      <button class="gf" data-pk="${i}"><img src="${ZL.av(g)}" alt=""><span><b>${G(g).n}</b><small>${R.MT_ST[o[1]]} ${R.meetSt(v, g, o[1])}</small></span></button>
      <div class="pr ${p >= .7 ? 'hi' : p >= .45 ? 'md' : 'lo'}"><b>${pc(p)}</b><small>%</small></div>${cur.big ? `<i class="ck">${s ? (s.res > 1 ? '過' : '敗') : ''}</i>` : `<button class="btn gold" data-go="${i}">派去</button>`}</div>`;
  }
  function draw() {
    const T = cur.big ? { n: '藏寶圖', t: '線索拼成一張地圖。三關，派三個人。' } : R.MEETS[cur.k], c = clue();
    el.innerHTML = `<div class="pc"><i style="background-image:url(${pic(cur.k)})"></i></div><button class="x" aria-label="關閉">×</button><div class="tt"><h2 class="br">${T.n}</h2><p>${T.t}</p></div>
      <div class="rt"><div class="ops">${ops().map(row).join('')}</div><div class="ft">${cur.big ? '<span>過越多關，拿越多</span><button class="btn gold" data-big="1">進去</button>' : `<span class="mcl">線索 ${Array.from({ length: R.MT_CLUE }, (_, i) => `<i class="${i < c ? 'on' : ''}"></i>`).join('')}</span><span>${R.hm(cur.end) === '00:00' ? '今晚 24:00' : R.hm(cur.end)} 前有效</span>`}</div></div><div class="mcmp"><canvas></canvas><div class="mres"></div></div>`;
  }
  function choose(i) {
    const v = V(), o = ops()[i], l = Object.keys(v.gens).sort((a, b) => R.meetSt(v, b, o[1]) - R.meetSt(v, a, o[1]));
    ZL.pickOpen(`<button class="x" aria-label="關閉">×</button><h3>${o[0]}<small>看${R.MT_ST[o[1]]}${cur.big ? '' : '；每位武將一天只能派一次'}</small></h3><div class="ofg full">${l.map(g => { const u = used(g) || (cur.big && cur.g.includes(g) && cur.g[i] !== g); return `<button data-g="${g}" class="${g === cur.g[i] ? 'on' : ''}" ${u ? 'disabled' : ''}><img src="${ZL.av(g)}" alt=""><span><b>${G(g).n}</b><small>${R.MT_ST[o[1]]} <em>${R.meetSt(v, g, o[1])}</em>${u ? (cur.big ? ' · 另一關' : ' · 今天派過了') : ''}</small><small class="nx">成功率 ${pc(R.meetRate(v, g, o[1], o[2]))}%</small></span></button>`; }).join('')}</div>`,
      e => { if (e.target.closest('.x')) { SFX.tap(); ZL.pickClose(); return; } const b = e.target.closest('[data-g]'); if (!b || b.disabled) return; SFX.tap(); cur.g[i] = b.dataset.g; ZL.pickClose(); draw(); });
  }

  /* ---------- 司南 ---------- */
  const IM = {}; const img = n => { if (!ZL.art('ui', n)) return null; if (!IM[n]) { IM[n] = new Image(); IM[n].src = `assets/ui/${n}.webp`; } return IM[n].complete && IM[n].naturalWidth ? IM[n] : null; };
  const BR = '子丑寅卯辰巳午未申酉戌亥';
  /** 底盤：青銅方盤、圓形天池、一圈吉凶 */
  function plate(S, rate, base) {
    const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), m = S / 2, Rr = S * 0.445, im = img('mt-plate'); x.translate(m, m);
    if (im) x.drawImage(im, -m, -m, S, S);
    else {
      let g = x.createLinearGradient(-m, -m, m, m); g.addColorStop(0, '#6d5636'); g.addColorStop(.45, '#3a2c1b'); g.addColorStop(1, '#1d150d'); x.fillStyle = g; x.beginPath(); x.roundRect(-m + 3, -m + 3, S - 6, S - 6, S * .06); x.fill(); x.strokeStyle = 'rgba(240,205,140,.6)'; x.lineWidth = S * .006; x.stroke(); x.strokeStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.roundRect(-m + S * .025, -m + S * .025, S * .95, S * .95, S * .045); x.stroke();
      g = x.createRadialGradient(-m * .3, -m * .4, S * .02, 0, 0, Rr); g.addColorStop(0, '#5a4a33'); g.addColorStop(.55, '#2b2118'); g.addColorStop(1, '#120d09'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, Rr, 0, TAU); x.fill(); x.strokeStyle = 'rgba(244,212,150,.75)'; x.lineWidth = S * .007; x.stroke();
      x.strokeStyle = 'rgba(233,196,122,.28)'; x.lineWidth = S * .003; for (const q of [.3, .34, .235]) { x.beginPath(); x.arc(0, 0, S * q, 0, TAU); x.stroke(); }
      x.fillStyle = 'rgba(240,210,150,.62)'; x.font = `700 ${S * .034}px "Noto Serif TC",serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; [...BR].forEach((ch, i) => { x.save(); x.rotate(i * TAU / 12); x.fillText(ch, 0, -S * .268); x.restore(); });
    }
    // 吉凶的範圍：金＝大吉、綠＝成、灰＝不成、紅＝大凶
    const r = S * .392, z = [[0, rate * .16, 3], [rate * .16, rate, 2], [rate, .97, 1], [.97, 1, 0]]; x.save(); x.rotate(base - Math.PI / 2); x.lineCap = 'butt';
    x.strokeStyle = 'rgba(0,0,0,.72)'; x.lineWidth = S * .078; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke();
    for (const [a, b, k] of z) { if (b <= a) continue; x.strokeStyle = `rgba(${RC[k]},${k === 1 ? .3 : .92})`; x.lineWidth = S * .056; if (k !== 1) { x.shadowColor = `rgba(${RC[k]},.8)`; x.shadowBlur = S * .03; } x.beginPath(); x.arc(0, 0, r, a * TAU + .012, b * TAU - .012); x.stroke(); x.shadowBlur = 0; }
    x.restore(); x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = S * .003; for (let i = 0; i < 72; i++) { const a = i * TAU / 72, q = i % 6 ? .008 : 0; x.beginPath(); x.moveTo(Math.sin(a) * S * (.37 + q), -Math.cos(a) * S * (.37 + q)); x.lineTo(Math.sin(a) * S * .415, -Math.cos(a) * S * .415); x.stroke(); }
    return c;
  }
  /** 勺子：柄尖就是指針 */
  function spoon(x, S, a) {
    const im = img('mt-spoon'); x.save(); x.translate(S * .012, S * .02); x.rotate(a); x.globalAlpha = .45; x.fillStyle = '#000'; x.beginPath(); x.ellipse(0, 0, S * .115, S * .125, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-S * .03, -S * .08); x.lineTo(-S * .008, -S * .35); x.lineTo(S * .008, -S * .35); x.lineTo(S * .03, -S * .08); x.fill(); x.restore();
    x.save(); x.rotate(a);
    if (im) { x.drawImage(im, -S * .39, -S * .39, S * .78, S * .78); x.restore(); return; }
    let g = x.createLinearGradient(-S * .03, 0, S * .03, 0); g.addColorStop(0, '#0c0c10'); g.addColorStop(.42, '#77705f'); g.addColorStop(.58, '#2a2a30'); g.addColorStop(1, '#08080a'); x.fillStyle = g; x.beginPath(); x.moveTo(-S * .05, -S * .08); x.quadraticCurveTo(-S * .022, -S * .19, -S * .02, -S * .29); x.lineTo(0, -S * .366); x.lineTo(S * .02, -S * .29); x.quadraticCurveTo(S * .022, -S * .19, S * .05, -S * .08); x.closePath(); x.fill(); x.strokeStyle = 'rgba(240,205,140,.75)'; x.lineWidth = S * .003; x.stroke();
    x.fillStyle = '#ffdf96'; x.beginPath(); x.moveTo(-S * .02, -S * .3); x.lineTo(0, -S * .372); x.lineTo(S * .02, -S * .3); x.closePath(); x.fill();
    g = x.createRadialGradient(-S * .035, -S * .045, S * .01, 0, 0, S * .125); g.addColorStop(0, '#8b8576'); g.addColorStop(.28, '#3b3a40'); g.addColorStop(.8, '#121216'); g.addColorStop(1, '#050507'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, S * .112, S * .122, 0, 0, TAU); x.fill(); x.strokeStyle = 'rgba(240,205,140,.7)'; x.lineWidth = S * .005; x.stroke();
    g = x.createRadialGradient(S * .02, S * .03, S * .01, 0, 0, S * .09); g.addColorStop(0, 'rgba(120,116,108,.55)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = g; x.beginPath(); x.ellipse(0, S * .006, S * .078, S * .086, 0, 0, TAU); x.fill(); x.restore();
  }
  /** 轉司南：一直轉到伺服器回覆，再慢慢停在結果上 */
  function spin(rate, ask) {
    return new Promise((ok, no) => {
      const cv = el.querySelector('.mcmp canvas'), S = Math.round(Math.min(el.clientHeight * .8, 330) * Math.min(3, ZL.V.k || 2)), base = Math.random() * TAU, P = plate(S, rate, base), x = cv.getContext('2d'); cv.width = cv.height = S; cv.style.width = cv.style.height = Math.min(el.clientHeight * .8, 330) + 'px';
      const w = 14, t0 = performance.now(); let u = null, err = null, stop = null, last = 0, seg = 0; ask.then(r => { u = r; }, e => { err = e; });
      const f = now => {
        if (err) { no(err); return; } const t = (now - t0) / 1000; let a, done = false;
        if (u != null && !stop && t > .75) { const a0 = w * t, goal = base + u * TAU; let d = (goal - a0) % TAU; if (d < 0) d += TAU; d += TAU * 2; stop = { t, a0, d, T: 3 * d / w }; }
        if (!stop) a = w * t * Math.min(1, .4 + t); else { const q = Math.min(1, (t - stop.t) / stop.T); a = stop.a0 + stop.d * (1 - (1 - q) ** 3); if (q === 1) { const z = t - stop.t - stop.T; a += Math.sin(z * 22) * .012 * Math.exp(-z * 7); done = z > .45; } }
        const s2 = Math.floor(a / (TAU / 24)); if (s2 !== seg && now - last > 55) { seg = s2; last = now; SFX.tick(); }
        x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, S, S); x.drawImage(P, 0, 0); x.translate(S / 2, S / 2); spoon(x, S, a); if (done) ok(); else requestAnimationFrame(f);
      }; requestAnimationFrame(f);
    });
  }
  function flash(res) {
    const cv = el.querySelector('.mcmp canvas'), [x, y] = ZL.stagePos(cv), c = RC[res]; if (res > 1) { SFX.gong(); if (res === 3) SFX.chime(5); FX.shake = res === 3 ? 14 : 6; ZL.pop(x, y, res === 3 ? 170 : 80, c, { k: res === 3 ? 1.3 : .75 }); FX.rise(x, y + 40, res === 3 ? 60 : 26, c); } else { SFX.bad(); if (!res) { FX.shake = 12; FX.spark(x, y, 60, c, [3, 12]); } }
  }
  const pickSay = (g, res) => { const l = SAY[res]; return l[(g.length * 7 + Math.floor(ZL.now() / 1000)) % l.length]; };
  async function go(i) {
    if (busy) return; busy = true; const o = ops()[i], g = cur.g[i], rate = R.meetRate(V(), g, o[1], o[2]); SFX.whoosh(0.5); el.classList.add('spin'); { const c = document.createElement('div'); c.className = 'mcap'; c.innerHTML = `<img src="${ZL.av(g)}" alt=""><b>${G(g).n}</b><span>${o[0]}</span><em>${pc(rate)}%</em>`; el.querySelector('.mcmp').prepend(c); }
    const call = N.call('meet', { i: cur.id, o: i, g });
    try { await spin(rate, call.then(r => r.u)); const r = await call; flash(r.res); show(r.res, RN[r.res], g, Object.assign({}, r.r, { exp: r.exp }), pickSay(g, r.res), r.res > 1 ? (r.res === 3 ? '線索 +2' : '線索 +1') : ''); ZL.apply(); ZL.renderRes(); }
    catch (e) { ZL.toast(e.message || '沒有成功，請再試一次'); close(); el.classList.remove('spin'); }
  }
  async function goBig() {
    if (busy) return; busy = true; const G3 = cur.g.slice(), rates = R.MT_BIG.map((s, i) => R.meetRate(V(), G3[i], s[1], s[2])), call = N.call('meetBig', { g: G3 }); cur.st = []; SFX.whoosh(0.5); el.classList.add('spin', 'three');
    try {
      for (let i = 0; i < 3; i++) { mark(i); await spin(rates[i], call.then(r => r.st[i].u)); const r = await call; cur.st[i] = r.st[i]; flash(r.st[i].res); mark(i, r.st[i].res); await new Promise(z => setTimeout(z, i < 2 ? 900 : 700)); }
      const r = await call; show(r.n ? (r.n === 3 ? 3 : 2) : 1, ['空手而回', '摸到一點', '收穫不少', '滿載而歸'][r.n], G3[0], r.r, `過了 ${r.n} 關`, ''); if (r.n === 3) flash(3); ZL.apply(); ZL.renderRes();
    } catch (e) { ZL.toast(e.message || '沒有成功，請再試一次'); close(); el.classList.remove('spin', 'three'); }
  }
  /** 藏寶圖：左邊標出正在闖哪一關 */
  function mark(i, res) { let m = el.querySelector('.stp'); if (!m) { m = document.createElement('div'); m.className = 'stp'; m.innerHTML = R.MT_BIG.map((s, j) => `<div><img src="${ZL.av(cur.g[j])}" alt=""><b>${s[0]}</b><i></i></div>`).join(''); el.querySelector('.mcmp').prepend(m); } const d = m.children[i]; d.className = res == null ? 'now' : res > 1 ? 'ok' : 'ng'; if (res != null) d.querySelector('i').textContent = res > 1 ? '過關' : '失手'; }
  function show(res, name, g, r, say, tail) {
    const b = el.querySelector('.mres'), more = !cur.big && left().filter(x => x.id !== cur.id).length; b.style.setProperty('--c', RC[res]);
    b.innerHTML = `<h3 class="br r${res}">${name}</h3><div class="msy"><img src="${ZL.av(g)}" alt=""><q>${say}</q></div><div class="rw">${prize(r)}${tail ? `<em class="xp mcl2">${tail}</em>` : ''}</div><button class="btn gold" data-ok="${more ? 'next' : 'end'}">${more ? '處理下一件' : '收下'}</button>`; el.classList.add('fin');
  }
  el.addEventListener('click', e => {
    if (!cur) return; const k = e.target.closest('[data-ok]'); if (k) { SFX.tap(); el.classList.remove('spin', 'fin', 'three'); const nx = k.dataset.ok === 'next' && left()[0]; if (nx) { ZL.Quest.refresh(true); sync(); ZL.Map.lookAt(...nx.at, 1.15); open(nx.id); } else close(); return; }
    if (busy) return; if (e.target.closest('.x')) { SFX.tap(); close(); return; }
    const p = e.target.closest('[data-pk]'), q = e.target.closest('[data-go]'); if (p) { SFX.tap(); choose(+p.dataset.pk); return; } if (q) { go(+q.dataset.go); return; } if (e.target.closest('[data-big]')) goBig();
  });
  ZL.Meet = { left: () => V() ? left().length + (big() ? 1 : 0) : 0, img: () => big() ? 'assets/ui/tmap.webp' : left()[0] ? pics(left()[0].k) : '', sync, open, need: () => !!V() && (left().length > 0 || big()), busy: () => el.classList.contains('on'), place(f, W, H) { proj = [f, W, H]; spot(); } };
})();
