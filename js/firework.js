/* 煙火：用畫好的煙火圖，升空 → 炸開 → 把底下照亮 → 閃幾下慢慢熄滅。只動縮放和透明度，手機不會每一格重畫。
 * ZL.FW.one(容器, x, y, 第幾種, 寬度)、salvo(容器, 幾發)、grand(容器)＝一整段大型煙火秀，最後一發是金龍 */
(function () {
  const { SFX, FX, SET } = ZL;
  /** 主色、爆心在圖上的位置（左右、上下）、高寬比 */
  const K = [['255,206,110', .5, .5, 1], ['255,80,64', .5, .5, 1], ['206,96,255', .5, .5, 1], ['96,156,255', .5, .5, 1], ['170,226,120', .47, .43, 1], ['255,196,206', .5, .5, 1], ['255,196,104', .51, .35, 659 / 620], ['255,150,56', .5, .5, 684 / 620]];
  const src = i => `assets/ev/fw${i}.webp`, ready = {}, load = i => ready[i] || (ready[i] = new Promise(r => { const im = new Image(); im.onload = () => (im.decode ? im.decode().then(r, r) : r()); im.onerror = r; im.src = src(i); }));
  const box = host => { let b = host.querySelector(':scope>.fwk'); if (!b) { b = document.createElement('div'); b.className = 'fwk'; host.insertBefore(b, /^pg-/.test(host.id) ? host.children[1] : host.firstChild); } return b; };
  /** 放一發。o.up 從多低的地方升上來、o.s 有沒有聲音（0～1）、o.hold 停留比較久 */
  function one(host, x, y, k, w, o) {
    o = o || {}; k = k == null ? Math.floor(Math.random() * 6) : k; const [c, cx, cy, r] = K[k];
    return load(k).then(() => {
      if (!host.isConnected) return; const e = document.createElement('div'), up = o.up == null ? 170 : o.up, d = up ? .5 : 0; e.className = 'fw1' + (k === 7 ? ' drg' : k === 6 ? ' brc' : '');
      e.style.cssText = `left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;--w:${Math.round(w)}px;--c:${c};--ix:${(-w * cx).toFixed(0)}px;--iy:${(-w * r * cy).toFixed(0)}px;--ox:${cx * 100}%;--oy:${cy * 100}%;--up:${up}px;--d:${d}s;--t:${k === 7 ? 4 : k === 6 ? 3.1 : 2.1 + Math.random() * .5}s`;
      e.innerHTML = `${up ? '<i class="tr"></i>' : ''}<i class="gl"></i><i class="co"></i><img src="${src(k)}" alt="">`; box(host).appendChild(e);
      if (o.s) setTimeout(() => { if (e.isConnected) SFX.fw(); }, d * 1000); if (o.fall !== 0 && SET.fx !== 'low') setTimeout(() => { if (!e.isConnected) return; const b = e.getBoundingClientRect(), s = ZL.V.s; FX.spark(b.left / s, b.top / s, 14, c, [1, 5], [.8, 1.7], .07); }, d * 1000 + 620);
      setTimeout(() => e.remove(), (d + (k === 7 ? 4 : k === 6 ? 3.1 : 2.6)) * 1000 + 120);
    });
  }
  const R = (a, b) => a + Math.random() * (b - a), size = host => [host.clientWidth || ZL.V.VW, host.clientHeight || ZL.V.VH];
  /** 隨意放幾發：a＝可以放的範圍 [左, 右, 上, 下]（0～1） */
  function salvo(host, n, o) { o = o || {}; const [W, H] = size(host), a = o.a || [.12, .88, .14, .42]; let last = -1; for (let i = 0; i < n; i++) setTimeout(() => { if (!host.isConnected) return; let k; do k = Math.floor(R(0, 6)); while (k === last); last = k; one(host, W * R(a[0], a[1]), H * R(a[2], a[3]), k, Math.min(W, H * 1.7) * (o.w || R(.2, .34)), o); }, i * (o.gap || 380) + R(0, 160)); }
  /** 大型煙火秀：兩側先放、金色垂柳鋪滿、最後金龍衝出來。回傳大約多久放完 */
  function grand(host, o) {
    o = o || {}; const [W, H] = size(host), low = SET.fx === 'low', s = o.s || 0, sp = o.sp || 1, L = [[0, .2, .3, 0, .34], [.18, .8, .28, 1, .34], [.6, .34, .2, 3, .26], [.78, .66, .22, 2, .28], [1.25, .12, .24, 5, .24], [1.4, .88, .2, 4, .28], [1.9, .3, .3, 6, .5], [2.15, .72, .28, 6, .5]].concat(o.dragon === 0 ? [] : [[3.1, .5, .4, 7, .52]]).concat(o.more ? [[4.4, .16, .24, 1, .3], [4.6, .84, .22, 0, .3], [5.3, .3, .2, 2, .26], [5.5, .7, .24, 3, .28], [6.2, .5, .26, 6, .56], [7, .2, .3, 4, .28], [7.2, .8, .3, 5, .28]] : []);
    (low ? L.filter((x, i) => i % 3 === 0 || x[3] === 7) : L).forEach(([t, x, y, k, w]) => setTimeout(() => { if (host.isConnected) one(host, W * x, H * (y + (o.dy || 0)), k, Math.min(W, H * 1.9) * w, { s: s && (k > 5 ? s : s * .6), up: H * .5, fall: low ? 0 : 1 }); }, t * 1000 * sp)); return L[L.length - 1][0] * 1000 * sp + 3600;
  }
  ZL.FW = { one, salvo, grand, load: l => l.forEach(load), off: host => host.querySelectorAll(':scope>.fwk').forEach(b => b.remove()) };
})();
