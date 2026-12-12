/* MOGGED: trading + limited drops, creator program, profile posts */
{
const S = M.S, esc = M.esc;

/* ================= LIMITED DROPS ================= */
M.ITEMS.push(
  {id:'fr-crown', type:'frame', name:'Crimson crown', rarity:'mythic', price:5000, limited:50},
  {id:'bg-heaven', type:'bg', name:'Heaven-sent', rarity:'mythic', price:4500, limited:50},
  {id:'nm-gold', type:'name', name:'Gilded name', rarity:'legendary', price:3000, limited:100}
);
S.limited = {};
M.tradable = id => { const i = M.item(id); return !!i && !i.season && !i.ach && !i.dev; };
M.buyItem = async i => {
  if(!i.limited){ if(!M.spend(i.price,'Bought '+i.name)) return M.toast('Not enough coins'); M.saveMe({inventory:[...(S.me.inventory||[]), i.id]}); M.toast(`Unlocked ${esc(i.name)}`,'ok'); setTimeout(M.checkAch,300); M.render(); return; }
  if(S.local) return M.toast('Limited drops need an account so serial numbers stay unique.');
  if((S.me.coins||0) < i.price) return M.toast('Not enough coins');
  const ref = M.doc('limited/'+i.id);
  const l = await ref.acquire({holder:S.uid, ttlMs:6000}); if(!l.acquired) return M.toast('Busy, someone is buying right now. Try again.');
  const s = await ref.get(); const sold = s.exists? (s.data().sold||0) : 0;
  if(sold >= i.limited) return M.toast('Sold out');
  await M.write(()=>ref.set({sold:sold+1, at:Date.now()}),'buy');
  if(!M.spend(i.price,`Bought ${i.name} #${sold+1}`)) return;
  M.saveMe({inventory:[...(S.me.inventory||[]), i.id], serials:{...(S.me.serials||{}), [i.id]:sold+1}});
  M.toast(`You got ${esc(i.name)} #${sold+1} of ${i.limited}`,'ok'); M.render();
};
M.serial = (uid, id) => { const p = uid===S.uid? S.me : M.P(uid); return p?.serials?.[id]; };

/* ================= TRADING ================= */
const TR = {tab:'inbox'};
const tradeOk = () => { const lv = M.levelOf(S.me.xp||0).level; const age = (Date.now()-(S.me.createdAt||Date.now()))/864e5;
  if(S.local) return 'Trading needs an account.'; if(lv<5) return `Trading unlocks at level 5 (you're level ${lv}).`; if(age<3) return 'New accounts can trade after 3 days.'; return ''; };
const itemChip = (id, uid) => { const i=M.item(id); if(!i) return ''; const sn=M.serial(uid,id); return `<span class="pill" style="color:${M.RARITY[i.rarity]};border:1px solid ${M.RARITY[i.rarity]}66">${esc(i.name)}${sn?` #${sn}`:''}</span>`; };
const side = (items, coins, uid) => [...items.map(id=>itemChip(id,uid)), coins?`<span class="coin">${M.int(coins)}</span>`:''].join(' ') || '<span class="muted small">nothing</span>';

M.views.trading = v => {
  if(M.needCloud(v,'Trading')) return;
  S.live = ['trades','profiles'];
  const why = tradeOk();
  const mine = S.data.trades||[];
  const inbox = mine.filter(t=>t.to===S.uid && t.status==='pending');
  const out = mine.filter(t=>t.from===S.uid && t.status==='pending');
  const hist = mine.filter(t=>t.status!=='pending').sort((a,b)=>b.at-a.at);
  const tabs = [['inbox',`Offers to you ${inbox.length?'('+inbox.length+')':''}`],['out',`Your offers ${out.length?'('+out.length+')':''}`],['hist','History'],['drops','Limited drops'],['rules','Rules']];
  const row = t => { const me = t.from===S.uid; const other = me? t.to : t.from;
    return `<div class="card"><div class="row between">${M.userLink(other)}<span class="small muted">${M.ago(t.at)} ago${t.status!=='pending'?` · <b>${esc(t.status)}</b>`:''}</span></div>
     <div class="grid g2" style="margin-top:12px"><div><div class="small muted">${me?'You give':'They give'}</div><div class="row">${side(t.give,t.giveCoins,t.from)}</div></div><div><div class="small muted">${me?'You get':'You give'}</div><div class="row">${side(t.want,t.wantCoins,t.to)}</div></div></div>
     ${t.status==='pending'?`<div class="row" style="margin-top:12px;justify-content:flex-end">${me?`<button class="btn sm" data-cx="${esc(t.id)}">Cancel offer</button>`:`<button class="btn sm" data-dc="${esc(t.id)}">Decline</button><button class="btn sm p" data-ac="${esc(t.id)}">Accept</button>`}</div>`:''}</div>`; };
  let body = '';
  if(TR.tab==='inbox') body = inbox.length? `<div class="list">${inbox.map(row).join('')}</div>` : '<div class="empty"><b>No offers right now</b>When someone wants your cosmetics, their offer shows up here.</div>';
  if(TR.tab==='out') body = out.length? `<div class="list">${out.map(row).join('')}</div>` : '<div class="empty"><b>No open offers</b>Start one from New trade or from someone\'s profile.</div>';
  if(TR.tab==='hist') body = hist.length? `<div class="list">${hist.slice(0,40).map(row).join('')}</div>` : '<div class="empty"><b>No trades yet</b></div>';
  if(TR.tab==='drops') body = `<p class="muted">Limited cosmetics with numbered serials. When they're gone, the only way to get one is a trade.</p><div class="grid g3">${M.ITEMS.filter(i=>i.limited).map(i=>{ const sold=S.limited[i.id]?.sold||0; const own=(S.me.inventory||[]).includes(i.id);
     return `<div class="card glow" style="text-align:center"><span class="small" style="color:${M.RARITY[i.rarity]};font-weight:800">Limited · ${i.rarity}</span>
       <div style="min-height:96px;display:grid;place-items:center;margin:10px 0">${i.type==='frame'?`<span class="av ${i.id}" style="--sz:80px">${esc(S.me.username[0].toUpperCase())}</span>`:i.type==='bg'?`<div class="${i.id}" style="width:100%;height:80px;border-radius:12px"></div>`:`<span class="${i.id}" style="font-weight:800;font-size:24px">${esc(S.me.username)}</span>`}</div>
       <b>${esc(i.name)}</b><div class="bar" style="margin:10px 0 4px"><i style="width:${sold/i.limited*100}%"></i></div><div class="small muted">${i.limited-sold} of ${i.limited} left</div>
       ${own?`<span class="pill ok" style="margin-top:10px">Owned #${M.serial(S.uid,i.id)||'?'}</span>`:sold>=i.limited?'<span class="pill" style="margin-top:10px">Sold out</span>':`<button class="btn p sm" style="margin-top:10px" data-lim="${i.id}" ${(S.me.coins||0)<i.price?'disabled':''}><span class="coin">${M.int(i.price)}</span></button>`}</div>`; }).join('')}</div>`;
  if(TR.tab==='rules') body = `<div class="card"><h3>Safe trading rules</h3><ul>
     <li>Trades are cosmetics and coins only. <b>No real money</b>, gift cards or account sales. Offering them gets you banned from trading.</li>
     <li>Never arrange deals off MOGGED. Anyone asking you to pay outside the app is scamming you.</li>
     <li>Items in an open offer are held safely until it's accepted, declined or cancelled. If it doesn't go through, you get them back.</li>
     <li>Once accepted, a trade is final. Check every item and serial before you accept.</li>
     <li>Trading unlocks at level 5 and 3 days after you join. You can have up to 3 open offers and send up to 5,000 coins per trade.</li>
     <li>Season rewards and achievement badges can't be traded.</li>
     <li>Report pressure, scams or harassment from the player's profile.</li></ul></div>`;
  v.innerHTML = M.head('Trading','Swap cosmetics and coins with other players, with your items held safely until both sides agree.', why?'':`<button class="btn p" id="nt">New trade</button>`) +
    (why?`<p class="note" style="margin-bottom:16px">${esc(why)}</p>`:'') +
    `<div class="tabs" style="margin-bottom:16px">${tabs.map(([k,l])=>`<button class="chip ${TR.tab===k?'on':''}" data-t="${k}">${esc(l)}</button>`).join('')}</div>${body}`;
  v.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{TR.tab=b.dataset.t;M.render();});
  v.querySelector('#nt')&&(v.querySelector('#nt').onclick=()=>M.newTrade());
  v.querySelectorAll('[data-lim]').forEach(b=>b.onclick=async()=>{ const i=M.item(b.dataset.lim); if(await M.ask(`Buy ${i.name}?`,`${M.int(i.price)} coins for a numbered limited edition.`,'Buy')) M.buyItem(i); });
  const T = id => mine.find(t=>t.id===id);
  v.querySelectorAll('[data-ac]').forEach(b=>b.onclick=()=>accept(T(b.dataset.ac)));
  v.querySelectorAll('[data-dc]').forEach(b=>b.onclick=async()=>{ await M.write(()=>M.doc('trades/'+b.dataset.dc).update({status:'declined', closedAt:Date.now()}),'decline'); M.notify(T(b.dataset.dc).from, `${S.me.username} declined your trade`, 'trading'); });
  v.querySelectorAll('[data-cx]').forEach(b=>b.onclick=async()=>{ const ref=M.doc('trades/'+b.dataset.cx); const l=await ref.acquire({holder:S.uid,ttlMs:6000}); if(!l.acquired) return M.toast('Busy, try again'); const s=await ref.get(); if(s.data()?.status!=='pending') return M.toast('Too late, it was already answered.'); await M.write(()=>ref.update({status:'cancelled', closedAt:Date.now()}),'cancel'); setTimeout(M.settleTrades,300); });
};

M.newTrade = (to) => {
  const why = tradeOk(); if(why) return M.toast(esc(why));
  if(((S.data.trades||[]).filter(t=>t.from===S.uid&&t.status==='pending')).length>=3) return M.toast('You already have 3 open offers.');
  let target = to || null; const give = new Set(), want = new Set();
  const box = M.modal('', true);
  const draw = () => {
    if(!target){ const ps = Object.entries(S.profiles).filter(([id,p])=>id!==S.uid && p.username && !M.blocked(id) && p.tradeOpen!==false);
      box.innerHTML = `<div class="row between"><h2>Trade with…</h2><button class="btn sm" data-close>Close</button></div><input type="search" id="q" placeholder="Search usernames" style="margin-bottom:10px"><div class="list">${ps.map(([id,p])=>`<button class="li" data-u="${esc(id)}" data-n="${esc(p.username.toLowerCase())}" style="cursor:pointer;text-align:left">${M.av(id,36)}<b style="flex:1">${esc(p.username)}</b><span class="small muted">${(p.inventory||[]).filter(M.tradable).length} tradable</span></button>`).join('')||'<div class="empty">No other players yet.</div>'}</div>`;
      box.querySelector('#q').oninput=e=>{const q=e.target.value.toLowerCase(); box.querySelectorAll('[data-n]').forEach(r=>r.hidden=!r.dataset.n.includes(q));};
      box.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{target=b.dataset.u;draw();}); return; }
    const mineI = (S.me.inventory||[]).filter(M.tradable), theirsI = (M.P(target).inventory||[]).filter(M.tradable).filter(id=>!(S.me.inventory||[]).includes(id));
    const pick = (list, set, uid, k) => list.length? `<div class="row">${list.map(id=>`<button class="chip ${set.has(id)?'on':''}" data-${k}="${esc(id)}">${esc(M.item(id).name)}${M.serial(uid,id)?' #'+M.serial(uid,id):''}</button>`).join('')}</div>` : '<p class="small muted">Nothing tradable.</p>';
    box.innerHTML = `<div class="row between"><h2>Trade with ${esc(M.name(target))}</h2><button class="btn sm" data-close>Close</button></div>
     <div class="grid g2"><div class="card"><h3>You give</h3>${pick(mineI,give,S.uid,'g')}<label class="f" style="margin-top:10px">Coins<input type="number" id="gc" min="0" max="5000" value="0"></label></div>
     <div class="card"><h3>You get</h3>${pick(theirsI,want,target,'w')}<label class="f" style="margin-top:10px">Coins<input type="number" id="wc" min="0" max="5000" value="0"></label><p class="small muted" style="margin:8px 0 0">Items you already own are hidden.</p></div></div>
     <p class="small muted">What you give is held until they answer. You get it back if they decline or you cancel.</p><p class="small red" id="tm"></p>
     <div class="row" style="justify-content:flex-end"><button class="btn" id="bk">Change player</button><button class="btn p" id="send">Send offer</button></div>`;
    box.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{ const id=b.dataset.g; give.has(id)?give.delete(id):give.add(id); b.classList.toggle('on'); });
    box.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{ const id=b.dataset.w; want.has(id)?want.delete(id):want.add(id); b.classList.toggle('on'); });
    box.querySelector('#bk').onclick=()=>{ target=null; give.clear(); want.clear(); draw(); };
    box.querySelector('#send').onclick = async () => {
      const gc = M.clamp(Math.floor(+box.querySelector('#gc').value||0),0,5000), wc = M.clamp(Math.floor(+box.querySelector('#wc').value||0),0,5000), m=box.querySelector('#tm');
      if(!give.size && !gc) return m.textContent='Offer at least one item or some coins.';
      if(!want.size && !wc) return m.textContent='Ask for at least one item or some coins.';
      if(gc > (S.me.coins||0)) return m.textContent='You don\'t have that many coins.';
      const g=[...give], w=[...want]; const ser = Object.fromEntries(g.filter(id=>M.serial(S.uid,id)).map(id=>[id,M.serial(S.uid,id)]));
      /* escrow: remove what we give right away */
      const eq = {...(S.me.equip||{})}; for(const id of g){ for(const k of ['frame','bg','name','title']) if(eq[k]===id) eq[k]=''; eq.badges=(eq.badges||[]).filter(x=>x!==id); }
      const serials = {...(S.me.serials||{})}; g.forEach(id=>delete serials[id]);
      try{
        await M.write(()=>M.col('trades').add({from:S.uid, to:target, give:g, giveCoins:gc, want:w, wantCoins:wc, giveSerials:ser, status:'pending', at:Date.now()}),'send the offer');
        M.saveMe({inventory:(S.me.inventory||[]).filter(i=>!g.includes(i)), coins:(S.me.coins||0)-gc, equip:eq, serials});
        if(gc) M.ledger(-gc,'Held for a trade offer');
        M.notify(target, `${S.me.username} sent you a trade offer`, 'trading');
        M.close(); M.toast('Offer sent','ok'); TR.tab='out'; M.go('trading');
      }catch(e){}
    };
  };
  draw();
};

