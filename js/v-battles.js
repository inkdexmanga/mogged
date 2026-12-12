/* MOGGED views: Mog Battles + leaderboards */
{
const S = M.S, esc = M.esc;
const B = {mode:'ranked', busy:'', tab:'play'};
const K = 32;
const BCATS = () => M.CATS.filter(c=>c[0]!=='photo');

M.battleRow = b => {
  const me = b.p1===S.uid ? 'p1' : 'p2', opp = me==='p1'? b.p2 : b.p1;
  let st = '';
  if(b.status==='done'){ const w=b.result?.winner; st = w==='draw'?'<span class="pill">Draw</span>': w===me?'<span class="pill ok">Won</span>':'<span class="pill red">Lost</span>'; }
  else if(b.status==='void') st='<span class="pill warn">Void</span>';
  else if(b.status==='open') st='<span class="pill">Searching</span>';
  else if(b.status==='challenge') st = b.target===S.uid?'<span class="pill red">Challenge</span>':'<span class="pill">Sent</span>';
  else if(b.status==='declined') st='<span class="pill">Declined</span>';
  else st='<span class="pill warn">Judging</span>';
  const d = b.result?.[me==='p1'?'d1':'d2'];
  return `<a class="li" href="#battles" data-b="${esc(b.id)}">${opp?M.av(opp,36):'<span class="av" style="--sz:36px">?</span>'}<div style="flex:1"><b>${opp?esc(M.name(opp)):(b.target?esc(M.name(b.target)):'Finding opponent')}</b><div class="small muted">${b.mode==='ranked'?'Ranked':'Casual'} · ${M.ago(b.at)} ago</div></div>${b.mode==='ranked'&&d?`<span class="small ${d>0?'red':'muted'}" style="font-weight:800">${d>0?'+':''}${d}</span>`:''}${st}</a>`;
};
document.addEventListener('click', e => { const a=e.target.closest('[data-b]'); if(a){ e.preventDefault(); M.go('battles', a.dataset.b); } });

M.views.battles = (v, param) => {
  S.live = ['battles','profiles'];
  const me = S.me;
  if(M.needCloud(v,'Mog Battles')) return;
  if(param){ const b = S.data.battles.find(x=>x.id===param); if(b){ detail(v,b); return; } }
  if(!me.adult){ v.innerHTML = M.head('Mog Battles','') + `<div class="empty"><b>Mog Battles are for adults only</b>You can still level up through challenges, Shorts and Community.</div>`; return; }
  if(!S.sample && me.battleOptIn) M.loadFaceModel().catch(()=>{});
  if(!me.battleOptIn){ optIn(v); return; }
  S.live = ['battles','profiles','tentries','votes']; M.claimTourney && setTimeout(M.claimTourney, 600);
  if(S.vsTarget && M.takeVs) setTimeout(M.takeVs, 400);
  const rk = M.rankOf(me.mmr||1000); const ends = M.seasonEnds(); const dl = Math.ceil((ends-Date.now())/864e5);
  const mine = S.data.battles.filter(b=>b.p1===S.uid||b.p2===S.uid||b.target===S.uid);
  const incoming = mine.filter(b=>b.status==='challenge'&&b.target===S.uid);
  const waiting = mine.filter(b=>(b.status==='open'&&b.p1===S.uid)||(b.status==='challenge'&&b.p1===S.uid));
  const stuck = mine.filter(b=>b.status==='judging' && Date.now()-(b.judging?.at||0)>120000);
  const done = mine.filter(b=>['done','void','declined'].includes(b.status));
  const live = Object.entries(S.profiles).filter(([id,p])=>id!==S.uid && p.adult && p.battleOptIn && Date.now()-(p.lastSeen||0) < 5*60e3);
  const searching = S.data.battles.filter(b=>b.status==='open' && b.p1!==S.uid && Date.now()-b.at<48*36e5 && !M.blocked(b.p1));
  const played = done.filter(b=>b.status==='done').length;
  v.innerHTML = M.head('Mog Battles','1v1 presentation battles judged by AI with one fixed, weighted rubric. Both photos are scored in the same call.') + `
  <section class="card glow bg-cyber" style="padding:clamp(18px,3vw,30px)">
    <div class="row between" style="align-items:flex-start">
      <div><span class="pill red">${esc(M.seasonName(M.seasonId()))} · ends in ${dl}d</span><h1 style="margin:10px 0 0;font-size:clamp(40px,7vw,64px)">${esc(rk.n)}</h1>
        <div class="muted">${M.int(me.mmr||1000)} rating · peak ${M.int(me.sPeak||me.mmr||1000)} · ${me.sWins||0}W ${me.sLosses||0}L this season</div></div>
      <div class="col" style="align-items:flex-end"><div class="stat" style="text-align:right"><b>${me.streak||0}</b><span>win streak · best ${me.bestStreak||0}</span></div></div>
    </div>
    <div class="bar silver" style="margin:16px 0 6px;height:10px"><i style="width:${rk.pct}%"></i></div>
    <div class="row between small"><span>${esc(rk.n)}</span><span class="muted">${rk.next?`${rk.next.min-(me.mmr||1000)} to ${esc(rk.next.n)}`:'Top division'}</span></div>
    <div class="row" style="margin-top:18px">
      <div class="row" role="group" aria-label="Mode">${['ranked','casual'].map(m=>`<button class="chip ${B.mode===m?'on':''}" data-mode="${m}">${m==='ranked'?'Ranked':'Casual'}</button>`).join('')}</div>
      <button class="btn p" id="rand" ${B.busy?'disabled':''}>${B.busy==='rand'?'Matching…':M.ic('battles')+' Random opponent'}</button>
      <button class="btn" id="chal" ${B.busy?'disabled':''}>Challenge a player</button>
    </div>
    <p class="small muted" style="margin:10px 0 0">${B.mode==='ranked'?'Ranked changes your season rating. Wins give coins and ranked XP.':'Casual gives XP and feedback without touching your rating.'}</p>
  </section>
  <section class="card" style="margin-top:14px"><div class="row between"><div><h3 style="margin:0">Real players only</h3><div class="small muted">Every opponent is a real MOGGED player. No bots, no fake profiles, never yourself or someone you've blocked.</div></div>
    <div class="row"><span class="pill ok">${new Set([...live.map(l=>l[0]), ...searching.filter(b=>Date.now()-b.at<30*60e3).map(b=>b.p1)]).size} online</span><span class="pill red">${searching.filter(b=>b.mode===B.mode).length} searching ${B.mode}</span></div></div>
    ${searching.length? `<div class="row" style="margin-top:12px">${searching.slice(0,10).map(b=>`<a href="#user" data-user="${esc(b.p1)}" class="row" style="gap:6px;background:var(--s1);border:1px solid var(--line);border-radius:999px;padding:4px 10px 4px 4px">${M.av(b.p1,28)}<span class="small"><b>${esc(M.name(b.p1))}</b> <span class="muted">${esc(M.rankOf(M.P(b.p1).mmr||1000).n)} · ${b.mode}</span></span></a>`).join('')}</div>` : `<p class="small muted" style="margin:10px 0 0">Nobody is in the queue right now. Join it and the next real player who searches gets matched with you, or challenge someone directly.</p>`}</section>
  ${M.tourneyCard?M.tourneyCard():''}
  ${B.busy && B.busy!=='rand'?`<div class="note" style="margin-top:14px"><div class="row"><div class="spin" style="margin:0"></div> ${esc(B.busy)}</div></div>`:''}
  ${incoming.length?`<div class="sec"><h2>Incoming challenges</h2></div><div class="list">${incoming.map(b=>`<div class="li">${M.av(b.p1,40)}<div style="flex:1"><b>${esc(M.name(b.p1))}</b> challenged you<div class="small muted">${b.mode==='ranked'?'Ranked':'Casual'} · ${M.ago(b.at)} ago</div></div><button class="btn sm" data-dec="${esc(b.id)}">Decline</button><button class="btn sm p" data-acc="${esc(b.id)}">Accept</button></div>`).join('')}</div>`:''}
  ${waiting.length||stuck.length?`<div class="sec"><h2>Waiting</h2></div><div class="list">${waiting.map(b=>`<div class="li"><div class="spin" style="margin:0"></div><div style="flex:1"><b>${b.status==='open'?'Searching for an opponent':'Waiting for '+esc(M.name(b.target))}</b><div class="small muted">${b.mode} · you'll get a notification when it's judged</div></div><button class="btn sm" data-cancel="${esc(b.id)}">Cancel</button></div>`).join('')}${stuck.map(b=>`<div class="li"><div style="flex:1"><b>Judging stalled</b><div class="small muted">vs ${esc(M.name(b.p1===S.uid?b.p2:b.p1))}</div></div><button class="btn sm p" data-judge="${esc(b.id)}">Retry judging</button></div>`).join('')}</div>`:''}
  <div class="grid g2" style="margin-top:8px">
    <section><div class="sec"><h2>Battle history</h2><span class="muted small">${played} played</span></div>
      ${done.length?`<div class="list">${done.slice(0,25).map(M.battleRow).join('')}</div>`:'<div class="empty"><b>No battles yet</b>Pick Random opponent to get matched.</div>'}</section>
    <section><div class="sec"><h2>Ranked divisions</h2></div>
      <div class="list">${M.RANKS.slice().reverse().map((r,i,arr)=>`<div class="li" style="${r.n===rk.n?'border-color:#FF3030;background:rgba(255,48,48,.08)':''}"><b style="flex:1">${esc(r.n)}</b><span class="small muted">${r.min||0}+</span></div>`).join('')}</div>
      <div class="card" style="margin-top:14px"><h3>Season rewards</h3><div class="small list">
        <div><b style="color:${M.RARITY.mythic}">#1</b> Season champion ring (animated), Season Champion title, badge and podium background, 2,000 coins</div>
        <div><b style="color:${M.RARITY.legendary}">Top 3</b> Top 3 ring and podium background, 1,000 coins</div>
        <div><b style="color:${M.RARITY.epic}">Top 10</b> Top 10 ring and title, 500 coins</div>
        <div><b>5+ ranked battles</b> Season veteran badge, plus coins based on your final rating</div>
        <p class="muted" style="margin:6px 0 0">Ratings reset to 1000 on the 1st of every month. You need 3 ranked battles to place.</p></div></div>
      <div class="card" style="margin-top:14px"><h3>How judging works</h3><p class="small muted" style="margin:0">Both photos go to Claude together with the same rubric, in random order. Each of 11 categories is scored 1–10 and weighted (skin and harmony ×1.2, jawline, symmetry, proportions and eyes ×1, chin and cheekbones ×0.8, brows, nose and lips ×0.6). Photo presentation is left out so lighting tricks don't win. Photos that are filtered, too low quality, show more than one face or look under 18 make the battle void. Each new battle photo is checked against your earlier ones so nobody can battle with someone else's face, and screenshots, model shoots and AI-made faces are rejected. The same pair earns rewards once per 24 hours, and you can earn rewards from 10 battles a day.</p></div>
    </section>
  </div>`;
  v.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{B.mode=b.dataset.mode;M.render();});
  v.querySelector('#rand').onclick = randomBattle;
  v.querySelector('#chal').onclick = pickOpponent;
  v.querySelectorAll('[data-acc]').forEach(b=>b.onclick=()=>accept(S.data.battles.find(x=>x.id===b.dataset.acc)));
  v.querySelectorAll('[data-dec]').forEach(b=>b.onclick=async()=>{ const bt=S.data.battles.find(x=>x.id===b.dataset.dec); await M.write(()=>M.doc('battles/'+bt.id).update({status:'declined'}),'decline'); M.notify(bt.p1, `${S.me.username} declined your challenge`, 'battles'); });
  v.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=async()=>{ const bt=S.data.battles.find(x=>x.id===b.dataset.cancel); const ref=M.doc('battles/'+bt.id); const l=await ref.acquire({holder:S.uid,ttlMs:5000}); if(!l.acquired) return M.toast('Someone just joined. Hang on.'); const s=await ref.get(); if(!['open','challenge'].includes(s.data()?.status)) return M.toast('Too late: an opponent joined.'); await M.write(()=>ref.delete(),'cancel'); M.unupload(bt.p1Photo); M.toast('Cancelled','ok'); });
  v.querySelectorAll('[data-judge]').forEach(b=>b.onclick=()=>judge(b.dataset.judge));
};

