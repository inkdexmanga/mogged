/* MOGGED core: state, helpers, data layer, economy, router */
window.M = window.M || {};
{
M.SA = !!window.MOGGED_STANDALONE;
const S = M.S = {db:null,user:null,assets:null,sample:null,uid:null,me:null,profiles:{},owner:false,canWrite:true,priv:[],views:{},route:'home',param:null,unsub:[],ready:false};

/* ---------- helpers ---------- */
const esc = M.esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
M.$ = (s, r=document) => r.querySelector(s);
M.$$ = (s, r=document) => [...r.querySelectorAll(s)];
M.now = () => Date.now();
M.today = (d=new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
M.seasonId = (d=new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
M.prevSeason = () => { const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()-1); return M.seasonId(d); };
M.seasonName = id => { const [y,m]=id.split('-'); return new Date(+y,+m-1,1).toLocaleString(undefined,{month:'long',year:'numeric'}); };
M.seasonEnds = () => { const d=new Date(); return new Date(d.getFullYear(), d.getMonth()+1, 1); };
M.ago = t => { const s=Math.max(1,(Date.now()-t)/1000|0); if(s<60)return s+'s'; if(s<3600)return (s/60|0)+'m'; if(s<86400)return (s/3600|0)+'h'; if(s<604800)return (s/86400|0)+'d'; return new Date(t).toLocaleDateString(); };
M.fmt = n => (Math.round(n*10)/10).toFixed(1);
M.int = n => Number(n||0).toLocaleString();
M.rid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,8);
M.sleep = ms => new Promise(r=>setTimeout(r,ms));
M.blob = id => id ? (M.localBlobs?.[id] || (M.blobURL ? M.blobURL(id) : '/_blob/' + encodeURIComponent(id))) : '';
M.clamp = (v,a,b) => Math.max(a,Math.min(b,v));

const ICONS = {
 home:'<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
 analysis:'<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><circle cx="12" cy="11" r="3.2"/><path d="M7.5 17.5c1-2 2.6-3 4.5-3s3.5 1 4.5 3"/>',
 glowup:'<path d="M4 18 9 12l4 3 7-9"/><path d="M15 6h5v5"/>',
 battles:'<path d="m14.5 3 6.5 0 0 6.5L9 21.5 2.5 15z"/><path d="m5 13 6 6M3 21l3-3"/>',
 shorts:'<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="m10.5 9 4 3-4 3z"/>',
 shop:'<path d="M4 7h16l-1.5 12a2 2 0 0 1-2 1.8h-9A2 2 0 0 1 5.5 19z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
 leaderboards:'<path d="M8 21V10H3v11zM15 21V4h-6v17zM21 21v-8h-6v8z"/>',
 community:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/>',
 customize:'<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 2-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
 profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.4-6 8-6s6.5 2 8 6"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 messages:'<path d="M4 5h16v11H8l-4 4z"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
 eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 workouts:'<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
 creator:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
 trading:'<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
 heart:'<path d="M12 20.5s-8-4.7-8-10.7A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.8c0 6-8 10.7-8 10.7z"/>',
 chat:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/>',
 share:'<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14"/>',
 bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>',
 flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
 sound:'<path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
 mute:'<path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6"/>',
 bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>',
 trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/>',
 fire:'<path d="M12 22c4 0 7-2.8 7-7 0-5-5-7-4-12-3 1-6 4.5-6 8-1.2-.8-2-2-2-3.5C5 9 5 11.5 5 15c0 4.2 3 7 7 7z"/>',
 check:'<path d="m5 12 4.5 4.5L19 7"/>',
 x:'<path d="M6 6l12 12M18 6 6 18"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
 upload:'<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
 trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
 lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
};
M.ic = (n, fill) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]||''}</svg>`;

/* ---------- toasts + modal ---------- */
M.toast = (msg, kind='') => { const t=document.createElement('div'); t.className='toast '+kind; t.innerHTML=msg; const tc=M.$('#toasts'); if([...tc.children].some(c=>c.innerHTML===t.innerHTML)) return; tc.appendChild(t); while(tc.children.length>2) tc.firstElementChild.remove(); setTimeout(()=>t.remove(), 3800); };
M.modal = (html, wide) => { const m=M.$('#modal'); m.innerHTML=`<div class="mbox ${wide?'wide':''}" role="dialog" aria-modal="true">${html}</div>`; m.hidden=false; const f=m.querySelector('input,textarea,select,button'); if(f) f.focus(); return m.firstElementChild; };
M.close = () => { const m=M.$('#modal'); m.hidden=true; m.innerHTML=''; };
M.ask = (title, body, okLabel='Confirm', danger) => new Promise(res => {
  const box = M.modal(`<h2>${esc(title)}</h2><p class="muted">${esc(body)}</p><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn" data-a="no">Cancel</button><button class="btn ${danger?'p':'p'}" data-a="yes">${esc(okLabel)}</button></div>`);
  box.addEventListener('click', e => { const a=e.target.closest('[data-a]')?.dataset.a; if(a){M.close();res(a==='yes');} });
});
document.addEventListener('keydown', e => { if(e.key==='Escape' && !M.$('#modal').hidden) M.close(); });
M.$('#modal').addEventListener('click', e => { if(e.target.id==='modal') M.close(); if(e.target.closest('[data-close]')) M.close(); });