async function accept(t){
  const inv = S.me.inventory||[];
  if(!t.want.every(id=>inv.includes(id))) return M.toast('You no longer own everything they asked for.');
  if((S.me.coins||0) < (t.wantCoins||0)) return M.toast('You don\'t have enough coins for this trade.');
  if(t.give.some(id=>inv.includes(id))) return M.toast('You already own one of the items they\'re giving.');
  if(!await M.ask('Accept this trade?','Accepted trades are final.','Accept')) return;
  const ref = M.doc('trades/'+t.id);
  const l = await ref.acquire({holder:S.uid, ttlMs:6000}); if(!l.acquired) return M.toast('Busy, try again');
  const s = await ref.get(); if(s.data()?.status!=='pending') return M.toast('This offer was cancelled.');
  const wantSerials = Object.fromEntries(t.want.filter(id=>M.serial(S.uid,id)).map(id=>[id,M.serial(S.uid,id)]));
  await M.write(()=>ref.update({status:'accepted', wantSerials, acceptedAt:Date.now()}),'accept');
  const eq = {...(S.me.equip||{})}; for(const id of t.want){ for(const k of ['frame','bg','name','title']) if(eq[k]===id) eq[k]=''; eq.badges=(eq.badges||[]).filter(x=>x!==id); }
  const serials = {...(S.me.serials||{})}; t.want.forEach(id=>delete serials[id]); Object.assign(serials, t.giveSerials||{});
  M.saveMe({inventory:[...inv.filter(i=>!t.want.includes(i)), ...t.give], coins:(S.me.coins||0)-(t.wantCoins||0)+(t.giveCoins||0), equip:eq, serials, tradeDone:[...(S.me.tradeDone||[]), t.id].slice(-300)});
  M.ledger((t.giveCoins||0)-(t.wantCoins||0), 'Trade with '+M.name(t.from));
  M.notify(t.from, `${S.me.username} accepted your trade`, 'trading');
  M.toast('Trade complete','ok');
}

