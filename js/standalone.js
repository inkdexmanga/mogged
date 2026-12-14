/* MOGGED standalone: provides the same claude.use() capabilities (db, user, assets, sample)
   on top of Supabase (free tier): email/password accounts, Postgres, file storage, and an
   Edge Function that talks to the AI. Loaded after core.js and local.js, before boot.js. */
{
const C = window.MOGGED_CONFIG || {};
const esc = M.esc;
const ready = !!(C.supabaseUrl && C.supabaseAnonKey && window.supabase?.createClient);
const sb = ready ? window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, {auth:{persistSession:true, autoRefreshToken:true}}) : null;
M.GUIDES = [['face-rating','AI face rating'],['face-shape','What\'s my face shape?'],['hairstyles','Hairstyles for your hair type'],['looksmaxxing','Looksmaxxing, the safe way'],['glow-up-plan','Free glow-up plan'],['glow-up-timelapse','Glow-up timelapse maker']];
M.rpc = async (name, args) => { if(!sb) throw new Error('offline'); const {data, error} = await sb.rpc(name, args||{}); if(error) throw new Error(error.message); return data; };
M.fn = async (name, body, method='POST') => { if(!sb) throw new Error('offline'); const {data, error} = await sb.functions.invoke(name, method==='GET'?{method:'GET'}:{body}); if(error) throw error; return data; };
M.sb = sb;
let session = null;

