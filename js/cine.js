/* 電影鏡頭：1920×1080 的畫面（左上角 0,0），時間是秒。開場動畫和賽季結局用同一套畫法。
 * 要用的時候才載入（ZL.need('cine')）。場景固定 16:9，放在會自動裁切的框裡（ZL.Cine.box）。 */
(function () {
  const { GL } = ZL, W = 1920, H = 1080, F = ZL.Cine = {};
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => cl((t - a) / (b - a), 0, 1), io = t => t * t * (3 - 2 * t), outC = t => 1 - Math.pow(1 - t, 3), inC = t => t * t * t, outE = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t), mix = (a, b, t) => a + (b - a) * t, aft = (t, a, k) => t < a ? 0 : Math.exp(-(t - a) * k), rgb = s => s.split(',').map(x => x / 255);
  const back = t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
  Object.assign(F, { cl, seg, io, outC, inC, outE, mix, aft, rgb, back, W, H });
  const T = F.T = {}, IM = F.IM = {};
  F.img = async (n, src) => { const i = await GL.load(src); if (!i) return null; IM[n] = i; T[n] = GL.tex('fm_' + n, i, { again: 1 }); return i; };
  const pg = F.pg = (n, v, f) => GL.prog('fm_' + n, v, f), ND = (x, y) => [x / W * 2 - 1, 1 - y / H * 2];
  F.ND = ND;
  const VQ = F.VQ = 'attribute vec2 a0;uniform vec4 uB;uniform float uRot,uAsp,uFx;varying vec2 uv;void main(){uv=a0*.5+.5;vec2 p=a0*uB.zw;p.x*=uFx;float c=cos(uRot),s=sin(uRot);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);gl_Position=vec4(uB.x+p.x/uAsp,uB.y+p.y,0.,1.);}';
  const VF = GL.VQ;
  /* ---- 背景：假的遠近（地平線以下越近動越快）、鏡頭推拉、方向模糊 ---- */
  const FBG = `varying vec2 uv;uniform sampler2D uT;uniform vec4 uCr;uniform vec2 uVan,uPan,uBl;uniform float uPush,uHz,uEx,uSat,uCon,uRot,uA;uniform vec3 uTint;
    vec3 sm(vec2 p){return texture2D(uT,clamp(p,vec2(.003),vec2(.997))).rgb;}
    void main(){vec2 v=uv-.5;v.x*=1.7778;float c=cos(uRot),s=sin(uRot);v=vec2(v.x*c-v.y*s,v.x*s+v.y*c);v.x/=1.7778;v+=.5;float d=smoothstep(uHz+.02,-.05,v.y),z=1.+uPush*(.25+.75*d);vec2 q=uVan+(v-uVan)/z-uPan*(.3+.7*d);q=uCr.xy+(q-.5)*uCr.zw;vec3 k=vec3(0.);
      if(dot(uBl,uBl)>1e-8){for(int i=0;i<16;i++)k+=sm(q+uBl*(.35+.65*d)*((float(i)+.5)/16.-.5));k/=16.;}else k=sm(q);k=max((k-.5)*uCon+.5,0.);float l=dot(k,vec3(.3,.59,.11));gl_FragColor=vec4(mix(vec3(l),k,uSat)*uTint*uEx*uA,uA);}`;
  /** 整張背景。o：cx,cy 裁切中心（圖的比例，y 從上面算）、z 放大、push、van、pan、hz 地平線（從上面算）、bl 模糊、ex 亮度、sat、con、rot */
  F.bg = (g, n, o) => {
    o = o || {}; const X = T[n], ia = X.w / X.h, as = W / H, z = o.z || 1; let w = as > ia ? 1 / z : as / ia / z, h = as > ia ? ia / as / z : 1 / z; const cx = cl(o.cx == null ? .5 : o.cx, w / 2, 1 - w / 2), cy = cl(o.cy == null ? .5 : o.cy, h / 2, 1 - h / 2);
    g.use(pg('bg', VF, FBG), { uT: X, uCr: [cx, 1 - cy, w, h], uVan: o.van ? [o.van[0], 1 - o.van[1]] : [.5, .5], uPan: o.pan || [0, 0], uBl: o.bl || [0, 0], uPush: o.push || 0, uHz: 1 - (o.hz == null ? .5 : o.hz), uEx: o.ex == null ? 1 : o.ex, uSat: o.sat == null ? 1 : o.sat, uCon: o.con || 1, uRot: o.rot || 0, uTint: o.tint || [1, 1, 1], uA: o.a == null ? 1 : o.a }); g.draw(g.quad());
  };
  /* ---- 去背圖：流動、方向模糊、溶解、加亮 ---- */
  const FSP = `varying vec2 uv;uniform sampler2D uT,uN;uniform float uTime,uA,uGain,uHot,uAdd,uDs,uSat;uniform vec2 uBl;uniform vec4 uFl,uMx,uFd;uniform vec3 uTint,uEdge;
    vec4 sm(vec2 p){vec2 m=step(vec2(0.),p)*step(p,vec2(1.));return texture2D(uT,p)*m.x*m.y;}
    void main(){vec2 p=uv;if(uFl.x>0.){vec3 n=texture2D(uN,uv*uFl.y+vec2(uTime*uFl.z,uTime*uFl.w)).rgb;p+=(n.rg-.5)*uFl.x*mix(1.,smoothstep(uMx.x,uMx.y,uv.x),uMx.z);}
      vec4 c=vec4(0.);if(dot(uBl,uBl)>1e-8){for(int i=0;i<14;i++)c+=sm(p+uBl*((float(i)+.5)/14.-.5));c/=14.;}else c=sm(p);float l=max(c.r,max(c.g,c.b)),a=c.a;vec3 k=mix(vec3(dot(c.rgb,vec3(.3,.59,.11))),c.rgb,uSat)*uTint*uGain+c.rgb*l*uHot;
      if(uDs>.001){float n=texture2D(uN,uv*1.7+.3).r*.62+texture2D(uN,uv*5.+uTime*.02).g*.38,d=n-(uDs*1.25-.13),m=smoothstep(0.,.10,d);k=k*m+uEdge*exp(-abs(d-.05)*22.)*a*1.8;a*=m;}
      float f=smoothstep(uFd.x,uFd.y,uv.y)*smoothstep(uFd.z,uFd.w,uv.y);gl_FragColor=vec4(k*uA*f,a*uA*(1.-uAdd)*f);}`;
  /** 去背圖：中心 (x, y)、高 h。o：rot, fx（−1 左右翻）, a, gain, hot, bl [圖的比例], fl [強度, 頻率, 速度x, 速度y], mx, ds 溶解, add */
  F.sp = (g, n, x, y, h, o) => { o = o || {}; const X = typeof n === 'string' ? T[n] : n, [a, b] = ND(x, y); g.blend(o.add ? 'add' : 'over'); g.use(pg('sp', VQ, FSP), { uT: X, uN: GL.noise(), uB: [a, b, h * X.w / X.h / H, h / H], uRot: -(o.rot || 0), uAsp: W / H, uFx: o.fx || 1, uTime: F.t, uA: o.a == null ? 1 : o.a, uGain: o.gain == null ? 1 : o.gain, uHot: o.hot || 0, uAdd: o.add ? 1 : 0, uDs: o.ds || 0, uSat: o.sat == null ? 1 : o.sat, uBl: o.bl || [0, 0], uFl: o.fl || [0, 1, 0, 0], uMx: o.mx || [0, 1, 0, 0], uFd: o.fd || [-1, -.5, 2, 1.5], uTint: o.tint || [1, 1, 1], uEdge: o.edge || [1, .8, .35] }); g.draw(g.quad()); };
  /* ---- 光暈、霧、壓暗 ---- */
  F.glow = (g, x, y, w, h, c, a, k) => { if (a < .003) return; const [p, q] = ND(x, y); g.blend('add'); g.use(pg('glow', VQ, 'varying vec2 uv;uniform vec3 uC;uniform float uA,uK;void main(){vec2 p=uv*2.-1.;float r=dot(p,p);gl_FragColor=vec4(uC*uA*(exp(-r*uK)-exp(-uK))*step(r,1.),0.);}'), { uB: [p, q, w / H, h / H], uRot: 0, uAsp: W / H, uFx: 1, uC: c, uA: a, uK: k || 5 }); g.draw(g.quad()); };
  F.shade = (g, x, y, w, h, a) => { const [p, q] = ND(x, y); g.blend('over'); g.use(pg('shade', VQ, 'varying vec2 uv;uniform float uA;void main(){vec2 p=uv*2.-1.;float r=dot(p,p);gl_FragColor=vec4(0.,0.,0.,uA*(exp(-r*3.)-exp(-3.))*step(r,1.)*1.05);}'), { uB: [p, q, w / H, h / H], uRot: 0, uAsp: W / H, uFx: 1, uA: a }); g.draw(g.quad()); };
  const FFOG = 'varying vec2 uv;uniform sampler2D uN;uniform float uTime,uA,uY,uH,uSc,uSd,uSp;uniform vec3 uC;void main(){float x=uv.x*1.7778,n=texture2D(uN,vec2(x*.34*uSc-uTime*uSp+uSd,uv.y*.7*uSc+uSd)).r,m=texture2D(uN,vec2(x*.83*uSc-uTime*uSp*1.7,uv.y*1.7*uSc-uSd)).g,f=smoothstep(.36,1.02,n*.66+m*.5)*exp(-pow((uv.y-uY)/uH,2.));gl_FragColor=vec4(uC*f*uA,f*uA);}';
  F.fog = (g, o) => { if (o.a < .004) return; g.blend('over'); g.use(pg('fog', VF, FFOG), { uN: GL.noise(), uTime: F.t, uA: o.a, uY: 1 - o.y, uH: o.h, uSc: o.sc || 1, uSd: o.sd || 0, uSp: o.sp == null ? .03 : o.sp, uC: o.c }); g.draw(g.quad()); };
  F.fill = (g, c, a) => { if (a < .003) return; g.blend('over'); g.use(pg('fill', VF, 'varying vec2 uv;uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC*uA,uA);}'), { uC: c, uA: a }); g.draw(g.quad()); };
  /* ---- 金粉：從一張去背圖取樣，可以聚成它、也可以炸開 ---- */
  F.dust = (name, img, n, seed) => { const r = window.ZLR.rng(seed || 5), cw = 384, chh = Math.round(384 * img.height / img.width), c = GL.paint(cw, chh, e => e.drawImage(img, 0, 0, cw, chh)), d = c.getContext('2d').getImageData(0, 0, cw, chh).data, ok = []; for (let i = 0; i < cw * chh; i++) if (d[i * 4 + 3] > 90) ok.push(i); const A = [], B = [], C = []; for (let k = 0; k < n; k++) { const i = ok[Math.floor(r() * ok.length)], x = (i % cw + r()) / cw - .5, y = (Math.floor(i / cw) + r()) / chh - .5; A.push(x, y, r(), r()); B.push(r(), r(), r(), r()); C.push(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255); } return GL.mesh('fm_d_' + name, () => ({ a: [[A, 4], [B, 4], [C, 3]], points: 1 })); };
  const VDU = `attribute vec4 a0,a1;attribute vec3 a2;uniform vec2 uC,uS,uFrom;uniform float uAsp,uK,uOut,uTime,uPx,uA,uSz,uSpr,uWind;varying vec3 vC;varying float vA;
    void main(){float dl=a1.x*.45,k=clamp((uK-dl)/.55,0.,1.);k=1.-pow(1.-k,3.);float an=a0.z*6.283,rd=(.25+.75*a0.w)*uSpr;vec2 st=uFrom+vec2(cos(an)*uAsp*.62,sin(an))*rd,tg=uC+vec2(a0.x,-a0.y)*uS*2.;float sw=(1.-k)*(1.-k)*3.*(a1.y-.5);vec2 q=st-tg;q=vec2(q.x*cos(sw)-q.y*sin(sw),q.x*sin(sw)+q.y*cos(sw));vec2 p=tg+q*(1.-k);
      p+=vec2(sin(uTime*(1.+a1.y*2.)+a1.z*40.),cos(uTime*(1.3+a1.z)+a1.w*30.))*.006*(1.+3.*(1.-k));if(uOut>0.){vec2 dr=normalize(tg-uC+vec2(a1.y-.5,a1.z-.5)*.5+.0001);float v=.25+1.6*a1.w*a1.w;p+=dr*vec2(.62,1.)*v*uOut*1.5+vec2(uWind*uOut,uOut*uOut*.10*(a1.z-.2));}
      gl_Position=vec4(p,0.,1.);float tw=.55+.45*sin(uTime*(5.+9.*a1.x)+a1.w*60.);gl_PointSize=(1.2+4.6*a1.z*a1.z*a1.z)*uSz*uPx*(1.+.8*uOut);vA=uA*tw*smoothstep(0.,.12,uK+.001)*(1.-smoothstep(.55,1.,uOut*(.6+.8*a1.y)));vC=mix(vec3(1.,.72,.26),a2,.35);}`;
  /** 金粉。k 0～1 聚起來、out 往外炸 */
  F.du = (g, mesh, x, y, w, h, o) => { const [a, b] = ND(x, y), [fx, fy] = ND(...(o.from || [x, y])); g.blend('add'); g.use(pg('du', VDU, 'varying vec3 vC;varying float vA;void main(){float r=length(gl_PointCoord*2.-1.),v=max(0.,1.-r);v=v*v*1.1+smoothstep(.34,0.,r)*1.2;gl_FragColor=vec4(vC*v*vA,0.);}'), { uC: [a, b], uS: [w / W, h / H], uFrom: [fx, fy], uAsp: H / W * 1.7778, uK: o.k == null ? 1 : o.k, uOut: o.out || 0, uTime: F.t, uPx: H / 400, uA: o.a == null ? 1 : o.a, uSz: o.sz || 1, uSpr: o.spr || 1.2, uWind: o.wind || 0 }); g.draw(mesh, o.n); };
  /** 斜切的一片畫面（三國並排用）：x0、x1 是畫面比例，c 是邊光顏色 */
  const FPAN = 'varying vec2 uv;uniform sampler2D uT;uniform vec4 uCr;uniform float uX0,uX1,uSl,uEx,uPu,uSat;uniform vec3 uC;void main(){float x=uv.x+(uv.y-.5)*uSl,a=smoothstep(uX0-.0012,uX0+.0012,x)*smoothstep(uX1+.0012,uX1-.0012,x);if(a<.001)discard;vec2 q=uCr.xy+(uv-.5)*uCr.zw/uPu;vec3 c=texture2D(uT,clamp(q,vec2(.003),vec2(.997))).rgb;c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,uSat);float e=min(x-uX0,uX1-x);c=c*uEx+uC*(exp(-e*70.)*1.1+.10)*min(1.,uEx);gl_FragColor=vec4(c*a,a);}';
  F.pan = (g, n, x0, x1, o) => { const X = T[n], z = o.z || 1, w = 1 / z, h = X.w / X.h / 1.7778 / z; g.blend('over'); g.use(pg('pan', GL.VQ, FPAN), { uT: X, uCr: [o.cx + (.5 - o.at) * w, 1 - o.cy, w, h], uX0: x0, uX1: x1, uSl: o.sl == null ? .16 : o.sl, uEx: o.ex == null ? 1 : o.ex, uPu: o.push || 1, uSat: o.sat == null ? 1 : o.sat, uC: rgb(o.c) }); g.draw(g.quad()); };
  F.black = g => { g.blend(0); g.use(pg('fillk', GL.VQ, 'varying vec2 uv;void main(){gl_FragColor=vec4(0.,0.,0.,1.);}'), {}); g.draw(g.quad()); };
  F.P = ZL.Vx.P;      // 光芒、火花、衝擊波：座標是 1280×720
  /** 收尾：把這一段用的貼圖還給手機 */
  F.free = () => { for (const n in T) { GL.free('fm_' + n); delete T[n]; delete IM[n]; } };
  /** 固定 16:9、會蓋滿畫面的框 */
  F.box = () => { const d = document.createElement('div'); d.className = 'cbox'; d.innerHTML = '<div></div>'; return d; };
})();
