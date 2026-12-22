/* 玻璃碎裂：WebGL 畫的真 3D 碎片。裂痕和碎片是同一份幾何——先沿著裂縫透光，再一片一片飛向鏡頭。
 * const gl = ZL.Glass(canvas, { x0, y0, w, h, cx, cy, c1, c2, q, low })；沒有 WebGL 就回傳 null，由呼叫的人自己處理。 */
(function () {
  const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;

  /** 從撞擊點長出來的裂痕：主裂縫往外走、太寬就分岔，中間斜斜地斷開，所以碎片有長有短、有尖角 */
  function fracture(o) {
    const { cx, cy, x0, y0, w, h, low } = o, far = Math.max(...[[x0, y0], [x0 + w, y0], [x0, y0 + h], [x0 + w, y0 + h]].map(p => Math.hypot(p[0] - cx, p[1] - cy))) * 1.04, K = 22, out = [], wide = low ? 260 : 170;
    const xy = ([r, a]) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r], len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    const at = (P, r) => { if (r <= P[0][0]) return P[0]; for (let k = 1; k < P.length; k++) if (r <= P[k][0]) { const t = (r - P[k - 1][0]) / (P[k][0] - P[k - 1][0]); return [r, P[k - 1][1] + (P[k][1] - P[k - 1][1]) * t]; } return P[P.length - 1]; };
    const span = (P, a, b) => [at(P, a), ...P.filter(p => p[0] > a + 0.5 && p[0] < b - 0.5), at(P, b)].map(xy);
    const jag = (p, q) => { const L = [], l = len(p, q) || 1, n = l > 90 ? 4 : 3; for (let i = 1; i < n; i++) { const t = (i + rnd(-0.18, 0.18)) / n, s = rnd(-0.035, 0.035); L.push([p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) * s, p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) * s]); } return L; };
    const ray = (r0, a, drift) => { const P = [[r0, a]]; for (let k = 1; k <= K; k++) { const r = far * Math.pow(k / K, 1.55); if (r <= r0 + 1) continue; a += drift / K + rnd(-0.05, 0.05) / Math.sqrt(k * 0.45); P.push([r, a]); } return P; };
    const add = L => { L = L.filter((p, i) => len(p, L[(i + 1) % L.length]) > 0.7); if (L.length < 3) return; const X = L.map(p => p[0]), Y = L.map(p => p[1]); if (Math.max(...X) < x0 || Math.min(...X) > x0 + w || Math.max(...Y) < y0 || Math.min(...Y) > y0 + h) return; out.push({ poly: L, c: L.reduce((s, p) => [s[0] + p[0] / L.length, s[1] + p[1] / L.length], [0, 0]) }); };
    /** 填滿 A、B 兩條裂縫之間：T＝靠裡面那道斷口（從 A 的半徑 a 到 B 的半徑 b） */
    const grow = (A, B, a, b, T, depth) => {
      for (;;) {
        const pa = at(A, a), pb = at(B, b), gap = Math.abs(pb[1] - pa[1]) * Math.max(a, b), mi = T.length >> 1;
        if (gap > wide * (0.7 + 0.45 * depth) && depth < 3 && T.length) {
          const m = T[mi], r = len(m, [cx, cy]), mid = (pa[1] + pb[1]) / 2; let g = Math.atan2(m[1] - cy, m[0] - cx); while (g - mid > Math.PI) g -= TAU; while (g - mid < -Math.PI) g += TAU;
          const M = ray(r, g, rnd(-0.12, 0.12)); grow(A, M, a, r, T.slice(0, mi), depth + 1); grow(M, B, r, b, T.slice(mi + 1), depth + 1); return;
        }
        const cap = Math.max(a, b) + gap * 1.5 + 60, na = Math.min(cap, a * rnd(1.3, 2.5) + rnd(10, 42)), nb = Math.min(cap, b * rnd(1.3, 2.5) + rnd(10, 42)), end = na > far * 0.88 || nb > far * 0.88;
        const la = span(A, a, end ? far : na), lb = span(B, b, end ? far : nb), J = end ? [] : jag(la[la.length - 1], lb[lb.length - 1]);
        add([...la, ...J, ...lb.reverse(), ...T.slice().reverse()]); if (end) return; a = na; b = nb; T = J;
      }
    };
    const n = low ? 8 : 10, ws = Array.from({ length: n }, () => rnd(0.55, 1.75)), sum = ws.reduce((x, y) => x + y, 0); let g = rnd(0, TAU); const rays = ws.map(x => { const L = ray(0, g, rnd(-0.22, 0.22)); g += x / sum * TAU; return L; });
    rays.forEach((A, i) => { const B = rays[(i + 1) % n]; grow(A, i === n - 1 ? B.map(p => [p[0], p[1] + TAU]) : B, 0, 0, [], 0); });
    return { shards: out, far };
  }

  const VS = `attribute vec2 aPos,aCen,aNrm;attribute vec4 aRnd;attribute vec3 aMix;uniform vec4 uBox;uniform vec2 uImp;uniform float uT,uFar,uCrack;varying vec2 vRest,vNrm,vTilt;varying vec3 vN;varying float vEdge,vAct,vSh,vFade,vR;
  vec3 rot(vec3 p,vec3 k,float a){float c=cos(a),s=sin(a);return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c);}
  void main(){vec2 d=aCen-uImp;float r=length(d);vec2 dir=d/max(r,1.);vec3 p=vec3(aPos-aCen,0.),n=vec3(0.,0.,1.);float u=max(0.,uT-aRnd.w);vec3 c=vec3(aCen,0.);float q=r/uFar;vFade=1.;
    if(uT>0.){vec3 k=normalize(vec3(cos(aRnd.x),sin(aRnd.x),.45*sin(aRnd.x*3.)));float a=aRnd.y*u;p=rot(p,k,a);n=rot(n,k,a);float v=(380.+1150.*fract(aRnd.z*7.3))*(1.15-.7*q);c.xy+=dir*v*u+vec2(sin(aRnd.x*5.)*70.*u,430.*u*u);c.z=(260.+1250.*aRnd.z)*(1.2-.8*q)*u;}
    else{float o=smoothstep(q-.02,q+.10,uCrack*.95)*uCrack;c.xy+=dir*o*(1.-q)*3.;}
    p+=c;vec2 m=uBox.xy+uBox.zw*.5;float z=min(p.z,820.),f=1000./(1000.-z);vFade=uT>0.?1.-smoothstep(.62,1.15,u+aRnd.w*.5):1.;vFade*=1.-smoothstep(520.,800.,p.z);vec2 s=m+(p.xy-m)*f;
    gl_Position=vec4((s-uBox.xy)/uBox.zw*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);vRest=aPos;vEdge=aMix.x;vAct=aMix.y;vSh=aMix.z;vNrm=aNrm;vN=n;vR=q;vTilt=vec2(cos(aRnd.x*2.),sin(aRnd.x*2.))*(.3+.7*aRnd.z);}`;
  const FS = `precision highp float;varying vec2 vRest,vNrm,vTilt;varying vec3 vN;varying float vEdge,vAct,vSh,vFade,vR;uniform sampler2D uTex;uniform vec4 uBox;uniform vec2 uImp;uniform float uT,uCrack,uLeak,uPx;uniform vec3 uC1,uC2;
  float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  void main(){if(uT<=0.&&vAct>8.)discard;float on=smoothstep(vAct-.004,vAct+.03,uCrack),near=smoothstep(vR-.02,vR+.12,uCrack);vec2 uv=(vRest-uBox.xy)/uBox.zw;uv+=vTilt*near*(uT>0.?.012:.0105);vec3 t=texture2D(uTex,uv).rgb;float w=vSh*uPx,e=1.-smoothstep(w*.35,w*1.5,vEdge),lit=dot(normalize(vNrm+1e-4),vec2(-.45,-.89));vec4 o;
    if(uT<=0.){vec3 c=t*(1.+near*(vTilt.x*.24+vTilt.y*.18));float g=exp(-vEdge/3.2)*on,g2=exp(-vEdge/20.)*on,nr=1.-vR*.75;c+=(uC1*g*.8+uC1*g2*.20*nr)*uLeak;c=mix(c,vec3(0.),(1.-smoothstep(w*.8,w*2.6,vEdge))*on*clamp(-lit,0.,1.)*.6);c+=mix(uC2,vec3(1.),.72)*e*on*(.18+.82*clamp(lit,0.,1.)+.4*uLeak*nr);
      float d=length(vRest-uImp),cr=smoothstep(40.,3.,d+22.*h(floor(vRest/4.)))*smoothstep(0.,.12,uCrack);c+=vec3(.8,.85,.95)*cr*(.2+.6*h(floor(vRest/2.5)));c+=mix(uC2,vec3(1.),.35)*smoothstep(260.,0.,d)*uLeak*uLeak*.38;o=vec4(c,1.);}
    else{vec3 N=normalize(vN+vec3(.17*sin(vRest.y*.021+vTilt.x*6.),.17*cos(vRest.x*.017+vTilt.y*6.),0.)),L=normalize(vec3(-.35,-.65,.68)),H=normalize(L+vec3(0.,0.,1.));float nz=abs(N.z),s=pow(abs(dot(N,H)),38.),s2=pow(abs(dot(N,normalize(vec3(.62,.2,.76)))),26.),f=pow(1.-nz,1.6),k=exp(-uT*7.5);
      vec3 c=t*(.35+.65*nz)*(.22+.78*k)+uC1*f*.55+mix(uC2,vec3(1.),.6)*(s*1.25+s2*.55);float ed=1.-smoothstep(w*.5,w*2.4,vEdge);float bd=.5+.5*sin(N.x*11.+N.y*7.+(vRest.x+vRest.y*.6)*.013);c+=mix(uC1,vec3(1.),.35)*bd*bd*.16;c+=mix(uC2,vec3(1.),.6)*ed*(.22+.6*abs(lit));float a=clamp(.18+.78*k+f*.35+s*.8+s2*.4+ed*.42+bd*bd*.10,0.,1.)*vFade;o=vec4(c*a,a);}
    gl_FragColor=o;}`;

  ZL.Glass = function (cv, o) {
    let gl = null; try { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: !!o.keep }); } catch (e) {} if (!gl) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const P = gl.createProgram(); try { gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error('link'); } catch (e) { console.warn('glass', e.message); return null; }
    gl.useProgram(P); const F = fracture(o), D = []; let n = 0;
    const tri = (a, b, c, cen, R, nrm, act, wd) => { const h = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1); for (const [p, e] of [[a, 0], [b, 0], [c, h]]) { D.push(p[0], p[1], cen[0], cen[1], nrm[0], nrm[1], R[0], R[1], R[2], R[3], e, act, wd); n++; } };
    for (const s of F.shards) {
      const r = Math.hypot(s.c[0] - o.cx, s.c[1] - o.cy) / F.far, R = [rnd(0, TAU), rnd(-1, 1) * (9 - 5 * r) + (Math.random() < 0.5 ? -2 : 2), Math.random(), r * 0.11 + rnd(0, 0.02)], L = s.poly;
      for (let i = 0; i < L.length; i++) {
        const a = L[i], b = L[(i + 1) % L.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; let nx = dy / l, ny = -dx / l; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (nx * (mx - s.c[0]) + ny * (my - s.c[1]) < 0) { nx = -nx; ny = -ny; }
        const ex = mx - o.cx, ey = my - o.cy, er = Math.hypot(ex, ey), along = Math.abs((dx * ex + dy * ey) / (l * (er || 1))), q = er / F.far;      // along≈1：放射狀的主裂縫，長得比較快也比較粗
        tri(a, b, s.c, s.c, R, [nx, ny], q * (along > 0.75 ? 0.72 : 1.02) + 0.012, along > 0.75 ? 1.25 - q * 0.5 : 0.85 - q * 0.2);
      }
    }
    for (let i = 0; i < (o.low ? 70 : 260); i++) {      // 細碎的玻璃渣
      const a = rnd(0, TAU), r = Math.pow(Math.random(), 1.7) * F.far * 0.8, c = [o.cx + Math.cos(a) * r, o.cy + Math.sin(a) * r], s = rnd(2.5, 11), t = rnd(0, TAU), q = [0, 1, 2].map(k => [c[0] + Math.cos(t + k * 2.1 + rnd(-0.5, 0.5)) * s, c[1] + Math.sin(t + k * 2.1 + rnd(-0.5, 0.5)) * s * rnd(0.4, 1)]), R = [rnd(0, TAU), rnd(-16, 16), rnd(0.45, 1), r / F.far * 0.09];
      const m = [(q[0][0] + q[1][0] + q[2][0]) / 3, (q[0][1] + q[1][1] + q[2][1]) / 3]; for (let k = 0; k < 3; k++) tri(q[k], q[(k + 1) % 3], m, m, R, [Math.cos(t + k * 2.1 + 1), Math.sin(t + k * 2.1 + 1)], 9, 1);
    }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(D), gl.STATIC_DRAW); let off = 0; for (const [k, c] of [['aPos', 2], ['aCen', 2], ['aNrm', 2], ['aRnd', 4], ['aMix', 3]]) { const l = gl.getAttribLocation(P, k); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, 52, off); } off += c * 4; }
    const U = k => gl.getUniformLocation(P, k), rgb = s => s.split(',').map(x => +x / 255), C1 = rgb(o.c1), C2 = rgb(o.c2), uT = U('uT'), uC = U('uCrack'), uL = U('uLeak');
    gl.uniform4f(U('uBox'), o.x0, o.y0, o.w, o.h); gl.uniform2f(U('uImp'), o.cx, o.cy); gl.uniform1f(U('uFar'), F.far); gl.uniform1f(U('uPx'), Math.max(1, 1.25 / o.q)); gl.uniform3fv(U('uC1'), C1); gl.uniform3fv(U('uC2'), C2);
    gl.viewport(0, 0, cv.width, cv.height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    return {
      n: F.shards.length,
      image(src) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); },
      /** t ≤ 0：還沒碎（crack 0～1.2 裂到多遠、leak 透光多強）；t > 0：碎掉之後幾秒 */
      draw(t, crack, leak) { const b = Math.min(1, 0.35 + leak * 0.6), z = t > 0 ? [0, 0, 0, 0] : [0, 1, 2].map(i => (C1[i] * 0.3 + C2[i] * 0.7) * b).concat(1); gl.clearColor(...z); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(uT, t); gl.uniform1f(uC, crack); gl.uniform1f(uL, leak); gl.drawArrays(gl.TRIANGLES, 0, n); },
      free() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
  };
})();
