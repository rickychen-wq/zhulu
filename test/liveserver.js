/* 本機整合測試伺服器：把 functions/index.js 跑在記憶體資料庫上，再提供一份假的 firebase 前端 SDK（/stub.js），
 * 讓 game.html 用「正式模式」跑完整流程。node test/liveserver.js [埠號] [延遲毫秒] */
process.env.ZL_TEST = '1';
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
for (const f of ['rules', 'tactics', 'engine', 'trial', 'gear', 'plot', 'siege', 'story', 'lords', 'daily', 'meet', 'arena', 'boss', 'pact', 'fame', 'auction', 'trend', 'social', 'festival', 'policy', 'keep', 'begin', 'mind', 'yecha', 'cash', 'drill', 'gong', 'econ', 'rule', 'spy', 'road', 'fun', 'six', 'gm']) fs.copyFileSync(path.join(ROOT, 'js', f + '.js'), path.join(ROOT, 'functions', f + '.js'));
const F = require('./fakebase.js'), fn = require('../functions/index.js'), PORT = +process.argv[2] || 8766, LAG = +process.argv[3] || 120;
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', webmanifest: 'application/json' };
const STUB = `
const UID=new URLSearchParams(location.search).get('uid')||'u1',post=(u,b)=>fetch(u,{method:'POST',body:JSON.stringify(b)}).then(r=>r.json());
const watch=(q,cb)=>{let last='';const go=async()=>{try{const r=await post('/read',q),s=JSON.stringify(r);if(s!==last){last=s;cb(r);}}catch(e){}setTimeout(go,120);};go();return()=>{};};
const snap=d=>({exists:d!=null,data:()=>d});
const fs_={doc:p=>({get:async()=>snap((await post('/read',{doc:p})).d),onSnapshot:cb=>watch({doc:p},r=>cb(snap(r.d)))}),
 collection:p=>({orderBy(){return this},limit(){return this},onSnapshot(cb){let seen=null;return watch({col:p},r=>{const docs=r.l.map(x=>({id:x[0],data:()=>x[1]})),ch=docs.filter(d=>!seen||!seen.has(d.id)).map(doc=>({type:'added',doc}));seen=new Set(docs.map(d=>d.id));cb({docs,docChanges:()=>ch});});}})};
const app={auth:()=>({currentUser:{uid:UID,email:'tester@zhulu.game',getIdToken:async()=>'tok-'+UID},onAuthStateChanged(f){setTimeout(()=>f({uid:UID,email:'tester@zhulu.game'}),30);return()=>{}},signOut:async()=>{}}),firestore:()=>fs_,
 functions:()=>({httpsCallable:n=>async d=>{window.__calls=(window.__calls||0)+1;const r=await post('/call',{n,d,uid:UID});if(r.err)throw Object.assign(new Error(r.err),{code:r.code});return{data:r.d};}}),messaging:()=>({getToken:async()=>'t'})};
window.firebase={apps:[app],app:()=>app,initializeApp:()=>app};`;
const body = q => new Promise(r => { let s = ''; q.on('data', c => s += c); q.on('end', () => r(JSON.parse(s || '{}'))); });
http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x'), send = (o, t) => { s.setHeader('Content-Type', t || 'application/json'); s.end(typeof o === 'string' || Buffer.isBuffer(o) ? o : JSON.stringify(o)); };
  try {
    if (u.pathname === '/stub.js') return send(STUB, 'text/javascript');
    if (u.pathname === '/read') { const b = await body(q); if (b.doc) return send({ d: F.docs.get(b.doc) || null }); return send({ l: [...F.docs.keys()].filter(k => k.startsWith(b.col + '/')).map(k => [k.split('/').pop(), F.docs.get(k)]).sort((a, c) => c[1].t - a[1].t).slice(0, 30) }); }
    if (u.pathname === '/call') { const b = await body(q); await new Promise(r => setTimeout(r, LAG)); try { return send({ d: JSON.parse(JSON.stringify(await fn[b.n]({ auth: { uid: b.uid }, data: b.d }))) }); } catch (e) { return send({ err: e.message, code: e.code || 'internal' }); } }
    if (u.pathname === '/eval') { const b = await body(q); return send({ r: await eval(`(async()=>{${b.js}})()`) }); }   // 只給本機測試改資料用
    let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT)) return s.writeHead(403).end();
    let d = fs.readFileSync(f); if (f.endsWith('.html')) d = d.toString().replace(/<script src="https:\/\/www\.gstatic\.com[^>]*><\/script>\n?/g, '').replace('<script src="js/firebase-config.js"></script>', '<script src="/stub.js"></script>\n<script src="js/firebase-config.js"></script>');
    send(d, MIME[f.split('.').pop()] || 'application/octet-stream');
  } catch (e) { s.writeHead(404).end(String(e.message)); }
}).listen(PORT, () => console.log('整合測試伺服器 http://localhost:' + PORT));
setInterval(() => fn.tick().catch(e => console.log(e)), 60e3);
