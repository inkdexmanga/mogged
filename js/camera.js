/* MOGGED in-app camera: live preview, front/back switch, a face guide for scans, and upload as a fallback.
   The browser asks the person for camera permission the first time; nothing is recorded or sent until they take and use a photo. */
{
const S = M.S;
const canCam = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext;

M.camera = ({guide=false, title='Take a photo'} = {}) => new Promise(resolve => {
  let stream = null, facing = 'user', timer = null, shot = null, done = false;
  const el = document.createElement('div'); el.id = 'cam'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label', title);
  el.innerHTML = `<div class="camtop"><button class="cambtn" id="camx" aria-label="Close">✕</button><b>${M.esc(title)}</b><button class="cambtn" id="camflip" aria-label="Switch camera">⟲</button></div>
    <div class="camstage"><video id="camv" playsinline muted autoplay></video><img id="camimg" alt="Your photo" hidden>
      ${guide?'<div class="camoval" id="camoval"></div>':''}<div class="cammsg" id="cammsg">Starting camera…</div></div>
    <div class="cambar" id="cambar"><button class="btn ghost" id="camup">Upload instead</button><button class="camsnap" id="camsnap" aria-label="Take photo"></button><span style="width:120px"></span></div>`;
  document.body.appendChild(el); document.body.classList.add('camopen');
  const $ = s => el.querySelector(s), video = $('#camv'), msg = $('#cammsg');
  const say = (t, ok) => { msg.textContent = t; msg.className = 'cammsg' + (ok===true?' ok':ok===false?' bad':''); $('#camoval')?.classList.toggle('ok', ok===true); };
  const stop = () => { clearInterval(timer); timer = null; stream?.getTracks().forEach(t => t.stop()); stream = null; };
  const finish = file => { if(done) return; done = true; stop(); document.removeEventListener('keydown', onKey, true); el.remove(); document.body.classList.remove('camopen'); resolve(file); };
  const onKey = e => { if(e.key === 'Escape'){ e.stopPropagation(); e.preventDefault(); finish(null); } };
  document.addEventListener('keydown', onKey, true);
  const upload = async () => { stop(); const f = await pickFromDisk('image/*,.heic,.heif'); if(f) finish(f); else if(!done) start(); };

  async function start(){
    if(!canCam()){ say('This browser can\'t open the camera here. Upload a photo instead.', false); $('#camsnap').disabled = true; return; }
    try{
      stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:facing, width:{ideal:1280}, height:{ideal:1280}}, audio:false});
      video.srcObject = stream; video.classList.toggle('mirror', facing==='user'); await video.play().catch(()=>{});
      const sb = $('#camsnap'); if(sb) sb.disabled = false;
      say(guide ? 'Line your face up in the oval.' : 'Tap the button to take the photo.');
      if(guide){ let busy = false; timer = setInterval(async () => { if(busy || shot) return; busy = true; try{ const r = await M.liveCheck(video); if(!shot) say(r.msg, r.ok); }catch(e){ say('Line your face up in the oval.'); } busy = false; }, 450); }
    }catch(e){
      const n = e && e.name;
      say(n==='NotAllowedError' || n==='SecurityError' || n==='PermissionDeniedError' ? 'Camera access is blocked. Allow the camera for this site (tap the lock or camera icon next to the address), or upload a photo.'
        : n==='NotFoundError' || n==='OverconstrainedError' ? 'No camera found on this device. Upload a photo instead.'
        : n==='NotReadableError' ? 'Your camera is being used by another app. Close it and try again, or upload a photo.'
        : 'Couldn\'t start the camera. Upload a photo instead.', false);
      $('#camsnap').disabled = true;
    }
  }
  function snap(){
    if(!stream || !video.videoWidth) return;
    const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
    c.getContext('2d').drawImage(video, 0, 0);
    c.toBlob(b => {
      if(!b) return; shot = new File([b], 'photo.jpg', {type:'image/jpeg'});
      const img = $('#camimg'); img.src = URL.createObjectURL(b); img.hidden = false; video.hidden = true; $('#camoval')?.setAttribute('hidden','');
      msg.className = 'cammsg'; msg.textContent = 'Use this photo?';
      $('#cambar').innerHTML = '<button class="btn" id="camre">Retake</button><button class="btn p" id="camuse">Use photo</button>';
      $('#camre').onclick = () => { shot = null; img.hidden = true; video.hidden = false; $('#camoval')?.removeAttribute('hidden'); bar(); say(guide?'Line your face up in the oval.':'Tap the button to take the photo.'); };
      $('#camuse').onclick = () => finish(shot);
    }, 'image/jpeg', .92);
  }
  function bar(){
    $('#cambar').innerHTML = '<button class="btn ghost" id="camup">Upload instead</button><button class="camsnap" id="camsnap" aria-label="Take photo"></button><span style="width:120px"></span>';
    $('#camup').onclick = upload; $('#camsnap').onclick = snap; if(!stream) $('#camsnap').disabled = true;
  }
  $('#camx').onclick = () => finish(null);
  $('#camflip').onclick = async () => { facing = facing==='user' ? 'environment' : 'user'; stop(); await start(); };
  bar(); start();
});

/* every "take a photo" button in the app goes through here: camera first, upload always available */
const pickFromDisk = M.pickFile;
M.pickFile = (accept, capture, opts={}) => (capture && /^image/.test(accept)) ? M.camera(opts) : pickFromDisk(accept, capture);
}
