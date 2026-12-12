/* MOGGED on-device face AI.
   Google MediaPipe Face Landmarker runs in the browser: 478 face points, no account, no key, photos never leave the device for this step.
   Scores come from measured proportions (symmetry, eye tilt, facial thirds and fifths, jaw/cheek ratios) plus photo checks.
   Same 12 categories and result shape as the cloud AI in ai.js, so every screen works with either. */
{
const S = M.S;
const VER = '1.4.0';
const CFG = Object.assign({
  bundle: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}/vision_bundle.mjs`,
  wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}/wasm`,
  model: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
}, window.MOGGED_ML || {});

let landmarker = null, loading = null;
M.faceModelReady = () => !!landmarker;
M.loadFaceModel = () => loading || (loading = (async () => {
  const vision = await import(CFG.bundle);
  const files = await vision.FilesetResolver.forVisionTasks(CFG.wasm);
  const opts = d => ({baseOptions:{modelAssetPath:CFG.model, delegate:d}, runningMode:'IMAGE', numFaces:3, outputFaceBlendshapes:true});
  try{ landmarker = await vision.FaceLandmarker.createFromOptions(files, opts('GPU')); }
  catch(e){ landmarker = await vision.FaceLandmarker.createFromOptions(files, opts('CPU')); }
  return landmarker;
})().catch(e => { loading = null; throw new Error('Couldn\'t load the face scanner. Check your connection and try again.'); }));

/* ---------- image helpers ---------- */
async function toCanvas(blob, max=1024){
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, max/Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width*k); c.height = Math.round(bmp.height*k);
  c.getContext('2d', {willReadFrequently:true}).drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  return c;
}
const d2 = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
const mid = (a,b) => ({x:(a.x+b.x)/2, y:(a.y+b.y)/2});
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v*10)/10;
/* bell curve: best score at the ideal value, dropping off by tolerance */
const bell = (v, ideal, tol, top=9.4, floor=2.2) => floor + (top-floor)*Math.exp(-0.5*((v-ideal)/tol)**2);

/* landmark indices (MediaPipe face mesh). Pairs are mirror images across the face's midline. */
const L = {eyeOutR:33, eyeInR:133, eyeOutL:263, eyeInL:362, lidUpR:159, lidLoR:145, lidUpL:386, lidLoL:374,
  browR:105, browL:334, browLoR:52, browLoL:282, zyR:234, zyL:454, goR:172, goL:397, chinR:148, chinL:377,
  mouthR:61, mouthL:291, alarR:64, alarL:294, nasion:168, glabella:9, subnasale:2, tip:1, lipTop:0, stomU:13, stomL:14, lipBot:17, menton:152, top:10};
const PAIRS = [[33,263],[133,362],[159,386],[145,374],[70,300],[105,334],[107,336],[52,282],[234,454],[93,323],[132,361],[58,288],[172,397],[136,365],[150,379],[148,377],[61,291],[40,270],[129,358],[64,294],[50,280],[116,345],[123,352],[21,251],[54,284],[103,332],[67,297],[117,346],[187,411]];
const MIDLINE = [10,151,9,8,168,6,197,195,5,4,1,2,0,13,14,17,18,200,199,175,152];