/* ---------- catalog: ranks, levels, items, achievements ---------- */
M.RANKS = [
 {n:'Beginner',min:0},{n:'Rising',min:1050},{n:'Contender',min:1150},{n:'Elite',min:1275},
 {n:'Master',min:1400},{n:'Grandmaster',min:1550},{n:'Mog Champion',min:1750}];
M.rankOf = mmr => { let r=M.RANKS[0], i=0; M.RANKS.forEach((x,j)=>{ if(mmr>=x.min){r=x;i=j;} }); const nx=M.RANKS[i+1]; return {...r, i, next:nx, pct: nx? M.clamp((mmr-r.min)/(nx.min-r.min)*100,0,100):100}; };
M.xpFor = lvl => 100 + (lvl-1)*60;              // xp needed to go from lvl to lvl+1
M.levelOf = xp => { let l=1, left=xp; while(left>=M.xpFor(l)){ left-=M.xpFor(l); l++; } return {level:l, into:left, need:M.xpFor(l), pct:left/M.xpFor(l)*100}; };
M.RARITY = {common:'#9aa0a6',rare:'#4ea1ff',epic:'#b36bff',legendary:'#ffb020',mythic:'#FF3030'};

M.ITEMS = [
 // frames
 {id:'fr-red',type:'frame',name:'Red neon',rarity:'common',price:150},
 {id:'fr-chrome',type:'frame',name:'Silver chrome',rarity:'rare',price:400},
 {id:'fr-diamond',type:'frame',name:'Black diamond',rarity:'rare',price:550},
 {id:'fr-fire',type:'frame',name:'Animated fire',rarity:'epic',price:1200},
 {id:'fr-aura',type:'frame',name:'Electric aura',rarity:'epic',price:1400},
 {id:'fr-holo',type:'frame',name:'Holographic',rarity:'legendary',price:2600},
 {id:'fr-legend',type:'frame',name:'Legendary eclipse',rarity:'legendary',price:3500,lvl:15},
 // season exclusives (not sold)
 {id:'fr-s1',type:'frame',name:'Season champion ring',rarity:'mythic',season:true},
 {id:'fr-s2',type:'frame',name:'Season top 3 ring',rarity:'legendary',season:true},
 {id:'fr-s3',type:'frame',name:'Season top 10 ring',rarity:'epic',season:true},
 // backgrounds
 {id:'bg-dark',type:'bg',name:'Dark futuristic',rarity:'common',price:120},
 {id:'bg-min',type:'bg',name:'Minimalist',rarity:'common',price:100},
 {id:'bg-cyber',type:'bg',name:'Red cyberpunk',rarity:'rare',price:450},
 {id:'bg-grid',type:'bg',name:'Red grid',rarity:'rare',price:380},
 {id:'bg-space',type:'bg',name:'Deep space',rarity:'epic',price:900},
 {id:'bg-pulse',type:'bg',name:'Animated pulse',rarity:'legendary',price:2200,lvl:10},
 {id:'bg-season',type:'bg',name:'Season podium',rarity:'mythic',season:true},
 {id:'bg-custom',type:'bg',name:'Your own photo',rarity:'legendary',price:3000,custom:true},
 // name effects
 {id:'nm-grad',type:'name',name:'Red gradient',rarity:'rare',price:350},
 {id:'nm-chrome',type:'name',name:'Chrome text',rarity:'epic',price:800},
 {id:'nm-neon',type:'name',name:'Neon glow',rarity:'epic',price:1000},
 {id:'nm-fire',type:'name',name:'Burning name',rarity:'legendary',price:2400,lvl:12},
 // badges
 {id:'b-early',type:'badge',name:'Early supporter',rarity:'rare',price:250,glyph:'E'},
 {id:'b-grind',type:'badge',name:'Grinder',rarity:'epic',price:900,glyph:'G',lvl:8},
 {id:'b-champ',type:'badge',name:'Battle champion',rarity:'legendary',ach:'wins25',glyph:'C'},
 {id:'b-creator',type:'badge',name:'Top creator',rarity:'epic',ach:'creator',glyph:'TC'},
 {id:'b-legend',type:'badge',name:'Community legend',rarity:'legendary',ach:'helpful',glyph:'L'},
 {id:'b-season',type:'badge',name:'Seasonal champion',rarity:'mythic',season:true,glyph:'S'},
 {id:'b-vet',type:'badge',name:'Season veteran',rarity:'rare',season:true,glyph:'V'},
 // titles
 {id:'t-mogger',type:'title',name:'Certified Mogger',rarity:'epic',price:1000},
 {id:'t-glow',type:'title',name:'Glow-up Arc',rarity:'rare',price:300},
 {id:'t-grind',type:'title',name:'Main Character',rarity:'legendary',price:2000,lvl:10},
 {id:'t-season',type:'title',name:'Season Champion',rarity:'mythic',season:true},
 {id:'t-dev',type:'title',name:'DEVELOPER',rarity:'mythic',dev:true},
 {id:'t-first',type:'title',name:'FIRST PLAYER',rarity:'mythic',granted:true},
 {id:'t-top10',type:'title',name:'Top 10 Mogger',rarity:'legendary',season:true},
 // invite rewards
 {id:'t-recruit',type:'title',name:'Recruiter',rarity:'epic',invite:3},
 {id:'fr-plug',type:'frame',name:'The Plug',rarity:'legendary',invite:10},
 {id:'t-ambassador',type:'title',name:'MOGGED Ambassador',rarity:'mythic',invite:25},
 // streaks + tournaments
 {id:'t-unstoppable',type:'title',name:'Unstoppable',rarity:'epic',streak:30},
 {id:'fr-inferno',type:'frame',name:'Inferno',rarity:'mythic',streak:100},
 {id:'t-weekly',type:'title',name:'Weekly Champion',rarity:'legendary',tourney:true}
];
M.item = id => M.ITEMS.find(i=>i.id===id);

