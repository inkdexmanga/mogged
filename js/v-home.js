/* MOGGED views: onboarding, home, create */
{
const S = M.S, esc = M.esc;

/* ---------- onboarding ---------- */
let ob = {step:0, username:'', avatarBlob:null, adult:null, goals:[], interests:[]};
M.views.onboard = v => {
  const steps = ['Welcome','Rules','Username','Photo','Age','Goals'];
  const dots = steps.map((s,i)=>`<span class="pill ${i===ob.step?'red':''}">${i+1}. ${s}</span>`).join('');
  let body = '';
  if(ob.step===0) body = `
    <h1 style="font-size:clamp(44px,9vw,84px)">Rate. Improve.<br>Compete. <span class="red">Mog.</span></h1>
    <p class="muted" style="font-size:18px;max-width:560px">Your glow-up, planned and tracked. Get AI tips built around you, safe routines that actually work, a community that posts real progress, and ranked battles if you want to compete. Your photos stay private unless you share them.</p>
    <div class="grid g3" style="margin:22px 0">
      ${[['Your blueprint','A quick questionnaire turns into AI tips, hairstyles for your hair type, and routines for your jaw, eyes, skin and body.'],['Weekly check-ins','Photos from every angle on a 30, 60 and 90-day timeline, so you can actually see your progress.'],['Mog Battles','Opt-in and adults only. Real players, AI judging, ranked monthly seasons with exclusive rings.']].map(([t,d])=>`<div class="card"><h3>${t}</h3><p class="muted small" style="margin:0">${d}</p></div>`).join('')}
    </div>
    ${S.local?'<p class="note" style="margin-bottom:14px">You\'re playing on this device. Your progress saves in this browser until you sign in.</p>':''}<button class="btn p" id="obNext">Get started</button>`;
  if(ob.step===1) body = `<h2>Rules and agreements</h2><p class="muted">Read these before you start.</p>${M.rulesHTML()}<div class="row" style="margin-top:16px"><button class="btn" id="obBack">Back</button><button class="btn p" id="obNext">I understand</button></div>`;
  if(ob.step===2) body = `<h2>Pick a username</h2><p class="muted">3–18 characters: letters, numbers and underscores. This is how people see you.</p>
    <label class="f">Username<input type="text" id="obName" maxlength="18" value="${esc(ob.username)}" autocomplete="off" placeholder="e.g. jawline_jay"></label>
    <p class="small red" id="obErr"></p><div class="row"><button class="btn" id="obBack">Back</button><button class="btn p" id="obNext">Continue</button></div>`;
  if(ob.step===3) body = `<h2>Profile picture</h2><p class="muted">Optional. Anyone on MOGGED can see your profile picture. It isn't used for battles or scored.</p>
    <div class="row" style="gap:18px;margin:16px 0"><span class="av" style="--sz:96px" id="obAv">${ob.avatarBlob?`<img src="${URL.createObjectURL(ob.avatarBlob)}" alt="">`:esc((ob.username[0]||'?').toUpperCase())}</span><button class="btn" id="obPick">${M.ic('upload')} Choose photo</button></div>
    <div class="row"><button class="btn" id="obBack">Back</button><button class="btn p" id="obNext">${ob.avatarBlob?'Continue':'Skip for now'}</button></div>`;
  if(ob.step===4) body = `<h2>How old are you?</h2><p class="muted">Face scoring and Mog Battles are for adults only. If you're under 18 you can still use glow-up habits, challenges, Shorts, Shop and Community.</p>
    <div class="grid g2" style="margin:16px 0"><button class="card btn ${ob.adult===true?'p':''}" style="height:auto;padding:20px" data-age="1">I'm 18 or older</button><button class="card btn ${ob.adult===false?'p':''}" style="height:auto;padding:20px" data-age="0">I'm under 18</button></div>
    <div class="row"><button class="btn" id="obBack">Back</button><button class="btn p" id="obNext" ${ob.adult===null?'disabled':''}>Continue</button></div>`;
  if(ob.step===5) body = `<h2>What are you working on?</h2><p class="muted">Pick your goals. They shape your plan, tips and recommended content.</p>
    <div class="row" style="margin:16px 0">${M.GOALS.map(g=>`<button class="chip ${ob.goals.includes(g)?'on':''}" data-goal="${esc(g)}">${esc(g)}</button>`).join('')}</div>
    <p class="small red" id="obErr"></p>
    <div class="row"><button class="btn" id="obBack">Back</button><button class="btn p" id="obDone">Enter MOGGED</button></div>`;
  v.innerHTML = `<div style="max-width:760px;margin:0 auto"><div class="row" style="margin-bottom:26px">${dots}</div><div class="card glow" style="padding:clamp(20px,4vw,40px)">${body}</div>
   </div>`;
  const $ = s => v.querySelector(s);
  $('#obBack')&&($('#obBack').onclick=()=>{ob.step--;M.render();});
  $('#obPick')&&($('#obPick').onclick=async()=>{ const f=await M.pickFile('image/*', true, {title:'Profile photo'}); if(!f) return; try{ ob.avatarBlob=await M.downscale(f,512); M.render(); }catch(e){ M.toast(esc(e.message)); } });
  v.querySelectorAll('[data-age]').forEach(b=>b.onclick=()=>{ob.adult=b.dataset.age==='1';M.render();});
  v.querySelectorAll('[data-goal]').forEach(b=>b.onclick=()=>{ const g=b.dataset.goal; ob.goals=ob.goals.includes(g)?ob.goals.filter(x=>x!==g):[...ob.goals,g]; b.classList.toggle('on'); });
  $('#obNext')&&($('#obNext').onclick=async()=>{
    if(ob.step===2){
      const n = $('#obName').value.trim(); ob.username=n;
      if(!/^[A-Za-z0-9_]{3,18}$/.test(n)){ $('#obErr').textContent='Use 3–18 letters, numbers or underscores.'; return; }
      $('#obNext').disabled=true; $('#obErr').textContent='Checking…';
      const ok = S.local ? true : await claimName(n);
      if(!ok){ $('#obErr').textContent='That username is taken. Try another.'; $('#obNext').disabled=false; return; }
    }
    ob.step++; M.render();
  });
  $('#obDone')&&($('#obDone').onclick=async()=>{
    if(!ob.goals.length){ $('#obErr').textContent='Pick at least one goal.'; return; }
    $('#obDone').disabled=true; $('#obDone').textContent='Setting up…';
    try{
      let avatar = ''; if(ob.avatarBlob){ try{ avatar = await M.upload(ob.avatarBlob); }catch(e){ M.toast(esc(e.message)); } }
      const invitedBy = await M.resolveRef(); const bonus = invitedBy ? M.NEW_USER_BONUS : 0;
      const prof = {username:ob.username, avatar, bio:'', goals:ob.goals, adult:ob.adult, xp:0, coins:250+bonus, earned:250+bonus, invitedBy: invitedBy||null, mmr:1000, season:M.seasonId(), sWins:0, sLosses:0, sPlayed:0, sPeak:1000, wins:0, losses:0, streak:0, bestStreak:0, inventory:[], equip:{frame:'',bg:'',name:'',title:'',badges:[]}, achievements:[], privacy:{profile:'public',progress:'private',battles:'public',videos:'public'}, battleOptIn:false, agreedAt:Date.now(), tradeOpen:true, loginDay:M.today(), loginStreak:1, counts:{videos:0,reviews:0,posts:0,helpful:0}, saved:{videos:[],products:[]}, topics:[], blocked:[], createdAt:Date.now()};
      await M.write(()=>M.doc('profiles/'+S.uid).set(prof),'create your profile');
      S.me = prof; M.paintChrome();
      M.clearRef(); M.toast(`Welcome to MOGGED. <span class="coin">${250+bonus}</span> starter coins${bonus?' (invite bonus included)':''}`,'ok');
      if(M.firstRun) M.firstRun(); else { location.hash='home'; M.render(); }
    }catch(e){ $('#obDone').disabled=false; $('#obDone').textContent='Enter MOGGED'; }
  });
};
async function claimName(n){
  const ref = M.doc('usernames/'+n.toLowerCase());
  try{
    const l = await ref.acquire({holder:S.uid, ttlMs:5000});
    if(!l.acquired) return false;
    const s = await ref.get();
    if(s.exists && s.data().uid && s.data().uid!==S.uid) return false;
    await ref.set({uid:S.uid, at:Date.now()});
    return true;
  }catch(e){ M.toast('Couldn\'t reserve the name: '+esc(e.message||e.code)); return false; }
}
M.claimName = claimName;

/* ---------- getting started checklist (shown until done) ---------- */
M.startCard = () => {
  const me = S.me, pending = S.data.battles.filter(b=>b.status==='challenge' && b.target===S.uid).length;
  const steps = [
    ['Take your first angle check-in', M.checkins?.().length>0, 'data-ci-start', ''],
    ['Answer the blueprint questionnaire', !!S.priv.find(x=>x.id==='quiz'), 'data-quiz', ''],
    ...(me.adult?[['Run an AI scan', S.priv.some(x=>x.kind==='analysis'), '', '#analysis']]:[]),
    ['Finish a workout', (S.priv.find(x=>x.id==='workouts')?.log||[]).length>0, '', '#workouts'],
    ...(me.adult&&!S.local?[['Opt in to Mog Battles', !!me.battleOptIn, '', '#battles']]:[]),
    ...(!S.local?[['Post a short or profile update', S.data.videos.some(v=>v.uid===S.uid)||(S.data.wall||[]).some(w=>w.uid===S.uid), '', '#create']]:[])];
  const done = steps.filter(x=>x[1]).length;
  if(me.startDone || done===steps.length && me.startDone){ return quick(pending); }
  return `<section class="card" style="margin-top:16px"><div class="row between"><div><h3 style="margin:0">Getting started</h3><div class="small muted">${done}/${steps.length} done · finish all for <span class="coin">150</span> + 100 XP</div></div>${done===steps.length?'<button class="btn p" id="gsClaim">Claim reward</button>':''}</div>
    <div class="bar" style="margin:12px 0"><i style="width:${done/steps.length*100}%"></i></div>
    <div class="grid g2" style="gap:8px">${steps.map(([l,ok,attr,href])=>ok? `<div class="li" style="opacity:.55"><span class="red">${M.ic('check')}</span><span style="flex:1;text-decoration:line-through">${l}</span></div>`
      : href? `<a class="li" href="${href}"><span class="muted" style="width:20px;height:20px;border:2px solid #444;border-radius:50%;flex:none"></span><span style="flex:1">${l}</span><span class="red">→</span></a>`
      : `<button class="li" ${attr} style="cursor:pointer;text-align:left"><span class="muted" style="width:20px;height:20px;border:2px solid #444;border-radius:50%;flex:none"></span><span style="flex:1">${l}</span><span class="red">→</span></button>`).join('')}</div></section>`;
};
const quick = pending => `<div class="grid g4" style="margin-top:16px">
    ${[['glowup','Check-ins','Your angle timeline'],['battles','Mog Battle',pending?`${pending} challenge${pending>1?'s':''} waiting`:'Find an opponent'],['workouts','Workouts','Your blueprint & routines'],['shorts','Shorts','What everyone\'s posting']].map(([r,t,sub])=>`<a href="#${r}" class="card" style="display:flex;gap:12px;align-items:center"><span style="color:var(--red)">${M.ic(r==='shorts'?'shorts':r==='workouts'?'workouts':r)}</span><span><b>${t}</b><br><span class="small muted">${esc(sub)}</span></span></a>`).join('')}
  </div>`;

/* ---------- home ---------- */
M.views.home = v => {
  M.claimInvites && setTimeout(M.claimInvites, 400);
  { const pc = M.pendingCrew && M.pendingCrew(); if(pc && !S.local){ setTimeout(()=>M.go('crews', pc), 300); } }
  if(M.pendingVs && M.pendingVs() && !S.local) setTimeout(()=>M.resolveVs(), 300);
  S.live = ['profiles','battles','videos','priv','notes','wall','likes','stories'];
  const me = S.me, lv = M.levelOf(me.xp||0), rk = M.rankOf(me.mmr||1000);
  const ends = M.seasonEnds(); const daysLeft = Math.ceil((ends-Date.now())/864e5);
  const set = M.dailySet(), d = M.daily();
  const lastA = S.priv.filter(x=>x.kind==='analysis').sort((a,b)=>b.at-a.at)[0];
  const firstA = S.priv.filter(x=>x.kind==='analysis').sort((a,b)=>a.at-b.at)[0];
  const myB = S.data.battles.filter(b=>(b.p1===S.uid||b.p2===S.uid)).slice(0,4);
  const pending = S.data.battles.filter(b=>b.status==='challenge' && b.target===S.uid).length;
  const vids = S.data.videos.filter(x=>!M.hidden('v',x.id)&&!M.blocked(x.uid)&&x.vis!=='followers'&&(x.uid===S.uid||M.visible(x.uid,'videos'))&&(x.uid===S.uid||M.isFollowing(x.uid)||M.inAudience(x))).map(x=>({x,r:M.reach(x)})).sort((a,b)=>(b.r.tier==='featured')-(a.r.tier==='featured') || b.r.eng-a.r.eng || b.x.at-a.x.at).slice(0,6).map(o=>o.x);
  const bg = me.equip?.bg || 'bg-dark';
  v.innerHTML = `${M.storyBar()}${M.onlineBar?M.onlineBar():''}
  <section class="card glow ${esc(bg)}" style="padding:clamp(20px,4vw,36px);position:relative;overflow:hidden">
    <div class="row between" style="align-items:flex-start">
      <div class="row" style="gap:18px;flex-wrap:nowrap">${M.av(S.uid,84)}
        <div><div class="small muted">Welcome back</div><h1 style="margin:0">${M.nm(S.uid)}</h1><div class="row" style="margin-top:6px">${M.title(S.uid)} ${M.badges(S.uid)}</div></div></div>
      <div class="col seasonbox" style="align-items:flex-end;gap:4px"><span class="pill red">${esc(M.seasonName(M.seasonId()))} season</span><span class="small muted">Ends in ${daysLeft} day${daysLeft===1?'':'s'}</span></div>
    </div>
    <div class="grid g4" style="margin-top:24px">
      <div class="stat"><b>${lv.level}</b><span>Level · ${lv.into}/${lv.need} XP</span><div class="bar" style="margin-top:8px"><i style="width:${lv.pct}%"></i></div></div>
      <div class="stat"><b>${esc(rk.n)}</b><span>${M.int(me.mmr||1000)} rating${rk.next?` · ${rk.next.min-(me.mmr||1000)} to ${esc(rk.next.n)}`:''}</span><div class="bar silver" style="margin-top:8px"><i style="width:${rk.pct}%"></i></div></div>
      <div class="stat"><b>${me.wins||0}<span style="font-size:18px;color:var(--mut)"> / ${me.losses||0}</span></b><span>Wins / losses · streak ${me.streak||0}</span></div>
      <div class="stat"><b class="coin" style="font-size:30px">${M.int(me.coins)}</b><span>Mog coins</span></div>
    </div>
  </section>

  ${(S.me.startDone || M.checkins?.().length) ? M.ciBanner() : ''}
  ${M.startCard()}
  ${M.recapCard()}
  ${M.pushCard?M.pushCard():''}
  ${M.installCard?M.installCard():''}
  ${M.spotlight?M.spotlight():''}
  ${M.challengeCard?M.challengeCard():''}
  ${M.inviteCard?M.inviteCard():''}

  <div class="grid g2" style="margin-top:8px">
    <section>
      <div class="sec"><h2>Daily challenges</h2><span class="pill">${M.ic('fire')} ${me.dailyStreak||0}-day streak</span></div>
      <div class="list">${set.map(c=>{ const done=d.done.includes(c.id); return `<div class="li" style="${done?'opacity:.6':''}">
        <button class="btn sm ${done?'p':''}" data-ch="${c.id}" ${done||c.auto?'disabled':''} aria-label="Mark done" style="width:40px;padding:0">${done?M.ic('check'):''}</button>
        <div style="flex:1"><b>${esc(c.l)}</b><div class="small muted">+${c.xp} XP · <span class="coin">${c.c}</span>${c.auto&&!done?' · completes when you do it':''}</div></div>
        ${c.auto&&!done?`<a class="btn sm" href="#${({progress:'glowup',tip:'community',review:'shop',battle:'battles'})[c.id]}">Go</a>`:''}</div>`; }).join('')}</div>
      <p class="small muted" style="margin-top:8px">Finish all four for a bonus. Challenges reset at midnight your time.</p>
    </section>
    <section>
      <div class="sec"><h2>Your glow-up</h2><a href="#glowup" class="small red">Open tracker</a></div>
      ${(()=>{ const b=S.priv.find(x=>x.id==='blueprint'); if(!b) return ''; const tip=b.areas[(new Date().getDate())%b.areas.length]; const pid=b.programs?.[0]; const pr=pid&&M.prog?M.prog(pid):null;
        return `<div class="card glow" style="margin-bottom:12px"><div class="small muted">Today's focus · ${esc(b.headline)}</div><h3 style="margin:6px 0">${esc(tip.area)}</h3><p class="small" style="margin:0 0 10px">${esc(tip.tips[0]||tip.now)}</p>${pr?`<button class="btn p sm" data-prog="${esc(pid)}">Start ${esc(pr.name)}</button>`:''}</div>`; })()}
      ${lastA? `<div class="card"><div class="row between"><div><div class="small muted">Latest presentation score</div><div style="font-family:var(--fd);font-size:56px;line-height:1">${M.fmt(lastA.overall)}</div></div>
        ${firstA && firstA.id!==lastA.id? `<div class="col" style="align-items:flex-end"><span class="pill ${lastA.overall>=firstA.overall?'ok':'warn'}">${lastA.overall>=firstA.overall?'+':''}${M.fmt(lastA.overall-firstA.overall)} since ${new Date(firstA.at).toLocaleDateString()}</span></div>`:''}</div>
        <div class="row" style="margin-top:10px">${(lastA.strongest||[]).map(k=>`<span class="pill red">${esc(M.catName(k))}</span>`).join('')}</div></div>`
       : `<div class="empty"><b>No analysis yet</b>${me.adult?'Run your first AI analysis to see your strengths and get a plan.':'Track routines and habits in the Glow-Up tracker.'}<div style="margin-top:12px"><a class="btn p" href="#${me.adult?'analysis':'glowup'}">${me.adult?'Start analysis':'Open tracker'}</a></div></div>`}
      <div class="sec"><h2>Recent battles</h2><a href="#battles" class="small red">All battles</a></div>
      ${myB.length? `<div class="list">${myB.map(M.battleRow).join('')}</div>` : `<div class="empty"><b>No battles yet</b>${me.adult?'Opt in and play your first ranked battle.':'Mog Battles are for adults.'}</div>`}
    </section>
  </div>

  ${(()=>{ const fw = (S.data.wall||[]).filter(w=>(w.uid===S.uid||M.isFollowing(w.uid)||(w.uid===S.devUid&&w.vis!=='followers')) && !M.blocked(w.uid) && !M.hidden('w',w.id) && (w.vis!=='followers'||w.uid===S.uid||M.isFollowing(w.uid))).slice(0,4); return fw.length? `<div class="sec"><h2>Your feed</h2><a href="#profile" class="small red">Post an update</a></div><div class="grid g2" id="hwall">${fw.map(M.wallCard).join('')}</div>` : ''; })()}
  <div class="sec"><h2>Trending on Mog Shorts</h2><a href="#shorts" class="small red">Watch</a></div>
  ${vids.length? `<div class="grid g4">${vids.map(x=>`<a href="#shorts" data-vid="${esc(x.id)}" class="card" style="padding:0;overflow:hidden;aspect-ratio:9/14;position:relative">${x.thumb?`<img src="${M.blob(x.thumb)}" alt="" style="width:100%;height:100%;object-fit:cover">`:''}<div style="position:absolute;inset:auto 0 0 0;padding:10px;background:linear-gradient(transparent,#000d)"><b class="small">${esc((x.caption||'').slice(0,60))}</b><div class="small muted">${esc(M.name(x.uid))} · ${M.fmtViews(M.viewCount(x.id))} views · ${M.likeCount('v-'+x.id)} likes</div></div></a>`).join('')}</div>`
   : `<div class="empty"><b>No shorts yet</b>Be the first to post a glow-up, tip or fit check.<div style="margin-top:12px"><a class="btn p" href="#create">Post a short</a></div></div>`}
  `;
  v.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>M.completeChallenge(b.dataset.ch));
  v.querySelectorAll('[data-prog]').forEach(b=>b.onclick=()=>M.startProgram(b.dataset.prog));
  v.querySelectorAll('[data-quiz]').forEach(b=>b.onclick=M.openQuiz);
  v.querySelector('#gsClaim')&&(v.querySelector('#gsClaim').onclick=()=>{ if(S.me.startDone) return; M.saveMe({startDone:true}); M.grant(100,150,'Getting started complete'); M.render(); });
  M.bindWall(v);
  v.querySelectorAll('[data-vid]').forEach(a=>a.onclick=e=>{ e.preventDefault(); M.go('shorts', a.dataset.vid); });
};

/* ---------- create hub ---------- */
M.views.create = v => {
  S.live = [];
  const adult = S.me.adult;
  const opts = [
    ['shorts-up','Upload a short','Glow-up journey, tip, hairstyle, fit or gym video.','shorts'],
    ['wall','Profile post','Share an update or photo with your followers.','profile'],
    ['progress','Angle check-in','Photos from every angle for your glow-up timeline.','glowup'],
    ...(adult?[['analysis','New AI analysis','Get a fresh 12-category breakdown.','analysis'],['battle','Start a Mog Battle','Ranked or casual 1v1.','battles']]:[]),
    ['post','Community post','Share a tip or ask a question.','community'],
    ['product','Add a product','Recommend something that helped your glow-up.','shop']];
  v.innerHTML = M.head('Create','What do you want to make?') + `<div class="grid g3">${opts.map(([k,t,d,i])=>`<button class="card" style="text-align:left;cursor:pointer" data-k="${k}"><span style="color:var(--red)">${M.ic(i)}</span><h3 style="margin-top:10px">${t}</h3><p class="muted small" style="margin:0">${d}</p></button>`).join('')}</div>`;
  v.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{ const k=b.dataset.k;
    if(k==='shorts-up') M.uploadShort(); else if(k==='wall') M.go('profile'); else if(k==='workout') M.go('workouts'); else if(k==='progress') M.go('glowup','add'); else if(k==='analysis') M.go('analysis'); else if(k==='battle') M.go('battles'); else if(k==='post') M.go('community','new'); else if(k==='product') M.go('shop','new'); });
};
}
