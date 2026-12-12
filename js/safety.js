/* MOGGED safety: on-device nudity check for public photos, owner bans, weighted reports, and smaller uploads. */
{
const S = M.S, esc = M.esc;

/* ---------- nudity check (NSFWJS, runs in the browser; loaded only when someone posts a public photo) ---------- */
const NS = Object.assign({base:'https://cdn.jsdelivr.net/npm/nsfwjs@4.4.0/dist'}, window.MOGGED_NSFW||{});
const addScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); });
let nsfwModel = null, nsfwLoading = null;
const loadNsfw = () => nsfwLoading || (nsfwLoading = (async () => {
  if(!window.nsfwjs) await addScript(NS.base + '/browser/nsfwjs.min.js');
  await addScript(NS.base + '/models/mobilenet_v2/model.min.js');
  await addScript(NS.base + '/models/mobilenet_v2/group1-shard1of1.min.js');
  nsfwModel = await window.nsfwjs.load();
  return nsfwModel;
})().catch(e => { nsfwLoading = null; throw e; }));
M.nsfwCheck = async blob => {
  let model; try{ model = await loadNsfw(); }catch(e){ return {ok:true, skipped:true}; }   // offline: allow, reports still apply
  const bmp = await createImageBitmap(blob); const c = document.createElement('canvas'); c.width = c.height = 224;
  c.getContext('2d').drawImage(bmp, 0, 0, 224, 224); bmp.close?.();
  const r = await model.classify(c); const p = Object.fromEntries(r.map(x => [x.className, x.probability]));
  const explicit = (p.Porn||0) + (p.Hentai||0);
  return explicit >= .7 ? {ok:false, why:'This photo looks like nudity or sexual content, which isn\'t allowed on MOGGED.'} : {ok:true, scores:p};
};

/* ---------- smaller uploads ---------- */
// photos: WebP where the browser can make it (about 30% smaller), JPEG otherwise
const canvasBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
M.downscale = (file, max=1024, q=.84) => new Promise((res, rej) => {
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = async () => {
    const s = Math.min(1, max/Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width*s); c.height = Math.round(img.height*s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    let b = await canvasBlob(c, 'image/webp', q - .04); if(!b || b.type !== 'image/webp') b = await canvasBlob(c, 'image/jpeg', q);
    b ? res(b) : rej(new Error('Couldn\'t read that image.'));
  };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That file isn\'t an image we can read. Try a JPEG or PNG.')); };
  img.src = url;
});
// every public photo goes through the nudity check; private progress photos skip it
const rawUpload = M.upload;
M.upload = async (blob, opt={}) => {
  if(!opt.private && !S.local && blob && /^image\//.test(blob.type||'')){
    const r = await M.nsfwCheck(blob); if(!r.ok) throw new Error(r.why);
  }
  return rawUpload(blob);
};
// videos: shrink big or long clips to 720p before upload (plays the clip once while it re-encodes)
M.compressVideo = (file, {maxSide=1280, bitrate=1_600_000, onProgress}={}) => new Promise(async (res, rej) => {
  const types = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
  const mime = window.MediaRecorder && types.find(t => MediaRecorder.isTypeSupported(t));
  if(!mime) return res(null);
  const v = document.createElement('video'); v.src = URL.createObjectURL(file); v.playsInline = true; v.muted = false; v.volume = 0;
  try{ await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error('Couldn\'t read that video.')); }); }catch(e){ return rej(e); }
  const k = Math.min(1, maxSide/Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
  c.width = Math.round(v.videoWidth*k/2)*2; c.height = Math.round(v.videoHeight*k/2)*2; const ctx = c.getContext('2d');
  const stream = c.captureStream(30);
  try{ const ac = new (window.AudioContext||window.webkitAudioContext)(); const src = ac.createMediaElementSource(v); const dst = ac.createMediaStreamDestination(); src.connect(dst); dst.stream.getAudioTracks().forEach(t => stream.addTrack(t)); }catch(e){}
  const rec = new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: bitrate, audioBitsPerSecond: 96_000}); const parts = [];
  rec.ondataavailable = e => e.data.size && parts.push(e.data);
  rec.onstop = () => { URL.revokeObjectURL(v.src); const type = mime.split(';')[0]; res(new File(parts, 'short.' + (type.includes('mp4')?'mp4':'webm'), {type})); };
  let raf; const draw = () => { ctx.drawImage(v, 0, 0, c.width, c.height); onProgress?.(v.currentTime/(v.duration||1)); if(!v.ended) raf = requestAnimationFrame(draw); };
  v.onended = () => { cancelAnimationFrame(raf); setTimeout(() => rec.stop(), 150); };
  rec.start(500); try{ await v.play(); }catch(e){ rec.stop(); return res(null); } draw();
});