M.ACH = [
 {id:'first-scan',n:'First scan',d:'Complete your first AI analysis',xp:50,c:50,test:(p,x)=>x.analyses>=1},
 {id:'progress3',n:'Documented',d:'Log 3 progress photos',xp:80,c:80,test:(p,x)=>x.progress>=3},
 {id:'first-win',n:'First mog',d:'Win your first battle',xp:60,c:60,test:p=>(p.wins||0)>=1},
 {id:'wins10',n:'Mog machine',d:'Win 10 battles',xp:200,c:200,test:p=>(p.wins||0)>=10},
 {id:'wins25',n:'Battle champion',d:'Win 25 battles (unlocks badge)',xp:400,c:400,test:p=>(p.wins||0)>=25},
 {id:'streak5',n:'On fire',d:'Reach a 5 win streak',xp:150,c:150,test:p=>(p.bestStreak||0)>=5},
 {id:'daily7',n:'Locked in',d:'7-day challenge streak',xp:200,c:200,test:p=>(p.dailyStreak||0)>=7},
 {id:'level10',n:'Double digits',d:'Reach level 10',xp:0,c:300,test:p=>M.levelOf(p.xp||0).level>=10},
 {id:'creator',n:'Top creator',d:'Post 5 shorts (unlocks badge)',xp:200,c:200,test:p=>(p.counts?.videos||0)>=5},
 {id:'reviewer',n:'Trusted reviewer',d:'Review 3 products',xp:120,c:120,test:p=>(p.counts?.reviews||0)>=3},
 {id:'helpful',n:'Community legend',d:'Get 25 likes on posts and comments (unlocks badge)',xp:300,c:300,test:p=>(p.counts?.helpful||0)>=25},
 {id:'plan',n:'Has a plan',d:'Generate your 30-day glow-up plan',xp:60,c:60,test:(p,x)=>x.plan},
 {id:'workout10',n:'Built different',d:'Finish 10 workouts',xp:150,c:150,test:(p,x)=>x.workouts>=10},
 {id:'creator-tier',n:'Creator',d:'Reach the Creator tier',xp:200,c:200,test:p=>!!M.creatorTier?.(S.uid)},
 {id:'trader',n:'First trade',d:'Complete a trade',xp:80,c:0,test:p=>(p.tradeDone||[]).length>=1},
 {id:'collector',n:'Collector',d:'Own 5 cosmetics',xp:100,c:0,test:p=>(p.inventory||[]).length>=5}
];

M.GOALS = ['General glow-up','Skincare','Hair improvement','Fitness','Fashion','Grooming','Facial presentation','Confidence'];

