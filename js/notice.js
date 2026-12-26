/* 系統通知：賽季結算畫面、管理員禮物、公告 */
(function () {
  const { $, FX, SFX } = ZL, N = ZL.Net;
  const seen = k => { try { return localStorage.getItem(k + N.uid) || ''; } catch (e) { return ''; } };
  const mark = (k, v) => { try { localStorage.setItem(k + N.uid, v); } catch (e) {} };
  const rw = ZL.rw;
  let showing = false;

  /* ---------- 賽季結算：演出在 finale.js，用到才載入 ---------- */
  const got = {};
  ZL.need = n => got[n] || (got[n] = new Promise((ok, no) => { const x = document.createElement('script'); x.src = `js/${n}.js`; x.onload = ok; x.onerror = () => { delete got[n]; x.remove(); no(new Error(n)); }; document.head.appendChild(x); }));
  const finale = async f => { if (ZL.GL && ZL.Vx) await ZL.need('cine').catch(() => {}); await ZL.need('finale'); return f(); };
  async function season(n) {
    if (showing) return; showing = true;
    try { await finale(() => ZL.Finale.play(n, { next: ((N.meta || {}).season || {}).name })); }
    catch (e) { console.warn('finale', e.message); document.querySelectorAll('#fin').forEach(x => x.remove()); ZL.gain([n.reward, n.nation], { t: '賽季落幕', s: `${n.name}　第 ${n.rank} 名` }); }
    mark('zl-sn-', n.id); showing = false; if (ZL.Map) { ZL.go('map'); ZL.Map.lookAt(...ZL.view.home, 1.3); } setTimeout(check, 900);
  }
  /** 後台的「預覽結算演出」：game.html#finale */
  async function preview() { if (showing || !ZL.view) return; showing = true; try { await finale(() => ZL.Finale.preview()); } catch (e) { console.warn('finale', e.message); ZL.toast('預覽放不出來'); } showing = false; }

  /* ---------- 管理員禮物 ---------- */
  function gift(g) {
    showing = true;
    const el = document.createElement('div'); el.id = 'gift'; el.className = 'glass';
    el.innerHTML = `<small>管理員送你</small><b>${ZL.esc(g.text)}</b><div class="rw">${rw(g.r)}</div><button class="btn gold">收下</button>`;
    $('#stage').appendChild(el); SFX.chime(3); FX.spark(...ZL.mid(), 60, '255,214,140', [3, 12]);
    el.querySelector('button').onclick = async e => {
      e.currentTarget.disabled = true; SFX.tap(); mark('zl-gift-', g.t); el.classList.add('out'); setTimeout(() => el.remove(), 400);
      // 送了武將：一位一位登場（最多三位，再多就不演了）
      const l = (g.r.gens || []).filter(id => ZL.view.gens[id]); if (l.length <= 3) for (const id of l) { await new Promise(r => setTimeout(r, 300)); try { await ZL.Burst(id, { note: '新的武將', aw: ZL.awake(id) }); } catch (x) { console.warn('gift', x.message); } }
      showing = false; setTimeout(check, 400);
    };
  }

  /* ---------- 公告 ---------- */
  function ann(a) {
    document.querySelectorAll('#annb').forEach(x => x.remove());
    const el = document.createElement('div'); el.id = 'annb';
    el.innerHTML = `<b>公告</b><span>${String(a.text).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])}</span>${a.sp ? '<button class="go">去出價</button>' : ''}<button class="cl" aria-label="關閉">×</button>`;
    $('#stage').appendChild(el); SFX.chime(2); if (a.sp) el.querySelector('.go').onclick = () => { SFX.tap(); mark('zl-ann-', a.t); el.remove(); ZL.go('map'); ZL.Auction.open(); };
    el.querySelector('.cl').onclick = () => { SFX.tap(); mark('zl-ann-', a.t); el.remove(); };
  }

  function check() {
    const v = ZL.view; if (!v || showing || document.body.classList.contains('battling') || (ZL.Guide && ZL.Guide.active())) return;
    if (v.seasonNote && seen('zl-sn-') !== v.seasonNote.id && ZL.now() - v.seasonNote.t < 30 * 864e5) return season(v.seasonNote);
    if (v.gift && +seen('zl-gift-') < v.gift.t) return gift(v.gift);
    const a = N.meta && N.meta.ann;
    if (a && +seen('zl-ann-') < a.t && !document.getElementById('annb')) ann(a);
    if (!a) document.querySelectorAll('#annb').forEach(x => x.remove());
  }
  N.on(w => { if (w === 'p' || w === 'meta' || w === 'ready') setTimeout(check, 300); });
  ZL.Notice = { check, season, preview };
})();
