/* MOGGED: glow-up timelapse videos from check-in photos (faces lined up on the eyes), and the weekly spotlight on Home. */
{
const S = M.S, esc = M.esc, RED = '#FF3030';

/* ---------- glow-up timelapse ---------- */
const W = 720, H = 1280;
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
M.timelapseReady = () => M.checkins().filter(c => c.angles?.front).length >= 2;
// where each photo's eyes sit, so every frame lines up on the same spot
async function alignFor(url){
  try{ const blob = await (await fetch(url)).blob(); const L = await M.landmarks(blob); if(!L) return null;
    const eR = {x:(L.P[33].x + L.P[133].x)/2, y:(L.P[33].y + L.P[133].y)/2}, eL = {x:(L.P[263].x + L.P[362].x)/2, y:(L.P[263].y + L.P[362].y)/2};
    return {eR, eL, cw: L.canvas.width};
  }catch(e){ return null; }
}
function drawAligned(ctx, img, al, alpha){
  ctx.save(); ctx.globalAlpha = alpha;
  if(al){
    const k = img.naturalWidth / al.cw, ex = (al.eR.x + al.eL.x)/2*k, ey = (al.eR.y + al.eL.y)/2*k;
    const d = Math.hypot((al.eL.x-al.eR.x)*k, (al.eL.y-al.eR.y)*k), ang = Math.atan2((al.eL.y-al.eR.y), (al.eL.x-al.eR.x));
    const sc = (W*0.27) / d;                                   // eyes 27% of the width apart
    ctx.translate(W/2, H*0.40); ctx.rotate(-ang); ctx.scale(sc, sc); ctx.translate(-ex, -ey); ctx.drawImage(img, 0, 0);
  } else { const s = Math.max(W/img.naturalWidth, H/img.naturalHeight); ctx.drawImage(img, (W-img.naturalWidth*s)/2, (H-img.naturalHeight*s)/2, img.naturalWidth*s, img.naturalHeight*s); }
  ctx.restore();
}
function label(ctx, t, sub){
  const g = ctx.createLinearGradient(0, H-330, 0, H); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.85)'); ctx.fillStyle = g; ctx.fillRect(0, H-330, W, 330);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '96px Anton, Impact, sans-serif'; ctx.fillText(t, W/2, H-150);
  if(sub){ ctx.fillStyle = '#ddd'; ctx.font = '700 32px Inter, sans-serif'; ctx.fillText(sub, W/2, H-95); }
  ctx.fillStyle = '#fff'; ctx.font = '40px Anton, Impact, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('MOGGED', 30, 70); ctx.fillStyle = RED; ctx.fillText('.', 30 + ctx.measureText('MOGGED').width, 70);
}
M.makeTimelapse = async () => {
  const cs = M.checkins().filter(c => c.angles?.front);
  if(cs.length < 2) return M.toast('Take at least 2 check-ins to make a glow-up video.');
  const box = M.modal(`<div style="text-align:center;padding:24px"><div class="spin"></div><b id="tlm">Lining up your photos…</b><p class="small muted">Your photos stay on your device while this video is made.</p></div>`);
  const msg = t => { const e = box.querySelector('#tlm'); if(e) e.textContent = t; };
  let frames;
  try{
    await document.fonts?.ready;
    frames = [];
    for(const [i, c] of cs.entries()){ msg(`Lining up photo ${i+1} of ${cs.length}…`); const url = M.blob(c.angles.front); const img = await loadImg(url); frames.push({img, al: await alignFor(url), at: c.at}); }
  }catch(e){ M.close(); return M.toast('Couldn\'t load your check-in photos. Try again.'); }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
  const t0 = frames[0].at, HOLD = 0.9, FADE = 0.45, INTRO = 1.2, OUTRO = 2.4;
  const per = HOLD + FADE, total = INTRO + frames.length*per + OUTRO;
  const dayOf = f => Math.round((f.at - t0)/864e5);
  const paint = t => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if(t < INTRO){ drawAligned(ctx, frames[0].img, frames[0].al, .35); ctx.textAlign='center'; ctx.fillStyle='#fff'; ctx.font='130px Anton, Impact, sans-serif'; ctx.fillText('MY', W/2, H*.42); ctx.fillStyle=RED; ctx.fillText('GLOW-UP', W/2, H*.42+140); ctx.fillStyle='#ccc'; ctx.font='700 34px Inter, sans-serif'; ctx.fillText(`${dayOf(frames.at(-1))} days · ${frames.length} check-ins`, W/2, H*.42+210); return; }
    const u = t - INTRO;
    if(u < frames.length*per){
      const i = Math.min(frames.length-1, Math.floor(u/per)), p = u - i*per, f = frames[i];
      drawAligned(ctx, f.img, f.al, 1);
      if(p > HOLD && frames[i+1]) drawAligned(ctx, frames[i+1].img, frames[i+1].al, (p-HOLD)/FADE);
      const shown = p > HOLD + FADE/2 && frames[i+1] ? frames[i+1] : f;
      label(ctx, dayOf(shown) === 0 ? 'DAY 1' : `DAY ${dayOf(shown)}`, new Date(shown.at).toLocaleDateString([], {month:'short', day:'numeric'}));
      return;
    }
    // before / after
    const a = frames[0], b = frames.at(-1);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W/2, H); ctx.clip(); ctx.translate(-W/4, 0); drawAligned(ctx, a.img, a.al, 1); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(W/2, 0, W/2, H); ctx.clip(); ctx.translate(W/4, 0); drawAligned(ctx, b.img, b.al, 1); ctx.restore();
    ctx.fillStyle = RED; ctx.fillRect(W/2-3, 0, 6, H);
    ctx.textAlign='center'; ctx.font='64px Anton, Impact, sans-serif'; ctx.fillStyle='#fff'; ctx.fillText('BEFORE', W/4, 120); ctx.fillText('NOW', W*.75, 120);
    const g = ctx.createLinearGradient(0, H-300, 0, H); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.9)'); ctx.fillStyle = g; ctx.fillRect(0, H-300, W, 300);
    ctx.fillStyle = '#fff'; ctx.font = '700 34px Inter, sans-serif'; ctx.fillText(`${dayOf(b)} days on MOGGED.`, W/2, H-140);
    ctx.fillStyle = '#bbb'; ctx.font = '600 28px Inter, sans-serif'; ctx.fillText(M.inviteLink ? M.inviteLink().replace(/^https?:\/\//,'') : location.host, W/2, H-90);
  };
  // record it in real time from the canvas
  const types = ['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp9','video/webm'];
  const mime = window.MediaRecorder && types.find(t => MediaRecorder.isTypeSupported(t));
  if(!mime){ M.close(); return M.toast('This browser can\'t make videos. Try Chrome.'); }
  msg('Making your video…');
  const rec = new MediaRecorder(c.captureStream(30), {mimeType:mime, videoBitsPerSecond:3_000_000}), parts = [];
  rec.ondataavailable = e => e.data.size && parts.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  rec.start(250); const start = performance.now();
  await new Promise(r => { const tick = () => { const t = (performance.now()-start)/1000; paint(Math.min(t, total)); msg(`Making your video… ${Math.min(100, Math.round(t/total*100))}%`); if(t < total) requestAnimationFrame(tick); else r(); }; tick(); });
  rec.stop(); await done;
  const type = mime.split(';')[0], file = new File(parts, 'mogged-glowup.' + (type.includes('mp4') ? 'mp4' : 'webm'), {type});
  M.close();
  const url = URL.createObjectURL(file);
  const out = M.modal(`<div class="row between"><h2 style="margin:0">Your glow-up video</h2><button class="btn sm" data-close>Close</button></div>
    <video src="${url}" controls autoplay loop playsinline style="display:block;max-height:58vh;margin:12px auto;border-radius:12px;background:#000"></video>
    <div class="row" style="justify-content:center"><a class="btn" href="${url}" download="${file.name}">Save video</a><button class="btn" id="tlsh">${M.ic('share')} Share</button><button class="btn p" id="tlpost">Post as a Short</button></div>
    <p class="small muted" style="text-align:center;margin-top:8px">Only you can see your check-in photos until you choose to post this.</p>`, true);
  out.querySelector('#tlsh').onclick = () => M.share({file, text:'My glow-up on MOGGED 😮‍💨'});
  out.querySelector('#tlpost').onclick = () => { M.close(); M.uploadShort({file}); };
};

