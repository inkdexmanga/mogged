/* MOGGED: private messages (end-to-end encrypted with WebCrypto) + video views */
{
const S = M.S, esc = M.esc;
S.dms = []; S.views = [];

/* ---------- keys: ECDH P-256 per user, private key kept in the user's private data ---------- */
let myKeys = null; const peerKeys = {};
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0));
M.dmReady = async () => {
  if(myKeys) return myKeys;
  if(!window.crypto?.subtle) throw new Error('This browser can\'t encrypt messages.');
  const kd = S.priv.find(x=>x.id==='keys') || (await M.myCol().doc('keys').get()).data();
  if(kd?.priv && S.me.dmKey){
    myKeys = {priv: await crypto.subtle.importKey('jwk', kd.priv, {name:'ECDH', namedCurve:'P-256'}, false, ['deriveKey'])};
    return myKeys;
  }
  const kp = await crypto.subtle.generateKey({name:'ECDH', namedCurve:'P-256'}, true, ['deriveKey']);
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey), pub = await crypto.subtle.exportKey('jwk', kp.publicKey);
  await M.myCol().doc('keys').set({kind:'keys', priv, at:Date.now()});
  await M.saveMe({dmKey:{kty:pub.kty, crv:pub.crv, x:pub.x, y:pub.y}});
  myKeys = {priv: await crypto.subtle.importKey('jwk', priv, {name:'ECDH', namedCurve:'P-256'}, false, ['deriveKey'])};
  return myKeys;
};
const shared = async uid => {
  const pk = M.P(uid).dmKey; if(!pk) return null;
  const tag = pk.x+pk.y; if(peerKeys[uid]?.tag===tag) return peerKeys[uid].key;
  const { priv } = await M.dmReady();
  const pub = await crypto.subtle.importKey('jwk', {...pk, ext:true}, {name:'ECDH', namedCurve:'P-256'}, false, []);
  const key = await crypto.subtle.deriveKey({name:'ECDH', public:pub}, priv, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
  peerKeys[uid] = {tag, key}; return key;
};
const plain = {}; // msg id -> decrypted text
const decryptAll = async () => {
  let changed = false;
  for(const m of S.dms){ if(plain[m.id]!==undefined) continue;
    const peer = m.from===S.uid ? m.to : m.from;
    try{ const k = await shared(peer); if(!k){ plain[m.id] = '[waiting for their encryption key]'; continue; }
      const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv:unb64(m.iv)}, k, unb64(m.ct)); plain[m.id] = dec.decode(pt); }
    catch(e){ plain[m.id] = '[message can\'t be decrypted on this account]'; }
    changed = true; }
  return changed;
};

/* ---------- who can message whom ---------- */
const convo = uid => [S.uid, uid].sort().join('__');
M.canDM = uid => {
  if(S.local) return 'Sign in to send messages.';
  const p = M.P(uid); if(!p.username) return 'User not found.';
  if(M.blocked(uid)) return 'You can\'t message this account.';
  if(!!p.adult !== !!S.me.adult) return 'For safety, adults and under-18 accounts can\'t message each other.';
  if(!p.dmKey) return `${p.username} hasn't set up messages yet. They will once they open Messages.`;
  const setting = p.dmFrom || 'followers';
  const talked = S.dms.some(m=>m.c===convo(uid) && m.from===uid);
  if(setting==='off' && !talked) return `${p.username} has messages turned off.`;
  if(setting==='followers' && !talked && !(S.follows.some(f=>f.a===uid && f.b===S.uid))) return `${p.username} only accepts messages from people they follow.`;
  return '';
};
const BADWORDS = /\b(kys|kill yourself|send nudes|nudes?|snap me your|onlyfans|cashapp me|venmo me|paypal me)\b/i;

/* ---------- views on shorts (one doc per viewer listing what they watched) ---------- */
M.viewCount = vid => S.views.reduce((n,v)=>n+((v.ids||[]).includes(vid)?1:0),0);
M.viewsOf = uid => { const mine = new Set(S.data.videos.filter(x=>x.uid===uid).map(x=>x.id)); return S.views.reduce((n,v)=>n+(v.ids||[]).filter(id=>mine.has(id)).length,0); };
let vq = new Set(), vt = null;
M.addView = vid => {
  if(S.local || !vid) return;
  const v = S.data.videos.find(x=>x.id===vid); if(!v || v.uid===S.uid) return;
  M.addViewRaw(vid);
};
M.addViewRaw = vid => {
  if(S.local) return;
  const cur = S.views.find(x=>x.id===S.uid)?.ids || [];
  if(cur.includes(vid) || vq.has(vid)) return;
  vq.add(vid); clearTimeout(vt);
  vt = setTimeout(async()=>{ const ids=[...(S.views.find(x=>x.id===S.uid)?.ids||[]), ...vq].filter((x,i,a)=>a.indexOf(x)===i).slice(-800); vq=new Set(); try{ await M.doc('views/'+S.uid).set({ids, at:Date.now()}); }catch(e){} }, 1500);
};
M.fmtViews = n => n>=1e6? (n/1e6).toFixed(1)+'M' : n>=1e4? Math.round(n/1e3)+'K' : n>=1e3? (n/1e3).toFixed(1)+'K' : String(n);