function optIn(v){
  v.innerHTML = M.head('Mog Battles','') + `<div class="card glow" style="max-width:720px;padding:clamp(20px,4vw,36px)"><h2>Before your first battle</h2>
   <div class="list" style="margin:14px 0">${['Battles are opt-in and adults only. You can opt out any time in Settings.','Your battle photo is shown to your opponent. It appears in battle history only if your battle history is public.','Scores rate how one photo presents. They say nothing about your worth, and lighting and angle matter.','No filters, edits or photos of other people. Misleading photos make the battle void and can get you reported.','Be decent. Mocking or harassing opponents gets accounts blocked.','No real money, ever. Coins are only for cosmetics.'].map(t=>`<div class="row" style="flex-wrap:nowrap;align-items:flex-start"><span class="red">${M.ic('check')}</span><span>${t}</span></div>`).join('')}</div>
   <button class="btn p" id="opt">I'm in</button></div>`;
  v.querySelector('#opt').onclick = () => { M.saveMe({battleOptIn:true}); M.toast('You\'re in. Good luck.','ok'); M.render(); };
}

/* photo submission with an AI eligibility pre-check */
function submitPhoto(title){
  return new Promise(resolve => {
    const box = M.modal(`<h2>${esc(title)}</h2><p class="small muted">Front-facing, even light, no filters. The AI checks the photo before it's entered.</p>
      <div id="bp" style="aspect-ratio:4/5;max-height:380px;border:2px dashed #333;border-radius:14px;display:grid;place-items:center;overflow:hidden;cursor:pointer;margin-bottom:12px"><span class="muted">Tap to choose a photo</span></div>
      <p class="small" id="bmsg"></p>
      <div class="row" style="justify-content:flex-end"><button class="btn" id="bx">Cancel</button><button class="btn p" id="bgo" disabled>Check and enter</button></div>`);
    let blob=null;
    box.querySelector('#bp').onclick = async () => { const f=await M.pickFile('image/*',true,{guide:true, title:'Battle photo'}); if(!f) return; try{ blob=await M.downscale(f,1024); box.querySelector('#bp').innerHTML=`<img src="${URL.createObjectURL(blob)}" style="width:100%;height:100%;object-fit:cover">`; box.querySelector('#bgo').disabled=false; }catch(e){ box.querySelector('#bmsg').textContent=e.message; } };
    box.querySelector('#bx').onclick = () => { M.close(); resolve(null); };
    box.querySelector('#bgo').onclick = async () => {
      const go = box.querySelector('#bgo'), msg = box.querySelector('#bmsg'); go.disabled=true; msg.className='small'; msg.textContent='Checking your photo…';
      try{
        const r = await M.analyzeFace(blob, S.me.goals||[]);
        if(!r.eligible){ msg.className='small red'; msg.textContent='Not eligible: '+(r.reason||'photo rules not met'); go.disabled=false; return; }
        if((r.quality?.score||0) < 5){ msg.className='small red'; msg.textContent=`Photo quality ${M.fmt(r.quality.score)}/10 is too low for battles (need 5+). ${r.quality.tip||''}`; go.disabled=false; return; }
        const prev = S.data.battles.filter(b=>b.status==='done' && (b.p1===S.uid||b.p2===S.uid)).sort((a,b)=>b.at-a.at)[0];
        const prevId = prev ? (prev.p1===S.uid ? prev.p1Photo : prev.p2Photo) : null;
        msg.textContent = prevId ? 'Checking it\'s really you…' : 'Checking the photo is real…';
        const chk = await M.samePerson(prevId ? await M.fetchBlob(prevId).catch(()=>blob) : blob, blob).catch(()=>({same:true}));
        if(chk.fake){ msg.className='small red'; msg.textContent='This looks like a screenshot, a model shoot or an AI-made face. Battles need a real photo of you.'; go.disabled=false; return; }
        if(prevId && !chk.same){ msg.className='small red'; msg.textContent='This doesn\'t look like the same person as your earlier battle photos. Battles must use your own face.'; go.disabled=false; return; }
        msg.textContent='Uploading…';
        const id = await M.upload(blob);
        M.close(); resolve({id, blob});
      }catch(e){ msg.className='small red'; msg.textContent=e.message||'Check failed. Try again.'; go.disabled=false; }
    };
  });
}

