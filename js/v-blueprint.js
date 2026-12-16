/* MOGGED: glow-up questionnaire -> AI blueprint, plus "ask the coach" */
{
const S = M.S, esc = M.esc;
const Q = [
 {k:'vibe', t:'Who do you want to become?', d:'Pick up to 3 looks you\'re going for.', multi:3, o:['Clean & polished','Rugged','Pretty boy / soft','Athletic','Model look','Streetwear','Old money / classy','Baddie / glam','Natural & effortless','Alt / edgy','Mysterious / dark','Approachable & friendly']},
 {k:'vibeText', t:'In your own words', d:'Optional. Who\'s the version of you you\'re building? (No celebrity face-copying: describe the vibe.)', text:true},
 {k:'styleFor', t:'Tips for which styles?', d:'Shapes hairstyle and grooming suggestions.', o:['Masculine','Feminine','Both / either']},
 {k:'focus', t:'What do you want to work on?', d:'Pick everything that matters to you.', multi:10, o:['Jawline','Hair','Eye area','Skin','Body','Style','Smile','Posture','Facial hair','Confidence']},
 {k:'hairTex', t:'What\'s your hair texture?', d:'This decides your hair routine and which styles will work.', o:['Straight (type 1)','Wavy (2A–2C)','Curly (3A–3C)','Coily / kinky (4A–4C)','Not sure','Little or no hair']},
 {k:'hairLen', t:'How long is it right now?', o:['Bald or buzzed','Short','Medium','Long']},
 {k:'hairStyles', t:'Styles you\'re into', d:'Pick any. We\'ll tell you which suit your hair and face best.', multi:15, groups:[
   ['Fades & cuts', ['Low fade','Mid fade','High fade','Taper','Burst fade','Temple fade','Caesar cut','Flat top','High-top','Buzz cut','Line-up / edge-up','Hair design / part','Crew cut','Textured crop','French crop','Curly top','Mullet','Flow','Middle part','Slick back','Undercut']],
   ['Waves', ['180 waves','360 waves','540 / 720 waves','Waves with a taper']],
   ['Locs / dreads', ['Starter locs','Dreads / locs','Freeform locs','Retwist styles','Loc updo / barrel twists','Faux locs','Butterfly locs']],
   ['Afro & natural', ['Afro','Shaped afro','Curly fro (sponge)','Frohawk','Puff','Twist out','Bantu knots','Wash-and-go curls','Comb coils']],
   ['Braids & twists', ['Cornrows','Box braids','Knotless braids','Fulani braids','Two-strand twists','Sponge twists','Comb twists','Taper with twists']],
   ['Sleek & long', ['Silk press','Long layers','Bob','Curtain bangs','Sleek ponytail','Wig / install']]]},
 {k:'hairCon', t:'Any hair or beard concerns?', multi:12, o:['Thinning or hairline','Dryness or breakage','Hard to retain length','Frizz','Shrinkage','Dandruff or itchy scalp','Edges','Thinning loc roots','Waves won\'t connect','Razor bumps','Patchy beard','None']},
 {k:'eyeGoals', t:'What do you want for your eye area?', multi:7, o:['Look more awake','Less puffiness','Dark circles','Sharper "hunter eyes" look','Better brows','Lashes','Glasses that suit me']},
 {k:'skinType', t:'Your skin type', o:['Oily','Dry','Combination','Normal','Sensitive','Not sure']},
 {k:'skinCon', t:'Skin concerns', multi:8, o:['Acne','Dark spots / hyperpigmentation','Texture','Oiliness','Dryness','Razor bumps / ingrowns','Redness','None']},
 {k:'body', t:'Body goal', o:['Lean out','Build muscle','Both (recomp)','Stay healthy']},
 {k:'time', t:'Time you can give each day', o:['10 min','20 min','40 min','1 hour+']},
 {k:'budget', t:'Budget for products and cuts', o:['Low','Medium','High']}];

const quiz = () => S.priv.find(x=>x.id==='quiz');
const bp = () => S.priv.find(x=>x.id==='blueprint');

const DRAFT = 'mogged.quizDraft';
const GOAL_FOCUS = {'Skincare':['Skin'],'Hair improvement':['Hair'],'Fitness':['Body'],'Fashion':['Style'],'Grooming':['Facial hair'],'Facial presentation':['Jawline','Eye area'],'Confidence':['Confidence']};
M.openQuiz = () => {
  let draft = null; try{ draft = JSON.parse(localStorage.getItem(DRAFT)||'null'); }catch(e){}
  if(draft && draft.uid !== S.uid) draft = null;
  const a = {...(quiz()?.a||{}), ...(draft?.a||{})}; let i = draft ? Math.min(draft.i||0, Q.length-1) : 0;
  if(!a.focus?.length){ const f = [...new Set((S.me.goals||[]).flatMap(g => GOAL_FOCUS[g]||[]))]; if(f.length) a.focus = f; }
  const keep = () => { try{ localStorage.setItem(DRAFT, JSON.stringify({uid:S.uid, a, i})); }catch(e){} };
  const box = M.modal('', true);
  box.classList.add('quizbox');
  const onKey = e => { if(e.key==='Enter' && !e.target.matches('textarea') && box.isConnected){ e.preventDefault(); box.querySelector('#nx')?.click(); } };
  document.addEventListener('keydown', onKey);
  const quit = () => { document.removeEventListener('keydown', onKey); };
  const draw = () => {
    if(!box.isConnected) return quit();
    const q = Q[i]; const val = a[q.k]; keep();
    const left = Math.max(1, Math.round((Q.length - i) * 8 / 60));
    const chip = o => { const on = q.multi ? (val||[]).includes(o) : val===o; return `<button class="chip ${on?'on':''}" data-o="${esc(o)}">${esc(o)}</button>`; };
    box.innerHTML = `<div class="row between"><span class="pill red">Your blueprint · ${i+1}/${Q.length}</span><span class="small muted">${i===Q.length-1?'Last one':`About ${left} min left`}</span><button class="btn sm" id="qx">Save &amp; close</button></div>
      <div class="bar" style="margin:12px 0"><i style="width:${i/Q.length*100}%"></i></div>
      <h2 style="margin:6px 0">${esc(q.t)}</h2>${q.d?`<p class="muted small">${esc(q.d)}</p>`:''}${q.k==='focus'&&(S.me.goals||[]).length&&!quiz()?'<p class="small" style="color:#9fe0a8">Pre-picked from the goals you chose. Tap to change.</p>':''}
      ${q.text ? `<textarea id="qt" maxlength="300" placeholder="e.g. Someone who looks put-together, confident and athletic without trying too hard">${esc(val||'')}</textarea>`
        : q.groups ? q.groups.map(([g,os])=>`<div class="small muted" style="margin:12px 0 6px;font-weight:700">${esc(g)}</div><div class="row">${os.map(chip).join('')}</div>`).join('')
        : `<div class="row">${q.o.map(chip).join('')}</div>`}
      ${q.multi?`<p class="small muted" style="margin-top:8px">${(val||[]).length} selected${q.multi<10?` · up to ${q.multi}`:''}</p>`:''}
      <div class="row" style="justify-content:space-between;margin-top:16px">${i?'<button class="btn" id="bk">Back</button>':'<span></span>'}<button class="btn p" id="nx">${i===Q.length-1?'Build my blueprint':(q.text&&!val)||(q.multi&&!(val||[]).length&&q.k!=='vibe'&&q.k!=='focus')?'Skip':'Next'}</button></div>`;
    box.querySelector('#qx').onclick = () => { save(); keep(); quit(); M.close(); if(!quiz()) M.toast('Saved. Pick up where you left off any time.'); M.render(); };
    const ta = box.querySelector('#qt'); ta && ta.addEventListener('input', () => { box.querySelector('#nx').textContent = ta.value.trim() ? 'Next' : 'Skip'; });
    box.querySelector('#bk')&&(box.querySelector('#bk').onclick=()=>{ save(); i--; draw(); });
    box.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{ const o=b.dataset.o;
      if(q.multi){ let arr=[...(a[q.k]||[])]; if(arr.includes(o)) arr=arr.filter(x=>x!==o); else { if(o==='None') arr=[]; else arr=arr.filter(x=>x!=='None'); if(arr.length>=q.multi) return M.toast(`Pick up to ${q.multi}`); arr.push(o); } a[q.k]=arr; }
      else { a[q.k]=o; draw(); if(i<Q.length-1) setTimeout(()=>{ if(Q[i]===q){ i++; draw(); } }, 260); return; }
      draw(); });
    const save = () => { const t = box.querySelector('#qt'); if(t) a[q.k] = t.value.trim().slice(0,300); };
    box.querySelector('#nx').onclick = async () => { save();
      if(q.k==='vibe' && !(a.vibe||[]).length) return M.toast('Pick at least one look.');
      if(q.k==='focus' && !(a.focus||[]).length) return M.toast('Pick at least one thing to work on.');
      if(i<Q.length-1){ i++; draw(); return; }
      try{ await M.myCol().doc('quiz').set({kind:'quiz', a, at:Date.now()}); }catch(e){ return M.toast('Couldn\'t save your answers'); }
      try{ localStorage.removeItem(DRAFT); }catch(e){} quit();
      M.close(); M.go('workouts','blueprint'); setTimeout(()=>M.buildBlueprint(a), 200); };
  };
  draw();
};

