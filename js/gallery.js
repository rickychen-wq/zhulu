/* 立繪鑑賞：全身圖從腳慢慢往上看到臉，可以拖著看；原版、覺醒、新春造型一鍵切換，左右換下一位 */
(function () {
  const { $, SFX, FX, SET } = ZL, R = window.ZLR, V = () => ZL.view, F = ZL.FACTIONS;
  let el = null, id = '', aw = '', ids = [], full = false, P = { x: 0, y: 0, s: 1 }, T = { x: 0, y: 0, s: 1 }, raf = 0, ease = .1, drag = null, W = 0, H = 0, iw = 0, ih = 0;
  const forms = g => [['', '原版']].concat(ZL.AWK[g] ? [['x', '覺醒']] : [], ZL.SIX[g] && R.GEN[g].s === 5 && (R.S6_ON || R.isSix(((V() || {}).gens || {})[g])) ? [['6', '六星']] : [], ZL.SKN[g] && (R.evOn(ZL.now()) || ((V() || {}).skn || {})[g]) ? [['n', R.SKIN_N[g]]] : []), url = (g, a) => a === '' ? `assets/splash/${g}.webp` : ZL.splash(g, ZL.awV(a));
  const face = () => (aw ? ZL.awF(id, ZL.awV(aw)) : ZL.FACE[id]) || [.5, .16];
  /** 圖不能拖到畫面外面：全身時置中，放大時上下可以從頭看到腳 */
  const clamp = p => { const h = ih * p.s, lo = H - h - 24, hi = 24; p.y = h <= H ? (H - h) / 2 : Math.max(lo, Math.min(hi, p.y)); const w = iw * p.s, m = W * .34; p.x = Math.max(-m, Math.min(m, p.x)); return p; };
  const near = () => { const z = Math.max(W * (aw === '6' ? .5 : .54), H * 1.02) / iw, f = face(); return clamp({ x: 0, y: H * .34 - f[1] * ih * z, s: z }); }, whole = () => clamp({ x: 0, y: 0, s: (H - 16) / ih });
  function draw() {
    raf = 0; if (!el) return; let mv = 0; for (const k of ['x', 'y', 's']) { const d = T[k] - P[k]; P[k] += d * ease; mv += Math.abs(d) * (k === 's' ? 600 : 1); } if (mv < .4) Object.assign(P, T);
    const f = el.querySelector('.fg'); f.style.transform = `translate(${(W * .4 - iw * P.s * .5 + P.x).toFixed(1)}px,${P.y.toFixed(1)}px) scale(${P.s.toFixed(4)})`; el.querySelector('.em').style.transform = `translate(${(-P.x * .18).toFixed(1)}px,${((P.y - T.y) * .04 - P.y * .05).toFixed(1)}px)`; if (mv >= .4) wake();
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  function size() { W = ZL.V.VW; H = ZL.V.VH; iw = 460; ih = 690; }
  function info() {
    const v = V(), g = v.gens[id], G = R.GEN[id], th = ZL.Burst.theme(id, ZL.awV(aw)) || {}, at = R.awakeAt(id), own = aw === '' ? !!g : aw === 'x' ? g && (g.up || 0) >= at : aw === '6' ? R.isSix(g) : !!(v.skn || {})[id];
    el.style.setProperty('--c1', th.c1 || F[G.f].rgb); el.style.setProperty('--c2', th.c2 || '255,226,160');
    ZL.setHTML(el.querySelector('.nf'), `<b class="${ZL.br(G.n).trim()}">${[...G.n].map(c => `<i>${c}</i>`).join('')}</b><span>${ZL.GI[id].title}</span>`);
    ZL.setHTML(el.querySelector('.ft'), `<p>${ZL.sayOf(id) ? `「${ZL.sayOf(id)}」` : ''}</p><div>${forms(id).length > 1 ? forms(id).map(([a, n]) => `<button data-f="${a}" class="${a === aw ? 'on' : ''}">${n}</button>`).join('') : ''}<em>${own ? '' : aw === 'x' ? (g ? `突破到第 ${at} 階` : '還沒獲得') : aw === '6' ? (g ? '升到六星就會換上' : '還沒獲得') : aw === 'n' ? '年獸角可以換' : '還沒獲得'}</em></div>`);
    el.querySelector('.em').style.backgroundImage = `url(assets/ui/${G.f === 'qun' ? 'rays' : 'emb-' + G.f}.webp)`;
  }
  /** 換圖：舊的淡掉，新的從光裡出來 */
  async function pic(first) {
    const L = el.querySelector('.lv6'); if (aw === '6') { el.classList.add('six'); el.querySelectorAll('.fg img').forEach(x => x.remove()); ZL.Live6.on(L, id, { box: () => { const s = P.s; return [W * .4 - iw * s * .5 + P.x, P.y, iw * s, ih * s]; } }); const q = el.querySelector('.fl'); q.classList.remove('go'); void q.offsetWidth; q.classList.add('go'); if (first) { full = false; el.classList.remove('full'); const n = near(); P = clamp({ x: 0, y: n.y - ih * n.s * .35, s: n.s * 1.06 }); T = n; ease = SET.fx === 'low' ? 1 : .034; } else { T = full ? whole() : near(); ease = .1; } wake(); return; } el.classList.remove('six'); ZL.Live6.off(L);
    const f = el.querySelector('.fg'), u = url(id, aw), im = new Image(); im.src = u; el.classList.add('ld'); await (im.decode ? im.decode().catch(() => {}) : new Promise(r => { im.onload = im.onerror = r; })); if (!el || u !== url(id, aw)) return; el.classList.remove('ld');
    const old = [...f.children]; im.alt = R.GEN[id].n; im.className = 'in'; f.appendChild(im); old.forEach(x => { x.className = 'ot'; setTimeout(() => x.remove(), 420); }); const fl = el.querySelector('.fl'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
    if (first) { full = false; el.classList.remove('full'); const n = near(); P = clamp({ x: 0, y: n.y - ih * n.s * .5, s: n.s * 1.06 }); T = n; ease = SET.fx === 'low' ? 1 : .034; } else { T = full ? whole() : near(); ease = .1; } wake();
    const i = ids.indexOf(id), nx = ids[(i + 1) % ids.length]; if (nx) setTimeout(() => { new Image().src = url(nx, ''); }, 700);
  }
  function open(g, a) {
    if (el) close(true); const v = V(); size(); id = g; aw = a === 'n' ? 'n' : a === 6 ? '6' : a ? 'x' : ''; ids = Object.keys(R.GEN).filter(x => v.gens[x]).sort((x, y) => R.GEN[y].s - R.GEN[x].s || R.GEN[x].f.localeCompare(R.GEN[y].f)); if (!ids.includes(g)) ids.unshift(g);
    el = document.createElement('div'); el.id = 'gal'; el.innerHTML = `<div class="bg"></div><div class="em"></div><div class="mist"></div><div class="lv6"></div><div class="fgw"><div class="fg"></div></div><div class="fl"></div><div class="nf"></div><div class="ft"></div><button class="ar l" data-n="-1" aria-label="上一位"></button><button class="ar r" data-n="1" aria-label="下一位"></button><button class="zm" data-z="1" aria-label="全身或特寫"></button><button class="x" aria-label="關閉">×</button>`;
    $('#stage').appendChild(el); document.body.classList.add('pulling'); info(); pic(true); SFX.whoosh(.5); setTimeout(() => SFX.chime(3), 420); if (SET.fx !== 'low') FX.ambient = .05;
    el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} drag = { x: e.clientX, y: e.clientY, X: T.x, Y: T.y, t: Date.now(), m: 0 }; ease = .24; });
    el.addEventListener('pointermove', e => { if (!drag) return; const s = ZL.V.s, dx = (e.clientX - drag.x) / s, dy = (e.clientY - drag.y) / s; drag.m = Math.max(drag.m, Math.hypot(dx, dy)); T = clamp({ x: drag.X + dx, y: drag.Y + dy, s: T.s }); wake(); });
    el.addEventListener('dragstart', e => e.preventDefault());
    const up = e => { if (!drag || !el) return; const d = drag, s = ZL.V.s, dx = (e.clientX - d.x) / s, dy = (e.clientY - d.y) / s; drag = null; if (Date.now() - d.t < 420 && Math.abs(dx) > 90 && Math.abs(dx) > Math.abs(dy) * 1.8) { go(dx < 0 ? 1 : -1); return; } if (d.m < 6) toggle(); else { T.x *= .25; ease = .08; clamp(T); wake(); } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { drag = null; });
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !el) return; SFX.tap(); if (b.classList.contains('x')) close(); else if (b.dataset.n) go(+b.dataset.n); else if (b.dataset.z) toggle(); else if (b.dataset.f != null && b.dataset.f !== aw) { aw = b.dataset.f; SFX.burst(3); info(); pic(); const [x, y] = [W * .4, H * .42]; FX.spark(x, y, 46, (ZL.Burst.theme(id, ZL.awV(aw)) || {}).c1 || '255,214,140', [3, 12], [.5, 1.3]); } });
  }
  function toggle() { if (!el) return; full = !full; el.classList.toggle('full', full); T = full ? whole() : near(); ease = .1; SFX.whoosh(.25); wake(); }
  function go(d) { const i = ids.indexOf(id); id = ids[(i + d + ids.length) % ids.length]; const g = V().gens[id]; { const w = g && ZL.awake(id); aw = w === 'n' ? 'n' : w === 6 ? '6' : w ? 'x' : ''; } SFX.page(3); info(); pic(true); }
  function close(now) { if (!el) return; const x = el; ZL.Live6.off(x.querySelector('.lv6')); el = null; x.style.pointerEvents = 'none'; drag = null; cancelAnimationFrame(raf); raf = 0; document.body.classList.remove('pulling'); FX.calm(); x.classList.add('out'); setTimeout(() => x.remove(), now ? 0 : 260); }
  ZL.onResize(() => { if (!el) return; size(); T = full ? whole() : near(); ease = 1; wake(); });
  ZL.Gal = { open, close, get on() { return !!el; } };
})();
