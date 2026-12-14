/* MOGGED: This or That. Post two photos (fits, haircuts, pfp picks) and everyone votes. 18+, like battles. */
{
const S = M.S, esc = M.esc;
const QS = ['Which fit?','Which haircut?','Which pic for my pfp?','Which shoes?','Which beard?','Which glasses?'];
const votesFor = id => (S.data.pvotes||[]).filter(v => v.p === id);
const myVote = id => (S.data.pvotes||[]).find(v => v.p === id && v.uid === S.uid)?.c || null;
const visiblePolls = () => (S.data.polls||[]).filter(p => p.a && p.b && !M.blocked(p.uid) && !(M.hidden && M.hidden('pl', p.id)));

function pollCard(p, compact){
  const vs = votesFor(p.id), na = vs.filter(v=>v.c==='a').length, nb = vs.length - na, mine = myVote(p.id), own = p.uid === S.uid;
  const show = !!mine || own, pa = vs.length ? Math.round(na/vs.length*100) : 0, pb = vs.length ? 100 - pa : 0;
  const side = (k, img, pct, n) => `<button class="pside ${show?'shown':''} ${mine===k?'mine':''} ${show && vs.length && ((k==='a'&&na>nb)||(k==='b'&&nb>na))?'lead':''}" data-pv="${esc(p.id)}" data-pc="${k}" ${show?'disabled':''} aria-label="Vote ${k==='a'?'left':'right'}">
      <img src="${M.blob(img)}" alt="" loading="lazy"><span class="ptag">${k==='a'?'THIS':'THAT'}</span>
      ${show?`<span class="pres"><b>${pct}%</b><small>${n} vote${n===1?'':'s'}</small></span>`:''}${mine===k?'<span class="pmine">Your pick</span>':''}</button>`;
  return `<article class="card pollc">
    <div class="row between" style="margin-bottom:10px"><a href="#user" data-user="${esc(p.uid)}" class="row" style="gap:8px;text-decoration:none;color:inherit">${M.av(p.uid,34)}<span><b>@${esc(M.name(p.uid))}</b><br><span class="small muted">${M.ago(p.at)}</span></span></a>
      ${own?`<button class="btn sm ghost" data-pdel="${esc(p.id)}">Delete</button>`:`<button class="btn sm ghost" data-prep="${esc(p.id)}|${esc(p.uid)}" aria-label="Report">${M.ic('flag')}</button>`}</div>
    <h3 style="margin:0 0 10px">${esc(p.q)}</h3>
    <div class="pgrid">${side('a',p.a,pa,na)}${side('b',p.b,pb,nb)}</div>
    <div class="small muted" style="margin-top:8px">${show?`${vs.length} vote${vs.length===1?'':'s'}`:'Tap the one you think wins'}</div>
  </article>`;
}

M.views.polls = v => {
  S.live = ['polls','pvotes','profiles'];
  if(S.local) { v.innerHTML = M.head('This or That','Sign in to vote and post polls.'); return; }
  if(!S.me.adult){ v.innerHTML = M.head('This or That','Vote on fits, cuts and pfp picks.') + `<div class="empty"><b>This or That is for players 18 and older</b><p class="muted">Like Mog Battles, it rates photos of people. You can still use Shorts, the community, crews and your glow-up plan.</p></div>`; return; }
  const all = visiblePolls(), mine = all.filter(p => p.uid === S.uid);
  const todo = all.filter(p => p.uid !== S.uid && !myVote(p.id)), done = all.filter(p => p.uid !== S.uid && myVote(p.id));
  const tab = S.pollTab || 'vote';
  const list = tab === 'vote' ? todo : tab === 'mine' ? mine : done;
  v.innerHTML = M.head('This or That', 'Post two photos. Everyone votes. Fits, cuts, pfp picks.', `<button class="btn p" id="pnew">${M.ic('plus')} New poll</button>`) +
    `<div class="row" style="gap:8px;margin-bottom:14px">${[['vote',`To vote (${todo.length})`],['done','Voted'],['mine',`My polls (${mine.length})`]].map(([k,l])=>`<button class="chip ${tab===k?'on':''}" data-pt="${k}">${l}</button>`).join('')}</div>` +
    (list.length ? `<div class="pollfeed">${list.slice(0,60).map(p=>pollCard(p)).join('')}</div>` :
      `<div class="empty"><b>${tab==='vote'?'You\'ve voted on everything':'Nothing here yet'}</b><p class="muted">${tab==='mine'?'Post your first poll: two fits, two cuts, two pfp picks.':'Post a poll of your own and get the community\'s pick.'}</p><button class="btn p" data-pnew2>Post a poll</button></div>`);
  v.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { S.pollTab = b.dataset.pt; M.render(); });
  v.querySelector('#pnew').onclick = () => M.newPoll();
  v.querySelector('[data-pnew2]') && (v.querySelector('[data-pnew2]').onclick = () => M.newPoll());
};

M.pollPeek = () => { // one poll to vote on, for Home
  if(S.local || !S.me?.adult) return '';
  const p = visiblePolls().find(p => p.uid !== S.uid && !myVote(p.id)); if(!p) return '';
  return `<section style="margin-top:16px"><div class="sec"><h2>This or That</h2><a class="small red" href="#polls">See all</a></div>${pollCard(p, true)}</section>`;
};

