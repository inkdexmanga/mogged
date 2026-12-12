/* MOGGED: 24-hour stories (Instagram-style) */
{
const S = M.S, esc = M.esc;
S.stories = [];
const DAY = 864e5, DUR = 5500;
const live = () => S.stories.filter(s=>Date.now()-s.at < DAY && !M.hidden('st',s.id) && !M.blocked(s.uid) && (s.uid===S.uid || s.vis!=='followers' || M.isFollowing(s.uid)));
const seenDoc = () => S.priv.find(x=>x.id==='storyseen')?.ids || [];
const byUser = () => { const g = {}; for(const s of live().sort((a,b)=>a.at-b.at)) (g[s.uid] = g[s.uid]||[]).push(s); return g; };
const allSeen = list => { const seen = new Set(seenDoc()); return list.every(s=>seen.has(s.id)); };

/* who shows in my bar: me, people I follow, the developer */
M.storyBar = () => {
  if(S.local || !S.me?.username) return '';
  const g = byUser(); const mine = g[S.uid];
  const others = Object.keys(g).filter(u=>u!==S.uid && (M.isFollowing(u) || u===S.devUid)).sort((a,b)=>allSeen(g[a])-allSeen(g[b]) || g[b].at(-1).at-g[a].at(-1).at);
  return `<div class="stbar">
    <button class="stb" data-story="${mine?S.uid:'new'}"><span style="position:relative"><span class="ring ${mine&&allSeen(mine)?'seen':''}" style="${mine?'':'background:#222'}"><span>${M.av(S.uid,62)}</span></span>${mine?'':'<span class="addp">+</span>'}</span><b>${mine?'Your story':'Add story'}</b></button>
    ${others.map(u=>`<button class="stb" data-story="${esc(u)}"><span class="ring ${allSeen(g[u])?'seen':''}"><span>${M.av(u,62)}</span></span><b>${esc(M.name(u))}</b></button>`).join('')}
    ${!others.length?`<div class="small muted" style="align-self:center;max-width:220px">Follow people to see their stories here.</div>`:''}
  </div>`;
};
document.addEventListener('click', e => { const b = e.target.closest('[data-story]'); if(!b) return; e.preventDefault(); const u = b.dataset.story; if(u==='new') M.newStory(); else M.viewStories(u); });

/* create */
M.newStory = () => {
  if(S.local) return M.toast('Sign in to post stories.');
  let mode = 'photo', blob = null, bg = 'sg-red';
  const box = M.modal('', true);
  const draw = () => {
    box.innerHTML = `<div class="row between"><h2 style="margin:0">New story</h2><button class="btn sm" data-close>Close</button></div>
     <div class="row" style="margin:12px 0">${[['photo','Photo'],['text','Text']].map(([k,l])=>`<button class="chip ${mode===k?'on':''}" data-m="${k}">${l}</button>`).join('')}</div>
     <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:16px;align-items:start">
       <div id="pv" class="${mode==='text'?bg:''}" style="aspect-ratio:9/16;height:min(46vh,420px);margin:0 auto;border-radius:14px;overflow:hidden;background:#111;display:grid;place-items:center;cursor:${mode==='photo'?'pointer':'default'};border:1px solid #333">
         ${mode==='photo' ? (blob?`<img src="${URL.createObjectURL(blob)}" style="width:100%;height:100%;object-fit:cover" alt="">`:`<span class="muted small" style="text-align:center;padding:10px">${M.ic('upload')}<br>Tap to choose a photo</span>`) : `<div class="sttext" id="tp" style="font-size:24px;padding:14px">${esc(box._t||'Your text')}</div>`}
       </div>
       <div class="col">
         ${mode==='text'?`<label class="f">Text<textarea id="tt" maxlength="160" placeholder="What's on your mind?">${esc(box._t||'')}</textarea></label><div class="row">${['sg-red','sg-black','sg-silver','sg-fire','sg-night'].map(c=>`<button class="${c}" data-bg="${c}" aria-label="Background" style="width:36px;height:36px;border-radius:50%;border:2px solid ${bg===c?'#fff':'#333'};cursor:pointer"></button>`).join('')}</div>`
          : `<label class="f">Caption (optional)<input type="text" id="tc" maxlength="80" placeholder="Day 30 of the routine"></label>`}
         <label class="f">Who can see it<select id="tv"><option value="public">Everyone who follows me (and my profile visitors)</option><option value="followers">Followers only</option></select></label>
         <p class="small muted" style="margin:0">Stories disappear after 24 hours. No faces of other people without their consent, and nothing that rates or mocks anyone.</p>
         <p class="small red" id="tm"></p>
         <button class="btn p" id="ts">Share story</button>
       </div></div>`;
    box.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{ mode=b.dataset.m; draw(); });
    box.querySelectorAll('[data-bg]').forEach(b=>b.onclick=()=>{ bg=b.dataset.bg; box._t=box.querySelector('#tt').value; draw(); });
    const tt = box.querySelector('#tt'); if(tt) tt.oninput = () => { box._t = tt.value; box.querySelector('#tp').textContent = tt.value || 'Your text'; };
    if(mode==='photo') box.querySelector('#pv').onclick = async () => { const f = await M.pickFile('image/*', true, {title:'Story photo'}); if(!f) return; try{ blob = await M.downscale(f, 1280); draw(); }catch(e){ M.toast(esc(e.message)); } };
    box.querySelector('#ts').onclick = async () => {
      const m = box.querySelector('#tm'), btn = box.querySelector('#ts');
      const text = mode==='text' ? (box.querySelector('#tt').value||'').trim() : (box.querySelector('#tc').value||'').trim();
      if(mode==='photo' && !blob) return m.textContent='Choose a photo first.';
      if(mode==='text' && !text) return m.textContent='Write something first.';
      btn.disabled = true; m.textContent = '';
      if(text){ const mod = await M.moderate(text,'story'); if(!mod.ok){ m.textContent = mod.why||'That isn\'t allowed.'; btn.disabled=false; return; } }
      try{
        const img = blob ? await M.upload(blob) : '';
        await M.write(()=>M.col('stories').add({uid:S.uid, img, text:text.slice(0,160), bg: mode==='text'?bg:'', kind:mode, vis:box.querySelector('#tv').value, at:Date.now()}),'share the story');
        M.close(); if(M.capOk('story',2)) M.grant(15,8,'Story posted'); else M.toast('Story shared','ok');
      }catch(e){ m.textContent = e.message||'Couldn\'t share.'; btn.disabled=false; }
    };
  };
  draw();
};