let busy = false, lastQ = '', lastA = '';
M.buildBlueprint = async a => {
  busy = true; M.render();
  try{
    const offline = async () => { await new Promise(r=>setTimeout(r,600)); return M.localBlueprint(a); };
    const out = !S.sample ? await offline() : await S.sample.json(`You are MOGGED's glow-up coach. Build a personal blueprint from this questionnaire. Be specific, practical and encouraging, like a great barber, stylist, dermatologist-informed skincare guide and trainer in one.
Answers: ${JSON.stringify(a)}
${S.me.adult?'The user is an adult.':'The user is under 18: keep everything age-appropriate, no supplements, no aggressive actives, simple routines.'}
Rules:
- Base hair advice on the stated TEXTURE and styles, never on race or ethnicity, and don't mention race. Respect every hair type equally; for curly/coily hair cover moisture, protective styles, edges and breakage properly, and know waves (brushing, durag, wolfing, connecting), locs/dreads (starting methods, retwists, buildup, thinning roots), afros and twist-outs, braids and line-ups like a great Black barber or loctician would.
- For each hairstyle you suggest, say what to ask the barber or stylist for and how much upkeep it needs. Only suggest styles that work with their texture and length (or say how long to grow it).
- Be honest about structural traits: "hunter eyes" and jaw/bone shape come mostly from bone and fat and can't be trained. Explain what actually changes the look (lower body fat, sleep, less puffiness, brows, expression, posture, glasses frames, beard shaping, hair framing).
- Skincare: daily SPF for every skin tone; for hyperpigmentation suggest gentle proven ingredients (niacinamide, azelaic acid, vitamin C) and avoiding picking; for razor bumps suggest shaving technique and gentle exfoliants. Suggest a dermatologist for acne that persists, hair loss or anything painful. No prescription drugs by name, no supplements beyond "ask a doctor".
- Never suggest surgery, fillers, bone smashing, hard mewing, steroids, DNP, SARMs, extreme diets or anything unsafe.
- Product suggestions are TYPES (e.g. "sulfate-free moisturizing shampoo"), not brands. Fit their budget and daily time.
Reply ONLY JSON:
{"headline":"short motivating title","vibe":"one sentence describing the look they're building",
 "areas":[{"area":"Hair|Jawline|Eye area|Skin|Body|Style|Smile|Posture|Facial hair|Confidence","now":"what to do now (1-2 sentences)","tips":["specific tip","..."],"avoid":["..."]}],
 "hairstyles":[{"name":"style","why":"why it suits them","ask":"what to tell the barber/stylist","upkeep":"low|medium|high, how often"}],
 "routine":{"am":["step"],"pm":["step"],"weekly":["step"]},
 "products":[{"type":"product type","why":"short"}],
 "honest":"1-2 sentences on what can and can't change, kind and direct",
 "programs":["ids from: jaw, eyes, hair, face, neck, lean, full, vtaper, z2, mob"]}
Include an area entry for each focus they picked (max 8), 3-5 hairstyles if hair is a focus, 3-6 products.`, {modelTier:'complex'}).catch(e => offline());
    if(!out?.areas?.length) throw new Error('The AI returned an empty blueprint. Try again.');
    const clean = {kind:'blueprint', at:Date.now(), headline:String(out.headline||'Your blueprint'), vibe:String(out.vibe||''),
      areas:out.areas.slice(0,8).map(x=>({area:String(x.area||''), now:String(x.now||''), tips:(x.tips||[]).map(String).slice(0,6), avoid:(x.avoid||[]).map(String).slice(0,4)})),
      hairstyles:(out.hairstyles||[]).slice(0,5).map(h=>({name:String(h.name||''), why:String(h.why||''), ask:String(h.ask||''), upkeep:String(h.upkeep||'')})),
      routine:{am:(out.routine?.am||[]).map(String).slice(0,8), pm:(out.routine?.pm||[]).map(String).slice(0,8), weekly:(out.routine?.weekly||[]).map(String).slice(0,6)},
      products:(out.products||[]).slice(0,6).map(p=>({type:String(p.type||''), why:String(p.why||'')})), honest:String(out.honest||''),
      programs:(out.programs||[]).map(String).filter(id=>M.PROGRAMS.some(p=>p.id===id)).slice(0,4)};
    await M.myCol().doc('blueprint').set(clean);
    if(M.capOk('blueprint',1)) M.grant(60,40,'Blueprint ready');
  }catch(e){ M.toast(esc(e.code==='rate_limited'?'Too many requests right now. Try again in a minute.':(e.message||'Couldn\'t build your blueprint'))); }
  busy = false; M.render();
};

