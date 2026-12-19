/* MOGGED views: AI analysis + glow-up tracker */
{
const S = M.S, esc = M.esc;
const A = {file:null, blob:null, url:'', busy:false, result:null, keep:true, err:''};
M.openAnalysis = rec => { A.result = rec; A.url = rec.photo ? M.blob(rec.photo) : ''; A.blob = null; };

M.radar = (scores, compare) => {
  const n = M.CATS.length, cx=170, cy=170, R=118;
  const pt = (i,v) => { const a = -Math.PI/2 + i*2*Math.PI/n; return [cx+Math.cos(a)*R*v/10, cy+Math.sin(a)*R*v/10]; };
  const poly = sc => M.CATS.map(([k],i)=>pt(i, sc[k]||0).map(x=>x.toFixed(1)).join(',')).join(' ');
  const rings = [2,4,6,8,10].map(r=>`<polygon points="${M.CATS.map((_,i)=>pt(i,r).join(',')).join(' ')}" fill="none" stroke="#2a2a2a"/>`).join('');
  const spokes = M.CATS.map((_,i)=>{ const [x,y]=pt(i,10); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#222"/>`; }).join('');
  const labels = M.CATS.map(([k,l],i)=>{ const [x,y]=pt(i,12.1); return `<text x="${x}" y="${y}" fill="#bbb" font-size="11" font-weight="600" text-anchor="${x<cx-5?'end':x>cx+5?'start':'middle'}" dominant-baseline="middle">${esc(l.split(' ')[0])}</text>`; }).join('');
  return `<svg viewBox="-60 0 460 340" role="img" aria-label="Score radar" style="width:100%;max-width:440px;display:block;margin:auto">${rings}${spokes}
   ${compare?`<polygon points="${poly(compare)}" fill="rgba(217,221,227,.12)" stroke="#d9dde3" stroke-width="2" stroke-dasharray="4 3"/>`:''}
   <polygon points="${poly(scores)}" fill="rgba(255,48,48,.25)" stroke="#FF3030" stroke-width="2.5" style="filter:drop-shadow(0 0 8px #ff3030)"/>
   ${M.CATS.map(([k],i)=>{ const [x,y]=pt(i,scores[k]||0); return `<circle cx="${x}" cy="${y}" r="3.5" fill="#fff"/>`; }).join('')}${labels}</svg>`;
};
const scoreMap = r => Object.fromEntries(Object.entries(r.categories||{}).map(([k,c])=>[k,c.score]));

const tipsCard = `<div class="card"><h3>For a consistent score</h3><div class="list small">
  ${['Face the camera straight on, phone at eye level, about an arm\'s length away','Soft, even light in front of you: a window works. No harsh overhead light','Neutral expression, hair off the face, no sunglasses or hats','No filters, beauty modes or edits. Filtered photos are rejected','Use the same setup every time so your timeline compares fairly'].map(t=>`<div class="row" style="flex-wrap:nowrap;align-items:flex-start"><span class="red">${M.ic('check')}</span><span>${t}</span></div>`).join('')}</div>
  <p class="small muted" style="margin:12px 0 0">Scores are approximate AI feedback about how a photo presents. Lighting, angle, expression and camera quality all move them. They are not a measure of your worth.</p></div>`;

M.views.analysis = v => {
  S.live = ['priv'];
  if(!S.me.adult){ v.innerHTML = M.head('AI Analysis','') + `<div class="empty"><b>Face scoring is for adults</b>You can still track routines, habits and an AI glow-up plan.<div style="margin-top:12px"><a class="btn p" href="#glowup">Open Glow-Up</a></div></div>`; return; }
  if(!S.sample) M.loadFaceModel().catch(()=>{});
  const hist = S.priv.filter(x=>x.kind==='analysis').sort((a,b)=>b.at-a.at);
  const todayN = hist.filter(h=>M.today(new Date(h.at))===M.today()).length;
  const LIMIT = 5;
  if(A.result){ renderResult(v, A.result, A.url, hist); return; }
  v.innerHTML = (M.firstRunBanner?M.firstRunBanner('scan'):'') + M.head('AI Analysis', S.sample ? 'Upload a clear selfie. The AI scores 12 categories and writes what\'s working and what to try.' : 'Upload a clear selfie. On-device face AI maps 478 points on your face and scores 12 categories. Your photo is analyzed right on your phone or laptop.') + `
  <div class="grid g2">
    <div class="card glow">
      <div id="drop" style="border:2px dashed #333;border-radius:14px;aspect-ratio:4/5;max-height:520px;display:grid;place-items:center;overflow:hidden;cursor:pointer;background:#050505;position:relative">
        ${A.url?`<img src="${A.url}" alt="Your photo" style="width:100%;height:100%;object-fit:cover">`:`<div class="scanzone"><svg viewBox="0 0 120 150" class="scanface" aria-hidden="true"><ellipse cx="60" cy="72" rx="40" ry="54" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 5"/><path d="M38 64q8-6 16 0M66 64q8-6 16 0M52 100q8 6 16 0M60 70v16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M6 22V6h16M98 6h16v16M114 128v16H98M22 144H6v-16" fill="none" stroke="#FF3030" stroke-width="3"/></svg><i class="scanline"></i><b>Tap to scan your face</b><div class="small muted">Take a selfie or upload any photo. It's analyzed on your device.</div></div>`}
        ${A.busy?`<div style="position:absolute;inset:0;background:#000b;display:grid;place-items:center;text-align:center"><div><div class="spin"></div><b id="aStep">Analyzing your photo…</b><div class="small muted">${S.sample?'This takes 15–40 seconds':'First scan loads the face model (a few seconds)'}</div></div></div>`:''}
      </div>
      <label class="row small" style="margin:14px 0"><input type="checkbox" id="keep" ${A.keep?'checked':''}> Save this photo privately to my glow-up timeline</label>
      ${A.err?`<div class="note" style="margin-bottom:12px">${esc(A.err)}</div>`:''}
      <div class="row"><button class="btn" id="snapcam" ${A.busy?'disabled':''}>${M.ic('eye')} Use camera</button><button class="btn" id="pick" ${A.busy?'disabled':''}>${A.url?'Change photo':'Choose photo'}</button><button class="btn p" id="go" ${!A.blob||A.busy||todayN>=LIMIT?'disabled':''}>Analyze</button></div>
      <p class="small muted" style="margin-top:10px">${todayN}/${LIMIT} analyses today. A daily cap keeps this about progress, not constant checking.</p>
    </div>
    <div class="col">${tipsCard}
      <div class="card"><h3>How the score works</h3><p class="small muted">The overall score is a weighted average. Heavier weights go to things you can improve, like skin and overall harmony.</p>
        <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 16px">${M.CATS.map(([k,l,w])=>`<div class="row between small"><span>${l}</span><span class="muted">×${w}</span></div>`).join('')}</div></div>
    </div>
  </div>
  <div class="sec"><h2>History</h2></div>
  ${hist.length? `<div class="list">${hist.map(h=>`<div class="li">${h.photo?`<img src="${M.blob(h.photo)}" alt="" style="width:48px;height:60px;object-fit:cover;border-radius:8px">`:'<span class="av">—</span>'}<div style="flex:1"><b>${M.fmt(h.overall)}</b> <span class="muted small">overall · ${new Date(h.at).toLocaleDateString()}</span><div class="small muted">${esc((h.summary||'').slice(0,110))}</div></div><button class="btn sm" data-open="${esc(h.id)}">View</button><button class="btn sm ghost" data-del="${esc(h.id)}" aria-label="Delete">${M.ic('trash')}</button></div>`).join('')}</div>`
   : `<div class="empty"><b>No analyses yet</b>Your results show up here. Only you can see them.</div>`}`;
  const drop = v.querySelector('#drop');
  const take = async f => { if(!f) return; A.err=''; try{ A.blob = await M.downscale(f,1024); A.file=f; if(A.url) URL.revokeObjectURL(A.url); A.url = URL.createObjectURL(A.blob); M.render(); }catch(e){ A.err=e.message; M.render(); } };
  drop.onclick = async () => { if(!A.busy) take(await M.pickFile('image/*', true, {guide:true, title:'Face scan'})); };
  v.querySelector('#snapcam') && (v.querySelector('#snapcam').onclick = async () => take(await M.pickFile('image/*', true, {guide:true, title:'Face scan'})));
  v.querySelector('#pick').onclick = async () => take(await M.pickFile('image/*'));
  drop.ondragover = e => { e.preventDefault(); drop.style.borderColor='#FF3030'; };
  drop.ondragleave = () => drop.style.borderColor='#333';
  drop.ondrop = e => { e.preventDefault(); take(e.dataTransfer.files[0]); };
  v.querySelector('#keep').onchange = e => A.keep = e.target.checked;
  v.querySelector('#go').onclick = run;
  v.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{ const h=hist.find(x=>x.id===b.dataset.open); A.result=h; A.url=h.photo?M.blob(h.photo):''; A.blob=null; M.render(); });
  v.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>M.deletePriv(b.dataset.del));
};

async function run(){
  A.busy = true; A.err=''; M.render();
  const steps = ['Checking photo quality…','Reading facial proportions…','Scoring 12 categories…','Writing your breakdown…']; let i=0;
  const t = setInterval(()=>{ const e=M.$('#aStep'); if(e) e.textContent=steps[Math.min(++i,steps.length-1)]; }, S.sample?7000:1200);
  try{
    const r = await M.analyzeFace(A.blob, S.me.goals||[]);
    if(!r.eligible){ A.err = 'This photo can\'t be scored: '+(r.reason||'it doesn\'t meet the photo rules')+(r.quality?.tip?' Tip: '+r.quality.tip:''); return; }
    const sc = scoreMap(r); const overall = M.overall(sc);
    let photo = '';
    if(A.keep){ try{ photo = await M.upload(A.blob, {private:true}); }catch(e){ M.toast(esc(e.message)); } }
    const rec = {kind:'analysis', at:Date.now(), photo, overall, scores:sc, categories:r.categories, quality:r.quality, summary:r.summary, strongest:r.strongest, focus:r.focus, faceShape:r.faceShape||null};
    const id = 'a-'+M.rid();
    await M.write(()=>M.myCol().doc(id).set(rec),'save your analysis');
    if(photo) await M.myCol().doc('p-'+M.rid()).set({kind:'progress', at:rec.at, photo, note:'AI analysis check-in', overall, analysisId:id, tags:['analysis']}).catch(()=>{});
    A.result = {id, ...rec};
    if(M.capOk('scan',2)) M.grant(40, 20, 'AI analysis complete'); else M.grant(10,0,'AI analysis complete');
    if(photo) M.completeChallenge('progress');
    if(S.me.privacy?.progress==='public') M.updateImprovement();
  }catch(e){
    A.err = e.code==='not_granted' ? 'AI access wasn\'t allowed. Approve the prompt to use analysis.' : e.code==='rate_limited' ? 'Too many requests right now. Wait a minute and try again.' : (e.message||'Analysis failed. Try again.');
  }finally{ clearInterval(t); A.busy=false; M.render(); }
}

function renderResult(v, r, url, hist){
  const sc = r.scores || scoreMap(r);
  const prev = hist.filter(h=>h.at<r.at)[0];
  const sorted = Object.entries(r.categories).sort((a,b)=>b[1].score-a[1].score);
  const confPill = c => `<span class="pill ${c==='high'?'ok':c==='low'?'warn':''}">${c} confidence</span>`;
  v.innerHTML = `<div class="row between" style="margin-bottom:16px"><button class="btn sm" id="back">← New analysis</button><span class="small muted">${new Date(r.at).toLocaleString()} · private to you</span></div>
  <section class="card glow" style="padding:clamp(18px,3vw,32px)">
    <div class="grid g2" style="align-items:center">
      <div class="row" style="gap:20px;flex-wrap:nowrap;align-items:flex-start">
        ${url?`<img src="${url}" alt="Analyzed photo" style="width:clamp(96px,28vw,180px);flex:0 0 auto;aspect-ratio:4/5;object-fit:cover;border-radius:14px;border:1px solid #333">`:''}
        <div><div class="small muted">Overall presentation</div>
          <div style="font-family:var(--fd);font-size:clamp(72px,12vw,120px);line-height:.95" class="nm-grad">${M.fmt(r.overall)}</div>
          ${prev?`<span class="pill ${r.overall>=prev.overall?'ok':'warn'}">${r.overall>=prev.overall?'+':''}${M.fmt(r.overall-prev.overall)} vs ${new Date(prev.at).toLocaleDateString()}</span>`:''}
          <p style="margin-top:12px">${esc(r.summary)}</p>
          <div class="row"><span class="small muted">Strongest:</span>${(r.strongest||[]).map(k=>`<span class="pill red">${esc(M.catName(k))}</span>`).join('')}</div>
          <div class="row" style="margin-top:12px"><button class="btn p sm" id="shareScore">${M.ic('share')} Share my score</button><button class="btn sm" data-vsscore="${r.overall}">${M.ic('battles')} Challenge a friend</button></div>
          ${S.firstRun?`<div class="frnext"><div><b>Nice scan. Step 2 of 3:</b> tell us the look you're going for and get a plan built around your face and goals.</div><button class="btn p sm" data-frquiz>Build my blueprint →</button></div>`:(!M.S.priv.some(x=>x.id==='blueprint')?`<div class="frnext"><div><b>Turn this into a plan.</b> Answer a few quick questions and get hairstyles, routines and tips made for you.</div><button class="btn sm" data-frquiz>Build my blueprint</button></div>`:'')}
        </div>
      </div>
      <div>${M.radar(sc, prev?.scores)}${prev?'<p class="small muted" style="text-align:center">Dashed line: your previous analysis</p>':''}</div>
    </div>
  </section>
  <div id="fsbox">${M.faceShapeCard?M.faceShapeCard(r.faceShape, !!url):''}</div>
  <section class="card" style="margin-top:16px"><div class="row between" style="flex-wrap:nowrap;gap:12px"><div><div class="small muted">Work on these first</div><b style="font-size:17px">${(r.focus||[]).map(k=>esc(M.catName(k))).join(' · ')||'Nothing flagged'}</b></div><button class="btn p" id="plan">Make my plan</button></div></section>
  <div class="sec"><h2>Full breakdown</h2><span class="small muted">Tap any part for details</span></div>
  ${sorted.map(([k,c])=>`<details class="fold"><summary><div style="flex:1;min-width:0"><div class="row between" style="flex-wrap:nowrap"><b>${esc(M.catName(k))}</b><span style="font-family:var(--fd);font-size:22px">${M.fmt(c.score)}</span></div><div class="bar" style="margin-top:6px"><i style="width:${c.score*10}%"></i></div></div></summary><div class="fbody">
    <div class="row" style="margin-bottom:8px">${confPill(c.confidence)}</div>
    <p class="small">${esc(c.explanation)}</p>
    ${c.strengths?.length?`<div class="small"><b class="red">Strengths</b><ul style="margin:4px 0 8px;padding-left:18px">${c.strengths.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>`:''}
    ${c.improvements?.length?`<div class="small"><b>Try</b><ul style="margin:4px 0 0;padding-left:18px">${c.improvements.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>`:''}
  </div></details>`).join('')}
  <details class="fold" style="margin-top:16px"><summary><b>About this score</b><span class="small muted">photo quality ${M.fmt(r.quality?.score||0)}/10</span></summary><div class="fbody">
    <div class="card"><h3>Photo quality ${M.fmt(r.quality?.score||0)}/10</h3><div class="small list">${['lighting','angle','sharpness'].map(k=>`<div><b>${k[0].toUpperCase()+k.slice(1)}:</b> <span class="muted">${esc(r.quality?.[k]||'—')}</span></div>`).join('')}<div><b>Filters:</b> <span class="muted">${esc(r.quality?.filters||'none')}</span></div></div>${r.quality?.tip?`<p class="note" style="margin:10px 0 0">${esc(r.quality.tip)}</p>`:''}</div>
    <p class="small muted" style="margin:12px 0 0">This is AI feedback on one photo, not a verdict on you. Bone structure doesn't change with habits. Skin, grooming, hair, fitness, style and how you take photos do. Your plan focuses on those.</p>
  </div></details>`;
  v.querySelector('#back').onclick = () => { A.result=null; A.blob=null; if(A.url&&A.url.startsWith('blob:')) URL.revokeObjectURL(A.url); A.url=''; M.render(); };
  M.facePhoto = url || null;
  if(!r.faceShape && url && M.landmarks){ fetch(url).then(x=>x.blob()).then(M.landmarks).then(L=>{ if(!L) return; const box=v.querySelector('#fsbox'); if(box) box.innerHTML=M.faceShapeCard(M.faceShapeOf(L.Q), true); }).catch(()=>{}); }
  v.querySelector('#plan').onclick = () => { A.result=null; M.go('glowup','plan'); };
  v.querySelector('#shareScore') && (v.querySelector('#shareScore').onclick = () => M.shareScore(r, url));
  v.querySelector('[data-vsscore]') && (v.querySelector('[data-vsscore]').onclick = () => M.shareChallenge(r.overall));
}

M.analyzeStart = blob => { A.blob=blob; A.url=URL.createObjectURL(blob); A.keep=false; A.result=null; M.go('analysis'); setTimeout(run,100); };
M.deletePriv = async id => {
  const d = S.priv.find(x=>x.id===id); if(!d) return;
  if(!await M.ask('Delete this entry?','The photo and its data are removed for good.','Delete')) return;
  const linked = S.priv.filter(x=>(x.photo && x.photo===d.photo && x.id!==id) || (x.kind==='checkin' && Object.values(x.angles||{}).includes(d.photo)));
  await M.write(()=>M.myCol().doc(id).delete(),'delete');
  if(d.photo && !linked.length) M.unupload(d.photo);
  M.toast('Deleted','ok');
};
/* public "most improved" figure, only when the user makes progress public */
M.updateImprovement = () => { const a=S.priv.filter(x=>x.kind==='analysis').sort((x,y)=>x.at-y.at); if(a.length<2) return; M.saveMe({improved: Math.round((a[a.length-1].overall - a[0].overall)*10)/10}); };

/* ================= GLOW-UP ================= */
const G = {tab:'checkins', pick:[], busy:false, cmp:null};
const HABITS = [['am','Morning skincare + SPF'],['pm','Night skincare'],['hair','Haircare / styling'],['train','Workout'],['groom','Grooming'],['style','Planned outfit'],['sleep','7+ hours sleep'],['water','2L water']];

M.views.glowup = (v, param) => {
  S.live = ['priv'];
  G.open = G.open || new Set();
  if(param==='plan') G.open.add('plan'); if(param==='habits') G.open.add('habits');
  if(param==='add'){ S.param=null; setTimeout(M.startCheckin,50); }
  const hasProgress = S.priv.some(x=>x.kind==='progress') || S.priv.filter(x=>x.kind==='analysis').length>=2;
  // one page, no second row of tabs: check-ins first, then your progress, the rest folded
  const fold = (k, icon, title, sub) => `<details class="fold" data-fold="${k}" ${G.open.has(k)?'open':''}><summary><span style="font-size:20px">${icon}</span><div style="flex:1"><b>${title}</b><div class="small muted">${sub}</div></div></summary><div class="fbody" id="gf-${k}"></div></details>`;
  const hd = habitsDoc(), hToday = (hd.log?.[M.today()]||[]).length, pl = S.priv.find(x=>x.id==='plan');
  v.innerHTML = M.head('Glow-Up','Your private progress. Check-in photos are only visible to you.') + `<div id="gci"></div>
    <div class="sec"><h2>More</h2></div>
    ${hasProgress?fold('progress','📈','Score chart & photo timeline','Day 0 → 30 → 60 → 90'):''}
    ${fold('habits','✅','Habits',`${hToday} done today · 30-day history`)}
    ${fold('plan','🗓️','30/60/90-day plan',pl?`${esc(pl.title)} · ${(pl.done||[]).length} tasks done`:'Get a week-by-week plan')}`;
  M.checkinTab(v.querySelector('#gci'));
  const fill = {habits, plan, progress:timeline};
  v.querySelectorAll('[data-fold]').forEach(d=>{ const k=d.dataset.fold; if(d.open) fill[k](v.querySelector('#gf-'+k));
    d.ontoggle=()=>{ if(d.open){ G.open.add(k); fill[k](v.querySelector('#gf-'+k)); } else G.open.delete(k); }; });
};

function entries(){ return S.priv.filter(x=>x.kind==='progress').sort((a,b)=>a.at-b.at); }

function timeline(el){
  const ps = entries(), as = S.priv.filter(x=>x.kind==='analysis').sort((a,b)=>a.at-b.at);
  if(!ps.length && !as.length){ el.innerHTML = `<div class="empty"><b>Day 0 starts with one photo</b>Your first check-in is Day 0 of your 30, 60 and 90-day timeline.<div style="margin-top:12px"><button class="btn p" data-ci-start>Start a check-in</button></div></div>`; return; }
  const start = Math.min(...[...ps,...as].map(x=>x.at)); const day = t => Math.floor((t-start)/864e5);
  const today = day(Date.now()); const span = Math.max(90, today+5);
  const marks = [0,30,60,90].map(m=>{ const near = ps.filter(p=>Math.abs(day(p.at)-m)<=7).sort((a,b)=>Math.abs(day(a.at)-m)-Math.abs(day(b.at)-m))[0]; return {m, near, reached: today>=m}; });
  /* score line from analyses */
  let chart = '';
  if(as.length>=2){
    const W=600,H=160,pad=24; const xs=as.map(a=>day(a.at)), ys=as.map(a=>a.overall); const lo=Math.max(1,Math.floor(Math.min(...ys))-1), hi=Math.min(10,Math.ceil(Math.max(...ys))+1);
    const X=d=>pad+(d/span)*(W-pad*2), Y=s=>H-pad-(s-lo)/(hi-lo||1)*(H-pad*2);
    chart = `<div class="card" style="margin-top:16px"><div class="row between"><h3 style="margin:0">Presentation score over time</h3><span class="pill ${ys.at(-1)>=ys[0]?'ok':'warn'}">${ys.at(-1)>=ys[0]?'+':''}${M.fmt(ys.at(-1)-ys[0])}</span></div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;margin-top:8px">${[lo,(lo+hi)/2,hi].map(s=>`<line x1="${pad}" x2="${W-pad}" y1="${Y(s)}" y2="${Y(s)}" stroke="#222"/><text x="2" y="${Y(s)+4}" fill="#777" font-size="11">${M.fmt(s)}</text>`).join('')}
    ${[30,60,90].map(m=>`<line x1="${X(m)}" x2="${X(m)}" y1="${pad/2}" y2="${H-pad}" stroke="#ff303055" stroke-dasharray="3 4"/><text x="${X(m)}" y="${H-6}" fill="#999" font-size="11" text-anchor="middle">Day ${m}</text>`).join('')}
    <polyline points="${as.map((a,i)=>`${X(xs[i])},${Y(ys[i])}`).join(' ')}" fill="none" stroke="#FF3030" stroke-width="3" style="filter:drop-shadow(0 0 6px #ff3030)"/>${as.map((a,i)=>`<circle cx="${X(xs[i])}" cy="${Y(ys[i])}" r="4" fill="#fff"/>`).join('')}</svg></div>`;
  }
  el.innerHTML = `
  <div class="card glow"><div class="row between"><div><div class="small muted">Started ${new Date(start).toLocaleDateString()}</div><h2 style="margin:0">Day ${today}</h2></div><div class="row">${[30,60,90].map(m=>`<span class="pill ${today>=m?'red':''}">${today>=m?M.ic('check'):''} ${m} days</span>`).join('')}</div></div>
    <div style="position:relative;height:56px;margin:22px 8px 8px">
      <div style="position:absolute;left:0;right:0;top:26px;height:4px;background:#222;border-radius:4px"></div>
      <div style="position:absolute;left:0;top:26px;height:4px;width:${M.clamp(today/span*100,0,100)}%;background:linear-gradient(90deg,#b81414,#FF3030);border-radius:4px;box-shadow:0 0 12px #ff3030"></div>
      ${ps.map(p=>`<span title="${new Date(p.at).toLocaleDateString()}" style="position:absolute;left:calc(${day(p.at)/span*100}% - 5px);top:23px;width:10px;height:10px;border-radius:50%;background:#fff"></span>`).join('')}
      ${[0,30,60,90].map(m=>`<span style="position:absolute;left:${m/span*100}%;top:0;transform:translateX(-50%);font-size:12px;font-weight:700;color:${today>=m?'#fff':'#777'}">Day ${m}</span>`).join('')}
    </div></div>
  <div class="grid g4" style="margin-top:16px">${marks.map(k=>`<div class="card" style="padding:12px"><div class="row between"><b>Day ${k.m}</b>${k.reached?'<span class="pill ok">Reached</span>':`<span class="pill">In ${k.m-today}d</span>`}</div>
    ${k.near?`<img src="${M.blob(k.near.photo)}" alt="" style="width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:10px;margin-top:10px">`:`<div class="empty" style="margin-top:10px;aspect-ratio:4/5;display:grid;place-items:center;padding:10px">${k.reached?'No photo near this day':'Add a photo around day '+k.m}</div>`}</div>`).join('')}</div>
  ${chart}
  <div class="sec"><h2>All check-ins</h2><span class="muted small">${ps.length} photos</span></div>
  <div class="grid g4">${ps.slice().reverse().map(p=>`<div class="card" style="padding:10px"><img src="${M.blob(p.photo)}" alt="" style="width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:10px"><div class="row between" style="margin-top:8px"><b class="small">Day ${day(p.at)}</b>${p.overall?`<span class="pill red">${M.fmt(p.overall)}</span>`:''}</div><div class="small muted">${esc(p.note||'')}</div><div class="row" style="margin-top:6px">${(p.tags||[]).map(t=>`<span class="pill">${esc(t)}</span>`).join('')}<button class="btn sm ghost" data-del="${esc(p.id)}" style="margin-left:auto" aria-label="Delete">${M.ic('trash')}</button></div></div>`).join('')}</div>`;
  el.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>M.deletePriv(b.dataset.del));
}

async function addProgress(){
  const box = M.modal(`<h2>New progress photo</h2><p class="muted small">Private by default. Use the same light and angle as last time.</p>
    <div id="pv" style="aspect-ratio:4/5;max-height:380px;border:2px dashed #333;border-radius:14px;display:grid;place-items:center;overflow:hidden;cursor:pointer;margin-bottom:12px"><span class="muted">Tap to choose a photo</span></div>
    <label class="f">Note<input type="text" id="pn" maxlength="140" placeholder="e.g. 3 weeks of SPF + new haircut"></label>
    <div class="row" style="margin:12px 0">${['skincare','hair','fitness','grooming','style'].map(t=>`<button class="chip" data-tag="${t}">${t}</button>`).join('')}</div>
    ${S.me.adult?'<label class="row small"><input type="checkbox" id="pa"> Also run an AI analysis on it</label>':''}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-close>Cancel</button><button class="btn p" id="ps" disabled>Save</button></div>`);
  let blob = null; const tags = new Set();
  box.querySelector('#pv').onclick = async () => { const f=await M.pickFile('image/*',true,{guide:true, title:'Progress photo'}); if(!f) return; try{ blob=await M.downscale(f,1024); box.querySelector('#pv').innerHTML=`<img src="${URL.createObjectURL(blob)}" style="width:100%;height:100%;object-fit:cover">`; box.querySelector('#ps').disabled=false; }catch(e){ M.toast(esc(e.message)); } };
  box.querySelectorAll('[data-tag]').forEach(b=>b.onclick=()=>{ const t=b.dataset.tag; tags.has(t)?tags.delete(t):tags.add(t); b.classList.toggle('on'); });
  box.querySelector('#ps').onclick = async () => {
    const btn = box.querySelector('#ps'); btn.disabled=true; btn.textContent='Saving…';
    const runAI = box.querySelector('#pa')?.checked; const note = box.querySelector('#pn').value.slice(0,140);
    try{
      if(runAI){ M.close(); A.blob=blob; A.url=URL.createObjectURL(blob); A.keep=true; M.go('analysis'); setTimeout(run,100); return; }
      const photo = await M.upload(blob, {private:true});
      await M.write(()=>M.myCol().doc('p-'+M.rid()).set({kind:'progress', at:Date.now(), photo, note, tags:[...tags]}),'save');
      M.close(); M.completeChallenge('progress');
      if(M.capOk('progress',1)) M.grant(30,15,'Progress logged');
    }catch(e){ M.toast(esc(e.message||'Couldn\'t save')); btn.disabled=false; btn.textContent='Save'; }
  };
}

function compare(el){
  const ps = entries();
  if(ps.length<2){ el.innerHTML = `<div class="empty"><b>Add at least two photos to compare</b>Compare any two check-ins side by side.</div>`; return; }
  if(G.pick.length!==2 || !G.pick.every(id=>ps.some(p=>p.id===id))) G.pick = [ps[0].id, ps[ps.length-1].id];
  const [a,b] = G.pick.map(id=>ps.find(p=>p.id===id)); const days = Math.round((b.at-a.at)/864e5);
  const opt = sel => ps.map(p=>`<option value="${esc(p.id)}" ${p.id===sel?'selected':''}>${new Date(p.at).toLocaleDateString()}${p.note?' · '+esc(p.note.slice(0,30)):''}</option>`).join('');
  el.innerHTML = `<div class="grid g2">${[a,b].map((p,i)=>`<div class="card"><label class="f">${i?'After':'Before'}<select data-i="${i}">${opt(p.id)}</select></label><img src="${M.blob(p.photo)}" alt="" style="width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:12px;margin-top:10px">${p.overall?`<div class="row between" style="margin-top:8px"><span class="muted small">Presentation score</span><b>${M.fmt(p.overall)}</b></div>`:''}</div>`).join('')}</div>
  <div class="card" style="margin-top:16px"><div class="row between"><div><h3 style="margin:0">${days} days apart</h3><p class="small muted" style="margin:0">AI describes visible presentation changes only. It won't claim your anatomy changed.</p></div>${S.me.adult?`<button class="btn p" id="cmp" ${G.busy?'disabled':''}>${G.busy?'Comparing…':'AI compare'}</button>`:''}</div>
  ${G.cmp?`<hr><div class="grid g2"><div><b class="red">What changed</b><ul>${(G.cmp.changes||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div><div><b>Stayed the same</b><ul>${(G.cmp.same||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div></div><p class="note">Comparison reliability: <b>${esc(G.cmp.reliability||'')}</b>. ${esc(G.cmp.reliabilityNote||'')}</p><p>${esc(G.cmp.encouragement||'')}</p>`:''}</div>`;
  el.querySelectorAll('select').forEach(s=>s.onchange=()=>{ G.pick[+s.dataset.i]=s.value; G.cmp=null; M.render(); });
  el.querySelector('#cmp')&&(el.querySelector('#cmp').onclick=async()=>{ G.busy=true; M.render(); try{ G.cmp = await M.compareProgress(await M.fetchBlob(a.photo), await M.fetchBlob(b.photo), days); }catch(e){ M.toast(esc(e.message||'Compare failed')); } G.busy=false; M.render(); });
}

function habitsDoc(){ return S.priv.find(x=>x.id==='habits') || {log:{}, custom:[]}; }
function habits(el){
  const h = habitsDoc(); const list = [...HABITS, ...(h.custom||[]).map(c=>[c.id,c.l])];
  const t = M.today(); const doneToday = h.log?.[t]||[];
  const days = [...Array(30)].map((_,i)=>{ const d=new Date(); d.setDate(d.getDate()-29+i); return M.today(d); });
  const count = (id, n) => days.slice(-n).filter(d=>(h.log?.[d]||[]).includes(id)).length;
  el.innerHTML = `<div class="card"><div class="row between"><h3 style="margin:0">Today</h3><span class="muted small">${doneToday.length}/${list.length} done</span></div>
    <div class="grid g3" style="margin-top:12px">${list.map(([id,l])=>`<button class="li" data-h="${esc(id)}" style="cursor:pointer;text-align:left;${doneToday.includes(id)?'border-color:#FF3030;background:rgba(255,48,48,.1)':''}"><span class="${doneToday.includes(id)?'red':'muted'}">${M.ic('check')}</span><span style="flex:1">${esc(l)}</span></button>`).join('')}</div>
    <div class="row" style="margin-top:12px"><input type="text" id="nh" maxlength="40" placeholder="Add your own habit" style="flex:1"><button class="btn" id="addh">Add</button></div></div>
  <div class="card" style="margin-top:16px"><h3>Last 30 days</h3><div class="scroll"><table style="border-collapse:collapse;font-size:13px;min-width:640px"><thead><tr><th style="text-align:left;padding:4px 8px">Habit</th><th>7d</th><th>30d</th><th style="text-align:left">History</th></tr></thead><tbody>
  ${list.map(([id,l])=>`<tr><td style="padding:6px 8px;white-space:nowrap">${esc(l)}</td><td style="text-align:center"><b>${count(id,7)}</b></td><td style="text-align:center">${count(id,30)}</td><td><div style="display:flex;gap:3px">${days.map(d=>`<span title="${d}" style="width:12px;height:12px;border-radius:3px;background:${(h.log?.[d]||[]).includes(id)?'#FF3030':'#1e1e1e'}"></span>`).join('')}</div></td></tr>`).join('')}</tbody></table></div></div>`;
  el.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>M.toggleHabit(b.dataset.h));
  el.querySelector('#addh').onclick = async () => { const l=el.querySelector('#nh').value.trim(); if(!l) return; const cur=habitsDoc(); await M.write(()=>M.myCol().doc('habits').set({kind:'habits', log:cur.log||{}, custom:[...(cur.custom||[]),{id:'c'+M.rid(),l:l.slice(0,40)}]}),'add habit'); };
}
M.habitsDoc = habitsDoc; M.HABITS = HABITS;
M.toggleHabit = async id => {
    const t = M.today(); const cur=habitsDoc(); const log={...(cur.log||{})}; const arr=new Set(log[t]||[]);
    const adding = !arr.has(id); adding?arr.add(id):arr.delete(id); log[t]=[...arr];
    /* keep 120 days */ Object.keys(log).sort().slice(0,-120).forEach(k=>delete log[k]);
    await M.write(()=>M.myCol().doc('habits').set({kind:'habits', log, custom:cur.custom||[]}),'save habit');
    const map = {am:'skin',pm:'skin',train:'fit',sleep:'sleep',water:'water',groom:'groom',hair:'hair',style:'outfit'};
    if(adding && map[id] && M.dailySet().some(c=>c.id===map[id])) M.completeChallenge(map[id]);
    else if(adding && M.capOk('habit',8)) M.grant(5,0,'Habit done');
};

function plan(el){
  const p = S.priv.find(x=>x.id==='plan');
  const last = S.priv.filter(x=>x.kind==='analysis').sort((a,b)=>b.at-a.at)[0];
  const gen = `<div class="row"><select id="pd" style="width:auto"><option value="30">30 days</option><option value="60">60 days</option><option value="90">90 days</option></select><button class="btn p" id="pg" ${G.busy?'disabled':''}>${G.busy?'Writing your plan…':(p?'Make a new plan':'Generate my plan')}</button></div>`;
  if(!p){ el.innerHTML = `<div class="card glow"><h2>Your AI glow-up plan</h2><p class="muted">Built from your goals${last?' and your latest analysis':''}. Realistic habits only: no surgery, no supplements, no extreme diets.</p>${gen}</div>`; }
  else {
    const done = new Set(p.done||[]); const total = p.weeks.reduce((n,w)=>n+w.tasks.length,0);
    const wk = Math.min(p.weeks.length, Math.floor((Date.now()-p.at)/(7*864e5))+1);
    el.innerHTML = `<div class="card glow"><div class="row between"><div><div class="small muted">Week ${wk} of ${p.weeks.length}</div><h2 style="margin:0">${esc(p.title)}</h2></div><span class="pill red">${done.size}/${total} tasks</span></div><div class="bar" style="margin:14px 0"><i style="width:${total?done.size/total*100:0}%"></i></div>
     ${p.daily?.length?`<div class="row"><span class="small muted">Every day:</span>${p.daily.map(d=>`<span class="pill">${esc(d)}</span>`).join('')}</div>`:''}</div>
    <div class="grid g2" style="margin-top:16px">${p.weeks.map((w,wi)=>`<div class="card" style="${wi+1===wk?'border-color:#FF3030':''}"><div class="row between"><h3 style="margin:0">Week ${w.week}</h3>${wi+1===wk?'<span class="pill red">This week</span>':''}</div><p class="small muted">${esc(w.theme)}</p>
      <div class="list">${w.tasks.map((t,ti)=>{ const k=wi+'-'+ti; return `<label class="row small" style="flex-wrap:nowrap;align-items:flex-start;cursor:pointer"><input type="checkbox" data-k="${k}" ${done.has(k)?'checked':''} style="margin-top:4px"> <span style="${done.has(k)?'text-decoration:line-through;color:#777':''}">${esc(t)}</span></label>`; }).join('')}</div></div>`).join('')}</div>
    <div class="card" style="margin-top:16px">${gen}</div>`;
    el.querySelectorAll('[data-k]').forEach(c=>c.onchange=async()=>{ const d=new Set(p.done||[]); c.checked?d.add(c.dataset.k):d.delete(c.dataset.k); await M.write(()=>M.myCol().doc('plan').update({done:[...d]}),'save'); if(c.checked && M.capOk('plantask',6)) M.grant(10,5,'Plan task done'); });
  }
  el.insertAdjacentHTML('beforeend','<div id="goalsBox" style="margin-top:16px"></div>'); goals(el.querySelector('#goalsBox'));
  el.querySelector('#pg').onclick = async () => {
    const days = +el.querySelector('#pd').value; G.busy=true; M.render();
    try{ const out = await M.makePlan(S.me.adult?last:null, S.me.goals||[], days); await M.write(()=>M.myCol().doc('plan').set({kind:'plan', at:Date.now(), days, ...out, done:[]}),'save plan'); M.toast('Plan ready','ok'); setTimeout(M.checkAch,500); }
    catch(e){ M.toast(esc(e.message||'Plan failed')); }
    G.busy=false; M.render();
  };
}

function goals(el){
  el.innerHTML = `<div class="card"><h3>Your goals</h3><p class="small muted">These shape your plan, tips and recommended shorts and products.</p><div class="row">${M.GOALS.map(g=>`<button class="chip ${(S.me.goals||[]).includes(g)?'on':''}" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</div></div>`;
  el.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{ const g=b.dataset.g, cur=S.me.goals||[]; M.saveMe({goals: cur.includes(g)?cur.filter(x=>x!==g):[...cur,g]}); b.classList.toggle('on'); });
}
}