/* viewer: tap right/left, hold to pause, swipe through people */
M.viewStories = (startUid, opts) => {
  const H = opts && opts.list;
  const g = H ? {[startUid]: opts.list} : byUser(); let users = H ? [startUid] : Object.keys(g).filter(u=>u===S.uid || M.isFollowing(u) || u===S.devUid || u===startUid);
  if(!g[startUid]) return M.toast('No story right now');
  let ui = users.indexOf(startUid), si = 0;
  if(!H){ const seen = new Set(seenDoc()); const first = g[startUid].findIndex(s=>!seen.has(s.id)); si = first>=0 ? first : 0; }
  let layer = M.$('#story'); if(!layer){ layer = document.createElement('div'); layer.id='story'; document.body.appendChild(layer); }
  layer.hidden = false; document.body.style.overflow='hidden';
  let start = 0, elapsed = 0, paused = false, raf = 0;
  const close = () => { opts?.onClose && opts.onClose(); cancelAnimationFrame(raf); layer.hidden = true; layer.innerHTML=''; document.body.style.overflow=''; document.removeEventListener('keydown', key); M.render(); };
  const markSeen = s => { if(H) return; const ids = seenDoc(); if(ids.includes(s.id)) return; M.myCol().doc('storyseen').set({kind:'storyseen', ids:[...ids, s.id].slice(-400)}).catch(()=>{}); if(s.uid!==S.uid) M.addViewRaw('st-'+s.id); };
  const next = () => { const list = g[users[ui]]; if(si < list.length-1){ si++; show(); } else if(ui < users.length-1){ ui++; si=0; show(); } else close(); };
  const prev = () => { if(si>0){ si--; show(); } else if(ui>0){ ui--; si=g[users[ui]].length-1; show(); } else { elapsed=0; start=performance.now(); } };
  const key = e => { if(e.key==='Escape') close(); if(e.key==='ArrowRight') next(); if(e.key==='ArrowLeft') prev(); };
  document.addEventListener('keydown', key);
  const tick = t => { if(!paused){ elapsed = t - start; const bar = layer.querySelector('.stbars i.cur b'); if(bar) bar.style.width = Math.min(100, elapsed/DUR*100)+'%'; if(elapsed >= DUR){ next(); return; } } else start = t - elapsed; raf = requestAnimationFrame(tick); };
  const show = () => {
    cancelAnimationFrame(raf);
    const uid = users[ui], list = g[uid], s = list[si]; const mine = uid===S.uid && !H;
    markSeen(s);
    const viewers = mine ? S.views.filter(v=>v.id!==S.uid && (v.ids||[]).includes('st-'+s.id)).map(v=>v.id) : [];
    const canReply = !mine && M.canDM && !M.canDM(uid);
    layer.innerHTML = `<div class="stframe">
      <div class="stbars">${list.map((x,i)=>`<i class="${i===si?'cur':''}"><b style="width:${i<si?100:0}%"></b></i>`).join('')}</div>
      <div class="sthead">${M.av(uid,34)}<div style="flex:1"><b>${esc(M.name(uid))}</b>${M.cmark?M.cmark(uid):''} <span class="small" style="color:#ddd">${H?esc(opts.title):M.ago(s.at)}</span></div><button class="shic" id="sx" aria-label="Close">${M.ic('x')}</button></div>
      <div class="stbody ${s.kind==='text'?esc(s.bg||'sg-red'):''}">${s.img?`<img src="${M.blob(s.img)}" alt="">`:`<div class="sttext">${esc(s.text)}</div>`}</div>
      ${s.img&&s.text?`<div class="stcap">${esc(s.text)}</div>`:''}
      <div class="stzone l"></div><div class="stzone r"></div>
      <div class="stfoot">${H ? (uid===S.uid?`<button class="btn sm" id="hle" style="margin-left:auto">Edit highlight</button>`:`<button class="btn sm ghost" id="rep" style="margin-left:auto">${M.ic('flag')}</button>`) : mine? `<button class="btn sm" id="hla">${M.ic('plus')} Highlight</button><button class="btn sm" id="vw">${M.ic('eye')} ${viewers.length} viewer${viewers.length===1?'':'s'}</button><button class="btn sm ghost" id="del" style="margin-left:auto">${M.ic('trash')} Delete</button>`
        : canReply? `<input type="text" id="rp" maxlength="300" placeholder="Reply to ${esc(M.name(uid))}…" style="flex:1;background:#0008;border-color:#fff5"><button class="btn sm" id="lk" aria-label="Like">${M.ic('heart', M.liked('st-'+s.id))}</button><button class="btn p sm" id="rs">Send</button>`
        : `<button class="btn sm" id="lk" aria-label="Like" style="margin-left:auto">${M.ic('heart', M.liked('st-'+s.id))}</button><button class="btn sm ghost" id="rep">${M.ic('flag')}</button>`}</div></div>`;
    const fr = layer.querySelector('.stframe');
    layer.querySelector('#sx').onclick = close;
    layer.querySelector('.stzone.l').onclick = prev; layer.querySelector('.stzone.r').onclick = next;
    fr.onpointerdown = e => { if(!e.target.closest('input,button')) paused = true; }; fr.onpointerup = fr.onpointerleave = () => { if(!layer.querySelector('#rp:focus')) paused = false; };
    const rp = layer.querySelector('#rp'); if(rp){ rp.onfocus = () => paused = true; rp.onblur = () => paused = false; }
    layer.querySelector('#lk')&&(layer.querySelector('#lk').onclick = async () => { await M.toggleLike('st-'+s.id, uid); layer.querySelector('#lk').innerHTML = M.ic('heart', !M.liked('st-'+s.id)); if(!M.liked('st-'+s.id)) M.notify(uid, `${S.me.username} liked your story`, 'home'); });
    layer.querySelector('#rep')&&(layer.querySelector('#rep').onclick = () => { paused = true; if(H) M.report('u', uid, uid); else M.report('st', s.id, uid); });
    layer.querySelector('#hle')&&(layer.querySelector('#hle').onclick = () => { close(); M.editHighlight(opts.hid); });
    layer.querySelector('#hla')&&(layer.querySelector('#hla').onclick = () => { paused = true; const hs = (S.me.hl||[]).filter(h=>h.items?.length); if(!hs.length){ close(); return M.editHighlight(null, s.id); }
      const b = M.modal(`<div class="row between"><h2 style="margin:0">Add to highlight</h2><button class="btn sm" data-close>Close</button></div><div class="list" style="margin-top:12px">${hs.map(h=>`<button class="li" data-ah="${esc(h.id)}" style="text-align:left;cursor:pointer"><b style="flex:1">${esc(h.name)}</b><span class="small muted">${h.items.length}</span></button>`).join('')}<button class="li" data-ah="" style="cursor:pointer"><b>+ New highlight</b></button></div>`);
      b.querySelectorAll('[data-ah]').forEach(x => x.onclick = async () => { const id = x.dataset.ah; if(!id){ close(); return M.editHighlight(null, s.id); }
        const next = (S.me.hl||[]).map(h => h.id!==id || h.items.some(i=>i.sid===s.id) ? h : {...h, items:[...h.items, {sid:s.id, img:s.img||'', text:s.text||'', bg:s.bg||'', kind:s.kind, at:s.at}].slice(0,30)});
        await M.saveMe({hl: next}); M.close(); M.toast('Added to highlight','ok'); paused = false; }); });
    layer.querySelector('#rs')&&(layer.querySelector('#rs').onclick = async () => { const t = rp.value.trim(); if(!t) return; paused = true; await M.sendDM(uid, `Replied to your story: ${t}`).then(()=>{ M.toast('Reply sent','ok'); rp.value=''; }).catch(e=>M.toast(esc(e.message||'Couldn\'t send'))); paused = false; });
    layer.querySelector('#vw')&&(layer.querySelector('#vw').onclick = () => { paused = true; const box = M.modal(`<div class="row between"><h2 style="margin:0">Viewers</h2><button class="btn sm" data-close>Close</button></div><div class="list" style="margin-top:12px">${viewers.length? viewers.map(id=>`<div class="li">${M.av(id,36)}<span style="flex:1">${M.nm(id)}</span>${S.likes.some(l=>l.t==='st-'+s.id&&l.u===id)?`<span class="red">${M.ic('heart',1)}</span>`:''}</div>`).join('') : '<div class="empty">No views yet</div>'}</div>`); box.addEventListener('click', e=>{ if(e.target.closest('[data-close]')) paused=false; }); });
    layer.querySelector('#del')&&(layer.querySelector('#del').onclick = async () => { paused = true; if(!await M.ask('Delete this story?','It\'s removed right away.','Delete')){ paused=false; return; } await M.doc('stories/'+s.id).delete().catch(()=>{}); if(!(M.hlProtects && M.hlProtects(s.img))) M.unupload(s.img); list.splice(si,1); if(!list.length) return close(); si = Math.min(si, list.length-1); show(); });
    elapsed = 0; start = performance.now(); paused = false; raf = requestAnimationFrame(tick);
  };
  show();
};

/* tidy up my own expired stories */
M.cleanStories = () => { for(const s of S.stories.filter(s=>s.uid===S.uid && Date.now()-s.at > DAY)){ M.doc('stories/'+s.id).delete().catch(()=>{}); if(!(M.hlProtects && M.hlProtects(s.img))) M.unupload(s.img); } };
}