/* the sender applies their side once the offer is answered */
M.settleTrades = () => {
  if(!S.me || S.local) return;
  const done = new Set(S.me.tradeDone||[]);
  const todo = (S.data.trades||[]).filter(t=>t.from===S.uid && !done.has(t.id) && ['accepted','declined','cancelled'].includes(t.status));
  if(!todo.length) return;
  let inv=[...(S.me.inventory||[])], coins=S.me.coins||0, serials={...(S.me.serials||{})};
  for(const t of todo){
    if(t.status==='accepted'){ inv=[...inv, ...t.want.filter(id=>!inv.includes(id))]; coins += t.wantCoins||0; Object.assign(serials, t.wantSerials||{}); M.ledger(t.wantCoins||0,'Trade received'); M.doc('trades/'+t.id).update({status:'done'}).catch(()=>{}); }
    else { inv=[...inv, ...t.give.filter(id=>!inv.includes(id))]; coins += t.giveCoins||0; Object.assign(serials, t.giveSerials||{}); if(t.giveCoins) M.ledger(t.giveCoins,'Trade offer returned'); }
    done.add(t.id);
  }
  M.saveMe({inventory:inv, coins, serials, tradeDone:[...done].slice(-300)});
  M.toast(`${todo.length} trade${todo.length>1?'s':''} settled`,'ok');
};

