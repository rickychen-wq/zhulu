/* 新玩法共用的全螢幕場景：上面一條標題，下面自己畫。只重畫有變的，捲到哪裡、打到一半的字都會留著。
 * ZL.scene({ id, title, bg, head(), draw(), click(d, b, e), open(), close(), tick() }) → { open(k), close(), draw(), el, pg } */
(function () {
  const { $, SFX } = ZL;
  const all = []; ZL.sceneOff = () => { all.forEach(s => s.close()); const n = $('#nxnew'); if (n) n.remove(); if (ZL.Teach) ZL.Teach.close(); };
  /** 第一次打開這個玩法：先給看說明（看過就不再自己跳） */
  ZL.nxFirst = k => { const q = 'zl-nx1-' + k; try { if (localStorage.getItem(q)) return false; localStorage.setItem(q, '1'); } catch (e) { return false; } return true; };
  ZL.scene = o => {
    const S = { el: null, pg: '', busy: false }; all.push(S); let tm = 0, last = '';
    /** 倒數：data-cd＝到什麼時候；data-pg＝「開始,結束,最少%,最多%」的高度。只改數字，不重畫整頁 */
    const live = () => { if (!S.el) return; const n = ZL.now(); S.el.querySelectorAll('[data-cd]').forEach(e => { const t = ZL.fmtT(Math.max(0, (+e.dataset.cd - n) / 1000)); if (e.textContent !== t) e.textContent = t; }); S.el.querySelectorAll('[data-pg0]').forEach(e => { const [a, b, x, y] = e.dataset.pg0.split(',').map(Number); e.style.height = (x + Math.max(0, Math.min(1, (n - a) / (b - a))) * (y - x)).toFixed(2) + '%'; }); };
    S.draw = force => {
      const el = S.el; if (!el) return; const h = el.querySelector('.shd .mid'), b = el.querySelector('.sbd'), hh = o.head ? o.head(S.pg) || '' : ''; if (h._h !== hh) { h._h = hh; h.innerHTML = hh; } const x = o.draw(S.pg); if (x === last && !force) { live(); return; } last = x;
      const keep = {}; b.querySelectorAll('[data-sc]').forEach(e => { keep[e.dataset.sc] = [e.scrollTop, e.scrollHeight - e.scrollTop - e.clientHeight < 40, e.scrollLeft]; }); const a = document.activeElement, f = a && b.contains(a) && a.id && { id: a.id, v: a.value, s: a.selectionStart }, vals = {}; b.querySelectorAll('input[id],select[id]').forEach(e => { vals[e.id] = e.value; });
      b.innerHTML = x; b.querySelectorAll('input[id],select[id]').forEach(e => { if (vals[e.id] != null && !e.dataset.fix) { e.value = vals[e.id]; if (e.oninput) e.oninput(); } });
      b.querySelectorAll('[data-sc]').forEach(e => { const k = keep[e.dataset.sc]; if (e.dataset.end != null && (!k || k[1])) e.scrollTop = e.scrollHeight; else if (k) { e.scrollTop = k[0]; e.scrollLeft = k[2]; } }); if (f) { const e = document.getElementById(f.id); if (e) { e.focus({ preventScroll: true }); try { e.setSelectionRange(f.s, f.s); } catch (q) {} } } live(); if (o.after) o.after(S.pg, b);
    };
    S.to = k => { S.pg = k; last = ''; S.draw(true); };
    S.open = k => {
      if (!S.el) {
        const el = S.el = document.createElement('div'); el.id = o.id; el.className = 'scn'; el.innerHTML = `<div class="sbg"${o.bg ? ` style="background-image:url(${o.bg})"` : ''}></div><div class="shd"><h2>${o.title}</h2><div class="mid"></div><button class="srd" data-a="x" aria-label="關閉">×</button></div><div class="sbd"></div>`; $('#stage').appendChild(el);
        el.addEventListener('click', async e => {
          const b = e.target.closest('button,[data-a]'); if (!b || b.disabled) return; const d = b.dataset; if (d.a === 'x') { SFX.tap(); S.close(); return; } if (d.pg) { SFX.tap(); S.to(d.pg); return; } if (o.click) o.click(d, b, e);
        }); if (o.input) el.addEventListener('input', o.input); if (o.submit) el.addEventListener('submit', e => { e.preventDefault(); o.submit(e); });
      } last = ''; if (k != null) S.pg = k; if (o.open) o.open(S.pg); S.draw(true); void S.el.offsetWidth; S.el.classList.add('on'); clearInterval(tm); tm = setInterval(() => { if (S.el) { if (o.tick) o.tick(); S.draw(); } }, 1000);
    };
    S.close = () => { const e = S.el; if (!e) return; S.el = null; clearInterval(tm); e.classList.remove('on'); setTimeout(() => e.remove(), 300); if (o.close) o.close(); };
    /** 呼叫伺服器：同時只送一個，失敗就把原因寫出來 */
    S.call = async (op, a, ok) => { if (S.busy) return null; S.busy = true; let r = null; try { r = await ZL.Net.call(op, a || {}); ZL.apply(); if (ok) { const t = typeof ok === 'function' ? ok(r) : ok; if (t) ZL.toast(t); } } catch (e) { SFX.err ? SFX.err() : 0; ZL.toast(e.message || '再試一次'); } S.busy = false; S.draw(); return r; };
    if (ZL.onResize) ZL.onResize(() => { if (S.el) S.draw(true); }); return S;
  };
  /* ---------- 後台打開一個新玩法：玩家在地圖上會看到一張卡，一次一張，看過就不再出現 ---------- */
  const R = window.ZLR, NEW = [
    ['yecha', () => R.miOn(ZL.Net.meta, 'yecha'), 0, '夜叉局', '每天早上八點，每個人拿到一張牌。有一個人是夜叉，晚上八點以前把他找出來。禮拜一開始第一輪。', 'assets/yc/yecha.webp', () => ZL.Yecha.open(), '點地圖上面的陰陽圖案'],
    ['drill', () => R.nx('drill'), 3, '練兵場', '每位武將能帶的兵不一樣了，還可以花糧和木慢慢練上去。', 'assets/drill/bg.webp', () => ZL.Drill.open(), '主城裡點兵營'],
    ['gong', () => R.nx('gong'), 3, '大主堡 25 級', '20 級以後只收三國的貢品。自己的算 1 分，別國的算 3 分或 5 分，要去佔、去搶、去換。', 'assets/bg-keep.webp', () => ZL.Keep.open('gong'), '打開大主堡'],
    ['trade', () => R.nx('trade'), 8, '商道', '四個市集、六種特產。派商隊去別國賣東西，也可以搶別人的。', 'assets/good/bg.webp', () => ZL.Trade.open('mk'), '點地圖上面的馬'],
    ['rule', () => R.nx('rule'), 8, '治理', '每天兩件事要你決定。民心比鄰國高，他們的地半夜會自己跑過來。', 'assets/bg-council.webp', () => ZL.Rule.open('ev'), '點地圖上面的聖旨'],
    ['spy', () => R.nx('spy'), 10, '暗線和密約', '派武將去別人那裡臥底，或是跟敵國私下簽約。', 'assets/spy/bg.webp', () => ZL.Spy.open('in'), '點地圖上面的黑衣人']
  ];
  const seen = k => { try { return !!localStorage.getItem('zl-nx0-' + k); } catch (e) { return true; } }, mark = k => { try { localStorage.setItem('zl-nx0-' + k, '1'); } catch (e) {} };
  function intro() {
    const v = ZL.view; if (!v || !v.bld || !ZL.clear || ZL.page !== 'map' || !ZL.clear() || document.body.classList.contains('pulling')) return; const x = NEW.find(n => !seen(n[0]) && v.bld.palace >= n[2] && n[1]()); if (!x) return; mark(x[0]);
    const e = document.createElement('div'); e.id = 'nxnew'; e.innerHTML = `<div class="nxb"><div class="im" style="background-image:url(${x[5]})${x[0] === 'yecha' ? ';right:44%;background-position:50% 14%;filter:brightness(1.35);-webkit-mask:linear-gradient(90deg,#000 55%,transparent);mask:linear-gradient(90deg,#000 55%,transparent)' : ''}"></div><div class="tx"><small>新玩法</small><h2>${x[3]}</h2><p>${x[4]}</p><p class="at">以後${x[7]}就能進來</p><div><button class="go">去看看</button><button class="no">等一下</button></div></div></div>`; $('#stage').appendChild(e); requestAnimationFrame(() => e.classList.add('on')); SFX.gong();
    const off = () => { e.classList.remove('on'); setTimeout(() => e.remove(), 260); }; e.querySelector('.no').onclick = () => { SFX.tap(); off(); }; e.querySelector('.go').onclick = () => { off(); x[6](); };
  }
  setInterval(() => { try { intro(); } catch (e) {} }, 2500); ZL.nxIntro = intro;
})();
