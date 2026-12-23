/* 賽季結局「天下歸一」：報幕 → 三國計票 → 揭曉 → 論功行賞 → 你的這一季 → 領獎。
 * ZL.Finale.play(結算資料 seasonNote, { preview 只是預覽, next 下一季的名字 }) → Promise，全部看完才完成。
 * 需要的時候才載入（ZL.need），平常不佔流量。沒有 WebGL 或低特效就只有文字和圖片的動畫。 */
(function () {
  const { $, fmt, SFX, FX, SET } = ZL, R = window.ZLR, N = ZL.Net, GL = ZL.GL, esc = ZL.esc;
  const RGB = { wei: '96,160,255', shu: '92,226,140', wu: '255,110,78' }, G = '255,206,120', WH = '255,246,224', FS = ['wei', 'shu', 'wu'], CH = { wei: '魏', shu: '蜀', wu: '吳' };
  const RACE = 2.4, DARK = 5.86, WIN = 6, HEAD = 7.5, REST = 15.5;      // 跟配樂 end.m4a 對齊的時間點（秒）
  const cl = v => Math.max(0, Math.min(1, v)), seg = (t, a, b) => cl((t - a) / (b - a));

  const CSS = `
#fin{position:absolute;inset:0;z-index:78;background:#050508;opacity:0;transition:opacity .45s;overflow:hidden;color:#f3e9d2}#fin.on{opacity:1}
#fin .cbox{position:absolute;inset:0;overflow:hidden}#fin .cbox>div{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
#fin .finbk{position:absolute;inset:-3%;background:50% 34%/cover no-repeat;opacity:0;transition:opacity .9s;animation:fbz 40s ease-in-out infinite alternate}#fin .finbk.on{opacity:1}#fin .finbk::after{content:'';position:absolute;inset:0;background:radial-gradient(90% 90% at 50% 40%,rgba(8,7,12,.62),rgba(5,5,9,.94))}#fin .finbk.lit::after{background:none}@keyframes fbz{to{transform:scale(1.07)}}
#fin .fp{position:absolute;inset:0;padding:calc(var(--st) + 14px) calc(var(--sr) + 22px) calc(var(--sb) + 14px) calc(var(--sl) + 22px)}#fin .fp[hidden]{display:none}
#fin .skip{position:absolute;z-index:9;right:calc(var(--sr) + 18px);top:calc(var(--st) + 14px);height:44px;padding:0 20px;border-radius:99px;background:rgba(8,8,13,.5);border:1px solid rgba(233,196,122,.4);color:#f3e6c4;font:700 15px var(--sans);opacity:.75}
#fin .c0{display:grid;place-items:center;align-content:center;gap:4px;text-align:center;cursor:pointer}#fin .c0 small{font:600 17px var(--serif);letter-spacing:.42em;text-indent:.42em;color:#d9c48f}#fin .c0 h2{font-size:92px;line-height:1.16;font-weight:900;color:#ffe9b8;text-shadow:0 0 34px rgba(255,170,70,.65),0 4px 18px #000}#fin .c0 p{margin-top:22px;font:600 17px var(--serif);color:#efe4ca;animation:fpul 1.8s ease-in-out infinite}@keyframes fpul{50%{opacity:.35}}
#fin .c0>*{animation:fup .8s cubic-bezier(.2,.85,.3,1) both}#fin .c0 h2{animation-delay:.12s}#fin .c0 p{animation:fup .8s .5s both,fpul 1.8s 1.4s ease-in-out infinite}@keyframes fup{from{opacity:0;transform:translateY(22px)}}
#fin .ttl{position:absolute;left:0;right:0;bottom:17%;text-align:center;opacity:0}#fin .ttl b{display:block;font-size:64px;line-height:1.1;font-weight:900;color:#ffe9b8;text-shadow:0 0 26px rgba(255,170,70,.7),0 3px 14px #000}#fin .ttl small{font:600 16px var(--serif);letter-spacing:.3em;text-indent:.3em;color:#e6d5a8;text-shadow:0 2px 8px #000}
#fin .rc{position:absolute;inset:0;opacity:0}#fin .rc h3{position:absolute;left:0;right:0;top:6%;text-align:center;font-size:44px;font-weight:900;color:#fff0cb;text-shadow:0 0 22px rgba(255,170,70,.8),0 3px 12px #000}#fin .rc h3 small{display:block;font:700 15px var(--serif);letter-spacing:.16em;color:#fff0cc;text-shadow:0 1px 6px #000,0 0 14px #000,0 0 4px #000}
#fin .cn{position:absolute;bottom:15%;width:30%;text-align:center;text-shadow:0 2px 10px #000,0 0 26px #000}#fin .cn:nth-of-type(1){left:4%}#fin .cn:nth-of-type(2){left:35%}#fin .cn:nth-of-type(3){right:4%}#fin .cn img{width:52px;height:52px;filter:drop-shadow(0 3px 10px #000)}#fin .cn b{display:block;font:800 40px/1.12 var(--sans);font-variant-numeric:tabular-nums;color:#fff;letter-spacing:-.01em}#fin .cn span{font:700 15px var(--serif);color:rgb(var(--c))}#fin .cn i{display:block;height:5px;margin:7px 12% 0;border-radius:9px;background:rgba(0,0,0,.55);overflow:hidden}#fin .cn i::after{content:'';display:block;height:100%;width:var(--w,0%);border-radius:9px;background:rgb(var(--c));box-shadow:0 0 14px rgb(var(--c))}#fin .cn.top b{color:rgb(var(--c));text-shadow:0 0 22px rgba(var(--c),.85),0 2px 10px #000}
#fin .rv{position:absolute;top:0;bottom:0;width:44%;right:calc(var(--sr) + 3%);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;pointer-events:none}#fin .rv.l{right:auto;left:calc(var(--sl) + 3%)}#fin .rv .ch{font-size:min(44vh,212px);font-size:min(calc(var(--vh,440) * .47px),300px);line-height:1;font-weight:900;color:#fff;text-shadow:0 0 18px rgba(var(--c),1),0 0 60px rgba(var(--c),.95),0 0 130px rgba(var(--c),.8);opacity:0}#fin .rv .hd2{margin-top:2px;font-size:min(calc(var(--vh,440) * .15px),92px);line-height:1.12;font-weight:900;color:#ffeec4;text-shadow:0 0 24px rgba(255,176,70,.95),0 3px 14px #000;opacity:0;white-space:nowrap}#fin .rv p{margin-top:8px;font:700 16px var(--serif);color:#f3e6c8;text-shadow:0 2px 9px #000,0 0 18px #000;opacity:0}#fin .rv .btn{margin-top:16px;min-width:190px;height:48px;font-size:17px;pointer-events:auto;opacity:0}
#fin .slam{animation:fslam .34s cubic-bezier(.2,.9,.25,1) both}@keyframes fslam{0%{opacity:0;transform:scale(2.7)}60%{opacity:1}100%{opacity:1;transform:none}}#fin .rise{animation:frise .6s cubic-bezier(.2,.85,.3,1) both}@keyframes frise{0%{opacity:0;transform:translateY(16px)}100%{opacity:1;transform:none}}#fin .fadein{animation:fin2 .7s both}@keyframes fin2{0%{opacity:0}100%{opacity:1}}#fin .fadeout{animation:fout2 .35s both}@keyframes fout2{0%{opacity:1}100%{opacity:0}}
#fin .hdr{display:flex;align-items:center;gap:14px;height:46px}#fin .hdr h2{font-size:38px;line-height:1.1;font-weight:900;color:var(--gold2);text-shadow:0 0 18px rgba(233,160,60,.6)}#fin .hdr span{font:600 14px var(--serif);color:#dccfae}#fin .hdr .btn{margin-left:auto;height:44px;padding:0 24px;font-size:16px}
#fin .aw2{display:grid;grid-template-columns:minmax(0,45fr) minmax(0,55fr);gap:18px;height:calc(100% - 56px);margin-top:10px}#fin .aws{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:minmax(0,1fr);gap:8px;min-height:0}#fin .aws.few{grid-auto-rows:92px;align-content:center}#fin .aw2.solo{grid-template-columns:minmax(0,520px);justify-content:center}#fin .pd.p1{z-index:2}
#fin .slw{position:absolute;inset:0;opacity:0}#fin .slw i{position:absolute;top:0;bottom:0;width:41%;background-size:cover;background-position:50% 12%}#fin .slw i:nth-child(1){left:-2%;clip-path:polygon(0 0,82% 0,100% 100%,0 100%)}#fin .slw i:nth-child(2){left:31.5%;clip-path:polygon(0 0,80% 0,100% 100%,20% 100%)}#fin .slw i:nth-child(3){left:63.5%;clip-path:polygon(0 0,100% 0,100% 100%,20% 100%)}#fin .slw::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,5,9,.5),transparent 34%,rgba(5,5,9,.86) 88%)}
#fin .aw{display:grid;grid-template-columns:54px minmax(0,1fr);align-items:center;gap:10px;padding:6px 12px 6px 9px;border-radius:14px;text-align:left;background:linear-gradient(100deg,rgba(var(--c),.30),rgba(16,14,21,.93) 62%);border:1px solid rgba(233,196,122,.28);animation:fup .5s calc(.45s + var(--i) * .09s) both}#fin .aw img{width:54px;height:54px;border-radius:50%;border:2px solid rgb(var(--c));background:#14121a;object-fit:cover}#fin .aw b{display:block;font-size:24px;line-height:1.15;font-weight:900;color:#ffe3a6;white-space:nowrap}#fin .aw span{display:block;font:700 14px/1.3 var(--serif);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#fin .aw small{display:block;font-size:13.5px;line-height:1.3;color:#cfc4aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#fin .aw.me{border-color:#ffe2a0;box-shadow:0 0 20px rgba(255,190,80,.4),inset 0 0 0 1px rgba(255,226,160,.5)}
#fin .my{display:grid;grid-template-columns:minmax(0,40fr) minmax(0,60fr);height:100%;gap:20px}#fin .mv{position:relative;margin:calc(-1 * (var(--st) + 14px)) 0 calc(-1 * (var(--sb) + 14px)) calc(-1 * (var(--sl) + 22px))}#fin .mv::before{content:'';position:absolute;inset:0;background:radial-gradient(60% 60% at 56% 44%,rgba(var(--t),.75),rgba(var(--t),.16) 60%,transparent)}#fin .mv>img{position:absolute;left:50%;top:0;height:118%;transform:translateX(-50%);max-width:none;-webkit-mask-image:linear-gradient(#000 66%,transparent 84%);mask-image:linear-gradient(#000 66%,transparent 84%);animation:fmv .7s cubic-bezier(.2,.85,.3,1) both}@keyframes fmv{from{opacity:0;transform:translateX(-62%)}}
#fin .mv .cap{position:absolute;left:calc(var(--sl) + 24px);right:10px;bottom:calc(var(--sb) + 16px);text-shadow:0 2px 9px #000,0 0 16px #000}#fin .mv .cap em{display:inline-block;font:700 13px var(--serif);font-style:normal;padding:3px 11px;border-radius:99px;color:#2a1a06;background:linear-gradient(180deg,#ffe9b4,#dda949);text-shadow:none}#fin .mv .cap b{display:block;font-size:44px;line-height:1.15;font-weight:900;color:#fff2d2}#fin .mv .cap span{font:600 14px var(--sans);color:#eadfc5}
#fin .mr{display:flex;flex-direction:column;min-width:0;padding-right:4px}#fin .mr>small{font:600 14px var(--serif);letter-spacing:.2em;color:#d9c48f}#fin .mr h2{font-size:58px;line-height:1.14;font-weight:900;color:#ffe6ac;text-shadow:0 0 24px rgba(255,170,60,.75),0 3px 10px #000;white-space:nowrap}#fin .mr>p{font:500 15px/1.5 var(--sans);color:#e5dabf}#fin .tl{flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(0,1fr);gap:8px;margin:10px 0 12px}#fin .tl div{display:flex;flex-direction:column;justify-content:center;padding:4px 12px;border-radius:13px;background:rgba(18,17,25,.86);border:1px solid rgba(233,196,122,.22);animation:fup .5s calc(.3s + var(--i) * .08s) both;min-width:0}#fin .tl small{font-size:14px;color:#bfb397}#fin .tl b{font:800 25px/1.2 var(--sans);font-variant-numeric:tabular-nums;color:var(--gold2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#fin .tl span{font-size:13.5px;color:#a99f88;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#fin .ft2{display:flex;align-items:center;gap:10px}#fin .ft2 .ms{flex:1;display:flex;gap:6px;flex-wrap:nowrap;overflow:hidden}#fin .ft2 .btn{height:46px;padding:0 26px;font-size:16px}#fin .md{flex:none;display:inline-flex;align-items:center;height:30px;padding:0 12px;border-radius:99px;font-size:17px;color:#ffe6ac;background:linear-gradient(180deg,rgba(120,72,20,.85),rgba(60,34,12,.9));border:1px solid rgba(255,214,140,.6)}
#fin .ns{display:grid;place-items:center;align-content:center;text-align:center;background:radial-gradient(64% 56% at 50% 50%,rgba(5,5,9,.78),transparent)}#fin .ns small{font:600 18px var(--serif);letter-spacing:.4em;text-indent:.4em;color:#d9c48f}#fin .ns h2{font-size:104px;line-height:1.15;font-weight:900;color:#ffe9b8;text-shadow:0 0 34px rgba(255,170,70,.7),0 4px 18px #000}
#fin .pv{position:absolute;z-index:9;left:calc(var(--sl) + 18px);top:calc(var(--st) + 14px);height:28px;padding:0 12px;display:grid;place-items:center;border-radius:99px;font:600 13px var(--sans);color:#f3e6c4;background:rgba(8,8,13,.6);border:1px solid rgba(233,196,122,.35)}
@media (min-height:600px){#fin .aws{grid-auto-rows:110px;align-content:center}#fin .aw2{align-items:center}#fin .aw2 .pod{height:min(100%,520px)}#fin .mr{justify-content:center}#fin .tl{flex:none;grid-auto-rows:104px;margin:22px 0}#fin .mv>img{height:104%}#fin .c0 h2,#fin .ns h2{font-size:128px}#fin .ttl b{font-size:92px}}`;

  /* ---------- 你是哪一種主公 ---------- */
  function persona(n) {
    const s = n.ss, c = (s && s.c) || {}, fights = s ? s.w + s.l : 0, all = fights + (s ? s.dw + s.dl : 0);
    if (n.rank === 1 && n.of > 1) return ['天下第一人', '所有人都想打倒你，沒有人做到'];
    if (!s || all < 5) return ['隱世高人', '這一季很少出手，下一季讓他們見識一下'];
    if ((c.raid || 0) >= 5 && c.raid >= s.w * .25) return ['江洋大盜', `別人的倉庫就是你的倉庫，搶了 ${c.raid} 次`];
    if ((c.city || 0) >= 3) return ['攻城狂人', `${c.city} 座城的城門都認得你`];
    if ((c.plotw || 0) >= 8) return ['運籌帷幄', `${c.plotw} 次計謀得逞，對手到現在還在想怎麼輸的`];
    if (s.dw >= 5 && s.dw >= s.w * .4) return ['銅牆鐵壁', `守住 ${s.dw} 次進攻，來幾次擋幾次`];
    if ((c.amb || 0) >= 4) return ['伏擊專家', `埋伏成功 ${c.amb} 次，走過你的地要小心`];
    if (fights >= 15 && s.w / fights >= .85) return ['常勝將軍', `出手 ${fights} 次只輸 ${s.l} 次`];
    if (s.l > s.w) return ['越挫越勇', `輸了 ${s.l} 場還是繼續打，這種人最可怕`];
    if (s.ml >= 40) return ['開疆拓土', `最多同時拿下 ${s.ml} 格土地`];
    return ['沙場老將', `${all} 場仗打下來，什麼場面都見過`];
  }

  /* ---------- 三國計票：中間會互相超車，最後才停在真正的數字 ---------- */
  function racer(nat) {
    const max = Math.max(1, ...FS.map(k => nat[k] || 0)), ph = { wei: .3, shu: 2.6, wu: 4.7 };
    return u => Object.fromEntries(FS.map(k => { const e = 1 - Math.pow(1 - u, 1.7), w = (1 - u) * u * .55 * Math.sin(u * 13 + ph[k]); return [k, Math.max(0, (nat[k] || 0) * e + max * w * (1 - u * .5))]; }));
  }

  /* ---------- 背景的電影鏡頭 ---------- */
  function scene(n, dust) {
    const F = ZL.Cine, P = F.P, c = RGB[n.winner], fire = [[2.7, 80, 150], [3.35, 1190, 130], [4.2, 610, 110], [5.1, 1230, 250], [5.9, 60, 240], [6.8, 690, 130], [7.7, 1150, 110]].map(([a, x, y]) => [a, n.winner === 'shu' ? 1280 - x : x, y]), lead = { wei: 1, shu: 1, wu: 1 };
    const S = { asp: 16 / 9, res: .92, lead: null, draw(g, t) {
      F.t = t; const gl = g.gl, o = { bloom: .5, th: .62, vig: .7, sat: 1.04, flash: 0, white: 0, zoom: 0, dim: 1, c: [.5, .5], fc: [1, .88, .62] }; gl.disable(gl.DEPTH_TEST); gl.depthMask(false); F.black(g);
      if (t < RACE) {      // 金鹿從塵裡聚成形，再散掉
        const k = F.outC(seg(t, 0, 1.5)), out = F.inC(seg(t, 1.85, RACE)), a = seg(t, 1.0, 1.55) * (1 - seg(t, 1.85, 2.15)); F.bg(g, 'key', { z: 1.32 - .05 * t, cx: .5, cy: .30, ex: .30 * seg(t, 0, .8) * (1 - out), sat: .7 }); F.fog(g, { y: .92, h: .3, a: .5 * seg(t, 0, .8), c: [.20, .15, .10], sp: .05 }); F.glow(g, 960, 400, 1400, 820, [1, .66, .24], .22 * k * (1 - out), 3); if (a > 0) F.sp(g, 'deer', 960, 400, 530, { a: a * .9, gain: 1.1, hot: .25 }); if (dust) F.du(g, dust, 960, 400, 530 * 900 / 724, 530, { k, out: out * .95, a: .95, sz: 1.15, spr: 1.1 }); g.blend('add'); P.rise(g, G, 640, 420, 1300, 760, k, { n: 70, v: .5, sz: 1.1 }); o.flash = .16 * Math.exp(-t * 7); o.bloom = .55;
      } else if (t < DARK) {      // 三面戰旗
        const q = t - RACE, u = seg(t, RACE + .5, DARK - .1), tr = .5 + .5 * Math.sin(q * 5.2), i0 = k => 1 - F.outE(seg(q, k, k + .36));
        FS.forEach((k, i) => { lead[k] += ((S.lead === k ? 1.22 : .62) - lead[k]) * .16; F.pan(g, k, i / 3 - (i ? -.002 : .2), (i + 1) / 3 + (i < 2 ? -.002 : .2), { cx: [.46, .53, .515][i], cy: [.201, .335, .325][i], at: [.17, .5, .83][i], z: 1.4, c: RGB[k], ex: lead[k] * (k === 'shu' ? .74 : 1) * (.96 + .08 * tr) * (1 - i0(i * .1)), sat: .55 + .5 * seg(lead[k], .6, 1.2), push: 1 + .035 * q }); });
        F.shade(g, 960, 1010, 2400, 700, .86); F.shade(g, 960, 110, 1500, 460, .85); g.blend('add'); P.rise(g, G, 640, 400, 1300, 760, .4 + u, { n: 90, v: .5 + u * 1.6, sz: 1.1 }); o.zoom = .07 * F.inC(seg(t, 5.2, DARK)); o.bloom = .3 + .25 * u; o.th = .8; o.flash = .12 * Math.exp(-q * 8); o.dim = 1 - .35 * F.inC(seg(t, 5.3, DARK));
      } else if (t >= WIN) {      // 揭曉
        const q = t - WIN, h = Math.exp(-q * 4.2), h2 = q > 1.5 ? Math.exp(-(q - 1.5) * 5) : 0; F.bg(g, 'win', { z: 1.18 - .11 * F.outC(seg(q, 0, 7)), cx: .5, cy: { wei: .35, shu: .40, wu: .40 }[n.winner], ex: .90 + .55 * h, con: 1.08, sat: 1.06, push: .018 * q, van: [.5, .45], hz: .5 }); F.fog(g, { y: .97, h: .24, a: .42, c: rgb(c, .16), sc: 1.2, sp: .05 }); const rx = n.winner === 'shu' ? 330 : 950; F.shade(g, rx * 1.5, 560, 1500, 1200, .66); F.glow(g, rx * 1.5, 430, 1500, 1100, rgb(c, 1), .14 + .5 * h, 3); g.blend('add'); P.rays(g, c, rx, 285, 1900, .16 + .8 * h + .3 * h2, .4);
        if (q < 1.3) { for (const d of [0, .12, .26]) { const r = seg(q - d, 0, .85); if (q > d) P.ring(g, d ? c : WH, rx, 300, 2500, 2500, .05 + .9 * F.outC(r), .95 * (1 - r) * (1 - r), 44); } P.spark(g, WH, rx, 300, q, { n: 240, v: 5, a: 1.5, life: 1.2, sz: 1.3 }); P.spark(g, c, rx, 300, q - .05, { n: 200, v: 3.4, a: 1.5, life: 1.5, sz: 1.4, grav: .8 }); }
        if (q > 1.5 && q < 2.6) { const r = seg(q, 1.5, 2.3); P.ring(g, G, rx, 470, 2000, 800, .06 + .86 * F.outC(r), 1.1 * (1 - r) * (1 - r), 34); P.spark(g, G, rx, 470, q - 1.5, { n: 130, v: 3.2, a: 1.4, life: .95 }); }
        fire.forEach(([a, x, y], i) => { const s = q - a, k = i % 2 ? c : G; if (s > 0 && s < 1.8) { F.glow(g, x * 1.5, y * 1.5, 760, 760, rgb(k, 1), .40 * Math.exp(-s * 5), 4); g.blend('add'); P.spark(g, k, x, y, s, { n: 110, v: 2.0, a: 1.5 * (1 - seg(s, .9, 1.7)), life: 1.5, sz: 1.25, grav: .55 }); P.spark(g, WH, x, y, s, { n: 24, v: 1.3, a: 1.1, life: .7, sz: .9 }); } });
        P.rise(g, G, 640, 420, 1300, 760, 1, { n: 80, v: .5, sz: 1.2 }); o.white = .46 * Math.exp(-q * 13); o.flash = .15 * h + .08 * h2; o.fc = rgb(c, 1).map(x => .5 + .5 * x); o.c = [rx / 1280, .58]; o.zoom = .18 * Math.exp(-q * 9) + .07 * h2; o.bloom = .42; o.th = .78; o.vig = .85;
      }
      gl.depthMask(true); return o;
    } };
    return S;
  }
  const rgb = (s, k) => s.split(',').map(x => x / 255 * k);

  let busy = false;
  async function play(n, o) {
    o = o || {}; if (busy) return; busy = true;
    if (!$('#finCss')) { const s = document.createElement('style'); s.id = 'finCss'; s.textContent = CSS; document.head.appendChild(s); }
    const f = ZL.FACTIONS[n.winner], [no, ...rest] = String(n.name || '').split(' · '), title = rest.join(' · ') || no, c = RGB[n.winner], art = `assets/film/w-${n.winner}.webp`, el = document.createElement('div'); el.id = 'fin'; el.style.setProperty('--vh', ZL.V.VH); el.style.setProperty('--c', c);
    const word = n.byLuo ? '一統天下' : '稱霸天下', nat = n.nat || {};
    el.innerHTML = `<div class="cbox"><div></div></div><div class="finbk" style="background-image:url(${art});background-position:50% ${{ wei: 10, shu: 28, wu: 30 }[n.winner]}%"></div>${o.preview ? '<div class="pv">預覽：如果現在結算</div>' : ''}
      <div class="fp c0"><small>${esc(no)}</small><h2 class="${ZL.br(title)}">${esc(title)}</h2><small>落幕</small><p>觸碰揭曉結果</p></div>`;
    $('#stage').appendChild(el); requestAnimationFrame(() => el.classList.add('on')); ZL.Music.dim(0); SFX.gong();
    /* 先把圖和音樂抓好，等他點下去 */
    const low = SET.fx === 'low' || !GL.ok() || !ZL.Cine || !ZL.Vx, au = SET.sound ? new Audio('assets/film/end.m4a') : null; if (au) { au.preload = 'auto'; try { au.load(); } catch (e) {} }
    let dust = null, ok = false; const ready = (async () => { if (low) { await GL.load(art); return; } const F = ZL.Cine, r = await Promise.all([F.img('key', 'assets/film/key.webp'), F.img('deer', 'assets/film/deer.webp'), ...FS.map(k => F.img(k, `assets/film/${k}.webp`)), F.img('win', art)]); ok = r.every(Boolean); if (ok) dust = F.dust('deer', F.IM.deer, 9000, 5); })().catch(e => console.warn('finale', e.message));
    await new Promise(r => { el.onclick = r; }); el.onclick = null; SFX.tap(); if (au) au.play().catch(() => {});      // 要在手指點下去的當下播，手機才准出聲
    if (au) au.pause(); await Promise.race([ready, new Promise(r => setTimeout(r, 4000))]);
    /* ---- 第一幕：報幕、計票、揭曉 ---- */
    const c0 = el.querySelector('.c0'); c0.classList.add('fadeout'); setTimeout(() => c0.remove(), 360);
    const rv = document.createElement('div'); rv.innerHTML = `<div class="ttl"><b class="${ZL.br(title)}">${esc(title)}</b><small>逐鹿之戰　塵埃落定</small></div>
      ${ok ? '' : `<div class="slw">${FS.map(k => `<i style="background-image:url(assets/film/${k}.webp)"></i>`).join('')}</div>`}<div class="rc"><h3 class="br">鹿死誰手<small>${n.byLuo ? '得洛陽者得天下' : '土地最多的國家稱霸天下'}</small></h3>${FS.map(k => `<div class="cn" data-f="${k}" style="--c:${RGB[k]}"><img src="assets/ui/emb-${k}.webp" alt=""><b>0</b><span>${ZL.FACTIONS[k].full}</span><i></i></div>`).join('')}</div>
      <div class="rv${n.winner === 'shu' ? ' l' : ''}" style="--c:${c}"><div class="ch${ZL.br(CH[n.winner])}" ${n.winner === 'wu' ? 'style="font-family:var(--serif)"' : ''}>${CH[n.winner]}</div><div class="hd2${ZL.br(word)}">${word}</div><p>${n.byLuo ? `${f.full}佔領洛陽，號令天下` : `${f.full} ${fmt(nat[n.winner] || 0)} 分，三國第一`}</p><button class="btn gold">論功行賞</button></div><button class="skip">跳過</button>`;
    while (rv.firstChild) el.appendChild(rv.firstChild);
    const q = s => el.querySelector(s), S = ok ? scene(n, dust) : null, host = q('.cbox>div'), fit = () => { const { VW, VH } = ZL.V, w = Math.max(VW, VH * 16 / 9); Object.assign(host.style, { width: w + 'px', height: w * 9 / 16 + 'px' }); }; fit(); addEventListener('resize', fit);
    if (S && !GL.mount(host, S)) ok = false; const T0 = performance.now(), clock = () => (ok && GL.on(S) ? GL.t : (performance.now() - T0) / 1000 + jump); let jump = 0, act = 0; if (au) { try { au.currentTime = 0; } catch (e) {} au.play().catch(() => {}); }
    const race = racer(nat), cn = [...el.querySelectorAll('.cn')], top = Math.max(1, ...FS.map(k => nat[k] || 0)), once = {}, at = (k, t, s, fn) => { if (!once[k] && t >= s) { once[k] = 1; fn(); } };
    const goWin = () => { const t = clock(); if (t >= WIN || act) return; if (ok) GL.seek(WIN - .02); else jump += WIN - t; if (au) try { au.currentTime = WIN - .02; } catch (e) {} };
    el.addEventListener('click', e => { if (act || e.target.closest('button')) return; goWin(); });
    await new Promise(done => {
      const next = () => { if (act) return; act = 1; SFX.tap(); done(); }; q('.rv .btn').onclick = next; q('.skip').onclick = next;
      (function tick() {
        if (act || !el.isConnected) return; const t = clock(); requestAnimationFrame(tick);
        at('ttl', t, .75, () => q('.ttl').classList.add('rise')); at('ttlx', t, 1.95, () => { q('.ttl').className = 'ttl fadeout'; });
        at('rc', t, RACE, () => { q('.rc').classList.add('fadein'); const w = q('.slw'); if (w) { w.classList.add('fadein'); SFX.drum(); } });
        if (t >= RACE && t < WIN) { const v = race(seg(t, RACE + .5, DARK - .12)), l = FS.slice().sort((a, b) => v[b] - v[a])[0]; if (S) S.lead = l; cn.forEach(d => { const k = d.dataset.f; d.children[1].textContent = fmt(v[k]); d.style.setProperty('--w', Math.min(100, v[k] / top * 100) + '%'); d.classList.toggle('top', k === l); }); }
        at('dark', t, DARK, () => { ['.rc', '.slw'].forEach(z => { const x = q(z); if (x) { x.className = z.slice(1) + ' fadeout'; x.style.animationDuration = '.1s'; } }); });
        at('win', t, WIN, () => { ['.rc', '.slw', '.ttl'].forEach(z => { const x = q(z); if (x) x.remove(); }); q('.rv .ch').classList.add('slam'); if (!ok) { q('.finbk').classList.add('on', 'lit'); FX.shake = 14; } if (!au) SFX.boom(); });
        at('head', t, HEAD, () => { q('.rv .hd2').classList.add('slam'); if (!au) SFX.gong(); }); at('sub', t, HEAD + .75, () => q('.rv p').classList.add('rise')); at('btn', t, HEAD + 1.5, () => q('.rv .btn').classList.add('rise'));
        at('rest', t, REST, () => { q('.finbk').classList.add('on', 'lit'); setTimeout(() => { if (S) GL.stop(S); }, 1000); });      // 停下來之後不再畫，手機才不會發燙
      })();
    });
    /* ---- 第二幕：論功行賞 ---- */
    const lower = () => { if (!au) return; const v = setInterval(() => { try { au.volume = Math.max(0, au.volume - .05); if (au.volume <= .01) { au.pause(); clearInterval(v); } } catch (e) { clearInterval(v); } }, 90); };
    q('.finbk').className = 'finbk on'; ['.ttl', '.rc', '.slw', '.rv', '.skip'].forEach(s => { const x = q(s); if (x) x.remove(); }); setTimeout(() => { if (S) GL.stop(S); if (ZL.Cine) ZL.Cine.free(); const b = q('.cbox'); if (b) b.remove(); }, 950); setTimeout(lower, 2600); removeEventListener('resize', fit);
    const topL = n.top || [], F3 = k => ZL.FACTIONS[k], pic = g => `assets/gen/${(ZL.GI[g] || ZL.GI.guanyu).img}.webp`, me = ZL.view.alias, aw = (n.aw || []).filter(x => R.AWARDS[x.k]);
    const page = (cls, html) => new Promise(done => { const p = document.createElement('div'); p.className = 'fp ' + cls; p.innerHTML = html; el.appendChild(p); const b = p.querySelector('[data-n]'); (b || p).onclick = () => { SFX.tap(); p.classList.add('fadeout'); setTimeout(() => p.remove(), 330); done(p); }; });
    SFX.whoosh(.5); setTimeout(() => SFX.gong(), 260);
    await page('', `<div class="hdr"><h2 class="br">論功行賞</h2><span>${esc(no)}　${n.of} 位主公${aw.length ? '' : '　這一季還沒有人拿到大獎'}</span><button class="btn gold" data-n="1">我的這一季</button></div>
      <div class="aw2${aw.length ? '' : ' solo'}"><div class="pod">${[1, 0, 2].map(i => { const x = topL[i]; return x ? `<div class="pd p${i + 1}${x.a === me ? ' me' : ''}" style="--f:${F3(x.f).rgb};--d:${.15 + i * .14}s"><img class="fig" src="${pic(x.g)}" alt=""><div class="st"><em>${i + 1}</em><b>${esc(x.a)}</b><div class="ln"><img class="emb" src="assets/ui/emb-${x.f}.webp" alt=""></div><strong>${fmt(x.s)}</strong></div></div>` : '<div class="pd nil"></div>'; }).join('')}</div>
      ${aw.length ? `<div class="aws${aw.length < 5 ? ' few' : ''}">${aw.map((x, i) => { const A = R.AWARDS[x.k]; return `<div class="aw${x.u === N.uid ? ' me' : ''}" style="--c:${F3(x.f).rgb};--i:${i}"><img src="${ZL.av(x.g)}" alt=""><div><b class="${ZL.br(A.n)}">${A.n}</b><span>${esc(x.a)}</span><small>${A.t(x.v, x.x)}</small></div></div>`; }).join('')}</div>` : ''}</div>`);
    /* ---- 第三幕：你的這一季 ---- */
    const s = n.ss, [pn, pd] = persona(n), hero = (s && s.mg && s.mg.g) || ZL.avatarOf(ZL.view) || 'guanyu', up = s && s.mg ? s.mg.up : 0, hw = ZL.AWK[hero] && up >= R.awakeAt(hero), th = ZL.Burst.theme(hero, hw), g = R.GEN[hero], fights = s ? s.w + s.l : 0, my = (n.my || []).map(k => R.AWARDS[k]).filter(Boolean);
    const big = x => x >= 1e6 ? ZL.short(x) : fmt(x), tile = [['名次', n.rank, n.of ? `${n.of} 位主公裡` : '', x => `第 ${x} 名`]]; if (s) tile.push(['勝場', s.w, fights ? `出征勝率 ${Math.round(s.w / fights * 100)}%` : '沒有出征'], ['殲敵', s.kt, s.lt ? `自己折損 ${ZL.short(s.lt)}` : '', big], s.mx ? ['一場最高傷害', s.mx.v, `${R.GEN[s.mx.g].n}${s.mx.n ? '　打' + s.mx.n : ''}`, big] : ['守住', s.dw, '次進攻'], ['最多土地', s.ml, `結算時 ${fmt(n.score)} 分`, x => `${x} 格`], s.nm && s.nm.n > 1 ? ['宿敵', null, `交手 ${s.nm.n} 次`, () => esc(s.nm.a)] : ['戰功', n.mt || 0, '這一季累積']); else tile.push(['賽季分數', n.score, '土地和城池換算'], ['戰功', n.mt || 0, '這一季累積']);
    const share = () => ({ hero, bg: 'assets/bg-hall.webp', title: pn, sub: `${no}　${title}　第 ${n.rank} 名`, note: pd, stats: s ? [['勝場', fmt(s.w)], ['殲敵', ZL.short(s.kt)], ['最高傷害', s.mx ? ZL.short(s.mx.v) : '－']] : [['分數', fmt(n.score)]] });
    const wait = page('', `<div class="my"><div class="mv" style="--t:${th.c1}"><img src="${ZL.FACE[hero] || ZL.CUTY[hero] != null ? ZL.splash(hero, hw) : pic(hero)}" alt=""><div class="cap"><em>${s && s.mg ? '本季最強戰將' : '你的大將'}</em><b>${g.n}</b><span>${s && s.mg ? `總傷害 ${fmt(s.mg.v)}　出戰 ${s.mg.n} 場` : ''}</span></div></div>
      <div class="mr"><small>你的這一季</small><h2 class="${ZL.br(pn)}">${pn}</h2><p>${pd}</p><div class="tl">${tile.map(([k, v, t, fn], i) => `<div style="--i:${i}"><small>${k}</small><b data-v="${v == null ? '' : v}">${v == null ? fn() : fn ? fn(v) : fmt(v)}</b><span>${t || ''}</span></div>`).join('')}</div>
      <div class="ft2"><div class="ms">${my.slice(0, my.length > 2 ? 1 : 2).map(x => `<span class="md${ZL.br(x.n)}">${x.n}</span>`).join('')}${my.length > 2 ? `<span class="md" style="font:700 14px var(--sans)">＋${my.length - 1} 項大獎</span>` : ''}</div><button class="btn ghost" data-s="1">炫耀</button><button class="btn gold" data-n="1">領獎</button></div></div></div>`);
    const pg = el.lastElementChild; pg.querySelector('[data-s]').onclick = e => { e.stopPropagation(); ZL.Share.open(share()); };
    pg.querySelectorAll('.tl b').forEach((b, i) => { const [, v, , fn] = tile[i]; if (v == null || i === 0) return; const t0 = performance.now() + 380 + i * 80, step = () => { if (!b.isConnected) return; const k = cl((performance.now() - t0) / 800), x = Math.round(v * (1 - Math.pow(1 - k, 3))); b.textContent = fn ? fn(x) : fmt(x); if (k < 1) requestAnimationFrame(step); }; step(); }); SFX.chime(4);
    await wait;
    /* ---- 第四幕：領獎，進下一季 ---- */
    await new Promise(r => ZL.gain([n.reward, n.nation, ...my.map(() => R.AWARD_RW)], { t: '賽季封賞', s: `第 ${n.rank} 名${n.won ? '　勝利國' : ''}${my.length ? `　${my.length} 項大獎` : ''}`, then: r }));
    const [nn, nt] = String(o.next || '').split(' · ');
    if (nt) { const p = document.createElement('div'); p.className = 'fp ns'; p.innerHTML = `<small class="rise">${esc(nn)}</small><h2 class="slam${ZL.br(nt)}">${esc(nt)}</h2><small class="rise" style="animation-delay:.5s">土地重新開始，武將和兵器都還在</small>`; el.appendChild(p); SFX.boom(); setTimeout(() => SFX.drum(), 240); FX.shake = 10; await new Promise(r => { const k = setTimeout(r, 2600); p.onclick = () => { clearTimeout(k); r(); }; }); }
    el.classList.remove('on'); ZL.Music.dim(1); if (au) { au.pause(); au.removeAttribute('src'); } setTimeout(() => el.remove(), 480); busy = false;
  }

  /** 如果現在結算會怎樣（後台預覽用）：用看得到的公開資料算 */
  async function preview() {
    const v = ZL.view, live = N.isLive(), doc = await N.rank().catch(() => null), rows = ((doc || {}).l || []).filter(x => x.u !== N.uid).concat([R.rankRow(v)]).sort((a, b) => b.s - a.s || b.m - a.m), nat = { wei: 0, shu: 0, wu: 0 }, map = (N.map || {}).t || {}, L = R.CITIES.find(x => x.name === '洛陽'), luo = map[R.key(L.c, L.r)];
    for (const k in map) if (!map[k].h) { const t = R.tile(...R.unkey(k)); nat[map[k].f] += 10 + (t.city ? R.CITY_PTS[t.city.lv] : 0); }
    const winner = luo ? luo.f : FS.slice().sort((a, b) => nat[b] - nat[a])[0], rank = rows.findIndex(x => x.u === v.uid || x.u === N.uid) + 1, won = v.fac === winner, aw = R.awardsOf(rows), S = (N.meta || {}).season || {}, nx = R.newSeason(S, ZL.now());
    return play({ id: 'pv', n: S.n || 1, name: S.name || '第一季 · 群雄割據', rank, of: rows.length, score: R.seasonScore(v), winner, won, byLuo: !!luo, reward: R.rankReward(rank), nation: won ? R.NATION_REWARD : null, nat, top: rows.slice(0, 5).map((x, i) => ({ r: i + 1, a: x.a, f: x.f, g: x.g, s: x.s })), aw, my: aw.filter(x => x.u === N.uid || x.u === v.uid).map(x => x.k), ss: R.ssNote(v), mt: v.mt || 0 }, { preview: 1, next: nx.name, live });
  }
  ZL.Finale = { play, preview, persona };
})();