async function randomBattle(){
  const blocked = new Set(S.me.blocked||[]);
  const recent = new Set(S.data.battles.filter(b=>b.status==='done' && (b.p1===S.uid||b.p2===S.uid) && Date.now()-b.at<864e5).map(b=>b.p1===S.uid?b.p2:b.p1));
  const cands = S.data.battles.filter(b=>b.status==='open' && b.mode===B.mode && b.p1!==S.uid && !blocked.has(b.p1) && !M.blocked(b.p1) && Date.now()-b.at<48*36e5 && M.P(b.p1).battleOptIn)
    .sort((a,b)=>(recent.has(a.p1)-recent.has(b.p1)) || (Math.abs((M.P(a.p1).mmr||1000)-(S.me.mmr||1000)) - Math.abs((M.P(b.p1).mmr||1000)-(S.me.mmr||1000))));
  const mineOpen = S.data.battles.find(b=>b.status==='open' && b.p1===S.uid && b.mode===B.mode);
  if(mineOpen && !cands.length){ M.toast('You\'re already in the queue. We\'ll notify you when someone joins.'); return; }
  const photo = await submitPhoto(cands.length?'Your battle photo':'Your battle photo (joining the queue)');
  if(!photo) return;
  B.busy='rand'; M.render();
  try{
    for(const c of cands.slice(0,5)){
      const ref = M.doc('battles/'+c.id);
      const l = await ref.acquire({holder:S.uid, ttlMs:8000}); if(!l.acquired) continue;
      const s = await ref.get(); if(!s.exists || s.data().status!=='open') continue;
      await ref.update({p2:S.uid, p2Photo:photo.id, status:'judging', joinedAt:Date.now(), judging:{by:S.uid, at:Date.now()}});
      B.busy=''; M.render();
      await judge(c.id, photo.blob);
      return;
    }
    await M.write(()=>M.col('battles').add({mode:B.mode, kind:'random', status:'open', p1:S.uid, p1Photo:photo.id, at:Date.now(), claimed:{}}),'start a battle');
    M.toast('You\'re in the queue. You\'ll get a notification when you\'re matched and judged.','ok');
  }catch(e){ M.toast('Matchmaking failed: '+esc(e.message||e.code)); }
  B.busy=''; M.render();
}

