/* MOGGED phone notifications: subscribe this device, and ask the server to push whenever we create a notification or send a message. */
{
const S = M.S, esc = M.esc;
M.pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!M.fn;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
M.pushState = () => !M.pushSupported() ? (isIOS && !standalone() ? 'ios-install' : 'unsupported') : Notification.permission === 'denied' ? 'blocked' : (S.pushOn ? 'on' : 'off');
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const ref = () => M.doc('data/users/' + S.uid + '/push');
async function current(){ try{ const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); }catch(e){ return null; } }
M.checkPush = async () => { if(!M.pushSupported() || S.local || !S.uid) return; const sub = await current(); S.pushOn = !!sub && Notification.permission === 'granted'; };
M.enablePush = async () => {
  if(S.local) return M.toast('Sign in to get notifications.');
  const st = M.pushState();
  if(st === 'ios-install') return M.toast('On iPhone, add MOGGED to your Home Screen first (Share → Add to Home Screen), then turn on notifications from the app.');
  if(st === 'unsupported') return M.toast('This browser can\'t do notifications.');
  if(st === 'blocked') return M.toast('Notifications are blocked for this site. Allow them in your browser\'s site settings, then try again.');
  const perm = await Notification.requestPermission(); if(perm !== 'granted') return M.toast('Notifications stay off.');
  try{
    const {publicKey} = await M.fn('push', null, 'GET');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:b64u(publicKey)});
    const s = await ref().get().catch(()=>null); const old = s?.exists ? (s.data().subs||[]) : [];
    const subs = [...old.filter(x => x.endpoint !== sub.endpoint), sub.toJSON()].slice(-5);
    await M.write(() => ref().set({subs, tz:new Date().getTimezoneOffset(), remind:true, at:Date.now()}), 'turn on notifications');
    S.pushOn = true; M.toast('Notifications on. You\'ll hear about battles, messages and your streak.', 'ok'); M.render();
  }catch(e){ M.toast('Couldn\'t turn on notifications: ' + esc(e.message||'')); }
};
M.disablePush = async () => {
  const sub = await current(); if(sub){ await sub.unsubscribe().catch(()=>{}); const s = await ref().get().catch(()=>null); if(s?.exists) await ref().set({...s.data(), subs:(s.data().subs||[]).filter(x => x.endpoint !== sub.endpoint)}).catch(()=>{}); }
  S.pushOn = false; M.toast('Notifications off on this device.', 'ok'); M.render();
};
// fire-and-forget: the server checks the notification/message really exists before pushing
M.pushFor = (to, kind) => { if(S.local || !M.fn || !to || to === S.uid) return; M.fn('push', {to, kind}).catch(()=>{}); };
const rawNotify = M.notify;
M.notify = (to, text, link) => { const r = rawNotify(to, text, link); setTimeout(() => M.pushFor(to, 'note'), 1200); return r; };
M.pushCard = () => {
  if(S.local || S.pushOn || !M.pushSupported() && !isIOS) return '';
  let hide = false; try{ hide = localStorage.getItem('mogged.pushHide') === '1'; }catch(e){} if(hide) return '';
  return `<section class="card" style="margin-top:16px;display:flex;gap:14px;align-items:center"><span class="red" style="width:34px;flex:none">${M.ic('bell')}</span>
    <div style="flex:1"><b>Turn on notifications</b><div class="small muted">Know when you're challenged, when battles finish, and before your streak ends.</div></div>
    <button class="btn p sm" data-pushon>Turn on</button><button class="btn ghost sm" data-pushhide aria-label="Hide">✕</button></section>`;
};
M.pushSettings = () => {
  const st = M.pushState();
  return `<div class="row between"><div><b>Phone notifications</b><div class="small muted">${st==='on'?'On for this device.':st==='blocked'?'Blocked in your browser settings.':st==='ios-install'?'On iPhone, add MOGGED to your Home Screen first.':st==='unsupported'?'Not available in this browser.':'Off.'}</div></div>
    ${st==='on'?'<button class="btn sm" data-pushoff>Turn off</button>':st==='off'?'<button class="btn p sm" data-pushon>Turn on</button>':''}</div>`;
};
document.addEventListener('click', e => {
  if(e.target.closest('[data-pushon]')) M.enablePush();
  if(e.target.closest('[data-pushoff]')) M.disablePush();
  if(e.target.closest('[data-pushhide]')){ try{ localStorage.setItem('mogged.pushHide','1'); }catch(err){} M.render(); }
});
}
