/* MOGGED face extras (all on-device): face-shape guide, measurement overlay and hairstyle try-on. */
{
const S = M.S, esc = M.esc, RED = '#FF3030';

/* ---------- face shape guide ---------- */
const SHAPE = {
  oval:   {name:'Oval', what:'Longer than wide, with a jaw a little narrower than your cheekbones. The most balanced shape: almost every cut works.',
    hair:['Low or mid fade with some length on top','360 waves','Textured crop','Twists or locs at any length','Middle part or curtains'], beard:'Anything works. Keep it even and the neckline clean.', glasses:'Most frames. Try wider-than-face rectangles or aviators.', avoid:'Heavy fringes that hide your forehead'},
  round:  {name:'Round', what:'About as wide as long, with soft cheeks and jaw. Add height on top and keep the sides tight.',
    hair:['High fade or high taper','Height on top (quiff, twists or a fro on top)','Frohawk with a burst fade','Faux-hawk','Side part'], beard:'A longer chin beard or goatee adds length. Keep the cheeks short.', glasses:'Angular, rectangular or square frames.', avoid:'Round, full shapes at the sides, and bowl cuts'},
  square: {name:'Square', what:'A strong, wide jaw about as wide as your cheekbones. A naturally masculine shape.',
    hair:['Buzz cut or crew cut','Low fade with a textured top','Caesar or 360 waves','Short twists','Slicked back or side part'], beard:'Stubble or a short boxed beard. Rounding the corners softens it.', glasses:'Round or oval frames to balance the angles.', avoid:'Very boxy, blunt cuts that add more angles'},
  oblong: {name:'Oblong', what:'Clearly longer than wide, with fairly straight sides. Add width at the sides and avoid extra height.',
    hair:['Low taper with fullness at the sides','Fringe or French crop','Curly top that\'s wider, not taller','Shaped afro','Medium-length flow'], beard:'A fuller beard at the sides adds width. Avoid a long chin beard.', glasses:'Tall, wide frames with a strong brow line.', avoid:'High tops, frohawks and very high fades'},
  heart:  {name:'Heart', what:'A wider forehead with a narrower jaw and chin. Balance the top and add weight lower down.',
    hair:['Textured fringe','Medium length with volume at the ears','Low taper (not too tight)','Twist-outs or a shaped fro','Side-swept styles'], beard:'A fuller beard at the jaw and chin adds width where you need it.', glasses:'Bottom-heavy or rimless frames; avoid heavy tops.', avoid:'Very tight sides with lots of height'},
  diamond:{name:'Diamond', what:'Cheekbones are the widest part, with a narrower forehead and jaw. Soften the cheekbones and add width at the top and chin.',
    hair:['Fringe or textured crop','Fullness at the forehead and temples','Low fade','Shoulder-length locs or twists','Side part'], beard:'A fuller chin and jaw beard balances the cheekbones.', glasses:'Oval or rimless frames; browline frames work well.', avoid:'Slicked-back styles that show the narrow temples'}
};
M.FACE_SHAPES = SHAPE;
M.faceShapeCard = (fs, hasPhoto) => {
  if(!fs || !SHAPE[fs.shape]) return '';
  const s = SHAPE[fs.shape];
  return `<section class="card" style="margin-top:16px"><div class="row between"><div><div class="small muted">Face shape</div><h2 style="margin:0">${s.name}</h2></div>
    <span class="pill">${fs.confidence==='low'?`Close to ${esc(SHAPE[fs.runnerUp]?.name||'')}`:fs.confidence+' match'}</span></div>
    <p style="margin:8px 0 12px">${esc(s.what)}</p>
    <div class="grid g3"><div><b class="small">Hairstyles</b><ul class="small">${s.hair.map(h=>`<li>${esc(h)}</li>`).join('')}</ul></div>
    <div><b class="small">Beard</b><p class="small muted">${esc(s.beard)}</p><b class="small">Glasses</b><p class="small muted">${esc(s.glasses)}</p></div>
    <div><b class="small">Skip</b><p class="small muted">${esc(s.avoid)}</p></div></div>
    ${hasPhoto?`<div class="row" style="margin-top:10px"><button class="btn sm" data-measure>${M.ic('analysis')} See measurements</button><button class="btn p sm" data-tryon>${M.ic('customize')} Try hairstyles</button></div>`:''}</section>`;
};

/* ---------- helpers ---------- */
const toBlob = async src => src instanceof Blob ? src : await (await fetch(src)).blob();
const busyModal = (t) => M.modal(`<div style="text-align:center;padding:30px"><div class="spin"></div><b>${esc(t)}</b></div>`);
const OVAL = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const EYE_R = [33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7], EYE_L = [263,466,388,387,386,385,384,398,362,382,381,380,374,373,390,249];
const LIPS = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146], BROW_R = [70,63,105,66,107], BROW_L = [300,293,334,296,336], NOSE = [168,6,197,195,5,4,1,19,94,2];
const poly = (ctx, P, ids, close=true) => { ctx.beginPath(); ids.forEach((i,k) => k ? ctx.lineTo(P[i].x, P[i].y) : ctx.moveTo(P[i].x, P[i].y)); if(close) ctx.closePath(); };
const label = (ctx, t, x, y, sz, col='#fff') => { ctx.font = `800 ${sz}px Inter, sans-serif`; const w = ctx.measureText(t).width; ctx.fillStyle = '#000b'; ctx.fillRect(x-4, y-sz, w+8, sz*1.3); ctx.fillStyle = col; ctx.fillText(t, x, y); };

