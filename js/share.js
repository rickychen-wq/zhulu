/* 炫耀卡：把抽到的武將、打贏的仗、討伐傷害、名次畫成一張直的圖，用手機的分享選單傳給朋友。
 * ZL.Share.open({ hero 武將, bg 背景圖, title 大字, sub 第二行, note 第三行, faces [[武將…],[武將…]] 或 [武將…], stats [[名稱, 數字]…], bad 紅色調 }) */
(function () {
  const { $, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, W = 1080, H = 1440, SERIF = "'Noto Serif TC',serif", SANS = "'Noto Sans TC',system-ui,sans-serif";
  const cache = {}, load = src => cache[src] = cache[src] || new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => { delete cache[src]; r(null); }; i.src = src; });
  const brush = s => ZL.br(s) ? 'Brush' : SERIF, src = f => typeof f === 'string' ? ZL.av(f, ZL.awake(f)) : f.src, star = f => typeof f === 'string' ? (R.GEN[f] || {}).s : f.s;
  function cover(g, im, x, y, w, h, fy) { const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k; g.drawImage(im, (im.width - sw) / 2, (im.height - sh) * (fy == null ? .5 : fy), sw, sh, x, y, w, h); }
  function text(g, s, x, y, o) {
    o = o || {}; let z = o.size || 40; const font = () => `${o.w || 900} ${z}px ${o.font || SERIF}`; g.font = font(); while (o.max && z > 18 && g.measureText(s).width > o.max) { z -= 2; g.font = font(); }
    g.textAlign = o.al || 'left'; g.textBaseline = 'alphabetic'; g.save(); if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.blur || 34; }
    if (o.line) { g.lineJoin = 'round'; g.strokeStyle = o.line; g.lineWidth = o.lw || z * .09; g.strokeText(s, x, y); g.shadowBlur = 0; }
    g.fillStyle = o.gold ? (() => { const q = g.createLinearGradient(0, y - z, 0, y + z * .12); q.addColorStop(0, '#fffbe6'); q.addColorStop(.45, '#ffdf94'); q.addColorStop(1, '#d08a2c'); return q; })() : o.col || '#f6ecd6'; g.fillText(s, x, y); g.restore(); return g.measureText(s).width;
  }
  function disc(g, im, x, y, r, col) { g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#16131a'; g.fill(); g.clip(); if (im) g.drawImage(im, x - r, y - r, r * 2, r * 2); g.restore(); g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = 5; g.strokeStyle = col; g.stroke(); }
  const STAR = { 5: '#f3c96b', 4: '#b98cff', 3: '#7fb6e8' };
  async function paint(o) {
    const v = ZL.view, id = o.hero, act = id && ZL.CUTY && ZL.CUTY[id] != null, aw = act && ZL.awake(id), T = (aw && ZL.Burst.theme(id, 1)) || (id && ZL.TH && ZL.TH[id]) || { c1: ZL.FACTIONS[v.fac].rgb, c2: '255,214,140' }, two = o.faces && Array.isArray(o.faces[0]), fl = o.faces ? (two ? o.faces.flat() : o.faces) : [];
    const [bg, rays, hero, emb, qr, ...fc] = await Promise.all([load(o.bg || 'assets/bg-hall.webp'), load('assets/ui/rays.webp'), id ? load(act ? ZL.splash(id, aw) : `assets/gen/${ZL.GI[id].img}.webp`) : null, load(`assets/ui/emb-${v.fac}.webp`), load('assets/ui/qr.webp'), ...fl.map(f => load(src(f)))]);
    if (document.fonts) await Promise.all([document.fonts.load('80px Brush', '逐鹿' + o.title), document.fonts.load(`900 40px ${SERIF}`, (o.sub || '') + v.alias), document.fonts.load(`500 30px ${SANS}`, o.note || '一')]).catch(() => {});
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#08070b'; g.fillRect(0, 0, W, H);
    // 背景：壓暗的場景、武將的主題色、光芒
    if (bg) { g.globalAlpha = o.scene ? 1 : .42; if (o.scene) cover(g, bg, 0, 0, W, 1180, 0); else cover(g, bg, 0, 0, W, H); g.globalAlpha = 1; }
    if (!o.scene) { const q = g.createRadialGradient(W / 2, 520, 40, W / 2, 520, 900); q.addColorStop(0, `rgba(${o.bad ? '190,30,18' : T.c1},.62)`); q.addColorStop(.55, `rgba(${o.bad ? '70,8,6' : T.c1},.2)`); q.addColorStop(1, 'rgba(6,5,9,.75)'); g.fillStyle = q; g.fillRect(0, 0, W, H); if (rays) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .9; g.drawImage(rays, W / 2 - 900, 520 - 900, 1800, 1800); g.restore(); } }
    if (hero) { const h = act ? 1330 : 1240, w = h * hero.width / hero.height, fx = act ? .5 : (ZL.FOCUS[id] || [.5])[0], y = aw ? 50 - Math.max(0, ZL.AWK[id][1] - .2) * 1050 : act ? 60 - ZL.CUTY[id] * 5 : 90; g.save(); g.shadowColor = `rgba(${T.c2},.55)`; g.shadowBlur = 60; g.drawImage(hero, W / 2 - fx * w, y, w, h); g.restore(); }
    let q = g.createLinearGradient(0, 700, 0, H); q.addColorStop(0, 'rgba(6,5,9,0)'); q.addColorStop(.42, 'rgba(6,5,9,.86)'); q.addColorStop(1, 'rgba(6,5,9,.98)'); g.fillStyle = q; g.fillRect(0, 700, W, H - 700); q = g.createLinearGradient(0, 0, 0, 240); q.addColorStop(0, 'rgba(6,5,9,.8)'); q.addColorStop(1, 'rgba(6,5,9,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 240);
    // 上方：遊戲名稱、玩家
    text(g, '逐鹿', 62, 148, { size: 104, w: 400, font: 'Brush', gold: 1, glow: 'rgba(255,160,50,.8)' }); if (emb) g.drawImage(emb, W - 62 - 96, 60, 96, 96); const tr = R.titleOf(N.meta, N.uid);
    text(g, v.alias, W - 176, 106, { size: 44, al: 'right', max: 460, glow: 'rgba(0,0,0,.9)', blur: 12 }); text(g, ZL.FACTIONS[v.fac].full + (tr ? ' · ' + R.TITLES[tr] : '') + (R.fameOf(v) ? ' · ' + R.FAME[R.fameOf(v)].n : ''), W - 176, 146, { size: 28, w: 700, al: 'right', col: '#e3cf9f', glow: 'rgba(0,0,0,.9)', blur: 10 });
    // 下方：大字、說明、數字、頭像
    const st = o.stats || [], hasF = fl.length > 0; let y = 1262 - (st.length ? 104 : 0) - (hasF ? 124 : 0) - (o.note ? 44 : 0) - (o.sub ? 64 : 0);
    text(g, o.title, 58, y, { size: o.title.length > 5 ? 150 : 186, w: !o.name && ZL.br(o.title) ? 400 : 900, font: o.name ? SERIF : brush(o.title), max: W - 116, gold: !o.bad, col: '#ffd2c2', line: 'rgba(20,8,2,.9)', glow: o.bad ? 'rgba(255,60,30,.9)' : `rgba(${T.c2},.75)` });
    if (o.sub) { y += 72; text(g, o.sub, 62, y, { size: 46, max: W - 124, glow: 'rgba(0,0,0,.95)', blur: 10 }); } if (o.note) { y += 48; text(g, o.note, 62, y, { size: 31, w: 500, font: SANS, max: W - 124, col: '#d9cfb8' }); }
    if (hasF) { y += 78; let x = 112; const put = (f, i) => { disc(g, fc[i], x, y, 48, STAR[star(f)] || '#cfc6b2'); x += fl.length > 8 ? 95 : 112; }; if (two) { o.faces[0].forEach((f, i) => put(f, i)); text(g, o.vs || '勝', x + 2, y + 26, { size: 76, w: 400, font: brush(o.vs || '勝'), al: 'center', gold: 1 }); x += 118; g.save(); g.globalAlpha = .62; o.faces[1].forEach((f, i) => put(f, i + o.faces[0].length)); g.restore(); } else fl.forEach(put); y += 46; }
    if (st.length) { y += 78; const w = (W - 124) / Math.max(3, st.length); st.forEach(([k, n], i) => { text(g, k, 62 + i * w, y - 34, { size: 25, w: 500, font: SANS, col: '#b9ae96' }); text(g, String(n), 62 + i * w, y + 14, { size: 46, max: w - 18, gold: 1 }); }); }
    // 底部：掃描進遊戲
    g.fillStyle = 'rgba(233,196,122,.45)'; g.fillRect(62, 1299, W - 124, 2); if (qr) { g.imageSmoothingEnabled = false; g.drawImage(qr, W - 62 - 88, 1315, 88, 88); g.imageSmoothingEnabled = true; }
    text(g, '三國 · 地盤戰略', 62, 1354, { size: 31, w: 700, col: '#ecd9a8' }); text(g, 'rickychen-wq.github.io/zhulu', 62, 1393, { size: 24, w: 500, font: SANS, col: '#a89d86' });
    g.strokeStyle = 'rgba(233,196,122,.55)'; g.lineWidth = 3; g.strokeRect(22, 22, W - 44, H - 44); g.lineWidth = 9; g.strokeStyle = '#e9c47a'; for (const [x, z, a, b] of [[22, 22, 1, 1], [W - 22, 22, -1, 1], [22, H - 22, 1, -1], [W - 22, H - 22, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 62, z); g.lineTo(x, z); g.lineTo(x, z + b * 62); g.stroke(); }
    return c;
  }
  let open = false;
  async function show(o) {
    if (open || !ZL.view) return; open = true; SFX.tap(); const el = document.createElement('div'); el.id = 'shr'; el.innerHTML = '<div class="sw"><i></i></div>'; $('#stage').appendChild(el); let url = '', file = null;
    const end = () => { open = false; el.classList.add('out'); setTimeout(() => { el.remove(); if (url) URL.revokeObjectURL(url); }, 240); };
    el.addEventListener('click', e => { e.stopPropagation(); if (e.target === el || e.target.closest('.sx')) { SFX.tap(); end(); } });
    let blob; try { const c = await paint(o); blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); if (!blob) throw 0; } catch (e) { ZL.toast('圖片做不出來，等一下再試'); end(); return; } if (!el.isConnected) return;
    url = URL.createObjectURL(blob); try { file = new File([blob], `zhulu-${Date.now()}.jpg`, { type: 'image/jpeg' }); } catch (e) {} const can = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    el.innerHTML = `<button class="sx" aria-label="關閉">×</button><div class="sw"><img src="${url}" alt="炫耀卡"></div><div class="st2"><h2 class="br">炫耀一下</h2><p>${can ? '傳到群組、限時動態，或存成照片' : '長按圖片就能存起來'}</p>${can ? '<button class="btn gold" data-s="go">傳給朋友</button>' : `<a class="btn gold" download="zhulu.jpg" href="${url}">下載圖片</a>`}</div>`; el.classList.add('on');
    SFX.gong(); FX.spark(...ZL.mid(), 60, '255,214,140', [3, 13]);
    const b = el.querySelector('[data-s=go]'); if (b) b.onclick = async () => { SFX.tap(); try { await navigator.share({ files: [file] }); } catch (e) { if (e && e.name !== 'AbortError') ZL.toast('這支手機不能直接分享，長按圖片可以存起來'); } };
  }
  /* ---------- 各種場合的內容 ---------- */
  const fmt = ZL.fmt, face = u => ({ src: ZL.unitAv(u), s: (R.GEN[u.id] || {}).s }), heads = l => l.filter(Boolean).map(face), sum = (l, k) => l.reduce((a, u) => a + (u[k] || 0), 0), lost = l => sum(l, 'start') - sum(l, 'end'), lead = l => (l.find(u => u && R.GEN[u.id]) || {}).id, terr = { 平原: 'plain', 農田: 'farm', 森林: 'forest', 丘陵: 'hill', 山地: 'mount', 河岸: 'river', 城池: 'city' };
  const field = t => terr[t] && ZL.art('bt', terr[t]) ? `assets/bt/${terr[t]}.webp` : 'assets/bg-battle.webp', two = b => [heads(b.a), heads(b.d)];
  const war = b => [['我軍折損', fmt(lost(b.a))], ['殲敵', fmt(lost(b.d))], ['回合', b.rounds || '－']];
  /** 抽卡：一位或十位 */
  const pull = ids => { const l = ids.slice().sort((a, b) => R.GEN[b].s - R.GEN[a].s), id = l[0], G = R.GEN[id], n5 = ids.filter(i => R.GEN[i].s === 5).length, ten = ids.length > 1; return { hero: id, bg: 'assets/bg-market.webp', title: ten && n5 > 1 ? `一發${'零一二三四五六七八九十'[n5]}金` : G.n, sub: ten && n5 > 1 ? ids.filter(i => R.GEN[i].s === 5).map(i => R.GEN[i].n).join('、') : `${'★'.repeat(G.s)}　「${ZL.GI[id].title}」　${ZL.FACTIONS[G.f].full}`, note: ten ? `十連抽到 ${n5} 位五星武將` : `招牌戰法【${R.TAC['g_' + id].n}】`, faces: ten ? l : null }; };
  /** 試煉、修羅場、演武場 */
  const trial = (S, b) => ({ hero: lead(b.a), bg: field(S.terr), title: S.duel ? `第 ${b.rank} 名` : S.as ? `第 ${S.n} 層` : b.star >= 3 ? '三星通關' : '通關', name: S.duel || S.as, sub: S.duel ? `演武場　打贏 ${S.name}` : S.as ? `修羅場　${S.name}` : `百戰試煉 ${S.n}　${S.name}`, note: S.as ? `這一週全服第 ${b.rank} 名` : '', faces: two(b), stats: war(b) });
  /** 討伐：有場景圖就用場景，沒有就用武將 */
  const boss = (S, b) => { const B = R.BOSS[S.bz], sc = ZL.art('boss', S.bz), g = sc ? null : R.GEN[B.g] ? B.g : lead(b.a); return { hero: g, bg: sc ? ZL.Boss.pic(S.bz) : 'assets/ui/asura.webp', scene: sc, bad: true, title: b.kill ? '最後一擊' : fmt(b.dm), name: !b.kill, sub: b.kill ? `${B.n}倒在 ${ZL.view.alias} 手上` : `這一場對${B.n}打出的傷害`, faces: heads(b.a), stats: [b.kill ? ['這一場', fmt(b.dm)] : ['頭目還剩', Math.ceil(b.hp / b.max * 100) + '%'], ['今天累積', fmt(b.tot)], ['全服', `第 ${b.rank} 名`]] }; };
  /** 地圖上的戰報 */
  const report = r => {
    if (r.kind === 'fall') return { hero: (ZL.view.squads.find(s => s.g[0]) || { g: [null] }).g[0], bg: 'assets/ui/fall-1.webp', title: `攻破${r.name}`, sub: `${R.FAC_NAME[r.f]}的旗插上去了`, note: `${ZL.view.alias} 出了 ${r.pc}% 的力`, stats: r.top.slice(0, 3).map(x => [x.a, x.pc + '%']) };
    const bt = R.unpackBattle(r), def = r.kind === 'defend' || r.kind === 'raided', a = def ? r.d : r.a, d = def ? r.a : r.d, few = sum(a, 'start') < sum(d, 'start') * .85, foe = def ? r.by && r.by.a : r.gar && r.gar.a;
    return { hero: lead(a) || (ZL.view.squads[0].g[0]), bg: field(bt && bt.terr), title: few ? '以少勝多' : r.taken && r.city ? `攻下${r.name}` : r.kind === 'raid' ? '劫掠得手' : def ? '守住了' : r.rev ? '報仇成功' : '大獲全勝', sub: foe ? `${def ? '擋下' : '擊敗'} ${foe}` : `拿下 ${r.name}`, note: foe ? r.name : '', faces: [heads(a), heads(d)], stats: war({ a, d, rounds: r.rounds }) };
  };
  /** 個人名片 */
  const card = () => { const v = ZL.view, w = Math.max(0, ...v.squads.map((s, i) => s.g[0] ? R.power(R.squadUnits(v, i), v.starve) : 0)), t = R.titleOf(N.meta, N.uid), ar = (v.ar || {}).best; return { hero: ZL.avatarOf(v), title: v.alias, name: true, sub: `${ZL.FACTIONS[v.fac].full}${t ? ' · ' + R.TITLES[t] : ''}`, note: `武將 ${Object.keys(v.gens).length} 位${ar ? `　演武場最高第 ${ar} 名` : ''}`, faces: v.squads[0].g.filter(Boolean), stats: [['戰力', fmt(w)], ['領地', `${v.land.length} 格`], ['試煉', `第 ${R.trialTop(v)} 關`], ['勝場', fmt(v.wins || 0)]] }; };
  /** 小按鈕的 HTML（右上角或工具列都能放） */
  const btn = (cls, attr) => `<button class="shb ${cls || ''}" ${attr || ''} aria-label="炫耀"><svg viewBox="0 0 24 24"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>炫耀</button>`;
  ZL.Share = { open: show, btn, paint, pull, trial, boss, report, card };
})();