/* ---------- weekly spotlight ---------- */
M.spotlight = () => {
  if(S.local) return '';
  const week = Date.now() - 7*864e5, wins = {};
  (S.data.battles||[]).filter(b => b.status === 'done' && (b.judgedAt||b.at) > week && b.result?.winner && b.result.winner !== 'draw').forEach(b => { const u = b[b.result.winner]; if(u && !M.blocked(u)) wins[u] = (wins[u]||0) + 1; });
  const topW = Object.entries(wins).sort((a,b) => b[1]-a[1])[0];
  const shorts = (S.data.videos||[]).filter(v => v.at > week && v.vis !== 'private' && !M.blocked(v.uid) && !(M.hidden && M.hidden('v', v.id))).map(v => [v, M.likeCount('v-'+v.id)]).sort((a,b) => b[1]-a[1]);
  const topS = shorts[0] && shorts[0][1] > 0 ? shorts[0] : null;
  const streak = Object.entries(S.profiles||{}).filter(([id,p]) => p.username && !M.blocked(id) && (p.loginStreak||0) >= 2 && p.loginDay && (Date.now() - new Date(p.loginDay)) < 2*864e5).sort((a,b) => (b[1].loginStreak||0) - (a[1].loginStreak||0))[0];
  const cards = [
    topW && `<a class="spot" href="#user" data-user="${esc(topW[0])}"><span class="spk">${M.ic('trophy')} Top mogger</span>${M.av(topW[0],52)}<b>@${esc(M.name(topW[0]))}</b><span class="small muted">${topW[1]} battle win${topW[1]>1?'s':''} this week</span></a>`,
    topS && `<a class="spot" href="#shorts" data-sv="${esc(topS[0].id)}"><span class="spk">${M.ic('shorts')} Hottest short</span>${topS[0].thumb?`<img src="${M.blob(topS[0].thumb)}" alt="" loading="lazy">`:M.av(topS[0].uid,52)}<b>@${esc(M.name(topS[0].uid))}</b><span class="small muted">${topS[1]} like${topS[1]>1?'s':''}</span></a>`,
    streak && `<a class="spot" href="#user" data-user="${esc(streak[0])}"><span class="spk">${M.ic('fire')} Streak king</span>${M.av(streak[0],52)}<b>@${esc(M.name(streak[0]))}</b><span class="small muted">${streak[1].loginStreak}-day streak</span></a>`
  ].filter(Boolean);
  if(!cards.length) return '';
  return `<section style="margin-top:18px"><div class="sec"><h2>This week on MOGGED</h2></div><div class="spots">${cards.join('')}</div></section>`;
};
document.addEventListener('click', e => { const s = e.target.closest('[data-sv]'); if(s){ e.preventDefault(); M.go('shorts', s.dataset.sv); } if(e.target.closest('[data-timelapse]')) M.makeTimelapse(); });
}
