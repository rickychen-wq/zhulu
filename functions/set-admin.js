/* 在 Cloud Shell 執行：node set-admin.js 帳號   → 把這個遊戲帳號設成管理員
 *               node set-admin.js 帳號 --remove → 取消管理員 */
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
initializeApp({ projectId: 'zhulu-5768a' });
(async () => {
  const acct = (process.argv[2] || '').trim().toLowerCase(), rm = process.argv.includes('--remove');
  if (!acct) { console.log('用法：node set-admin.js 帳號'); process.exit(1); }
  const u = await getAuth().getUserByEmail(acct + '@zhulu.game').catch(() => null);
  if (!u) { console.log('找不到帳號：' + acct); process.exit(1); }
  await getFirestore().doc('world/admin').set({ uids: rm ? FieldValue.arrayRemove(u.uid) : FieldValue.arrayUnion(u.uid) }, { merge: true });
  console.log((rm ? '已取消管理員：' : '已設為管理員：') + acct + '（' + u.uid + '）');
})().catch(e => { console.error(e.message); process.exit(1); });
