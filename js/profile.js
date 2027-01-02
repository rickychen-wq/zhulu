/* 個人頁：頭像、化名、戰績、設定、帳號 */
(function () {
  const { $, fmt, FX, SFX } = ZL, R = window.ZLR, N = ZL.Net;
  let mode = 'main', tab = 0, atab = 0, busy = false;
  const G = id => ZL.GENERALS.find(g => g.id === id);
  ZL.avatarOf = v => v.avatar || v.squads[0].g[0] || Object.keys(v.gens)[0];
  const toggle = (k, on, a, b) => `<div class="tg" data-k="${k}"><button class="${on ? 'on' : ''}" data-v="1">${a}</button><button class="${on ? '' : 'on'}" data-v="0">${b}</button></div>`;
  const pushHint = () => ({ demo: '示範模式不能開', install: '先加入主畫面', unsupported: '此瀏覽器不支援', denied: '被手機封鎖了', on: '已開啟', off: '戰報、被攻擊時通知' })[ZL.Push.state()];
  /** 勳章：每一季拿過的名次和大獎，新的在前面 */
  const NO = '〇一二三四五六七八九十', medals = v => { const l = (v.md || []).slice().reverse(); return l.length ? `<div class="mdl">${l.map(x => { const t = x.k === 'win' ? '勝利國' : /^r\d$/.test(x.k) ? `第${NO[+x.k[1]]}名` : (R.AWARDS[x.k] || {}).n; return t ? `<span>${ZL.mdI(x.k, 52)}<b>${t}</b><small>第${NO[x.n] || x.n}季</small></span>` : ''; }).join('')}</div>` : ''; };
  function render() {
    const v = ZL.view; if (!v) return;
    const f = ZL.FACTIONS[v.fac], av = G(ZL.avatarOf(v)), S = ZL.SET;
    const power = Math.max(0, ...v.squads.map((s, i) => s.g[0] ? R.power(R.squadUnits(v, i), v.starve) : 0));
    const days = Math.max(1, Math.ceil((ZL.now() - (v.created || ZL.now())) / 864e5));
    const st = [['領地', `${v.land.length} 格`], ['勝場', fmt(v.wins || 0)], ['武將', `${Object.keys(v.gens).length} / ${ZL.GENERALS.length}`], ['最強部隊戰力', fmt(power)], ['百戰試煉', `第 ${R.trialTop(v)} 關`], ['本季戰功', fmt(v.mt || 0)], ['演武場最高', (v.ar || {}).best ? `第 ${v.ar.best} 名` : '還沒報名'], ['奇遇', `${(v.meet || {}).tot || 0} 件`], ['征戰天數', `${days} 天`]];
    const box = $('#prof .box');
    if (mode === 'avatar') {
      const own = ZL.GENERALS.filter(g => v.gens[g.id]).sort((a, b) => b.star - a.star);
      const FR = R.frameState(v), cur = R.frameOf(v), ag = R.avatarOf(v), head = `<button class="x" aria-label="關閉">×</button><div class="avh"><button class="btn ghost sm" data-m="main">返回</button><div class="tabs">${['頭像', `頭像框 ${FR.filter(x => x.ready).length}/${FR.length}`].map((n, i) => `<button data-at="${i}" class="${i === atab ? 'on' : ''}">${n}</button>`).join('')}</div></div>`;
      if (atab) { box.innerHTML = `${head}<div class="avs frs">${FR.map(({ x, cur: c, own: o, ready: r, wait: w }) => `<button class="frb${r ? '' : ' no'}${x.id === cur ? ' on' : ''}" data-fr="${x.id}">${ZL.avf(ag, x.id, 50)}<b>${x.n}</b><small>${x.d}</small>${r ? `<em>${x.id === cur ? '使用中' : o ? '換上' : '可以用了'}</em>` : w ? '<em>去領取</em>' : `<span class="fpg"><i style="width:${c / x.need * 100}%"></i></span>`}</button>`).join('')}</div>`; return; }
      box.innerHTML = `${head}
        <div class="avs">${own.map(g => `<button class="av s${g.star}${g.id === av.id ? ' on' : ''}" data-av="${g.id}"><img src="${ZL.face(g.id, ZL.awake(g.id))}" alt=""><span>${g.name}</span></button>`).join('')}</div>
        `;
      return;
    }
    const cost = (v.renamed || 0) ? R.RENAME_COST : 0, aw = av && ZL.awake(av.id), T = av ? ZL.Burst.theme(av.id, aw) : { c1: f.color, c2: '#2a1d12' }, ti = R.titleOf(N.meta, N.uid), nm = R.fameOf(v);
    const rec = () => `<div class="pst9">${st.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>${medals(v)}
      <div class="pbt"><button class="btn ghost${ZL.Fame.need() ? ' dot' : ''}" data-a="fame">名號 ${Object.keys(v.fa || {}).length}/${R.FAME_IDS.length}</button><button class="btn ghost" data-a="rank">群英榜</button><button class="btn ghost" data-a="book">玩法手冊</button><button class="btn ghost" data-a="news">更新內容</button>${av ? ZL.Share.btn('in', 'data-a="card"') : ''}</div>`;
    const set = () => `<div class="scy"><div class="set">
          <div><span>音效</span>${toggle('sound', S.sound, '開', '關')}</div>
          <div><span>音樂</span>${toggle('music', S.music, '開', '關')}</div>
          <div><span>戰鬥速度</span><div class="tg" data-k="bspeed">${[[1.5, '×1'], [3, '×2']].map(([k, n]) => `<button class="${(S.bspeed > 2) === (k > 2) ? 'on' : ''}" data-v="${k}">${n}</button>`).join('')}</div></div>
          ${ZL.W3ON ? `<div><span>戰鬥畫面<small class="pst">兩軍交戰，跑不動再換圖卡</small></span>${toggle('field', S.field !== false, '戰場', '圖卡')}</div>` : ''}
          <div><span>打完自動播放</span>${toggle('autoplay', S.autoplay, '開', '關')}</div>
          <div><span>畫面特效</span>${toggle('fx', S.fx !== 'low', '華麗', '省電')}</div>
          <div><span>字體大小</span><div class="tg" data-k="font">${[['l', '大'], ['m', '中'], ['s', '小']].map(([k, n]) => `<button class="${S.font === k ? 'on' : ''}" data-v="${k}">${n}</button>`).join('')}</div></div>
          <div><span>手機通知<small class="pst">${pushHint()}</small></span>${toggle('push', ZL.Push.state() === 'on', '開', '關')}</div>
          <div><span>上課和半夜不吵<small class="pst">下課合併成一則</small></span>${toggle('quiet', v.quiet === true, '開', '關')}</div>
        </div>
        <form class="rn" autocomplete="off"><input id="rnIn" maxlength="8" placeholder="新的名字"><button class="btn ghost" type="submit" ${busy ? 'disabled' : ''}>改名${cost ? `<small><i class="coin"></i>${cost}</small>` : '<small>首次免費</small>'}</button></form>
        <div class="row">${N.isLive() ? '' : '<button class="btn ghost" data-a="reset">重新開始示範</button>'}<button class="btn ghost lgo" data-a="out">${N.isLive() ? '登出' : '離開示範'}</button></div>
        <p class="crd">${N.isLive() ? `帳號 ${ZL.esc(N.account || '')}・` : ''}部分圖示改自 game-icons.net（CC BY 3.0）・部分戰鬥特效改自 00GameDevs（MIT）・配樂樂器取樣 FluidR3（MIT）</p></div>`;
    box.innerHTML = `<button class="x" aria-label="關閉">×</button>
      <div class="phero" style="--t:${T.c1};--u:${T.c2}"><i class="gl"></i>${av ? ZL.bust({ id: av.id, aw }, 158, 118, 640) : `<img class="noav" src="assets/ui/emb-${v.fac}.webp" alt="">`}<div class="inf">${nm ? `<em class="${ZL.br(R.FAME[nm].n)}">${R.FAME[nm].n}</em>` : ''}<h2>${ZL.esc(v.alias)}</h2><div class="tag"><img class="emb" src="assets/ui/emb-${v.fac}.webp" alt=""><span style="color:${f.color}">${f.full}</span>${ZL.tit(ti)}${N.isLive() ? '' : '<span>示範模式</span>'}</div></div>${av ? '<button class="btn ghost sm chg" data-m="avatar">頭像與框</button>' : ''}</div>
      <div class="right"><div class="tabs">${['戰績', '設定'].map((n, i) => `<button data-pt="${i}" class="${i === tab ? 'on' : ''}">${n}</button>`).join('')}</div>${tab ? set() : rec()}</div>`;
  }
  function open(t) { mode = 'main'; tab = t || 0; render(); $('#prof').classList.add('on'); }
  function close() { $('#prof').classList.remove('on'); }
  $('#prof').addEventListener('click', async e => {
    if (e.target.closest('.x') || e.target.classList.contains('bk')) { SFX.tap(); close(); return; }
    const pt = e.target.closest('[data-pt]'); if (pt) { SFX.tap(); tab = +pt.dataset.pt; render(); return; }
    const at = e.target.closest('[data-at]'); if (at) { SFX.tap(); atab = +at.dataset.at; render(); return; }
    const fr = e.target.closest('[data-fr]');
    if (fr && !busy) {
      const id = fr.dataset.fr, x = R.frameState(ZL.view).find(q => q.x.id === id); SFX.tap(); if (!x.ready && x.x.cz) { close(); ZL.Cash.open('gift'); return; } if (!x.ready) { ZL.toast(`${x.x.n}：${x.x.d}（${fmt(x.cur)}/${fmt(x.x.need)}）`); return; } busy = true;
      try { const o = await N.call('frame', { id: R.frameOf(ZL.view) === id ? '' : id }); if (o.first) { SFX.gong(); FX.spark(...ZL.mid(), 60, '255,214,140', [3, 12]); } else SFX.chime(3); } catch (err) { ZL.toast(err.message || '更換失敗'); }
      busy = false; ZL.apply(); render(); return;
    }
    const m = e.target.closest('[data-m]'); if (m) { SFX.tap(); mode = m.dataset.m; render(); return; }
    const av = e.target.closest('[data-av]');
    if (av && !busy) {
      busy = true;
      try { await N.call('setAvatar', { g: av.dataset.av }); SFX.chime(3); ZL.toast('頭像已更換'); } catch (err) { ZL.toast(err.message || '更換失敗'); }
      busy = false; ZL.apply(); mode = 'main'; render(); return;
    }
    const tg = e.target.closest('.tg button');
    if (tg) {
      const k = tg.parentNode.dataset.k, on = tg.dataset.v === '1', S = ZL.SET;
      if (k === 'push') { if (busy) return; busy = true; SFX.tap(); if (on) await ZL.Push.enable(); else await ZL.Push.disable(); busy = false; setTimeout(render, 600); return; }
      if (k === 'quiet') { SFX.tap(); N.call('setQuiet', { on }).then(() => { ZL.apply(); render(); }).catch(er => ZL.toast(er.message)); return; }
      if (k === 'font') { S.font = tg.dataset.v; ZL.saveSet(); ZL.fit(); SFX.tap(); render(); return; }
      if (k === 'sound') S.sound = on; else if (k === 'music') { S.music = on; ZL.Music.sync(); } else if (k === 'bspeed') S.bspeed = +tg.dataset.v; else if (k === 'autoplay') S.autoplay = on; else if (k === 'field') S.field = on; else if (k === 'fx') S.fx = on ? 'high' : 'low';
      ZL.saveSet(); SFX.tap(); render(); return;
    }
    const a = e.target.closest('[data-a]'); if (!a) return;
    SFX.tap();
    if (a.dataset.a === 'out') N.signOut();
    else if (a.dataset.a === 'reset') { if (confirm('示範資料會全部清掉，重新開始？')) N.resetDemo(); }
    else if (a.dataset.a === 'book') { close(); ZL.Book.open(); }
    else if (a.dataset.a === 'news') { close(); ZL.News.open(); }
    else if (a.dataset.a === 'fame') { close(); ZL.Fame.open(); }
    else if (a.dataset.a === 'card') ZL.Share.open(ZL.Share.card());
    else if (a.dataset.a === 'rank') { close(); ZL.Rank.open(); }
  });
  $('#prof').addEventListener('submit', async e => {
    e.preventDefault(); if (busy) return;
    const al = $('#rnIn').value.trim(); if (!al) return;
    busy = true; render();
    try { await N.call('rename', { alias: al }); SFX.gong(); ZL.toast(`名字改成「${al}」`); FX.spark(...ZL.mid(), 60, '255,214,140', [3, 12]); }
    catch (err) { ZL.toast(err.message || '改名失敗'); }
    busy = false; ZL.apply(); render();
  });
  ZL.Profile = { open, close };
  /** 在遊戲裡看開場動畫：音樂先退後，播完再回來 */
  ZL.film = () => { const M = ZL.Music; M.dim(0); if (!window.ZFilm || !ZFilm.play({ muted: !ZL.SET.sound, then: ok => { M.dim(1); if (!ok) ZL.toast('影片放不出來，晚點再試'); } })) M.dim(1); };
})();
