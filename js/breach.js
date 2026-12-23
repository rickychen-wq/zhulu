/* 破城：火石砸上城牆，裂痕沿著石塊的縫亮起來，最後整面牆炸開朝鏡頭飛過來，後面露出陷落的城。
 * const b = ZL.Breach.play(host, { wall, crop: [中心 x, 中心 y, 放大], pic, c1 })；沒有 WebGL、省電模式回傳 null。
 * b.blow 是牆炸開那一刻的承諾，b.end() 收掉（畫布淡出） */
(function () {
  const { SET, SFX, FX, GL } = ZL, R = window.ZLR, seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), outE = t => t >= 1 ? 1 : 1 - Math.pow(2, -9 * t), mix = (a, b, t) => a + (b - a) * t;
  const HIT = [[.33, .40, .80, .62], [.67, .33, 1.32, .72], [.50, .50, 1.84, 1.15]], FLY = .42, BLOW = 2.42;
  /** 石塊：亂數點切出來的多邊形（每塊從中心分成三角形），a0＝x, y, 離縫多遠, 亂數；a1＝這塊的中心和兩個亂數 */
  function shards() {
    const rnd = R.rng(29), P = [], A = [], B = [], ok = (x, y, m) => P.every(p => Math.hypot(p[0] - x, p[1] - y) > m); for (const h of HIT) for (let i = 0; i < 60; i++) { const a = rnd() * 6.283, d = .015 + rnd() * rnd() * .34 * (.6 + h[3] * .5), x = h[0] * 2 + Math.cos(a) * d, y = h[1] + Math.sin(a) * d; if (ok(x, y, .020 + d * .17)) P.push([x, y]); } for (let i = 0; i < 520; i++) { const x = rnd() * 2.1 - .05, y = rnd() * 1.1 - .05; if (ok(x, y, .115)) P.push([x, y]); }
    for (const p of P) {
      let q = [[-.06, -.06], [2.06, -.06], [2.06, 1.06], [-.06, 1.06]]; for (const o of P) { if (o === p) continue; const nx = o[0] - p[0], ny = o[1] - p[1], d2 = nx * nx + ny * ny; if (d2 > .9) continue; const k = (o[0] * o[0] + o[1] * o[1] - p[0] * p[0] - p[1] * p[1]) / 2, S = v => v[0] * nx + v[1] * ny - k, z = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], sa = S(a), sb = S(b); if (sa <= 0) z.push(a); if (sa * sb < 0) { const t = sa / (sa - sb); z.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } q = z; if (!q.length) break; }
      if (q.length < 3) continue; let cx = 0, cy = 0; for (const v of q) { cx += v[0] / q.length; cy += v[1] / q.length; } const r = [rnd(), rnd(), rnd()], rad = Math.sqrt(q.reduce((s, v) => s + (v[0] - cx) ** 2 + (v[1] - cy) ** 2, 0) / q.length);
      for (let i = 0; i < q.length; i++) for (const [v, e] of [[[cx, cy], rad], [q[i], 0], [q[(i + 1) % q.length], 0]]) { A.push(v[0] / 2, v[1], e, r[0]); B.push(cx / 2, cy, r[1], r[2]); }
    }
    return { a: [[A, 4], [B, 4]] };
  }
  const puffM = n => () => { const rnd = R.rng(7), A = [], B = [], I = []; for (let k = 0; k < n; k++) { const r = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()]; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { A.push(x, y, r[0], r[1]); B.push(r[2], r[3], r[4], r[5]); } const b = k * 4; I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } return { a: [[A, 4], [B, 4]], i: I }; };
  const VS = `attribute vec4 a0,a1;uniform float uBlow,uAsp;uniform vec3 uH[3];uniform vec2 uC;uniform vec4 uCrop;varying vec2 vUV,vP;varying float vE,vK,vF,vR;
mat3 rot(vec3 a,float t){float c=cos(t),s=sin(t),q=1.-c;return mat3(q*a.x*a.x+c,q*a.x*a.y-s*a.z,q*a.z*a.x+s*a.y,q*a.x*a.y+s*a.z,q*a.y*a.y+c,q*a.y*a.z-s*a.x,q*a.z*a.x-s*a.y,q*a.y*a.z+s*a.x,q*a.z*a.z+c);}
void main(){vec2 as=vec2(uAsp,1.),c=a1.xy*as,p=a0.xy*as;vUV=uCrop.xy+(a0.xy-.5)*uCrop.zw;vUV.y=1.-vUV.y;vP=a0.xy;vE=a0.z*(uAsp/2.);vR=a0.w;
float d=distance(c,uC*as),t=max(0.,uBlow-d*.13-a1.z*.03);vec3 P=vec3(p-c,0.),O=vec3(c,0.);float pu=0.;for(int i=0;i<3;i++){float q=distance(c,uH[i].xy*as),s=uH[i].z;if(s>0.)pu+=exp(-q*q*20.)*exp(-s*8.)*sin(s*34.);}O.z+=pu*.05;
vec3 N=vec3(0.,0.,-1.);if(t>0.){vec2 di=(c-uC*as)/max(.10,d);mat3 M=rot(normalize(vec3(a1.z-.5,a1.w-.5,a0.w*.6-.3)),t*(2.2+7.5*a0.w));P=M*P;N=M*N;float v=.55+1.5*a1.z;O.xy+=di*v*t*(1.-.22*t);O.y+=1.05*t*t-.25*t;O.z-=(.35+1.9*a1.w)*t*(1.1+.7*t);}
vec3 W=O+P;float k=1./max(.06,1.+W.z);vK=1.+W.z;vF=abs(N.z);vec2 s=vec2((W.x-.5*uAsp)*k/(.5*uAsp),-(W.y-.5)*k*2.);gl_Position=vec4(s,clamp(W.z*.45,-.95,.95),1.);if(vK<.08)gl_Position=vec4(3.,3.,0.,1.);}`;
  const FS = `varying vec2 vUV,vP;varying float vE,vK,vF,vR;uniform sampler2D uX,uN;uniform float uBlow,uAsp,uIn,uT;uniform vec3 uH[3],uPw;uniform vec2 uC;
void main(){vec3 c=texture2D(uX,vUV).rgb;vec2 as=vec2(uAsp,1.);float n=texture2D(uN,vP*vec2(uAsp,1.)*1.7).r,cr=0.,hot=0.;for(int i=0;i<3;i++){float s=uH[i].z,w=i==0?uPw.x:i==1?uPw.y:uPw.z;if(s>0.){float q=distance(vP*as,uH[i].xy*as)+(n-.5)*.16,Rr=w*(.14+.52*(1.-exp(-s*6.)));cr=max(cr,smoothstep(Rr,Rr*.45,q));hot+=exp(-q*q*38.)*exp(-s*2.6);}}
float lk=smoothstep(.0,.55,uBlow+.42)*.0;cr=max(cr,uBlow>-.30?smoothstep(-.30,-.02,uBlow):0.);float n2=texture2D(uN,vP*as*4.6+.37).g,n3=texture2D(uN,vP*as*.9+.11).b,e=vE*uAsp*.5+.0001,wd=mix(.35,1.9,n2),lv=smoothstep(.34,.72,n3*.7+n2*.3+hot*.4+clamp(uBlow+.30,0.,.3)*1.1),line=exp(-e*e*62000./(wd*wd)),glow=exp(-e*62./wd)*lv;c*=1.-.78*cr*exp(-e*120./wd);line*=lv;c*=mix(1.,.62+.5*vF,step(.001,uBlow));
vec3 fire=vec3(1.,.36,.07),wh=vec3(1.,.82,.46);float fl=.72+.28*sin(uT*21.+n*30.);c+=(fire*glow*1.05+wh*line*2.0)*cr*fl*(1.+1.1*smoothstep(-.3,0.,uBlow))*exp(-max(0.,uBlow)*6.5);c+=fire*hot*.55;c*=uIn;float a=smoothstep(.08,.30,vK);gl_FragColor=vec4(c*a,a);}`;
  const FB = 'varying vec2 uv;uniform sampler2D uX;uniform vec4 uCrop;uniform float uA;void main(){vec2 p=vec2(uv.x,1.-uv.y);vec2 q=uCrop.xy+(p-.5)*uCrop.zw;gl_FragColor=vec4(texture2D(uX,vec2(q.x,1.-q.y)).rgb*uA,1.);}';
  /* 塵土：一團一團往外翻 */
  const VPUF = 'attribute vec4 a0,a1;uniform vec2 uC;uniform float uT,uAsp,uP,uG;varying vec2 vQ;varying float vA,vR;void main(){float t=max(0.,uT-a1.w*.10),o=1.-exp(-t*(2.4+2.*a1.x)),an=a0.z*6.283;vec2 d=vec2(cos(an),sin(an)*.8)*(.05+.42*a0.w)*uP*o;d.y-=.10*o*uP*a1.y;float s=(.05+.13*a1.z)*uP*(.35+1.5*o);float r=a1.x*6.+t*(a1.y-.5)*1.4;vec2 k=vec2(a0.x*cos(r)-a0.y*sin(r),a0.x*sin(r)+a0.y*cos(r))*s;vec2 p=uC*vec2(uAsp,1.)+d+k;gl_Position=vec4(p.x/uAsp*2.-1.,1.-p.y*2.,0.,1.);vQ=a0.xy;vR=a1.x;vA=smoothstep(0.,.05,t)*exp(-t*uG);}';
  const FPUF = 'varying vec2 vQ;varying float vA,vR;uniform sampler2D uN;uniform vec3 uCol,uLit;uniform float uT;void main(){float d=dot(vQ,vQ);if(d>1.)discard;float n=texture2D(uN,vQ*.22+vR*7.3).r,m=texture2D(uN,vQ*.55+vR*3.1+uT*.05).g;float a=smoothstep(1.,.1,d+(n-.5)*1.3)*vA*(.55+.6*m);vec3 c=mix(uCol*.55,uCol,clamp(.55-vQ.y*.5+(m-.5)*.8,0.,1.))+uLit*exp(-uT*4.)*smoothstep(.9,.0,d);gl_FragColor=vec4(c*a,a);}';
  /* 火石：越飛越遠越小，後面拖著火 */
  const FBAL = `varying vec2 uv;uniform vec2 uA2,uB2;uniform float uAsp,uS,uT;uniform sampler2D uN;void main(){vec2 p=vec2(uv.x,1.-uv.y)*vec2(uAsp,1.),a=uA2*vec2(uAsp,1.),b=uB2*vec2(uAsp,1.),ab=b-a;float l=length(ab)+.0001;vec2 d=ab/l,q=p-b;float x=dot(q,d),y=dot(q,vec2(-d.y,d.x));float n=texture2D(uN,vec2(x*2.2+uT*5.,y*3.6)).r;float core=exp(-dot(q,q)/(uS*uS)*4.2)*(.55+.8*n);float tl=x<0.?exp(x/(uS*5.5))*exp(-y*y/(uS*uS)*(1.8+-x/uS*.35))*(.35+1.1*n):0.;vec3 c=vec3(1.,.44,.10)*tl*1.9+vec3(1.,.80,.42)*(core*2.4+tl*tl*.9);gl_FragColor=vec4(c,0.);}`;
  function scene(o) {
    const wall = GL.tex('br_w', o.wall, { again: 1 }), pic = GL.tex('br_p', o.pic, { again: 1 }), N = GL.noise(), T0 = Math.random() * 20;
    const crop = (tx, cx, cy, z) => { const ia = tx.w / tx.h, as = GL.asp; let w = as > ia ? 1 / z : as / ia / z, h = as > ia ? ia / as / z : 1 / z; cx = Math.max(w / 2, Math.min(1 - w / 2, cx)); cy = Math.max(h / 2, Math.min(1 - h / 2, cy)); return [cx, cy, w, h]; };
    return { res: .9, draw(g, t) {
      const gl = g.gl, as = g.asp, bl = t - BLOW, sl = bl > 0 ? .17 * (1 - Math.exp(-bl * 10)) + bl * .40 : bl, Q = g.quad(), C = [.5, .5]; gl.disable(gl.DEPTH_TEST); g.blend(0);
      if (bl > -.02) { g.use(g.prog('br_bg', g.VQ, FB), { uX: pic, uCrop: crop(pic, .5, .5, 1.16 - .16 * outE(seg(bl, 0, 1.6))), uA: 1.25 - .25 * seg(bl, 0, .9) }); g.draw(Q); }
      if (bl < 2.2) { const [cx, cy, z] = o.crop; gl.enable(gl.DEPTH_TEST); gl.depthMask(true); g.blend('over'); g.use(g.prog('br_sh', VS, FS), { uX: wall, uN: N, uBlow: sl, uAsp: as, uT: t + T0, uIn: seg(t, 0, .45), uC: C, uCrop: crop(wall, cx, cy, z * (1 + .045 * t)), uH: HIT.flatMap(h => [h[0], h[1], t - h[2]]), uPw: HIT.map(h => h[3]) }); g.draw(g.mesh('br_shards', shards)); gl.disable(gl.DEPTH_TEST); }
      for (const h of HIT) { const s = t - h[2]; if (s > -FLY && s < 0) { const k = 1 + s / FLY, x0 = h[0] < .5 ? -.08 : 1.08, at = q => [mix(x0, h[0], q), mix(1.12, h[1], q) - Math.sin(q * Math.PI) * .16]; g.blend('add'); g.use(g.prog('br_ball', g.VQ, FBAL), { uA2: at(Math.max(0, k - .12)), uB2: at(k), uAsp: as, uS: mix(.17, .045, k), uT: t, uN: N }); g.draw(Q); } }
      g.blend('over'); const PU = g.prog('br_puf', VPUF, FPUF), puf = (n, c, s, p, k, col, lit) => { if (s > 0 && s < 3.2) { g.use(PU, { uC: [c[0], c[1]], uT: s, uAsp: as, uP: p, uG: k, uN: N, uCol: col, uLit: lit }); g.draw(g.mesh('br_pm' + n, puffM(n))); } }; for (const h of HIT) if (bl < .2) puf(16, h, t - h[2], .62 * h[3], 2.1, [.46, .38, .31], [1.5, .62, .16]); puf(34, C, bl, 2.0, 2.7, [.42, .33, .26], [1.3, .62, .22]);
      let w = 0, fl = 0; for (const h of HIT) { const s = t - h[2]; if (s > 0) { w += .20 * Math.exp(-s * 26); fl += .45 * Math.exp(-s * 9); } } if (bl > 0) { w += .85 * Math.exp(-bl * 24); fl += .62 * Math.exp(-bl * 7); } return { bloom: .62, th: .72, white: w, flash: fl, fc: [1, .66, .30], c: C, zoom: bl > 0 ? .20 * Math.exp(-bl * 11) : .05 * fl, vig: .7, sat: 1.04, dim: 1, aa: 1 };
    } };
  }
  /** 三種城門：洛陽的金瓦宮門、關隘的雪山木門、其他城的紅漆大門 */
  const src = r => [`assets/ui/wall-${r.clv === 3 ? 2 : /[關閣]$/.test(r.name) ? 3 : 1}.webp`, `assets/ui/fall-${r.clv === 3 ? 2 : 1}.webp`];
  function play(host, o) {
    if (SET.fx === 'low' || !GL.ok() || !GL.idle || !o.wall || !o.pic) return null; let s; try { s = scene(o); } catch (e) { console.warn('breach', e.message); return null; } if (!GL.mount(host, s)) return null;
    const tm = [], at = (t, f) => tm.push(setTimeout(f, t * 1000)); let dead = false; if (ZL.Music) ZL.Music.dim(.35);
    for (const h of HIT) { at(h[2] - FLY, () => SFX.whoosh(FLY)); at(h[2], () => { SFX.boom(); SFX.drum(); FX.shake = 10 + 14 * h[3]; FX.spark(h[0] * ZL.V.VW, h[1] * ZL.V.VH, Math.round(40 * h[3]), '255,176,92', [4, 17], [.4, 1.1], .3); }); }
    at(BLOW - .36, () => SFX.swell(.34)); const blow = new Promise(r => at(BLOW, () => { SFX.burst(4); SFX.boom(); SFX.glass(); SFX.thunder(); FX.shake = 34; FX.spark(...ZL.mid(), 150, '255,196,110', [7, 28], [.6, 1.6], .25); r(); }));
    return { blow, scene: s, end() { if (dead) return; dead = true; tm.forEach(clearTimeout); if (ZL.Music) ZL.Music.dim(1); GL.stop(s); GL.free('br_w'); GL.free('br_p'); }, skip() { tm.forEach(clearTimeout); GL.seek(BLOW); SFX.burst(4); } };
  }
  ZL.Breach = { play, scene, src, HIT, BLOW, async load(r) { const [a, b] = src(r), [x, y] = await Promise.all([GL.load(a), GL.load(b)]); return { wall: x, pic: y, crop: [.5, .60, 1.04] }; } };
})();