/* daily challenges: id, label, xp, coins, auto (completed by an action) */
M.CHALLENGES = [
 {id:'skin',l:'Complete your skincare routine',xp:25,c:15},
 {id:'fit',l:'Complete a fitness session',xp:30,c:20},
 {id:'sleep',l:'Get 7+ hours of sleep',xp:20,c:10},
 {id:'water',l:'Drink 2L of water',xp:15,c:10},
 {id:'groom',l:'Do your grooming routine',xp:20,c:10},
 {id:'hair',l:'Try or practice a hairstyle',xp:20,c:15},
 {id:'progress',l:'Upload a progress update',xp:40,c:25,auto:true},
 {id:'tip',l:'Share a helpful tip in Community',xp:30,c:20,auto:true},
 {id:'review',l:'Review a product you have used',xp:35,c:25,auto:true},
 {id:'battle',l:'Play a Mog Battle',xp:30,c:20,auto:true},
 {id:'outfit',l:'Plan tomorrow\'s outfit',xp:15,c:10},
 {id:'posture',l:'5 minutes of posture work',xp:15,c:10}
];
M.dailySet = (date=M.today()) => { let h=0; for(const ch of date) h=(h*31+ch.charCodeAt(0))>>>0; const pool=[...M.CHALLENGES]; const out=[]; while(out.length<4){ h=(h*1103515245+12345)>>>0; out.push(pool.splice(h%pool.length,1)[0]); } return out; };

/* ---------- data layer ---------- */
M.col = p => S.db.collection(p);
M.doc = p => S.db.doc(p);
M.myCol = () => S.db.collection('data/users/'+S.uid);
let wq = Promise.resolve();
const merge = (a,b) => { const o={...a}; for(const k in b){ const v=b[k]; o[k]=(v&&typeof v==='object'&&!Array.isArray(v)&&a&&typeof a[k]==='object'&&a[k]&&!Array.isArray(a[k]))?merge(a[k],v):v; } return o; };
M.saveMe = patch => {
  S.me = merge(S.me||{}, patch);
  M.paintChrome();
  const p = wq.then(()=>M.doc('profiles/'+S.uid).update(patch)).catch(e=>{ console.warn(e); M.toast('Couldn\'t save: '+esc(e.message||e.code)); });
  wq = p; return p;
};
M.write = async (fn, label='save') => { try { return await fn(); } catch(e){ console.warn(e); if(e.code==='quota_exceeded') M.toast('Storage is full. Ask the owner to clean up old content.'); else if(e.code==='invalid_argument') M.toast('You don\'t have permission to '+label+' here. Ask the owner to make you a Contributor.'); else M.toast('Couldn\'t '+label+'. Try again.'); throw e; } };
M.name = uid => S.profiles[uid]?.username || 'Someone';
M.P = uid => S.profiles[uid] || {};

/* privacy helpers */
M.visible = (uid, what) => { if(uid===S.uid) return true; const p=M.P(uid); if(p.privacy?.profile==='private' && !M.isFollowing(uid)) return false; if(what && p.privacy?.[what]==='private') return false; return true; };
M.blocked = uid => (S.me?.blocked||[]).includes(uid) || (M.P(uid).blocked||[]).includes(S.uid);

/* follows (shared): follows/{me}__{them} */
S.follows = [];
M.isFollowing = uid => S.follows.some(f=>f.a===S.uid && f.b===uid);
M.followers = uid => S.follows.filter(f=>f.b===uid).length;
M.followingCount = uid => S.follows.filter(f=>f.a===uid).length;
M.toggleFollow = async uid => { if(S.local) return M.toast('Sign in to follow people.'); const id=S.uid+'__'+uid; if(M.isFollowing(uid)) await M.write(()=>M.doc('follows/'+id).delete(),'unfollow'); else { await M.write(()=>M.doc('follows/'+id).set({a:S.uid,b:uid,at:Date.now()}),'follow'); M.notify(uid, `${S.me.username} followed you`, 'profile'); } };

/* likes (shared): likes/{target}__{uid} where target like v-xxx, p-xxx, c-xxx, r-xxx */
S.likes = [];
M.likeCount = t => S.likes.filter(l=>l.t===t).length;
M.liked = t => S.likes.some(l=>l.t===t && l.u===S.uid);
M.toggleLike = async (t, owner) => { if(S.local) return M.toast('Sign in to like.'); const id=(t+'__'+S.uid).replace(/[^A-Za-z0-9_\-.~:@+]/g,''); if(M.liked(t)) await M.write(()=>M.doc('likes/'+id).delete(),'unlike'); else { await M.write(()=>M.doc('likes/'+id).set({t,u:S.uid,o:owner||null,at:Date.now()}),'like'); } };

/* notifications */
M.notify = (to, text, link) => { if(!to || to===S.uid || S.local) return; M.col('notifications').add({to, text:String(text).slice(0,200), link:link||'', at:Date.now(), from:S.uid}).catch(()=>{}); };