/* ---------- measurements ---------- */
function measure(lm, W, H){
  const P = lm.map(p => ({x:p.x*W, y:p.y*H, z:p.z*W}));
  // level the face: rotate so the eye line is horizontal, centered between the eyes
  const eR = mid(P[L.eyeOutR], P[L.eyeInR]), eL = mid(P[L.eyeOutL], P[L.eyeInL]);
  const roll = Math.atan2(eL.y-eR.y, eL.x-eR.x);
  const c = mid(eR, eL), cs = Math.cos(-roll), sn = Math.sin(-roll);
  const Q = P.map(p => ({x:(p.x-c.x)*cs-(p.y-c.y)*sn, y:(p.x-c.x)*sn+(p.y-c.y)*cs, z:p.z}));
  const ipd = d2(Q[468]||mid(Q[L.eyeOutR],Q[L.eyeInR]), Q[473]||mid(Q[L.eyeOutL],Q[L.eyeInL])) || d2(eR, eL);
  const q = i => Q[i];
  const faceW = Math.abs(q(L.zyL).x - q(L.zyR).x);
  // head turn: nose tip offset from the cheek midpoint; nod: nose position between eyes and chin
  const cheekMidX = (q(L.zyL).x + q(L.zyR).x)/2;
  const yaw = (q(L.tip).x - cheekMidX) / (faceW/2);
  const pitch = (q(L.tip).y - 0) / (q(L.menton).y - 0);
  // symmetry: reflect each right-side point across the midline and compare with its partner
  const mx = MIDLINE.reduce((s,i)=>s+q(i).x,0)/MIDLINE.length;
  const sym = PAIRS.reduce((s,[a,b]) => s + Math.hypot((2*mx - q(a).x) - q(b).x, q(a).y - q(b).y), 0) / PAIRS.length / ipd;
  // eyes: canthal tilt (outer corner above inner corner = positive), spacing, openness
  const tiltOf = (inn, out, sign) => Math.atan2(q(inn).y - q(out).y, sign*(q(out).x - q(inn).x)) * 180/Math.PI;
  const tiltR = tiltOf(L.eyeInR, L.eyeOutR, -1), tiltL = tiltOf(L.eyeInL, L.eyeOutL, 1);
  const eyeWR = d2(q(L.eyeInR), q(L.eyeOutR)), eyeWL = d2(q(L.eyeInL), q(L.eyeOutL)), eyeW = (eyeWR+eyeWL)/2;
  const icd = d2(q(L.eyeInR), q(L.eyeInL));
  const open = ((d2(q(L.lidUpR),q(L.lidLoR))/eyeWR) + (d2(q(L.lidUpL),q(L.lidLoL))/eyeWL))/2;
  const browGap = ((q(L.lidUpR).y - q(L.browR).y) + (q(L.lidUpL).y - q(L.browL).y)) / 2 / eyeW;
  const browSym = Math.abs((q(L.lidUpR).y - q(L.browR).y) - (q(L.lidUpL).y - q(L.browL).y)) / eyeW;
  // thirds and fifths
  const midThird = q(L.subnasale).y - q(L.glabella).y, lowThird = q(L.menton).y - q(L.subnasale).y;
  const upperFace = q(L.lipTop).y - q(L.glabella).y;
  const jawW = Math.abs(q(L.goL).x - q(L.goR).x), chinW = Math.abs(q(L.chinL).x - q(L.chinR).x);
  const noseW = Math.abs(q(L.alarL).x - q(L.alarR).x), mouthW = Math.abs(q(L.mouthL).x - q(L.mouthR).x);
  const upLip = q(L.stomU).y - q(L.lipTop).y, loLip = q(L.lipBot).y - q(L.stomL).y;
  const philtrum = q(L.lipTop).y - q(L.subnasale).y, chinH = q(L.menton).y - q(L.lipBot).y;
  return {
    ipdPx: ipd, faceW, roll: roll*180/Math.PI, yaw, pitch, sym,
    tilt: (tiltR+tiltL)/2, tiltDiff: Math.abs(tiltR-tiltL), eyeSpacing: icd/eyeW, open, browGap, browSym,
    thirds: midThird/lowThird, fwhr: faceW/upperFace, fifths: eyeW/(faceW/5),
    jawRatio: jawW/faceW, chinRatio: chinW/jawW, noseRatio: noseW/icd, mouthNose: mouthW/noseW,
    lipRatio: loLip/Math.max(upLip, 0.5), chinPhil: chinH/Math.max(philtrum, 1),
    // identity-ish shape vector for the same-person check (scale-free, mostly expression-stable)
    shape: [icd/ipd, eyeW/ipd, noseW/ipd, faceW/ipd, jawW/ipd, midThird/ipd, (q(L.subnasale).y-q(L.glabella).y)/faceW, d2(q(L.nasion),q(L.tip))/ipd],
    box: (() => { const xs=P.map(p=>p.x), ys=P.map(p=>p.y); return {x0:Math.min(...xs), x1:Math.max(...xs), y0:Math.min(...ys), y1:Math.max(...ys)}; })(),
    P, Q
  };
}