/* ---------------- auth screen ---------------- */
const authView = (mode='login', note='') => new Promise(res => {
  const resolve = x => { document.body.classList.remove('authing'); res(x); };
  document.body.classList.add('authing');
  const v = M.$('#view');
  let ref = '', vs = ''; try{ ref = (new URLSearchParams(location.search).get('ref') || localStorage.getItem('mogged.ref') || '').replace(/[^A-Za-z0-9_]/g,'').slice(0,18); vs = (new URLSearchParams(location.search).get('vs') || localStorage.getItem('mogged.vs') || '').replace(/[^A-Za-z0-9_]/g,'').slice(0,18); }catch(e){}
  if((ref || vs) && mode==='login' && !note) mode = 'signup';
  const draw = () => {
    const land = mode!=='reset';
    const authCard = `<div class="authbox" id="join"><div class="boot-logo" style="text-align:center">MOGGED<span>.</span></div><p class="muted" style="text-align:center;margin-bottom:${ref?10:20}px">Rate. Improve. Compete. Mog.</p>
     ${vs?`<div class="note ok" style="margin-bottom:14px;text-align:center;border-color:#FF3030">⚔️ <b>@${esc(vs)}</b> challenged you to a Mog Battle. Join free to accept, plus <span class="coin">100</span> bonus coins.</div>`:ref?`<div class="note ok" style="margin-bottom:14px;text-align:center"><b>@${esc(ref)}</b> invited you. Join now for <span class="coin">100</span> bonus coins.</div>`:''}
     ${mode!=='reset'?`<button class="gsbtn" data-guestscan><span>📸</span><span><b>Try a free face scan</b><small>No account needed · 10 seconds</small></span><span>›</span></button>`:''}
     <div class="card glow">
      <div class="row" style="margin-bottom:14px">${[['login','Log in'],['signup','Create account']].map(([k,l])=>`<button class="chip ${mode===k?'on':''}" data-m="${k}">${l}</button>`).join('')}</div>
      ${mode==='reset' ? `<h2>Reset password</h2><label class="f">Email<input type="email" id="ae" autocomplete="email" style="width:100%;background:var(--s1);border:1px solid var(--line);border-radius:12px;padding:11px 13px;min-height:44px"></label>`
       : `<label class="f">Email<input type="email" id="ae" autocomplete="email" style="width:100%;background:var(--s1);border:1px solid var(--line);border-radius:12px;padding:11px 13px;min-height:44px"></label>
          <label class="f" style="margin-top:10px">Password<input type="password" id="ap" autocomplete="${mode==='signup'?'new-password':'current-password'}" minlength="8" style="width:100%;background:var(--s1);border:1px solid var(--line);border-radius:12px;padding:11px 13px;min-height:44px"></label>
          ${mode==='signup'?'<p class="small muted" style="margin:8px 0 0">At least 8 characters. You\'ll pick your username next.</p>':''}`}
      <p class="small ${note.startsWith('✓')?'':'red'}" id="am" style="margin:10px 0">${esc(note)}</p>
      <button class="btn p" id="ago" style="width:100%">${mode==='signup'?'Create account':mode==='reset'?'Send reset link':'Log in'}</button>
      <div class="row between small" style="margin-top:12px">${mode==='login'?'<button class="btn ghost sm" data-m="reset">Forgot password?</button>':'<button class="btn ghost sm" data-m="login">Back to log in</button>'}<button class="btn ghost sm" id="adev">Use without an account</button></div>
     </div>
     <p class="small muted" style="text-align:center;margin-top:14px">By continuing you agree to the MOGGED rules shown when you join.</p></div>
`;
    v.innerHTML = !land ? `<div style="max-width:440px;margin:5vh auto 0">${authCard}` : `
    <div class="lp">
      <nav class="lpnav"><span class="boot-logo" style="font-size:30px">MOGGED<span>.</span></span><span style="flex:1"></span><a href="#join" class="btn sm ghost" data-lpjoin="login">Log in</a><a href="#join" class="btn sm p" data-lpjoin="signup">Join free</a></nav>
      <section class="lphero">
        <div class="lphtext">
          ${vs?`<a href="#join" class="lpinvite" data-lpjoin="signup">⚔️ <b>@${esc(vs)}</b> challenged you to a Mog Battle. Join to accept →</a>`:ref?`<a href="#join" class="lpinvite" data-lpjoin="signup">👋 <b>@${esc(ref)}</b> invited you. Join for 100 bonus coins →</a>`:''}
          <span class="lpeyebrow">FREE · NO DOWNLOAD · ANY PHONE</span>
          <h1 class="lph1">Find out if you <em>mog.</em><br>Then level up.</h1>
          <p class="lpsub">AI face scan, a glow-up plan built for your face and hair type, and ranked 1v1 Mog Battles. All in your browser.</p>
          <div class="lpcta"><button class="btn p lpbig" data-guestscan>📸 Try a free face scan</button><a href="#join" class="btn lpbig" data-lpjoin="signup">Create free account</a></div>
          <div class="lptrust"><span>🔒 Photos analyzed on your device</span><span>⚡ 10-second scan</span><span>🆓 Free forever</span></div>
        </div>
        <div class="lpphone"><div class="lpframe"><video src="img/promo.mp4" poster="img/promo-poster.jpg" autoplay muted loop playsinline></video></div><div class="lpglow"></div></div>
      </section>
      <section class="lpwrap" id="joinwrap">${authCard}</section>
      ${[
        ['analysis','AI FACE SCAN','478 points. 12 scores. 10 seconds.','Get your mog score, face shape and a breakdown of jawline, eyes, skin, symmetry and more, plus what\'s actually changeable.'],
        ['blueprint','YOUR BLUEPRINT','A plan for your face and your hair.','Hairstyles for every texture, from straight to 4C: waves, locs, fades, braids, afros. Plus skin routines, workouts and what to ask your barber.'],
        ['battle','MOG BATTLES','Settle it. 1v1.','Challenge your friends or get matched with real players. The AI judges 6 categories, winners climb the monthly season.'],
        ['checkins','GLOW-UP TRACKER','Watch yourself change.','Weekly check-in photos, lined up automatically, turned into a glow-up video you can post anywhere.'],
        ['profile','YOUR PROFILE','Make it yours.','Profile songs, highlights, custom backgrounds, rare frames and titles. Shorts, stories, DMs and crews.']
      ].map(([img,k,h,d],i)=>`<section class="lpfeat ${i%2?'rev':''}"><div class="lpshot"><img src="img/shot-${img}.webp" alt="${h}" loading="lazy" width="390" height="799"></div><div class="lpftext"><span class="lpeyebrow">${k}</span><h2>${h}</h2><p>${d}</p></div></section>`).join('')}
      <section class="lpsteps"><h2>How it works</h2><div class="lpsgrid">${[['1','Scan','Take a selfie. Get your score and face shape in seconds.'],['2','Plan','Answer 14 quick questions. Get a plan built for you.'],['3','Mog','Track your glow-up, post it, and battle your friends.']].map(([n,t,d])=>`<div><b class="lpn">${n}</b><h3>${t}</h3><p class="muted">${d}</p></div>`).join('')}</div></section>
      <section class="lpfaq"><h2>Questions</h2>${[
        ['Is it really free?','Yes. No ads, no paywall, no download. Coins for cosmetics are earned by playing.'],
        ['Is my photo uploaded?','Face scoring runs on your own device. Your scan photo is only saved if you choose to keep it, and check-in photos are private.'],
        ['Can I use it if I\'m under 18?','Yes, for glow-up plans, workouts, check-ins, Shorts and the community. Face scores and Mog Battles are 18+ only.'],
        ['Does it work on iPhone?','Yes. It runs in Safari, Chrome or any browser. Add it to your home screen and it works like an app.']
      ].map(([q,a])=>`<details><summary>${q}</summary><p class="muted">${a}</p></details>`).join('')}</section>
      <section class="lpfinal"><h2>Ready to find out?</h2><div class="lpcta" style="justify-content:center"><button class="btn p lpbig" data-guestscan>📸 Free face scan</button><a href="#join" class="btn lpbig" data-lpjoin="signup">Join free</a></div>
        <div class="lguides"><span class="small muted">Free guides:</span>${M.GUIDES.map(([u,t])=>`<a href="/${u}/">${t}</a>`).join('')}</div>
        <div class="lpsocial"><a href="https://www.instagram.com/moggedapp/" target="_blank" rel="noopener">Instagram @moggedapp</a></div></section>
    </div>`;
    v.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{ mode=b.dataset.m; note=''; draw(); });
    M.authSignup = () => { mode='signup'; note=''; draw(); requestAnimationFrame(()=>{ v.querySelector('#join')?.scrollIntoView({behavior:'smooth',block:'center'}); setTimeout(()=>v.querySelector('#ae')?.focus({preventScroll:true}),450); }); };
    const toJoin = m => { mode=m; note=''; draw(); requestAnimationFrame(()=>{ const j=v.querySelector('#join'); j&&j.scrollIntoView({behavior:'smooth',block:'center'}); setTimeout(()=>v.querySelector('#ae')?.focus({preventScroll:true}),450); }); };
    v.querySelectorAll('[data-lpjoin]').forEach(a=>a.onclick=e=>{ e.preventDefault(); toJoin(a.dataset.lpjoin); });
    v.querySelector('#adev').onclick = () => { window.MOGGED_DEVICE = true; resolve(null); };
    const go = async () => {
      const email = v.querySelector('#ae').value.trim(), pw = v.querySelector('#ap')?.value || '', m = v.querySelector('#am'), b = v.querySelector('#ago');
      if(!/^\S+@\S+\.\S+$/.test(email)) return m.textContent = 'Enter a valid email.';
      if(mode!=='reset' && pw.length < 8) return m.textContent = 'Password must be at least 8 characters.';
      b.disabled = true; m.className='small'; m.textContent = 'One sec…';
      try{
        if(mode==='reset'){ const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname}); if(error) throw error; note = '✓ Check your email for a reset link.'; mode='login'; draw(); return; }
        if(mode==='signup'){ const {data, error} = await sb.auth.signUp({email, password:pw, options:{emailRedirectTo: location.origin + location.pathname}}); if(error) throw error;
          if(!data.session){ note = '✓ Account created. Check your email to confirm it, then log in.'; mode='login'; draw(); return; }
          resolve(data.session); return; }
        const {data, error} = await sb.auth.signInWithPassword({email, password:pw}); if(error) throw error; resolve(data.session);
      }catch(e){ m.className='small red'; m.textContent = /Invalid login/i.test(e.message) ? 'Wrong email or password.' : /already registered/i.test(e.message) ? 'That email already has an account. Log in instead.' : (e.message || 'Something went wrong.'); b.disabled = false; }
    };
    v.querySelector('#ago').onclick = go; v.querySelectorAll('input').forEach(i=>i.onkeydown=e=>{ if(e.key==='Enter') go(); });
  };
  draw();
});

