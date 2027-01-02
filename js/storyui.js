/* 主線「執棋人」的畫面：對話、章節、入局、破局 */
(function () {
  const { $, A, SFX, FX } = ZL, R = window.ZLR, N = ZL.Net, V = () => ZL.view;
  const esc = ZL.esc;
  /* ================= 對話 =================
   * [說話的人, 台詞]：x＝執棋人（剪影）、me＝玩家、''＝旁白、ace＝玩家最強的武將、其他＝武將 id
   * { c: [[選項, 回應的人, 回應], …] }＝讓玩家選一句話；{ cg: n }＝換成第 n 章的劇情圖，0＝收起來 */
  const T = [
    { bg: 'story/s1', sum: '你在荒野搭起第一座帳篷。當天晚上，帳篷裡多了一副沒有人看過的棋盤。',
      pre: [['', '東漢末年，天下大亂。你帶著幾個人、一面破旗，在荒野裡搭起第一座帳篷。'], ['liaohua', '主公，旗子插好了！就是……風一吹會倒。'], { c: [['倒了再插。', 'liaohua', '有氣勢！那我先去砍一根粗一點的竹竿。'], ['先找吃的。', 'liaohua', '英明！糧倉裡還有半袋米，另外半袋是老鼠的。']] }, ['', '當天晚上，帳篷裡多了一副棋盤。沒有人看見是誰放的。'], ['x', '別找了，你看不見我。'], ['x', '這副棋盤叫「天下」。我擺了很多年，一直找不到人坐到對面。'], ['x', '先去佔一塊地、種一點田。等你像個主公了，我們來下第一局。']],
      go: [{ cg: 11 }, ['x', '第一局很簡單。對面坐的，是你自己。'], ['x', '你最強的三個人，我照著捏了一份。同樣的人打同樣的人，只會打成一樣慘。'], ['x', '換個想法吧。']],
      win: [['x', '不錯。大部分的人要輸三次，才會想到不是人不夠強，是擺法不對。'], { cg: 1 }, ['liaohua', '主公，你半夜在跟誰說話？'], { c: [['跟一副棋盤。', 'liaohua', '……我去幫你煮碗薑湯。'], ['沒有，你聽錯了。', 'liaohua', '可是棋盤上的棋子自己在動耶。']] }],
      lose: ['一模一樣的牌打我，怎麼會贏？', '你在跟自己賭氣。', '換一個主將試試看。'] },
    { bg: 'story/s2', sum: '有人半夜走進你的營地，像走進自己家的廚房。',
      pre: [{ cg: 2 }, ['diaochan', '你們營地的守衛都在打瞌睡。我走進來，只花了半炷香。'], ['liaohua', '誰、誰打瞌睡！我那是閉目養神！'], { cg: 0 }, ['diaochan', '我叫貂蟬。賣消息，也買消息。聽說這裡有人半夜跟棋盤說話？'], { c: [['妳想要什麼？', 'diaochan', '我想知道下棋的人是誰。上個月，那副棋盤出現在曹操的帳篷裡。'], ['廖化，送客。', 'diaochan', '送之前先聽一句：上個月，那副棋盤出現在曹操的帳篷裡。']] }, ['diaochan', '他們下了一整夜。天亮之後，曹操什麼都沒說，只是把棋盤燒了。'], ['diaochan', '讓我留下來。你繼續下，我來找出他是誰。']],
      go: [['x', '你最近很依賴戰法。'], ['x', '這一局，前三回合誰都不准放招。我想聽聽看，你安靜的時候在想什麼。']],
      win: [['x', '原來如此。你不說話的時候，比較可怕。'], { cg: 12 }, ['diaochan', '他在教你。'], ['diaochan', '一個人花這麼多力氣教別人，通常不是因為善良。']],
      lose: ['安靜一點，再想想。', '你還在等一個放不出來的招。', '普通攻擊也是攻擊。'] },
    { bg: 'story/s3', sum: '軍隊開始討論馬能不能吃。一個路過的大夫說不能。',
      pre: [['liaohua', '主公，糧食快沒了。兄弟們開始討論，馬能不能吃。'], ['huatuo', '不能。馬肉太酸，吃了拉肚子。'], ['liaohua', '你誰啊？'], { cg: 3 }, ['huatuo', '老夫華佗，路過。看你們一個個臉色發青，進來把個脈。'], ['huatuo', '診斷結果：餓的。'], { c: [['有藥醫嗎？', 'huatuo', '有。一日三次，飯後服用。問題是你們沒有飯。'], ['大夫，留下來吃飯？', 'huatuo', '你有飯？……你沒有飯，你在騙我。好，就衝著這份膽子，我留下來。']] }],
      go: [['x', '這一局，你的人已經三天沒吃了。'], ['x', '士氣這種東西，吃飽了才有。你猜，它歸零的時候會怎麼樣？']],
      win: [{ cg: 13 }, ['huatuo', '士氣回來了。藥錢就不收了，改收兩隻雞。'], ['liaohua', '我們要是有兩隻雞，還會餓成這樣嗎？'], { cg: 0 }, ['x', '餓著肚子還肯跟你走的人，要記得他們的名字。']],
      lose: ['人不是餓死的，是覺得沒希望才散的。', '先讓他們相信會贏。', '拖得越久，走的人越多。'] },
    { bg: 'story/s4', sum: '貂蟬第一次開口請你幫忙。對手是董卓，還有他身邊的呂布。',
      pre: [['diaochan', '有件事，我想請你幫忙。'], ['liaohua', '她說「請」耶。事情很大條。'], ['diaochan', '董卓。他欠我一整座城的人命。'], ['diaochan', '他身邊有呂布。正面打，天底下沒有人打得贏，所以不要正面打。'], { c: [['妳打算怎麼做？', 'diaochan', '我會讓呂布分心。大概三個回合。'], ['這太危險了。', 'diaochan', '我知道。所以你動作要快。我只能讓呂布分心三個回合。']] }, ['diaochan', '在他醒過來之前，把事情辦完。']],
      go: [{ cg: 4 }, ['diaochan', '三個回合。過了，我們都走不出來。'], ['lubu', '……貂蟬？妳怎麼會在這裡？'], ['dongzhuo', '奉先！你發什麼呆！']],
      win: [{ cg: 14 }, ['diaochan', '……結束了。'], ['diaochan', '謝謝你。這句話我很久沒說了，有點生疏。'], { cg: 0 }, ['x', '她沒有告訴你，這個計是誰教她的吧？'], ['', '棋盤上，白子旁邊多了一顆黑子。離得很近。']],
      lose: ['呂布醒了。你還在跟旁邊的人打。', '主將倒下就結束了。不是嗎？', '三個回合其實很長。'] },
    { bg: 'story/s5', sum: '天還沒亮，你最強的武將不見了。帳篷裡只留下一顆黑棋。',
      pre: [['liaohua', '主公！不好了！{ace}不見了！'], ['', '帳篷裡什麼都沒少。只有枕頭上，多了一顆黑棋。'], ['diaochan', '昨晚沒有人出營。除非，他是自己走的。'], ['x', '第五局。我借走了你最強的人。'], ['x', '你一直靠他贏。那沒有他呢？'], { c: [['把他還來！', 'x', '急什麼。你贏了，他自己會走回去。'], ['他不會背叛我。', 'x', '你這麼相信他。那你有沒有告訴過他？']] }],
      go: [['ace', '主公……抱歉。那個人說，只要我贏你一次，就告訴我怎麼變強。'], ['x', '你最清楚他怕什麼。下得了手嗎？']],
      win: [{ cg: 15 }, ['ace', '我輸了。……可是我好像懂了。'], ['ace', '他說的「變強」，是有一個人願意為了我，去想怎麼打贏我。'], { cg: 0 }, ['diaochan', '先別感動。他是喝了酒之後才走的。華佗，驗一下那個杯子。'], ['huatuo', '嗯……這個配方，整個洛陽只有一戶人家會用。'], ['huatuo', '容我再想想。說錯名字，是會死人的。']],
      lose: ['下不了手？那你就再輸一次。', '他的弱點，你比我清楚。', '沒有他，你還是主公嗎？'] },
    { bg: 'story/s6', sum: '廖化提議把棋盤燒了。你們真的把它丟進火裡。',
      pre: [['diaochan', '我查到了。那個人每次出現，棋盤上都會多一股墨味。宮裡的墨。'], ['liaohua', '那把棋盤燒了不就好了？'], ['huatuo', '你這個人，看病是不是也先放火？'], { c: [['燒。', 'liaohua', '好耶！我去拿油！'], ['先別燒。', 'liaohua', '啊？可是我已經丟進去了。']] }, { cg: 6 }, ['', '火燒了一整夜。天亮的時候，灰燼裡的棋子排得整整齊齊。'], { cg: 0 }, ['x', '……很有創意。'], ['x', '那這一局，就在火裡下吧。']],
      go: [['x', '今天吹東風。你的人、我的人，都會著火。'], ['x', '拖得越久越難看。你可以救人，也可以讓火更旺。選一個。']],
      win: [['x', '棋盤燒了，棋還在。你知道為什麼嗎？'], ['x', '因為棋盤從來就不是那塊木頭。是這整片天下。'], ['diaochan', '他第一次說這麼多話。他急了。']],
      lose: ['火不認人。', '猶豫，就是在幫火添柴。', '你的人燒得比我的快。'] },
    { bg: 'story/s7', sum: '三國的探子同一天收到同一張地圖。圖上只畫了一個地方：你的主城。',
      pre: [['', '三國的探子，在同一天收到同一張地圖。圖上只畫了一個地方：你的主城。'], ['diaochan', '他把你的位置告訴了所有人。'], ['huatuo', '外面有十萬大軍。'], ['liaohua', '我數過了，是九萬八千。'], { c: [['少的兩千去哪了？', 'liaohua', '好像在排隊買餅。主公，這時候還能開玩笑，我服了。'], ['守得住嗎？', 'huatuo', '老夫只會醫人，不會算命。不過你要是死了，我那兩隻雞找誰要？']] }, ['x', '打不贏沒關係。我只想看看，你守不守得住。']],
      go: [{ cg: 17 }, ['caocao', '小子，久仰。棋下得不錯。'], ['liubei', '備本不願來。……但備也想看看，你守的是什麼。'], ['sunquan', '廢話少說。天亮之前，拿下！'], { cg: 0 }, ['x', '八個回合。天就亮了。']],
      win: [{ cg: 7 }, ['', '第八回合，東邊的天空亮了一條線。三面大旗，一面一面退了下去。'], ['liaohua', '守……守住了？主公！我們守住了！'], { cg: 0 }, ['diaochan', '我知道他是誰了。'], ['diaochan', '會裝病，能等，從來不自己動手。這樣的人，天下只有一個。']],
      lose: ['天還沒亮。', '主將倒了，城牆再高也沒用。', '守，不是站著挨打。'] },
    { bg: 'story/s8', sum: '第八顆黑棋壓著一張字條：「來洛陽。」',
      pre: [['', '第八顆黑棋，放在你的枕頭旁邊。底下壓著一張字條，只有三個字：「來洛陽。」'], ['liaohua', '主公，這一看就是陷阱。'], ['diaochan', '他想殺你的話，棋子就不會放在枕頭「旁邊」了。'], ['', '洛陽城樓上坐著一個人。他面前，是一副和你燒掉的一模一樣的棋盤。'], { cg: 8 }, ['simayi', '坐。'], ['simayi', '我等了三十年。來的人，都是想贏我的。沒有一個是想跟我下棋的。'], { c: [['為什麼是我？', 'simayi', '因為你輸了會笑。第一局輸給自己的時候，你笑了。'], ['少廢話，開局。', 'simayi', '哈。就是這句話。三十年了，總算有人說了。']] }],
      go: [{ cg: 16 }, ['simayi', '前面七局，都是我在教你。'], ['simayi', '最後一局，我不讓了。']],
      win: [['simayi', '……我輸了。'], ['simayi', '很奇怪。原來輸，也不錯。'], ['diaochan', '所以你到底想要什麼？天下？'], ['simayi', '一個對手。天下要是太平了，我會很無聊。'], ['simayi', '棋盤歸你了。選一個人吧，我去說服他，跟你走。'], { cg: 18 }, ['liaohua', '主公，那個……我可以繼續當先鋒嗎？'], { c: [['先鋒一直都是你。', 'liaohua', '嗚……我去把旗子插好！這次不會倒了！'], ['先把旗子插好再說。', 'liaohua', '遵命！這次我用了三根竹竿！']] }, ['', '天下還很大。真正的對手，現在才要登場。他們就在你的地圖上。']],
      lose: ['再來。我有的是時間。', '你剛剛差一點。差一點，就是差很多。', '你忘了我教過你的第一件事。'] }
  ];
  const nameOf = (w, ace) => w === 'x' ? '？？？' : w === 'me' ? esc(V().alias) : w === 'ace' ? R.GEN[ace].n : w ? R.GEN[w].n : '', idOf = (w, ace) => w === 'x' ? 'simayi' : w === 'ace' ? ace : R.GEN[w] ? w : null;

  /** 播一段對話 → Promise */
  function talk(lines, bg) {
    return new Promise(done => {
      document.querySelectorAll('#talk').forEach(x => x.remove()); const ace = R.storyAces(V(), 1)[0] || 'liaohua', q = lines.slice(), el = document.createElement('div'); el.id = 'talk';
      el.innerHTML = `<div class="bg" style="background-image:url(assets/${bg || 'bg-camp'}.webp)"></div><div class="pt l"><img alt=""></div><div class="pt r"><img alt=""></div><div class="cgx"></div><div class="bx"><b class="nm"></b><p></p><i class="nx"></i></div><div class="ch"></div>`; $('#stage').appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
      const nm = el.querySelector('.nm'), p = el.querySelector('p'), ch = el.querySelector('.ch'), slot = { l: null, r: null }, cgx = el.querySelector('.cgx'); let last = 'r', tm = 0, full = '', shown = 0, sel = false, hold = false;
      lines.forEach(x => { if (x.cg) new Image().src = `assets/story/cg${x.cg}.webp`; });
      const setCG = n => { if (!n) { el.classList.remove('cg'); return; } cgx.innerHTML = `<img src="assets/story/cg${n}.webp" alt="">`; el.classList.add('cg'); el.classList.remove('full'); p.textContent = ''; nm.textContent = ''; SFX.whoosh(0.4); };
      const end = () => { clearInterval(tm); el.classList.remove('on'); setTimeout(() => { el.remove(); done(); }, 260); };
      const say = (w, text) => {
        full = text.replace(/\{ace\}/g, R.GEN[ace].n); shown = 0; nm.textContent = nameOf(w, ace); nm.className = 'nm' + (w === 'x' ? ' mx' : w === 'me' ? ' mm' : ''); el.classList.toggle('nar', !w); p.textContent = ''; el.classList.remove('full');
        const id = idOf(w, ace), key = w === 'x' ? 'x' : id;
        if (id) { let s = slot.l === key ? 'l' : slot.r === key ? 'r' : null; if (!s) { s = last === 'l' ? 'r' : 'l'; slot[s] = key; const d = el.querySelector('.pt.' + s), im = d.querySelector('img'), [fx, fy, fw] = ZL.FOCUS[id] || [0.5, 0.2, 0.2], h = ZL.V.VH * Math.min(1.75, Math.max(1.3, 0.24 / fw)), wd = h * 2 / 3; im.src = `assets/gen/${ZL.GI[id].img}.webp`; Object.assign(im.style, { height: h + 'px', left: (s === 'l' ? ZL.V.VW * 0.23 : ZL.V.VW * 0.77) - fx * wd + 'px', top: ZL.V.VH * 0.27 - fy * h + 'px' }); d.className = `pt ${s} on${key === 'x' ? ' sil' : ''}`; A(d, [{ opacity: 0, transform: `translateX(${s === 'l' ? -50 : 50}px)` }, { opacity: 1, transform: 'none' }], { duration: 320 }); } last = s; }
        for (const s of ['l', 'r']) el.querySelector('.pt.' + s).classList.toggle('dim', slot[s] !== key);
        SFX.tap(); clearInterval(tm); tm = setInterval(() => { shown++; p.textContent = full.slice(0, shown); if (shown >= full.length) { clearInterval(tm); el.classList.add('full'); } }, 26);
      };
      const next = () => {
        if (sel || hold) return; if (shown < full.length) { shown = full.length; p.textContent = full; clearInterval(tm); el.classList.add('full'); return; }
        const x = q.shift(); if (!x) { end(); return; }
        if (x.cg != null) { setCG(x.cg); if (!x.cg) { next(); return; } el.classList.add('look'); hold = true; setTimeout(() => { hold = false; el.classList.remove('look'); next(); }, 1100); return; }
        if (x.c) { sel = true; ch.innerHTML = x.c.map((o, i) => `<button data-i="${i}">${o[0]}</button>`).join(''); ch.classList.add('on'); return; }
        say(x[0], x[1]);
      };
      el.onclick = e => {
        const b = e.target.closest('button');
        if (b) { const o = lines.filter(x => x.c).find(x => x.c.some(y => y[0] === b.textContent)).c[+b.dataset.i]; sel = false; ch.classList.remove('on'); ch.innerHTML = ''; q.unshift([o[1], o[2]]); say('me', o[0]); return; }
        next();
      };
      next();
    });
  }

  /* ================= 進度 ================= */
  const key = () => 'zl-story-' + N.uid, seen = () => { try { return JSON.parse(localStorage.getItem(key()) || '[]'); } catch (e) { return []; } }, mark = k => { const s = seen(); if (!s.includes(k)) { s.push(k); try { localStorage.setItem(key(), JSON.stringify(s)); } catch (e) {} } };
  const GO = { land1: 'map', farm3: 'city', pull1: 'rec', trial1: 'trial', sq2: 'army', tac1: 'gen', equip1: 'gen', refill1: 'army', palace4: 'city', of3: 'city', land5: 'map', trial5: 'trial', book1: 'shop', barracks4: 'city', wear4: 'gen', win10: 'map', day1: 'day', drill3: 'city', up1: 'gen', gear5: 'gen', palace6: 'city', plot1: 'plot', trial10: 'trial', land10: 'map', raid1: 'map', tacup5: 'gen', col10: 'rec', forge1: 'forge', rally1: 'map', trial20: 'trial', col20: 'rec', land20: 'map', city1: 'map', form6: 'trial', trial30: 'trial' };
  const NC = '一二三四五六七八'; let cur = 0, busy = false;
  function go(id) { close(); const g = GO[id] || 'map'; if (g === 'day') { ZL.go('trial'); setTimeout(() => R.dayOpen(V()) ? ZL.Day.open() : ZL.toast('試煉打過第 3 關，或主城府 Lv6 開放'), 300); } else if (g === 'plot') { ZL.go('map'); setTimeout(() => ZL.Plot.bag(), 250); } else if (g === 'forge') { ZL.Gear.openForge('s_' + (Object.keys(V().gens).find(x => R.GEAR['s_' + x]) || 'guanyu')); } else ZL.go(g); }
  function render() {
    const v = V(), st = R.storyOf(v), C = R.STORY[cur], D = T[cur], done = cur < st.i, now = cur === st.i, S = now ? R.storyStage(v, cur) : null;
    ZL.setHTML($('#story .chs'), R.STORY.map((c, i) => `<button data-i="${i}" class="${i === cur ? 'on' : ''}${i < st.i ? ' ok' : i === st.i ? ' now' : ' lk'}" ${i > st.i ? 'disabled' : ''}><i>${i < st.i ? '●' : NC[i]}</i><span>${i > st.i ? '？？？' : c.n}</span></button>`).join(''));
    ZL.setHTML($('#story .dt'), `<div class="bgi" style="background-image:url(assets/${D.bg}.webp)"></div><div class="in2"><small>第${NC[cur]}章</small><h2 class="br">${C.n}</h2><p class="sum">${D.sum}</p>
      ${now ? `<div class="gls">${st.goals.map(x => `<div class="${x.done ? 'dn' : x.ok ? 'ok' : ''}"><span><b>${x.q.n}</b><small>${x.cur}/${x.q.need}</small></span>${x.done ? '<em>完成</em>' : x.ok ? `<button class="btn gold sm" data-q="${x.q.id}" ${busy ? 'disabled' : ''}>領取</button>` : `<button class="btn ghost sm" data-go="${x.q.id}">前往</button>`}</div>`).join('')}</div>` : ''}
      <div class="qb${now && st.ready ? ' rd' : ''}"><div class="h"><b class="br">第${NC[cur]}局　${C.q}</b>${done ? '<em class="good">已破局</em>' : ''}</div><p>${C.rule}</p>${S && st.ready ? `<div class="us">${S.E.map((u, i) => ZL.unitChip(u, i, { short: 1 })).join('')}</div>` : ''}${now && st.lost >= 3 ? `<p class="hint2"><b class="au">貂蟬的提示</b>　${C.hint}</p>` : ''}<div class="rw">${ZL.rw(C.rw)}${cur === 7 ? '<span class="au">＋自選一位五星武將</span>' : ''}</div></div>
      </div><div class="ft2"><button class="btn ghost" data-a="replay">重看對話</button>${now ? `<button class="btn red" data-a="go" ${st.ready ? '' : 'disabled'}>${st.ready ? '入局' : '先完成目標'}</button>` : cur === 7 && done && !st.pick ? '<button class="btn gold" data-a="pick">選一位五星</button>' : ''}</div>`);
  }
  const box = document.createElement('div'); box.id = 'story'; box.className = 'ov'; box.innerHTML = '<div class="bk"></div><div class="box glass"><button class="x" aria-label="關閉">×</button><div class="chs"></div><div class="dt"></div></div>'; $('#stage').appendChild(box);
  function close() { box.classList.remove('on'); }
  async function open(i) {
    const st = R.storyOf(V()); cur = i != null ? i : Math.min(st.i, R.STORY.length - 1); SFX.whoosh(0.3);
    if (st.C && cur === st.i && !seen().includes('p' + cur)) { await talk(T[cur].pre, T[cur].bg); mark('p' + cur); }
    render(); box.classList.add('on');
  }
  box.addEventListener('click', async e => {
    if (e.target.closest('.x') || e.target.classList.contains('bk')) { SFX.tap(); close(); return; }
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.i) { SFX.tap(); const st = R.storyOf(V()); cur = +d.i; if (cur === st.i && !seen().includes('p' + cur)) { close(); open(cur); } else render(); return; }
    if (d.go) { SFX.tap(); go(d.go); return; }
    if (d.q) { busy = true; render(); try { const r = await N.call('claimQuest', { id: d.q }); FX.spark(...ZL.stagePos(b), 50, '255,214,140', [3, 12]); ZL.gain(r.r, { mini: 1 }); } catch (er) { ZL.toast(er.message || '領取失敗'); } busy = false; ZL.apply(); ZL.renderRes(); ZL.Quest.refresh(true); render(); return; }
    if (d.a === 'replay') { SFX.tap(); const st = R.storyOf(V()); await talk(cur < st.i ? T[cur].pre.concat(T[cur].go, T[cur].win) : T[cur].pre, T[cur].bg); return; }
    if (d.a === 'pick') { SFX.tap(); close(); pickHero(); return; }
    if (d.a === 'go') { SFX.drum(); const i = cur; close(); if (!seen().includes('g' + i)) { await talk(T[i].go, T[i].bg); mark('g' + i); } ZL.Trial.story(R.storyStage(V(), i)); }
  });
  /** 一局結束：贏了演破局和對話，輸了讓執棋人唸一句 */
  const lose = i => { const l = T[i].lose; return l[Math.floor(Math.random() * l.length)]; };
  async function win(S, r) {
    const i = S.n - 1, el = document.createElement('div'); el.id = 'broke'; el.innerHTML = `<div class="ray"></div><h2 class="br">破局</h2><p>第${NC[i]}局　${S.name}</p><div class="rw">${ZL.rw(r.got)}</div>`; $('#stage').appendChild(el); SFX.boom(); setTimeout(() => { SFX.gong(); FX.shake = 12; ZL.pop(...ZL.mid(), 140, '176,110,255', { k: 1.5 }); }, 160);
    await new Promise(x => { el.onclick = x; setTimeout(x, 3200); }); el.classList.add('out'); setTimeout(() => el.remove(), 400);
    await talk(T[i].win, T[i].bg); if (r.end) { await pickHero(); return; } ZL.toast(`第${NC[i + 1]}章「${R.STORY[i + 1].n}」開始了`); open(i + 1);
  }
  /** 主線通關：自選五星 */
  function pickHero() {
    return new Promise(done => {
      const v = V(), l = Object.keys(R.GEN).filter(id => R.GEN[id].s === 5), el = document.createElement('div'); el.id = 'hero5'; let c = null;
      el.innerHTML = `<div class="h5l"><h2 class="br">選一個人</h2><div class="h5t"></div><div class="ft3"><button class="btn gold" data-a="ok"></button><button class="btn ghost" data-a="later">之後再選</button></div></div><div class="h5r"><div class="g5">${l.map(id => ZL.cardOf(id, { tag: v.gens[id] ? '已有' : '' })).join('')}</div></div>`;
      /* 點人只換左邊的字和框，不重畫卡片（重畫會閃，捲到哪裡也會跑掉） */
      const draw = () => { el.querySelector('.h5t').innerHTML = c ? `<b>${R.GEN[c].n}${v.gens[c] ? '<small>已有，會變成將魂 +1</small>' : ''}</b><p><u>${R.TAC['g_' + c].n}</u>${R.tacText('g_' + c, 1)}</p>` : '<p>「我去說服他，跟你走。」</p><p>右邊點一位，可以上下滑。已經有的也能選，會變成將魂。</p>'; const b = el.querySelector('[data-a=ok]'); b.disabled = !c; b.textContent = c ? `請 ${R.GEN[c].n} 出山` : '先點一位'; el.querySelectorAll('.card').forEach(x => x.classList.toggle('sel', x.dataset.id === c)); };
      draw(); $('#stage').appendChild(el); SFX.gong();
      el.onclick = async e => {
        const k = e.target.closest('.card'), b = e.target.closest('[data-a]'); if (k) { c = k.dataset.id; SFX.chime(2); draw(); return; } if (!b || b.disabled) return; SFX.tap();
        if (b.dataset.a === 'later') { el.remove(); ZL.toast('主線最後一章可以回來選'); done(); return; }
        b.disabled = true; try { const r = await N.call('storyPick', { g: c }); el.remove(); ZL.apply(); await ZL.Burst(r.g, { note: r.dup ? '已經有了，將魂 +1' : '從今天起，跟你走' }); done(); } catch (er) { ZL.toast(er.message || '選擇失敗'); b.disabled = false; }
      };
    });
  }
  ZL.Story = { bg: i => `assets/${T[i].bg}.webp`, open, close, talk, lose, win, pickHero, NC, need: () => { const st = V() && R.storyOf(V()); return !!st && (st.ready || (st.end && !st.pick)); }, first() { if (!seen().includes('p0') && R.storyOf(V()).i === 0) open(0); } };
})();