/* photo and skin checks on the pixels */
function pixels(canvas, m){
  const ctx = canvas.getContext('2d', {willReadFrequently:true}), W = canvas.width, H = canvas.height;
  const {x0,x1,y0,y1} = m.box; const bx = Math.max(0,Math.floor(x0)), by = Math.max(0,Math.floor(y0));
  const bw = Math.max(8, Math.min(W-bx, Math.ceil(x1-x0))), bh = Math.max(8, Math.min(H-by, Math.ceil(y1-y0)));
  const d = ctx.getImageData(bx, by, bw, bh).data;
  const lum = new Float32Array(bw*bh); let sum=0, sum2=0;
  for(let i=0;i<bw*bh;i++){ const v = .299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2]; lum[i]=v; sum+=v; sum2+=v*v; }
  const n = bw*bh, mean = sum/n, contrast = Math.sqrt(Math.max(0, sum2/n - mean*mean));
  let lap=0, lapN=0;
  for(let y=1;y<bh-1;y+=2) for(let x=1;x<bw-1;x+=2){ const i=y*bw+x; const v = 4*lum[i]-lum[i-1]-lum[i+1]-lum[i-bw]-lum[i+bw]; lap+=v*v; lapN++; }
  const sharp = lapN ? lap/lapN : 0;
  // left vs right lighting balance across the face
  let lsum=0, rsum=0; for(let y=0;y<bh;y+=2) for(let x=0;x<bw;x+=2){ (x<bw/2? (lsum+=lum[y*bw+x]) : (rsum+=lum[y*bw+x])); }
  const sideBalance = Math.abs(lsum-rsum)/Math.max(1, lsum+rsum);
  // skin: fine texture and colour evenness on both cheeks (patch under each eye, away from nose and lips)
  const N = 40, pc = document.createElement('canvas'); pc.width = pc.height = N; const pctx = pc.getContext('2d', {willReadFrequently:true});
  const patch = (cx, cy, r) => {
    const px = cx - r, py = cy - r, s = 2*r;
    if(px<0||py<0||px+s>W||py+s>H||s<10) return null;
    pctx.drawImage(canvas, px, py, s, s, 0, 0, N, N);   // same patch size at any photo resolution
    const p = pctx.getImageData(0, 0, N, N).data; const g = new Float32Array(N*N); let red=0, red2=0, chroma=0;
    for(let i=0;i<N*N;i++){ g[i] = .299*p[i*4]+.587*p[i*4+1]+.114*p[i*4+2]; const rr = p[i*4]-(p[i*4+1]+p[i*4+2])/2; red+=rr; red2+=rr*rr; chroma+=Math.abs(p[i*4]-p[i*4+2]); }
    let hf=0, k=0, gm=0; for(const v of g) gm+=v; gm/=g.length;
    for(let y=1;y<N-1;y++) for(let x=1;x<N-1;x++){ const i=y*N+x; const blur=(g[i-1]+g[i+1]+g[i-N]+g[i+N]+g[i])/5; hf+=Math.abs(g[i]-blur); k++; }
    return {tex: hf/k/Math.max(20, gm)*100, redVar: chroma/(N*N) < 4 ? null : Math.sqrt(Math.max(0, red2/(N*N) - (red/(N*N))**2))};
  };
  const P = m.P, r = m.ipdPx*0.16;
  const ck = [patch((P[116].x+P[50].x)/2, (P[116].y+P[50].y)/2 + r*0.3, r), patch((P[345].x+P[280].x)/2, (P[345].y+P[280].y)/2 + r*0.3, r)].filter(Boolean);
  const tex = ck.length ? ck.reduce((s,c)=>s+c.tex,0)/ck.length : null;
  const rv = ck.filter(c=>c.redVar!=null); const redVar = rv.length ? rv.reduce((s,c)=>s+c.redVar,0)/rv.length : null;
  const faceFrac = (bw*bh)/(W*H);
  const cx = (x0+x1)/2/W, cy = (y0+y1)/2/H;
  return {mean, contrast, sharp, sideBalance, tex, redVar, faceFrac, centered: Math.hypot(cx-.5, (cy-.45))};
}