/* ================= CREATOR PROGRAM ================= */
M.CTIERS = [
  {k:'creator', n:'Creator', f:10, s:3, base:150, cls:'cm1'},
  {k:'verified', n:'Verified Creator', f:50, s:10, base:400, cls:'cm2'},
  {k:'elite', n:'Elite Creator', f:250, s:20, base:1000, cls:'cm3'}];
M.creatorStats = uid => {
  const vids = S.data.videos.filter(x=>x.uid===uid);
  const likes = S.likes.filter(l=>l.o===uid && l.u!==uid && /^[vw]-/.test(l.t)).length;
  return {followers:M.followers(uid), shorts:vids.length, likes, views:M.viewsOf?M.viewsOf(uid):0, posts:(S.data.wall||[]).filter(w=>w.uid===uid).length};
};
M.creatorTier = uid => { if(!S.ready) return null; const st = M.creatorStats(uid); let t=null; for(const c of M.CTIERS) if(st.followers>=c.f && st.shorts>=c.s) t=c; return t; };
M.cmark = uid => { const t = M.creatorTier(uid); return t? `<span class="cmark ${t.cls}" title="${esc(t.n)}" aria-label="${esc(t.n)}">${M.ic('check')}</span>` : ''; };
const weekStart = () => { const d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-((d.getDay()+6)%7)); return d; };