function pickOpponent(){
  const list = Object.entries(S.profiles).filter(([id,p])=>id!==S.uid && p.adult && p.battleOptIn && !M.blocked(id) && p.privacy?.profile!=='private').sort((a,b)=>(b[1].mmr||1000)-(a[1].mmr||1000));
  const box = M.modal(`<div class="row between"><h2>Challenge a player</h2><button class="btn sm" data-close>Close</button></div>
    <input type="search" id="ps" placeholder="Search usernames" style="margin-bottom:12px">
    <div class="list" id="pl">${list.length?list.map(([id,p])=>`<div class="li" data-n="${esc(p.username.toLowerCase())}">${M.av(id,40)}<div style="flex:1"><b>${esc(p.username)}</b><div class="small muted">${esc(M.rankOf(p.mmr||1000).n)} · ${p.wins||0}W ${p.losses||0}L</div></div><button class="btn sm p" data-c="${esc(id)}">Challenge</button></div>`).join(''):'<div class="empty"><b>No one to challenge yet</b>Players appear here once they opt in to battles.</div>'}</div>`);
  box.querySelector('#ps').oninput = e => { const q=e.target.value.toLowerCase(); box.querySelectorAll('[data-n]').forEach(r=>r.hidden=!r.dataset.n.includes(q)); };
  box.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>challenge(b.dataset.c));
}
M.challenge = uid => { if(!S.me.adult||!S.me.battleOptIn){ M.go('battles'); return; } challenge(uid); };
async function challenge(uid){
  M.close();
  const photo = await submitPhoto('Your photo for the challenge'); if(!photo) return;
  await M.write(()=>M.col('battles').add({mode:B.mode, kind:'friend', status:'challenge', p1:S.uid, target:uid, p1Photo:photo.id, at:Date.now(), claimed:{}}),'send the challenge');
  M.notify(uid, `${S.me.username} challenged you to a ${B.mode} Mog Battle`, 'battles');
  M.toast('Challenge sent','ok');
}
async function accept(b){
  const photo = await submitPhoto('Your photo for this battle'); if(!photo) return;
  const ref = M.doc('battles/'+b.id);
  const l = await ref.acquire({holder:S.uid, ttlMs:8000}); if(!l.acquired) return M.toast('Busy, try again.');
  const s = await ref.get(); if(s.data()?.status!=='challenge'){ M.unupload(photo.id); return M.toast('This challenge was cancelled.'); }
  await ref.update({p2:S.uid, p2Photo:photo.id, status:'judging', joinedAt:Date.now(), judging:{by:S.uid, at:Date.now()}});
  await judge(b.id, photo.blob);
}

