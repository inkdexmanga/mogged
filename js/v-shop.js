/* MOGGED views: Mog Shop (product discovery + reviews) and Community boards */
{
const S = M.S, esc = M.esc;
M.PCATS = ['Skincare','Haircare','Hair styling','Grooming','Fragrance','Fashion','Fitness equipment','Accessories','Personal care'];
const SP = {tab:'discover', q:'', cat:'All', sort:'rating'};
const catGoal = {'Skincare':'Skincare','Haircare':'Hair improvement','Hair styling':'Hair improvement','Grooming':'Grooming','Fragrance':'Grooming','Fashion':'Fashion','Fitness equipment':'Fitness','Accessories':'Fashion','Personal care':'General glow-up'};

const revs = pid => S.data.reviews.filter(r=>r.pid===pid && !M.hidden('r',r.pid+'__'+r.uid) && !M.blocked(r.uid));
const avg = pid => { const r=revs(pid); return r.length? r.reduce((n,x)=>n+x.stars,0)/r.length : 0; };
const verified = pid => S.data.verified.some(v=>v.id===pid && v.ok);
const stars = n => `<span style="color:#FF3030;letter-spacing:1px" aria-label="${M.fmt(n)} stars">${'★'.repeat(Math.round(n))}<span style="color:#333">${'★'.repeat(5-Math.round(n))}</span></span>`;
const saves = pid => Object.values(S.profiles).filter(p=>(p.saved?.products||[]).includes(pid)).length;
const safeLink = u => /^https:\/\//i.test(u||'') ? u : '';

const pcard = p => { const a=avg(p.id), n=revs(p.id).length; return `<button class="card" data-p="${esc(p.id)}" style="padding:0;overflow:hidden;text-align:left;cursor:pointer;display:flex;flex-direction:column">
  <div style="aspect-ratio:1;background:#0a0a0a;position:relative">${p.img?`<img src="${M.blob(p.img)}" alt="" style="width:100%;height:100%;object-fit:cover">`:''}
   <div class="row" style="position:absolute;top:8px;left:8px;gap:4px">${verified(p.id)?'<span class="pill ok">Verified info</span>':''}${p.sponsored?'<span class="pill warn">Sponsored</span>':''}</div></div>
  <div style="padding:12px"><div class="small muted">${esc(p.brand)} · ${esc(p.cat)}</div><b>${esc(p.name)}</b><div class="row between small" style="margin-top:4px"><span>${stars(a)} <span class="muted">${n}</span></span><span class="muted">${p.price?esc(p.price):''}</span></div></div></button>`; };

M.views.shop = (v, param) => {
  if(M.needCloud(v,'Shop')) return;
  S.live = ['products','reviews'];
  if(param==='new'){ S.param=null; setTimeout(addProduct,50); }
  const all = S.data.products.filter(p=>!M.hidden('pr',p.id) && !M.blocked(p.uid));
  const week = Date.now()-7*864e5;
  const goals = S.me.goals||[];
  const sections = [
    ['Most recommended', all.filter(p=>revs(p.id).filter(r=>r.stars>=4).length).sort((a,b)=>revs(b.id).filter(r=>r.stars>=4).length-revs(a.id).filter(r=>r.stars>=4).length)],
    ['Top rated this week', all.filter(p=>revs(p.id).some(r=>r.at>week)).sort((a,b)=>avg(b.id)-avg(a.id))],
    ['Community favorites', all.filter(p=>saves(p.id)).sort((a,b)=>saves(b.id)-saves(a.id))],
    ['New discoveries', all.slice().sort((a,b)=>b.at-a.at)],
    ['For you', all.filter(p=>goals.includes(catGoal[p.cat])).sort((a,b)=>avg(b.id)-avg(a.id))]];
  let body = '';
  if(!all.length) body = `<div class="empty"><b>The shop is empty so far</b>Add a product that genuinely helped your glow-up, with your honest review.<div style="margin-top:12px"><button class="btn p" id="add2">Add a product</button></div></div>`;
  else if(SP.tab==='discover') body = sections.map(([t,l])=>l.length?`<div class="sec"><h2>${t}</h2></div><div class="grid g4">${l.slice(0,4).map(pcard).join('')}</div>`:'').join('');
  else {
    let list = SP.tab==='saved' ? all.filter(p=>(S.me.saved?.products||[]).includes(p.id)) : all;
    if(SP.cat!=='All') list = list.filter(p=>p.cat===SP.cat);
    if(SP.q){ const q=SP.q.toLowerCase(); list = list.filter(p=>(p.name+' '+p.brand+' '+p.desc).toLowerCase().includes(q)); }
    list = list.slice().sort(SP.sort==='rating'?(a,b)=>avg(b.id)-avg(a.id):SP.sort==='reviews'?(a,b)=>revs(b.id).length-revs(a.id).length:(a,b)=>b.at-a.at);
    body = `<div class="row" style="margin-bottom:14px"><input type="search" id="q" value="${esc(SP.q)}" placeholder="Search products and brands" style="flex:1;min-width:200px"><select id="cat" style="width:auto"><option>All</option>${M.PCATS.map(c=>`<option ${SP.cat===c?'selected':''}>${c}</option>`).join('')}</select><select id="sort" style="width:auto"><option value="rating" ${SP.sort==='rating'?'selected':''}>Highest rated</option><option value="reviews" ${SP.sort==='reviews'?'selected':''}>Most reviewed</option><option value="new" ${SP.sort==='new'?'selected':''}>Newest</option></select></div>
     ${list.length?`<div class="grid g4">${list.map(pcard).join('')}</div>`:'<div class="empty"><b>No matches</b>Try another search or category.</div>'}`;
  }
  v.innerHTML = M.head('Shop','Products that helped real people with their glow-ups. Reviews are personal experiences; "Verified info" means the listing\'s facts were checked by MOGGED.', `<button class="btn p" id="add">${M.ic('plus')} Add product</button>`) +
   `<div class="tabs" style="margin-bottom:16px">${[['discover','Discover'],['browse','Browse all'],['saved','Saved']].map(([k,l])=>`<button class="chip ${SP.tab===k?'on':''}" data-t="${k}">${l}</button>`).join('')}</div>${body}
   <p class="small muted" style="margin-top:24px">MOGGED doesn't sell products. Links go to other stores; affiliate and sponsored listings are labeled. Medical claims, harmful substances, dangerous cosmetic practices and counterfeits are removed.</p>`;
  v.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{SP.tab=b.dataset.t;M.render();});
  [v.querySelector('#add'),v.querySelector('#add2')].forEach(b=>b&&(b.onclick=addProduct));
  v.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>productModal(b.dataset.p));
  const q=v.querySelector('#q'); if(q){ q.oninput=()=>{ clearTimeout(q.t); q.t=setTimeout(()=>{SP.q=q.value; M.render(); setTimeout(()=>{ const n=M.$('#q'); if(n){ n.focus(); n.setSelectionRange(n.value.length,n.value.length);} },10);},350); }; v.querySelector('#cat').onchange=e=>{SP.cat=e.target.value;M.render();}; v.querySelector('#sort').onchange=e=>{SP.sort=e.target.value;M.render();}; }
};

