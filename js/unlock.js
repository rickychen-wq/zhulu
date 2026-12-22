/* 新東西開放：練到那裡的時候跳一條大橫幅告訴你，一次一個，畫面空下來才出現。試煉路線上也標出哪一關會開什麼 */
(function () {
  const { $, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view, map = f => () => { ZL.go('map'); setTimeout(f, 260); };
  /** at＝試煉第幾關開（沒有的就是主城開的） */
  const L = [
    { id: 'forge', n: '鍛造', d: '圖紙和玄鐵可以打造神器', img: 'assets/bg-market.webp', ok: v => v.bld.palace >= R.FORGE_PALACE, go: () => ZL.Gear.openForge('s_' + (Object.keys(v().gens).find(x => R.GEAR['s_' + x]) || 'guanyu')) },
    { id: 'day', at: 3, n: '每日戰局', d: '全服打同一題，比誰剩的兵多', img: 'assets/bt/plain.webp', ok: v => R.dayOpen(v), go: () => { ZL.go('trial'); setTimeout(() => ZL.Day.open(), 260); } },
    { id: 'auc', at: R.AU.open, n: '拍賣會', d: '每晚 20:30 開始，出價最高的人帶走', img: 'assets/bg-market.webp', ok: v => R.auOpen(v), go: map(() => ZL.Auction.open()) },
    { id: 'arena', at: R.AR.open, n: '演武場', d: '打贏排在你前面的人，名次就對調', img: 'assets/ui/arena.webp', ok: v => R.arOpen(v), go: () => ZL.Trial.arena() },
    { id: 'boss', at: R.BZ.open, n: '全服討伐', d: '每晚 19:00，全服一起打同一個頭目', img: 'assets/splash/lubu.webp', p: '50% 16%', ok: v => R.bzOpen(v), go: map(() => ZL.Boss.open()) },
    { id: 'asura', at: R.AS.open, n: '修羅場', d: '一週一座新的塔，越高越難', img: 'assets/ui/asura.webp', ok: v => R.asOpen(v), go: () => ZL.Trial.asura() },
    { id: 'sq3', n: '第三隊', d: '校場 Lv3，可以同時派三隊出去', img: 'assets/bt/hill.webp', ok: v => R.squadSlots(v) >= 3, go: () => ZL.go('army') }
  ], v = V;
  const key = () => 'zl-unl-' + N.uid, load = () => { try { return JSON.parse(localStorage.getItem(key()) || 'null'); } catch (e) { return null; } }, save = l => { try { localStorage.setItem(key(), JSON.stringify(l)); } catch (e) {} };
  function show(x) {
    const el = document.createElement('div'); el.id = 'unl'; el.innerHTML = `<div class="uba"><i style="background-image:url(${x.img})${x.p ? `;background-position:${x.p}` : ''}"></i><div class="utx"><small>新開放</small><h2 class="br">${x.n}</h2><p>${x.d}</p><span><button class="btn gold" data-u="go">去看看</button><button class="btn ghost" data-u="x">等一下</button></span></div></div>`;
    $('#stage').appendChild(el); SFX.whoosh(.4); setTimeout(() => { if (!el.isConnected) return; const [mx, my] = ZL.mid(); SFX.gong(); FX.shake = 8; FX.spark(mx, my, 60, '255,214,130', [5, 17]); FX.rise(mx, my + 80, 30, '255,214,140'); }, 340);
    el.onclick = e => { const b = e.target.closest('[data-u]'); if (!b) return; SFX.tap(); el.classList.add('out'); setTimeout(() => el.remove(), 260); if (b.dataset.u === 'go') setTimeout(x.go, 200); };
  }
  /** 看有沒有剛開放的。第一次用這支手機登入的老玩家：先把已經開的記起來，不要一次跳一堆 */
  function look() {
    const p = V(); if (!p || document.hidden) return; const on = L.filter(x => x.ok(p)).map(x => x.id), l = load(); if (!l) { save(on); return; }
    const x = L.find(q => on.includes(q.id) && !l.includes(q.id)); if (!x || !ZL.clear()) return; save(l.concat([x.id])); show(x);
  }
  setInterval(() => { if (N.ready) look(); }, 1500);
  /** 試煉第 n 關打過會開什麼 */
  ZL.Unlock = { at: n => L.find(x => x.at === n) || null, show, L, look };
})();
