/* 共用元件：武將卡、敵軍小卡、環境標籤、獎勵、陣形／戰法挑選視窗、戰後分析 */
(function () {
  const { $, fmt, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net;
  const GI = ZL.GI = {}; ZL.GENERALS.forEach(g => { GI[g.id] = g; });
  const F = ZL.FACTIONS;
  ZL.tyI = tp => `<span class="tyi">${ZL.SVG[tp]}</span>`;
  /** 武將卡：o＝{ lv, up, own, cls, tag } */
  ZL.cardHTML = (id, o) => {
    o = o || {}; const g = GI[id], G = R.GEN[id];
    return `<button class="card s${G.s}${o.aw ? ' awk' : ''}${o.own === false ? ' lock' : ''}${o.cls ? ' ' + o.cls : ''}" data-id="${id}" style="--fc:${F[G.f].color}"><img src="${ZL.face(id, o.aw)}" alt="${G.n}" loading="lazy" decoding="async">
      <span class="cs">${G.cost}</span><span class="tp">${ZL.SVG[G.tp]}</span><span class="nm">${G.n}</span><span class="lv">${o.own === false ? '未獲得' : 'Lv' + (o.lv || 1)}</span>${ZL.upI(o.up)}${o.tag ? `<span class="tag">${o.tag}</span>` : ''}</button>`;
  };
  ZL.cardOf = (id, o) => { const g = (ZL.view.gens || {})[id]; return ZL.cardHTML(id, Object.assign({ own: !!g, lv: g ? R.genLv(g.exp) : 1, up: g ? g.up : 0, aw: ZL.awake(id) }, o)); };
  /** 主將的記號：一面小金旗 */
  ZL.ldI = '<i class="ldi"><svg viewBox="0 0 20 20"><path d="M5 2.2v15.6" stroke="#6b430f" stroke-width="2.2" stroke-linecap="round"/><path d="M6 3.200c3.200-1.700 5.700 1.200 10.300-.2l-2.300 4 2.300 4C11.700 12.400 9.200 9.500 6 11.200z" fill="#8d1c12"/></svg></i>';
  /** 小頭像：臉在正中間的方形圖。整張卡面用 ZL.face */
  ZL.av = (id, aw) => `assets/face/${(GI[id] || { img: id }).img}${ZL.awS(id, aw)}.webp`;
  ZL.face = (id, aw) => `assets/card/${(GI[id] || { img: id }).img}${ZL.awS(id, aw)}.webp`;
  /** 勳章：八個大獎的代號、r1～r3 名次、win 勝利國 */
  ZL.mdI = (k, s) => `<img class="mdi" src="assets/md/${k === 'win' ? 'z' : k}.webp" alt="" style="width:${s}px;height:${s}px" decoding="async">`;
  /** 可以加框的小頭像：g 武將代號（覺醒的是「代號:x」）、v 頭像框、s 大小 */
  ZL.avf = (g, v, s) => { const [id, x] = String(g || 'guanyu').split(':'); return `<span class="avf${v && R.FRAMES[v] ? ' hasf' : ''}" style="--s:${s}px"><img src="${ZL.av(GI[id] ? id : 'guanyu', x === 'n' ? 'n' : !!x)}" alt="">${v && R.FRAMES[v] ? `<i style="background-image:url(assets/fr/${v}.webp)"></i>` : ''}</span>`; };
  /* 守軍、關卡裡的小兵：先看名字，再看地圖上是哪一種營寨，最後看兵種 */
  /* 已經畫好的圖。沒列到的先用舊的，圖到了把名字加進來就好 */
  const ART = { gx: 'frame5 frame4 frame3 phoenix smoke ringS ringA ringB ringC cover dragon pillar burst ring page stage bolt', ui: 'mt-plate mt-spoon arena asura pact', bld: 'palace-2 farm-2 lumber-2 mine-2 quarry-2 store-2 barracks-2 drill-2 wall-2 strat-2 relay-2 spy-2 palace-3 farm-3 lumber-3 mine-3 quarry-3 store-3 barracks-3 drill-3 wall-3 strat-3 relay-3 spy-3', tac: Object.keys(R.TAC).filter(i => !/^(x|y|zz?|bz)_/.test(i)).join(' '), st: Object.keys(R.ST).join(' ') + ' morale command', form: Object.keys(R.FORMS).join(' '), npc: 'chengong farmer yt_priest yt_inf yt_brute yt_arc xiliang xbow wolf poison shield officer night man liru fire fazheng zhangbao zhangliang', lord: 'menghuo zhangxiu gongsunzan yuanshu taoqian gongsundu liubiao liuyao mateng shamoke wanglang shixie yanbaihu zhanglu zulang', bt: 'city farm forest hill mount plain river', mt: 'horse chess well arena pigeon ore fire zither refugee tomb caravan bridge deserter boat smith big wolf wedding ghost dam cook market kid drunk', boss: 'lubu t_dongzhuo t_lubu t_zhangjiao t_wutugu t_simayi t_caocao t_zhulong t_flag t_mask dongzhuo simayi caocao zhangjiao zhulong wutugu-f zhulong-f wutugu nian nian-f t_nian', fame: 'first w100 w500 def20 raid20 city5 few10 clean lose50 plot20 seen10 amb10 pact3 brk1 day10 story meet50 bad10 gold2 dry45 gen25 gen50 up5 god1 rich land60 log14 top1 top10 as50 star120 dragon boss7 kill1 bz1 t1 cz1 cz2 cz3 cz4' }; for (const k in ART) ART[k] = new Set(ART[k].split(' ')); ZL.art = (k, id) => ART[k].has(id);
  const NPC_N = { 張寶: 'zhangbao', 張梁: 'zhangliang', 李儒: 'liru', 陳宮: 'chengong', 法正: 'fazheng', 黃巾力士: 'yt_brute', 符水道人: 'yt_priest', 黃巾渠帥: 'yt_arc', 黃巾弓手: 'yt_arc', 守城校尉: 'officer', 并州狼騎: 'wolf', 西涼騎: 'xiliang', 屯田兵: 'farmer', 屯田校尉: 'farmer' };
  const NPC_R = [[/黃巾/, 'yt_inf'], [/刀盾/, 'shield'], [/弩手/, 'xbow'], [/火/, 'fire'], [/夜襲/, 'night'], [/毒/, 'poison']], NPC_K = { qi: 'xiliang', dao: 'shield', gong: 'xbow', yao: 'yt_priest', man: 'man', du: 'poison' }, NPC_T = { inf: 'shield', cav: 'xiliang', arc: 'xbow' };
  ZL.npcKey = u => NPC_N[u.name] || (NPC_R.find(x => x[0].test(u.name || '')) || [])[1] || NPC_K[u.k] || NPC_T[u.tp] || 'shield';
  const OLD = { inf: 'npc-guard', cav: 'npc-chief', arc: 'npc-bandit' };
  ZL.unitImg = u => { if (R.GEN[u.id]) return ZL.face(u.id, u.aw); if (u.boss) return ZL.art('boss', u.id + '-f') ? `assets/boss/${u.id}-f.webp` : 'assets/npc/man.webp'; const k = ZL.npcKey(u); return ZL.art('npc', k) ? `assets/npc/${k}.webp` : `assets/${OLD[u.tp] || 'npc-bandit'}.webp`; };
  /** 戰場背景 */
  const TERRB = { 平原: 'plain', 農田: 'farm', 森林: 'forest', 丘陵: 'hill', 山地: 'mount', 河岸: 'river', 城池: 'city' };
  ZL.fieldImg = t => TERRB[t] && ZL.art('bt', TERRB[t]) ? `assets/bt/${TERRB[t]}.webp` : 'assets/bg-battle.webp';
  /** 半身像：把臉放在框裡的 (x, y)，整張圖高 H；flip＝面向左邊 */
  ZL.bust = (u, x, y, H, flip) => { const g = R.GEN[u.id], [fx, fy] = g ? ZL.awF(u.id, u.aw) || ZL.FACE[u.id] || ZL.FOCUS[u.id] || [.5, .2] : [.55, .2], W = H * 2 / 3; return `<img class="bst" src="${g ? ZL.splash(u.id, u.aw) : ZL.unitImg(u)}" alt="" decoding="async" style="width:${W.toFixed(0)}px;height:${H}px;left:${(x - (flip ? 1 - fx : fx) * W).toFixed(0)}px;top:${(y - fy * H).toFixed(0)}px${flip ? ';transform:scaleX(-1)' : ''}">`; };
  ZL.unitAv = u => R.GEN[u.id] ? ZL.av(u.id, u.aw) : ZL.unitImg(u);
  /** 敵軍一位：頭像、兵種、戰法 */
  ZL.unitChip = (u, i, o) => `<div class="u"><div class="pt${i === 0 ? ' ld' : ''}${R.GEN[u.id] ? ' s' + R.GEN[u.id].s : ''}" style="background-image:url(${ZL.unitAv(u)})">${ZL.tyI(u.tp)}${i === 0 ? ZL.ldI : ''}</div><b>${u.name}</b>${o && o.short ? '' : `<small>Lv${u.lv} · ${ZL.short(u.troops)}</small>`}<div class="tt">${(u.tac || []).map(t => ZL.tacI(t.id, { c: 'sm', lv: t.lv, a: `data-tip="${t.id}:${t.lv}"` })).join('')}</div></div>`;
  ZL.envHTML = (terr, wx, night) => `<span title="${R.TERR[terr] || ''}">${terr}</span><span>${ZL.SVG[wx]}${R.WX[wx].n}</span>${night ? `<span>${ZL.SVG.moon}夜晚</span>` : ''}`;
  
  /** 諸侯徽章 */
  ZL.lordI = (uid, c) => { const L = R.lordOf(uid); return L ? `<i class="lordi pic${c ? ' ' + c : ''}" style="--fc:${F[L.f].color};background-image:url(assets/lord/${L.id}-s.webp)"></i>` : ''; };
  /** 狀態圖示 */
  ZL.stI = (k, c) => `<i class="sti${R.ST[k] && R.ST[k].bad ? ' bd' : ' gd'}${R.ST[k] && R.ST[k].ctl ? ' ct' : ''}${c ? ' ' + c : ''}" style="background-image:url(assets/st/${k}.webp)"></i>`;
  /** 獎勵：招募令、銅幣、戰法點、道具、陣形、戰法 */
  ZL.rw = r => [r.twd ? `<em><img src="assets/item/twd.webp" alt="新台幣">NT$ ${fmt(r.twd)}</em>` : '', r.horn ? `<em><img src="assets/item/horn.webp" alt="年獸角">×${r.horn}</em>` : '', r.hb ? `<em><img src="assets/item/hongbao.webp" alt="紅包">×${r.hb}</em>` : '', r.fc ? `<em><img src="assets/item/baozhu.webp" alt="爆竹">×${r.fc}</em>` : '', r.frame && R.FRAMES[r.frame] ? `<em><img src="assets/fr/${r.frame}.webp" alt="">${R.FRAMES[r.frame].n}</em>` : '', r.tokens ? `<em><img src="assets/item/token.webp" alt="招募令">×${r.tokens}</em>` : '', r.coin ? `<em><i class="coin"></i>${fmt(r.coin)}</em>` : '', r.tp ? `<em>${ZL.tpI}${r.tp}</em>` : '', r.mr ? `<em>${ZL.mrI}${r.mr}</em>` : '', r.bp ? `<em>${ZL.bpI}${r.bp}</em>` : '', r.xt ? `<em>${ZL.xtI}${r.xt}</em>` : ''].concat((r.gear || []).map(b => `<em class="gr">${ZL.gearI(b, { c: 'sm' })}<span class="q${R.GEAR[b].q}">${R.GEAR[b].n}</span></em>`))
    .concat(Object.entries(r.res || {}).map(([k, n]) => `<em>${ZL.ri(k, 'sm')}${fmt(n)}</em>`), Object.entries(r.bag || r.items || {}).map(([id, n]) => `<em><img src="assets/item/${id}.webp" alt="${R.ITEMS[id] ? R.ITEMS[id].n : ''}">×${n}</em>`),
      r.plot ? [`<em>${ZL.plI}隨機錦囊</em>`] : [], r.form ? [`<em>${ZL.formI(r.form)}${R.FORMS[r.form].n}</em>`] : [], r.tac ? [`<em>${ZL.tacI(r.tac)}${R.TAC[r.tac].n}</em>`] : [], more(r)).join('');
  /** 管理員在後台直接給的東西：武將、突破、等級、造型、兵器、戰法、功能。一種最多列六個，後面用「等 N 樣」帶過 */
  const more = r => { const cut = (l, f, u) => l.slice(0, 6).map(f).concat(l.length > 6 ? [`<em>…共 ${l.length} ${u}</em>`] : []), fc = (id, x) => `<img class="fc" src="assets/face/${id}${x || ''}.webp" alt="">`, on = r.gens || [], nm = id => R.GEN[id].n;
    return [].concat(cut(on.filter(id => R.GEN[id]), id => { const x = (r.gs || {})[id] || [0, 1]; return `<em>${fc(id, x[0] >= R.awakeAt(id) && ZL.AWK && ZL.AWK[id] ? '-x' : '')}${nm(id)}${x[0] ? ` ${x[0]} 階` : ''}${x[1] > 1 ? ` Lv${x[1]}` : ''}</em>`; }, '位武將'), cut(Object.entries(r.ups || {}).filter(x => R.GEN[x[0]]), ([id, n]) => `<em>${fc(id, n >= R.awakeAt(id) && ZL.AWK && ZL.AWK[id] ? '-x' : '')}${nm(id)} 突破 ${n} 階</em>`, '位突破'), cut(Object.entries(r.lvs || {}).filter(x => R.GEN[x[0]]), ([id, n]) => `<em>${fc(id)}${nm(id)} Lv${n}</em>`, '位升級'),
      cut((r.skn || []).filter(id => R.SKIN_N[id]), id => `<em>${fc(id, '-n')}${R.SKIN_N[id]}</em>`, '套造型'), cut(Object.entries(r.gears || {}).filter(x => R.GEAR[x[0]]), ([b, n]) => `<em><img src="assets/gear/${b}.webp" alt="">${R.GEAR[b].n}${n > 1 ? ' ×' + n : ''}</em>`, '種兵器'), cut(Object.entries(r.tacs || {}).filter(x => R.TAC[x[0]]), ([t, n]) => `<em>${ZL.tacI(t)}${R.TAC[t].n} Lv${n}</em>`, '個戰法'),
      (r.open || []).map(k => ((ZL.Unlock || { L: [] }).L.find(x => x.id === k) || {}).n).filter(Boolean).map(n => `<em>開放 ${n}</em>`)); };
  /** 戰法的文字：兩種傷害用兩種顏色，一眼看得出靠武力還是智力 */
  ZL.tacTx = (id, lv) => R.tacText(id, lv).replace(/兵刃傷害/g, '<b class="dkw">兵刃傷害</b>').replace(/計策傷害/g, '<b class="dki">計策傷害</b>');
  /** 戰法說明卡 */
  ZL.tacCard = (id, lv, o) => {
    o = o || {}; const t = R.TAC[id];
    return `<${o.tag || 'div'} class="tcard${o.cls ? ' ' + o.cls : ''}" ${o.attr || ''}>${ZL.tacI(id, { lv, c: 'lgx' })}<div class="h">${t.n}<small>${R.tacHead(id)}</small></div>${o.btn || ''}<p>${ZL.tacTx(id, lv)}${o.extra || ''}</p></${o.tag || 'div'}>`;
  };
  /* 點任何戰法圓章都看得到說明 */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tip]'); if (!t) return; e.stopPropagation(); e.preventDefault();
    const [id, lv] = t.dataset.tip.split(':'); SFX.tap(); open(`<button class="x">×</button><h3>${R.TAC[id].n}<small>${{ S: 'S 級', A: 'A 級', B: 'B 級' }[R.TAC[id].q]}</small></h3><div class="scy">${ZL.tacCard(id, +lv || 1)}<p class="hint2" style="margin-top:10px">${statusHelp(id)}</p></div>`);
  }, true);
  /** 說明裡提到的狀態，順便解釋 */
  const statusHelp = id => [...new Set(R.TAC[id].fx.flatMap(f => [f.k === 'st' ? f.s : null, f.xif && f.xif.st, f.k === 'det' ? 'burn' : null]).filter(Boolean))].map(s => `<span class="sth">${ZL.stI(s)}<span><b class="au">${R.ST[s].n}</b>：${R.ST[s].d}</span></span>`).join('');

  /* ---------- 共用挑選視窗 ---------- */
  const el = $('#pick'); let on = null;
  const open = ZL.pickOpen = (html, h) => { el.querySelector('.box').innerHTML = html; on = h || null; el.classList.add('on'); ZL.fades(); };
  const close = ZL.pickClose = () => { el.classList.remove('on'); on = null; };
  el.addEventListener('click', e => { if (e.target.closest('.x') || e.target.classList.contains('bk')) { SFX.tap(); close(); return; } if (on) on(e); });
  /** 傷害怎麼算、每種屬性做什麼用。gid＝順便帶出這位武將的數字 */
  ZL.ST_D = ['兵刃傷害、單挑', '計策傷害、補血', '受到的傷害變少', '每回合誰先出手'];
  ZL.dmgHelp = gid => {
    const G = R.GEN[gid], n = G && ZL.view.gens[gid] ? ZL.Gen.nums(gid) : null, fit = i => !!n && n[i] >= n[1 - i] * .92, both = fit(0) && fit(1), k = x => `×${+R.dmgK(x * 100, 100).toFixed(2)}`;
    const card = (i, c, t, who, d) => `<div class="dhc ${c}${fit(i) ? ' on' : ''}"><div class="h"><b>${t}</b>${n ? `<em>${['武力', '智力'][i]} ${n[i]}</em>` : ''}</div><p>${who}</p><small>${d}</small>${fit(i) ? `<i>${G.n}${both ? '兩種都行' : '適合這種'}</i>` : ''}</div>`;
    open(`<button class="x" aria-label="關閉">×</button><h3>傷害怎麼算</h3><div class="scy dh"><div class="dh2">${card(0, 'w', '兵刃傷害', '自己的<u>武力</u>，對方用<u>統率</u>擋', '普通攻擊都是這種')}${card(1, 'i', '計策傷害', '自己的<u>智力</u>，對方用<u>智力和統率的平均</u>擋', '灼燒、中毒、潰散也是這種')}</div>
      <div class="dhf"><b>傷害</b>＝<b>兵力</b>×<b>戰法寫的 %</b>×<b>屬性差距</b></div><div class="dhr"><span>自己的屬性是對方的</span>${[['一半', .5], ['一樣', 1], ['1.5 倍', 1.5], ['2 倍', 2], ['3 倍', 3]].map(([t, x]) => `<em>${t}<b>${k(x)}</b></em>`).join('')}</div>
      <p>之後再乘上兵種相剋、陣形、地形、天氣和士氣。打全體的戰法，每個人吃到寫的 ${Math.round(R.AOE_K * 100)}%。</p>
      <div class="dhs">${[['武力', '兵刃傷害、陣前單挑'], ['智力', '計策傷害、補血，也比較不怕計策'], ['統率', '受到的傷害變少，護盾大多也看它'], ['速度', '每回合誰先出手，跟行軍快慢無關'], ['政治', '派去管建築的時候，加成更多']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div></div>`);
  };
  const FORM_AT = { yulin: 3, yanxing: 6, changshe: 9, heyi: 12 };
  /** 選陣形 */
  ZL.pickForm = (cur, cb, foe) => {
    const have = ZL.view.forms;
    open(`<button class="x" aria-label="關閉">×</button><h3>陣形<small>每種剋兩種、被兩種剋。剋到：我方傷害 +5%、對方傷害 -10%</small></h3><div class="fgrid">${R.FORM_IDS.map(f => {
      const o = R.FORMS[f], ok = have.includes(f), vs = foe ? R.formVs(f, foe) : 0;
      return `<button class="fcard${f === cur ? ' on' : ''}${ok ? '' : ' lock'}" data-f="${f}">${ZL.formI(f)}<b>${o.n}</b><span class="w">${ok ? (foe ? (vs > 0 ? '<span class="good">剋制敵陣</span>' : vs < 0 ? '<span class="bad">被敵陣剋制</span>' : '和敵陣互不相剋') : o.why) : `試煉第 ${FORM_AT[f]} 關解鎖`}</span><ul><li class="good">＋ ${o.up}</li><li class="bad">－ ${o.dn}</li><li class="dim">剋 ${o.beat.map(b => R.FORMS[b].n).join('、')}</li></ul></button>`;
    }).join('')}</div>`, e => { const b = e.target.closest('[data-f]'); if (!b) return; if (b.classList.contains('lock')) { ZL.toast(`通過百戰試煉第 ${FORM_AT[b.dataset.f]} 關就會學會`); return; } SFX.drum(); close(); cb(b.dataset.f); });
  };
  /** 幫武將選戰法（第 i 格） */
  ZL.pickTac = (gid, i, cb) => {
    const v = ZL.view, g = v.gens[gid]; if (!g) return;
    const lv = R.genLv(g.exp); if (lv < R.TAC_SLOT_LV[i]) { ZL.toast(`${R.GEN[gid].n} Lv${R.TAC_SLOT_LV[i]} 才會開啟這個戰法欄（現在 Lv${lv}）`); return; }
    const cur = g.t[i], Q = { S: 0, A: 1, B: 2 }, ids = Object.keys(v.tac).sort((a, b) => Q[R.TAC[a].q] - Q[R.TAC[b].q] || v.tac[b] - v.tac[a]);
    open(`<button class="x" aria-label="關閉">×</button><h3>${R.GEN[gid].n} · 第 ${i + 2} 個戰法<small>同一個戰法同時只能一位武將用</small>${cur ? '<button class="btn ghost sm" data-off="1" style="margin-left:10px">卸下</button>' : ''}</h3>
      ${ids.length ? `<div class="tgrid">${ids.map(t => { const o = R.tacOwner(v, t); return ZL.tacCard(t, v.tac[t], { tag: 'button', cls: t === cur ? 'on' : '', attr: `data-t="${t}"`, extra: o ? ` <span class="who">（${o === gid ? '自己裝著' : R.GEN[o].n + '裝著'}）</span>` : '' }); }).join('')}</div>` : '<p class="none">還沒有學會任何戰法。<br>重複招募到同一位武將，可以「傳承」他的戰法；通過百戰試煉也會學到。</p><div class="row2"><button class="btn gold" data-go="trial">去百戰試煉</button><button class="btn ghost" data-go="gen">去傳承</button></div>'}`,
      e => { const go = e.target.closest('[data-go]'); if (go) { SFX.tap(); close(); ZL.go(go.dataset.go); return; } const b = e.target.closest('[data-t]'), off = e.target.closest('[data-off]'); if (!b && !off) return; const t = off ? null : b.dataset.t; N.call('equip', { g: gid, i, t }).then(() => { t ? SFX.gong() : SFX.tap(); close(); ZL.apply(); cb && cb(); }).catch(er => ZL.toast(er.message)); });
  };

  /* ---------- 陣前單挑 ---------- */
  /** 叫陣開關：誰對誰、勝算多少。A、D 是兩邊的單位（D 不知道就給 null） */
  ZL.duelHTML = (A, D) => {
    const on = !!ZL.SET.duel, q = D && R.duelOdds(A, D, R.isTr(ZL.now(), 'duel')), P = R.DUEL, pc = q && Math.round(q.p * 100);
    return `<button class="dlb${on ? ' on' : ''}" data-a="duel"><i class="tk"></i><b>叫陣</b>${q ? `<span class="dlw"><img src="${ZL.av(q.a.id)}" alt="">${q.a.name}<u>對</u><img src="${ZL.unitAv(q.d)}" alt="">${q.d.name}</span><em class="${!q.yes || pc >= 60 ? 'g' : pc < 40 ? 'b' : ''}">${q.yes ? `勝算 ${pc}%` : '不敢應戰'}</em>` : '<span class="dlw">不知道誰會應戰</span>'}</button>${on ? `<p class="hint2 dlh">${q && !q.yes ? `他看到${q.a.name}就不出來了，對方士氣 -${P.no}` : `贏了士氣 +${P.win * R.duelOpt(1, ZL.now())}、前 ${P.n} 回合傷害 +${P.dmg * 100}%；輸了折損 ${P.cut * 100}% 的兵、士氣 -${P.lose}`}</p>` : ''}`;
  };
  /** 一場戰鬥裡單挑的結果（沒有單挑就是空字串） */
  ZL.duelText = b => { const e = (b.log || []).find(x => x.k === 'duel'); if (!e) return ''; const a = b.a[e.a[1]].name, d = b.d[e.d].name; return e.v === 0 ? `${a}叫陣，${d}不敢應戰` : `陣前單挑，${a} ${e.n} 合${e.v === 1 ? '擊敗' : '敗給'}${d}`; };

  /* ---------- 戰後分析 ---------- */
  const FN = { troop: '兵種相剋', form: '陣形', terr: '地形', wx: '天氣與日夜', morale: '士氣與糧草', ctl: '恐懼與水淹', crit: '會心' };
  /** b＝戰鬥結果（含 a、d、stat、fac、form…），me＝我是哪一邊。回傳一句話：為什麼贏／輸 */
  ZL.verdict = (b, me) => {
    const foe = 1 - me, mine = me ? b.d : b.a, them = me ? b.a : b.d, won = !b.draw && (me ? !b.win : b.win), out = [];
    const net = Object.keys(FN).filter(k => k !== 'crit').map(k => [k, ((b.fac[me] || {})[k] || 0) - ((b.fac[foe] || {})[k] || 0)]).sort((x, y) => won ? y[1] - x[1] : x[1] - y[1]);
    const tot = b.stat.flat().reduce((a, x) => a + x.d, 0) || 1, [k, n] = net[0], big = Math.abs(n) > tot * 0.025 && (won ? n > 0 : n < 0);
    const fm = b.form || [], fa = fm[me] && R.FORMS[fm[me]].n, fb = fm[foe] && R.FORMS[fm[foe]].n;
    const say = { troop: won ? '兵種剋到對方' : '兵種被對方剋住，換成剋他的兵種', form: won ? `${fa || '陣形'}發揮作用${R.formVs(fm[me], fm[foe]) > 0 ? `，剋住了對方的${fb}` : ''}` : R.formVs(fm[me], fm[foe]) < 0 ? `你的${fa}被對方的${fb}剋住了` : `對方的${fb || '陣形'}比較占便宜`, terr: won ? `${b.terr}對你有利` : `${b.terr}對對方有利`, wx: won ? '天氣站在你這邊' : '天氣對你不利，換個時間再打', morale: won ? '對方士氣低落，越打越沒力' : '你的士氣掉太快，傷害一直打折', ctl: won ? '對方被恐懼和水淹拖住' : '你被恐懼和水淹拖住，帶清除或洞察' };
    if (b.why === 'lead') out.push(won ? `第 ${b.rounds} 回合擊倒敵方主將 ${them[0].name}` : `主將 ${mine[0].name} 在第 ${b.rounds} 回合倒下。把最硬的人放主將，或用魚鱗陣保護他`);
    else if (b.why === 'morale') out.push(won ? `第 ${b.rounds} 回合打崩對方士氣，全軍潰逃` : '士氣先崩了。帶會加士氣的指揮戰法，或不要讓副將太早倒下');
    else if (b.duel) out.push(`打滿 8 回合，${won ? '你' : '對方'}剩的兵比較多`); else out.push('8 回合分不出勝負。需要更多傷害：破甲、增傷、持續傷害，或是打士氣');
    { const u = ZL.duelText(b); if (u) out.unshift(u); }
    if (big) out.push(say[k] + `（${won ? '多' : '少'}了 ${fmt(Math.abs(n))} 傷害的差距）`);
    return out.join('；') + '。';
  };
  ZL.factorHTML = (b, me) => {
    const foe = 1 - me, ks = Object.keys(FN).filter(k => (b.fac[me] || {})[k] || (b.fac[foe] || {})[k]);
    return `<h6>影響勝負的因素</h6>${ks.map(k => { const x = (b.fac[me] || {})[k] || 0, y = (b.fac[foe] || {})[k] || 0, n = x - y; return `<div class="f"><span>${FN[k]}</span><b class="${n > 0 ? 'good' : n < 0 ? 'bad' : ''}">${n > 0 ? '+' : ''}${fmt(n)}</b></div>`; }).join('') || '<p class="dim">雙方條件差不多</p>'}`;
  };
  const COL = { atk: '#b9ad93', act: '#e0703f', chase: '#4aa3e0', cmd: '#e3b04a', pas: '#56b581' };
  const nm = id => id === 'atk' ? '普通攻擊' : (R.TAC[id] || { n: id }).n;
  /** 每位武將的傷害統計 */
  ZL.dmgHTML = (us, st, title) => {
    const mx = Math.max(1, ...st.map(s => s.d + s.h));
    return `<h6>${title}</h6>${us.map((u, i) => { const s = st[i], by = Object.entries(s.by).sort((a, b) => b[1] - a[1]); return `<div class="dg"><b>${u.name}</b><span class="bar">${by.map(([k, v]) => `<i style="width:${(v / mx * 100).toFixed(1)}%;background:${k[0] === '+' ? '#7fe0a8' : COL[k === 'atk' ? 'atk' : (R.TAC[k] || {}).t] || '#999'}"></i>`).join('')}</span><em>${ZL.short(s.d)}</em></div><div class="dim" style="font-size:12.5px;margin:-1px 0 3px 59px;line-height:1.3">${by.slice(0, 3).map(([k, v]) => `${k[0] === '+' ? nm(k.slice(1)) + ' 治療' : nm(k)} ${ZL.short(v)}`).join('　')}</div>`; }).join('')}`;
  };
})();
