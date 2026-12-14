/* MOGGED social: duets on Shorts (side by side, played in sync) and crews with a crew leaderboard. */
{
const S = M.S, esc = M.esc;

/* ---------- duets ---------- */
M.duetMarkup = x => {
  const src = x.duetOf && (S.data.videos||[]).find(v => v.id === x.duetOf);
  if(!src) return '';
  return `<video class="duetsrc" src="${M.blob(src.asset)}" ${src.thumb?`poster="${M.blob(src.thumb)}"`:''} loop playsinline muted preload="metadata"></video>
    <a class="duettag" href="#shorts" data-dv="${esc(src.id)}">Duet with @${esc(M.name(src.uid))}</a>`;
};
// keep the original in step with the reply
M.syncDuets = root => root.querySelectorAll('.sh.duet').forEach(el => {
  const main = el.querySelector('video:not(.duetsrc)'), src = el.querySelector('.duetsrc'); if(!main || !src || main._duet) return; main._duet = true;
  main.addEventListener('play', () => { src.currentTime = src.duration ? main.currentTime % src.duration : 0; src.play().catch(()=>{}); });
  main.addEventListener('pause', () => src.pause());
  main.addEventListener('timeupdate', () => { if(src.duration && Math.abs((main.currentTime % src.duration) - src.currentTime) > .35) src.currentTime = main.currentTime % src.duration; });
});
document.addEventListener('click', e => { const d = e.target.closest('[data-dv]'); if(d){ e.preventDefault(); M.go('shorts', d.dataset.dv); } });

// record your half while the original plays next to you
M.startDuet = async (x) => {
  if(S.local) return M.toast('Sign in to make duets.');
  const canRec = window.MediaRecorder && navigator.mediaDevices?.getUserMedia && window.isSecureContext;
  const box = M.modal(`<div class="row between"><h2 style="margin:0">Duet with @${esc(M.name(x.uid))}</h2><button class="btn sm" id="dx">Close</button></div>
    <div class="duetrec"><video id="dsrc" src="${M.blob(x.asset)}" playsinline preload="auto"></video><video id="dcam" playsinline muted autoplay class="mirror"></video><div id="dcount"></div></div>
    <p class="small muted" id="dmsg" style="text-align:center">${canRec?'Starting your camera…':'Recording isn\'t available in this browser. Upload your half instead.'}</p>
    <div class="row" style="justify-content:center"><button class="btn" id="dup">Upload a video instead</button>${canRec?'<button class="btn p" id="drec" disabled>● Record</button>':''}</div>`, true);
  const src = box.querySelector('#dsrc'), cam = box.querySelector('#dcam'), msg = box.querySelector('#dmsg');
  let stream = null, rec = null, parts = [];
  const stop = () => { try{ rec && rec.state !== 'inactive' && rec.stop(); }catch(e){} stream?.getTracks().forEach(t => t.stop()); src.pause(); };
  box.querySelector('#dx').onclick = () => { stop(); M.close(); };
  box.querySelector('#dup').onclick = async () => { stop(); const f = await M.pickFile('video/*'); if(f) M.uploadShort({file:f, duetOf:x.id}); };
  if(!canRec) return;
  try{ stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user', width:{ideal:720}, height:{ideal:1280}}, audio:true}); cam.srcObject = stream; msg.textContent = 'Tap Record. The original plays while you film your reaction.'; box.querySelector('#drec').disabled = false; }
  catch(e){ msg.textContent = e.name==='NotAllowedError' ? 'Camera or mic access is blocked. Allow them for this site, or upload a video instead.' : 'Couldn\'t start the camera. Upload a video instead.'; return; }
  box.querySelector('#drec').onclick = async () => {
    const b = box.querySelector('#drec'), cd = box.querySelector('#dcount');
    if(rec && rec.state === 'recording'){ rec.stop(); src.pause(); return; }
    for(const n of [3,2,1]){ cd.textContent = n; await new Promise(r => setTimeout(r, 700)); } cd.textContent = '';
    const type = ['video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(t => MediaRecorder.isTypeSupported(t));
    rec = new MediaRecorder(stream, {mimeType:type, videoBitsPerSecond:1_500_000}); parts = [];
    rec.ondataavailable = e => e.data.size && parts.push(e.data);
    rec.onstop = () => { const t = (type||'video/webm').split(';')[0]; const file = new File(parts, 'duet.' + (t.includes('mp4')?'mp4':'webm'), {type:t}); stream.getTracks().forEach(t => t.stop()); M.uploadShort({file, duetOf:x.id}); };
    src.currentTime = 0; src.muted = false; src.play().catch(()=>{}); rec.start(500); b.textContent = '■ Stop'; msg.textContent = 'Recording…';
    const limit = Math.min(60, src.duration || 60) * 1000; setTimeout(() => { if(rec.state === 'recording'){ rec.stop(); src.pause(); } }, limit);
    src.onended = () => { if(rec.state === 'recording') rec.stop(); };
  };
};

/* ---------- crews ---------- */
const CREW_MAX = 20;
const crews = () => (S.data.crews||[]).filter(c => !M.banned?.(c.leader));
M.crewOf = uid => { const p = uid === S.uid ? S.me : M.P(uid); const c = p?.crew && crews().find(x => x.id === p.crew); return c && !(c.kicked||[]).includes(uid) ? c : null; };
M.crewMembers = c => Object.entries(S.profiles||{}).filter(([id,p]) => p.crew === c.id && !(c.kicked||[]).includes(id) && !M.banned?.(id)).map(([id]) => id);
M.crewScore = c => M.crewMembers(c).reduce((s, id) => { const p = M.P(id); return s + (p.sWins||0)*10 + Math.max(0, (p.mmr||1000) - 1000) + Math.floor((p.xp||0)/100); }, 0);
M.crewTag = uid => { const c = M.crewOf(uid); return c ? `<a class="crewtag" href="#crews" data-crew="${esc(c.id)}">${esc(c.tag)}</a>` : ''; };
const CR = {open:null};
async function createCrew(){
  const box = M.modal(`<h2>Start a crew</h2><label class="f">Crew name<input id="cn" maxlength="24" placeholder="Jawline Gang"></label>
    <label class="f">Tag (2–5 letters)<input id="ctg" maxlength="5" placeholder="JAW" style="text-transform:uppercase"></label>
    <label class="f">What's your crew about?<textarea id="cd" maxlength="160" placeholder="Daily gym, weekly check-ins, no excuses."></textarea></label>
    <p class="small" id="cm"></p><div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancel</button><button class="btn p" id="cgo">Create <span class="coin">200</span></button></div>`);
  box.querySelector('#cgo').onclick = async () => {
    const name = box.querySelector('#cn').value.trim(), tag = box.querySelector('#ctg').value.trim().toUpperCase(), desc = box.querySelector('#cd').value.trim(), m = box.querySelector('#cm');
    if(name.length < 3) return m.textContent = 'Give your crew a name (3+ characters).';
    if(!/^[A-Z0-9]{2,5}$/.test(tag)) return m.textContent = 'Tag: 2–5 letters or numbers.';
    if(crews().some(c => c.tag === tag)) return m.textContent = 'That tag is taken.';
    const mod = await M.moderate(`${name}\n${tag}\n${desc}`, 'crew name'); if(!mod.ok) return m.textContent = mod.why || 'That name isn\'t allowed.';
    if(!M.spend(200, 'Started a crew')) return m.textContent = 'You need 200 coins.';
    const id = 'c' + M.rid();
    await M.write(() => M.doc('crews/' + id).set({name, tag, desc, leader:S.uid, kicked:[], at:Date.now()}), 'create the crew');
    M.saveMe({crew:id}); M.close(); CR.open = id; M.toast(`[${tag}] ${esc(name)} is live. Share the invite link.`, 'ok'); M.render();
  };
}
async function joinCrew(c){
  if(M.crewOf(S.uid)) return M.toast('Leave your current crew first.');
  if(M.crewMembers(c).length >= CREW_MAX) return M.toast('That crew is full.');
  if((c.kicked||[]).includes(S.uid)) return M.toast('You can\'t join this crew.');
  M.saveMe({crew:c.id}); M.toast(`You joined [${esc(c.tag)}] ${esc(c.name)}`, 'ok');
  if(c.leader !== S.uid) M.notify(c.leader, `${S.me.username} joined your crew`, 'crews');
}
M.views.crews = (v, param) => {
  S.live = ['crews','profiles']; M.crewChatSub?.();
  if(M.needCloud(v, 'Crews')) return;
  const all = crews().map(c => ({c, score:M.crewScore(c), n:M.crewMembers(c).length})).filter(x => x.n > 0).sort((a,b) => b.score - a.score);
  const mine = M.crewOf(S.uid), id = param || CR.open || mine?.id; CR.open = null;
  const show = id && crews().find(c => c.id === id);
  if(show){
    const mem = M.crewMembers(show).sort((a,b) => (M.P(b).sWins||0) - (M.P(a).sWins||0)), lead = show.leader === S.uid, rank = all.findIndex(x => x.c.id === show.id) + 1;
    const link = location.origin + location.pathname + '?crew=' + show.id + (S.me.username ? '&ref=' + encodeURIComponent(S.me.username) : '');
    v.innerHTML = `<button class="btn sm" id="bk">← All crews</button>
      <section class="card glow" style="margin-top:12px"><div class="row between" style="align-items:flex-start"><div><span class="crewtag big">${esc(show.tag)}</span><h1 style="margin:6px 0 0">${esc(show.name)}</h1><p class="muted" style="margin:4px 0 0">${esc(show.desc||'')}</p></div>
        <div class="stat" style="text-align:right"><b>${rank?'#'+rank:'—'}</b><span>crew rank</span></div></div>
        <div class="row" style="margin-top:12px;gap:18px"><div class="stat"><b>${M.int(M.crewScore(show))}</b><span>crew score</span></div><div class="stat"><b>${mem.length}/${CREW_MAX}</b><span>members</span></div><div class="stat"><b>${mem.reduce((s,u)=>s+(M.P(u).sWins||0),0)}</b><span>season wins</span></div></div>
        <div class="row" style="margin-top:14px">${mine?.id===show.id ? `<button class="btn" data-cshare="${esc(link)}">${M.ic('share')} Invite to crew</button>${lead?'':'<button class="btn ghost" id="leave">Leave crew</button>'}` : !mine ? `<button class="btn p" id="join">Join crew</button>` : ''}</div></section>
      <div class="sec"><h2>Members</h2></div><div class="list">${mem.map((u,i) => `<div class="li"><b style="width:22px">${i+1}</b><div style="flex:1">${M.userLink(u)}${u===show.leader?' <span class="pill red">Leader</span>':''}<div class="small muted">${M.P(u).sWins||0} wins · ${M.int(M.P(u).mmr||1000)} rating · Lv ${M.levelOf(M.P(u).xp||0).level}</div></div>${lead&&u!==S.uid?`<button class="btn sm ghost" data-kick="${esc(u)}">Remove</button>`:''}</div>`).join('')}</div>
      <p class="small muted" style="margin-top:12px">Crew score = members' season wins ×10 + rating above 1000 + XP/100. Win battles together to climb.</p>${M.crewChatHTML?M.crewChatHTML(show):''}`;
    M.crewChatWire?.(v, show);
    v.querySelector('#bk').onclick = () => { CR.open = null; M.go('crews', 'all'); };
    v.querySelector('#join') && (v.querySelector('#join').onclick = () => joinCrew(show));
    v.querySelector('#leave') && (v.querySelector('#leave').onclick = async () => { if(await M.ask('Leave this crew?', '', 'Leave')){ M.saveMe({crew:null}); M.go('crews','all'); } });
    v.querySelectorAll('[data-kick]').forEach(b => b.onclick = async () => { if(await M.ask(`Remove @${M.name(b.dataset.kick)}?`, 'They can\'t rejoin this crew.', 'Remove')) await M.write(() => M.doc('crews/'+show.id).update({kicked:[...new Set([...(show.kicked||[]), b.dataset.kick])]}), 'remove member'); });
    return;
  }
  v.innerHTML = M.head('Crews', 'Squad up with friends. Your crew climbs the leaderboard every time a member wins.') + `
    ${mine ? `<a class="card glow li" href="#crews" data-crew="${esc(mine.id)}" style="margin-bottom:14px"><span class="crewtag big">${esc(mine.tag)}</span><div style="flex:1"><b>${esc(mine.name)}</b><div class="small muted">Your crew · ${M.crewMembers(mine).length} members</div></div><span class="red">Open →</span></a>`
      : `<section class="card" style="margin-bottom:14px"><div class="row between"><div><b>No crew yet</b><div class="small muted">Start one for <span class="coin">200</span> or join one below.</div></div><button class="btn p" id="mk">Start a crew</button></div></section>`}
    <div class="sec"><h2>Crew leaderboard</h2></div>
    ${all.length ? `<div class="list">${all.slice(0,50).map((x,i) => `<a class="li" href="#crews" data-crew="${esc(x.c.id)}"><b style="width:26px">${i+1}</b><span class="crewtag">${esc(x.c.tag)}</span><div style="flex:1"><b>${esc(x.c.name)}</b><div class="small muted">${x.n} member${x.n===1?'':'s'}</div></div><b>${M.int(x.score)}</b></a>`).join('')}</div>`
      : '<div class="empty"><b>No crews yet</b>Be the first. Start a crew and invite your friends.</div>'}`;
  v.querySelector('#mk') && (v.querySelector('#mk').onclick = createCrew);
};
document.addEventListener('click', e => {
  const c = e.target.closest('[data-crew]'); if(c){ e.preventDefault(); CR.open = c.dataset.crew; M.go('crews', c.dataset.crew); }
  const s = e.target.closest('[data-cshare]'); if(s) M.share({text:'Join my crew on MOGGED:', url:s.dataset.cshare});
});
// opened from a crew invite link
try{ const q = new URLSearchParams(location.search).get('crew'); if(q && /^c[\w-]+$/.test(q)){ localStorage.setItem('mogged.crew', q); } }catch(e){}
M.pendingCrew = () => { try{ const q = localStorage.getItem('mogged.crew'); if(q){ localStorage.removeItem('mogged.crew'); return q; } }catch(e){} return null; };
}