const reviewFields = (r={}) => `<label class="f">Your rating<div class="row" id="stars">${[1,2,3,4,5].map(i=>`<button type="button" class="chip ${i<=(r.stars||0)?'on':''}" data-s="${i}" aria-label="${i} stars">★</button>`).join('')}</div></label>
  <label class="f">Your review<textarea id="rt" maxlength="1200" placeholder="What did you use it for and what happened?">${esc(r.text||'')}</textarea></label>
  <div class="grid g2"><label class="f">Pros<input type="text" id="rp" maxlength="200" value="${esc(r.pros||'')}" placeholder="Comma separated"></label><label class="f">Cons<input type="text" id="rc" maxlength="200" value="${esc(r.cons||'')}" placeholder="Comma separated"></label></div>
  <label class="f">How long have you used it?<input type="text" id="re" maxlength="60" value="${esc(r.exp||'')}" placeholder="e.g. 3 months"></label>`;
const bindStars = (box, init=0) => { let s=init; box.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ s=+b.dataset.s; box.querySelectorAll('[data-s]').forEach(x=>x.classList.toggle('on',+x.dataset.s<=s)); }); return ()=>s; };
const readReview = (box, getS) => ({stars:getS(), text:box.querySelector('#rt').value.trim().slice(0,1200), pros:box.querySelector('#rp').value.trim().slice(0,200), cons:box.querySelector('#rc').value.trim().slice(0,200), exp:box.querySelector('#re').value.trim().slice(0,60)});

