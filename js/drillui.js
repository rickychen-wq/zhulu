/* 練兵場的畫面：上面三座點將台（誰在練、還要多久），下面一排武將，右邊是選中的那位。規則在 drill.js */
(function () {
  const { SFX, FX, esc } = ZL, R = window.ZLR, N = ZL.Net, D = R.DR, V = () => ZL.view || N.p || {}, now = () => ZL.now(), fmt = n => Math.round(n || 0).toLocaleString('en-US'), sk = k => `assets/drill/${k}.webp`;
  let g = '', pick = null, swap = '', ask = '';
  const T = id => (V().tn || []).find(x => x.g === id), lv = id => (V().gens[id] || {}).dl || 0, at = id => V().squads.findIndex(s => s.g.includes(id)), hm = ms => { const m = Math.max(1, Math.round(ms / 60e3)); return m < 60 ? `${m} 分鐘` : `${Math.floor(m / 60)} 小時${m % 60 ? ` ${m % 60} 分` : ''}`; };
  /** 名單：編在隊裡的先，再來等級高的 */
  const list = () => { const p = V(), a = id => { const i = at(id); return i < 0 ? 9 : i; }; return Object.keys(p.gens).filter(id => R.GEN[id]).sort((x, y) => a(x) - a(y) || lv(y) - lv(x) || R.GEN[y].s - R.GEN[x].s || (p.gens[y].exp || 0) - (p.gens[x].exp || 0)); };
  const mark = id => { const s = R.drSkills(V(), id) || {}; return Object.keys(s).map(k => `<i class="ski${s[k] > 1 ? ' dbl' : ''}"><img src="${sk(k)}" alt="">${R.drSk[k].n}${s[k] > 1 ? '×2' : ''}</i>`).join(''); };

  function stands() {
    const p = V(), n = R.drSlots(p), t = p.tn || []; return [0, 1, 2].map(i => {
      const x = t[i]; if (i >= n) return `<div class="drs no"><span class="pf"></span><p>兵營 ${D.slot[i]} 級</p></div>`; if (!x) return `<div class="drs"><span class="pf"></span><p>${i === t.length ? '選下面的武將來練' : '空著'}</p></div>`;
      return `<button class="drs go" data-g="${x.g}"><img class="gn" src="${ZL.face(x.g, ZL.awake(x.g))}" alt=""><span class="fg" data-pg0="${x.t0},${x.t1},20,92"></span><span class="pf"></span><p><b>${R.GEN[x.g].n}</b>練到 ${x.l} 級<br><em data-cd="${x.t1}"></em></p></button>`;
    }).join('');
  }
  function side() {
    const p = V(), x = p.gens[g], G = R.GEN[g]; if (!x) return '<div class="pa sdp"></div>'; const l = lv(g), t = T(g), gate = R.drGate(p, g), a = R.troopCapG(p, g), born = R.drBorn(g), b = R.troopCap(p), up = Math.round(b * (1 + born + D.k * (l + 1)) / 10) * 10, c = l < D.max ? R.drCost(l + 1, now()) : null, full = (p.tn || []).length >= R.drSlots(p);
    const lack = c && (p.res.糧 < c.糧 ? '糧不夠' : p.res.木 < c.木 ? '木不夠' : (p.coin || 0) < c.coin ? '銅幣不夠' : full ? '位置滿了' : ''), no = v => (v ? ' class="dn"' : '');
    if (swap) return `<div class="pa sdp"><h4>交接</h4><p>把${G.n}練的等級、殺敵數、特長，跟另一位${ZL.TROOPS[G.tp]}整個對調。一天一次，${D.swap} 銅幣。</p><div data-sc="sw" class="swl">${list().filter(id => id !== g && R.GEN[id].tp === G.tp).map(id => `<button data-sw="${id}">${ZL.avf(id, '', 34)}<b>${R.GEN[id].n}</b><span>練兵 ${lv(id)} 級</span></button>`).join('') || '<p>沒有別的同兵種武將</p>'}</div><button class="bt k" data-a="noswap">不換了</button></div>`;
    return `<div class="pa sdp" data-sc="sdp"><h4>${G.n}<small>${ZL.TROOPS[G.tp]}，練兵 ${l} 級</small></h4><div class="cp"><span>帶兵</span><b>${fmt(a)}</b>${c && !gate ? `<i>→</i><b class="up">${fmt(t ? Math.round(b * (1 + born + D.k * t.l) / 10) * 10 : up)}</b>` : ''}</div>
      <p class="sm">兵營 ${fmt(b)}${born ? `，統率高 +${born * 100}%` : ''}${l ? `，練兵 +${+(l * D.k * 100).toFixed(1)}%` : ''}</p>${mark(g) ? `<p class="skl">${mark(g)}</p>` : ''}
      ${gate ? `<div class="gt"><b>${gate.i < 2 ? `選第${'一二'[gate.i]}個特長` : '選一個特長加倍'}</b><div class="br"><i style="width:${Math.min(100, gate.have / gate.need * 100).toFixed(1)}%"></i></div><span>殺敵 ${fmt(gate.have)}／${fmt(gate.need)}</span></div><button class="bt" data-a="pick" ${gate.ok ? '' : 'disabled'}>${gate.ok ? '選特長' : '還要多殺敵'}</button>`
      : t ? `<div class="gt"><b>正在練 ${t.l} 級</b><span>還要 <i data-cd="${t.t1}" style="font-style:normal"></i></span></div><div class="dr2">${['spd15', 'spd60'].map(k => `<button class="bt g s" data-fast="${k}" ${(p.bag || {})[k] ? '' : 'disabled'}>快 ${R.ITEMS[k].min} 分鐘<br><small>有 ${(p.bag || {})[k] || 0} 張</small></button>`).join('')}</div>`
      : c ? `<div class="drk"><span${no(p.res.糧 < c.糧)}>${ZL.ri('糧', 'sm')}${ZL.short(c.糧)}</span><span${no(p.res.木 < c.木)}>${ZL.ri('木', 'sm')}${ZL.short(c.木)}</span>${c.coin ? `<span${no((p.coin || 0) < c.coin)}><i class="coin"></i>${c.coin}</span>` : ''}<span>${hm(c.ms)}</span></div>${c.half ? '<p class="sm up">開放一陣子了，這一級只要一半</p>' : ''}<button class="bt" data-a="go" ${lack ? 'disabled' : ''}>${lack || `練到 ${l + 1} 級`}</button>` : '<p><b>練到最高了</b></p>'}
      <div class="dr2 drt"><button class="bt k s" data-a="swap" ${t ? 'disabled' : ''}>交接</button>${(x.ds || []).length ? `<button class="bt k s" data-a="re" ${t ? 'disabled' : ''}>${ask === g ? `花 ${D.re} 銅幣重選？` : '重選特長'}</button>` : `<button class="bt k s" data-a="how">說明</button>`}</div></div>`;
  }
  const how = () => `<div class="ov"><div class="pa hw" data-sc="hw"><h4>養兵怎麼玩</h4><p>每位武將能帶的兵不一樣。統率 93 以上天生多 5%，85 以上 3%，75 以上 1%。</p><p>花糧、木、銅幣練兵，每級多 1.5%，練滿 10 級多 15%。練的時候照樣可以出征。</p><p>練到 <b>3、6、9 級</b>會卡住，要殺夠敵人才能繼續：${D.kill.map(k => ZL.short(k)).join('、')}。過關可以選特長，9 級那次是選一個加倍。</p><p>殺敵數在地圖上打仗才算，三位武將平分。同一個玩家一天只算 ${D.same} 場。百戰試煉、演武場不算，那裡的兵力也不會變多。</p><p>兵死光了，練的等級不會掉。換季等級重來，殺敵數和特長會留著。</p><h4>特長</h4><table>${Object.entries(D.sk).map(([t, o]) => Object.entries(o).map(([k, x]) => `<tr><td><img src="${sk(k)}" alt=""></td><td><b>${x[0]}</b><br>${ZL.TROOPS[t]}。${x[1]}</td></tr>`).join('')).join('')}</table><button class="bt" data-a="nohow">知道了</button></div></div>`;
  function choose() {
    const k = R.drGate(V(), pick); if (!k || !k.ok) { pick = null; return ''; } const tp = R.GEN[pick].tp, s = (V().gens[pick] || {}).ds || [], l = k.i === 2 ? s.slice(0, 2).map((x, i) => [x, i]) : Object.keys(D.sk[tp]).filter(x => !s.includes(x)).map(x => [x, x]);
    return `<div class="ov"><div class="ch3"><h3>${R.GEN[pick].n}突破了</h3><p>${k.i === 2 ? '選一個特長，效果變兩倍' : '選一個特長。之後可以花 300 銅幣重選'}</p><div class="cs3">${l.map(([x, v], i) => `<button data-ch="${v}" style="animation-delay:${i * .12}s"><img src="${sk(x)}" alt=""><b>${R.drSk[x].n}</b><span>${R.drSk[x].d}${k.i === 2 ? '，變兩倍' : ''}</span></button>`).join('')}</div><button class="bt k s" data-a="nopick">等一下再選</button></div></div>`;
  }
  let hw = false; const card = id => { const t = T(id), k = R.drGate(V(), id), w = at(id); return `<button class="drc${id === g ? ' on' : ''}" data-g="${id}"><img src="${ZL.face(id, ZL.awake(id))}" alt="" loading="lazy"><span class="lv">${lv(id)}</span>${w >= 0 ? `<span class="tm">第${'一二三四五'[w]}隊</span>` : ''}<b>${R.GEN[id].n}</b>${t ? '<em>練兵中</em>' : k ? `<em class="${k.ok ? 'ok' : ''}">${k.ok ? '可以突破' : '卡關'}</em>` : ''}</button>`; };
  const draw = () => { if (!g || !V().gens[g]) g = list()[0] || ''; return `<div class="drg"><div class="drf"><div class="sds">${stands()}</div><div class="drl" data-sc="gl">${list().map(card).join('')}</div></div>${side()}</div>${pick ? choose() : hw ? how() : ''}`; };
  let was = 0;
  const S = ZL.scene({
    id: 'dr', title: '練兵場', bg: 'assets/drill/bg.webp', draw, head() { const p = V(); return `<p>${(p.tn || []).length}／${R.drSlots(p)} 個位置在練</p><span class="r"><p>${ZL.ri('糧', 'sm')}<b>${ZL.short(p.res.糧)}</b>　${ZL.ri('木', 'sm')}<b>${ZL.short(p.res.木)}</b>　<i class="coin"></i><b>${ZL.short(p.coin || 0)}</b></p></span>`; },
    open() { pick = null; swap = ''; hw = ZL.nxFirst('drill'); was = (V().tn || []).length; SFX.drum(); }, tick() { const n = (V().tn || []).length; if (n < was) { SFX.gong(); ZL.toast('練好了，記得去補兵'); } was = n; },
    async click(d, b) {
      if (d.g) { SFX.tap(); g = d.g; swap = ''; ask = ''; S.draw(); return; } if (d.a === 'how') { hw = true; S.draw(); return; } if (d.a === 'nohow') { SFX.tap(); hw = false; S.draw(); return; }
      if (d.a === 'go') { const r = await S.call('drill', { g }, `${R.GEN[g].n}開始練兵了`); if (r) { was = (V().tn || []).length; SFX.gong(); const e = S.el && S.el.querySelector(`.drs[data-g="${g}"]`); if (e) { FX.spark(...ZL.stagePos(e), 40, '255,200,110', [3, 10]); } } return; }
      if (d.fast) { const r = await S.call('drillFast', { g, id: d.fast, n: 1 }); if (r) SFX.chime(3); return; } if (d.a === 'pick') { SFX.drum(); pick = g; S.draw(); return; } if (d.a === 'nopick') { pick = null; S.draw(); return; }
      if (d.ch != null) { const id = pick, k = R.drGate(V(), id), r = await S.call('drillPick', { g: id, s: k && k.i === 2 ? +d.ch : d.ch }); if (r) { SFX.gong(); FX.shake = 6; const e = b.isConnected ? b : S.el; FX.spark(...ZL.stagePos(e), 60, '255,214,140', [4, 13]); pick = null; S.draw(); } return; }
      if (d.a === 'swap') { SFX.tap(); swap = g; S.draw(); return; } if (d.a === 'noswap') { swap = ''; S.draw(); return; } if (d.sw) { const r = await S.call('drillSwap', { a: g, b: d.sw }, `${R.GEN[g].n}和${R.GEN[d.sw].n}對調好了`); if (r) { SFX.gong(); swap = ''; S.draw(); } return; }
      if (d.a === 're') { SFX.tap(); if (ask !== g) { ask = g; S.draw(); return; } ask = ''; S.call('drillRe', { g }, '特長清掉了，重新選'); }
    }
  });
  N.on(w => { if (S.el && (w === 'p' || w === 'meta')) S.draw(); });
  (ZL.BX = ZL.BX || {}).barracks = { n: '進練兵場', on: () => R.nx('drill'), todo: () => R.drTodo(V(), now()), open: () => ZL.Drill.open() };      // 主城裡點兵營會多一顆按鈕
  ZL.Drill = { open(id) { if (id) g = id; S.open(); }, close: S.close, S };
})();