M.SA_logout = async (toLogin) => { M.SA_clearWarm?.(); if(sb && !toLogin) await sb.auth.signOut(); if(toLogin) try{ sessionStorage.setItem('mogged.forceLogin','1'); }catch(e){} location.reload(); };
M.SA_changePw = () => {
  const box = M.modal(`<h2>Change password</h2><label class="f">New password<input type="password" id="np" minlength="8" style="width:100%;background:var(--s1);border:1px solid var(--line);border-radius:12px;padding:11px 13px;min-height:44px"></label><p class="small red" id="nm"></p><div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancel</button><button class="btn p" id="ns">Save</button></div>`);
  box.querySelector('#ns').onclick = async () => { const pw = box.querySelector('#np').value; if(pw.length<8) return box.querySelector('#nm').textContent='At least 8 characters.'; const {error} = await sb.auth.updateUser({password:pw}); if(error) return box.querySelector('#nm').textContent=error.message; M.close(); M.toast('Password updated','ok'); };
};

/* session (also handles the password-reset link landing back on the site) */
const sessionP = (async () => {
  if(!sb) return null;
  const {data} = await sb.auth.getSession(); session = data.session;
  sb.auth.onAuthStateChange((ev, s) => { session = s; if(ev==='PASSWORD_RECOVERY') setTimeout(M.SA_changePw, 800); if(ev==='SIGNED_OUT'){ M.SA_clearWarm(); location.reload(); } });
  let force = false; try{ force = sessionStorage.getItem('mogged.forceLogin')==='1'; sessionStorage.removeItem('mogged.forceLogin'); }catch(e){}
  if(session) return session;
  if(!force && M.deviceSave()) { window.MOGGED_DEVICE = true; return null; }
  session = await authView(force?'signup':'login');
  return session;
})();
M.SA_email = null; sessionP.then(s=>{ M.SA_email = s?.user?.email || null; });

