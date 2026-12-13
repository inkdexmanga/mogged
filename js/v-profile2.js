/* MOGGED: profile songs (a 15-second clip that plays when someone opens your profile) and story highlights. */
{
const S = M.S, esc = M.esc;

/* =================== profile song =================== */
// 30-second song previews come from the iTunes Search API (free, made for this; each song links back to Apple Music)
const okAudio = u => /^https:\/\/[a-z0-9.-]+\.(apple|mzstatic)\.com\//i.test(u||'');
const okArt = u => /^https:\/\/[a-z0-9.-]+\.mzstatic\.com\//i.test(u||'');
const songOf = p => { const s = p?.song; return s && okAudio(s.url) ? s : null; };
const CLIP = 15;
const auto = () => { try{ return localStorage.getItem('mogged.songAuto') !== 'off'; }catch(e){ return true; } };
const muted = () => { try{ return localStorage.getItem('mogged.songMuted') === '1'; }catch(e){ return false; } };

let jsonpN = 0;
const itunes = term => new Promise((ok, no) => {
  const cb = '__mogSong' + (++jsonpN), s = document.createElement('script');
  const t = setTimeout(() => { cleanup(); no(new Error('Song search timed out. Try again.')); }, 9000);
  const cleanup = () => { clearTimeout(t); delete window[cb]; s.remove(); };
  window[cb] = d => { cleanup(); ok(d.results || []); };
  s.onerror = () => { cleanup(); no(new Error('Couldn\'t reach song search. Try again.')); };
  s.src = `https://itunes.apple.com/search?media=music&entity=song&limit=25&term=${encodeURIComponent(term)}&callback=${cb}`;
  document.head.appendChild(s);
});

/* one shared player */
const P = {a: null, uid: null, fade: 0, loop: 0};
const stopSong = () => { clearInterval(P.fade); clearTimeout(P.loop); if(P.a){ P.a.pause(); P.a.src = ''; } P.a = null; P.uid = null; paintChip(); };
M.stopProfileSong = stopSong;
const startClip = (song, uid, opts={}) => {
  stopSong();
  const a = new Audio(); a.src = song.url; a.preload = 'auto'; a.volume = 0; P.a = a; P.uid = uid; P.paused = false;
  const st = Math.max(0, Math.min(30 - CLIP, +song.start || 0));
  const loop = () => { if(P.a !== a) return; a.currentTime = st; a.play().catch(()=>{}); clearTimeout(P.loop); P.loop = setTimeout(loop, CLIP*1000); };
  a.addEventListener('loadedmetadata', () => { try{ a.currentTime = st; }catch(e){} }, {once:true});
  a.muted = !!opts.muted;
  return a.play().then(() => {
    try{ a.currentTime = st; }catch(e){}
    clearTimeout(P.loop); P.loop = setTimeout(loop, CLIP*1000);
    clearInterval(P.fade); let v = 0; P.fade = setInterval(() => { v = Math.min(.7, v + .07); if(P.a === a) a.volume = v; if(v >= .7) clearInterval(P.fade); }, 80);
    paintChip(); return true;
  }).catch(() => { if(P.a === a){ P.a = null; P.uid = null; } paintChip(); return false; });
};
function paintChip(){
  document.querySelectorAll('.songchip').forEach(c => {
    const on = P.a && P.uid === c.dataset.su && !P.a.paused;
    c.classList.toggle('on', !!on); c.classList.toggle('muted', !!(on && P.a.muted));
    const ic = c.querySelector('.sgi'); if(ic) ic.innerHTML = on ? (P.a.muted ? '🔇' : '<i></i><i></i><i></i>') : '▶';
  });
}
M.songChip = (uid, p) => {
  const s = songOf(p); if(!s) return '';
  if(s.ex && !S.me?.adult && uid !== S.uid) return '';
  return `<button class="songchip" data-su="${esc(uid)}" title="Play or pause">${okArt(s.art)?`<img src="${esc(s.art)}" alt="">`:''}<span class="sgi">▶</span><span class="sgt"><b>${esc(s.t)}</b> · ${esc(s.a)}</span></button>`;
};
// called after every render: keep playing on this profile, stop anywhere else
M.songAfterRender = () => {
  const onProf = (S.route === 'profile' || S.route === 'user') && S.profUid;
  if(!onProf || P.uid !== S.profUid) { if(P.a) stopSong(); }
  if(onProf){
    const p = S.profUid === S.uid ? S.me : M.P(S.profUid), s = songOf(p);
    const blocked = !s || (s.ex && !S.me?.adult && S.profUid !== S.uid) || (S.profPriv);
    if(!blocked && !P.a && S.songTried !== S.profUid + s.id && auto() && S.profUid !== S.uid){
      S.songTried = S.profUid + s.id; startClip(s, S.profUid, {muted: muted()});
    }
    if(P.a && P.uid === S.profUid && s && P.a.src && !P.a.src.startsWith(s.url.split('?')[0])) stopSong(); // song changed
  }
  paintChip();
};
document.addEventListener('click', e => {
  const c = e.target.closest('.songchip'); if(!c) return;
  e.preventDefault(); const uid = c.dataset.su;
  const p = uid === S.uid ? S.me : M.P(uid), s = songOf(p); if(!s) return;
  if(P.a && P.uid === uid){
    if(P.a.muted){ P.a.muted = false; try{ localStorage.setItem('mogged.songMuted','0'); }catch(e){} }
    else { stopSong(); S.songTried = uid + s.id; return; }
    paintChip(); return;
  }
  startClip(s, uid).then(ok => { if(!ok) M.toast('Couldn\'t play this song right now.'); });
});
document.addEventListener('visibilitychange', () => { if(document.hidden && P.a) stopSong(); });

/* picker: search, preview, pick the 15 seconds */
M.pickSong = () => new Promise(resolve => {
  stopSong();
  let results = [], q = '', timer = 0, prev = null, chosen = null, start = 0;
  const stopPrev = () => { if(prev){ prev.pause(); prev.src=''; prev = null; } };
  const box = M.modal('', true); box.classList.add('songbox');
  const finish = v => { stopPrev(); clearTimeout(timer); resolve(v); };
  const GEN = ['Phonk','Hip-hop','R&B','Pop','Drill','Afrobeats','Lo-fi','Gym'];
  const list = () => results.filter(r => r.previewUrl && okAudio(r.previewUrl) && (S.me.adult || r.trackExplicitness !== 'explicit'));
  const drawSearch = () => {
    box.innerHTML = `<div class="row between"><h2 style="margin:0">Profile song</h2><button class="btn sm" id="sgx">Cancel</button></div>
      <input type="search" id="sgq" placeholder="Search songs or artists" value="${esc(q)}" autocomplete="off" style="width:100%;margin:12px 0 8px">
      <div class="row" style="gap:6px;margin-bottom:8px">${GEN.map(g=>`<button class="chip" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</div>
      <div id="sgl" class="list sglist">${q?'':'<p class="small muted" style="text-align:center;padding:18px">Search for a song. It plays for 15 seconds when people open your profile.</p>'}</div>
      <p class="small muted" style="margin:8px 0 0">Song previews from Apple Music.</p>`;
    const inp = box.querySelector('#sgq'); inp.focus();
    inp.oninput = () => { q = inp.value.trim(); clearTimeout(timer); timer = setTimeout(run, 350); };
    box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { q = b.dataset.g + (b.dataset.g==='Gym'?' motivation':''); inp.value = q; run(); });
    box.querySelector('#sgx').onclick = () => { M.close(); finish(null); };
    if(results.length) paintList();
  };
  const paintList = () => {
    const el = box.querySelector('#sgl'); if(!el) return; const L = list();
    el.innerHTML = L.length ? L.map((r,i)=>`<div class="li sgrow"><button class="sgplay" data-p="${i}" aria-label="Preview">${okArt(r.artworkUrl100)?`<img src="${esc(r.artworkUrl100)}" alt="">`:''}<span>▶</span></button>
      <span style="flex:1;min-width:0"><span class="ell">${r.trackExplicitness==='explicit'?'<span class="pill" style="font-size:10px;padding:0 5px;margin-right:4px">E</span>':''}<b>${esc(r.trackName)}</b></span><span class="small muted ell">${esc(r.artistName)}</span></span>
      <button class="btn sm p" data-u="${i}">Use</button></div>`).join('') : `<p class="small muted" style="text-align:center;padding:18px">No songs found for “${esc(q)}”.</p>`;
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const r = L[+b.dataset.p];
      const was = prev && prev.dataset.id == r.trackId; stopPrev(); el.querySelectorAll('.sgplay').forEach(x=>x.classList.remove('on'));
      if(was) return; prev = new Audio(r.previewUrl); prev.dataset.id = r.trackId; prev.volume = .7; prev.play().catch(()=>{}); b.classList.add('on'); prev.onended = () => b.classList.remove('on'); });
    el.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const r = L[+b.dataset.u]; stopPrev();
      chosen = {id: String(r.trackId), t: String(r.trackName).slice(0,80), a: String(r.artistName).slice(0,60), art: okArt(r.artworkUrl100) ? r.artworkUrl100 : '', url: r.previewUrl, link: /^https:\/\/music\.apple\.com\//.test(r.trackViewUrl||'') ? r.trackViewUrl : '', ex: r.trackExplicitness === 'explicit'};
      start = 0; drawTrim(); });
  };
  const run = async () => {
    const el = box.querySelector('#sgl'); if(!q){ results = []; if(el) el.innerHTML = ''; return; }
    if(el) el.innerHTML = M.loading('Searching…');
    const mine = q; try{ const r = await itunes(q); if(mine !== q) return; results = r; paintList(); }catch(e){ if(el) el.innerHTML = `<p class="small red" style="text-align:center;padding:18px">${esc(e.message)}</p>`; }
  };
  const drawTrim = () => {
    box.innerHTML = `<div class="row between"><h2 style="margin:0">Pick the part</h2><button class="btn sm" id="sgb">Back</button></div>
      <div class="sgtrim">${chosen.art?`<img src="${esc(chosen.art.replace('100x100','300x300'))}" alt="">`:''}<div><b>${esc(chosen.t)}</b><div class="small muted">${esc(chosen.a)}</div></div></div>
      <p class="small muted" style="margin:14px 0 6px">Slide to choose which 15 seconds play on your profile.</p>
      <div class="sgwave" id="sgw">${Array.from({length:60},(_,i)=>`<i style="height:${18+Math.round(Math.abs(Math.sin(i*1.7)*Math.cos(i*.37))*60)}%"></i>`).join('')}<span class="sgwin" id="sgwin"></span><span class="sghead" id="sghd"></span></div>
      <input type="range" id="sgs" min="0" max="${30-CLIP}" step="1" value="${start}" style="width:100%;margin-top:8px" aria-label="Start time">
      <div class="row between small muted"><span id="sgtx">0:${String(start).padStart(2,'0')} – 0:${String(start+CLIP).padStart(2,'0')}</span><span>15 sec</span></div>
      <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn p" id="sgok">Save song</button></div>`;
    const win = box.querySelector('#sgwin'), hd = box.querySelector('#sghd'), sl = box.querySelector('#sgs');
    const place = () => { win.style.left = (start/30*100)+'%'; win.style.width = (CLIP/30*100)+'%'; box.querySelector('#sgtx').textContent = `0:${String(start).padStart(2,'0')} – 0:${String(start+CLIP).padStart(2,'0')}`; };
    const play = () => { stopPrev(); prev = new Audio(chosen.url); prev.volume = .7; prev.addEventListener('loadedmetadata', () => { prev.currentTime = start; }, {once:true}); prev.play().catch(()=>{});
      const a = prev; const t0 = start; a.ontimeupdate = () => { if(a !== prev) return; if(a.currentTime >= t0 + CLIP || a.currentTime < t0 - .5){ a.currentTime = t0; } hd.style.left = (a.currentTime/30*100)+'%'; }; };
    place(); play();
    sl.oninput = () => { start = +sl.value; place(); };
    sl.onchange = play;
    box.querySelector('#sgb').onclick = () => { stopPrev(); drawSearch(); };
    box.querySelector('#sgok').onclick = () => { M.close(); finish({...chosen, start}); };
  };
  drawSearch();
});
M.setProfileSong = async () => {
  const s = await M.pickSong(); if(!s) return false;
  await M.saveMe({song: s}); M.toast(`♪ ${esc(s.t)} is your profile song`, 'ok'); return true;
};

/* =================== highlights =================== */
const MAXH = 12, MAXI = 30;
const hlOf = p => Array.isArray(p?.hl) ? p.hl.filter(h => h && Array.isArray(h.items) && h.items.length) : [];
const cover = h => h.cover || h.items.find(i=>i.img)?.img || '';
M.highlightsRow = (uid, p, me) => {
  const hs = hlOf(p); if(!hs.length && !me) return '';
  return `<div class="hlrow">${me && !S.local && hs.length < MAXH ? `<button class="hlb" data-hlnew><span class="hlc new">+</span><b>New</b></button>` : ''}
    ${hs.map(h=>`<button class="hlb" data-hl="${esc(h.id)}" data-hu="${esc(uid)}"><span class="hlc">${cover(h)?`<img src="${M.blob(cover(h))}" alt="">`:`<span class="${esc(h.items[0]?.bg||'sg-red')}" style="display:block;width:100%;height:100%"></span>`}</span><b>${esc(h.name)}</b></button>`).join('')}
    ${me && !hs.length ? `<span class="small muted" style="align-self:center;max-width:240px">Save your best stories here. They stay on your profile.</span>` : ''}</div>`;
};
const myStories = () => (S.stories||[]).filter(s => s.uid === S.uid && Date.now() - s.at < 864e5).sort((a,b)=>b.at-a.at);
const imgsInUse = (exceptHid) => { const set = new Set(); for(const h of hlOf(S.me)) if(h.id !== exceptHid) h.items.forEach(i => i.img && set.add(i.img)); myStories().forEach(s => s.img && set.add(s.img)); return set; };
M.hlProtects = img => !!img && hlOf(S.me).some(h => h.items.some(i => i.img === img));

M.editHighlight = (hid, preselect) => {
  if(S.local) return M.toast('Sign in to make highlights.');
  const all = hlOf(S.me); const cur = all.find(h => h.id === hid);
  let name = cur?.name || '', items = cur ? cur.items.map(i => ({...i})) : [], cov = cur?.cover || '';
  const stories = myStories();
  if(preselect){ const s = stories.find(x => x.id === preselect); if(s && !items.some(i => i.sid === s.id)) items.push({sid:s.id, img:s.img||'', text:s.text||'', bg:s.bg||'', kind:s.kind, at:s.at}); }
  const box = M.modal('', true);
  const draw = () => {
    const inH = sid => items.some(i => i.sid === sid);
    box.innerHTML = `<div class="row between"><h2 style="margin:0">${cur?'Edit highlight':'New highlight'}</h2><button class="btn sm" data-close>Close</button></div>
      <label class="f" style="margin-top:10px">Name<input type="text" id="hn" maxlength="16" value="${esc(name)}" placeholder="e.g. Glow-up, Gym, Fits"></label>
      ${stories.length?`<div class="small muted" style="margin:14px 0 6px">Your stories from the last 24 hours</div><div class="hlpick">${stories.map(s=>`<button class="hlit ${inH(s.id)?'on':''}" data-st="${esc(s.id)}">${s.img?`<img src="${M.blob(s.img)}" alt="">`:`<span class="${esc(s.bg||'sg-red')} hltxt">${esc((s.text||'').slice(0,40))}</span>`}<i>✓</i></button>`).join('')}</div>`:''}
      <div class="row between" style="margin:14px 0 6px"><span class="small muted">In this highlight (${items.length}/${MAXI}) · tap one to make it the cover</span><button class="btn sm" id="hadd">${M.ic('upload')} Add photos</button></div>
      <div class="hlpick">${items.length?items.map((i,n)=>`<button class="hlit ${(cov?cov===i.img:n===0)?'cov':''}" data-ci="${n}">${i.img?`<img src="${M.blob(i.img)}" alt="">`:`<span class="${esc(i.bg||'sg-red')} hltxt">${esc((i.text||'').slice(0,40))}</span>`}<span class="hlx" data-rm="${n}" aria-label="Remove">✕</span>${(cov?cov===i.img:n===0)?'<em>Cover</em>':''}</button>`).join(''):'<p class="small muted">Nothing yet. Pick stories above or add photos.</p>'}</div>
      <p class="small red" id="hm" style="margin:10px 0 0"></p>
      <div class="row" style="justify-content:space-between;margin-top:12px">${cur?'<button class="btn ghost" id="hdel">Delete highlight</button>':'<span></span>'}<button class="btn p" id="hsv">Save</button></div>`;
    box.querySelector('#hn').oninput = e => name = e.target.value;
    box.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const s = stories.find(x => x.id === b.dataset.st);
      if(inH(s.id)) items = items.filter(i => i.sid !== s.id); else { if(items.length >= MAXI) return M.toast(`Up to ${MAXI} per highlight`); items.push({sid:s.id, img:s.img||'', text:s.text||'', bg:s.bg||'', kind:s.kind, at:s.at}); } draw(); });
    box.querySelectorAll('[data-ci]').forEach(b => b.onclick = e => { const n = +b.dataset.ci;
      if(e.target.closest('[data-rm]')){ const it = items[n]; items.splice(n,1); if(cov && it.img === cov) cov = ''; if(it.up && !imgsInUse(cur?.id).has(it.img)) (box._drop = box._drop||[]).push(it.img); return draw(); }
      if(items[n].img){ cov = items[n].img; draw(); } });
    box.querySelector('#hadd').onclick = () => {
      const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = 'image/*,.heic,.heif';
      i.onchange = async () => { const fs = [...i.files].slice(0, MAXI - items.length); if(!fs.length) return; const m = box.querySelector('#hm'); m.className='small muted';
        for(const [k,f] of fs.entries()){ m.textContent = `Adding photo ${k+1} of ${fs.length}…`; try{ const b = await M.downscale(f, 1280); const id = await M.upload(b); items.push({img:id, text:'', bg:'', kind:'photo', at:Date.now(), up:1}); }catch(e){ M.toast(esc(e.message||'Couldn\'t add that photo')); } }
        m.textContent = ''; draw(); };
      i.click();
    };
    box.querySelector('#hdel') && (box.querySelector('#hdel').onclick = async () => {
      if(!await M.ask('Delete this highlight?', 'It comes off your profile. Your live stories stay.', 'Delete')) return M.editHighlight(hid);
      const keep = imgsInUse(cur.id); cur.items.forEach(i => i.up && i.img && !keep.has(i.img) && M.unupload(i.img));
      await M.saveMe({hl: all.filter(h => h.id !== cur.id)}); M.toast('Highlight deleted'); M.render(); });
    box.querySelector('#hsv').onclick = async () => {
      const m = box.querySelector('#hm'); m.className = 'small red'; name = name.trim();
      if(!name) return m.textContent = 'Give it a name.';
      if(!items.length) return m.textContent = 'Add at least one story or photo.';
      const btn = box.querySelector('#hsv'); btn.disabled = true;
      const mod = await M.moderate(name, 'highlight name'); if(!mod.ok){ btn.disabled = false; return m.textContent = mod.why || 'That name isn\'t allowed.'; }
      const h = {id: cur?.id || M.rid(), name: name.slice(0,16), cover: cov && items.some(i=>i.img===cov) ? cov : '', items: items.slice(0, MAXI).map(i => ({sid:i.sid||'', img:i.img||'', text:String(i.text||'').slice(0,160), bg:i.bg||'', kind:i.kind||'photo', at:i.at||Date.now(), ...(i.up?{up:1}:{})}))};
      const next = cur ? all.map(x => x.id === h.id ? h : x) : [...all, h];
      (box._drop||[]).forEach(img => { if(!next.some(x => x.items.some(i => i.img === img))) M.unupload(img); });
      try{ await M.saveMe({hl: next}); M.close(); M.toast(cur ? 'Highlight saved' : `“${esc(h.name)}” added to your profile`, 'ok'); if(!cur && M.capOk('highlight',1)) M.grant(15, 10, 'First highlight'); M.render(); }
      catch(e){ btn.disabled = false; m.textContent = 'Couldn\'t save. Try again.'; }
    };
  };
  draw();
};
M.openHighlight = (uid, hid) => {
  const p = uid === S.uid ? S.me : M.P(uid), h = hlOf(p).find(x => x.id === hid); if(!h) return;
  const list = h.items.map((i,n) => ({...i, id: 'h-'+h.id+'-'+n, uid}));
  if(P.a) P.a.volume = .25;
  M.viewStories(uid, {list, title: h.name, hid: h.id, onClose: () => { if(P.a) P.a.volume = .7; }});
};
M.bindProfileExtras = (v, uid, me) => {
  v.querySelector('[data-hlnew]') && (v.querySelector('[data-hlnew]').onclick = () => M.editHighlight());
  v.querySelectorAll('[data-hl]').forEach(b => b.onclick = () => M.openHighlight(b.dataset.hu, b.dataset.hl));
  const add = v.querySelector('#addsong'); add && (add.onclick = async () => { if(await M.setProfileSong()) M.render(); });
};
// keep M.render's song handling after every route change
const r0 = M.render; M.render = (...a) => { const out = r0(...a); try{ M.songAfterRender(); }catch(e){} return out; };
}

