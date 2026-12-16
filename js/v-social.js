/* MOGGED views: profiles, customization shop, settings + moderation */
{
const S = M.S, esc = M.esc;
const PR = {tab:'grid'};

M.helpfulOf = uid => S.likes.filter(l=>l.o===uid && /^[pcr]-/.test(l.t) && l.u!==uid).length;

function profileView(v, uid){
  S.live = ['profiles','follows','videos','battles','likes','wall','views','stories'];
  const me = uid===S.uid; const p = me? S.me : M.P(uid);
  if(!p?.username){ v.innerHTML = `<div class="empty"><b>Profile not found</b></div>`; return; }
  const priv = !me && p.privacy?.profile==='private' && !M.isFollowing(uid);
  S.profUid = uid; S.profPriv = priv;
  const lv = M.levelOf(p.xp||0), rk = M.rankOf(p.mmr||1000);
  const vids = S.data.videos.filter(x=>x.uid===uid && (me || x.vis!=='followers' || M.isFollowing(uid)));
  const battles = S.data.battles.filter(b=>b.status==='done' && (b.p1===uid||b.p2===uid));
  const showBattles = me || p.privacy?.battles!=='private';
  const showVids = me || p.privacy?.videos!=='private';
  const ach = M.ACH.filter(a=>(p.achievements||[]).includes(a.id));
  const favs = (p.saved?.products||[]).map(id=>S.data.products.find(x=>x.id===id)).filter(Boolean);
  const wall = M.wallFor(uid);
  const likesRecv = S.likes.filter(l=>l.o===uid && l.u!==uid).length;
  const tabs = [['grid','Posts'],['shorts','Shorts'],['battles','Battles'],['achievements','Badges'],['favorites','Saved'],...(me?[['progress','Progress']]:[])];
  if(PR.tab==='posts') PR.tab='grid';
  let tab = '';
  if(PR.tab==='grid'){
    const items = [...wall.map(w=>({k:'w',at:w.at,w})), ...(showVids?vids.map(x=>({k:'v',at:x.at,x})):[])].sort((a,b)=>b.at-a.at);
    tab = (me&&!S.local?`<div style="margin-bottom:12px"><button class="btn p sm" id="np">${M.ic('plus')} New post</button><div id="npbox" hidden style="margin-top:12px">${M.wallComposer()}</div></div>`:'')
      + (items.length? `<div class="pgrid">${items.map(it=>it.k==='v'
          ? `<a href="#shorts" data-vid="${esc(it.x.id)}">${it.x.thumb?`<img src="${M.blob(it.x.thumb)}" alt="">`:''}<span class="pbadge">${M.ic('shorts')}</span><span class="pviews">${M.ic('eye')}${M.fmtViews(M.viewCount(it.x.id))}</span></a>`
          : `<button data-wp="${esc(it.w.id)}">${it.w.img?`<img src="${M.blob(it.w.img)}" alt="">`:`<span class="ptxt">${esc(it.w.text.slice(0,90))}</span>`}<span class="pviews">${M.ic('heart',1)}${M.likeCount('w-'+it.w.id)}</span></button>`).join('')}</div>`
        : `<div class="empty"><b>No posts yet</b>${me?'Share an update, a fit check or a progress win.':''}</div>`);
  }
  if(PR.tab==='shorts') tab = !showVids? '<div class="empty"><b>Videos are private</b></div>' : vids.length? `<div class="pgrid" style="grid-template-columns:repeat(3,minmax(0,1fr))">${vids.map(x=>`<a href="#shorts" data-vid="${esc(x.id)}" style="aspect-ratio:9/16">${x.thumb?`<img src="${M.blob(x.thumb)}" alt="">`:''}<span class="pviews">${M.ic('eye')}${M.fmtViews(M.viewCount(x.id))}</span></a>`).join('')}</div>` : '<div class="empty"><b>No shorts yet</b></div>';
  if(PR.tab==='battles') tab = !showBattles? '<div class="empty"><b>Battle history is private</b></div>' : battles.length? `<div class="list">${battles.slice(0,30).map(b=>{ const k=b.p1===uid?'p1':'p2'; const opp=k==='p1'?b.p2:b.p1; const w=b.result?.winner; return `<a class="li" href="#battles" data-b="${esc(b.id)}">${M.av(opp,32)}<span style="flex:1">vs <b>${esc(M.name(opp))}</b> <span class="small muted">${b.mode} · ${M.ago(b.at)} ago</span></span>${w==='draw'?'<span class="pill">Draw</span>':w===k?'<span class="pill ok">Won</span>':'<span class="pill red">Lost</span>'}</a>`; }).join('')}</div>` : '<div class="empty"><b>No battles yet</b></div>';
  if(PR.tab==='achievements') tab = `<div class="grid g3">${M.ACH.map(a=>{ const has=(p.achievements||[]).includes(a.id); return `<div class="card" style="${has?'border-color:#FF303088':'opacity:.45'}"><div class="row between"><b>${esc(a.n)}</b>${has?`<span class="red">${M.ic('trophy')}</span>`:M.ic('lock')}</div><div class="small muted">${esc(a.d)}</div></div>`; }).join('')}</div>`;
  if(PR.tab==='favorites') tab = favs.length? `<div class="list">${favs.map(f=>`<button class="li" data-pp="${esc(f.id)}" style="cursor:pointer;text-align:left">${f.img?`<img src="${M.blob(f.img)}" style="width:48px;height:48px;object-fit:cover;border-radius:8px" alt="">`:''}<span style="flex:1"><b>${esc(f.name)}</b><br><span class="small muted">${esc(f.brand)}</span></span></button>`).join('')}</div>` : '<div class="empty"><b>No saved products yet</b></div>';
  if(PR.tab==='progress' && me){ const ps=S.priv.filter(x=>x.kind==='progress').sort((a,b)=>b.at-a.at); tab = `<p class="small muted">Only you can see this.</p>`+(ps.length?`<div class="pgrid">${ps.map(x=>`<span><img src="${M.blob(x.photo)}" alt=""></span>`).join('')}</div>`:'<div class="empty"><b>No progress photos</b></div>'); }
  const bgx = M.bgOf(p);
  const hasStory = (S.stories||[]).some(s=>s.uid===uid && Date.now()-s.at<864e5 && (s.vis!=='followers'||me||M.isFollowing(uid)));
  const stat = (n,l,k) => `<button class="pstat" ${k?`data-fl="${k}"`:''}><b>${n}</b><span>${l}</span></button>`;
  v.innerHTML = `
  <section class="card ${bgx.cls}" style="padding:clamp(16px,3vw,28px);${bgx.style}">
    <div class="phead">
      ${hasStory?`<button class="stb" data-story="${esc(uid)}" style="width:auto"><span class="ring"><span>${M.av(uid,96)}</span></span></button>`:`<span>${M.av(uid,96)}</span>`}
      <div class="pstats">${stat(M.int(wall.length+vids.length),'posts')}${stat(M.int(M.followers(uid)),'followers','followers')}${stat(M.int(M.followingCount(uid)),'following','following')}</div>
    </div>
    <div style="margin-top:12px"><div style="font-size:20px">${M.nm(uid)} ${M.crewTag?M.crewTag(uid):''}</div>${M.title(uid)}<div class="row" style="margin-top:6px">${M.badges(uid)}</div>
      ${p.bio&&!priv?`<p style="margin:8px 0 0;max-width:640px;white-space:pre-wrap">${esc(p.bio)}</p>`:''}
      ${!priv&&M.songChip?(M.songChip(uid,p)||(me&&!S.local?'<button class="songchip add" id="addsong"><span class="sgi">♪</span><span class="sgt">Add a profile song</span></button>':'')):''}</div>
    <div class="pbtns">${me? `<button class="btn" id="edit">Edit profile</button><button class="btn" id="shp">Share profile</button>${!S.local?`<button class="btn" id="ast" aria-label="Add story" style="flex:0 0 44px;padding:0">${M.ic('plus')}</button>`:''}`
       : `<button class="btn ${M.isFollowing(uid)?'':'p'}" id="fol">${M.isFollowing(uid)?'Following':'Follow'}</button>${!S.local?'<button class="btn" id="dmb">Message</button>':''}<button class="btn" id="more" aria-label="More" style="flex:0 0 44px;padding:0">⋯</button>`}</div>
    ${priv?'':`<div class="row" style="margin-top:14px;gap:6px">${[['Lv '+lv.level],[rk.n],...((p.wins||p.losses)?[[(p.wins||0)+'W '+(p.losses||0)+'L']]:[]),...(M.viewsOf(uid)?[[M.fmtViews(M.viewsOf(uid))+' views']]:[]),...(likesRecv?[[M.int(likesRecv)+' likes']]:[])].map(([t])=>`<span class="pill">${esc(t)}</span>`).join('')}</div>
      <div style="margin-top:10px;max-width:420px"><div class="bar"><i style="width:${lv.pct}%"></i></div><div class="small muted" style="margin-top:4px">${lv.into}/${lv.need} XP to level ${lv.level+1}</div></div>`}
  </section>
  ${!priv&&M.highlightsRow?M.highlightsRow(uid,p,me):''}
  ${priv? `<div class="empty" style="margin-top:16px"><b>This account is private</b>Follow to see their posts, shorts and battles.</div>` : `
  <div class="ptabs">${tabs.map(([k,l])=>`<button class="${PR.tab===k?'on':''}" data-t="${k}">${esc(l)}</button>`).join('')}</div>${tab}`}`;
  v.querySelector('#np')&&(v.querySelector('#np').onclick=()=>{ const b=v.querySelector('#npbox'); b.hidden=!b.hidden; if(!b.hidden) b.querySelector('textarea').focus(); });
  v.querySelector('#ast')&&(v.querySelector('#ast').onclick=M.newStory);
  v.querySelectorAll('[data-wp]').forEach(b=>b.onclick=()=>{ const w=(S.data.wall||[]).find(x=>x.id===b.dataset.wp); const box=M.modal(`<div class="row between" style="margin-bottom:10px"><span></span><button class="btn sm" data-close>Close</button></div>${M.wallCard(w)}`); M.bindWall(box); });
  v.querySelectorAll('[data-fl]').forEach(b=>b.onclick=()=>{ const k=b.dataset.fl; const ids = k==='followers'? S.follows.filter(f=>f.b===uid).map(f=>f.a) : S.follows.filter(f=>f.a===uid).map(f=>f.b);
    const box=M.modal(`<div class="row between"><h2 style="margin:0">${k==='followers'?'Followers':'Following'}</h2><button class="btn sm" data-close>Close</button></div><div class="list" style="margin-top:12px">${ids.filter(id=>M.P(id).username||id===S.uid).map(id=>`<div class="li"><a href="#user" data-user="${esc(id)}" data-close style="flex:1">${M.userLink(id)}</a>${id!==S.uid&&!S.local?`<button class="btn sm ${M.isFollowing(id)?'':'p'}" data-f="${esc(id)}">${M.isFollowing(id)?'Following':'Follow'}</button>`:''}</div>`).join('')||'<div class="empty">Nobody yet</div>'}</div>`);
    box.querySelectorAll('[data-f]').forEach(x=>x.onclick=async()=>{ await M.toggleFollow(x.dataset.f); x.textContent = M.isFollowing(x.dataset.f)?'Follow':'Following'; x.classList.toggle('p'); }); });
  v.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{PR.tab=b.dataset.t;M.render();});
  M.bindProfileExtras && M.bindProfileExtras(v, uid, me);
  v.querySelectorAll('[data-vid]').forEach(a=>a.onclick=e=>{ e.preventDefault(); M.go('shorts', a.dataset.vid); });
  v.querySelectorAll('[data-pp]').forEach(b=>b.onclick=()=>M.productModal(b.dataset.pp));
  v.querySelector('#edit')&&(v.querySelector('#edit').onclick=()=>editProfile());
  v.querySelector('#dmb')&&(v.querySelector('#dmb').onclick=()=>M.message(uid));
  v.querySelector('#trd')&&(v.querySelector('#trd').onclick=()=>M.newTrade(uid));
  function shareP(){ navigator.clipboard?.writeText(`Follow @${p.username} on MOGGED${p.bio?' — '+p.bio:''}`).then(()=>M.toast('Profile copied. Paste it anywhere to share.','ok'),()=>M.toast('Copy failed')); }
  v.querySelector('#shp')&&(v.querySelector('#shp').onclick=()=>navigator.clipboard?.writeText(`Follow @${p.username} on MOGGED${p.bio?' — '+p.bio:''}`).then(()=>M.toast('Profile copied. Paste it anywhere to share.','ok'),()=>M.toast('Copy failed')));
  M.bindWall(v); M.bindComposer(v);
  v.querySelector('#fol')&&(v.querySelector('#fol').onclick=()=>M.toggleFollow(uid));
  v.querySelector('#cha')&&(v.querySelector('#cha').onclick=()=>M.challenge(uid));
  v.querySelector('#more')&&(v.querySelector('#more').onclick=()=>{ const canBattle=S.me.adult&&S.me.battleOptIn&&p.adult&&p.battleOptIn, canTrade=p.tradeOpen!==false&&!S.local; const box=M.modal(`<div class="list">${canBattle?`<button class="li" data-o="cha" style="cursor:pointer">${M.ic('battles')} Challenge to a battle</button>`:''}${canTrade?`<button class="li" data-o="trd" style="cursor:pointer">${M.ic('trading')} Offer a trade</button>`:''}<button class="li" data-o="shp" style="cursor:pointer">${M.ic('share')} Copy profile to share</button><button class="li" data-o="rep" style="cursor:pointer">${M.ic('flag')} Report profile</button>${M.isOwner&&M.isOwner()&&uid!==S.uid?`<button class="li" data-o="first" style="cursor:pointer">♛ ${(S.firstUids||[]).includes(uid)?'Take back':'Give'} FIRST PLAYER title</button>`:''}${M.isOwner&&M.isOwner()&&uid!==S.uid?`<button class="li" data-o="ban" style="cursor:pointer;color:#FF3030">${M.ic('lock')} ${M.banned(uid)?'Unban':'Ban'} this user</button>`:''}<button class="li" data-o="blk" style="cursor:pointer">${M.ic('x')} Block</button><button class="li" data-close style="cursor:pointer">Cancel</button></div>`); box.querySelector('[data-o=rep]').onclick=()=>{M.close();M.report('u',uid,uid);}; box.querySelector('[data-o=cha]')&&(box.querySelector('[data-o=cha]').onclick=()=>{M.close();M.challenge(uid);}); box.querySelector('[data-o=trd]')&&(box.querySelector('[data-o=trd]').onclick=()=>{M.close();M.newTrade(uid);}); box.querySelector('[data-o=shp]').onclick=()=>{M.close();shareP();}; box.querySelector('[data-o=blk]').onclick=()=>{M.close();M.block(uid);}; box.querySelector('[data-o=ban]')&&(box.querySelector('[data-o=ban]').onclick=()=>{M.close();M.banPrompt(uid);}); box.querySelector('[data-o=first]')&&(box.querySelector('[data-o=first]').onclick=()=>{M.close();M.giveFirst(uid);}); });
}
M.views.profile = v => profileView(v, S.uid);
M.views.user = (v, uid) => profileView(v, uid || S.uid);

