/* 六星武將的動態立繪：背景會流動（光束、霧、火光、水波、星盤），人物的衣擺和頭髮輕輕飄，前後都有花瓣、雪、餘燼。
 * ZL.Live6.on(框, 武將, { box: () => [x, y, w, h] 人物放哪裡（框裡的 px）, px: 解析度倍率 })；ZL.Live6.off(框)。
 * 全遊戲共用一張畫布，同時只有一個地方在動；沒有 WebGL 就直接放兩張圖。 */
(function () {
  const ZL = window.ZL, SET = ZL.SET;
  /* 每位的背景動什麼：fog 霧、ray 光束、fl 火光閃、bo 遠方閃電、ring 星盤、wt 水波（從圖的哪裡往下是水面）、p 飄什麼、c 主色、lx/ly 光從哪裡來 */
  const D = {
    guanyu: { fog: .9, ray: .5, p: 'leaf', c: [.62, .86, .45], lx: .75, ly: .1 }, zhugeliang: { fog: .55, ring: .75, p: 'star', c: [.45, .95, .86], lx: .15, ly: .05 }, liubei: { fog: .25, ray: .8, p: 'petal', c: [1, .74, .52], lx: .85, ly: .2 },
    caocao: { fog: .7, bo: 1, p: 'ember', c: [.5, .64, 1], lx: .3, ly: 0 }, simayi: { fog: .85, ray: .55, p: 'mote', c: [.72, .48, 1], lx: .9, ly: .25 }, sunquan: { fog: .35, fl: .7, ray: .35, p: 'ember', c: [1, .56, .3], lx: .8, ly: .25 },
    zhouyu: { fog: .6, fl: 1, p: 'ember', c: [1, .5, .2], lx: .9, ly: .45 }, lubu: { fog: .9, bo: .8, p: 'ash', c: [1, .25, .2], lx: .6, ly: .15 }, sunce: { fog: .6, ray: .9, p: 'ember', c: [1, .72, .32], lx: .7, ly: .3 },
    machao: { fog: .75, ray: .35, p: 'snow', c: [.8, .92, 1], lx: .75, ly: .08 }, guojia: { fog: .3, ring: .35, p: 'star', c: [.5, .62, 1], lx: .7, ly: 0 }, sunshangxiang: { fog: .3, ray: .75, p: 'maple', c: [1, .5, .34], lx: .2, ly: .2 },
    zhenji: { fog: .7, wt: .66, p: 'mote', c: [.72, .86, 1], lx: .5, ly: .1 }, pangtong: { fog: .7, fl: .6, p: 'ember', c: [1, .56, .22], lx: .5, ly: .35 }, xiaoqiao: { fog: .25, ray: .6, wt: .72, p: 'maple', c: [1, .56, .42], lx: .2, ly: .2 }
  };
  const P = { ember: [90, 0, 1.9, 1, .25], ash: [110, 2, 1.5, -.7, .5], petal: [70, 1, 4.4, -.8, .8], maple: [54, 1, 5, -.9, .9], leaf: [40, 1, 3.6, -.6, 1], snow: [220, 2, 1.9, -1, 1.6], star: [120, 3, 1.6, .06, .03], mote: [90, 0, 1.4, .35, .12] }, TINT = { petal: [1, .72, .8], maple: [.96, .3, .16], leaf: [.55, .72, .28], snow: [1, 1, 1], ash: [.5, .42, .42] };
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;uniform sampler2D B,H,N;uniform vec2 R,O,S,F,W,Q;uniform vec4 K;uniform vec4 J;uniform vec3 C;uniform float T;
    float nz(vec2 p){return texture2D(N,p).r;}
    float ring(vec2 d,float r,float w){return smoothstep(w,0.,abs(length(d)-r));}
    void main(){vec2 x=v*R,b=(x-Q)/W;float n=nz(b*.8+vec2(T*.012,T*.004)),m=texture2D(N,b*1.7-vec2(T*.02,-T*.006)).g;
      b+=(vec2(n,m)-.5)*.010;float wt=J.y>0.?smoothstep(J.y,J.y+.06,b.y):0.;b.x+=wt*sin(b.y*120.-T*2.1+n*6.)*.0045;b.y+=wt*sin(b.x*40.+T*1.3)*.0022;
      vec3 c=texture2D(B,b,-.4).rgb;c*=.88+.05*sin(T*.7);c+=c*wt*pow(texture2D(N,vec2(b.x*3.,b.y*9.-T*.09)).b,3.)*2.4;
      float fk=nz(vec2(T*.21,.3))*.7+nz(vec2(T*.53,.7))*.5;vec2 L=vec2(J.z,J.w)*R;c+=c*C*K.z*(fk-.35)*1.5*exp(-length((x-L)/R)*1.6);
      vec2 l=x-L+vec2(0.,R.y*.35);float a=atan(l.x,max(l.y,1.)),r=nz(vec2(a*1.6+T*.008,T*.013))*.7+nz(vec2(a*4.1-T*.011,.4))*.5;c+=C*K.y*pow(smoothstep(.42,.95,r),1.6)*.42*smoothstep(1.5,.1,length(l)/R.y/1.4);
      float t=floor(T*9.),q=fract(sin(floor(T*.28)*91.7)*4375.5),fz=step(.45,q)*exp(-fract(T*.28)*13.)*(.6+.4*fract(sin(t*12.9)*4375.));c+=(c*1.8+C*.16)*K.w*fz;
      if(J.x>0.){vec2 d=(x-O-F*S)/S.x;float g=0.;for(int i=0;i<3;i++){float k=float(i),s=(k<.5?.42:k<1.5?.60:.80),w=T*(k<.5?.16:k<1.5?-.09:.05),z=atan(d.y,d.x)+w;g+=ring(d,s,.0035)+ring(d,s+.035,.002)*.7;float e=smoothstep(.40,.5,abs(fract(z*(k<.5?3.8197:k<1.5?7.6394:11.459))-.5));g+=e*step(s,length(d))*step(length(d),s+.035)*.55;}g+=ring(d,.5+.02*sin(T*.5),.25)*.05;c+=C*g*J.x*(.55+.45*nz(d*.4+T*.03))*.85;}
      float f=nz(vec2(x.x/R.y*.34-T*.017,x.y/R.y*.5))*.62+texture2D(N,vec2(x.x/R.y*.8+T*.025,x.y/R.y*1.1-T*.01)).g*.5,fg=smoothstep(.45,.95,f);c=mix(c,C*.32+vec3(.12),fg*K.x*(.10+.34*smoothstep(.35,1.,v.y)));
      vec2 h=(x-O)/S;float ds=length((h-F)*vec2(1.,1.5)),k=smoothstep(.13,.5,ds);h.x+=(sin(T*1.15+h.y*7.+h.x*4.)*.0040+sin(T*2.3+h.y*15.)*.0012)*k;h.y+=cos(T*.95+h.x*6.)*.0024*k+sin(T*.8)*.0012;
      if(h.x>0.&&h.x<1.&&h.y>0.&&h.y<1.){vec4 u=texture2D(H,h);float e=clamp(u.a-texture2D(H,h+vec2(.007,-.003)).a,0.,1.),y=dot(u.rgb,vec3(.3,.59,.11));vec3 z=u.rgb;z+=C*e*(.45+.35*sin(T*.9))+C*u.a*K.w*fz*.28+C*u.a*K.z*(fk-.35)*.20;z+=(y+.05)*u.a*.42*exp(-pow((h.x+h.y*.42-fract(T*.085)*3.4+.8)*8.,2.));float o=smoothstep(1.,.955,h.y);z*=o;c=c*(1.-u.a*o)+z;}
      float f2=smoothstep(.48,1.02,nz(vec2(x.x/R.y*.5+T*.03,x.y/R.y*.8+.4))*.6+texture2D(N,vec2(x.x/R.y*1.2-T*.04,x.y/R.y*1.4)).b*.52);c=mix(c,C*.30+vec3(.13),f2*K.x*.62*smoothstep(.62,1.08,v.y));
      vec2 g=v-.5;c*=1.-dot(g,g)*.75;gl_FragColor=vec4(c,1.);}`;
  const VP = 'attribute vec4 a;uniform vec2 R;uniform float T,D,U,Z,G;varying float A,B,E;varying vec2 M;void main(){float l=fract(a.y+T*(.035+.06*a.w)*abs(U)),z=.35+a.z*a.z*1.5;vec2 p=vec2(fract(a.x+D*T*.02*(.5+a.w)+sin(T*(.3+a.w*.6)+a.z*40.)*.02),U<0.?l*1.15-.08:1.08-l*1.15);if(abs(U)<.1)p=vec2(a.x+sin(T*.1+a.z*9.)*.004,a.y*.62);gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);gl_PointSize=Z*z*G;A=smoothstep(0.,.1,l)*smoothstep(1.,.78,l)*(.45+.55*a.z);if(abs(U)<.1)A=.25+.75*pow(.5+.5*sin(T*(.8+2.5*a.w)+a.z*60.),3.);B=a.x*6.28+T*(.5+1.7*a.w);E=.3+.7*abs(cos(T*(.6+a.z)+a.x*9.));M=a.zw;}';
  const FP = `precision mediump float;varying float A,B,E;varying vec2 M;uniform float X;uniform vec3 C;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(X<.5){float v=max(0.,1.-r);gl_FragColor=vec4((C*v*v+vec3(1.,.92,.78)*smoothstep(.34,0.,r))*A,0.);}
    else if(X<1.5){float c=cos(B),s=sin(B);p=mat2(c,s,-s,c)*p;p.y/=E;float w=.6*sqrt(max(0.,1.-p.x*p.x))*(1.-.4*p.x),e=smoothstep(w,w-.16,abs(p.y));vec3 k=mix(C,vec3(1.,.95,.95),.12+.22*M.x)*(.5+.5*E);gl_FragColor=vec4(k*e,e)*A;}
    else if(X<2.5){float v=smoothstep(1.,.15,r);gl_FragColor=vec4(C*v,v)*A*.72;}
    else{float v=max(0.,1.-r),x=exp(-abs(p.x)*14.)*exp(-abs(p.y)*3.)+exp(-abs(p.y)*14.)*exp(-abs(p.x)*3.);gl_FragColor=vec4((mix(C,vec3(1.),.6)*(pow(v,4.)+x*.8))*A,0.);}}`;
  let cv = null, gl = null, dead = false, pr = null, pp = null, qb = null, db = null, nt = null, T = {}, cur = null, raf = 0, last = 0, t0 = 0, sx = 0, sy = 0, gx = 0, gy = 0;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const link = (a, b) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, a)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, b)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  function noise() {      // 可以無縫接起來的雲霧，三種大小各一個顏色
    const N = 128, d = new Uint8Array(N * N * 4), h = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
    for (let c = 0; c < 3; c++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, a = .55, s = 0; for (let o = 0; o < 4; o++) { const k = 4 << (o + (c & 1)), u = x / N * k, w = y / N * k, i = Math.floor(u), j = Math.floor(w); let fx = u - i, fy = w - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const g = (p, q) => h(p % k, q % k, c * 9 + o); v += a * ((g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy); s += a; a *= .5; } d[(y * N + x) * 4 + c] = Math.min(255, Math.max(0, ((v / s - .5) * 1.7 + .5) * 255)); d[(y * N + x) * 4 + 3] = 255; }
    return d;
  }
  function init() {
    if (gl || dead) return !!gl; cv = document.createElement('canvas'); cv.className = 'lv6c'; const o = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }; try { gl = cv.getContext('webgl', o); if (!gl) { dead = true; return false; }
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; T = {}; const c = cur; cancelAnimationFrame(raf); raf = 0; if (c) { cur = null; dead = true; on(c.el, c.id, c.o); } });
      pr = link(VS, FS); pp = link(VP, FP); qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); db = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, db); const r = window.ZLR.rng(66); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: 240 * 4 }, r), gl.STATIC_DRAW);
      nt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, nt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    } catch (e) { console.warn('live6', e.message); gl = null; dead = true; } return !!gl;
  }
  /** 載一張圖；最多留六張，舊的丟掉 */
  function tex(src, pm) {
    if (T[src]) { T[src].at = Date.now(); return T[src].p; } const o = T[src] = { at: Date.now(), t: null };
    return o.p = new Promise((ok, no) => { const i = new Image(); i.onload = () => { if (!gl) { no(new Error('gl')); return; } o.t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!pm); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const l = Object.keys(T).filter(k => T[k].t).sort((a, b) => T[a].at - T[b].at); while (l.length > 6) { const k = l.shift(); gl.deleteTexture(T[k].t); delete T[k]; } ok(o.t); }; i.onerror = () => { delete T[src]; no(new Error(src)); }; i.src = src; });
  }
  const url = id => [`assets/bg6/${id}.webp`, `assets/splash/${id}-6.webp`];
  function frame(now) {
    if (!cur) { raf = 0; return; } raf = requestAnimationFrame(frame); const low = SET.fx === 'low'; if (document.hidden || now - last < (low ? 48 : 30)) return; const c = cur; if (!c.el.isConnected) { off(c.el); return; } last = now; if (!c.B || !c.H) return;
    const w = c.el.clientWidth, h = c.el.clientHeight; if (!w || !h) return; const k = Math.min(low ? 1 : 1.6, (devicePixelRatio || 1) * (ZL.V ? ZL.V.s || 1 : 1)) * (c.o.px || 1), cw = Math.round(w * k), ch = Math.round(h * k); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const d = c.d, t = (now - t0) / 1000 + 20, f = ZL.SIX[c.id] || [.5, .15], [x, y, bw, bh] = c.o.box ? c.o.box(w, h) : [(w - h * 2 / 3) / 2, 0, h * 2 / 3, h]; if (now - c.tp > 1600) { gx = Math.sin(now / 1900) * .7; gy = Math.cos(now / 2600) * .5; } sx += (gx - sx) * .06; sy += (gy - sy) * .06;
    const z = Math.max(w * 1.08 / 2, h * 1.08 / 3), W = z * 2, H = z * 3, by = Math.max(h - H, Math.min(0, y * .55 - H * .04)), u = (P, o) => { for (const n in o) { const l = P.u[n], v = o[n]; if (!l) continue; typeof v === 'number' ? gl.uniform1f(l, v) : gl['uniform' + v.length + 'fv'](l, v); } };
    gl.viewport(0, 0, cw, ch); gl.disable(gl.BLEND); gl.useProgram(pr.p); [[c.B, 'B'], [c.H, 'H'], [nt, 'N']].forEach(([tx, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); gl.uniform1i(pr.u[n], i); });
    u(pr, { R: [w, h], O: [x + sx * 5, y + sy * 3], S: [bw, bh], F: [f[0], f[1]], W: [W, H], Q: [(w - W) / 2 - sx * w * .018, by - sy * 6], K: [d.fog || 0, d.ray || 0, d.fl || 0, d.bo || 0], J: [d.ring || 0, d.wt || 0, d.lx, d.ly], C: d.c, T: t });
    gl.bindBuffer(gl.ARRAY_BUFFER, qb); const a = gl.getAttribLocation(pr.p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const p = P[d.p]; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pp.p); u(pp, { R: [w, h], T: t, D: p[4], U: p[3], Z: p[2] * h / 90 * k, G: 1, X: p[1], C: TINT[d.p] || d.c }); gl.bindBuffer(gl.ARRAY_BUFFER, db); const b = gl.getAttribLocation(pp.p, 'a'); gl.enableVertexAttribArray(b); gl.vertexAttribPointer(b, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.POINTS, 0, low ? p[0] >> 1 : p[0]);
    if (!c.ok) { c.ok = 1; cv.classList.add('on'); }
  }
  const mv = e => { if (!cur) return; const r = cur.el.getBoundingClientRect(); if (!r.width) return; gx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - .5) * 2)); gy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - .5) * 2)); cur.tp = performance.now(); };
  addEventListener('pointermove', mv, { passive: true });
  function on(el, id, o) {
    if (!D[id] || !el) return false; o = o || {}; if (cur && cur.el === el && cur.id === id) { cur.o = o; if (!raf) raf = requestAnimationFrame(frame); return true; } const [b, h] = url(id);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !init()) { still(el, id, o); return true; }
    if (cur && cur.el !== el) cur.el.querySelectorAll('.lv6c').forEach(x => x.remove()); el.querySelectorAll('.lv6s').forEach(x => x.remove()); const same = cur && cur.id === id && cur.H, old = cur && cur.el !== el && !el.closest('#gdetail') ? cur : null, c = { el, id, o, d: D[id], tp: 0, back: old }; if (same) { c.B = cur.B; c.H = cur.H; c.ok = 1; } else cv.classList.remove('on'); cur = c; el.prepend(cv); if (!t0) t0 = performance.now();
    Promise.all([tex(b), tex(h, 1)]).then(([x, y]) => { if (cur !== c) return; c.B = x; c.H = y; }).catch(() => { if (cur === c && !dead) { cur = null; still(el, id, o); } }); if (!raf) raf = requestAnimationFrame(frame); return true;
  }
  /** 不能動的時候：背景一張、人物一張 */
  function still(el, id, o) { const [b, h] = url(id), w = el.clientWidth, z = el.clientHeight, [x, y, bw, bh] = o.box ? o.box(w, z) : [(w - z * 2 / 3) / 2, 0, z * 2 / 3, z]; el.querySelectorAll('.lv6s,.lv6c').forEach(q => q.remove()); const d = document.createElement('div'); d.className = 'lv6s'; d.style.backgroundImage = `url(${b})`; d.innerHTML = `<img src="${h}" alt="" style="left:${x}px;top:${y}px;width:${bw}px;height:${bh}px">`; el.prepend(d); }
  function off(el) { if (cur && (!el || cur.el === el)) { const b = cur.back; if (el && b && b.el.isConnected && b.el !== el) { cur = null; on(b.el, b.id, b.o); return; } cur = null; cancelAnimationFrame(raf); raf = 0; if (cv && cv.parentNode) cv.remove(); } if (el) el.querySelectorAll('.lv6s').forEach(x => x.remove()); }
  ZL.Live6 = { on, off, has: id => !!D[id], url, kind: id => (D[id] || D.guanyu).p, color: id => (D[id] || D.guanyu).c.map(x => Math.round(x * 255)).join(), get at() { return cur && cur.id; } };
})();