M.views.creator = v => {
  if(M.needCloud(v,'Creator Hub')) return;
  S.live = ['follows','likes','videos','profiles','views'];
  const st = M.creatorStats(S.uid), tier = M.creatorTier(S.uid);
  const next = M.CTIERS.find(c=>!tier || M.CTIERS.indexOf(c)>M.CTIERS.indexOf(tier));
  const ws = weekStart().getTime(), wid = M.today(weekStart());
  const legit = uid => { const p=M.P(uid); return uid!==S.uid && p.username && Date.now()-(p.createdAt||0) > 864e5; };
  const wkLikes = S.likes.filter(l=>l.o===S.uid && /^[vw]-/.test(l.t) && l.at>=ws && legit(l.u)).length;
  const wkFollows = S.follows.filter(f=>f.b===S.uid && f.at>=ws && legit(f.a)).length;
  const reward = tier ? tier.base + Math.min(500, wkLikes*2) + Math.min(250, wkFollows*5) : 0;
  const claimed = S.me.creatorWeek===wid;
  const top = S.data.videos.filter(x=>x.uid===S.uid).map(x=>({x, l:M.likeCount('v-'+x.id), c:S.data.comments.filter(c=>c.t==='v-'+x.id).length})).sort((a,b)=>b.l-a.l).slice(0,6);
  const prog = (cur, need) => `<div class="bar" style="margin-top:4px"><i style="width:${Math.min(100,cur/need*100)}%"></i></div>`;
  v.innerHTML = M.head('Creator Hub','Grow a following with helpful shorts and posts. Creators get a mark next to their name everywhere on MOGGED, plus weekly coin rewards.') + `
  <section class="card glow bg-dark" style="padding:clamp(18px,3vw,30px)"><div class="row between">
    <div><div class="small muted">Your status</div><h1 style="margin:4px 0">${tier?`${esc(tier.n)} ${M.cmark(S.uid)}`:'Not a creator yet'}</h1><div class="row">${M.nm(S.uid)}</div></div>
    <div class="col" style="align-items:flex-end"><span class="small muted">This week's reward</span><span style="font-family:var(--fd);font-size:44px" class="coin">${M.int(reward)}</span>
      <button class="btn p" id="claim" ${!tier||claimed||S.local?'disabled':''}>${claimed?'Claimed this week':'Claim reward'}</button></div></div>
    ${next?`<div class="grid g2" style="margin-top:18px"><div><div class="row between small"><span>Followers for ${esc(next.n)}</span><b>${st.followers}/${next.f}</b></div>${prog(st.followers,next.f)}</div><div><div class="row between small"><span>Shorts for ${esc(next.n)}</span><b>${st.shorts}/${next.s}</b></div>${prog(st.shorts,next.s)}</div></div>`:'<p style="margin-top:14px">You\'re at the top tier.</p>'}
  </section>
  <div class="grid g4" style="margin-top:16px">${[['Followers',st.followers],['Video views',st.views],['Likes received',st.likes],['Shorts',st.shorts]].map(([l,n])=>`<div class="card stat"><b>${M.int(n)}</b><span>${l}</span></div>`).join('')}</div>
  <div class="grid g2" style="margin-top:8px">
    <section><div class="sec"><h2>Creator tiers</h2></div><div class="list">${M.CTIERS.map(c=>`<div class="li" style="${tier?.k===c.k?'border-color:#FF3030':''}"><span class="cmark ${c.cls}">${M.ic('check')}</span><div style="flex:1"><b>${esc(c.n)}</b><div class="small muted">${c.f}+ followers and ${c.s}+ shorts</div></div><span class="coin small">${c.base}/wk base</span></div>`).join('')}</div>
      <p class="small muted" style="margin-top:10px">Weekly reward = tier base + 2 coins per like on your shorts and posts (up to 500) + 5 per new follower (up to 250). Likes and follows from accounts less than a day old, and your own, don't count.</p></section>
    <section><div class="sec"><h2>Your top shorts</h2><a href="#create" class="small red">Post</a></div>${top.length?`<div class="list">${top.map(o=>`<a class="li" href="#shorts" data-vid="${esc(o.x.id)}">${o.x.thumb?`<img src="${M.blob(o.x.thumb)}" style="width:40px;height:60px;object-fit:cover;border-radius:6px" alt="">`:''}<span style="flex:1">${esc((o.x.caption||'').slice(0,50))}</span>${(()=>{ const r=M.reach(o.x), i=M.REACH_INFO[r.tier]; return `<span class="pill ${r.tier==='viral'||r.tier==='featured'?'red':r.tier==='limited'?'warn':''}" title="${esc(i[1])}">${i[0]}</span>`; })()}<span class="small">${M.ic('eye')} ${M.fmtViews(M.viewCount(o.x.id))} · ${M.ic('heart',1)} ${o.l} · ${M.ic('chat')} ${o.c}</span></a>`).join('')}</div>`:'<div class="empty"><b>No shorts yet</b>Post your first to start growing.</div>'}
      <div class="card" style="margin-top:14px"><h3>How reach works</h3><div class="list small">${['testing','growing','viral','limited'].map(k=>`<div><b>${M.REACH_INFO[k][0]}:</b> <span class="muted">${M.REACH_INFO[k][1]}</span></div>`).join('')}</div><p class="small muted" style="margin:8px 0 0">Reach is based on likes, comments and saves per view, compared with every other short. Views count after 2 seconds of watching. Your followers always see your shorts. Developer posts are featured to everyone and labeled.</p></div>
      <div class="card" style="margin-top:14px"><h3>Creator rules</h3><ul class="small" style="margin:0;padding-left:18px"><li>Reward helpful tutorials, honest progress and quality edits.</li><li>No follow-for-follow rings, fake accounts or like trading. Rewards get removed.</li><li>No rating, mocking or posting other people without consent.</li><li>Label sponsored content. No dangerous advice or unverified medical claims.</li></ul></div></section></div>`;
  v.querySelectorAll('[data-vid]').forEach(a=>a.onclick=e=>{ e.preventDefault(); M.go('shorts', a.dataset.vid); });
  v.querySelector('#claim').onclick = () => { if(S.me.creatorWeek===wid) return; M.saveMe({creatorWeek:wid}); M.grant(60, reward, 'Creator reward'); M.render(); };
};