/* ---------------- db: document store on one Postgres table ---------------- */
const now = () => Date.now();
const segs = p => p.split('/');
const colOf = p => segs(p).slice(0,-1).join('/');
const clone = o => JSON.parse(JSON.stringify(o));
const deep = (a,b) => { const o={...a}; for(const k in b){ const v=b[k]; o[k] = v && typeof v==='object' && !Array.isArray(v) && a?.[k] && typeof a[k]==='object' && !Array.isArray(a[k]) ? deep(a[k],v) : v; } return o; };
const err = (code, message) => Object.assign(new Error(message), {code, message});
const meta = {fromCache:false, hasPendingWrites:false};
const snapOf = (path, data) => ({id:segs(path).at(-1), exists:!!data, data:()=>data?clone(data):undefined, metadata:meta});

/* local cache so our own writes show instantly, then everything re-syncs from the server */
const cache = new Map(); const listeners = new Set();
/* warm start: public feeds and your own data are kept in IndexedDB on this device, so the app draws
   instantly on the next visit while the live data loads behind it */
const WARM = c => ['profiles','crews','verified','polls','posts','videos','battles','limited','follows','notifications','wall','stories'].includes(c) || c === 'data/users/' + session?.user?.id;
const warmCols = new Set(); let warmKey = null;
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('mogged-warm', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idbDo = async (mode, f) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('s', mode); const q = f(t.objectStore('s')); t.oncomplete = () => { res(q?.result); d.close(); }; t.onerror = () => { rej(t.error); d.close(); }; }); };
async function loadWarm(){
  if(!session || !window.indexedDB) return; warmKey = 'u:' + session.user.id;
  try{ const w = await Promise.race([idbDo('readonly', st => st.get(warmKey)), new Promise(r => setTimeout(r, 800))]);
    if(!w || Date.now() - w.at > 14*864e5) return;
    for(const [k, v] of w.rows) if(!cache.has(k)) cache.set(k, v);
    w.cols.forEach(c => warmCols.add(c));
  }catch(e){}
}
let warmT = null; const synced = new Set();
const saveWarm = () => { if(!warmKey) return; clearTimeout(warmT); warmT = setTimeout(() => {
  const rows = [...cache.entries()].filter(([k]) => synced.has(colOf(k)) && WARM(colOf(k)));
  idbDo('readwrite', st => st.put({at:Date.now(), cols:[...synced].filter(WARM), rows}, warmKey)).catch(()=>{}); }, 4000); };
M.SA_clearWarm = () => { try{ indexedDB.deleteDatabase('mogged-warm'); }catch(e){} };
const fire = () => listeners.forEach(f=>{ try{ f(); }catch(e){} });

