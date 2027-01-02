/* 夜叉局的畫面：左邊自己的卡（隨時看得到），中間聊天室，右邊「大家」和「規則」。規則在 yecha.js */
(function () {
  const { SFX, esc } = ZL, R = window.ZLR, N = ZL.Net, Y = R.YC, V = () => ZL.view || N.p || {}, now = () => ZL.now() + (ZL.ycOff || 0), I = k => `assets/yc/${k}.webp`, NAME = { t: '天人', y: '夜叉' };
  const W = () => (N.yc && N.yc.day === R.day(now()) ? N.yc : null), my = () => { const c = V().yc; return c && c.d === R.day(now()) ? c : null; }, me = () => N.uid, who = u => (W() || { w: {} }).w[u] || { a: '某人', g: 'guanyu' }, nm = u => esc(who(u).a), av = (u, s) => ZL.avf(who(u).g, '', s);
  let tab = 'rule', to = '', flip = 0, arm = '';
  const left = h => ZL.fmtT(Math.max(0, Math.ceil((R.ycAt(now(), h) - now()) / 1000))), sg = n => (n > 0 ? '+' + n : n < 0 ? String(n) : '不變'), cl = n => (n > 0 ? 'up' : n < 0 ? 'dn' : ''), hm = t => { const d = new Date(t + 8 * 3600e3); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
  const card = (k, c) => `<div class="cd ${k}"><img src="${I(k === 'y' ? 'yecha' : 'tian')}" alt=""><div class="cl"><b>${NAME[k]}</b>${k === 'y' ? '<small>藏好身份，撐到晚上八點</small>' : c && c.length ? `<small>這兩個人一定是天人</small><em>${c.map(u => nm(u)).join('、')}</em>` : ''}</div></div>`;

  /* ================= 規則：數字跟著後台走 ================= */
  function rules() {
    const q = R.ycPay(N.meta), tr = (a, b, n) => `<tr><td>${a}${b ? `<br><i>${b}</i>` : ''}</td><td class="${/^-/.test(n) ? 'dn' : n === '0' ? '' : 'up'}">${n}</td></tr>`;
    return `<button class="bt s k tea" data-a="teach">再看一次教學</button><h4>怎麼玩</h4><p>每天早上八點發牌。<b>一個人是夜叉，其他人都是天人</b>，不分國家。天人要找出夜叉，夜叉要躲到晚上八點。</p><p>天人的牌上有兩個名字，這兩個人<b>一定是天人</b>。夜叉的牌上沒有名字，被問到只能自己編。</p>
<h4>一天的時間</h4><p><b>08:00</b> 發牌，聊天室打開<br><b>18:00</b> 開始秘密投票，八點以前都可以改<br><b>20:00</b> 開牌，公布誰投給誰</p><p>前一天有上線，早上才拿得到牌。</p>
<h4>投中夜叉</h4><table>${tr('投對的人', '只有投給夜叉的人才加', '+' + q.hit)}${tr('夜叉', '', '-' + q.yHit)}${tr('投給別人的、沒投的', '', '0')}</table>
<h4>沒投中</h4><table>${tr('夜叉', '', '+' + q.hide)}${tr('票最多的那個天人', '每一票都加，五票就是 +' + q.bait * 5, `每票 +${q.bait}`)}${tr('投給他的人', '', '-' + q.miss)}${tr('其他人', '', '0')}</table><p>所以天人也可以故意裝成夜叉，騙大家投你。最多票的有兩個人以上，就只有夜叉加分。</p>
<h4>提早指認</h4><p>晚上六點以前，天人可以直接說「就是他」。<b>所有人加起來一天只有一次</b>，按下去這局馬上結束。</p><table>${tr('猜對了，指認的人', '', '+' + q.acc)}${tr('猜對了，夜叉', '', '-' + q.yEarly)}${tr('猜錯了，指認的人', '', '-' + q.accX)}${tr('猜錯了，夜叉', '', '+' + q.yAcc)}</table>
<h4>夜叉不能做的事</h4><p>夜叉不能投票，也不能指認別人。</p>
<h4>聊天室</h4><p>點「大家」裡的名字就能點名他，他會收到通知。<b>十分鐘沒回答</b>，名字旁邊會寫出來。</p>
<h4>點數</h4><p>每個人從 ${Y.start} 點開始。<b>超過 ${Y.start} 的部分，${Y.per} 點換一張招募令</b>。扣到變成負的，就從你的招募令扣。</p>`;
  }
  const bal = () => { const p = V(), b = R.ycBal(p), n = R.ycCan(p); return `<p>點數 <b>${b}</b></p>${n ? `<button class="bt g s" data-a="take">換 ${n} 張招募令</button>` : ''}`; };
  function head() { const w = W(), ph = R.ycPhase(now(), w), c = my(), t = R.ycSoon(now()) ? '禮拜一早上八點開始第一輪' : ph === 'wait' ? `還有 <b>${left(Y.h0)}</b> 發牌` : ph === 'talk' ? `還有 <b>${left(Y.hv)}</b> 投票` : ph === 'vote' ? `還有 <b>${left(Y.h1)}</b> 開牌` : '明天早上八點發牌'; return `<p>${w && w.no ? `第 ${w.no} 局，` : ''}${t}</p><span class="r">${!c || c.s ? bal() : ''}</span>`; }

  /* ================= 翻牌 ================= */
  function deal(c) {
    const k = c.r || 't', o = flip; return `<div class="fl"><button class="big" data-a="flip" aria-label="翻牌"><div class="in${o ? ' op' : ''}"><div class="b"><img src="${I('back')}" alt=""></div><div class="f">${o ? card(k, c.c) : ''}</div></div></button><div class="tx">${o ? `<h3>${NAME[k]}</h3><p>${k === 'y' ? `別讓人發現，撐到晚上八點就 +${R.ycPay(N.meta).hide}。有人問你牌上寫誰，就自己編兩個名字。` : '找出誰是夜叉。牌上這兩個人一定是天人，可以先相信他們。'}</p><button class="bt" data-a="keep">知道了</button>` : '<h3>翻開這張牌</h3><p>翻開就知道你是誰，之後隨時進來都看得到。<b>先確定旁邊沒有人在看。</b></p>'}</div></div>`;
  }
  /* ================= 結果 ================= */
  function ended(w, c) {
    const e = w.end, g = c ? c.g || 0 : 0, us = Object.keys(w.w).filter(u => e.k === 'acc' ? e.d[u] : 1).sort((a, b) => (e.d[b] || 0) - (e.d[a] || 0)), caught = e.k === 'acc' ? e.ok : e.u === e.y;
    const t = e.k === 'acc' ? `${nm(e.by)}在 ${hm(e.t)} 指認${nm(e.u)}，${e.ok ? '猜對了' : '猜錯了'}` : e.no ? '夜叉整天沒有翻牌，這局不算' : caught ? '大家把他投出來了' : e.tie ? '最多票的不只一個人，算沒抓到' : e.u ? `大家投了${nm(e.u)}` : '沒有人投票';
    return `<div class="en"><div class="cd y"><img src="${I('yecha')}" alt=""><div class="cl"><b>${nm(e.y)}</b><small>今天的夜叉</small></div></div><div class="ls lq"><h3>${caught ? '抓到夜叉了' : e.no ? '這局不算' : '夜叉跑掉了'}</h3><p class="g0">${t}${c ? `。你的點數 <b class="${cl(g)}">${sg(g)}</b>${c.tk ? `，點數不夠，扣了 ${c.tk} 張招募令` : ''}` : ''}</p><div data-sc="v" style="flex:1;min-height:0">${us.map(u => `<div class="vt">${av(u, 30)}<span>${nm(u)}${e.k === 'vote' ? `<small>${u === e.y ? '夜叉，' : ''}${e.v[u] ? `投給${nm(e.v[u])}` : '沒有投票'}</small>` : ''}</span><em class="${cl(e.d[u] || 0)}">${sg(e.d[u] || 0)}</em></div>`).join('')}</div></div>${side(w, c)}</div>`;
  }
  /* ================= 主畫面 ================= */
  function people(w, c) {
    const ph = R.ycPhase(now(), w), q = R.ycQuiet(w, now()), say = {}; (w.m || []).forEach(m => { say[m.u] = (say[m.u] || 0) + 1; }); const play = c && c.s && !w.end && !(c.r === 'y' && ph === 'vote');
    return Object.keys(w.w).filter(u => u !== me()).sort((a, b) => (say[b] || 0) - (say[a] || 0)).map(u => { const r = (w.rec || {})[u] || {}, sel = ph === 'vote' ? c && c.v === u : to === u; return `<div class="pl${sel ? ' sel' : ''}">${av(u, 40)}<span><b>${nm(u)}</b>${q[u] ? `<small class="w">被點名 ${Math.floor((now() - q[u]) / 60e3)} 分鐘，沒有回答</small>` : `<small>說了 ${say[u] || 0} 句${(r.h || 0) + (r.c || 0) ? `，當過 ${(r.h || 0) + (r.c || 0)} 次夜叉` : ''}</small>`}</span>${play ? `<button class="bt s ${ph === 'vote' ? (sel ? 'g' : '') : 'k'}" data-u="${esc(u)}">${ph === 'vote' ? (sel ? '投他了' : '投他') : '點名'}</button>` : ''}</div>`; }).join('');
  }
  function side(w, c) {
    const ph = R.ycPhase(now(), w), yc = c && c.r === 'y', play = c && c.s && !w.end && ph === 'talk' && !yc, no = c && c.s && !w.end && yc; return `<div class="rt"><div class="tb"><button data-t="rule" class="${tab === 'rule' ? 'on' : ''}">規則</button>${w && !w.few ? `<button data-t="all" class="${tab === 'all' ? 'on' : ''}">${ph === 'vote' && !yc && c && !c.v ? '去投票' : '大家'}</button>` : ''}</div>${tab === 'rule' || !w || w.few ? `<div class="pa ru" data-sc="ru">${rules()}</div>` : `<div class="lq" data-sc="al">${people(w, c)}</div>${play ? `<button class="bt" data-a="acc">${arm ? `確定是${nm(arm)}？再按一次` : to ? `指認${nm(to)}` : '提早指認（先點名一個人）'}</button>` : no ? `<p class="yn">${ph === 'vote' ? '你是夜叉，不能投票。八點開牌' : '你是夜叉，不能指認別人'}</p>` : ''}`}</div>`;
  }
  const msgs = w => (w.m || []).length ? w.m.map(m => `<div class="m1${m.u === me() ? ' me1' : ''}${m.to === me() ? ' at' : ''}">${av(m.u, 32)}<div><small>${m.u === me() ? '' : nm(m.u) + '　'}${hm(m.t)}</small><p>${m.to ? `<b>@${nm(m.to)}</b> ` : ''}${esc(m.x)}</p></div></div>`).join('') : '<div class="no"><b>還沒有人說話</b>先問問看大家卡上寫了誰</div>';
  function draw() {
    const w = W(), c = my(), ph = R.ycPhase(now(), w); if (c && c.s && flip && !(w && w.end)) return deal(c); if (c && !c.s && ph !== 'end' && ph !== 'wait') return deal(c); if (w && w.end) return ended(w, c);
    const no = R.ycSoon(now()) ? ['禮拜一開始第一輪', '一月四日早上八點發牌。禮拜天記得上線一次，才拿得到牌。'] : !w ? ph === 'wait' ? ['早上八點發牌', '昨天有上線的人都會拿到一張。'] : ['正在發牌', '等一下就好。'] : w.few ? ['今天人太少', `要 ${Y.min} 個人才能開。明天早上八點再發牌。`] : !c ? ['你今天沒有牌', '前一天有上線，隔天早上八點就會拿到。今天可以在旁邊看。'] : ph === 'end' ? ['正在開牌', '等一下就會公布。'] : null;
    return `<div class="g"><div class="me">${c ? c.s ? card(c.r || 't', c.c) : `<div class="cd"><img src="${I('back')}" alt=""></div>` : `<div class="cd"><img src="${I('back')}" alt=""></div>`}</div><div class="rm lq">${no && !(w && c && ph !== 'end') && !(w && w.m && w.m.length) ? `<div class="no"><b>${no[0]}</b>${no[1]}</div>` : `<div class="ms" data-sc="ms" data-end>${msgs(w)}</div>`}${w && c && !no ? `<form>${to ? `<button type="button" class="to" data-a="noto">@${nm(to)} ×</button>` : ''}<input id="ycIn" maxlength="${Y.len}" autocomplete="off" placeholder="${to ? '問他什麼' : '說點什麼'}"><button class="bt s" type="submit" style="height:42px">送出</button></form>` : no && w && w.m && w.m.length ? `<p style="margin:0;text-align:center;font-size:14px;color:#e2d5b8">${no[1]}</p>` : ''}</div>${side(w, c)}</div>`;
  }
  const S = ZL.scene({
    id: 'yc', title: '夜叉局', bg: I('bg'), head, draw, open() { N.watchYc(true); const c = my(); flip = 0; arm = ''; to = ''; tab = c && c.s ? 'all' : 'rule'; SFX.drum(); if (ZL.nxFirst('yecha')) setTimeout(() => ZL.Teach.open('yecha'), 320); }, close() { N.watchYc(false); dot(); },
    async click(d, b) {
      if (d.t) { SFX.tap(); tab = d.t; S.draw(); return; }
      if (d.a === 'flip') { const c = my(); if (flip || !c || S.busy) return; SFX.whoosh(.5); await S.call('ycOpen'); if (!S.el || !my() || !my().s) return; SFX.gong(); const f = S.el.querySelector('.fl .f'); flip = 1; S.draw(true); const i = S.el && S.el.querySelector('.fl .in'); if (i && f) { i.classList.remove('op'); void i.offsetWidth; i.classList.add('op'); } return; }
      if (d.a === 'keep') { SFX.tap(); flip = 0; tab = 'all'; S.draw(true); return; } if (d.a === 'teach') { SFX.tap(); ZL.Teach.open('yecha'); return; } if (d.a === 'take') { S.call('ycTake', {}, r => (SFX.coin && SFX.coin(), `拿到 ${(r && r.out ? r.out : r || {}).n || ''} 張招募令`)); return; } if (d.a === 'noto') { to = ''; arm = ''; S.draw(); return; }
      if (d.a === 'acc') { if (!to) { ZL.toast('先在上面點名一個人'); return; } if (arm !== to) { SFX.drum(); arm = to; S.draw(); setTimeout(() => { if (arm) { arm = ''; S.draw(); } }, 4000); return; } const u = arm; arm = ''; SFX.gong(); await S.call('ycAccuse', { u }); to = ''; return; }
      if (d.u) { const ph = R.ycPhase(now(), W()); if (ph === 'vote') { SFX.drum(); S.call('ycVote', { u: d.u }, `投給${who(d.u).a}了。八點以前都可以改`); } else { SFX.tap(); to = to === d.u ? '' : d.u; arm = ''; S.draw(); } }
    },
    async submit() { const i = document.getElementById('ycIn'), text = i && i.value.trim(); if (!text) return; const r = await S.call('ycSay', to ? { text, u: to } : { text }); if (r) { SFX.tap(); const j = document.getElementById('ycIn'); if (j) j.value = ''; to = ''; arm = ''; S.draw(true); } }
  });
  function dot() { const b = document.getElementById('ycBtn'); if (!b) return; const o = R.miOn(N.meta, 'yecha'); b.style.display = o ? '' : 'none'; b.classList.toggle('dot', !!(o && R.ycTodo(V(), N.meta, N.yc, now()))); }
  { const b = document.getElementById('ycBtn'); if (b) b.onclick = () => { SFX.tap(); S.open(); }; }
  N.on(w => { if (w === 'p' || w === 'meta' || w === 'ready' || w === 'yc') { dot(); if (S.el) S.draw(); } }); setInterval(dot, 30000);
  ZL.Yecha = { open: () => S.open(), close: S.close, dot, rules, S };
})();
