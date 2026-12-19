/* MOGGED: scheduled multi-angle check-ins (weekly or every 2 weeks) */
{
const S = M.S, esc = M.esc;
M.ANGLES = [
  {k:'front', n:'Front', req:true, tip:'Look straight into the lens. Phone at eye level, about an arm\'s length away. Neutral face.'},
  {k:'l45', n:'Left 45°', tip:'Turn your head halfway to your left, so your right cheek faces the camera. Keep your chin level.'},
  {k:'r45', n:'Right 45°', tip:'Turn halfway to your right, so your left cheek faces the camera. Chin level.'},
  {k:'lp', n:'Left profile', tip:'Turn fully to your left, so the camera sees the right side of your face. Look at a fixed point.'},
  {k:'rp', n:'Right profile', tip:'Turn fully to your right, so the camera sees the left side of your face.'},
  {k:'body', n:'Full body (optional)', tip:'Stand 2–3 m away, relaxed posture, same outfit type each time. Mirror selfies are fine.'}];

/* simple head outlines so people match the pose every time */
const guide = k => {
  const s = 'fill="none" stroke="#FF3030" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="6 5"';
  const g = {
    front:`<ellipse cx="50" cy="52" rx="24" ry="31" ${s}/><path d="M26 54c-5 0-5 11 1 12M74 54c5 0 5 11-1 12M40 48h7M53 48h7M50 52v10M43 70c4 3 10 3 14 0" ${s}/><path d="M50 4v8M50 92v6" stroke="#666" stroke-width="1.5"/>`,
    l45:`<path d="M66 28c-6-8-20-10-30-4-10 6-14 20-12 34 2 13 9 24 20 27 9 2 16-3 20-10l6-12-4-4 3-6c-1-10-1-18-3-25z" ${s}/><path d="M40 50c4 7 4 13 3 18" ${s}/>`,
    r45:`<g transform="translate(100 0) scale(-1 1)"><path d="M66 28c-6-8-20-10-30-4-10 6-14 20-12 34 2 13 9 24 20 27 9 2 16-3 20-10l6-12-4-4 3-6c-1-10-1-18-3-25z" ${s}/><path d="M40 50c4 7 4 13 3 18" ${s}/></g>`,
    lp:`<path d="M62 20c-16-6-34 2-38 20-3 14 2 30 14 38 8 5 18 6 24 2l2-8 6-2-2-8 5-3-4-6c0-10-1-22-7-33z" ${s}/><circle cx="40" cy="50" r="5" ${s}/>`,
    rp:`<g transform="translate(100 0) scale(-1 1)"><path d="M62 20c-16-6-34 2-38 20-3 14 2 30 14 38 8 5 18 6 24 2l2-8 6-2-2-8 5-3-4-6c0-10-1-22-7-33z" ${s}/><circle cx="40" cy="50" r="5" ${s}/></g>`,
    body:`<circle cx="50" cy="16" r="9" ${s}/><path d="M50 25v34M34 34h32M50 59l-10 34M50 59l10 34M34 34l-6 24M66 34l6 24" ${s}/>`};
  return `<svg viewBox="0 0 100 100" style="width:100%;height:100%" aria-hidden="true">${g[k]}</svg>`;
};

M.ciEvery = () => S.me?.checkinDays || 7;
M.checkins = () => S.priv.filter(x=>x.kind==='checkin').sort((a,b)=>a.at-b.at);
M.ciDue = () => { const c = M.checkins(); const last = c.at(-1); if(!last) return {due:true, first:true, days:0};
  const next = last.at + M.ciEvery()*864e5; const days = Math.ceil((next-Date.now())/864e5); return {due: days<=0, days, next, overdue: Math.max(0,-days)}; };

/* banner used on Home and Glow-Up */
M.ciBanner = () => { if(!S.me?.username) return ''; const d = M.ciDue(); if(!d.due) return '';
  return `<section class="card glow" style="margin:16px 0;display:flex;gap:16px;align-items:center;flex-wrap:wrap"><span style="width:44px;height:44px;color:#FF3030">${M.ic('analysis')}</span>
    <div style="flex:1;min-width:200px"><b style="font-size:18px">${d.first?'Take your first check-in':'Your '+(M.ciEvery()===7?'weekly':'2-week')+' check-in is due'}</b><div class="small muted">${d.first?'Photos from 5 angles set your Day 0. Takes about 2 minutes.':d.overdue?`${d.overdue} day${d.overdue>1?'s':''} overdue. Same light and spot as last time.`:'Same light, same spot, 5 angles. About 2 minutes.'}</div></div>
    <button class="btn p" data-ci-start>Start check-in</button></section>`; };
document.addEventListener('click', e => { if(e.target.closest('[data-ci-start]')) M.startCheckin(); });

/* the guided flow */
M.startCheckin = () => {
  const shots = {}; let i = 0; const last = M.checkins().at(-1);
  const box = M.modal('', true);
  const draw = () => {
    const a = M.ANGLES[i]; const have = shots[a.k]; const prev = last?.angles?.[a.k];
    box.innerHTML = `<div class="row between"><span class="pill red">Check-in · ${i+1}/${M.ANGLES.length}</span><button class="btn sm" id="cx">Cancel</button></div>
     <div class="bar" style="margin:12px 0"><i style="width:${i/M.ANGLES.length*100}%"></i></div>
     <h2 style="margin:6px 0">${esc(a.n)}</h2><p class="muted small">${esc(a.tip)}</p>
     <div class="grid" style="grid-template-columns:repeat(${prev?2:1},minmax(0,1fr));gap:10px">
       ${prev?`<div><div class="small muted" style="margin-bottom:4px">Last time · match this</div><img src="${M.blob(prev)}" alt="" style="display:block;height:min(46vh,420px);aspect-ratio:3/4;width:auto;max-width:100%;margin:auto;object-fit:cover;border-radius:12px;opacity:.85"></div>`:''}
       <div><div class="small muted" style="margin-bottom:4px">${have?'This week':'Tap to take or choose'}</div>
       <button id="shot" style="display:grid;height:min(46vh,420px);aspect-ratio:3/4;width:auto;max-width:100%;margin:auto;border:2px dashed #333;border-radius:12px;background:#050505;cursor:pointer;padding:0;overflow:hidden;position:relative;place-items:center">
         ${have?`<img src="${URL.createObjectURL(have)}" alt="" style="width:100%;height:100%;object-fit:cover">`:`<div style="width:62%;opacity:.9">${guide(a.k)}</div><span class="small muted" style="position:absolute;bottom:10px">${M.ic('upload')} Take photo</span>`}
       </button></div></div>
     <div class="row" style="justify-content:space-between;margin-top:14px">${i?'<button class="btn" id="bk">Back</button>':'<span></span>'}
       <div class="row">${!a.req&&!have?'<button class="btn ghost" id="sk">Skip</button>':''}<button class="btn p" id="nx" ${a.req&&!have?'disabled':''}>${i===M.ANGLES.length-1?'Review':'Next'}</button></div></div>`;
    box.querySelector('#cx').onclick = M.close;
    box.querySelector('#shot').onclick = async () => { const f = await M.pickFile('image/*', true, {guide: a.k==='front', title: a.n}); if(!f) return; try{ shots[a.k] = await M.downscale(f, 1100); draw(); }catch(e){ M.toast(esc(e.message)); } };
    box.querySelector('#bk')&&(box.querySelector('#bk').onclick=()=>{ i--; draw(); });
    box.querySelector('#sk')&&(box.querySelector('#sk').onclick=()=>{ i++; i<M.ANGLES.length? draw() : review(); });
    box.querySelector('#nx').onclick = () => { i++; i<M.ANGLES.length? draw() : review(); };
  };
  const review = () => {
    const got = M.ANGLES.filter(a=>shots[a.k]);
    box.innerHTML = `<div class="row between"><h2 style="margin:0">Review check-in</h2><button class="btn sm" id="cx">Cancel</button></div>
     <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin:14px 0">${got.map(a=>`<div><img src="${URL.createObjectURL(shots[a.k])}" alt="" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:10px"><div class="small muted" style="text-align:center">${esc(a.n)}</div></div>`).join('')}</div>
     <label class="f">Note (optional)<input type="text" id="cn" maxlength="140" placeholder="e.g. Started retinol, new haircut"></label>
     <div class="row" style="margin:10px 0">${['skincare','hair','fitness','grooming','style','sleep'].map(t=>`<button class="chip" data-tag="${t}">${t}</button>`).join('')}</div>
     ${S.me.adult?'<label class="row small"><input type="checkbox" id="ca"> Run an AI analysis on the front photo (counts toward your daily limit)</label>':''}
     <p class="small muted">Saved privately to your glow-up timeline. Only you can see check-in photos.</p><p class="small red" id="ce"></p>
     <div class="row" style="justify-content:flex-end"><button class="btn" id="bk">Back</button><button class="btn p" id="sv">Save check-in</button></div>`;
    const tags = new Set();
    box.querySelectorAll('[data-tag]').forEach(b=>b.onclick=()=>{ const t=b.dataset.tag; tags.has(t)?tags.delete(t):tags.add(t); b.classList.toggle('on'); });
    box.querySelector('#cx').onclick = M.close;
    box.querySelector('#bk').onclick = () => { i = M.ANGLES.length-1; draw(); };
    box.querySelector('#sv').onclick = async () => {
      const btn = box.querySelector('#sv'); btn.disabled = true; btn.textContent = 'Saving…';
      const before = M.ciDue();
      try{
        const angles = {}; for(const a of got) angles[a.k] = await M.upload(shots[a.k], {private:true});
        const id = 'ci-'+M.rid(), at = Date.now(), note = box.querySelector('#cn').value.trim().slice(0,140);
        const early = !before.first && !before.due;
        const onTime = before.first || (before.overdue||0) <= 2;
        const streak = early ? (S.me.ciStreak||0) : onTime ? (S.me.ciStreak||0)+1 : 1;
        await M.myCol().doc(id).set({kind:'checkin', at, angles, note, tags:[...tags]});
        await M.myCol().doc('p-'+M.rid()).set({kind:'progress', at, photo:angles.front, note: note || 'Check-in', tags:[...tags,'check-in'], checkinId:id});
        M.saveMe({ciStreak:streak, ciBest:Math.max(streak, S.me.ciBest||0)});
        const runAI = box.querySelector('#ca')?.checked;
        M.close();
        if(early) M.grant(10, 0, 'Extra check-in saved'); else M.grant(60 + Math.min(streak,10)*5, 35 + (streak%4===0?100:0), streak>1?`Check-in streak ${streak} · next in ${M.ciEvery()} days`:`Check-in saved · next in ${M.ciEvery()} days`);
        M.completeChallenge('progress');
        if(runAI){ M.analyzeStart?.(shots.front); }
        else M.go('glowup','checkins');
      }catch(e){ box.querySelector('#ce').textContent = e.message || 'Couldn\'t save. Try again.'; btn.disabled=false; btn.textContent='Save check-in'; }
    };
  };
  draw();
};

/* Check-ins tab inside Glow-Up */
const CI = {a:'front', x:null, y:null};
M.checkinTab = el => {
  const cs = M.checkins(); const d = M.ciDue();
  const every = M.ciEvery();
  const head = `<div class="card" style="margin-bottom:16px"><div class="row between" style="flex-wrap:nowrap;gap:12px"><div><h3 style="margin:0">Angle check-ins</h3><div class="small muted">${d.first?'Take photos from the same angles to see real progress':d.due?`<span class="red">Due now</span>`:`Next one in ${d.days} day${d.days>1?'s':''}`}${S.me.ciStreak?` · 🔥 ${S.me.ciStreak} in a row`:''}</div></div>
    <button class="btn ${d.due||d.first?'p':''}" data-ci-start>${d.due||d.first?'Check in':'Check in early'}</button></div>
    <details class="mini"><summary class="small muted">Reminder &amp; rewards</summary><div class="row" style="margin-top:8px"><label class="small muted" for="cf">Remind me</label><select id="cf" style="width:auto"><option value="7" ${every===7?'selected':''}>Every week</option><option value="14" ${every===14?'selected':''}>Every 2 weeks</option></select></div>
    <p class="small muted" style="margin:8px 0 0">Checking in on time keeps your streak, and every 4th in a row pays a <span class="coin">100</span> bonus. Best streak: ${S.me.ciBest||0}.</p></details>
    ${cs.length>=2?'<button class="btn sm" data-ba style="margin-top:10px">Compare before / after</button>':''}</div>`;
  if(!cs.length){ el.innerHTML = head + `<div class="empty"><b>Start your angle library</b>Front, both 45° angles, both profiles and an optional full-body shot. Repeating the same angles is what makes real progress visible.</div>`; bind(el); return; }
  if(!CI.x || !cs.some(c=>c.id===CI.x)) CI.x = cs[0].id; if(!CI.y || !cs.some(c=>c.id===CI.y)) CI.y = cs.at(-1).id;
  const X = cs.find(c=>c.id===CI.x), Y = cs.find(c=>c.id===CI.y);
  const opt = sel => cs.map(c=>`<option value="${esc(c.id)}" ${c.id===sel?'selected':''}>${new Date(c.at).toLocaleDateString()}${c.note?' · '+esc(c.note.slice(0,24)):''}</option>`).join('');
  const pic = (c,k) => c?.angles?.[k] ? `<img src="${M.blob(c.angles[k])}" alt="" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px">` : '<div class="empty" style="aspect-ratio:3/4;display:grid;place-items:center">Not taken</div>';
  const days = Math.round((Y.at-X.at)/864e5);
  el.innerHTML = head + `${M.timelapseReady&&M.timelapseReady()?`<section class="card glow" style="margin-bottom:16px;display:flex;gap:14px;align-items:center"><span style="font-size:34px">🎬</span><div style="flex:1"><b>Make your glow-up video</b><div class="small muted">Your front photos, lined up on your eyes, from day 1 to now. Ready to post.</div></div><button class="btn p" data-timelapse>Make video</button></section>`:''}
   <div class="card"><div class="row between"><h3 style="margin:0">Compare an angle</h3><span class="pill">${days} days apart</span></div>
    <div class="tabs" style="margin:12px 0">${M.ANGLES.map(a=>`<button class="chip ${CI.a===a.k?'on':''}" data-ang="${a.k}">${esc(a.n.replace(' (optional)',''))}</button>`).join('')}</div>
    <div class="grid g2"><div><label class="f">Before<select id="cx1">${opt(CI.x)}</select></label><div style="margin-top:8px">${pic(X,CI.a)}</div></div><div><label class="f">After<select id="cx2">${opt(CI.y)}</select></label><div style="margin-top:8px">${pic(Y,CI.a)}</div></div></div>
    ${S.me.adult&&X.angles?.[CI.a]&&Y.angles?.[CI.a]&&X.id!==Y.id?'<button class="btn" id="aic" style="margin-top:12px">AI: describe the changes at this angle</button><div id="aio"></div>':''}</div>
   <details class="fold" style="margin-top:16px"><summary><span style="font-size:20px">🗂️</span><div style="flex:1"><b>All check-ins</b><div class="small muted">${cs.length} saved · delete or review old ones</div></div></summary><div class="fbody"><div class="list">${cs.slice().reverse().map(c=>`<div class="card" style="padding:12px"><div class="row between"><b>${new Date(c.at).toLocaleDateString()}</b><div class="row">${(c.tags||[]).map(t=>`<span class="pill">${esc(t)}</span>`).join('')}<button class="btn ghost sm" data-delci="${esc(c.id)}" aria-label="Delete">${M.ic('trash')}</button></div></div>${c.note?`<div class="small muted">${esc(c.note)}</div>`:''}
     <div class="scroll" style="display:flex;gap:8px;margin-top:8px">${M.ANGLES.filter(a=>c.angles?.[a.k]).map(a=>`<div style="flex:none;width:92px"><img src="${M.blob(c.angles[a.k])}" alt="${esc(a.n)}" style="width:92px;aspect-ratio:3/4;object-fit:cover;border-radius:8px"><div class="small muted" style="text-align:center;font-size:11px">${esc(a.n.replace(' (optional)',''))}</div></div>`).join('')}</div></div>`).join('')}</div></div></details>`;
  bind(el);
  el.querySelectorAll('[data-ang]').forEach(b=>b.onclick=()=>{ CI.a=b.dataset.ang; M.render(); });
  el.querySelector('#cx1').onchange = e => { CI.x=e.target.value; M.render(); };
  el.querySelector('#cx2').onchange = e => { CI.y=e.target.value; M.render(); };
  el.querySelector('#aic')&&(el.querySelector('#aic').onclick=async()=>{ const o=el.querySelector('#aio'); o.innerHTML=M.loading('Comparing…');
    try{ const r = await M.compareProgress(await M.fetchBlob(X.angles[CI.a]), await M.fetchBlob(Y.angles[CI.a]), days);
      o.innerHTML = `<div class="grid g2" style="margin-top:10px"><div><b class="red">What changed</b><ul>${(r.changes||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div><div><b>Stayed the same</b><ul>${(r.same||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div></div><p class="note">Reliability: <b>${esc(r.reliability||'')}</b>. ${esc(r.reliabilityNote||'')}</p>`; }
    catch(e){ o.innerHTML = `<p class="small red">${esc(e.message||'Compare failed')}</p>`; } });
  el.querySelectorAll('[data-delci]').forEach(b=>b.onclick=async()=>{ const c=cs.find(x=>x.id===b.dataset.delci); if(!await M.ask('Delete this check-in?','All its photos are removed for good.','Delete')) return;
    await M.myCol().doc(c.id).delete(); const p=S.priv.find(x=>x.checkinId===c.id); if(p) await M.myCol().doc(p.id).delete(); Object.values(c.angles||{}).forEach(M.unupload); M.toast('Deleted','ok'); });
};
function bind(el){ const f = el.querySelector('#cf'); if(f) f.onchange = () => { M.saveMe({checkinDays:+f.value}); M.toast(`Check-ins every ${+f.value===7?'week':'2 weeks'}`,'ok'); M.render(); }; }
}
