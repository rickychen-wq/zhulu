/* 後台的搞事按鈕：盲盒拍賣、天降寶箱、限時雙倍資源。按一下就開，開始時跳公告、發三國頻道、推手機通知；時間到自己結束 */
module.exports = ({ db, data, fail, alog, bump, R, P, META, AUC, LIVE, push, stale }) => {
  const F = R.FUN;
  /** 三國的頻道都說一聲，再推手機通知（設定「上課和半夜不吵」的人照他的設定） */
  async function shout(who, text, title, body) {
    const now = Date.now();
    for (const f of ['wei', 'shu', 'wu']) await db.runTransaction(async tx => { const ref = db.doc('chat/' + f), c = data(await tx.get(ref)) || { m: [] }; c.m = (c.m || []).concat([{ u: 'sys', a: who, t: now, x: text, sys: true }]).slice(-60); tx.set(ref, c); });
    const all = (await db.collection('players').get()).docs.map(q => q.data()).filter(p => p && !p.ai && !p.ban); await push(all.map(p => ({ p, tag: 'fun', title, body: typeof body === 'function' ? body(p) : body }))); return all.length;
  }
  /** 改全服設定裡的 fun：f 收到現在的內容，回傳要改的欄位 */
  const edit = f => db.runTransaction(async tx => { const m = data(await tx.get(META)); if (!m || !m.season) fail('遊戲還沒開始'); if (m.wiping || m.season.ending) fail('賽季結算中，等一分鐘再按'); const r = f(m.fun || {}, Date.now()), o = {}; for (const k in r) o['fun.' + k] = r[k]; tx.update(META, o); return r; });
  const DO = {
    async chest() {
      const r = await edit((x, now) => { const c = x.ch; if (c && now < c.e && (c.w || []).length < c.n) fail('上一批寶箱還沒搶完'); return { ch: { id: 'c' + now.toString(36), t: now + F.lead, e: now + F.lead + F.chT, n: F.chN, w: [] } }; }); stale();
      await shout('天降寶箱', `天上掉下 ${F.chN} 個寶箱！打開遊戲，點到的人直接拿走，搶完就沒了`, '【天降寶箱】快搶', `只有 ${F.chN} 個，先點到的人拿走。打開遊戲就看得到`); return { t: r.ch.t, e: r.ch.e };
    },
    async dbl() {
      let w = null; await edit((x, now) => { const l = (x.dbl || []).filter(y => now - y.e < F.keep); if (l.some(y => now < y.e)) fail('雙倍資源還在進行中'); w = { s: now + F.lead, e: now + F.lead + F.dbl }; return { dbl: l.concat([w]) }; }); stale();
      await shout('雙倍資源', `接下來 ${F.dbl / 60e3} 分鐘，所有人的資源產量兩倍，到 ${R.hm(w.e)} 為止。倉庫滿了就裝不下，先花掉一些`, '【限時雙倍】資源產量 ×2', `到 ${R.hm(w.e)} 為止。倉庫滿了就裝不下，先去花掉一些`); return { t: w.s, e: w.e };
    },
    async box() {
      let L = null;
      await db.runTransaction(async tx => {
        const [a, b, m] = [await tx.get(AUC), await tx.get(LIVE), data(await tx.get(META))], now = Date.now(); if (!m || !m.season) fail('遊戲還沒開始'); if (m.wiping || m.season.ending) fail('賽季結算中，等一分鐘再按');
        const au = R.auRoll(data(a), now), live = data(b) || { m: {} }; if (au.day !== R.day(now)) fail('昨晚的拍賣還沒結完帳，等一分鐘再按'); if (au.l.some(x => x.bx && !x.x)) fail('上一個盲盒還在拍');
        if (au.l.filter(x => x.bx).length >= 12) fail('今天開太多盲盒了，明天再來');
        L = R.boxLot(now); au.l.push(L); au.t0 = Math.min(au.t0, now); delete au.done; live.bx = L.e; tx.set(AUC, bump(au)); tx.set(LIVE, bump(live)); tx.update(META, { ann: { t: now, text: `盲盒拍賣：裡面可能是神器，也可能是一根草。${L.p} 銅幣起拍，${R.hm(L.e)} 落槌，得標才打開`, sp: 1 } });
      }); stale();
      await shout('盲盒拍賣', `盲盒拍賣開始！可能是神器，也可能是一根草，得標才知道。${L.p} 銅幣起拍，${R.hm(L.e)} 落槌。點地圖上的「拍賣」出價`, '【盲盒拍賣】神器還是一根草？', p => `${L.p} 銅幣起拍，${R.hm(L.e)} 落槌，得標才打開。${R.auOpen(p) ? '現在就能出價' : `先通過百戰試煉第 ${R.AU.open} 關就能出價`}`); return { t: L.s, e: L.e };
    }
  };
  return {
    async stir(a) { const k = String(a.k || ''); if (!Object.prototype.hasOwnProperty.call(DO, k)) fail('沒有這個活動'); const r = await DO[k](); await alog({ u: 'all', a: '全服', k: 'fun_' + k }); return r; },
    /** 哪個帳號看得到遊戲裡的「管理員」按鈕。關掉的時候如果分身還開著，一起收掉 */
    async gmok(a) {
      let n = ''; await db.runTransaction(async tx => { const p = data(await tx.get(P(String(a.uid || '-')))); if (!p || p.ai) fail('找不到這位玩家'); n = p.alias; p.gmok = a.on ? 1 : 0; if (!a.on) delete p.gm; tx.set(P(p.uid), bump(p)); });
      await alog({ u: String(a.uid), a: n, k: a.on ? 'gmOn' : 'gmOff' }); return { gmok: a.on ? 1 : 0 };
    }
  };
};