async function judge(id, myBlob){
  const ref = M.doc('battles/'+id);
  B.busy = 'The AI is judging both photos…'; M.render();
  try{
    const l = await ref.acquire({holder:S.uid, ttlMs:120000}); if(!l.acquired){ B.busy=''; M.render(); return M.toast('Already being judged.'); }
    const b = (await ref.get()).data();
    if(b.status==='done'||b.status==='void'){ B.busy=''; M.render(); return; }
    await ref.update({judging:{by:S.uid, at:Date.now()}});
    const [ba, bb] = await Promise.all([M.fetchBlob(b.p1Photo), (myBlob && b.p2===S.uid)? myBlob : M.fetchBlob(b.p2Photo)]);
    const out = await M.judgeBattle(ba, bb);
    const res = {notes:out.notes, season:M.seasonId(), at:Date.now()};
    const pack = r => ({eligible:r.eligible, reason:r.reason, quality:r.quality?.score||0, scores:Object.fromEntries(Object.entries(r.categories||{}).map(([k,c])=>[k,c.score])), total:0});
    res.a = pack(out.a); res.b = pack(out.b);
    const bad = [res.a,res.b].map(x=>!x.eligible || x.quality<4.5);
    if(bad[0]||bad[1]){
      res.voidReason = (bad[0]?`${M.name(b.p1)}'s photo: ${res.a.reason||'quality too low'}. `:'') + (bad[1]?`${M.name(b.p2)}'s photo: ${res.b.reason||'quality too low'}.`:'');
      await ref.update({status:'void', result:res, judgedAt:Date.now()});
    } else {
      res.a.total = Math.round(M.overall(res.a.scores,true)*100)/100; res.b.total = Math.round(M.overall(res.b.scores,true)*100)/100;
      const diff = res.a.total - res.b.total;
      res.winner = Math.abs(diff) < .05 ? 'draw' : diff>0 ? 'p1' : 'p2';
      const m1 = M.P(b.p1).mmr||1000, m2 = M.P(b.p2).mmr||1000;
      const e1 = 1/(1+10**((m2-m1)/400)); const s1 = res.winner==='p1'?1:res.winner==='draw'?.5:0;
      res.mmr1=m1; res.mmr2=m2;
      res.d1 = b.mode==='ranked' ? Math.round(K*(s1-e1)) : 0; res.d2 = -res.d1;
      /* anti-farming: the same pair is rewarded once per 24h */
      const pairDone = S.data.battles.some(x=>x.id!==id && x.status==='done' && x.result?.rewarded && Date.now()-x.at<864e5 && ((x.p1===b.p1&&x.p2===b.p2)||(x.p1===b.p2&&x.p2===b.p1)));
      res.rewarded = !pairDone;
      if(pairDone){ res.d1=0; res.d2=0; }
      await ref.update({status:'done', result:res, judgedAt:Date.now()});
    }
    const other = b.p1===S.uid? b.p2 : b.p1;
    M.notify(other, `Your Mog Battle vs ${S.me.username} has been judged`, 'battles');
    B.busy=''; M.go('battles', id);
    setTimeout(M.claimBattles, 800);
  }catch(e){
    console.warn(e); B.busy='';
    await ref.update({judging:{by:'', at:0}}).catch(()=>{});
    M.toast('Judging failed: '+esc(e.message||e.code)+'. You can retry from Mog Battles.');
    M.render();
  }
}

