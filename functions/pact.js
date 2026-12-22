/* 《逐鹿》外交：三國裡比較弱的兩國可以結盟，一起對付最強的那一國。
 * 結盟 24 小時內：不能互打、可以借道對方的土地、打第三國士氣 +6。大將軍和軍師才能談；背盟會有代價。
 * 沒有真人當官的國家由諸侯作主。
 * 都放在 world/meta：al＝{ a, b 兩個國家, s 開始, e 到期, by 誰簽的 }、ask＝{ f 提議的國家, to 對方, a 誰提的, t, e 到期 }、
 *   bt＝{ f 背盟的國家, o 被背棄的國家, e 懲罰到什麼時候 }、alc＝什麼時候才能再談下一次、askAt＝上次有人提議的時間。
 * 地圖物件上的 map.al 是讀資料的時候順手掛上去的（不會存進資料庫），這樣判斷「能不能打、能不能走」就不用到處多傳一份。 */
(function (f) { if (typeof module === 'object' && module.exports) module.exports = f; else f(window.ZLR); })(function (R) {
  const O = R.ops, HOUR = 3600e3, FAC = ['wei', 'shu', 'wu'], fail = m => { throw new R.Err(m); };
  R.PACT = { last: 24 * HOUR, cd: 12 * HOUR, ask: 6 * HOUR, gap: 1.1, who: 2, mor: 6, bad: 8, badH: 8 * HOUR };
  const P = R.PACT, F = f => R.FAC_NAME[f];
  /** 現在生效的盟約 */
  R.pactNow = (meta, now) => { const a = meta && meta.al; return a && a.e > now ? a : null; };
  /** 這兩國現在是不是盟國（同一國不算） */
  R.allied = (map, f, g) => { const a = map && map.al; return !!a && f !== g && (a.a === f || a.b === f) && (a.a === g || a.b === g); };
  /** 自己人：同國，或是盟國 */
  R.pal = (map, f, g) => f === g || R.allied(map, f, g);
  /** 三國的土地數，照大小排 */
  R.natLand = map => { const o = { wei: 0, shu: 0, wu: 0 }; for (const k in (map && map.t) || {}) { const f = map.t[k].f; if (o[f] != null) o[f]++; } return o; };
  R.natOrder = map => { const n = R.natLand(map); return FAC.slice().sort((x, y) => n[y] - n[x] || FAC.indexOf(x) - FAC.indexOf(y)); };
  const third = a => FAC.find(f => f !== a.a && f !== a.b);
  R.pactThird = third; R.pactOther = (a, f) => a.a === f ? a.b : a.a;
  /** f 國去打 g 國，因為外交多（少）多少士氣 */
  R.pactMor = (meta, f, g, now) => { let m = 0; const a = R.pactNow(meta, now), b = meta && meta.bt; if (a && g && (a.a === f || a.b === f) && third(a) === g) m += P.mor; if (b && b.e > now) { if (b.f === f) m -= P.bad; else if (b.o === f && b.f === g) m += P.bad; } return m; };
  const human = (meta, f) => ((meta.of || {})[f] || []).length > 0;
  /** 局勢適不適合結盟：最強的國家要多出 10% 土地。適合就回傳 [最強, 次強, 最弱] */
  R.pactRoom = map => { const n = R.natLand(map), s = R.natOrder(map); return n[s[0]] >= Math.max(1, n[s[1]] * P.gap) ? s : null; };
  /** 為什麼現在不能派使者（空字串＝可以） */
  R.pactNo = (meta, map, p, now) => {
    const r = R.titleOf(meta, p.uid), a = R.pactNow(meta, now), s = R.natOrder(map); if (a) return a.a === p.fac || a.b === p.fac ? `已經和${F(R.pactOther(a, p.fac))}結盟了` : `${F(a.a)}和${F(a.b)}正在結盟`;
    if (s[0] === p.fac) return '我們是最強的國家，要小心另外兩國聯手'; if (!R.pactRoom(map)) return '三國差不多大，還不到結盟的時候'; if ((meta.alc || 0) > now) return `上一次盟約剛結束，${Math.ceil((meta.alc - now) / HOUR)} 小時後才能再談`;
    if (!r || r > P.who) return '只有大將軍和軍師可以派使者'; if (meta.ask && meta.ask.e > now && meta.ask.f === p.fac) return '使者已經出發了，等對方回覆'; return '';
  };
  function sign(meta, f, g, by, now) { meta.al = { a: f, b: g, s: now, e: now + P.last, by }; meta.ask = null; meta.alc = now + P.last + P.cd; return { t: now, k: 'pact', f, g, c: third(meta.al), a: by }; }
  const need = ctx => { if (!ctx.p) fail('還沒建立角色'); if (!ctx.meta || !ctx.map) fail('資料還沒到齊，等一下再試'); return ctx.p; };
  /** 派使者去另一個比較弱的國家 */
  O.pactAsk = ctx => {
    const p = need(ctx), m = ctx.meta, now = ctx.now, no = R.pactNo(m, ctx.map, p, now); if (no) fail(no); R.tally(p, 'pact'); const to = R.natOrder(ctx.map).slice(1).find(f => f !== p.fac), ask = m.ask && m.ask.e > now ? m.ask : null;
    if ((ask && ask.f === to && ask.to === p.fac) || !human(m, to)) { R.worldLog(ctx, sign(m, p.fac, to, p.alias, now)); return { ok: true, to }; }
    m.ask = { f: p.fac, to, a: p.alias, u: p.uid, t: now, e: now + P.ask }; m.askAt = now; (ctx.notes = ctx.notes || []).push({ k: 'pactask', f: p.fac, to, a: p.alias }); return { to };
  };
  /** 回覆使者：{ ok } */
  O.pactAns = (ctx, a) => {
    const p = need(ctx), m = ctx.meta, now = ctx.now, k = m.ask, r = R.titleOf(m, p.uid); if (!k || k.e <= now || k.to !== p.fac) fail('使者已經走了'); if (!r || r > P.who) fail('只有大將軍和軍師可以決定'); if (R.pactNow(m, now)) fail('已經有盟約了');
    if (!a.ok) { m.ask = null; m.alc = Math.max(m.alc || 0, now + 2 * HOUR); (ctx.notes = ctx.notes || []).push({ k: 'pactno', f: k.f, to: p.fac, a: p.alias, u: k.u }); return { ok: false, f: k.f }; }
    R.tally(p, 'pact'); R.worldLog(ctx, sign(m, k.f, p.fac, p.alias, now)); return { ok: true, to: k.f };
  };
  /** 背盟：馬上可以開打，但自己士氣低落、對方同仇敵愾 */
  O.pactBreak = ctx => {
    const p = need(ctx), m = ctx.meta, now = ctx.now, a = R.pactNow(m, now), r = R.titleOf(m, p.uid); if (!a || (a.a !== p.fac && a.b !== p.fac)) fail('現在沒有盟約'); if (!r || r > P.who) fail('只有大將軍和軍師可以背盟');
    const o = R.pactOther(a, p.fac); m.al = null; m.ask = null; m.bt = { f: p.fac, o, e: now + P.badH }; m.alc = now + P.cd; R.tally(p, 'brk'); R.worldLog(ctx, { k: 'unpact', f: p.fac, g: o, a: p.alias }); (ctx.notes = ctx.notes || []).push({ k: 'pactbreak', f: p.fac, to: o, a: p.alias, uid: p.uid }); return { o };
  };
  /** 諸侯作主的外交，普查的時候跑一次。有變動就回傳要通知的事（沒有就 null） */
  R.pactAI = (meta, map, now, rnd) => {
    if (R.pactNow(meta, now) || (meta.alc || 0) > now || R.curfew(now)) return null; const s = R.pactRoom(map); if (!s) return null; const [, x, y] = s, hx = human(meta, x), hy = human(meta, y);
    if (!hx && !hy) { if (rnd() > 0.4) return null; R.addLog(meta, [sign(meta, x, y, '', now)]); return []; }
    if (hx && hy) return null; if ((meta.ask && meta.ask.e > now) || now - (meta.askAt || 0) < 8 * HOUR || rnd() > 0.5) return null;
    const f = hx ? y : x, to = hx ? x : y; meta.ask = { f, to, a: '使者', t: now, e: now + P.ask }; meta.askAt = now; return [{ k: 'pactask', f, to, a: `${F(f)}的使者` }];
  };
});