/* reports */
M.report = (kind, id, owner) => { if(S.local) return M.toast('Sign in to report.');
  const box = M.modal(`<h2>Report</h2><p class="muted">Tell the moderators what's wrong. Reports are private.</p>
   <div class="col">${['Harassment or bullying','Sexual or exploitative content','Appears to show a minor','Misleading or dangerous advice','Fake or counterfeit product','Spam','Manipulated photo','Other'].map((r,i)=>`<label class="row"><input type="radio" name="rr" value="${esc(r)}" ${i?'':'checked'}> ${esc(r)}</label>`).join('')}
   <textarea id="rtxt" placeholder="Optional details"></textarea></div>
   <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-close>Cancel</button><button class="btn p" id="rgo">Send report</button></div>`);
  box.querySelector('#rgo').onclick = async () => { const reason=box.querySelector('input[name=rr]:checked').value; const rref=M.doc('reports/'+S.uid); const prev=await rref.get().catch(()=>null); const items=((prev&&prev.exists)?(prev.data().items||[]):[]).slice(-49); items.push({rid:M.rid(),kind,id,owner:owner||null,reason,details:box.querySelector('#rtxt').value.slice(0,500),by:S.uid,at:Date.now()}); await M.write(()=>rref.set({items}),'report'); await M.write(()=>M.doc('flags/'+kind+'-'+String(id).replace(/[^A-Za-z0-9_\-]/g,'')+'__'+S.uid).set({k:kind+'-'+id,by:S.uid,w:M.flagWeight?M.flagWeight(reason):1,at:Date.now()}),'flag'); M.close(); M.toast('Report sent. Thanks for keeping MOGGED safe.','ok'); };
};
S.flags = [];
M.hidden = (kind,id) => S.flags.filter(f=>f.k===kind+'-'+id).length >= 3;

/* ---------- economy ---------- */
M.ledger = async (coins, reason) => { try{ const ref=M.doc('data/users/'+S.uid+'/ledger'); const s=await ref.get(); const list=(s.exists?(s.data().items||[]):[]).slice(-99); list.push({c:coins,r:reason,at:Date.now()}); await ref.set({items:list}); }catch(e){} };
M.grant = (xp=0, coins=0, reason='') => {
  const before = M.levelOf(S.me.xp||0).level;
  const patch = {xp:(S.me.xp||0)+xp, coins:(S.me.coins||0)+coins, earned:(S.me.earned||0)+Math.max(0,coins)};
  const after = M.levelOf(patch.xp).level;
  let bonus = 0; if(after>before){ bonus = after*25; patch.coins += bonus; }
  M.saveMe(patch);
  if(coins || bonus) M.ledger(coins+bonus, reason + (bonus?` + level ${after} bonus`:''));
  if(xp||coins) M.toast(`${esc(reason)} <span class="red">+${xp} XP</span>${coins?` <span class="coin">${coins}</span>`:''}`,'ok');
  if(after>before) setTimeout(()=>M.levelUp(after, bonus), 500);
  setTimeout(M.checkAch, 300);
};
M.spend = (coins, reason) => { if((S.me.coins||0) < coins) return false; M.saveMe({coins:S.me.coins-coins}); M.ledger(-coins, reason); return true; };
M.levelUp = (lvl, bonus) => { if(!M.$('#modal').hidden) return setTimeout(()=>M.levelUp(lvl,bonus),1500); const unlocked = M.ITEMS.filter(i=>i.lvl===lvl); M.modal(`<div style="text-align:center"><div class="pill red">Level up</div><div style="font-family:var(--fd);font-size:96px;line-height:1;margin:10px 0" class="nm-grad">${lvl}</div><p>You reached level ${lvl}. <span class="coin">${bonus}</span> bonus coins.</p>${unlocked.length?`<p class="muted">Now available in Customization: ${unlocked.map(i=>esc(i.name)).join(', ')}</p>`:''}<button class="btn p" data-close>Let's go</button></div>`); };

/* rate limit for coin-earning social actions (anti-spam) */
M.capOk = (key, max) => { const d=S.me.caps||{}; const day=M.today(); const n = d.day===day ? (d[key]||0) : 0; if(n>=max) return false; M.saveMe({caps: d.day===day ? {...d,[key]:n+1} : {day,[key]:1}}); return true; };

/* daily challenges */
M.daily = () => { const d=S.me.daily||{}; return d.date===M.today()? d : {date:M.today(), done:[]}; };
M.completeChallenge = id => {
  const set = M.dailySet(); const ch = set.find(c=>c.id===id); if(!ch) return;
  const d = M.daily(); if(d.done.includes(id)) return;
  const done = [...d.done, id];
  const patch = {daily:{date:d.date, done}};
  if(done.length===set.length){ // all done: streak
    const y = new Date(); y.setDate(y.getDate()-1);
    const streak = S.me.lastFullDay===M.today(y) ? (S.me.dailyStreak||0)+1 : 1;
    Object.assign(patch,{dailyStreak:streak,lastFullDay:M.today(),bestDaily:Math.max(streak,S.me.bestDaily||0)});
  }
  M.saveMe(patch);
  M.grant(ch.xp, ch.c, ch.l);
  if(done.length===set.length) setTimeout(()=>M.grant(50,40,'All daily challenges done'),900);
  if(S.route==='home') M.render();
};

