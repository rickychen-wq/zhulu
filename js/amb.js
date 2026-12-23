/* 環境聲：下雨有雨聲，東風、下雪有風聲，閃電之後遠遠一聲悶雷。音量很小，墊在音樂下面；跟著「音效」開關走 */
(function () {
  const { SET, SFX } = ZL, R = window.ZLR; let cur = null, buf = {};
  const ctx = () => SFX.ctx && SFX.ctx(), rms = d => { let s = 0; for (const v of d) s += v * v; return Math.sqrt(s / d.length) || 1; };
  /** 頭尾疊在一起，循環的時候聽不出接縫 */
  function loop(c, sec, f) { const sr = c.sampleRate, n = Math.round(sr * sec), x = Math.round(sr * .3), t = new Float32Array(n + x); f(t, sr); const b = c.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = i < x ? t[i] * Math.sin(i / x * Math.PI / 2) + t[n + i] * Math.cos(i / x * Math.PI / 2) : t[i]; const k = .1 / rms(d); for (let i = 0; i < n; i++) d[i] *= k; return b; }
  const MK = {
    // 雨：沙沙的底，加上幾百滴落在地上的小聲響
    rain: c => loop(c, 3.6, (t, sr) => { let a = 0, b = 0, h = 0; for (let i = 0; i < t.length; i++) { const w = Math.random() * 2 - 1; a += (w - a) * .52; b += (a - b) * .06; h = a - b; t[i] = h * (.9 + .1 * Math.sin(i / sr * 1.75)); } for (let k = 0; k < 520; k++) { const p = Math.random() * (t.length - 900) | 0, f = 1300 + Math.random() * 3600, v = .10 + Math.random() * Math.random() * .75, l = 90 + Math.random() * 420; for (let i = 0; i < l * 2; i++) t[p + i] += Math.sin(i / sr * f * 6.283) * v * Math.exp(-i / l * 3.2); } }),
    wind: c => loop(c, 4, t => { let a = 0; for (let i = 0; i < t.length; i++) { a += ((Math.random() * 2 - 1) - a) * .35; t[i] = a; } })
  };
  const get = (c, n) => buf[n] || (buf[n] = MK[n](c));
  function start(c, id) {
    const g = c.createGain(), n = [], T = c.currentTime; g.gain.setValueAtTime(0.0001, T); g.connect(c.destination); const src = (b, to) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(0, Math.random() * b.duration); n.push(s); }, lfo = (f, k, to) => { const o = c.createOscillator(), q = c.createGain(); o.frequency.value = f; q.gain.value = k; o.connect(q).connect(to); o.start(); n.push(o); };
    if (id === 'rain') src(get(c, 'rain'), g); else { const f = c.createBiquadFilter(), v = c.createGain(); f.type = 'bandpass'; f.Q.value = id === 'east' ? .9 : .6; f.frequency.value = id === 'east' ? 520 : 360; v.gain.value = .62; src(get(c, 'wind'), f); f.connect(v).connect(g); lfo(.13, id === 'east' ? 300 : 150, f.frequency); lfo(.083, .26, v.gain); lfo(.31, .1, v.gain); }
    return { id, g, n };
  }
  const VOL = { rain: .23, east: .62, snow: .34 }, stop = (c, x, s) => { x.g.gain.cancelScheduledValues(c.currentTime); x.g.gain.setValueAtTime(Math.max(.0001, x.g.gain.value), c.currentTime); x.g.gain.linearRampToValueAtTime(.0001, c.currentTime + s); for (const q of x.n) try { q.stop(c.currentTime + s + .1); } catch (e) {} };
  function want() { if (!SET.sound || document.hidden || !ZL.view || /pulling/.test(document.body.className)) return ''; const bt = ZL.Air && ZL.Air.bt, id = bt ? bt.id : /battling/.test(document.body.className) || (ZL.page !== 'map' && ZL.page !== 'city') ? '' : R.wxAt(ZL.now()).id; return VOL[id] ? id : ''; }
  function sync() {
    const c = ctx(); if (!c || c.state !== 'running') { if (cur && c) { stop(c, cur, .05); cur = null; } return; } const id = want(), vol = id ? VOL[id] * (ZL.Air && ZL.Air.bt ? 1.35 : ZL.Air && ZL.Air.cover ? .5 : 1) : 0;
    if (cur && cur.id !== id) { stop(c, cur, 1.2); cur = null; } if (!id) return; if (!cur) { cur = start(c, id); cur.v = 0; } if (Math.abs(cur.v - vol) > .001) { cur.v = vol; const g = cur.g.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(.0001, g.value), t); g.linearRampToValueAtTime(vol, t + 1.6); }
  }
  /** 遠處的雷：閃光之後過一下才到，悶悶的 */
  function bolt() { const c = ctx(), b = SFX.can && SFX.can.thunder; if (!cur || cur.id !== 'rain' || !b || !b.length) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + .5 + Math.random() * 1.3; s.buffer = b[Math.random() * b.length | 0]; s.playbackRate.value = .62 + Math.random() * .16; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = .34; s.connect(f).connect(g).connect(c.destination); s.start(t); }
  setInterval(sync, 700); document.addEventListener('visibilitychange', () => setTimeout(sync, document.hidden ? 0 : 300)); ZL.Amb = { sync, bolt, MK, get now() { return cur && cur.id; } };
})();
