/* 新手目標：地圖右上角的目標卡、全部目標清單、領獎 */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR, N = ZL.Net;
  const DGO = { d_march: 'map', d_win: 'map', d_build: 'city', d_pull: 'rec', d_refill: 'army', d_trial: 'trial', d_day: 'trial', d_gear: 'gen', d_meet: 'map', d_arena: 'trial', d_boss: 'map', d_dn: 'map' };
  /** 到了那一頁還要再打開的東西 */
  const JUMP = { d_day: () => ZL.Day.open(), d_gear: () => ZL.Gen.open(ZL.view.squads[0].g[0] || Object.keys(ZL.view.gens)[0], 'eq'), d_meet: () => $('#mtBtn').click(), d_arena: () => ZL.Trial.arena(), d_boss: () => ZL.Boss.open('weak'), d_dn: () => ZL.Rank.open('pol') };
  const GO = { daily1: 'store', land1: 'map', farm3: 'city', pull1: 'rec', sq2: 'army', refill1: 'army', palace4: 'city', of3: 'city', land5: 'map', book1: 'shop', barracks4: 'city', drill3: 'city', win10: 'map', up1: 'gen', land10: 'map', palace6: 'city', land20: 'map', col10: 'rec', col20: 'rec', col30: 'rec', col40: 'rec', day1: 'trial', plot1: 'map', raid1: 'map', rally1: 'map', city1: 'map', tac1: 'gen', equip1: 'gen', tacup5: 'gen', form6: 'trial', trial1: 'trial', trial5: 'trial', trial10: 'trial', trial20: 'trial', trial30: 'trial', trial40: 'trial' };
  let busy = false, sig = '', tab = 'new';
  const rw = ZL.rw;
  /** 先顯示能領的，再來是主線這一章的目標，最後才是其他目標 */
  function pick(st) { const s = R.storyOf(ZL.view), ids = s.goals.map(x => x.q.id); return st.find(x => !x.done && x.cur >= x.q.need) || st.find(x => ids.includes(x.q.id) && !x.done) || (s.ready ? null : st.find(x => !x.done)) || null; }
  function card() {
    const v = ZL.view; if (!v) return;
    const st = R.questState(v), x = pick(st), S = R.storyOf(v), dq = R.dqState(v, ZL.now()), dr = cnt(dq) + cnt(bqs(v)) + cnt(st.filter(s => s !== x)), NCH = '一二三四五六七八', el = $('#quest'), ready = !!x && x.cur >= x.q.need, call = ZL.Story.need();
    // 一張卡只說一件事：現在的目標。主線和每日縮成上面兩個小字，獎勵和其他目標點開才看
    el.innerHTML = `<div class="hd">${S.end && S.pick ? '<b>目標</b>' : `<button class="lk st${call ? ' hot' : ''}" id="qStory">主線 ${S.end ? '領取' : call || S.ready ? '入局' : `${S.goals.filter(g => g.ok).length}/${S.goals.length}`}</button>`}<button class="lk${dr ? ' new' : ''}" id="qAll">每日 ${dq.filter(s => s.done).length}/${dq.length}</button></div>
      <div class="ln"><button class="nm" id="qNm">${x ? x.q.n : S.ready ? `第${NCH[S.i]}局「${S.C.q}」在等你` : '目標全部完成'}</button>${!x ? '' : ready ? `<button class="btn gold" id="qGet" ${busy ? 'disabled' : ''}>領取</button>` : '<button class="btn ghost" id="qGo">前往</button>'}</div>${x && !ready ? `<div class="pg"><i style="width:${x.cur / x.q.need * 100}%"></i></div>` : ''}`;
    el.classList.toggle('ready', ready);
    const on = (id, f) => { const b = $(id); if (b) b.onclick = () => { SFX.tap(); f(b); }; };
    on('#qStory', () => ZL.Story.open()); on('#qAll', () => { tab = 'daily'; list(); }); on('#qNm', () => { tab = 'new'; list(); }); on('#qGo', () => ZL.go(GO[x.q.id] || 'map')); const g = $('#qGet'); if (g) g.onclick = () => claim(x.q.id, g);
  }
  const cnt = l => l.filter(x => !x.done && x.cur >= x.q.need).length;
  const bqs = v => R.BQ.map((q, i) => ({ q, b: ZL.BONDS[i], done: !!(v.quests || {})[q.id], cur: q.cur(v) }));
  const tabs = tip => { const v = ZL.view; return `<div class="tabs">${[['new', '新手目標', cnt(R.questState(v))], ['daily', '每日任務', cnt(R.dqState(v, ZL.now()))], ['bond', '羈絆', cnt(bqs(v))]].map(([k, n, c]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}${c ? `<i>${c}</i>` : ''}</button>`).join('')}${cnt(cur()) > 1 ? `<button class="btn gold sm qall" data-all="1" ${busy ? 'disabled' : ''}>全部領取</button>` : `<small>${tip}</small>`}</div>`; };
  const cur = () => { const v = ZL.view; return tab === 'bond' ? bqs(v) : tab === 'daily' ? R.dqState(v, ZL.now()) : R.questState(v); }, OP = id => id.startsWith('d_') ? 'claimDaily' : 'claimQuest';
  /** 這一頁能領的一次領完 */
  async function claimAll() {
    const ids = cur().filter(x => !x.done && x.cur >= x.q.need).map(x => x.q.id), got = []; busy = true;
    for (const id of ids) { try { got.push((await N.call(OP(id), { id })).r); } catch (e) { ZL.toast(e.message || '領取失敗'); break; } }
    busy = false; ZL.apply(); sig = ''; card(); if ($('#qlist').classList.contains('on')) list(); ZL.renderRes(); if (got.length) ZL.gain(got, { t: '論功行賞', s: `一次領了 ${got.length} 份獎勵` });
  }
  /** 羈絆圖鑑：湊齊就能領一次獎；編在同一隊還有加成 */
  function bonds() {
    const v = ZL.view, l = bqs(v), k = x => x.done ? 2 : x.cur >= x.q.need ? 0 : 1, n = l.filter(x => x.cur >= x.q.need).length;
    $('#qlist .box').innerHTML = `<button class="x" aria-label="關閉">×</button>${tabs(`湊齊 ${n}/${l.length} 組。編在同一隊就有加成`)}
      <div class="ql bnd">${l.map((x, i) => [x, i]).sort((a, b) => k(a[0]) - k(b[0]) || b[0].cur / b[0].q.need - a[0].cur / a[0].q.need || a[1] - b[1]).map(([x]) => { const st = k(x); return `<div class="bq${st === 0 ? ' ready' : st === 2 ? ' done' : ''}"><div class="fs">${x.b.need.map(id => `<span class="s${R.GEN[id].s}${v.gens[id] ? '' : ' no'}"><img src="${ZL.av(id)}" alt=""><small>${R.GEN[id].n}</small></span>`).join('')}</div><div class="tx"><b class="br">${x.b.name}</b><em>${x.b.eff}</em>${st === 0 ? `<button class="btn gold sm" data-q="${x.q.id}" ${busy ? 'disabled' : ''}>領取</button>` : st === 2 ? '<span class="ok">已領取</span>' : `<span class="rw">${rw(x.q.r)}</span>`}</div></div>`; }).join('')}</div>`;
    $('#qlist').classList.add('on'); ZL.fades();
  }
  function list() {
    if (tab === 'bond') return bonds();
    const v = ZL.view, daily = tab === 'daily', st = daily ? R.dqState(v, ZL.now()) : R.questState(v);
    $('#qlist .box').innerHTML = `<button class="x" aria-label="關閉">×</button>
      ${tabs(daily ? '每天 00:00 重置' : '完成目標領獎勵，一路變強')}
      <div class="ql">${st.map((x, i) => [x, i]).sort((a, b) => { const k = x => x.done ? 2 : x.cur >= x.q.need ? 0 : 1; return k(a[0]) - k(b[0]) || a[1] - b[1]; }).map(([x]) => {
        const ready = !x.done && x.cur >= x.q.need;
        return `<div class="qi${x.done ? ' done' : ready ? ' ready' : ''}"><div><b>${x.q.n}</b> <small>${x.cur}/${x.q.need}</small><div class="pg"><i style="width:${x.cur / x.q.need * 100}%"></i></div><span class="rw" style="margin-top:4px">${rw(x.q.r)}</span></div>
          ${x.done ? '<span class="ok">已領取</span>' : ready ? `<button class="btn gold" data-q="${x.q.id}" ${busy ? 'disabled' : ''}>領取</button>` : (GO[x.q.id] || DGO[x.q.id]) ? `<button class="btn ghost" data-go="${x.q.id}">前往</button>` : '<span class="ok" style="color:#8f887b">進行中</span>'}</div>`;
      }).join('')}</div>`;
    $('#qlist').classList.add('on');
  }
  async function claim(id, btn) {
    busy = true; if (btn) btn.disabled = true;
    try {
      const r = await N.call(OP(id), { id }), [x, y] = btn ? ZL.stagePos(btn) : ZL.mid(); FX.spark(x, y, 60, '255,214,140', [4, 14]); ZL.gain(r.r, { mini: 1 });
    } catch (e) { ZL.toast(e.message || '領取失敗'); }
    busy = false; ZL.apply(); sig = ''; card(); if ($('#qlist').classList.contains('on')) list(); ZL.renderRes();
  }
  $('#qlist').addEventListener('click', e => {
    if (e.target.closest('.x') || e.target.classList.contains('bk')) { SFX.tap(); $('#qlist').classList.remove('on'); return; }
    if (e.target.closest('[data-all]')) { if (!busy) claimAll(); return; }
    const b = e.target.closest('[data-q]'); if (b && !b.disabled) { claim(b.dataset.q, b); return; }
    const t = e.target.closest('.tabs button'); if (t) { SFX.tap(); tab = t.dataset.t; list(); return; }
    const g = e.target.closest('[data-go]'); if (g) { SFX.tap(); $('#qlist').classList.remove('on'); ZL.go(GO[g.dataset.go] || DGO[g.dataset.go] || 'map'); const J = JUMP[g.dataset.go]; if (J) setTimeout(J, 260); }
  });
  ZL.Quest = {
    open(t) { tab = t || 'new'; list(); },
    refresh(force) {
      const v = ZL.view; if (!v) return;
      const s = JSON.stringify([busy, R.questState(v).map(x => x.cur + (x.done ? 'd' : '')), R.dqState(v, ZL.now()).map(x => x.cur + (x.done ? 'd' : '')), v.story]);
      if (force || s !== sig) { sig = s; card(); }
    }
  };
})();
