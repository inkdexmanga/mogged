/* MOGGED: before/after share cards, daily reward streak, weekly recap */
{
const S = M.S, esc = M.esc;
const RED = '#FF3030';
const loadImg = src => new Promise((res,rej)=>{ const i = new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=src; });
const cover = (ctx, img, x, y, w, h) => { const s = Math.max(w/img.width, h/img.height); const sw = w/s, sh = h/s; ctx.drawImage(img, (img.width-sw)/2, (img.height-sh)/2, sw, sh, x, y, w, h); };
const rr = (ctx,x,y,w,h,r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x,y,w,h,r) : ctx.rect(x,y,w,h); };
const toBlob = c => new Promise(r=>c.toBlob(r,'image/jpeg',.9));
const logo = (ctx, x, y, size, align='left') => { ctx.font = `${size}px Anton, Impact, sans-serif`; ctx.textAlign = align; ctx.fillStyle = '#fff'; const w = ctx.measureText('MOGGED').width; ctx.fillText('MOGGED', x, y); ctx.fillStyle = RED; ctx.fillText('.', align==='left'? x+w : align==='right'? x : x+w/2, y); ctx.textAlign='left'; };

/* ---------- before / after card ---------- */
M.makeBeforeAfter = async (a, b, angle, caption) => {
  await document.fonts?.ready;
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(W*.75, 0, 50, W*.75, 0, 1100); g.addColorStop(0,'#5a0000'); g.addColorStop(1,'#000'); ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
  const [ia, ib] = await Promise.all([loadImg(URL.createObjectURL(await M.fetchBlob(a.angles[angle]))), loadImg(URL.createObjectURL(await M.fetchBlob(b.angles[angle])))]);
  const pw = 500, ph = 760, top = 230;
  [[ia,40,a],[ib,W-40-pw,b]].forEach(([img,x],i)=>{ ctx.save(); rr(ctx,x,top,pw,ph,28); ctx.clip(); cover(ctx,img,x,top,pw,ph); ctx.restore(); ctx.lineWidth = 4; ctx.strokeStyle = i? RED : '#444'; rr(ctx,x,top,pw,ph,28); ctx.stroke(); });
  const days = Math.max(0, Math.round((b.at - a.at)/864e5));
  ctx.font = '64px Anton, Impact, sans-serif'; ctx.fillStyle = '#bbb'; ctx.fillText('BEFORE', 70, top+ph+90); ctx.fillStyle = '#fff'; ctx.textAlign='right'; ctx.fillText(`DAY ${days}`, W-70, top+ph+90); ctx.textAlign='left';
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(W/2, top+ph/2, 56, 0, Math.PI*2); ctx.fill(); ctx.fillStyle='#fff'; ctx.font = '54px Anton, Impact, sans-serif'; ctx.textAlign='center'; ctx.fillText('→', W/2, top+ph/2+20); ctx.textAlign='left';
  logo(ctx, 60, 140, 96);
  ctx.font = '600 34px Inter, sans-serif'; ctx.fillStyle = '#ddd'; ctx.textAlign='right'; ctx.fillText(`@${S.me.username}`, W-60, 128); ctx.textAlign='left';
  if(caption){ ctx.font = '700 40px Inter, sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign='center'; ctx.fillText(caption.slice(0,42), W/2, H-90); ctx.textAlign='left'; }
  ctx.font = '600 26px Inter, sans-serif'; ctx.fillStyle = '#888'; ctx.textAlign='center'; ctx.fillText('GLOW-UP TRACKED ON MOGGED', W/2, H-36); ctx.textAlign='left';
  return toBlob(c);
};
M.openBeforeAfter = () => {
  const cs = M.checkins?.() || [];
  if(cs.length < 2) return M.toast('Do at least two check-ins first, then make your before/after.');
  let A = cs[0].id, B = cs.at(-1).id, ang = 'front', blob = null;
  const box = M.modal('', true);
  const opt = sel => cs.map(c=>`<option value="${esc(c.id)}" ${c.id===sel?'selected':''}>${new Date(c.at).toLocaleDateString()}</option>`).join('');
  const draw = async () => {
    const a = cs.find(c=>c.id===A), b = cs.find(c=>c.id===B);
    const angs = M.ANGLES.filter(x=>a.angles?.[x.k] && b.angles?.[x.k]);
    if(!angs.some(x=>x.k===ang)) ang = angs[0]?.k || 'front';
    box.innerHTML = `<div class="row between"><h2 style="margin:0">Before / after</h2><button class="btn sm" data-close>Close</button></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:16px;margin-top:12px;align-items:start">
        <div id="bav" style="aspect-ratio:4/5;background:#111;border-radius:14px;overflow:hidden;display:grid;place-items:center;max-height:60vh">${M.loading('Making your card…')}</div>
        <div class="col">
          <div class="grid" style="grid-template-columns:1fr 1fr;gap:8px"><label class="f">Before<select id="ba">${opt(A)}</select></label><label class="f">After<select id="bb">${opt(B)}</select></label></div>
          <div class="row">${angs.map(x=>`<button class="chip ${ang===x.k?'on':''}" data-ang="${x.k}">${esc(x.n.replace(' (optional)',''))}</button>`).join('')}</div>
          <label class="f">Caption<input type="text" id="bc" maxlength="42" placeholder="e.g. 90 days of SPF + gym" value="${esc(box._c||'')}"></label>
          <p class="small muted" style="margin:0">Your check-in photos are private. They only become public if you post this card.</p>
          <div class="row"><button class="btn p" id="bst" disabled>Post to story</button><button class="btn" id="bpf" disabled>Post to profile</button></div>
        </div></div>`;
    box.querySelector('#ba').onchange = e => { A = e.target.value; draw(); };
    box.querySelector('#bb').onchange = e => { B = e.target.value; draw(); };
    box.querySelectorAll('[data-ang]').forEach(x=>x.onclick=()=>{ ang = x.dataset.ang; draw(); });
    const bc = box.querySelector('#bc'); bc.onchange = () => { box._c = bc.value; draw(); };
    try{ blob = await M.makeBeforeAfter(a, b, ang, box._c||''); const pv = box.querySelector('#bav'); if(!pv) return; pv.innerHTML = `<img src="${URL.createObjectURL(blob)}" alt="Before and after card" style="width:100%;height:100%;object-fit:contain">`; box.querySelector('#bst').disabled = box.querySelector('#bpf').disabled = !!S.local; }
    catch(e){ const pv = box.querySelector('#bav'); if(pv) pv.innerHTML = '<p class="small muted" style="padding:16px">Couldn\'t build the card. Try other check-ins.</p>'; }
    const post = async (kind) => {
      if(S.local) return M.toast('Sign in to post.');
      const cap = (box.querySelector('#bc').value||'').trim();
      if(cap){ const mod = await M.moderate(cap,'caption'); if(!mod.ok) return M.toast(esc(mod.why||'That caption isn\'t allowed.')); }
      try{ const img = await M.upload(blob);
        if(kind==='story') await M.col('stories').add({uid:S.uid, img, text:cap, bg:'', kind:'photo', vis:'public', at:Date.now()});
        else await M.col('wall').add({uid:S.uid, text: cap || 'My glow-up so far', img, vis:'public', at:Date.now()});
        M.close(); M.grant(30, 20, kind==='story'?'Before/after posted to story':'Before/after posted');
      }catch(e){ M.toast(esc(e.message||'Couldn\'t post')); }
    };
    box.querySelector('#bst').onclick = () => post('story'); box.querySelector('#bpf').onclick = () => post('wall');
  };
  draw();
};

/* ---------- daily reward streak (7-day track) ---------- */
const REWARDS = [20, 30, 40, 60, 80, 120, 250];
M.dailyReward = () => {
  if(!S.me?.username || !S.me.agreedAt) return;
  const t = M.today(); if(S.me.loginDay === t) return;
  const y = new Date(); y.setDate(y.getDate()-1);
  const gap = S.me.loginDay && M.streakAfterGap ? M.streakAfterGap(S.me.loginDay, S.me.loginStreak||0) : {streak: S.me.loginDay === M.today(y) ? (S.me.loginStreak||0) + 1 : 1, used:0};
  const streak = gap.streak;
  const idx = (streak-1) % 7, coins = REWARDS[idx], xp = 10 + idx*5;
  const box = M.modal(`<div style="text-align:center"><span class="pill red">Daily reward</span><h1 style="margin:12px 0 4px">Day ${streak}</h1><p class="muted" style="margin:0 0 16px">${gap.used?`A streak freeze saved your streak (${gap.used} used). `:streak>1?'Streak kept. ':''}Come back every day for bigger rewards.</p>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(68px,1fr));gap:6px;margin-bottom:18px">${REWARDS.map((c,i)=>`<div class="card" style="padding:10px 2px;text-align:center;${i===idx?'border-color:#FF3030;box-shadow:0 0 18px -4px #ff3030':i<idx?'opacity:.45':''}"><div class="small muted">Day ${i+1}</div><div class="coin small" style="justify-content:center;margin-top:4px">${c}</div>${i===6?'<div class="small red" style="margin-top:2px">Chest</div>':''}</div>`).join('')}</div>
    <button class="btn p" id="dr" style="min-width:200px">Claim <span class="coin">${coins}</span></button></div>`);
  box.querySelector('#dr').onclick = () => { M.close(); M.saveMe({loginDay:t, loginStreak:streak, bestLogin:Math.max(streak, S.me.bestLogin||0), freezes:Math.max(0,(S.me.freezes||0)-gap.used)}); M.streakMilestone&&M.streakMilestone(streak); M.grant(xp, coins, `Daily reward · day ${streak}`); if(idx===6) setTimeout(()=>M.grant(50,100,'Weekly chest'),900); };
};

/* ---------- weekly recap ---------- */
M.weekStats = () => {
  const since = Date.now() - 7*864e5;
  const wl = (S.priv.find(x=>x.id==='workouts')?.log||[]).filter(l=>l.at>since);
  const ci = (M.checkins?.()||[]).filter(c=>c.at>since).length;
  const bt = S.data.battles.filter(b=>b.status==='done' && b.at>since && (b.p1===S.uid||b.p2===S.uid));
  const won = bt.filter(b=>b.result?.winner===(b.p1===S.uid?'p1':'p2')).length;
  const myV = S.data.videos.filter(v=>v.uid===S.uid);
  const likes = S.likes.filter(l=>l.o===S.uid && l.u!==S.uid && l.at>since).length;
  const follows = S.follows.filter(f=>f.b===S.uid && f.at>since).length;
  const h = S.priv.find(x=>x.id==='habits')?.log||{}; let habits = 0; for(const [d,arr] of Object.entries(h)){ if(new Date(d+'T12:00').getTime()>since) habits += arr.length; }
  const top = myV.map(v=>({v, n:M.viewCount(v.id)})).sort((a,b)=>b.n-a.n)[0];
  return {workouts:wl.length, mins:wl.reduce((n,l)=>n+(l.mins||0),0), checkins:ci, battles:bt.length, won, likes, follows, habits, top};
};
M.recapCard = () => {
  const s = M.weekStats(); const total = s.workouts + s.checkins + s.battles + s.habits + s.likes;
  if(!total) return '';
  const cells = [['Workouts',s.workouts],['Minutes',s.mins],['Check-ins',s.checkins],['Habits',s.habits],['Battles won',`${s.won}/${s.battles}`],['New likes',s.likes],['New followers',s.follows]].filter(([,v])=>v && v!=='0/0');
  return `<section class="card" style="margin-top:16px"><div class="row between"><div><h3 style="margin:0">Your week</h3><div class="small muted">Last 7 days</div></div><button class="btn sm" id="recapShare">${M.ic('share')} Share</button></div>
    <div class="row" style="margin-top:12px;gap:18px">${cells.map(([l,v])=>`<div class="stat"><b>${esc(v)}</b><span>${l}</span></div>`).join('')}</div></section>`;
};
M.shareRecap = async () => {
  if(S.local) return M.toast('Sign in to share.');
  await document.fonts?.ready; const s = M.weekStats();
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width=W; c.height=H; const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#3a0000'); g.addColorStop(.5,'#0a0a0a'); g.addColorStop(1,'#000'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  logo(ctx, 80, 200, 110);
  ctx.font='600 40px Inter, sans-serif'; ctx.fillStyle='#ccc'; ctx.fillText(`@${S.me.username}'s week`, 84, 280);
  const rows = [['WORKOUTS', s.workouts], ['MINUTES TRAINED', s.mins], ['CHECK-INS', s.checkins], ['HABITS DONE', s.habits], ['BATTLES WON', `${s.won}/${s.battles}`], ['NEW LIKES', s.likes]];
  rows.forEach(([l,v],i)=>{ const y = 470 + i*220; ctx.fillStyle = i%2? '#fff' : RED; ctx.font='150px Anton, Impact, sans-serif'; ctx.fillText(String(v), 84, y); ctx.fillStyle='#aaa'; ctx.font='700 38px Inter, sans-serif'; ctx.fillText(l, 90, y+56); });
  ctx.fillStyle='#777'; ctx.font='600 30px Inter, sans-serif'; ctx.textAlign='center'; ctx.fillText('RATE. IMPROVE. COMPETE. MOG.', W/2, H-80);
  const blob = await toBlob(c);
  const box = M.modal(`<div class="row between"><h2 style="margin:0">Share your week</h2><button class="btn sm" data-close>Close</button></div><img src="${URL.createObjectURL(blob)}" alt="Weekly recap" style="height:min(60vh,520px);margin:12px auto;border-radius:12px"><div class="row" style="justify-content:center"><button class="btn p" id="rs">Post to story</button></div>`);
  box.querySelector('#rs').onclick = async () => { try{ const img = await M.upload(blob, {private:true}); await M.col('stories').add({uid:S.uid, img, text:'', bg:'', kind:'photo', vis:'public', at:Date.now()}); M.close(); M.grant(15,10,'Recap posted to story'); }catch(e){ M.toast(esc(e.message||'Couldn\'t post')); } };
};
document.addEventListener('click', e => { if(e.target.closest('#recapShare')) M.shareRecap(); if(e.target.closest('[data-ba]')) M.openBeforeAfter(); });
}
