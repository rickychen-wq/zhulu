/* 新玩法的教學：第一次打開那個玩法的時候自己跳出來，一頁講一件事，左邊是圖、右邊是字。看過就不再自己跳，裡面有「再看一次教學」。
 * ZL.Teach.open('yecha' | 'gong') */
(function () {
  const { $, SFX } = ZL, R = window.ZLR, N = ZL.Net, FS = ['wei', 'shu', 'wu'], now = () => ZL.now(), yc = k => `assets/yc/${k}.webp`, gi = k => `assets/gong/${k}.webp`, V = () => ZL.view || N.p || {};
  const rows = l => `<div class="trw">${l.map(([a, n, b]) => `<div><span>${a}${b ? `<small>${b}</small>` : ''}</span><b class="${/^(每票 )?\+/.test(n) ? 'u' : /^-/.test(n) ? 'd' : ''}">${n}</b></div>`).join('')}</div>`;
  const card = (k, t) => `<div class="tcd ${k}"><img src="${yc(k === 'y' ? 'yecha' : 'tian')}" alt=""><b>${k === 'y' ? '夜叉' : '天人'}</b>${t ? `<small>${t}</small>` : ''}</div>`;
  /** 每一頁：[左邊的圖, 標題, 說明] */
  const P = {
    yecha() {
      const q = R.ycPay(N.meta), Y = R.YC, soon = R.ycSoon && R.ycSoon(now()); return [
        [`<div class="tc2">${card('t')}${card('y')}</div>`, '找出夜叉', `每天有<b>一個人是夜叉</b>，其他人都是天人，不分國家。天人要把他找出來，夜叉要藏到晚上八點。${soon ? '<br><b>禮拜一早上八點開始第一輪。</b>' : ''}`],
        [`<div class="tc1">${card('t', '小明、阿傑')}</div>`, '先看你的牌', '天人的牌上有兩個名字，這兩個人<b>一定是天人</b>，可以先相信他們。<br>夜叉的牌上沒有名字，被問到只能自己編。'],
        [`<div class="ttm"><div><b>08:00</b><span>發牌，開始聊天</span></div><div><b>18:00</b><span>開始秘密投票</span></div><div><b>20:00</b><span>開牌，看誰投給誰</span></div></div>`, '一天一局', '白天在聊天室問話。點名一個人，他會收到通知，<b>十分鐘不回答</b>大家都看得到。<br>投票到八點以前都可以改，<b>夜叉不能投票</b>。'],
        [rows([['投對的人', '+' + q.hit], ['夜叉', '-' + q.yHit], ['投錯的人', '0']]), '票最多的是夜叉', '就是抓到了。只有<b>真的投給夜叉</b>的人才加分，跟著亂投的人沒有。'],
        [rows([['夜叉', '+' + q.hide], ['票最多的天人', `每票 +${q.bait}`, `五票就是 +${q.bait * 5}`], ['投給他的人', '-' + q.miss]]), '票最多的不是夜叉', '夜叉就逃掉了。被投錯的那個人反而賺，所以天人也可以<b>故意裝成夜叉</b>，騙大家投你。'],
        [rows([['猜對了，你', '+' + q.acc], ['猜對了，夜叉', '-' + q.yEarly], ['猜錯了，你', '-' + q.accX], ['猜錯了，夜叉', '+' + q.yAcc]]), '等不到六點？直接指認', '晚上六點以前，天人可以直接說「就是他」。<b>所有人加起來一天只有一次</b>，按下去這局馬上結束，要很確定再按。'],
        [`<div class="ttk"><img src="assets/item/token.webp" alt=""><b>${Y.per} 點換 1 張</b></div>`, '點數換招募令', `每個人從 ${Y.start} 點開始，<b>超過的部分</b>隨時可以換。扣到變成負的，就從招募令扣。<br>前一天有上線，早上才拿得到牌${soon ? '，<b>禮拜天記得進來一次</b>' : ''}。`]
      ];
    },
    gong() {
      const f = V().fac || 'shu', lv = R.kpLv(f), G = R.GP, K = k => R.gpK(f, k, now()), by = n => FS.find(k => K(k) === n); return [
        [`<div class="tkp"><img src="assets/keep/${f}-3.webp" alt=""><b>20 → 25 級</b></div>`, '大主堡可以再往上蓋', `20 級以後不收糧、木、鐵、石，<b>只收三種貢品</b>。${lv < 20 ? `<br>你們現在 ${lv} 級，貢品已經開始長了，可以先存起來。` : ''}`],
        [`<div class="tg3">${FS.map(k => `<div><img src="${gi(k)}" alt=""><b>${G.n[k]}</b><small>${R.FAC_NAME[k]}</small></div>`).join('')}</div>`, '三國各有一種', '貢品是<b>地裡長出來的</b>，佔著那塊地，每天就會自己進你的口袋。商店和市集都買不到。'],
        [`<div class="trg"><i></i><i></i><i></i><img src="assets/keep/${f}-3.webp" alt=""><b style="top:30%;left:50%">${G.at[0][1]}</b><b style="top:17%;left:50%">${G.at[1][1]}</b><b style="top:5%;left:50%">${G.at[2][1]}</b></div>`, '離大主堡越近越多', `最近的 ${G.at[0][0]} 塊地，一塊一天 <b>${G.at[0][1]}</b> 個，越外面越少，第 ${G.at[3][0]} 塊以後就沒有了。三國一樣多。<br>點地圖上的地，會寫那塊產什麼。`],
        [`<div class="tg3 tgx">${[1, 3, 5].map(n => `<div class="k${n}"><img src="${gi(by(n))}" alt=""><b>${n} 分</b><small>${G.n[by(n)]}</small></div>`).join('')}</div>`, '別國的比較值錢', `你們${R.FAC_NAME[f]}這星期，自己的<b>${G.n[f]}</b>一個只算 1 分，<b>${G.n[by(3)]}</b>算 3 分，<b>${G.n[by(5)]}</b>算 5 分。<br>每個禮拜一，3 分和 5 分對調。`],
        [rows([['佔別國的地', '每天長', '越靠近他們大主堡越多'], ['劫掠別人的主城', '搶 15%', '他手上有的貢品'], ['跟別人換', '抽 10%', '一天寄越多，抽越重']]), '怎麼拿到別國的', '三種方法：<b>去佔、去搶、去談</b>。互相寄給對方，兩邊都能算三分或五分，但你也在幫敵國升級。'],
        [rows([[R.KP_FX[22][2], 'Lv22'], [R.KP_FX[24][2], 'Lv24'], [R.KP_FX[25][2], 'Lv25'], ['全國產量', '每級 1%']]), '升級全國都有', '每升一級，<b>全國每個人</b>都有賀禮可以領，產量也一起加。去大主堡的「貢品」看你有多少、寄給誰。']
      ];
    }
  };
  let el = null, pg = 0, l = [], k0 = '';
  function draw(dir) {
    const [a, t, x] = l[pg], end = pg === l.length - 1, b = el.querySelector('.tbx');
    b.innerHTML = `<div class="tar">${a}</div><div class="ttx"><small>${pg + 1} / ${l.length}</small><h2>${t}</h2><p>${x}</p><div class="tbt">${pg ? '<button data-t="-1" class="k">上一頁</button>' : '<button data-t="x" class="k">跳過</button>'}<button data-t="${end ? 'x' : 1}" class="g">${end ? '開始玩' : '下一頁'}</button></div></div>`;
    if (dir) b.querySelectorAll('.tar,.ttx').forEach(e => e.animate([{ opacity: 0, transform: `translateX(${dir * 26}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' }));
  }
  function open(k) { if (el || !P[k]) return; k0 = k; l = P[k](); pg = 0; el = document.createElement('div'); el.id = 'teach'; el.innerHTML = '<div class="tbx"></div>'; $('#stage').appendChild(el); draw(0); void el.offsetWidth; el.classList.add('on'); SFX.gong(); el.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; SFX.tap(); if (b.dataset.t === 'x') { close(); return; } const d = +b.dataset.t; pg += d; draw(d); }; }
  function close() { if (!el) return; const e = el; el = null; e.classList.remove('on'); setTimeout(() => e.remove(), 260); }
  ZL.Teach = { open, close, pages: k => P[k](), get on() { return !!el; }, get k() { return k0; } };
})();
