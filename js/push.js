/* 手機推播通知：加到主畫面後才能開（iPhone 規定），按一下才會跳出系統的允許視窗 */
(function () {
  const { $, SFX } = ZL, N = ZL.Net;
  const P = ZL.Push = {};
  const KEY = 'zl-push-ask';
  P.supported = () => 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
  P.standalone = () => !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches);
  P.ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  P.state = () => {
    if (!N.isLive()) return 'demo';
    if (!P.supported()) return P.ios() && !P.standalone() ? 'install' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    const v = N.p || {};
    if (Notification.permission === 'granted' && v.push && v.push.length && !v.pushOff) return 'on';
    return 'off';
  };
  async function token() {
    const reg = await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    const m = N.fb().messaging();
    return m.getToken({ serviceWorkerRegistration: reg });
  }
  /** 一定要在使用者點擊時呼叫（iPhone 規定） */
  P.enable = async () => {
    const st = P.state();
    if (st === 'demo') { ZL.toast('示範模式不能開通知，登入正式帳號後再開'); return false; }
    if (st === 'install') { ZL.toast('iPhone 要先「加入主畫面」，從主畫面打開遊戲才能開通知'); return false; }
    if (st === 'unsupported') { ZL.toast('這個瀏覽器不支援通知'); return false; }
    if (st === 'denied') { ZL.toast('通知被封鎖了，到手機的「設定 → 通知 → 逐鹿」打開'); return false; }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { ZL.toast('沒有允許通知，之後可以在個人頁再打開'); return false; }
      const t = await token();
      if (!t) throw new Error('no token');
      await N.call('setPush', { token: t });
      SFX.chime(3); ZL.toast('通知開好了：關掉遊戲之後，部隊抵達、被攻擊都會通知你');
      return true;
    } catch (e) { console.warn(e); ZL.toast('通知沒有開成功，晚點到個人頁的設定再開一次'); return false; }
  };
  P.disable = async () => { try { await N.call('setPush', { off: true }); ZL.toast('通知已關閉'); } catch (e) { ZL.toast('沒有關成功，再試一次'); } };
  /** 已經允許過：每次打開都悄悄確認權杖還在（換手機、權杖過期都會自動補上） */
  async function refresh() {
    if (!N.isLive() || !P.supported() || Notification.permission !== 'granted') return;
    const v = N.p || {}; if (v.pushOff) return;
    try { const t = await token(); if (t && !(v.push || []).includes(t)) await N.call('setPush', { token: t }); } catch (e) { console.warn(e); }
  }
  /** 主畫面打開、還沒決定過：跳提示卡 */
  function card() {
    if (P.state() !== 'off' || Notification.permission !== 'default' || !P.standalone()) return;
    let last = 0; try { last = +localStorage.getItem(KEY) || 0; } catch (e) {}
    if (ZL.now() - last < 3 * 864e5) return;
    const el = document.createElement('div'); el.id = 'pushCard'; el.className = 'glass';
    el.innerHTML = `<img src="assets/ui/ic-gar.webp" alt=""><div><b>開啟戰報通知</b><span>關掉遊戲的時候，部隊抵達、土地被攻擊會通知你</span></div><button class="btn gold" data-a="on">開啟通知</button><button class="x" data-a="no" aria-label="之後再說">×</button>`;
    $('#stage').appendChild(el);
    el.onclick = async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      try { localStorage.setItem(KEY, ZL.now()); } catch (x) {}
      SFX.tap();
      if (b.dataset.a === 'on') { b.disabled = true; b.textContent = '請在跳出的視窗按「允許」'; await P.enable(); }
      el.classList.add('out'); setTimeout(() => el.remove(), 400);
    };
  }
  /** 回到遊戲裡：手機上還沒看的舊通知都收掉，內容遊戲裡都看得到 */
  P.clear = () => { if (!P.supported() || !navigator.serviceWorker.getRegistration) return; navigator.serviceWorker.getRegistration().then(r => r && r.getNotifications ? r.getNotifications() : []).then(l => l.forEach(n => n.close())).catch(() => {}); };
  P.start = () => { P.clear(); refresh(); setTimeout(card, 2500); };
})();
