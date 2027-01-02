/* 獲得：所有領獎共用的演出。
 * ZL.gain(獎勵 或 [獎勵…], { t: 標題, s: 小字, mini: 小橫幅（不擋操作） }) */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR;
  // 名稱、品質（1 灰 2 綠 3 藍 4 紫 5 金 6 紅）
  const ONE = { twd: ['twd', '新台幣', 6], tokens: ['token', '招募令', 5], coin: ['coin', '銅幣', 3], tp: ['tp', '戰法點', 4], mr: ['mr', '戰功', 4], bp: ['bp', '圖紙', 5], xt: ['xt', '玄鐵', 3], horn: ['horn', '年獸角', 6], hb: ['hongbao', '紅包', 5], fc: ['baozhu', '爆竹', 4] };
  const RES = { 糧: ['grain', '糧草'], 木: ['wood', '木材'], 鐵: ['iron', '鐵礦'], 石: ['stone', '石材'] }, IQ = { spd60: 3, bookL: 4, xj1: 2, xj2: 3, xj3: 4, xj4: 5, xj5: 5, xj6: 6, xj7: 6, msoul: 6, orb: 6 };
  const QC = { 1: '190,196,208', 2: '130,220,140', 3: '110,180,255', 4: '196,150,255', 5: '255,206,110', 6: '255,130,100' };

  /** 好幾份獎勵加成一份 */
  function sum(l) {
    const o = { items: {}, res: {}, gear: [], form: [], tac: [], frame: [], plot: 0, gen: [], plots: [] };
    for (const r of l) {
      if (!r) continue;
      for (const k in ONE) if (r[k]) o[k] = (o[k] || 0) + r[k];
      for (const [k, n] of Object.entries(r.items || r.bag || {})) o.items[k] = (o.items[k] || 0) + n;
      for (const [k, n] of Object.entries(r.res || {})) o.res[k] = (o.res[k] || 0) + n;
      if (r.gear) o.gear.push(...r.gear); if (r.frame) o.frame.push(r.frame); if (r.form) o.form.push(r.form); if (r.tac) o.tac.push(r.tac); if (r.gen) o.gen.push([r.gen, r.soul]); if (r.plots) o.plots.push(...r.plots); if (r.plot) o.plot += r.plot === true ? 1 : r.plot;
    }
    return o;
  }
  /** 攤成一格一格，稀有的放前面 */
  function cells(o) {
    const L = [], im = (s, a) => `<img src="${s}" alt="${a}">`;
    for (const [g, d] of o.gen) L.push([R.GEN[g].s, im(ZL.av(g), ''), '', R.GEN[g].n + (d ? '　將魂 +1' : '')]);
    for (const b of o.gear) L.push([R.GEAR[b].q, `<img src="assets/gear/${b}.webp" alt="">`, '', R.GEAR[b].n]);
    for (const f of o.form) L.push([5, ZL.formI(f), '', R.FORMS[f].n]);
    for (const t of o.tac) L.push([5, ZL.tacI(t), '', R.TAC[t].n]);
    for (const k in ONE) if (o[k]) L.push([ONE[k][2], im(`assets/item/${ONE[k][0]}.webp`, ''), o[k], ONE[k][1]]);
    for (const k in o.items) if (R.ITEMS[k]) L.push([IQ[k] || 2, im(`assets/item/${k}.webp`, ''), o.items[k], R.ITEMS[k].n]);
    for (const k in o.res) if (RES[k] && o.res[k]) L.push([2, im(`assets/item/${RES[k][0]}.webp`, ''), o.res[k], RES[k][1]]);
    for (const f of o.frame) if (R.FRAMES[f]) L.push([6, im(`assets/fr/${f}.webp`, ''), '', R.FRAMES[f].n]);
    for (const t of o.plots) L.push([4, im(`assets/plot/${t}.webp`, ''), '', R.PLOTS[t].n]);
    if (o.plot) L.push([4, im('assets/item/pouch.webp', ''), o.plot, '錦囊']);
    return L.sort((a, b) => b[0] - a[0]);
  }

  let el = null, off = 0;
  function close() { clearTimeout(off); if (!el) return; const x = el; el = null; x.style.pointerEvents = 'none'; x.classList.add('out'); setTimeout(() => x.remove(), 260); }
  ZL.gain = (r, o) => {
    o = o || {}; const L = cells(sum([].concat(r))); if (!L.length) { if (o.t) ZL.toast(o.t); return; }
    clearTimeout(off); if (el) el.remove();
    const mini = !!o.mini, x = el = document.createElement('div'); x.id = 'gain'; x.className = (mini ? 'mini' : 'full') + (L.length > 7 ? ' many' : ''); const t = o.t || '獲得';
    x.innerHTML = `<div class="bd"><h3 class="${ZL.br(t)}">${t}</h3>${o.s ? `<p>${o.s}</p>` : ''}<div class="ngs">${L.map(([q, i, n, nm], k) => `<div class="ngc q${q}" style="animation-delay:${(mini ? 60 : 180) + k * 55}ms"><i>${i}</i>${n ? `<b>${fmt(n)}</b>` : ''}<span>${nm}</span></div>`).join('')}</div></div>`;
    $('#stage').appendChild(x);
    SFX.whoosh(.35); L.slice(0, 7).forEach((_, k) => setTimeout(() => { if (x.isConnected) SFX.chime(Math.min(5, k)); }, (mini ? 90 : 210) + k * 55));
    setTimeout(() => {      // 稀有的那幾格噴一下火花
      if (!x.isConnected) return; if (!mini) { SFX.gong(); FX.shake = Math.max(FX.shake, 5); }
      x.querySelectorAll('.ngc').forEach((c, k) => { const q = L[k][0]; if (k < 8 && (q > 3 || !mini)) FX.spark(...ZL.stagePos(c), q > 4 ? 26 : 10, QC[q], [2, q > 4 ? 12 : 8], [.4, 1]); });
    }, (mini ? 160 : 330) + Math.min(L.length, 8) * 55);
    if (mini) off = setTimeout(close, 1650); else { x.addEventListener('click', () => { SFX.tap(); close(); if (o.then) o.then(); }); off = setTimeout(() => { close(); if (o.then) o.then(); }, 3400 + L.length * 120); }
  };
  ZL.gain.close = close; ZL.gain.sum = sum;
})();