/* =================== custom background photo (bought with coins) =================== */
{
const S = M.S, esc = M.esc;
const clampN = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
M.bgOf = p => {
  const id = p?.equip?.bg || 'bg-dark', b = p?.bgImg;
  if(id === 'bg-custom' && b?.img && /^[\w\-./]+$/.test(b.img) && !b.img.includes('..')){
    const x = clampN(b.x,0,100,50), y = clampN(b.y,0,100,50), z = clampN(b.z,1,3,1), d = clampN(b.dim,0,.8,.35);
    return {cls:'bg-custom', style:`--bgi:url('${M.blob(b.img)}');--bgx:${x}%;--bgy:${y}%;--bgz:${z};--bgd:${d};`};
  }
  return {cls: esc(id === 'bg-custom' ? 'bg-dark' : id), style:''};
};
M.setCustomBg = async () => {
  if(S.local) return M.toast('Sign in to use a custom background.');
  if(!(S.me.inventory||[]).includes('bg-custom')) return M.toast('Unlock "Your own photo" in Customize first.');
  const f = await new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,.heic,.heif'; i.onchange = () => res(i.files[0]||null); i.addEventListener('cancel', () => res(null)); i.click(); });
  if(!f) return;
  const wait = M.modal(`<div style="text-align:center;padding:30px"><div class="spin"></div><p class="muted">Getting your photo ready…</p></div>`);
  let blob; try{ blob = await M.downscale(f, 1600, .86); }catch(e){ M.close(); return M.toast(esc(e.message)); }
  if(!wait.isConnected) return;
  const url = URL.createObjectURL(blob);
  let x = 50, y = 50, z = 1, dim = .35;
  const box = M.modal(`<div class="row between"><h2 style="margin:0">Adjust your background</h2><button class="btn sm" id="bgx">Cancel</button></div>
    <p class="small muted" style="margin:4px 0 12px">It's sized to fit automatically. Drag to move it, and check how it looks on a phone and a computer.</p>
    <div class="bgprev"><div class="bgp tall" data-drag></div><div class="bgp wide" data-drag></div></div>
    <label class="f" style="margin-top:12px">Zoom<input type="range" id="bgz" min="100" max="300" value="100"></label>
    <label class="f" style="margin-top:8px">Darken (so your name stays readable)<input type="range" id="bgd" min="0" max="80" value="35"></label>
    <p class="small red" id="bgm" style="margin:8px 0 0"></p>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn p" id="bgok">Save background</button></div>`, true);
  const paint = () => box.querySelectorAll('.bgp').forEach(p => { p.style.cssText = `--bgi:url('${url}');--bgx:${x}%;--bgy:${y}%;--bgz:${z};--bgd:${dim};`;
    p.innerHTML = `<span class="bgpc">${M.av(S.uid, p.classList.contains('tall')?44:38)}<b>${esc(S.me.username)}</b></span>`; });
  paint();
  box.querySelectorAll('[data-drag]').forEach(el => { el.classList.add('bg-custom'); let st = null;
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); st = {px:e.clientX, py:e.clientY, x, y}; });
    el.addEventListener('pointermove', e => { if(!st) return; const r = el.getBoundingClientRect();
      x = Math.max(0, Math.min(100, st.x - (e.clientX - st.px) / r.width * 100 / z)); y = Math.max(0, Math.min(100, st.y - (e.clientY - st.py) / r.height * 100 / z)); paint(); });
    const end = () => st = null; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); });
  box.querySelector('#bgz').oninput = e => { z = e.target.value/100; paint(); };
  box.querySelector('#bgd').oninput = e => { dim = e.target.value/100; paint(); };
  box.querySelector('#bgx').onclick = () => { URL.revokeObjectURL(url); M.close(); };
  box.querySelector('#bgok').onclick = async () => {
    const btn = box.querySelector('#bgok'), m = box.querySelector('#bgm'); btn.disabled = true; m.className = 'small muted'; m.textContent = 'Checking and saving…';
    try{
      const id = await M.upload(blob); const old = S.me.bgImg?.img;
      await M.saveMe({bgImg:{img:id, x:Math.round(x), y:Math.round(y), z:Math.round(z*100)/100, dim:Math.round(dim*100)/100}, equip:{...(S.me.equip||{}), bg:'bg-custom'}});
      if(old && old !== id) M.unupload(old);
      URL.revokeObjectURL(url); M.close(); M.toast('Background saved and equipped', 'ok'); M.render();
    }catch(e){ btn.disabled = false; m.className = 'small red'; m.textContent = e.message || 'Couldn\'t save that photo.'; }
  };
};
}
