/* MOGGED views: Mog Shorts feed + upload */
{
const S = M.S, esc = M.esc;
M.VCATS = ['Glow-up journeys','Looksmaxxing tips','Hairstyles','Fitness','Fashion','Community'];
const catGoal = {'Glow-up journeys':['General glow-up','Confidence'],'Looksmaxxing tips':['Skincare','Grooming','Facial presentation'],'Hairstyles':['Hair improvement'],'Fitness':['Fitness'],'Fashion':['Fashion'],'Community':['Confidence']};
const SH = {cat:'For you', muted:true, tag:null};

function feed(){
  const goals = S.me.goals||[];
  const list = S.data.videos.filter(x=>!M.hidden('v',x.id) && !M.blocked(x.uid) && (x.uid===S.uid || (M.visible(x.uid,'videos') && (x.vis!=='followers' || M.isFollowing(x.uid)))));
  if(SH.cat==='Following') return list.filter(x=>M.isFollowing(x.uid));
  if(SH.cat==='Saved') return list.filter(x=>(S.me.saved?.videos||[]).includes(x.id));
  if(SH.cat!=='For you') return list.filter(x=>x.cat===SH.cat);
  /* For You: developer posts go to everyone first; everyone else earns reach (see M.reach) */
  const seen = new Set(S.me.seen||[]);
  const pool = list.filter(x=>x.uid===S.uid || M.isFollowing(x.uid) || M.inAudience(x));
  const score = x => { const r = M.reach(x), age=(Date.now()-x.at)/36e5, sn = seen.has(x.id);
    if(r.tier==='featured' && !sn && age<24*14) return 1000 - age;
    return r.eng*12 + (catGoal[x.cat]||[]).some(g=>goals.includes(g))*2.5 + (M.isFollowing(x.uid)?2.5:0) + 4/(1+age/24) + (r.tier==='viral'?2:r.tier==='testing'?1:0) - (sn?6:0); };
  return pool.map(x=>({x,s:score(x)})).sort((a,b)=>b.s-a.s).map(o=>o.x);
}

/* ---------- reach: quality decides how many people see a short ----------
   engagement = (likes + 3×comments + 4×saves + prior) / (unique views + prior), so a few early likes can't game it.
   New shorts get tested on ~35% of people; ones that beat most others grow to 70%, the best go to everyone,
   weak ones drop to 15%. Followers always see your shorts. The developer's shorts are featured for everyone. */
const hash01 = str => { let h=2166136261; for(let i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0)/4294967296; };
let rc = {at:0, map:{}};
M.reach = x => {
  if(Date.now()-rc.at > 3000 || rc.dev!==S.devUid){ rc = {at:Date.now(), map:{}, dev:S.devUid}; }
  if(rc.map[x.id]) return rc.map[x.id];
  const all = S.data.videos;
  const saves = id => Object.values(S.profiles).filter(p=>(p.saved?.videos||[]).includes(id)).length;
  const eng = v => { const views=M.viewCount(v.id); return (M.likeCount('v-'+v.id) + 3*S.data.comments.filter(c=>c.t==='v-'+v.id).length + 4*saves(v.id) + 2) / (views + 10); };
  const views = M.viewCount(x.id), e = eng(x), ageH = (Date.now()-x.at)/36e5;
  let tier;
  if(S.devUid && x.uid===S.devUid) tier = 'featured';
  else if(views < 15 && ageH < 72) tier = 'testing';
  else { const field = all.filter(v=>v.uid!==S.devUid && M.viewCount(v.id)>=15).map(eng).sort((a,b)=>a-b);
    const pct = field.length? field.filter(f=>f<=e).length/field.length : .5;
    tier = pct>=.8 ? 'viral' : pct>=.4 ? 'growing' : 'limited'; }
  const share = {featured:1, viral:1, growing:.7, testing:.35, limited:.15}[tier];
  return rc.map[x.id] = {tier, eng:e, share, views};
};
M.inAudience = x => hash01(S.uid + '|' + x.id) < M.reach(x).share;
M.REACH_INFO = {featured:['Featured','Developer post, shown to everyone'], viral:['Viral','Top performer, shown to everyone'], growing:['Growing','Strong engagement, shown to about 70% of people'], testing:['Testing','New, being shown to about 35% of people'], limited:['Limited','Low engagement, shown to followers and about 15% of others']};

M.views.shorts = (v, param) => {
  if(M.needCloud(v,'Mog Shorts')) return;
  S.live = ['videos'];
  let list = feed();
  if(SH.tag) list = S.data.videos.filter(x=>(x.tags||[]).includes(SH.tag) && !M.hidden('v',x.id) && !M.blocked(x.uid) && (x.vis!=='followers'||M.isFollowing(x.uid)||x.uid===S.uid));
  if(param){ const i=list.findIndex(x=>x.id===param); if(i>0) list.unshift(...list.splice(i,1)); else if(i<0){ const x=S.data.videos.find(y=>y.id===param); if(x) list.unshift(x); } }
  const top = ['Following','For you'];
  v.innerHTML = `<div class="shwrap">
    <div class="shtop">
      <button class="shic" id="cats" aria-label="Categories">${M.ic('leaderboards')}</button>
      <div class="shtabs">${SH.tag?`<button class="on" id="untag">#${esc(SH.tag)} ✕</button>`:top.map(c=>`<button class="${SH.cat===c?'on':''}" data-c="${esc(c)}">${c}</button>`).join('')}</div>
      <div class="row" style="gap:4px"><button class="shic" id="srch" aria-label="Search">${M.ic('search')}</button><button class="shic" id="up" aria-label="Upload">${M.ic('plus')}</button></div>
    </div>
    ${!top.includes(SH.cat)&&!SH.tag?`<div class="shcat"><span class="pill red">${esc(SH.cat)}</span><button class="btn ghost sm" data-c="For you">Clear</button></div>`:''}
    ${list.length? `<div id="feed">${list.map(x=>card(x)).join('')}</div>`
     : `<div class="shempty"><div class="empty" style="background:#000"><b>${SH.cat==='Following'?'Nothing from people you follow yet':SH.cat==='Saved'?'No saved shorts':'No shorts here yet'}</b>Upload a glow-up journey, tip, hairstyle or fit check.<div style="margin-top:12px"><button class="btn p" id="up2">Upload a short</button></div></div></div>`}
  </div>`;
  v.querySelector('#up').onclick = M.uploadShort; v.querySelector('#up2')&&(v.querySelector('#up2').onclick=M.uploadShort);
  v.querySelector('#srch').onclick = M.openSearch;
  v.querySelector('#untag')&&(v.querySelector('#untag').onclick=()=>{ SH.tag=null; M.render(); });
  v.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{ SH.cat=b.dataset.c; SH.tag=null; M.render(); });
  v.querySelector('#cats').onclick = () => { const box=M.modal(`<div class="row between"><h2 style="margin:0">Browse</h2><button class="btn sm" data-close>Close</button></div><div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:14px">${['For you','Following','Saved',...M.VCATS].map(c=>`<button class="li" data-k="${esc(c)}" style="cursor:pointer;${SH.cat===c?'border-color:#FF3030':''}"><b class="small">${esc(c)}</b></button>`).join('')}</div>`); box.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{ SH.cat=b.dataset.k; SH.tag=null; M.close(); M.render(); }); };
  const fd = v.querySelector('#feed'); if(!fd) return;
  const io = new IntersectionObserver(es => es.forEach(e => { const vid=e.target.querySelector('video'); if(e.isIntersecting && e.intersectionRatio>.6){ vid.muted=SH.muted; vid.play().catch(()=>{}); markSeen(e.target.dataset.id); const id=e.target.dataset.id; clearTimeout(e.target._vt); e.target._vt=setTimeout(()=>M.addView(id),2000); } else { clearTimeout(e.target._vt); vid.pause(); } }), {root:fd, threshold:[.6]});
  fd.querySelectorAll('.sh').forEach(el=>{ io.observe(el); const vd=el.querySelector('video'), bar=el.querySelector('.shprog i'); vd.addEventListener('timeupdate',()=>{ if(vd.duration) bar.style.width=(vd.currentTime/vd.duration*100)+'%'; }); });
  M.syncDuets && M.syncDuets(fd);
  S.cleanup = () => { io.disconnect(); fd.querySelectorAll('video').forEach(x=>x.pause()); };
  let tapT = null;
  fd.addEventListener('click', e => {
    const el = e.target.closest('.sh'); if(!el) return; const id = el.dataset.id; const x = S.data.videos.find(y=>y.id===id); const a = e.target.closest('[data-a]')?.dataset.a;
    if(!a){
      if(!e.target.closest('video, .shtap')) return;
      /* TikTok-style: single tap pauses, double tap likes */
      if(tapT){ clearTimeout(tapT); tapT=null; M.heartBurst(el, e); if(!M.liked('v-'+id)) M.toggleLike('v-'+id, x.uid).then(()=>refresh(el,x)); return; }
      tapT = setTimeout(()=>{ tapT=null; const vd=el.querySelector('video'); if(vd.paused){ vd.play().catch(()=>{}); el.classList.remove('paused'); } else { vd.pause(); el.classList.add('paused'); } }, 260);
      return; }
    if(a==='like'){ if(!M.liked('v-'+id)) M.heartBurst(el); M.toggleLike('v-'+id, x.uid).then(()=>refresh(el,x)); }
    if(a==='mute'){ SH.muted=!SH.muted; fd.querySelectorAll('video').forEach(vd=>vd.muted=SH.muted); fd.querySelectorAll('[data-a=mute]').forEach(b=>b.innerHTML=M.ic(SH.muted?'mute':'sound')); }
    if(a==='com') M.comments('v-'+id, x.uid, x.caption);
    if(a==='follow'){ M.toggleFollow(x.uid).then(()=>refresh(el,x)); }
    if(a==='cap'){ e.target.closest('[data-a=cap]').classList.toggle('open'); }
    if(a==='tag'){ SH.tag = e.target.closest('[data-tag]').dataset.tag; M.render(); }
    if(a==='more') more(x);
  });
};
M.heartBurst = (el, e) => { try{ navigator.vibrate?.(12); }catch(x){} const r = el.getBoundingClientRect(); const h = document.createElement('div'); h.className='burst'; h.innerHTML=M.ic('heart',true); h.style.left=((e?.clientX??r.left+r.width/2)-r.left)+'px'; h.style.top=((e?.clientY??r.top+r.height/2)-r.top)+'px'; el.appendChild(h); setTimeout(()=>h.remove(), 900); };
function markSeen(id){ const s=S.me.seen||[]; if(s.includes(id)) return; clearTimeout(markSeen.t); markSeen.q=[...(markSeen.q||[]),id]; markSeen.t=setTimeout(()=>{ M.saveMe({seen:[...(S.me.seen||[]),...markSeen.q].slice(-200)}); markSeen.q=[]; },3000); }
function refresh(el,x){ setTimeout(()=>{ const n=document.createElement('div'); n.innerHTML=card(x); const side=n.querySelector('.side'); el.querySelector('.side').replaceWith(side); },60); }
function card(x){
  const liked = M.liked('v-'+x.id), me=x.uid===S.uid, fol=M.isFollowing(x.uid);
  const nc = S.data.comments.filter(c=>c.t==='v-'+x.id && !M.hidden('c',c.id)).length;
  const btn = (a,icon,label,on) => `<button data-a="${a}" aria-label="${a}" class="shbtn" style="color:${on?'#FF3030':'#fff'}"><span>${M.ic(icon,on)}</span>${label}</button>`;
  const duet = M.duetMarkup ? M.duetMarkup(x) : '';
  return `<div class="sh ${duet?'duet':''}" data-id="${esc(x.id)}">${duet}
    <video src="${M.blob(x.asset)}" ${x.thumb?`poster="${M.blob(x.thumb)}"`:''} loop playsinline muted preload="metadata"></video>
    <div class="shtap"></div><div class="shplay">${M.ic('shorts')}</div>
    ${x.overlay?`<div class="shover">${esc(x.overlay)}</div>`:''}
    <div class="side">
      <div style="position:relative;margin-bottom:8px"><a href="#user" data-user="${esc(x.uid)}">${M.av(x.uid,46)}</a>${!me&&!fol?`<button data-a="follow" aria-label="Follow" class="shfol">+</button>`:''}</div>
      ${btn('like','heart',M.fmtViews(M.likeCount('v-'+x.id)),liked)}${btn('com','chat',M.fmtViews(nc))}
      <span class="shbtn" style="cursor:default"><span>${M.ic('eye')}</span>${M.fmtViews(M.viewCount(x.id))}</span>
      <button data-a="mute" aria-label="Sound" class="shbtn"><span>${M.ic(SH.muted?'mute':'sound')}</span></button>
      <button data-a="more" aria-label="More" class="shbtn"><span style="font-size:24px;line-height:1">⋯</span></button>
    </div>
    <div class="shinfo">
      <a href="#user" data-user="${esc(x.uid)}" style="font-weight:800;font-size:16px">@${esc(M.name(x.uid))}</a>${M.cmark?M.cmark(x.uid):''}${x.uid===S.devUid?' <span class="t-dev" style="font-size:9px;margin-left:4px">DEVELOPER</span>':''}
      ${x.caption?`<button data-a="cap" class="shcap">${esc(x.caption)}</button>`:''}
      <div class="row" style="gap:6px;margin-top:4px">${(x.tags||[]).map(t=>`<button data-a="tag" data-tag="${esc(t)}" class="shtag">#${esc(t)}</button>`).join('')}<span class="pill" style="background:#0008">${esc(x.cat)}</span></div>
    </div>
    <div class="shprog"><i></i></div></div>`;
}

/* search: people, hashtags, shorts */
M.openSearch = () => {
  const box = M.modal(`<div class="row" style="flex-wrap:nowrap"><input type="search" id="sq" placeholder="Search people, #tags, shorts" style="flex:1"><button class="btn sm" data-close>Close</button></div><div id="sr" style="margin-top:12px"></div>`, true);
  const q = box.querySelector('#sq'), out = box.querySelector('#sr');
  const tagCounts = {}; S.data.videos.forEach(v=>(v.tags||[]).forEach(t=>tagCounts[t]=(tagCounts[t]||0)+1));
  const draw = () => { const s = q.value.trim().toLowerCase().replace(/^[@#]/,'');
    const users = Object.entries(S.profiles).filter(([id,p])=>p.username && !M.blocked(id) && (!s || p.username.toLowerCase().includes(s))).sort((a,b)=>M.followers(b[0])-M.followers(a[0])).slice(0,8);
    const tags = Object.entries(tagCounts).filter(([t])=>!s||t.includes(s)).sort((a,b)=>b[1]-a[1]).slice(0,12);
    const vids = s? S.data.videos.filter(v=>!M.hidden('v',v.id) && !M.blocked(v.uid) && v.vis!=='followers' && ((v.caption||'').toLowerCase().includes(s) || (v.tags||[]).some(t=>t.includes(s)))).slice(0,9) : [];
    out.innerHTML = `${users.length?`<div class="small muted" style="margin-bottom:6px">People</div><div class="list" style="margin-bottom:14px">${users.map(([id,p])=>`<a class="li" href="#user" data-user="${esc(id)}" data-close>${M.av(id,40)}<div style="flex:1">${M.nm(id)}<div class="small muted">${M.followers(id)} followers</div></div></a>`).join('')}</div>`:''}
      ${tags.length?`<div class="small muted" style="margin-bottom:6px">${s?'Hashtags':'Trending hashtags'}</div><div class="row" style="margin-bottom:14px">${tags.map(([t,n])=>`<button class="chip" data-t="${esc(t)}">#${esc(t)} <span class="muted">${n}</span></button>`).join('')}</div>`:''}
      ${vids.length?`<div class="small muted" style="margin-bottom:6px">Shorts</div><div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:4px">${vids.map(v=>`<button data-v="${esc(v.id)}" style="padding:0;border:0;aspect-ratio:9/16;background:#111;border-radius:8px;overflow:hidden;cursor:pointer">${v.thumb?`<img src="${M.blob(v.thumb)}" alt="" style="width:100%;height:100%;object-fit:cover">`:''}</button>`).join('')}</div>`:''}
      ${!users.length&&!tags.length&&!vids.length?'<div class="empty">No results</div>':''}`;
    out.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{ SH.tag=b.dataset.t; M.close(); M.go('shorts'); });
    out.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{ M.close(); M.go('shorts', b.dataset.v); });
  };
  q.oninput = draw; draw();
};

function more(x){
  const me = x.uid===S.uid || S.owner;
  const box = M.modal(`<h2>Options</h2><div class="list">
    <button class="li" data-o="save" style="cursor:pointer">${M.ic('bookmark',(S.me.saved?.videos||[]).includes(x.id))} ${(S.me.saved?.videos||[]).includes(x.id)?'Unsave':'Save'}</button><button class="li" data-o="share" style="cursor:pointer">${M.ic('share')} Copy to share</button>
    ${!S.local&&!x.duetOf?`<button class="li" data-o="duet" style="cursor:pointer">${M.ic('shorts')} Duet this short</button>`:''}
    ${me?`<button class="li" data-o="del" style="cursor:pointer">${M.ic('trash')} Delete this short</button>`:''}
    ${x.uid!==S.uid?`<button class="li" data-o="rep" style="cursor:pointer">${M.ic('flag')} Report</button><button class="li" data-o="block" style="cursor:pointer">${M.ic('x')} Block @${esc(M.name(x.uid))}</button>`:''}
    <button class="li" data-close style="cursor:pointer">Cancel</button></div>`);
  box.querySelectorAll('[data-o]').forEach(b=>b.onclick=async()=>{ const o=b.dataset.o; M.close();
    if(o==='save'){ const s=S.me.saved?.videos||[]; M.saveMe({saved:{...(S.me.saved||{}), videos: s.includes(x.id)?s.filter(i=>i!==x.id):[...s,x.id]}}); M.toast(s.includes(x.id)?'Removed from saved':'Saved','ok'); }
    if(o==='share'){ navigator.clipboard?.writeText(`${x.caption||'Check this out'} · on MOGGED by @${M.name(x.uid)}`).then(()=>M.toast('Copied to share','ok'),()=>M.toast('Copy failed')); }
    if(o==='del' && await M.ask('Delete this short?','It\'s removed from MOGGED for good.','Delete')){ await M.write(()=>M.doc('videos/'+x.id).delete(),'delete'); M.unupload(x.asset); M.unupload(x.thumb); if(x.uid===S.uid) M.saveMe({counts:{...(S.me.counts||{}), videos:Math.max(0,(S.me.counts?.videos||1)-1)}}); M.toast('Deleted','ok'); M.render(); }
    if(o==='duet') M.startDuet(x);
    if(o==='rep') M.report('v', x.id, x.uid);
    if(o==='block') M.block(x.uid);
  });
}
M.block = async uid => { if(!await M.ask('Block '+M.name(uid)+'?','You won\'t see their content, and they can\'t battle or challenge you.','Block')) return; M.saveMe({blocked:[...new Set([...(S.me.blocked||[]),uid])]}); if(M.isFollowing(uid)) M.toggleFollow(uid); M.toast('Blocked','ok'); M.render(); };

/* ---------- upload ---------- */
const frameAt = (url, t) => new Promise((res,rej)=>{ const vd=document.createElement('video'); vd.muted=true; vd.playsInline=true; vd.preload='auto'; vd.src=url;
  vd.onloadeddata=()=>{ vd.currentTime=Math.min(t*vd.duration, Math.max(0,vd.duration-.1)); };
  vd.onseeked=()=>{ const s=Math.min(1,720/Math.max(vd.videoWidth,vd.videoHeight)); const c=document.createElement('canvas'); c.width=vd.videoWidth*s|0; c.height=vd.videoHeight*s|0; c.getContext('2d').drawImage(vd,0,0,c.width,c.height); c.toBlob(b=>b?res({blob:b,dur:vd.duration,w:vd.videoWidth,h:vd.videoHeight}):rej(new Error('thumb')),'image/jpeg',.8); };
  vd.onerror=()=>rej(new Error('This video format can\'t be read here. Try MP4 (H.264) or WebM.')); });

M.uploadShort = (opts={}) => {
  if(S.local) return M.toast('Sign in to post shorts. Others can\'t see device-only posts.');
  if(!S.assets){ M.toast('Uploading isn\'t available for your account here. Ask the owner to make you a Contributor.'); return; }
  const box = M.modal(`<div class="row between"><h2>${opts.duetOf?'Post your duet':'Upload a short'}</h2><button class="btn sm" data-close>Close</button></div>
   <div class="grid g2"><div>
     <div id="vp" style="aspect-ratio:9/16;max-height:420px;background:#050505;border:2px dashed #333;border-radius:14px;display:grid;place-items:center;overflow:hidden;cursor:pointer;margin:0 auto"><div style="text-align:center;padding:16px"><span class="red" style="display:block;width:40px;margin:auto">${M.ic('upload')}</span><b>Choose a video</b><div class="small muted">MP4 or WebM, up to 32 MB. Vertical looks best.</div></div></div>
     <button class="btn sm" id="rec" style="margin-top:8px;width:100%">Record with camera (phones)</button>
     <div id="thumbs" class="row" style="margin-top:10px"></div></div>
   <div class="col">
     <label class="f">Caption on video (optional)<input type="text" id="ov" maxlength="60" placeholder="Day 1 vs Day 90"></label>
     <label class="f">Description<textarea id="cap" maxlength="300" placeholder="What's this about?"></textarea></label>
     <label class="f">Hashtags<input type="text" id="tg" placeholder="skincare glowup haircut"></label>
     <label class="f">Category<select id="ct">${M.VCATS.map(c=>`<option>${esc(c)}</option>`).join('')}</select></label>
     <label class="f">Who can see it<select id="vs"><option value="public">Everyone</option><option value="followers">Followers only</option></select></label>
     <p class="small muted" style="margin:0">Don't post anyone else without their consent, and nothing showing under-18s' faces for rating. Music only if you have the rights.</p>
     <p class="small" id="um"></p>
     <button class="btn p" id="post" disabled>Post</button></div></div>`, true);
  let file=null, thumbs=[], pick=0, meta={};
  const take = async f => {
    if(!f) return; const um=box.querySelector('#um');
    if(!/^video\//.test(f.type)){ um.textContent='That isn\'t a video file.'; return; }
    if(f.size>150*1024*1024){ um.textContent='That video is too big. Trim it first.'; return; }
    file=f; const url=URL.createObjectURL(f);
    box.querySelector('#vp').innerHTML=`<video src="${url}" controls playsinline muted style="width:100%;height:100%;object-fit:contain"></video>`;
    um.textContent='Making thumbnails…';
    try{ thumbs=[]; for(const t of [.1,.4,.7]) thumbs.push(await frameAt(url,t)); meta={dur:thumbs[0].dur,w:thumbs[0].w,h:thumbs[0].h};
      if(meta.dur>61){ um.textContent='Keep shorts to 60 seconds or less. Trim it and try again.'; file=null; return; }
      paintThumbs(); um.textContent=''; box.querySelector('#post').disabled=false;
    }catch(e){ um.textContent=e.message; file=null; }
  };
  const paintThumbs = () => { box.querySelector('#thumbs').innerHTML = `<span class="small muted" style="width:100%">Thumbnail</span>`+thumbs.map((t,i)=>`<button data-t="${i}" style="border:2px solid ${i===pick?'#FF3030':'#333'};border-radius:8px;padding:0;width:64px;aspect-ratio:9/16;overflow:hidden;background:#000;cursor:pointer"><img src="${URL.createObjectURL(t.blob)}" style="width:100%;height:100%;object-fit:cover"></button>`).join(''); box.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{pick=+b.dataset.t;paintThumbs();}); };
  if(opts.file) setTimeout(()=>take(opts.file), 50);
  if(opts.duetOf){ const src=(S.data.videos||[]).find(v=>v.id===opts.duetOf); box.querySelector('#cap').value = src?`Duet with @${M.name(src.uid)}`:''; }
  box.querySelector('#vp').onclick = async () => { if(!file) take(await M.pickFile('video/mp4,video/webm,video/quicktime,video/*')); };
  box.querySelector('#rec').onclick = async () => take(await M.pickFile('video/*', true));
  box.querySelector('#post').onclick = async () => {
    const btn = box.querySelector('#post'), um=box.querySelector('#um');
    const caption = box.querySelector('#cap').value.trim(), overlay=box.querySelector('#ov').value.trim();
    const tags = box.querySelector('#tg').value.split(/[\s,#]+/).map(t=>t.trim().toLowerCase()).filter(Boolean).slice(0,8);
    btn.disabled=true; um.textContent='Checking…';
    const mod = await M.moderate(`${overlay}\n${caption}\n${tags.join(' ')}`, 'video description');
    if(!mod.ok){ um.className='small red'; um.textContent=mod.why||'This description isn\'t allowed.'; btn.disabled=false; return; }
    try{
      um.textContent='Checking video…';
      for(const t of thumbs){ const r = await M.nsfwCheck(t.blob); if(!r.ok){ um.className='small red'; um.textContent=r.why; btn.disabled=false; return; } }
      let up = file;
      if(file.size > 8*1024*1024 || Math.max(meta.w||0, meta.h||0) > 1280){
        const small = await M.compressVideo(file, {onProgress:p=>{ um.textContent=`Making it smaller… ${Math.round(p*100)}%`; }}).catch(()=>null);
        if(small && small.size < file.size) up = small;
      }
      if(up.size > 30*1024*1024){ um.className='small red'; um.textContent='That video is still over 30 MB. Trim it or record at a lower quality.'; btn.disabled=false; return; }
      um.textContent='Uploading video…';
      const asset = await M.upload(up); um.textContent='Uploading thumbnail…';
      const thumb = await M.upload(thumbs[pick].blob, {private:true});
      await M.write(()=>M.col('videos').add({uid:S.uid, asset, thumb, caption:caption.slice(0,300), overlay:overlay.slice(0,60), tags, cat:box.querySelector('#ct').value, vis:box.querySelector('#vs').value, dur:meta.dur, duetOf:opts.duetOf||null, at:Date.now()}),'post');
      M.saveMe({counts:{...(S.me.counts||{}), videos:(S.me.counts?.videos||0)+1}});
      if(opts.duetOf){ const src=(S.data.videos||[]).find(v=>v.id===opts.duetOf); if(src) M.notify(src.uid, `${S.me.username} made a duet with your short`, 'shorts'); }
      M.close();
      if(M.capOk('video',3)) M.grant(40,25,'Short posted'); else M.grant(5,0,'Short posted');
      SH.cat='For you'; M.go('shorts');
    }catch(e){ um.className='small red'; um.textContent=e.message||'Upload failed'; btn.disabled=false; }
  };
};

/* ---------- comments (shared by shorts, posts, products) ---------- */
M.comments = (t, owner, title) => {
  if(S.local) return M.toast('Sign in to read and write comments.');
  const draw = () => {
    const list = S.data.comments.filter(c=>c.t===t && !M.hidden('c',c.id) && !M.blocked(c.uid)).sort((a,b)=>a.at-b.at);
    return `<div class="row between"><h2 style="margin:0">Comments</h2><button class="btn sm" data-close>Close</button></div>${title?`<p class="small muted">${esc(title.slice(0,100))}</p>`:''}
    <div class="list" style="margin:12px 0;max-height:50vh;overflow:auto">${list.length?list.map(c=>`<div class="li" style="align-items:flex-start">${M.av(c.uid,32)}<div style="flex:1"><div class="small"><a href="#user" data-user="${esc(c.uid)}" data-close><b>${esc(M.name(c.uid))}</b></a> <span class="muted">${M.ago(c.at)}</span></div><div>${esc(c.text)}</div>
      <div class="row small" style="margin-top:4px"><button class="btn ghost sm" data-like="${esc(c.id)}" style="min-height:30px;color:${M.liked('c-'+c.id)?'#FF3030':''}">${M.ic('heart',M.liked('c-'+c.id))} ${M.likeCount('c-'+c.id)}</button>${c.uid===S.uid||S.owner?`<button class="btn ghost sm" data-del="${esc(c.id)}" style="min-height:30px">Delete</button>`:`<button class="btn ghost sm" data-rep="${esc(c.id)}" style="min-height:30px">Report</button>`}</div></div></div>`).join(''):'<div class="empty">No comments yet. Say something helpful.</div>'}</div>
    <div class="row" style="flex-wrap:nowrap"><input type="text" id="ct" maxlength="300" placeholder="Add a comment" style="flex:1"><button class="btn p" id="cs">Post</button></div><p class="small red" id="cm"></p>`;
  };
  const box = M.modal(draw());
  const bind = () => {
    box.querySelector('#cs').onclick = async () => { const inp=box.querySelector('#ct'); const text=inp.value.trim(); if(!text) return; const m=box.querySelector('#cm'); box.querySelector('#cs').disabled=true; m.textContent='';
      const mod = await M.moderate(text,'comment'); if(!mod.ok){ m.textContent=mod.why||'That comment isn\'t allowed.'; box.querySelector('#cs').disabled=false; return; }
      await M.write(()=>M.col('comments').add({t, uid:S.uid, owner:owner||null, text:text.slice(0,300), at:Date.now()}),'comment').catch(()=>{});
      M.notify(owner, `${S.me.username} commented: ${text.slice(0,60)}`, t[0]==='v'?'shorts':t[0]==='p'?'community':'shop');
      if(M.capOk('comment',10)) M.grant(5,2,'Comment posted');
      setTimeout(()=>{ box.innerHTML=draw(); bind(); }, 300); };
    box.querySelectorAll('[data-like]').forEach(b=>b.onclick=async()=>{ const c=S.data.comments.find(x=>x.id===b.dataset.like); await M.toggleLike('c-'+c.id, c.uid); setTimeout(()=>{ box.innerHTML=draw(); bind(); },200); });
    box.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{ await M.write(()=>M.doc('comments/'+b.dataset.del).delete(),'delete'); setTimeout(()=>{ box.innerHTML=draw(); bind(); },200); });
    box.querySelectorAll('[data-rep]').forEach(b=>b.onclick=()=>{ const c=S.data.comments.find(x=>x.id===b.dataset.rep); M.report('c', c.id, c.uid); });
    box.querySelector('#ct').onkeydown = e => { if(e.key==='Enter') box.querySelector('#cs').click(); };
  };
  bind();
};
}
