/* 背景音樂：大地圖放《山河》、開打換《破陣》，自己編的曲，樂器取樣用 FluidR3（MIT）。
 * ZL.Music.set('map'|'war'|null)；要先有人點過畫面才播得出來（瀏覽器規定），切到背景就停。檔案頭尾各多留一小段，接起來沒有縫。 */
(function () {
  const { SET, SFX } = ZL, T = { map: { len: 60 / 70 * 96, vol: .40 }, war: { len: 60 / 138 * 128, vol: .46 } }, B = {}; if (SET.music == null) SET.music = SET.sound !== false;
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}      // iPhone：切靜音就沒聲音，也不會把別人在聽的歌停掉
  let want = 'map', cur = null, duck = 1;
  const ctx = () => SFX.ctx && SFX.ctx(), ok = () => SET.music && !document.hidden && want && ctx() && ctx().state === 'running' && !!ZL.view;
  const load = n => B[n] || (B[n] = fetch(`assets/bgm/${n}.m4a`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => new Promise((y, x) => ctx().decodeAudioData(a, y, x))).catch(() => { setTimeout(() => delete B[n], 20e3); return null; }));
  function fade(c, to, s) { const g = c.g.gain, t = ctx().currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + s); }
  function halt(s) { if (!cur) return; const c = cur; cur = null; try { fade(c, 0, s); c.s.stop(ctx().currentTime + s + .05); } catch (e) {} }
  async function sync() {
    if (!ok()) { halt(.3); return; } const n = want; if (cur && cur.n === n) return; const b = await load(n); if (!b || !ok() || want !== n || (cur && cur.n === n)) return;
    halt(n === 'war' ? .5 : 1.2); const c = ctx(), s = c.createBufferSource(), g = c.createGain(), at = .25; s.buffer = b; s.loop = true; s.loopStart = at; s.loopEnd = at + T[n].len; g.gain.value = 0; s.connect(g); g.connect(out()); s.start(0, at); cur = { n, s, g }; fade(cur, T[n].vol * duck, n === 'war' ? .5 : 2);
    if (n === 'map') setTimeout(() => load('war'), 6000);      // 先把戰鬥曲也抓好
  }
  let dk = null; const out = () => { const c = ctx(); if (!dk || dk.context !== c) { dk = c.createGain(); dk.connect(c.destination); } return dk; };
  /** 重擊的那一刻音樂瞬間退後，過一下再回來，打擊聲才會跳出來 */
  function hit(ms, k) { if (!cur) return; const g = out().gain, t = ctx().currentTime, e = t + .05 + ms / 1000; if (g.value < k - .05) return; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(k, t + .05); g.setValueAtTime(k, e); g.linearRampToValueAtTime(1, e + .6); }
  /** 重要演出的時候小聲一點 */
  function dim(k) { duck = k; if (cur) fade(cur, T[cur.n].vol * duck, .35); }
  const poke = () => { if (SFX.unlock) SFX.unlock(); setTimeout(sync, 60); }; addEventListener('pointerdown', poke, true); addEventListener('touchend', poke, true); document.addEventListener('visibilitychange', () => setTimeout(sync, document.hidden ? 0 : 250));
  ZL.Music = { set(n) { if (want === n) return; want = n; sync(); }, sync, dim, hit, get now() { return cur && cur.n; } };
})();