/* achievements */
M.checkAch = () => {
  if(!S.me) return;
  const x = {analyses:S.priv.filter(d=>d.kind==='analysis').length, progress:S.priv.filter(d=>d.kind==='progress').length, plan:S.priv.some(d=>d.kind==='plan'), workouts:(S.priv.find(d=>d.id==='workouts')?.log||[]).length};
  const hf = M.helpfulOf ? M.helpfulOf(S.uid) : 0;
  if(hf !== (S.me.counts?.helpful||0)) M.saveMe({counts:{...(S.me.counts||{}), helpful:hf}});
  const have = S.me.achievements||[];
  const newly = M.ACH.filter(a=>!have.includes(a.id) && a.test(S.me,x));
  if(!newly.length) return;
  M.saveMe({achievements:[...have,...newly.map(a=>a.id)]});
  newly.forEach((a,i)=>setTimeout(()=>{ M.toast(`Achievement unlocked: <b>${esc(a.n)}</b>`,'ok'); if(a.xp||a.c) M.grant(a.xp,a.c,a.n); },i*700));
};

/* ---------- images ---------- */
M.downscale = (file, max=1024, q=.86) => new Promise((res,rej)=>{
  const url = URL.createObjectURL(file); const img = new Image();
  img.onload = () => { const s=Math.min(1,max/Math.max(img.width,img.height)); const c=document.createElement('canvas'); c.width=Math.round(img.width*s); c.height=Math.round(img.height*s); c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url); c.toBlob(b=>b?res(b):rej(new Error('encode')),'image/jpeg',q); };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That file isn\'t an image we can read. Try a JPEG or PNG.')); };
  img.src = url;
});
M.upload = async (blob) => { if(S.local){ if(blob.size>12*1024*1024) throw new Error('Too big to save on this device.'); return (await M.localAssets.upload(blob)).id; } if(!S.assets) throw new Error('Uploads aren\'t available for your account on this page. Ask the owner to make you a Contributor.'); if(blob.size>32*1024*1024) throw new Error('That file is over the 32 MB limit.'); const r = await S.assets.upload(blob); return r.id; };
M.unupload = id => { if(id && S.local) return M.localAssets.delete(id); if(id && S.assets) S.assets.delete(id).catch(()=>{}); };
M.fetchBlob = async id => { if(S.local){ const b = await M.localAssets.get(id); if(b) return b; } const r = await fetch(M.blob(id)); if(!r.ok) throw new Error('Couldn\'t load the photo.'); return r.blob(); };
M.pickFile = (accept, capture) => new Promise(res=>{ const i=document.createElement('input'); i.type='file'; i.accept=accept; if(capture) i.setAttribute('capture','user'); i.onchange=()=>res(i.files[0]||null); i.click(); });

/* ---------- avatar + name rendering ---------- */
const hueOf = s => { let h = 0; for(const ch of String(s||'')) h = (h*31 + ch.charCodeAt(0)) % 360; return h; };
M.av = (uid, sz=44) => { const p = uid===S.uid? S.me : M.P(uid); const fr = p?.equip?.frame||''; const img = p?.avatar ? `<img src="${M.blob(p.avatar)}" alt="">` : esc((p?.username||'?')[0].toUpperCase()); return `<span class="av ${esc(fr)} ${p?.avatar?'':'noimg'}" style="--sz:${sz}px;--h:${hueOf(p?.username||uid)}">${img}</span>`; };
M.nm = (uid) => { const p = uid===S.uid? S.me : M.P(uid); return `<span class="${esc(p?.equip?.name||'')}" style="font-weight:800">${esc(p?.username||'Someone')}</span>${M.cmark?M.cmark(uid):''}`; };
M.badges = (uid) => { const p = uid===S.uid? S.me : M.P(uid); return (p?.equip?.badges||[]).map(id=>{ const it=M.item(id); return it?`<span class="pill" title="${esc(it.name)}" style="color:${M.RARITY[it.rarity]};border:1px solid ${M.RARITY[it.rarity]}55">${esc(it.glyph||'')} ${esc(it.name)}</span>`:''; }).join(''); };
M.title = uid => { const p = uid===S.uid? S.me : M.P(uid); const it = M.item(p?.equip?.title); if(it?.dev) return uid===S.devUid ? '<span class="t-dev" title="MOGGED developer">DEVELOPER</span>' : ''; if(it?.granted) return ((S.firstUids||[]).includes(uid) || (uid===S.devUid && S.devUid)) ? '<span class="t-first" title="One of the first MOGGED players"><b>♛</b>FIRST PLAYER</span>' : ''; return it? `<span class="small" style="color:${M.RARITY[it.rarity]};font-weight:700">${esc(it.name)}</span>`:''; };
M.userLink = uid => `<a href="#user" data-user="${esc(uid)}" class="row" style="gap:10px;flex-wrap:nowrap">${M.av(uid,36)}<span class="col" style="gap:0">${M.nm(uid)}${M.title(uid)}</span></a>`;
document.addEventListener('click', e => { const a=e.target.closest('[data-user]'); if(a){ e.preventDefault(); M.go('user', a.dataset.user); } });