/* ---------- scoring ---------- */
const TIPS = {
  jawline:['Lower body fat through steady training and food habits is what sharpens the jaw\'s look most.','Keep your neck long and chin slightly forward in photos; it defines the jaw line.','A beard or stubble line shaped along the jaw adds definition (if you can grow one).'],
  symmetry:['Shoot straight on with the camera at eye level; small head turns change symmetry readings a lot.','Even lighting from the front (facing a window) avoids one-sided shadows.','Sleep on your back where you can; one-sided sleeping can puff one side in the morning.'],
  chin:['Good posture (neck back, not forward) shows the chin and jaw at their best.','Facial-hair shaping can balance a softer chin.','Raise the camera slightly and tilt your face a touch down-and-forward for photos.'],
  cheekbones:['Lower body fat and less water retention (sleep, less salt and alcohol) show cheekbones more.','Side or top lighting brings out cheek contours.','Hairstyles with volume up top balance a wider lower face.'],
  proportions:['Hair volume and length can rebalance how long or wide your face looks.','Facial hair changes how long the lower third reads.','Avoid wide-angle selfie lenses up close; step back and zoom in a little.'],
  eyes:['Sleep 7-9 hours and cut late salty food to reduce puffiness.','Cold compress or caffeine eye gel in the morning for a fresher look.','Groomed, slightly straight brows give a sharper eye area.'],
  brows:['Clean up stray hairs under the brow; keep the natural shape.','Brush brows up and across with a little clear gel.','Don\'t over-pluck; fuller brows usually look stronger.'],
  nose:['Shoot from slightly further away; close-up selfie lenses make noses look bigger.','Front lighting softens nose shadows.','Hairstyles and facial hair change how prominent the nose looks.'],
  lips:['Lip balm with SPF daily, gentle exfoliation weekly.','Stay hydrated; dry lips look thinner.','A relaxed, slightly closed-mouth expression usually photographs best.'],
  skin:['Daily SPF 30+ for every skin tone, every day.','Gentle cleanser, moisturizer, and one proven active (niacinamide or azelaic acid) at a time.','See a dermatologist for acne that sticks around.'],
  harmony:['Balance comes from grooming: haircut, brows and facial hair working together.','Clothing colours near your face that suit your skin tone lift the whole look.','Confident, relaxed expression ties features together.'],
  photo:['Face a window for soft, even light.','Camera at eye level, about an arm and a half away.','Clean lens, no beauty filters, neutral or slight smile.']
};
const lab = (v, good, ok) => v>=good?'strong':v>=ok?'solid':'room to improve';

