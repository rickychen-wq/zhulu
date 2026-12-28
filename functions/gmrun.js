/* 管理員模式的開、關、改數據。真的帳號那份（players/{uid}）只會多一個 gm 記號，其他一個字都不動；分身放在 gm/{uid}。
 * a.k：on 打開（已經開著就把現在的分身還給他，不會重做）、off 關掉、max 再全部拉滿一次、set 改數據（a.set 的寫法跟後台一樣，見 edit.js） */
module.exports = ({ db, data, fail, bump, R, P, GMD, ED, rnd, getAuth, metaNow, check, logger }) => {
  /* 誰可以開：後台打開過的帳號，或是本來就叫 tester 的那個帳號（要是這個功能上線之前就註冊好的，別人現在才去註冊同名的沒有用） */
  const NAME = 'tester', CUT = Date.parse('2026-12-28T12:00:00+08:00');
  async function mine(uid, p) {
    if (p.gmok != null) return p.gmok === 1; if (String(p.alias || '').toLowerCase() === NAME && !p.renamed && p.created < CUT) return true;
    try { const u = await getAuth().getUser(uid); return u.email === NAME + '@zhulu.game' && Date.parse((u.metadata || {}).creationTime) < CUT; } catch (e) { logger.warn('gm', e.code || e.message); return false; }
  }
  return async (uid, a) => {
    const meta = await metaNow(true), first = data(await P(uid).get()); check(meta, first, uid); if (!first) fail('還沒建立角色'); if (!await mine(uid, first)) fail('這個帳號沒有開管理員模式。到後台的玩家頁打開');
    const speed = (meta.season || {}).speed || 1;
    return db.runTransaction(async tx => {
      const [ps, cs] = [await tx.get(P(uid)), await tx.get(GMD(uid))], now = Date.now(), p = data(ps), c = data(cs), on = !!(p.gm && c), res = { now }; let q = c, ch = null; if (p.gmok === 0) fail('這個帳號沒有開管理員模式');
      if (a.k === 'off') {
        if (!p.gm) return Object.assign(res, { p, rr: p.rev || 0 });
        R.settle(p, now, speed); delete p.gm; tx.set(P(uid), bump(p)); return Object.assign(res, { p, rr: p.rev });      // 分身留著不用管，下次打開會重做
      }
      if (a.k === 'on') {
        if (on) return Object.assign(res, { p: c, rr: p.rev || 0 });
        R.settle(p, now, speed); q = R.gmMake(p, now, (c || {}).rev); p.gm = { t: now }; p.gmok = 1; q.gmok = 1; tx.set(P(uid), bump(p));
      } else {
        if (!on) fail('管理員模式已經關掉了'); R.settle(q, now, speed);
        if (a.k === 'max') R.gmMax(q, now); else if (a.k === 'set') { ch = ED.apply(q, a.set, { now, rnd: rnd() }); if (!ch.length) fail('沒有改到任何東西'); } else fail('沒有這個操作');
      }
      tx.set(GMD(uid), bump(q)); return Object.assign(res, { p: q, rr: p.rev || 0, n: ch ? ch.length : 0 });
    });
  };
};
