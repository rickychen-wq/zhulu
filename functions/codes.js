/* 後台的兌換碼：新增、看誰用過、停用、刪除。全部放在 admin/codes 一份文件裡，兌換一次只多讀寫這一份 */
module.exports = ({ db, data, fail, alog, bump, R, crypto }) => {
  const REF = db.doc('admin/codes'), ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX = 200;
  const roll = () => Array.from({ length: 8 }, () => ABC[crypto.randomInt(ABC.length)]).join('');
  const edit = (code, f) => db.runTransaction(async tx => { const d = data(await tx.get(REF)) || { c: {} }, k = R.codeKey(code); if (!Object.prototype.hasOwnProperty.call(d.c, k)) fail('找不到這組兌換碼'); f(d, k); tx.set(REF, bump(d)); });
  return {
    async codes() { const d = data(await REF.get()) || { c: {} }; return { l: Object.entries(d.c).map(([k, c]) => Object.assign({ k }, c)).sort((x, y) => y.t - x.t) }; },
    /** a.r 獎勵、a.code 自己取的代碼（空白＝隨機八碼）、a.max 幾個人能用（0 不限）、a.days 幾天後到期（0 不限）、a.x 備註 */
    async codeNew(a) {
      const r = R.cashClean(a.r); if (!r) fail('先填這組碼要送什麼'); const own = R.codeKey(a.code), max = Math.max(0, Math.min(999, Math.floor(+a.max) || 0)), days = Math.max(0, Math.min(365, Math.floor(+a.days) || 0)); let k = own;
      if (own && !R.codeOk(own)) fail('代碼要 3 到 16 個字，只能用英文、數字和中文');
      await db.runTransaction(async tx => {
        const d = data(await tx.get(REF)) || { c: {} }, now = Date.now(); if (Object.keys(d.c).length >= MAX) fail(`最多 ${MAX} 組，先刪掉用完的`);
        if (!own) do k = roll(); while (d.c[k]); else if (Object.prototype.hasOwnProperty.call(d.c, k)) fail('這個代碼已經有了，換一個');
        d.c[k] = { r, max, n: 0, end: days ? now + days * 864e5 : 0, off: 0, t: now, x: String(a.x || '').trim().slice(0, 30), u: {} }; tx.set(REF, bump(d));
      });
      await alog({ u: 'all', a: k, k: 'code', x: String(a.x || '').trim().slice(0, 30) }); return { k };
    },
    async codeOff(a) { await edit(a.code, (d, k) => { d.c[k].off = a.off ? 1 : 0; }); return {}; },
    async codeDel(a) { await edit(a.code, (d, k) => { delete d.c[k]; }); await alog({ u: 'all', a: R.codeKey(a.code), k: 'codeDel' }); return {}; }
  };
};
