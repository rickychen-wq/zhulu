/* 天氣圖層：大地圖和主城會真的下雨、下雪、起霧、颳東風，晴天有雲影，晚上有螢火蟲。
 * 自己一張小畫布、自己的 WebGL，跟抽卡和戰鬥特效互不影響；最多每秒 30 格，開視窗、切頁、省電模式就停。
 * 雲、霧、積雪跟著地圖走（uC 是鏡頭位置、uZ 是縮放），雨和雪固定在螢幕上 */
(function () {
  const { SET, V } = ZL, R = window.ZLR, cv = document.createElement('canvas'), calm = !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; cv.id = 'air';
  const HEAD = `precision highp float;uniform vec2 uR,uC;uniform float uT,uZ,uN,uK,uS,uF,uB,uW;uniform sampler2D uX,uM;uniform vec2 uG;vec4 o=vec4(0.);float kk=1.;
float h2(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float nz(vec2 p){return texture2D(uX,p).r;}float fb(vec2 p){return nz(p)*.56+nz(p*2.17+.37)*.29+nz(p*4.9+.71)*.15;}
void ov(vec3 c,float a){a=clamp(a,0.,1.)*kk;o=vec4(o.rgb*(1.-a)+c*a,o.a*(1.-a)+a);}void ad(vec3 c){o.rgb+=c*kk;}
void fly(vec2 q){for(int i=0;i<2;i++){float k=float(i),s=118.-k*38.;vec2 g=q/s+k*3.7,id=floor(g),f=fract(g)-.5;float r=h2(id+k*17.);if(r>.36){vec2 e=.32*vec2(sin(uT*(.3+r*.5)+r*40.),cos(uT*(.25+r*.4)+r*70.));float d=length(f-e)*s,b=pow(.5+.5*sin(uT*(.7+r*1.3)+r*50.),3.);ad(vec3(.78,1.,.38)*b*uN*(exp(-d*d*.30)*1.2+exp(-d*.17)*.30));}}}`;
  /* 雲海（戰爭迷霧）：uM 是每一格看不看得到；雲的邊緣用雜訊咬出來，往右下落影子，雲頂受光 */
  const WAR = `const mat2 RA=mat2(.80,.60,-.60,.80),RB=mat2(.28,.96,-.96,.28);float mk(vec2 w){w+=64.*(vec2(nz(RA*w*.0043+.13),nz(RB*w*.0043+.57))-.5)+26.*(vec2(nz(RB*w*.013+.31),nz(RA*w*.013+.83))-.5);return texture2D(uM,vec2(w.x*uG.x,(w.y-13.)*uG.y)).r;}
vec2 sm(vec2 p){p=p*128.+.5;vec2 i=floor(p),f=p-i;return (i+f*f*(3.-2.*f)-.5)/128.;}
float hb(vec2 p){return texture2D(uX,sm(p)).a*.58+texture2D(uX,RA*p*2.3+.31).a*.28+texture2D(uX,RB*p*5.3+.67).a*.14;}
float cl(vec2 w,float v){float n=hb(RB*w*.0017+vec2(uT*.0042,uT*.0013)),m=nz(RA*w*.0011+vec2(-uT*.002,uT*.003));return smoothstep(.0,.46,(1.-v)*1.26+(n-.52)*1.25+(m-.5)*.35-.24)*smoothstep(.99,.62,v);}
void war(vec2 w){float v=mk(w),c=cl(w,v);vec2 s=w-vec2(18.,30.);ov(vec3(.01,.02,.06),.52*cl(s,mk(s))*(1.-c));
if(c>.003){vec2 q=RA*w*.0021+vec2(uT*.0034,uT*.0012);float a=hb(q),b=hb(q+RA*vec2(-.012,-.022)),g=fb(RB*w*.0009+vec2(uT*.0016,0.)),l=clamp(.46+(a-b)*3.6,0.,1.),h=smoothstep(.28,.80,a);vec3 lo=mix(vec3(.20,.25,.34),vec3(.035,.05,.11),uN),hi=mix(vec3(.74,.78,.83),vec3(.20,.25,.39),uN),C=mix(lo,hi,clamp(l*.58+h*.34+(g-.5)*.42,0.,1.));C+=mix(vec3(.20,.17,.11),vec3(.05,.07,.13),uN)*smoothstep(0.,.4,c)*smoothstep(1.,.5,c);ov(C,c*.985);}}`;
  const MAIN = (b, w) => `${HEAD}${w ? WAR : ''}void main(){vec2 p=vec2(gl_FragCoord.x,uR.y*uS-gl_FragCoord.y)/uS,w=(p-.5*uR)/uZ+uC,q=p+uC*uZ;vec2 e=abs(p/uR-.5)*2.;float ed=clamp(max(e.x*e.x,e.y*e.y),0.,1.);${w ? 'if(uW>.5)war(w);' : ''}kk=uK;${b}gl_FragColor=o;}`;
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
  /* 戰場是橫著看的：雨打在地面（越近水花越大）、霧貼著地、花瓣和火星往西捲。uB＝地平線高度 */
  const BT = {
    bt_rain: [30, 1.25, `float Y=p.y/uR.y,yy=Y-uB,n=fb(vec2(p.x*.0011-uT*.05,p.y*.0007));ov(vec3(.13,.18,.27)*(1.-.4*uN),.05+.13*smoothstep(.45,.8,n)*(1.-smoothstep(uB,1.,Y)*.6));
if(yy>.03){float v=.17/yy;for(int i=0;i<2;i++){float k=float(i),q=v*9.5+k*2.7,row=floor(q),vr=max(.1,(row+.5-k*2.7)/9.5);vec2 c=vec2((p.x-.5*uR.x)*vr*.034+row*.37+k*4.3,q),id=vec2(floor(c.x),row);float r=h2(id+k*9.),ph=uT*(1.7+r*.8)+r*9.,z=floor(ph);ph=fract(ph);vec2 f=vec2(fract(c.x),fract(q))-.5-(vec2(h2(id+z*1.7+k),h2(id+z*2.3+4.+k))-.5)*vec2(.4,.3);float L=length(f),w=.045+.016*v,fd=smoothstep(3.4,1.1,v);ad(vec3(.66,.77,.92)*smoothstep(w,0.,abs(L-ph*.34))*(1.-ph)*(1.-ph)*.80*step(.26,r)*fd);float hh=length(vec2(f.x*5.,f.y*.62-ph*.55));ad(vec3(.85,.93,1.)*smoothstep(.16,.02,hh)*step(ph,.24)*.55*step(.26,r)*fd);}}
for(int i=0;i<4;i++){float k=float(i),z=1.+k*.85;float x=(p.x+p.y*(.20+.025*k))/(8.5*z),c=floor(x),r=h2(vec2(c,k*31.+3.));float y=p.y/(150.*z)-uT*(3.3+1.1*r)*(1.+.10*k)+r*37.,m=floor(y),r2=h2(vec2(c,m+k*7.)),f=fract(y),X=abs(fract(x)-.5-(r2-.5)*.6)*8.5*z;ad(vec3(.72,.82,.96)*smoothstep(1.+.42*k,.15,X)*smoothstep(0.,.36,f)*smoothstep(.42,.38,f)*step(.62+.085*k,r2)*(.30+.10*k));}
ad(vec3(.55,.66,1.)*uF*(.35+.65*n)*(1.-.6*Y));`],
    bt_snow: [30, 1.25, `float Y=p.y/uR.y,g=smoothstep(uB-.02,1.,Y),n=nz(vec2(p.x*.0040,p.y*.013))*.55+nz(vec2(p.x*.021,p.y*.06))*.45;ov(vec3(.90,.95,1.)*(1.-.42*uN),g*smoothstep(.42,.66,n)*.30+.05);
for(int i=0;i<6;i++){float k=float(i),s=34.+k*24.;vec2 a=p*(.8+.04*k)/s*1.2;a.y-=uT*(.70+.11*k);a.x+=uT*(.34+.05*k)+k*7.7;vec2 id=floor(a);a.x+=sin(uT*.9+id.y*1.7+k)*.22;id=floor(a);vec2 f=fract(a)-.5;float r=h2(id+k*13.);vec2 c=(vec2(h2(id+3.1),h2(id+7.7))-.5)*.62;float d=length(f-c)*s*.83,z=(1.0+k*.78)*(.55+.75*r);ov(vec3(1.),smoothstep(z,z*(.30-.02*k),d)*step(.34,r)*(.92-.10*k)*(1.-.22*uN));}`],
    bt_fog: [15, .5, `float Y=p.y/uR.y,a=fb(vec2(p.x*.00085+uT*.011,p.y*.0026+uT*.002)),b=fb(vec2(p.x*.0016-uT*.018,p.y*.0046)+.4),pr=smoothstep(uB-.34,uB+.06,Y)*(1.-.45*smoothstep(uB+.16,1.02,Y));float d=smoothstep(.36,.74,a*.62+b*.44);vec3 c=mix(vec3(.80,.84,.88),vec3(.30,.36,.50),uN);ov(c,pr*(.12+.50*d));ov(mix(vec3(.95,.97,.98),vec3(.45,.52,.66),uN),pr*smoothstep(.52,.80,b*.75+a*.32)*.30);`],
    bt_east: [30, 1.4, `float Y=p.y/uR.y;for(int i=0;i<5;i++){float k=float(i),sp=.21+.03*k,r=h2(vec2(k,floor(uT*sp+k*.37))),ph=fract(uT*sp+k*.37);float y=uR.y*(.14+.78*r)+sin(p.x*.009+k*2.+uT)*16.+sin(p.x*.023+k)*5.,l=abs(p.y-y),h=uR.x*(1.3-2.0*ph);float b=smoothstep(h,h+40.,p.x)*smoothstep(h+uR.x*.60,h+60.,p.x);ad(vec3(1.,.93,.80)*b*(exp(-l*l*.9)*.30+exp(-l*.24)*.05));}
for(int i=0;i<3;i++){float k=float(i),s=46.+k*30.;vec2 a=p/s;a.x+=uT*(3.2+.6*k);a.y+=uT*(.30+.1*k)+k*5.1;vec2 id=floor(a);a.y+=sin(uT*2.2+id.x*2.+k)*.16;id=floor(a);vec2 f=(fract(a)-.5)*s;float r=h2(id+k*19.);if(r>.62){f-=(vec2(h2(id+2.),h2(id+6.))-.5)*s*.6;float d=length(f*vec2(.42,1.)),b=.55+.45*sin(uT*(9.+r*8.)+r*60.);ad(mix(vec3(1.,.36,.08),vec3(1.,.78,.34),b)*(exp(-d*d*(.9-.2*k))*1.2+exp(-d*.42)*.16)*b);}}
for(int i=0;i<4;i++){float k=float(i),s=96.+k*42.;vec2 a=p/s;a.x+=uT*(1.9+.4*k);a.y-=uT*(.20+.06*k)+k*3.3;vec2 id=floor(a);a.y+=sin(uT*1.8+id.x*2.1+k)*.13;id=floor(a);vec2 f=fract(a)-.5;float r=h2(id+k*11.);if(r>.46){vec2 c=(vec2(h2(id+5.1),h2(id+8.3))-.5)*.5;f=(f-c)*s;float t=uT*(2.+3.4*r)+r*40.,cs=cos(t),sn=sin(t);f=vec2(f.x*cs-f.y*sn,f.x*sn+f.y*cs);float z=(3.+k*1.25)*(.75+.5*r),fl=.30+.70*abs(sin(t*.8+r*9.));f.y/=fl;float d=length(vec2(f.x*.62,f.y))+.28*max(0.,f.x);vec3 cl=r>.80?vec3(.98,.74,.32):r>.70?vec3(.80,.38,.18):mix(vec3(1.,.72,.79),vec3(1.,.90,.93),fl);ov(cl*(.72+.28*fl)*(1.-.35*uN),smoothstep(z,z*(.74-.10*k),d)*(.95-.08*k));}}`]
  };
  Object.assign(SH, BT); let bt = null, mtex = null, M = null;
  let gl = null, bad = calm, PR = {}, buf = null, tex = null, W = 0, H = 0, S = 0, host = null, raf = 0, tmr = 0, id = '', K = 0, last = 0, at = 0, cam = [0, 0, 1], fl = 0, nf = 0, cover = false; const t0 = performance.now() - 40e3;
  /** 無縫雜訊：從 c0 格開始，每一層細一倍；拉滿到 0～1 */
  function field(N, seed, c0, oct, dec) {
    const A = new Float32Array(N * N), rnd = R.rng(seed); let amp = 1; for (let o = 0; o < oct; o++) { const c = c0 << o, G = Float32Array.from({ length: c * c }, rnd), s = N / c; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / s, v = y / s, a = u | 0, b = v | 0; let fx = u - a, fy = v - b; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a1 = (a + 1) % c, b1 = (b + 1) % c; A[y * N + x] += amp * ((G[b * c + a] * (1 - fx) + G[b * c + a1] * fx) * (1 - fy) + (G[b1 * c + a] * (1 - fx) + G[b1 * c + a1] * fx) * fy); } amp *= dec; }
    let lo = 9, hi = -9; for (const v of A) { if (v < lo) lo = v; if (v > hi) hi = v; } return A.map(v => (v - lo) / (hi - lo));
  }
  /** 一團一團的雲朵：離最近的中心點越近越高（反過來的細胞雜訊），三種大小疊起來 */
  function puffs(N, seed, c0, oct) {
    const A = new Float32Array(N * N), rnd = R.rng(seed); let amp = 1; for (let o = 0; o < oct; o++) { const c = c0 << o, s = N / c, P = Float32Array.from({ length: c * c * 2 }, rnd); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / s, v = y / s, a = u | 0, b = v | 0; let d = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (((b + j + c) % c) * c + (a + i + c) % c) * 2, p = a + i + P[k] - u, q = b + j + P[k + 1] - v, e = p * p + q * q; if (e < d) d = e; } A[y * N + x] += amp * Math.max(0, 1 - d * .95); } amp *= .5; }
    let lo = 9, hi = -9; for (const v of A) { if (v < lo) lo = v; if (v > hi) hi = v; } return A.map(v => (v - lo) / (hi - lo));
  }
  function noise() {
    const N = 128, n1 = field(N, 91, 4, 4, .5), n2 = puffs(N, 57, 4, 3), d = new Uint8Array(N * N * 2); for (let i = 0; i < N * N; i++) { d[i * 2] = n1[i] * 255; d[i * 2 + 1] = n2[i] * 255; }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, N, N, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
  }
  function init() {
    if (gl || bad) return !!gl; try { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); } catch (e) {} if (!gl) { bad = true; return false; }
    PR = {}; buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); tex = noise(); mtex = null; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); return true;
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; W = 0; }); cv.addEventListener('webglcontextrestored', () => { W = 0; kick(); });
  function prog(k) {
    if (PR[k]) return PR[k]; const mk = (ty, s) => { const h = gl.createShader(ty); gl.shaderSource(h, s); gl.compileShader(h); return h; }, p = gl.createProgram(), f = mk(gl.FRAGMENT_SHADER, MAIN(SH[k][2], !BT[k])); gl.attachShader(p, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) { console.warn('air', k, gl.getShaderInfoLog(f)); bad = true; } return null; } const u = {}; for (const n of ['uR', 'uC', 'uT', 'uZ', 'uN', 'uK', 'uS', 'uF', 'uB', 'uW', 'uG', 'uX', 'uM']) u[n] = gl.getUniformLocation(p, n); return (PR[k] = { p, u });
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
  /** 哪裡看得到：data 每格一個 0～255，w×h；換的時候雲會慢慢散開。sx、sy 把地圖座標換成貼圖座標 */
  function mask(data, w, h, sx, sy) { const first = !M || M.w !== w; M = { w, h, sx, sy, to: data, cur: first ? Float32Array.from(data) : M.cur, up: true, go: !first }; if (ZL.page === 'map' && at && !bt) draw(performance.now()); }
  function upMask(dt) {
    if (!M) return; if (M.go) { let mv = false; const k = 1 - Math.exp(-dt * 2.6); for (let i = 0; i < M.cur.length; i++) { const d = M.to[i] - M.cur[i]; if (d > .8 || d < -.8) { M.cur[i] += d * k; mv = true; } else M.cur[i] = M.to[i]; } M.up = true; if (!mv) M.go = false; } if (!M.up && mtex) return; const f = !mtex; if (f) mtex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mtex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, M.w, M.h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, Uint8Array.from(M.cur)); if (f) for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0); M.up = false;
  }
  const page = () => ZL.page === 'map' ? 'pg-map' : ZL.page === 'city' ? 'cview' : '';
  /* 省電：一陣子沒碰手機就畫慢一點、再久就停住；畫不動的手機自動降解析度（記三天） */
  let touch = performance.now(), Q = 1, sN = 0, sT = 0; try { const x = JSON.parse(localStorage.getItem('zl-airq') || 'null'); if (x && x.t > Date.now() - 3 * 864e5) Q = x.q; } catch (e) {}
  const rest = () => bt ? 0 : performance.now() - touch, REST = [25e3, 90e3]; for (const n of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(n, () => { const w = rest() > REST[0]; touch = performance.now(); if (w) kick(); }, { capture: true, passive: true });
  function pace(ms) { if (ms > 400 || rest() > REST[0]) { sN = sT = 0; return; } sN++; sT += ms; if (sN < 50) return; const a = sT / sN, want = 1000 / (SH[id] || SH.rain)[0]; sN = sT = 0; if (a > want * 1.75 && Q > .5) { Q = Math.max(.45, Q * .74); W = 0; try { localStorage.setItem('zl-airq', JSON.stringify({ q: Q, t: Date.now() })); } catch (e) {} } }
  const can = () => !bad && SET.fx !== 'low' && !!ZL.view && !/battling|pulling/.test(document.body.className);
  const live = () => !bad && SET.fx !== 'low' && !document.hidden && rest() < REST[1] && (bt ? bt.el.isConnected && !!SH['bt_' + bt.id] : !cover && !!page() && !!ZL.view && !/battling|pulling/.test(document.body.className));
  function draw(now) {
    if (!init()) return false; const wx = bt ? { id: 'bt_' + bt.id, night: bt.night } : R.wxAt(ZL.now()), dt = Math.min(.1, (now - last) / 1000), el = bt ? bt.el : document.getElementById(page()), city = !bt && ZL.page === 'city'; last = now;
    if (host !== el) { host = el; el.insertBefore(cv, bt ? null : ZL.page === 'map' ? document.getElementById('mapcv').nextSibling : el.children[1] || null); K = 0; id = ''; }
    if (id !== wx.id) { if (id && K > 0) K = Math.max(0, K - dt / .7); if (!id || K <= 0) { id = wx.id; K = 0; W = 0; } } else K = Math.min(1, K + dt / 1.1);
    const [, sc] = SH[id], q = prog(id); if (!q) return false; const s = Q * sc * (wx.night && sc < 1 && !bt ? 1.6 : 1) * (bt ? Math.max(.6, Math.min(1, (ZL.GL && ZL.GL.q || 1) * 1.15)) : 1); if (W !== V.VW || H !== V.VH || S !== s) { W = V.VW; H = V.VH; S = s; cv.width = Math.round(W * s); cv.height = Math.round(H * s); gl.viewport(0, 0, cv.width, cv.height); }
    // 雨天偶爾遠處閃一下（兩下短的）
    if (id === 'rain' || id === 'bt_rain') { if (now > nf) { nf = now + 9e3 + Math.random() * 16e3; fl = now; if (ZL.Amb) ZL.Amb.bolt(); } } const f = (now - fl) / 1000, F = f < .7 ? (Math.exp(-f * 16) + (f > .16 ? Math.exp(-(f - .16) * 9) * .8 : 0)) * .55 : 0;
    const war = !bt && !city && !!M; if (war) upMask(dt); gl.useProgram(q.p); const u = q.u; gl.uniform1i(u.uX, 0); if (u.uM) { gl.uniform1i(u.uM, 1); gl.uniform1f(u.uW, war ? 1 : 0); if (war) gl.uniform2f(u.uG, M.sx, M.sy); } gl.uniform2f(u.uR, W, H); gl.uniform2f(u.uC, city ? 300 : cam[0], city ? 200 : cam[1]); gl.uniform1f(u.uZ, city ? 1 : cam[2]); gl.uniform1f(u.uT, (now - t0) / 1000 % 3600); gl.uniform1f(u.uN, wx.night ? 1 : 0); gl.uniform1f(u.uK, K); gl.uniform1f(u.uS, s); gl.uniform1f(u.uF, F); gl.uniform1f(u.uB, bt ? .46 : id === 'snow' ? 0 : city ? .78 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  }
  function loop(now) { raf = 0; if (!live()) { at = 0; return; } if (at) pace(now - at); if (!draw(now)) return; at = now; next(); }
  const next = () => { clearTimeout(tmr); tmr = setTimeout(() => { tmr = 0; if (!raf) raf = requestAnimationFrame(loop); }, Math.max(0, 1000 / (SH[id] || SH.rain)[0] * (rest() > REST[0] ? 2 : 1) - 9)); };
  function kick() { if (!raf && !tmr && live()) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  /** 有視窗蓋在正中央就停（看不到還一直畫會耗電） */
  setInterval(() => { if (SET.fx === 'low' && cv.parentNode) { cv.remove(); host = null; } if (!page() || document.hidden || !ZL.view) return; const e = document.elementFromPoint(innerWidth * .5, innerHeight * .55), h = document.getElementById(ZL.page === 'map' ? 'pg-map' : 'pg-city'); cover = !!e && !h.contains(e); kick(); }, 400);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  ZL.Air = {
    /** 地圖每畫一次就告訴這裡鏡頭在哪；拖的時候跟著同一格重畫，雲和霧才會黏在地上 */
    cam(x, y, z) { const same = x === cam[0] && y === cam[1] && z === cam[2]; cam = [x, y, z]; if (bt || !can() || ZL.page !== 'map' || (same && host && host.id === 'pg-map' && at)) return; if (draw(performance.now()) && !at) kick(); },
    mask, get fog() { return !!M && can(); },
    /** 開打時換成戰場版的天氣；el 是蓋在武將上、血條下的那一層，null＝打完了 */
    battle(el, wx, night) { if (!el) { if (bt) { bt = null; cv.remove(); host = null; id = ''; at = 0; } return; } const o = bt; bt = { el, id: wx, night: !!night }; if (o && o.id !== wx) K = Math.min(K, 1); if (!SH['bt_' + wx]) { cv.remove(); host = null; id = ''; } kick(); },
    kick, draw, snow, SH, snowURL: () => snowU || (snowU = tile().toDataURL()), get el() { return cv; }, get on() { return !!at; }, get cover() { return cover; }, get bt() { return bt; }, get rest() { return rest(); }, get q() { return Q; }, REST, force(k) { K = 1; id = k; W = 0; }
  };
})();
