/* 逐鹿後台：一位玩家的全部資料與調整、所有人總表、調整紀錄
 * 改東西先記在 E（路徑 → 新的值），按「看一下再存」列出每一項前後差別，確定了才送到伺服器。路徑的寫法和 functions/edit.js 一樣 */
window.ADMP = function (A) {
  const R = window.ZLR, { $, esc, fmt, ago, dt, toast, call, FAC, sheet, closeSheet } = A, G = R.GEN, IDS = Object.keys(G);
  let uid = '', W = null, tab = 'ov', E = {}, flt = 'own', busy = false, L = null, gflt = 6, pf = '', err = '', npw = '';
  const has = k => Object.prototype.hasOwnProperty.call(E, k), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), big = n => (n >= 1e8 ? (n / 1e8).toFixed(1).replace('.0', '') + '億' : n >= 1e5 ? Math.floor(n / 1e4) + '萬' : fmt(n));
  const face = (s, c) => { const [id, v] = String(s || 'guanyu').split(':'); return `<img class="${c || 'fc'}" loading="lazy" src="assets/face/${id}${v ? '-' + v : ''}.webp" alt="">`; };
  const OPN = { day: '每日戰局', auc: '拍賣會', arena: '演武場', boss: '全服討伐', asura: '修羅場' }, OK = { day: 'dayOpen', auc: 'auOpen', arena: 'arOpen', boss: 'bzOpen', asura: 'asOpen' }, AT = { day: '試煉第 3 關', auc: `試煉第 ${R.AU.open} 關`, arena: `試煉第 ${R.AR.open} 關`, boss: `試煉第 ${R.BZ.open} 關`, asura: `試煉第 ${R.AS.open} 關` };
  const awakeOf = (id, up) => up >= R.awakeAt(id), cardOf = id => { const g = W.p.gens[id], up = val(`gens.${id}.up`); return `assets/card/${id}${g && g.sk ? '-n' : awakeOf(id, up) ? '-x' : ''}.webp`; };

  /* ---------- 現在的值、要改成的值 ---------- */
  function cur(k) {
    const p = W.p, [a, b, c] = k.split('.'), g = a === 'gens' ? p.gens[b] : null;
    if (a === 'res') return Math.floor(p.res[b] || 0); if (a === 'bag') return (p.bag || {})[b] || 0; if (a === 'bld') return p.bld[b] || 0; if (a === 'trial') return R.trialTop(p); if (a === 'open') return (p.opn || {})[b] ? 1 : 0;
    if (a === 'gens') return c === 'own' ? (g ? 1 : 0) : !g ? (c === 'lv' || c === 'il' ? 1 : 0) : c === 'lv' ? R.genLv(g.exp) : c === 'up' ? g.up || 0 : c === 'so' ? Math.max(0, R.soulsOf(g)) : g.il || 1;
    if (a === 'skn') return (p.skn || {})[b] ? 1 : 0; if (a === 'tac') return p.tac[b] || 0; if (a === 'forms') return p.forms.includes(b) ? 1 : 0; if (a === 'fr') return (p.fr || {})[b] ? 1 : 0;
    if (a === 'gear') { const it = (p.gear || {})[b]; return b === '+' || c === 'del' || !it ? 0 : c === 's' ? it.s || 1 : it.l || 0; }
    return Math.round(p[a] || 0);
  }
  const val = k => (has(k) ? E[k] : cur(k)), own = id => !!val(`gens.${id}.own`);
  function put(k, v) {
    if (v === cur(k)) delete E[k]; else E[k] = v; const m = /^gens\.(\w+)\.own$/.exec(k);
    if (m && !v) for (const x of Object.keys(E)) if (x.startsWith(`gens.${m[1]}.`) && x !== k) delete E[x];      // 收回或不送了：其他的調整跟著不算
    bar();
  }
  const ro = () => !!(W && W.p.ai);

  /* ---------- 一項調整怎麼說 ---------- */
  const NM = { twd: '新台幣', coin: '銅幣', tokens: '招募令', tp: '戰法點', bp: '神兵圖紙', xt: '玄鐵', mr: '戰功（可以花）', mt: '本季戰功（決定官職）', horn: '年獸角', hb: '紅包' }, fv = f => (f && typeof f === 'object' && 'n' in f ? f.n : f), gn = id => (G[id] || { n: id }).n;
  function say([k, f0, t], p) {
    const [a, b, c] = k.split('.'), f = fv(f0), to = (x, y) => `<s>${x}</s> → <b>${y}</b>`;
    if (NM[k]) return `${NM[k]} ${to(fmt(f), fmt(t))}`; if (a === 'res') return `${b} ${to(fmt(f), fmt(t))}`; if (a === 'bag') return `${(R.ITEMS[b] || { n: b }).n} ${to(fmt(f), fmt(t))}`;
    if (a === 'bld') return `${(R.BLD[b] || { name: b }).name} ${to('Lv' + f, 'Lv' + t)}`; if (a === 'trial') return `試煉 ${to(`第 ${f} 關`, `第 ${t} 關`)}`; if (a === 'open') return t ? `打開 <b>${OPN[b]}</b>` : `關掉 <b>${OPN[b]}</b>`;
    if (a === 'gens') return c === 'own' ? (t ? `送 <b>${gn(b)}</b>` : `收回 <b>${gn(b)}</b>`) : `${gn(b)} ${c === 'lv' ? to('Lv' + f, 'Lv' + t) : c === 'up' ? '突破 ' + to(f + ' 階', t + ' 階') : c === 'so' ? '將魂 ' + to(f, t) : '自帶戰法 ' + to('Lv' + f, 'Lv' + t)}`;
    if (a === 'skn') return `${t ? '送' : '收回'}造型 <b>${gn(b)}・${R.SKIN_N[b]}</b>`; if (a === 'tac') return `戰法 ${(R.TAC[b] || { n: b }).n} ${to(f ? 'Lv' + f : '沒學', t ? 'Lv' + t : '沒學')}`; if (a === 'forms') return `${t ? '學會' : '忘掉'}陣形 <b>${R.FORMS[b].n}</b>`; if (a === 'fr') return `${t ? '送' : '收回'}頭像框 <b>${R.FRAMES[b].n}</b>`;
    if (a === 'gear' && b === '+') return `送 <b>${R.GEAR[c].n}</b> ×${Array.isArray(t) ? t.length : t}`;
    if (a === 'gear') { const B = R.GEAR[(f0 && (f0.b || (f0.it || {}).b)) || ((p || (W && W.p) || { gear: {} }).gear[b] || {}).b] || { n: '兵器' }; return c === 'del' ? `收回 <b>${B.n}</b>` : `${B.n} ${c === 'l' ? to('+' + f, '+' + t) : to(f + ' 星', t + ' 星')}`; }
    return esc(k);
  }
  /** 送武將要排在最前面，跟伺服器做的順序一樣 */
  const list = () => Object.keys(E).sort((x, y) => /\.own$/.test(y) - /\.own$/.test(x)).map(k => [k, cur(k), E[k]]);
  function bar() {
    let el = $('#pbar'); const n = Object.keys(E).length; if (!el) { el = document.createElement('div'); el.id = 'pbar'; document.body.appendChild(el); }
    el.classList.toggle('on', n > 0 && A.page === 'player'); if (n) el.innerHTML = `<span>改了 <b>${n}</b> 項，還沒存</span><button class="btn ghost" data-a="drop">不改了</button><button class="btn gold" data-a="ask">看一下再存</button>`;
  }

  /* ---------- 小元件 ---------- */
  const step = (k, min, max, s, o) => `<div class="stp${has(k) ? ' ch' : ''}" data-k="${k}" data-min="${min}" data-max="${max}" data-s="${s || 1}"><button data-d="-1" aria-label="減少">−</button><input type="number" inputmode="numeric" value="${val(k)}" aria-label="${esc((o || {}).n || '')}"><button data-d="1" aria-label="增加">＋</button></div>`;
  const sw = (k, on, t) => `<button class="swt${on ? ' on' : ''}${has(k) ? ' ch' : ''}" data-sw="${k}"><i></i>${t}</button>`;
  const pic = (src, c) => `<img class="${c || 'pi'}" loading="lazy" src="assets/${src}.webp" alt="">`;

  /* ---------- 總覽 ---------- */
  const K = { attack: r => (r.win ? (r.taken ? '佔領' : '打贏') : r.draw ? '打平' : '打輸'), raid: r => (r.win ? '劫掠成功' : r.draw ? '劫掠打平' : '劫掠失敗'), defend: r => (r.dwin ? '守住' : r.draw ? '守平' : '守輸'), raided: r => (r.dwin ? '擋下劫掠' : '主城被搶'), lost: () => '丟了地', miss: () => '撲空', plot: r => (r.win ? '計謀得逞' : '計謀失敗'), plotted: r => (r.dwin ? '識破計謀' : '中計'), fall: () => '攻破城池', poke: () => '收到貼圖' };
  const good = r => (['defend', 'raided', 'plotted'].includes(r.kind) ? r.dwin : r.win);
  function ov() {
    const p = W.p, D = A.D, row = (D ? D.players : []).find(x => x.uid === uid) || {}, st = { home: '在城裡', out: '出征中', gar: '駐守' }, pw = i => (p.squads[i].g[0] ? R.power(R.squadUnits(p, i), p.starve) : 0), box = (n, v) => `<div><small>${n}</small><b>${v}</b></div>`;
    const sq = p.squads.map((s, i) => [s, i]).filter(([s, i]) => i < R.squadSlots(p));
    return `<div class="grid3">
        ${box('勢力分數', fmt(row.score || R.seasonScore(p)))}${box('土地', `${p.land.length}／${R.landMax(p)}`)}${box('主城府', 'Lv' + p.bld.palace)}
        ${box('最強戰力', fmt(Math.max(0, ...p.squads.map((s, i) => pw(i)))))}${box('武將', `${Object.keys(p.gens).length}／${IDS.length}`)}${box('試煉', `第 ${R.trialTop(p)} 關`)}
        ${box('官職', W.title ? R.TITLES[W.title] : '沒有')}${box('勝場', fmt(p.wins))}${box('抽過', `${fmt(p.pulls || 0)} 次`)}
        ${box('名號', `${Object.keys(p.fame || {}).length}／${R.FAME_IDS.length}`)}${box('通知', p.push ? '已開' : '未開')}${box('創角', p.created ? dt(p.created).split(' ')[0] : '—')}
      </div>
      <h3>部隊</h3><div class="sqs">${sq.map(([s, i]) => `<div class="sqr"><em>${'一二三四五'[i]}</em><span>${s.g.map(id => (id ? face(id + (awakeOf(id, (p.gens[id] || {}).up || 0) ? ':x' : '')) : '<i class="no"></i>')).join('')}</span><div><b>${s.g[0] ? gn(s.g[0]) + ' 隊' : '空的'}</b><small>${s.g[0] ? `${s.st === 'gar' && s.amb ? '埋伏' : st[s.st] || ''} · 兵 ${fmt(s.tr.reduce((a, b) => a + b, 0))}` : '沒有編武將'}</small></div><b class="pw">${s.g[0] ? fmt(pw(i)) : ''}</b></div>`).join('')}</div>
      ${ro() ? '' : `<div class="row"><button class="btn gold" data-a="give">發獎勵給他</button></div>
      <div class="sec"><h3>登入密碼</h3><p class="dim t13">帳號 <b class="au">${esc(W.acct || '—')}</b>。密碼存進去就打亂了，誰都看不到原本的，忘記只能換新的。</p>
        <div class="pwr"><input id="usrPw" type="text" maxlength="32" placeholder="新密碼（6 到 32 個字）" value="${esc(npw)}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"><button class="btn ghost" data-a="rnd">幫我想</button><button class="btn gold" data-a="pw">換掉</button></div><div id="pwOk"></div></div>
      <div class="sec"><h3>頭像框</h3><div class="frs">${R.FRAME_IDS.map(id => `<button class="${val('fr.' + id) ? 'on' : ''}${has('fr.' + id) ? ' ch' : ''}" data-sw="fr.${id}">${pic('fr/' + id)}<small>${R.FRAMES[id].n}</small></button>`).join('')}</div></div>`}
      <div class="sec"><h3>最近的戰報</h3>${W.rep.length ? W.rep.map(r => `<div class="rpl"><i class="${r.draw || r.kind === 'miss' || r.kind === 'poke' ? '' : good(r) ? 'w' : 'l'}">${(K[r.kind] || (() => '戰報'))(r)}</i><span>${esc(r.name || '')}${r.lv && r.kind === 'attack' ? ` <small>Lv${r.lv}</small>` : ''}${r.by && r.by.a ? ` <small>${esc(r.by.a)}</small>` : r.foe && r.foe.a ? ` <small>${esc(r.foe.a)}</small>` : ''}</span><small>${ago(r.t)}</small></div>`).join('') : '<p class="dim t13">還沒有戰報</p>'}</div>
      ${ro() ? '' : `<div class="sec"><h3>管理</h3><div class="row" style="margin-top:0"><button class="btn ghost" data-a="pass">${A.inGate(uid) ? '取消維護中通行' : '維護中允許進入'}</button><button class="btn ghost" data-a="gmok">${p.gmok ? '收回管理員按鈕' : '給他管理員按鈕'}</button><button class="btn ${p.ban ? 'ghost' : 'danger'}" data-a="ban">${p.ban ? '解除停權' : '停權'}</button><button class="btn danger" data-a="del">刪除角色</button></div><p class="dim" style="font-size:12px;margin-top:8px">刪除角色會放掉他的土地、名字和國家名額，不能復原。</p></div>`}`;
  }

  /* ---------- 武將 ---------- */
  function gens() {
    const F = { own: ['有的', id => own(id)], no: ['沒有的', id => !own(id)], all: ['全部', () => true], wei: ['魏', id => G[id].f === 'wei'], shu: ['蜀', id => G[id].f === 'shu'], wu: ['吳', id => G[id].f === 'wu'], qun: ['群', id => G[id].f === 'qun'] };
    const n = IDS.filter(own).length, l = IDS.filter(F[flt][1]).sort((a, b) => own(b) - own(a) || G[b].s - G[a].s || val(`gens.${b}.up`) - val(`gens.${a}.up`) || val(`gens.${b}.lv`) - val(`gens.${a}.lv`));
    return `<div class="chips">${Object.keys(F).map(k => `<button data-flt="${k}" class="${k === flt ? 'on' : ''}">${F[k][0]}${k === 'own' ? ' ' + n : k === 'no' ? ' ' + (IDS.length - n) : ''}</button>`).join('')}</div>
      ${ro() ? '' : `<details class="card bt"><summary>一次改很多</summary><div class="row"><button class="btn ghost" data-b="own">沒有的全部送他</button><button class="btn ghost" data-b="lv">有的全部 Lv${R.LV_MAX}</button><button class="btn ghost" data-b="up">有的全部滿階</button></div></details>`}
      <div class="gcs">${l.map(id => { const o = own(id), up = val(`gens.${id}.up`), ch = Object.keys(E).some(k => k.startsWith(`gens.${id}.`) || k === 'skn.' + id); return `<button class="gc s${G[id].s}${o ? '' : ' no'}${ch ? ' ch' : ''}" data-g="${id}"><img loading="lazy" src="${cardOf(id)}" alt=""><b>${G[id].n}</b>${o ? `<span>Lv${val(`gens.${id}.lv`)}</span>${up ? `<i>${up} 階</i>` : ''}` : '<span>沒有</span>'}</button>`; }).join('') || '<p class="dim t13" style="grid-column:1/-1;padding:20px 0;text-align:center">這一類沒有武將</p>'}</div>`;
  }
  let gid = '';
  function genSheet(id) {
    gid = id; const p = W.p, g = p.gens[id], o = own(id), k = x => `gens.${id}.${x}`, up = val(k('up')), at = R.awakeAt(id), T = R.TAC[R.innate(id)], D = A.D, sc = $('#sheet .box'), y = $('#sheet').classList.contains('on') && sc.dataset.g === id ? sc.scrollTop : 0;
    const who = (D ? D.players : []).filter(x => x.g && x.g[id] != null && x.uid !== uid).map(x => ({ a: x.alias, up: x.g[id] % 10, lv: Math.floor(x.g[id] / 10) })).sort((a, b) => b.up - a.up || b.lv - a.lv), sq = p.squads.findIndex(s => s.g.includes(id));
    sheet(`<div class="gh s${G[id].s}"><img src="${cardOf(id)}" alt=""><div><b>${G[id].n}</b><p>${'★'.repeat(G[id].s)}　${{ wei: '魏國', shu: '蜀國', wu: '吳國', qun: '群雄' }[G[id].f]} · ${{ cav: '騎兵', inf: '步兵', arc: '弓兵' }[G[id].tp] || ''}</p>${o && g ? `<p class="dim">${sq >= 0 ? `在第${'一二三四五'[sq]}隊` : '沒有編在隊伍裡'}</p><p class="dim">戰法 ${(g.t || []).filter(Boolean).map(t => R.TAC[t].n).join('、') || '沒裝'}</p><p class="gq">${(g.eq || []).map(e => (e && p.gear[e] ? pic('gear/' + p.gear[e].b) : '')).join('')}</p>` : `<p class="dim">${o ? '存了之後就會送給他' : '他還沒有這位武將'}</p>`}</div></div>
      ${ro() ? `<p class="t13 dim">Lv${val(k('lv'))} · 突破 ${up} 階</p>` : o ? `
      <div class="fd"><label>突破<small>第 ${at} 階覺醒，換成覺醒立繪</small></label><div class="seg" data-k="${k('up')}">${[0, 1, 2, 3, 4, 5].map(n => `<button data-v="${n}" class="${n === up ? 'on' : ''}${n === at ? ' ax' : ''}">${n}</button>`).join('')}</div></div>
      <div class="fd"><label>等級<small>1 到 ${R.LV_MAX}</small></label>${step(k('lv'), 1, R.LV_MAX, 1)}<input type="range" min="1" max="${R.LV_MAX}" value="${val(k('lv'))}" data-r="${k('lv')}"></div>
      <div class="fd"><label>將魂<small>拿來突破或傳承</small></label>${step(k('so'), 0, 999, 1)}</div>
      <div class="fd"><label>${T.n}<small>自帶戰法等級</small></label>${step(k('il'), 1, R.TAC_MAX, 1)}</div>
      ${R.SKINS.includes(id) ? `<div class="fd"><label>${R.SKIN_N[id]}<small>新春造型</small></label>${sw('skn.' + id, val('skn.' + id), val('skn.' + id) ? '有了' : '沒有')}</div>` : ''}
      <div class="row"><button class="btn gold" data-a="ok">好</button>${g ? `<button class="btn danger" data-sw="${k('own')}" style="flex:none">收回</button>` : `<button class="btn ghost" data-sw="${k('own')}" style="flex:none">不送了</button>`}</div>` : `<div class="row"><button class="btn gold" data-sw="${k('own')}">${g ? '不收回了' : `送他${G[id].n}`}</button></div>`}
      <p class="who">${who.length ? `其他 ${who.length} 位主公也有：${who.slice(0, 12).map(x => `${esc(x.a)}<small>（${x.up} 階 Lv${x.lv}）</small>`).join('、')}${who.length > 12 ? '…' : ''}` : '其他主公都還沒有他'}</p>`);
    sc.dataset.g = id; sc.scrollTop = y;
  }

  /* ---------- 兵器 ---------- */
  const QN = { 6: '神器', 5: '傳說', 4: '套裝', 1: '散件' }, qOf = b => (R.GEAR[b].own ? 6 : R.GEAR[b].q === 5 ? 5 : R.GEAR[b].set ? 4 : 1), qc = b => R.GQ[R.GEAR[b].q].c;
  function gear() {
    const p = W.p, l = Object.entries(p.gear || {}).sort((a, b) => R.GEAR[b[1].b].q - R.GEAR[a[1].b].q || (b[1].l || 0) - (a[1].l || 0)), add = Object.keys(E).filter(k => k.startsWith('gear.+.'));
    return `${ro() ? '' : '<div class="row" style="margin-top:0"><button class="btn gold" data-a="gadd">送兵器</button></div>'}
      ${add.length ? `<div class="card adds"><h3>準備送的</h3>${add.map(k => { const b = k.slice(7); return `<span>${pic('gear/' + b)}${R.GEAR[b].n} ×${E[k]}<button data-del="${k}" aria-label="不送了">×</button></span>`; }).join('')}</div>` : ''}
      <p class="dim t13">共 ${l.length}／${R.GEAR_MAX} 件，點一件可以改強化和星數</p>
      <div class="ges">${l.map(([e, it]) => { const o = R.gearOwner(p, e), del = val(`gear.${e}.del`), ch = Object.keys(E).some(k => k.startsWith(`gear.${e}.`)); return `<button class="ge${del ? ' no' : ''}${ch ? ' ch' : ''}" data-e="${e}" style="--q:${qc(it.b)}">${pic('gear/' + it.b)}<b>${R.GEAR[it.b].n}</b><span>+${val(`gear.${e}.l`)}${R.GEAR[it.b].own ? ` · ${val(`gear.${e}.s`)}★` : ''}</span>${o ? face(o) : ''}</button>`; }).join('') || '<p class="dim t13" style="grid-column:1/-1;padding:20px 0;text-align:center">一件兵器都沒有</p>'}</div>`;
  }
  function gearSheet(e) {
    const p = W.p, it = p.gear[e], B = R.GEAR[it.b], o = R.gearOwner(p, e), st = R.gearStat(it).map((v, i) => (v ? `${['武力', '智力', '統率', '速度'][i]} +${Math.round(v * 10) / 10}` : '')).filter(Boolean).join('、');
    sheet(`<div class="gh" style="--q:${qc(it.b)}"><img class="sq" src="assets/gear/${it.b}.webp" alt=""><div><b>${B.n}</b><p>${R.GQ[B.q].n} · ${R.SLOT_N[B.s]}${B.own ? ` · ${gn(B.own)}專屬` : B.set ? ` · ${R.SETS[B.set].n}套裝` : ''}</p><p class="dim">${st}</p><p class="dim">${o ? gn(o) + '穿著' : '沒人穿'}${it.x && it.x.length ? ' · ' + it.x.map(R.affText).join('、') : ''}</p></div></div>
      ${ro() ? '' : `<div class="fd"><label>強化<small>+5、+10、+15 各多一條詞條</small></label>${step(`gear.${e}.l`, 0, R.GEAR_LV, 1)}</div>${B.own ? `<div class="fd"><label>星數<small>1 到 ${R.STAR_MAX}</small></label><div class="seg" data-k="gear.${e}.s">${[1, 2, 3, 4, 5].map(n => `<button data-v="${n}" class="${n === val(`gear.${e}.s`) ? 'on' : ''}">${n}</button>`).join('')}</div></div>` : ''}
      <div class="row"><button class="btn gold" data-a="ok">好</button><button class="btn ${val(`gear.${e}.del`) ? 'ghost' : 'danger'}" data-sw="gear.${e}.del" style="flex:none">${val(`gear.${e}.del`) ? '不收回了' : '收回'}</button></div>`}`);
    $('#sheet .box').dataset.g = 'e:' + e;
  }
  function gaddSheet() {
    const p = W.p, mine = new Set(Object.values(p.gear || {}).map(x => x.b)), y = $('#sheet .box').dataset.g === '+' ? $('#sheet .box').scrollTop : 0;
    sheet(`<h3>送兵器</h3><div class="chips">${[6, 5, 4, 1].map(q => `<button data-gq="${q}" class="${q === gflt ? 'on' : ''}">${QN[q]}</button>`).join('')}</div><p class="dim t13" style="margin:-2px 0 10px">${gflt === 6 ? '神器一種只能有一件，對應的武將穿上會人器合一' : '點一下送一件，再點就多送一件'}</p>
      <div class="ges">${R.GEAR_IDS.filter(b => qOf(b) === gflt).map(b => { const k = 'gear.+.' + b, n = E[k] || 0, no = R.GEAR[b].own && mine.has(b); return `<button class="ge${no ? ' no' : ''}${n ? ' ch' : ''}" data-add="${b}" ${no ? 'disabled' : ''} style="--q:${qc(b)}">${pic('gear/' + b)}<b>${R.GEAR[b].n}</b><span>${no ? '已經有了' : n ? `送 ${n} 件` : R.GEAR[b].own ? gn(R.GEAR[b].own) : R.SLOT_N[R.GEAR[b].s]}</span></button>`; }).join('')}</div><div class="row sty"><button class="btn gold" data-a="ok">好</button></div>`);
    $('#sheet .box').dataset.g = '+'; $('#sheet .box').scrollTop = y;
  }

  /* ---------- 戰法 ---------- */
  function tacs() {
    const p = W.p;
    return `<h3>陣形</h3><div class="frm">${R.FORM_IDS.map(id => `<button class="${val('forms.' + id) ? 'on' : ''}${has('forms.' + id) ? ' ch' : ''}" data-sw="forms.${id}" ${ro() ? 'disabled' : ''}>${pic('form/' + id)}<small>${R.FORMS[id].n}</small></button>`).join('')}</div>
      <h3 style="margin-top:14px">可以學的戰法 <small class="dim">學會 ${R.LEARN.filter(t => val('tac.' + t)).length}／${R.LEARN.length}</small></h3>
      ${ro() ? '' : `<div class="row" style="margin:0 0 10px"><button class="btn ghost" data-b="tac1">沒學的全部學會</button><button class="btn ghost" data-b="tac10">全部 Lv${R.TAC_MAX}</button></div>`}
      <div class="tcs">${R.LEARN.map(t => { const v = val('tac.' + t), o = R.tacOwner(p, t); return `<div class="tc${v ? '' : ' no'}${has('tac.' + t) ? ' ch' : ''}">${pic('tac/' + t)}<div><b>${R.TAC[t].n}</b><small>${R.TAC[t].q} 級${o ? ' · ' + gn(o) : ''}</small></div>${ro() ? `<em>${v ? 'Lv' + v : '沒學'}</em>` : step('tac.' + t, 0, R.TAC_MAX, 1)}</div>`; }).join('')}</div>`;
  }

  /* ---------- 道具 ---------- */
  const IT = [['twd', 'item/twd', 999999, 50], ['tokens', 'item/token', 99999, 10], ['coin', 'item/coin', 99999999, 1000], ['tp', 'item/tp', 999999, 50], ['bp', 'item/bp', 99999, 5], ['xt', 'item/xt', 99999, 10], ['mr', 'item/mr', 999999, 100], ['mt', 'item/mr', 999999, 60], ['horn', 'item/horn', 999, 1], ['hb', 'item/hongbao', 99, 1]], RI = { 糧: 'item/grain', 木: 'item/wood', 鐵: 'item/iron', 石: 'item/stone' };
  const line = (k, img, n, max, s) => `<div class="it${has(k) ? ' ch' : ''}">${pic(img)}<div><b>${n}</b><small>${has(k) ? `原本 ${fmt(cur(k))}` : cur(k) >= 1e5 ? big(cur(k)) : ''}</small></div>${ro() ? `<em>${fmt(cur(k))}</em>` : step(k, 0, max, s, { n })}</div>`;
  const items = () => `<h3>錢和材料</h3><div class="its">${IT.map(([k, i, m, s]) => line(k, i, NM[k], m, s)).join('')}</div><h3 style="margin-top:14px">資源 <small class="dim">倉庫上限 ${big(R.cap(W.p))}，給超過也不會不見</small></h3><div class="its">${R.RES.map(k => line('res.' + k, RI[k], { 糧: '糧草', 木: '木材', 鐵: '鐵礦', 石: '石材' }[k], 99999999, 10000)).join('')}</div><h3 style="margin-top:14px">行囊</h3><div class="its">${Object.keys(R.ITEMS).map(id => line('bag.' + id, 'item/' + id, R.ITEMS[id].n, 9999, 1)).join('')}</div>`;

  /* ---------- 進度：功能、試煉、建築 ---------- */
  function prog() {
    const p = W.p, t = val('trial.top'), pal = val('bld.palace');
    return `<h3>功能開放</h3><div class="ops">${Object.keys(OPN).map(k => { const mine = val('open.' + k), nat = R[OK[k]](Object.assign({}, p, { opn: null })); return `<div class="op${has('open.' + k) ? ' ch' : ''}"><div><b>${OPN[k]}</b><small>${nat ? '他自己打到了' : mine ? '你幫他開的' : `還沒開（${AT[k]}）`}</small></div>${nat ? '<em class="gn">已開</em>' : ro() ? `<em>${mine ? '已開' : '未開'}</em>` : sw('open.' + k, mine, mine ? '開' : '關')}</div>`; }).join('')}</div>
      ${ro() ? '' : '<div class="row"><button class="btn ghost" data-b="open">全部打開</button></div>'}
      <h3 style="margin-top:16px">百戰試煉</h3><div class="it${has('trial.top') ? ' ch' : ''}">${pic('item/trophy')}<div><b>打到第 ${t} 關</b><small>直接跳關的不會給首次通關獎勵</small></div>${ro() ? '' : step('trial.top', 0, R.TRIALS.length, 1)}</div>
      <h3 style="margin-top:16px">建築 <small class="dim">其他建築不會超過主城府</small></h3>${ro() ? '' : `<div class="row" style="margin:0 0 10px"><button class="btn ghost" data-b="bld">全部升到跟主城府一樣</button></div>`}
      <div class="its">${Object.keys(R.BLD).map(id => { const k = 'bld.' + id, q = (p.queue || []).find(x => x.id === id), mx = id === 'palace' ? 20 : Math.min(R.BLD[id].max || 20, Math.max(cur(k), pal)); return `<div class="it${has(k) ? ' ch' : ''}">${pic('bld/' + id)}<div><b>${R.BLD[id].name}</b><small>${q ? '正在升級' : id === 'drill' ? `可以帶 ${clamp(val(k), 1, 5)} 隊` : id === 'palace' ? `可以佔 ${R.landMax({ bld: { palace: pal } })} 塊地` : ''}</small></div>${ro() ? `<em>Lv${cur(k)}</em>` : step(k, 0, mx, 1)}</div>`; }).join('')}</div>`;
  }

  /* ---------- 紀錄 ---------- */
  const KN = { edit: '調整', give: '發獎勵', pw: '重設登入密碼', ban: '停權', unban: '解除停權', del: '刪除角色', open: '正式開服', openAt: '設定自動開服', openNo: '取消自動開服', wipe: '全服歸零', code: '新增兌換碼', codeDel: '刪除兌換碼', fun_box: '開盲盒拍賣', fun_chest: '開天降寶箱', fun_dbl: '開雙倍資源', gmOn: '給管理員按鈕', gmOff: '收回管理員按鈕' };
  async function logs(all) { try { const r = await call('alog', all ? {} : { uid }); L = { all: !!all, uid, l: r.l }; } catch (e) { L = { all: !!all, uid, l: [], err: e.message }; } A.draw(); }
  const logRow = (x, all) => `<div class="card lgr${x.un ? ' un' : ''}"><div class="h"><b>${KN[x.k] || x.k}${all ? `　<span class="au">${esc(x.a)}</span>` : ''}</b><small>${dt(x.t)}</small></div>${x.ch && x.ch.length ? `<p>${x.ch.slice(0, 14).map(c => say(c, { gear: {} })).join('<br>')}${x.ch.length > 14 ? `<br><small>…還有 ${x.ch.length - 14} 項</small>` : ''}</p>` : ''}${x.x ? `<p class="dim">「${esc(x.x)}」</p>` : ''}${x.un ? `<small class="dim">${ago(x.un)}復原了</small>` : x.ch && x.ch.length && x.u !== 'all' ? `<button class="btn ghost sm" data-undo="${x.id}">復原這一筆</button>` : ''}</div>`;
  function logTab() { if (!L || L.all || L.uid !== uid) { logs(false); return '<div class="empty">讀取中…</div>'; } return L.err ? `<div class="empty">${esc(L.err)}</div>` : L.l.map(x => logRow(x)).join('') || '<div class="empty">還沒有調整過他</div>'; }
  const logAll = () => { if (!L || !L.all) { logs(true); return '<div class="empty">讀取中…</div>'; } return `<p class="dim t13">最近 80 筆。復原會照那一筆改回去；數量是扣回當初多給的，不會動到他自己賺的</p>${L.err ? `<div class="empty">${esc(L.err)}</div>` : L.l.map(x => logRow(x, 1)).join('') || '<div class="empty">還沒有任何調整</div>'}`; };

  /* ---------- 整頁 ---------- */
  const TABS = [['ov', '總覽', ov], ['gen', '武將', gens], ['gear', '兵器', gear], ['tac', '戰法', tacs], ['item', '道具', items], ['prog', '進度', prog], ['log', '紀錄', logTab]];
  function page() {
    if (err) return `<div class="tools"><button class="btn ghost" data-a="back">‹ 玩家</button></div><div class="card empty">讀取失敗：${esc(err)}</div>`; if (!W) return '<div class="loading"><div style="text-align:center"><i></i><div>讀取中…</div></div></div>'; const p = W.p;
    return `<div class="card pt" style="--f:${FAC[p.fac][1]}"><button class="bk0" data-a="back" aria-label="回玩家列表">‹</button>${face(R.avatarOf(p), 'av')}<div><b>${esc(p.alias)}</b><span>${ro() ? 'AI 諸侯，只能看' : `帳號 ${esc(W.acct || '—')}`} · ${FAC[p.fac][0]} · ${ago(Math.max(p.seen || 0, p.last && !p.ai ? W.last || 0 : 0))}</span></div>${p.ban ? '<i class="tag ban">停權中</i>' : ''}</div>
      <div class="ptabs">${TABS.map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div class="ptb" data-tab-body="${tab}">${TABS.find(x => x[0] === tab)[2]()}</div>`;
  }
  async function open(id, t) { uid = id; W = null; err = ''; E = {}; npw = ''; tab = t || 'ov'; A.go('player'); scrollTo(0, 0); await read(); }
  async function read() { const id = uid; try { const r = await call('player', { uid: id }); if (id !== uid) return; W = r; err = ''; } catch (e) { if (id !== uid) return; err = e.message; } A.draw(); bar(); }
  const redraw = () => { const y = scrollY; A.draw(); scrollTo(0, y); }, box = () => $('#sheet').classList.contains('on') ? $('#sheet .box').dataset.g : '', resheet = () => { const g = box(); if (!g) return; if (g === '+') gaddSheet(); else if (g.startsWith('e:')) gearSheet(g.slice(2)); else if (G[g]) genSheet(g); };
  const both = () => { redraw(); resheet(); };

  /** 存之前先列出每一項 */
  function ask() {
    const l = list(); if (!l.length) return; let tell = true; try { tell = localStorage.getItem('zl-adm-tell') !== '0'; } catch (e) {}
    sheet(`<h3>要幫 ${esc(W.p.alias)} 改這 ${l.length} 項</h3><div class="chl">${l.map(c => `<div>${say(c)}</div>`).join('')}</div>
      <div class="form" style="margin-top:12px"><div class="sw"><span>跳出來告訴他（只會說多給了什麼）</span><input type="checkbox" id="tell" ${tell ? 'checked' : ''}></div><label>附一句話<input id="tellX" maxlength="60" placeholder="例如：補償你剛剛的 bug"></label></div>
      <div class="row"><button class="btn ghost" data-a="ok">再改一下</button><button class="btn gold" data-a="save">確定，存起來</button></div>`); $('#sheet .box').dataset.g = '';
  }
  async function save(b) {
    if (busy) return; busy = true; b.disabled = true; b.textContent = '儲存中…'; const tell = $('#tell').checked, text = $('#tellX').value; try { localStorage.setItem('zl-adm-tell', tell ? '1' : '0'); } catch (e) {}
    try { const r = await call('edit', { uid, set: E, tell, text }); W.p = r.p; E = {}; L = null; closeSheet(); toast(`存好了，改了 ${r.ch.length} 項`); redraw(); bar(); A.stale(); }
    catch (e) { toast(e.message); b.disabled = false; b.textContent = '確定，存起來'; } busy = false;
  }
  const WORD = ['tiger', 'dragon', 'horse', 'sword', 'arrow', 'river', 'stone', 'eagle', 'flame', 'cloud'], rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const bulk = { own: () => IDS.forEach(id => own(id) || put(`gens.${id}.own`, 1)), lv: () => IDS.filter(own).forEach(id => put(`gens.${id}.lv`, R.LV_MAX)), up: () => IDS.filter(own).forEach(id => put(`gens.${id}.up`, R.UP_MAX)), tac1: () => R.LEARN.forEach(t => val('tac.' + t) || put('tac.' + t, 1)), tac10: () => R.LEARN.forEach(t => put('tac.' + t, R.TAC_MAX)), open: () => Object.keys(OPN).forEach(k => R[OK[k]](Object.assign({}, W.p, { opn: null })) || put('open.' + k, 1)), bld: () => Object.keys(R.BLD).forEach(id => id === 'palace' || put('bld.' + id, Math.max(val('bld.' + id), Math.min(R.BLD[id].max || 20, val('bld.palace'))))) };

  async function click(e) {
    const q = s => e.target.closest(s), pl = q('[data-uid]'); if (view === 'time' && A.page === 'players' && window.ADMT.click(e)) { A.draw(); return; } if (pl && A.page === 'players') { open(pl.dataset.uid); return; }
    const th = q('[data-th]'); if (th) { const k = th.dataset.th; ts = ts[0] === k ? [k, -ts[1]] : [k, -1]; redraw(); return; } const vw = q('[data-view]'); if (vw) { view = vw.dataset.view; A.draw(); return; }
    const un = q('[data-undo]'); if (un) { if (!confirm('把這一筆改回去？')) return; un.disabled = true; try { const r = await call('undo', { id: un.dataset.undo }); if (W && W.p.uid === r.p.uid) W.p = r.p; toast('復原了'); L = null; A.stale(); redraw(); } catch (x) { toast(x.message); un.disabled = false; } return; }
    if (A.page !== 'player' || !W) { if (q('[data-a=back]')) A.go('players'); return; }
    const t = q('[data-tab]'); if (t) { tab = t.dataset.tab; if (tab === 'log') L = null; A.draw(); const h = $('.ptabs').getBoundingClientRect().top + scrollY; if (scrollY > h) scrollTo(0, h); return; }
    const f = q('[data-flt]'); if (f) { flt = f.dataset.flt; redraw(); return; } const gq = q('[data-gq]'); if (gq) { gflt = +gq.dataset.gq; $('#sheet .box').dataset.g = ''; gaddSheet(); return; }
    const dl = q('[data-del]'); if (dl) { put(dl.dataset.del, 0); redraw(); return; } const ad = q('[data-add]'); if (ad) { const b = ad.dataset.add, k = 'gear.+.' + b; put(k, R.GEAR[b].own ? (E[k] ? 0 : 1) : ((E[k] || 0) + 1) % 11); both(); return; }
    const s = q('[data-sw]'); if (s && !s.disabled) { const k = s.dataset.sw; if (/^gens\..+\.own$/.test(k) && val(k) && cur(k) && !confirm(`收回${gn(k.split('.')[1])}？存了之後，他的等級和突破會一起不見。`)) return; put(k, val(k) ? 0 : 1); both(); return; }
    const sg = q('.seg [data-v]'); if (sg) { put(sg.parentNode.dataset.k, +sg.dataset.v); both(); return; }
    const bk = q('[data-b]'); if (bk) { bulk[bk.dataset.b](); redraw(); toast('排好了，按下面的「看一下再存」才會生效'); return; }
    const g = q('[data-g].gc'); if (g) { genSheet(g.dataset.g); return; } const ge = q('[data-e].ge'); if (ge) { gearSheet(ge.dataset.e); return; }
    const a = q('[data-a]'); if (!a) return; const k = a.dataset.a, run = async (fn, ok) => { a.disabled = true; try { await fn(); toast(ok); A.stale(); await read(); } catch (x) { toast(x.message); a.disabled = false; } };
    if (k === 'back') { if (Object.keys(E).length && !confirm('還有改了沒存的，確定離開？')) return; E = {}; bar(); A.go('players'); }
    else if (k === 'ok') closeSheet(); else if (k === 'ask') ask(); else if (k === 'save') save(a); else if (k === 'drop') { E = {}; bar(); redraw(); } else if (k === 'gadd') gaddSheet();
    else if (k === 'give') { sheet(`<h3>發獎勵給 ${esc(W.p.alias)}</h3><p class="dim t13" style="margin:-4px 0 10px">這裡是「多給」，會加上去並跳出來告訴他。要改成某個數字，用「道具」分頁</p><div id="giveOne">${A.giveForm(false)}</div><div class="row"><button class="btn gold" data-a="giveGo">發送</button></div>`); $('#sheet .box').dataset.g = ''; }
    else if (k === 'giveGo') { const x = A.readGive($('#giveOne')); x.uid = uid; await run(() => call('give', x), `已發給 ${W.p.alias}`); if (!a.disabled) return; closeSheet(); }
    else if (k === 'rnd') { npw = WORD[rnd(WORD.length)] + String(1000 + rnd(9000)); $('#usrPw').value = npw; }
    else if (k === 'pw') {
      npw = $('#usrPw').value; if (npw.length < 6) { toast('新密碼至少 6 個字'); return; } if (npw !== npw.trim()) { toast('前後不要有空白'); return; } if (!confirm(`把「${W.p.alias}」的登入密碼換掉？舊密碼會馬上失效。`)) return; a.disabled = true;
      try { const r = await call('userPw', { uid, newPw: npw }), txt = `逐鹿登入\n帳號：${r.acct}\n密碼：${npw}`; toast('密碼換好了'); $('#pwOk').innerHTML = `<div class="pwok"><p>換好了，只有現在看得到，記得抄下來或複製給他：</p><p>帳號 <b>${esc(r.acct)}</b>　密碼 <b>${esc(npw)}</b></p><button class="btn ghost sm" id="pwCp">複製</button></div>`; $('#pwCp').onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('已複製'), () => toast('複製不了，用抄的吧')); npw = ''; $('#usrPw').value = ''; L = null; } catch (x) { toast(x.message); } a.disabled = false;
    }
    else if (k === 'pass') { const on = !A.inGate(uid); run(async () => { await call('gateAllow', { uid, on }); await A.load(true); }, on ? `維護中 ${W.p.alias} 也能進來` : `已取消 ${W.p.alias} 的通行`); }
    else if (k === 'gmok') { const on = !W.p.gmok; if (!confirm(on ? `「${W.p.alias}」的遊戲上面會多一顆「管理員」按鈕，可以把自己變成滿級的分身。確定給？` : `收回「${W.p.alias}」的管理員按鈕？正開著的話會直接變回原本的樣子。`)) return; run(() => call('gmok', { uid, on }), on ? '給了，他重開遊戲就看得到' : '收回了'); }
    else if (k === 'ban') { const on = !W.p.ban; if (on && !confirm(`停權「${W.p.alias}」？他將無法進行任何操作。`)) return; run(() => call('ban', { uid, on, alias: W.p.alias }), on ? '已停權' : '已解除停權'); }
    else if (k === 'del') {
      if (!confirm(`確定刪除「${W.p.alias}」的角色？土地、建築、武將都會消失，不能復原。`)) return; if (prompt('再確認一次：請輸入他的化名') !== W.p.alias) { toast('已取消'); return; }
      const auth = confirm('要連同登入帳號一起刪除嗎？\n按「確定」一起刪，按「取消」只刪角色（他可以重新建角色）。'); a.disabled = true; try { await call('remove', { uid, auth }); toast('已刪除'); E = {}; bar(); A.go('players'); A.load(); } catch (x) { toast(x.message); a.disabled = false; }
    }
  }
  /* 加減鈕：按一下動一格，按住會一直跑 */
  let hold = 0, moved = null;
  const nudge = (el, d) => { const k = el.dataset.k, s = +el.dataset.s, v = clamp((+el.querySelector('input').value || 0) + d * s, +el.dataset.min, +el.dataset.max); put(k, v); el.querySelector('input').value = v; el.classList.toggle('ch', has(k)); const r = document.querySelector(`[data-r="${k}"]`); if (r) r.value = v; };
  const fin = () => { clearTimeout(hold); clearInterval(hold); hold = 0; if (moved) { moved = null; both(); } };
  document.addEventListener('pointerdown', e => { const b = e.target.closest('.stp [data-d]'); if (!b) return; const el = b.parentNode, d = +b.dataset.d; moved = el; nudge(el, d); hold = setTimeout(() => { hold = setInterval(() => nudge(el, d), 60); }, 380); });
  for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, fin);
  document.addEventListener('contextmenu', e => { if (e.target.closest('.stp')) e.preventDefault(); });
  document.addEventListener('change', e => { const st = e.target.closest('.stp'); if (st) { const v = clamp(Math.round(+e.target.value || 0), +st.dataset.min, +st.dataset.max); put(st.dataset.k, v); both(); } if (e.target.dataset.r) both(); if (e.target.id === 'pf') { pf = e.target.value; A.draw(); } });
  document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.r; if (k) { put(k, +e.target.value); const s = document.querySelector(`#sheet .stp[data-k="${k}"] input`); if (s) s.value = e.target.value; } if (e.target.id === 'usrPw') npw = e.target.value; });
  document.addEventListener('focusin', e => { if (e.target.matches('.stp input')) e.target.select(); });
  document.addEventListener('click', click);

  /* ---------- 所有人總表 ---------- */
  let view = 'list', ts = ['score', -1];
  const cnt = (g, f) => Object.keys(g || {}).filter(id => G[id] && f(id, g[id] % 10, Math.floor(g[id] / 10))).length;
  const COL = [['score', '分數', p => p.score], ['land', '土地', p => p.land], ['palace', '主城府', p => p.palace], ['power', '戰力', p => p.power], ['trial', '試煉', p => p.trial || 0], ['gens', '武將', p => p.gens], ['s5', '五星', p => cnt(p.g, id => G[id].s === 5)], ['aw', '覺醒', p => cnt(p.g, (id, up) => up >= R.awakeAt(id))], ['lv', '最高等級', p => Math.max(1, ...Object.values(p.g || {}).map(x => Math.floor(x / 10)))], ['gear', '兵器', p => p.gear || 0], ['god', '神器', p => p.god || 0], ['tokens', '招募令', p => p.tokens], ['coin', '銅幣', p => p.coin], ['twd', '新台幣', p => p.twd || 0], ['bp', '圖紙', p => p.bp || 0], ['xt', '玄鐵', p => p.xt || 0], ['tp', '戰法點', p => p.tp || 0], ['wins', '勝場', p => p.wins], ['last', '上線', p => p.last]];
  function table() {
    if (view === 'time') return window.ADMT.html(A.D, A);
    const D = A.D, one = p => { const x = p.g && p.g[pf]; return x == null ? -1 : (x % 10) * 100 + Math.floor(x / 10); }, C = pf ? [['one', G[pf].n, one]].concat(COL) : COL, S = C.find(c => c[0] === ts[0]) || COL[0], l = D.players.filter(p => !p.ai).sort((a, b) => (S[2](a) - S[2](b)) * ts[1]), top = Object.fromEntries(C.map(c => [c[0], Math.max(...l.map(c[2]), 1)]));
    return `<div class="tools"><select id="pf" aria-label="看誰有這位武將"><option value="">看誰有哪位武將…</option>${IDS.slice().sort((a, b) => G[b].s - G[a].s).map(id => `<option value="${id}" ${id === pf ? 'selected' : ''}>${'★'.repeat(G[id].s)} ${G[id].n}</option>`).join('')}</select></div>
      <div class="card tb"><table><thead><tr><th>主公</th>${C.map(c => `<th data-th="${c[0]}" class="${ts[0] === c[0] ? 'on' : ''}">${c[1]}${ts[0] === c[0] ? (ts[1] < 0 ? '↓' : '↑') : ''}</th>`).join('')}</tr></thead><tbody>${l.map(p => `<tr data-uid="${p.uid}"><th>${face(p.face)}<span><b>${esc(p.alias)}</b><small style="color:${FAC[p.fac][1]}">${FAC[p.fac][0]}</small></span></th>${C.map(c => { const v = c[2](p); return `<td class="${v === top[c[0]] && c[0] !== 'last' && v > 0 ? 'mx' : ''}">${c[0] === 'one' ? (v < 0 ? '<i class="dim">沒有</i>' : `${Math.floor(v / 100)} 階<small>Lv${v % 100}</small>`) : c[0] === 'last' ? ago(v) : c[0] === 'palace' || c[0] === 'lv' ? 'Lv' + v : big(v)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="dim t13">點欄位名稱可以排序，點人進去看細節。金色是全服最高</p>`;
  }
  const views = () => `<div class="chips vw"><button data-view="list" class="${view === 'list' ? 'on' : ''}">名單</button><button data-view="table" class="${view === 'table' ? 'on' : ''}">總表</button><button data-view="time" class="${view === 'time' ? 'on' : ''}">時數</button></div>`;
  return { page, open, bar, table, views, logAll, isTable: () => view !== 'list', dirty: () => Object.keys(E).length > 0, drop: () => { E = {}; bar(); } };
};