/* ================= PROFILE POSTS ================= */
M.wallFor = uid => (S.data.wall||[]).filter(w=>w.uid===uid && !M.hidden('w',w.id) && (uid===S.uid || w.vis!=='followers' || M.isFollowing(uid))).sort((a,b)=>b.at-a.at);
M.wallCard = w => `<article class="card" ${w.uid===S.devUid?'style="border-color:rgba(255,48,48,.5)"':''}><div class="row between">${M.userLink(w.uid)}<span class="small muted">${w.uid===S.devUid&&w.uid!==S.uid?'From the developer · ':''}${M.ago(w.at)} ago${w.vis==='followers'?' · followers':''}</span></div>
  ${w.text?`<p style="white-space:pre-wrap;margin:12px 0">${esc(w.text)}</p>`:''}${w.img?`<div style="position:relative" data-wdbl="${esc(w.id)}"><img src="${M.blob(w.img)}" alt="" style="width:100%;max-height:520px;object-fit:cover;border-radius:12px;margin:8px 0"></div>`:''}
  <div class="row small"><button class="btn ghost sm" data-wl="${esc(w.id)}" style="color:${M.liked('w-'+w.id)?'#FF3030':''}">${M.ic('heart',M.liked('w-'+w.id))} ${M.likeCount('w-'+w.id)}</button><button class="btn ghost sm" data-wc="${esc(w.id)}">${M.ic('chat')} ${S.data.comments.filter(c=>c.t==='w-'+w.id).length}</button><button class="btn ghost sm" data-ws="${esc(w.id)}">${M.ic('share')} Share</button>
  ${w.uid===S.uid||S.owner?`<button class="btn ghost sm" data-wd="${esc(w.id)}" style="margin-left:auto">${M.ic('trash')}</button>`:`<button class="btn ghost sm" data-wr="${esc(w.id)}" style="margin-left:auto">${M.ic('flag')}</button>`}</div></article>`;
