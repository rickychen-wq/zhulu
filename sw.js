// 逐鹿 Service Worker：網頁和程式網路優先；圖片快取優先，而且跨版本保留，更新時不用整批重新下載。
// 改版時把版本號 +1。每張圖在新版本第一次用到時，會在背景問一次伺服器有沒有換過（沒換過只花幾百 bytes）。
const V = 'zhulu-v125', IMG = 'zhulu-img';
// 推播：用 Firebase Cloud Messaging，通知內容由伺服器送來，這裡負責顯示與點擊後打開遊戲
try {
  self.window = self;
  importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js', 'js/firebase-config.js');
  firebase.initializeApp(self.ZL.FIREBASE);
  firebase.messaging();
} catch (e) {}
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'assets/bg-battle.webp', 'assets/title.webp', 'assets/film/key.webp', 'js/film.js',
  'game.html', 'css/ui.css', 'css/cash.css', 'css/fun.css', 'js/firebase-config.js', 'js/rules.js', 'js/tactics.js', 'js/engine.js', 'js/trial.js', 'js/gear.js', 'js/plot.js', 'js/siege.js', 'js/breach.js', 'js/siegeui.js', 'js/story.js', 'js/meet.js', 'js/meetui.js', 'js/arena.js', 'js/arenaui.js', 'js/boss.js', 'js/bossui.js', 'js/pact.js', 'js/fame.js', 'js/fameui.js', 'js/storyui.js', 'js/lords.js', 'js/daily.js', 'js/sigfx.js','js/gl.js','js/summon.js','js/burst.js','js/cutin.js','js/vx.js','js/vx2.js','js/demo.js','js/music.js','js/news.js', 'js/auction.js', 'js/trend.js', 'js/social.js', 'js/festival.js', 'js/policy.js', 'js/keep.js', 'js/begin.js', 'js/cash.js', 'js/fun.js', 'js/six.js', 'js/live6.js', 'js/sixui.js', 'css/six.css', 'js/gm.js', 'js/funui.js', 'js/gmui.js', 'js/cashui.js', 'js/mind.js', 'js/sanlu.js', 'js/mindui.js', 'js/yecha.js', 'js/drill.js', 'js/gong.js', 'js/econ.js', 'js/rule.js', 'js/spy.js', 'js/road.js', 'js/scene.js', 'js/teach.js', 'js/yechaui.js', 'js/drillui.js', 'js/tradeui.js', 'js/ruleui.js', 'js/spyui.js', 'css/next.css', 'assets/mind/icon.webp', 'js/field.js', 'js/war.js', 'js/war3.js', 'js/keepui.js', 'js/book.js', 'js/auctionui.js', 'js/gallery.js', 'js/advisor.js', 'js/policyui.js', 'js/firework.js', 'js/festui.js', 'js/brief.js', 'js/unlock.js','js/rank.js', 'js/share.js','assets/font/brush.woff2','js/gearart.js', 'js/gearui.js', 'js/parts.js', 'js/gain.js', 'js/trials.js', 'js/daybattle.js', 'js/alarm.js', 'js/plotui.js', 'js/notice.js', 'js/push.js', 'js/net.js', 'js/report.js', 'js/battle.js', 'js/shop.js', 'js/chat.js', 'js/quest.js', 'js/profile.js', 'js/guide.js', 'js/data.js', 'js/core.js', 'js/air.js', 'js/amb.js', 'js/citylife.js', 'js/map.js', 'js/generals.js', 'js/gacha.js', 'js/app.js', 'js/city.js', 'js/army.js', 'assets/map/0.webp', 'assets/ui/city-gate.webp', 'assets/banner.webp', 'assets/banner2.webp', 'assets/bg-hall.webp', 'assets/bg-camp.webp', 'assets/bg-market.webp', 'assets/item/token.webp', 'assets/item/bp.webp', 'assets/item/xt.webp', 'assets/item/tp.webp', 'assets/item/mr.webp', 'assets/item/pouch.webp', 'assets/fx-fire.webp', 'assets/fx-arrows.webp', 'assets/fx-ink.webp', 'assets/fx-heal.webp', 'assets/fx-thunder.webp', 'assets/fx-ring.webp', 'assets/item/coin.webp', 'assets/item/twd.webp', 'assets/ui/cardback.webp', 'assets/ui/emb-wei.webp', 'assets/ui/emb-shu.webp', 'assets/ui/emb-wu.webp', 'assets/ui/seal.webp', 'assets/frame.webp', 'assets/ui/city-1.webp', 'assets/ui/city-2.webp', 'assets/ui/city-3.webp', 'assets/ui/camp.webp', 'assets/ui/res-grain.webp', 'assets/ui/res-wood.webp', 'assets/ui/res-iron.webp', 'assets/ui/res-stone.webp', 'assets/fx-sl-black.webp', 'assets/fx-sl-gold.webp', 'assets/fx-sl-jade.webp', 'assets/fx-sl-crimson.webp', 'assets/fx-sl-azure.webp', 'assets/fx-sl-violet.webp', 'js/push.js', 'js/notice.js', 'assets/ui/ic-gar.webp', 'assets/ui/ic-amb.webp', 'assets/ui/amb-scene.webp', 'assets/ui/season-end.webp'];
