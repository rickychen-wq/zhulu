/* 戰鬥特效：透明疊在戰場上的一層光（gl.js 的畫布）。五星招牌戰法用畫好的特效圖版（assets/vx），在著色器裡讓牠游動、燃燒、碎裂；刀光、衝擊波、火星、閃電都是即時算的。
 * ZL.Vx.sig(武將, { host, side, from, to, mine, sp }) → Promise，打中的那一刻完成，餘光自己演完；不能演就回傳 null，改用舊的樣式。座標是 1280×720 的場景，時間是秒。 */
(function () {
  const { SET, SFX, FX, GL } = ZL, TAU = Math.PI * 2, cl = (v, a, b) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => cl((t - a) / (b - a), 0, 1), io = t => t * t * (3 - 2 * t), outC = t => 1 - Math.pow(1 - t, 3), mix = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a);
  const STAR = [[.499, .095], [.675, .168], [.785, .35], [.807, .586], [.702, .807], [.499, .885], [.293, .807], [.189, .586], [.208, .35], [.32, .168]];      // 郭嘉星盤上十顆星的位置
  const back = t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2), aft = (t, a, k) => t < a ? 0 : Math.exp(-(t - a) * k), rgb = s => s.split(',').map(x => x / 255), deep = ZL.Burst.SH.deep, HUE = ZL.Summon.HUE;
  /** 打中的瞬間停一下（n 秒裡只走 k 倍），再繼續 */
  const stop = (t, a, n, k) => t < a ? t : t < a + n ? a + (t - a) * k : t - n * (1 - k);
  /** 進場、停留、退場 */
  const env = (t, i, a, b) => Math.min(seg(t, 0, i), 1 - seg(t, a, b));

  /* ---------- 著色器 ---------- */
  const VQ = 'attribute vec2 a0;uniform vec4 uB;uniform float uRot,uAsp,uFx;varying vec2 uv;void main(){uv=a0*.5+.5;vec2 p=a0*uB.zw;p.x*=uFx;float c=cos(uRot),s=sin(uRot);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);gl_Position=vec4(uB.x+p.x/uAsp,uB.y+p.y,0.,1.);}';
  /** 圖版：身體波浪、火焰流動、四種揭開方式（1 橫 2 直 3 圓 4 扇形）、燒掉 */
  const FPL = `varying vec2 uv;uniform sampler2D uT,uN;uniform float uTime,uA,uGain,uHot,uBurn,uTh,uPa,uTp;uniform vec4 uWv,uFl,uRv,uMk;uniform vec3 uRc,uTint;
    void main(){vec2 s=vec2(uv.x*uPa,uv.y),p=uv;vec3 n=texture2D(uN,s*uFl.y-uTime*uFl.zw).rgb;float tp=mix(1.,1.-uv.x,uWv.w);p.y+=sin(uv.x*uWv.y+uTime*uWv.z)*uWv.x*tp*tp;p+=(n.rg-.5)*uFl.x;
      vec2 e=smoothstep(vec2(0.),vec2(.05),p)*smoothstep(vec2(1.),vec2(.95),p);vec3 c=max(texture2D(uT,p).rgb-.03,0.)*1.03;float l=max(c.r,max(c.g,c.b)),m=1.,g=0.;
      if(uRv.x>.5){vec2 q=p-uRc.xy;float r=uRv.x<1.5?p.x:uRv.x<2.5?p.y:uRv.x<3.5?length(q*vec2(uPa,1.)):fract(atan(q.y,q.x*uPa)*.159155+uRc.z),d=uRv.y-r-(n.b-.5)*uRv.w;m=smoothstep(0.,uRv.z,d);g=exp(-abs(d-uRv.z*.5)*13.);}
      if(uMk.w>.0){float b=smoothstep(uMk.x-uMk.w,uMk.x,p.x)*smoothstep(uMk.y+uMk.w,uMk.y,p.x)*smoothstep(uMk.z-uMk.w,uMk.z,p.y)*smoothstep(uTp+uMk.w,uTp,p.y);m=uRv.x>.5?max(m,b):b;g*=1.-b;}
      if(uBurn>.001){float k=texture2D(uN,s*1.5+.3).r*.6+n.b*.4,d=k-(uBurn*1.2-.12);m*=smoothstep(0.,.12,d);g+=exp(-abs(d-.06)*20.)*.9;}
      if(uTh>.001)c*=smoothstep(uTh-.10,uTh+.08,min(min(c.r,c.g)*1.6+l*.35,1.));gl_FragColor=vec4((c*uTint*(uGain+uHot*l*l)+c*g*1.7)*m*e.x*e.y*uA,0.);}`;
  /** 衝擊波：不規則的亮圈 */
  const FRING = `varying vec2 uv;uniform sampler2D uN;uniform float uTime,uA,uR,uW;${HUE}void main(){vec2 p=uv*2.-1.;float d=length(p),a=atan(p.y,p.x)*.159155,n=texture2D(uN,vec2(a*3.,uTime*.25+d*.4)).r,m=texture2D(uN,vec2(a*9.,uTime*.4-d)).g,q=d-uR-(n-.5)*.022;float v=exp(-abs(q)*uW)*(.65+.75*m)+exp(min(q,0.)*5.5)*step(q,0.)*.26*n+exp(-abs(q)*uW*.2)*.16;gl_FragColor=vec4(hue(v*uA*smoothstep(1.,.92,d)),0.);}`;
  /** 刀光：一道弧，頭亮尾淡，外緣最利 */
  const FARC = `varying vec2 uv;uniform sampler2D uN;uniform float uTime,uA,uK,uSp;${HUE}void main(){vec2 p=uv*2.-1.;p.y+=1.17;float r=length(p),s=atan(p.x,p.y)/uSp*.5+.5,h=uK*1.35,t=max(0.,uK*1.35-.62-.3*uK);if(s<0.||s>1.)discard;
      float w=pow(sin(s*3.14159),.7),on=smoothstep(t-.05,t+.30,s)*smoothstep(h+.01,h-.05,s),R=1.28,d=R-r-(texture2D(uN,vec2(s*1.3,uTime*.2)).r-.5)*.02;float n=texture2D(uN,vec2(s*.55-uTime*.5,r*4.6)).r,m=texture2D(uN,vec2(s*1.4-uTime*.9,r*11.)).g;
      float b=smoothstep(0.,.010,d),L=.42*w+.01,v=b*exp(-max(d,0.)/(L*.34))*(.25+1.25*n*n+.7*m*n)*1.25+exp(-abs(d-.004)*(130.-60.*w))*1.9+exp(-abs(d)*16.)*.22;v*=on*w*(.55+.6*smoothstep(t,h,s));gl_FragColor=vec4(hue(v*uA),0.);}`;
  /** 放射的光絲 */
  const FRAY = `varying vec2 uv;uniform sampler2D uN;uniform float uTime,uA,uR;${HUE}void main(){vec2 p=uv*2.-1.;float d=length(p),a=atan(p.y,p.x)*.159155,n=texture2D(uN,vec2(a*7.+.2,d*.18-uTime*.9)).r*texture2D(uN,vec2(a*16.,d*.3-uTime*1.7)).g*2.3;float v=pow(smoothstep(.38,1.25,n),1.3)*smoothstep(1.,.25,d)*smoothstep(uR*.35,uR,d)+exp(-d*d*11.)*.34;gl_FragColor=vec4(hue(v*uA),0.);}`;
  /** 從地面往上的光柱 */
  const FPIL = `varying vec2 uv;uniform sampler2D uN;uniform float uTime,uA;${HUE}void main(){float x=abs(uv.x*2.-1.),n=texture2D(uN,vec2(uv.x*.9,uv.y*.35-uTime*.8)).r,m=texture2D(uN,vec2(uv.x*2.6,uv.y*.6-uTime*1.7)).g;float v=(exp(-x*x*7.)*(.3+.9*n)+pow(smoothstep(.5,.95,m),2.)*(1.-x)*1.1)*smoothstep(1.,.15,uv.y)*smoothstep(0.,.05,uv.y)*smoothstep(1.,.7,x);gl_FragColor=vec4(hue(v*uA),0.);}`;
  /** 兩點之間的閃電 */
  const FBLT = `varying vec2 uv;uniform sampler2D uN;uniform float uTime,uA,uS,uPa;${HUE}void main(){float e=smoothstep(0.,.14,uv.x)*smoothstep(1.,.86,uv.x),q=floor(uTime*22.)*.37+uS;float o=(texture2D(uN,vec2(uv.x*.6+q,q)).r-.5)*.85+(texture2D(uN,vec2(uv.x*2.7+q,q*2.)).g-.5)*.30;float d=abs(uv.y-.5-o*e*.62),o2=(texture2D(uN,vec2(uv.x*.9+q*1.7,q*.3)).b-.5)*1.05,d2=abs(uv.y-.5-o2*e*.62);float v=.007/(d+.003)+.0022/(d2+.003)*.9;gl_FragColor=vec4(hue(min(v,3.)*uA*smoothstep(0.,.03,uv.x)*smoothstep(.5,.40,abs(uv.y-.5))),0.);}`;
  /** 圓形的暗影，讓後面的光更亮 */
  const FSHD = 'varying vec2 uv;uniform float uA;void main(){float d=length(uv*2.-1.);gl_FragColor=vec4(0.,0.,0.,uA*smoothstep(1.,.1,d));}';
  /** 爆開的火星：每顆朝自己飛的方向拉長 */
  const VSPK = 'attribute vec4 a0;uniform vec2 uC;uniform float uAsp,uS,uPx,uA,uDir,uCone,uSpd,uGrav,uSz,uLife;varying float vA,vR,vL;void main(){vec4 r=a0;float k=clamp(uS/(uLife*(.4+.6*r.w)),0.,1.),a=uDir+(r.x-.5)*uCone,v=uSpd*(.18+.82*r.y*r.y),d=v*(1.-exp(-3.4*k))/3.4;vec2 q=vec2(cos(a),sin(a))*d;q.y-=uGrav*k*k*.5;vec2 V=vec2(cos(a),sin(a))*v*exp(-3.4*k)-vec2(0.,uGrav*k);gl_Position=vec4(uC+vec2(q.x/uAsp,q.y),0.,1.);vR=atan(V.y,V.x);vL=clamp(length(V)*1.1,.12,1.);vA=uA*step(0.,uS)*(1.-k)*(1.-k*k)*(.4+.9*r.z);gl_PointSize=min(150.,(5.+22.*r.z*r.z)*uSz*uPx*(.5+vL));}';
  const FSPK = `varying float vA,vR,vL;${HUE}void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;float c=cos(vR),s=sin(vR);p=vec2(p.x*c+p.y*s,-p.x*s+p.y*c);float w=mix(3.5,26.,vL),v=exp(-p.y*p.y*w*w*.5)*pow(max(0.,1.-abs(p.x)),1.4)*1.5+exp(-dot(p,p)*9.)*.16;gl_FragColor=vec4(hue(v*vA),0.);}`;
  /** 往上飄的火星、花瓣、雪 */
  const VRIS = 'attribute vec4 a0;uniform vec4 uB;uniform float uAsp,uTime,uPx,uA,uSz,uSpd,uDx;varying float vA,vR,vF,vH;void main(){vec4 r=a0;float l=fract(r.y+uTime*uSpd*(.5+r.w));vec2 p=vec2((r.x-.5)*2.+sin(uTime*(1.+r.w*2.)+r.z*40.)*.06+uDx*(l-.5),l*2.-1.);gl_Position=vec4(uB.x+p.x*uB.z/uAsp,uB.y+p.y*uB.w,0.,1.);gl_PointSize=min(130.,(3.+20.*r.z*r.z)*uSz*uPx);vA=uA*smoothstep(0.,.12,l)*smoothstep(1.,.55,l)*(.6+.4*sin(uTime*(5.+9.*r.x)+r.w*50.));vR=r.x*6.28+uTime*(1.+3.*r.w);vF=.3+.7*abs(cos(uTime*(1.+r.z)+r.x*9.));vH=r.z;}';
  const FRIS = `varying float vA,vR,vF,vH;uniform float uShape;${HUE}void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(uShape<.5){float v=max(0.,1.-r);v=v*v*v*1.1+smoothstep(.26,.0,r)*1.4;gl_FragColor=vec4(hue(v*vA),0.);}else{float c=cos(vR),s=sin(vR);p=mat2(c,s,-s,c)*p;p.y/=vF;float w=.62*sqrt(max(0.,1.-p.x*p.x))*(1.-.38*p.x),e=smoothstep(w,w-.16,abs(p.y))*step(abs(p.x),1.);vec3 k=mix(uTint,vec3(1.,.96,.9),.35+.4*p.x)*(.55+.45*(1.-abs(p.y)))*(.6+.5*vF);gl_FragColor=vec4(k*e*vA,0.);}}`;
  /** 橫著飛的光絲 */
  const VSTK = 'attribute vec4 a0;uniform vec4 uB;uniform float uAsp,uTime,uPx,uA,uSpd,uDir,uSz;varying float vA;void main(){vec4 r=a0;float l=fract(r.x+uTime*uSpd*(.5+r.y));float x=(l*2.4-1.2)*uDir;gl_Position=vec4(uB.x+x*uB.z/uAsp,uB.y+(r.z*2.-1.)*uB.w,0.,1.);vA=uA*(.2+.8*r.w)*smoothstep(1.,.55,abs(r.z*2.-1.));gl_PointSize=min(240.,(40.+150.*r.w*r.w)*uSz*uPx);}';
  const FSTK = `varying float vA;${HUE}void main(){vec2 p=gl_PointCoord*2.-1.;float v=exp(-p.y*p.y*2200.)*pow(max(0.,1.-abs(p.x)),1.5)*1.3+exp(-p.y*p.y*160.)*.10*max(0.,1.-abs(p.x));gl_FragColor=vec4(hue(v*vA),0.);}`;

  /** 動畫圖集：一格一格播，前後兩格疊著過渡。uMono＝1 時只取明暗、換成自己的顏色 */
  const FFLP = `varying vec2 uv;uniform sampler2D uT,uN;uniform vec2 uG;uniform float uF,uA,uGain,uMono,uBurn,uTime,uSm;${HUE}
    vec3 fr(float i,vec2 p){float r=floor((i+.5)/uG.x),c=i-r*uG.x;return texture2D(uT,vec2((c+p.x)/uG.x,1.-(r+1.-p.y)/uG.y)).rgb;}
    void main(){vec2 p=clamp(uv,.004,.996);float L=uG.x*uG.y-1.,i=min(floor(uF),L),f=clamp((fract(uF)-uSm)/(1.-uSm),0.,1.)*step(uF,L);vec3 c=mix(fr(i,p),fr(min(i+1.,L),p),f);float l=max(c.r,max(c.g,c.b)),m=1.,g=0.;
      if(uBurn>.001){float k=texture2D(uN,uv*1.7+.2).r*.7+texture2D(uN,uv*5.-uTime*.1).g*.3,d=k-(uBurn*1.2-.12);m=smoothstep(0.,.14,d);g=exp(-abs(d-.06)*18.)*.8;}
      c=uMono>.01?hue((l*1.35+l*l*.5)*uMono)*1.1:c+c*l*l*.35;gl_FragColor=vec4(c*(uGain+g*1.5)*m*uA,0.);}`;
  /** 火苗 */
  const FFLM = `varying vec2 uv;uniform sampler2D uN;uniform float uTime,uA,uS;${HUE}void main(){float x0=uv.x*2.-1.,x=x0,y=uv.y,n=texture2D(uN,vec2(uv.x*.42+uS,y*.40-uTime*.72)).r*.62+texture2D(uN,vec2(uv.x*1.05-uS,y*.92-uTime*1.4)).g*.38,k=texture2D(uN,vec2(uv.x*2.3+uS*2.,y*1.7-uTime*2.1)).b;x+=(n-.5)*.95*y;float w=mix(.70,.07,pow(y,.7))*(.42+1.15*n),d=1.-abs(x)/max(w,.001),v=smoothstep(0.,1.05,d)*smoothstep(1.02,.22,y+(.62-n)*1.1)*smoothstep(-.02,.20,y-.20*x0*x0)*(.62+.6*k)*uA;v=min(v,1.15);vec3 c=uTint*(v*.85+v*v*.35)+vec3(1.,.62,.16)*pow(v,2.6)*.62+vec3(1.,.93,.74)*pow(v,6.5)*.34;gl_FragColor=vec4(c*smoothstep(1.,.93,abs(x0)),0.);}`;
  /** 龜甲護罩：六角格球面，光從被打的方向盪開 */
  const FSHL = `varying vec2 uv;uniform float uA,uK,uSd;${HUE}void main(){vec2 p=uv*2.-1.;float r=length(p);if(r>1.){gl_FragColor=vec4(0.);return;}float z=sqrt(1.-r*r);vec2 q=vec2(atan(p.x,z),asin(clamp(p.y,-1.,1.)))*3.4,s=vec2(1.,1.7320508);vec4 hc=floor(vec4(q,q-vec2(.5,1.))/s.xyxy)+.5,h=vec4(q-hc.xy*s,q-(hc.zw+.5)*s);vec2 g=dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw;g=abs(g);float e=max(dot(g,s*.5),g.x),L=smoothstep(.40,.49,e),d=length(vec3(p,z)-vec3(uSd*.78,.2,.6)),w=exp(-abs(d-uK*2.3)*5.5),f=pow(1.-z,2.1);float v=f*1.15+L*(.16+1.25*w)+w*.16+smoothstep(.90,.985,r)*.5;gl_FragColor=vec4(hue(v*uA*smoothstep(1.,.975,r)),0.);}`;
  /** 地上的法陣（雕花圓環圖，自己轉） */
  const FCIR = `varying vec2 uv;uniform sampler2D uT;uniform float uA,uSpin;${HUE}void main(){vec2 p=uv-.5;float c=cos(uSpin),s=sin(uSpin);p=mat2(c,s,-s,c)*p;float r=length(p)*2.,v=texture2D(uT,p+.5).r;gl_FragColor=vec4(hue(v*uA*1.3*smoothstep(1.,.95,r)),0.);}`;
  /** 單挑中間那道縫：兩邊的氣往中間撞，邊緣一直翻騰 */
  const FSEAM = `varying vec2 uv;uniform sampler2D uN;uniform vec2 uL;uniform float uTime,uA,uHit,uAsp;uniform vec3 uC1,uC2;void main(){float d=(uv.x-mix(uL.y,uL.x,uv.y))*uAsp,n=texture2D(uN,vec2(uv.y*1.1-uTime*.55,d*.5+uTime*.12)).r,m=texture2D(uN,vec2(uv.y*3.3+uTime*1.1,.3+d)).g,w=d+(n-.5)*(.085+.10*uHit)+(m-.5)*.032;float s=texture2D(uN,vec2(abs(d)*.42-uTime*1.5,uv.y*5.5)).b*texture2D(uN,vec2(abs(d)*.9-uTime*2.4,uv.y*13.)).r;float st=pow(smoothstep(.20,.62,s),1.5)*exp(-abs(d)*(4.2-1.8*uHit)),core=min(.0042/(abs(w)+.0014),1.9),g=exp(-abs(w)*15.);vec3 c=mix(uC1,uC2,smoothstep(-.03,.03,w));gl_FragColor=vec4((vec3(1.,.97,.9)*core+c*(g*(.8+uHit)+st*(1.+1.4*uHit)))*uA,0.);}`;
  /** 飛過去的箭光：頭利尾長 */
  const FSHT = `varying vec2 uv;uniform float uK,uA;${HUE}void main(){float y=abs(uv.y-.5)*2.,t=clamp((uK-uv.x)/.42,0.,1.),on=step(uv.x,uK)*(1.-t),w=mix(.10,.45,smoothstep(0.,.10,uK-uv.x))*(1.-t*.7);float v=on*(exp(-y*y/(w*w*.12+.0008))*1.6+exp(-y*y/(w*w+.002))*.45)+exp(-pow((uv.x-uK)*26.,2.)-y*y*18.)*1.3;gl_FragColor=vec4(hue(v*uA),0.);}`;

  /** 留在空中的刀線：兩頭尖、中間厚，從頭畫到尾 */
  const FLIN = `varying vec2 uv;uniform sampler2D uN;uniform float uK,uA,uTime;${HUE}void main(){float x=uv.x,y=abs(uv.y-.5)*2.,e=pow(sin(clamp(x,0.,1.)*3.14159),.8),on=smoothstep(uK,uK-.10,x),n=texture2D(uN,vec2(x*2.-uTime*.6,uv.y*.6)).r;float w=e*(.8+.4*n);float v=on*(exp(-y*y/(w*w*.012+.0002))*1.7+exp(-y*y/(w*w*.16+.001))*.55)*e+exp(-pow((x-uK)*22.,2.)-y*y*22.)*.9*step(x,1.)*step(uK,1.05);gl_FragColor=vec4(hue(v*uA),0.);}`;

  /* ---------- 場景 ---------- */
  const N2 = (x, y) => { const [a, b] = ZL.sc(x, y); return [a / ZL.V.VW * 2 - 1, 1 - b / ZL.V.VH * 2]; }, U = p => p * ZL.V.sk / ZL.V.VH, IM = {}, OK = {}; let host = null, box = null, full = false, L = [], tms = new Set(), now = 0, seed = 0;
  const S = { res: .8, over: 1, draw(g, t) {
    const o = { over: 1, vig: 0, bloom: .5, th: .62, cov: .9, sat: 1.05, flash: 0, white: 0, zoom: 0, dark: 0, dim: 1, c: [.5, .5], fc: [1, 1, 1] }, gl = g.gl; now = t + seed; gl.disable(gl.DEPTH_TEST); gl.depthMask(false); g.blend('add');
    for (let i = L.length - 1; i >= 0; i--) { const e = L[i], k = (t - e.t0) * e.sp; if (k > e.dur) { L.splice(i, 1); continue; } e.draw(g, Math.max(0, k), o); }
    gl.depthMask(true); if (!L.length) requestAnimationFrame(shut); return o;
  } };
  const shut = () => { if (L.length) return; GL.stop(S); full = false; if (box) { box.remove(); box.style.zIndex = ''; } };
  /** 蓋在場景上，跟螢幕一樣大（螢幕比 16:9 寬或高的部分也要畫到） */
  function open() {
    if (GL.on(S)) return true; if (!host || !host.isConnected || !GL.idle) return false; const V = ZL.V; if (!box) { box = document.createElement('div'); box.className = 'vxl'; } box.style.zIndex = ''; Object.assign(box.style, full && full === host ? { left: 0, top: 0, width: '100%', height: '100%' } : { left: -V.sx / V.sk + 'px', top: -V.sy / V.sk + 'px', width: V.VW / V.sk + 'px', height: V.VH / V.sk + 'px' }); host.appendChild(box); return GL.mount(box, S);
  }
  function add(e) { if (!GL.on(S)) { L = []; seed = Math.random() * 30; } e.t0 = GL.on(S) ? GL.t : 0; L.push(e); if (open()) return true; L = []; return false; }

  /* ---------- 畫法 ---------- */
  const pg = (n, v, f) => GL.prog('v_' + n, v, f), hu = c => { const a = typeof c === 'string' ? rgb(c) : c; return { uTint: a, uDeep: deep(a) }; };
  const quad = (g, n, f, x, y, w, h, u) => { const [a, b] = N2(x, y); g.use(pg(n, VQ, f), Object.assign({ uN: GL.noise(), uB: [a, b, U(w), U(h)], uRot: 0, uAsp: g.asp, uFx: 1, uTime: now }, u)); g.draw(g.quad()); };
  const Z4 = [0, 0, 0, 0];
  /** 圖版：中心 (x, y)、高 h */
  function plate(g, id, x, y, h, o) { const T = GL.tex('v_' + id, IM[id]), ar = T.w / T.h; quad(g, 'pl', FPL, x, y, h * ar, h, Object.assign({ uT: T, uPa: ar, uFx: o.fx || 1, uRot: o.rot || 0, uA: o.a == null ? 1 : o.a, uGain: o.gain || .86, uHot: o.hot == null ? .16 : o.hot, uBurn: o.burn || 0, uTh: o.th || 0, uWv: o.wave || Z4, uFl: o.flow || [.012, 1.4, .3, 0], uRv: o.rev || Z4, uMk: o.mk || Z4, uTp: o.tp || 9, uRc: o.rc || [.5, .5, 0], uTint: o.tint || [1, 1, 1] })); }
  const ring = (g, c, x, y, w, h, R, a, W) => { if (a > .004) quad(g, 'ring', FRING, x, y, w, h, Object.assign(hu(c), { uR: R, uA: a, uW: W || 34 })); };
  /** 刀光：k 0～1 揮過去 */
  const arc = (g, c, x, y, s, rot, k, a, fx, sw) => { if (k > 0 && a > .004) quad(g, 'arc', FARC, x, y, s, s, Object.assign(hu(c), { uRot: rot, uK: k, uA: a, uFx: fx || 1, uSp: sw || .72 })); };
  const rays = (g, c, x, y, s, a, R) => { if (a > .004) quad(g, 'ray', FRAY, x, y, s, s, Object.assign(hu(c), { uA: a, uR: R || .1 })); };
  const pillar = (g, c, x, y, w, h, a) => { if (a > .004) quad(g, 'pil', FPIL, x, y - h / 2, w, h, Object.assign(hu(c), { uA: a })); };
  const shade = (g, x, y, w, h, a) => { if (a > .004) quad(g, 'shd', FSHD, x, y, w, h, { uA: a }); };
  const bolt = (g, c, x0, y0, x1, y1, w, a, s) => { const l = Math.hypot(x1 - x0, y1 - y0); if (a > .004) quad(g, 'blt', FBLT, (x0 + x1) / 2, (y0 + y1) / 2, l, w, Object.assign(hu(c), { uRot: -Math.atan2(y1 - y0, x1 - x0), uA: a, uS: s || 0, uPa: l / w })); };
  const spark = (g, c, x, y, s, o) => { if (s < 0 || s > (o.life || .8)) return; g.use(pg('spk', VSPK, FSPK), Object.assign(hu(c), { uC: N2(x, y), uAsp: g.asp, uS: s, uPx: g.H / 393, uA: o.a || 1.4, uDir: o.dir == null ? 0 : o.dir, uCone: o.cone || TAU, uSpd: o.v || 2.4, uGrav: o.grav == null ? .5 : o.grav, uSz: o.sz || 1, uLife: o.life || .8 })); g.draw(g.dots(o.n || 90)); };
  const rise = (g, c, x, y, w, h, a, o) => { if (a < .004) return; o = o || {}; const [p, q] = N2(x, y); g.use(pg('ris', VRIS, FRIS), Object.assign(hu(c), { uB: [p, q, U(w), U(h)], uAsp: g.asp, uTime: now, uPx: g.H / 393, uA: a, uSz: o.sz || 1, uSpd: o.v || .5, uDx: o.dx || 0, uShape: o.k || 0 })); g.draw(g.dots(o.n || 50)); };
  const streak = (g, c, x, y, w, h, a, d, o) => { if (a < .004) return; o = o || {}; const [p, q] = N2(x, y); g.use(pg('stk', VSTK, FSTK), Object.assign(hu(c), { uB: [p, q, U(w), U(h)], uAsp: g.asp, uTime: now, uPx: g.H / 393, uA: a, uSpd: o.v || 1.4, uDir: d, uSz: o.sz || 1 })); g.draw(g.dots(o.n || 40)); };
  /** 動畫圖集：[欄, 列, 寬÷高]。k＝0～1 播到哪裡；(x, y) 是中心、h 是高 */
  const FL = { lances: [4, 6, 1.5], thunder: [5, 4, 1], arrow: [5, 4, 1.2], chain: [5, 4, 1], storm: [4, 6, 1.4], sword: [5, 5, 1.2], rend: [4, 3, 1], pillar: [5, 4, .8334] };
  function flip(g, id, x, y, h, k, o) { o = o || {}; const F = FL[id], n = F[0] * F[1]; quad(g, 'flp', FFLP, x, y, h * F[2] * (o.w || 1), h, Object.assign(hu(o.c || '255,255,255'), { uT: GL.tex('v_f_' + id, IM['f_' + id], { nomip: 1 }), uG: [F[0], F[1]], uF: cl(k, 0, 1) * (n - 1), uSm: o.sm || 0, uA: o.a == null ? 1 : o.a, uGain: o.gain || 1, uMono: o.c ? o.mono || 1 : 0, uBurn: o.burn || 0, uFx: o.fx || 1, uRot: o.rot || 0 })); }
  const flame = (g, c, x, y, w, h, a, s) => { if (a > .004) quad(g, 'flm', FFLM, x, y - h / 2, w, h, Object.assign(hu(c), { uA: a, uS: s || 0 })); };
  const dome = (g, c, x, y, s, k, a, d) => { if (a > .004) quad(g, 'shl', FSHL, x, y, s, s, Object.assign(hu(c), { uK: k, uA: a, uSd: d })); };
  const circle = (g, c, x, y, w, h, a, spin) => { if (a > .004 && IM['@ring']) quad(g, 'cir', FCIR, x, y, w, h, Object.assign(hu(c), { uT: GL.tex('v_ring', IM['@ring']), uA: a, uSpin: spin })); };
  const shoot = (g, c, x0, y0, x1, y1, w, k, a) => { const l = Math.hypot(x1 - x0, y1 - y0); if (a > .004) quad(g, 'sht', FSHT, (x0 + x1) / 2, (y0 + y1) / 2, l, w, Object.assign(hu(c), { uRot: -Math.atan2(y1 - y0, x1 - x0), uK: k, uA: a })); };
  /** 刀線：k 0～1 畫出來 */
  const line = (g, c, x0, y0, x1, y1, w, k, a) => { const l = Math.hypot(x1 - x0, y1 - y0); if (a > .004 && k > 0) quad(g, 'lin', FLIN, (x0 + x1) / 2, (y0 + y1) / 2, l, w, Object.assign(hu(c), { uRot: -Math.atan2(y1 - y0, x1 - x0), uK: k * 1.12, uA: a })); };
  /** 打中：閃光、放射拉伸、地上和正面各一圈、火星 */
  function impact(g, p, c, c2, x, y, t, at, o) {
    const s = t - at; if (s < 0) return; o = o || {}; const k = o.k || 1, q = seg(s, 0, .55), n = N2(x, y); p.c = [n[0] * .5 + .5, n[1] * .5 + .5]; p.fc = rgb(c); p.flash = Math.max(p.flash, .36 * k * Math.exp(-s * 9)); p.white = Math.max(p.white, .06 * k * Math.exp(-s * 24)); p.zoom = Math.max(p.zoom, .15 * k * Math.exp(-s * 8));
    rays(g, c, x, y, 1150 * k, 1.2 * Math.exp(-s * 6.5), .2); ring(g, c, x, y + 170, 1250 * k, 360 * k, .2 + .72 * outC(q), 1.4 * (1 - q) * (1 - q), 30); ring(g, c2, x, y, 1000 * k, 1000 * k, .24 + .7 * outC(seg(s, 0, .42)), 1.15 * seg(s, 0, .08) * Math.pow(1 - seg(s, 0, .42), 2), 40); spark(g, c2, x, y, s, { n: 110, v: 3.1 * k, a: 1.7, life: .95, sz: 1.15 });
  }

  /* ---------- 五星招牌：[全長, 打中, 準備 → 每一格] ---------- */
  const avg = l => [l.reduce((a, p) => a + p[0], 0) / l.length, l.reduce((a, p) => a + p[1], 0) / l.length];
  const hitAt = (o, s, f, k) => o.at(s, () => { f(); FX.shake = Math.max(FX.shake, k); });
  const SIG = {
    /* 青龍從背後衝出來，貫穿敵陣 */
    guanyu: [1.8, .7, (o, c, c2) => {
      const { d, tx, ty } = o, h = 900, w = h * 1.5; SFX.whoosh(.8); o.at(.08, () => SFX.swell(.55)); hitAt(o, .68, () => { SFX.slash(); SFX.burst(5); }, 24);
      return (g, t, p) => { const s = stop(t, .7, .12, .2), hx = tx + d * 1560 * (s - .7), hy = ty - 20 + 130 * (1 - s / .7), cx = hx - d * .42 * w, cy = hy + .12 * h, B = seg(t, 1.12, 1.74), W = [.032, 8, 11, .85];
        p.dark = .52 * env(t, .2, 1.15, 1.75); shade(g, cx, cy, w * 1.1, h * .9, .45 * env(t, .2, 1.1, 1.6));
        for (const i of [2, 1]) plate(g, 'guanyu', cx - d * 74 * i, cy + 10 * i, h * (1 + .02 * i), { fx: d, a: .2 / i * seg(t, 0, .2), wave: W, flow: [.05, 1.2, .9, 0], burn: B });
        plate(g, 'guanyu', cx, cy, h, { fx: d, rot: d * (.05 + .03 * Math.sin(t * 6)), a: seg(t, 0, .1), wave: W, flow: [.016, 1.6, .8, 0], gain: 0.82, hot: 0.19, burn: B }); streak(g, c, 640, cy, 1500, 460, .9 * env(t, .2, .9, 1.4), d, { n: 40, v: 1.6 });
        for (let i = 0; i < 3; i++) arc(g, c, tx - d * 10, ty - 6, 760 + i * 80, d * [-.9, .55, -.1][i], seg(t, .64 + i * .06, .86 + i * .06), 1.35 * (1 - seg(t, .92 + i * .05, 1.2 + i * .05)), d * [1, -1, 1][i]);
        impact(g, p, c, c2, tx, ty, t, .7); rise(g, c, tx, ty, 900, 640, .9 * env(t - .7, .1, .5, 1), { n: 46, v: .5 }); }; }],
    /* 雙龍繞著金蓮往上，光柱落在自己人身上 */
    liubei: [1.95, .8, (o, c, c2) => {
      const G = '255,205,105', x = o.mx, y = 330; SFX.chime(5); o.at(.3, () => SFX.heal()); hitAt(o, .74, () => SFX.gong(), 6);
      return (g, t, p) => { const k = outC(seg(t, 0, .72)), B = seg(t, 1.35, 1.9), e = env(t, .25, 1.35, 1.9); p.dark = .42 * e; shade(g, x, y, 1000, 900, .5 * e); rays(g, G, x, y, 1300, .38 * e, .3);
        plate(g, 'liubei', x, y - 18 * t, 560 + 230 * k, { rev: [3, 1.05 * k + .02, .14, .28], rc: [.5, .5, 0], tint: [1, .73, .42], flow: [.012, 1.2, .1, .3], gain: .82, hot: .36, burn: B }); ring(g, G, x, 590, 1150, 320, .1 + .8 * outC(seg(t, .1, .9)), .95 * (1 - seg(t, .5, 1.3)), 26);
        o.mine.forEach(([a, b], i) => pillar(g, G, a, b + 190, 190, 640, .5 * env(t - .28 - i * .08, .2, .95, 1.4))); rise(g, G, x, 380, 900, 720, e, { n: 54, v: .42, k: 1, sz: 1.5 }); rise(g, '150,255,190', x, 380, 900, 720, .8 * e, { n: 40, v: .6 }); if (t > .74) { p.flash = .32 * aft(t, .74, 6); p.fc = rgb(G); } }; }],
    /* 傳國玉璽從天上砸下來 */
    caocao: [1.8, .38, (o, c, c2) => {
      const { tx, ty } = o, x = mix(640, tx, .82), y = 350, G = '255,205,110', M = [.372, .632, .375, .045], A = Array.from({ length: 6 }, (_, i) => [rnd(0, TAU), rnd(360, 640), i]); SFX.whoosh(.4); hitAt(o, .34, () => { SFX.boom(); SFX.burst(5); SFX.gong(); }, 28);
      return (g, t, p) => { const f = seg(t, 0, .34), Y = y - 760 * (1 - Math.pow(f, 2.1)), B = seg(t, 1.2, 1.75), k = seg(t, .34, .62), e = env(t, .15, 1.2, 1.75); p.dark = .5 * e; shade(g, x, y, 1200, 800, .4 * e); p.sat = 1.1;
        if (t < .36) { pillar(g, G, x, Y + 40, 330, 900, 1.1 * f); for (const i of [3, 2, 1]) plate(g, 'caocao', x, Y - 74 * i, 800, { mk: M, a: .3 / i, gain: 0.69, hot: 0.07 }); plate(g, 'caocao', x, Y, 800, { mk: M, gain: 0.86, hot: 0.15 }); return; }
        const sh = 8 * aft(t, .34, 9) * Math.sin(t * 90); plate(g, 'caocao', x, y + sh, 800, { rev: [3, .05 + 1.2 * outC(k), .16, .2], rc: [.5, .3, 0], mk: M, flow: [.010, 1.6, .2, .1], gain: 0.82, hot: 0.19, burn: B }); impact(g, p, c, G, x, y + 130, t, .34, { k: 1.05 });
        if (t < .95) for (const [a, l, i] of A) if (Math.sin(t * 40 + i * 9) > -.2) bolt(g, '120,150,255', x, y + 130, x + Math.cos(a) * l, y + 130 + Math.sin(a) * l * .34, 190, 1.1 * (1 - seg(t, .6, .95)), i * 3.7);
        spark(g, G, x, y + 120, t - .34, { n: 90, dir: Math.PI / 2, cone: 2.5, v: 4.2, grav: 1.7, life: 1.15, a: 1.7, sz: 1.3 }); }; }],
    /* 黑暗裡先亮起一雙眼，狼影撲出來，三道爪痕 */
    simayi: [1.9, .84, (o, c, c2) => {
      const { d, tx, ty } = o, x = mix(640, tx, .62), y = 340; SFX.ctl(); o.at(.1, () => SFX.swell(.7)); for (let i = 0; i < 3; i++) hitAt(o, .8 + i * .06, () => SFX.slash(), 9 + i * 4); o.at(.84, () => SFX.burst(4));
      return (g, t, p) => { const e = env(t, .16, 1.35, 1.85), k = seg(t, .46, .74), ey = io(k), z = 700 + 190 * io(seg(t, .1, .85)) + 60 * seg(t, .85, 1.9), B = seg(t, 1.25, 1.85); p.dark = .74 * e; p.cov = .75;
        plate(g, 'simayi', x, y, z, { a: seg(t, .1, .26) * (t < .4 ? .75 + .25 * Math.sin(t * 60) : 1), th: mix(.55, 0, ey), mk: k < 1 ? [mix(.375, -.1, ey), mix(.645, 1.1, ey), mix(.515, -.1, ey), mix(.035, .2, ey)] : Z4, tp: mix(.635, 1.3, ey), flow: [.022, 1.3, 0, .35], gain: 0.86, hot: 0.28, burn: B }); if (k > 0) plate(g, 'simayi', x, y, z * (1 + .16 * k), { a: .18 * k * (1 - seg(t, .9, 1.3)), flow: [.06, 1, 0, .5] });
        for (let i = 0; i < 3; i++) arc(g, c, tx + (i - 1) * 96, ty + (i - 1) * 10, 820, d * 1.02, seg(t, .78 + i * .06, .98 + i * .06), 1.5 * (1 - seg(t, 1.05 + i * .05, 1.4 + i * .05)), d, .62); impact(g, p, c, c2, tx, ty, t, .84, { k: .85 }); rise(g, c, x, 380, 1100, 720, .8 * e, { n: 40, v: .35, sz: 1.3 }); }; }],
    /* 虎頭在火裡張口一吼 */
    sunquan: [1.75, .56, (o, c, c2) => {
      const x = mix(640, o.mx, .5), y = 345; SFX.whoosh(.5); hitAt(o, .5, () => { SFX.boom(); SFX.gong(); }, 18);
      return (g, t, p) => { const e = env(t, .14, 1.1, 1.7), z = 380 + 500 * back(seg(t, 0, .42)) + 120 * seg(t, .5, 1.7), B = seg(t, 1.05, 1.68); p.dark = .52 * e; shade(g, x, y, 1100, 1000, .4 * e); rays(g, c, x, y, 1500, .4 * e + .25 * aft(t, .5, 5), .4);
        plate(g, 'sunquan', x, y, z, { a: seg(t, 0, .16), flow: [.016 + .03 * aft(t, .5, 5), 1.5, 0, .5], gain: 0.86, hot: 0.19, burn: B }); if (t > .5) { p.zoom = .22 * aft(t, .5, 6); p.flash = .34 * aft(t, .5, 7); p.white = .08 * aft(t, .5, 20); p.fc = rgb(c); const n = N2(x, y + 40); p.c = [n[0] * .5 + .5, n[1] * .5 + .5]; }
        for (let i = 0; i < 3; i++) { const q = seg(t, .5 + i * .11, 1.1 + i * .11); ring(g, i % 2 ? c : c2, x, y + 40, 1700, 1700, .12 + .83 * outC(q), q > 0 ? 1.2 * (1 - q) : 0, 44); } spark(g, c2, x, y + 40, t - .5, { n: 110, v: 4, a: 1.6, life: 1 }); rise(g, c2, x, 400, 1300, 760, e, { n: 60, v: .7 }); }; }],
    /* 火海從地上捲起來，鳳凰展翅 */
    zhouyu: [1.9, .86, (o, c, c2) => {
      const V = ZL.V, h = Math.max(840, V.VW / V.sk * 1.12 / 1.5), G = '255,150,50'; SFX.fire(); o.at(.2, () => SFX.swell(.6)); hitAt(o, .82, () => { SFX.boom(); SFX.fire(); }, 24);
      return (g, t, p) => { const k = seg(t, 0, .66), B = seg(t, 1.12, 1.85), e = env(t, .2, 1.2, 1.85), z = h * (1 + .05 * t); p.dark = .5 * e; p.dim = 1 - .42 * io(seg(t, .92, 1.2));      // 打中之後火光收一點，傷害數字才看得到
       
        plate(g, 'zhouyu', 640, 372 - 26 * t, z * 1.05, { fx: o.d, a: .28, rev: [2, 1.3 * outC(k), .25, .6], flow: [.09, 1.1, 0, 1.2], burn: B, gain: 0.69, hot: 0.05 }); plate(g, 'zhouyu', 640, 360 - 16 * t, z, { fx: o.d, rev: [2, 1.3 * k, .2, .5], flow: [.026, 1.7, 0, .9], gain: 0.71, hot: 0.15, burn: B });
        rise(g, '255,190,90', 640, 380, 1600, 780, 1.3 * e, { n: 90, v: .8, sz: 1.2 }); if (t > .82) { p.flash = .36 * aft(t, .82, 6); p.white = .07 * aft(t, .82, 18); p.fc = rgb(G); p.zoom = .1 * aft(t, .82, 7); } o.to.forEach(([a, b]) => { spark(g, '255,190,90', a, b, t - .82, { n: 60, v: 2.6, dir: Math.PI / 2, cone: 3, grav: .9 }); ring(g, G, a, b + 170, 560, 170, .1 + .8 * outC(seg(t, .82, 1.3)), t > .82 ? 1.3 * (1 - seg(t, .82, 1.3)) : 0, 22); }); }; }],
    /* 方天畫戟的刀刃風暴，最後交叉斬 */
    lubu: [1.9, .92, (o, c, c2) => {
      const { d, tx, ty } = o, x = mix(640, tx, .92), C = Array.from({ length: 6 }, (_, i) => [rnd(-70, 70), rnd(-60, 60), i * 1.07 + rnd(-.3, .3), .16 + i * .11]), Z = Array.from({ length: 5 }, (_, i) => [i * TAU / 5 + rnd(-.3, .3), rnd(380, 640), i]); SFX.whoosh(.6); C.forEach(l => hitAt(o, l[3] + .04, () => SFX.slash(), 8)); hitAt(o, .88, () => { SFX.burst(5); SFX.clang(); }, 28);
      return (g, t, p) => { const e = env(t, .15, 1.2, 1.85), B = seg(t, 1.15, 1.8), k = seg(t, 0, .34), sp = t < .9 ? t * 9.5 : 8.55 + (t - .9) * 3; p.dark = .58 * e; shade(g, x, ty, 1000, 1000, .35 * e); p.sat = 1.12;
        plate(g, 'lubu', x, ty, 900 + 90 * t, { fx: d, rot: -d * sp, rev: [4, 1.15 * k, .16, .1], rc: [.5, .5, .5], flow: [.008, 1.6, .2, 0], gain: 0.86, hot: 0.23, burn: B }); plate(g, 'lubu', x, ty, 520 + 70 * t, { fx: -d, rot: d * sp * 1.35, a: .8 * seg(t, .15, .35), rev: [4, 1.15 * seg(t, .15, .5), .2, .1], flow: [.01, 1.6, .2, 0], gain: 0.69, hot: 0.17, burn: B });
        C.forEach(([a, b, r, s], i) => arc(g, c, x + a, ty + b, 700 + i * 40, r, seg(t, s, s + .17), 1.3 * (1 - seg(t, s + .15, s + .34)), i % 2 ? -1 : 1, .8)); for (const s of [-1, 1]) arc(g, c, x, ty, 1250, s * .8, seg(t, .84 + (s + 1) * .03, 1.0 + (s + 1) * .03), 1.8 * (1 - seg(t, 1.08, 1.5)), s, .6);
        impact(g, p, c, c2, x, ty, t, .9, { k: 1.15 }); if (t > .5 && t < 1.35) for (const [a, l, i] of Z) if (Math.sin(t * 47 + i * 11) > -.1) bolt(g, c, x, ty, x + Math.cos(a) * l, ty + Math.sin(a) * l * .8, 210, 1 - seg(t, 1, 1.35), i * 2.3); }; }],
    /* 火虎撲過去，爪痕三道 */
    sunce: [1.7, .6, (o, c, c2) => {
      const { d, tx, ty } = o, h = 860, w = h * 1.5; SFX.fire(); o.at(.05, () => SFX.swell(.45)); hitAt(o, .58, () => { SFX.boom(); SFX.slash(); }, 26);
      return (g, t, p) => { const s = stop(t, .6, .1, .15), u = s / .6, hx = tx + d * 1650 * (s - .6), hy = ty + 30 - 170 * Math.sin(Math.PI * cl(u * .8 + .1, 0, 1)) + 60 * cl(u, 0, 1), cx = hx - d * .36 * w, cy = hy + .08 * h, rot = d * (.2 - .32 * cl(u, 0, 1.15)), B = seg(t, .82, 1.45), F = [.018, 1.5, .8, .2]; p.dark = .5 * env(t, .16, 1, 1.6); shade(g, cx, cy, w, h * .9, .4 * env(t, .2, .9, 1.4));
        for (const i of [2, 1]) plate(g, 'sunce', cx - d * 90 * i, cy + 14 * i, h, { fx: d, rot, a: .22 / i, flow: [.07, 1.1, 1, 0], burn: B }); plate(g, 'sunce', cx, cy, h, { fx: d, rot, a: seg(t, 0, .08), wave: [.012, 7, 14, .9], flow: F, gain: 0.86, hot: 0.2, burn: B });
        for (let i = 0; i < 3; i++) arc(g, c, tx + (i - 1) * 100, ty + (i - 1) * 12, 840, d * .95, seg(t, .56 + i * .05, .74 + i * .05), 1.5 * (1 - seg(t, .82 + i * .05, 1.2 + i * .05)), d, .62); impact(g, p, c, c2, tx, ty, t, .6, { k: 1.1 }); rise(g, c2, tx, ty + 40, 1000, 700, 1.1 * env(t - .5, .1, .6, 1.1), { n: 70, v: .9 }); }; }],
    /* 八根石柱從地上升起，陣圖轉動 */
    zhugeliang: [2, .8, (o, c, c2) => {
      const x = mix(640, o.mx, .55), y = 350; SFX.chime(4); o.at(.15, () => SFX.swell(.6)); hitAt(o, .74, () => SFX.gong(), 14);
      return (g, t, p) => { const k = seg(t, .05, .7), e = env(t, .2, 1.4, 1.95), B = seg(t, 1.4, 1.95); p.dark = .52 * e; shade(g, x, y, 1300, 900, .4 * e); ring(g, c, x, 560, 1350, 400, .2 + .7 * outC(k), 1.1 * e, 20); plate(g, 'zhugeliang', x, y, 850 + 30 * t, { rev: [2, 1.25 * k, .12, .12], flow: [.006, 1.6, 0, .5], gain: 0.66, hot: 0.12, burn: B });
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t * .9; pillar(g, c, x + Math.cos(a) * 440, 560 + Math.sin(a) * 120, 90, 520, .7 * env(t - .2 - i * .03, .15, 1, 1.5)); } rise(g, c2, x, 380, 1200, 720, e, { n: 60, v: .5 }); if (t > .74) { p.flash = .45 * aft(t, .74, 7); p.fc = rgb(c); p.white = .12 * aft(t, .74, 20); } }; }],
    /* 冰騎兵衝過整個戰場 */
    machao: [1.7, .62, (o, c, c2) => {
      const { d, tx, ty } = o, h = 900, w = h * 1.5; SFX.whoosh(.7); for (let i = 0; i < 5; i++) o.at(i * .09, () => SFX.drum()); hitAt(o, .6, () => { SFX.boom(); SFX.clang(); }, 24);
      return (g, t, p) => { const s = stop(t, .62, .09, .2), hx = tx + d * 1800 * (s - .62), cx = hx - d * .38 * w, cy = ty + 10 + 9 * Math.sin(t * 34), B = seg(t, .95, 1.6), e = env(t, .15, .95, 1.6); p.dark = .46 * e; shade(g, cx, cy, w, h * .9, .4 * e); streak(g, c, 640, 360, 1700, 720, 1.2 * e, d, { n: 80, v: 2.4, sz: 1.2 });
        for (const i of [2, 1]) plate(g, 'machao', cx - d * 100 * i, cy, h, { fx: d, a: .14 / i, flow: [.06, 1.1, 1.4, 0], burn: B }); plate(g, 'machao', cx, cy, h, { fx: d, a: seg(t, 0, .08), wave: [.010, 6, 18, .8], flow: [.016, 1.6, 1.3, 0], gain: .66 - .26 * aft(t, .62, 5), hot: 0.12, burn: B }); impact(g, p, c, c2, tx, ty, t, .62, { k: .85 }); rise(g, c2, 640, 360, 1500, 760, e, { n: 70, v: .5, dx: d * .8 }); }; }],
    /* 十顆星一顆一顆亮起來，連成陣，星光一起打下來 */
    guojia: [1.95, .9, (o, c, c2) => {
      const { tx, ty } = o, x = mix(640, tx, .8), y = 345; SFX.chime(5); for (let i = 0; i < 10; i++) o.at(.05 + i * .055, () => SFX.tick()); hitAt(o, .86, () => { SFX.thunder(); SFX.burst(4); }, 20);
      return (g, t, p) => { const k = seg(t, 0, .7), e = env(t, .2, 1.3, 1.9), B = seg(t, 1.3, 1.9); p.dark = .62 * e; shade(g, x, y, 1000, 1000, .35 * e); plate(g, 'guojia', x, y, 860 + 40 * t, { rot: .16 * t, rev: [3, .04 + 1.25 * outC(seg(t, .3, .8)), .22, .24], rc: [.5, .5, 0], flow: [.004, 1.6, .1, .1], gain: 0.78, hot: 0.2, burn: B });
        for (let i = 0; i < 10; i++) { const q = t - .05 - i * .055; if (q < 0 || q > .75) continue; const h = 860 + 40 * t, [sx, sy] = STAR[i], a = .16 * t, X = (sx - .5) * 1.5 * h, Y = (sy - .5) * h, px = x + X * Math.cos(a) - Y * Math.sin(a), py = y + X * Math.sin(a) + Y * Math.cos(a), z = Math.min(1, q * 14) * (1 - seg(q, .3, .75)); circle(g, c, px, py, 150 * (.6 + .4 * z), 150 * (.6 + .4 * z), 1.1 * z, 0); ring(g, c, px, py, 220, 220, .1 + .8 * outC(seg(q, 0, .35)), 1.1 * (1 - seg(q, 0, .35)), 12); }
        if (t > .8 && t < 1.25) for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2 + .16 * t; bolt(g, c, x + Math.cos(a) * 380, y + Math.sin(a) * 370, tx, ty, 120, 1.1 * (1 - seg(t, 1, 1.25)), i * 1.7); } impact(g, p, c, c2, tx, ty, t, .88); rise(g, c2, x, 380, 1200, 720, .8 * e, { n: 50, v: .3 }); }; }],
    /* 鳳凰箭射穿，後面跟著一波火箭 */
    sunshangxiang: [1.65, .5, (o, c, c2) => {
      const { d, tx, ty } = o, h = 760, w = h * 1.5, F = [[.12, -150, 330], [.2, 110, 300], [.28, -40, 360], [.36, 60, 280]]; SFX.arrow(); o.at(.02, () => SFX.whoosh(.5)); F.forEach(f => o.at(f[0], () => SFX.arrow())); hitAt(o, .48, () => { SFX.boom(); SFX.fire(); }, 22);
      return (g, t, p) => { const s = stop(t, .5, .08, .15), hx = tx + d * 2300 * (s - .5), B = seg(t, .72, 1.3), e = env(t, .12, 1, 1.6); p.dark = .46 * e; streak(g, c, 640, ty, 1700, 420, .9 * e, d, { n: 50, v: 2.6 }); for (const i of [2, 1]) plate(g, 'sunshangxiang', hx - d * (.45 * w + 120 * i), ty, h, { fx: d, a: .22 / i, flow: [.06, 1.1, 1.4, 0], burn: B }); plate(g, 'sunshangxiang', hx - d * .45 * w, ty, h, { fx: d, a: seg(t, 0, .06), wave: [.012, 6, 14, .9], flow: [.016, 1.6, 1.2, 0], gain: 0.86, hot: 0.21, burn: B });
        for (const [a, y, z] of F) { const q = t - a, X = tx + d * 2300 * (q - .5); if (q > 0 && q < .75) plate(g, 'sunshangxiang', X - d * .45 * z * 1.5, ty + y, z, { fx: d, a: .8 * (1 - seg(q, .5, .7)), flow: [.02, 1.6, 1.2, 0], hot: .6 }); impact(g, p, c, c2, tx + (y % 7) * 14, ty + y * .5, t, a + .5, { k: .55 }); } impact(g, p, c, c2, tx, ty, t, .5); rise(g, c, 640, 360, 1400, 760, .9 * e, { n: 50, v: .4, k: 1, sz: 1.3 }); }; }]
  };

  /* ---------- 一般戰法：[全長, (x, y, o) → 每一格]，o＝{ c 顏色, d 方向, big } ---------- */
  const lite = (g, c, c2, x, y, t, k) => { rays(g, c, x, y, 560 * k, 1.05 * Math.exp(-t * 11), .1); ring(g, c, x, y + 150, 620 * k, 180 * k, .1 + .8 * outC(seg(t, 0, .4)), 1.1 * Math.pow(1 - seg(t, 0, .4), 2), 20); spark(g, c2, x, y, t, { n: 46, v: 2 * k, life: .6, a: 1.5, sz: .95 }); };
  const FIRE = '255,118,34', GOLD = '255,205,105', VIO = '176,96,255', FEET = 168, cen = (p, x, y, c) => { const n = N2(x, y); p.c = [n[0] * .5 + .5, n[1] * .5 + .5]; p.fc = rgb(c); };
  /* ---------- 一般戰法的圖版（assets/vx/p_*.webp）：載好才畫，沒有就只剩即時算的部分 ----------
   * (g, t 從命中算起的秒數, x, y 目標中心, s 大小, d 方向, c 顏色)；火、雷、水、治療、護盾、地裂都對準腳底 */
  let dm = 1, sz = 1;      // 同時打好幾個人的時候，每個小一點、淡一點，疊起來才不會白成一片
  const many = (n, f) => { dm = n > 2 ? .56 : n > 1 ? .74 : 1; sz = n > 2 ? .74 : n > 1 ? .84 : 1; f(); dm = sz = 1; };
  const has1 = k => !!IM['p_' + k], P1 = (g, k, x, y, h, o) => { o.a = (o.a == null ? 1 : o.a) * dm; plate(g, 'p_' + k, x, y, h, o); }, hue1 = c => rgb(c).map(v => .22 + .86 * v);
  const MK = {
    fire: (g, t, x, y, s, d) => { s *= sz; const f = y + FEET + 34, h = 650 * s; P1(g, 'fire', x, f - .43 * h, h, { fx: d, a: seg(t, 0, .05), rev: [2, .12 + 1.15 * outC(seg(t, 0, .24)), .16, .3], flow: [.020, 1.5, 0, 1.0], gain: .84, hot: .2, burn: seg(t, .5, .98) }); },
    boom: (g, t, x, y, s, d) => { s *= sz; const k = outC(seg(t, 0, .3)); P1(g, 'boom', x, y + 10, 760 * s * (.42 + .58 * k), { rot: d * .3 * t, a: seg(t, 0, .03), flow: [.018, 1.4, .1, .5], gain: 1.05 - .35 * seg(t, .1, .4), hot: .35 * Math.exp(-t * 6) + .1, burn: seg(t, .28, .74) }); },
    thunder: (g, t, x, y, s, d) => { s *= sz; const f = y + FEET + 20, h = Math.max(900 * s, (f + ZL.V.sy / ZL.V.sk) / .93), a = t < .04 ? 1.15 : t < .07 ? .22 : t < .13 ? 1.2 : t < .165 ? .35 : 1.05 * (1 - seg(t, .24, .5)); P1(g, 'thunder', x, f - .43 * h, h, { fx: d * (t < .1 ? 1 : -1), a, flow: [.016, 2.2, .4, 1.4], gain: .95, hot: .35, burn: seg(t, .26, .55) }); },
    water: (g, t, x, y, s, d) => { s *= sz; const f = y + FEET + 40, h = 480 * s, q = outC(seg(t, 0, .46)); P1(g, 'water', x + d * (-300 + 300 * q), f - .44 * h, h, { fx: d, a: seg(t, 0, .06), rev: [1, .12 + 1.2 * seg(t, 0, .28), .2, .2], wave: [.012, 7, 9, .3], flow: [.016, 1.5, 1.1, 0], gain: .82, hot: .22, burn: seg(t, .46, .9) }); },
    arcane: (g, t, x, y, s, d) => { s *= sz; const k = outC(seg(t, 0, .34)); P1(g, 'arcane', x, y + 6, 560 * s * (.72 + .28 * k), { rot: d * (.9 * t - .3), rev: [3, .02 + .8 * k, .14, .2], rc: [.5, .5, 0], flow: [.010, 1.5, .1, .1], gain: .66, hot: .10, burn: seg(t, .42, .86) }); },
    heal: (g, t, x, y, s) => { s *= sz; const f = y + FEET + 22, h = 560 * s; P1(g, 'heal', x, f - .40 * h, h, { a: seg(t, 0, .08), rev: [2, .1 + 1.15 * outC(seg(t, 0, .42)), .22, .2], flow: [.008, 1.3, 0, .5], gain: .84, hot: .15, burn: seg(t, .66, 1.1) }); },
    shield: (g, t, x, y, s, d) => { s *= sz; const f = y + FEET + 10, h = 500 * s * (1 + .07 * Math.exp(-t * 10)); P1(g, 'shield', x, f - .31 * h, h, { fx: d, rev: [2, .1 + 1.1 * outC(seg(t, 0, .3)), .14, .16], flow: [.006, 1.3, .3, .1], gain: .74, hot: .18 + .5 * Math.exp(-Math.pow((t - .3) * 9, 2)), burn: seg(t, .62, .98) }); },
    chains: (g, t, x, y, s, d) => { s *= sz; const k = outC(seg(t, 0, .17)), j = t < .17 ? 0 : 7 * Math.exp(-(t - .17) * 12) * Math.sin(t * 90); P1(g, 'chains', x + j, y + 8, 520 * s * (1.75 - .75 * k), { rot: d * (.5 - .5 * k), a: seg(t, 0, .06), flow: [.006, 1.4, .2, .2], gain: .92, hot: .2 + .6 * Math.exp(-Math.pow((t - .18) * 14, 2)), burn: seg(t, .78, 1.16) }); },
    crack: (g, t, x, y, s, d) => { s *= sz; const f = y + FEET + 14, h = 520 * s; P1(g, 'crack', x, f - .22 * h, h, { fx: d, rev: [3, .02 + 1.1 * outC(seg(t, 0, .22)), .14, .2], rc: [.5, .27, 0], flow: [.010, 1.5, 0, .3], gain: .9, hot: .25, burn: seg(t, .3, .82) }); },
    roar: (g, t, x, y, s) => { s *= sz; const k = outC(seg(t, 0, .5)); P1(g, 'roar', x, y, 760 * s * (.34 + .8 * k), { rot: .2 * t, a: seg(t, 0, .05), flow: [.016, 1.5, .2, .2], gain: .85 * (1 - .4 * k), hot: .15, burn: seg(t, .2, .62) }); },
    slash: (g, t, x, y, s, d, c, r) => { s *= sz; const k = seg(t, 0, .12); P1(g, 'slash', x, y, 640 * s, { fx: d, rot: r, a: seg(t, 0, .02), rev: [1, -.05 + 1.2 * k, .22, .1], flow: [.008, 1.5, 1.2, 0], tint: hue1(c), gain: 1.0, hot: .55, burn: seg(t, .15, .48) }); },
    cross: (g, t, x, y, s, d, c) => { s *= sz; const k = outC(seg(t, 0, .14)); P1(g, 'cross', x, y, 860 * s * (1.25 - .25 * k), { fx: d, a: seg(t, 0, .02), rev: [3, .04 + 1.1 * k, .2, .1], rc: [.5, .51, 0], flow: [.006, 1.5, .2, 0], tint: hue1(c), gain: .80, hot: .34, burn: seg(t, .18, .55) }); },
    thrust: (g, t, x, y, s, d, c, r) => { s *= sz; const q = outC(seg(t, 0, .16)), h = 500 * s; P1(g, 'thrust', x + d * (-430 + 470 * q), y, h, { fx: d, rot: (r || 0) * .3, a: seg(t, 0, .03), rev: [1, .1 + 1.1 * seg(t, 0, .12), .2, .1], flow: [.008, 1.4, 1.6, 0], tint: hue1(c), gain: 1.0, hot: .5, burn: seg(t, .2, .5) }); }
  };
  const HIT = {
    /* 刀光 */
    phy: [.62, (x, y, o) => { const r = o.d * rnd(-.5, .5) - o.d * .5, c2 = '255,244,224', B = o.big ? 1 : 0; const K = has1('slash') ? B ? 'cross' : o.tp === 'cav' ? 'thrust' : 'slash' : ''; return (g, t, p) => { if (K) MK[K](g, t, x, y, K === 'cross' ? .95 : .92, o.d, o.c, r * .55); if (!K || B) arc(g, o.c, x, y, B ? 820 : 540, r, seg(t, 0, .15), (K ? .8 : 1.55) * (1 - seg(t, .13, .46)), o.d, .72); if (B) { arc(g, o.c, x, y, 860, r + o.d * 1.7, seg(t, .07, .22), (K ? .8 : 1.55) * (1 - seg(t, .22, .56)), -o.d, .7); p.flash = Math.max(p.flash, .22 * Math.exp(-t * 10)); cen(p, x, y, o.c); } if (t > .05) lite(g, o.c, c2, x, y, t - .05, B ? 1.15 : .72); }; }],
    /* 天雷 */
    thunder: [1, (x, y, o) => { const f = y + FEET, h = Math.max(840, (f + ZL.V.sy / ZL.V.sk) / .66), k0 = rnd(0, .3), c = '120,175,255'; const K = has1('thunder'); return (g, t, p) => { const a = env(t, .02, .5, .95); if (K) MK.thunder(g, t, x, y, o.big ? 1 : .86, o.d); if (IM.f_thunder) flip(g, 'thunder', x, f - .2 * h, h, k0 + t * .68, { w: o.big ? .86 : .74, a: (K ? .55 : 1) * a / (.72 + .3 * L.filter(e => e.kd === 'thunder').length), fx: o.d, sm: .35 }); else for (let i = 0; i < 3; i++) bolt(g, c, x + (i - 1) * 60, y - 420, x, f, 260, 1.5 * a, i * 3.1 + k0); lite(g, c, '225,238,255', x, y + 40, t, .8); p.flash = Math.max(p.flash, .2 * Math.exp(-t * 9)); cen(p, x, y, c); }; }],
    /* 箭射中 */
    arrow: [.5, (x, y, o) => (g, t) => { lite(g, '255,214,130', '255,248,225', x, y, t, .7); arc(g, '255,214,130', x, y, 330, o.d * 1.2, seg(t, 0, .12), 1.1 * (1 - seg(t, .1, .34)), o.d, .8); }],
    /* 術法：法陣轉開，光柱衝上來 */
    int: [.95, (x, y, o) => { const c = VIO, B = o.big ? 1.25 : 1, f = y + FEET; const K = has1('arcane'); return (g, t, p) => { const e = env(t, .08, .5, .92), k = outC(seg(t, 0, .3)); if (K) MK.arcane(g, t, x, y, B, o.d); else circle(g, '225,190,255', x, f, 250 * B * k, 80 * B * k, .8 * e, -t * 4 * o.d); circle(g, c, x, f, 430 * B * k, 138 * B * k, 1.25 * e, t * 3 * o.d); pillar(g, c, x, f + 10, 250 * B, 560, (K ? .7 : 1.15) * env(t - .1, .08, .35, .75)); rise(g, '220,180,255', x, y, 200, 420, e, { n: 26, v: 1.1 }); if (t > .12) lite(g, c, '236,214,255', x, y, t - .12, .95 * B); }; }],
    /* 火：地上捲起火舌 */
    fire: [1.05, (x, y, o) => { const B = o.big ? 1.3 : 1, f = y + FEET + 20, S = [[0, 380, 600, 0], [-92, 250, 430, .05], [98, 270, 450, .09], [-30, 290, 380, .16]].map(l => l.concat(rnd(0, 6))); const K = has1('fire'); return (g, t, p) => { if (K) MK.fire(g, t, x, y, B, o.d || 1); for (const [dx, w, h, d, s] of K ? S.slice(1, 3) : S) { const e = env(t - d, .10, .42, .95), q = outC(seg(t - d, 0, .22)); if (t > d) flame(g, FIRE, x + dx * B, f, w * B, h * B * q, (K ? 1 : 1.5) * e, s); } lite(g, FIRE, '255,214,120', x, y + 50, t, B); rise(g, '255,190,90', x, y, 260 * B, 460, 1.2 * env(t, .1, .5, 1), { n: 36, v: 1.2 }); p.flash = Math.max(p.flash, .16 * Math.exp(-t * 8)); cen(p, x, y, FIRE); }; }],
    /* 灼燒：每回合燒一下 */
    burn: [.85, (x, y) => { const f = y + FEET + 12, s = rnd(0, 6); return (g, t) => { const e = env(t, .12, .4, .82); flame(g, FIRE, x, f, 300, 400 * outC(seg(t, 0, .25)), 1.25 * e, s); flame(g, FIRE, x - 70, f, 150, 200, 1.1 * e, s + 2); flame(g, FIRE, x + 74, f, 160, 220, 1.1 * e, s + 4); rise(g, '255,190,90', x, y + 30, 180, 340, e, { n: 20, v: 1.2 }); }; }],
    /* 引爆 */
    boom: [1, (x, y, o) => { const K = has1('boom'), F = K ? (g, t) => { MK.boom(g, t, x, y, 1, o.d || 1); rise(g, '255,190,90', x, y, 340, 460, 1.2 * env(t, .1, .5, 1), { n: 36, v: 1.2 }); } : HIT.fire[1](x, y, { big: 1, d: o.d }); return (g, t, p) => { F(g, t, p); impact(g, p, FIRE, '255,226,150', x, y, t, 0, { k: .8 }); }; }],
    /* 水 */
    water: [1, (x, y, o) => { const c = '70,160,255', f = y + FEET, K = has1('water'); return (g, t) => { const e = env(t, .06, .45, .95); if (K) MK.water(g, t, x, y, o.big ? 1.25 : 1, o.d || 1); pillar(g, c, x, f + 14, 340, 520 * outC(seg(t, 0, .22)), (K ? .45 : 1.4) * e); for (const d of [0, .12, .26]) ring(g, '150,215,255', x, f, 720, 210, .08 + .85 * outC(seg(t - d, 0, .5)), t > d ? 1.3 * Math.pow(1 - seg(t - d, 0, .5), 2) : 0, 16); spark(g, '190,230,255', x, f - 20, t, { n: 70, dir: Math.PI / 2, cone: 1.7, v: 3.3, grav: 2.2, life: .95, sz: 1.2 }); }; }],
    /* 治療 */
    heal: [1.15, (x, y) => { const c = '110,240,160', f = y + FEET; const K = has1('heal'); return (g, t) => { const e = env(t, .14, .6, 1.1); if (K) MK.heal(g, t, x, y, 1); else { circle(g, c, x, f, 360 * outC(seg(t, 0, .35)), 116 * outC(seg(t, 0, .35)), 1.1 * e, t * 1.6); pillar(g, '255,232,160', x, f + 8, 120, 430, .5 * e); } pillar(g, c, x, f + 8, 230, 500, (K ? .35 : .75) * e); rise(g, '190,255,200', x, y - 10, 170, 400, 1.1 * e, { n: 26, v: .8, k: 1, sz: 1.2 }); rise(g, '255,240,190', x, y - 10, 170, 400, e, { n: 22, v: 1 }); }; }],
    /* 護盾：龜甲金光罩 */
    shield: [1, (x, y, o) => (g, t) => { const e = env(t, .1, .5, .96), k = outC(seg(t, 0, .7)); if (has1('shield')) MK.shield(g, t, x, y, 1, o.d); else dome(g, GOLD, x, y + 14, 400 + 26 * Math.exp(-t * 9), k, 1.15 * e, -o.d); ring(g, GOLD, x, y + FEET, 460, 140, .3 + .55 * k, .8 * e, 18); }],
    /* 控制：金鎖鏈從天上釘下來 */
    chain: [1.25, (x, y, o) => { const h = 560, f = y + FEET + 8; const K = o.k !== 'stun' && has1('chains'); return (g, t, p) => { if (K) { MK.chains(g, t, x, y, 1, o.d); if (t > .16) { ring(g, VIO, x, y + 8, 620, 620, .2 + .72 * outC(seg(t, .16, .6)), 1.1 * Math.pow(1 - seg(t, .16, .6), 2), 34); spark(g, '226,196,255', x, y, t - .16, { n: 50, v: 2.4, life: .6 }); p.flash = Math.max(p.flash, .14 * aft(t, .16, 10)); cen(p, x, y, VIO); } return; } flip(g, 'chain', x, f - .37 * h, h, t / .95, { fx: o.d, gain: 1.05, burn: seg(t, .85, 1.22), sm: .3 }); if (t > .24) { ring(g, GOLD, x, f, 560, 165, .08 + .85 * outC(seg(t, .24, .75)), 1.2 * Math.pow(1 - seg(t, .24, .75), 2), 18); spark(g, '255,226,150', x, f - 10, t - .24, { n: 40, dir: Math.PI / 2, cone: 2.4, v: 2, grav: 1.4, life: .7 }); } }; }, 'f_chain'],
    /* 會心：空間被劈開 */
    rend: [.62, (x, y, o) => { const r = rnd(-.5, .5); const K = has1('cross'); return (g, t, p) => { if (K) MK.cross(g, t, x, y, .92, o.d, '255,214,140'); flip(g, 'rend', x, y, 640, t / .56, { rot: r, fx: o.d, gain: K ? .9 : 1.35 }); rays(g, '255,220,150', x, y, 760, 1.2 * Math.exp(-t * 9), .1); p.flash = Math.max(p.flash, .2 * Math.exp(-t * 11)); p.zoom = Math.max(p.zoom, .05 * Math.exp(-t * 9)); cen(p, x, y, '255,226,170'); }; }, 'f_rend'],
    /* 出招前腳下的光、增益、減益 */
    aura: [.62, (x, y, o) => (g, t) => { const e = env(t, .1, .3, .6), f = y + FEET; circle(g, o.c, x, f, 470 - 130 * outC(seg(t, 0, .4)), 150 - 42 * outC(seg(t, 0, .4)), e, t * 3.4 * o.d); rise(g, o.c, x, y, 190, 380, e, { n: 26, v: 1.6 }); }],
    buff: [1.05, (x, y, o) => (g, t) => { const e = env(t, .12, .5, 1), f = y + FEET, c = o.c || GOLD, k = outC(seg(t, 0, .35)); if (c === GOLD && has1('roar')) MK.roar(g, t, x, y, .9); circle(g, c, x, f, 420 * k, 134 * k, 1.1 * e, t * 2); pillar(g, c, x, f + 8, 250, 520, .7 * e); ring(g, c, x, f, 700, 200, .1 + .8 * outC(seg(t, .05, .6)), 1.1 * Math.pow(1 - seg(t, .05, .6), 2), 18); rise(g, c, x, y, 190, 420, e, { n: 30, v: 1.2 }); }],
    /* 陣亡：魂魄散掉 */
    die: [1.4, (x, y) => (g, t) => { const e = env(t, .1, .5, 1.35); pillar(g, '170,185,210', x, y + FEET, 260, 560, .6 * e); ring(g, '190,200,220', x, y + FEET, 720, 210, .1 + .8 * outC(seg(t, 0, .6)), 1.1 * Math.pow(1 - seg(t, 0, .6), 2), 18); rise(g, '215,222,240', x, y - 30, 190, 460, 1.2 * e, { n: 60, v: .7, sz: 1.2 }); }]
  };
  /* 一次打一片的大場面：[全長, 打中, 準備 → 每一格]。o＝{ d, c, x, y 目標中心, to, n } */
  const CAST = {
    /* 五雷轟頂 */
    lances: [2, .5, o => { const h = 840, f = o.y + FEET + 24, x = mix(640, o.x, .86); SFX.swell(.4); hitAt(o, .34, () => { SFX.thunder(); SFX.boom(); }, 24); o.at(.75, () => SFX.thunder()); return (g, t, p) => { p.dark = .55 * env(t, .15, 1.4, 1.95); flip(g, 'lances', x, f - .3 * h, h, t / 1.85, { fx: o.d, gain: 1.05, sm: .25 }); if (t > .34) { p.flash = Math.max(p.flash, .4 * aft(t, .34, 7)); cen(p, x, o.y, GOLD); ring(g, GOLD, x, f, 1500, 430, .1 + .82 * outC(seg(t, .34, .95)), 1.3 * Math.pow(1 - seg(t, .34, .95), 2), 26); } rise(g, '255,214,130', x, o.y, 900, 640, env(t - .3, .1, 1, 1.5), { n: 60, v: 1 }); }; }],
    /* 萬箭齊發 */
    arrow: [1.75, .5, o => { const h = 600 + 90 * (o.n - 1), f = o.y + FEET + 10; for (let i = 0; i < 6; i++) o.at(.05 + i * .13, () => SFX.arrow()); hitAt(o, .45, () => SFX.clang(), 10); return (g, t, p) => { p.dark = .3 * env(t, .15, 1.1, 1.7); flip(g, 'arrow', o.x, f - .13 * h, h, Math.min(.94, t / 1.2), { fx: o.d, gain: 1.15, burn: seg(t, 1.12, 1.7), sm: .3 }); spark(g, '190,220,255', o.x, f - 20, (t - .3) % .42, { n: 40, dir: Math.PI / 2, cone: 2.4, v: 2.4, grav: 1.8, life: .4, a: t > .3 && t < 1.2 ? 1.2 : 0 }); }; }],
    /* 千刃亂斬 */
    storm: [1.2, .34, o => { const h = 600 + 95 * (o.n - 1); for (let i = 0; i < 6; i++) o.at(.02 + i * .1, () => SFX.slash()); hitAt(o, .3, () => SFX.clang(), 16); return (g, t, p) => { p.dark = .4 * env(t, .1, .8, 1.25); flip(g, 'storm', o.x, o.y + 6, h, t / 1.1, { c: o.c, fx: o.d, gain: 1.2, a: 1 - seg(t, .95, 1.15), sm: .55 }); if (t > .28 && has1('crack')) MK.crack(g, t - .28, o.x, o.y, 1.2 + .14 * o.n, o.d); if (t > .3) { const q = seg(t, .3, .85); ring(g, o.c, o.x, o.y + FEET, 1100, 320, .1 + .82 * outC(q), 1.2 * (1 - q) * (1 - q), 26); spark(g, '255,244,224', o.x, o.y, t - .3, { n: 90, v: 2.6, a: 1.5, life: .85 }); p.flash = Math.max(p.flash, .2 * aft(t, .3, 9)); cen(p, o.x, o.y, o.c); } }; }],
    /* 劍雨插地 */
    sword: [2.05, .62, o => { const h = 600 + 70 * (o.n - 1), f = o.y + FEET + 10; for (let i = 0; i < 6; i++) o.at(.08 + i * .13, () => (i % 2 ? SFX.arrow() : SFX.slash())); hitAt(o, .58, () => { SFX.clang(); SFX.boom(); }, 16); o.at(1.35, () => SFX.chime(3)); return (g, t, p) => { p.dark = .38 * env(t, .12, 1.3, 1.95); flip(g, 'sword', o.x, f - .17 * h, h, t / 2, { fx: o.d, gain: 1.15, sm: .3 }); if (t > .58) { ring(g, '150,220,255', o.x, f, 1100, 320, .1 + .82 * outC(seg(t, .58, 1.15)), 1.2 * Math.pow(1 - seg(t, .58, 1.15), 2), 24); p.flash = Math.max(p.flash, .24 * aft(t, .58, 8)); cen(p, o.x, o.y, '150,220,255'); } }; }],
    /* 術法光柱 */
    pillar: [1.45, .36, o => { const h = 640; SFX.ctl(); hitAt(o, .16, () => SFX.boom(), 14); return (g, t, p) => { p.dark = .5 * env(t, .1, .95, 1.4); o.to.forEach(([x, y], i) => { const f = y + FEET + 10, q = t - i * .07; if (q > .04 && has1('arcane')) many(o.n, () => MK.arcane(g, q - .04, x, y, .95, i % 2 ? -1 : 1)); if (q > 0) flip(g, 'pillar', x, f - .35 * h, h, q / 1.25, { c: '168,88,255', mono: o.n > 1 ? .42 : .6, fx: i % 2 ? -1 : 1, gain: 1.05, a: 1 - seg(q, .95, 1.3), sm: .3 }); ring(g, VIO, x, f, 700, 205, .1 + .8 * outC(seg(q, .1, .6)), q > .1 ? 1.2 * Math.pow(1 - seg(q, .1, .6), 2) : 0, 18); }); p.flash = Math.max(p.flash, .22 * aft(t, .12, 8)); cen(p, o.x, o.y, VIO); }; }]
  };
  const SWORD = new Set(['g_zhaoyun', 'longdan', 'y_zhaoyun', 'g_jiangwei', 'y_jiangwei', 'g_lumeng', 'g_zhanghe', 'xushi', 'g_huangzhong', 'chencang', 'jieying', 'g_lingtong', 'g_guanxing', 'g_guanping']), LANCE = new Set(['g_zhangjiao', 'bz_zj1', 'bz_zj3']);
  /** 這個戰法該用哪一套大場面；沒有就回傳 null（一個一個打） */
  const pick = (id, el, big, n) => el === 'thunder' ? (LANCE.has(id) || n > 2 ? 'lances' : null) : el === 'arrow' ? (n > 1 || big ? 'arrow' : null) : el === 'phy' ? (big || n > 1 ? (SWORD.has(id) ? 'sword' : 'storm') : null) : el === 'int' ? (big ? 'pillar' : null) : null;

  /* ---------- 對外 ---------- */
  const usable = () => SET.fx !== 'low' && GL.ok(), src = id => id === '@ring' ? 'assets/gx/ring.webp' : `assets/vx/${id}.webp`;
  async function load(id) { if (IM[id]) return IM[id]; const im = await GL.load(src(id)); if (im) IM[id] = im; else OK[id] = false; return im; }
  const own = id => (SIG[id] || [])[3], has = id => { const m = own(id); return !!SIG[id] && usable() && (m ? (m.fl || []).every(k => IM['f_' + k]) && (!m.pl || !!IM[m.pl]) : !!ZL.VXP[id]); };      // 五星要等圖版；四星、三星（vx2.js）全部即時算，最多用到動畫圖集
  const late = (s, f) => { const i = setTimeout(() => { tms.delete(i); f(); }, s * 1000); tms.add(i); };
  /** 五星招牌。不能演就回傳 null */
  function sig(id, o) {
    const F = SIG[id], m = own(id); if (!has(id) || !m && !IM[id]) { if (m) { (m.fl || []).forEach(k => load('f_' + k)); if (m.pl) load(m.pl); } else if (has(id)) load(id); return null; } const T = m || ZL.TH[id], sp = Math.min(3, o.sp || 1), d = o.side ? -1 : 1, to = o.to && o.to.length ? o.to : [[o.side ? 350 : 930, 340]], mine = o.mine && o.mine.length ? o.mine : [o.from || [o.side ? 930 : 350, 340]], [tx, ty] = avg(to), [mx, my] = avg(mine); host = o.host;
    const fn = F[2]({ d, tx, ty, mx, my, to, mine, hit: !!(o.to && o.to.length), fx: (o.from || mine[0])[0], fy: (o.from || mine[0])[1], at: (s, f) => late(s / sp, f) }, T.c1, T.c2), mk = o.mk && has1(o.mk) && o.to && o.to.length ? o.mk : '', all = mk === 'crack' || mk === 'cross', over = all ? [[tx, ty, 1.15]] : to.map((p, i) => [p[0], p[1], 1.05, i * .06]); if (!add({ dur: mk ? Math.max(F[0], F[1] + 1.05) : F[0], sp, draw: mk ? (g, t, p) => { if (t <= F[0]) fn(g, t, p); many(over.length, () => { for (const [x, y, s, w] of over) { const q = t - F[1] - (w || 0) + .04; if (q > 0) MK[mk](g, q, x, y, s, d, T.c1, 0); } }); } : fn })) { clear(); return null; } return new Promise(r => setTimeout(r, F[1] * 1000 / sp));
  }
  /** 一片的大場面。演得了就回傳 Promise（打中的那一刻完成） */
  function cast(id, o) {
    const n = o.to.length, k = n ? pick(id, o.el, o.big, n) : null, F = k && CAST[k]; if (!F || !usable()) return null; if (!IM['f_' + k]) { load('f_' + k); return null; } const [x, y] = avg(o.to), sp = Math.min(3, o.sp || 1); host = o.host;
    const fn = F[2]({ d: o.side ? -1 : 1, c: o.c, x, y, to: o.to, n, at: (s, f) => late(s / sp, f) }); if (!add({ dur: F[0], sp, draw: fn })) { clear(); return null; } return new Promise(r => setTimeout(r, F[1] * 1000 / sp));
  }
  /** 陣前單挑：el＝蓋滿畫面的那層。回傳 { hit(第幾合強度, 往哪推, 是不是最後一合), win(哪邊), end() }，不能演就是 null */
  function duel(el, ca, cb, sp) {
    if (!usable() || !GL.idle) return null; host = full = el; const c1 = rgb(ca), c2 = rgb(cb), E = [], W = '255,240,205'; let T0 = 0, dx = [0, 0, 0], end = 0, w = -1, X = 640, Y = 350;
    const draw = (g, t, p) => {
      T0 = t; const h = E.reduce((a, e) => Math.max(a, Math.exp(-(t - e.t) * 6) * e.k), 0), k = outC(seg(t, dx[2], dx[2] + .2)), sx = mix(dx[0], dx[1], k) / ZL.V.VW, a = seg(t, .34, .5) * (end ? 1 - seg(t, end, end + .35) : 1), ex = w < 0 || !end ? 0 : (w ? -1 : 1) * .5 * io(seg(t, end, end + .4));
      if (a > 0) { g.use(pg('seam', GL.VQ, FSEAM), { uN: GL.noise(), uL: [.5708 + sx + ex, .4292 + sx + ex], uTime: now, uA: a, uHit: Math.min(1.2, h), uAsp: g.asp, uC1: c1, uC2: c2 }); g.draw(g.quad()); }
      if (t > .4 && t < 1.3) { impact(g, p, W, W, X, Y, t, .42, { k: 1.1 }); }
      for (const e of E) { const s = t - e.t; if (s > 1.2) continue; const z = 900 + 260 * e.k; arc(g, ca, e.x, e.y, z, e.r, seg(s, 0, .13), 1.6 * (1 - seg(s, .11, .42)), 1, .7); arc(g, cb, e.x, e.y, z, e.r + 1.9, seg(s, .03, .16), 1.6 * (1 - seg(s, .14, .46)), -1, .7); rays(g, W, e.x, e.y, 900 * e.k, 1.5 * Math.exp(-s * 8), .08); ring(g, W, e.x, e.y, 1100 * e.k, 1100 * e.k, .06 + .85 * outC(seg(s, 0, .4)), 1.2 * Math.pow(1 - seg(s, 0, .4), 2), 40); spark(g, W, e.x, e.y, s, { n: 90, v: 3.4 * e.k, a: 1.7, life: .8, sz: 1.2 }); p.flash = Math.max(p.flash, .42 * e.k * Math.exp(-s * 11)); p.zoom = Math.max(p.zoom, .10 * e.k * Math.exp(-s * 9)); cen(p, e.x, e.y, W); if (s < .3) for (let i = 0; i < 2; i++) bolt(g, i ? cb : ca, e.x, e.y, e.x + Math.cos(e.r + i * 3.1) * 560, e.y + Math.sin(e.r + i * 3.1) * 330, 190, 1 - seg(s, .1, .3), i * 2 + e.r); }
      if (end) { const c = w ? cb : ca, s = t - end; rays(g, c, 640, 330, 1900, .75 * env(s, .2, 1, 1.7), .5); rise(g, c, 640, 380, 1700, 800, 1.3 * env(s, .15, 1.1, 1.8), { n: 80, v: .7, sz: 1.2 }); if (s < 1) impact(g, p, c, W, 640, 350, t, end, { k: 1.5 }); }
    };
    if (!add({ dur: 1e9, sp: Math.min(2.4, sp || 1), draw })) { full = false; return null; }
    return { hit(k, d, last) { E.push({ t: T0, k: k * (last ? 1.5 : 1), x: X + rnd(-30, 30), y: Y + rnd(-60, 60), r: rnd(-.6, .6) }); dx = [-d * 26, d * k * 40, T0]; }, win(s) { w = s; end = T0 + .02; }, end() { L = []; GL.stop(S); if (box) box.remove(); full = false; } };
  }
  /** 慶祝：突破、鍛造、名號、破局這些時刻，在舞台座標 (px, py) 爆一團光。o＝{ c 顏色, k 大小, up 光柱往上衝 } */
  function pop(px, py, o) {
    if (!usable() || (!GL.idle && !(GL.on(S) && full))) return false; const V = ZL.V, x = (px - V.sx) / V.sk, y = (py - V.sy) / V.sk, c = o.c || GOLD, W = '255,246,224', k = o.k || 1, dr = Math.random() < .5 ? 1 : -1; load('@ring'); host = full = document.getElementById('stage');
    const ok = add({ dur: 1.7, sp: 1, draw: (g, t, p) => {
      const e = env(t, .06, .7, 1.6), q = outC(seg(t, 0, .5)); p.flash = Math.max(p.flash, .34 * k * Math.exp(-t * 7)); p.white = Math.max(p.white, .05 * k * Math.exp(-t * 18)); p.zoom = Math.max(p.zoom, .07 * k * Math.exp(-t * 7)); cen(p, x, y, c);
      rays(g, c, x, y, 1500 * k, 1.15 * e * (.55 + .45 * Math.exp(-t * 3)), .12); circle(g, c, x, y, 700 * k * (.35 + .65 * q), 700 * k * (.35 + .65 * q), .85 * e, t * .9 * dr); circle(g, W, x, y, 430 * k * (.35 + .65 * q), 430 * k * (.35 + .65 * q), .45 * e, -t * 1.4 * dr);
      if (o.up) { pillar(g, c, x, y + 300 * k, 420 * k, 900 * k, 1.1 * env(t - .04, .08, .6, 1.3)); pillar(g, W, x, y + 300 * k, 170 * k, 900 * k, .7 * env(t - .04, .08, .4, 1)); }
      for (const d of [0, .12]) { const s = seg(t - d, 0, .55); ring(g, d ? c : W, x, y, 1500 * k, 1500 * k, .06 + .85 * outC(s), t > d ? 1.25 * (1 - s) * (1 - s) : 0, 40); } spark(g, W, x, y, t, { n: 130, v: 3.4 * k, a: 1.7, life: 1.2, sz: 1.2 }); spark(g, c, x, y, t - .06, { n: 90, v: 2.4 * k, a: 1.5, life: 1.4, grav: .9, sz: 1.3 }); rise(g, c, x, y, 620 * k, 560 * k, e, { n: 44, v: .6, sz: 1.1 });
    } }); if (!ok) { full = false; return false; } box.style.zIndex = 96; return true;
  }
  /** 有新引擎就爆光，沒有就噴火星 */
  ZL.pop = (x, y, n, c, o) => { if (!pop(x, y, Object.assign({ c }, o))) FX.spark(x, y, n, c, [4, 18], [.6, 1.4]); };
  /** 射過去的箭：從 a 到 b */
  function shot(a, b, o) { if (!usable()) return false; host = o.host; const w = .24; return add({ dur: w + .1, sp: Math.min(2.4, o.sp || 1), draw: (g, t) => { shoot(g, o.c || '255,220,150', a[0], a[1], b[0], b[1], 90, 1.35 * Math.pow(seg(t, 0, w + .06), 1.25), 1.6 * (1 - seg(t, w, w + .1))); } }); }
  /** 一次命中的特效。演得了就回傳 true */
  function hit(kind, x, y, o) { if (L.length > 16) return true; const F = HIT[kind]; if (!F || !usable() || !o.host) return false; if (F[2] && !IM[F[2]]) return false; host = o.host; o.d = o.side ? -1 : 1; const f = F[1](x, y, o); return add({ dur: F[0], sp: Math.min(2.4, o.sp || 1), kd: kind, draw: (g, t, p) => { let n = 0; for (const e of L) if (e.kd === kind) n++; many(n, () => f(g, t, p)); } }); }
  function clear() { L = []; full = false; if (box) box.style.zIndex = ''; tms.forEach(clearTimeout); tms.clear(); GL.stop(S); if (box) box.remove(); }
  /** 打完把動畫圖集丟掉，省記憶體 */
  function drop() { for (const k in IM) if (/^[fp]_/.test(k)) { GL.free('v_' + k); delete IM[k]; } }
  let warmed = false;
  /** 開打前把這場會用到的圖版讀好、著色器先編好 */
  async function warm(ids, fl) {
    if (!usable()) return; const one = async (k, n) => { const im = await load(k); if (im && GL.idle && !GL.texs['v_' + n]) { GL.tex('v_' + n, im, n.startsWith('f_') ? { nomip: 1 } : {}); await new Promise(r => setTimeout(r, 24)); } };
    const sg = [...new Set(ids)].filter(id => SIG[id] && ZL.VXP[id]), fs = (fl || []).map(k => (k.startsWith('p_') ? '' : 'f_') + k); sg.concat(['@ring'], fs).forEach(load);      // 先一起下載，再一張一張交給顯示卡
    for (const id of sg) await one(id, id); await one('@ring', 'ring'); for (const k of fs) await one(k, k); if (warmed || !GL.idle) return; warmed = true; const id = Object.keys(IM).find(k => SIG[k]), fk = Object.keys(IM).find(k => k.startsWith('f_')), c = '120,200,255';
    const T = { res: S.res, over: 1, draw(g) { now = 1; g.gl.disable(g.gl.DEPTH_TEST); g.blend('add'); if (id) plate(g, id, 640, 360, 300, {}); ring(g, c, 640, 360, 300, 300, .5, 1); arc(g, c, 640, 360, 300, 0, .6, 1); rays(g, c, 640, 360, 300, 1); pillar(g, c, 640, 360, 100, 300, 1); shade(g, 640, 360, 300, 300, .2); bolt(g, c, 500, 300, 700, 400, 100, 1); spark(g, c, 640, 360, .2, {}); rise(g, c, 640, 360, 300, 300, 1); streak(g, c, 640, 360, 300, 300, 1, 1); if (fk) flip(g, fk.slice(2), 640, 360, 300, .5, {}); flame(g, c, 640, 500, 200, 200, 1, 0); dome(g, c, 640, 360, 200, .5, 1, 1); circle(g, c, 640, 360, 200, 90, 1, 0); shoot(g, c, 300, 300, 800, 400, 90, .5, 1); line(g, c, 300, 300, 800, 400, 90, .5, 1); return { over: 1 }; } }; if (!await GL.warm(T, [.1])) warmed = false;
  }
  /** 哪些武將已經有圖版 */
  ZL.VXP = { guanyu: 1, caocao: 1, simayi: 1, sunquan: 1, lubu: 1, sunce: 1, liubei: 1, zhouyu: 1, zhugeliang: 1, machao: 1, guojia: 1, sunshangxiang: 1 };
  ZL.Vx = { has, own, col: id => ZL.TH[id] || own(id) || {}, P: { arc, ring, rays, pillar, shade, bolt, spark, rise, streak, flip, flame, dome, circle, shoot, line, impact, plate, hitAt, seg, outC, io, mix, env, stop, aft, rnd, cl, rgb, cen, avg, back, TAU, FEET, GOLD, FIRE, VIO }, sig, hit, cast, shot, duel, pop, pick, warm, clear, drop, load, SIG, HIT, CAST, MK, scene: S, get n() { return L.length; } };
})();
