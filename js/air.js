/* 天氣圖層：大地圖和主城會真的下雨、下雪、起霧、颳東風，晴天有雲影，晚上有螢火蟲。
 * 自己一張小畫布、自己的 WebGL，跟抽卡和戰鬥特效互不影響；最多每秒 30 格，開視窗、切頁、省電模式就停。
 * 雲、霧、積雪跟著地圖走（uC 是鏡頭位置、uZ 是縮放），雨和雪固定在螢幕上 */
(function () {
  const { SET, V } = ZL, R = window.ZLR, cv = document.createElement('canvas'), calm = !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; cv.id = 'air';
  const HEAD = `precision highp float;uniform vec2 uR,uC;uniform float uT,uZ,uN,uK,uS,uF,uB;uniform sampler2D uX;vec4 o=vec4(0.);
float h2(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float nz(vec2 p){return texture2D(uX,p).r;}float fb(vec2 p){return nz(p)*.56+nz(p*2.17+.37)*.29+nz(p*4.9+.71)*.15;}
void ov(vec3 c,float a){a=clamp(a,0.,1.);o=vec4(o.rgb*(1.-a)+c*a,o.a*(1.-a)+a);}void ad(vec3 c){o.rgb+=c;}
void fly(vec2 q){for(int i=0;i<2;i++){float k=float(i),s=118.-k*38.;vec2 g=q/s+k*3.7,id=floor(g),f=fract(g)-.5;float r=h2(id+k*17.);if(r>.36){vec2 e=.32*vec2(sin(uT*(.3+r*.5)+r*40.),cos(uT*(.25+r*.4)+r*70.));float d=length(f-e)*s,b=pow(.5+.5*sin(uT*(.7+r*1.3)+r*50.),3.);ad(vec3(.78,1.,.38)*b*uN*(exp(-d*d*.30)*1.2+exp(-d*.17)*.30));}}}`;
  const MAIN = b => `${HEAD}void main(){vec2 p=vec2(gl_FragCoord.x,uR.y*uS-gl_FragCoord.y)/uS,w=(p-.5*uR)/uZ+uC,q=p+uC*uZ;vec2 e=abs(p/uR-.5)*2.;float ed=clamp(max(e.x*e.x,e.y*e.y),0.,1.);${b}gl_FragColor=o*uK;}`;
  /* 每種天氣：[每秒幾格, 解析度, 著色器] */
  const SH = {
    // 晴：雲的影子慢慢滑過去，左上角斜斜灑下幾道光
    sun: [15, .6, `float n=fb(w*.00058+vec2(uT*.0040,uT*.0015)),s=smoothstep(.50,.70,n);ov(vec3(.01,.03,.08),s*.36*(1.-.45*uN));
float u=dot(p,vec2(.80,-.60)),v=length(p/uR.x-vec2(-.05,-.1));float b=smoothstep(.42,.86,nz(vec2(u*.0013+uT*.0035,.3)))*smoothstep(1.15,.12,v)*(1.-.8*s);ad(mix(vec3(1.,.88,.62)*.30,vec3(.45,.60,1.)*.13,uN)*b);fly(q);`],
    // 雨：三層雨絲、地上的水花、灰藍的雨幕，偶爾遠處閃電
    rain: [30, 1.3, `float n=fb(w*.0011+vec2(uT*.02,uT*.01));ov(vec3(.10,.15,.23)*(1.-.4*uN),.10+.19*smoothstep(.42,.8,n)+.12*ed);
vec2 g=q/vec2(30.,24.);for(int i=0;i<2;i++){float k=float(i);vec2 h=g+k*5.31,id=floor(h);float r=h2(id+k*9.),ph=uT*(1.5+r*.7)+r*9.;float c=floor(ph);ph=fract(ph);vec2 c2=vec2(h2(id+c*1.7+k),h2(id+c*2.3+4.+k))*.6+.2;vec2 d=(fract(h)-c2)*vec2(30.,24.);d.y*=1.9;float R0=1.+ph*7.,l=abs(length(d)-R0);ad(vec3(.60,.72,.88)*smoothstep(1.1,.1,l)*(1.-ph)*(1.-ph)*.62*step(.35,r));ad(vec3(.8,.9,1.)*exp(-dot(d,d)*.6)*step(ph,.12)*.6);}
for(int i=0;i<3;i++){float k=float(i),z=1.+k*.75;vec2 a=vec2(p.x+p.y*(.17+.03*k),p.y);float x=a.x/(8.*z),c=floor(x),r=h2(vec2(c,k*31.+3.));float y=a.y/(120.*z)-uT*(3.1+1.1*r)*(1.+.12*k)+r*37.,m=floor(y),r2=h2(vec2(c,m+k*7.));float f=fract(y),X=abs(fract(x)-.5-(r2-.5)*.6)*8.*z;float b=smoothstep(.95+.35*k,.15,X)*smoothstep(0.,.34,f)*smoothstep(.40,.36,f)*step(.60+.10*k,r2);ad(vec3(.70,.80,.95)*b*(.30+.13*k)*(.7+.3*uN));}
ad(vec3(.55,.66,1.)*uF*(.35+.65*n));`],
    // 雪：地上積一層、五層大小不同的雪花
    snow: [30, 1.3, `float n=nz(w*.0031)*.40+nz(w*.021+.3)*.32+nz(w*.077+.6)*.28;ov(vec3(.90,.95,1.)*(1.-.42*uN),smoothstep(.44,.60,n)*.62*uB+.05+.12*ed*ed);
for(int i=0;i<5;i++){float k=float(i),s=30.+k*19.;vec2 a=(q*(.55+.11*k)+uC*0.)/s*1.25;a.y-=uT*(.62+.10*k);a.x+=uT*(.10+.02*k)+k*7.7;vec2 id=floor(a);a.x+=sin(uT*.8+id.y*1.7+k)*.22;id=floor(a);vec2 f=fract(a)-.5;float r=h2(id+k*13.);vec2 c=(vec2(h2(id+3.1),h2(id+7.7))-.5)*.62;float d=length(f-c)*s*.8,z=(1.0+k*.62)*(.55+.75*r);ov(vec3(1.),smoothstep(z,z*(.25+.02*k),d)*step(.30,r)*(.92-.09*k)*(1.-.25*uN));}`],
    // 霧：三層不同速度的霧團，中間留薄一點才看得清楚
    fog: [15, .5, `float a=fb(w*.00095+vec2(uT*.0075,uT*.0018)),b=fb(w*.0017+vec2(-uT*.011,uT*.004)+.4),c=nz(w*.0052+vec2(uT*.018,0.));float d=smoothstep(.38,.72,a*.60+b*.42+c*.07);float m=mix(.52,.92,ed);ov(mix(vec3(.77,.81,.86),vec3(.27,.32,.45),uN),(.07+d*.66)*m*uB);
float d2=smoothstep(.50,.80,b*.7+a*.35);ov(mix(vec3(.93,.95,.97),vec3(.42,.48,.62),uN),d2*.34*m*uB);`],
    // 東風：花瓣和落葉往西捲、長長的風痕、雲影跑得很快
    east: [30, 1.5, `float n=fb(w*.0008+vec2(uT*.030,uT*.004)),s=smoothstep(.52,.74,n);ov(vec3(.02,.04,.08),s*.26);
for(int i=0;i<4;i++){float k=float(i),r=h2(vec2(k,floor(uT*.16+k*.37))),ph=fract(uT*.16+k*.37);float y=uR.y*(.10+.84*r)+sin(p.x*.011+k*2.+uT*.9)*13.+sin(p.x*.027+k)*4.,l=abs(p.y-y),h=uR.x*(1.25-1.9*ph);float b=smoothstep(h,h+40.,p.x)*smoothstep(h+uR.x*.55,h+60.,p.x);ad(vec3(1.,.95,.84)*b*(exp(-l*l*1.1)*.34+exp(-l*.30)*.06));}
for(int i=0;i<4;i++){float k=float(i),s=74.+k*26.;vec2 a=q/s;a.x+=uT*(1.35+.28*k);a.y-=uT*(.16+.05*k)+k*3.3;vec2 id=floor(a);a.y+=sin(uT*1.6+id.x*2.1+k)*.13;id=floor(a);vec2 f=fract(a)-.5;float r=h2(id+k*11.);if(r>.50){vec2 c=(vec2(h2(id+5.1),h2(id+8.3))-.5)*.5;f=(f-c)*s;float t=uT*(1.6+3.*r)+r*40.,cs=cos(t),sn=sin(t);f=vec2(f.x*cs-f.y*sn,f.x*sn+f.y*cs);float z=(2.5+k*.75)*(.75+.5*r),fl=.30+.70*abs(sin(t*.8+r*9.));f.y/=fl;float d=length(vec2(f.x*.62,f.y))+.28*max(0.,f.x)*step(0.,f.x);vec3 cl=r>.80?vec3(.98,.76,.34):r>.72?vec3(.82,.42,.22):mix(vec3(1.,.74,.80),vec3(1.,.90,.93),fl);ov(cl*(.72+.28*fl)*(1.-.35*uN),smoothstep(z,z*.72,d)*.95);}}fly(q);`]
  };
  let gl = null, bad = calm, PR = {}, buf = null, tex = null, W = 0, H = 0, S = 0, host = null, raf = 0, tmr = 0, id = '', K = 0, last = 0, at = 0, cam = [0, 0, 1], fl = 0, nf = 0, cover = false; const t0 = performance.now() - 40e3;
  /** 無縫雜訊：從 c0 格開始，每一層細一倍；拉滿到 0～1 */
  function field(N, seed, c0, oct, dec) {
    const A = new Float32Array(N * N), rnd = R.rng(seed); let amp = 1; for (let o = 0; o < oct; o++) { const c = c0 << o, G = Float32Array.from({ length: c * c }, rnd), s = N / c; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / s, v = y / s, a = u | 0, b = v | 0; let fx = u - a, fy = v - b; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a1 = (a + 1) % c, b1 = (b + 1) % c; A[y * N + x] += amp * ((G[b * c + a] * (1 - fx) + G[b * c + a1] * fx) * (1 - fy) + (G[b1 * c + a] * (1 - fx) + G[b1 * c + a1] * fx) * fy); } amp *= dec; }
    let lo = 9, hi = -9; for (const v of A) { if (v < lo) lo = v; if (v > hi) hi = v; } return A.map(v => (v - lo) / (hi - lo));
  }
  function noise() {
    const N = 128, d = Uint8Array.from(field(N, 91, 4, 4, .5), v => v * 255);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, N, N, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
  }
  function init() {
    if (gl || bad) return !!gl; try { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); } catch (e) {} if (!gl) { bad = true; return false; }
    PR = {}; buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); tex = noise(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); return true;
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; W = 0; }); cv.addEventListener('webglcontextrestored', () => { W = 0; kick(); });
  function prog(k) {
    if (PR[k]) return PR[k]; const mk = (ty, s) => { const h = gl.createShader(ty); gl.shaderSource(h, s); gl.compileShader(h); return h; }, p = gl.createProgram(), f = mk(gl.FRAGMENT_SHADER, MAIN(SH[k][2])); gl.attachShader(p, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) { console.warn('air', k, gl.getShaderInfoLog(f)); bad = true; } return null; } const u = {}; for (const n of ['uR', 'uC', 'uT', 'uZ', 'uN', 'uK', 'uS', 'uF', 'uB']) u[n] = gl.getUniformLocation(p, n); return (PR[k] = { p, u });
  }
  /** 積雪：畫在地圖的地形上（圖示和字在上面，不會被蓋住） */
  let snowC = null, snowU = '';
  function tile() {
    if (!snowC) { const N = 256, a = field(N, 17, 3, 2, .5), b = field(N, 29, 32, 3, .8); snowC = document.createElement('canvas'); snowC.width = snowC.height = N; const c = snowC.getContext('2d'), I = c.createImageData(N, N), D = I.data; for (let i = 0; i < N * N; i++) { let v = Math.max(0, Math.min(1, (a[i] * .5 + b[i] * .5 - .40) / .20)); v = v * v * (3 - 2 * v); D[i * 4] = 236; D[i * 4 + 1] = 243; D[i * 4 + 2] = 252; D[i * 4 + 3] = v * 205; } c.putImageData(I, 0, 0); }
    return snowC;
  }
  function snow(g, x, y, w, h) {
    tile(); g.save(); g.scale(2, 2); g.fillStyle = g.createPattern(snowC, 'repeat'); g.fillRect(x / 2, y / 2, w / 2, h / 2); g.restore();
  }
  const page = () => ZL.page === 'map' ? 'pg-map' : ZL.page === 'city' ? 'cview' : '';
  const live = () => !bad && SET.fx !== 'low' && !document.hidden && !cover && !!page() && !!ZL.view && !/battling|pulling/.test(document.body.className);
  function draw(now) {
    if (!init()) return false; const wx = R.wxAt(ZL.now()), dt = Math.min(.1, (now - last) / 1000), el = document.getElementById(page()), city = ZL.page === 'city'; last = now;
    if (host !== el) { host = el; el.insertBefore(cv, ZL.page === 'map' ? document.getElementById('mapcv').nextSibling : el.children[1] || null); K = 0; }
    if (id !== wx.id) { if (id && K > 0) K = Math.max(0, K - dt / .7); if (!id || K <= 0) { id = wx.id; K = 0; W = 0; } } else K = Math.min(1, K + dt / 1.1);
    const [, sc] = SH[id], q = prog(id); if (!q) return false; const s = sc * (wx.night && sc < 1 ? 1.6 : 1); if (W !== V.VW || H !== V.VH || S !== s) { W = V.VW; H = V.VH; S = s; cv.width = Math.round(W * s); cv.height = Math.round(H * s); gl.viewport(0, 0, cv.width, cv.height); }
    // 雨天偶爾遠處閃一下（兩下短的）
    if (id === 'rain') { if (now > nf) { nf = now + 9e3 + Math.random() * 16e3; fl = now; } } const f = (now - fl) / 1000, F = f < .7 ? (Math.exp(-f * 16) + (f > .16 ? Math.exp(-(f - .16) * 9) * .8 : 0)) * .55 : 0;
    gl.useProgram(q.p); const u = q.u; gl.uniform2f(u.uR, W, H); gl.uniform2f(u.uC, city ? 300 : cam[0], city ? 200 : cam[1]); gl.uniform1f(u.uZ, city ? 1 : cam[2]); gl.uniform1f(u.uT, (now - t0) / 1000 % 3600); gl.uniform1f(u.uN, wx.night ? 1 : 0); gl.uniform1f(u.uK, K); gl.uniform1f(u.uS, s); gl.uniform1f(u.uF, F); gl.uniform1f(u.uB, id === 'snow' ? 0 : city ? .78 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  }
  function loop(now) { raf = 0; if (!live()) { at = 0; return; } if (!draw(now)) return; at = now; next(); }
  const next = () => { clearTimeout(tmr); tmr = setTimeout(() => { tmr = 0; if (!raf) raf = requestAnimationFrame(loop); }, Math.max(0, 1000 / (SH[id] || SH.rain)[0] - 9)); };
  function kick() { if (!raf && !tmr && live()) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  /** 有視窗蓋在正中央就停（看不到還一直畫會耗電） */
  setInterval(() => { if (SET.fx === 'low' && cv.parentNode) { cv.remove(); host = null; } if (!page() || document.hidden || !ZL.view) return; const e = document.elementFromPoint(innerWidth * .5, innerHeight * .55), h = document.getElementById(ZL.page === 'map' ? 'pg-map' : 'pg-city'); cover = !!e && !h.contains(e); kick(); }, 400);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  ZL.Air = {
    /** 地圖每畫一次就告訴這裡鏡頭在哪；拖的時候跟著同一格重畫，雲和霧才會黏在地上 */
    cam(x, y, z) { if (x === cam[0] && y === cam[1] && z === cam[2]) return; cam = [x, y, z]; if (ZL.page === 'map' && at && host && host.id === 'pg-map' && live()) draw(performance.now()); },
    kick, draw, snow, SH, snowURL: () => snowU || (snowU = tile().toDataURL()), get el() { return cv; }, get on() { return !!at; }, get cover() { return cover; }, force(k) { K = 1; id = k; W = 0; }
  };
})();