/* crop a canvas to the head with room around it, so the face fills the view */
const headCrop = (canvas, P, k=1.9) => {
  const xs = OVAL.map(i=>P[i].x), ys = OVAL.map(i=>P[i].y);
  const cx = (Math.min(...xs)+Math.max(...xs))/2, cy = (Math.min(...ys)+Math.max(...ys))/2 - (Math.max(...ys)-Math.min(...ys))*.12;
  const side = Math.max(Math.max(...xs)-Math.min(...xs), Math.max(...ys)-Math.min(...ys)) * k;
  const w = Math.min(canvas.width, side), h = Math.min(canvas.height, side*1.2);
  const x = Math.max(0, Math.min(canvas.width - w, cx - w/2)), y = Math.max(0, Math.min(canvas.height - h, cy - h/2));
  const c = document.createElement('canvas'); const up = Math.max(1, 900/Math.max(w,h)); c.width = Math.round(w*up); c.height = Math.round(h*up);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, x, y, w, h, 0, 0, c.width, c.height); return c;
};
/* ---------- measurement overlay ---------- */
M.openMeasure = async (src) => {
  busyModal('Mapping your face…');
  let L; try{ L = await M.landmarks(await toBlob(src)); }catch(e){ M.close(); return M.toast(esc(e.message||'Couldn\'t load the face scanner')); }
  if(!L){ M.close(); return M.toast('No face found in that photo.'); }
  const {canvas, P, Q, m} = L, W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
  const faceW = Math.abs(P[454].x - P[234].x), lw = Math.max(1.2, faceW/160), fs = Math.max(9, faceW/16);
  ctx.lineJoin = 'round';
  // face outline and features
  ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = lw; poly(ctx, P, OVAL); ctx.stroke();
  ctx.strokeStyle = '#ffffff99'; [EYE_R, EYE_L, LIPS].forEach(ids => { poly(ctx, P, ids); ctx.stroke(); }); [BROW_R, BROW_L, NOSE].forEach(ids => { poly(ctx, P, ids, false); ctx.stroke(); });
  ctx.fillStyle = RED; [...OVAL, ...EYE_R, ...EYE_L, ...LIPS].forEach(i => { ctx.beginPath(); ctx.arc(P[i].x, P[i].y, lw*1.1, 0, 7); ctx.fill(); });
  // facial thirds (lines across the face, levelled with the eyes)
  const roll = Math.atan2(P[263].y - P[33].y, P[263].x - P[33].x), ux = Math.cos(roll), uy = Math.sin(roll), half = Math.abs(Q[454].x - Q[234].x) * .62;
  const across = (pt, col, dash) => { ctx.strokeStyle = col; ctx.setLineDash(dash||[]); ctx.lineWidth = lw*1.2; ctx.beginPath(); ctx.moveTo(pt.x - ux*half, pt.y - uy*half); ctx.lineTo(pt.x + ux*half, pt.y + uy*half); ctx.stroke(); ctx.setLineDash([]); };
  const mid = Q[2].y - Q[9].y, low = Q[152].y - Q[2].y;
  [9, 2, 152].forEach(i => across(P[i], '#33d17a', [lw*4, lw*3]));
  label(ctx, `Middle third ${Math.round(mid/(mid+low)*100)}%`, P[234].x - half*.15, (P[9].y + P[2].y)/2, fs, '#7dffb0');
  label(ctx, `Lower third ${Math.round(low/(mid+low)*100)}%`, P[234].x - half*.15, (P[2].y + P[152].y)/2, fs, '#7dffb0');
  // midline
  ctx.strokeStyle = '#ffd84a'; ctx.setLineDash([lw*3, lw*3]); ctx.beginPath(); ctx.moveTo(P[10].x, P[10].y); ctx.lineTo(P[152].x, P[152].y); ctx.stroke(); ctx.setLineDash([]);
  // eye tilt: line from inner to outer corner, extended
  const tiltLine = (a, b) => { const dx = P[b].x - P[a].x, dy = P[b].y - P[a].y; ctx.strokeStyle = RED; ctx.lineWidth = lw*1.6; ctx.beginPath(); ctx.moveTo(P[a].x - dx*.25, P[a].y - dy*.25); ctx.lineTo(P[b].x + dx*.35, P[b].y + dy*.35); ctx.stroke(); };
  tiltLine(133, 33); tiltLine(362, 263);
  label(ctx, `Eye tilt ${m.tilt>=0?'+':''}${m.tilt.toFixed(1)}°`, P[33].x - fs*4, P[33].y - fs*1.6, fs, '#ffb3b3');
  // widths
  const widthLine = (a, b, t, col) => { ctx.strokeStyle = col; ctx.lineWidth = lw*1.3; ctx.beginPath(); ctx.moveTo(P[a].x, P[a].y); ctx.lineTo(P[b].x, P[b].y); ctx.stroke(); label(ctx, t, (P[a].x+P[b].x)/2 - fs*3, (P[a].y+P[b].y)/2 + fs*1.4, fs*.85, col); };
  widthLine(234, 454, 'Cheekbones 100%', '#7ab8ff');
  widthLine(172, 397, `Jaw ${Math.round(m.jawRatio*100)}%`, '#7ab8ff');
  const fsh = M.faceShapeOf(Q);
  const out = await new Promise(r => headCrop(canvas, P, 1.9).toBlob(r, 'image/jpeg', .9));
  const box = M.modal(`<div class="row between"><h2 style="margin:0">Your measurements</h2><button class="btn sm" data-close>Close</button></div>
    <img src="${URL.createObjectURL(out)}" alt="Your photo with face measurements" style="max-height:62vh;margin:12px auto;border-radius:12px">
    <div class="row small" style="gap:14px;justify-content:center"><span><b style="color:#7dffb0">━</b> Thirds</span><span><b style="color:#ffd84a">┅</b> Midline</span><span><b style="color:#FF3030">━</b> Eye tilt</span><span><b style="color:#7ab8ff">━</b> Widths</span></div>
    <p class="small muted" style="text-align:center;margin:8px 0 0">Face shape: <b style="color:#fff">${esc(SHAPE[fsh.shape].name)}</b> · Face length is ${fsh.ratios.length}× its width · Symmetry offset ${(m.sym*100).toFixed(1)}%</p>
    <div class="row" style="justify-content:center;margin-top:10px"><a class="btn sm" download="mogged-measurements.jpg" href="${URL.createObjectURL(out)}">Save image</a></div>`, true);
};