function scoreAll(m, px, bs){
  const smiling = bs ? (bs.mouthSmileLeft||0)+(bs.mouthSmileRight||0) > .7 : false;
  const yawPen = Math.abs(m.yaw), conf = yawPen<.12 && Math.abs(m.roll)<12 ? 'medium' : 'low';
  const cats = {};
  const put = (k, score, explanation, strengths=[], extraImp=[]) => {
    const s = r1(clamp(score, 1, 10));
    cats[k] = {score:s, confidence:k==='photo'?'high':(k==='skin'||k==='brows'||(smiling&&(k==='lips'||k==='chin'))?'low':conf), explanation, strengths: s>=7?strengths.slice(0,2):[], improvements:[...extraImp, ...TIPS[k]].slice(0,3)};
  };
  // symmetry: account for leftover head turn
  const symAdj = Math.max(0, m.sym - yawPen*0.18);
  put('symmetry', 10.6 - 125*symAdj, `Left and right sides line up within ${(symAdj*100).toFixed(1)}% of your eye distance (lower is more symmetric).`, ['Very even left and right sides']);
  // eyes: tilt, spacing, openness
  const eyes = .5*bell(m.tilt, 6.5, 3.5) + .3*bell(m.eyeSpacing, 1.18, .12) + .2*bell(m.open, .31, .08);
  put('eyes', eyes, `Eye tilt ${m.tilt>=0?'+':''}${m.tilt.toFixed(1)}° (${m.tilt>2?'positive':m.tilt<-1?'negative':'neutral'}), spacing ratio ${m.eyeSpacing.toFixed(2)} (about 1.2 on this scale is classic), openness ${m.open.toFixed(2)}.`,
    [m.tilt>3?'Positive eye tilt':'Balanced eye spacing'], m.open>.36?['Relax the eyes slightly in photos (a light squint reads more confident).']:[]);
  put('brows', .6*bell(m.browGap, .55, .25) + .4*(9.4 - 40*m.browSym), `Brow-to-eye distance ${m.browGap.toFixed(2)} of eye width (lower sits closer to the eye), brow height difference ${(m.browSym*100).toFixed(0)}%.`, ['Brows sit close and even']);
  put('jawline', .7*bell(m.jawRatio, .86, .06) + .3*bell(m.thirds, 1.0, .12), `Jaw width is ${(m.jawRatio*100).toFixed(0)}% of cheekbone width (around 85% reads defined and balanced). Front photos can't see jaw angle or definition, so treat this as rough.`, ['Strong, wide jaw base']);
  put('chin', .7*bell(m.chinPhil, smiling?3.0:2.5, .6) + .3*bell(m.chinRatio, .25, .06), `Chin height is ${m.chinPhil.toFixed(1)}× the space between nose and lip (about 2.5× is balanced${smiling?'; smiling stretches this':''}).`, ['Well-proportioned chin']);
  put('cheekbones', .6*bell(m.fwhr, 1.92, .14) + .4*bell(m.jawRatio, .82, .09), `Face width-to-height ratio ${m.fwhr.toFixed(2)} (about 1.9-2.0 reads strong).`, ['Wide, strong cheekbones']);
  put('proportions', .5*bell(m.thirds, 1.0, .12) + .5*bell(m.fifths, 1.0, .12), `Middle-to-lower third ratio ${m.thirds.toFixed(2)} and eye width ${m.fifths.toFixed(2)}× one-fifth of face width (1.0 is ideal for both).`, ['Balanced facial thirds']);
  put('nose', .6*bell(m.noseRatio, 1.15, .15) + .4*bell(m.mouthNose, 1.55, .25), `Nose width is ${m.noseRatio.toFixed(2)}× the gap between your eyes (about 1.15 on this scale is classic).`, ['Nose in proportion with the eyes']);
    put('lips', .55*bell(m.lipRatio, smiling?2.0:1.6, .5) + .45*bell(m.mouthNose, 1.55, .25), `Lower-to-upper lip ratio ${m.lipRatio.toFixed(1)} (about 1.6 is classic), mouth width ${m.mouthNose.toFixed(2)}× nose width.${smiling?' You\'re smiling, which changes lip shape; a neutral face measures best.':''}`, ['Balanced lips']);
  // skin: lower texture and redness spread = smoother, more even (lighting and camera noise affect this)
  if(px.tex==null) put('skin', 6, 'Couldn\'t read your cheeks clearly. Use brighter, even light.');
  else { const tex = px.tex, red = px.redVar ?? 4; put('skin', 9.3 - Math.max(0, tex-0.15)*7 - Math.max(0, red-4)*0.3, `Texture reading ${tex.toFixed(2)}${px.redVar!=null?` and colour evenness ${red.toFixed(1)}`:''} on your cheeks (lower is smoother${px.redVar!=null?' and more even':''}). Camera noise, beauty filters and lighting all change this.`, ['Smooth, even skin texture']); }
  // photo presentation
  const light = bell(px.mean, 140, 40, 10, 2), cont = bell(px.contrast, 48, 22, 10, 3);
  const sharpS = clamp(2 + Math.log10(Math.max(1, px.sharp))*2.6, 1, 10);
  const angle = clamp(10 - yawPen*28 - Math.abs(m.roll)*0.18 - Math.max(0, Math.abs(m.pitch-.42)-.1)*20, 1, 10);
  const size = px.faceFrac < .04 ? 3 : px.faceFrac < .08 ? 6 : 10;
  const balance = clamp(10 - px.sideBalance*60, 2, 10);
  const photo = .22*light + .12*cont + .22*sharpS + .24*angle + .1*size + .1*balance;
  put('photo', photo, `Lighting ${lab(light,7.5,5)}, focus ${lab(sharpS,7,5)}, angle ${lab(angle,7.5,5)}.`, ['Clear, well-lit, straight-on photo']);
  // harmony: how well everything sits together, weighted to the structural categories
  const core = ['symmetry','eyes','proportions','jawline','cheekbones','nose','lips','chin'].map(k=>cats[k].score);
  const meanC = core.reduce((a,b)=>a+b,0)/core.length, spread = Math.sqrt(core.reduce((s,v)=>s+(v-meanC)**2,0)/core.length);
  put('harmony', meanC - spread*0.45, 'How evenly your features balance with each other, from all the measurements together.', ['Features balance each other well']);
  const quality = {score: r1(photo), lighting: light>=7?'Good, even light':px.mean<90?'Too dark':px.mean>200?'Overexposed':'Uneven or harsh light',
    angle: angle>=7.5?'Straight on':Math.abs(m.yaw)>.12?'Head turned to one side':Math.abs(m.roll)>8?'Head tilted':'Camera too high or low',
    sharpness: sharpS>=7?'Sharp':sharpS>=5?'Slightly soft':'Blurry', filters:'not checked',
    tip: light<7?'Face a window for soft, even light.':angle<7.5?'Hold the camera at eye level and look straight at it.':sharpS<6?'Wipe the lens and hold still.':'Great photo setup. Keep using it for check-ins.'};
  return {cats, quality, conf};
}

