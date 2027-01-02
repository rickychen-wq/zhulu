/* 夜叉局的樣品（只在試玩頁和本機示範載入）：八個假人會聊天、會回答點名、會投票。右上角可以快轉 */
(function () {
  const R = window.ZLR, N = ZL.Net, H = 3600e3, rnd = Math.random, pick = l => l[Math.floor(rnd() * l.length)];
  const WHO = [['阿傑', 'wei', 'zhangliao'], ['小明', 'shu', 'zhaoyun'], ['夜行者', 'wu', 'ganning'], ['王大錘', 'wei', 'xuchu'], ['陳同學', 'shu', 'huangzhong'], ['喵喵大帝', 'wu', 'sunshangxiang'], ['不想寫作業', 'wei', 'simayi'], ['早餐店阿姨', 'wu', 'zhouyu']];
  let yw = null, yx = null, bots = {}, sus = {}, d0 = 0; const now = () => ZL.now() + ZL.ycOff, at = h => Date.parse(R.day(ZL.now()) + 'T00:00:00+08:00') + (d0 * 24 + h) * H, setTo = t => { ZL.ycOff = t - ZL.now(); }; ZL.ycOff = 0; R.YC.from = ''; setTo(at(14.2));
  const emit = w => N.emit(w), me = () => N.p, put = () => { yw.rev = (yw.rev || 0) + 1; N.yc = yw; N.demoSave(); emit('p'); emit('yc'); }, meta = () => { const m = N.demoDB().meta; m.mind = Object.assign({ yecha: 1 }, m.mind); return m; };
  const all = () => Object.assign({ [N.uid]: Object.assign(me(), { uid: N.uid }) }, bots), ctx = p => ({ now: now(), p, meta: meta(), yw, yx, others: all(), rnd, notes: [] });
  function deal() { WHO.forEach(([a, f, g], i) => { const u = 'yb' + i; bots[u] = Object.assign(bots[u] || { uid: u, alias: a, fac: f, avatar: g, tokens: 20, gens: { [g]: {} }, squads: [{ g: [g] }] }, { seen: now() }); }); me().seen = now(); const o = R.ycDeal({ all: all(), old: yw, now: now(), rnd }); yw = Object.assign(o.yw, { rev: ((yw || {}).rev || 0) + 1 }); yx = o.yx; delete me().yc; Object.values(all()).forEach(p => R.ycHand(p, yx)); Object.values(bots).forEach(p => { p.yc.s = 1; }); sus = {}; yc2 = {}; put(); }
  const say = (u, text, to) => { if (yw.end) return; const p = bots[u]; p.yc.l = 0; try { R.ops.ycSay(ctx(p), to ? { text, u: to } : { text }); put(); } catch (e) {} }, n = u => yw.w[u].a, cl = u => yx.cl[u] || (yc2[u] = yc2[u] || Object.keys(yw.w).filter(x => x !== u).sort(() => rnd() - .5).slice(0, 2)); let yc2 = {};      // 夜叉沒有名字，自己編兩個
  /** 假人說話：天人照實講卡上的名字，夜叉自己編兩個 */
  function chat() {
    const u = pick(Object.keys(bots)), o = pick(Object.keys(yw.w).filter(x => x !== u)), c = cl(u); const l = [`我卡上是${n(c[0])}跟${n(c[1])}`, `${n(c[0])}是天人，我卡上有他`, '大家先報自己卡上的名字', `${n(o)}怎麼都不講話`, '有兩個人都說自己卡上有同一個人，可以先相信他', '夜叉沒有名字，問他寫誰他會編', '我真的是天人啦']; if (rnd() < .3) say(u, pick(['你卡上寫誰', '你是夜叉吧', '昨天就覺得你怪怪的']), o); else say(u, pick(l));
    if (rnd() < .3) sus[u] = o;
  }
  const answer = u => setTimeout(() => { if (yw.end || rnd() < .16) return; const c = cl(u); say(u, pick([`我卡上是${n(c[0])}和${n(c[1])}，不信你去問他們`, '我是天人，你才可疑', `你先說你卡上有誰`, `不是我啦，我覺得是${n(pick(Object.keys(yw.w).filter(x => x !== u && x !== N.uid)))}`, '我上課啦，等一下回你'])); }, 1600 + rnd() * 2600);
  function votes() { Object.keys(bots).forEach(u => { if (bots[u].yc.v || u === yx.y) return; const o = Object.keys(yw.w).filter(x => x !== u && !cl(u).includes(x)); bots[u].yc.v = rnd() < .42 ? yx.y : pick(o); }); }
  const night = () => { votes(); if (R.ycSettle({ yw, yx, ps: all(), meta: meta(), now: now(), rnd })) put(); };
  N.watchYc = () => { if (yw) { N.yc = yw; emit('yc'); } }; const call = N.call; N.call = async function (op, a) { if (!/^yc/.test(op)) return call.apply(N, arguments); await new Promise(r => setTimeout(r, 130)); const c = ctx(me()), out = R.ops[op](c, a || {}); put(); if (op === 'ycSay' && a.u) answer(a.u); else if (op === 'ycSay' && rnd() < .6) answer(pick(Object.keys(bots))); return { out }; };
  setInterval(() => { if (!yw && me() && me().alias) { deal(); emit('meta'); for (let i = 0; i < 6; i++) chat(); yw.m.forEach((m, i) => { m.t -= (yw.m.length - i) * 7 * 60e3; }); put(); } if (!yw || !ZL.Yecha.S.el || yw.end || !me().yc || !me().yc.s) return; if (R.ycPhase(now(), yw) === 'end') night(); else if (rnd() < .5) chat(); }, 3800);
  const b = document.createElement('button'); b.id = 'ycf'; b.style.cssText = 'position:absolute;z-index:70;display:none;right:calc(var(--sr) + 330px);top:calc(var(--st) + 10px);height:36px;padding:0 15px;border-radius:18px;font:700 14px var(--sans);color:#fff;background:#5b3ea8;border:1px solid #c4aaff'; document.getElementById('stage').appendChild(b);
  const ph = () => R.ycPhase(now(), yw); setInterval(() => { const o = yw && ZL.Yecha.S.el && me().yc && me().yc.s; b.style.display = o ? '' : 'none'; if (o) b.textContent = { talk: '試玩：到六點', vote: '試玩：到八點', end: '試玩：到明天早上', wait: '試玩：到八點' }[ph()]; }, 300);
  b.onclick = () => { ZL.SFX.gong(); const p = ph(); if (p === 'talk') { setTo(at(18) + 2000); votes(); put(); } else if (p === 'vote') { setTo(at(20) + 2000); night(); } else { d0++; setTo(at(14.2)); deal(); } if (ZL.Yecha.S.el) ZL.Yecha.S.draw(true); };
  ZL.YcDemo = { deal, chat, night, get yx() { return yx; }, bots };
})();