/* each player applies their own result to their own profile, once */
M._bt = {submitPhoto: t=>submitPhoto(t), accept: b=>accept(b), judge: id=>judge(id)};
M.claimBattles = () => {
  if(!S.me) return;
  const claimed = new Set(S.me.claimedB||[]);
  const todo = S.data.battles.filter(b=>b.status==='done' && (b.p1===S.uid||b.p2===S.uid) && !claimed.has(b.id) && !(b.claimed||{})[b.p1===S.uid?'p1':'p2']);
  if(!todo.length) return;
  let p = {...S.me}; const cur = M.seasonId(); let xp=0, coins=0;
  for(const b of todo.sort((a,c)=>(a.judgedAt||0)-(c.judgedAt||0))){
    const me = b.p1===S.uid?'p1':'p2', r = b.result; const won = r.winner===me, draw = r.winner==='draw';
    const ranked = b.mode==='ranked' && r.season===cur;
    p.wins=(p.wins||0)+(won?1:0); p.losses=(p.losses||0)+(!won&&!draw?1:0);
    p.streak = won ? (p.streak||0)+1 : draw ? (p.streak||0) : 0; p.bestStreak=Math.max(p.bestStreak||0,p.streak);
    if(ranked){ const d = r[me==='p1'?'d1':'d2']||0; p.mmr=Math.max(0,(p.mmr||1000)+d); p.sPeak=Math.max(p.sPeak||1000,p.mmr); p.sPlayed=(p.sPlayed||0)+1; p.sWins=(p.sWins||0)+(won?1:0); p.sLosses=(p.sLosses||0)+(!won&&!draw?1:0); }
    if(r.rewarded && M.capOk('battle',10)){
      if(won){ xp += ranked?50:30; coins += ranked?60:25; if(p.streak>0 && p.streak%3===0) coins+=25; }
      else if(draw){ xp+=30; coins+=10; } else { xp += ranked?20:15; }
    } else xp += 5;
    claimed.add(b.id);
    M.doc('battles/'+b.id).update({claimed:{[me]:true}}).catch(()=>{});
  }
  M.saveMe({wins:p.wins, losses:p.losses, streak:p.streak, bestStreak:p.bestStreak, mmr:p.mmr||1000, sPeak:p.sPeak||1000, sPlayed:p.sPlayed||0, sWins:p.sWins||0, sLosses:p.sLosses||0, claimedB:[...claimed].slice(-300)});
  M.completeChallenge('battle');
  M.grant(xp, coins, todo.length>1?`${todo.length} battle results`:'Battle result');
};

