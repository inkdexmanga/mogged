/* MOGGED: Workouts, face & posture routines (safe, evidence-honest) */
{
const S = M.S, esc = M.esc;
const SAFE = 'Warm up first. Move slowly and stop if anything hurts, clicks painfully or makes you dizzy. If you have a health condition, injury or jaw (TMJ) problems, check with a doctor or physio first.';

/* t: seconds for a timed step; r: reps text for a counted step */
M.PROGRAMS = [
 {id:'face', name:'Face & posture', tag:'Face', mins:10, lvl:'Everyone', blurb:'Posture, neck, tongue posture and de-puffing. Improves how your face and jawline present in photos and in person.', steps:[
   {n:'Wall posture reset', t:60, c:'Heels, back and the back of your head against a wall. Chin level, shoulders down and back. Breathe through your nose.'},
   {n:'Chin tucks', r:'2 × 10, hold 3 s', c:'Glide your head straight back like making a double chin. Don\'t tip your head down. Fixes forward-head posture that hides your jawline.'},
   {n:'Neck isometrics', r:'4 directions × 10 s', c:'Press your head gently into your palm forward, back and to each side at about 30% effort. Your head doesn\'t move. No jerking.'},
   {n:'Tongue posture practice', t:120, c:'Rest your whole tongue gently on the roof of your mouth, lips closed, teeth lightly apart, nose breathing. Gentle only. Never press hard ("hard mewing").'},
   {n:'Jaw release', t:60, c:'If you clench, let your jaw hang loose and massage the muscles in front of your ears with slow circles.'},
   {n:'Lymphatic face massage', t:120, c:'With moisturizer, use light strokes from the center of your face outward, then down the sides of your neck. Can reduce morning puffiness for a few hours.'},
   {n:'Photo expression practice', t:60, c:'In a mirror: relaxed smile, slight squint of the lower lids, chin slightly forward and down. Find the angle you like.'}]},
 {id:'neck', name:'Neck & traps', tag:'Jaw', mins:12, lvl:'Beginner', blurb:'Light neck and upper-back strength for a fuller neck line and better posture. Go light. The neck is no place for ego.', steps:[
   {n:'Neck circles (half)', t:45, c:'Slow half circles, ear to chest to ear. No full rolls backward.'},
   {n:'Lying neck curls', r:'2 × 15 slow', c:'On your back, head off the edge of a bed. Tuck your chin and curl your head up slowly. Bodyweight only.'},
   {n:'Lying neck extensions', r:'2 × 15 slow', c:'Face down, head off the edge. Lift your head to neutral, not past it.'},
   {n:'Shrugs', r:'3 × 12', c:'Dumbbells, bags or a backpack. Shoulders straight up, pause, lower slowly.'},
   {n:'Band pull-aparts / reverse flys', r:'3 × 15', c:'Squeeze your shoulder blades. Builds the upper back that sets your posture.'}]},
 {id:'jaw', name:'Jawline routine', tag:'Jaw', mins:12, lvl:'Everyone', blurb:'Everything that makes a jawline show: posture, neck, relaxed jaw, and how you hold your face. Pair it with the lean-out circuit 3× a week, since lower body fat is what reveals the jaw.', steps:[
   {n:'Wall posture reset', t:60, c:'Back of your head against the wall, chin level. Forward-head posture is the #1 jawline hider.'},
   {n:'Chin tucks', r:'3 × 10, hold 3 s', c:'Glide your head straight back. You should feel the back of your neck work. Don\'t tilt down.'},
   {n:'Lying neck curls', r:'2 × 15 slow', c:'On your back, head off the bed edge, tuck and curl up slowly. Bodyweight only. A stronger front neck tightens the area under the jaw.'},
   {n:'Tongue posture practice', t:120, c:'Whole tongue resting gently on the roof of your mouth, lips closed, teeth slightly apart, nose breathing. Gentle, never forced.'},
   {n:'Jaw release (for clenchers)', t:60, c:'Let your jaw hang loose. Massage the muscle in front of your ears in slow circles. Clenching can make the lower face look wider and cause pain.'},
   {n:'Photo jaw angle', t:60, c:'In a mirror: push your face slightly forward, then a little down ("turtle"), with a relaxed smile. This is how models show a jawline on camera.'},
   {n:'Hydration + salt check', t:30, c:'Drink a glass of water. High sodium and alcohol cause next-day face puffiness that blurs the jaw.'}]},
 {id:'eyes', name:'Eye area routine', tag:'Eyes', mins:8, lvl:'Everyone', blurb:'Look more awake and sharper: de-puff, brows, and the relaxed "hunter" expression for photos. Bone structure stays the same; puffiness, brows and expression don\'t.', steps:[
   {n:'Cool compress', t:120, c:'Chilled spoons or a cool damp cloth over closed eyes. Never put ice straight on skin. Shrinks morning puffiness for a few hours.'},
   {n:'Lymph tapping', t:60, c:'With your ring fingers, tap lightly from the inner corner outward along the bone under each eye, then toward your temples.'},
   {n:'Eye cream or moisturizer', t:30, c:'Pat, don\'t rub. Caffeine eye products can help puffiness a little; SPF in the day helps dark spots.'},
   {n:'Brow grooming check', t:90, c:'Brush brows up and out. Only remove strays below the brow and between them. Fuller, straighter brows read as more intense.'},
   {n:'The "squinch"', t:60, c:'Slightly raise your lower lids as if focusing on something far away, keep the upper lids relaxed. This is the confident, hooded look people call hunter eyes in photos.'},
   {n:'20-20-20 screen break', t:20, c:'Look at something 20 feet away for 20 seconds. Do this every 20 minutes of screen time to cut eye strain and red, tired eyes.'}]},
 {id:'hair', name:'Hair & scalp routine', tag:'Hair', mins:12, lvl:'Everyone', blurb:'Builds itself from your hair type in your blueprint: scalp health, moisture, styling practice and protecting your hair at night.', build:true, steps:[]},
 {id:'lean', name:'Lean-out circuit', tag:'Body', mins:20, lvl:'Everyone', blurb:'Lower body fat is what actually sharpens a jawline and cheekbones. No equipment, 3 rounds.', steps:[
   {n:'Jumping jacks', t:45, c:'Warm-up pace. Step jacks are fine.'},
   {n:'Bodyweight squats', r:'15', c:'Chest up, knees track over toes.'},
   {n:'Push-ups', r:'10', c:'Knees or an incline if needed. Body in one line.'},
   {n:'Reverse lunges', r:'10 each leg', c:'Step back, back knee just above the floor.'},
   {n:'Plank', t:40, c:'Squeeze your glutes, don\'t let your hips sag.'},
   {n:'Mountain climbers', t:30, c:'Controlled pace.'},
   {n:'Rest, then repeat ×3', t:60, c:'Drink some water.'}]},
 {id:'full', name:'Beginner full body', tag:'Body', mins:40, lvl:'Beginner', blurb:'The base for an athletic frame. Gym or home dumbbells, 2–3 times a week.', steps:[
   {n:'Goblet squat', r:'3 × 10', c:'Hold one dumbbell at your chest. Sit between your heels.'},
   {n:'Push-up or dumbbell press', r:'3 × 10', c:'Leave 2 reps in the tank.'},
   {n:'One-arm dumbbell row', r:'3 × 10 each', c:'Pull your elbow to your hip, flat back.'},
   {n:'Romanian deadlift', r:'3 × 10', c:'Hinge at the hips with a soft knee and a neutral spine. Go light at first.'},
   {n:'Plank', r:'3 × 30 s', c:'Steady breathing.'}]},
 {id:'vtaper', name:'V-taper upper body', tag:'Body', mins:45, lvl:'Intermediate', blurb:'Wider shoulders and back frame the face and make the waist look smaller.', steps:[
   {n:'Pull-ups or lat pulldown', r:'3 × 6–10', c:'Full hang, chest up to the bar.'},
   {n:'Overhead press', r:'3 × 8', c:'Glutes tight, don\'t lean back.'},
   {n:'Lateral raises', r:'3 × 15', c:'Light weight, lead with your elbows. This builds shoulder width.'},
   {n:'Seated cable or band row', r:'3 × 12', c:'Pause with your shoulder blades squeezed.'},
   {n:'Face pulls', r:'3 × 15', c:'Pull to eye level and rotate out. Good for posture.'}]},
 {id:'z2', name:'Zone 2 cardio', tag:'Body', mins:30, lvl:'Everyone', blurb:'Easy, steady cardio for heart health, fat loss and recovery. You should still be able to talk.', steps:[
   {n:'Brisk walk, cycle or incline treadmill', t:1800, c:'Breathing harder but able to hold a conversation.'}]},
 {id:'mob', name:'Mobility & stretch', tag:'Body', mins:10, lvl:'Everyone', blurb:'Undo desk posture: chest, hips and upper back.', steps:[
   {n:'Cat-cow', t:60, c:'Slow, with your breathing.'},
   {n:'Doorway chest stretch', t:60, c:'Forearms on the frame, lean through gently. 30 s each side.'},
   {n:'Thoracic rotations', t:60, c:'On all fours, hand behind head, rotate open.'},
   {n:'Hip flexor stretch', t:60, c:'Half-kneeling, squeeze your glute. 30 s each side.'},
   {n:'Child\'s pose', t:60, c:'Breathe into your back.'}]}
];
M.hairSteps = q => { const t = q?.hairTex||'', st = q?.hairStyles||[], con = q?.hairCon||[];
  const coily = /Curly|Coily/.test(t), waves = st.some(x=>/waves/i.test(x)), locs = st.some(x=>/locs|dreads/i.test(x)), braids = st.some(x=>/braid|cornrow/i.test(x)), afro = st.some(x=>/afro|fro|puff|twist out|bantu|coils/i.test(x));
  const s = [{n:'Scalp massage', t:240, c:'Fingertips, small circles, firm but not scratching. A small study found 4 minutes a day for 24 weeks made hair thicker. Good for every hair type.'}];
  if(con.includes('Thinning or hairline')) s.push({n:'Hairline check-in', t:30, c:'Take a photo of your hairline in the same light each week. If it\'s receding, see a dermatologist early: proven treatments work best when started early. Don\'t buy "regrowth" pills online.'});
  if(coily && !locs) s.push({n:'Moisture: LOC or LCO', t:180, c:'On damp hair: a water-based leave-in (Liquid), a light Oil to seal, then a Cream. Coily and curly hair is naturally drier, so moisture is everything.'},{n:'Finger detangle', t:180, c:'Section by section, ends first, working up to the roots. Never rip a comb through dry coils. That\'s where breakage comes from.'});
  if(locs) s.push({n:'Loc care', t:180, c:'Spritz with water or rosewater, light oil on the scalp only, palm-roll or retwist new growth gently. Retwisting too tight thins the roots, so ease up on the edges.'});
  if(afro) s.push({n:'Shape and define', t:240, c:'For an afro: pick out from the roots on moisturized hair and shape it round. For twist-outs or bantu knots: twist or knot on damp, moisturized hair, let it dry fully, then unravel with oiled fingers.'});
  if(con.includes('Thinning loc roots')) s.push({n:'Root care for locs', t:60, c:'Retwist no more than every 4–6 weeks, keep it loose at the roots, and skip heavy waxes. Thinning roots come from tension and over-retwisting.'});
  if(braids) s.push({n:'Protective style care', t:120, c:'Oil your scalp lightly between braids, keep edges laid gently (no tight brushing), and don\'t keep braids in longer than 6–8 weeks.'});
  if(waves) s.push({n:'Wave brushing', t:600, c:'Brush in the direction of your pattern: front from the crown forward, sides down and back, back down. Medium brush when damp, soft brush to finish, then a durag. Consistency builds 360s.'});
  if(waves && con.includes('Waves won\'t connect')) s.push({n:'Connect your waves', t:120, c:'Spend extra brushing time on the crown and the back, where waves usually break up. Wolf (let it grow 2–4 weeks without a cut) so the pattern can deepen, then get a light taper.'});
  if(!coily) s.push({n:'Styling practice', t:300, c:'Towel-dry, a little product (paste for texture, cream for control), blow-dry in the direction you want it to sit. Practice a style until you can do it in 5 minutes.'});
  if(con.includes('Edges')) s.push({n:'Edge care', t:60, c:'Light oil or edge cream with fingertips, then a soft brush. Skip tight ponytails, braids and glue near the hairline, and give edges rest between styles.'});
  if(con.includes('Dandruff or itchy scalp')) s.push({n:'Scalp care', t:60, c:'Use an anti-dandruff shampoo (zinc pyrithione or ketoconazole) twice a week. Leave it on the scalp 3–5 minutes before rinsing.'});
  if(con.includes('Razor bumps')) s.push({n:'Razor bump prevention', t:60, c:'Shave with the grain using a single blade or use clippers instead, don\'t pull the skin tight, and use a gentle exfoliant (glycolic or salicylic acid) a few times a week.'});
  s.push({n:'Protect at night', t:30, c: coily||waves||locs||braids ? 'Durag, bonnet or satin scarf, or a satin pillowcase. Cotton pulls moisture out and causes frizz and breakage.' : 'A satin pillowcase cuts friction and frizz. Never sleep on soaking wet hair.'});
  return s; };
const prog = id => { const p = M.PROGRAMS.find(x=>x.id===id); if(p?.build){ const q = S.priv.find(x=>x.id==='quiz'); return {...p, steps:M.hairSteps(q?.a), mins:Math.max(6, Math.round(M.hairSteps(q?.a).reduce((n,s)=>n+(s.t||90),0)/60))}; } return p; };
M.prog = prog;

const W = {tab:'blueprint', busy:false};
const logDoc = () => S.priv.find(x=>x.id==='workouts') || {log:[]};

M.views.workouts = (v, param) => {
  S.live = ['priv'];
  if(param) { W.tab = param; S.param = null; }
  const log = (logDoc().log||[]).slice().sort((a,b)=>b.at-a.at);
  const week = Date.now()-7*864e5;
  const wk = log.filter(l=>l.at>week); const mins = wk.reduce((n,l)=>n+(l.mins||0),0);
  const days = new Set(log.map(l=>l.day)); let streak=0; { const d=new Date(); if(!days.has(M.today(d))) d.setDate(d.getDate()-1); while(days.has(M.today(d))){ streak++; d.setDate(d.getDate()-1); } }
  const tabs = [['blueprint','My blueprint'],['programs','Programs'],['coach','Training plan'],['truth','What works']];
  let body = '';
  if(W.tab==='blueprint'){ body = '<div id="bp"></div>'; }
  if(W.tab==='programs') body = [['Jaw','Jawline & neck'],['Eyes','Eye area'],['Hair','Hair & scalp'],['Face','Face & posture'],['Body','Body & fitness']].map(([tag,title])=>`<div class="sec"><h2>${title}</h2></div><div class="grid g3">${M.PROGRAMS.filter(p=>p.tag===tag).map(x=>prog(x.id)).map(p=>`<div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="row between"><h3 style="margin:0">${esc(p.name)}</h3><span class="pill">${p.mins} min</span></div><span class="small muted">${esc(p.lvl)} · ${p.steps.length} moves</span><p class="small" style="margin:0;flex:1">${esc(p.blurb)}</p><div class="row"><button class="btn p sm" data-start="${p.id}">Start</button><button class="btn sm" data-see="${p.id}">See moves</button></div></div>`).join('')}</div>`).join('');
  if(W.tab==='coach'){ const plan = S.priv.find(x=>x.id==='wplan');
    body = `<div class="card glow"><h2>Your weekly training plan</h2><p class="muted small">The AI builds a week around your goals, schedule and equipment, using only safe, standard training.</p>
     <div class="grid g3"><label class="f">Days per week<select id="cd">${[2,3,4,5].map(n=>`<option ${n===3?'selected':''}>${n}</option>`).join('')}</select></label>
     <label class="f">Equipment<select id="ce"><option>None (home)</option><option>Dumbbells / bands</option><option>Full gym</option></select></label>
     <label class="f">Experience<select id="cx"><option>New</option><option>Some</option><option>Experienced</option></select></label></div>
     <button class="btn p" id="cg" style="margin-top:12px" ${W.busy?'disabled':''}>${W.busy?'Building…':plan?'Rebuild my week':'Build my week'}</button></div>
     ${plan?`<div class="grid g3" style="margin-top:16px">${plan.days.map(d=>`<div class="card"><div class="row between"><h3 style="margin:0">${esc(d.day)}</h3>${d.program&&prog(d.program)?`<button class="btn sm p" data-start="${esc(d.program)}">Start</button>`:''}</div><p class="small muted">${esc(d.focus)}</p><ul class="small" style="padding-left:18px;margin:0">${d.items.map(i=>`<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}</div>${plan.notes?`<p class="note" style="margin-top:12px">${esc(plan.notes)}</p>`:''}`:''}`; }
  if(W.tab==='truth') body = `<div class="grid g2"><div class="card"><h3 class="red">What actually changes how your face looks</h3><ul>
     <li><b>Lower body fat.</b> This is the biggest one for jawline and cheekbone definition. Strength training, enough protein and steady habits.</li>
     <li><b>Posture.</b> Forward-head posture hides the jaw and neck. Chin tucks and upper-back work help.</li>
     <li><b>Sleep and less sodium and alcohol.</b> Less puffiness, brighter eyes.</li>
     <li><b>Skincare and daily SPF.</b> Texture, tone and aging.</li>
     <li><b>Hair, brows and facial hair</b> shaped to your face. Fast and big.</li>
     <li><b>Nose breathing and relaxed tongue posture.</b> Good habits, but they don't reshape adult bones.</li>
     <li><b>"Hunter eyes"</b> come mostly from brow bone and fat around the eyes, which training can't change. What does: sleep, less puffiness, fuller straighter brows, the relaxed "squinch" expression, and glasses frames that suit your face.</li>
     <li><b>Hair</b> is the fastest glow-up there is. The right cut or style for your texture changes your whole face shape in one visit.</li></ul></div>
   <div class="card"><h3>What to skip</h3><ul>
     <li><b>"Bone smashing."</b> Hitting your face can fracture bone and damage nerves. Never.</li>
     <li><b>Hard mewing / forcing your tongue up.</b> No good evidence it reshapes adult faces, and it can strain your jaw.</li>
     <li><b>Hours on jaw-chewing gadgets or hard gum.</b> Linked to jaw joint (TMJ) pain. If you use one, keep it brief.</li>
     <li><b>Face-slimming pills, DNP, SARMs, steroids.</b> Dangerous, sometimes deadly.</li>
     <li><b>Crash diets.</b> They backfire, and on the face they often look worse.</li></ul>
     <p class="small muted">Face yoga has only small studies behind it (modest changes in cheek fullness). It's fine as a relaxing habit; don't expect it to change your bone structure.</p></div></div>
     <p class="note" style="margin-top:14px">${SAFE}</p>`;
  if(false) body = log.length? `<div class="list">${log.slice(0,60).map(l=>`<div class="li"><span class="red">${M.ic('check')}</span><b style="flex:1">${esc(prog(l.p)?.name||l.p)}</b><span class="small muted">${l.mins} min · ${new Date(l.at).toLocaleDateString()}</span></div>`).join('')}</div>` : '<div class="empty"><b>No sessions yet</b>Finish a program and it shows up here.</div>';
  v.innerHTML = M.head('Workouts','Your blueprint plus safe routines for your jawline, eyes, hair, face and body.') + `
   <div class="grid g4" style="margin-bottom:18px">
     <div class="card stat"><b>${wk.length}</b><span>Sessions this week</span></div>
     <div class="card stat"><b>${mins}</b><span>Minutes this week</span></div>
     <div class="card stat"><b>${streak}</b><span>Day streak</span></div>
     <button class="card stat" id="hist" style="text-align:left;cursor:pointer"><b>${log.length}</b><span>All-time sessions · history</span></button></div>
   <div class="tabs" style="margin-bottom:6px">${tabs.map(([k,l])=>`<button class="chip ${W.tab===k?'on':''}" data-t="${k}">${l}</button>`).join('')}</div>${body}
   ${W.tab==='programs'?`<p class="small muted" style="margin-top:18px">${SAFE}</p>`:''}`;
  v.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{W.tab=b.dataset.t;M.render();});
  v.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>player(b.dataset.start));
  v.querySelectorAll('[data-see]').forEach(b=>b.onclick=()=>{ const p=prog(b.dataset.see); M.modal(`<div class="row between"><h2>${esc(p.name)}</h2><button class="btn sm" data-close>Close</button></div><div class="list">${p.steps.map((s,i)=>`<div class="li" style="align-items:flex-start"><b class="red" style="width:22px">${i+1}</b><div><b>${esc(s.n)}</b> <span class="pill">${s.t?fmtT(s.t):esc(s.r)}</span><div class="small muted">${esc(s.c)}</div></div></div>`).join('')}</div><p class="small muted" style="margin-top:10px">${SAFE}</p>`); });
  v.querySelector('#cg')&&(v.querySelector('#cg').onclick=coach);
  v.querySelector('#hist').onclick=()=>M.modal(`<div class="row between"><h2>History</h2><button class="btn sm" data-close>Close</button></div>${log.length? `<div class="list">${log.slice(0,80).map(l=>`<div class="li"><span class="red">${M.ic('check')}</span><b style="flex:1">${esc(prog(l.p)?.name||l.p)}</b><span class="small muted">${l.mins} min · ${new Date(l.at).toLocaleDateString()}</span></div>`).join('')}</div>` : '<div class="empty"><b>No sessions yet</b></div>'}`);
  if(W.tab==='blueprint') M.blueprintTab(v.querySelector('#bp'));
  M.prog = prog;
};
const fmtT = t => t>=60? `${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}` : `${t}s`;