async function writeRow(path, data){
  const uid = session.user.id;
  const upd = await sb.from('docs').update({data, updated_at:new Date().toISOString()}).eq('path', path).select('path');
  if(upd.error) throw err(/row-level|permission/i.test(upd.error.message)?'invalid_argument':'unavailable', upd.error.message);
  if(!upd.data.length){ const ins = await sb.from('docs').insert({path, col:colOf(path), owner:uid, data});
    if(ins.error){ if(ins.error.code==='23505') return writeRow(path, data); throw err(/row-level|permission/i.test(ins.error.message)?'invalid_argument':'unavailable', ins.error.message); } }
}
const docRef = path => ({
  id: segs(path).at(-1), path,
  async get(){ const {data, error} = await sb.from('docs').select('data').eq('path', path).maybeSingle(); if(error) throw err('unavailable', error.message); const d = data?.data || null; if(d) cache.set(path, d); else cache.delete(path); return snapOf(path, d); },
  async set(d){ const v = clone(d); cache.set(path, v); fire(); await writeRow(path, v); },
  async update(d){ const cur = (await this.get()); if(!cur.exists) throw err('invalid_argument','Document does not exist'); const v = deep(cur.data(), clone(d)); cache.set(path, v); fire(); await writeRow(path, v); },
  async delete(){ cache.delete(path); fire(); const {error} = await sb.from('docs').delete().eq('path', path); if(error) throw err('invalid_argument', error.message); },
  async acquire(o){ const {data, error} = await sb.rpc('acquire_lease', {p_path:path, p_holder:o.holder, p_ttl_ms:o.ttlMs||30000}); if(error) throw err('unavailable', error.message); return {acquired:!!data}; },
  onSnapshot(next, onErr){ return watch({path}, () => next(snapOf(path, cache.get(path)||null)), onErr); },
  collection: p => colRef(path + '/' + p)
});
const match = (d, [f,op,v]) => { const x = d[f]; switch(op){ case '==': return x===v; case '!=': return x!==v; case '>': return x>v; case '>=': return x>=v; case '<': return x<v; case '<=': return x<=v; case 'in': return v.includes(x); case 'not-in': return !v.includes(x); case 'array-contains': return (x||[]).includes(v); } return true; };
const query = (col, f=[], ord=null, lim=1000) => {
  const pull = async () => {
    let q = sb.from('docs').select('path,data').eq('col', col);
    for(const [fl,op,v] of f) if(op==='==' && (typeof v==='string'||typeof v==='number')) q = q.eq(`data->>${fl}`, String(v));
    const {data, error} = await q.order('updated_at', {ascending:false}).limit(2000);
    if(error) throw err('unavailable', error.message);
    for(const k of [...cache.keys()]) if(colOf(k)===col && !data.some(r=>r.path===k) && !pending.has(k)) cache.delete(k);
    for(const r of data) cache.set(r.path, r.data);
    if(!f.length && WARM(col)){ synced.add(col); saveWarm(); }
  };
  const run = (warm) => { let rows = [...cache.entries()].filter(([k])=>colOf(k)===col).map(([k,d])=>({k,d})).filter(r=>f.every(c=>match(r.d,c)));
    if(ord) rows.sort((a,b)=>{ const x=a.d[ord[0]], y=b.d[ord[0]]; return (x>y?1:x<y?-1:0)*(ord[1]==='desc'?-1:1); }); else rows.sort((a,b)=>a.k<b.k?-1:1);
    rows = rows.slice(0, lim); const docs = rows.map(r=>snapOf(r.k, r.d)); return {docs, size:docs.length, empty:!docs.length, docChanges:()=>[], metadata:warm?{...meta, fromCache:true}:meta}; };
  return {
    where:(a,b,c)=>query(col,[...f,[a,b,c]],ord,lim), orderBy:(a,d)=>query(col,f,[a,d||'asc'],lim), limit:n=>query(col,f,ord,n),
    async get(){ await pull(); return run(); },
    onSnapshot(next, onErr){ return watch({col, pull}, w => next(run(w)), onErr); }
  };
};
const colRef = c => Object.assign(query(c), {path:c, doc:id=>docRef(c+'/'+(id||M.rid())), async add(d){ const r = docRef(c+'/'+M.rid()); await r.set(d); return r; }});
const pending = new Set();

/* realtime: one channel per watched collection/doc, plus a slow safety refresh */
const channels = new Map();
function watch(t, emit, onErr){
  let alive = true; const key = t.col ? 'c:'+t.col : 'd:'+t.path;
  const refresh = async () => { try{ if(t.col) await t.pull(); else await docRef(t.path).get(); if(alive) emit(); }catch(e){ console.warn(e); } };
  const local = () => { if(alive) emit(); };
  listeners.add(local);
  if(t.col && warmCols.has(t.col)) setTimeout(() => { if(alive) emit(true); }, 0);
  refresh();
  if(!channels.has(key)){
    const filter = t.col ? `col=eq.${t.col}` : `path=eq.${t.path}`;
    const subs = new Set();
    const ch = sb.channel(key+'-'+Math.random().toString(36).slice(2)).on('postgres_changes', {event:'*', schema:'public', table:'docs', filter}, () => subs.forEach(f=>f())).subscribe();
    channels.set(key, {ch, subs});
  }
  let t2; const debounced = () => { clearTimeout(t2); t2 = setTimeout(refresh, 250); };
  channels.get(key).subs.add(debounced);
  const iv = setInterval(refresh, 45000);
  return () => { alive = false; listeners.delete(local); clearInterval(iv); const c = channels.get(key); if(c){ c.subs.delete(debounced); if(!c.subs.size){ sb.removeChannel(c.ch); channels.delete(key); } } };
}
const db = {doc:docRef, collection:colRef};