const AREA_IC = {Hair:'customize', Jawline:'profile', 'Eye area':'eye', Skin:'star', Body:'workouts', Style:'shop', Smile:'heart', Posture:'glowup', 'Facial hair':'customize', Confidence:'fire'};
M.blueprintTab = el => {
  const q = quiz(), b = bp();
  if(!q){ let d = null; try{ d = JSON.parse(localStorage.getItem(DRAFT)||'null'); }catch(e){} if(d && d.uid !== S.uid) d = null;
    if(S.firstRun && !S.quizAuto && !d){ S.quizAuto = true; setTimeout(M.openQuiz, 350); }
    el.innerHTML = `${M.firstRunBanner?M.firstRunBanner('quiz'):''}<section class="card glow" style="padding:clamp(20px,4vw,36px)"><h2>Build your blueprint</h2><p class="muted">14 quick questions: the look you're going for, your hair texture and styles you like (straight to 4C, waves, locs, braids, fades and more), eye area, skin and body goals. The AI turns it into a personal plan with hairstyle picks, routines and tips.</p><button class="btn p" id="qs">${d?`Continue (question ${(d.i||0)+1} of ${Q.length})`:'Start the questionnaire'}</button><p class="small muted" style="margin-top:10px">About 2 minutes. Your answers are private.</p></section>`; el.querySelector('#qs').onclick = M.openQuiz; return; }
  if(busy){ el.innerHTML = `<div class="card glow" style="text-align:center;padding:34px">${M.loading('Building your blueprint…')}<p class="small muted" style="margin-top:8px">Matching hairstyles to your texture, building your routine and picking your programs.</p></div>`; return; }
  const a = q.a||{};
  const done = S.firstRun && b ? `<section class="card glow frdone"><div style="font-size:40px">🎉</div><h2 style="margin:4px 0">You're all set, @${esc(S.me.username)}</h2><p class="muted" style="margin:0 0 14px">Your plan is below. Here's what most people do next:</p>
    <div class="row" style="justify-content:center">${S.me.adult?`<button class="btn p" data-vslink>${M.ic('battles')} Challenge a friend</button>`:`<button class="btn p" data-frend="glowup">${M.ic('glowup')} Take a progress check-in</button>`}<button class="btn" data-frend="profile">${M.ic('profile')} Set up my profile</button><button class="btn ghost" data-frend="home">Explore MOGGED</button></div></section>${M.suggestCard?M.suggestCard():''}` : '';
  el.innerHTML = done + `${b? `
    <section class="card glow bg-dark" style="padding:clamp(18px,3vw,30px)"><div class="small muted">Your blueprint</div><h2 style="margin:4px 0">${esc(b.headline)}</h2><p style="margin:0">${esc(b.vibe)}</p>
      <div class="row" style="margin-top:12px">${(a.vibe||[]).map(v=>`<span class="pill red">${esc(v)}</span>`).join('')}${a.hairTex?`<span class="pill">${esc(a.hairTex)}</span>`:''}</div></section>
    ${b.programs?.length?`<div class="row" style="margin:14px 0"><span class="small muted">Start with:</span>${b.programs.map(id=>{ const p=M.prog(id); return p?`<button class="btn sm p" data-start2="${esc(id)}">${esc(p.name)}</button>`:''; }).join('')}</div>`:''}
    ${b.hairstyles?.length?`<div class="sec"><h2>Hairstyles for you</h2><button class="btn sm" data-tryon="new">${M.ic('customize')} Try them on</button></div>${b.hairstyles.map(h=>`<details class="fold"><summary><b style="flex:1">${esc(h.name)}</b><span class="pill">${esc(h.upkeep.split(/[,.]/)[0])} upkeep</span></summary><div class="fbody"><p class="small" style="margin:0 0 8px">${esc(h.why)}</p><div class="note small"><b>Ask your barber for:</b> ${esc(h.ask)}</div><div class="small muted" style="margin-top:6px">Upkeep: ${esc(h.upkeep)}</div></div></details>`).join('')}`:''}
    <div class="sec"><h2>Your tips</h2><span class="small muted">Tap one to open it</span></div>${b.areas.map(x=>`<details class="fold"><summary><span class="red" style="width:22px">${M.ic(AREA_IC[x.area]||'star')}</span><b style="flex:1">${esc(x.area)}</b><span class="small muted">${x.tips.length} tips</span></summary><div class="fbody">
      <p style="margin:0 0 10px">${esc(x.now)}</p><ul class="small" style="padding-left:18px;margin:0 0 8px">${x.tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>${x.avoid.length?`<div class="small"><b>Skip:</b> <span class="muted">${x.avoid.map(esc).join(' · ')}</span></div>`:''}</div></details>`).join('')}
    <div class="sec"><h2>Your routine</h2></div>${[['am','☀️ Morning'],['pm','🌙 Night'],['weekly','📅 Weekly']].map(([k,l])=>`<details class="fold"><summary><b style="flex:1">${l}</b><span class="small muted">${(b.routine[k]||[]).length} steps</span></summary><div class="fbody"><ol class="small" style="padding-left:18px;margin:0">${(b.routine[k]||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ol></div></details>`).join('')}
    ${b.products?.length?`<details class="fold" style="margin-top:16px"><summary><b style="flex:1">🛒 What to get</b><span class="small muted">${b.products.length} items</span></summary><div class="fbody"><div class="small muted" style="margin-bottom:8px">Product types, not brands. Check reviews in Shop.</div><div class="list">${b.products.map(p=>`<div><b>${esc(p.type)}</b><div class="small muted">${esc(p.why)}</div></div>`).join('')}</div></div></details>`:''}
    ${b.honest?`<p class="note" style="margin-top:16px"><b>Real talk:</b> ${esc(b.honest)}</p>`:''}`
   : `<div class="card glow"><h3>Your answers are saved</h3><p class="muted small">Build your personal blueprint from them.</p><button class="btn p" id="gen">Build my blueprint</button></div>`}
   <section class="card" style="margin-top:16px"><h3>Ask the coach</h3><p class="small muted">Anything about hair, skin, grooming, style or training. Uses your blueprint answers.</p>
     <div class="row" style="flex-wrap:nowrap"><input type="text" id="ask" maxlength="300" placeholder="e.g. How do I get my 360 waves to connect in the back?" style="flex:1"><button class="btn p" id="askb">Ask</button></div><div id="ans" style="margin-top:10px">${lastA?`<div class="small muted" style="margin-bottom:4px">You asked: ${esc(lastQ)}</div><div class="note ok" style="white-space:pre-wrap">${esc(lastA)}</div>`:''}</div></section>
   <div class="row" style="margin-top:14px"><button class="btn sm" id="redo">Redo questionnaire</button>${b?'<button class="btn sm ghost" id="regen">Rebuild blueprint</button>':''}</div>`;
  el.querySelector('#redo').onclick = M.openQuiz;
  el.querySelector('#gen')&&(el.querySelector('#gen').onclick=()=>M.buildBlueprint(a));
  el.querySelector('#regen')&&(el.querySelector('#regen').onclick=()=>M.buildBlueprint(a));
  el.querySelectorAll('[data-start2]').forEach(x=>x.onclick=()=>M.startProgram(x.dataset.start2));
  const ask = el.querySelector('#ask'), ans = el.querySelector('#ans');
  const go = async () => { const t = ask.value.trim(); if(!t) return;     if(!M.capOk('ask',15)) return ans.innerHTML='<p class="small muted">You\'ve hit today\'s 15 questions. Come back tomorrow.</p>';
    ans.innerHTML = M.loading('Thinking…'); el.querySelector('#askb').disabled = true;
    const show = text => { lastQ = t; lastA = text; const box = M.$('#ans') || ans; const inp = M.$('#ask'); box.innerHTML = `<div class="small muted" style="margin-bottom:4px">You asked: ${esc(lastQ)}</div><div class="note ok" style="white-space:pre-wrap">${esc(lastA)}</div>`; if(inp) inp.value=''; };
    if(!S.sample){ await new Promise(r=>setTimeout(r,350)); show(M.localAsk(t, a)); const bt = M.$('#askb'); if(bt) bt.disabled = false; return; }
    try{ const out = await S.sample(`You are MOGGED's glow-up coach: practical, specific, encouraging, honest. User's questionnaire: ${JSON.stringify(a)}. ${S.me.adult?'Adult user.':'User is under 18: age-appropriate advice only.'}
Rules: base hair advice on hair texture, not race; no surgery, drugs, steroids, bone smashing, hard mewing or extreme diets; be honest that bone structure (jaw, "hunter eyes") can't be trained and say what does help; suggest a dermatologist or doctor when something is medical. Know Black and textured hair care well (waves and wave stages, locs and retwists, protective styles, moisture, edges, shrinkage, line-ups). Answer in 4-8 short bullet points or a short paragraph, plain text, no markdown headers.
Question: ${t}`, {modelTier:'default'});
      show(out.text.replace(/\*\*/g,'')); }
    catch(e){ show(M.localAsk(t, a)); }
    const bt = M.$('#askb'); if(bt) bt.disabled = false; };
  el.querySelector('#askb').onclick = go; ask.onkeydown = e => { if(e.key==='Enter') go(); };
};
}