M.startProgram = id => player(id);
function player(id){
  const p = prog(id); let i = 0, left = 0, timer = null, started = Date.now(), paused = false;
  const box = M.modal('', true);
  const stop = () => { clearInterval(timer); timer=null; };
  const draw = () => {
    const s = p.steps[i];
    box.innerHTML = `<div class="row between"><span class="pill red">${esc(p.name)} · ${i+1}/${p.steps.length}</span><button class="btn sm" id="qx">End</button></div>
     <div class="bar" style="margin:14px 0"><i style="width:${i/p.steps.length*100}%"></i></div>
     <h1 style="margin:10px 0 6px">${esc(s.n)}</h1><p class="muted">${esc(s.c)}</p>
     <div style="text-align:center;margin:20px 0"><div style="font-family:var(--fd);font-size:clamp(64px,14vw,110px);line-height:1" id="clk">${s.t?fmtT(left):esc(s.r)}</div>${s.t?'':'<div class="small muted">Do your reps, then tap Next</div>'}</div>
     <div class="row" style="justify-content:center">${i>0?'<button class="btn" id="pv">Back</button>':''}${s.t?`<button class="btn" id="ps">${paused?'Resume':'Pause'}</button>`:''}<button class="btn p" id="nx">${i===p.steps.length-1?'Finish':'Next'}</button></div>
     ${i<p.steps.length-1?`<p class="small muted" style="text-align:center;margin-top:14px">Next: ${esc(p.steps[i+1].n)}</p>`:''}`;
    box.querySelector('#qx').onclick = () => { stop(); M.close(); };
    box.querySelector('#nx').onclick = next;
    box.querySelector('#pv')&&(box.querySelector('#pv').onclick=()=>{ stop(); i--; begin(); });
    box.querySelector('#ps')&&(box.querySelector('#ps').onclick=()=>{ paused=!paused; draw(); });
  };
  const begin = () => { const s=p.steps[i]; left = s.t||0; paused=false; draw(); stop(); if(s.t) timer = setInterval(()=>{ if(paused) return; left--; const c=box.querySelector('#clk'); if(c) c.textContent=fmtT(Math.max(0,left)); if(left<=0){ stop(); beep(); setTimeout(next,600); } },1000); };
  const next = () => { stop(); if(i<p.steps.length-1){ i++; begin(); } else finish(); };
  const finish = async () => {
    const mins = Math.max(1, Math.round((Date.now()-started)/60000)); const full = mins >= Math.max(2, p.mins*0.35);
    box.innerHTML = `<div style="text-align:center"><span class="pill red">Session complete</span><h1 style="margin:12px 0">${esc(p.name)}</h1><p class="muted">${mins} min. ${full?'Nice work. Consistency is what changes your look.':'That was quick. Full sessions earn the full reward.'}</p><button class="btn p" data-close>Done</button></div>`;
    const cur = logDoc(); const log = [...(cur.log||[]), {p:p.id, mins, at:Date.now(), day:M.today()}].slice(-400);
    try{ await M.myCol().doc('workouts').set({kind:'workouts', log}); }catch(e){ M.toast('Couldn\'t save the session'); }
    if(full){ if(p.tag==='Body') M.completeChallenge('fit'); else M.completeChallenge('posture'); if(M.capOk('workout',2)) M.grant(35,20,'Workout done'); else M.grant(10,0,'Workout done'); }
  };
  S.cleanup = stop;
  begin();
}
function beep(){ try{ const a=new AudioContext(); const o=a.createOscillator(); const g=a.createGain(); o.frequency.value=880; g.gain.value=.08; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime+.18); }catch(e){} }

