/* 兵器與材料的圖示（assets/gear、assets/item） */
(function () {
  const R = window.ZLR, ZL = window.ZL, mi = (n, t) => `<img class="mi" src="assets/item/${n}.webp" alt="${t}">`;
  /** 兵器的圖：六星、七星換新的樣子（big＝大張） */
  ZL.gImg = (b, s, big) => `assets/gear/${big ? 'l/' : ''}${b}${s >= 7 ? '-7' : s >= 6 ? '-6' : ''}.webp`;
  const fb = (b, big) => `onerror="this.onerror=null;this.src='assets/gear/${big ? 'l/' : ''}${b}.webp'"`;
  /** 圖還沒有的時候退回原本的樣子 */
  ZL.gFb = fb;
  /** 兵器圖示。o＝{ l 等級, s 星數, c 其他 class, lock, who 穿著它的武將（角落頭像）, ph 空格是哪一種（w a m t） } */
  ZL.gearI = (b, o) => {
    const B = R.GEAR[b]; o = o || {}; if (!B) return `<i class="gi em ${o.c || ''}">${o.ph ? `<img src="assets/gear/${{ w: 'c2', a: 'c8', m: 'c14', t: 'c22' }[o.ph]}.webp" alt="">` : ''}</i>`;
    return `<i class="gi q${B.q}${o.s >= 6 ? ' g' + o.s : ''}${o.c ? ' ' + o.c : ''}"><img src="${ZL.gImg(b, o.s)}" ${o.s >= 6 ? fb(b) : ''} alt="${B.n}" loading="lazy" decoding="async">${o.c === 'big' ? `<img src="${ZL.gImg(b, o.s, 1)}" ${o.s >= 6 ? fb(b, 1) : ''} alt="" decoding="async">` : ''}${o.l ? `<b>+${o.l}</b>` : ''}${o.s ? `<u>${'★'.repeat(o.s)}</u>` : ''}${o.lock ? '<em class="lk"></em>' : ''}${o.who ? `<img class="wh2" src="${ZL.av(o.who)}" alt="${R.GEN[o.who].n}穿著">` : ''}</i>`;
  };
  ZL.gearOf = (it, o) => ZL.gearI(it.b, Object.assign({ l: it.l, s: R.GEAR[it.b].own ? it.s || 1 : 0, lock: it.k }, o));
  ZL.bpI = mi('bp', '圖紙'); ZL.xtI = mi('xt', '玄鐵'); ZL.tpI = mi('tp', '戰法點'); ZL.mrI = mi('mr', '戰功'); ZL.plI = mi('pouch', '錦囊');
})();
