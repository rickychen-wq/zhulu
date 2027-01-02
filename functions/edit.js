/* 後台直接調整玩家（只有伺服器會用到）
 * apply(p, set, ctx)：set＝{ 路徑: 新的值 }，只收下面認得的路徑，逐項檢查範圍，回傳 [[路徑, 改之前, 改之後], …]
 * undo(p, ch, ctx)：照剛剛那份清單改回去。數量類（銅幣、招募令…）是扣回當初多給的，不會蓋掉他這段時間自己賺的
 *
 * 路徑：twd、coin、tokens、tp、bp、xt、mr、mt、horn、hb、res.糧、bag.spd15、bld.palace、trial.top、open.arena、
 *       gens.guanyu.own／lv／up／so／il、skn.guanyu、tac.shuiyan、forms.yulin、fr.jade、
 *       gear.e3.l／s／del、gear.+.chitu（送幾件） */
const R = require('./rules.js');
const fail = m => { const e = new Error(m); e.user = true; throw e; };
const sum = a => a.reduce((x, y) => x + y, 0), has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const int = (v, a, b) => { v = Math.round(Number(v)); if (!Number.isFinite(v)) fail('數字不對'); return Math.max(a, Math.min(b, v)); };
const spent = up => sum(R.UP_COST.slice(0, up || 0));

/** 數量類：上限 */
const NUM = { twd: 999999, coin: 99999999, tokens: 99999, tp: 999999, bp: 99999, xt: 99999, mr: 999999, mt: 999999, horn: 999, hb: 99 };
const RES_MAX = 99999999, BAG_MAX = 9999, OPEN = ['day', 'auc', 'arena', 'boss', 'asura'];
const out = (p, id) => p.squads.findIndex(s => s.st !== 'home' && s.g.includes(id));
const NO = '一二三四五';

/** 收回武將：從隊伍、內政官、頭像上拿掉；出征中不行，也不能把最後一位收走 */
function takeGen(p, id) {
  if (out(p, id) >= 0) fail(`${R.GEN[id].n}在第${NO[out(p, id)]}隊出征中，回城後才能收回`);
  if (Object.keys(p.gens).length <= 1) fail('至少要留一位武將');
  for (const s of p.squads) { const j = s.g.indexOf(id); if (j < 0) continue; const l = s.g.map((g, k) => [g, s.tr[k]]).filter((x, k) => k !== j && x[0]); s.g = [0, 1, 2].map(k => (l[k] || [null])[0]); s.tr = [0, 1, 2].map(k => (l[k] || [0, 0])[1]); }
  for (const b in p.of || {}) if (p.of[b] === id) delete p.of[b];
  if (p.avatar === id) delete p.avatar;
  const old = p.gens[id]; delete p.gens[id]; return old;
}
/** 等級調低之後：屬性點超過就全部重置，還沒開的戰法欄要空出來 */
function fitLv(g) {
  const lv = R.genLv(g.exp); if (sum(g.pt || []) > R.ptsOf(lv)) g.pt = [0, 0, 0, 0];
  g.t = (g.t || [null, null]).map((t, k) => (lv >= R.TAC_SLOT_LV[k] ? t : null));
}
/** 強化等級改了之後，詞條數量要對得上（+5、+10、+15 各一條） */
function fitAff(it, rnd) { const n = R.affSlots(it); it.x = (it.x || []).slice(0, n); while (it.x.length < n) it.x.push(R.rollAff(it, rnd)); if (!it.x.length) delete it.x; }

