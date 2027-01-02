/* 《逐鹿》四條路：霸業（地盤）、商道（做生意）、民心（治理）、暗線（情報）。每個星期天半夜 12 點，三國各自排名次拿分，一季加起來最高的贏。
 * 只有「新的一季開始的時候，開關是開著的」才會用這個算；中途打開或關掉，這一季都不變。
 * 資料：meta.season.rd＝1 這一季用這個算；meta.rd = { tot:{ wei, shu, wu }, w 上次算到哪一週, l:[{ w, k:{ 路: { v:{ 國: 數值 }, p:{ 國: 分 } } } }] }
 *       ec.tw = { 帳號: 這星期做生意賣了多少 }、ec.sc = { 帳號: 這星期暗線的分數 } */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const FS = ['wei', 'shu', 'wu'], D = R.RD = { ba: ['霸業', [5, 3, 1], '全國的地和城'], tr: ['商道', [4, 2, 1], '每個人平均賣了多少銅幣'], mo: ['民心', [4, 2, 1], '每個人平均的民心'], sp: ['暗線', [2, 1, 0], '抓到臥底 3 分，賣出消息 1 分'] };
  R.rdOn = meta => !!((meta || {}).season || {}).rd;
  /** 現在這星期的數字：{ ba:{ wei, shu, wu }, tr, mo, sp }。people＝[{ u, f, v 民心 }] */
  R.rdNow = (map, ec, people) => {
    const o = { ba: R.natScore(map), tr: {}, mo: {}, sp: {} }, n = {}, m = {}; for (const f of FS) { o.tr[f] = o.mo[f] = o.sp[f] = n[f] = m[f] = 0; } ec = ec || {};
    for (const p of people) { if (!FS.includes(p.f)) continue; n[p.f]++; o.tr[p.f] += (ec.tw || {})[p.u] || 0; o.sp[p.f] += (ec.sc || {})[p.u] || 0; if (p.v != null) { o.mo[p.f] += p.v; m[p.f]++; } } for (const f of FS) { o.tr[f] = Math.round(o.tr[f] / Math.max(1, n[f])); o.mo[f] = Math.round(o.mo[f] / Math.max(1, m[f]) * 10) / 10; } return o;
  };
  /** 照名次給分。同樣的數字拿同樣的分；全部是 0 就都沒有 */
  R.rdPts = (k, v) => { const p = {}; for (const f of FS) { const r = FS.filter(g => v[g] > v[f]).length; p[f] = v[f] > 0 ? D[k][1][r] : 0; } return p; };
  /** 一星期算一次。算過就不再算 */
  R.rdWeek = ({ ps, map, ec, meta, now }) => {
    if (!R.rdOn(meta)) return null; const w = R.week(now), rd = meta.rd || { tot: { wei: 0, shu: 0, wu: 0 }, w: R.week(meta.season.start), l: [] }; if (rd.w === w) { if (!meta.rd) meta.rd = rd; return null; }
    const v = R.rdNow(map, ec, Object.values(ps).filter(p => !p.ai && p.alias && now - Math.max(p.seen || 0, p.last || 0) < 7 * 864e5).map(p => ({ u: p.uid, f: p.fac, v: p.mo ? p.mo.v : null }))), e = { w: rd.w, k: {} }; for (const k in D) { const p = R.rdPts(k, v[k]); e.k[k] = { v: v[k], p }; for (const f of FS) rd.tot[f] += p[f]; } rd.w = w; rd.l = [e].concat(rd.l).slice(0, 8); meta.rd = rd; ec.tw = {}; ec.sc = {}; return e;
  };
  /** 季末誰贏。沒有用這個算就回傳空的；同分照原本的總分比 */
  R.rdWin = (meta, nat) => { if (!R.rdOn(meta) || !meta.rd) return null; const t = meta.rd.tot; if (!FS.some(f => t[f] > 0)) return null; return FS.slice().sort((a, b) => t[b] - t[a] || nat[b] - nat[a])[0]; };
});
