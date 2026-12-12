/* MOGGED: profile picture picker. Any photo from the camera roll (iPhone HEIC included) or the camera,
   then a circle you drag and zoom to frame it, like Instagram and TikTok. */
{
const S = M.S, esc = M.esc;

/* ---------- open any image the phone gives us ---------- */
const isHeic = f => /hei[cf]/i.test(f.type||'') || /\.(heic|heif)$/i.test(f.name||'');
let heicLib = null;
const heicToJpeg = async f => {
  heicLib = heicLib || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js'; s.onload = () => ok(window.heic2any); s.onerror = () => no(new Error('load')); document.head.appendChild(s); });
  const conv = await heicLib; const out = await conv({blob: f, toType: 'image/jpeg', quality: .92});
  return Array.isArray(out) ? out[0] : out;
};
const decode = f => new Promise((ok, no) => {
  if(window.createImageBitmap){ createImageBitmap(f, {imageOrientation:'from-image'}).then(ok).catch(() => viaImg(f).then(ok, no)); }
  else viaImg(f).then(ok, no);
});
const viaImg = f => new Promise((ok, no) => { const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('decode')); }; i.src = u; });
// returns something drawable on a canvas, with width and height
M.loadAnyImage = async f => {
  if(!f) throw new Error('No photo picked.');
  if(f.size > 60e6) throw new Error('That photo is too big (over 60 MB).');
  if(/^video\//.test(f.type||'')) throw new Error('That\'s a video. Pick a photo instead.');
  try{ if(!isHeic(f)) return await decode(f); }catch(e){}
  try{ return await decode(f); }catch(e){}            // Safari can open HEIC itself
  try{ return await decode(await heicToJpeg(f)); }catch(e){}
  throw new Error('Couldn\'t open that photo. Try another one, or take a screenshot of it and upload that.');
};
const dims = im => ({w: im.naturalWidth || im.width, h: im.naturalHeight || im.height});

/* ---------- pick: camera roll first, camera second ---------- */
const fromRoll = () => new Promise(res => {
  const i = document.createElement('input'); i.type = 'file';
  i.accept = 'image/*,.heic,.heif,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp';
  i.onchange = () => res(i.files[0] || null);
  i.addEventListener('cancel', () => res(null));
  i.click();
});
M.pickAvatar = () => new Promise(resolve => {
  const box = M.modal(`<div class="row between"><h2 style="margin:0">Profile picture</h2><button class="btn sm" data-close>Cancel</button></div>
    <div class="avpick"><button class="btn p" id="apRoll">${M.ic('upload')} Choose from camera roll</button><button class="btn" id="apCam">${M.ic('eye')} Take a photo</button></div>
    <p class="small muted" style="text-align:center;margin:10px 0 0">Any photo works. You'll get to move and zoom it next.</p>`);
  let settled = false; const done = v => { if(settled) return; settled = true; resolve(v); };
  const go = async f => { if(!f) return; M.close(); try{ done(await M.cropAvatar(f)); }catch(e){ M.toast(esc(e.message)); done(null); } };
  box.querySelector('#apRoll').onclick = async () => go(await fromRoll());
  box.querySelector('#apCam').onclick = async () => { M.close(); const f = await M.camera({title:'Profile photo'}); if(f) go(f); else done(null); };
  box.querySelector('[data-close]').addEventListener('click', () => done(null));
});

/* ---------- the circle cropper ---------- */
M.cropAvatar = async file => {
  const wait = M.modal(`<div style="text-align:center;padding:30px"><div class="spin"></div><p class="muted">Opening your photo…</p></div>`);
  let im; try{ im = await M.loadAnyImage(file); }catch(e){ M.close(); throw e; }
  if(!wait.isConnected) return null;
  return new Promise(resolve => {
    const box = M.modal(`<div class="row between"><h2 style="margin:0">Adjust your photo</h2><button class="btn sm" id="crx">Cancel</button></div>
      <p class="small muted" style="margin:4px 0 10px">Drag to move. Pinch, scroll or use the slider to zoom.</p>
      <div class="crstage" id="crs"><canvas id="crc"></canvas></div>
      <div class="row" style="align-items:center;gap:10px;margin-top:12px;flex-wrap:nowrap"><span class="small muted">−</span><input type="range" id="crz" min="0" max="1000" value="0" style="flex:1" aria-label="Zoom"><span class="small muted">+</span><button class="btn sm" id="crr" title="Rotate">⟳</button></div>
      <div class="crprev"><span class="small muted">Preview</span><canvas class="crp" id="crp1" width="160" height="160"></canvas><canvas class="crp" id="crp2" width="88" height="88"></canvas><canvas class="crp" id="crp3" width="52" height="52"></canvas></div>
      <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="crre">Choose another</button><button class="btn p" id="crok">Use photo</button></div>`);
    const stage = box.querySelector('#crs'), cv = box.querySelector('#crc'), ctx = cv.getContext('2d'), zoom = box.querySelector('#crz');
    const {w, h} = dims(im); let rot = 0, s = 1, x = 0, y = 0, D = 300, C = 260, sMin = 1, sMax = 4;
    const rw = () => rot % 180 ? h : w, rh = () => rot % 180 ? w : h;
    const fit = () => { sMin = C / Math.min(rw(), rh()); sMax = sMin * 5; };
    const clamp = () => { s = Math.min(sMax, Math.max(sMin, s)); const mx = Math.max(0, (rw()*s - C)/2), my = Math.max(0, (rh()*s - C)/2); x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y)); zoom.value = Math.round((s - sMin)/(sMax - sMin) * 1000); };
    const drawTo = (c2, size, k) => { // k: output px per stage px, centred on the circle
      c2.save(); c2.translate(size/2 + x*k, size/2 + y*k); c2.rotate(rot*Math.PI/180); c2.scale(s*k, s*k); c2.drawImage(im, -w/2, -h/2); c2.restore(); };
    const paint = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      if(cv.width !== Math.round(D*dpr)){ cv.width = cv.height = Math.round(D*dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, D, D);
      ctx.imageSmoothingQuality = 'high'; drawTo(ctx, D, 1);
      ctx.fillStyle = 'rgba(0,0,0,.62)'; ctx.beginPath(); ctx.rect(0, 0, D, D); ctx.arc(D/2, D/2, C/2, 0, Math.PI*2, true); ctx.fill('evenodd');
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(D/2, D/2, C/2, 0, Math.PI*2); ctx.stroke();
      box.querySelectorAll('.crp').forEach(p => { const n = p.width, c2 = p.getContext('2d'); c2.clearRect(0,0,n,n); c2.save(); c2.beginPath(); c2.arc(n/2,n/2,n/2,0,Math.PI*2); c2.clip(); c2.fillStyle='#000'; c2.fillRect(0,0,n,n); c2.imageSmoothingQuality='high'; drawTo(c2, n, n/C); c2.restore(); });
    };
    const size = () => { const old = C; D = Math.min(360, stage.clientWidth || 300); C = Math.round(D * .86); stage.style.height = D + 'px'; cv.style.width = cv.style.height = D + 'px'; const k = C/old; x *= k; y *= k; s *= k; fit(); clamp(); paint(); };
    s = 0; size(); s = sMin; x = 0; y = 0; clamp(); paint();
    // drag and pinch
    const pts = new Map(); let pinch = null;
    stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, {x:e.clientX, y:e.clientY}); if(pts.size === 2){ const [a,b] = [...pts.values()]; pinch = {d: Math.hypot(a.x-b.x, a.y-b.y), s}; } });
    stage.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if(!p) return;
      if(pts.size === 1){ x += e.clientX - p.x; y += e.clientY - p.y; }
      p.x = e.clientX; p.y = e.clientY;
      if(pts.size === 2 && pinch){ const [a,b] = [...pts.values()]; s = pinch.s * Math.hypot(a.x-b.x, a.y-b.y) / pinch.d; }
      clamp(); paint();
    });
    const up = e => { pts.delete(e.pointerId); if(pts.size < 2) pinch = null; };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', e => { e.preventDefault(); s *= Math.exp(-e.deltaY * .0015); clamp(); paint(); }, {passive:false});
    zoom.oninput = () => { const ns = sMin + (sMax - sMin) * zoom.value/1000; s = ns; clamp(); paint(); };
    box.querySelector('#crr').onclick = () => { rot = (rot + 90) % 360; [x, y] = [-y, x]; fit(); clamp(); paint(); };
    const ro = window.ResizeObserver ? new ResizeObserver(() => box.isConnected && size()) : null; ro?.observe(stage);
    const end = v => { ro?.disconnect(); M.close(); resolve(v); };
    box.querySelector('#crx').onclick = () => end(null);
    box.querySelector('#crre').onclick = async () => { ro?.disconnect(); M.close(); const f = await fromRoll(); if(!f) return resolve(null); try{ resolve(await M.cropAvatar(f)); }catch(e){ M.toast(esc(e.message)); resolve(null); } };
    box.querySelector('#crok').onclick = async () => {
      const out = document.createElement('canvas'); out.width = out.height = 512; const c2 = out.getContext('2d');
      c2.fillStyle = '#000'; c2.fillRect(0, 0, 512, 512); c2.imageSmoothingQuality = 'high'; drawTo(c2, 512, 512/C);
      let b = await new Promise(r => out.toBlob(r, 'image/webp', .86)); if(!b || b.type !== 'image/webp') b = await new Promise(r => out.toBlob(r, 'image/jpeg', .9));
      end(b);
    };
  });
};
}