/** 改一個欄位。回傳 [改之前, 改之後]；一樣就回傳 null */
function one(p, path, v, ctx) {
  const k = String(path).split('.'), [a, b, c] = k;
  const num = (o, key, max) => { const f = Math.round(o[key] || 0), t = int(v, 0, max); if (f === t) return null; o[key] = t; return [f, t]; };
  if (k.length === 1 && has(NUM, a)) return num(p, a, NUM[a]);
  if (a === 'res' && R.RES.includes(b)) return num(p.res, b, RES_MAX);
  if (a === 'bag' && has(R.ITEMS, b)) { p.bag = p.bag || {}; return num(p.bag, b, BAG_MAX); }

  if (a === 'bld' && has(R.BLD, b)) {
    const f = p.bld[b] || 0, t = int(v, b === 'palace' || b === 'drill' ? 1 : 0, b === 'palace' ? R.PAL_MAX : Math.min(R.BLD[b].max || 20, Math.max(f, p.bld.palace))); if (f === t) return null;
    const from = { n: f }, q = (p.queue || []).find(x => x.id === b); if (q) from.q = q;
    if (b === 'drill') p.squads.forEach((s, i) => { if (i < Math.max(1, Math.min(5, t))) return; if (s.st !== 'home') fail(`第${NO[i]}隊還在外面，校場先不能調低`); if (s.g[0]) (from.sq = from.sq || {})[i] = { g: s.g, tr: s.tr }; s.g = [null, null, null]; s.tr = [0, 0, 0]; });
    p.bld[b] = t; p.queue = (p.queue || []).filter(x => x.id !== b); return [from, t];      // 正在蓋的那一筆先拿掉，免得完工又改回去
  }
  if (a === 'trial' && b === 'top') {
    p.trial = p.trial || { s: {} }; const s = p.trial.s = p.trial.s || {}, f = R.trialTop(p), t = int(v, 0, R.TRIALS.length); if (f === t) return null;
    const old = Object.assign({}, s); for (let i = 1; i <= t; i++) if (!s[i]) s[i] = 1; for (const i in s) if (+i > t) delete s[i];
    return [{ n: f, s: old }, t];
  }
  if (a === 'open' && OPEN.includes(b)) { p.opn = p.opn || {}; const f = p.opn[b] ? 1 : 0, t = +v ? 1 : 0; if (f === t) return null; if (t) p.opn[b] = 1; else delete p.opn[b]; return [f, t]; }

  if (a === 'gens' && has(R.GEN, b)) {
    const g = p.gens[b];
    if (c === 'own') { if (+v) { if (g) return null; p.gens[b] = R.newGen(); return [0, 1]; } if (!g) return null; return [takeGen(p, b), 0]; }
    if (!g) fail(`他還沒有${R.GEN[b].n}，要先送給他`);
    if (c === 'lv') { const f = R.genLv(g.exp), t = int(v, 1, R.LV_MAX); if (f === t) return null; const from = { n: f, e: g.exp || 0 }, pt = g.pt, tc = g.t; g.exp = R.expFor(t); fitLv(g); if (String(pt) !== String(g.pt)) from.pt = pt; if (String(tc) !== String(g.t)) from.t = tc; return [from, t]; }
    // 突破用掉的將魂要一起算進去，手上剩的將魂才不會跟著變
    if (c === 'up') { const f = g.up || 0, t = int(v, 0, R.upTop(b)), so = Math.max(0, R.soulsOf(g)); if (f === t) return null; g.up = t; g.n = 1 + spent(t) + so; return [f, t]; }
    if (c === 'so') { const f = Math.max(0, R.soulsOf(g)), t = int(v, 0, 999); if (f === t) return null; g.n = 1 + spent(g.up) + t; return [f, t]; }
    if (c === 'il') { const f = g.il || 1, t = int(v, 1, R.TAC_MAX); if (f === t) return null; g.il = t; return [f, t]; }
  }
  if (a === 'skn' && (R.SKINS || []).includes(b)) {
    p.skn = p.skn || {}; const f = p.skn[b] ? 1 : 0, t = +v ? 1 : 0; if (f === t) return null;
    if (t) p.skn[b] = ctx.now; else { delete p.skn[b]; if (p.gens[b]) delete p.gens[b].sk; } return [f, t];
  }
  if (a === 'tac' && R.LEARN.includes(b)) {
    const f = p.tac[b] || 0, t = int(v, 0, R.TAC_MAX); if (f === t) return null;
    if (t) { p.tac[b] = t; return [f, t]; }
    const from = { n: f }, o = R.tacOwner(p, b); if (o) { if (out(p, o) >= 0) fail(`${R.TAC[b].n}正裝在出征中的${R.GEN[o].n}身上`); from.g = o; from.i = p.gens[o].t.indexOf(b); p.gens[o].t[from.i] = null; } delete p.tac[b]; return [from, 0];
  }
  if (a === 'forms' && has(R.FORMS, b)) {
    const f = p.forms.includes(b) ? 1 : 0, t = +v ? 1 : 0; if (f === t) return null; if (t) { p.forms.push(b); return [0, 1]; }
    if (p.forms.length <= 1) fail('至少要留一種陣形'); p.forms = p.forms.filter(x => x !== b); p.squads.forEach(s => { if (s.fm === b) s.fm = p.forms[0]; }); return [1, 0];
  }
  if (a === 'fr' && has(R.FRAMES || {}, b)) { p.fr = p.fr || {}; const f = p.fr[b] ? 1 : 0, t = +v ? 1 : 0; if (f === t) return null; if (t) p.fr[b] = ctx.now; else { delete p.fr[b]; if (p.avf === b) delete p.avf; } return [f, t]; }

  if (a === 'gear' && b === '+') {
    if (!has(R.GEAR, c)) fail('沒有這件兵器'); const own = R.GEAR[c].own, n = int(v, 0, own ? 1 : 10); if (!n) return null;
    if (own && Object.values(p.gear || {}).some(x => x.b === c)) fail(`他已經有${R.GEAR[c].n}了`);
    if (R.gearN(p) + n > R.GEAR_MAX) fail('他的兵器庫放不下了'); return [0, Array.from({ length: n }, () => R.addGear(p, c, true))];
  }
  if (a === 'gear' && /^e\w{1,8}$/.test(b)) {
    const it = (p.gear || {})[b]; if (!it) fail('找不到這件兵器');
    if (c === 'l') { const f = it.l || 0, t = int(v, 0, R.GEAR_LV); if (f === t) return null; const x = it.x || null; it.l = t; delete it.f; fitAff(it, ctx.rnd); return [{ n: f, x, b: it.b }, t]; }
    if (c === 's') { if (!R.GEAR[it.b].own) fail('只有神器有星數'); const f = it.s || 1, t = int(v, 1, R.STAR_TOP); if (f === t) return null; it.s = t; return [{ n: f, b: it.b }, t]; }
    if (c === 'del') { if (!+v) return null; const o = R.gearOwner(p, b); if (o) { if (out(p, o) >= 0) fail(`${R.GEN[o].n}穿著這一件出征中，回城後才能收回`); p.gens[o].eq = p.gens[o].eq.map(x => (x === b ? null : x)); } delete p.gear[b]; return [o ? { it, o } : { it }, 1]; }
  }
  fail('沒有這個欄位：' + String(path).slice(0, 40));
}
/** 先送武將、先調主城府，後面的才接得上 */
const ORD = path => (/^gens\..+\.own$/.test(path) ? 0 : path === 'bld.palace' ? 1 : /\.up$/.test(path) ? 2 : /\.so$/.test(path) ? 3 : 4);

