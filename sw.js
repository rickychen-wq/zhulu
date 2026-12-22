// 逐鹿 Service Worker：圖檔快取優先、網頁網路優先。更新素材時把版本號 +1。
const V = 'zhulu-v26';
// 推播：用 Firebase Cloud Messaging，通知內容由伺服器送來，這裡負責顯示與點擊後打開遊戲
try {
  self.window = self;
  importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js', 'js/firebase-config.js');
  firebase.initializeApp(self.ZL.FIREBASE);
  firebase.messaging();
} catch (e) {}
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'assets/bg-login.webp', 'assets/bg-battle.webp', 'assets/title.webp', 'assets/guanyu.webp', 'assets/lubu.webp',
  'assets/skill.webp', 'assets/fx-slash.webp', 'assets/fx-cut.webp',
  'game.html', 'css/ui.css', 'js/firebase-config.js', 'js/rules.js', 'js/tactics.js', 'js/engine.js', 'js/trial.js', 'js/gear.js', 'js/plot.js', 'js/siege.js', 'js/siegeui.js', 'js/story.js', 'js/storyui.js', 'js/lords.js', 'js/daily.js', 'js/sigfx.js','js/burst.js','js/news.js','assets/font/brush.woff2','js/gearart.js', 'js/gearui.js', 'js/parts.js', 'js/trials.js', 'js/daybattle.js', 'js/alarm.js', 'js/plotui.js', 'js/notice.js', 'js/push.js', 'js/net.js', 'js/report.js', 'js/battle.js', 'js/shop.js', 'js/chat.js', 'js/quest.js', 'js/profile.js', 'js/guide.js', 'js/data.js', 'js/core.js', 'js/map.js', 'js/generals.js', 'js/gacha.js', 'js/app.js', 'js/city.js', 'js/army.js', 'assets/map.webp', 'assets/city.webp', 'assets/banner.webp', 'assets/banner2.webp', 'assets/bg-hall.webp', 'assets/bg-camp.webp', 'assets/bg-market.webp', 'assets/npc-chief.webp', 'assets/npc-bandit.webp', 'assets/npc-guard.webp', 'assets/fx-fire.webp', 'assets/fx-arrows.webp', 'assets/fx-ink.webp', 'assets/fx-heal.webp', 'assets/fx-thunder.webp', 'assets/fx-ring.webp', 'assets/item/coin.webp', 'assets/ui/cardback.webp', 'assets/ui/emb-wei.webp', 'assets/ui/emb-shu.webp', 'assets/ui/emb-wu.webp', 'assets/ui/seal.webp', 'assets/frame.webp', 'assets/ui/city-1.webp', 'assets/ui/city-2.webp', 'assets/ui/city-3.webp', 'assets/ui/camp.webp', 'assets/ui/res-grain.webp', 'assets/ui/res-wood.webp', 'assets/ui/res-iron.webp', 'assets/ui/res-stone.webp', 'assets/fx-sl-black.webp', 'assets/fx-sl-gold.webp', 'assets/fx-sl-jade.webp', 'assets/fx-sl-crimson.webp', 'assets/fx-sl-azure.webp', 'assets/fx-sl-violet.webp', 'js/push.js', 'js/notice.js', 'assets/ui/ic-gar.webp', 'assets/ui/ic-amb.webp', 'assets/ui/amb-scene.webp', 'assets/ui/season-end.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => Promise.all(ASSETS.map(a => c.add(a).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate' || /\.(js|css|html)$/.test(new URL(r.url).pathname)) {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); return res; }).catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
  } else {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); return res; })));
  }
});
