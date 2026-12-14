/* MOGGED boot: account (cloud) or device save, live subscriptions, season rollover */
{
const S = M.S;
M.paintNav();
const msg = t => { const e=M.$('#bootmsg'); if(e) e.textContent=t; };
const fail = (title, body) => { M.$('#view').innerHTML = `<div class="boot"><div class="boot-logo">MOGGED<span>.</span></div><h2>${M.esc(title)}</h2><p class="muted" style="max-width:520px">${M.esc(body)}</p></div>`; };

S.data = {battles:[], videos:[], products:[], reviews:[], posts:[], comments:[], verified:[], wall:[], trades:[], tentries:[], votes:[], polls:[], pvotes:[], crews:[]};
Object.assign(S, {follows:S.follows||[], likes:S.likes||[], flags:S.flags||[], bans:S.bans||[], notes:S.notes||[], stories:S.stories||[], views:S.views||{}, dms:S.dms||[], limited:S.limited||{}});
let rt = null;
M.changed = kind => {
  if(!S.ready) return;
  M.paintChrome();
  if(kind==='trades') M.settleTrades?.();
  if(!(S.live||[]).includes(kind)) return;
  const a = document.activeElement;
  if(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
  if(!M.$('#modal').hidden) return;
  if(S.route==='shorts') return;
  clearTimeout(rt); rt = setTimeout(()=>M.render(), 250);
};
const sub = (q, apply, kind) => q.onSnapshot(snap => { apply(snap.docs.map(d=>({id:d.id, ...d.data()}))); M.changed(kind); }, e => console.warn(kind, e));

/* choose where data lives */
async function start(){
  const cl = window.claude?.use ? window.claude : null;
  const slow = setTimeout(()=>msg('Still connecting. If this keeps going, reload the page.'), 10000);
  let db=null, user=null, assets=null, sample=null;
  if(cl) [db,user,assets,sample] = await Promise.all(['db','user','assets','sample'].map(n=>cl.use(n).catch(()=>null)));
  S.sample = sample;
  let uid = null, canWrite = false;
  if(db && user){ uid = await user.id(); const cw = await user.can('data.write').catch(()=>null); canWrite = cw !== false; }
  clearTimeout(slow);
  if(db && user && uid && canWrite){ Object.assign(S,{db,user,assets,uid,local:false}); S.owner = await user.isOwner().catch(()=>false); return cloud(); }
  /* can't save to the shared app: offer a save on this device */
  const why = M.SA ? 'You\'re not logged in.' : !cl ? 'MOGGED isn\'t connected to claude.ai here.' : (!db||!uid) ? 'You\'re not signed in to claude.ai.' : 'You can view MOGGED but your access doesn\'t allow saving. The owner can make you a Contributor.';
  if(!M.storageOk()) return fail('Can\'t save on this device', why+' This browser also blocks local storage, so progress can\'t be saved here.');
  if(M.deviceSave() || window.MOGGED_DEVICE) return device();
  M.$('#view').innerHTML = `<div style="max-width:620px;margin:6vh auto 0"><div class="boot-logo" style="text-align:center">MOGGED<span>.</span></div>
    <div class="card glow" style="margin-top:20px"><h2>Play on this device</h2><p class="muted">${M.esc(why)}</p>
    <p>You can still use MOGGED with your progress saved <b>on this device only</b>: AI plans and analysis where available, workouts, habits, your glow-up timeline and cosmetics. Battles, Shorts, Shop and Community need an account so other people can see your posts.</p>
    <p class="small muted">${M.SA?'To keep progress across devices, create a free account and move this device save into it from Settings.':'To keep progress across devices, sign in to claude.ai (that\'s your MOGGED account) and you can move this device save into it from Settings.'}</p>
    <button class="btn p" id="dev">Continue on this device</button></div></div>`;
  M.$('#dev').onclick = device;
}

async function device(){
  const L = M.makeLocalDB(); await M.loadLocalBlobs();
  Object.assign(S, {db:L.db, user:null, assets:M.localAssets, uid:L.uid, local:true, owner:false, localDB:L});
  S.me = (await L.db.doc('profiles/'+L.uid).get()).data() || null;
  attach(true);
}
function cloud(){ msg('Loading your profile…'); attach(false); }

function attach(local){
  let gotMe = false;
  const slow = setTimeout(()=>{ if(!gotMe) fail('Couldn\'t load MOGGED','The database didn\'t answer. Reload the page to try again.'); }, 20000);
  M.col('profiles').limit(1000).onSnapshot(snap => {
    const map = {}; snap.docs.forEach(d=>map[d.id]=d.data()); S.profiles = map;
    if(map[S.uid]) S.me = map[S.uid];
    // saved copy from last visit: draw the app right away; side effects wait for the live data
    if(snap.metadata.fromCache && !gotMe && !S.ready && S.me?.username){ S.ready = true; S.warm = true; M.paintChrome(); M.render(); }
    if(!snap.metadata.fromCache && !gotMe){ gotMe = true; clearTimeout(slow); S.warm = false; ready(); }
    M.changed('profiles');
  }, e => { clearTimeout(slow); fail('Couldn\'t load MOGGED', 'The database didn\'t answer. Reload the page to try again.'); });
  M.myCol().limit(1000).onSnapshot(snap => { S.priv = snap.docs.map(d=>({id:d.id,...d.data()})); M.changed('priv'); }, e=>console.warn(e));
  sub(M.col('follows').limit(1000), l=>S.follows=l, 'follows');
  sub(M.col('flags').limit(1000), l=>S.flags=l, 'flags');
  sub(M.col('bans').limit(1000), l=>S.bans=l, 'bans');
  sub(M.col('polls').orderBy('at','desc').limit(300), l=>S.data.polls=l, 'polls');
  sub(M.col('crews').limit(1000), l=>S.data.crews=l, 'crews');
  // bigger feeds start a moment later so your profile and Home load first
  setTimeout(()=>{
    sub(M.col('likes').limit(1000), l=>S.likes=l, 'likes');
    sub(M.col('tentries').limit(2000), l=>S.data.tentries=l, 'tentries');
    sub(M.col('votes').limit(4000), l=>S.data.votes=l, 'votes');
    sub(M.col('pollvotes').limit(5000), l=>S.data.pvotes=l, 'pvotes');
    sub(M.col('products').orderBy('at','desc').limit(500), l=>S.data.products=l, 'products');
    sub(M.col('reviews').limit(1000), l=>S.data.reviews=l, 'reviews');
    sub(M.col('comments').orderBy('at','desc').limit(1000), l=>S.data.comments=l, 'comments');
  }, local?0:700);
  sub(M.col('notifications').where('to','==',S.uid).limit(200), l=>S.notes=l, 'notes');
  sub(M.col('battles').orderBy('at','desc').limit(500), l=>S.data.battles=l, 'battles');
  sub(M.col('videos').orderBy('at','desc').limit(300), l=>S.data.videos=l, 'videos');
  sub(M.col('posts').orderBy('at','desc').limit(300), l=>S.data.posts=l, 'posts');
  sub(M.col('verified').limit(500), l=>{ S.data.verified=l; S.devUid = l.find(x=>x.id==='dev')?.uid || null; S.firstUids = l.find(x=>x.id==='first')?.uids || []; }, 'profiles');
  sub(M.col('wall').orderBy('at','desc').limit(400), l=>S.data.wall=l, 'wall');
  if(!local){ let cleaned=false; sub(M.col('stories').where('at','>',Date.now()-864e5*2).limit(400), l=>{ S.stories=l; if(!cleaned && S.ready){ cleaned=true; M.cleanStories?.(); } }, 'stories'); }
  sub(M.col('limited').limit(50), l=>{ S.limited = Object.fromEntries(l.map(x=>[x.id,x])); }, 'trades');
  if(!local){
    let a=[], b=[]; const merge = () => { S.data.trades = [...a, ...b.filter(t=>!a.some(x=>x.id===t.id))]; };
    sub(M.col('trades').where('from','==',S.uid).limit(200), l=>{ a=l; merge(); }, 'trades');
    sub(M.col('trades').where('to','==',S.uid).limit(200), l=>{ b=l; merge(); }, 'trades');
    let da=[], dbb=[]; const dm = () => { S.dms = [...da, ...dbb.filter(m=>!da.some(x=>x.id===m.id))]; M.onDMs?.(); };
    M.col('dms').where('from','==',S.uid).limit(1000).onSnapshot(s=>{ da=s.docs.map(d=>({id:d.id,...d.data()})); dm(); }, e=>console.warn(e));
    M.col('dms').where('to','==',S.uid).limit(1000).onSnapshot(s=>{ dbb=s.docs.map(d=>({id:d.id,...d.data()})); dm(); }, e=>console.warn(e));
    sub(M.col('views').limit(1000), l=>S.views=l, 'views');
  }
}

function ready(){
  S.ready = true;
  if(!S.local){ const beat = () => { if(S.me?.username && document.visibilityState==='visible' && Date.now()-(S.me.lastSeen||0) > 110e3) M.saveMe({lastSeen:Date.now()}); }; setTimeout(beat, 3000); setInterval(beat, 120e3); document.addEventListener('visibilitychange', beat); }
  if(S.me?.username){ rollover(); M.weekRollover?.(); if(!S.local) M.crewChatSub?.(); if(!S.me.agreedAt) setTimeout(()=>M.showRules(true), 400); if(!S.local) setTimeout(()=>M.dmReady?.().catch(()=>{}), 2500); if(!S.local) M.checkPush?.().then(()=>{}); }
  M.paintChrome();
  M.render();
  setTimeout(()=>{ if(S.me?.username){ M.checkAch(); M.claimBattles?.(); M.settleTrades?.(); } }, 1500);
}

M.grantDev = grantDev;
async function grantDev(){
  try{ const ref = M.doc('verified/dev'); const s = await ref.get(); if(s.data()?.uid !== S.uid) await ref.set({uid:S.uid, at:Date.now()}); S.devUid = S.uid; }catch(e){ return; }
  const inv = S.me.inventory||[]; if(inv.includes('t-dev')) return;
  M.saveMe({inventory:[...inv,'t-dev'], equip:{...(S.me.equip||{}), title:'t-dev'}});
  setTimeout(()=>M.toast('Unlocked: <span class="t-dev">DEVELOPER</span> title (equipped)','ok'), 1200);
}
/* rules + agreements, shown once to existing users who joined before they existed */
M.RULES = [
  ['Be decent','No harassment, bullying, hate or mocking people\'s looks. Comparisons happen only in opt-in battles.'],
  ['Adults only for face scoring','AI face scores and Mog Battles are 18+. Never upload anyone under 18 or anyone without their consent.'],
  ['Scores are feedback, not worth','AI scores rate how one photo presents. Lighting and angle change them. They say nothing about your value.'],
  ['Stay safe','No dangerous practices (bone smashing, steroids, DNP, crash diets) and no unverified medical claims.'],
  ['Your data','Analyses and progress photos are private. You can delete them any time in Settings. Posts, shorts and reviews are public unless you choose otherwise.'],
  ['Fair play','No fake accounts, like farming, edited battle photos or real-money trades. Coins and cosmetics have no cash value.'],
  ['Where it\'s saved',`With an account (${M.SA?'your MOGGED login':'your claude.ai sign-in'}) your data syncs across devices. Without one it\'s saved only on this device and is lost if you clear your browser data.`]];
M.rulesHTML = () => `<div class="list">${M.RULES.map(([t,d],i)=>`<div class="li" style="align-items:flex-start"><b class="red" style="width:22px">${i+1}</b><div><b>${M.esc(t)}</b><div class="small muted">${M.esc(d)}</div></div></div>`).join('')}</div>`;
M.showRules = (needAgree) => {
  const box = M.modal(`<h2>Rules and agreements</h2>${M.rulesHTML()}<div class="row" style="justify-content:flex-end;margin-top:14px">${needAgree?'<button class="btn p" id="agree">I understand</button>':'<button class="btn" data-close>Close</button>'}</div>`, true);
  box.querySelector('#agree')&&(box.querySelector('#agree').onclick=()=>{ M.saveMe({agreedAt:Date.now()}); M.close(); M.toast('Thanks. Your progress is saving.','ok'); });
};

/* ---------- ranked seasons: monthly reset with placement rewards ---------- */
function rollover(){
  const cur = M.seasonId(); const me = S.me;
  if(me.season === cur) return;
  const old = me.season;
  const hist = {...(me.history||{})};
  const patch = {season:cur, mmr:1000, sWins:0, sLosses:0, sPlayed:0};
  if(old){
    hist[old] = {mmr:me.mmr||1000, wins:me.sWins||0, losses:me.sLosses||0, played:me.sPlayed||0, peak:me.sPeak||me.mmr||1000, tier:M.rankOf(me.mmr||1000).n};
    patch.history = hist; patch.sPeak = 1000;
    const played = me.sPlayed||0;
    if(played >= 3){
      const field = Object.entries(S.profiles).map(([id,p])=>{ const h = p.history?.[old] || (p.season===old? {mmr:p.mmr||1000, played:p.sPlayed||0} : null); return h && h.played>=3 ? {id, mmr:h.mmr} : null; }).filter(Boolean).sort((a,b)=>b.mmr-a.mmr);
      const place = field.findIndex(f=>f.id===S.uid) + 1;
      const inv = new Set(me.inventory||[]); const got = [];
      const give = id => { if(!inv.has(id)){ inv.add(id); got.push(M.item(id).name); } };
      let coins = 100 + Math.round(Math.max(0,(me.mmr||1000)-1000)/2);
      if(played>=5) give('b-vet');
      if(place===1){ give('fr-s1'); give('t-season'); give('b-season'); give('bg-season'); coins += 2000; }
      else if(place>0 && place<=3){ give('fr-s2'); give('bg-season'); coins += 1000; }
      else if(place>0 && place<=10){ give('fr-s3'); give('t-top10'); coins += 500; }
      hist[old].place = place; patch.history = hist;
      patch.inventory = [...inv];
      setTimeout(()=>{
        M.modal(`<div style="text-align:center"><div class="pill red">${M.esc(M.seasonName(old))} has ended</div>
          <h1 style="margin-top:12px">You finished #${place||'—'}</h1>
          <p class="muted">Final rating ${M.int(me.mmr)} · ${M.esc(M.rankOf(me.mmr||1000).n)} · ${me.sWins||0}W ${me.sLosses||0}L</p>
          ${got.length?`<p>Unlocked: <b>${got.map(M.esc).join(', ')}</b></p>`:''}
          <p>Season reward <span class="coin">${coins}</span></p>
          <p class="small muted">Ratings reset to 1000 for ${M.esc(M.seasonName(cur))}. Season rewards stay yours for good.</p>
          <button class="btn p" data-close>Start the new season</button></div>`);
        M.grant(150, coins, 'Season rewards');
      }, 600);
    }
  }
  M.saveMe(patch);
}

start().catch(e=>{ console.error(e); fail('Couldn\'t start MOGGED', String(e.message||e)); });
}
