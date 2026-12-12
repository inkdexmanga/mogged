/* MOGGED growth: invite links + rewards, install-the-app prompt, and shareable score / battle-win cards. */
{
const S = M.S, esc = M.esc, RED = '#FF3030';
const SITE = location.origin + location.pathname.replace(/index\.html$/, '');
const PER_INVITE = {coins:100, xp:50}, NEW_USER_BONUS = 100;

/* ---------- invite links ---------- */
// remember who invited this visitor (?ref=username), then tidy the address bar
try{
  const ref = new URLSearchParams(location.search).get('ref');
  const crew = new URLSearchParams(location.search).get('crew');
  if(ref && /^[A-Za-z0-9_]{3,18}$/.test(ref)) localStorage.setItem('mogged.ref', ref.toLowerCase());
  if(crew && /^c[\w-]{3,40}$/.test(crew)) localStorage.setItem('mogged.crew', crew);
  const vsq = new URLSearchParams(location.search).get('vs');
  if(vsq && /^[A-Za-z0-9_]{3,18}$/.test(vsq)) localStorage.setItem('mogged.vs', vsq.toLowerCase());
  if(ref || crew || vsq) history.replaceState(null, '', location.pathname + location.hash);
}catch(e){}
M.pendingRef = () => { try{ return localStorage.getItem('mogged.ref') || ''; }catch(e){ return ''; } };
M.clearRef = () => { try{ localStorage.removeItem('mogged.ref'); }catch(e){} };
M.inviteLink = () => SITE + '?ref=' + encodeURIComponent(S.me?.username || '');
// who invited me: look the username up, never yourself
M.resolveRef = async () => {
  const ref = M.pendingRef(); if(!ref || S.local) return null;
  try{ const s = await M.doc('usernames/' + ref).get(); const uid = s.exists && s.data().uid; return uid && uid !== S.uid ? uid : null; }catch(e){ return null; }
};
M.NEW_USER_BONUS = NEW_USER_BONUS;
M.myInvitees = () => Object.entries(S.profiles||{}).filter(([id,p]) => p.invitedBy === S.uid && p.username).map(([id]) => id);
const MILESTONES = [[3,'t-recruit'],[10,'fr-plug'],[25,'t-ambassador']];
M.claimInvites = () => {
  if(S.local || !S.me) return;
  const got = new Set(S.me.inviteClaimed || []), fresh = M.myInvitees().filter(id => !got.has(id));
  if(!fresh.length) return;
  const claimed = [...got, ...fresh], inv = [...(S.me.inventory||[])];
  const unlocked = MILESTONES.filter(([n,id]) => claimed.length >= n && !inv.includes(id)).map(([,id]) => id);
  M.saveMe({inviteClaimed: claimed, inventory: [...inv, ...unlocked]});
  M.grant(PER_INVITE.xp*fresh.length, PER_INVITE.coins*fresh.length, `${fresh.length} friend${fresh.length>1?'s':''} joined with your link`);
  unlocked.forEach(id => setTimeout(() => M.toast(`Unlocked: <b>${esc(M.item(id)?.name||'')}</b>. Equip it in Customization.`, 'ok'), 1500));
};
M.share = async ({title='MOGGED.', text='', url=M.inviteLink(), file=null} = {}) => {
  try{
    if(file && navigator.canShare?.({files:[file]})){ await navigator.share({files:[file], title, text: text + (url ? ' ' + url : '')}); return true; }
    if(!file && navigator.share){ await navigator.share({title, text, url}); return true; }
  }catch(e){ if(e.name === 'AbortError') return false; }
  if(file){ const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); M.toast('Image saved. Post it with your link.', 'ok'); }
  try{ await navigator.clipboard.writeText(url); M.toast('Link copied', 'ok'); }catch(e){}
  return true;
};
M.inviteCard = (compact) => {
  if(S.local || !S.me?.username) return '';
  const n = M.myInvitees().length, next = MILESTONES.find(([k]) => n < k);
  return `<section class="card glow invitecard" style="margin-top:16px"><div class="row between" style="align-items:flex-start"><div><h3 style="margin:0">Invite friends, get coins</h3>
    <p class="small muted" style="margin:4px 0 0"><span class="coin">${PER_INVITE.coins}</span> for every friend who joins with your link. They get <span class="coin">${NEW_USER_BONUS}</span> extra too.</p></div>
    <div class="stat" style="text-align:right"><b>${n}</b><span>joined</span></div></div>
    ${next?`<div class="small muted" style="margin-top:10px">${next[0]-n} more to unlock <b style="color:#fff">${esc(M.item(next[1])?.name||'')}</b></div><div class="bar" style="margin-top:6px"><i style="width:${Math.min(100, n/next[0]*100)}%"></i></div>`:''}
    <div class="row" style="margin-top:12px;flex-wrap:nowrap"><input readonly value="${esc(M.inviteLink())}" aria-label="Your invite link" style="flex:1;min-width:0;background:var(--s1);border:1px solid var(--line);border-radius:12px;padding:10px 12px;font-size:13px">
    <button class="btn p" data-invite>${M.ic('share')} Share</button></div></section>`;
};