function detail(v, b){
  S.live = ['battles'];
  const players = [b.p1, b.p2].filter(Boolean); const amIn = players.includes(S.uid);
  const canSee = amIn || players.every(u=>M.P(u).privacy?.battles!=='private');
  if(!canSee){ v.innerHTML = `<button class="btn sm" id="bk">← Battles</button><div class="empty" style="margin-top:14px"><b>This battle is private</b></div>`; v.querySelector('#bk').onclick=()=>M.go('battles'); return; }
  const r = b.result||{}; const w = r.winner;
  const side = (uid, photo, key, d) => `<div class="card ${w===key?'glow':''}" style="text-align:center;position:relative">
    ${w===key?'<span class="pill red" style="position:absolute;top:12px;left:12px">MOGGED</span>':''}
    ${photo?`<img src="${M.blob(photo)}" alt="" style="width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:12px">`:'<div class="empty" style="aspect-ratio:4/5;display:grid;place-items:center">Waiting…</div>'}
    <div class="row" style="justify-content:center;margin-top:10px">${uid?M.userLink(uid):'<b>Opponent</b>'}</div>
    ${r[key==='p1'?'a':'b']?.total?`<div style="font-family:var(--fd);font-size:54px;line-height:1;margin-top:6px">${M.fmt(r[key==='p1'?'a':'b'].total)}</div>`:''}
    ${b.mode==='ranked'&&d?`<div class="small ${d>0?'red':'muted'}" style="font-weight:800">${d>0?'+':''}${d} rating</div>`:''}</div>`;
  const rows = BCATS().map(([k,l,wt])=>{ const a=r.a?.scores?.[k], c=r.b?.scores?.[k]; const win = a>c?'a':c>a?'b':''; return `<tr><td style="padding:8px">${esc(l)} <span class="muted small">×${wt}</span></td><td style="text-align:center;font-weight:${win==='a'?800:400};color:${win==='a'?'#FF3030':'inherit'}">${a!=null?M.fmt(a):'—'}</td><td style="width:40%"><div style="display:flex;gap:3px;align-items:center"><div style="flex:1;display:flex;justify-content:flex-end"><i style="display:block;height:8px;border-radius:4px;width:${(a||0)*10}%;background:${win==='a'?'#FF3030':'#555'}"></i></div><div style="flex:1"><i style="display:block;height:8px;border-radius:4px;width:${(c||0)*10}%;background:${win==='b'?'#FF3030':'#555'}"></i></div></div></td><td style="text-align:center;font-weight:${win==='b'?800:400};color:${win==='b'?'#FF3030':'inherit'}">${c!=null?M.fmt(c):'—'}</td></tr>`; }).join('');
  v.innerHTML = `<div class="row between" style="margin-bottom:14px"><button class="btn sm" id="bk">← Battles</button><div class="row"><span class="pill">${b.mode==='ranked'?'Ranked':'Casual'}</span><span class="small muted">${new Date(b.judgedAt||b.at).toLocaleString()}</span></div></div>
   <h1 style="text-align:center">${b.status==='done'?(w==='draw'?'Draw':`${esc(M.name(w==='p1'?b.p1:b.p2))} wins`):b.status==='void'?'Battle void':'Battle in progress'}</h1>
   ${b.status==='void'?`<p class="note" style="max-width:720px;margin:0 auto 16px">${esc(r.voidReason||'A photo didn\'t meet the rules.')} No rewards or rating change.</p>`:''}
   ${r.rewarded===false?'<p class="note" style="max-width:720px;margin:0 auto 16px">These two players already had a rewarded battle in the last 24 hours, so this one gave no rating, coins or ranked XP.</p>':''}
   <div class="grid" style="grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:12px;align-items:center">${side(b.p1,b.p1Photo,'p1',r.d1)}<div style="font-family:var(--fd);font-size:clamp(28px,5vw,48px);color:#FF3030">VS</div>${side(b.p2,b.p2Photo,'p2',r.d2)}</div>
   ${r.a?.total?`<div class="card" style="margin-top:16px"><h3>Attribute comparison</h3><div class="scroll"><table style="width:100%;border-collapse:collapse;font-size:14px;min-width:420px"><thead><tr><th style="text-align:left;padding:8px">Category</th><th>${esc(M.name(b.p1))}</th><th></th><th>${esc(M.name(b.p2))}</th></tr></thead><tbody>${rows}
     <tr style="border-top:1px solid #333"><td style="padding:10px 8px"><b>Weighted total</b></td><td style="text-align:center"><b>${M.fmt(r.a.total)}</b></td><td></td><td style="text-align:center"><b>${M.fmt(r.b.total)}</b></td></tr></tbody></table></div>
     ${r.notes?`<p class="muted small" style="margin:10px 0 0">Judge's note: ${esc(r.notes)}</p>`:''}
     <p class="small muted" style="margin:6px 0 0">Photo quality: ${M.fmt(r.a.quality)} vs ${M.fmt(r.b.quality)}. Scores rate these photos only.</p></div>`:''}
   ${amIn&&b.status==='done'?`<div class="row" style="justify-content:center;margin-top:16px">${r.winner&&b[r.winner]===S.uid?`<button class="btn p" id="shw">${M.ic('share')} Share your win</button>`:''}<button class="btn" data-vslink>${M.ic('battles')} Challenge a friend</button><a class="btn ${r.winner&&b[r.winner]===S.uid?'':'p'}" href="#analysis">Work on your scores</a>${players.length===2?`<button class="btn" id="rep">${M.ic('flag')} Report opponent's photo</button>`:''}</div>`:''}`;
  v.querySelector('#bk').onclick = () => M.go('battles');
  v.querySelector('#shw') && (v.querySelector('#shw').onclick = () => M.shareWin(b));
  v.querySelector('#rep')&&(v.querySelector('#rep').onclick=()=>{ const o=b.p1===S.uid?b.p2:b.p1; M.report('b', b.id, o); });
}