const isImg = u => /\/assets\//.test(u.pathname) || /\.(png|webp|jpg|woff2)$/.test(u.pathname);
const seenKey = u => new URL('./__seen' + u.pathname, location).href;
/* 圖片：有快取就先用，這個版本還沒問過的才在背景更新一次 */
async function image(r) {
  const u = new URL(r.url), img = await caches.open(IMG), hit = await img.match(u.pathname);
  const pull = async mode => { const res = await fetch(u.pathname, mode ? { cache: mode } : undefined); if (res.ok) await img.put(u.pathname, res.clone()); return res; };
  if (!hit) return pull();
  caches.open(V).then(async c => { const k = seenKey(u); if (await c.match(k)) return; await c.put(k, new Response('1')); pull('no-cache').catch(() => c.delete(k)); });
  return hit;
}
// 舊版本把圖片放在 zhulu-vN：先搬過來，就不用重抓
async function adopt() {
  const img = await caches.open(IMG);
  for (const k of await caches.keys()) {
    if (k === V || !/^zhulu-v\d+$/.test(k)) continue; const o = await caches.open(k);
    for (const r of await o.keys()) { const u = new URL(r.url); if (!isImg(u) || /__seen/.test(u.pathname) || await img.match(u.pathname)) continue; const res = await o.match(r); if (res && res.ok) await img.put(u.pathname, res); }
  }
  return img;
}
// 檔名沒變、內容換過的圖：升級時先丟掉快取的舊圖，下次用到才會直接拿新的（每一批只做一次）
const FRESH = [['45', /\/assets\/(tac|st|form|item|city|ch|lord|plot)\/|\/assets\/ui\/(res-|fall-|seal|news-city)|\/assets\/gear\/s_huangyueying/], ['46', /\/assets\/bt\//], ['48', /brush\.woff2/], ['49', /brush\.woff2/], ['51', /brush\.woff2/], ['52', /brush\.woff2/], ['53', /brush\.woff2/], ['55', /brush\.woff2|\/assets\/(tac|st|form)\/|\/assets\/ui\/news-fame|\/assets\/boss\/lubu/], ['64', /\/assets\/vx\/f_chain/], ['88', /brush\.woff2/], ['89', /brush\.woff2/], ['90', /brush\.woff2/], ['93', /brush\.woff2/], ['94', /brush\.woff2/], ['95', /brush\.woff2/], ['87', /\/assets\/gear\/s_(lubu|zhaoyun|sunshangxiang)\./], ['101', /\/assets\/banner3\.webp/], ['110', /brush\.woff2/], ['119', /brush\.woff2/], ['120', /brush\.woff2|serif\.woff2|\/assets\/card\/|\/assets\/(splash|face)\/[^/]+-x\./], ['124', /\/assets\/(splash|card|face)\/zhugeliang-x\./], ['125', /\/assets\/(splash|card|face)\/(zhoucang|zhoutai)-x\.|\/assets\/(splash|card)\/zhangjiao\.|\/assets\/ev\/(han|debt)\./]];
async function fresh(img) {
  for (const [id, re] of FRESH) {
    const k = new URL('./__fresh' + id, location).href; if (await img.match(k)) continue;
    for (const r of await img.keys()) if (re.test(new URL(r.url).pathname)) await img.delete(r);
    await img.put(k, new Response('1'));
  }
}
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const app = await caches.open(V), img = await adopt();
    await Promise.all(ASSETS.map(async a => { const u = new URL(a, location); if (isImg(u)) { if (!await img.match(u.pathname)) await img.add(u.pathname).catch(() => {}); } else await app.add(a).catch(() => {}); }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => { await fresh(await adopt()); await Promise.all((await caches.keys()).filter(k => k !== V && k !== IMG).map(k => caches.delete(k))); await self.clients.claim(); })());
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/film\/.*\.(mp4|m4a)$/.test(u.pathname)) return;      // 影片和片尾曲要能一段一段讀，交給瀏覽器自己來
  if (/\/sw\.js$/.test(u.pathname)) return;      // 查版本用的，不要經過快取
  if (isImg(u)) { e.respondWith(image(r).catch(() => fetch(r))); return; }
  // 程式每次都跟伺服器確認是不是最新的（沒變只花幾百 bytes），才不會新舊混在一起
  e.respondWith(fetch(u.pathname + u.search, { cache: 'no-cache' }).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; }).catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
});
