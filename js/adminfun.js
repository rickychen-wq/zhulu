/* 後台：搞事按鈕（盲盒拍賣、天降寶箱、限時雙倍資源）。放在總覽最上面，按一下、確認，就對全班開 */
window.ADMF = function (A) {
  const R = window.ZLR, { $, esc, toast, call } = A, F = R.FUN; let busy = '';
  const LIST = [['box', '盲盒拍賣', 'item/chest', `${F.bxP} 銅幣起拍，${F.bxT / 60e3} 分鐘落槌。得標才知道是神器，還是一根草`], ['chest', '天降寶箱', 'item/supply', `掉 ${F.chN} 個，先點到的人拿走，${F.chT / 60e3} 分鐘沒搶完就消失`], ['dbl', '限時雙倍資源', 'item/grain', `所有人的資源產量兩倍，${F.dbl / 60e3} 分鐘後自己停`]];
  /** 這個活動現在開著嗎：回傳說明，沒開是空的 */
  function live(k) {
    const f = (A.D.meta || {}).fun || {}, now = Date.now(); if (k === 'box') return f.bx > now ? `拍賣中，${R.hm(f.bx)} 落槌` : '';
    if (k === 'dbl') { const w = (f.dbl || []).find(x => now < x.e); return w ? `進行中，到 ${R.hm(w.e)}` : ''; }
    const c = f.ch, w = (c && c.w) || []; return c && now < c.e && w.length < c.n ? `還剩 ${c.n - w.length} 個${w.length ? `，${w.map(x => x.a).join('、')} 搶到了` : ''}` : '';
  }
  const last = () => { const c = ((A.D.meta || {}).fun || {}).ch, w = (c && c.w) || []; return w.length && !live('chest') ? `<p class="dim t13" style="margin-top:9px">上一批寶箱：${w.map(x => esc(x.a)).join('、')} 搶到</p>` : ''; };
  const html = () => `<div class="card stir"><h3>搞事</h3><p class="dim t13">按下去全班馬上收到手機通知，遊戲裡也會跳出來。時間到自己結束</p>${LIST.map(([k, n, i, d]) => { const l = live(k); return `<div class="stl${l ? ' on' : ''}"><img src="assets/${i}.webp" alt=""><div><b>${n}</b><small>${l ? esc(l) : d}</small></div><button class="btn ${l ? 'ghost' : 'gold'}" data-stir="${k}" ${l || busy ? 'disabled' : ''}>${busy === k ? '開始中…' : l ? '進行中' : '開始'}</button></div>`; }).join('')}${last()}</div>`;
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-stir]'); if (!b || b.disabled || busy) return; const k = b.dataset.stir, n = LIST.find(x => x[0] === k)[1]; if (!confirm(`現在開「${n}」？全班都會收到通知。`)) return;
    busy = k; A.draw(); try { const r = await call('stir', { k }); toast(`「${n}」開始了，到 ${R.hm(r.e || Date.now())}`); } catch (x) { toast(x.message); } busy = ''; await A.load();
  });
  return { html };
};