/* ---------- public API (same shapes as the cloud AI) ---------- */
async function detect(blob){
  const lmk = await M.loadFaceModel();
  const canvas = await toCanvas(blob);
  const res = lmk.detect(canvas);
  return {canvas, res};
}
const toBS = c => c ? Object.fromEntries(c.categories.map(x=>[x.categoryName, x.score])) : null;

M.localAnalyze = async (blob) => {
  const {canvas, res} = await detect(blob);
  const faces = res.faceLandmarks||[];
  const base = {eligible:false, apparentMinor:false, quality:{score:0}, summary:'', strongest:[], focus:[], categories:{}, engine:'on-device'};
  if(!faces.length) return {...base, reason:'No face found. Use a clear, front-facing photo of your face.', quality:{score:0, tip:'Face the camera in good light, face filling about a third of the photo.'}};
  // ignore tiny background faces; more than one real face isn't allowed
  const areas = faces.map(f => { const xs=f.map(p=>p.x), ys=f.map(p=>p.y); return (Math.max(...xs)-Math.min(...xs))*(Math.max(...ys)-Math.min(...ys)); });
  const biggest = areas.indexOf(Math.max(...areas));
  if(areas.filter(a => a > areas[biggest]*0.25).length > 1) return {...base, reason:'More than one face is in this photo. Use a photo of just you.'};
  const m = measure(faces[biggest], canvas.width, canvas.height);
  const px = pixels(canvas, m);
  if(px.faceFrac < .015) return {...base, reason:'Your face is too small in the photo. Move closer so your face fills more of the frame.'};
  if(Math.abs(m.yaw) > .35) return {...base, reason:'Your head is turned too far. Face the camera straight on.'};
  const {cats, quality} = scoreAll(m, px, toBS(res.faceBlendshapes?.[biggest]));
  const sorted = Object.entries(cats).filter(([k])=>k!=='photo').sort((a,b)=>b[1].score-a[1].score);
  const strongest = sorted.slice(0,3).map(([k])=>k), focus = sorted.slice(-2).reverse().map(([k])=>k);
  const summary = `Measured on your device from 478 face points. Your strongest areas are ${strongest.map(M.catName).map(s=>s.toLowerCase()).join(', ')}. ` +
    `${quality.score<6?'Photo quality is holding your scores back, so retake it in better light for a fairer read. ':''}Angle, lens and lighting change these numbers, so compare photos taken the same way.`;
  return {...base, eligible:true, reason:'', quality, categories:cats, summary, strongest, focus, metrics:{tilt:r1(m.tilt), fwhr:Math.round(m.fwhr*100)/100, thirds:Math.round(m.thirds*100)/100, sym:Math.round(m.sym*1000)/1000}, faceShape:M.faceShapeOf(m.Q), shape:m.shape};
};