/* ---------------- user ---------------- */
let ownerId = null;
const user = {
  id: async () => session?.user?.id || null,
  isOwner: async () => { if(!session) return false; if(ownerId===null){ const {data} = await sb.rpc('app_owner'); ownerId = data || ''; } return ownerId === session.user.id; },
  canEdit: async () => user.isOwner(),
  can: async () => !!session,
  me: async () => ({id:session?.user?.id}),
  profiles: async () => ({})
};

/* ---------------- assets: Supabase Storage (bucket "media") ---------------- */
M.blobURL = id => /^dv/.test(id) ? '' : sb.storage.from('media').getPublicUrl(id).data.publicUrl;
const assets = {
  async upload(blob){ if(blob.size > 32*1024*1024) throw err('invalid_argument','That file is over the 32 MB limit.');
    const ext = (blob.type.split('/')[1]||'bin').replace('jpeg','jpg').replace('quicktime','mov').slice(0,5);
    const id = `${session.user.id}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}.${ext}`;
    const {error} = await sb.storage.from('media').upload(id, blob, {contentType:blob.type||'application/octet-stream', upsert:false});
    if(error) throw err('unavailable', error.message.includes('exceeded')? 'Storage is full on this site.' : 'Upload failed: '+error.message);
    return {id, url:M.blobURL(id), sizeBytes:blob.size, contentType:blob.type}; },
  async delete(id){ await sb.storage.from('media').remove([id]); },
  async list(){ return {assets:[]}; }
};

/* ---------------- AI: Edge Function "ai" (Gemini free tier, or Claude if you add a key) ---------------- */
const b64 = blob => new Promise((res,rej)=>{ const r = new FileReader(); r.onload=()=>res(String(r.result).split(',')[1]); r.onerror=rej; r.readAsDataURL(blob); });
async function callAI(input, opts={}){
  const prompt = typeof input==='string' ? input : input.filter(m=>m.role==='user').map(m=>m.content).join('\n\n');
  const images = await Promise.all((opts.images||[]).map(async b=>({mime:b.type||'image/jpeg', data:await b64(b)})));
  const {data, error} = await sb.functions.invoke('ai', {body:{prompt, images, tier:opts.modelTier||'default'}});
  if(error){ const st = error.context?.status; let msg = 'AI is busy. Try again in a minute.'; try{ const j = await error.context.json(); msg = j.error || msg; }catch(e){}
    throw err(st===429?'rate_limited':st===401?'not_granted':'unavailable', msg); }
  if(data?.error) throw err('unavailable', data.error);
  return {text:String(data?.text||''), truncated:false};
}
const sample = async (input, opts) => callAI(input, opts);
sample.json = async (input, opts) => { const {text} = await callAI(input, opts); const s = text.indexOf('{'), e = text.lastIndexOf('}'); if(s<0||e<0) throw err('unavailable','The AI returned an unreadable answer. Try again.'); try{ return JSON.parse(text.slice(s, e+1)); }catch(x){ throw err('unavailable','The AI returned an unreadable answer. Try again.'); } };
sample.limits = async () => ({images:true});

/* ---------------- the claude.use() bridge the rest of the app already speaks ---------------- */
const warmP = sessionP.then(loadWarm);
window.claude = { use: async name => { const s = await sessionP; if(!s || !sb) return null; await warmP;
  return ({db, user, assets, sample: C.aiEnabled===false ? null : sample})[name] ?? null; } };

if(!ready) setTimeout(()=>{ const v = M.$('#view'); if(v && !M.S.ready && !window.MOGGED_DEVICE) v.insertAdjacentHTML('afterbegin', '<p class="note" style="max-width:640px;margin:0 auto 16px">This site isn\'t connected to its database yet (config.js is empty), so it runs in device-only mode. See README step 3.</p>'); }, 1500);

/* installable app (PWA) */
if('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
}
