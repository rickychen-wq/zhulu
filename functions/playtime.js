/* 遊玩時數：每個人從這版上線之後，開著遊戲多久。只有後台看得到。
 * 存在 players/{uid}.ptm = { s: 從什麼時候開始記, t: 總共幾毫秒, d: { d20261230: 那一天幾毫秒 } }
 * 開著遊戲的時候，手機大約每 60 到 75 秒會說一次「我在」，做任何操作也算，關掉或切走會說「我走了」。兩次之間隔多久就加多久：
 * 上一次是「我走了」，或隔超過 150 秒（斷線、手機沒電），那一段不算。電腦放著十分鐘沒人動會自己說「我走了」。
 * 不多寫資料：加在本來就要寫的那一筆裡。這台伺服器還不認得的人才多讀一次（每次打開遊戲最多一次） */
module.exports = ({ P, data, R, inc }) => {
  const GAP = 150e3, KEEP = 35, LAST = new Map();
  const key = now => 'd' + R.day(now).replace(/-/g, '');
  const stOf = p => ({ t: p.seen || 0, out: !!(p.out && p.out >= (p.seen || 0)), had: !!p.ptm });
  const gap = (l, now) => { const g = now - l.t; return l.out || g <= 0 || g > GAP ? 0 : g; };
  const mark = (uid, t, out) => { if (LAST.size > 500 && !LAST.has(uid)) LAST.clear(); LAST.set(uid, { t, out: !!out, had: true }); };
  return {
    /** 「我在」和「我走了」 */
    async beat(uid, away) {
      let l = LAST.get(uid);
      if (!l) { const p = data(await P(uid).get()); if (!p) return; l = LAST.get(uid) || stOf(p); }
      const now = Date.now(), add = gap(l, now), had = l.had; mark(uid, now, away);
      const u = { seen: now, out: away ? now : 0 }; if (!had) u['ptm.s'] = now;
      if (add || !had) { u['ptm.t'] = inc(add); u['ptm.d.' + key(now)] = inc(add); }
      try { await P(uid).update(u); } catch (e) { LAST.delete(uid); }
    },
    /** 做操作的時候：p 是交易裡剛讀到的，seen 還沒改 */
    op(p, now) {
      const m = p.ptm = p.ptm || { s: now, t: 0, d: {} }, k = key(now), add = gap(stOf(p), now); m.d = m.d || {};
      if (add) { m.t = (m.t || 0) + add; m.d[k] = (m.d[k] || 0) + add; }
      const ks = Object.keys(m.d).sort(); while (ks.length > KEEP) delete m.d[ks.shift()];
    },
    mark, forget: uid => (uid ? LAST.delete(uid) : LAST.clear()),
    /** 給後台看的 */
    view: p => (p.ptm ? { s: p.ptm.s || 0, t: Math.round(p.ptm.t || 0), d: Object.fromEntries(Object.entries(p.ptm.d || {}).map(([k, v]) => [k.slice(1), Math.round(v)])) } : null)
  };
};
