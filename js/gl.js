/* 抽卡、登場用的 WebGL 小引擎：一張畫布大家輪流用（ZL.GL.mount），場景先畫到離屏、取亮的地方做光暈，再合成到螢幕。
 * 場景＝{ draw(g, t, dt) → { bloom, flash, zoom, ab, vig, sat… }, res 解析度倍率, asp 固定寬高比 }；回傳 over:1 就是透明疊在畫面上（發光的地方加亮、dark 壓暗底下）；t 是秒。拍測試影片時可以用 ZL.GL.clock 自己給時間。沒有 WebGL 就是 ZL.GL.ok() === false。 */
(function () {
  const TAU = Math.PI * 2, V = ZL.V;
  let gl = null, two = false, cv = null, tried = false, half = null, W = 0, H = 0, scene = null, t0 = 0, last = 0, raf = 0, q = 1, slow = .016, frames = 0, idle = 0, skip = 0, was = 0, q0 = 1, fixed = false;
  const QK = 'zl-glq'; try { const o = JSON.parse(localStorage.getItem(QK) || 'null'); if (o && Date.now() - o.t < 6048e5 && o.q >= .5 && o.q <= 1) q = o.q; } catch (e) {}      // 這支手機上次降到多少，記一個禮拜
  const progs = {}, texs = {}, meshes = {}; let F = null;

  /* ---------- 矩陣（直行優先，跟 WebGL 一樣） ---------- */
  const M = {
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; },
    persp(fov, asp, n, f) { const k = 1 / Math.tan(fov / 2); return [k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
    look(e, c, u) { let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; const n = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; z = n(z); const s = n(x(u, z)), v = x(z, s); return [s[0], v[0], z[0], 0, s[1], v[1], z[1], 0, s[2], v[2], z[2], 0, -d(s, e), -d(v, e), -d(z, e), 1]; },
    t: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], s: (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
    rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }, ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }, rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
    all(...m) { return m.reduce((a, b) => M.mul(a, b)); }, pt(m, p) { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [0, 1, 2].map(i => (m[i] * p[0] + m[i + 4] * p[1] + m[i + 8] * p[2] + m[i + 12]) / w); }
  };

  /* ---------- 開關 ---------- */
  function init() {
    if (tried) return !!gl; tried = true; cv = document.createElement('canvas'); cv.className = 'glcv'; const o = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!GL.keep };
    try { gl = cv.getContext('webgl2', o); two = !!gl; if (!gl) gl = cv.getContext('webgl', o); } catch (e) {} if (!gl) return false;
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; scene = null; for (const x of [progs, texs, meshes]) for (const k in x) delete x[k]; F = null; tried = false; });
    if (two) { if (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) half = gl.HALF_FLOAT; return true; }
    const hf = gl.getExtension('OES_texture_half_float'); if (hf) { gl.getExtension('OES_texture_half_float_linear'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('WEBGL_color_buffer_float'); half = hf.HALF_FLOAT_OES; }
    return true;
  }
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  /** 編譯一次就留著：p.u.名稱 是 uniform 的位置 */
  function prog(name, vs, fs) {
    if (progs[name]) return progs[name]; const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'precision highp float;' + vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision highp float;' + fs)); ['a0', 'a1', 'a2'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type }; } return (progs[name] = { p, u });
  }
  let cur = null;
  /** 換程式並設定參數：數字、陣列、[貼圖] */
  function use(P, o) {
    if (cur !== P) { gl.useProgram(P.p); cur = P; } let unit = 0;
    for (const k in o) { const u = P.u[k]; if (!u) continue; const v = o[k]; if (u.t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.t || v); gl.uniform1i(u.l, unit++); } else if (u.t === gl.FLOAT) gl.uniform1f(u.l, v); else if (u.t === gl.FLOAT_VEC2) gl.uniform2fv(u.l, v); else if (u.t === gl.FLOAT_VEC3) gl.uniform3fv(u.l, v); else if (u.t === gl.FLOAT_VEC4) gl.uniform4fv(u.l, v); else if (u.t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.l, false, v); }
  }
  /** 網格：attrs＝[[資料, 幾個一組]…]、idx 可以不給 */
  function mesh(name, make) {
    if (meshes[name]) return meshes[name]; const m = make(), o = { a: m.a.map(([d, n]) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return [b, n]; }), n: m.i ? m.i.length : m.a[0][0].length / m.a[0][1], i: null, m: m.points ? gl.POINTS : gl.TRIANGLES };
    if (m.i) { o.i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW); } return (meshes[name] = o);
  }
  function draw(m, n) { for (let i = 0; i < 3; i++) { const a = m.a[i]; if (a) { gl.bindBuffer(gl.ARRAY_BUFFER, a[0]); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a[1], gl.FLOAT, false, 0, 0); } else gl.disableVertexAttribArray(i); } if (m.i) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.drawElements(m.m, n || m.n, gl.UNSIGNED_SHORT, 0); } else gl.drawArrays(m.m, 0, n || m.n); }
  const quad = () => mesh('quad', () => ({ a: [[[-1, -1, 1, -1, -1, 1, 1, 1], 2]], i: [0, 1, 2, 2, 1, 3] })), grid = (nu, nv) => mesh(`g${nu}_${nv}`, () => { const d = [], i = []; for (let y = 0; y <= nv; y++) for (let x = 0; x <= nu; x++) d.push(x / nu, y / nv); for (let y = 0; y < nv; y++) for (let x = 0; x < nu; x++) { const k = y * (nu + 1) + x; i.push(k, k + 1, k + nu + 1, k + nu + 1, k + 1, k + nu + 2); } return { a: [[d, 2]], i }; });
  const cube = () => mesh('cube', () => { const p = [], n = [], u = [], i = []; for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const b = p.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const v = [0, 0, 0], N = [0, 0, 0]; v[ax] = s * .5; N[ax] = s; v[(ax + 1) % 3] = x * .5; v[(ax + 2) % 3] = y * .5; p.push(...v); n.push(...N); u.push(v[0] + .5, v[1] + .5); } i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } return { a: [[p, 3], [n, 3], [u, 2]], i }; });
  /** 一堆亂數點，位置在著色器裡算 */
  const dots = n => mesh('dots' + n, () => { const d = []; for (let i = 0; i < n * 4; i++) d.push(Math.random()); return { a: [[d, 4]], points: 1 }; });

  /* ---------- 貼圖 ---------- */
  const pow2 = n => (n & (n - 1)) === 0;      // nomip：不做縮圖（動畫圖集用，省記憶體）
  function tex(name, src, o) {
    o = o || {}; if (texs[name] && !o.again) return texs[name]; if (typeof src === 'function') src = src(); const t = (texs[name] && texs[name].t) || gl.createTexture(), w = src.width || src.naturalWidth, h = src.height || src.naturalHeight; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !o.noflip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const mip = !o.nomip && (two || (pow2(w) && pow2(h))), wr = o.wrap && mip ? gl.REPEAT : gl.CLAMP_TO_EDGE; if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    return (texs[name] = { t, w, h });
  }
  const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  /** 可以無縫接起來的雲霧雜訊：r、g、b、a 四種大小 */
  function noise() {
    if (texs.noise) return texs.noise; const N = 256, d = new Uint8Array(N * N * 4), rnd = window.ZLR ? window.ZLR.rng(77) : Math.random;
    for (let ch = 0; ch < 4; ch++) { const A = new Float32Array(N * N); let amp = 1, sum = 0; for (let o = 0; o < 5; o++) { const c = 4 << (o + (ch & 1)), G = Float32Array.from({ length: c * c }, rnd), s = N / c; sum += amp; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / s, v = y / s, a = Math.floor(u), b = Math.floor(v); let fx = u - a, fy = v - b; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a1 = (a + 1) % c, b1 = (b + 1) % c; A[y * N + x] += amp * ((G[b * c + a] * (1 - fx) + G[b * c + a1] * fx) * (1 - fy) + (G[b1 * c + a] * (1 - fx) + G[b1 * c + a1] * fx) * fy); } amp *= .55; } for (let i = 0; i < N * N; i++) d[i * 4 + ch] = Math.max(0, Math.min(255, ((A[i] / sum - .5) * 2.1 + .5) * 255)); }
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); const set = m => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, m], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }; set(gl.LINEAR_MIPMAP_LINEAR);
    const t2 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); set(gl.LINEAR); texs.noise0 = { t: t2, w: N, h: N }; return (texs.noise = { t, w: N, h: N });
  }
  /* 圖檔：讀過就留著；丟掉畫面之後過一會兒才清 */
  const imgs = {}, load = src => imgs[src] || (imgs[src] = new Promise(r => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => r(i), () => r(i)); i.onerror = () => { delete imgs[src]; r(null); }; i.src = src; }));

  /* ---------- 離屏畫布與後製 ---------- */
  function target(w, h, depth) {
    const make = ty => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, two && ty !== gl.UNSIGNED_BYTE ? gl.RGBA16F : gl.RGBA, w, h, 0, gl.RGBA, ty, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let d = null; if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { t, f, d, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE }; };
    let r = half ? make(half) : null; if (!r || !r.ok) { if (r) drop(r); half = null; r = make(gl.UNSIGNED_BYTE); } return r;
  }
  const drop = r => { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); if (r.d) gl.deleteRenderbuffer(r.d); };
  function size() {
    const k = Math.min(ZL.SET && ZL.SET.fx === 'low' ? 1.1 : 2.2, devicePixelRatio || 1) * q * (scene && scene.res || 1), A = scene && scene.asp, vw = A ? Math.max(V.VW, V.VH * A) : V.VW, vh = A ? vw / A : V.VH, w = Math.max(320, Math.round(vw * V.s * k)), h = Math.max(200, Math.round(vh * V.s * k)); if (F && w === W && h === H) return;      // asp：這一幕固定比例（畫布放在自己裁切的框裡）
    W = w; H = h; cv.width = W; cv.height = H; if (F) [F.a, F.b, F.c, F.d, F.e].forEach(drop);
    const w4 = W >> 2, h4 = H >> 2, w8 = W >> 4, h8 = H >> 4; F = { a: target(W, H, true), b: target(w4, h4), c: target(w4, h4), d: target(w8, h8), e: target(w8, h8) };
  }
  const VQ = 'attribute vec2 a0;varying vec2 uv;void main(){uv=a0*.5+.5;gl_Position=vec4(a0,0.,1.);}';
  const bind = f => { gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.f : null); gl.viewport(0, 0, f ? f.w : W, f ? f.h : H); };
  const blend = m => { if (!m) { gl.disable(gl.BLEND); return; } gl.enable(gl.BLEND); m === 'add' ? gl.blendFunc(gl.ONE, gl.ONE) : gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
  function post(o) {
    gl.disable(gl.DEPTH_TEST); blend(0); const Q = quad();
    const br = prog('bright', VQ, 'varying vec2 uv;uniform sampler2D s;uniform vec2 px;uniform float th;void main(){vec3 c=(texture2D(s,uv+px*vec2(-1.,-1.)).rgb+texture2D(s,uv+px*vec2(1.,-1.)).rgb+texture2D(s,uv+px*vec2(-1.,1.)).rgb+texture2D(s,uv+px).rgb)*.25;c=clamp(c,0.,30.);float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(th,th+.55,l),1.);}');
    const bl = prog('blur', VQ, 'varying vec2 uv;uniform sampler2D s;uniform vec2 px;void main(){vec3 c=texture2D(s,uv).rgb*.227;c+=(texture2D(s,uv+px*1.385).rgb+texture2D(s,uv-px*1.385).rgb)*.316;c+=(texture2D(s,uv+px*3.231).rgb+texture2D(s,uv-px*3.231).rgb)*.0702;gl_FragColor=vec4(c,1.);}');
    const pass = (P, to, from, u) => { bind(to); use(P, Object.assign({ s: from }, u)); draw(Q); };
    pass(br, F.b, F.a, { px: [1 / W, 1 / H], th: o.th == null ? .5 : o.th }); for (let i = 0; i < 2; i++) { pass(bl, F.c, F.b, { px: [(1 + i) / F.b.w, 0] }); pass(bl, F.b, F.c, { px: [0, (1 + i) / F.b.h] }); }
    pass(bl, F.d, F.b, { px: [.5 / F.d.w, 0] }); for (let i = 0; i < 2; i++) { pass(bl, F.e, F.d, { px: [(1.3 + i) / F.d.w, 0] }); pass(bl, F.d, F.e, { px: [0, (1.3 + i) / F.d.h] }); }
    const fin = prog('final', VQ, `varying vec2 uv;uniform sampler2D s,b1,b2;uniform vec2 c0,px;uniform float bloom,flash,white,zoom,ab,vig,sat,T,dim;uniform vec3 fc;
      uniform float aa,over,cov,dark;const vec3 LU=vec3(.299,.587,.114);vec3 tx(vec2 p){return texture2D(s,p).rgb;}float lu(vec3 c){return dot(min(c,1.),LU);}
      vec3 fx(vec2 p){vec3 m=tx(p);float a=lu(tx(p-px)),b=lu(tx(p+vec2(px.x,-px.y))),c=lu(tx(p+vec2(-px.x,px.y))),d=lu(tx(p+px)),e=lu(m),lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));if(hi-lo<.05)return m;vec2 v=vec2((c+d)-(a+b),(a+c)-(b+d));v=clamp(v/(min(abs(v.x),abs(v.y))+max((a+b+c+d)*.03,.008)),-8.,8.)*px;vec3 A=.5*(tx(p-v*.1667)+tx(p+v*.1667)),B=A*.5+.25*(tx(p-v*.5)+tx(p+v*.5));float l=lu(B);return l<lo||l>hi?A:B;}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+T)*43758.5453);}
      void main(){vec2 d=uv-c0;vec3 c;if(zoom>.002){c=vec3(0.);float j=h(uv)*.12;for(int i=0;i<8;i++){float k=1.-zoom*(float(i)/8.+j);c+=texture2D(s,c0+d*k).rgb;}c/=8.;}else if(ab>.0005){c=vec3(texture2D(s,uv-d*ab).r,texture2D(s,uv).g,texture2D(s,uv+d*ab).b);}else c=aa>.5?fx(uv):texture2D(s,uv).rgb;
        c+=texture2D(b1,uv).rgb*bloom+texture2D(b2,uv).rgb*bloom*1.15;c*=dim;{vec2 e=d*vec2(px.y/px.x,1.);float q=dot(e,e);c=c*(1.+flash*.5)+fc*flash*.35*exp(-q*2.2);c=mix(c,vec3(1.15)*mix(fc,vec3(1.),.75),clamp(flash*1.1*exp(-q*9.),0.,1.));}float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);
        {vec3 x=max(c-.70,0.);c=min(c,vec3(.70))+.30*(1.-exp(-x/.42));}c*=1.-vig*dot(d,d)*1.5*(1.-.75*smoothstep(.55,1.,dot(c,LU)));c*=1.+white*3.;c=mix(c,mix(vec3(1.),fc,.10),smoothstep(.30,.92,white));if(over>.5){c=clamp(c,0.,1.);gl_FragColor=vec4(c,clamp(max(c.r,max(c.g,c.b))*cov+dark+min(texture2D(s,uv).a,.8),0.,1.));}else{c+=(h(uv+.37)-.5)*.012;gl_FragColor=vec4(clamp(c,0.,1.),1.);}}`);
    pass(fin, null, F.a, { b1: F.b, b2: F.d, c0: o.c || [.5, .5], px: [1 / W, 1 / H], bloom: o.bloom == null ? .8 : o.bloom, aa: o.aa || 0, over: o.over || 0, cov: o.cov == null ? .6 : o.cov, dark: o.dark || 0, flash: o.flash || 0, white: o.white || 0, zoom: o.zoom || 0, ab: o.ab || 0, vig: o.vig == null ? .8 : o.vig, sat: o.sat == null ? 1 : o.sat, dim: o.dim == null ? 1 : o.dim, fc: o.fc || [1, 1, 1], T: (last % 61) * .13 });
  }

  /* ---------- 每一格 ---------- */
  function render(t, dt) { if (!gl || !scene) return; size(); bind(F.a); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, scene.over ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); cur = null; const o = scene.draw(GL, t, dt) || {}; gl.depthMask(true); post(o); }
  const now = () => (GL.clock == null ? performance.now() / 1000 : GL.clock);
  /** 手機跑不動就降一點解析度。戰鬥裡的特效都很短，所以要跨特效一直累積；降了也沒變快，代表是省電模式鎖 30 格或別的東西慢，就調回來 */
  function pace(d) {
    frames++; slow = slow * .92 + d * .08; if (fixed) return;
    if (was) { if (frames > 45) { if (slow > was * .9) { q = q0; fixed = true; } was = 0; frames = 0; try { localStorage.setItem(QK, JSON.stringify({ q, t: Date.now() })); } catch (e) {} } }
    else if (frames > 24 && slow > .027 && q > .55) { was = slow; q0 = q; q *= .8; frames = 0; }
  }
  function loop() {
    if (!scene) { raf = 0; return; } raf = requestAnimationFrame(loop); const n = now(), dt = Math.min(.05, Math.max(0, n - last)); if (GL.clock == null) { if (skip) skip = 0; else pace(Math.min(.06, n - last)); }
    last = n; if (GL.clock == null) render(n - t0, dt);
  }
  /** 換上一個場景。el＝要放畫布的地方 */
  function mount(el, s, at) { if (!init()) return false; clearTimeout(idle); if (cv.parentNode !== el) el.insertBefore(cv, el.firstChild); scene = s; t0 = now() - (at || 0); last = now(); skip = 1; cv.style.display = ''; try { size(); render(at || 0, 0); } catch (e) { console.warn('gl', e.message); scene = null; return false; } if (!raf) raf = requestAnimationFrame(loop); return true; }
  /** 收起來。30 秒沒人用就把貼圖丟掉，省記憶體 */
  function stop(s) { if (s && scene !== s) return; scene = null; if (cv) { cv.style.display = 'none'; if (cv.parentNode) cv.remove(); } clearTimeout(idle); idle = setTimeout(tidy, 30e3); }
  function tidy() { if (scene || !gl) return; for (const k in texs) { gl.deleteTexture(texs[k].t); delete texs[k]; } if (F) { [F.a, F.b, F.c, F.d, F.e].forEach(drop); F = null; } for (const k in imgs) delete imgs[k]; }
  /** 熱身：趁沒人看的時候先把每個時間點畫一次，著色器都編好，正式演的時候才不會頓一下 */
  async function warm(s, times) { for (const t of times) { await new Promise(r => setTimeout(r, 70)); if (scene || !init()) return false; scene = s; try { size(); render(t, .016); } catch (e) { console.warn('warm', e.message); scene = null; return false; } scene = null; } clearTimeout(idle); idle = setTimeout(tidy, 90e3); return true; }
  const GL = ZL.GL = { ok: () => init(), M, TAU, prog, use, draw, mesh, quad, grid, cube, dots, tex, paint, noise, load, mount, stop, warm, render, free(n) { if (texs[n] && gl) gl.deleteTexture(texs[n].t); delete texs[n]; }, blend, VQ, clock: null, get q() { return q; }, pace, texs, get gl() { return gl; }, get W() { return W; }, get H() { return H; }, get asp() { return W / H; }, get t() { return now() - t0; }, seek(t) { t0 = now() - t; }, on: s => !!scene && scene === s, get idle() { return !scene; }, set q(x) { q = x; } };
})();