/* ---------- router ---------- */
/* five sections; each groups a few pages shown as a tab strip at the top */
M.GROUPS = [
  {id:'home', n:'Home', ic:'home', r:[['home','Home']]},
  {id:'glow', n:'Glow-Up', ic:'glowup', r:[['glowup','Tracker','glowup'],['analysis','Face scan','analysis'],['workouts','Workouts','workouts']]},
  {id:'battle', n:'Battles', ic:'battles', r:[['battles','Play','battles'],['arena','Vote','eye'],['leaderboards','Rankings','leaderboards']]},
  {id:'social', n:'Social', ic:'shorts', r:[['shorts','Shorts','shorts'],['polls','This or That','battles'],['community','Community','chat'],['crews','Crews','profile'],['shop','Shop',0,1]]},
  {id:'me', n:'Me', ic:'profile', r:[['profile','Profile','profile'],['settings','Settings','settings'],['more','More','plus'],['customize','Customize',0,1],['trading','Trading',0,1],['creator','Creator',0,1],['stats','Stats',0,1]]}];
M.groupOf = r => M.GROUPS.find(g=>g.r.some(x=>x[0]===r));
M.NAV = M.GROUPS.flatMap(g=>g.r);
/* pages that need an account (others must see it) */
M.needCloud = (v, what) => { if(!S.local) return false; v.innerHTML = M.head(what,'') + `<div class="empty"><b>${esc(what)} needs an account</b>You're saving on this device only, so other people can't see you yet. ${M.SA?'Create a free account to join':'Sign in to claude.ai to join'}, and move your device progress in from Settings.<div style="margin-top:12px"><a class="btn" href="#settings">Account settings</a></div></div>`; return true; };
M.go = (r, param) => { S.param = param ?? null; if(location.hash==='#'+r || (!location.hash && r==='home')) M.render(); else { S.viaGo = true; location.hash = r; } };
M.render = () => {
  if(S.uid && M.banned && M.banned(S.uid) && !S.local){ const v=M.$('#view'); if(v) v.innerHTML = `<div class="empty" style="margin-top:12vh"><b>Your account is suspended</b>You broke the MOGGED rules, so you can't post, battle or message right now. You can still log out from Settings.<div style="margin-top:12px"><a class="btn" href="#settings">Settings</a></div></div>`; if(location.hash!=='#settings') return; }
  const r = (location.hash.slice(1)||'home'); S.route = M.views[r] ? r : 'home';
  const grp = M.groupOf(S.route);
  M.$$('#sidenav a, #bottom a').forEach(a=>a.classList.toggle('on', a.dataset.g ? a.dataset.g===grp?.id : a.dataset.r===S.route));
  document.body.dataset.route = S.route;
  if(S.lastRoute !== S.route){ S.lastRoute = S.route; const vv = M.$('#view'); if(vv){ vv.classList.remove('enter'); void vv.offsetWidth; vv.classList.add('enter'); } }
  if(S.cleanup){ try{S.cleanup();}catch(e){} S.cleanup=null; }
  const v = M.$('#view'); v.scrollTop=0;
  if(!S.ready) return;
  if(!S.me?.username) { M.views.onboard(v); return; }
  if(!S.drShown && S.me.agreedAt && M.dailyReward){ S.drShown=true; const tryDR=()=>{ const st=M.$('#story'); if(!M.$('#modal').hidden || (st && !st.hidden)) return setTimeout(tryDR,2500); M.dailyReward(); }; setTimeout(tryDR,1800); }
  if(S.owner && !S.local && !S.devChecked && M.grantDev){ S.devChecked=true; setTimeout(M.grantDev,800); }
  if(!S.local && !S.me.dmKey && !S.dmInit && M.dmReady){ S.dmInit=true; setTimeout(()=>M.dmReady().catch(e=>{ console.warn(e); S.dmInit=false; }),1200); }
  try { M.views[S.route](v, S.param); } catch(e){ console.error(e); v.innerHTML = `<div class="empty"><b>Something broke on this page</b>${esc(e.message)}</div>`; }
  if(grp && grp.r.length>1 && S.me?.username){
    const hid = grp.r.find(x=>x[0]===S.route)?.[3];
    const tabs = grp.r.filter(x=>!x[3] || x[0]===S.route).map(([r,l,ic,h])=>`<a href="#${r}" class="${r===S.route?'on':''}">${ic?M.ic(ic):''}<span>${l}</span></a>`).join('');
    v.insertAdjacentHTML('afterbegin', `<nav class="subnav" aria-label="${esc(grp.n)}"><span class="sngrp">${M.ic(grp.ic)}${esc(grp.n)}</span>${hid?`<a href="#more" class="snback">‹ More</a>`:''}${hid?`<a class="on" href="#${S.route}"><span>${esc(grp.r.find(x=>x[0]===S.route)[1])}</span></a>`:tabs}</nav>`);
  }
  v.firstElementChild?.classList.add('fade');
  S.lastRoute = S.route;
};
M.views = {};
window.addEventListener('hashchange', ()=>{ if(!S.viaGo) S.param = null; S.viaGo = false; window.scrollTo(0,0); M.render(); });