M.newPoll = () => {
  if(!S.me.adult) return M.toast('This or That is for players 18 and older.');
  let q = QS[0], A = null, B = null;
  const box = M.modal('', true);
  const pick = () => new Promise(res => { const i = document.createElement('input'); i.type='file'; i.accept='image/*,.heic,.heif'; i.onchange=()=>res(i.files[0]||null); i.addEventListener('cancel',()=>res(null)); i.click(); });
  const draw = () => {
    box.innerHTML = `<div class="row between"><h2 style="margin:0">New poll</h2><button class="btn sm" data-close>Cancel</button></div>
      <div class="row" style="gap:6px;margin:12px 0 8px">${QS.map(x=>`<button class="chip ${q===x?'on':''}" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <label class="f">Question<input type="text" id="pq" maxlength="60" value="${esc(q)}"></label>
      <div class="pgrid" style="margin-top:12px">${[['a',A],['b',B]].map(([k,f])=>`<button class="pside pick" data-pp="${k}">${f?`<img src="${f.url}" alt="">`:`<span class="pph">${M.ic('upload')}<b>${k==='a'?'This':'That'}</b><small>Add photo</small></span>`}<span class="ptag">${k==='a'?'THIS':'THAT'}</span></button>`).join('')}</div>
      <p class="small muted" style="margin:10px 0 0">Photos of yourself only. No nudity, no one under 18.</p>
      <p class="small red" id="pm" style="margin:6px 0 0"></p>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn p" id="pgo" ${A&&B?'':'disabled'}>Post poll</button></div>`;
    box.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { q = b.dataset.q; draw(); });
    box.querySelector('#pq').oninput = e => q = e.target.value;
    box.querySelectorAll('[data-pp]').forEach(b => b.onclick = async () => { const f = await pick(); if(!f) return;
      const m = box.querySelector('#pm'); m.className='small muted'; m.textContent='Getting the photo ready…';
      try{ const blob = await M.downscale(f, 1080); const o = {blob, url: URL.createObjectURL(blob)}; if(b.dataset.pp==='a') A = o; else B = o; draw(); }catch(e){ m.className='small red'; m.textContent = e.message||'Couldn\'t open that photo.'; } });
    box.querySelector('#pgo').onclick = async () => {
      const m = box.querySelector('#pm'), btn = box.querySelector('#pgo'); q = (q||'').trim() || QS[0];
      btn.disabled = true; m.className='small muted'; m.textContent='Checking and posting…';
      const mod = await M.moderate(q, 'poll question'); if(!mod.ok){ btn.disabled=false; m.className='small red'; return m.textContent = mod.why || 'That question isn\'t allowed.'; }
      try{
        const a = await M.upload(A.blob), b = await M.upload(B.blob);
        await M.col('polls').add({uid:S.uid, q:q.slice(0,60), a, b, at:Date.now()});
        M.close(); M.toast('Poll posted. Votes are coming in.', 'ok'); if(M.capOk('poll',3)) M.grant(15, 10, 'Posted a poll');
        S.pollTab = 'mine'; M.go('polls');
      }catch(e){ btn.disabled=false; m.className='small red'; m.textContent = e.message || 'Couldn\'t post. Try again.'; }
    };
  };
  draw();
};

document.addEventListener('click', async e => {
  const v = e.target.closest('[data-pv]');
  if(v && !v.disabled){ e.preventDefault(); const id = v.dataset.pv, c = v.dataset.pc;
    if(S.local) return M.toast('Sign in to vote.'); if(!S.me.adult) return M.toast('This or That is for players 18 and older.'); if(myVote(id)) return;
    v.closest('.pgrid')?.querySelectorAll('.pside').forEach(x => x.disabled = true);
    try{ await M.doc('pollvotes/' + id + '__' + S.uid).set({p:id, uid:S.uid, c, at:Date.now()});
      const p = (S.data.polls||[]).find(x => x.id === id);
      S.data.pvotes = [...(S.data.pvotes||[]), {id:id+'__'+S.uid, p:id, uid:S.uid, c}]; M.render();
      if(M.capOk('pvote', 25)) M.grant(3, 1, '');
      if(p && p.uid !== S.uid){ const n = votesFor(id).length; if(n === 1 || n % 10 === 0) M.notify(p.uid, n === 1 ? `Your poll "${p.q}" got its first vote` : `Your poll "${p.q}" hit ${n} votes`, 'polls'); }
    }catch(err){ M.toast('Couldn\'t vote. Try again.'); M.render(); }
  }
  const d = e.target.closest('[data-pdel]');
  if(d){ e.preventDefault(); if(!await M.ask('Delete this poll?','It comes down for everyone.','Delete',true)) return;
    const p = (S.data.polls||[]).find(x => x.id === d.dataset.pdel); await M.doc('polls/' + d.dataset.pdel).delete().catch(()=>{}); if(p){ M.unupload(p.a); M.unupload(p.b); } M.toast('Poll deleted'); }
  const r = e.target.closest('[data-prep]');
  if(r){ e.preventDefault(); const [id, uid] = r.dataset.prep.split('|'); M.report('pl', id, uid); }
});
}
