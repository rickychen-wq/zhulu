/* 主框架：資源列、分頁切換 */
(function () {
  const { $, fmt } = ZL, P = ZL.PLAYER;
  const RCOL = { 糧: '#e9c47a', 木: '#9bc57a', 鐵: '#a9b8c9', 石: '#c9b49a' };
  $('#alias').textContent = P.alias;
  $('#res').innerHTML = Object.entries(P.res).map(([k, [v, cap, ph]]) =>
    `<div class="rs" title="${k}：每小時 +${fmt(ph)}"><i style="background:${RCOL[k]}">${k}</i>${fmt(v)}<small>/${fmt(cap / 1000)}k</small></div>`).join('') +
    `<div class="rs"><i style="background:linear-gradient(#ffe29a,#c48a2c)">銅</i>${fmt(P.coin)}</div>`;

  const pages = { map: ZL.Map, city: null, army: null, gen: ZL.Gen, rec: ZL.Rec };
  let cur = null;
  function go(p) {
    if (!(p in pages)) p = 'map';
    if (p === cur) return;
    if (cur && pages[cur]) pages[cur].show(false);
    cur = p;
    document.querySelectorAll('.page').forEach(s => s.classList.toggle('on', s.id === 'pg-' + p));
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.p === p));
    if (pages[p]) pages[p].show(true);
    ZL.FX.ambient = p === 'rec' ? 0.3 : p === 'map' ? 0 : 0.12;
    if (location.hash.slice(1) !== p) history.replaceState(null, '', '#' + p);
  }
  $('#nav').onclick = e => { const b = e.target.closest('button'); if (b) { ZL.SFX.tap(); go(b.dataset.p); } };
  addEventListener('hashchange', () => go(location.hash.slice(1)));
  ZL.fit();
  go(location.hash.slice(1) || 'map');
  if ('serviceWorker' in navigator && location.protocol === 'https:') { try { if (self === top) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {} }
})();