/* live camera guide: quick check on one video frame. Returns {ok, msg} */
M.liveCheck = async (video) => {
  const lmk = await M.loadFaceModel();
  const W = video.videoWidth, H = video.videoHeight; if(!W) return {ok:false, msg:'Starting camera…'};
  const k = Math.min(1, 480/Math.max(W,H)), c = document.createElement('canvas'); c.width = Math.round(W*k); c.height = Math.round(H*k);
  c.getContext('2d', {willReadFrequently:true}).drawImage(video, 0, 0, c.width, c.height);
  const res = lmk.detect(c), faces = res.faceLandmarks||[];
  if(!faces.length) return {ok:false, msg:'No face found. Look at the camera.'};
  if(faces.length > 1) return {ok:false, msg:'Only you in the frame.'};
  const m = measure(faces[0], c.width, c.height), px = pixels(c, m);
  if(px.faceFrac < .06) return {ok:false, msg:'Move closer.'};
  if(px.faceFrac > .55) return {ok:false, msg:'Move back a little.'};
  if(px.centered > .2) return {ok:false, msg:'Center your face in the oval.'};
  if(Math.abs(m.yaw) > .12) return {ok:false, msg:'Face the camera straight on.'};
  if(Math.abs(m.roll) > 7) return {ok:false, msg:'Keep your head level.'};
  if(px.mean < 75) return {ok:false, msg:'Too dark. Face a window or a light.'};
  if(px.mean > 215) return {ok:false, msg:'Too bright. Step out of direct light.'};
  if(px.sideBalance > .12) return {ok:false, msg:'Light is uneven. Turn toward the light.'};
  return {ok:true, msg:'Perfect. Hold still.'};
};

/* ---------- landmarks for overlays, face shape and try-on ---------- */
M.landmarks = async (blob) => {
  const {canvas, res} = await detect(blob);
  const f = res.faceLandmarks?.[0]; if(!f) return null;
  const m = measure(f, canvas.width, canvas.height);
  return {canvas, w:canvas.width, h:canvas.height, P:m.P, Q:m.Q, m};
};
const SHAPES = {
  oval:   {r:[1.42,.09], j:[.80,.06], f:[.86,.07]},
  round:  {r:[1.20,.08], j:[.84,.06], f:[.86,.08]},
  square: {r:[1.24,.09], j:[.93,.05], f:[.90,.07]},
  oblong: {r:[1.62,.09], j:[.86,.07], f:[.88,.07]},
  heart:  {r:[1.38,.12], j:[.74,.05], f:[.96,.05]},
  diamond:{r:[1.40,.12], j:[.74,.05], f:[.76,.05]}
};
M.faceShapeOf = (Q) => {
  const len = (Q[152].y - Q[10].y) * 1.16;              // landmark 10 sits below the hairline
  const cheek = Math.abs(Q[454].x - Q[234].x), jaw = Math.abs(Q[397].x - Q[172].x), fore = Math.abs(Q[284].x - Q[54].x);
  const v = {r: len/cheek, j: jaw/cheek, f: fore/cheek};
  const sc = Object.fromEntries(Object.entries(SHAPES).map(([k,t]) => [k, ['r','j','f'].reduce((s,x) => s - ((v[x]-t[x][0])/t[x][1])**2, 0)]));
  const ranked = Object.entries(sc).sort((a,b) => b[1]-a[1]);
  const gap = ranked[0][1] - ranked[1][1];
  return {shape: ranked[0][0], runnerUp: ranked[1][0], confidence: gap > 2 ? 'high' : gap > .7 ? 'medium' : 'low', ratios: {length: Math.round(v.r*100)/100, jaw: Math.round(v.j*100)/100, forehead: Math.round(v.f*100)/100}};
};

