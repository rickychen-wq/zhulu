/* 武將：收藏列表與詳情 */
(function () {
  const { $ } = ZL;
  const G = ZL.GENERALS, F = ZL.FACTIONS;
  const src = g => `assets/gen/${g.img}.webp`;
  const stars = n => '★'.repeat(n);
  let filter = 'all', cur = G[0].id;

  ZL.cardHTML = (g, extra = '') =>
    `<button class="card s${g.star}${g.own ? '' : ' lock'}${extra}" data-id="${g.id}" style="--fc:${F[g.fac].color}">
      <img src="${src(g)}" alt="${g.name}" loading="lazy" decoding="async">
      <span class="st">${stars(g.star)}</span><span class="fc">${F[g.fac].name}</span>
      <span class="nm">${g.name}</span><span class="lv">${g.own ? 'Lv' + g.lv : '未獲得'}</span>
    </button>`;

  function list() {
    const rows = G.filter(g => filter === 'all' || g.fac === filter)
      .sort((a, b) => (b.own - a.own) || (b.star - a.star));
    $('#glist').innerHTML = rows.map(g => ZL.cardHTML(g, g.id === cur ? ' sel' : '')).join('');
    const own = G.filter(g => g.own).length;
    $('#gcount').textContent = `已收集 ${own} / ${G.length}`;
  }
  function detail() {
    const g = G.find(x => x.id === cur), f = F[g.fac], big = g.star === 5;
    $('#gdetail').style.setProperty('--frgb', f.rgb);
    $('#gdetail').innerHTML = `
      <img class="art${big ? '' : ' bust'}${g.own ? '' : ' lock'}" src="${src(g)}" alt="${g.name}" style="${big ? '' : 'left:10px;bottom:-10px;height:520px;border-radius:0;-webkit-mask:linear-gradient(#000 70%,transparent);mask:linear-gradient(#000 70%,transparent)'}">
      <div class="info glass">
        <h2>${g.name}</h2>
        <div class="tt"><span class="stars" style="color:var(--s${g.star})">${stars(g.star)}</span><span>「${g.title}」</span><span class="chip" style="color:${f.color}">${f.full}</span><span class="chip">${ZL.TROOPS[g.troop]}</span></div>
        ${Object.entries(g.st).map(([k, v]) => `<div class="stat"><span>${k}</span><i><b style="width:${v}%"></b></i><em>${v}</em></div>`).join('')}
        <div class="skill"><b>${g.skill.name}</b><small>${g.skill.type}</small><p>${g.skill.text}</p></div>
        ${g.bond.length ? `<div class="bond">${g.bond.map(b => `<span>緣分 · ${b}</span>`).join('')}</div>` : ''}
        ${g.own ? '' : '<p class="lockmsg">尚未獲得，可從「招募」取得</p>'}
      </div>`;
  }
  $('#gfilter').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    filter = b.dataset.f; ZL.SFX.tap();
    $('#gfilter').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); list();
  };
  $('#glist').onclick = e => {
    const c = e.target.closest('.card'); if (!c) return;
    cur = c.dataset.id; ZL.SFX.tap();
    $('#glist').querySelectorAll('.card').forEach(x => x.classList.toggle('sel', x === c)); detail();
  };
  ZL.Gen = { show(on) { if (on) { list(); detail(); } }, refresh() { list(); detail(); } };
})();