M.bindWall = el => {
  const W = id => (S.data.wall||[]).find(w=>w.id===id);
  el.querySelectorAll('[data-wdbl]').forEach(d=>d.ondblclick=e=>{ const w=W(d.dataset.wdbl); M.heartBurst?.(d,e); if(!M.liked('w-'+w.id) && !S.local) M.toggleLike('w-'+w.id, w.uid); });
  el.querySelectorAll('[data-wl]').forEach(b=>b.onclick=()=>{ if(S.local) return M.toast('Sign in to like posts.'); M.toggleLike('w-'+b.dataset.wl, W(b.dataset.wl).uid); });
  el.querySelectorAll('[data-wc]').forEach(b=>b.onclick=()=>{ const w=W(b.dataset.wc); M.comments('w-'+w.id, w.uid, w.text); });
  el.querySelectorAll('[data-ws]').forEach(b=>b.onclick=()=>{ const w=W(b.dataset.ws); navigator.clipboard?.writeText(`${w.text||''}\n— @${M.name(w.uid)} on MOGGED`).then(()=>M.toast('Copied. Paste it anywhere to share.','ok'),()=>M.toast('Copy failed')); });
  el.querySelectorAll('[data-wd]').forEach(b=>b.onclick=async()=>{ if(!await M.ask('Delete post?','This can\'t be undone.','Delete')) return; const w=W(b.dataset.wd); await M.write(()=>M.doc('wall/'+w.id).delete(),'delete'); M.unupload(w.img); });
  el.querySelectorAll('[data-wr]').forEach(b=>b.onclick=()=>M.report('w', b.dataset.wr, W(b.dataset.wr).uid));
};
M.wallComposer = () => `<div class="card" style="margin-bottom:14px"><textarea id="wt" maxlength="1000" placeholder="Share an update with your followers…" style="min-height:80px"></textarea><div id="wimg"></div>
  <div class="row between" style="margin-top:10px"><div class="row"><button class="btn sm" id="wp">${M.ic('upload')} Photo</button><select id="wv" style="width:auto;min-height:36px;padding:4px 10px"><option value="public">Everyone</option><option value="followers">Followers</option></select></div><button class="btn p sm" id="wpost">Post</button></div><p class="small red" id="wm"></p></div>`;
