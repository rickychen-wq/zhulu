/* 戰鬥的大招特寫：畫面中間斜斜劈開一條，主題色的能量往後衝，武將從旁邊殺進來，毛筆招式名砸下來。跟抽卡登場用同一套引擎（gl.js、burst.js 的著色器）。
 * await ZL.Cut.play(root, { key, src, face, pic, c1, side, name, by, br, sp, gold })；沒有 WebGL、低特效回傳 false，就用原本的樣式 */
(function () {
  const { SET, SFX, FX, GL } = ZL, SH = ZL.Burst.SH, HUE = ZL.Summon.HUE, cl = (v, a, b) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => cl((t - a) / (b - a), 0, 1), outC = t => 1 - Math.pow(1 - t, 3), outE = t => t >= 1 ? 1 : 1 - Math.pow(2, -9 * t), mix = (a, b, t) => a + (b - a) * t;
  const cv = {}, order = []; let dead = false;
  /** 圖先縮成 640 寬放著，要演的時候直接上傳，不會頓 */
  async function prep(key, src) {
    if (cv[key]) return cv[key]; const im = await GL.load(src); if (!im) return null; const w = Math.min(im.naturalWidth, im.naturalWidth > im.naturalHeight ? 1200 : 640), h = Math.round(w * im.naturalHeight / im.naturalWidth);
    cv[key] = GL.paint(w, h, g => { g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h); }); order.push(key); if (order.length > 8) { const k = order.shift(); delete cv[k]; GL.free('c_' + k); } return cv[key];
  }
  /** 斜邊的亮線、往後飛的光絲 */
  const FEDGE = `varying vec2 uv;uniform vec4 uL;uniform float uH,uA,uTime,uDir;uniform sampler2D uN;${HUE}void main(){float a=mix(uL.x,uL.y,uv.x),b=mix(uL.z,uL.w,uv.x),d=min(abs(uv.y-a),abs(uv.y-b))*uH;float n=texture2D(uN,vec2(uv.x*1.3-uTime*1.9*uDir,.3)).r;float v=exp(-d*.42)*(1.1+.9*n)+exp(-d*.055)*.34*(.4+n);gl_FragColor=vec4(hue(v*uA),0.);}`;
  const VSTR = 'attribute vec4 a0;uniform float uTime,uDir,uPx,uA;uniform vec4 uL;varying float vA;void main(){vec4 r=a0;float x=fract(r.x+uTime*(.55+1.9*r.y*r.y))*1.3-.15;x=uDir>0.?x:1.-x;float y=mix(mix(uL.z,uL.w,x),mix(uL.x,uL.y,x),r.z);gl_Position=vec4(x*2.-1.,y*2.-1.,0.,1.);vA=uA*(.25+.75*r.w);gl_PointSize=min(190.,(14.+90.*r.w*r.w*r.w)*uPx);}';
  const FSTR = `varying float vA;${HUE}void main(){vec2 p=gl_PointCoord*2.-1.;float v=exp(-p.y*p.y*900.)*pow(max(0.,1.-abs(p.x)),1.6)+exp(-p.y*p.y*90.)*.10*max(0.,1.-abs(p.x));gl_FragColor=vec4(hue(v*vA*1.7),0.);}`;
  /** 橫的場景圖（頭目）：直接鋪滿，靠字的那一邊壓暗 */
  const FPIC = `varying vec2 uv;uniform sampler2D uT;uniform float uA;uniform vec3 uTint;uniform vec2 uC;uniform float uDir;void main(){vec3 c=texture2D(uT,uv).rgb;float k=uDir>0.?uv.x:1.-uv.x;c=mix(c,c*uTint*.5,smoothstep(.5,.9,k));float e=smoothstep(0.,.26,uv.x)*smoothstep(1.,.74,uv.x)*uA;gl_FragColor=vec4(c*e,e);}`;

  function scene(o) {
    const { im, side, sp } = o, ar = im.width / im.height, dir = side ? -1 : 1, c1 = SH.rgb(o.c1), dp = SH.deep(c1), P = {}, pg = (n, v, f) => P[n] || (P[n] = GL.prog(n, v, f)), VQ = GL.VQ, F = o.face, seed = Math.random() * 20, V = ZL.V, N = GL.noise(), hero = GL.tex('c_' + o.key, im);
    const yL = (o.y0 + o.sl) / V.VH, yR = (o.y0 - o.sl) / V.VH, h = o.hh / V.VH, L = [1 - (yL - h), 1 - (yR - h), 1 - (yL + h), 1 - (yR + h)], N2 = (x, y) => { const [a, b] = ZL.sc(x, y); return [a / V.VW * 2 - 1, 1 - b / V.VH * 2]; };
    return { res: .8, draw(g, t0) {      // 跟戰鬥特效（vx.js）同一個解析度，切換的時候不用重配畫布
      const gl = g.gl, Q = g.quad(), t = t0 * sp, T = { uTint: c1, uDeep: dp, uAsp: g.asp, uTime: t + seed, uN: N }, hit = Math.exp(-t * 7), X = side ? 1280 - 372 : 372, slide = outE(seg(t, 0, .42)), x = X - dir * (560 * (1 - slide)) + dir * 34 * t, y = 318, H = o.pic ? 900 : o.half ? 860 : 1240, C = N2(X, 340), px = g.H / 393;
      const box = (x, y, h) => { const n = N2(x + (.5 - F[0]) * h * ar, y + (.5 - F[1]) * h), k = V.sk; return [n[0], n[1], h * ar * k / V.VW, h * k / V.VH]; };
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); g.blend(0); g.use(pg('e_neb', VQ, SH.FNEB), Object.assign({}, T, { uN: GL.texs.noise0, uC: [C[0] * .5 + .5, C[1] * .5 + .5], uE: 1.05 + 1.5 * hit, uDark: 0, uRun: -.62 * dir, uIn: 0 })); g.draw(Q);
      if (o.pic) { g.blend('over'); g.use(pg('c_pic', SH.VBOX, FPIC), Object.assign({}, T, { uT: hero, uBox: box(x, y, H), uA: seg(t, 0, .1), uC: C, uDir: dir })); g.draw(Q); }
      g.blend('add'); g.use(pg('c_str', VSTR, FSTR), Object.assign({}, T, { uDir: -dir, uPx: px, uA: .55 + hit, uL: L })); g.draw(g.dots(90));
      if (!o.pic) {
        for (let i = 2; i > 0; i--) { const k = seg(t, 0, .5); if (k < 1) { g.use(pg('e_echo', SH.VBOX, SH.FECHO), Object.assign({}, T, { uT: hero, uBox: box(x - dir * 110 * i * (1 - outC(k)) - dir * 26 * i * (1 - k), y, H * (1 + .03 * i)), uA: .5 * (1 - k) / i })); g.draw(Q); } }
        g.blend('over'); g.use(pg('e_hero', SH.VBOX, SH.FHERO), Object.assign({}, T, { uT: hero, uBox: box(x, y, H), uPx: [2.6 / 640, 2.6 / 640 * ar], uSil: 0, uBurn: 1, uRim: .75 + 1.8 * hit, uA: seg(t, 0, .06), uSheen: -.3 + 2.4 * seg(t, .28, .8), uBand: -9, uK: 0, uFade: 0 })); g.draw(Q);
      }
      g.blend('add'); g.use(P.c_str, Object.assign({}, T, { uTime: t * 1.6 + 7, uDir: -dir, uPx: px * 1.6, uA: .42 + hit, uL: L })); g.draw(g.dots(26)); g.use(pg('c_edge', VQ, FEDGE), Object.assign({}, T, { uL: L, uH: g.H / px, uA: 1.15 + hit, uDir: -dir })); g.draw(Q); gl.depthMask(true);
      return { c: [C[0] * .5 + .5, C[1] * .5 + .5], bloom: .5 + .4 * hit, th: .55, zoom: .20 * Math.exp(-t * 9), flash: .8 * Math.exp(-t * 11), white: .75 * Math.exp(-t * 26), fc: c1, vig: .25, sat: 1.06, dim: 1 };
    } };
  }

  async function play(root, o) {
    if (SET.fx === 'low' || !GL.ok()) return false; const im = cv[o.key] || await Promise.race([prep(o.key, o.src), new Promise(r => setTimeout(() => r(null), 500))]); if (!im || !root.classList.contains('on')) return false;
    const V = ZL.V, sp = o.sp || 1, k = V.sk, dir = o.side ? -1 : 1, y0 = V.sy + 352 * k, hh = 186 * k, sl = 30 * k * dir, el = document.createElement('div'); let s;
    el.className = 'cutx ' + (o.side ? 'r' : 'l') + (o.gold ? ' unx' : ''); el.style.setProperty('--rc', o.c1); el.innerHTML = `<div class="cw"></div><div class="scene"><div class="sk"><small></small><b class="${o.br ? 'br' : ''}"></b></div></div>`; el.querySelector('small').textContent = o.by; const b = el.querySelector('b'); b.textContent = o.name; b.style.fontSize = [156, 156, 156, 150, 128, 106, 92, 80][Math.min(7, o.name.length)] * (o.br ? 1 : .84) + 'px';
    try { s = scene(Object.assign({}, o, { im, sp, y0, hh, sl })); } catch (e) { console.warn('cut', e.message); return false; }
    root.appendChild(el); const w = el.querySelector('.cw'); if (!GL.mount(w, s)) { el.remove(); return false; }
    const poly = q => `polygon(0px ${(y0 - hh * q + sl).toFixed(1)}px,${V.VW}px ${(y0 - hh * q - sl).toFixed(1)}px,${V.VW}px ${(y0 + hh * q - sl).toFixed(1)}px,0px ${(y0 + hh * q + sl).toFixed(1)}px)`, An = (e, kf, d) => e.animate(kf, Object.assign({ fill: 'both', easing: 'cubic-bezier(.2,.8,.2,1)' }, d, { duration: d.duration / sp, delay: (d.delay || 0) / sp })), wait = ms => new Promise(r => setTimeout(r, ms / sp));
    An(w, [{ clipPath: poly(0) }, { clipPath: poly(1.1), offset: .62 }, { clipPath: poly(1) }], { duration: 260 }); SFX.whoosh(.5); SFX.slash();
    An(el.querySelector('.sk'), [{ opacity: 0, transform: `translateX(${dir * 90}px) rotate(${-2.7 * dir}deg) scale(1.9)` }, { opacity: 1, transform: `translateX(0) rotate(${-2.7 * dir}deg) scale(1)` }], { duration: 250, delay: 150, easing: 'cubic-bezier(.5,0,.75,.5)' });
    await wait(390); SFX.drum(); SFX.boom(); FX.shake = Math.max(FX.shake, 12); FX.spark(...ZL.sc(o.side ? 420 : 860, 355), 46, o.c1, [5, 17]); An(el.querySelector('.sk'), [{ transform: `rotate(${-2.7 * dir}deg) scale(1.05)` }, { transform: `rotate(${-2.7 * dir}deg) scale(1)` }], { duration: 180 });
    await wait(700); An(el.querySelector('.sk'), [{ opacity: 1 }, { opacity: 0, transform: `translateX(${dir * 160}px) rotate(${-2.7 * dir}deg)` }], { duration: 170, easing: 'ease-in' }); An(w, [{ clipPath: poly(1) }, { clipPath: poly(0) }], { duration: 170, easing: 'cubic-bezier(.6,0,.9,.4)' }); await wait(175); GL.stop(s); el.remove(); return true;
  }
  /** 開打前先把圖和著色器準備好 */
  let warmed = false;
  async function warm(list) {
    if (SET.fx === 'low' || !GL.ok()) return; for (const [k, src] of list.slice(0, 8)) { const im = await prep(k, src); if (im && GL.idle && !GL.texs['c_' + k]) { await new Promise(r => setTimeout(r, 16)); if (GL.idle) GL.tex('c_' + k, im); } await new Promise(r => setTimeout(r, 24)); }
    if (warmed || !list.length || !cv[list[0][0]]) return; warmed = true; if (!await GL.warm(scene({ im: cv[list[0][0]], key: list[0][0], face: [.5, .2], c1: '120,180,255', side: 0, sp: 1, y0: 200, hh: 90, sl: 10 }), [.1, .5])) warmed = false;
  }
  ZL.Cut = { play, warm, scene, prep, clear() { while (order.length) { const k = order.shift(); delete cv[k]; GL.free('c_' + k); } } };
})();