/* ---------- bans (owner only; the database blocks a banned account from posting anything) ---------- */
S.bans = S.bans || [];
M.banned = uid => S.bans.some(b => b.uid === uid);
const rawBlocked = M.blocked;
M.blocked = uid => M.banned(uid) || rawBlocked(uid);
M.isOwner = () => !!S.uid && S.uid === S.devUid;
M.ban = async (uid, on=true) => {
  if(!M.isOwner() || uid === S.uid) return;
  const ref = M.doc('bans/' + uid);
  if(on) await M.write(() => ref.set({uid, by:S.uid, at:Date.now()}), 'ban'); else await M.write(() => ref.delete(), 'unban');
  M.toast(on ? `@${esc(M.name(uid))} is banned. Their posts are hidden and they can't post.` : `@${esc(M.name(uid))} is unbanned.`, 'ok');
};
M.banPrompt = uid => {
  const box = M.modal(`<h2>${M.banned(uid)?'Unban':'Ban'} @${esc(M.name(uid))}?</h2><p class="muted">${M.banned(uid)?'They\'ll be able to post again and their content comes back.':'Their posts, shorts, comments and battles disappear for everyone, and the database stops them from posting. You can undo this.'}</p>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancel</button><button class="btn p" id="bango">${M.banned(uid)?'Unban':'Ban'}</button></div>`);
  box.querySelector('#bango').onclick = async () => { await M.ban(uid, !M.banned(uid)); M.close(); };
};

/* ---------- weighted reports: serious reasons count double; the owner's report hides at once ---------- */
const SERIOUS = /sexual|minor/i;
M.hidden = (kind, id) => S.flags.filter(f => f.k === kind + '-' + id).reduce((s, f) => s + (f.by === S.devUid ? 3 : (f.w||1)), 0) >= 3;
M.flagWeight = reason => SERIOUS.test(reason) ? 2 : 1;
// owner tools: delete the reported thing outright
const COLL = {v:'videos', p:'posts', w:'wall', c:'comments', pr:'products', s:'stories', b:'battles'};
M.removeContent = async (kind, id) => {
  if(!M.isOwner()) return;
  const col = COLL[kind]; if(!col || !id) return M.toast('Open the post to remove it.');
  try{ await M.doc(col + '/' + id).delete(); M.toast('Removed', 'ok'); }catch(e){ M.toast('Couldn\'t remove it: ' + esc(e.message||'')); }
};

/* ---------- FIRST PLAYER title (owner gives it; only shows for people on the owner's list) ---------- */
M.giveFirst = async uid => {
  if(!M.isOwner() || uid === S.uid) return;
  const has = (S.firstUids||[]).includes(uid), uids = has ? S.firstUids.filter(u => u !== uid) : [...(S.firstUids||[]), uid];
  await M.write(() => M.doc('verified/first').set({uids, at:Date.now()}), 'update the title');
  if(!has){
    const p = M.P(uid), inv = p.inventory || [];
    await M.write(() => M.doc('profiles/' + uid).update({inventory: inv.includes('t-first') ? inv : [...inv, 't-first'], equip: {...(p.equip||{}), title:'t-first'}}), 'give the title');
    M.notify(uid, 'You got the ♛ FIRST PLAYER title from the developer. It\'s equipped on your profile.', 'customize');
  }
  S.firstUids = uids; M.toast(has ? `Took back the title from @${esc(M.name(uid))}` : `@${esc(M.name(uid))} now has ♛ FIRST PLAYER`, 'ok'); M.render();
};
}