function editProfile(keep){
  const box = M.modal(`<div class="row between"><h2>Edit profile</h2><button class="btn sm" data-close>Close</button></div>
   <div class="row" style="gap:16px;margin-bottom:12px">${M.av(S.uid,80)}<button class="btn" id="av">${M.ic('upload')} New picture</button>${S.me.avatar?'<button class="btn ghost" id="avx">Remove</button>':''}</div>
   <div class="li" style="margin-bottom:12px"><span style="font-size:20px">♪</span><span style="flex:1;min-width:0"><b>Profile song</b><br><span class="small muted ell">${S.me.song?esc(S.me.song.t+' · '+S.me.song.a):'Plays when people open your profile'}</span></span><button class="btn sm" id="sgset">${S.me.song?'Change':'Add song'}</button>${S.me.song?'<button class="btn sm ghost" id="sgrm">Remove</button>':''}</div>
   <label class="f">Username<input type="text" id="un" maxlength="18" value="${esc(S.me.username)}"></label>
   <label class="f" style="margin-top:10px">Bio<textarea id="bio" maxlength="160">${esc(S.me.bio||'')}</textarea></label>
   <p class="small red" id="em"></p><div class="row" style="justify-content:flex-end"><button class="btn p" id="sv">Save</button></div>`);
  let blob=null;
  if(keep){ box.querySelector('#un').value = keep.un; box.querySelector('#bio').value = keep.bio; }
  const kv = () => ({un: box.querySelector('#un').value, bio: box.querySelector('#bio').value});
  box.querySelector('#sgset').onclick = async () => { const k = kv(); await M.setProfileSong(); M.render(); editProfile(k); };
  box.querySelector('#sgrm') && (box.querySelector('#sgrm').onclick = async () => { const k = kv(); M.stopProfileSong && M.stopProfileSong(); await M.saveMe({song:null}); M.toast('Profile song removed'); M.render(); editProfile(k); });
  box.querySelector('#av').onclick = async () => {
    const k = {un: box.querySelector('#un').value, bio: box.querySelector('#bio').value};
    const b = await M.pickAvatar(); if(!b) return editProfile(k);
    M.modal(`<div style="text-align:center;padding:30px"><div class="spin"></div><p class="muted">Saving your new picture…</p></div>`);
    try{ const id = await M.upload(b); const old = S.me.avatar; await M.saveMe({avatar:id}); if(old) M.unupload(old); M.toast('Profile picture updated','ok'); M.render(); }
    catch(e){ M.toast(esc(e.message||'Couldn\'t save that picture')); }
    editProfile(k);
  };
  box.querySelector('#avx')&&(box.querySelector('#avx').onclick=()=>{ M.unupload(S.me.avatar); M.saveMe({avatar:''}); M.close(); M.render(); });
  box.querySelector('#sv').onclick = async () => {
    const n = box.querySelector('#un').value.trim(), bio = box.querySelector('#bio').value.trim(), m=box.querySelector('#em');
    const patch = {};
    if(n!==S.me.username){ if(!/^[A-Za-z0-9_]{3,18}$/.test(n)) return m.textContent='Use 3–18 letters, numbers or underscores.'; if(!await M.claimName(n)) return m.textContent='That username is taken.'; M.doc('usernames/'+S.me.username.toLowerCase()).delete().catch(()=>{}); patch.username=n; }
    if(bio!==(S.me.bio||'')){ const mod=await M.moderate(bio,'profile bio'); if(!mod.ok) return m.textContent=mod.why||'That bio isn\'t allowed.'; patch.bio=bio; }
    if(blob){ try{ const id=await M.upload(blob); M.unupload(S.me.avatar); patch.avatar=id; }catch(e){ return m.textContent=e.message; } }
    if(Object.keys(patch).length) await M.saveMe(patch);
    M.close(); M.toast('Profile saved','ok'); M.render();
  };
}

