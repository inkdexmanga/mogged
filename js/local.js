/* MOGGED device save: the same db/assets interface, kept in this browser (localStorage + IndexedDB) */
{
const KEY = 'mogged.device.v1', BKEY = 'mogged-blobs';
const ls = { get:k=>{ try{ return localStorage.getItem(k); }catch(e){ return null; } }, set:(k,v)=>{ try{ localStorage.setItem(k,v); return true; }catch(e){ return false; } }, del:k=>{ try{ localStorage.removeItem(k); }catch(e){} } };
M.deviceSave = () => { try{ const raw = ls.get(KEY); return raw? JSON.parse(raw) : null; }catch(e){ return null; } };
M.storageOk = () => { try{ localStorage.setItem('mogged.t','1'); localStorage.removeItem('mogged.t'); return true; }catch(e){ return false; } };

M.makeLocalDB = () => {
  const saved = M.deviceSave() || {uid:'dev-'+Math.random().toString(36).slice(2,10), docs:{}};
  const store = new Map(Object.entries(saved.docs||{}));
  const subs = new Set(); let pt=null;
  const persist = () => { clearTimeout(pt); pt = setTimeout(()=>{ if(!ls.set(KEY, JSON.stringify({uid:saved.uid, docs:Object.fromEntries(store), at:Date.now()}))) M.toast?.('Your device is out of storage space, so this didn\'t save.'); }, 150); };
  const notify = () => { persist(); setTimeout(()=>subs.forEach(f=>f()), 0); };
  const segs = p => p.split('/');
  const clone = o => JSON.parse(JSON.stringify(o));
  const meta = {fromCache:false, hasPendingWrites:false};
  const snap = path => { const d = store.get(path); return {id:segs(path).at(-1), exists:!!d, data:()=>d?clone(d):undefined, metadata:meta}; };
  const mergeDeep = (a,b) => { const o={...a}; for(const k in b){ const v=b[k]; o[k] = v && typeof v==='object' && !Array.isArray(v) && a[k] && typeof a[k]==='object' && !Array.isArray(a[k]) ? mergeDeep(a[k],v) : v; } return o; };
  const query = (col, f=[], ord=null, lim=1000) => {
    const run = () => { const n = segs(col).length+1; let docs = [...store.keys()].filter(k=>k.startsWith(col+'/') && segs(k).length===n).map(snap);
      for(const [fl,op,v] of f) docs = docs.filter(d=>{ const x=d.data()[fl]; return op==='=='?x===v:op==='!='?x!==v:op==='>'?x>v:op==='>='?x>=v:op==='<'?x<v:op==='<='?x<=v:op==='in'?v.includes(x):op==='array-contains'?(x||[]).includes(v):true; });
      if(ord) docs.sort((a,b)=>{ const x=a.data()[ord[0]], y=b.data()[ord[0]]; return (x>y?1:x<y?-1:0)*(ord[1]==='desc'?-1:1); });
      docs = docs.slice(0,lim); return {docs, size:docs.length, empty:!docs.length, docChanges:()=>[], metadata:meta}; };
    return { where:(a,b,c)=>query(col,[...f,[a,b,c]],ord,lim), orderBy:(a,d)=>query(col,f,[a,d||'asc'],lim), limit:n=>query(col,f,ord,n), get:async()=>run(),
      onSnapshot:(next)=>{ const fn=()=>next(run()); subs.add(fn); setTimeout(fn,0); return ()=>subs.delete(fn); } };
  };
  const doc = path => ({ id:segs(path).at(-1), path, get:async()=>snap(path),
    set:async d=>{ store.set(path, clone(d)); notify(); },
    update:async d=>{ if(!store.has(path)) throw {code:'invalid_argument', message:'Document does not exist'}; store.set(path, mergeDeep(store.get(path), clone(d))); notify(); },
    delete:async()=>{ store.delete(path); notify(); },
    acquire:async()=>({acquired:true}),
    onSnapshot:(next)=>{ const fn=()=>next(snap(path)); subs.add(fn); setTimeout(fn,0); return ()=>subs.delete(fn); },
    collection:p=>col(path+'/'+p) });
  const col = c => Object.assign(query(c), {path:c, doc:id=>doc(c+'/'+(id||M.rid())), add:async d=>{ const r=doc(c+'/'+M.rid()); await r.set(d); return r; }});
  return {db:{doc, collection:col}, uid:saved.uid, dump:()=>({uid:saved.uid, docs:Object.fromEntries(store)}), load:data=>{ store.clear(); Object.entries(data.docs||{}).forEach(([k,v])=>store.set(k,v)); notify(); }};
};

/* photos on this device: IndexedDB, shown through object URLs */
M.localBlobs = {};
const idb = () => new Promise((res,rej)=>{ const r = indexedDB.open(BKEY,1); r.onupgradeneeded=()=>r.result.createObjectStore('b'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
const tx = async (mode, fn) => { const d = await idb(); return new Promise((res,rej)=>{ const t=d.transaction('b',mode); const out=fn(t.objectStore('b')); t.oncomplete=()=>res(out?.result); t.onerror=()=>rej(t.error); }); };
M.loadLocalBlobs = async () => { try{ const d = await idb(); await new Promise(res=>{ const t=d.transaction('b','readonly'); const st=t.objectStore('b'); const c=st.openCursor(); c.onsuccess=()=>{ const cur=c.result; if(cur){ M.localBlobs[cur.key]=URL.createObjectURL(cur.value); cur.continue(); } else res(); }; c.onerror=()=>res(); }); }catch(e){} };
M.localAssets = {
  upload: async blob => { const id = 'dv'+M.rid(); try{ await tx('readwrite', s=>s.put(blob, id)); }catch(e){ throw new Error('Couldn\'t save the photo on this device.'); } M.localBlobs[id] = URL.createObjectURL(blob); return {id, url:M.localBlobs[id], sizeBytes:blob.size, contentType:blob.type}; },
  delete: async id => { try{ await tx('readwrite', s=>s.delete(id)); }catch(e){} if(M.localBlobs[id]){ URL.revokeObjectURL(M.localBlobs[id]); delete M.localBlobs[id]; } },
  list: async () => ({assets:[]}),
  get: async id => { const d = await idb(); return new Promise(res=>{ const r=d.transaction('b').objectStore('b').get(id); r.onsuccess=()=>res(r.result||null); r.onerror=()=>res(null); }); }
};
M.wipeDevice = async () => { ls.del(KEY); try{ indexedDB.deleteDatabase(BKEY); }catch(e){} };
M.saveCode = dump => btoa(unescape(encodeURIComponent(JSON.stringify({v:1, ...dump}))));
M.readCode = code => { const o = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); if(o.v!==1 || !o.docs) throw new Error('That isn\'t a MOGGED save code.'); return o; };

/* move a device save into the signed-in account (one time) */
M.migrateDevice = async () => {
  const save = M.deviceSave(); if(!save || save.migrated) return M.toast('No device save to move.');
  const lid = save.uid; const docs = save.docs||{};
  const prof = docs['profiles/'+lid] || {};
  const prefix = 'data/users/'+lid+'/'; let n=0;
  const blobMap = {};
  for(const [k,v] of Object.entries(docs)){
    if(!k.startsWith(prefix)) continue; const id = k.slice(prefix.length); if(id.includes('/')) continue;
    const d = {...v};
    if(d.photo){ if(!blobMap[d.photo]){ const b = await M.localAssets.get(d.photo); blobMap[d.photo] = b? await M.upload(b, {private:true}).catch(()=>'') : ''; } d.photo = blobMap[d.photo]; if(!d.photo) continue; }
    if(id==='ledger') continue;
    const exists = S.priv.find(x=>x.id===id);
    if(exists && ['habits','plan','workouts','wplan'].includes(id)){ if(id==='workouts') d.log=[...(exists.log||[]), ...(d.log||[])].slice(-400); else if(id==='habits'){ d.log={...(exists.log||{}), ...(d.log||{})}; d.custom=[...(exists.custom||[]), ...(d.custom||[])]; } else continue; }
    await M.myCol().doc(id).set(d); n++;
  }
  const inv = [...new Set([...(S.me.inventory||[]), ...(prof.inventory||[]).filter(id=>M.item(id) && !M.item(id).season && !M.item(id).limited)])];
  const ach = [...new Set([...(S.me.achievements||[]), ...(prof.achievements||[])])];
  M.saveMe({xp:(S.me.xp||0)+Math.min(5000, prof.xp||0), coins:(S.me.coins||0)+Math.min(2000, Math.max(0,(prof.coins||0)-250)), inventory:inv, achievements:ach, goals:S.me.goals?.length?S.me.goals:(prof.goals||[])});
  ls.set(KEY, JSON.stringify({...save, migrated:Date.now()}));
  M.toast(`Moved ${n} items from this device into your account`,'ok');
};
const S = M.S;
}
