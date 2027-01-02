/* 天書：抽卡的開場。點將錄浮出來、翻開，藍光噴出來；書頁越翻越快，光收進去再炸一次就變紫、再炸一次就變金，停在這次最高的那一階。
 * const s = ZL.Summon(放畫布的元素, 最高幾星, { fast })；await s.done（光最亮、該出卡片的那一刻）；s.hurry() 直接跳到底；s.end() 收掉。沒有 WebGL 回傳 null。 */
(function () {
  const { SFX, FX, GL } = ZL, M = GL.M, PI = Math.PI, cl = (v, a, b) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => cl((t - a) / (b - a), 0, 1), io = t => t * t * (3 - 2 * t), outC = t => 1 - Math.pow(1 - t, 3), mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
  const COL = { 3: [.20, .56, 1.0], 4: [.68, .26, 1.0], 5: [1.0, .72, .24] }, DEEP = { 3: [.02, .16, .85], 4: [.34, .02, .9], 5: [.86, .34, .02] }, W = 1, BH = 1.5, TH = .2, LEAF = 11;
  /** 每一段什麼時候：land 書停住、open 翻開、b3/b4/b5 三次爆光、out 出卡片 */
  const plan = top => ({ land: .55, open: 1.15, b3: 1.7, b4: top > 3 ? 2.95 : 0, b5: top > 4 ? 4.4 : 0, out: top === 3 ? 2.6 : top === 4 ? 3.95 : 6.35 });

  /* ---------- 著色器 ---------- */
  const HUE = 'uniform vec3 uTint,uDeep;vec3 hue(float v){return mix(mix(uDeep,uTint,smoothstep(0.,.55,v)),vec3(1.),smoothstep(.75,1.7,v))*v;}';
  const LIT = `uniform vec3 uTint,uL;uniform float uE,uAmb;
    vec3 lit(vec3 b,vec3 P,vec3 N,float tr){float d=.28+.72*pow(abs(dot(normalize(N),uL)),1.4);vec3 c=b*uAmb*d*vec3(.66,.76,1.05);float r=length(vec2(P.x,(P.z-.13)*1.3)),g=uE/(1.+r*r*16.);c+=b*uTint*g*1.7;c+=mix(uTint,vec3(1.),.2)*g*g*g*tr*.32;return c;}`;
  const VLEAF = `attribute vec2 a0;uniform mat4 uM,uVP;uniform float uMode,uS,uW,uH2,uZ,uZ0,uHh,uTh,uK,uMir;varying vec3 vP,vN;varying vec2 vUV;
    float sf(float u,float h){return h*(1.-exp(-u*13.));}
    void main(){float u=a0.x,v=a0.y;vec3 p,n;
      if(uMode<.5){float k=abs(uK)<.01?.01:uK,t=uTh;p=vec3((sin(t+k*u)-sin(t))/k*uW,(v-.5)*uHh,(cos(t)-cos(t+k*u))/k*uW+uZ);n=vec3(-sin(t+k*u),0.,cos(t+k*u));}
      else if(uMode<1.5){p=vec3(uS*u*uW,(v-.5)*uHh,uZ0+sf(u,uZ));n=normalize(vec3(-uS*uZ*13.*exp(-u*13.),0.,1.));}
      else if(uMode<2.5){p=vec3(uS*u*uW,uH2*uHh*.5,mix(uZ0,uZ0+sf(u,uZ),v));n=vec3(0.,uH2,0.);}
      else{p=vec3(uS*uW,(v-.5)*uHh,mix(uZ0,uZ0+uZ,u));n=vec3(uS,0.,0.);}
      vUV=vec2((uS<0.?1.-u:u),v);if(uMir<0.)vUV.x=1.-vUV.x;p.x*=uMir;n.x*=uMir;vP=p;vN=(uM*vec4(n,0.)).xyz;gl_Position=uVP*uM*vec4(p,1.);}`;
  const FLEAF = `varying vec3 vP,vN;varying vec2 vUV;uniform sampler2D uT;uniform float uMode,uTr;${LIT}
    void main(){vec3 b;if(uMode<1.5)b=texture2D(uT,vUV).rgb;else{float s=sin(vP.z*620.+sin(vP.y*9.+vP.x*7.)*.8);b=mix(vec3(.34,.27,.17),vec3(.86,.78,.6),.5+.5*s);}
      gl_FragColor=vec4(lit(b,vP,vN,uTr),1.);}`;
  const VBOX = `attribute vec3 a0,a1;attribute vec2 a2;uniform mat4 uM,uVP,uO;varying vec3 vP,vN,vO;varying vec2 vUV;void main(){vec4 p=uO*vec4(a0,1.);vP=p.xyz;vO=a1;vN=(uM*uO*vec4(a1,0.)).xyz;vUV=a2;gl_Position=uVP*uM*p;}`;
  const FBOX = `varying vec3 vP,vN,vO;varying vec2 vUV;uniform sampler2D uT;uniform float uTime;${LIT}
    void main(){vec3 b,N=normalize(vN);float sp=0.;if(vO.z>.5){b=texture2D(uT,vUV).rgb;float l=dot(b,vec3(.33));sp=smoothstep(.22,.7,l)*pow(max(0.,1.-abs(fract(vUV.x*.55+vUV.y*.4-uTime*.22)-.5)*7.),2.);}
      else if(vO.z<-.5){vec2 e=min(vUV,1.-vUV);float d=min(e.x*1.,e.y*1.5);b=mix(vec3(.05,.05,.1),vec3(.75,.55,.24),smoothstep(.045,.05,d)*(1.-smoothstep(.058,.063,d)));}
      else b=vec3(.62,.44,.18);vec3 c=lit(b,vP,vN,.12);c+=vec3(1.,.82,.5)*sp*uAmb*.75;gl_FragColor=vec4(c,1.);}`;
  const VBILL = `attribute vec2 a0;uniform mat4 uVP;uniform vec3 uC;uniform vec2 uSz,uOff;uniform vec4 uR;varying vec2 uv;void main(){uv=a0*.5+.5;vec2 q=mat2(uR.x,uR.y,-uR.y,uR.x)*(a0*uSz);vec4 p=uVP*vec4(uC,1.);p.xy+=(vec2(q.x/uR.z,q.y)*uR.w+uOff)*p.w;gl_Position=p;}`;
  const FADD = `varying vec2 uv;uniform sampler2D uT;uniform float uA;${HUE}void main(){gl_FragColor=vec4(hue(texture2D(uT,uv).r*uA),0.);}`;
  const FBG = `varying vec2 uv;uniform sampler2D uT,uN;uniform vec3 uTint,uDeep;uniform float uA,uE,uTime,uAsp,uTex,uCov;uniform vec2 uS;
    void main(){vec2 q=(uv-.5)*vec2(min(1.,uAsp/uCov),min(1.,uCov/uAsp))*.94+.5;vec3 c=uTex>.5?texture2D(uT,q).rgb*uA:vec3(.012,.014,.03);vec2 d=(uv-uS)*vec2(uAsp,1.);float r=length(d);
      float n=texture2D(uN,uv*vec2(1.6,.8)+vec2(uTime*.012,-uTime*.02)).r*texture2D(uN,uv*vec2(2.7,1.5)-vec2(uTime*.017,uTime*.01)).g;c+=(uTint*exp(-r*3.4)*.30+uDeep*(exp(-r*1.5)*.13+n*.34*exp(-r*.9)))*uE;c*=1.+.5*uE*exp(-r*2.);
      vec2 g=uv*vec2(uAsp,1.)*34.,f=fract(g)-.5,i=floor(g);float h=fract(sin(dot(i,vec2(12.98,78.23)))*43758.5),s=smoothstep(.09,.0,length(f+(h-.5)*.6))*step(.93,h)*(.5+.5*sin(uTime*(1.+h*3.)+h*40.))*smoothstep(.35,.8,uv.y);c+=vec3(.6,.75,1.)*s*.5;gl_FragColor=vec4(c,1.);}`;
  const FRAY = `varying vec2 uv;uniform sampler2D uN;uniform vec2 uS;uniform float uA,uTime,uAsp,uUp;${HUE}
    void main(){vec2 d=(uv-uS)*vec2(uAsp,1.);float r=length(d),a=atan(d.x,d.y);float n=texture2D(uN,vec2(a*.42+uTime*.021,uTime*.05)).r*texture2D(uN,vec2(a*.93-uTime*.033,.37+uTime*.03)).g*2.4;n=smoothstep(.34,1.05,n);float up=mix(1.,smoothstep(1.75,.15,abs(a)),uUp);
      float v=n*up*exp(-r*1.5)*smoothstep(.0,.1,r)+exp(-r*11.)*.5;gl_FragColor=vec4(hue(v*uA),0.);}`;
  const FPIL = `varying vec2 uv;uniform sampler2D uT,uN;uniform float uA,uTime,uTex,uRise;${HUE}
    void main(){float n=texture2D(uN,vec2(uv.x*1.3,uv.y*.55-uTime*.55)).r,m=texture2D(uN,vec2(uv.x*3.1+.3,uv.y*.9-uTime*1.1)).g;vec2 q=uv+vec2((n-.5)*.11*(.25+uv.y),0.);float x=(q.x-.5)*2.,sp=.10+.5*uv.y,core=exp(-x*x*(150.-90.*uv.y)),wide=exp(-x*x/(sp*sp*1.4));float v=core*(.75+.5*m)+wide*.34*smoothstep(.3,.95,n*.8+m*.5);for(int i=0;i<4;i++){float k=float(i)*1.5708+uv.y*7.5-uTime*4.2,xk=sin(k)*sp*.92,z=.35+.65*smoothstep(-1.,1.,cos(k));v+=z*(.0065+.004*uv.y)/(abs(x-xk)+.012)*exp(-abs(x-xk)*7.);}
      if(uTex>.5){float t=texture2D(uT,q).r;v=v*.16+pow(t,1.35)*(.42+1.05*m)+pow(texture2D(uT,vec2(1.-q.x,q.y)).r,2.)*n*.35;}v*=smoothstep(uRise,uRise-.22,uv.y+(n-.5)*.16)*smoothstep(1.,.8,uv.y)*smoothstep(0.,.13,uv.y);gl_FragColor=vec4(hue(v*uA*1.25),0.);}`;
  /** 書縫裡漏出來的一線光 */
  const FSEAM = `varying vec2 uv;uniform float uA,uTime;${HUE}void main(){float x=(uv.x-.5)*2.,y=uv.y*2.-1.,k=1.-y*y;float v=(exp(-x*x*900.)*1.6+exp(-abs(x)*13.)*.34)*k*(.8+.2*sin(uTime*37.+uv.y*9.));gl_FragColor=vec4(hue(v*uA),0.);}`;
  const FDRG = `varying vec2 uv;uniform sampler2D uT,uN;uniform float uA,uTime,uP,uWd;uniform vec3 uTint,uG1,uG2,uG3;
    /* 龍身從尾巴到頭是一條 S 形的路：每個點離哪一段最近，就排在那一段出現，看起來是一圈一圈盤上來 */
    vec2 sg(vec2 r,vec2 p,vec2 a,vec2 b,float s0,float s1){vec2 d=b-a;float k=clamp(dot(p-a,d)/dot(d,d),0.,1.),l=length(p-a-d*k);return l<r.x?vec2(l,mix(s0,s1,k)):r;}
    float way(vec2 u){vec2 p=vec2(u.x*.667,u.y),r=vec2(9.,0.);r=sg(r,p,vec2(.36,0.),vec2(.26,.16),0.,.10);r=sg(r,p,vec2(.26,.16),vec2(.44,.23),.10,.19);r=sg(r,p,vec2(.44,.23),vec2(.38,.34),.19,.27);r=sg(r,p,vec2(.38,.34),vec2(.16,.38),.27,.38);r=sg(r,p,vec2(.16,.38),vec2(.24,.47),.38,.45);
      r=sg(r,p,vec2(.24,.47),vec2(.49,.53),.45,.58);r=sg(r,p,vec2(.49,.53),vec2(.42,.62),.58,.66);r=sg(r,p,vec2(.42,.62),vec2(.20,.70),.66,.78);r=sg(r,p,vec2(.20,.70),vec2(.27,.80),.78,.86);r=sg(r,p,vec2(.27,.80),vec2(.36,.92),.86,1.);return r.y+min(r.x,.3)*.35;}
    void main(){float n=texture2D(uN,uv*vec2(1.2,1.6)-vec2(0.,uTime*.3)).r,m=texture2D(uN,uv*3.-vec2(0.,uTime*.7)).g;vec2 q=uv+vec2(sin(uv.y*6.5-uTime*3.4)*(.022+.05*uWd*(1.-uP))*(1.15-uv.y),(n-.5)*.014);
      float l=dot(texture2D(uT,q).rgb,vec3(.42,.44,.14)),e=uP*1.35-mix(uv.y,way(q),uWd)+(n-.5)*mix(.3,.10,uWd),on=smoothstep(0.,.1,e);l*=on*(.86+.32*m);
      vec3 c=mix(uG1,uG2,smoothstep(.12,.62,l));c=mix(c,uG3,smoothstep(.60,.92,l))*pow(l,.8)*1.18;c+=uG2*exp(-abs(e)*22.)*(l+.03)*2.2*step(uP,.995);gl_FragColor=vec4(c*uA,smoothstep(.02,.34,l)*uA*.96);}`;  const VDOT = `attribute vec4 a0;uniform mat4 uVP;uniform vec3 uC,uUpV;uniform float uTime,uK,uPx,uA,uT0,uSpd,uRad,uGly,uAsp;varying float vA,vG;varying vec2 vR;
    void main(){vec4 r=a0;vec4 c0=uVP*vec4(uC,1.);vec3 p;float a,s;
      if(uK<.5){float l=fract(r.x+uTime*(.10+.17*r.y)*uSpd),w=r.z*6.2832+l*(4.+5.*r.w)+uTime*.5,R=(.05+.95*pow(l,.75))*(.25+r.w)*uRad;p=uC+vec3(cos(w)*R,0.,sin(w)*R*.55)+uUpV*l*(2.1+1.4*r.y);a=smoothstep(0.,.07,l)*pow(1.-l,1.3);s=(2.+7.*r.y*r.y)*(1.2-.5*l);}
      else if(uK<1.5){float t=max(0.,uTime-uT0),v=(1.2+4.6*r.x*r.x)*uSpd;float th=r.y*6.2832,ph=acos(1.-1.55*r.z);vec3 d=vec3(sin(ph)*cos(th),cos(ph),sin(ph)*sin(th)*.8);p=uC+d*v*(1.-exp(-2.6*t))*.52-vec3(0.,.42*t*t,0.);a=step(.0001,t)*exp(-(1.1+1.7*r.w)*t);s=(2.5+8.*r.w*r.w);}
      else{float t=fract(r.x+uTime*1.5),R=(1.-t)*(1.1+2.*r.y);float th=r.z*6.2832+t*2.;p=uC+vec3(cos(th)*R*1.5,sin(th)*R*.8+.1,(r.w-.5)*1.2);a=smoothstep(0.,.3,t)*(1.-smoothstep(.86,1.,t));s=2.+4.*r.w;}
      vec4 q=uVP*vec4(p,1.);gl_Position=q;vA=a*uA;vG=floor(r.w*31.99);vec2 dd=q.xy/q.w-c0.xy/c0.w;dd.x*=uAsp;vR=dd/(length(dd)+1e-4);gl_PointSize=min(190.,(uGly>1.5?s*4.2:uGly>.5?s*2.2+9.:s)*uPx/q.w);}`;
  const FDOT = `varying float vA,vG;varying vec2 vR;uniform vec3 uTint;uniform float uGly;uniform sampler2D uT;void main(){vec2 d=gl_PointCoord-.5;float v;if(uGly>1.5){vec2 p=vec2(d.x,-d.y);float al=dot(p,vR),ac=p.x*vR.y-p.y*vR.x;v=exp(-ac*ac*2600.)*smoothstep(.5,.05,abs(al))*1.5+exp(-dot(d,d)*260.);}else if(uGly>.5){vec2 c=vec2(mod(vG,8.),floor(vG/8.));v=texture2D(uT,(c+gl_PointCoord)/vec2(8.,4.)).a;}else{float r=length(d)*2.;v=max(0.,1.-r);v=v*v*v*1.6+smoothstep(.34,.0,r);}gl_FragColor=vec4(mix(uTint,vec3(1.),uGly>1.5?.45:uGly>.5?.3:.6*smoothstep(.45,.1,length(d)))*v*vA,0.);}`;
  const VRING = `attribute vec2 a0;uniform mat4 uVP;uniform vec3 uC;uniform vec2 uR;uniform float uSz;varying vec2 uv;void main(){uv=a0*.5+.5;vec2 q=mat2(uR.x,uR.y,-uR.y,uR.x)*a0*uSz;gl_Position=uVP*vec4(uC+vec3(q.x,0.,q.y),1.);}`;
  const FRING = `varying vec2 uv;uniform sampler2D uT;uniform float uA,uTime,uW;${HUE}void main(){vec2 d=uv-.5;float r=length(d)*2.,a=atan(d.y,d.x),v=texture2D(uT,uv).r;float sw=pow(.5+.5*cos(a-uTime*1.7),8.);v*=.5+.6*sw;v+=exp(-pow((r-uW)*16.,2.))*1.4*step(.01,uW);v*=smoothstep(1.,.93,r);gl_FragColor=vec4(hue(v*uA),0.);}`;

  /* ---------- 還沒有圖的時候先自己畫 ---------- */
  const NAMES = '關羽張飛趙雲馬超黃忠魏延姜維諸葛亮劉備曹操司馬懿張遼典韋郭嘉夏侯惇孫權周瑜陸遜呂蒙甘寧太史慈孫策呂布貂蟬董卓華佗袁紹', CH32 = '將帥兵陣火雷風雲龍虎天地武謀忠義勇烈戰破殺劍戟弓馬旗鼓江山日月星';
  function art() {
    const has = k => ZL.art('gx', k), src = {};
    for (const k of ['cover', 'page', 'ring', 'burst', 'pillar', 'smoke', 'bolt', 'dragon', 'phoenix', 'stage']) src[k] = has(k) ? `assets/gx/${k}.webp` : null; if (!src.cover) src.cover = 'assets/ui/cardback.webp';
    return Promise.all(Object.keys(src).map(k => src[k] ? GL.load(src[k]).then(i => [k, i]) : [k, null])).then(l => Object.fromEntries(l));
  }
  function textures(im) {
    const T = {}, soft = (g, w, h, a) => { const r = g.createRadialGradient(w / 2, h / 2, w * .2, w / 2, h / 2, w * .8); r.addColorStop(0, 'rgba(60,35,10,0)'); r.addColorStop(1, `rgba(60,35,10,${a})`); g.fillStyle = r; g.fillRect(0, 0, w, h); };
    T.cover = GL.tex('cover', () => GL.paint(512, 768, (g, w, h) => { g.drawImage(im.cover, 0, 0, w, h); }));
    T.page = GL.tex('page', () => GL.paint(512, 768, (g, w, h) => { const ink = () => { g.fillStyle = 'rgba(38,20,8,.88)'; g.font = '46px Brush,serif'; g.textAlign = 'center'; let k = 0; for (let c = 0; c < 7; c++) for (let r = 0; r < 12; r++) g.fillText(NAMES[k++ % NAMES.length], 62 + c * 64.5, 96 + r * 57); }; if (im.page) { g.drawImage(im.page, 0, 0, w, h); ink(); return; } g.fillStyle = '#d9c79b'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60},${60 + Math.random() * 40},30,.05)`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 26, 1); } soft(g, w, h, .5); g.strokeStyle = 'rgba(120,40,20,.5)'; g.lineWidth = 2; g.strokeRect(30, 40, w - 60, h - 80); for (let c = 1; c < 7; c++) { g.beginPath(); g.moveTo(30 + c * 64.5, 40); g.lineTo(30 + c * 64.5, h - 40); g.stroke(); } ink(); }));
    T.glyph = GL.tex('glyph', () => GL.paint(1024, 512, g => { g.fillStyle = '#fff'; g.font = '108px Brush,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 32; i++) g.fillText(CH32[i], (i % 8) * 128 + 64, (i >> 3) * 128 + 68); }), { noflip: 1 });
    T.ring = GL.tex('ring', () => im.ring ? GL.paint(1024, 1024, (g, w, h) => g.drawImage(im.ring, 0, 0, w, h)) : GL.paint(1024, 1024, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.translate(512, 512); g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 12; for (const [r, l] of [[492, 5], [470, 2], [380, 3], [372, 1.5], [250, 2.5], [150, 3], [140, 1.5]]) { g.lineWidth = l; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } for (let i = 0; i < 72; i++) { g.save(); g.rotate(i * PI / 36); g.lineWidth = i % 9 ? 1.5 : 4; g.beginPath(); g.moveTo(0, -470); g.lineTo(0, i % 9 ? -454 : -436); g.stroke(); g.restore(); } const B = [7, 3, 5, 1, 6, 2, 4, 0]; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * PI / 4); g.lineWidth = 11; for (let k = 0; k < 3; k++) { const y = -352 + k * 26; g.beginPath(); if (B[i] >> k & 1) { g.moveTo(-52, y); g.lineTo(52, y); } else { g.moveTo(-52, y); g.lineTo(-10, y); g.moveTo(10, y); g.lineTo(52, y); } g.stroke(); } g.restore(); } g.fillStyle = '#fff'; g.font = '50px Brush,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 24; i++) { g.save(); g.rotate(i * PI / 12); g.fillText(CH32[i], 0, -424); g.restore(); } for (let i = 0; i < 16; i++) { g.save(); g.rotate(i * PI / 8); g.fillText(CH32[31 - i], 0, -200); g.restore(); } }));
    T.burst = GL.tex('burst', () => im.burst ? GL.paint(1024, 1024, (g, w, h) => g.drawImage(im.burst, 0, 0, w, h)) : GL.paint(512, 512, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.translate(256, 256); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 260; i++) { const a = Math.random() * 7, l = 60 + Math.pow(Math.random(), 2) * 196, s = Math.random() * 40, q = g.createLinearGradient(Math.cos(a) * s, Math.sin(a) * s, Math.cos(a) * l, Math.sin(a) * l); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = q; g.lineWidth = .5 + Math.random() * 2.6; g.beginPath(); g.moveTo(Math.cos(a) * s, Math.sin(a) * s); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.stroke(); } const r = g.createRadialGradient(0, 0, 0, 0, 0, 200); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.2, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-256, -256, 512, 512); }));
    for (const k of ['pillar', 'bolt', 'dragon', 'phoenix', 'stage', 'smoke']) T[k] = im[k] ? GL.tex(k, im[k]) : null; T.N = GL.noise(); T.stw = im.stage ? im.stage.naturalWidth / im.stage.naturalHeight : 1.5; return T;
  }

  /* ---------- 場景 ---------- */
  function scene(top, T, on) {
    const K = plan(top), P = { leaf: GL.prog('leaf', VLEAF, FLEAF), box: GL.prog('box', VBOX, FBOX), bg: GL.prog('sbg', GL.VQ, FBG), ray: GL.prog('ray', GL.VQ, FRAY), add: GL.prog('badd', VBILL, FADD), pil: GL.prog('pil', VBILL, FPIL), seam: GL.prog('seam', VBILL, FSEAM), drg: GL.prog('drg', VBILL, FDRG), dot: GL.prog('dot', VDOT, FDOT), ring: GL.prog('ringp', VRING, FRING) };
    const S = { K, top, flip: 0, back: 0, rot: 0, seed: Math.random() * 9 }, B = [[K.b3, 3, 1], [K.b4, 4, 1.35], [K.b5, 5, 1.9]].filter(x => x[0]);
    /** 光的顏色、強度、該不該收進去（下一次爆光之前先吸進書裡） */
    const light = t => {
      let c = COL[3], dp = DEEP[3], e = 0, s = 0, tb = -9, pw = 1; for (const [at, k, p] of B) if (t >= at) { c = COL[k]; dp = DEEP[k]; tb = at; pw = p; } const nx = B.find(x => t < x[0]);
      if (tb < 0) e = .5 * seg(t, .55, .95) * (.7 + .3 * Math.sin(t * 23)) + .5 * seg(t, K.open + .12, K.b3); else e = pw * (.86 + .5 * Math.exp(-(t - tb) * 3.2) + .06 * Math.sin(t * 9.) + .05 * Math.sin(t * 23.));
      if (nx && tb > 0) { const d = nx[1] === 5 ? .72 : .5; s = io(seg(t, nx[0] - d, nx[0] - .06)); e *= 1 - s * (nx[1] === 5 ? .97 : .88); c = mix3(c, COL[nx[1]], s * .75); dp = mix3(dp, DEEP[nx[1]], s * .75); } return { c, dp, e, s, tb, pw };
    };
    S.light = light;
    S.draw = (g, t, dt) => {
      const gl = g.gl, L = light(t), o = io(seg(t, K.open, K.open + .72)), late = t > K.out ? t - K.out : 0, calm = io(seg(late, 0, .9)), since = t - L.tb, hit = L.tb > 0 ? Math.exp(-since * 6.5) * L.pw : 0;
      S.flip += dt * (t < K.open + .1 ? 0 : (1.25 + 2.6 * L.s + 2.2 * (L.tb > 0 ? Math.exp(-since * 2.2) : 0)) * (1 - .8 * calm)); S.rot += dt * (.22 + 1.6 * L.s + .9 * hit);
      // 鏡頭：開書時靠近、吸光時再壓近、爆光時往後彈
      const shk = hit * .035, zz = mix(5.0, 4.15, io(seg(t, 0, 1.5))) - .85 * L.s + .55 * hit * .4 + calm * .9, eye = [Math.sin(t * 9.1) * shk + Math.sin(t * .5) * .06, .62 + Math.cos(t * 7.7) * shk + .16 * L.s * -1 + calm * .35, zz], at = [0, .22 - .22 * L.s + calm * .5, 0], VP = M.mul(M.persp(.66, g.asp, .1, 40), M.look(eye, at, [0, 1, 0]));
      const drop = outC(seg(t, 0, K.land)), by = mix(1.9, mix(-.10, -.42, o), drop) + Math.sin(t * 1.7) * .02 - .10 * L.s - calm * .32 + hit * -.05, tilt = mix(.32, .98, io(seg(t, K.open - .25, K.open + .75))), yaw = mix(-1.15, 0, outC(seg(t, 0, .95))), trem = (seg(t, .62, K.open) * (1 - o) * .012 + L.s * .014) * Math.sin(t * 71), sc = 1.16;
      const BM = M.all(M.t(trem, by, 0), M.rx(-tilt), M.ry(yaw), M.rz(trem * 1.5 + mix(.1, 0, drop)), M.s(sc, sc, sc), M.t(.5 * W * (1 - o), 0, -TH * .5)), nrm = [0, Math.sin(tilt), Math.cos(tilt)], cen = M.pt(BM, [0, 0, .14]), sp = M.pt(VP, cen), S2 = S.at = [sp[0] * .5 + .5, sp[1] * .5 + .5];
      const beast = K.b5 && t > K.b5 ? io(seg(t - K.b5, .28, .75)) : 0, E = L.e * (1 - .45 * calm) * (K.b5 && t > K.b5 ? 1 - .42 * io(seg(t - K.b5, .25, .8)) : 1), tint = L.c, uDeep = L.dp, Q = g.quad(), day = cl(t / .5, 0, 1);
      // 背景
      gl.disable(gl.DEPTH_TEST); g.blend(0); g.use(P.bg, { uT: T.stage || T.N, uN: T.N, uTint: tint, uDeep, uA: .62 * day * (1 - .6 * L.s), uE: E * .9, uTime: t + S.seed, uAsp: g.asp, uTex: T.stage ? 1 : 0, uS: S2, uCov: T.stw }); g.draw(Q);
      // 地上的陣
      g.blend('add'); const fy = by - .62, ra = (.10 * seg(t, .5, 1) + .62 * cl(E, 0, 1.6)) * (1 - .3 * calm), wv = L.tb > 0 ? seg(since, 0, .7) : 0, R1 = 1.9 + .5 * io(seg(t, K.b3 - .1, K.b3 + .5)) + .25 * hit;
      for (const [k, a, z] of [[1, 1, 1], [-.55, .42, 1.62]]) g.use(P.ring, { uVP: VP, uT: T.ring, uC: [0, fy, 0], uR: [Math.cos(S.rot * k), Math.sin(S.rot * k)], uSz: R1 * z, uTint: tint, uDeep, uA: ra * a, uTime: t, uW: wv > 0 && wv < 1 ? wv : 0 }), g.draw(Q);
      // 書
      g.blend(0); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); const lg = { uM: BM, uVP: VP, uTint: tint, uE: Math.min(1.5, E) * (.35 + .65 * o) * (1 - .45 * beast), uAmb: (mix(1.75, .95, o) - .35 * calm) * day * (1 - .55 * L.s), uL: [.35, .72, .6], uTime: t }, th = PI * .992 * o, f = .5 * io(seg(t, K.open + .1, K.open + 1.3)), hinge = mix(TH + .035, .0, o);
      const box = (m, tx) => { g.use(P.box, Object.assign(lg, { uO: m, uT: tx })); g.draw(g.cube()); }, mir = -1;
      box(M.all(M.t(mir * W * .515, 0, -.012), M.s(W * 1.05, BH * 1.045, -.034)), T.cover);      // 封底（花紋朝下）
      box(M.all(M.t(0, 0, hinge), M.ry(mir * -th), M.t(mir * W * .515, 0, .012), M.s(W * 1.05, BH * 1.045, .034)), T.cover);      // 封面
      box(M.all(M.t(mir * -.012 * (1 - o), 0, TH * .5 * (1 - o) - .02 * o), M.ry(PI / 2 * (1 - o)), M.s(TH + .1, BH * 1.045, .03)), T.cover);
      const pg = (mode, s, z, x) => { g.use(P.leaf, Object.assign(lg, { uMode: mode, uS: s, uW: W * .985, uHh: BH, uZ: z, uZ0: .006, uH2: 1, uTh: 0, uK: 0, uMir: mir, uT: T.page, uTr: .5 }, x)); }, stack = (s, z) => { if (z < .004) return; pg(1, s, z); g.draw(g.grid(26, 1)); for (const y of [-1, 1]) { pg(2, s, z, { uH2: y }); g.draw(g.grid(26, 1)); } pg(3, s, z); g.draw(g.grid(1, 1)); };
      stack(1, TH * (1 - f)); if (o > .5) stack(-1, TH * f);
      // 一直在翻的書頁：邊緣會被風往後拖
      if (o > .2) for (let i = 0; i < LEAF; i++) { const x = (S.flip + i / LEAF) % 1, a = io(x) * PI * .97 + .045, show = i / LEAF < seg(t, K.open + .15, K.open + .7) * 1.05; if (!show || a > th + .1) continue; const z = mix(TH * (1 - f), TH * f, x) * .5 + .02; pg(0, 1, z, { uTh: a + .55 * Math.sin(x * PI), uK: -1.5 * Math.sin(x * PI) * (.8 + .5 * Math.sin(i * 2.3)), uTr: .75 }); g.draw(g.grid(14, 1)); }
      // 光
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); g.blend('add'); const bill = (p, pos, w, h, r, u) => { g.use(p, Object.assign({ uOff: [0, 0], uDeep, uVP: VP, uC: pos, uSz: [w * 2, h * 2], uR: [Math.cos(r), Math.sin(r), g.asp, .5] }, u)); g.draw(Q); };
      g.use(P.ray, { uN: T.N, uS: S2, uTint: tint, uDeep, uA: cl(E, 0, 2) * (.62 + .5 * hit) * (.25 + .75 * o), uTime: t + S.seed, uAsp: g.asp, uUp: .75 }); g.draw(Q);
      const pr = L.tb > 0 ? outC(seg(since, 0, .34)) * 1.25 : 0, pil = pr * (1 - L.s) * (1 - .72 * calm) * (1 - .8 * beast * (1 - calm)); if (pil > .01) { const lo = M.pt(VP, M.pt(BM, [0, -BH * .40, .10]))[1], hh = (1.75 - lo) / 2; bill(P.pil, cen, .46 + .14 * L.pw, hh, 0, { uOff: [0, lo + hh - sp[1]], uT: T.pillar || T.N, uTex: T.pillar ? 1 : 0, uN: T.N, uTint: tint, uA: pil * (.55 + .20 * L.pw), uTime: t, uRise: pr * 1.25 }); }
      { const a = M.pt(VP, M.pt(BM, [0, -BH * .5, .08])), b = M.pt(VP, M.pt(BM, [0, BH * .5, .08])), k = o * Math.max(L.s, t < K.b3 ? seg(t, K.open + .1, K.b3) : 0); if (k > .01) bill(P.seam, cen, .30, (b[1] - a[1]) * .5, 0, { uOff: [0, (a[1] + b[1]) / 2 - sp[1]], uA: k * 1.5, uTime: t }); }
      if (L.tb > 0 && since < .75) { const k = outC(seg(since, 0, .75)); bill(P.add, cen, .25 + .95 * k * L.pw ** .6, .25 + .95 * k * L.pw ** .6, S.seed + since * .5, { uT: T.burst, uTint: tint, uA: 1.15 * (1 - k) * L.pw ** .4 }); }
      if (T.bolt && (L.s > .1 || (L.tb === K.b4 && since < .8))) { const w = Math.floor(t * 15), h = Math.abs(Math.sin(w * 12.9)) > .45 ? 1 : 0; if (h) bill(P.add, cen, .42 + .12 * Math.sin(w), .42 + .12 * Math.sin(w), w * 1.7, { uT: T.bolt, uTint: mix3(tint, [1, 1, 1], .3), uA: 1.1 * (L.s > .1 ? L.s : 1 - since / .8) }); }
      const bird = S.sign === 'phoenix' && !!T.phoenix, dg = bird ? T.phoenix : T.dragon; if (K.b5 && dg && t > K.b5 + .12) { const u = t - K.b5 - .12, a = seg(u, 0, .2) * (1 - seg(t, K.out - .05, K.out)), go = io(seg(t, K.out - .42, K.out)), up = outC(seg(u, 0, 1.25)), h = mix(.95, 1.24, up) * (1 + .8 * go); if (a > .01) { g.blend('over'); bill(P.drg, cen, h * .667, h, .03 * Math.sin(t * 2.1), { uG1: bird ? [.62, .04, .02] : [.62, .20, .02], uG2: bird ? [1, .36, .06] : [1, .58, .12], uG3: bird ? [1, .84, .42] : [1, .92, .62], uWd: bird ? 0 : 1, uOff: [0, mix(bird ? -1.35 : -.62, -.22, up) - sp[1] - .12 * go], uT: dg, uN: T.N, uA: a, uTime: t, uP: bird ? outC(seg(u, 0, .85)) : io(seg(u, 0, 1.35)) * .35 + seg(u, 0, 1.35) * .65, uTint: COL[5] }); g.blend('add'); } }
      const px = g.H / 330, dots = (n, u) => { g.use(P.dot, Object.assign({ uVP: VP, uC: cen, uUpV: [0, 1, 0], uTime: t + S.seed, uPx: px * 4.2, uTint: tint, uAsp: g.asp, uT: T.glyph, uGly: 0, uT0: 0, uSpd: 1, uRad: 1, uK: 0, uA: 1 }, u)); g.draw(g.dots(n)); };
      const low = ZL.SET.fx === 'low' ? .4 : 1; dots(Math.round(420 * low), { uA: cl(E, .06, 1.5) * .95 * (1 - L.s), uRad: 1.35 + .5 * calm, uSpd: 1 + .5 * hit }); if (L.s > .02) dots(Math.round(300 * low), { uK: 2, uGly: 2, uA: L.s * .9, uTint: mix3(tint, [1, 1, 1], .25) });
      if (o > .4) dots(54, { uA: cl(E, 0, 1.3) * 1.5 * (1 - L.s) * (1 - .55 * calm) * (1 - beast * (1 - calm)), uGly: 1, uRad: 1.1, uSpd: .8 });
      for (const [b, k, p] of B) if (t >= b && t < b + 2.4) dots(Math.round((k === 5 ? 620 : 360) * low), { uK: 1, uGly: 2, uTime: t, uT0: b, uA: 1.1, uSpd: .75 + .38 * p, uTint: COL[k] });
      gl.depthMask(true); const wh = t < K.out ? Math.pow(seg(t, K.out - .34, K.out), 2.2) : Math.exp(-late * 4.2);
      return { aa: 1, c: S2, bloom: (.72 + .35 * hit) * (1 - .55 * beast * (1 - calm)), th: .5, zoom: .16 * hit + .20 * wh * (t < K.out ? 1 : 0), ab: 0, vig: .95 + .5 * L.s - .45 * beast, flash: cl(.95 * hit, 0, 2), white: cl((L.tb > 0 ? .55 * L.pw * Math.exp(-since * 26) : 0) + wh, 0, 1), fc: mix3(tint, [1, 1, 1], .15), sat: 1.12, dim: 1 - .34 * calm };
    };
    /* 聲音和震動：到了那個時間點就觸發一次 */
    S.cues = [[.02, () => SFX.whoosh(.7)], [K.land - .08, () => { SFX.drum(); FX.shake = 5; }], [.8, () => SFX.drum()], [K.open, () => { SFX.whoosh(.6); SFX.gong(); }]].concat(...B.map(([b, k]) => [[b - (k === 5 ? .72 : .5), () => { if (k > 3) SFX.whoosh(.55); }], [b - .3, () => { if (k > 3) SFX.drum(); }], [b, () => { SFX.boom(); SFX.chime(k); FX.shake = [0, 0, 0, 10, 18, 30][k]; if (k === 5) { SFX.gong(); setTimeout(() => SFX.gong(), 260); } if (navigator.vibrate) navigator.vibrate(k === 5 ? [60, 40, 120] : 40); }]]), [[K.out - .3, () => SFX.whoosh(.35)]]).sort((a, b) => a[0] - b[0]);
    return S;
  }

  /* ---------- 對外 ---------- */
  let made = null;
  ZL.Summon = function (host, top, o) {
    o = o || {}; if (!GL.ok()) return null; let fin, S = null, i = 0, dead = false, skip = false, timer = 0; const done = new Promise(r => { fin = r; }), api = { done, ready: null, get scene() { return S; } };
    api.hurry = () => { if (skip) return; skip = true; if (S && GL.on(S) && GL.t < S.K.out) GL.seek(S.K.out); if (fin) { fin(); fin = null; } };
    /** 畫布被登場借走了，回來繼續 */
    api.back = () => { if (S && !dead && GL.mount(host, S, S.K.out + 4)) host.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' }); };
    api.end = () => { dead = true; clearInterval(timer); api.hurry(); if (S) GL.stop(S); };
    api.ready = (made || (made = art())).then(async im => {
      if (document.fonts) await document.fonts.load('60px Brush', CH32).catch(() => {}); if (dead) return false; let T; try { T = textures(im); S = scene(top, T); } catch (e) { console.warn('summon', e.message); api.hurry(); return false; }
      S.sign = o.sign; if (!GL.mount(host, S, o.at || 0)) { api.hurry(); return false; } while (i < S.cues.length && S.cues[i][0] < (o.at || 0)) i++; if (o.film) return true;
      timer = setInterval(() => { const t = GL.t; if (skip) { clearInterval(timer); return; } while (i < S.cues.length && S.cues[i][0] <= t) S.cues[i++][1](); if (t >= S.K.out && fin) { fin(); fin = null; clearInterval(timer); } }, 16); return true;
    });
    return api;
  };
  /** 打開招募頁就先把圖和字讀好、著色器編好，按下去不用等、中間也不會頓 */
  let warmed = false;
  ZL.Summon.warm = async () => { if (warmed || !GL.ok()) return; warmed = true; const T = await ZL.Summon.kit(), k = plan(5); if (!await GL.warm(scene(5, T), [.4, 1.3, k.b3 + .05, k.b4 - .1, k.b5 + .1]) || !await ZL.Burst.warm(T)) warmed = false; };
  /** 登場（burst.js）也用同一套貼圖和粒子 */
  ZL.Summon.kit = async () => { if (!GL.ok()) return null; if (!made) made = art(); const im = await made; if (document.fonts) await document.fonts.load('60px Brush', CH32).catch(() => {}); return Object.assign(textures(im), { P: { dot: GL.prog('dot', VDOT, FDOT) } }); };
  ZL.Summon.COL = COL; ZL.Summon.plan = plan; ZL.Summon.HUE = HUE;
})();