/* ---------- hairstyle try-on (a quick sketch drawn over your photo) ---------- */
const HAIR_COLORS = [['Black','#0e0b0a'],['Dark brown','#2b1a10'],['Brown','#523320'],['Blonde','#b48a52'],['Ginger','#8a3514'],['Platinum','#dcd6ca'],['Red dye','#b3121c']];
const TRY = [['buzz','Buzz cut'],['fade','Low fade'],['waves','360 waves'],['crop','Textured crop'],['twists','Twists'],['afro','Afro'],['locs','Locs'],['long','Long']];
const rnd = (() => { let s = 7; return () => (s = (s*16807) % 2147483647) / 2147483647; })();
const shade = (hex, k) => { const n = parseInt(hex.slice(1),16); const c = [n>>16, (n>>8)&255, n&255].map(v => Math.max(0, Math.min(255, Math.round(v + k*255)))); return `rgb(${c.join(',')})`; };
function drawHair(ctx, L, style, color){
  const {P, Q} = L;
  const c = {x:(P[33].x+P[263].x)/2, y:(P[33].y+P[263].y)/2}, roll = Math.atan2(P[263].y-P[33].y, P[263].x-P[33].x);
  const Hf = Q[152].y - Q[10].y, cw = Math.abs(Q[454].x - Q[234].x), cx = Q[10].x;
  const hairline = Q[10].y - Hf*.10, top = Q[10].y - Hf*.47, ear = Q[234].y + Hf*.02, sideL = Q[234].x - cw*.03, sideR = Q[454].x + cw*.03;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(roll);
  // face cut-out: the area below the hairline inside the face outline stays visible
  const faceClip = () => { ctx.beginPath(); ctx.rect(-5000,-5000,10000,10000);
    const ids = [234,93,132,58,172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454];
    ctx.moveTo(Q[234].x, hairline + (ear-hairline)*.35); ids.forEach(i => ctx.lineTo(Q[i].x, Q[i].y)); ctx.lineTo(Q[454].x, hairline + (ear-hairline)*.35);
    ctx.quadraticCurveTo(cx, hairline - Hf*.06, Q[234].x, hairline + (ear-hairline)*.35); ctx.clip('evenodd'); };
  const cap = (extraTop=0, sideDrop=0) => { ctx.beginPath(); ctx.moveTo(sideL - cw*.02, ear + sideDrop);
    ctx.bezierCurveTo(sideL - cw*.08, top + Hf*.05, cx - cw*.42, top - extraTop, cx, top - extraTop);
    ctx.bezierCurveTo(cx + cw*.42, top - extraTop, sideR + cw*.08, top + Hf*.05, sideR + cw*.02, ear + sideDrop);
    ctx.lineTo(Q[454].x, hairline + (ear-hairline)*.35); ctx.quadraticCurveTo(cx, hairline - Hf*.06, Q[234].x, hairline + (ear-hairline)*.35); ctx.closePath(); };
  const tex = (alpha, n, len, w) => { for(let i=0;i<n;i++){ const x = cx + (rnd()-.5)*cw*1.25, y = top + rnd()*(ear-top); ctx.strokeStyle = rnd()<.5 ? shade(color,.1) : shade(color,-.08); ctx.globalAlpha = alpha; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x + (rnd()-.5)*len, y + (rnd()-.3)*len); ctx.stroke(); } ctx.globalAlpha = 1; };
  ctx.save(); faceClip();
  const crown = {x: cx, y: top + Hf*.2};
  // hair = thousands of short strands flowing out from the crown, clipped to the shape (soft, not a flat cap)
  const strands = (n, len, w, fadeFrom) => {
    for(let i=0;i<n;i++){
      const x = cx + (rnd()-.5)*cw*1.3, y = top - Hf*.06 + rnd()*(ear - top + Hf*.08);
      if(fadeFrom && y > fadeFrom && rnd() < (y - fadeFrom)/(ear - fadeFrom)) continue;   // thinner toward the ears
      const a = Math.atan2(y - crown.y, x - crown.x) + (rnd()-.5)*.5, l = len*(.6 + rnd()*.6);
      ctx.strokeStyle = shade(color, (rnd()-.45)*.22); ctx.globalAlpha = .55 + rnd()*.4; ctx.lineWidth = w*(.7 + rnd()*.6);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a)*l, y + Math.sin(a)*l); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  const softBase = (alpha) => { ctx.save(); ctx.filter = `blur(${Math.max(1, cw/90)}px)`; ctx.fillStyle = color; ctx.globalAlpha = alpha; ctx.fill(); ctx.restore(); };
  if(style === 'buzz' || style === 'fade' || style === 'waves'){
    cap(-Hf*.02, 0); softBase(style==='fade' ? .55 : .7); ctx.save(); ctx.clip();
    ctx.lineCap = 'round';
    strands(style==='buzz' ? 5200 : 4200, cw*.018, Math.max(1, cw/260), style==='fade' ? top + (ear-top)*.45 : 0);
    if(style === 'fade'){ const g = ctx.createLinearGradient(0, top + (ear-top)*.4, 0, ear); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,0)'); }
    if(style === 'waves'){ ctx.lineWidth = Math.max(2, cw/55); ctx.globalAlpha = .55;
      for(let r = cw*.1, k=0; r < cw*.9; r += cw*.06, k++){ ctx.strokeStyle = k%2 ? shade(color,.22) : shade(color,-.1); ctx.beginPath();
        for(let a = 0; a <= Math.PI*2; a += .02){ const wob = Math.sin(a*22 + k)*cw*.008; ctx.lineTo(crown.x + Math.cos(a)*(r+wob)*1.1, crown.y + Math.sin(a)*(r+wob)); } ctx.stroke(); }
      ctx.globalAlpha = 1; }
    ctx.restore();
  } else if(style === 'crop'){
    cap(Hf*.05, 0); softBase(.75); ctx.save(); ctx.clip(); ctx.lineCap = 'round'; strands(3800, cw*.05, Math.max(1.5, cw/170)); ctx.restore();
    ctx.restore(); ctx.save();   // choppy fringe falls over the forehead
    ctx.lineCap = 'round';
    for(let i=0;i<900;i++){ const x = sideL + cw*.08 + rnd()*(cw*.84), y0 = hairline - Hf*.05 + rnd()*Hf*.03, l = Hf*(.06 + rnd()*.07);
      ctx.strokeStyle = shade(color, (rnd()-.45)*.2); ctx.globalAlpha = .6 + rnd()*.35; ctx.lineWidth = Math.max(1.5, cw/120)*(.6+rnd()*.7);
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(x + (rnd()-.5)*cw*.04, y0 + l*.6, x + (rnd()-.5)*cw*.05, y0 + l); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } else if(style === 'twists'){
    cap(-Hf*.01, 0); softBase(.75); ctx.save(); ctx.clip(); ctx.lineCap='round'; strands(2600, cw*.02, Math.max(1, cw/240)); ctx.restore();
    for(let i=0;i<46;i++){ const t = i/45, x = sideL + cw*.05 + t*(cw*.9), arc = Math.sin(t*Math.PI); const base = top + Hf*(.16 - arc*.12), h = Hf*(.10 + arc*.12 + rnd()*.03), w = cw*.05;
      ctx.save(); ctx.translate(x, base); ctx.rotate((t-.5)*.6); for(let k=0;k<6;k++){ ctx.fillStyle = k%2 ? shade(color,.08) : color; ctx.beginPath(); ctx.ellipse(0, -k*h/6, w/2, h/9, k%2?.5:-.5, 0, 7); ctx.fill(); } ctx.restore(); }
  } else if(style === 'afro'){
    const r = cw*.78, ay = top + Hf*.22;
    ctx.beginPath(); ctx.ellipse(cx, ay, r*1.0, r*.9, 0, 0, 7); softBase(.95);
    for(let i=0;i<2600;i++){ const a = rnd()*7, d = Math.sqrt(rnd()); const x = cx + Math.cos(a)*d*r*1.08, y = ay + Math.sin(a)*d*r*.98; ctx.fillStyle = rnd()<.5 ? shade(color,.09) : shade(color,-.06); ctx.beginPath(); ctx.arc(x, y, cw*.012 + rnd()*cw*.01, 0, 7); ctx.fill(); }
  } else if(style === 'locs' || style === 'long'){
    cap(Hf*.02, 0); softBase(.8); ctx.save(); ctx.clip(); ctx.lineCap='round'; strands(2600, cw*.04, Math.max(1.2, cw/200)); ctx.restore();
    const n = style==='locs' ? 34 : 90, len = Hf*(style==='locs' ? 1.35 : 1.25);
    for(let i=0;i<n;i++){ const t = i/(n-1), a = Math.PI*(1.02 + t*.96), x0 = cx + Math.cos(a)*cw*.55, y0 = top + Hf*.25 + Math.sin(a)*Hf*.26*-1;
      if(x0 > Q[234].x + cw*.08 && x0 < Q[454].x - cw*.08 && rnd() < .9) continue;      // keep the face clear
      ctx.strokeStyle = rnd()<.5 ? color : shade(color,.07); ctx.lineCap = 'round'; ctx.lineWidth = style==='locs' ? cw*.05 : cw*.022;
      ctx.beginPath(); ctx.moveTo(x0, y0); const dir = x0 < cx ? -1 : 1;
      for(let s=1; s<=12; s++){ const yy = y0 + len*s/12; ctx.lineTo(x0 + dir*cw*.06*Math.min(1, s/4) + Math.sin(s*.9 + i)*cw*.012, yy); } ctx.stroke();
      if(style==='locs'){ ctx.strokeStyle = shade(color,.12); ctx.lineWidth = Math.max(1, cw/260); for(let s=1;s<12;s+=1.2){ const yy = y0 + len*s/12, xx = x0 + dir*cw*.06*Math.min(1,s/4); ctx.beginPath(); ctx.moveTo(xx - cw*.02, yy); ctx.lineTo(xx + cw*.02, yy + cw*.01); ctx.stroke(); } } }
  }
  ctx.restore(); ctx.restore();
}
M.openTryOn = async (src) => {
  busyModal('Finding your face…');
  let blob, L; try{ blob = await toBlob(src); L = await M.landmarks(blob); }catch(e){ M.close(); return M.toast(esc(e.message||'Couldn\'t load the face scanner')); }
  if(!L){ M.close(); return M.toast('No face found in that photo. Use a clear front photo.'); }
  const base = document.createElement('canvas'); base.width = L.w; base.height = L.h; base.getContext('2d').drawImage(L.canvas, 0, 0);
  let style = 'fade', color = HAIR_COLORS[0][1];
  const box = M.modal(`<div class="row between"><h2 style="margin:0">Try hairstyles</h2><button class="btn sm" data-close>Close</button></div>
    <canvas id="tcv" style="display:block;max-width:100%;max-height:56vh;margin:12px auto;border-radius:12px"></canvas>
    <div class="row" style="justify-content:center;gap:6px">${TRY.map(([k,n])=>`<button class="chip" data-st="${k}">${n}</button>`).join('')}</div>
    <div class="row" style="justify-content:center;gap:8px;margin-top:8px">${HAIR_COLORS.map(([n,c])=>`<button data-col="${c}" title="${n}" aria-label="${n} hair" style="width:28px;height:28px;border-radius:50%;background:${c};border:2px solid #444;cursor:pointer"></button>`).join('')}</div>
    <p class="small muted" style="text-align:center;margin:8px 0 0">A quick sketch to compare shapes, not a photo-real edit. Show your barber the style name.</p>
    <div class="row" style="justify-content:center;margin-top:8px"><button class="btn sm" id="tsave">Save image</button></div>`, true);
  const cv = box.querySelector('#tcv');
  const work = document.createElement('canvas'); work.width = L.w; work.height = L.h;
  const paint = () => { const w = work.getContext('2d'); w.drawImage(base, 0, 0); drawHair(w, L, style, color); const crop = headCrop(work, L.P, 2.3); cv.width = crop.width; cv.height = crop.height; cv.getContext('2d').drawImage(crop, 0, 0);
    box.querySelectorAll('[data-st]').forEach(b => b.classList.toggle('on', b.dataset.st === style)); box.querySelectorAll('[data-col]').forEach(b => b.style.borderColor = b.dataset.col === color ? '#fff' : '#444'); };
  box.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { style = b.dataset.st; paint(); });
  box.querySelectorAll('[data-col]').forEach(b => b.onclick = () => { color = b.dataset.col; paint(); });
  box.querySelector('#tsave').onclick = () => cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `mogged-${style}.jpg`; a.click(); }, 'image/jpeg', .9);
  paint();
};
// buttons anywhere: data-measure / data-tryon use the photo the page put in M.facePhoto; otherwise ask for one
document.addEventListener('click', async e => {
  const m = e.target.closest('[data-measure]'), t = e.target.closest('[data-tryon]'); if(!m && !t) return;
  let src = (t && t.dataset.tryon==='new') ? null : M.facePhoto; if(!src){ src = await M.pickFile('image/*', true, {guide:true, title:'Front photo'}); if(!src) return; }
  m ? M.openMeasure(src) : M.openTryOn(src);
});
}
