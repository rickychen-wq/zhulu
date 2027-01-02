/* 立體戰場（WebGL2，不用任何外部套件）。兵是自己捏的模型＋骨架動畫，一種模型一次畫完；地面和遠景是把戰場圖投影到立體空間上。
 * ZL.Field.make(畫布, { base 素材路徑 }) → 引擎 */
(function () {
  'use strict';
  const ZL = window.ZL || (window.ZL = {}), TAU = Math.PI * 2;
  /* ---------- 矩陣（直行優先） ---------- */
  const mul = (a, b, o) => { o = o || new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; };
  const persp = (fov, asp, n, f) => { const k = 1 / Math.tan(fov / 2); return [k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const look = (e, c, roll) => { const z = nrm(sub(e, c)); let s = nrm(crs([Math.sin(roll || 0), Math.cos(roll || 0), 0], z)); const u = crs(z, s); return [s[0], u[0], z[0], 0, s[1], u[1], z[1], 0, s[2], u[2], z[2], 0, -dot(s, e), -dot(u, e), -dot(z, e), 1]; };

  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp isampler2D;\n';
  /* ---------- 兵 ---------- */
  const PAL = [[.80, .55, .40], [1, 1, 1], [.5, .5, .5], [1, 1, 1], [.5, .5, .5], [.20, .115, .066], [.74, .77, .82], [.95, .66, .24], [.05, .043, .042], [.27, .155, .08], [1, 1, 1], [.3, .3, .3], [.74, .07, .05], [.92, .89, .80], [1, 1, 1], [.10, .095, .10]], SPEC = [.1, .06, .06, .62, .5, .16, 1.15, 1.0, .3, .1, .16, .1, .08, .08, .1, .05];
  const SKIN = `uniform isampler2D an;
    vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
    void bone(int b,int ra,int rb,float k,out vec4 q,out vec3 t,out float s){vec4 q0=vec4(texelFetch(an,ivec2(b*2,ra),0))/32000.,q1=vec4(texelFetch(an,ivec2(b*2,rb),0))/32000.;vec3 t0=vec3(texelFetch(an,ivec2(b*2+1,ra),0).xyz)/4096.,t1=vec3(texelFetch(an,ivec2(b*2+1,rb),0).xyz)/4096.;if(dot(q0,q1)<0.)q1=-q1;q=mix(q0,q1,k);s=step(.5,dot(q,q));q=normalize(q+vec4(0.,0.,0.,1e-6));t=mix(t0,t1,k);}
    `;
  const AVS = HEAD + `layout(location=0)in vec4 aP;layout(location=1)in vec4 aN;layout(location=2)in uvec4 aB;layout(location=3)in vec2 aU;layout(location=4)in vec4 iP;layout(location=5)in vec4 iA;layout(location=6)in vec4 iQ;layout(location=7)in vec4 i1;layout(location=8)in vec4 i2;layout(location=9)in vec4 i3;layout(location=10)in vec4 i4;
    uniform mat4 VP;uniform vec3 pal[16];uniform float spc[16];uniform vec3 SL;uniform float shadow;${SKIN}
    out vec3 vN;out vec3 vW;out vec3 vC;out vec4 vM;out vec3 vU;out vec2 vF;
    void main(){int ra=int(iA.x),rb=int(iA.y);vec4 q0,q1;vec3 t0,t1;float s0,s1;bone(int(aB.x),ra,rb,iA.z,q0,t0,s0);vec3 p=aP.xyz*4.,n=aN.xyz;vec3 P=rot(q0,p)*s0+t0,N=rot(q0,n);if(aP.w<.999){bone(int(aB.y),ra,rb,iA.z,q1,t1,s1);P=mix(rot(q1,p)*s1+t1,P,aP.w);N=mix(rot(q1,n),N,aP.w);}
      if(iQ.x!=0.||iQ.y!=0.){float c=cos(iQ.x),s=sin(iQ.x);P.y-=.95;P=vec3(P.x*c-P.y*s,P.x*s+P.y*c,P.z);N=vec3(N.x*c-N.y*s,N.x*s+N.y*c,N.z);c=cos(iQ.y);s=sin(iQ.y);P=vec3(P.x,P.y*c-P.z*s,P.y*s+P.z*c);N=vec3(N.x,N.y*c-N.z*s,N.y*s+N.z*c);P.y+=.95;}
      float c=cos(iA.w),s=sin(iA.w);P=vec3(P.x*c+P.z*s,P.y,-P.x*s+P.z*c)*iP.w;N=vec3(N.x*c+N.z*s,N.y,-N.x*s+N.z*c);float ly=P.y;P+=iP.xyz;vN=N;vW=P;int m=int(aB.z);
      vec3 k=pal[m];if(m==1)k=i1.rgb;else if(m==2)k=i1.rgb*.42;else if(m==3)k=i2.rgb;else if(m==4)k=i2.rgb*.42;else if(m==10)k=i3.rgb;else if(m==11)k=i3.rgb*.2+.012;else if(m==14)k=i4.rgb;
      vC=k;vM=vec4(max(aN.w,0.),spc[m]*(m==3||m==4?.4+i2.a*1.2:1.),float(aB.w),iQ.z);vU=vec3(aU*32.,ly);vF=vec2(iQ.w,i1.a);
      if(shadow>.5){float h=max(P.y,0.);P=vec3(P.x-SL.x/SL.y*h,.012,P.z-SL.z/SL.y*h);}gl_Position=VP*vec4(P,1.);}`;
  const LIT = `uniform vec3 cam,SL,sunC,skyC,gndC,fogC,rimC;uniform vec2 fog;
    vec3 fogged(vec3 c,vec3 w){float d=length(w-cam);return mix(c,fogC,clamp((d-fog.x)*fog.y,0.,.86));}
    vec3 tone(vec3 c){c*=1.02;return pow(clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.),vec3(1./2.2));}
    `;
  const AFS = HEAD + `in vec3 vN;in vec3 vW;in vec3 vC;in vec4 vM;in vec3 vU;in vec2 vF;out vec4 o;uniform float shadow;uniform float shA;${LIT}
    float hs(vec2 p){ivec2 q=ivec2(p)&3;int i=q.x+q.y*4;const float B[16]=float[16](.03,.53,.16,.66,.78,.28,.91,.41,.22,.72,.09,.59,.97,.47,.84,.34);return B[i];}
    void main(){if(vF.x>0.&&hs(gl_FragCoord.xy)<vF.x)discard;if(shadow>.5){o=vec4(0.,0.,0.,shA*(1.-vF.x));return;}
      vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(cam-vW),c=vC*vC*(.55+.45*vC);float ao=vM.x,sp=vM.y;int pt=int(vM.z+.5);vec2 u=vU.xy;
      if(pt==1){vec2 fw=fwidth(u);float f=clamp(1.-max(fw.x,fw.y)*1.15,0.,1.);float r=floor(u.y);vec2 q=vec2(fract(u.x+.5*mod(r,2.)),fract(u.y));float e=smoothstep(.5,.40,abs(q.x-.5))*smoothstep(.0,.2,q.y),g=.62+.55*q.y;c*=mix(1.,mix(.30,g*1.12,e),f);sp*=mix(1.,e*(.5+q.y),f);N=normalize(N+f*.35*vec3((q.x-.5)*-V.z,.5-q.y,(q.x-.5)*V.x));}
      else if(pt==2){c*=.80+.30*smoothstep(-.6,1.,sin(u.x*52.+sin(u.y*5.)*1.2));}
      else if(pt==3){c*=.88+.2*sin(u.x*41.+u.y*3.);}
      float nl=dot(N,SL),w=clamp((nl+.18)/1.18,0.,1.),hy=N.y*.5+.5;vec3 amb=mix(gndC,skyC,hy)*(.25+.75*ao);float front=clamp(dot(N,V),0.,1.);
      vec3 col=c*(amb+sunC*w*w*(.45+.55*ao)+(skyC*.5+sunC*.085)*front*ao);vec3 H=normalize(SL+V);float ns=max(dot(N,H),0.);col+=sunC*sp*(pow(ns,34.)*1.5+pow(ns,7.)*.18)*step(-.1,nl)*ao;
      float fr=pow(1.-front,2.6),bk=clamp(dot(-V,SL)*.6+.62,0.,1.);col+=rimC*fr*bk*(.35+.65*ao)*(.35+.65*hy)*(.5+sp*.5);
      col+=c*sp*skyC*.35*pow(front,3.);col*=mix(.72,1.,smoothstep(0.,1.15,vU.z));col+=vec3(1.9,1.35,.85)*clamp(vM.w,0.,1.)*(.10+.9*fr);
      o=vec4(tone(fogged(col,vW)),1.);}`;

  /* ---------- 戰場圖投影到地面和遠景：PV＝畫這張圖的假想鏡頭 ---------- */
  const GVS = HEAD + `layout(location=0)in vec2 a;uniform mat4 VP;uniform float wall;uniform vec4 box;out vec3 vW;void main(){vec3 p=wall>.5?vec3(mix(box.x,box.y,a.x),mix(-1.5,box.w,a.y),box.z):vec3(mix(box.x,box.y,a.x),0.,mix(box.z,box.w,a.y*a.y));vW=p;gl_Position=VP*vec4(p,1.);}`;
  const GFS = HEAD + `in vec3 vW;out vec4 o;uniform sampler2D tx,nz;uniform mat4 PV;uniform float wall,T;uniform vec3 tint;uniform vec4 hz;${LIT}
    void main(){vec4 q=PV*vec4(vW,1.);vec2 uv=q.xy/max(q.w,.05)*.5+.5;uv.y=1.-uv.y;if(q.w<.05)uv=vec2(.5,1.);
      if(wall>.5&&uv.y<hz.x-.03){float k=smoothstep(hz.x-.03,hz.x-.2,uv.y);uv+=k*vec2(.0035*sin(T*.13+uv.y*9.),.0016*sin(T*.17+uv.x*7.));}
      vec3 c=texture(tx,uv).rgb;if(wall<.5){float d=length(vW.xz-cam.xz),n=texture(nz,vW.xz*.31).r*.6+texture(nz,vW.xz*1.27).g*.4,near=1.-smoothstep(5.,24.,d);c*=mix(1.,.72+.56*n,near*.8);float big=texture(nz,vW.xz*.021).b;c*=.88+.24*big;}
      c*=tint;o=vec4(c,1.);}`;
  /* ---------- 軍旗：頂點自己飄 ---------- */
  const FVS = HEAD + `layout(location=0)in vec2 a;layout(location=1)in vec4 f0;layout(location=2)in vec4 f1;layout(location=3)in vec4 f2;uniform mat4 VP;uniform float T;uniform vec3 SL;uniform float shadow;out vec2 vU;out vec3 vW;out vec3 vN;out float vF;
    vec3 P(vec2 g){float u=g.x,ph=f1.w,w=T*(3.1+f2.w*3.4)+ph;float am=(.10+.17*u)*(.55+f2.w*.75);float z=sin(u*5.2-w)*am*u*1.35+sin(u*9.-w*1.7+g.y*2.)*.035*u;float dr=(1.-f2.w)*.34*u*u;return f0.xyz+vec3(-u*f1.x*(1.-.10*u*u*(1.-f2.w)),-g.y*f1.y-dr+sin(u*4.-w+1.)*.03*u,z+f1.z*u);}
    void main(){vec3 p=P(a),px=P(a+vec2(.03,0.)),py=P(a+vec2(0.,.03));vN=normalize(cross(px-p,py-p));vU=vec2(mix(f2.x,f2.y,1.-a.x),(f2.z+a.y*.992+.004)*.5);vW=p;vF=f0.w;if(shadow>.5){p=vec3(p.x-SL.x/SL.y*p.y,.012,p.z-SL.z/SL.y*p.y);}gl_Position=VP*vec4(p,1.);}`;
  const FFS = HEAD + `in vec2 vU;in vec3 vW;in vec3 vN;in float vF;out vec4 o;uniform sampler2D tx;uniform float shadow,shA;${LIT}
    float hs(vec2 p){ivec2 q=ivec2(p)&3;int i=q.x+q.y*4;const float B[16]=float[16](.03,.53,.16,.66,.78,.28,.91,.41,.22,.72,.09,.59,.97,.47,.84,.34);return B[i];}
    void main(){vec4 t=texture(tx,vU);if(t.a<.5||hs(gl_FragCoord.xy)>vF)discard;if(shadow>.5){o=vec4(0.,0.,0.,shA*vF);return;}vec3 N=normalize(vN),V=normalize(cam-vW);if(dot(N,V)<0.)N=-N;vec3 c=t.rgb*t.rgb;float nl=dot(N,SL),w=clamp((nl+.3)/1.3,0.,1.),tr=clamp(dot(-V,SL)*.5+.5,0.,1.);vec3 col=c*(mix(gndC,skyC,N.y*.5+.5)*1.35+sunC*w*w*.8+sunC*tr*.42+skyC*.5*max(dot(N,V),0.));col+=rimC*pow(1.-max(dot(N,V),0.),3.)*.25;o=vec4(tone(fogged(col,vW)),1.);}`;
  /* ---------- 煙塵、火星、光：面向鏡頭的小方塊，顏色已乘透明度（透明度給 0 就是發光） ---------- */
  const PVS = HEAD + `layout(location=0)in vec2 a;layout(location=1)in vec4 p0;layout(location=2)in vec4 p1;layout(location=3)in vec4 p2;layout(location=4)in vec4 p3;uniform mat4 VP;uniform vec3 R,U;out vec2 vU;out vec4 vC;out float vY;
    void main(){vec2 g=(a-.5)*2.;vec3 p=p0.xyz;float s=p0.w;if(p2.x==0.&&p2.y==0.&&p2.z==0.){float c=cos(p1.x),n=sin(p1.x);g=vec2(g.x*c-g.y*n,g.x*n+g.y*c);p+=R*g.x*s*p1.w+U*g.y*s;}else if(p2.w<0.){float c=cos(p1.x),n=sin(p1.x);g=vec2(g.x*c-g.y*n,g.x*n+g.y*c);p+=vec3(g.x*s*p1.w,0.,g.y*s);}else{vec3 d=p2.xyz;vec4 A=VP*vec4(p,1.),B=VP*vec4(p+d*.2,1.);vec2 q=normalize(B.xy/B.w-A.xy/A.w+1e-6);vec3 al=normalize(d),sd=normalize(R*-q.y+U*q.x);p+=al*g.x*p2.w+sd*g.y*s;}
      float c=p1.y;vU=(vec2(mod(c,8.),floor(c/8.))+vec2(a.x,1.-a.y)*.98+.01)/8.;vC=p3;vY=p.y;gl_Position=VP*vec4(p,1.);}`;
  const PFS = HEAD + `in vec2 vU;in vec4 vC;in float vY;out vec4 o;uniform sampler2D tx;uniform float soft;void main(){float a=texture(tx,vU).r;a*=mix(1.,smoothstep(-.05,.28,vY),soft);o=vec4(vC.rgb*a,vC.a*a);}`;
  function make(cv, opt) {
    opt = opt || {}; const gl = cv.getContext('webgl2', { alpha: false, antialias: opt.aa !== false, depth: true, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep }); if (!gl) return null;
    const E = { gl, W: 0, H: 0, stats: { tri: 0, call: 0 } }, compile = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) + s.split('\n').slice(0, 3).join('\n')); return x; };
    const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type }; } return { p, u }; };
    let cur = null; const use = (P, o) => { if (cur !== P) { gl.useProgram(P.p); cur = P; } let un = 0; for (const k in o) { const u = P.u[k], v = o[k]; if (!u || v == null) continue; switch (u.t) { case gl.SAMPLER_2D: case gl.INT_SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.l, un++); break; case gl.FLOAT: v.length ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); } } };
    E.prog = prog; E.use = use; let army = null, PA = null; const groups = new Map(), ST = 64;
    /* 光線設定：每種地形換一套 */
    E.env = { SL: nrm([-.42, .5, -.76]), sunC: [2.6, 1.62, .86], skyC: [.34, .33, .42], gndC: [.16, .10, .07], rimC: [2.4, 1.35, .62], fogC: [.36, .19, .12], fog: [22, .012] };
    E.cam = { e: [0, 5, 18], c: [0, 1, 0], fov: .6, roll: 0 }; E.VP = new Float32Array(16);
    E.load = async src => {
      const d = typeof src === 'string' ? await (await fetch(src)).json() : src, bin = s => { const a = atob(s), b = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) b[i] = a.charCodeAt(i); return b.buffer; }; const vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, bin(d.v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bin(d.i), gl.STATIC_DRAW);
      /* 動作放進整數貼圖：一根骨頭兩格（旋轉、位移），一個影格一行 */
      const A = new Int16Array(bin(d.a)), wd = d.nb * 2, T = new Int16Array(wd * d.rows * 4); let o = 0; for (const k in d.clips) { const c = d.clips[k], n = c[1] + (c[3] ? 1 : 0), nb = c[5]; for (let i = 0; i < n; i++) for (let b = 0; b < nb; b++) { const q = ((c[0] + i) * wd + b * 2) * 4; for (let j = 0; j < 4; j++) T[q + j] = A[o++]; for (let j = 0; j < 3; j++) T[q + 4 + j] = A[o++]; } }
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16I, wd, d.rows, 0, gl.RGBA_INTEGER, gl.SHORT, T); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      army = { clips: d.clips, meshes: d.meshes, vb, ib, an: t, rows: d.rows }; PA = prog(AVS, AFS); E.clips = d.clips; E.has = k => !!d.meshes[k]; return E;
    };
    /** 一種模型一組：畫的時候一次畫完 */
    const group = (k, sh) => { const id = sh ? k + '#' : k; let g = groups.get(id); if (!g) { const m = army.meshes[k]; if (!m) throw new Error('沒有模型 ' + k); g = { n: 0, sh: !!sh, cap: 0, m, vao: gl.createVertexArray(), ib: gl.createBuffer(), f: null, u: null }; groups.set(id, g); grow(g, 8); } return g; };
    function grow(g, cap) {
      const b = new ArrayBuffer(cap * ST), f = new Float32Array(b), u = new Uint8Array(b); if (g.f) f.set(g.f); g.f = f; g.u = u; g.cap = cap; gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, army.vb); const o = g.m[2] * 20; gl.vertexAttribPointer(0, 4, gl.SHORT, true, 20, o); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, o + 8); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 20, o + 12); gl.vertexAttribPointer(3, 2, gl.SHORT, true, 20, o + 16); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, army.ib);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.ib); gl.bufferData(gl.ARRAY_BUFFER, cap * ST, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, ST, i * 16); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(7 + i, 4, gl.UNSIGNED_BYTE, true, ST, 48 + i * 4); for (let i = 0; i < 11; i++) { gl.enableVertexAttribArray(i); if (i > 3) gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    }
    E.begin = () => { for (const g of groups.values()) g.n = 0; };
    /** 放一個進去畫。a：{ x y z s yaw, ra rb k, pitch roll flash fade, c1 c2 c3 c4 } 顏色是 [r,g,b,a] 0～255 */
    E.put = (key, a, sh) => { const g = group(key, sh); if (g.n >= g.cap) grow(g, g.cap * 2); const i = g.n++ * 16, f = g.f; f[i] = a.x; f[i + 1] = a.y; f[i + 2] = a.z; f[i + 3] = a.s; f[i + 4] = a.ra; f[i + 5] = a.rb; f[i + 6] = a.k; f[i + 7] = a.yaw; f[i + 8] = a.pitch || 0; f[i + 9] = a.roll || 0; f[i + 10] = a.flash || 0; f[i + 11] = a.fade || 0; const u = g.u, j = i * 4 + 48; for (let q = 0; q < 4; q++) { u[j + q] = a.c1[q]; u[j + 4 + q] = a.c2[q]; u[j + 8 + q] = a.c3[q]; u[j + 12 + q] = a.c4[q]; } };
    /** 動作在第 t 秒的影格：填進 a.ra a.rb a.k */
    E.pose = (a, name, t) => { const c = E.clips[name], n = c[1], d = c[2] / 1000; let x; if (c[3]) { x = (t / d % 1 + 1) % 1 * n; const i = Math.floor(x); a.ra = c[0] + i; a.rb = c[0] + i + 1; a.k = x - i; } else { x = Math.max(0, Math.min(1, t / d)) * (n - 1); const i = Math.min(n - 2, Math.floor(x)); a.ra = c[0] + i; a.rb = c[0] + i + 1; a.k = x - i; } return a; };
    E.size = (w, h, k) => { const W = Math.round(w * k), H = Math.round(h * k); if (W !== E.W || H !== E.H) { E.W = cv.width = W; E.H = cv.height = H; } };
    E.camera = () => { const c = E.cam; mul(persp(c.fov, E.W / E.H, .3, 400), look(c.e, c.c, c.roll), E.VP); };
    E.drawArmy = () => {
      for (const g of groups.values()) if (g.n) { gl.bindBuffer(gl.ARRAY_BUFFER, g.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.u, 0, g.n * ST); } const e = E.env, U = { VP: E.VP, an: army.an, pal: PAL.flat(), spc: SPEC, SL: e.SL, cam: E.cam.e, sunC: e.sunC, skyC: e.skyC, gndC: e.gndC, fogC: e.fogC, fog: e.fog, rimC: e.rimC, shA: e.shA == null ? .42 : e.shA, shadow: 1 };
      const go = sh => { for (const g of groups.values()) if (g.n && g.sh === sh) { gl.bindVertexArray(g.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.m[1], gl.UNSIGNED_SHORT, g.m[0] * 2, g.n); E.stats.tri += g.m[1] / 3 * g.n; E.stats.call++; } };
      /* 影子：壓扁在地上，同一個地方只畫一次（用模板），才不會疊得黑黑的 */
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); use(PA, U); go(true); if (nf) E.drawFlags(E.T || 0, 1); gl.disable(gl.STENCIL_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
      use(PA, { shadow: 0, an: army.an }); go(false); gl.bindVertexArray(null); if (nf) E.drawFlags(E.T || 0, 0);
    };
    /* ---------- 背景 ---------- */
    const tex = (src, o) => { o = o || {}; const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); const w = o.wrap || gl.CLAMP_TO_EDGE; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, w], [gl.TEXTURE_WRAP_T, w]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const ext = o.aniso && (gl.getExtension('EXT_texture_filter_anisotropic')); if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t; }; E.tex = tex;
    const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }; E.canvas = canvas;
    const vbo = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
    /** 切成格子的平面（座標 0～1） */
    const grid = (nu, nv) => { const p = [], i = []; for (let y = 0; y <= nv; y++) for (let x = 0; x <= nu; x++) p.push(x / nu, y / nv); for (let y = 0; y < nv; y++) for (let x = 0; x < nu; x++) { const a = y * (nu + 1) + x; i.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } const ib = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(i), gl.STATIC_DRAW); return { vb: vbo(new Float32Array(p)), ib, n: i.length }; };
    let nzT = null, gr = null, PG = null, bgT = null; E.paint = { e: [0, 5.2, 21], pitch: 4.3, fov: 50, hz: .42 };
    let nzC = null; const noise = () => { if (nzC) return nzC; const N = 256, d = new Uint8Array(N * N * 4); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let ch = 0; ch < 4; ch++) { const A = new Float32Array(N * N); let amp = 1, sum = 0; for (let o = 0; o < 5; o++) { const c = 8 << o, G = Float32Array.from({ length: c * c }, rnd), s = N / c; sum += amp; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / s, v = y / s, a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, F = f * f * (3 - 2 * f), H = g * g * (3 - 2 * g), q = (i, j) => G[((b + j) % c) * c + (a + i) % c]; A[y * N + x] += amp * ((q(0, 0) * (1 - F) + q(1, 0) * F) * (1 - H) + (q(0, 1) * (1 - F) + q(1, 1) * F) * H); } amp *= .55; } for (let i = 0; i < N * N; i++) d[i * 4 + ch] = Math.max(0, Math.min(255, (A[i] / sum - .5) * 2.1 * 128 + 128)); } const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N); for (let i = 0; i < N * N; i++) { im.data[i * 4] = d[i * 4]; im.data[i * 4 + 1] = d[i * 4 + 1]; im.data[i * 4 + 2] = d[i * 4 + 2]; im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); return (nzC = c); };
    E.setBg = img => { if (!PG) { PG = prog(GVS, GFS); const g = grid(1, 24); const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bindVertexArray(null); gr = { va, n: g.n }; nzT = tex(noise(), { wrap: gl.REPEAT }); } if (bgT) gl.deleteTexture(bgT); bgT = tex(img, { wrap: gl.MIRRORED_REPEAT, aniso: 1 }); };
    const PV = new Float32Array(16);
    E.drawBg = T => {
      const p = E.paint, a = p.pitch * Math.PI / 180, e = E.env; mul(persp(p.fov * Math.PI / 180, 1.5, .1, 500), look(p.e, [p.e[0], p.e[1] - Math.sin(a), p.e[2] - Math.cos(a)], 0), PV); const U = { VP: E.VP, PV, tx: bgT, nz: nzT, cam: E.cam.e, tint: e.tint || [1, 1, 1], hz: [p.hz, 0, 0, 0], T, SL: e.SL }; gl.bindVertexArray(gr.va);
      gl.disable(gl.DEPTH_TEST); use(PG, Object.assign(U, { wall: 1, box: [-900, 900, -150, 190] })); gl.drawElements(gl.TRIANGLES, gr.n, gl.UNSIGNED_SHORT, 0); use(PG, { wall: 0, box: [-900, 900, 24, -150.5] }); gl.drawElements(gl.TRIANGLES, gr.n, gl.UNSIGNED_SHORT, 0); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    };
    /* ---------- 軍旗 ---------- */
    let PF = null, fg = null, flT = null; const FL = new Float32Array(20 * 12); let nf = 0;
    /** 旗面貼圖：list＝[{ t 字, c 底色 [r,g,b], font }]，每面 256×320，橫排 */
    E.setFlags = list => {
      const w = 256, h = 320, c = canvas(w * 4, h * 2, x => list.slice(0, 8).forEach((f, i) => {
        const X = (i % 4) * w, Y = (i >> 2) * h, [r, g, b] = f.c; x.save(); x.translate(X, Y); x.beginPath(); x.moveTo(4, 6); x.lineTo(w - 4, 6); x.lineTo(w - 4, h - 8); for (let k = 0; k <= 7; k++) x.lineTo(w - 4 - (w - 8) * k / 7, h - (k % 2 ? 40 : 6)); x.closePath(); x.clip();
        const G = x.createLinearGradient(0, 0, 0, h); G.addColorStop(0, `rgb(${r},${g},${b})`); G.addColorStop(1, `rgb(${r * .62 | 0},${g * .62 | 0},${b * .62 | 0})`); x.fillStyle = G; x.fillRect(0, 0, w, h); for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .07})`; x.fillRect(Math.random() * w, 0, 1 + Math.random() * 7, h); }
        x.strokeStyle = '#d9a645'; x.lineWidth = 9; x.strokeRect(14, 16, w - 28, h - 74); x.lineWidth = 3; x.strokeRect(25, 27, w - 50, h - 96); for (let k = 0; k <= 7; k += 1) { x.fillStyle = '#d9a645'; x.beginPath(); x.moveTo(4 + (w - 8) * k / 7 - 22, h - 58); x.lineTo(4 + (w - 8) * k / 7 + 22, h - 58); x.lineTo(4 + (w - 8) * k / 7, h - 34); x.fill(); }
        const n = f.t.length, z = n > 1 ? 118 : 178; x.font = `${z}px ${f.font || 'serif'}`; x.textAlign = 'center'; x.textBaseline = 'middle'; [...f.t].forEach((ch, k) => { const y = n > 1 ? 82 + k * 112 : 142; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillText(ch, w / 2 + 5, y + 6); x.fillStyle = '#ffe9b8'; x.fillText(ch, w / 2, y); }); x.restore();
      })); if (flT) gl.deleteTexture(flT); flT = tex(c); if (!PF) { PF = prog(FVS, FFS); const g = grid(14, 5), va = gl.createVertexArray(), ib = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, FL.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(1 + i, 1); } gl.bindVertexArray(null); fg = { va, ib, n: g.n }; }
    };
    /** 一面旗：桿頂 x y z、第幾面 i、寬 w 高 h、風 wind 0～1、a 透明度 */
    E.flag = (x, y, z, i, w, h, wind, a, ph) => { if (nf >= 20) return; const o = nf++ * 12, u = (i % 4) / 4, v = i >> 2; FL.set([x, y, z, a == null ? 1 : a, w, h, 0, ph || 0, u + .004, u + .246, v, wind], o); };
    E.beginFlags = () => { nf = 0; };
    E.drawFlags = (T, sh) => { if (!nf) return; const e = E.env; gl.bindVertexArray(fg.va); if (sh) { gl.bindBuffer(gl.ARRAY_BUFFER, fg.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, FL, 0, nf * 12); } use(PF, { VP: E.VP, tx: flT, T, SL: e.SL, cam: E.cam.e, sunC: e.sunC, skyC: e.skyC, gndC: e.gndC, fogC: e.fogC, rimC: e.rimC, fog: e.fog, shadow: sh ? 1 : 0, shA: e.shA == null ? .42 : e.shA }); gl.drawElementsInstanced(gl.TRIANGLES, fg.n, gl.UNSIGNED_SHORT, 0, nf); gl.bindVertexArray(null); };
    /* ---------- 粒子 ---------- */
    let PP = null, pg = null, paT = null; const PC = 1600, PD = new ArrayBuffer(PC * 64), PDF = new Float32Array(PD); let np = 0;
    function initP() {
      PP = prog(PVS, PFS); const g = grid(1, 1), va = gl.createVertexArray(), ib = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, PD.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(1 + i, 1); } gl.bindVertexArray(null); pg = { va, ib, n: g.n };
      /* 圖集 8×8 格，每格 64：0～7 煙、8 光點、9 長條、10 圈、11 星芒、12 草屑、13 土塊、14 粗圈、15 裂痕、16 焦痕、17 影子、18 斬光 */
      const S = 128; paT = tex(canvas(S * 8, S * 8, x => {
        const nz = noise().getContext('2d').getImageData(0, 0, 256, 256).data; x.fillStyle = '#000'; x.fillRect(0, 0, S * 8, S * 8); const cell = (i, f) => { const im = x.createImageData(S, S); for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) { const u = (X + .5) / S * 2 - 1, v = (Y + .5) / S * 2 - 1, k = Math.max(0, Math.min(1, f(u, v, Math.hypot(u, v), Math.atan2(v, u), X, Y))), o = (Y * S + X) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = k * 255; im.data[o + 3] = 255; } x.putImageData(im, (i % 8) * S, (i >> 3) * S); }, N = (x, y, c) => nz[(((y | 0) & 255) * 256 + ((x | 0) & 255)) * 4 + c] / 255, sm = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
        for (let i = 0; i < 8; i++) cell(i, (u, v, r, a, X, Y) => { const n = N(X * 1.1 + i * 37, Y * 1.1 + i * 91, i % 3), m = N(X * .5 + i * 53, Y * .5 + i * 17, (i + 1) % 3), d = r + (n - .5) * .55 + (m - .5) * .5; return sm(.92, .12, d) * sm(1, .78, r) * (.55 + .45 * n); });
        cell(8, (u, v, r) => Math.pow(Math.max(0, 1 - r), 2.4)); cell(9, (u, v) => Math.pow(Math.max(0, 1 - Math.abs(v)), 2.2) * Math.pow(Math.max(0, 1 - Math.abs(u)), .7)); cell(10, (u, v, r) => Math.exp(-Math.pow((r - .82) / .055, 2)) + .35 * sm(.3, .82, r) * (r < .82 ? 1 : 0)); cell(11, (u, v, r) => Math.max(0, .02 / (Math.abs(u * v) * 6 + .02) * Math.pow(Math.max(0, 1 - r), 1.6)) + Math.pow(Math.max(0, 1 - r), 6));
        cell(12, (u, v) => Math.abs(v + u * u * .5 - .2) < .12 * (1 - u * u) ? .9 : 0); cell(13, (u, v, r, a, X, Y) => sm(.7, .55, r + (N(X * 2, Y * 2, 1) - .5) * .6)); cell(14, (u, v, r) => sm(.99, .9, r) * sm(.35, .9, r)); { let q = 11; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647, pt = Array.from({ length: 46 }, () => { const a = rn() * 6.283, l = Math.pow(rn(), .7) * 1.05; return [Math.cos(a) * l, Math.sin(a) * l]; }); cell(15, (u, v, r, a, X, Y) => { let f1 = 9, f2 = 9; const w = (N(X * 2.2, Y * 2.2, 0) - .5) * .09; for (const p of pt) { const d = Math.hypot(u + w - p[0], v - w - p[1]); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; } return Math.max(sm(.055 * (1.15 - r) + .004, 0, f2 - f1) * sm(.98, .35, r + (N(X * .9, Y * .9, 1) - .5) * .7), sm(.16, .02, r) * .8); }); }
        cell(16, (u, v, r, a, X, Y) => sm(.95, .25, r + (N(X * .8, Y * .8, 0) - .5) * .7)); cell(17, (u, v, r) => sm(1, .1, r)); cell(18, (u, v, r, a) => { const w = Math.max(0, 1 - Math.abs(a) / 2.2); return Math.exp(-Math.pow((r - .8) / (.02 + .12 * w), 2)) * Math.pow(w, .8) + sm(.35, .8, r) * (r < .8 ? .35 * w : 0); }); cell(19, (u, v, r, a, X, Y) => sm(.85, .2, r + (N(X * 1.6, Y * 1.6, 2) - .5) * 1.0) * (N(X * 3, Y * 3, 0) > .42 ? 1 : .35));
      }));
    }
    E.beginP = () => { np = 0; };
    /** 一顆：位置、大小、轉角、第幾格、顏色（已乘透明度）、長條方向（有給就變成沿著方向的長條，dw＝半長；dw<0 躺在地上） */
    E.p = (x, y, z, s, rot, cell, r, g, b, a, dx, dy, dz, dw, asp) => { if (np >= PC) return; const o = np++ * 16; PDF[o] = x; PDF[o + 1] = y; PDF[o + 2] = z; PDF[o + 3] = s; PDF[o + 4] = rot; PDF[o + 5] = cell; PDF[o + 6] = 0; PDF[o + 7] = asp || 1; PDF[o + 8] = dx || 0; PDF[o + 9] = dy || 0; PDF[o + 10] = dz || 0; PDF[o + 11] = dw || 0; if (dw < 0) PDF[o + 9] = 1; PDF[o + 12] = r; PDF[o + 13] = g; PDF[o + 14] = b; PDF[o + 15] = a; };
    E.drawP = soft => { if (!np) return; if (!PP) initP(); const m = look(E.cam.e, E.cam.c, E.cam.roll); gl.bindVertexArray(pg.va); gl.bindBuffer(gl.ARRAY_BUFFER, pg.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, PDF, 0, np * 16); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); use(PP, { VP: E.VP, R: [m[0], m[4], m[8]], U: [m[1], m[5], m[9]], tx: paT, soft: soft ? 1 : 0 }); gl.drawElementsInstanced(gl.TRIANGLES, pg.n, gl.UNSIGNED_SHORT, 0, np); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null); E.stats.p = np; };
    E.clear = c => { cur = null; E.stats.tri = E.stats.call = 0; gl.viewport(0, 0, E.W, E.H); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); };
    return E;
  }
  ZL.Field = { make, mul, persp, look, nrm };
})();