function addProduct(){
  const box = M.modal(`<div class="row between"><h2>Add a product</h2><button class="btn sm" data-close>Close</button></div>
   <div class="grid g2"><div><div id="pi" style="aspect-ratio:1;border:2px dashed #333;border-radius:14px;display:grid;place-items:center;overflow:hidden;cursor:pointer"><span class="muted">Product photo</span></div></div>
   <div class="col"><label class="f">Product name<input type="text" id="pn" maxlength="80"></label><label class="f">Brand<input type="text" id="pb" maxlength="50"></label>
    <label class="f">Category<select id="pc">${M.PCATS.map(c=>`<option>${c}</option>`).join('')}</select></label><label class="f">Price (if known)<input type="text" id="pp" maxlength="20" placeholder="$24"></label></div></div>
   <label class="f" style="margin-top:12px">Description<textarea id="pd" maxlength="600" placeholder="What it is. Stick to facts, no medical claims."></textarea></label>
   <label class="f" style="margin-top:12px">Purchase link (optional)<input type="url" id="pl" placeholder="https://"></label>
   <label class="row small" style="margin-top:8px"><input type="checkbox" id="pa"> This is an affiliate link or I'm paid to promote it</label>
   <hr>${reviewFields()}
   <p class="small" id="pm"></p><div class="row" style="justify-content:flex-end"><button class="btn p" id="ps">Publish</button></div>`, true);
  let img=null; const getS = bindStars(box);
  box.querySelector('#pi').onclick = async () => { const f=await M.pickFile('image/*'); if(!f) return; try{ img=await M.downscale(f,900); box.querySelector('#pi').innerHTML=`<img src="${URL.createObjectURL(img)}" style="width:100%;height:100%;object-fit:cover">`; }catch(e){ M.toast(esc(e.message)); } };
  box.querySelector('#ps').onclick = async () => {
    const m = box.querySelector('#pm'); m.className='small red';
    const p = {name:box.querySelector('#pn').value.trim(), brand:box.querySelector('#pb').value.trim(), cat:box.querySelector('#pc').value, price:box.querySelector('#pp').value.trim(), desc:box.querySelector('#pd').value.trim(), link:box.querySelector('#pl').value.trim(), sponsored:box.querySelector('#pa').checked};
    const r = readReview(box, getS);
    if(!p.name||!p.brand) return m.textContent='Add a name and brand.'; if(!img) return m.textContent='Add a product photo.'; if(!r.stars) return m.textContent='Give it a star rating.'; if(r.text.length<20) return m.textContent='Write at least a couple of sentences in your review.';
    if(p.link && !safeLink(p.link)) return m.textContent='Links must start with https://';
    const btn = box.querySelector('#ps'); btn.disabled=true; m.className='small'; m.textContent='Checking listing…';
    const mod = await M.moderate(`${p.name} by ${p.brand}\n${p.desc}\nReview: ${r.text}\nPros: ${r.pros}\nCons: ${r.cons}`, 'product listing and review');
    if(!mod.ok){ m.className='small red'; m.textContent=mod.why||'This listing isn\'t allowed.'; btn.disabled=false; return; }
    try{
      m.textContent='Uploading…'; const id='pr'+M.rid(); const imgId = await M.upload(img);
      await M.write(()=>M.doc('products/'+id).set({...p, img:imgId, uid:S.uid, at:Date.now()}),'add the product');
      await M.write(()=>M.doc('reviews/'+id+'__'+S.uid).set({pid:id, uid:S.uid, ...r, at:Date.now()}),'review');
      M.saveMe({counts:{...(S.me.counts||{}), reviews:(S.me.counts?.reviews||0)+1}});
      M.close(); M.completeChallenge('review'); if(M.capOk('review',3)) M.grant(40,25,'Product added'); else M.toast('Product added','ok');
    }catch(e){ m.className='small red'; m.textContent=e.message||'Couldn\'t publish'; btn.disabled=false; }
  };
}

