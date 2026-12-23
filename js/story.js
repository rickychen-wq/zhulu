/* 《逐鹿》主線「執棋人」：八章，每章一組目標加一局棋。
 * 每一局的規則都不一樣，敵軍強度照玩家自己的武將算，所以什麼時候來打都一樣難。
 * 進度在 p.story＝{ n: 下完幾局, try: 這一局輸了幾次, pick: 通關選了誰 }。對話文字在 storyui.js（伺服器用不到） */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, T = R.TAC, fail = m => { throw new R.Err(m); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* 棋局的特殊規則：做成掛在敵方身上的隱藏戰法 */
  const rule = (id, n, ic, fx) => { T[id] = { n, ic, t: 'pas', q: 'S', fx, gear: 1 }; };
  rule('q_mute', '禁聲令', '禁', [{ w: 'start', k: 'st', to: 'ea', s: 'silence', n: 3 }, { w: 'start', k: 'st', to: 'aa', s: 'silence', n: 3 }]);
  rule('q_fire', '焚棋', '燼', [{ w: 'round', k: 'st', to: 'ea', s: 'burn', v: 0.26, n: 1 }, { w: 'round', k: 'st', to: 'aa', s: 'burn', v: 0.26, n: 1 }]);
  rule('q_daze', '心神不寧', '亂', [{ w: 'start', k: 'st', to: 'me', s: 'confuse', n: 3 }]);
  rule('q_read', '看穿', '穿', [{ w: 'start', k: 'st', to: 'aa', s: 'insight', n: 2 }, { w: 'round', k: 'st', to: 'e1', s: 'silence', n: 1, p: 0.35 }]);

  /* goals：用現有的目標；q：棋局的名字、規則說明、怎麼擺 */
  R.STORY = [
    { n: '棋盤', goals: ['land1', 'farm3', 'pull1', 'trial1'], q: '鏡中人', rule: '對面是你自己：你最強的三個人，他照樣擺一份。', hint: '打一模一樣的隊伍，就要換一個想法：換陣形、換主將、換戰法，或是換掉其中一個人。', k: 0.95, rw: { tokens: 5, tp: 30, coin: 500 } },
    { n: '影子', goals: ['sq2', 'tac1', 'equip1', 'refill1', 'palace4'], q: '不准說話', rule: '前三回合，雙方都不能發動主動戰法。', hint: '指揮、被動、追擊戰法不受影響。普通攻擊強、或開場就有加成的隊伍最吃香。', k: 1.12, rw: { tokens: 5, xt: 20, bag: { bookL: 2 } } },
    { n: '糧道', goals: ['land5', 'trial5', 'book1', 'barracks4', 'wear4'], q: '餓著打', rule: '你的軍隊餓了很久，士氣從 58 開始。', hint: '士氣歸零就輸。帶會加士氣的戰法，或是前三回合就分出勝負。', k: 0.99, mor: [58, 100], rw: { tokens: 8, bp: 10, coin: 800 } },
    { n: '美人', goals: ['win10', 'day1', 'drill3', 'up1'], q: '三回合', rule: '貂蟬會讓呂布混亂三回合。三回合之後，他就醒了。', hint: '前三回合全力打董卓。主將倒下就贏，不用管呂布。', k: 1.4, rw: { tokens: 8, tp: 80, plot: 1 } },
    { n: '背叛', goals: ['gear5', 'palace6', 'plot1', 'trial10'], q: '倒戈', rule: '你最強的武將站在對面，這一局你不能用他。', hint: '你最清楚他怕什麼。他是哪個兵種，就帶剋他的；他靠主動戰法，就讓他技窮。', k: 1, rw: { tokens: 10, xt: 40, bp: 15 } },
    { n: '焚棋', goals: ['land10', 'raid1', 'tacup5', 'col10'], q: '火裡下棋', rule: '東風天，整個戰場都在燒。每一回合，雙方全體都會著火。', hint: '拖越久越慘。會清除負面狀態的武將、或能讓火更旺的武將，二選一。', k: 1.1, terr: '森林', wx: 'east', rw: { tokens: 10, tp: 120, coin: 1500 } },
    { n: '孤城', goals: ['forge1', 'rally1', 'trial20', 'col20'], q: '守到天亮', rule: '曹操、劉備、孫權一起來打你。打不贏沒關係，撐過 8 回合就算你贏。', hint: '主將活著就好。減傷、護盾、治療、嘲諷，全部帶上。', k: 1.25, survive: 1, terr: '城池', night: 1, rw: { tokens: 15, xt: 60, bp: 20 } },
    { n: '執棋人', goals: ['land20', 'city1', 'form6', 'trial30'], q: '最後一局', rule: '他坐到你對面了。他身邊站著你最強的兩個人，而且他看得穿你的招。', hint: '沒有提示了。你已經下過七局。', k: 0.88, wx: 'fog', night: 1, rw: { tokens: 30, tp: 300, xt: 100, coin: 5000 } }
  ];
  const S0 = p => p.story || { n: 0, try: 0 };
  R.storyOf = p => {
    const s = S0(p), i = Math.min(s.n, R.STORY.length), C = R.STORY[i] || null, st = C ? C.goals.map(id => { const q = R.QUESTS.find(x => x.id === id), done = (p.quests || {})[id] === true, cur = done ? q.need : Math.min(q.need, q.cur(p)); return { q, cur, done, ok: done || cur >= q.need }; }) : [];
    return { i, C, goals: st, ready: !!C && st.every(x => x.ok), end: !C, pick: s.pick || null, lost: s.try || 0 };
  };
  /** 玩家最強的幾位（統御內），棋局的分身照這個擺 */
  R.storyAces = (p, n) => {
    const v = id => R.power(R.trialUnits(p, [id], 1000)), l = Object.keys(p.gens).map(id => [id, v(id)]).sort((a, b) => b[1] - a[1]).map(x => x[0]), out = []; let c = 0;
    for (const id of l) { const k = R.GEN[id].cost; if (c + k + (n - out.length - 1) * 2 <= R.costMax(p)) { out.push(id); c += k; } if (out.length === n) break; }
    return out;
  };
  const lvOf = p => { const l = Object.values(p.gens).map(g => R.genLv(g.exp)).sort((a, b) => b - a).slice(0, 5); return Math.max(1, Math.round(l.reduce((a, b) => a + b, 0) / l.length)); };
  const preset = (id, j, L, tl, tr, tac, o) => { const st = R.GEN[id].st, mage = st[1] > st[0], q = R.ptsOf(L); return R.mkUnit(id, Object.assign({ lv: L, il: tl, up: 2, tac: tac.slice(0, L < 5 ? 0 : L < 15 ? 1 : 2).map(t => [t, tl]), troops: tr, pt: mage ? [0, q * 0.6, q * 0.4, 0] : [q * 0.6, 0, q * 0.4, 0] }, o), j); };
  /** 這一局的完整設定（跟試煉關卡同一種格式，E 是已經擺好的敵軍） */
  R.storyStage = (p, i) => {
    const C = R.STORY[i], L = lvOf(p), tl = clamp(Math.round(L / 5), 1, 10), tr = 10000, k = Math.round(tr * C.k), ace = R.storyAces(p, 3), S = { story: 1, n: i + 1, name: C.q, lv: L, tr, form: 'yulin', terr: C.terr || '平原', wx: C.wx || 'sun', night: C.night ? 1 : 0, mor: C.mor || [100, 100], rule: C.rule, hint: C.hint, survive: C.survive };
    const shade = (ids, m) => R.trialUnits(p, ids, Math.round(k * (m || 1))).map(u => Object.assign(u, { name: '影・' + u.name })), hid = (u, id) => { u.tac = u.tac.concat([{ id, lv: 1 }]); return u; };
    let E;
    if (i === 0) { E = shade(ace); S.form = p.squads[0] && p.squads[0].fm || 'fangyuan'; }
    else if (i === 1) { E = [preset('yuanshao', 0, L, tl, k, ['guwu', 'yiji']), preset('yanliang', 1, L, tl, k, ['tuji', 'xushi']), preset('wenchou', 2, L, tl, k, ['tuji', 'sizhan'])]; hid(E[0], 'q_mute'); S.form = 'fengshi'; }
    else if (i === 2) { E = [preset('caoren', 0, L, tl, k, ['tiebi', 'weifeng']), preset('xuhuang', 1, L, tl, k, ['duanliang', 'tuji']), preset('zhanghe', 2, L, tl, k, ['tuji', 'xushi'])]; S.form = 'yulin'; }
    else if (i === 3) { E = [preset('dongzhuo', 0, L + 1, tl, k, ['huchi', 'tiebi']), hid(preset('lubu', 1, L + 3, tl, Math.round(k * 1.25), ['yiqidangqian', 'baibu'], { up: 4 }), 'q_daze'), preset('huaxiong', 2, L + 1, tl, k, ['chongzhen', 'sizhan'])]; S.form = 'fangyuan'; }
    else if (i === 4) { const a = R.storyAces(p, 1)[0] || Object.keys(p.gens)[0]; S.ban = [a]; E = shade([a], 1.15).concat([preset('pangde', 1, L, tl, k, ['sizhan', 'ganglie']), preset('zhanghe', 2, L, tl, k, ['tuji', 'chongzhen'])]); E[0].name = R.GEN[a].n; S.form = 'fengshi'; }
    else if (i === 5) { E = [hid(preset('luxun', 0, L, tl, k, ['huoji', 'guamu']), 'q_fire'), preset('huanggai', 1, L, tl, k, ['fencheng', 'huoji']), preset('zhangjiao', 2, L, tl, k, ['luolei', 'yiji'])]; S.form = 'yanxing'; }
    else if (i === 6) { E = [preset('caocao', 0, L + 1, tl, k, ['wangmei', 'danshi']), preset('liubei', 1, L + 1, tl, k, ['yiboyuntian', 'guwu']), preset('sunquan', 2, L + 1, tl, k, ['jiedongfeng', 'danshi'])]; S.form = 'heyi'; }
    else { E = [hid(preset('simayi', 0, L + 4, clamp(tl + 1, 1, 10), Math.round(k * 1.1), ['yiji', 'bamen'], { up: 5 }), 'q_read')].concat(shade(ace.slice(0, 2)).map((u, j) => Object.assign(u, { slot: j + 1 }))); S.form = 'heyi'; }
    S.E = E.map((u, j) => Object.assign(u, { slot: j })); return S;
  };
  /** 下棋：{ g, fm }。兵力由棋局指定，不損兵，可以一直重來 */
  O.story = (ctx, a) => {
    const p = ctx.p; if (!p) fail('還沒建立角色'); const st = R.storyOf(p); if (st.end) fail('主線已經下完了'); if (!st.ready) fail('先完成這一章的目標');
    const S = R.storyStage(p, st.i), g = [0, 1, 2].map(i => (a.g || [])[i] || null), why = R.trialBan(p, S, g); if (why) fail(why); if (a.fm && !p.forms.includes(a.fm)) fail('還沒學會這個陣形');
    const A = R.trialUnits(p, g, S.tr), b = R.battle(A, S.E, Math.floor(ctx.rnd() * 2 ** 31), R.trialOpt(S, a.fm)), win = b.win || !!(S.survive && b.draw), s = p.story = p.story || { n: 0, try: 0 }, exp = (win ? 200 : 30) + S.lv * (win ? 30 : 4);
    let got = null; if (win) { s.n = st.i + 1; s.try = 0; got = R.STORY[st.i].rw; R.giveReward(p, got); } else s.try = (s.try || 0) + 1;
    g.forEach(id => { if (id) p.gens[id].exp = (p.gens[id].exp || 0) + exp; }); R.dqAdd(p, ctx.now, 'trial');
    return { n: S.n, win, draw: b.draw, real: b.win, got, exp, end: win && st.i + 1 === R.STORY.length, rounds: b.rounds, a: b.a, d: b.d, bt: R.packBattle(b, [a.fm || null, S.form], S) };
  };
  /** 主線通關：自選一位五星武將 */
  O.storyPick = (ctx, a) => {
    const p = ctx.p, s = p && p.story; if (!s || s.n < R.STORY.length) fail('先把八局棋下完'); if (s.pick) fail('已經選過了'); if (!R.GEN[a.g] || R.GEN[a.g].s !== 5) fail('請選一位五星武將');
    const had = !!p.gens[a.g]; if (had) p.gens[a.g].n++; else p.gens[a.g] = R.newGen(); s.pick = a.g; return { g: a.g, dup: had };
  };
  /** 做過幾次：錦囊、劫掠、集結、破城、每日戰局（目標用） */
  R.tally = (p, k) => { p.ct = p.ct || {}; p.ct[k] = (p.ct[k] || 0) + 1; if (R.ssTally) R.ssTally(p, k); };
});
