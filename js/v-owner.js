/* MOGGED: challenge links, the first-minute flow for new players, the feedback button, and the owner's stats page. */
{
const S = M.S, esc = M.esc, RED = '#FF3030';
const SITE = location.origin + location.pathname.replace(/index\.html$/, '');

/* ---------- challenge links: "think you can mog me?" ---------- */
M.pendingVs = (take) => { try{ const v = localStorage.getItem('mogged.vs') || ''; if(take) localStorage.removeItem('mogged.vs'); return v; }catch(e){ return ''; } };
M.challengeLink = () => SITE + '?vs=' + encodeURIComponent(S.me.username) + '&ref=' + encodeURIComponent(S.me.username);
M.shareChallenge = (score) => {
  if(S.local) return M.toast('Sign in to challenge friends.');
  const best = score ?? Math.max(0, ...S.priv.filter(x => x.kind === 'analysis').map(a => a.overall || 0));
  const text = best ? `I got a ${M.fmt(best)} on MOGGED. Think you can mog me? 😤` : 'Think you can mog me? 1v1 me on MOGGED 😤';
  M.share({title:'MOGGED. challenge', text, url: M.challengeLink()});
};
M.challengeCard = () => (S.local || !S.me?.username) ? '' : `<section class="card glow" style="margin-top:16px;display:flex;gap:14px;align-items:center">
  <span class="red" style="width:34px;flex:none">${M.ic('battles')}</span><div style="flex:1"><b>Challenge a friend</b><div class="small muted">Send a link. They join and battle you, and you both get coins.</div></div>
  <button class="btn p sm" data-vslink>${M.ic('share')} Send link</button></section>`;
// someone opened a challenge link: once they're set up, take them to the battle
async function resolveVs(){
  const name = M.pendingVs(); if(!name || S.local || !S.me?.username) return;
  let uid = null; try{ const s = await M.doc('usernames/' + name).get(); uid = s.exists && s.data().uid; }catch(e){}
  M.pendingVs(true);
  if(!uid || uid === S.uid) return;
  if(!S.me.adult){ M.go('user', uid); return M.toast(`Mog Battles are 18+, but you can follow @${esc(M.name(uid))} and level up together.`); }
  S.vsTarget = uid; M.go('battles');
}
M.takeVs = () => { const u = S.vsTarget; if(!u) return; S.vsTarget = null;
  const box = M.modal(`<div style="text-align:center"><div style="display:flex;justify-content:center;gap:18px;align-items:center;margin:6px 0 10px">${M.av(S.uid,64)}<b style="font-family:var(--fd);font-size:34px;color:${RED}">VS</b>${M.av(u,64)}</div>
    <h2 style="margin:0">@${esc(M.name(u))} challenged you</h2><p class="muted">Take a clear, straight-on photo. The AI judges both of you the same way.</p>
    <div class="row" style="justify-content:center"><button class="btn" data-close>Later</button><button class="btn p" id="vsgo">Take my battle photo</button></div></div>`);
  box.querySelector('#vsgo').onclick = () => M.challenge(u);
};

/* ---------- the first minute ---------- */
// right after setup: adults go straight to their first scan, everyone else to their glow-up blueprint
M.firstRun = () => {
  if(M.pendingVs()) return resolveVs();
  S.firstRun = true;
  if(S.me.adult) M.go('analysis'); else M.go('workouts','blueprint');
};
M.firstRunSteps = () => S.me?.adult ? ['scan','quiz'] : ['quiz'];
M.endFirstRun = to => { S.firstRun = false; if(to) M.go(to); else M.render(); };
M.startQuiz = () => { M.go('workouts','blueprint'); setTimeout(M.openQuiz, 250); };
M.firstRunBanner = key => {
  if(!S.firstRun) return '';
  const st = M.firstRunSteps(), i = st.indexOf(key); if(i < 0) return '';
  const txt = {scan:'take your first face scan. It takes about 10 seconds and your photo is analyzed on your device.', quiz:'tell us the look you\'re going for. Quick taps, about 2 minutes, then you get your personal glow-up plan.'}[key];
  return `<div class="frun"><div class="frdots">${st.map((x,j)=>`<i class="${j<i?'d':j===i?'on':''}"></i>`).join('')}<i></i></div><div style="flex:1"><b>Step ${i+1} of ${st.length+1}:</b> ${txt}</div><button class="btn sm ghost" data-frend="home">Skip for now</button></div>`;
};

/* ---------- More: the less-used pages, as big simple tiles ---------- */
M.views.more = v => {
  S.live = [];
  const T = [['customize','🎨','Customize','Frames, name styles, titles and badges'],['trading','🔁','Trading','Swap cosmetics with other players'],['creator','⭐','Creator program','Grow on Shorts and unlock creator perks'],
    ['shop','🛍️','Shop & reviews','Products people actually rate'],['crews','👥','Crews','Team up with friends'],['#invite','📨','Invite friends','Get bonus coins for every friend who joins'],
    ['#feedback','💬','Send feedback','Report a bug or suggest an idea'],...(M.isOwner&&M.isOwner()?[['stats','📊','Owner stats','Players, sign-ups and feedback']]:[])];
  v.innerHTML = M.head('More', 'Everything else in MOGGED, in one place.') + `<div class="mtiles">${T.map(([r,e,t,d])=>`<a href="${r.startsWith('#')?'#more':'#'+r}" ${r==='#feedback'?'data-feedback':r==='#invite'?'data-invite':''}><span class="e">${e}</span><span><b>${t}</b><small>${d}</small></span></a>`).join('')}</div>`;
  v.querySelectorAll('[data-feedback],[data-invite]').forEach(a => a.addEventListener('click', e => e.preventDefault()));
};

/* ---------- feedback button ---------- */
M.openFeedback = () => {
  if(S.local) return M.toast('Sign in to send feedback.');
  let type = 'idea';
  const box = M.modal(`<div class="row between"><h2 style="margin:0">Send feedback</h2><button class="btn sm" data-close>Close</button></div>
    <p class="muted" style="margin:6px 0 12px">Found a bug or have an idea? It goes straight to the developer.</p>
    <div class="row" style="gap:6px;margin-bottom:10px">${[['bug','🐞 Bug'],['idea','💡 Idea'],['love','❤️ Love it'],['other','Other']].map(([k,n])=>`<button class="chip ${k===type?'on':''}" data-ft="${k}">${n}</button>`).join('')}</div>
    <textarea id="fbt" maxlength="1000" rows="5" placeholder="What happened, or what would make MOGGED better?" style="width:100%"></textarea>
    <p class="small muted" id="fbm" style="margin:6px 0 0">We'll also send the page you're on and your device type, to help fix bugs.</p>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn p" id="fbgo">Send</button></div>`);
  box.querySelectorAll('[data-ft]').forEach(b => b.onclick = () => { type = b.dataset.ft; box.querySelectorAll('[data-ft]').forEach(x => x.classList.toggle('on', x === b)); });
  box.querySelector('#fbgo').onclick = async () => {
    const text = box.querySelector('#fbt').value.trim(), m = box.querySelector('#fbm');
    if(text.length < 4){ m.className = 'small red'; return m.textContent = 'Write a few words first.'; }
    if(!M.capOk('feedback', 10)){ m.className = 'small red'; return m.textContent = 'That\'s plenty for today. Thank you!'; }
    const ref = M.doc('feedback/' + S.uid); let items = [];
    try{ const s = await ref.get(); items = s.exists ? (s.data().items || []) : []; }catch(e){}
    items = [...items, {id: M.rid(), type, text, page: location.hash || '#home', device: navigator.userAgent.slice(0,160), w: innerWidth, at: Date.now(), done: false}].slice(-50);
    await M.write(() => ref.set({uid: S.uid, items, at: Date.now()}), 'send feedback');
    if(S.devUid) M.notify(S.devUid, `New ${type} from ${S.me.username}: ${text.slice(0,80)}`, 'stats');
    M.close(); M.toast('Sent. Thanks for helping make MOGGED better!', 'ok'); M.grant(10, 5, 'Sent feedback');
  };
};
M.feedbackButton = () => S.local ? '' : '<button class="fbbtn" data-feedback aria-label="Send feedback">'+M.ic('messages')+'<span>Feedback</span></button>';

/* ---------- owner stats ---------- */
const ST = {data:null, at:0, fb:null, tab:'stats'};
async function loadStats(force){
  if(!force && ST.data && Date.now() - ST.at < 60e3) return;
  try{ ST.data = await M.rpc('app_stats'); ST.at = Date.now(); ST.err = null; }catch(e){ ST.err = e.message || 'Couldn\'t load stats'; }
  try{ const s = await M.col('feedback').limit(500).get(); ST.fb = s.docs.map(d => ({id:d.id, ...d.data()})); }catch(e){ ST.fb = []; }
  M.render();
}
const num = v => M.int(v || 0);
function bars(rows){ const max = Math.max(1, ...rows.map(r => r.n)); return `<div class="sbars">${rows.map(r => `<div class="sbar" title="${esc(r.d)}: ${r.n}"><i style="height:${Math.max(3, r.n/max*100)}%"></i><b>${r.n||''}</b><span>${esc(r.d.slice(5))}</span></div>`).join('')}</div>`; }
M.views.stats = v => {
  if(!M.isOwner || !M.isOwner()){ v.innerHTML = '<div class="empty"><b>Owner only</b>This page is for the MOGGED developer.</div>'; return; }
  S.live = [];
  if(!ST.data && !ST.err){ v.innerHTML = '<div class="empty"><div class="spin"></div><b>Loading stats…</b></div>'; loadStats(); return; }
  const d = ST.data || {}, t = d.totals || {}, f = d.funnel || {}, fb = (ST.fb||[]).flatMap(x => (x.items||[]).map(i => ({...i, uid:x.uid||x.id}))).sort((a,b) => (a.done - b.done) || b.at - a.at);
  const open = fb.filter(x => !x.done).length;
  const step = (label, n, of) => `<div class="fstep"><div class="row between"><b>${label}</b><span>${num(n)}${of?` <span class="muted small">(${Math.round(n/of*100)}%)</span>`:''}</span></div><div class="vbar"><i style="width:${of?Math.max(2, n/of*100):100}%"></i></div></div>`;
  v.innerHTML = M.head('Owner stats', `Updated ${ST.at ? new Date(ST.at).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'}) : '—'}. Only you can see this page.`, '<button class="btn sm" id="rf">Refresh</button>') + `
    <div class="tabs" style="margin-bottom:14px"><button class="chip ${ST.tab==='stats'?'on':''}" data-st="stats">Stats</button><button class="chip ${ST.tab==='fb'?'on':''}" data-st="fb">Feedback${open?` (${open})`:''}</button></div>
    ${ST.err ? `<div class="note">${esc(ST.err)}</div>` : ''}
    ${ST.tab === 'stats' ? `
    <div class="grid g4">${[['Players', t.setup], ['Active today', d.active?.day], ['Active this week', d.active?.week], ['Online now', d.active?.hour]].map(([n,x]) => `<div class="card stat"><b>${num(x)}</b><span>${n}</span></div>`).join('')}</div>
    <section class="card" style="margin-top:14px"><h3 style="margin-top:0">New players, last 14 days</h3>${bars(d.signups||[])}</section>
    <div class="grid g2" style="margin-top:14px">
      <section class="card"><h3 style="margin-top:0">How far new players get</h3>${step('Created an account', f.accounts, 0)}${step('Finished setup', f.setup, f.accounts)}${step('Did a face scan', f.scanned, f.accounts)}${step('Played a battle', f.battled, f.accounts)}${step('Posted something', f.posted, f.accounts)}${step('Invited someone', f.invited, f.accounts)}</section>
      <section class="card"><h3 style="margin-top:0">What people use</h3><div class="list">${[['Face scans', t.scans], ['Check-ins', t.checkins], ['Blueprints', t.blueprints], ['Battles finished', t.battles], ['Shorts', t.shorts], ['Posts', t.posts], ['Stories', t.stories], ['Comments', t.comments], ['Likes', t.likes], ['Follows', t.follows], ['Messages', t.messages], ['Crews', t.crews], ['Tournament entries', t.tentries], ['Battle votes', t.votes], ['Notifications on', t.push], ['Joined from invites', t.invited]].map(([n,x]) => `<div class="li" style="padding:8px 0"><span style="flex:1">${n}</span><b>${num(x)}</b></div>`).join('')}</div></section>
    </div>
    <section class="card" style="margin-top:14px"><h3 style="margin-top:0">Most active players</h3><div class="list">${(d.top||[]).map((p,i) => `<a class="li" href="#user" data-user="${esc(p.uid)}"><b style="width:22px">${i+1}</b>${M.av(p.uid,34)}<div style="flex:1"><b>${esc(p.username||'?')}</b><div class="small muted">Lv ${M.levelOf(p.xp||0).level} · ${num(p.xp)} XP${p.lastSeen?` · seen ${M.ago(p.lastSeen)}`:''}</div></div></a>`).join('') || '<p class="muted">No players yet.</p>'}</div></section>
    <section class="card" style="margin-top:14px"><h3 style="margin-top:0">Free plan usage</h3>
      <div class="row between"><span>Photo &amp; video storage</span><b>${d.storage_mb ?? 0} MB of 1,024 MB</b></div><div class="vbar"><i style="width:${Math.min(100,(d.storage_mb||0)/1024*100)}%"></i></div>
      <div class="row between" style="margin-top:10px"><span>Database</span><b>${d.db_mb ?? 0} MB of 500 MB</b></div><div class="vbar"><i style="width:${Math.min(100,(d.db_mb||0)/500*100)}%"></i></div></section>`
    : `<div class="list">${fb.length ? fb.map(x => `<div class="card" style="margin-bottom:10px;${x.done?'opacity:.55':''}"><div class="row between"><div class="row" style="gap:8px">${M.av(x.uid,30)}<b>@${esc(M.name(x.uid))}</b><span class="pill">${esc({bug:'🐞 Bug',idea:'💡 Idea',love:'❤️ Love',other:'Other'}[x.type]||x.type)}</span></div><span class="small muted">${M.ago(x.at)}</span></div>
        <p style="white-space:pre-wrap;margin:8px 0">${esc(x.text)}</p><div class="small muted">${esc(x.page)} · ${x.w<700?'phone':'laptop'}</div>
        <div class="row" style="margin-top:8px"><button class="btn sm" data-fbdone="${esc(x.uid)}|${esc(x.id)}">${x.done?'Reopen':'Mark done'}</button><button class="btn sm ghost" data-dm="${esc(x.uid)}">Reply in DM</button></div></div>`).join('') : '<div class="empty"><b>No feedback yet</b>When players tap the Feedback button, it shows up here and you get a notification.</div>'}</div>`}`;
  v.querySelector('#rf').onclick = () => loadStats(true);
  v.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { ST.tab = b.dataset.st; M.render(); });
  v.querySelectorAll('[data-fbdone]').forEach(b => b.onclick = async () => { const [uid, id] = b.dataset.fbdone.split('|'); const doc = ST.fb.find(x => (x.uid||x.id) === uid); if(!doc) return;
    const items = doc.items.map(i => i.id === id ? {...i, done: !i.done} : i); await M.write(() => M.doc('feedback/' + (doc.id)).set({...doc, items}), 'update feedback'); doc.items = items; M.render(); });
  v.querySelectorAll('[data-dm]').forEach(b => b.onclick = () => M.go('messages', b.dataset.dm));
};

document.addEventListener('click', e => { const q = e.target.closest('[data-frquiz]'); if(q){ e.preventDefault(); M.startQuiz(); } const f = e.target.closest('[data-frend]'); if(f){ e.preventDefault(); M.endFirstRun(f.dataset.frend); } });
document.addEventListener('click', e => {
  if(e.target.closest('[data-feedback]')) M.openFeedback();
  if(e.target.closest('[data-vslink]')) M.shareChallenge();
});
M.resolveVs = resolveVs;
}