function productModal(pid){
  const p = S.data.products.find(x=>x.id===pid); if(!p) return;
  const rs = revs(pid).sort((a,b)=>M.likeCount('r-'+b.pid+'__'+b.uid)-M.likeCount('r-'+a.pid+'__'+a.uid) || b.at-a.at);
  const mine = rs.find(r=>r.uid===S.uid); const a = avg(pid); const saved=(S.me.saved?.products||[]).includes(pid); const link = safeLink(p.link);
  const dist = [5,4,3,2,1].map(s=>({s,n:rs.filter(r=>r.stars===s).length}));
  const box = M.modal(`<div class="row between"><span class="small muted">${esc(p.cat)}</span><button class="btn sm" data-close>Close</button></div>
   <div class="grid g2" style="margin-top:8px"><div>${p.img?`<img src="${M.blob(p.img)}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:14px">`:''}</div>
    <div><div class="small muted">${esc(p.brand)}</div><h2>${esc(p.name)}</h2>
     <div class="row">${verified(pid)?'<span class="pill ok">Verified info</span>':'<span class="pill">Community submitted · not verified</span>'}${p.sponsored?'<span class="pill warn">Sponsored / affiliate</span>':''}</div>
     <div class="row" style="margin:10px 0"><span style="font-family:var(--fd);font-size:40px">${M.fmt(a)}</span>${stars(a)}<span class="muted small">${rs.length} review${rs.length===1?'':'s'}</span></div>
     <div class="list" style="gap:3px">${dist.map(d=>`<div class="row small" style="flex-wrap:nowrap"><span style="width:14px">${d.s}</span><div class="bar" style="flex:1;height:6px"><i style="width:${rs.length?d.n/rs.length*100:0}%"></i></div><span class="muted" style="width:20px">${d.n}</span></div>`).join('')}</div>
     ${p.price?`<p style="margin-top:10px"><b>${esc(p.price)}</b> <span class="small muted">price reported by a user</span></p>`:''}
     <p class="small">${esc(p.desc)}</p>
     <div class="row">${link?`<a class="btn p" href="${esc(link)}" target="_blank" rel="noopener nofollow ${p.sponsored?'sponsored':''}">View in store</a>`:''}<button class="btn" id="sv">${M.ic('bookmark',saved)} ${saved?'Saved':'Save'}</button><button class="btn ghost" id="rp">${M.ic('flag')} Report</button>
      ${S.owner?`<button class="btn ghost" id="vf">${verified(pid)?'Remove verified':'Mark verified'}</button>`:''}${p.uid===S.uid||S.owner?`<button class="btn ghost" id="dl">${M.ic('trash')}</button>`:''}</div>
     <p class="small muted" style="margin-top:6px">Listed by <a href="#user" data-user="${esc(p.uid)}" data-close>${esc(M.name(p.uid))}</a></p></div></div>
   <hr><div class="row between"><h3 style="margin:0">Reviews</h3><button class="btn sm p" id="wr">${mine?'Edit your review':'Write a review'}</button></div>
   <div id="rf"></div>
   <div class="list" style="margin-top:12px">${rs.map(r=>{ const rid='r-'+r.pid+'__'+r.uid; return `<div class="card" style="padding:14px"><div class="row between">${M.userLink(r.uid)}<span>${stars(r.stars)}</span></div>
     <div class="small muted" style="margin:6px 0">Personal experience${r.exp?` · used ${esc(r.exp)}`:''} · ${M.ago(r.at)} ago</div><p style="margin:0 0 8px">${esc(r.text)}</p>
     ${r.pros?`<div class="small"><b class="red">Pros:</b> ${esc(r.pros)}</div>`:''}${r.cons?`<div class="small"><b>Cons:</b> ${esc(r.cons)}</div>`:''}
     <div class="row" style="margin-top:6px"><button class="btn ghost sm" data-lk="${esc(rid)}" data-o="${esc(r.uid)}" style="color:${M.liked(rid)?'#FF3030':''}">${M.ic('heart',M.liked(rid))} ${M.likeCount(rid)} helpful</button><button class="btn ghost sm" data-cm="${esc(rid)}" data-o="${esc(r.uid)}">${M.ic('chat')} ${S.data.comments.filter(c=>c.t===rid).length}</button>${r.uid!==S.uid?`<button class="btn ghost sm" data-rr="${esc(r.pid+'__'+r.uid)}" data-o="${esc(r.uid)}">Report</button>`:''}</div></div>`; }).join('')||'<div class="empty">No reviews yet.</div>'}</div>`, true);
  box.querySelector('#sv').onclick = () => { const s=S.me.saved?.products||[]; M.saveMe({saved:{...(S.me.saved||{}), products: saved? s.filter(i=>i!==pid) : [...s,pid]}}); M.close(); productModal(pid); };
  box.querySelector('#rp').onclick = () => M.report('pr', pid, p.uid);
  box.querySelector('#vf')&&(box.querySelector('#vf').onclick = async()=>{ await M.write(()=>M.doc('verified/'+pid).set({ok:!verified(pid), at:Date.now()}),'verify'); M.close(); M.toast('Updated','ok'); });
  box.querySelector('#dl')&&(box.querySelector('#dl').onclick = async()=>{ M.close(); if(!await M.ask('Delete this listing?','The product and its reviews are removed.','Delete')) return; await M.write(()=>M.doc('products/'+pid).delete(),'delete'); revs(pid).forEach(r=>M.doc('reviews/'+r.pid+'__'+r.uid).delete().catch(()=>{})); M.unupload(p.img); M.toast('Deleted','ok'); });
  box.querySelectorAll('[data-lk]').forEach(b=>b.onclick=async()=>{ await M.toggleLike(b.dataset.lk, b.dataset.o); setTimeout(()=>{ M.close(); productModal(pid); },150); });
  box.querySelectorAll('[data-cm]').forEach(b=>b.onclick=()=>M.comments(b.dataset.cm, b.dataset.o, p.name));
  box.querySelectorAll('[data-rr]').forEach(b=>b.onclick=()=>M.report('r', b.dataset.rr, b.dataset.o));
  box.querySelector('#wr').onclick = () => {
    const rf = box.querySelector('#rf'); rf.innerHTML = `<div class="card" style="margin-top:12px">${reviewFields(mine)}<p class="small red" id="rm"></p><div class="row" style="justify-content:flex-end"><button class="btn p" id="rs">Save review</button></div></div>`;
    const getS = bindStars(rf, mine?.stars||0);
    rf.querySelector('#rs').onclick = async () => { const r=readReview(rf,getS); const m=rf.querySelector('#rm'); if(!r.stars) return m.textContent='Pick a star rating.'; if(r.text.length<20) return m.textContent='Write a bit more.';
      rf.querySelector('#rs').disabled=true; const mod=await M.moderate(`${r.text}\n${r.pros}\n${r.cons}`,'product review'); if(!mod.ok){ m.textContent=mod.why||'Not allowed.'; rf.querySelector('#rs').disabled=false; return; }
      await M.write(()=>M.doc('reviews/'+pid+'__'+S.uid).set({pid, uid:S.uid, ...r, at:Date.now()}),'review');
      if(!mine){ M.saveMe({counts:{...(S.me.counts||{}), reviews:(S.me.counts?.reviews||0)+1}}); M.completeChallenge('review'); if(M.capOk('review',3)) M.grant(30,20,'Review posted'); M.notify(p.uid, `${S.me.username} reviewed ${p.name}`, 'shop'); }
      M.close(); M.toast('Review saved','ok'); };
  };
}
M.productModal = productModal;

