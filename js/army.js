/* 部隊編成：五隊、每隊三位武將、緣分 */
(function () {
  const { $, fmt, SFX, FX } = ZL, G = ZL.GENERALS, S = ZL.SQUADS;
  const byId = id => G.find(g => g.id === id);
  const NUM = ['一', '二', '三', '四', '五'], ROLE = ['主將', '副將', '副將'];
  let cur = 0, pick = null;
  const unlocked = () => ZL.BUILDINGS.find(b => b.id === 'drill').lv;
  const troops = () => ZL.BUILDINGS.find(b => b.id === 'barracks').lv * 1000 + 2000;
  const where = id => S.findIndex(sq => sq.includes(id));
  const stam = id => 60 + Math.floor(((id.charCodeAt(0) * 7 + id.length * 13) % 40));

  function tabs() {
    const u = unlocked();
    $('#sqtabs').innerHTML = S.map((sq, i) => {
      const lead = sq[0] ? byId(sq[0]).name : null;
      return `<button class="glass${i === cur ? ' on' : ''}" data-i="${i}" ${i >= u ? 'disabled' : ''}><b>第${NUM[i]}隊</b><span>${i >= u ? `校場 Lv${i + 1} 解鎖` : lead ? `主將 ${lead}` : '尚未編成'}</span></button>`;
    }).join('');
  }
  function slots() {
    const sq = S[cur], tp = troops();
    $('#slots').innerHTML = sq.map((id, i) => {
      if (!id) return `<button class="slot${pick === i ? ' pick' : ''}" data-s="${i}"><span class="role">${ROLE[i]}</span><span class="add"><em>＋</em>點這裡，再點下方武將</span></button>`;
      const g = byId(id), st = stam(id);
      return `<button class="slot fill s${g.star}${pick === i ? ' pick' : ''}" data-s="${i}">
        <img src="assets/card/${g.img}.webp" alt="${g.name}"><span class="role">${ROLE[i]}</span>
        <span class="rm" data-rm="${i}" role="button" aria-label="移出">×</span>
        <span class="bt"><b>${g.name}</b><span>${ZL.FACTIONS[g.fac].full} · ${ZL.TROOPS[g.troop]} · Lv${g.lv}</span>
        <span class="bar"><i style="width:100%"></i></span><span>兵力 ${fmt(tp)} / ${fmt(tp)}　體力 ${st}</span></span></button>`;
    }).join('');
  }
  function summary() {
    const ids = S[cur].filter(Boolean), gs = ids.map(byId), tp = troops();
    const power = gs.reduce((a, g) => a + Object.values(g.st).reduce((x, y) => x + y, 0) * (1 + g.star * 0.1), 0) * 10;
    const tc = {}; gs.forEach(g => tc[ZL.TROOPS[g.troop]] = (tc[ZL.TROOPS[g.troop]] || 0) + 1);
    const slow = gs.some(g => g.troop === 'inf') ? '一般' : gs.length ? '快' : '—';
    $('#sqsum').innerHTML = `<h3>第${NUM[cur]}隊</h3>
      <dl><dt>總兵力</dt><dd>${fmt(tp * gs.length)}</dd><dt>戰力</dt><dd style="color:var(--gold2)">${fmt(power)}</dd>
      <dt>兵種</dt><dd>${Object.entries(tc).map(([k, v]) => `${k} ×${v}`).join('　') || '—'}</dd><dt>行軍速度</dt><dd>${slow}</dd></dl>
      <div class="bonds">${ZL.BONDS.map(b => `<span class="${b.need.every(n => ids.includes(n)) ? 'on' : ''}">${b.name} · ${b.eff}</span>`).join('')}</div>`;
  }
  function pool() {
    const own = G.filter(g => g.own).sort((a, b) => b.star - a.star || b.lv - a.lv);
    $('#poolRow').innerHTML = own.map(g => {
      const w = where(g.id), tag = w === cur ? '隊中' : w >= 0 ? `第${NUM[w]}隊` : '';
      return ZL.cardHTML(g, tag ? ' used' : '').replace('</button>', tag ? `<span class="tag">${tag}</span></button>` : '</button>');
    }).join('');
    $('#poolHint').textContent = pick === null ? '點上面的位置，再點武將放進去' : `選一位武將放進「${ROLE[pick]}」`;
  }
  const all = () => { tabs(); slots(); summary(); pool(); };
  $('#sqtabs').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; cur = +b.dataset.i; pick = null; SFX.tap(); all(); };
  $('#slots').onclick = e => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { S[cur][+rm.dataset.rm] = null; pick = +rm.dataset.rm; SFX.tap(); all(); return; }
    const s = e.target.closest('.slot'); if (!s) return;
    const i = +s.dataset.s; pick = pick === i ? null : i; SFX.tap(); slots(); pool();
  };
  $('#poolRow').onclick = e => {
    const c = e.target.closest('.card'); if (!c) return;
    const id = c.dataset.id, w = where(id);
    if (w >= 0 && w !== cur) { ZL.toast(`${byId(id).name} 已經在第${NUM[w]}隊`); return; }
    if (w === cur) { ZL.toast(`${byId(id).name} 已經在這一隊`); return; }
    let i = pick !== null ? pick : S[cur].indexOf(null);
    if (i < 0) { ZL.toast('這一隊滿了，先點一個位置再換人'); return; }
    const before = ZL.BONDS.filter(b => b.need.every(n => S[cur].includes(n))).length;
    S[cur][i] = id; pick = null; SFX.chime(2); all();
    const el = document.querySelector(`.slot[data-s="${i}"]`); if (el) { const [x, y] = ZL.stagePos(el); FX.spark(x, y, 40, '255,214,140', [3, 10]); }
    const nb = ZL.BONDS.filter(b => b.need.every(n => S[cur].includes(n)));
    if (nb.length > before) { const b = nb[nb.length - 1]; ZL.toast(`緣分啟動：${b.name}（${b.eff}）`); SFX.gong(); FX.shake = 6; }
  };
  ZL.Army = { show(on) { if (on) all(); }, refresh() { if ($('#pg-army').classList.contains('on')) all(); } };
})();