/* ---------- install the app ---------- */
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; M.render?.(); });
window.addEventListener('appinstalled', () => { installEvt = null; try{ localStorage.setItem('mogged.installed','1'); }catch(e){} M.toast('MOGGED installed. Open it from your home screen.', 'ok'); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
M.installCard = () => {
  let hidden = false; try{ hidden = localStorage.getItem('mogged.installHide') === '1' || localStorage.getItem('mogged.installed') === '1'; }catch(e){}
  if(standalone() || hidden || (!installEvt && !isIOS())) return '';
  return `<section class="card" style="margin-top:16px;display:flex;gap:14px;align-items:center"><img src="icons/icon-192.png" alt="" width="52" height="52" style="border-radius:12px;flex:none">
    <div style="flex:1"><b>Get the MOGGED app</b><div class="small muted">${installEvt ? 'Full screen, faster, and on your home screen.' : 'In Safari tap Share, then "Add to Home Screen".'}</div></div>
    ${installEvt ? '<button class="btn p sm" data-install>Install</button>' : ''}<button class="btn ghost sm" data-installhide aria-label="Hide">✕</button></section>`;
};

/* ---------- share cards ---------- */
const loadImg = src => new Promise((res,rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
const cover = (ctx, img, x, y, w, h) => { const s = Math.max(w/img.width, h/img.height), sw = w/s, sh = h/s; ctx.drawImage(img, (img.width-sw)/2, (img.height-sh)/2, sw, sh, x, y, w, h); };
const rr = (ctx,x,y,w,h,r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x,y,w,h,r) : ctx.rect(x,y,w,h); };
const base = (W=1080, H=1920) => {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#3a0000'); g.addColorStop(.45,'#0b0b0b'); g.addColorStop(1,'#000'); ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
  ctx.font = '110px Anton, Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; const w = ctx.measureText('MOGGED').width; ctx.fillText('MOGGED', W/2 - 14, 190); ctx.fillStyle = RED; ctx.fillText('.', W/2 + w/2 + 4, 190);
  return {c, ctx, W, H};
};
const footer = (ctx, W, H) => {
  ctx.textAlign = 'center'; ctx.fillStyle = RED; rr(ctx, W/2-360, H-250, 720, 120, 60); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '800 46px Inter, sans-serif'; ctx.fillText('Get rated free', W/2, H-176);
  ctx.fillStyle = '#bbb'; ctx.font = '600 34px Inter, sans-serif'; ctx.fillText(M.inviteLink().replace(/^https?:\/\//,''), W/2, H-70);
};
const toFile = (c, name) => new Promise(r => c.toBlob(b => r(new File([b], name, {type:'image/jpeg'})), 'image/jpeg', .9));
const shareSheet = async (file, text, title) => {
  const box = M.modal(`<div class="row between"><h2 style="margin:0">${esc(title)}</h2><button class="btn sm" data-close>Close</button></div>
    <img src="${URL.createObjectURL(file)}" alt="${esc(title)}" style="height:min(58vh,520px);margin:12px auto;border-radius:12px">
    <div class="row" style="justify-content:center"><button class="btn p" id="shx">${M.ic('share')} Share</button><button class="btn" id="shs">Post to story</button></div>
    <p class="small muted" style="text-align:center;margin-top:8px">Your invite link is on the card, so friends who join get you coins.</p>`);
  box.querySelector('#shx').onclick = () => M.share({file, text});
  box.querySelector('#shs').onclick = async () => { try{ const img = await M.upload(file); await M.col('stories').add({uid:S.uid, img, text:'', bg:'', kind:'photo', vis:'public', at:Date.now()}); M.close(); M.grant(15,10,'Posted to your story'); }catch(e){ M.toast(esc(e.message||'Couldn\'t post')); } };
};
M.shareScore = async (r, photoUrl) => {
  if(S.local) return M.toast('Sign in to share.');
  await document.fonts?.ready; const {c, ctx, W, H} = base();
  if(photoUrl){ try{ const img = await loadImg(photoUrl); ctx.save(); rr(ctx, W/2-300, 280, 600, 750, 40); ctx.clip(); cover(ctx, img, W/2-300, 280, 600, 750); ctx.restore(); ctx.strokeStyle = RED; ctx.lineWidth = 6; rr(ctx, W/2-300, 280, 600, 750, 40); ctx.stroke(); }catch(e){} }
  ctx.textAlign = 'center'; ctx.fillStyle = '#aaa'; ctx.font = '700 40px Inter, sans-serif'; ctx.fillText('MY MOG SCORE', W/2, 1110);
  ctx.fillStyle = '#fff'; ctx.font = '260px Anton, Impact, sans-serif'; ctx.fillText(M.fmt(r.overall), W/2, 1370);
  ctx.fillStyle = RED; ctx.font = '800 40px Inter, sans-serif'; ctx.fillText((r.strongest||[]).slice(0,3).map(k => M.catName(k).toUpperCase()).join('  ·  '), W/2, 1450);
  ctx.fillStyle = '#ddd'; ctx.font = '600 40px Inter, sans-serif'; ctx.fillText(`@${S.me.username}`, W/2, 1530);
  footer(ctx, W, H);
  shareSheet(await toFile(c, 'mogged-score.jpg'), `I got a ${M.fmt(r.overall)} on MOGGED. What's yours?`, 'Share your score');
};
M.shareWin = async (b) => {
  if(S.local) return M.toast('Sign in to share.');
  await document.fonts?.ready; const {c, ctx, W, H} = base(); const r = b.result||{};
  const me = b.p1 === S.uid ? 'a' : 'b', opp = b.p1 === S.uid ? b.p2 : b.p1;
  const mine = r[me]?.total, theirs = r[me==='a'?'b':'a']?.total;
  ctx.textAlign = 'center'; ctx.fillStyle = RED; ctx.font = '240px Anton, Impact, sans-serif'; ctx.fillText('MOGGED', W/2, 640);
  ctx.fillStyle = '#fff'; ctx.font = '800 54px Inter, sans-serif'; ctx.fillText(`@${S.me.username} won a Mog Battle`, W/2, 780);
  ctx.fillStyle = '#aaa'; ctx.font = '600 44px Inter, sans-serif'; ctx.fillText(`vs @${M.name(opp)}`, W/2, 860);
  if(mine && theirs){ ctx.fillStyle = '#fff'; ctx.font = '200px Anton, Impact, sans-serif'; ctx.fillText(M.fmt(mine), W/2 - 220, 1200); ctx.fillStyle = '#666'; ctx.fillText(M.fmt(theirs), W/2 + 220, 1200); ctx.fillStyle = RED; ctx.font = '80px Anton, Impact, sans-serif'; ctx.fillText('VS', W/2, 1160); }
  ctx.fillStyle = '#ddd'; ctx.font = '700 46px Inter, sans-serif'; ctx.fillText(`Rating ${S.me.mmr||1000}  ·  ${S.me.wins||0} wins`, W/2, 1400);
  footer(ctx, W, H);
  shareSheet(await toFile(c, 'mogged-win.jpg'), 'I just won a Mog Battle on MOGGED. Think you can beat me?', 'Share your win');
};

document.addEventListener('click', async e => {
  if(e.target.closest('[data-invite]')) M.share({text:'Get your face rated, glow up and battle me on MOGGED. Join with my link for 100 bonus coins:'});
  if(e.target.closest('[data-install]') && installEvt){ installEvt.prompt(); const ch = await installEvt.userChoice.catch(()=>null); installEvt = null; M.render(); }
  if(e.target.closest('[data-installhide]')){ try{ localStorage.setItem('mogged.installHide','1'); }catch(err){} M.render(); }
});
}