exports.apply = (p, set, ctx) => {
  const ks = Object.keys(set || {}); if (ks.length > 400) fail('一次改太多了，分幾次存');
  const ch = []; for (const k of ks.sort((x, y) => ORD(x) - ORD(y))) { const r = one(p, k, set[k], ctx); if (r) ch.push([k, r[0], r[1]]); }
  return ch;
};

const isNum = k => has(NUM, k) || /^(res|bag)\./.test(k) || /^gens\..+\.so$/.test(k);
exports.undo = (p, ch, ctx) => {
  const val = k => { const [a, b, c] = k.split('.'); return a === 'res' ? p.res[b] : a === 'bag' ? (p.bag || {})[b] : a === 'gens' ? (c === 'so' && p.gens[b] ? Math.max(0, R.soulsOf(p.gens[b])) : 0) : p[a]; };
  let n = 0;
  for (const [k, f, t] of ch.slice().reverse()) {
    const [a, b, c] = k.split('.');
    if (a === 'gear' && b === '+') { for (const id of t) if ((p.gear || {})[id]) { one(p, `gear.${id}.del`, 1, ctx); n++; } continue; }
    if (a === 'gear' && c === 'del') {
      p.gear = p.gear || {}; if (p.gear[b]) continue; p.gear[b] = f.it; n++;
      const g = f.o && p.gens[f.o], i = R.SLOTS.indexOf(R.GEAR[f.it.b].s); if (g && i >= 0) { g.eq = g.eq || [null, null, null, null]; if (!g.eq[i]) g.eq[i] = b; } continue;
    }
    if (a === 'gear') { const it = (p.gear || {})[b]; if (!it) continue; if (c === 'l') { it.l = f.n; if (f.x) it.x = f.x; else delete it.x; } else it.s = f.n; n++; continue; }
    if (a === 'gens' && c === 'own') { if (f) { if (!p.gens[b]) { p.gens[b] = f; n++; } } else if (p.gens[b]) { takeGen(p, b); n++; } continue; }
    if (a === 'gens' && !p.gens[b]) continue;      // 後來被收走了，不用管
    if (a === 'gens' && c === 'lv') { const g = p.gens[b], more = Math.max(0, (g.exp || 0) - R.expFor(t)); g.exp = f.e + more; if (f.pt && !sum(g.pt)) g.pt = f.pt; if (f.t) g.t = g.t.map((x, i) => x || (f.t[i] && p.tac[f.t[i]] && !R.tacOwner(p, f.t[i]) ? f.t[i] : null)); fitLv(g); n++; continue; }
    if (a === 'trial') { p.trial.s = Object.assign({}, f.s); n++; continue; }
    if (a === 'bld') {
      if (one(p, k, f.n, ctx)) n++;
      if (f.q && !p.queue.some(q => q.id === b) && p.queue.length < R.QUEUE) p.queue.push(f.q);
      for (const i in f.sq || {}) { const q = p.squads[i], o = f.sq[i]; if (q && +i < R.squadSlots(p) && q.st === 'home' && !q.g[0] && o.g.every(g => !g || (p.gens[g] && !p.squads.some(x => x.g.includes(g))))) { q.g = o.g; q.tr = o.tr; } } continue;
    }
    if (a === 'tac' && typeof f === 'object') { if (one(p, k, f.n, ctx)) n++; const g = f.g && p.gens[f.g]; if (g && g.t && !g.t[f.i] && R.genLv(g.exp) >= R.TAC_SLOT_LV[f.i]) g.t[f.i] = b; continue; }
    if (one(p, k, isNum(k) ? Math.max(0, Math.round(val(k) || 0) - (t - f)) : f, ctx)) n++;
  }
  return n;
};

