/* 《逐鹿》戰鬥引擎：純計算，不碰畫面。伺服器打仗、前端模擬器、百戰試煉都用這一份。
 *
 * R.battle(A, D, seed, opt) → { win, draw, why, rounds, log, a, d, stat, fac, mor }
 *   A、D：單位陣列 { id, name, tp, troops, max, atk, int, def, spd, dmg, lv, slot, tac:[{id, lv}] }，第 0 個是主將
 *   opt：{ form:[攻, 守], terr, wx, night, morale:[攻, 守], starveA, starveD, fast, duel 攻方要不要叫陣 }
 * 勝負：主將兵力歸零就輸；士氣歸零全隊潰逃也輸；8 回合沒分出勝負算僵持。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const T = R.TAC, ST = R.ST;
  const COUNTER = { cav: 'inf', inf: 'arc', arc: 'cav' };
  const DEFW = { act: 'act', chase: 'chase', cmd: 'start', pas: 'start' };
  R.ROUNDS = 8;
  R.HITK = 0.112;          // 每一兵的基本傷害
  /** 屬性差距：a＝出手的屬性，d＝擋的屬性。一樣是 1 倍，最少半倍、最多兩倍（說明頁也用這一條） */
  R.dmgK = (a, d) => Math.max(0.5, Math.min(2, Math.pow(a / Math.max(10, d), 0.7)));
  R.AOE_K = 0.72;          // 打全體的戰法，每個人吃到寫的多少
  // 依時機先分組，打仗時不用每次過濾
  const byW = {}, byWhen = id => { let g = byW[id]; if (!g) { g = byW[id] = {}; const t = T[id]; for (const f of t.fx) { const w = f.w || DEFW[t.t]; (g[w] = g[w] || []).push(f); } } return g; };
  // 反應型戰法整組一起判定機率，之後執行時不再各自判定
  const nopC = new Map(), nop = f => { let g = nopC.get(f); if (!g) { g = Object.assign({}, f); delete g.p; nopC.set(f, g); } return g; };
  const BUFF = ['shield', 'taunt', 'insight', 'first', 'double', 'dodge', 'leech'];
  R.moraleK = m => m >= 70 ? 1 : 0.7 + 0.3 * Math.max(0, m) / 70;

  /* ---------- 陣前單挑 ----------
   * 攻方可以叫陣，兩邊各派武力最高的人。對方覺得沒勝算就不出來（士氣 -6），有些人天生受不了激，一定會應戰。
   * 打贏：士氣 +10、前三回合傷害 +12%；打輸：折損 18% 的兵、全隊士氣 -15。 */
  R.DUEL = { win: 10, lose: 15, no: 6, cut: .18, dmg: .12, n: 3, shy: .25 };
  R.DUEL_PROUD = ['lubu', 'zhangfei', 'machao', 'sunce', 'dianwei', 'xuchu', 'xiahoudun', 'taishici', 'ganning', 'huaxiong', 'yanliang', 'wenchou', 'pangde'];
  R.duelP = (a, d) => { const x = Math.pow(Math.max(1, a), 6), y = Math.pow(Math.max(1, d), 6); return Math.max(.08, Math.min(.92, x / (x + y))); };
  /** p 攻方勝算、yes 對方會不會應戰 */
  R.duelSay = (a, d) => { const p = R.duelP(a.atk, d.atk); return { p, yes: 1 - p >= R.DUEL.shy || R.DUEL_PROUD.includes(d.id) }; };
  /** 出戰前先看看：誰對誰、勝算多少（沒有兵的人不能上） */
  R.duelOdds = (A, D, must) => { const top = l => l.filter(u => u && u.troops > 0).reduce((b, u) => !b || u.atk > b.atk ? u : b, null), a = top(A), d = top(D); return a && d && !d.pw ? Object.assign({ a, d }, R.duelSay(a, d), must ? { yes: true } : null) : null; };

  R.battle = (A, D, seed, opt) => {
    opt = opt || {};
    const rnd = R.rng(seed), L = opt.fast ? null : [], form = opt.form || [null, null], terr = opt.terr || '平原', night = !!opt.night;
    let wx = opt.wx || 'sun', rd = 0, uidN = 0;
    const mor = (opt.morale || [100, 100]).slice(), starve = [opt.starveA ? R.STARVE : 1, opt.starveD ? R.STARVE : 1];
    const fac = [{}, {}];
    const mk = (us, s) => us.map((u, i) => ({
      id: u.id, name: u.name, tp: u.tp, lv: u.lv, s, i, hp: u.troops, start: u.troops, atk: u.atk, int: u.int, def: u.def, spd: u.spd, dmg: u.dmg || 0, grd: u.grd || 0, pw: u.pw || 0, aw: u.aw, fl: u.fl || u.troops,      // pw＝頭目：傷害照固定兵力算，不看血量；fl＝全服共用血量的上限
      tac: (u.tac || []).filter(x => x && T[x.id]).map(x => ({ id: x.id, t: T[x.id], K: R.tacK(x.lv) * (T[x.id].z || 1), w: byWhen(x.id), ready: false })),
      gm: u.gm || null, tr: u.tr || null, st: {}, dots: [], mods: [], sh: 0, guard: 0, res: {}, low: false, n: uidN++, turn: 0,
      S: { d: 0, tk: 0, h: 0, c: 0, by: {} }
    }));
    const X = [mk(A, 0), mk(D, 1)], share = [0, 0];
    const all = X[0].concat(X[1]);
    const alive = s => X[s].filter(u => u.hp > 0);
    const vs = R.formVs(form[0], form[1]), beat = [vs, -vs];
    let ended = null;

    const mod = (u, k) => { let v = u.gm ? u.gm[k] || 0 : 0; for (const m of u.mods) if (m.s === k) v += m.v; return v; };
    const stat = (u, k) => u[k] * Math.max(0.4, 1 + mod(u, k));
    const speed = u => u.spd + mod(u, 'spd') + (form[u.s] === 'changshe' ? 12 : form[u.s] === 'yanxing' ? -5 : 0) - (u.st.soak ? 20 : 0) - (wx === 'snow' ? 10 : 0);
    const foesOf = u => u.st.confuse ? all.filter(x => x.hp > 0 && x !== u) : alive(1 - u.s);
    const pickR = a => a.length ? a[Math.floor(rnd() * a.length)] : null;
    function pickN(a, n) { a = a.slice(); const o = []; while (a.length && o.length < n) o.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return o; }
    const byHp = s => alive(s).sort((a, b) => a.hp / a.start - b.hp / b.start);
    function single(u, sure) {
      const f = foesOf(u); if (!f.length) return null;
      if (!u.st.confuse && !sure) { const t = f.find(x => x.st.taunt); if (t) return t; }
      return pickR(f);
    }
    function targets(u, f, prev, src) {
      switch (f.to) {
        case 'e1': { const t = single(u, f.sure); return t ? [t] : []; }
        case 'er': { const t = pickR(foesOf(u)); return t ? [t] : []; }
        case 'e2': return pickN(foesOf(u), 2);
        case 'ea': return u.st.confuse ? pickN(foesOf(u), 3) : alive(1 - u.s);
        case 'el': { const e = foesOf(u); return u.st.confuse ? (e.length ? [pickR(e)] : []) : e.filter(x => x.i === 0); }
        case 'same': return (prev || []).filter(x => x.hp > 0);
        case 'src': return src && src.hp > 0 ? [src] : [];
        case 'me': return [u];
        case 'a1': return byHp(u.s).slice(0, 1);
        case 'a2': return byHp(u.s).slice(0, 2);
        case 'aa': return alive(u.s);
        case 'al': return alive(u.s).filter(x => x.i === 0);
        case 'ar': { const t = pickR(alive(u.s)); return t ? [t] : []; }
      }
      return [];
    }
    /** 條件：c 用在發動者 u、目標 d */
    function cond(c, u, d) {
      if (c.st && !(d && (d.st[c.st] || d.dots.some(x => x.s === c.st)))) return false;
      if (c.ctl && !(d && (d.st.stun || d.st.confuse || d.st.silence || d.st.disarm))) return false;
      if (c.hp && !(d && d.hp < d.fl * c.hp)) return false;
      if (c.tp && !(d && d.tp === c.tp)) return false;
      if (c.mt && u.tp !== c.mt) return false;
      if (c.wx && wx !== c.wx) return false;
      if (c.night && !night) return false;
      if (c.r && (rd < c.r[0] || rd > c.r[1])) return false;
      if (c.ally && !X[u.s].some(x => x.id === c.ally && x.hp > 0)) return false;
      return true;
    }
    function setMorale(s, dv, out) {
      const b = mor[s]; mor[s] = Math.max(X[s][0] && X[s][0].pw ? 40 : 0, Math.min(120, mor[s] + dv)); const c = Math.round(mor[s] - b);
      if (out && c) out.push([s, -1, 'm', c]);
      if (mor[s] <= 0 && !ended) ended = { lose: s, why: 'morale' };
    }
    function hurt(d, x, a, tid, out, flag) {
      if (d.sh > 0) { const z = Math.min(d.sh, x); d.sh -= z; x -= z; if (z && out) out.push([d.s, d.i, 'g', -Math.round(z)]); if (x < 1) return 0; }
      x = Math.min(d.hp, Math.max(1, Math.round(x)));
      d.hp -= x; d.S.tk += x;
      if (a) { a.S.d += a.s === d.s ? 0 : x; a.S.by[tid] = (a.S.by[tid] || 0) + x; }
      if (out) out.push(flag ? [d.s, d.i, 'd', x, flag] : [d.s, d.i, 'd', x]);
      if (d.hp <= 0) {
        d.hp = 0; d.dots = []; d.st = {};
        if (out) out.push([d.s, d.i, 'x']);
        setMorale(d.s, -14, out); setMorale(1 - d.s, 6, out);
        if (d.i === 0 && !ended) ended = { lose: d.s, why: 'lead' };
      }
      return x;
    }
    function lowCheck(d) {
      if (d.low || d.hp <= 0 || d.hp >= d.start * 0.5) return;
      d.low = true; fire(d, 'low', null);
    }
    /** 一次傷害。回傳實際打掉的兵 */
    function hit(a, d, m, o, out) {
      if (d.hp <= 0 || ended) return 0;
      // 護主：替主將擋刀
      if (d.i === 0 && !o.sure && !o.aoe) { const g = X[d.s].find(x => x !== d && x.hp > 0 && x.guard && rnd() < x.guard); if (g) d = g; }
      if (!o.sure) {
        if (d.st.dodge && rnd() < d.st.dodge.v) { if (out) out.push([d.s, d.i, 'v']); if (!o.react) fire(d, 'dodge', a); return 0; }
        if (wx === 'fog' && !o.aoe && rnd() < 0.15) { if (out) out.push([d.s, d.i, 'v', 1]); return 0; }
      }
      const F = fac[a.s], add = (k, f) => { if (f !== 1) mul[k] = (mul[k] || 1) * f; };
      const mul = {};
      const sa = o.i ? stat(a, 'int') : Math.max(stat(a, 'atk'), stat(a, 'int') * 0.8), sd = o.i ? (stat(d, 'int') + stat(d, 'def')) / 2 : stat(d, 'def');
      let x = (45 + (a.pw || a.hp) * R.HITK) * m * R.dmgK(sa, a.tr ? sd * R.drPierce(a) : sd);
      // 兵種相剋
      if (COUNTER[a.tp] === d.tp) add('troop', o.i ? 1.07 : 1.15); else if (COUNTER[d.tp] === a.tp) add('troop', o.i ? 0.94 : 0.87);
      // 陣形
      const fa = form[a.s], fd = form[d.s];
      if (a.s !== d.s) {
        if (fa === 'fengshi' && rd <= 2) add('form', 1.2); else if (fa === 'heyi' && o.aoe) add('form', 1.3); else if (fa === 'fangyuan') add('form', 0.96);
        else if (fa === 'yanxing') add('form', a.tp === 'arc' ? 1.24 : o.i ? 1.13 : 1);
        if (beat[a.s] > 0) add('form', 1 + R.FORM_BEAT / 2); else if (beat[a.s] < 0) add('form', 1 - R.FORM_BEAT);
      }
      if (fd === 'fengshi') add('form', 1.06); else if (fd === 'heyi' && d.i === 0) add('form', 1.04); else if (fd === 'fangyuan') add('form', 0.9);
      else if (fd === 'yulin') add('form', d.i === 0 ? 0.75 : 1.08); else if (fd === 'changshe' && !o.i) add('form', 1.05);
      // 地形
      if (terr === '平原') { if (a.tp === 'cav') add('terr', 1.1); } else if (terr === '森林') { if (a.tp === 'arc') add('terr', 1.1); else if (a.tp === 'cav') add('terr', 0.9); if (o.el === 'fire') add('terr', 1.25); }
      else if (terr === '丘陵') { if (a.tp === 'inf') add('terr', 1.1); } else if (terr === '山地') { if (a.tp === 'cav') add('terr', 0.85); }
      if (d.s === 1) { if (terr === '城池') add('terr', 0.88); else if (terr === '山地' || terr === '河岸') add('terr', 0.94); }
      // 天氣
      if (wx === 'rain') { if (o.el === 'fire') add('wx', 0.5); else if (o.el === 'thunder') add('wx', 1.25); if (a.tp === 'arc' && !o.i) add('wx', 0.9); }
      else if (wx === 'east' && o.el === 'fire') add('wx', 1.3);
      if (night && a.s === 0 && rd <= 3) add('wx', 1.05);
      // 士氣、狀態、增減傷
      add('morale', R.moraleK(mor[a.s]) * starve[a.s]);
      if (a.st.fear) add('ctl', 0.7);
      if (a.st.soak && !o.i) add('ctl', 0.85);
      let crit = false;
      if (o.crit || rnd() < 0.05 + mod(a, 'crit')) { crit = true; add('crit', 1.5); }
      for (const k in mul) x *= mul[k];
      x *= Math.max(0.35, 1 + a.dmg + mod(a, 'dmg')) * Math.max(0.35, 1 + d.grd + mod(d, 'grd')) * (o.aoe ? R.AOE_K : 1) * (0.93 + rnd() * 0.14);
      // 兵器：兵刃／計策／屬性增傷；藤甲怕火
      if (a.gm) { const g = (o.i ? a.gm.mi : a.gm.mw) || 0, e = (o.el && a.gm[o.el]) || 0; if (g || e) x *= 1 + g + e; }
      if (d.gm && d.gm.vfire && o.el === 'fire') x *= 1 + d.gm.vfire;
      if (d.gm && d.gm.rw && !o.i) x *= 1 - d.gm.rw;      // 刀槍不入：兵刃傷害打折
      if (a.tr || d.tr) x *= R.drHit(a, d, o, rd);      // 養兵的特長
      if (a.s !== d.s) for (const k in mul) F[k] = (F[k] || 0) + x * (mul[k] - 1) / mul[k];
      // 分擔：主將受到的傷害由副將一起扛
      if (d.i === 0 && share[d.s]) { const h = alive(d.s).filter(u => u !== d); if (h.length) { const z = x * share[d.s]; x -= z; h.forEach(u => hurt(u, z / h.length, a, o.tid, out)); } }
      const r = hurt(d, x, a, o.tid, out, crit ? 1 : 0);
      if (r && a.st.leech && a.hp > 0) { const h = Math.min(a.start - a.hp, Math.round(r * a.st.leech.v)); if (h > 0) { a.hp += h; a.S.h += h; if (out) out.push([a.s, a.i, 'h', h]); } }
      if (d.hp > 0) lowCheck(d);
      if (!o.react && d.hp > 0 && a.hp > 0 && a.s !== d.s && !d.st.stun) pend.push([d, a]);
      return r;
    }
    let pend = [];   // 等這一招演完再反擊
    function flush() { const q = pend; pend = []; const seen = new Set(); for (const [d, a] of q) { const k = d.n + '-' + a.n; if (seen.has(k)) continue; seen.add(k); if (d.hp > 0 && a.hp > 0 && !ended) fire(d, 'hit', a, true); } }

    function status(d, f, u, K, tid, out) {
      const S = ST[f.s];
      if (d.hp <= 0) return;
      if (S.ctl) {
        if (d.st.insight) { if (out) out.push([d.s, d.i, 'i', f.s]); return; }
        if (d.res[f.s] >= rd) { if (out) out.push([d.s, d.i, 'i', f.s]); return; }   // 剛被控制過，暫時免疫
        u.S.c++;
      }
      let n = f.n;
      if (f.s === 'burn') {
        if (wx === 'rain' || d.st.soak) { if (out) out.push([d.s, d.i, 'i', 'burn']); return; }
        if (wx === 'east') n++;
      }
      if (f.s === 'soak') { if (terr === '河岸') n++; if (d.dots.some(x => x.s === 'burn')) d.dots = d.dots.filter(x => x.s !== 'burn'); }
      if (S.dot) {
        const sa = stat(u, 'int') > stat(u, 'atk') * 0.8 ? stat(u, 'int') : stat(u, 'atk') * 0.8, sd = (stat(d, 'int') + stat(d, 'def')) / 2;
        const x = (45 + (u.pw || u.hp) * R.HITK) * f.v * K * R.dmgK(sa, sd) * Math.max(0.35, 1 + u.dmg + mod(u, 'dmg')) * R.moraleK(mor[u.s]) * starve[u.s] * (f.s === 'burn' ? (1 + ((u.gm && u.gm.fire) || 0)) * (1 + ((d.gm && d.gm.vfire) || 0)) : 1);
        const same = d.dots.find(y => y.s === f.s && y.u === u && y.tid === tid);
        if (same) { same.x = Math.max(same.x, x); same.n = Math.max(same.n, n); } else if (d.dots.filter(y => y.s === f.s).length < 3) d.dots.push({ s: f.s, x, n, u, tid });
      } else {
        const v = f.v ? f.v * K : 0, o = d.st[f.s];
        if (o) { o.n = Math.max(o.n, n); o.v = Math.max(o.v, v); } else d.st[f.s] = { n, v, t: d.turn === rd && acting === d ? rd : 0 };
      }
      if (out) out.push([d.s, d.i, 's', f.s, n]);
    }
    /** 執行一串效果 */
    function exec(u, list, tac, src, out, react) {
      let prev = src ? [src] : null;
      const K = tac.K, tid = tac.id;
      for (const f of list) {
        if (ended) return;
        if (f.if && !cond(f.if, u, src)) continue;
        if (f.k === 'wx') { wx = f.s; if (out) out.push([u.s, -1, 'w', f.s]); continue; }
        if (f.k === 'morale') { setMorale(f.to === 'e' ? 1 - u.s : u.s, Math.round(f.v * K), out); continue; }
        if (f.k === 'share') { share[u.s] = Math.max(share[u.s], f.v * K); continue; }
        const ts = targets(u, f, prev, src);
        if (f.to !== 'me') prev = ts;
        for (const d of ts) {
          if (ended) return;
          if (f.p && rnd() >= f.p) continue;
          if (f.k === 'dmg') { const m = f.m * K * (f.xif && cond(f.xif, u, d) ? f.x : 1); hit(u, d, m, { i: f.i, el: f.el, crit: f.crit, sure: f.sure, aoe: f.to === 'ea', tid, react }, out); }
          else if (f.k === 'st') status(d, f, u, K, tid, out);
          else if (f.k === 'det') {
            const b = d.dots.filter(x => x.s === 'burn'); if (!b.length) continue;
            const x = b.reduce((a, y) => a + y.x * y.n, 0) * f.m * K * (wx === 'east' ? 1.3 : 1) * (terr === '森林' ? 1.25 : 1); d.dots = d.dots.filter(y => y.s !== 'burn');
            if (out) out.push([d.s, d.i, 'b']); hurt(d, x * Math.max(0.35, 1 + d.grd + mod(d, 'grd')), u, tid, out, 2); lowCheck(d);
          }
          else if (f.k === 'mod') {
            const key = tid + f.s + (f.tag || ''), o = d.mods.find(m => m.key === key), v = f.v * K;
            if (o) { o.n = Math.max(o.n, f.n); if (f.stack && o.c < f.stack) { o.c++; o.v += v; } } else d.mods.push({ s: f.s, v, n: f.n, key, c: 1, t: d.turn === rd && acting === d ? rd : 0 });
            if (out) out.push([d.s, d.i, 'p', f.s, Math.round(v * (f.s === 'spd' ? 1 : 100)), f.n]);
          }
          else if (f.k === 'heal') {
            const poison = d.dots.some(x => x.s === 'poison') ? 0.5 : 1;
            let h = (u.pw || u.start) * 0.08 * f.m * K * Math.pow(Math.max(20, stat(u, 'int')) / 90, 0.6) * Math.sqrt(Math.max(0.1, u.hp / u.start)) * (1 + mod(u, 'heal')) * poison * (wx === 'snow' ? 0.8 : 1) * (terr === '農田' ? 1.15 : 1);
            h = Math.min(d.start - d.hp, Math.round(h)); if (h <= 0) continue;
            d.hp += h; u.S.h += h; u.S.by['+' + tid] = (u.S.by['+' + tid] || 0) + h; if (out) out.push([d.s, d.i, 'h', h]);
          }
          else if (f.k === 'shield') { const v = Math.round((u.pw || u.start) * 0.1 * f.m * K * stat(u, f.i ? 'int' : 'def') / 90); d.sh = Math.max(d.sh, v) + Math.min(d.sh, v) * 0.5; if (out) out.push([d.s, d.i, 'g', v]); }
          else if (f.k === 'cleanse') {
            let c = f.v; const bad = Object.keys(d.st).filter(k => ST[k].bad), kinds = [...new Set(d.dots.map(x => x.s))];
            for (const k of bad.concat(kinds)) { if (c-- <= 0) break; if (ST[k].dot) d.dots = d.dots.filter(x => x.s !== k); else delete d.st[k]; if (out) out.push([d.s, d.i, 'r', k]); }
            if (c > 0) { const i = d.mods.findIndex(m => (m.s === 'grd' ? m.v > 0 : m.v < 0)); if (i >= 0) { if (out) out.push([d.s, d.i, 'r', d.mods[i].s]); d.mods.splice(i, 1); } }
          }
          else if (f.k === 'dispel') {
            let c = f.v; for (const k of BUFF) { if (c <= 0) break; if (k === 'shield' ? d.sh > 0 : d.st[k]) { if (k === 'shield') d.sh = 0; else delete d.st[k]; c--; if (out) out.push([d.s, d.i, 'r', k]); } }
            while (c-- > 0) { const i = d.mods.findIndex(m => (m.s === 'grd' ? m.v < 0 : m.v > 0)); if (i < 0) break; if (out) out.push([d.s, d.i, 'r', d.mods[i].s]); d.mods.splice(i, 1); }
          }
          else if (f.k === 'cost') { const x = Math.min(u.hp - 1, Math.round(u.start * f.v)); if (x > 0) { u.hp -= x; if (out) out.push([u.s, u.i, 'd', x]); } }
          else if (f.k === 'guard') { u.guard = Math.max(u.guard, f.v * K); }
        }
      }
    }
    /** 觸發某個時機的效果（被打、每回合開始、閃避……） */
    function fire(u, w, src, react) {
      if (u.hp <= 0 && w !== 'death') return;
      for (const tac of u.tac) {
        const l = tac.w[w]; if (!l || ended) continue;
        // 帶機率的反應型效果，整組一起判定
        if ((w === 'hit' || w === 'foeact') && l[0].p) { if (rnd() >= l[0].p) continue; }
        const out = L ? [] : null;
        exec(u, (w === 'hit' || w === 'foeact') ? l.map(nop) : l, tac, src, out, true);
        if (L && out.length) L.push({ r: rd, a: [u.s, u.i], k: w === 'hit' || w === 'dodge' ? 'counter' : 'trig', s: tac.id, t: out });
      }
    }
    let acting = null;
    function tickSt(u) {
      for (const k in u.st) { const o = u.st[k]; if (o.t === rd) { o.t = 0; continue; } if (--o.n <= 0) { delete u.st[k]; if (ST[k].ctl) u.res[k] = rd + 1; } }
      for (let i = u.mods.length - 1; i >= 0; i--) { const m = u.mods[i]; if (m.t === rd) { m.t = 0; continue; } if (--m.n <= 0) u.mods.splice(i, 1); }
    }
    function normal(u, m) {
      const d = single(u); if (!d) return;
      const out = L ? [] : null;
      const got = hit(u, d, m, { tid: 'atk', el: u.tp === 'arc' ? 'arrow' : undefined }, out);
      if (L) L.push({ r: rd, a: [u.s, u.i], k: 'atk', t: out });
      if (got && !ended) for (const tac of u.tac) if (tac.w.atk) { const o2 = L ? [] : null; exec(u, tac.w.atk, tac, d, o2, true); if (L && o2.length) L.push({ r: rd, a: [u.s, u.i], k: 'trig', s: tac.id, t: o2 }); }
      flush(); if (ended || u.hp <= 0) return;
      for (const tac of u.tac) {
        if (tac.t.t !== 'chase' || ended || u.hp <= 0) continue;
        if (rnd() >= tac.t.rate + mod(u, 'chase') + (form[u.s] === 'changshe' ? 0.12 : 0)) continue;
        const o2 = L ? [] : null; exec(u, tac.w.chase, tac, null, o2);
        if (L) L.push({ r: rd, a: [u.s, u.i], k: 'chase', s: tac.id, t: o2 });
        flush();
      }
    }
    function turn(u) {
      acting = u; u.turn = rd;
      // 持續傷害
      if (u.dots.length) {
        const kinds = {};
        for (const o of u.dots) {
          let x = o.x; if (o.s === 'burn') x *= wx === 'east' ? 1.3 : wx === 'rain' ? 0 : 1; if (o.s === 'burn' && terr === '森林') x *= 1.25; if (wx === 'snow') x *= 0.85;
          if (x > 0) { (kinds[o.s] = kinds[o.s] || []).push([x, o]); }
          o.n--;
        }
        for (const k in kinds) {
          const out = L ? [] : null; let tot = 0;
          for (const [x, o] of kinds[k]) { const z = x * Math.max(0.35, 1 + u.grd + mod(u, 'grd')), q = Math.min(u.hp, Math.round(z)); tot += z; o.u.S.by[o.tid] = (o.u.S.by[o.tid] || 0) + q; o.u.S.d += q; }
          hurt(u, tot, null, null, out, 0); if (k === 'rout') setMorale(u.s, -3, out);
          if (L) L.push({ r: rd, a: [u.s, u.i], k: 'dot', s: k, t: out });
          if (u.hp <= 0 || ended) { acting = null; return; }
        }
        u.dots = u.dots.filter(o => o.n > 0 && !(o.s === 'burn' && wx === 'rain'));
        lowCheck(u);
      }
      if (u.st.stun) { if (L) L.push({ r: rd, a: [u.s, u.i], k: 'stun', t: [] }); tickSt(u); acting = null; return; }
      // 主動戰法
      for (const tac of u.tac) {
        if (tac.t.t !== 'act' || ended || u.hp <= 0) continue;
        if (u.st.silence) { tac.ready = false; continue; }
        if (!tac.ready) {
          if (rnd() >= tac.t.rate + mod(u, 'rate')) continue;
          if (tac.t.prep) { tac.ready = true; if (L) L.push({ r: rd, a: [u.s, u.i], k: 'prep', s: tac.id, t: [] }); continue; }
        }
        tac.ready = false;
        const out = L ? [] : null; exec(u, tac.w.act, tac, null, out);
        if (L) L.push({ r: rd, a: [u.s, u.i], k: 'cast', s: tac.id, t: out });
        flush(); if (ended || u.hp <= 0) break;
        fire(u, 'cast', null);
        for (const e of alive(1 - u.s)) { if (!e.st.stun && u.hp > 0) fire(e, 'foeact', u); if (ended) break; }
      }
      // 普通攻擊
      if (!ended && u.hp > 0 && !u.st.disarm) { normal(u, 1); if (u.st.double && !ended && u.hp > 0 && !u.st.disarm) normal(u, 0.7); }
      else if (u.st.disarm && L && u.hp > 0 && !ended) L.push({ r: rd, a: [u.s, u.i], k: 'disarm', t: [] });
      tickSt(u); acting = null;
    }

    /* ---------- 開戰 ---------- */
    if (opt.amb) { mor[0] = Math.max(10, mor[0] - 20); alive(1).forEach(u => { u.st.first = { n: 1, v: 0, t: 0 }; u.mods.push({ s: 'dmg', v: 0.15, n: 1, key: 'amb', c: 1, t: 0 }); }); }
    const mor0 = mor.map(Math.round);
    if (opt.duel && !opt.amb) {      // 中了埋伏就沒有單挑的機會
      const top = s => alive(s).reduce((b, u) => !b || u.atk > b.atk ? u : b, null), a = top(0), d = top(1), P = R.DUEL, o = a && d && !d.pw ? Object.assign(R.duelSay(a, d), opt.duel === 2 ? { yes: true } : null) : null, out = L ? [] : null, down = (s, v) => setMorale(s, -Math.min(v, Math.max(0, mor[s] - 10)), out);
      if (o && !o.yes) { down(1, P.no); if (L) L.push({ r: 0, a: [0, a.i], k: 'duel', v: 0, d: d.i, p: Math.round(o.p * 100), t: out }); }
      else if (o) {
        const win = rnd() < o.p, w = win ? a : d, l = win ? d : a, n = 6 + Math.round((1 - Math.abs(o.p * 2 - 1)) * 40 * (.5 + rnd() * .5) + rnd() * 8);
        hurt(l, l.hp * P.cut, null, null, out); down(l.s, P.lose); setMorale(w.s, P.win * (opt.duel === 2 ? 2 : 1), out); w.mods.push({ s: 'dmg', v: P.dmg, n: P.n, key: 'duel', c: 1, t: 0 });
        if (L) L.push({ r: 0, a: [0, a.i], k: 'duel', v: win ? 1 : 2, d: d.i, p: Math.round(o.p * 100), n, t: out });
      }
    }
    const order0 = all.slice().sort((a, b) => b.spd - a.spd);
    for (const kind of ['cmd', 'pas', 'act', 'chase']) for (const u of order0) for (const tac of u.tac) {
      if (tac.t.t !== kind || !tac.w.start) continue;
      const out = L ? [] : null; exec(u, tac.w.start, tac, null, out);
      if (L) L.push({ r: 0, a: [u.s, u.i], k: 'open', s: tac.id, t: out });
    }
    /* ---------- 回合 ---------- */
    const hpOf = s => X[s].reduce((a, u) => a + u.hp, 0), h0 = [hpOf(0), hpOf(1)], full = h0.slice();
    for (rd = 1; rd <= R.ROUNDS && !ended; rd++) {
      for (const u of order0) if (u.hp > 0 && !ended) fire(u, 'round', null);
      if (ended) break;
      const q = all.filter(u => u.hp > 0).map(u => ({ u, v: (u.st.first ? 1000 : 0) + speed(u) + rnd() * 10 })).sort((a, b) => b.v - a.v);
      for (const { u } of q) { if (ended) break; if (u.hp > 0) turn(u); }
      if (ended) break;
      // 兵敗如山倒：這回合損失比較慘的那邊士氣往下掉
      const h1 = [0, 1].map(hpOf), l = [0, 1].map(s => (h0[s] - h1[s]) / full[s]), out = L ? [] : null;
      h0[0] = h1[0]; h0[1] = h1[1];
      for (const s of [0, 1]) { const x = Math.round(l[s] * 36 + Math.max(0, l[s] - l[1 - s]) * 50); if (x > 0) setMorale(s, -x, out); }
      if (L && out.length) L.push({ r: rd, a: [0, -1], k: 'mor', t: out, m: mor.map(Math.round), h: [0, 1].map(s => X[s].map(u => Math.round(u.hp))) });
    }
    const rounds = Math.min(rd, R.ROUNDS);
    const draw = !ended, win = !!ended && ended.lose === 1;
    // 潰逃：輸的那邊剩下的兵再跑掉 12%
    if (ended) X[ended.lose].forEach(u => { u.hp = Math.floor(u.hp * 0.88); });
    const res = s => X[s].map(u => { const o = { id: u.id, name: u.name, lv: u.lv, tp: u.tp, start: u.start, end: Math.max(0, Math.round(u.hp)) }; if (u.tac.some(t => t.id === 'y_' + u.id)) o.sig = 1; if (u.aw) o.aw = u.aw; if (u.pw) { o.boss = 1; o.fl = u.fl; } return o; });
    const rs = s => X[s].map(u => { const by = {}; for (const k in u.S.by) by[k] = Math.round(u.S.by[k]); return { d: Math.round(u.S.d), tk: Math.round(u.S.tk), h: Math.round(u.S.h), c: u.S.c, by }; });
    const fr = o => { const q = {}; for (const k in o) { const v = Math.round(o[k]); if (v) q[k] = v; } return q; };
    return { win, draw, why: ended ? ended.why : 'time', rounds, log: L || [], a: res(0), d: res(1), stat: [rs(0), rs(1)], fac: [fr(fac[0]), fr(fac[1])], mor: mor.map(Math.round), mor0, wx };
  };

  /** 同樣的條件打 n 場，回傳勝率（配將模擬器、出征前的勝算） */
  R.simulate = (A, D, opt, n, seed) => {
    let w = 0, dr = 0, rem = 0, foe = 0, rd = 0; const why = { lead: 0, morale: 0, time: 0 }, lose = { lead: 0, morale: 0, time: 0 }; n = n || 100; seed = seed || 1;
    const st = A.reduce((a, u) => a + u.troops, 0), sd = D.reduce((a, u) => a + u.troops, 0), o = Object.assign({}, opt, { fast: true });
    for (let i = 0; i < n; i++) {
      const b = R.battle(A, D, (seed + i * 7919) >>> 0, o);
      if (b.win) { w++; why[b.why]++; } else if (b.draw) dr++; else lose[b.why]++;
      rem += b.a.reduce((a, u) => a + u.end, 0) / st; foe += b.d.reduce((a, u) => a + u.end, 0) / sd; rd += b.rounds;
    }
    return { n, win: w / n, draw: dr / n, lose: (n - w - dr) / n, keep: rem / n, foe: foe / n, rounds: rd / n, why, whyLose: lose };
  };
});