/* ================= COMMUNITY ================= */
M.TOPICS = ['Skincare','Hair','Fitness','Fashion','Grooming','Personal development'];
const CM = {tab:'All', sort:'new'};
M.views.community = (v, param) => {
  if(M.needCloud(v,'Community')) return;
  S.live = ['posts','likes','comments'];
  if(param==='new'){ S.param=null; setTimeout(newPost,50); }
  let list = S.data.posts.filter(p=>!M.hidden('p',p.id) && !M.blocked(p.uid));
  if(CM.tab==='Following') list = list.filter(p=>(S.me.topics||[]).includes(p.topic));
  else if(CM.tab!=='All') list = list.filter(p=>p.topic===CM.tab);
  if(CM.sort==='top') list = list.slice().sort((a,b)=>M.likeCount('p-'+b.id)-M.likeCount('p-'+a.id));
  const following = S.me.topics||[];
  v.innerHTML = M.head('Community','Tips, questions and progress. Keep it helpful: no rating or mocking real people.', `<button class="btn p" id="np">${M.ic('plus')} New post</button>`) + `
  <div class="tabs" style="margin-bottom:10px">${['All','Following',...M.TOPICS].map(t=>`<button class="chip ${CM.tab===t?'on':''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
  <div class="row between" style="margin-bottom:14px">${M.TOPICS.includes(CM.tab)?`<button class="btn sm ${following.includes(CM.tab)?'':'p'}" id="ft">${following.includes(CM.tab)?'Following '+esc(CM.tab):'Follow '+esc(CM.tab)}</button>`:'<span></span>'}<div class="row">${[['new','Newest'],['top','Top']].map(([k,l])=>`<button class="chip ${CM.sort===k?'on':''}" data-s="${k}">${l}</button>`).join('')}</div></div>
  ${list.length? `<div class="list">${list.map(p=>`<article class="card"><div class="row between">${M.userLink(p.uid)}<span class="pill">${esc(p.topic)}</span></div>
    <h3 style="margin:12px 0 6px;font-family:var(--ff);font-weight:800;font-size:18px">${esc(p.title)}</h3><p style="white-space:pre-wrap;margin:0 0 10px">${esc(p.body)}</p>
    <div class="row small"><button class="btn ghost sm" data-lk="${esc(p.id)}" style="color:${M.liked('p-'+p.id)?'#FF3030':''}">${M.ic('heart',M.liked('p-'+p.id))} ${M.likeCount('p-'+p.id)}</button><button class="btn ghost sm" data-cm="${esc(p.id)}">${M.ic('chat')} ${S.data.comments.filter(c=>c.t==='p-'+p.id).length}</button>
     <span class="muted" style="margin-left:auto">${M.ago(p.at)} ago</span>${p.uid===S.uid||S.owner?`<button class="btn ghost sm" data-del="${esc(p.id)}">${M.ic('trash')}</button>`:`<button class="btn ghost sm" data-rep="${esc(p.id)}">${M.ic('flag')}</button>`}</div></article>`).join('')}</div>`
   : `<div class="empty"><b>No posts here yet</b>Start the conversation with a tip or question.</div>`}`;
  v.querySelector('#np').onclick = newPost;
  v.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{CM.tab=b.dataset.t;M.render();});
  v.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{CM.sort=b.dataset.s;M.render();});
  v.querySelector('#ft')&&(v.querySelector('#ft').onclick=()=>{ const t=CM.tab; M.saveMe({topics: following.includes(t)? following.filter(x=>x!==t) : [...following,t]}); M.render(); });
  const P = id => S.data.posts.find(p=>p.id===id);
  v.querySelectorAll('[data-lk]').forEach(b=>b.onclick=()=>M.toggleLike('p-'+b.dataset.lk, P(b.dataset.lk).uid));
  v.querySelectorAll('[data-cm]').forEach(b=>b.onclick=()=>{ const p=P(b.dataset.cm); M.comments('p-'+p.id, p.uid, p.title); });
  v.querySelectorAll('[data-rep]').forEach(b=>b.onclick=()=>M.report('p', b.dataset.rep, P(b.dataset.rep).uid));
  v.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{ if(await M.ask('Delete post?','This can\'t be undone.','Delete')) await M.write(()=>M.doc('posts/'+b.dataset.del).delete(),'delete'); });
};
function newPost(){
  const box = M.modal(`<div class="row between"><h2>New post</h2><button class="btn sm" data-close>Close</button></div>
   <label class="f">Topic<select id="tp">${M.TOPICS.map(t=>`<option ${CM.tab===t?'selected':''}>${t}</option>`).join('')}</select></label>
   <label class="f" style="margin-top:10px">Title<input type="text" id="tt" maxlength="120" placeholder="e.g. What finally cleared my skin texture"></label>
   <label class="f" style="margin-top:10px">Post<textarea id="tb" maxlength="3000" style="min-height:160px"></textarea></label>
   <label class="row small" style="margin-top:8px"><input type="checkbox" id="tip"> This is a tip</label>
   <p class="small red" id="tm"></p><div class="row" style="justify-content:flex-end"><button class="btn p" id="ts">Post</button></div>`);
  box.querySelector('#ts').onclick = async () => {
    const t=box.querySelector('#tt').value.trim(), body=box.querySelector('#tb').value.trim(), m=box.querySelector('#tm');
    if(t.length<4||body.length<10) return m.textContent='Add a title and a bit more detail.';
    const btn=box.querySelector('#ts'); btn.disabled=true; m.textContent='';
    const mod = await M.moderate(t+'\n'+body,'community post'); if(!mod.ok){ m.textContent=mod.why||'This post isn\'t allowed.'; btn.disabled=false; return; }
    await M.write(()=>M.col('posts').add({uid:S.uid, topic:box.querySelector('#tp').value, title:t, body, tip:box.querySelector('#tip').checked, at:Date.now()}),'post').catch(()=>{ btn.disabled=false; });
    M.saveMe({counts:{...(S.me.counts||{}), posts:(S.me.counts?.posts||0)+1}});
    M.close(); if(box.querySelector('#tip').checked) M.completeChallenge('tip'); if(M.capOk('post',3)) M.grant(25,15,'Post shared'); else M.toast('Posted','ok');
  };
}
}