M.localJudge = async (blobA, blobB) => {
  const [a, b] = [await M.localAnalyze(blobA), await M.localAnalyze(blobB)];
  let notes = 'Both photos were measured the same way on the device.';
  if(a.eligible && b.eligible){ const lead = (x,y) => Object.keys(x.categories).filter(k=>k!=='photo').sort((k1,k2)=>(x.categories[k2].score-y.categories[k2].score)-(x.categories[k1].score-y.categories[k1].score))[0];
    notes = `Photo 1 measured strongest on ${M.catName(lead(a,b)).toLowerCase()}, photo 2 on ${M.catName(lead(b,a)).toLowerCase()}. Lighting and angle count, so a clean straight-on photo helps.`; }
  return {a, b, notes};
};

M.localSamePerson = async (prevBlob, newBlob) => {
  const [a, b] = [await M.localAnalyze(prevBlob), await M.localAnalyze(newBlob)];
  if(!a.shape || !b.shape) return {same:true, confidence:'low', fake:false, reason:'Couldn\'t compare'};
  const diff = a.shape.reduce((s,v,i)=>s + Math.abs(v-b.shape[i])/Math.max(.05, (v+b.shape[i])/2), 0) / a.shape.length;
  // lenient: only flag clearly different face shapes; small differences come from angle and expression
  const same = diff < .16;
  return {same, confidence: same ? (diff<.08?'high':'medium') : (diff>.22?'high':'medium'), fake:false, reason: same?'Face proportions match':'Face proportions are clearly different', diff};
};

M.localCompare = async (blobOld, blobNew, days) => {
  const read = async b => { const {canvas, res} = await detect(b); const f = res.faceLandmarks?.[0]; if(!f) return null; const m = measure(f, canvas.width, canvas.height); return {m, px:pixels(canvas, m)}; };
  const [o, n] = [await read(blobOld), await read(blobNew)];
  if(!o || !n) return {changes:[], same:[], reliability:'low', reliabilityNote:'A face wasn\'t found in one of the photos.', encouragement:'Retake the check-in straight on in good light.'};
  const changes = [], same = [];
  const pct = (a,b) => (b-a)/Math.max(1e-6, Math.abs(a))*100;
  const poseDiff = Math.abs(o.m.yaw-n.m.yaw)*100 + Math.abs(o.m.roll-n.m.roll) + Math.abs(o.m.pitch-n.m.pitch)*50;
  const lightDiff = Math.abs(o.px.mean-n.px.mean);
  if(o.px.tex!=null && n.px.tex!=null){ const t = pct(o.px.tex, n.px.tex), r = pct(o.px.redVar, n.px.redVar);
    if(t < -8) changes.push(`Skin texture reads about ${Math.abs(t).toFixed(0)}% smoother.`); else if(t > 8) changes.push(`Skin texture reads about ${t.toFixed(0)}% rougher (this can be lighting or camera noise).`); else same.push('Skin texture about the same');
    if(r < -10) changes.push('Skin tone looks more even (less redness).'); else if(r > 10) changes.push('A bit more redness or uneven tone on the cheeks.'); }
  const lw = pct(o.m.fwhr, n.m.fwhr);
  if(poseDiff < 12){ if(lw < -3) changes.push(`Your face reads about ${Math.abs(lw).toFixed(0)}% narrower for its height, often from lower body fat or less water retention.`); else if(lw > 3) changes.push(`Your face reads about ${lw.toFixed(0)}% fuller for its height (body fat, puffiness or angle).`); else same.push('Face shape and fullness'); }
  const b = n.px.mean - o.px.mean; if(Math.abs(b) > 18) changes.push(`The newer photo is ${b>0?'brighter':'darker'}, which changes how skin and contours look.`);
  same.push('Bone structure (it doesn\'t change with habits)');
  const reliability = poseDiff < 8 && lightDiff < 20 ? 'high' : poseDiff < 16 && lightDiff < 40 ? 'medium' : 'low';
  return {changes: changes.length ? changes : ['No clear measurable change yet. Visible changes usually take 4-8 weeks of consistent habits.'], same, reliability,
    reliabilityNote: reliability==='high' ? 'Same angle and lighting, so this comparison is fair.' : `${poseDiff>=8?'The head angle differs between photos. ':''}${lightDiff>=20?'The lighting differs. ':''}Retake check-ins in the same spot and light for a fairer read.`,
    encouragement: `${days} days in. Keep stacking the habits; consistency shows up in photos.`};
};
}
