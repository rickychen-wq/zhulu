/* 國家頻道：同國玩家聊天、約打仗 */
(function () {
  const { $, SFX } = ZL, N = ZL.Net, R = window.ZLR;
  let open = false, busy = false, tab = 'nat';
  const key = () => 'zl-chat-' + N.uid;
  const seen = () => { try { return +localStorage.getItem(key()) || 0; } catch (e) { return 0; } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const hm = t => { const d = new Date(t + 8 * 3600e3); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
  function badge() {
    const n = (N.chat.m || []).filter(m => m.t > seen() && m.u !== N.uid).length, b = $('#chatBtn em');
    b.textContent = n && !open ? (n > 9 ? '9+' : n) : '';
  }
  function render() {
    const v = ZL.view, f = v ? ZL.FACTIONS[v.fac] : null;
    $('#chat .hd b').innerHTML = (v ? `<img class="emb" src="assets/ui/emb-${v.fac}.webp" alt="">` : '') + (f ? f.full : '頻道');
    $('#chat .hd b').style.color = f ? f.color : '';
    $('#chat').classList.toggle('world', tab === 'world'); document.querySelectorAll('#chat .ctab button').forEach(b => b.classList.toggle('on', b.dataset.c === tab));
    if (tab === 'world') { $('#chat .list').innerHTML = ZL.Siege.logHTML(); $('#chat .list').scrollTop = 0; return; }
    const ms = N.chat.m || [];
    $('#chat .list').innerHTML = ms.length ? ms.map(m => `<div class="msg${m.u === N.uid ? ' me' : ''}${m.sys ? ' sys' : ''}"><div class="who"><b>${esc(m.a)}${ZL.tit(m.r)}${m.n ? ZL.nmk(m.n) : ''}</b><small>${hm(m.t)}</small></div><p>${esc(m.x)}</p></div>`).join('')
      : '<p class="none">還沒有人說話。約同國的人一起打城吧！</p>';
    const l = $('#chat .list'); l.scrollTop = l.scrollHeight;
  }
  function toggle(on) {
    open = on; $('#chat').classList.toggle('on', on);
    if (on) { render(); try { localStorage.setItem(key(), ZL.now()); } catch (e) {} }
    badge();
  }
  $('#chatBtn').onclick = e => { e.stopPropagation(); SFX.tap(); toggle(!open); };
  $('#chat .ctab').onclick = e => { const b = e.target.closest('button'); if (!b) return; SFX.tap(); tab = b.dataset.c; render(); };
  $('#chat .x').onclick = () => { SFX.tap(); toggle(false); };
  $('#chat form').onsubmit = async e => {
    e.preventDefault(); if (busy) return;
    const inp = $('#chatIn'), text = inp.value.trim(); if (!text) return;
    busy = true; $('#chatSend').disabled = true;
    try { await N.call('say', { text }); inp.value = ''; SFX.tap(); }
    catch (err) { ZL.toast(err.message || '送出失敗'); }
    busy = false; $('#chatSend').disabled = false;
  };
  // 快捷訊息
  $('#chat .quick').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#chatIn').value = b.textContent; $('#chatIn').focus(); };
  N.on(w => { if (w === 'meta' && open && tab === 'world') render(); if (w === 'chat' || w === 'ready') { if (open) { render(); try { localStorage.setItem(key(), ZL.now()); } catch (e) {} } badge(); } });
  ZL.Chat = { toggle };
})();
