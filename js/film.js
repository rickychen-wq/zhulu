/* 開場動畫播放器：登入頁和遊戲裡共用。
 * ZFilm.play({ muted, then }) 要在手指點下去的當下呼叫，手機才准放出聲音；播完、跳過、放不出來都會呼叫 then。
 * 第一次看不能跳過；網路太慢、卡住十秒才會出現「先進遊戲」，不會把人關在裡面。看過之後再看就能跳過 */
(function () {
  // 兩個檔：蘋果裝置放 HEVC 1600×900（同樣大小更清楚），其他放 H.264 1280×720；HEVC 放不出來會自動換回來
  const SRC = 'assets/film/zhulu.mp4', HI = 'assets/film/zhulu-h.mp4', KEY = 'zl-film-3', CSS = `#zfilm{position:fixed;inset:0;z-index:9999;background:#000;opacity:0;transition:opacity .4s;-webkit-tap-highlight-color:transparent}#zfilm.on{opacity:1}#zfilm video{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);object-fit:cover;background:#000}
#zfilm button{position:absolute;z-index:2;right:calc(max(env(safe-area-inset-right),14px) + 4px);top:calc(max(env(safe-area-inset-top),12px) + 2px);height:44px;padding:0 20px;border-radius:99px;border:1px solid rgba(233,196,122,.45);background:rgba(8,8,13,.55);color:#f3e6c4;font:700 15px/1 "Noto Sans TC",system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .4s;cursor:pointer}#zfilm.k button{opacity:1;pointer-events:auto}#zfilm.k.dimm button{opacity:.42}
#zfilm i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:3px solid rgba(233,196,122,.25);border-top-color:#e9c47a;animation:zfr .9s linear infinite;opacity:0;transition:opacity .2s}#zfilm.w i{opacity:1}@keyframes zfr{to{transform:rotate(360deg)}}`;
  let el = null, vid = null;
  const make = () => { const v = document.createElement('video'); v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.preload = 'auto'; v.disablePictureInPicture = true; v.src = /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && v.canPlayType('video/mp4; codecs="hvc1.1.6.L120.90"') ? HI : SRC; return v; };
  const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } };
  function play(o) {
    o = o || {}; if (el) return false; if (!document.getElementById('zfcss')) { const s = document.createElement('style'); s.id = 'zfcss'; s.textContent = CSS; document.head.appendChild(s); }
    const v = vid || make(), box = el = document.createElement('div'), t = [], must = !seen(); vid = null; let done = false, still = 0, at = -1; box.id = 'zfilm'; box.innerHTML = '<i></i><button type="button">跳過</button>'; box.insertBefore(v, box.firstChild); document.body.appendChild(box);
    // 填滿畫面，但上下最多各裁 9%（字和臉都在這個範圍裡）；太寬留左右黑邊，太方（平板直向）留上下黑邊
    const fit = () => { const W = innerWidth, H = innerHeight, R = 16 / 9, w = W / H < 1.5 ? W : Math.max(Math.min(W, H / .82 * R), H * R); v.style.width = w + 'px'; v.style.height = w / R + 'px'; }, lock = document.addEventListener ? () => { if (document.hidden) v.pause(); else if (!done) v.play().catch(() => {}); } : null;
    const end = ok => { if (done) return; done = true; t.forEach(clearTimeout); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', lock); if (ok) try { localStorage.setItem(KEY, '1'); } catch (e) {} box.classList.remove('on'); const fade = setInterval(() => { try { v.volume = Math.max(0, v.volume - .12); } catch (e) {} }, 40); if (o.then) o.then(ok); setTimeout(() => { clearInterval(fade); v.pause(); v.removeAttribute('src'); v.load(); box.remove(); el = null; }, 450); };
    const watch = setInterval(() => { if (done) { clearInterval(watch); return; } if (!must || document.hidden) return; still = v.currentTime === at ? still + 1 : 0; at = v.currentTime; const b = box.querySelector('button'); if (still >= 10) { b.textContent = '網路太慢，先進遊戲'; box.classList.add('k'); box.classList.remove('dimm'); } else if (!still) box.classList.remove('k'); }, 1000);
    fit(); addEventListener('resize', fit); document.addEventListener('visibilitychange', lock); v.muted = !!o.muted; v.currentTime = 0;
    v.onplaying = v.ontimeupdate = () => { if (v.currentTime > 0) box.classList.remove('w'); }; v.onwaiting = () => box.classList.add('w'); v.onended = () => end(true); v.onerror = () => { if (v.error) bad(); }; box.querySelector('button').onclick = e => { e.stopPropagation(); end(true); }; box.onclick = () => { box.classList.remove('dimm'); if (v.muted && !o.muted) v.muted = false; if (v.paused && !done) v.play().catch(() => {}); };
    t.push(setTimeout(() => { if (!v.currentTime) box.classList.add('w'); }, 500), setTimeout(() => { if (!must) box.classList.add('k'); }, 900), setTimeout(() => box.classList.add('dimm'), 4200), setTimeout(() => { if (!v.currentTime) end(false); }, 14000)); requestAnimationFrame(() => box.classList.add('on'));
    // 手機不給放聲音的時候先靜音播，點一下畫面就有聲音
    const bad = () => { if (done) return; if (v.src.includes(HI)) { v.src = SRC; go(); } else end(false); };
    const go = () => { const my = v.src, p = v.play(); if (p && p.catch) p.catch(e => { if (done || v.src !== my || (e && e.name === 'AbortError')) return; if (e && e.name !== 'NotAllowedError') return bad(); v.muted = true; v.play().catch(() => end(false)); }); }; go(); return true;
  }
  window.ZFilm = { play, seen, warm() { if (vid || el) return; const v = vid = make(); v.onerror = () => { if (vid === v && v.error && v.src.includes(HI)) v.src = SRC; }; }, get on() { return !!el; } };
})();
