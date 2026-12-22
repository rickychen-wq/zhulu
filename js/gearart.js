/* 兵器與材料的圖示（assets/gear、assets/item） */
(function () {
  const R = window.ZLR, ZL = window.ZL, mi = (n, t) => `<img class="mi" src="assets/item/${n}.webp" alt="${t}">`;
  /** 兵器圖示。o＝{ l 等級, s 星數, c 其他 class, lock, tag 角落小字, ph 空格要顯示的字 } */
  ZL.gearI = (b, o) => {
    const B = R.GEAR[b]; o = o || {}; if (!B) return `<i class="gi em ${o.c || ''}">${o.ph || ''}</i>`;
    return `<i class="gi q${B.q}${o.c ? ' ' + o.c : ''}"><img src="assets/gear/${b}.webp" alt="${B.n}" loading="lazy" decoding="async">${o.l ? `<b>+${o.l}</b>` : ''}${o.s ? `<u>${'★'.repeat(o.s)}</u>` : ''}${o.lock ? '<em class="lk"></em>' : ''}${o.tag ? `<em class="tg2">${o.tag}</em>` : ''}</i>`;
  };
  ZL.gearOf = (it, o) => ZL.gearI(it.b, Object.assign({ l: it.l, s: R.GEAR[it.b].own ? it.s || 1 : 0, lock: it.k }, o));
  ZL.bpI = mi('bp', '圖紙'); ZL.xtI = mi('xt', '玄鐵'); ZL.tpI = mi('tp', '戰法點'); ZL.mrI = mi('mr', '戰功'); ZL.plI = mi('pouch', '錦囊');
})();
