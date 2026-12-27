/* 後台「發獎勵」頁最上面兩張卡：送新台幣、兌換碼。伺服器那邊是 functions/index.js 的 give 和 functions/codes.js */
window.ADMC = function (A) {
  const R = window.ZLR, { $, esc, fmt, dt, toast, call, sheet, closeSheet } = A;
  const QUICK = [50, 150, 300, 990], RW = [['twd', '新台幣'], ['tokens', '招募令'], ['coin', '銅幣'], ['tp', '戰法點'], ['bp', '神兵圖紙'], ['xt', '玄鐵']], BAG = ['bookL', 'bookS', 'spd60', 'spd15'];
  let L = null, err = '', who = '', amt = '', open = '';
  const pic = k => `<img src="assets/item/${k === 'tokens' ? 'token' : k}.webp" alt="">`, one = r => RW.filter(([k]) => r[k]).map(([k, n]) => `${n} ${fmt(r[k])}`).concat(Object.entries(r.bag || {}).map(([k, n]) => `${(R.ITEMS[k] || { n: k }).n} ×${n}`)).join('、');
  async function get() { try { L = (await call('codes')).l || []; err = ''; } catch (e) { L = []; err = e.message; } if (A.page === 'give') paint(); }
  const state = c => c.off ? ['停用', 'ban'] : c.end && Date.now() > c.end ? ['過期', 'ban'] : c.max && c.n >= c.max ? ['換完了', 'ban'] : ['可以用', 'on'];
  const rowOf = c => { const s = state(c), us = Object.values(c.u || {}).sort((x, y) => y[1] - x[1]); return `<div class="cdr${open === c.k ? ' op' : ''}"><button class="hd" data-cz="see" data-k="${esc(c.k)}"><span><b>${esc(c.k)}</b><span class="tag ${s[1]}">${s[0]}</span><small>${esc(one(c.r))}${c.x ? `　「${esc(c.x)}」` : ''}</small></span><em>${c.n}${c.max ? '／' + c.max : ''}<small>人用過</small></em></button>${open === c.k ? `<div class="mo"><p>${us.length ? us.map(u => `${esc(u[0])} <small>${dt(u[1])}</small>`).join('、') : '還沒有人用'}</p><p><small>${dt(c.t)} 建立，${c.end ? dt(c.end) + ' 到期' : '不會過期'}</small></p><div class="row"><button class="btn gold sm" data-cz="copy" data-k="${esc(c.k)}">複製代碼</button><button class="btn ghost sm" data-cz="off" data-k="${esc(c.k)}">${c.off ? '重新開放' : '停用'}</button><button class="btn danger sm" data-cz="del" data-k="${esc(c.k)}">刪除</button></div></div>` : ''}</div>`; };
  function html() {
    if (!L) { L = []; err = '…'; get(); } const ps = ((A.D || {}).players || []).filter(p => !p.ai).sort((a, b) => a.alias.localeCompare(b.alias, 'zh-Hant')); if (who && who !== 'all' && !ps.some(p => p.uid === who)) who = '';
    return `<div id="czAd"><div class="card"><h3>送新台幣</h3><p class="dim t13">遊戲裡的假錢，同學拿去「儲值商城」買東西。1 元大約是 ${R.TWD.coin} 銅幣，一張招募令 ${R.TWD.token} 元</p>
        <div class="czg"><select id="czWho"><option value="">選一位玩家</option><option value="all" ${who === 'all' ? 'selected' : ''}>所有玩家（${ps.length} 位）</option>${ps.map(p => `<option value="${esc(p.uid)}" ${who === p.uid ? 'selected' : ''}>${esc(p.alias)}　現在 ${fmt(p.twd || 0)} 元</option>`).join('')}</select>
          <div class="czq">${QUICK.map(n => `<button class="${+amt === n ? 'on' : ''}" data-cz="amt" data-n="${n}">${n}</button>`).join('')}<input id="czAmt" type="number" inputmode="numeric" min="1" max="9999" placeholder="其他金額" value="${amt}"></div>
          <input id="czTxt" maxlength="60" placeholder="附上的話（玩家會看到，可以不填）"><button class="btn gold" data-cz="send">送出</button></div></div>
      <div class="card"><h3>兌換碼</h3><p class="dim t13">做一組代碼傳給同學，他們在「儲值商城 → 兌換碼」輸入就拿得到。每個人一組只能用一次</p><button class="btn gold" data-cz="new" style="width:100%">做一組新的兌換碼</button>
        <div class="cdl">${L.map(rowOf).join('') || `<p class="dim t13" style="padding:12px 0 2px;text-align:center">${err === '…' ? '讀取中…' : esc(err) || '還沒有兌換碼'}</p>`}</div></div></div>`;
  }
  function paint() { const e = $('#czAd'); if (!e) return; const t = $('#czTxt').value; e.outerHTML = html(); $('#czTxt').value = t; }
  function form() {
    sheet(`<h3>新的兌換碼</h3><div id="czNew"><p class="dim t13">換到什麼（填要送的就好）</p><div class="give">${RW.map(([k, n]) => `<label><span>${pic(k)}${n}</span><input type="number" min="0" inputmode="numeric" data-ck="${k}" placeholder="0"></label>`).join('')}${BAG.map(k => `<label><span>${pic(k)}${R.ITEMS[k].n}</span><input type="number" min="0" inputmode="numeric" data-cb="${k}" placeholder="0"></label>`).join('')}</div>
      <div class="give" style="margin-top:12px"><label class="full">代碼（空白就隨機產生八個字）<input id="cnCode" maxlength="16" autocomplete="off" autocapitalize="characters" placeholder="例如 跨年快樂 或 HAPPY2027"></label><label>幾個人可以用（空白＝不限）<input id="cnMax" type="number" min="1" inputmode="numeric" placeholder="不限"></label><label>幾天後過期（空白＝不會）<input id="cnDay" type="number" min="1" inputmode="numeric" placeholder="不會過期"></label><label class="full">備註（只有你看得到）<input id="cnTxt" maxlength="30" placeholder="例如：段考加油"></label></div>
      <div class="row"><button class="btn ghost" data-cz="shut">取消</button><button class="btn gold" data-cz="make">產生兌換碼</button></div></div>`);
  }
  const copy = k => (navigator.clipboard ? navigator.clipboard.writeText(k) : Promise.reject()).then(() => toast(`${k} 複製好了`), () => toast(`代碼是 ${k}，長按可以複製`));
  async function run(b, f, ok) { b.disabled = true; try { await f(); if (ok) toast(ok); } catch (e) { toast(e.message || '沒有成功，再試一次'); } b.disabled = false; }
  document.addEventListener('input', e => { if (e.target.id === 'czAmt') { amt = e.target.value; document.querySelectorAll('.czq button').forEach(b => b.classList.toggle('on', b.dataset.n === amt)); } });
  document.addEventListener('change', e => { if (e.target.id === 'czWho') who = e.target.value; });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cz]'); if (!b || b.disabled) return; const a = b.dataset.cz, k = b.dataset.k;
    if (a === 'amt') { amt = b.dataset.n; $('#czAmt').value = amt; document.querySelectorAll('.czq button').forEach(x => x.classList.toggle('on', x === b)); }
    if (a === 'send') {
      const n = Math.floor(+$('#czAmt').value) || 0, text = $('#czTxt').value.trim(), all = who === 'all', p = ((A.D || {}).players || []).find(x => x.uid === who), cnt = A.D.players.filter(x => !x.ai).length; if (!who) { toast('先選要送給誰'); return; } if (n < 1 || n > 9999) { toast('金額要 1 到 9,999'); return; }
      if (!confirm(all ? `送給全部 ${cnt} 位玩家，每人 ${fmt(n)} 元新台幣（遊戲幣）？` : `送 ${p.alias} ${fmt(n)} 元新台幣（遊戲幣）？`)) return;
      run(b, async () => { await call('give', { uid: who, twd: n, text: text || '新台幣入帳，去儲值商城逛逛吧' }); amt = ''; $('#czTxt').value = ''; await A.load(); }, all ? '已經送給所有人' : `已經送給 ${p.alias}`);
    }
    if (a === 'new') form(); if (a === 'shut') closeSheet();
    if (a === 'make') {
      const r = { bag: {} }; document.querySelectorAll('#czNew [data-ck]').forEach(i => { if (+i.value > 0) r[i.dataset.ck] = +i.value; }); document.querySelectorAll('#czNew [data-cb]').forEach(i => { if (+i.value > 0) r.bag[i.dataset.cb] = +i.value; });
      if (!R.cashClean(r)) { toast('先填這組碼要送什麼'); return; } const code = $('#cnCode').value; if (R.codeKey(code) && !R.codeOk(R.codeKey(code))) { toast('代碼要 3 到 16 個字，只能用英文、數字和中文'); return; }
      run(b, async () => { const x = await call('codeNew', { r, code, max: $('#cnMax').value, days: $('#cnDay').value, x: $('#cnTxt').value }); open = x.k; sheet(`<h3>做好了</h3><div class="cdok"><b>${esc(x.k)}</b><p>${esc(one(R.cashClean(r)))}</p></div><div class="row"><button class="btn ghost" data-cz="shut">關閉</button><button class="btn gold" data-cz="copy" data-k="${esc(x.k)}">複製代碼</button></div>`); await get(); });
    }
    if (a === 'see') { open = open === k ? '' : k; paint(); } if (a === 'copy') copy(k);
    if (a === 'off') { const c = L.find(x => x.k === k); run(b, async () => { await call('codeOff', { code: k, off: !c.off }); await get(); }, c.off ? '重新開放了' : '停用了，沒用過的人不能再換'); }
    if (a === 'del') { if (!confirm(`刪除兌換碼 ${k}？已經換過的人東西不會不見。`)) return; run(b, async () => { await call('codeDel', { code: k }); await get(); }, '刪掉了'); }
  });
  return { html, stale: () => { L = null; } };
};
