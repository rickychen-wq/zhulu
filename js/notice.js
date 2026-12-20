/* 系統通知：賽季結算畫面、管理員禮物、公告 */
(function () {
  const { $, fmt, FX, SFX } = ZL, N = ZL.Net, R = window.ZLR;
  const seen = k => { try { return localStorage.getItem(k + N.uid) || ''; } catch (e) { return ''; } };
  const mark = (k, v) => { try { localStorage.setItem(k + N.uid, v); } catch (e) {} };
  const rw = r => {
    const out = [];
    if (r.tokens) out.push(`<em><img src="assets/ui/ic-banner.webp" alt="">招募令 ×${r.tokens}</em>`);
    if (r.coin) out.push(`<em><img src="assets/item/coin.webp" alt="">銅幣 ×${fmt(r.coin)}</em>`);
    for (const k in (r.res || {})) out.push(`<em>${ZL.ri(k, 'sm')}${k} ×${fmt(r.res[k])}</em>`);
    for (const id in (r.bag || {})) out.push(`<em><img src="assets/item/${id}.webp" alt="">${R.ITEMS[id] ? R.ITEMS[id].n : id} ×${r.bag[id]}</em>`);
    return out.join('');
  };
  let showing = false;

  /* ---------- 賽季結算 ---------- */
  function season(n) {
    showing = true;
    const f = ZL.FACTIONS[n.winner], mine = ZL.FACTIONS[ZL.view.fac];
    const el = document.createElement('div'); el.id = 'snote';
    el.innerHTML = `<div class="bleed bg"></div><div class="bleed vig"></div>
      <div class="wrap">
        <small class="kick">賽季落幕</small>
        <h2>${n.name}</h2>
        <div class="win"><img src="assets/ui/emb-${n.winner}.webp" alt=""><div><b style="color:${f.color}">${f.full}</b><span>${n.byLuo ? '佔領洛陽，一統天下' : '勢力最大，稱霸本季'}</span></div></div>
        <div class="cols">
          <div class="me">
            <h4>你的戰績</h4>
            <div class="rk"><b>${n.rank}</b><span>/ ${n.of} 名</span></div>
            <p>賽季分數 ${fmt(n.score)}${n.won ? ` · <span style="color:${mine.color}">勝利國</span>` : ''}</p>
            <h4>獲得獎勵</h4>
            <div class="rw">${rw(n.reward)}${n.nation ? rw(n.nation) : ''}</div>
          </div>
          <div class="top">
            <h4>本季排行</h4>
            ${(n.top || []).map(x => `<div class="${x.a === ZL.view.alias ? 'me' : ''}"><em>${x.r}</em><i style="background:${ZL.FACTIONS[x.f].color}"></i><span>${x.a}</span><b>${fmt(x.s)}</b></div>`).join('')}
            <h4>三國勢力</h4>
            ${['wei', 'shu', 'wu'].map(k => `<div class="nat"><i style="background:${ZL.FACTIONS[k].color}"></i><span>${ZL.FACTIONS[k].full}</span><b>${fmt((n.nat || {})[k] || 0)}</b></div>`).join('')}
          </div>
        </div>
        <p class="note">土地、建築、資源已經重置；武將、道具、招募令、銅幣都保留。新賽季開始了！</p>
        <button class="btn gold" id="snGo">迎接新賽季</button>
      </div>`;
    $('#stage').appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    SFX.gong(); setTimeout(() => SFX.boom(), 300); FX.shake = 10;
    setTimeout(() => { FX.spark(640, 200, 120, '255,214,140', [5, 18], [0.6, 1.4]); FX.rise(640, 600, 60, '255,214,140'); }, 400);
    $('#snGo').onclick = () => {
      SFX.drum(); mark('zl-sn-', n.id); el.classList.remove('on'); setTimeout(() => el.remove(), 500); showing = false;
      if (ZL.Map) { ZL.go('map'); ZL.Map.lookAt(...ZL.view.home, 1.3); }
      setTimeout(check, 800);
    };
  }

  /* ---------- 管理員禮物 ---------- */
  function gift(g) {
    showing = true;
    const el = document.createElement('div'); el.id = 'gift'; el.className = 'glass';
    el.innerHTML = `<small>管理員送你</small><b>${g.text}</b><div class="rw">${rw(g.r)}</div><button class="btn gold">收下</button>`;
    $('#stage').appendChild(el); SFX.chime(3); FX.spark(640, 330, 60, '255,214,140', [3, 12]);
    el.querySelector('button').onclick = () => { SFX.tap(); mark('zl-gift-', g.t); el.classList.add('out'); setTimeout(() => el.remove(), 400); showing = false; setTimeout(check, 400); };
  }

  /* ---------- 公告 ---------- */
  function ann(a) {
    document.querySelectorAll('#annb').forEach(x => x.remove());
    const el = document.createElement('div'); el.id = 'annb';
    el.innerHTML = `<b>公告</b><span>${String(a.text).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])}</span><button aria-label="關閉">×</button>`;
    $('#stage').appendChild(el); SFX.chime(2);
    el.querySelector('button').onclick = () => { SFX.tap(); mark('zl-ann-', a.t); el.remove(); };
  }

  function check() {
    const v = ZL.view; if (!v || showing || document.body.classList.contains('battling')) return;
    if (v.seasonNote && seen('zl-sn-') !== v.seasonNote.id && Date.now() - v.seasonNote.t < 30 * 864e5) return season(v.seasonNote);
    if (v.gift && +seen('zl-gift-') < v.gift.t) return gift(v.gift);
    const a = N.meta && N.meta.ann;
    if (a && +seen('zl-ann-') < a.t && !document.getElementById('annb')) ann(a);
    if (!a) document.querySelectorAll('#annb').forEach(x => x.remove());
  }
  N.on(w => { if (w === 'p' || w === 'meta' || w === 'ready') setTimeout(check, 300); });
  ZL.Notice = { check, season };
})();