/* ---------- unread ---------- */
const stateDoc = () => S.priv.find(x=>x.id==='dmstate') || {read:{}};
M.unreadDMs = () => { const r = stateDoc().read||{}; return S.dms.filter(m=>m.to===S.uid && m.at>(r[m.c]||0) && !M.blocked(m.from)).length; };
const markRead = async c => { const st = stateDoc(); const last = Math.max(0,...S.dms.filter(m=>m.c===c).map(m=>m.at)); if((st.read||{})[c]>=last) return; try{ await M.myCol().doc('dmstate').set({kind:'dmstate', read:{...(st.read||{}), [c]:last}}); }catch(e){} };

/* ---------- view ---------- */
const DM = {tab:'chats', with:null, busy:false};
M.views.messages = async (v, param) => {
  if(M.needCloud(v,'Inbox')) return;
  if(param==='alerts'){ DM.tab='alerts'; param=null; }
  S.live = ['dms','profiles'];
  if(param){ DM.with = param; S.param = null; }
  v.innerHTML = M.loading('Unlocking your messages…');
  try{ await M.dmReady(); }catch(e){ v.innerHTML = `<div class="empty"><b>Messages aren't available</b>${esc(e.message||'')}</div>`; return; }
  await decryptAll();
  if(S.route!=='messages') return;
  draw(v);
};
function draw(v){
  const r = stateDoc().read||{};
  const byC = {};
  for(const m of S.dms){ if(M.blocked(m.from===S.uid?m.to:m.from)) continue; (byC[m.c] = byC[m.c]||[]).push(m); }
  const convos = Object.entries(byC).map(([c,ms])=>{ ms.sort((a,b)=>a.at-b.at); const peer = ms[0].from===S.uid? ms[0].to : ms[0].from; const replied = ms.some(m=>m.from===S.uid); const last = ms.at(-1);
    return {c, peer, ms, last, unread: ms.filter(m=>m.to===S.uid && m.at>(r[c]||0)).length, request: !replied && !M.isFollowing(peer)}; }).sort((a,b)=>b.last.at-a.last.at);
  const chats = convos.filter(x=>!x.request), reqs = convos.filter(x=>x.request);
  const list = (DM.tab==='requests'? reqs : chats);
  const notes = (S.notes||[]).slice().sort((a,b)=>b.at-a.at).slice(0,50); const newNotes = notes.filter(n=>n.at>(S.me.readAt||0)).length;
  const mobile = innerWidth < 860;
  const listHTML = `<div class="row between" style="margin-bottom:12px"><h1 style="margin:0">Inbox</h1><button class="btn p sm" id="newm">${M.ic('plus')} New</button></div>
    <div class="tabs" style="margin-bottom:10px"><button class="chip ${DM.tab==='chats'?'on':''}" data-t="chats">Chats</button><button class="chip ${DM.tab==='requests'?'on':''}" data-t="requests">Requests ${reqs.length?`<span class="pill red">${reqs.length}</span>`:''}</button><button class="chip ${DM.tab==='alerts'?'on':''}" data-t="alerts">Alerts ${newNotes?`<span class="pill red">${newNotes}</span>`:''}</button></div>
    ${DM.tab==='alerts' ? (notes.length? `<div class="list">${notes.map(n=>`<a class="li" href="#${esc(n.link||'home')}">${M.av(n.from,36)}<div style="flex:1"><div>${esc(n.text)}</div><div class="small muted">${M.ago(n.at)} ago</div></div>${n.at>(S.me.readAt||0)?'<span class="pill red">New</span>':''}</a>`).join('')}</div>` : '<div class="empty"><b>All quiet</b>Battle results, follows, trades and replies show up here.</div>') :
    list.length? `<div class="list">${list.map(x=>`<button class="li" data-c="${esc(x.peer)}" style="cursor:pointer;text-align:left;${DM.with===x.peer?'border-color:#FF3030':''}">${M.av(x.peer,44)}<div style="flex:1;overflow:hidden"><div class="row between" style="flex-wrap:nowrap">${M.nm(x.peer)}<span class="small muted">${M.ago(x.last.at)}</span></div><div class="small ${x.unread?'':'muted'}" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${x.unread?'font-weight:700':''}">${x.last.from===S.uid?'You: ':''}${esc(plain[x.last.id]||'')}</div></div>${x.unread?`<span class="pill red">${x.unread}</span>`:''}</button>`).join('')}</div>`
      : `<div class="empty"><b>${DM.tab==='requests'?'No requests':'No chats yet'}</b>${DM.tab==='requests'?'Messages from people you don\'t follow land here first.':'Start a conversation from someone\'s profile or the New button.'}</div>`}
    <p class="small muted" style="margin-top:14px">${M.ic('lock')} Messages are end-to-end encrypted: only you and the person you're talking to can read them.</p>`;
  let thread = '';
  if(DM.with){
    const peer = DM.with, c = convo(peer); const ms = (byC[c]||[]); const why = M.canDM(peer); const req = reqs.some(x=>x.peer===peer);
    thread = `<div class="card" style="display:flex;flex-direction:column;height:${mobile?'calc(100dvh - 150px)':'calc(100vh - 120px)'};min-height:420px;padding:0;overflow:hidden">
      <div class="row between" style="padding:12px 14px;border-bottom:1px solid var(--line);flex-wrap:nowrap">${mobile?'<button class="btn sm ghost" id="back">←</button>':''}<div style="flex:1">${M.userLink(peer)}</div><button class="btn sm ghost" id="tm" aria-label="Options">⋯</button></div>
      ${req?`<div class="note" style="margin:10px">${esc(M.name(peer))} isn't someone you follow. Reply to accept, or block if you don't know them. Never share personal info, passwords or photos you wouldn't post publicly.</div>`:''}
      <div id="msgs" style="flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:6px">${ms.length? ms.map((m,i)=>{ const mine=m.from===S.uid; const showT = !i || m.at-ms[i-1].at>30*60e3;
        return `${showT?`<div class="small muted" style="text-align:center;margin:8px 0">${new Date(m.at).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</div>`:''}<div style="align-self:${mine?'flex-end':'flex-start'};max-width:78%;background:${mine?'var(--red)':'var(--s3)'};color:#fff;padding:9px 13px;border-radius:18px;${mine?'border-bottom-right-radius:6px':'border-bottom-left-radius:6px'};white-space:pre-wrap;overflow-wrap:anywhere" ${mine?'':`data-m="${esc(m.id)}"`}>${esc(plain[m.id]||'')}</div>`; }).join('') : `<div class="empty" style="margin:auto">Say hi to ${esc(M.name(peer))}.</div>`}</div>
      ${why? `<div class="note" style="margin:10px">${esc(why)}</div>` : `<div class="row" style="padding:10px;border-top:1px solid var(--line);flex-wrap:nowrap;gap:8px"><textarea id="mt" maxlength="1000" placeholder="Message" rows="1" style="flex:1;min-height:44px;max-height:120px;resize:none"></textarea><button class="btn p" id="ms" aria-label="Send">Send</button></div><p class="small red" id="me" style="margin:0 12px 8px"></p>`}
    </div>`;
  }
  v.innerHTML = mobile ? (DM.with? thread : listHTML) : `<div class="grid" style="grid-template-columns:minmax(260px,340px) minmax(0,1fr);gap:16px;align-items:start"><div>${listHTML}</div><div>${thread || '<div class="empty" style="margin-top:60px"><b>Pick a chat</b>Or start a new one.</div>'}</div></div>`;
  const msgs = v.querySelector('#msgs'); if(msgs) msgs.scrollTop = msgs.scrollHeight;
  v.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{DM.tab=b.dataset.t; draw(v);});
  if(DM.tab==='alerts' && newNotes) setTimeout(()=>M.saveMe({readAt:Date.now()}),1500);
  v.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{ DM.with=b.dataset.c; draw(v); });
  v.querySelector('#newm')&&(v.querySelector('#newm').onclick=pickUser);
  v.querySelector('#back')&&(v.querySelector('#back').onclick=()=>{ DM.with=null; draw(v); });
  if(DM.with){ markRead(convo(DM.with)); M.paintChrome(); }
  v.querySelector('#tm')&&(v.querySelector('#tm').onclick=()=>{ const peer=DM.with; const b=M.modal(`<div class="list"><a class="li" href="#user" data-user="${esc(peer)}" data-close>View profile</a><button class="li" id="rp" style="cursor:pointer">${M.ic('flag')} Report a message</button><button class="li" id="bl" style="cursor:pointer">${M.ic('x')} Block</button><button class="li" data-close style="cursor:pointer">Cancel</button></div>`);
    b.querySelector('#bl').onclick=()=>{ M.close(); M.block(peer); DM.with=null; };
    b.querySelector('#rp').onclick=()=>{ M.close(); M.toast('Tap the message you want to report.'); v.querySelectorAll('[data-m]').forEach(el=>{ el.style.outline='2px dashed #FF3030'; el.style.cursor='pointer'; el.onclick=()=>reportMsg(el.dataset.m, peer); }); }; });
  const ta = v.querySelector('#mt');
  if(ta){ ta.oninput=()=>{ ta.style.height='auto'; ta.style.height=Math.min(120,ta.scrollHeight)+'px'; }; ta.onkeydown=e=>{ if(e.key==='Enter' && !e.shiftKey && !mobile){ e.preventDefault(); send(v); } }; v.querySelector('#ms').onclick=()=>send(v); if(!mobile) ta.focus(); }
}
let sentTimes = [];
async function send(v){
  const ta = v.querySelector('#mt'), err = v.querySelector('#me'); const text = ta.value.trim(); if(!text) return;
  const peer = DM.with; const why = M.canDM(peer); if(why) return err.textContent = why;
  sentTimes = sentTimes.filter(t=>Date.now()-t<60000); if(sentTimes.length>=20) return err.textContent='You\'re sending messages too fast. Wait a moment.';
  if(BADWORDS.test(text)) return err.textContent='That message breaks the rules (harassment, sexual requests or money requests).';
  const btn = v.querySelector('#ms'); btn.disabled = true;
  try{
    const k = await shared(peer); const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, k, enc.encode(text.slice(0,1000)));
    const ref = await M.col('dms').add({c:convo(peer), from:S.uid, to:peer, iv:b64(iv), ct:b64(ct), at:Date.now()});
    plain[ref.id] = text.slice(0,1000); sentTimes.push(Date.now());
    if(!S.dms.some(m=>m.c===convo(peer))) M.notify(peer, `${S.me.username} sent you a message`, 'messages');
    ta.value = '';
  }catch(e){ err.textContent = 'Couldn\'t send. Try again.'; }
  btn.disabled = false;
}
M.sendDM = async (peer, text) => {
  const why = M.canDM(peer); if(why) throw new Error(why);
  if(BADWORDS.test(text)) throw new Error('That message breaks the rules.');
  await M.dmReady(); const k = await shared(peer); const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, k, enc.encode(text.slice(0,1000)));
  const first = !S.dms.some(m=>m.c===convo(peer));
  const ref = await M.col('dms').add({c:convo(peer), from:S.uid, to:peer, iv:b64(iv), ct:b64(ct), at:Date.now()});
  plain[ref.id] = text.slice(0,1000); if(first) M.notify(peer, `${S.me.username} sent you a message`, 'messages'); else M.pushFor && setTimeout(()=>M.pushFor(peer, 'dm'), 800);
};
function reportMsg(id, peer){
  const text = plain[id]||'';
  M.report('dm', id, peer);
  /* the reporter shares the reported message's text with moderators, since messages are encrypted */
  setTimeout(()=>{ const t = M.$('#rtxt'); if(t && !t.value) t.value = 'Reported message: "' + text.slice(0,400) + '"'; }, 50);
}
function pickUser(){
  const ps = Object.entries(S.profiles).filter(([id,p])=>id!==S.uid && p.username && !M.blocked(id) && !!p.adult===!!S.me.adult);
  const box = M.modal(`<div class="row between"><h2>New message</h2><button class="btn sm" data-close>Close</button></div><input type="search" id="q" placeholder="Search usernames" style="margin-bottom:10px">
    <div class="list">${ps.map(([id,p])=>{ const why=M.canDM(id); return `<button class="li" data-u="${esc(id)}" data-n="${esc(p.username.toLowerCase())}" style="cursor:pointer;text-align:left;${why?'opacity:.5':''}">${M.av(id,36)}<div style="flex:1">${M.nm(id)}${why?`<div class="small muted">${esc(why)}</div>`:''}</div></button>`; }).join('')||'<div class="empty">No one to message yet.</div>'}</div>`);
  box.querySelector('#q').oninput=e=>{const q=e.target.value.toLowerCase(); box.querySelectorAll('[data-n]').forEach(r=>r.hidden=!r.dataset.n.includes(q));};
  box.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{ M.close(); DM.with=b.dataset.u; M.go('messages'); });
}
M.message = uid => { DM.with = uid; M.go('messages', uid); };
/* live updates: decrypt new messages, then repaint the open view */
M.onDMs = async () => { const ch = await decryptAll().catch(()=>false); if(S.route==='messages' && ch){ const a=document.activeElement; const typing = a && a.id==='mt' ? a.value : null; draw(M.$('#view')); if(typing!==null){ const t=M.$('#mt'); if(t){ t.value=typing; t.focus(); } } } M.paintChrome(); };
}