M.paintNav = () => {
  M.$('#sidenav').innerHTML = M.GROUPS.map(g=>`<a href="#${g.r[0][0]}" data-g="${g.id}">${M.ic(g.ic)}<span>${g.n}</span></a>`).join('')
    + `<a href="#messages" data-r="messages">${M.ic('messages')}<span>Inbox</span></a><a href="#create" class="btn p" style="margin-top:10px;justify-content:center;color:#fff">${M.ic('plus')} Create</a>`;
  const bt = M.GROUPS.map(g=>`<a href="#${g.r[0][0]}" data-g="${g.id}">${M.ic(g.ic)}<span>${g.n}</span></a>`);
  bt.splice(4, 0, `<a href="#messages" data-r="messages">${M.ic('messages')}<span>Inbox</span></a>`);  // Home · Glow-Up · Battles · Social · Inbox · Me
  M.$('#bottom').innerHTML = bt.join('');
};
M.inboxCount = () => (S.notes||[]).filter(n=>n.at>(S.me?.readAt||0)).length + (M.unreadDMs ? M.unreadDMs() : 0);
M.paintChrome = () => {
  if(!S.me?.username) { M.$('#sidecard').innerHTML=''; M.$('#topstats').innerHTML=''; return; }
  const lv = M.levelOf(S.me.xp||0), rk = M.rankOf(S.me.mmr||1000);
  const n = M.inboxCount(), due = M.ciDue?.().due;
  const badge = (el, txt) => { if(!el) return; el.querySelector('.nb')?.remove(); if(txt) el.insertAdjacentHTML('beforeend', `<span class="nb">${txt}</span>`); };
  badge(M.$('#sidenav a[data-r=messages]'), n||''); badge(M.$('#bottom a[data-r=messages]'), n?(n>99?'99+':n):''); badge(M.$('#sidenav a[data-g=glow]'), due?'!':''); badge(M.$('#bottom a[data-g=glow]'), due?'!':'');
  M.$('#sidecard').innerHTML = `${M.streakChip&&S.me.loginStreak?`<div style="margin-bottom:8px">${M.streakChip()}<span class="small muted">day streak</span></div>`:''}<a href="#profile" class="card" style="display:block;padding:14px">
    <div class="row" style="flex-wrap:nowrap">${M.av(S.uid,40)}<div class="col" style="gap:0;overflow:hidden">${M.nm(S.uid)}<span class="small muted">Lv ${lv.level} · ${rk.n}</span></div></div>
    <div class="bar" style="margin:10px 0 6px"><i style="width:${lv.pct}%"></i></div>
    <div class="row between small"><span class="coin">${M.int(S.me.coins)}</span><span class="muted">${lv.into}/${lv.need} XP</span></div></a>${M.feedbackButton?M.feedbackButton():''}`;
  M.$('#topstats').innerHTML = `${M.streakChip?M.streakChip():''}<span class="coin small">${M.int(S.me.coins)}</span><a class="btn ghost sm" href="#create" aria-label="Create" style="width:40px;padding:0">${M.ic('plus')}</a>`;
};
M.showNotes = () => {
  const list = (S.notes||[]).slice().sort((a,b)=>b.at-a.at).slice(0,40);
  M.modal(`<div class="row between"><h2>Notifications</h2><button class="btn sm" data-close>Close</button></div>
  ${list.length? `<div class="list">${list.map(n=>`<a class="li" href="#${esc(n.link||'home')}" data-close>${M.av(n.from,32)}<div style="flex:1"><div>${esc(n.text)}</div><div class="small muted">${M.ago(n.at)} ago</div></div>${n.at>(S.me.readAt||0)?'<span class="pill red">New</span>':''}</a>`).join('')}</div>`:'<div class="empty"><b>All quiet</b>Battle results, follows and replies show up here.</div>'}`);
  M.saveMe({readAt:Date.now()});
};

/* section header helper */
M.head = (title, sub, right='') => `<div class="row between" style="align-items:end;margin-bottom:18px"><div><h1>${title}</h1>${sub?`<p class="muted" style="margin:0;max-width:640px">${sub}</p>`:''}</div>${right}</div>`;
M.loading = (txt='Loading…') => `<div class="empty"><div class="spin"></div>${esc(txt)}</div>`;
}