/* ================= CUSTOMIZATION ================= */
const CU = {tab:'frame'};
M.views.customize = v => {
  S.live = ['profiles'];
  const inv = new Set(S.me.inventory||[]); const eq = S.me.equip||{}; const lvl = M.levelOf(S.me.xp||0).level; const ach = new Set(S.me.achievements||[]);
  /* achievement badges unlock for free */
  const achItems = M.ITEMS.filter(i=>i.ach && ach.has(i.ach) && !inv.has(i.id));
  if(achItems.length){ M.saveMe({inventory:[...inv, ...achItems.map(i=>i.id)]}); achItems.forEach(i=>inv.add(i.id)); }
  /* the developer owns every cosmetic */
  if(M.isOwner && M.isOwner() && !S.local){ const miss = M.ITEMS.filter(i=>!inv.has(i.id)); if(miss.length){ miss.forEach(i=>inv.add(i.id)); M.saveMe({inventory:[...inv]}); setTimeout(()=>M.toast(`Developer unlock: all ${M.ITEMS.length} cosmetics are yours`,'ok'),300); } }
  const types = [['frame','Frames'],['bg','Backgrounds'],['name','Name effects'],['badge','Badges'],['title','Titles']];
  const items = M.ITEMS.filter(i=>i.type===CU.tab);
  const preview = i => i.type==='frame' ? `<span class="av ${i.id}" style="--sz:76px">${S.me.avatar?`<img src="${M.blob(S.me.avatar)}" alt="">`:esc(S.me.username[0].toUpperCase())}</span>`
    : i.custom ? (S.me.bgImg?.img ? `<div class="bg-custom" style="width:100%;height:76px;border-radius:12px;${M.bgOf({equip:{bg:'bg-custom'},bgImg:S.me.bgImg}).style}"></div>` : `<div class="bgc-empty">🖼️<span>Your photo here</span></div>`)
    : i.type==='bg' ? `<div class="${i.id}" style="width:100%;height:76px;border-radius:12px"></div>`
    : i.type==='name' ? `<span class="${i.id}" style="font-weight:800;font-size:22px">${esc(S.me.username)}</span>`
    : i.type==='badge' ? `<span class="pill" style="font-size:14px;color:${M.RARITY[i.rarity]};border:1px solid ${M.RARITY[i.rarity]}">${esc(i.glyph)} ${esc(i.name)}</span>`
    : i.dev ? '<span class="t-dev big">DEVELOPER</span>' : i.granted ? '<span class="t-first big"><b>♛</b>FIRST PLAYER</span>' : `<span style="color:${M.RARITY[i.rarity]};font-weight:800;font-size:18px">${esc(i.name)}</span>`;
  const isEq = i => i.type==='badge' ? (eq.badges||[]).includes(i.id) : eq[i.type]===i.id;
  v.innerHTML = M.head('Customization', 'Spend Mog coins on cosmetics. Everything you buy stays unlocked for good.', `<span class="coin" style="font-size:22px">${M.int(S.me.coins)}</span>`) + `
  <div class="card" style="margin-bottom:16px;padding:0;overflow:hidden"><div class="${M.bgOf(S.me).cls}" style="padding:20px;display:flex;gap:16px;align-items:center;${M.bgOf(S.me).style}">${M.av(S.uid,72)}<div><div style="font-size:24px">${M.nm(S.uid)}</div>${M.title(S.uid)}<div class="row" style="margin-top:6px">${M.badges(S.uid)}</div></div></div></div>
  <div class="tabs" style="margin-bottom:14px">${types.map(([k,l])=>`<button class="chip ${CU.tab===k?'on':''}" data-t="${k}">${l}</button>`).join('')}</div>
  <div class="row small muted" style="margin-bottom:12px">${Object.entries(M.RARITY).map(([r,c])=>`<span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${c}"></span> ${r[0].toUpperCase()+r.slice(1)}</span>`).join('')}</div>
  <div class="grid g4">${items.map(i=>{ const own=inv.has(i.id); const lock = !own && (i.dev || i.granted || (i.lvl && lvl<i.lvl) || i.season || i.ach || i.invite || i.streak || i.tourney || (i.limited && (S.limited[i.id]?.sold||0)>=i.limited));
    const how = i.dev? 'Developer only' : i.granted? 'Given by the developer' : i.invite? `Invite ${i.invite} friends` : i.streak? `${i.streak}-day streak` : i.tourney? 'Win a weekly tournament' : i.limited? 'Sold out. Trade for it' : i.season? 'Ranked season reward' : i.ach? 'Unlocked by an achievement' : i.lvl&&lvl<i.lvl? `Unlocks at level ${i.lvl}` : '';
    return `<div class="card" style="border-color:${M.RARITY[i.rarity]}66;display:flex;flex-direction:column;gap:10px;${lock?'opacity:.6':''}">
      <div class="row between"><span class="small" style="color:${M.RARITY[i.rarity]};font-weight:800">${i.limited?'Limited · ':''}${i.rarity[0].toUpperCase()+i.rarity.slice(1)}</span>${own?`<span class="pill ok">Owned${M.serial(S.uid,i.id)?' #'+M.serial(S.uid,i.id):''}</span>`:i.limited?`<span class="pill">${i.limited-(S.limited[i.id]?.sold||0)} left</span>`:''}</div>
      <div style="min-height:80px;display:grid;place-items:center">${preview(i)}</div><b>${esc(i.name)}</b>
      ${own && i.custom ? `<div class="row" style="gap:6px"><button class="btn sm p" data-bgset style="flex:1">${S.me.bgImg?.img?'Change photo':'Choose photo'}</button>${S.me.bgImg?.img?`<button class="btn sm" data-eq="${i.id}" style="flex:1">${isEq(i)?'Unequip':'Equip'}</button>`:''}</div>`
      : own? `<button class="btn sm ${isEq(i)?'':'p'}" data-eq="${i.id}">${isEq(i)?'Unequip':'Equip'}</button>` : lock? `<span class="small muted">${M.ic('lock')} ${esc(how)}</span>` : `<button class="btn sm" data-buy="${i.id}" ${(S.me.coins||0)<i.price?'disabled':''}><span class="coin">${M.int(i.price)}</span></button>`}</div>`; }).join('')}</div>
  <p class="small muted" style="margin-top:16px">Want something someone else has? <a href="#trading" class="red">Trade for it</a>. Coins come from battles, daily challenges, achievements, level-ups, seasons and helpful posts. They can't be bought or cashed out.</p>`;
  v.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{CU.tab=b.dataset.t;M.render();});
  v.querySelector('[data-bgset]') && (v.querySelector('[data-bgset]').onclick = () => M.setCustomBg());
  v.querySelectorAll('[data-buy]').forEach(b=>b.onclick=async()=>{ const i=M.item(b.dataset.buy); if(!await M.ask(`Buy ${i.name}?`,`${M.int(i.price)} coins. It stays unlocked forever${i.limited?' and gets a serial number':''}.`,'Buy')) return; M.buyItem(i); });
  v.querySelectorAll('[data-eq]').forEach(b=>b.onclick=()=>{ const i=M.item(b.dataset.eq); const e={...(S.me.equip||{})};
    if(i.type==='badge'){ const bs=e.badges||[]; if(bs.includes(i.id)) e.badges=bs.filter(x=>x!==i.id); else { if(bs.length>=3) return M.toast('You can show up to 3 badges'); e.badges=[...bs,i.id]; } }
    else e[i.type] = e[i.type]===i.id ? '' : i.id;
    M.saveMe({equip:e}); M.render(); });
};