/** 這次多給了什麼：讓玩家的「管理員送你」畫面看得到。只算變多、變高的 */
exports.gain = ch => {
  const r = {}; const put = (k, id, n) => { (r[k] = r[k] || {})[id] = n; };
  for (const [k, f, t] of ch) {
    const [a, b, c] = k.split('.');
    if (['twd', 'coin', 'tokens', 'tp', 'bp', 'xt', 'mr', 'horn', 'hb'].includes(k) && t > f) r[k] = t - f;
    else if (a === 'res' && t > f) put('res', b, t - f); else if (a === 'bag' && t > f) put('bag', b, t - f);
    else if (a === 'gens' && c === 'own' && t) (r.gens = r.gens || []).push(b);
    else if (a === 'gens' && c === 'up' && t > f) put('ups', b, t); else if (a === 'gens' && c === 'lv' && t > f.n) put('lvs', b, t);
    else if (a === 'skn' && t) (r.skn = r.skn || []).push(b); else if (a === 'gear' && b === '+') put('gears', c, t.length);
    else if (a === 'tac' && t > f) put('tacs', b, t); else if (a === 'open' && t) (r.open = r.open || []).push(b);
  }
  // 這次才送的武將：階數和等級併在同一格，不用重複列
  for (const id of r.gens || []) for (const k of ['ups', 'lvs']) if (r[k]) { if (r[k][id]) ((r.gs = r.gs || {})[id] = r.gs[id] || [0, 1])[k === 'ups' ? 0 : 1] = r[k][id]; delete r[k][id]; if (!Object.keys(r[k]).length) delete r[k]; }
  return Object.keys(r).length ? r : null;
};
exports.OPEN = OPEN; exports.NUM = NUM;