/* ================= LEADERBOARDS ================= */
const L = {tab:'season'};
M.views.leaderboards = v => {
  S.live = ['profiles','likes','videos'];
  const cur = M.seasonId();
  const ps = Object.entries(S.profiles).filter(([id,p])=>p.username && (id===S.uid || p.privacy?.profile!=='private'));
  const vidLikes = uid => S.data.videos.filter(x=>x.uid===uid).reduce((n,x)=>n+M.likeCount('v-'+x.id),0);
  const tabs = {
    season:['Season ranked', p=>p.season===cur && (p.sPlayed||0)>0 && p.battleOptIn ? (p.mmr||1000) : null, p=>`${esc(M.rankOf(p.mmr||1000).n)} · ${p.sWins||0}W ${p.sLosses||0}L`, 'rating'],
    wins:['Most wins', p=>p.wins||null, p=>`${p.losses||0} losses`, 'wins'],
    streak:['Best streaks', p=>p.bestStreak||null, p=>`current ${p.streak||0}`, 'streak'],
    improved:['Most improved', p=>p.privacy?.progress==='public' && p.improved>0 ? p.improved : null, ()=>'presentation score gain', 'points'],
    creators:['Top creators', (p,id)=>{ const n=(p.counts?.videos||0)*10+vidLikes(id); return n||null; }, (p,id)=>`${p.counts?.videos||0} shorts · ${vidLikes(id)} likes`, 'score'],
    helpful:['Most helpful', (p,id)=>M.helpfulOf(id)||null, p=>`${p.counts?.posts||0} posts · ${p.counts?.reviews||0} reviews`, 'helpful likes'],
    level:['Highest level', p=>p.xp?M.levelOf(p.xp).level:null, p=>`${M.int(p.xp)} XP`, 'level']
  };
  const [title, val, sub, unit] = tabs[L.tab] || tabs.season;
  const rows = ps.map(([id,p])=>({id,p,v:val(p,id)})).filter(r=>r.v!=null).sort((a,b)=>b.v-a.v).slice(0,100);
  const myIdx = rows.findIndex(r=>r.id===S.uid);
  const past = Object.keys(S.me.history||{}).sort().reverse();
  const pod = rows.slice(0,3);
  v.innerHTML = M.head('Leaderboards', `${esc(M.seasonName(cur))} season · ratings reset on the 1st.`) + `
  <div class="tabs" style="margin-bottom:18px">${Object.entries(tabs).map(([k,[l]])=>`<button class="chip ${L.tab===k?'on':''}" data-l="${k}">${l}</button>`).join('')}<button class="chip ${L.tab==='past'?'on':''}" data-l="past">My past seasons</button></div>
  ${L.tab==='past' ? (past.length? `<div class="list">${past.map(s=>{ const h=S.me.history[s]; return `<div class="li"><b style="flex:1">${esc(M.seasonName(s))}</b><span class="small muted">${esc(h.tier)} · ${M.int(h.mmr)} · ${h.wins}W ${h.losses}L</span>${h.place?`<span class="pill red">#${h.place}</span>`:''}</div>`; }).join('')}</div>` : '<div class="empty"><b>No finished seasons yet</b>Your results show here after each monthly reset.</div>') : `
  ${pod.length? `<div class="grid" style="grid-template-columns:repeat(${pod.length},minmax(0,1fr));gap:12px;align-items:end;max-width:760px;margin:0 auto 20px">${[pod[1],pod[0],pod[2]].filter(Boolean).map(r=>{ const pl=rows.indexOf(r)+1; return `<div class="card ${pl===1?'glow':''}" style="text-align:center;padding:${pl===1?'24px 12px':'16px 12px'}"><div style="font-family:var(--fd);font-size:${pl===1?44:32}px;color:${pl===1?'#FF3030':pl===2?'#d9dde3':'#a87'}">#${pl}</div><div style="display:flex;justify-content:center;margin:8px 0">${M.av(r.id,pl===1?80:60)}</div><a href="#user" data-user="${esc(r.id)}">${M.nm(r.id)}</a><div style="font-family:var(--fd);font-size:26px">${M.int(r.v)}</div><div class="small muted">${unit}</div></div>`; }).join('')}</div>`:''}
  ${rows.length? `<div class="list">${rows.map((r,i)=>`<div class="li" style="${r.id===S.uid?'border-color:#FF3030;background:rgba(255,48,48,.08)':''}"><b style="width:34px;font-family:var(--fd);font-size:20px;color:${i<3?'#FF3030':'#777'}">${i+1}</b>${M.userLink(r.id)}<span class="small muted" style="flex:1;text-align:right">${sub(r.p,r.id)}</span><b style="min-width:60px;text-align:right">${typeof r.v==='number'&&r.v%1?M.fmt(r.v):M.int(r.v)}</b></div>`).join('')}</div>${myIdx<0?'<p class="small muted" style="margin-top:10px">You\'re not on this board yet.</p>':''}`
  : `<div class="empty"><b>Nobody here yet</b>${L.tab==='season'?'Play a ranked battle to claim the top spot.':'Be the first.'}</div>`}`}`;
  v.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{L.tab=b.dataset.l;M.render();});
};
}
