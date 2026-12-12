/* MOGGED AI: real Claude vision analysis through the page's sample capability */
{
const S = M.S;
M.CATS = [
 ['jawline','Jawline',1],['symmetry','Symmetry',1],['chin','Chin',.8],['cheekbones','Cheekbones',.8],
 ['proportions','Proportions',1],['eyes','Eye area',1],['brows','Eyebrows',.6],['nose','Nose',.6],
 ['lips','Lips',.6],['skin','Skin',1.2],['harmony','Harmony',1.2],['photo','Photo presentation',.8]];
M.catName = k => (M.CATS.find(c=>c[0]===k)||[k,k])[1];
/* overall = weighted mean of the 12 categories (weights shown in the UI). Battle score leaves out photo presentation. */
M.overall = (scores, battle) => { let s=0,w=0; for(const [k,,wt] of M.CATS){ if(battle && k==='photo') continue; const v=+scores[k]; if(isFinite(v)){ s+=v*wt; w+=wt; } } return w? s/w : 0; };

M.cloudAI = () => !!S.sample;
M.aiReady = async () => { if(!S.sample) return {ok:false, why: M.SA ? (S.local ? 'Log in to use AI features.' : 'AI isn\'t set up on this site yet.') : 'AI analysis isn\'t available in this view. Open MOGGED on claude.ai while signed in.'}; try{ const l = await S.sample.limits(); if(!l.images) return {ok:false, why:'Image analysis isn\'t enabled for this view.'}; }catch(e){} return {ok:true}; };

const RUBRIC = `Score each category 1.0-10.0 (one decimal) as approximate visible-presentation feedback, where 5.0 is average for an adult photo. Categories (use these exact keys): jawline, symmetry, chin, cheekbones, proportions, eyes, brows, nose, lips, skin, harmony, photo.
"photo" rates the photo itself: lighting, focus, angle, framing, expression.
Rules:
- Judge only what is visible. Lighting, angle, lens distortion, expression and image quality affect results; say so where relevant and lower confidence.
- Never infer or mention ethnicity, race, health conditions, disability, sexuality, religion or personality.
- Improvement suggestions must be safe and non-invasive: skincare basics, sunscreen, sleep, hydration, grooming, haircut and styling, brow grooming, facial-hair shaping, posture, general fitness, clothing, photo technique, seeing a dermatologist for skin concerns. Never suggest surgery, fillers, "bone smashing", hard mewing claims, extreme dieting, steroids, DNP, unregulated peptides or any drug.
- Never claim anatomy can be changed by habits. Keep tone encouraging and specific; no insults, no "subhuman"/"incel" language.
- If there is no clear single human face, more than one face, a heavily filtered/edited image, a non-photo (drawing, AI render, screenshot of a celebrity), or the person appears to be under 18, set eligible to false, explain in reason, and return empty categories.`;

const SINGLE_SHAPE = `{"eligible":true,"reason":"","apparentMinor":false,"quality":{"score":7.0,"lighting":"short note","angle":"short note","sharpness":"short note","filters":"none|light|heavy","tip":"one tip for a better photo"},"categories":{"jawline":{"score":6.5,"confidence":"low|medium|high","explanation":"1-2 sentences","strengths":["..."],"improvements":["..."]}, "...all 12 keys...":{}},"summary":"2-3 sentence overview","strongest":["key","key","key"],"focus":["key","key"]}`;

/* Face features use the cloud AI when the site has one, otherwise (or if it fails) the on-device face AI in faceml.js */
const cloudOr = async (cloud, local) => { if(!S.sample) return local(); try{ return await cloud(); }catch(e){ if(e.code==='rate_limited' || /limit|unavailable|set up|missing|503|429/i.test(e.message||'')) return local(); throw e; } };
M.analyzeFace = (blob, goals=[]) => cloudOr(() => cloudAnalyze(blob, goals), () => M.localAnalyze(blob));
const cloudAnalyze = async (blob, goals) => {
  const r = await M.aiReady(); if(!r.ok) throw new Error(r.why);
  const prompt = `You are MOGGED's face-presentation analyst. Analyze the attached selfie.
${RUBRIC}
The user's goals: ${goals.join(', ')||'general glow-up'}. Tailor improvements to them.
Reply with ONLY one JSON object, no markdown, shaped like:
${SINGLE_SHAPE}`;
  const out = await S.sample.json(prompt, {images:[blob], modelTier:'complex'});
  return normalize(out);
};

function normalize(o){
  if(!o || typeof o!=='object') throw new Error('The AI returned an unreadable answer. Try again.');
  const res = {eligible: !!o.eligible && !o.apparentMinor, reason: String(o.reason||''), apparentMinor: !!o.apparentMinor, quality: o.quality||{}, summary:String(o.summary||''), strongest:(o.strongest||[]).slice(0,3), focus:(o.focus||[]).slice(0,3), categories:{}};
  res.quality.score = M.clamp(+res.quality.score||0,0,10);
  if(res.eligible){
    for(const [k] of M.CATS){ const c=o.categories?.[k]||{}; res.categories[k] = {score:M.clamp(Math.round((+c.score||0)*10)/10,1,10), confidence:['low','medium','high'].includes(c.confidence)?c.confidence:'medium', explanation:String(c.explanation||''), strengths:(c.strengths||[]).map(String).slice(0,3), improvements:(c.improvements||[]).map(String).slice(0,3)}; }
    if(Object.values(res.categories).some(c=>!c.score)) throw new Error('The AI skipped some categories. Try again.');
  }
  return res;
}

/* Battle: both photos judged in ONE call with the same rubric, order randomized to reduce position bias */
M.judgeBattle = (a, b) => cloudOr(() => cloudJudge(a, b), () => M.localJudge(a, b));
const cloudJudge = async (blobA, blobB) => {
  const r = await M.aiReady(); if(!r.ok) throw new Error(r.why);
  const swap = Math.random()<.5; const imgs = swap?[blobB,blobA]:[blobA,blobB];
  const prompt = `You are the neutral judge for a MOGGED battle between two consenting adults. Two photos are attached: PHOTO 1 then PHOTO 2. Score each photo independently with the same rubric and the same standards. Do not let one photo's score depend on the other. Do not reward heavy filters, extreme lighting tricks or misleading angles: lower "photo" and quality for them and set eligible false if a filter clearly changes facial features.
${RUBRIC}
Reply with ONLY one JSON object: {"photo1":${SINGLE_SHAPE},"photo2":${SINGLE_SHAPE},"notes":"one short neutral sentence comparing presentation, no insults"}`;
  const out = await S.sample.json(prompt, {images:imgs, modelTier:'complex'});
  let a = normalize(out.photo1), b = normalize(out.photo2); if(swap) [a,b]=[b,a];
  return {a, b, notes:String(out.notes||'').slice(0,240)};
};

/* anti-catfish: is the new battle photo the same person as this player's earlier battle photo? (1:1 check, no identification) */
M.samePerson = (a, b) => cloudOr(() => cloudSame(a, b), () => M.localSamePerson(a, b));
const cloudSame = async (prevBlob, newBlob) => {
  const out = await S.sample.json(`Two photos are attached. Both were submitted by the same MOGGED account for opt-in battles. Decide only whether they show the SAME real person (allow for different lighting, angle, haircut, facial hair, weight change, glasses). Do not identify who the person is, and do not mention ethnicity. Also flag if PHOTO 2 looks like a screenshot of a celebrity, a professional model shoot, an AI-generated face or a photo of a screen.
Reply ONLY JSON: {"same":true|false,"confidence":"low|medium|high","fake":true|false,"reason":"short, neutral"}`, {images:[prevBlob, newBlob], modelTier:'default'});
  return {same: out?.same!==false || out?.confidence==='low', fake: !!out?.fake, reason:String(out?.reason||'')};
};
M.makePlan = (analysis, goals, days=30) => cloudOr(() => cloudPlan(analysis, goals, days), () => M.localPlan(analysis, goals, days));
const cloudPlan = async (analysis, goals, days) => {
  const focus = analysis ? Object.entries(analysis.categories||{}).sort((x,y)=>x[1].score-y[1].score).slice(0,4).map(([k,c])=>`${M.catName(k)}: ${c.improvements.join('; ')}`).join('\n') : 'No analysis yet.';
  const prompt = `Write a realistic, healthy ${days}-day glow-up plan for a MOGGED user.
Goals: ${goals.join(', ')||'general glow-up'}.
Areas the analysis suggested working on:\n${focus}
Rules: safe, non-invasive habits only (skincare with sunscreen, sleep, hydration, grooming, hair, posture, balanced training, style, photo technique, confidence). No surgery, drugs, supplements beyond "ask a doctor", extreme diets or mewing/bone-smashing. Encourage checking progress weekly, not daily.
Reply with ONLY JSON: {"title":"short title","weeks":[{"week":1,"theme":"short","tasks":["specific task", "..."]}],"daily":["3-5 small daily habits"]}. Use ${Math.ceil(days/7)} weeks with 3-5 tasks each.`;
  const out = await S.sample.json(prompt, {modelTier:'default'});
  if(!out?.weeks?.length) throw new Error('The AI returned an empty plan. Try again.');
  return {title:String(out.title||`Your ${days}-day glow-up`), weeks:out.weeks.map(w=>({week:+w.week, theme:String(w.theme||''), tasks:(w.tasks||[]).map(String).slice(0,6)})), daily:(out.daily||[]).map(String).slice(0,5)};
};

M.compareProgress = (o, n, days) => cloudOr(() => cloudCompare(o, n, days), () => M.localCompare(o, n, days));
const cloudCompare = async (blobOld, blobNew, days) => {
  const r = await M.aiReady(); if(!r.ok) throw new Error(r.why);
  const prompt = `Two progress photos of the same person, taken about ${days} days apart: PHOTO 1 is older, PHOTO 2 is newer. Describe visible changes in PRESENTATION only: skin clarity, grooming, hair, facial hair, lighting, posture, styling, apparent leanness where clearly visible. Do NOT claim bone structure or anatomy changed. Note when lighting or angle differences make comparison unreliable. Never mention ethnicity or health conditions. Reply with ONLY JSON: {"changes":["..."],"same":["..."],"reliability":"low|medium|high","reliabilityNote":"...","encouragement":"one sentence"}`;
  return S.sample.json(prompt, {images:[blobOld, blobNew], modelTier:'default'});
};

/* Text moderation for listings and posts: keyword screen, then AI when available */
const BAD = /\b(dnp|clenbuterol|tren|trenbolone|anavar|sarms?|melanotan|bone ?smash|synthol|skin ?bleach|mercury cream|hydroquinone 10|steroid|counterfeit|replica|fake (rolex|designer))\b/i;
M.moderate = async (text, kind) => {
  if(BAD.test(text)) return {ok:false, why:'This mentions a substance or practice MOGGED doesn\'t allow (harmful drugs, dangerous cosmetic practices or counterfeit goods).'};
  if(!S.sample) return {ok:true};
  try{
    const out = await S.sample.json(`You moderate a glow-up community. Decide if this ${kind} is allowed. Disallow: harassment or degrading comparisons of real people, sexual content, content about minors' appearance, dangerous cosmetic advice, unverified medical claims (curing acne, changing bone structure), drugs/steroids/harmful substances, counterfeit products, spam. Allow ordinary tips, opinions and honest product reviews.\nText:\n"""${String(text).slice(0,3000)}"""\nReply ONLY JSON {"ok":true|false,"why":"short reason shown to the user if not ok"}`, {modelTier:'quick'});
    return {ok: out?.ok!==false, why:String(out?.why||'')};
  }catch(e){ return {ok:true}; }
};
}