async function coach(){
  const days=M.$('#cd').value, eq=M.$('#ce').value, ex=M.$('#cx').value;
  W.busy=true; M.render();
  try{
    const offline = async () => { await new Promise(r=>setTimeout(r,500)); return M.localTraining(days, eq, ex); };
    const out = !S.sample ? await offline() : await S.sample.json(`Build a safe weekly training plan for a MOGGED user who wants to look their best. Goals: ${(S.me.goals||[]).join(', ')||'general glow-up'}. ${S.me.adult?'Adult.':'Teenager: bodyweight and light weights only, no maxing, focus on technique.'} Days per week: ${days}. Equipment: ${eq}. Experience: ${ex}.
Use only standard, safe training (strength, cardio, mobility, posture, gentle neck work). Never suggest supplements beyond "ask a doctor", drugs, extreme diets, bone smashing or hard mewing.
Available ready-made programs (use their id in "program" when a day matches one, else ""): ${M.PROGRAMS.map(p=>p.id+'='+p.name).join(', ')}.
Reply ONLY JSON: {"days":[{"day":"Mon","focus":"short","program":"id or empty","items":["exercise sets×reps", "..."]}],"notes":"1-2 sentences on progression and recovery"} with ${days} training days plus rest-day entries where helpful.`, {modelTier:'default'}).catch(e => offline());
    if(!out?.days?.length) throw new Error('Empty plan');
    const plan = {kind:'wplan', at:Date.now(), days:out.days.slice(0,7).map(d=>({day:String(d.day||''), focus:String(d.focus||''), program:String(d.program||''), items:(d.items||[]).map(String).slice(0,8)})), notes:String(out.notes||'')};
    await M.write(()=>M.myCol().doc('wplan').set(plan),'save plan');
    M.toast('Your week is ready','ok');
  }catch(e){ M.toast(esc(e.message||'Couldn\'t build the plan')); }
  W.busy=false; M.render();
}
}