/* ================= SETTINGS ================= */
M.views.settings = v => {
  S.live = S.owner? ['profiles'] : [];
  const pv = S.me.privacy||{};
  const sel = (k, opts) => `<select data-pv="${k}" style="width:auto">${opts.map(([val,l])=>`<option value="${val}" ${(pv[k]||opts[0][0])===val?'selected':''}>${l}</option>`).join('')}</select>`;
  const blocked = S.me.blocked||[];
  v.innerHTML = M.head('Settings','') + `<div class="grid g2">
   <section class="card"><h3>Privacy</h3><div class="list">
     <div class="row between"><span>Profile</span>${sel('profile',[['public','Public'],['private','Private (followers only)']])}</div>
     <div class="row between"><span>Progress score on Most improved</span>${sel('progress',[['private','Private'],['public','Public']])}</div>
     <div class="row between"><span>Battle history</span>${sel('battles',[['public','Visible'],['private','Hidden']])}</div>
     <div class="row between"><span>My shorts</span>${sel('videos',[['public','Public'],['private','Hidden from profile']])}</div></div>
     <p class="small muted" style="margin:10px 0 0">Progress photos and analyses are always private. Only the score change is shared if you make progress public.</p></section>
   <section class="card" style="grid-column:1/-1"><h3>Account and saving</h3>
     ${S.local? `<p><b>Saving on this device only.</b> Your progress lives in this browser. Clearing your browser data or switching devices loses it.</p>
       <p class="small muted">${M.SA?'Create a free account (email and password) and use <b>Move my device save into my account</b>. After that, log in on any device and everything is there.':'Your MOGGED account is your claude.ai sign-in. Sign in on claude.ai, open MOGGED, and use <b>Move my device save into my account</b>. After that, log in on any device and everything is there.'}</p>${M.SA?'<button class="btn p" id="salogin" style="margin-bottom:10px">Create account or log in</button>':''}
       <div class="row"><button class="btn" id="cpy">Copy save code</button><button class="btn" id="ld">Load a save code</button><button class="btn ghost" id="wipe">${M.ic('trash')} Delete device save</button></div>
       <p class="small muted" style="margin:8px 0 0">A save code moves your stats, habits, plans and workouts to another browser. Photos stay on this device.</p>`
     : `${M.SA?`<p><b>Logged in${M.SA_email?' as '+esc(M.SA_email):''}.</b> Your data syncs on every device where you log in.</p><div class="row" style="margin-bottom:10px"><button class="btn" id="sapw">Change password</button><button class="btn ghost" id="saout">Log out</button></div>`:'<p><b>Signed in.</b> Your MOGGED account is your claude.ai login, so your data syncs on every device where you sign in. No separate password to remember or leak.</p>'}
       ${M.deviceSave()&&!M.deviceSave().migrated?'<div class="row"><button class="btn p" id="mig">Move my device save into my account</button></div><p class="small muted">Found progress saved in this browser from before you signed in.</p>':''}`}
     <div class="row" style="margin-top:10px"><button class="btn ghost sm" id="rules">Read the rules and agreements</button></div></section>
   <section class="card"><div class="row between"><div><b>Profile songs</b><div class="small muted">Play people's profile songs automatically when you open their profile.</div></div><button class="btn sm" id="sgauto">${(()=>{try{return localStorage.getItem('mogged.songAuto')!=='off'}catch(e){return true}})()?'On':'Off'}</button></div></section>
   <section class="card"><div class="row between"><div><b>Feedback</b><div class="small muted">Report a bug or suggest an idea. It goes straight to the developer.</div></div><button class="btn p sm" data-feedback>Send feedback</button></div></section>
   ${M.isOwner&&M.isOwner()?'<section class="card"><div class="row between"><div><b>Owner stats</b><div class="small muted">Players, activity, feedback and storage.</div></div><a class="btn sm" href="#stats">Open</a></div></section>':''}
   <section class="card" id="pushset">${M.pushSettings?M.pushSettings():''}</section>
   <section class="card"><h3>Messages</h3><div class="row between"><span>Who can message me</span><select id="dmf" style="width:auto">${[['followers','People I follow'],['everyone','Everyone (my age group)'],['off','Nobody']].map(([k,l])=>`<option value="${k}" ${(S.me.dmFrom||'followers')===k?'selected':''}>${l}</option>`).join('')}</select></div><p class="small muted" style="margin:8px 0 0">Messages are end-to-end encrypted. Adults and under-18 accounts can never message each other.</p></section>
   <section class="card"><h3>Trading</h3><div class="row between"><span>Accept trade offers</span><button class="btn sm ${S.me.tradeOpen!==false?'p':''}" id="tro">${S.me.tradeOpen!==false?'On':'Off'}</button></div></section>
   <section class="card"><h3>Battles and age</h3>
     ${S.me.adult? `<div class="row between"><span>Take part in Mog Battles</span><button class="btn sm ${S.me.battleOptIn?'p':''}" id="opt">${S.me.battleOptIn?'Opted in':'Opted out'}</button></div><p class="small muted">Opting out takes you out of matchmaking and challenges.</p><button class="btn sm ghost" id="minor">I'm actually under 18</button>`
       : `<p class="small muted">Face scoring and battles are off because you said you're under 18.</p><button class="btn sm" id="adult">I'm 18 now</button>`}</section>
   <section class="card"><h3>Your data</h3><div class="col">
     <button class="btn" id="delA">${M.ic('trash')} Delete all photos and analyses</button>
     <button class="btn" id="delV">${M.ic('trash')} Delete all my shorts</button>
     <button class="btn" id="ledger">Coin history</button></div>
     <p class="small muted" style="margin:10px 0 0">Deleting removes the files and the data for good.</p></section>
   <section class="card"><h3>Blocked accounts</h3>${blocked.length?`<div class="list">${blocked.map(u=>`<div class="row between"><span>${esc(M.name(u))}</span><button class="btn sm" data-ub="${esc(u)}">Unblock</button></div>`).join('')}</div>`:'<p class="muted small">Nobody blocked.</p>'}</section>
   ${S.owner?`<section class="card" style="grid-column:1/-1"><div class="row between"><h3 style="margin:0">Moderation queue</h3><button class="btn sm" id="loadR">Load reports</button></div><div id="reps" style="margin-top:12px"><p class="small muted">As the owner you can see reports, remove content and mark products verified. Content with 3+ reports is hidden automatically.</p></div></section>`:''}
  </div>`;
  v.querySelectorAll('[data-pv]').forEach(s=>s.onchange=()=>{ M.saveMe({privacy:{...(S.me.privacy||{}),[s.dataset.pv]:s.value}}); if(s.dataset.pv==='progress'&&s.value==='public') M.updateImprovement(); M.toast('Saved','ok'); });
  v.querySelector('#opt')&&(v.querySelector('#opt').onclick=()=>{ M.saveMe({battleOptIn:!S.me.battleOptIn}); M.render(); });
  v.querySelector('#dmf')&&(v.querySelector('#dmf').onchange=e=>{ M.saveMe({dmFrom:e.target.value}); M.toast('Saved','ok'); });
  v.querySelector('#tro').onclick=()=>{ M.saveMe({tradeOpen:S.me.tradeOpen===false}); M.render(); };
  v.querySelector('#rules').onclick=()=>M.showRules(false);
  v.querySelector('#salogin')&&(v.querySelector('#salogin').onclick=()=>M.SA_logout(true));
  v.querySelector('#saout')&&(v.querySelector('#saout').onclick=()=>M.SA_logout());
  v.querySelector('#sapw')&&(v.querySelector('#sapw').onclick=()=>M.SA_changePw());
  v.querySelector('#mig')&&(v.querySelector('#mig').onclick=async()=>{ if(!await M.ask('Move your device save?','Your device progress, photos, habits and plans are copied into this account. XP and some coins carry over.','Move it')) return; const b=v.querySelector('#mig'); b.disabled=true; b.textContent='Moving…'; try{ await M.migrateDevice(); }catch(e){ M.toast('Couldn\'t move everything: '+esc(e.message||'')); } M.render(); });
  v.querySelector('#cpy')&&(v.querySelector('#cpy').onclick=()=>{ const code=M.saveCode(S.localDB.dump()); navigator.clipboard?.writeText(code).then(()=>M.toast('Save code copied. Keep it private.','ok'),()=>M.modal(`<h2>Your save code</h2><textarea readonly style="min-height:160px">${esc(code)}</textarea><button class="btn" data-close>Close</button>`)); });
  v.querySelector('#ld')&&(v.querySelector('#ld').onclick=()=>{ const box=M.modal(`<h2>Load a save code</h2><p class="small muted">This replaces the progress on this device.</p><textarea id="sc" style="min-height:140px" placeholder="Paste your code"></textarea><p class="small red" id="sm"></p><div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancel</button><button class="btn p" id="sl">Load</button></div>`); box.querySelector('#sl').onclick=()=>{ try{ const d=M.readCode(box.querySelector('#sc').value); S.localDB.load(d); M.toast('Save loaded. Reloading…','ok'); setTimeout(()=>{ try{ localStorage.setItem('mogged.device.v1', JSON.stringify({uid:d.uid, docs:d.docs, at:Date.now()})); }catch(e){} location.reload(); },500); }catch(e){ box.querySelector('#sm').textContent=e.message||'Invalid code'; } }; });
  v.querySelector('#wipe')&&(v.querySelector('#wipe').onclick=async()=>{ if(!await M.ask('Delete everything on this device?','Your device progress and photos are erased. This can\'t be undone.','Delete')) return; await M.wipeDevice(); location.reload(); });
  v.querySelector('#minor')&&(v.querySelector('#minor').onclick=async()=>{ if(!await M.ask('Switch to an under-18 account?','Face scoring and battles turn off. Your analyses stay private until you delete them.','Switch')) return; M.saveMe({adult:false, battleOptIn:false}); M.render(); });
  v.querySelector('#adult')&&(v.querySelector('#adult').onclick=async()=>{ if(!await M.ask('Confirm you are 18 or older','Face scoring and opt-in battles are for adults only.','I\'m 18 or older')) return; M.saveMe({adult:true}); M.render(); });
  v.querySelector('#delA').onclick = async () => { if(!await M.ask('Delete all photos and analyses?','Every progress photo, analysis and comparison is removed for good.','Delete everything')) return;
    const docs = S.priv.filter(x=>x.kind==='analysis'||x.kind==='progress'||x.kind==='checkin'); const ids = new Set([...docs.map(d=>d.photo).filter(Boolean), ...docs.flatMap(d=>Object.values(d.angles||{}))]);
    for(const d of docs) await M.myCol().doc(d.id).delete().catch(()=>{}); ids.forEach(M.unupload); M.saveMe({improved:0}); M.toast(`Deleted ${docs.length} items`,'ok'); };
  v.querySelector('#delV').onclick = async () => { if(S.local) return M.toast('No shorts on this device.'); }; if(!S.local) v.querySelector('#delV').onclick = async () => { const mine=S.data.videos.filter(x=>x.uid===S.uid); if(!mine.length) return M.toast('You have no shorts'); if(!await M.ask(`Delete ${mine.length} shorts?`,'They\'re removed for good.','Delete')) return; for(const x of mine){ await M.doc('videos/'+x.id).delete().catch(()=>{}); M.unupload(x.asset); M.unupload(x.thumb); } M.saveMe({counts:{...(S.me.counts||{}),videos:0}}); M.toast('Deleted','ok'); };
  v.querySelector('#ledger').onclick = async () => { const s = await M.doc('data/users/'+S.uid+'/ledger').get().catch(()=>null); const items=(s?.exists?s.data().items:[]).slice().reverse(); M.modal(`<div class="row between"><h2>Coin history</h2><button class="btn sm" data-close>Close</button></div><div class="list">${items.length?items.map(i=>`<div class="row between"><span>${esc(i.r)}<br><span class="small muted">${new Date(i.at).toLocaleString()}</span></span><b class="${i.c>0?'red':''}">${i.c>0?'+':''}${i.c}</b></div>`).join(''):'<p class="muted">No coin activity yet.</p>'}</div>`); };
  v.querySelectorAll('[data-ub]').forEach(b=>b.onclick=()=>{ M.saveMe({blocked:(S.me.blocked||[]).filter(x=>x!==b.dataset.ub)}); M.render(); });
  v.querySelector('#loadR')&&(v.querySelector('#loadR').onclick=async()=>{
    const el = v.querySelector('#reps'); el.innerHTML = M.loading();
    try{ const snap = await M.col('reports').limit(500).get(); const rs = snap.docs.flatMap(d=>(d.data().items||[]).map(it=>({...it, doc:d.id}))).sort((a,b)=>b.at-a.at);
      el.innerHTML = rs.length? `<div class="list">${rs.map(r=>`<div class="li"><div style="flex:1"><b>${esc(r.reason)}</b> <span class="pill">${esc({v:'Short',c:'Comment',p:'Post',pr:'Product',r:'Review',u:'Profile',b:'Battle'}[r.kind]||r.kind)}</span><div class="small muted">Against ${esc(M.name(r.owner))} · by ${esc(M.name(r.by))} · ${M.ago(r.at)} ago</div>${r.details?`<div class="small">${esc(r.details)}</div>`:''}</div>
        ${['v','c','p','pr'].includes(r.kind)?`<button class="btn sm" data-rm="${esc(r.kind)}|${esc(r.id)}" data-rid="${esc(r.rid)}">Remove content</button>`:''}${r.owner&&r.owner!==S.uid?`<button class="btn sm" data-ban="${esc(r.owner)}">${M.banned(r.owner)?'Unban':'Ban'} user</button>`:''}<button class="btn sm ghost" data-done="${esc(r.rid)}">Dismiss</button></div>`).join('')}</div>` : '<p class="muted">No reports.</p>';
      el.querySelectorAll('[data-rm]').forEach(b=>b.onclick=async()=>{ const [k,rid]=b.dataset.rm.split('|'); const r=rs.find(x=>x.rid===b.dataset.rid); const col={v:'videos',c:'comments',p:'posts',pr:'products'}[r.kind]; await M.write(()=>M.doc(col+'/'+r.id).delete(),'remove'); M.toast('Removed','ok'); b.closest('.li').remove(); });
      el.querySelectorAll('[data-ban]').forEach(b=>b.onclick=()=>M.banPrompt(b.dataset.ban));
      el.querySelectorAll('[data-done]').forEach(b=>b.onclick=async()=>{ const r=rs.find(x=>x.rid===b.dataset.done); const ref=M.doc('reports/'+r.doc); const cur=await ref.get(); const items=(cur.exists?cur.data().items||[]:[]).filter(x=>x.rid!==r.rid); await (items.length?ref.set({items}):ref.delete()).catch(()=>{}); b.closest('.li').remove(); });
    }catch(e){ el.innerHTML = `<p class="muted">Couldn't load reports.</p>`; }
  });
};
}

document.addEventListener('click', e => { const b = e.target.closest('#sgauto'); if(!b) return; let on = true; try{ on = localStorage.getItem('mogged.songAuto') !== 'off'; localStorage.setItem('mogged.songAuto', on ? 'off' : 'on'); }catch(err){} b.textContent = on ? 'Off' : 'On'; if(on && M.stopProfileSong) M.stopProfileSong(); });
