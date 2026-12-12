/* MOGGED: try a face scan before signing up, suggested accounts to follow, and a better score card. */
{
const S = M.S, esc = M.esc;
const KEY = 'mogged.guestScan';
const scoreMap = r => Object.fromEntries(Object.entries(r.categories||{}).map(([k,c])=>[k,c.score]));

/* ---------- 1. guest scan (no account) ---------- */
M.guestScan = () => {
  const box = M.modal(`<div class="row between"><h2 style="margin:0">Free face scan</h2><button class="btn sm" data-close>Close</button></div>
    <p class="muted" style="margin:10px 0 14px">478 points, 12 scores, about 10 seconds. Your photo is analyzed on your device and isn't uploaded.</p>
    <p style="margin:0 0 10px"><b>Face scores are for adults. How old are you?</b></p>
    <div class="grid g2"><button class="btn p" id="gs18">I'm 18 or older</button><button class="btn" id="gsU">I'm under 18</button></div>`);
  M.loadFaceModel().catch(()=>{});
  box.querySelector('#gsU').onclick = () => M.modal(`<h2>Glow-up plans are for everyone</h2><p class="muted">Face scores and battles are 18+, but you can still join free for your personal glow-up plan, workouts, check-ins, Shorts and the community.</p>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-close>Close</button><button class="btn p" id="gsJ">Join free</button></div>`).querySelector('#gsJ').onclick = () => { M.close(); M.authSignup && M.authSignup(); };
  box.querySelector('#gs18').onclick = async () => {
    M.close();
    const f = await M.pickFile('image/*', true, {title:'Face scan', guide:true}); if(!f) return;
    const w = M.modal(`<div style="text-align:center;padding:26px"><div class="spin"></div><b id="gsm">Mapping 478 points…</b><p class="small muted">Stays on your device.</p></div>`);
    const steps = ['Mapping 478 points…','Measuring proportions…','Scoring 12 categories…']; let i = 0; const t = setInterval(()=>{ const e = w.querySelector('#gsm'); if(e) e.textContent = steps[Math.min(++i, steps.length-1)]; }, 1100);
    let r; try{ const b = await M.downscale(f, 1024); r = await M.localAnalyze(b); }catch(e){ r = {eligible:false, reason:'Couldn\'t read that photo. Try another one.'}; }
    clearInterval(t);
    if(!r.eligible){ M.modal(`<h2>Let's try that again</h2><p class="muted">${esc(r.reason||'That photo can\'t be scored.')}</p>${r.quality?.tip?`<p class="small">${esc(r.quality.tip)}</p>`:''}<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-close>Close</button><button class="btn p" id="gsR">Try again</button></div>`).querySelector('#gsR').onclick = () => { M.close(); M.guestScan(); }; return; }
    const sc = scoreMap(r), overall = M.overall(sc);
    const rec = {overall, scores:sc, categories:r.categories, quality:r.quality, summary:r.summary, strongest:r.strongest, focus:r.focus, faceShape:r.faceShape||null, at:Date.now()};
    try{ localStorage.setItem(KEY, JSON.stringify(rec)); }catch(e){}
    const cats = Object.entries(r.categories).filter(([k])=>k!=='photo').sort((a,b)=>b[1].score-a[1].score);
    const res = M.modal(`<div style="text-align:center"><div class="small muted">Your mog score</div>
      <div style="font-family:var(--fd);font-size:110px;line-height:1" class="nm-grad">${M.fmt(overall)}</div>
      ${r.faceShape?.shape?`<span class="pill">${esc(r.faceShape.shape[0].toUpperCase()+r.faceShape.shape.slice(1))} face</span>`:''}
      <p style="margin:12px 0 6px">Your strongest: <b class="red">${esc(M.catName(cats[0][0]))} · ${M.fmt(cats[0][1].score)}</b></p></div>
      <div class="list gslock">${cats.slice(1,9).map(([k,c])=>`<div class="li"><span style="flex:1">${esc(M.catName(k))}</span><b class="gsblur">${M.fmt(c.score)}</b></div>`).join('')}<div class="gsover">🔒 ${cats.length-1} more scores + what to improve</div></div>
      <button class="btn p" id="gsUnlock" style="width:100%;margin-top:14px">Create a free account to unlock</button>
      <p class="small muted" style="text-align:center;margin:8px 0 0">Your results are saved to your account when you join. Free, no download.</p>`);
    res.querySelector('#gsUnlock').onclick = () => { M.close(); M.authSignup && M.authSignup(); };
  };
};
// after sign-up (adults): turn the guest scan into a real saved analysis
M.claimGuestScan = async () => {
  let rec = null; try{ rec = JSON.parse(localStorage.getItem(KEY)||'null'); }catch(e){}
  if(!rec || !S.me?.adult || S.local) return null;
  try{ localStorage.removeItem(KEY); }catch(e){}
  if(Date.now() - (rec.at||0) > 3*864e5) return null;
  const id = 'a-' + M.rid();
  try{ await M.myCol().doc(id).set({kind:'analysis', at:rec.at, photo:'', overall:rec.overall, scores:rec.scores, categories:rec.categories, quality:rec.quality, summary:rec.summary, strongest:rec.strongest, focus:rec.focus, faceShape:rec.faceShape}); }catch(e){ return null; }
  if(M.capOk('firstscan',1)) M.grant(50, 50, 'First scan saved');
  return {id, ...rec, kind:'analysis', photo:''};
};

/* ---------- 4. suggested accounts ---------- */
M.suggestCard = (force) => {
  if(S.local || !S.me?.username) return '';
  const following = M.followingCount(S.uid);
  if(!force && following >= 3) return '';
  let hidden = false; try{ hidden = localStorage.getItem('mogged.sugHide') === '1'; }catch(e){}
  if(!force && hidden) return '';
  const score = ([id,p]) => (id===S.devUid?1e9:0) + ((S.firstUids||[]).includes(id)?1e8:0) + M.followers(id)*1000 + (p.xp||0) + (Date.now()-(p.lastSeen||0) < 7*864e5 ? 5e5 : 0);
  const list = Object.entries(S.profiles||{}).filter(([id,p]) => id!==S.uid && p.username && !M.isFollowing(id) && !M.blocked(id) && p.privacy?.profile!=='private' && !(M.banned && M.banned(id)))
    .sort((a,b)=>score(b)-score(a)).slice(0,8);
  if(!list.length) return '';
  return `<section style="margin-top:16px"><div class="sec"><h2>Follow to get started</h2>${force?'':'<button class="btn ghost sm" data-sughide aria-label="Hide">✕</button>'}</div>
    <div class="sugrow">${list.map(([id,p])=>`<div class="sug"><a href="#user" data-user="${esc(id)}">${M.av(id,64)}</a><b class="ell">${esc(p.username)}</b><span class="small muted ell">${id===S.devUid?'Creator of MOGGED':(S.firstUids||[]).includes(id)?'First player':M.int(M.followers(id))+' followers'}</span><button class="btn sm p" data-sugf="${esc(id)}">Follow</button></div>`).join('')}</div></section>`;
};
document.addEventListener('click', async e => {
  const f = e.target.closest('[data-sugf]');
  if(f){ e.preventDefault(); f.disabled = true; await M.toggleFollow(f.dataset.sugf); f.textContent = 'Following'; f.classList.remove('p'); }
  if(e.target.closest('[data-sughide]')){ try{ localStorage.setItem('mogged.sugHide','1'); }catch(err){} M.render(); }
  if(e.target.closest('[data-guestscan]')){ e.preventDefault(); M.guestScan(); }
});

/* ---------- 2. a better score card for stories ---------- */
const RED = '#FF3030';
M.scoreCard = async (r, opts={}) => {
  await document.fonts?.ready;
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#420000'); g.addColorStop(.42,'#0b0b0b'); g.addColorStop(1,'#000'); x.fillStyle = g; x.fillRect(0,0,W,H);
  x.save(); x.globalAlpha = .08; x.strokeStyle = RED; x.lineWidth = 2; for(let y=0;y<H;y+=90){ x.beginPath(); x.moveTo(0,y); x.lineTo(W,y); x.stroke(); } for(let X=0;X<=W;X+=90){ x.beginPath(); x.moveTo(X,0); x.lineTo(X,H); x.stroke(); } x.restore();
  x.textAlign = 'center'; x.font = '96px Anton, Impact, sans-serif'; const lw = x.measureText('MOGGED').width; x.fillStyle = '#fff'; x.fillText('MOGGED', W/2-12, 170); x.fillStyle = RED; x.fillText('.', W/2+lw/2+4, 170);
  x.fillStyle = '#bbb'; x.font = '800 40px Inter, sans-serif'; x.fillText(opts.name ? `@${opts.name.toUpperCase()}'S MOG SCORE` : 'MY MOG SCORE', W/2, 300);
  x.save(); x.shadowColor = 'rgba(255,48,48,.85)'; x.shadowBlur = 70; x.fillStyle = '#fff'; x.font = '330px Anton, Impact, sans-serif'; x.fillText(M.fmt(r.overall), W/2, 640); x.restore();
  if(r.faceShape?.shape){ x.fillStyle = RED; x.font = '800 40px Inter, sans-serif'; x.fillText(`${r.faceShape.shape.toUpperCase()} FACE`, W/2, 720); }
  // radar
  const keys = M.CATS.map(k=>k[0]).filter(k=>k!=='photo' && r.scores?.[k]!=null), cx = W/2, cy = 1080, R = 250, n = keys.length;
  const pt = (i, v) => { const a = -Math.PI/2 + i*2*Math.PI/n; return [cx + Math.cos(a)*R*v, cy + Math.sin(a)*R*v]; };
  x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 2; for(const lv of [.25,.5,.75,1]){ x.beginPath(); keys.forEach((k,i)=>{ const [a,b] = pt(i,lv); i?x.lineTo(a,b):x.moveTo(a,b); }); x.closePath(); x.stroke(); }
  x.beginPath(); keys.forEach((k,i)=>{ const [a,b] = pt(i, Math.max(.05, Math.min(1, r.scores[k]/10))); i?x.lineTo(a,b):x.moveTo(a,b); }); x.closePath();
  x.fillStyle = 'rgba(255,48,48,.35)'; x.fill(); x.strokeStyle = RED; x.lineWidth = 6; x.shadowColor = RED; x.shadowBlur = 25; x.stroke(); x.shadowBlur = 0;
  x.fillStyle = '#ccc'; x.font = '700 26px Inter, sans-serif'; keys.forEach((k,i)=>{ const [a,b] = pt(i, 1.2); x.fillText(M.catName(k), a, b+8); });
  // top 3
  const top = Object.entries(r.scores||{}).filter(([k])=>k!=='photo').sort((a,b)=>b[1]-a[1]).slice(0,3);
  top.forEach(([k,v],i)=>{ const y = 1470 + i*78; x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '800 40px Inter, sans-serif'; x.fillText(M.catName(k), 170, y);
    x.fillStyle = '#2a2a2a'; x.fillRect(560, y-26, 260, 18); x.fillStyle = RED; x.fillRect(560, y-26, 260*v/10, 18); x.textAlign = 'right'; x.fillStyle = '#fff'; x.fillText(M.fmt(v), 910, y); });
  x.textAlign = 'center';
  x.fillStyle = RED; x.beginPath(); x.roundRect ? x.roundRect(W/2-380, H-250, 760, 120, 60) : x.rect(W/2-380, H-250, 760, 120); x.fill();
  x.fillStyle = '#fff'; x.font = '800 50px Inter, sans-serif'; x.fillText('CAN YOU BEAT ME?', W/2, H-172);
  x.fillStyle = '#bbb'; x.font = '700 34px Inter, sans-serif'; x.fillText((M.challengeLink ? M.challengeLink() : M.inviteLink()).replace(/^https?:\/\//,'').replace(/&ref=.*/,''), W/2, H-70);
  return new Promise(res => c.toBlob(b => res(new File([b], 'mogged-score.jpg', {type:'image/jpeg'})), 'image/jpeg', .9));
};
M.shareScore = async (r) => {
  if(S.local) return M.toast('Sign in to share.');
  const file = await M.scoreCard(r, {});
  const box = M.modal(`<div class="row between"><h2 style="margin:0">Share your score</h2><button class="btn sm" data-close>Close</button></div>
    <img src="${URL.createObjectURL(file)}" alt="Your score card" style="height:min(58vh,520px);margin:12px auto;border-radius:12px">
    <div class="row" style="justify-content:center"><button class="btn p" id="shx">${M.ic('share')} Share</button><a class="btn" href="${URL.createObjectURL(file)}" download="mogged-score.jpg">Save image</a><button class="btn" id="shs">Post to story</button></div>
    <p class="small muted" style="text-align:center;margin-top:8px">No photo of you on the card. Friends who tap your link can challenge you.</p>`);
  box.querySelector('#shx').onclick = () => M.share({file, text:`I got a ${M.fmt(r.overall)} on MOGGED. Think you can beat me? 😤`, url: M.challengeLink ? M.challengeLink() : M.inviteLink()});
  box.querySelector('#shs').onclick = async () => { try{ const img = await M.upload(file); await M.col('stories').add({uid:S.uid, img, text:'', bg:'', kind:'photo', vis:'public', at:Date.now()}); M.close(); M.grant(15,10,'Posted to your story'); }catch(e){ M.toast(esc(e.message||'Couldn\'t post')); } };
};
}
