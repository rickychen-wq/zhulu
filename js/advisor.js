/* 軍師獻計：從手上的武將裡試各種組合，實際打很多場，挑出上、中、下三策。
 * 每天三次；軍機處等級越高，每一種組合推演得越多場、越準。主線棋局不能用（那要自己想） */
(function () {
  const { $, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, DAY = 3, key = () => 'zl-adv-' + N.uid;
  const used = () => { try { const o = JSON.parse(localStorage.getItem(key()) || 'null'); return o && o.d === R.day(ZL.now()) ? o.n : 0; } catch (e) { return 0; } }, left = () => Math.max(0, DAY - used());
  const spend = () => { try { localStorage.setItem(key(), JSON.stringify({ d: R.day(ZL.now()), n: used() + 1 })); } catch (e) {} };
  /** 誰來當軍師：手上智力最高的那一位 */
  const who = v => Object.keys(v.gens).sort((a, b) => R.GEN[b].st[1] - R.GEN[a].st[1])[0] || 'zhugeliang';
  /** 先用戰力、羈絆、破綻粗選，再一輪一輪真的打。step(0～1) 回報進度 */
  async function think(S, v, step) {
    const now = ZL.now(), bz = !!S.bz, gone = bz ? R.bzMe(v, now).g : {}, mx = R.trialCost(S, v), l = S.lim || {}, E = R.trialFoes(S), lv = v.bld.strat || 0, seed = (Math.random() * 1e9) | 0;
    const okG = id => { const G = R.GEN[id]; return !gone[id] && !(S.ban || []).includes(id) && !(l.tp && G.tp !== l.tp) && !(l.star && G.s > l.star) && !(l.fac && G.f !== v.fac); }, units = g => R.trialUnits(v, g, S.tr).filter(Boolean), ban = g => bz ? R.bzBan(v, S, g, now) : R.trialBan(v, S, g);
    const pw = {}, own = Object.keys(v.gens).filter(okG); own.forEach(id => { pw[id] = R.power(units([id, null, null])); }); own.sort((a, b) => pw[b] - pw[a]);
    const forms = v.forms.slice().sort((a, b) => R.formVs(b, S.form) - R.formVs(a, S.form)), top = [...new Set(own.slice(0, mx < 14 ? 11 : 16).concat(own.slice().sort((a, b) => pw[b] / R.GEN[b].cost ** 1.4 - pw[a] / R.GEN[a].cost ** 1.4).slice(0, mx < 14 ? 11 : 4)))], C = [], push = g => { const ids = g.filter(Boolean); if (R.costOf(ids) > mx || ban(g)) return; const w = bz ? R.bzWeak(v, S.bz, g, forms[0], S.ph).v : 0; C.push({ g, k: ids.reduce((a, id) => a + pw[id], 0) * (1 + R.bondFx(ids).names.length * .07 + w * .8) }); };
    for (let a = 0; a < top.length; a++) for (let b = a + 1; b < top.length; b++) { for (let c = b + 1; c < top.length; c++) push([top[a], top[b], top[c]]); if (top.length < 4 || l.cost) push([top[a], top[b], null]); } if (top.length < 3) top.forEach(id => push([id, null, null])); if (!C.length) return [];
    /** 打 n 場，回傳分數 */
    const val = (x, n, k) => { if (bz) { const r = R.bzGuess(v, S, x.g, x.fm, n, seed + k); return Object.assign(x, { sc: r.d, d: r.d }); } const r = R.simulate(units(x.g), E, Object.assign(R.trialOpt(S, x.fm), S.duel ? { duel: R.duelOpt(ZL.SET.duel, now) } : null), n, seed + k), win = r.win + (S.survive ? r.draw : 0); return Object.assign(x, { sc: win + r.keep * .22 - r.foe * .12, win, keep: r.keep }); };
    let done = 0, t = performance.now(); const run = async (L, n, a, b) => { for (let i = 0; i < L.length; i++) { val(L[i], n, done++ * 131); if (performance.now() - t > 22) { step(a + (b - a) * (i + 1) / L.length); await new Promise(r => setTimeout(r, 0)); t = performance.now(); } } return L.sort((x, y) => y.sc - x.sc); }, m = 1 + lv * .12, rot = g => g.filter(Boolean).map((_, i) => g.slice(i).concat(g.slice(0, i))).filter(x => x[0]);
    let L = await run(C.sort((a, b) => b.k - a.k).slice(0, 44).map(x => ({ g: x.g, fm: forms[0] })), Math.round(8 * m), 0, .36);
    L = await run(L.slice(0, 9).flatMap(x => rot(x.g).flatMap(g => forms.slice(0, 3).map(fm => ({ g: g.slice(), fm })))), Math.round(9 * m), .36, .78); const seen = new Set(), P = []; for (const x of L) { const k = x.g.slice().sort().join(); if (seen.has(k)) continue; seen.add(k); P.push(x); if (P.length > 5) break; }
    L = await run(P, Math.round(34 * m), .78, 1); return L.slice(0, 3);
  }
  /** 為什麼選這一隊：最多三個短句 */
  function why(S, v, x) {
    const ids = x.g.filter(Boolean), o = R.bondFx(ids).names.slice(0, S.bz ? 1 : 2); if (R.formVs(x.fm, S.form) > 0) o.push('剋制敵陣'); if (S.bz) R.bzWeak(v, S.bz, x.g, x.fm, S.ph).l.filter(w => w.ok).forEach(w => o.push(w.s)); else if (x.keep > .6) o.push(`剩 ${Math.round(x.keep * 100)}% 兵`); return o.slice(0, S.bz ? 3 : 2);
  }
  async function open(S, cb) {
    const v = V(); if (!v.bld.strat) { ZL.toast('先在主城蓋「軍機處」，軍師才有地方議事'); return; } if (!left()) { ZL.toast('軍師今天累了，明天再來問'); return; }
    document.querySelectorAll('#adv').forEach(x => x.remove()); const w = who(v), aw = ZL.awake(w), el = document.createElement('div'); el.id = 'adv'; const say = ['讓我想想……', '這一仗，要這樣打。', '主公，我有三策。'][Math.floor(Math.random() * 3)];
    el.innerHTML = `<div class="bk"></div><div class="who"><img src="${ZL.CUTY[w] != null ? ZL.splash(w, aw) : `assets/gen/${ZL.GI[w].img}.webp`}" alt="" style="--fy:${(ZL.awF(w, aw) || ZL.FACE[w] || [.5, .16])[1]}"><b>${R.GEN[w].n}</b></div><div class="adp glass"><h3 class="br">軍師獻計</h3><p class="sy">「讓我想想……」</p><div class="pg"><i></i></div><div class="l3"></div><button class="x" aria-label="關閉">×</button></div>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el.classList.add('on')); SFX.page(3); const off = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 240); }; el.onclick = e => { if (e.target.closest('.x') || e.target.classList.contains('bk')) { SFX.tap(); off(); } };
    await new Promise(r => setTimeout(r, 260)); const bar = el.querySelector('.pg i'), t0 = performance.now(); let L; try { L = await think(S, v, p => { bar.style.width = p * 100 + '%'; }); } catch (e) { console.warn('adv', e); L = []; } if (!el.isConnected) return; bar.style.width = '100%'; await new Promise(r => setTimeout(r, Math.max(120, 700 - (performance.now() - t0)))); if (!el.isConnected) return;
    if (!L.length) { el.querySelector('.sy').textContent = '「以現在的兵將，這一關的條件湊不齊。」'; el.querySelector('.pg').remove(); return; } const best = L[0]; if (S.bz || best.win >= .05) spend(); el.querySelector('.sy').textContent = `「${S.bz ? '主公，我有三策。' : best.win > .85 ? '這一仗，十拿九穩。' : best.win > .55 ? '主公，我有三策。' : best.win > .2 ? '勝算不高，只能拚一把。' : '硬打贏不了，先把武將練起來。'}」`; el.querySelector('.pg').remove(); SFX.chime(4);
    el.querySelector('.l3').innerHTML = L.map((x, i) => `<div class="pn3" style="--i:${i}"><em class="br">${'上中下'[i]}策</em><div class="fc3">${x.g.map((id, k) => id ? `<span><img src="${ZL.av(id, ZL.awake(id))}" alt="">${k ? '' : '<i>主</i>'}<b>${R.GEN[id].n}</b></span>` : '').join('')}</div><div class="rs">${x.fm ? `<span>${ZL.formI(x.fm)}${R.FORMS[x.fm].n}</span>` : ''}${why(S, v, x).map(t => `<span>${t}</span>`).join('')}</div><div class="od"><b style="color:${S.bz ? '#ffe2a0' : x.win >= .7 ? '#7fe6a8' : x.win >= .45 ? '#f3d27a' : x.win >= .2 ? '#ffab7d' : '#ff7f6b'}">${S.bz ? (x.d >= 1e4 ? (x.d / 1e4).toFixed(1) + '<small>萬</small>' : ZL.fmt(x.d)) : Math.round(x.win * 100) + '<small>%</small>'}</b><small>${S.bz ? '平均傷害' : '勝算'}</small></div><button class="btn ${i ? 'ghost' : 'gold'} sm" data-u="${i}">採用</button></div>`).join('') + `<p class="nt3">今天還能問 ${left()} 次　軍機處等級越高，算得越準</p>`;
    el.addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (!b) return; const x = L[+b.dataset.u]; SFX.drum(); off(); cb(x.g.slice(), x.fm); });
  }
  ZL.Advisor = { open, left, think, DAY };
})();
