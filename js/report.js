/* 戰報：抵達時的戰果橫幅、戰報清單與詳情 */
(function () {
  const { $, fmt, FX, SFX } = ZL, N = ZL.Net, R = window.ZLR;
  const DEF = { defend: 1, lost: 1, raided: 1, plotted: 1 }, PLOT = { plot: 1, plotted: 1 }, main = r => DEF[r.kind] ? 1 : 0;
  const ago = t => { const s = (ZL.now() - t) / 1000; return s < 60 ? '剛剛' : s < 3600 ? Math.floor(s / 60) + ' 分鐘前' : s < 86400 ? Math.floor(s / 3600) + ' 小時前' : Math.floor(s / 86400) + ' 天前'; };
  const amb = r => !!(r.gar && r.gar.amb);
  const resTxt = o => Object.entries(o || {}).filter(x => x[1] > 0).map(([k, n]) => `${k} ${fmt(n)}`).join('、');
  const title = r => r.kind === 'poke' ? '貼圖' : r.kind === 'plot' ? (r.win ? '計謀得逞' : '計謀敗露') : r.kind === 'plotted' ? (r.dwin ? '識破計謀' : r.c === 'feint' ? '虛驚一場' : '中計') : r.kind === 'miss' ? '撲空' : r.kind === 'fall' ? (r.win ? '破城' : '易主') : r.kind === 'raid' ? (r.win ? '劫掠成功' : r.draw ? '僵持' : '劫掠失敗') : r.kind === 'raided' ? (r.dwin ? '守住主城' : r.draw ? '僵持' : '被劫掠') : r.kind === 'lost' ? '失守' : r.kind === 'defend' ? (r.dwin ? (amb(r) ? '伏擊成功' : '守住了') : r.draw ? '僵持' : '失守') : r.win ? '大捷' : r.draw ? '僵持' : amb(r) ? '中伏' : '敗北';
  const tone = r => r.kind === 'poke' ? 'draw' : r.kind === 'plot' ? (r.win ? 'win' : 'lose') : r.kind === 'plotted' ? (r.dwin ? 'win' : 'lose') : r.kind === 'miss' ? 'draw' : r.kind === 'lost' ? 'lose' : r.kind === 'defend' || r.kind === 'raided' ? (r.dwin ? 'win' : r.draw ? 'draw' : 'lose') : r.win ? 'win' : r.draw ? 'draw' : 'lose';
  const sub = r => {
    const by = r.by ? `${R.FAC_NAME[r.by.f]} · ${ZL.esc(r.by.a)}` : ''; if (r.kind === 'poke') return `${by} ${r.re ? '回敬你一張' : '傳了一張貼圖給你'}`;
    if (r.kind === 'miss' || PLOT[r.kind]) return ZL.esc(r.text) + (r.kind === 'plotted' && !r.dwin && !r.by ? '。查不出是誰做的' : r.kind === 'plotted' && !r.dwin && r.c !== 'feint' ? `。是 ${ZL.esc(r.by.a)} 幹的` : '');
    if (r.kind === 'fall') return `${R.FAC_NAME[r.f]} ${ZL.esc(r.a)} 攻破${r.name}，你出了 ${r.pc}% 的力`;
    if (r.kind === 'raid') return r.win ? `殺進${ZL.esc(r.name)}，搬走一批物資` : r.draw ? `在${ZL.esc(r.name)}前打成僵持` : `${r.gar ? `${ZL.esc(r.gar.a)} 有部隊留守` : '城防軍守住了'}，沒能攻進去`;
    if (r.kind === 'raided' && r.cv) return r.dwin ? `護送的人擋下了 ${by}` : `${by} 搶了你的商隊`;
    if (r.kind === 'raid' && r.cv) return r.win ? `搶到了${ZL.esc(r.name)}` : `沒能搶下${ZL.esc(r.name)}`;
    if (r.kind === 'raided') return r.dwin ? `擋下 ${by} 的劫掠` : r.draw ? `${by} 來劫掠，什麼都沒搶走` : `${by} 闖進主城，搬走一批物資`;
    if (r.kind === 'lost') return `${r.name} 被 ${by} 攻佔`;
    if (r.kind === 'defend') return r.dwin ? `${by} 來犯 ${r.name}，${amb(r) ? '中了埋伏' : '被打退'}` : r.draw ? `${by} 來犯 ${r.name}，雙方僵持` : r.taken ? `${by} 佔領了 ${r.name}` : `${by} 打敗駐守部隊`;
    if (r.win && r.siege && !r.siege.fall) return `${r.name}城防 -${r.siege.hit}，還剩 ${r.siege.hp}`;
    if (r.win) return r.gar ? `擊敗 ${ZL.esc(r.gar.a)} 的${r.gar.amb ? '伏兵' : '駐守部隊'}${r.taken ? '，佔領 ' + r.name : ''}` : r.taken ? `佔領 ${r.name}` : `擊敗 ${r.name} 的${r.guard || '守軍'}`;
    if (r.draw) return `${r.name} 沒分勝負，守軍受傷了，再派一隊`;
    if (amb(r)) return `${r.name} 藏著 ${ZL.esc(r.gar.a)} 的埋伏！`;
    return r.gar ? `打不過 ${r.name} 的駐守部隊` : `打不過 ${r.name} 的${r.guard || '守軍'}`;
  };
  const extra = r => {
    if (r.find && r.kind === 'attack') return r.find === 'v' ? '佔下村落，鄉親送來招募令' : r.find === 'g' ? '在古戰場挖出一件兵器' : '古寺在手，出征士氣 +3' + (r.swap ? `。換掉了${r.swap.n}` : '');
    if (r.swap && r.kind === 'attack') return `換地：放掉了${r.swap.n}，今天還能換 ${r.swap.left} 塊`;
    if (r.full && r.win && r.kind === 'attack') return '你的地滿了，這一塊沒有佔下來';
    if (r.cv) { const x = Object.entries(r.got || {}).map(([k, n]) => `${R.GOOD[k].n} ${n}`).join('、'); return r.win && x ? `${r.kind === 'raid' ? '搶到' : '損失'} ${x}` : ''; }
    if (r.heal) return `金瘡藥救回 ${fmt(r.heal)} 兵`;
    if (r.kind === 'raid' || r.kind === 'raided') { const x = resTxt(r.stolen); return !r.win ? '' : x ? `${r.kind === 'raid' ? '搶到' : '損失'} ${x}` : r.kind === 'raid' ? '他的倉庫幾乎是空的，沒搶到什麼' : '倉庫沒有多餘的資源，沒被搶走東西'; }
    if (r.od && r.win && r.kind === 'attack') return `國家號令：這一場的戰功 ${R.DEC.mr} 倍`;
    if (!r.stolen && !r.chase) return '';
    const ch = r.chase ? (r.kind === 'defend' ? `敵軍被追殺 ${fmt(r.chase)} 兵，` : `被追殺 ${fmt(r.chase)} 兵，`) : '';
    return r.kind === 'defend' ? `伏擊戰果：${ch}搶得 ${resTxt(r.stolen)}` : `中伏損失：${ch}被搶走 ${resTxt(r.stolen)}`;
  };
  /** 被誰打了（可以反擊的對象） */
  const foeOf = r => main(r) && !r.dwin && r.by && r.by.u ? r.by.u : null;
  /** 諸侯的一句話 */
  const quote = r => r.q ? `<p class="quote">${ZL.lordI(r.q.u)}<span>${ZL.esc((R.lordOf(r.q.u) || {}).n || '')}：「${ZL.esc(r.q.x)}」</span></p>` : '';
  let cur = null, tb = 0;

  const terrOf = r => { try { return JSON.parse(r.bt).terr; } catch (e) { return ''; } };
  /* ---------- 戰果橫幅 ---------- */
  function arrive(r, more) {
    if (r.kind === 'fall') { ZL.Siege.fall(r); return; }
    if (r.kind === 'poke' && !/battling|pulling/.test(document.body.className) && !ZL.Brief.busy()) { ZL.Chat.poked(r); return; }
    if (document.body.classList.contains('battling') || ZL.Brief.busy()) { ZL.toast(r.kind === 'poke' ? `${r.by.a} 傳了一張貼圖給你` : `【${title(r)}】${r.name}`); return; }
    document.querySelectorAll('.rban').forEach(x => x.remove());
    const el = document.createElement('div'); el.className = 'rban ' + tone(r);
    el.innerHTML = `<b>${title(r)}</b><span>${sub(r)}${more ? `（還有 ${more} 份新戰報）` : ''}</span>${extra(r) ? `<em class="lt">${extra(r)}</em>` : ''}${quote(r)}${r.loot && !main(r) || r.mr ? `<div class="rw" style="justify-content:center;margin-top:5px">${ZL.rw(Object.assign({ mr: r.mr }, main(r) ? null : r.loot))}</div>` : ''}<div class="bb">${foeOf(r) ? '<button class="btn red sm" data-b="rev">反擊</button>' : ''}${r.bt ? '<button class="btn gold sm" data-b="play">觀看戰鬥</button>' : ''}${R.canPoke(r, ZL.now()) ? '<button class="btn ghost sm" data-b="poke">傳貼圖</button>' : ''}<button class="btn ghost sm" data-b="rep">查看戰報</button></div>`;
    $('#stage').appendChild(el); if (r.bt) ZL.preBattle(r.a.concat(r.d).filter(u => R.GEN[u.id]).map(u => ZL.awK(u.id, u.aw)), terrOf(r));
    el.onclick = e => { const b = e.target.closest('button'); el.remove(); if (b && b.dataset.b === 'rev') { SFX.tap(); ZL.Alarm.strike(foeOf(r), R.key(...r.tile)); } else if (b && b.dataset.b === 'poke') { SFX.tap(); ZL.Chat.poke(r); } else if (b) b.dataset.b === 'play' ? ZL.Battle.play(r) : ZL.openReports(r._id); };
    const [mx, my] = ZL.mid();
    if (tone(r) === 'win') { SFX.boom(); setTimeout(() => SFX.gong(), 180); FX.shake = 12; ZL.pop(mx, my - 20, 110, '255,205,105', { k: 1 }); }
    else { SFX.bad(); FX.shake = 7; FX.spark(mx, my - 20, 40, '255,120,100', [3, 10]); }
    setTimeout(() => { if (el.isConnected) { el.classList.add('out'); setTimeout(() => el.remove(), 450); } }, 5200);
    if (ZL.SET.autoplay && r.bt) setTimeout(() => { if (el.isConnected) { el.remove(); ZL.Battle.play(r); } }, 1400);
  }

  /* ---------- 清單與詳情 ---------- */
  const short = t => { const s = (ZL.now() - t) / 1000; return s < 3600 ? Math.max(1, Math.floor(s / 60)) + ' 分' : s < 86400 ? Math.floor(s / 3600) + ' 時' : Math.floor(s / 86400) + ' 天'; };
  const thumb = r => { if (r.kind === 'poke') return `<img class="pkt" src="${ZL.Chat.stk(r.s)}" alt="">`; if (PLOT[r.kind]) return `<img src="assets/plot/${r.c}.webp" alt="">`; const l = main(r) ? r.a : r.d, u = Array.isArray(l) && l[0]; return u ? `<img src="${ZL.unitAv(u)}" alt="" loading="lazy">` : `<img src="${r.by && R.isAI(r.by.u) ? `assets/lord/${R.lordOf(r.by.u).id}-s.webp` : r.kind === 'fall' ? 'assets/ui/fall-1.webp' : `assets/ui/emb-${(r.by || {}).f || ZL.view.fac}.webp`}" alt="">`; };
  function list() {
    const rs = N.reports || [];
    const foes = Object.entries((ZL.view || {}).foes || {}).filter(([, x]) => x.w !== 'try').sort((a, b) => b[1].t - a[1].t).slice(0, 4);
    $('#rpt .list').innerHTML = (foes.length ? `<h3>仇人</h3>${foes.map(([u, x]) => `<button class="fo" data-foe="${u}" data-fk="${x.k}">${R.isAI(u) ? ZL.lordI(u) : `<img class="emb" src="assets/ui/emb-${x.f}.webp" alt="">`}<span><b>${ZL.esc(x.a)}</b><small>${x.w === 'raid' ? '劫掠你的主城' : x.w === 'plot' ? '對你用計' : '搶了你的地'}${x.n > 1 ? ` · 欠你 ${x.n} 次` : ''}</small></span><em>反擊</em></button>`).join('')}` : '') + '<h3>戰報</h3>' + rs.map(r => `<button class="ri ${tone(r)}${cur === r._id ? ' on' : ''}" data-id="${r._id}">${thumb(r)}<div><b>${title(r)}</b><span>${r.kind === 'poke' ? ZL.esc(r.by.a) : r.name}</span></div><small>${short(r.t)}</small></button>`).join('');
    $('#rpt .box').classList.toggle('nil', !rs.length);
  }
  const unit = u => { const lost = u.start - u.end, pct = u.start ? u.end / u.start * 100 : 0; return `<div class="un"><img src="${ZL.unitAv(u)}" alt=""><div><div class="nm"><b>${u.name}</b><small class="dim">Lv${u.lv}</small><span class="n">${lost ? `<em>-${fmt(lost)}</em>` : ''}${fmt(u.end)}</span></div><span class="bar${pct < 40 ? ' low' : ''}"><i style="width:${pct.toFixed(0)}%"></i></span></div></div>`; };
  /** 對決橫幅：戰場、兩邊主將、戰果 */
  function vs(r, bt, us, them, line) {
    const t = title(r), bust = (l, f) => { const u = Array.isArray(l) && l[0]; return u ? ZL.bust(u, 104, 58, 400, f) : ''; };
    return `<div class="rvs ${tone(r)}"><i class="bg" style="background-image:url(${r.kind === 'fall' ? 'assets/ui/fall-1.webp' : PLOT[r.kind] ? `assets/plot/${r.c}.webp` : ZL.fieldImg(bt ? bt.terr : '平原')})"></i><div class="lt">${bust(us)}</div><div class="rt">${bust(them, 1)}</div><div class="c"><b class="${ZL.br(t)}">${t}</b><h4>${sub(r)}</h4><span>${[ago(r.t)].concat(line || []).filter(Boolean).join(' · ')}</span></div>${r.pk ? `<img class="pkd" src="${ZL.Chat.stk(r.pk)}" alt="傳過了">` : R.canPoke(r, ZL.now()) ? '<button class="btn ghost sm pkb" data-a="poke">傳貼圖</button>' : ''}</div>`;
  }
  function detail() {
    const r = (N.reports || []).find(x => x._id === cur), el = $('#rpt .det');
    if (!r) { el.innerHTML = '<div class="nor"><b class="br">還沒有戰報</b><p>打下第一塊地，這裡就會記下每一場仗</p><button class="btn gold" data-a="first">去地圖出征</button></div>'; return; }
    if (r.kind === 'poke') { el.innerHTML = `<div class="dsc pkv"><img src="${ZL.Chat.stk(r.s)}" alt=""><h4>${sub(r)}</h4><span class="dim">${ago(r.t)}${r.name ? ` · ${ZL.esc(r.name)}那一仗` : ''}</span></div><div class="row">${r.pk ? '<span class="dim">你已經回敬過了</span>' : R.canPoke(r, ZL.now()) && !R.isAI(r.by.u) ? '<button class="btn gold sm" data-a="poke">回敬一張</button>' : ''}</div>`; return; }
    const m = main(r), bt = R.unpackBattle(r), x = bt && Object.assign({}, r, bt, { a: r.a, d: r.d }), def = r.kind === 'defend' || r.kind === 'raided', us = m ? r.d : r.a, them = m ? r.a : r.d, loss = l => l.reduce((a, u) => a + u.start - u.end, 0), fm = f => bt && bt.form[f] ? `${ZL.formI(bt.form[f])}<span class="dim" style="font:500 12.5px var(--sans)">${R.FORMS[bt.form[f]].n}</span>` : '';
    const map = '<button class="btn ghost sm" data-a="map">到地圖看</button>', rev = foeOf(r) ? '<button class="btn red sm" data-a="rev">反擊</button>' : '';
    if (r.kind === 'miss' || PLOT[r.kind]) { el.innerHTML = `<div class="dsc">${vs(r)}${PLOT[r.kind] ? `<div class="pcd">${ZL.Plot.icon(r.c)}<div><b>${R.PLOTS[r.c].n}</b><p>${R.PLOTS[r.c].d}</p></div></div>${r.stolen ? `<p class="xtra ${r.kind === 'plot' ? 'good' : ''}">${r.kind === 'plot' ? '借到' : '少了'} ${resTxt(r.stolen)}</p>` : ''}${r.kind === 'plotted' && !r.dwin ? '<p class="hint2">密探所等級越高，越容易查出是誰做的；軍師智力越高，越不容易中計</p>' : ''}` : '<p class="none">部隊沒有損失，已經在回家的路上。</p>'}</div><div class="row">${map}${rev}</div>`; return; }
    if (r.kind === 'fall') { el.innerHTML = `<div class="dsc">${vs(r, null, null, null, r.old ? `原本是${R.FAC_NAME[r.old.f]} ${ZL.esc(r.old.a)} 的` : '')}<div class="fallr"><div class="bars">${r.top.map(x => `<div class="${x.u === N.uid ? 'me' : ''}"><span>${ZL.esc(x.a)}</span><i><u style="width:${x.pc}%;background:${ZL.FACTIONS[x.f].color}"></u></i><b>${x.pc}%</b></div>`).join('')}</div></div><div class="rw"><span class="dim">你分到</span>${ZL.rw(r.got)}</div></div><div class="row">${map}<button class="btn gold sm" data-a="fall">重看破城</button>${r.win ? ZL.Share.btn('in', 'data-a="share"') : ''}</div>`; return; }
    const foe = def ? `${ZL.esc(r.by.a)} 的部隊` : r.gar && r.gar.home ? `${ZL.esc(r.gar.a)} 的守城部隊` : r.gar ? `${ZL.esc(r.gar.a)} 的${r.gar.amb ? '伏兵' : '駐軍'}` : r.guard || '守軍', k = x ? tb : 0, bad = tone(r) === 'lose';
    /* 吹牛的結果：我報了多少、他信不信 */
    const brag = () => { const b = r.bl; if (!b) return ''; const n = fmt(b.cl), B = R.MB, him = ZL.esc(def ? r.by.a : (r.foe || {}).a || '對方'); return `<p class="xtra ${(def ? (b.lie ? b.db : 0) : b.lie ? !b.db : b.db) ? 'good' : ''}">${def ? (b.lie ? (b.db ? `他號稱 ${n} 人，被你拆穿了，他的士氣 -${B.burst}` : `他號稱 ${n} 人，其實只有一半。你信了，士氣 -${B.scare}`) : b.db ? `他說有 ${n} 人，你不信，結果是真的，士氣 -${B.wrong}` : `他說有 ${n} 人，是真的`) : b.lie ? (b.db ? `你號稱 ${n} 人，被${him}拆穿了，士氣 -${B.burst}` : `你號稱 ${n} 人，${him}信了，他的士氣 -${B.scare}`) : b.db ? `你老實說有 ${n} 人，${him}不信，他的士氣 -${B.wrong}` : `你老實說有 ${n} 人，${him}也信了`}</p>`; };
    const sides = () => `${quote(r)}<div class="sides"><div><h5><span class="nx">${r.kind === 'raided' ? '守城部隊' : def ? '我方駐軍' : '我軍'}</span>${fm(m)}<em>折損 ${fmt(loss(us))}</em></h5>${us.map(unit).join('')}</div><div><h5><span class="nx">${foe}</span>${fm(1 - m)}<em>折損 ${fmt(loss(them))}</em></h5>${them.map(unit).join('')}</div></div>
      ${brag()}${r.loot && r.loot.gp && r.kind === 'raid' ? `<p class="xtra good">搶到貢品：${Object.entries(r.loot.gp).map(([k, n]) => `${R.GP.n[k]} ${n}`).join('、')}</p>` : ''}${extra(r) ? `<p class="xtra ${(def && r.kind !== 'raided') || r.kind === 'raid' ? 'good' : ''}">${extra(r)}</p>` : ''}${(r.loot && !def) || r.mr ? `<div class="rw"><span class="dim">${def ? '獲得' : '戰利品'}</span>${ZL.rw(Object.assign({ mr: r.mr }, def ? null : r.loot))}${r.rev ? '<em class="au">報仇成功 戰功 ×1.5</em>' : ''}</div>` : ''}`;
    el.innerHTML = `<div class="dsc">${vs(r, bt, us, them, bt ? [`${r.rounds} 回合`, bt.terr, R.WX[bt.wx].n + (bt.night ? '夜' : '')] : [])}
      ${r.kind === 'lost' ? `${quote(r)}<p class="none">對方打贏了屯田兵，佔走這塊地。去把它搶回來！</p>` : k === 1 ? `<div class="ana"><div>${ZL.dmgHTML(us, x.stat[m], '我方傷害')}</div><div>${ZL.dmgHTML(them, x.stat[1 - m], '對方傷害')}</div></div>` : k === 2 ? `<p class="why">${ZL.verdict(x, m)}</p><div class="ana"><div>${ZL.factorHTML(x, m)}</div><div>${logHTML(r, bt, m)}</div></div>` : sides()}</div>
      <div class="row">${x ? `<div class="tabs">${['戰況', '傷害', bad ? '敗因' : '關鍵'].map((n, i) => `<button data-tb="${i}" class="${i === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''}${map}${rev}${bt ? '<button class="btn gold sm" data-a="play">播放戰鬥</button>' : ''}${bt && tone(r) === 'win' ? ZL.Share.btn('in', 'data-a="share"') : ''}</div>`;
    if (bt) ZL.preBattle(r.a.concat(r.d).filter(u => R.GEN[u.id]).map(u => ZL.awK(u.id, u.aw)), bt.terr);
  }
  /** 關鍵時刻：大傷害、倒下、控制、天氣改變 */
  function logHTML(r, bt, m) {
    const nm = (s, i) => ((s ? r.d : r.a)[i] || {}).name, out = [];
    for (const e of bt.log) {
      if (e.a[1] < 0 || e.k === 'duel') continue; const who = nm(...e.a), en = e.a[0] !== m, d = e.t.filter(t => t[2] === 'd').reduce((a, t) => a + t[3], 0), dead = e.t.filter(t => t[2] === 'x').map(t => nm(t[0], t[1])), ctl = e.t.filter(t => t[2] === 's' && R.ST[t[3]].ctl);
      const T = e.s && R.TAC[e.s] ? `【${R.TAC[e.s].n}】` : e.k === 'dot' ? R.ST[e.s].n : '普攻';
      if (dead.length) out.push([9e9, e.r, en, `${T}${e.k === 'dot' ? '' : `造成 ${fmt(d)}，`}${dead.join('、')} 倒下`, who]); else if (ctl.length) out.push([2500 * ctl.length + d, e.r, en, `${T}讓 ${ctl.map(t => nm(t[0], t[1])).join('、')} ${R.ST[ctl[0][3]].n}`, who]); else if (d > 0 && e.s && e.k !== 'dot') out.push([d, e.r, en, `${T}造成 ${fmt(d)} 傷害`, who]);
    }
    const top = out.map((x, i) => x.concat(i)).sort((a, b) => b[0] - a[0]).slice(0, 7).sort((a, b) => a[5] - b[5]);
    return `<h6>關鍵時刻</h6><ul class="lgs">${top.map(x => `<li class="${x[2] ? 'en' : ''}"><span>第 ${x[1]} 回合</span><div><b>${x[4]}</b> ${x[3]}</div></li>`).join('')}</ul>`;
  }
  function open(id) { if (N.moreReports) N.moreReports(); tb = 0; cur = id || cur || ((N.reports || [])[0] || {})._id || null; list(); detail(); $('#rpt').classList.add('on'); }
  function close() { $('#rpt').classList.remove('on'); }
  $('#rpt').addEventListener('click', e => {
    if (e.target.closest('.x') || e.target.classList.contains('bk')) { SFX.tap(); close(); return; }
    const fo = e.target.closest('.fo'); if (fo) { SFX.tap(); close(); ZL.Alarm.strike(fo.dataset.foe, fo.dataset.fk); return; }
    const it = e.target.closest('.ri'); if (it) { SFX.tap(); cur = it.dataset.id; const y = $('#rpt .list').scrollTop; list(); detail(); $('#rpt .list').scrollTop = y; return; }
    const tt = e.target.closest('[data-tb]'); if (tt) { SFX.tap(); tb = +tt.dataset.tb; detail(); return; } if (e.target.closest('[data-a=first]')) { SFX.tap(); close(); ZL.go('map'); return; }
    const a = e.target.closest('[data-a]'), r = (N.reports || []).find(x => x._id === cur); if (!a || !r) return; if (a.dataset.a === 'share') { ZL.Share.open(ZL.Share.report(r)); return; } SFX.tap(); if (a.dataset.a === 'poke') { ZL.Chat.poke(r); return; }
    if (a.dataset.a === 'rev') { close(); ZL.Alarm.strike(foeOf(r), R.key(...r.tile)); return; }
    if (a.dataset.a === 'map') { if (r.t < (N.meta.mapAt || 0)) { ZL.toast('這是換地圖之前的戰報，那塊地已經不在了'); return; } close(); ZL.go('map'); ZL.Map.lookAt(...r.tile); } else if (a.dataset.a === 'fall') { close(); ZL.Siege.fall(r); } else ZL.Battle.play(r);
  });
  N.on(w => { if (w === 'reports' && $('#rpt').classList.contains('on')) { list(); detail(); } });
  ZL.Report = { open, close, arrive, redraw: () => { if ($('#rpt').classList.contains('on')) { list(); detail(); } }, sub, title, tone, foeOf };
})();