M.bindComposer = el => {
  if(!el.querySelector('#wpost')) return; let blob=null;
  el.querySelector('#wp').onclick = async () => { const f=await M.pickFile('image/*'); if(!f) return; try{ blob=await M.downscale(f,1280); el.querySelector('#wimg').innerHTML=`<img src="${URL.createObjectURL(blob)}" style="max-height:200px;border-radius:10px;margin-top:8px" alt="">`; }catch(e){ M.toast(esc(e.message)); } };
  el.querySelector('#wpost').onclick = async () => {
    if(S.local) return M.toast('Sign in to post to your profile.');
    const text = el.querySelector('#wt').value.trim(), m = el.querySelector('#wm'); if(!text && !blob) return m.textContent='Write something or add a photo.';
    const btn = el.querySelector('#wpost'); btn.disabled=true; m.textContent='';
    if(text){ const mod = await M.moderate(text,'profile post'); if(!mod.ok){ m.textContent=mod.why||'That post isn\'t allowed.'; btn.disabled=false; return; } }
    try{ const img = blob? await M.upload(blob) : ''; await M.write(()=>M.col('wall').add({uid:S.uid, text:text.slice(0,1000), img, vis:el.querySelector('#wv').value, at:Date.now()}),'post');
      if(M.capOk('wall',3)) M.grant(15,8,'Profile post'); else M.toast('Posted','ok'); el.querySelector('#wt').value=''; el.querySelector('#wimg').innerHTML=''; blob=null; btn.disabled=false; }
    catch(e){ m.textContent=e.message||'Couldn\'t post'; btn.disabled=false; }
  };
};
}
