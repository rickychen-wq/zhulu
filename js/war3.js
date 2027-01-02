/* 立體戰場接進戰鬥播放：battle.js 算好順序，這裡負責把它演成兩軍交戰。
 * 支援的手機（WebGL2）才會用；不支援、或特效關到最低，就照原本的圖卡演。 */
(function () {
  ZL.W3ON = 0;      // 立體戰場要不要開：0＝先收起來，戰鬥一律用圖卡演
  const R = window.ZLR, { SFX, SET } = ZL;
  /* 每位武將在戰場上的樣子：帽子｜鬍子｜兵器｜衣服｜甲｜馬｜披風 */
  const CFG = {
    guanyu: 'band|long|yanyue|28683e|807652|822214|22623a', zhangfei: 'band|full|she|34303a|6a5846|28231f|7a2822', zhaoyun: 'helm||lance|ced6d6|b0bcc4|e2ded6|469682', zhugeliang: 'scholar|short|fan|ced8d4|8aa698|7c5e40|3c826e', liubei: 'crown|short|jian|2f7048|a08a52|d8cfc0|2c6e46', machao: 'wing||lance|d8dce0|c4ccd6|e6e2da|3a78b0', huangzhong: 'helm|long|bow|8a6428|b08a48|8a5a34|86401e', weiyan: 'helm|full|yanyue|7a3020|6c5a50|4a2a1c|86281a', jiangwei: 'helm||lance|2c7a5c|98a8a0|b8a890|2a7658', huangyueying: 'bun||jian|3c8a6c|a89868|a07850|d0c090', madai: 'helm|short|yanyue|3a6c8c|8a98a0|7a5a40|3a6c8c', liaohua: 'helm|short|yanyue|3a7a50|80887c|6a4a34|3a7a50', zhoucang: 'band|full|yanyue|2f5c3c|6a5c4a|4a3426|2f5c3c', guanping: 'helm||yanyue|3a8a58|90987c|8a5a3a|3a8a58', guanxing: 'helm||yanyue|3a9a60|a0a080|7a3018|3a9a60',
    caocao: 'crown|full|jian|3a4280|68647a|2c2622|323a88', simayi: 'scholar|short|fan|4e3e72|6a6080|302a2a|44346a', guojia: 'band||fan|7068a8|8a82a8|6a5a50|6058a0', xiahoudun: 'helm|full|yanyue|2c4a84|747c90|3a2a22|2c4a84', zhangliao: 'helm|short|yanyue|28589a|8894a6|5c4030|28589a', dianwei: 'band|full|mace|4a3e3a|74624e|342a20|5a3020', xuchu: 'band|full|axe|74402a|847256|5a4030|66301e', xuhuang: 'helm|short|axe|2e548e|8e9aac|6a4a34|2e548e', caoren: 'helm|short|shuo|304c8c|8490a4|4a3a30|304c8c', zhanghe: 'wing|short|lance|60409a|9890b0|6a5a54|60409a', yuejin: 'helm|short|shuo|34609c|808ca0|5a4232|34609c', yujin: 'helm|full|shuo|3c5a86|8088a0|4c3a30|3c5a86', pangde: 'helm|full|yanyue|44444e|7a7a86|ddd6cc|46465e',
    sunquan: 'crown|short|jian|a83028|ba924e|7a4a2c|ac3028', zhouyu: 'helm||jian|b83c2e|c8a260|d8cdb8|c03828', sunce: 'wing||lance|b03024|cca258|7a3018|bc3024', luxun: 'band||jian|cc563e|c8b080|9a7050|c84a34', lumeng: 'helm|short|ji|98322a|988062|4a3226|98322a', ganning: 'band|full|ji|842a24|98764a|3a2a22|c8a040', taishici: 'helm|short|bow|a8442e|ac9062|6a4028|a8442e', huanggai: 'helm|full|mace|883226|88785e|5a4030|883226', zhoutai: 'helm|full|yanyue|8c3428|80705a|3c2c24|8c3428', lingtong: 'helm||lance|b04030|a89468|6a4632|b04030', dingfeng: 'helm|short|yanyue|9c3a2c|8c7c62|54402f|9c3a2c', chengpu: 'helm|short|she|8a3a28|94805e|50392a|8a3a28', sunshangxiang: 'bun||bow|b42c28|c4824e|966440|bc2c2c',
    lubu: 'pheas||ji|861e22|c49a48|8c1e12|a81e1e', diaochan: 'bun||jian|cc6096|d6a8b8|d8c8c0|dc78a8', dongzhuo: 'crown|full|jian|34303a|866640|3a2a22|661f1f', yuanshao: 'crown|short|jian|a88230|c8a860|c8b090|a88230', yanliang: 'helm|full|yanyue|946228|948264|7a4a2c|946228', wenchou: 'helm|full|lance|6a3480|80748c|40302a|6a3480', huaxiong: 'helm|full|yanyue|4a3230|7a6658|3a2a26|6a2420', zhangjiao: 'scholar|long|jian|cca434|a89058|6a5040|d4ac30', huatuo: 'scholar|long|fan|70a070|8a9a80|8a7050|70a070',
    xiahouyuan: 'band|short|bow|2c4a84|8a7a5c|3a3a44|2c4a84', zhenji: 'bun||fan|a8c0dc|d0d8e4|34466e|8cb0dc', pangtong: 'band|short|fan|5a3a2c|8a6a4a|3a2a22|b8542c', xushu: 'band||jian|5a7464|94a094|4a5a50|5a7464', lusu: 'scholar|full|ji|7c2430|a8885c|30262a|7c2430', xiaoqiao: 'bun||fan|c84c44|ecdcc4|d8a878|d85850'
  };
  const hx = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  const cfgOf = u => {
    const s = CFG[u.id], c = s ? s.split('|') : null, col = R.GEN[u.id] && ZL.Vx && ZL.Vx.col ? ZL.Vx.col(u.id) : null, fx = col && col.c1 ? col.c1.split(',').map(x => x / 255) : [1, .75, .4]; if (!c) return { hat: 'helm', beard: 'short', w: u.tp === 'arc' ? 'bow' : u.tp === 'cav' ? 'shuo' : 'lance', c2: [104, 98, 100], fx };
    const o = { hat: c[0], beard: c[1], w: c[2], c1: hx(c[3]), c2: hx(c[4]), c3: hx(c[5]), c4: hx(c[6]), fx }; if (/^影/.test(u.name)) { o.c1 = [40, 30, 62]; o.c2 = [62, 54, 86]; o.c4 = [52, 34, 88]; o.c3 = [30, 26, 34]; } return o;
  };
  const TERR = { 平原: 'plain', 農田: 'farm', 森林: 'forest', 丘陵: 'hill', 山地: 'mount', 河岸: 'river', 城池: 'city' };
  const MG = 26;      // 畫布四邊多留一點，畫面震動時才不會露出黑邊
  let E = null, W = null, cv = null, able = null, raf = 0, last = 0, on = false, U = null, host = null, army = null, q = 1, slow = .016, nf = 0, hold = 0, lost = false, was = 0, q0 = 1, fixed = false, weak = false, bgOn = '', wide = 0, shotN = 0;
  /** 這支手機能不能用 */
  const ok = () => { if (!ZL.W3ON) return false; if (able != null) return able && SET.fx !== 'low' && SET.field !== false; try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); able = !!g && g.getParameter(g.MAX_VERTEX_TEXTURE_IMAGE_UNITS) > 0; if (g) { const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } } catch (e) { able = false; } return able && SET.fx !== 'low' && SET.field !== false; };
  const img = s => new Promise((r, j) => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => r(i), () => r(i)); i.onerror = () => j(new Error(s)); i.src = s; });
  function init() {
    if (E && !lost) return true; if (cv && cv.parentNode) cv.remove(); lost = false; army = null; bgOn = ''; cv = document.createElement('canvas'); cv.className = 'w3c'; E = ZL.Field.make(cv, { keep: !!ZL.shotMode }); if (!E) { able = false; return false; } cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; if (host) host.classList.remove('w3'); });      // 畫面被系統收走：這一場先不畫，下一場重新建
    try { weak = Date.now() - (+localStorage.getItem('zl-w3low') || 0) < 12096e5; } catch (e) {}
    W = ZL.War.make(E, { low: weak, font: 'Brush, serif', sfx: (k, v) => { if (!on || !SFX) return; const f = { clang: () => SFX.clang(), boom: () => SFX.boom(), arrow: () => SFX.arrow(), hoof: () => (SFX.trot || SFX.boom)(), fall: () => SFX.thud ? SFX.thud(v) : 0, clink: () => SFX.clink ? SFX.clink(v) : 0 }[k]; if (f) f(); } }); return true;
  }
  /** 先把模型和戰場圖載好（模型只載一次） */
  const warm = async terr => { if (!ok() || !init()) return false; army = army || E.load('assets/fld/army.json').catch(e => { army = null; throw e; }); const b = 'assets/' + (terr && TERR[terr] ? 'bt/' + TERR[terr] : 'bg-battle') + '.webp'; const [, im] = await Promise.all([army, bgOn === b ? null : img(b), document.fonts && document.fonts.load ? document.fonts.load('40px Brush', '關').catch(() => 0) : 0]); if (im) { E.setBg(im); bgOn = b; } return true; };
  const size = () => { const V = ZL.V, k = Math.min(2, V.s * (window.devicePixelRatio || 1)) * q; E.size(V.VW + MG * 2, V.VH + MG * 2, k); };
  function frame(now) { if (!on) { raf = 0; return; } raf = requestAnimationFrame(frame); const d = Math.min(.06, (now - last) / 1000); last = now; if (document.hidden) return; tick(d); pace(d); }
  /** 走一格。hold＝特寫蓋住畫面的時候停下來 */
  function tick(d) { if (hold) return; W.step(d); if (!lost) { size(); W.draw(); } if (U) plates(); }
  /** 跑不動就降解析度；降了也沒變快，代表是省電模式鎖 30 格，就調回來。降到底還是很慢，下次少畫一些兵 */
  function pace(d) {
    nf++; slow = slow * .93 + d * .07; if (fixed) return; if (was) { if (nf > 45) { if (slow > was * .9 && was < .037) { q = q0; fixed = true; } was = 0; nf = 0; } return; }
    if (nf > 40 && slow > .026) { if (q > .52) { was = slow; q0 = q; q = Math.max(.5, q * .8); nf = 0; } else if (slow > .04 && !W.low) { W.low = true; W.back = []; nf = 0; try { localStorage.setItem('zl-w3low', Date.now()); } catch (e) {} } }
  }
  const w = x => W.u[x.side][x.i];
  /** 一隊在 1280×720 場景裡的位置（特效、數字用） */
  const at = (x, y) => { const u = w(x), g = u.g, V = ZL.V, L = u.alive ? W.ctr(u) : [g.x, g.z], [a, b] = W.proj(L[0] * .5 + g.x * .5, y == null ? 1.5 : y, L[1] * .5 + g.z * .5); return [(a * (V.VW + MG * 2) - MG - V.sx) / V.sk, (b * (V.VH + MG * 2) - MG - V.sy) / V.sk]; };
  function plates() { const V = ZL.V, all = []; for (const us of U) for (const x of us) { const u = w(x), g = u.g; if (!u.alive && x.pl.classList.contains('gone')) continue; const [a, b] = W.proj(g.x, g.k === 'gn' && g.st === 'd' ? 1.4 : 3.75, g.z), X = Math.max(-V.sx / V.sk + 70, Math.min(1280 + V.sx / V.sk - 70, (a * (V.VW + MG * 2) - MG - V.sx) / V.sk)), n = Object.keys(x.st).length, Y = Math.max(n ? 184 : 154, (b * (V.VH + MG * 2) - MG - V.sy) / V.sk); all.push([x, X, Y, n]); }
    /* 名牌疊在一起就往上下推開 */
    all.sort((p, r) => p[2] + p[0].i * 5 - r[2] - r[0].i * 5); for (let i = 1; i < all.length; i++) for (let j = 0; j < i; j++) { const h = all[i][3] ? 75 : 47; if (Math.abs(all[i][1] - all[j][1]) < 172 && all[i][2] - all[j][2] < h) all[i][2] = all[j][2] + h; }
    for (const [x, X, Y] of all) { const g = w(x).g; x.px = x.px == null ? X : x.px + (X - x.px) * .35; x.py = x.py == null ? Y : x.py + (Y - x.py) * .35; x.pl.style.transform = `translate(${x.px.toFixed(1)}px,${x.py.toFixed(1)}px) translate(-50%,-100%)`; x.pl.style.zIndex = 10 + Math.round(g.z + 8); } }
  /** 開一場：units＝battle.js 的 U */
  function start(root, units, B) {
    U = units; host = root; if (cv.parentNode !== root) root.insertBefore(cv, root.querySelector('.wxl')); root.classList.add('w3'); const fac = s => { const m = units[s][0], G = m && R.GEN[m.u.id]; return G ? G.f : 'dark'; }; W.setup(units.map((us, s) => us.map(x => ({ id: x.u.id, name: x.u.name.replace(/^影·?/, ''), tp: x.u.tp, hp: x.hp, max: x.max, fac: fac(s), cfg: cfgOf(x.u), flag: R.GEN[x.u.id] ? null : '軍' }))), TERR[B.terr] || 'dusk'); if (B.night) { const e = E.env; e.tint = [.60, .64, .92]; e.sunC = [1.05, 1.1, 1.5]; e.skyC = [.32, .37, .56]; e.rimC = B.terr === '城池' ? [2.3, 1.15, .6] : [1.1, 1.3, 2.0]; e.fogC = [.10, .11, .20]; }
    ZL.FX.still = v => W.shake(Math.min(.85, v * .034)); hold = 0; shotN = 0; on = true; last = performance.now(); W.focus = null; W.shot({ e: [-1.6, 2.0, 7.2], c: [-6.2, 1.9, -1.4], f: 36 }, 1); W.shot({ e: [-2.8, 2.5, 7.6], c: [-5.4, 1.9, -1.2], f: 35, k: .9 }); size(); if (!raf && !ZL.stepMode) raf = requestAnimationFrame(frame);
  }
  /** 選單的背景：兩軍列陣，鏡頭慢慢晃 */
  function show(el, r, terr) {
    U = null; host = el; if (cv.parentNode !== el) el.insertBefore(cv, el.firstChild); const f = u => { const G = R.GEN[u && u.id]; return G ? G.f : 'dark'; }; W.setup([r.a, r.d].map(L => L.map(u => ({ id: u.id, name: u.name, tp: u.tp, hp: 12000, max: 12000, fac: f(L[0]), cfg: cfgOf(u) }))), TERR[terr] || 'dusk'); W.focus = null; hold = 0; on = true; last = performance.now(); const P = [{ e: [-11.6, 3.5, 10.6], c: [-10.4, 2.1, -1.6], f: 34 }, { e: [-7.6, 4.0, 12.2], c: [-7.9, 2.1, -1.6], f: 34 }]; W.shot(P[0], 1); W.shot(Object.assign({ k: .12 }, P[1])); W.drift = P; size(); if (!raf && !ZL.stepMode) raf = requestAnimationFrame(frame);
  }
  /** 只要戰場、不要戰鬥流程（三路用）。sides 直接給 War.setup 的格式 */
  function stage(el, sides, terr) { U = null; host = el; if (cv.parentNode !== el) el.insertBefore(cv, el.firstChild); W.setup(sides, TERR[terr] || 'dusk'); W.focus = null; W.ts = 1; hold = 0; on = true; last = performance.now(); size(); if (!raf && !ZL.stepMode) raf = requestAnimationFrame(frame); }
  const stop = () => { on = false; ZL.FX.still = null; if (raf) cancelAnimationFrame(raf); raf = 0; if (host) host.classList.remove('w3'); if (E && !lost) E.size(2, 2, 1); };
  /* 快要打了（打開戰報、配將）就先把戰場載好，按下去不用等 */
  { const pb = ZL.preBattle; if (pb) ZL.preBattle = (l, terr) => { pb(l, terr); if (!on && ok()) warm(terr).catch(() => {}); }; }
  const SHOTS = ['left', 'high', 'right', 'low', 'wide'];
  ZL.B3 = {
    ok, warm, start, show, stage, stop, at, tick, get W() { return W; }, get E() { return E; }, get on() { return on; }, set hold(v) { hold = v; if (!v) last = performance.now(); }, set speed(v) { if (W) W.ts = v; },
    /** 開場：從自己這邊的將旗後面掃過去，再拉開看兩軍 */
    intro() { W.shot({ e: [1.6, 2.0, 7.2], c: [6.2, 1.9, -1.4], f: 36 }, 1); W.shot({ e: [2.8, 2.5, 7.6], c: [5.4, 1.9, -1.2], f: 35, k: .9 }); }, form() { W.shot(W.SH.form); }, charge() { W.shot(Object.assign({}, W.SH.low, { k: 1.5 })); W.charge(); }, wide(k) { W.shot(Object.assign({}, W.SH.wide, { k: k || 2.4 })); },
    round() { W.shot(W.SH[SHOTS[shotN++ % SHOTS.length]]); }, strike: (a, t, k) => W.strike(w(a), w(t), k), hurt(x, hp, k) { W.hurt(w(x), hp, k); }, heal(x, hp) { W.heal(w(x), hp); }, down(x) { W.down(w(x)); if (x.i === 0) { W.focus = null; W.shot(W.on(w(x), { k: 7 })); W.slow(.2, .8); } }, cast(x, el) { W.cast(w(x), el); },
    /** 鏡頭推到放招的人；cut＝直接切過去 */
    focus(x, cut) { W.shot(W.on(w(x)), cut); W.focus = w(x).g; }, blast(x, el, p) { W.blast(w(x), el, p); }, ring(x, c, s) { const [a, b] = W.ctr(w(x)); W.ring(a, b, s || 4.5, c, .7, 14); }, shake: v => W.shake(v), slow: (k, d) => W.slow(k, d),
    /** 看挨打的那幾隊 */
    aim(xs, cut) { W.focus = null; let cx = 0; for (const x of xs) cx += w(x).g.x / xs.length; W.shot({ e: [cx * .34, 4.5, 14.2], c: [cx * .5, 1.75, -1.1], f: 32, k: 7 }, cut); }, rout: s => W.rout(s), win(s) { W.focus = null; W.win(s); const l = W.u[s].filter(u => u.alive), u = l[0] || W.u[s][0]; W.shot({ e: [u.g.x + u.d * 4.6, 2.3, u.g.z + 7], c: [u.g.x - u.d * .6, 2.0, u.g.z - .6], f: 34, k: 2.6 }); }, cfgOf, CFG
  };
})();
