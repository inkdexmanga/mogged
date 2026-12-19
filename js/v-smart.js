/* MOGGED smart layer: "someone passed you" alerts, crew group chat, weekly glow-up report. */
{
const S = M.S, esc = M.esc, DAY = 864e5;
const ls = { get(k, d){ try{ return JSON.parse(localStorage.getItem('mogged.'+k)) ?? d; }catch(e){ return d; } }, set(k, v){ try{ localStorage.setItem('mogged.'+k, JSON.stringify(v)); }catch(e){} } };

/* ---------- 1. "X just passed you" ----------
   When your ranked rating or XP goes up, the people you're connected to (you follow them, they follow you,
   or they're in your crew) whom you just overtook get one notification. Each person hears it at most once a day. */
const connected = () => {
  const set = new Set();
  for(const f of S.follows||[]){ if(f.a===S.uid) set.add(f.b); if(f.b===S.uid) set.add(f.a); }
  const c = M.crewOf?.(S.uid); if(c) M.crewMembers(c).forEach(u => set.add(u));
  set.delete(S.uid); return [...set].filter(u => S.profiles?.[u]?.username && !M.blocked?.(u));
};
const passed = (before, patch) => {
  if(S.local || !S.me?.username) return;
  const sent = ls.get('passed', {}), today = M.today(), out = [];
  const check = (key, label, link, fmt) => {
    if(patch[key] == null || patch[key] <= before[key]) return;
    for(const u of connected()){
      const v = M.P(u)?.[key] ?? (key==='mmr'?1000:0);
      if(v > before[key] && v < patch[key] && sent[u+key] !== today && out.length < 5){ sent[u+key] = today; out.push(u);
        M.notify(u, `${S.me.username} just passed you in ${label} (${fmt(patch[key])} vs your ${fmt(v)}). Take it back.`, link); }
    }
  };
  check('mmr', 'ranked', 'battles', n => M.int(n));
  check('xp', 'XP', 'leaderboards', n => M.int(n) + ' XP');
  for(const k in sent) if(sent[k] !== today) delete sent[k];
  ls.set('passed', sent);
};
const rawSave = M.saveMe;
M.saveMe = patch => { const before = {mmr:S.me?.mmr||1000, xp:S.me?.xp||0}; const r = rawSave(patch); try{ passed(before, patch||{}); }catch(e){ console.warn(e); } return r; };

/* ---------- 2. crew group chat ----------
   Messages live in crewchat/{id} = {crew, uid, text, at}. The database only lets crew members read or post. */
const CC = {crew:null, off:null, list:[]};
M.crewChatSub = () => {
  if(S.local || !S.uid) return;
  const c = M.crewOf?.(S.uid), id = c?.id || null;
  if(id === CC.crew) return;
  CC.off?.(); CC.off = null; CC.list = []; CC.crew = id;
  if(!id) return;
  CC.off = M.col('crewchat').where('crew','==',id).orderBy('at','desc').limit(150).onSnapshot(s => {
    CC.list = s.docs.map(d => ({id:d.id, ...d.data()})).filter(m => m.crew === id && !M.blocked?.(m.uid)).reverse();
    // chat open: update just the messages so typing isn't interrupted
    const box = document.querySelector('#ccm'), c = M.crewOf?.(S.uid);
    if(box && c){ const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80; box.innerHTML = msgsHTML(); wireMsgs(box); if(near) box.scrollTop = box.scrollHeight; markRead(c); }
    else M.changed('cchat');
  }, e => console.warn('crewchat', e));
};
M.crewUnread = () => { M.crewChatSub(); const c = M.crewOf?.(S.uid); if(!c || CC.crew !== c.id) return 0; const seen = ls.get('cc.'+c.id, 0); return CC.list.filter(m => m.at > seen && m.uid !== S.uid).length; };
M.crewChatHTML = crew => {
  if(S.local || M.crewOf?.(S.uid)?.id !== crew.id) return '';
  M.crewChatSub();
  return `<div class="sec" id="cchat"><h2>Crew chat</h2><span class="small muted">Only [${esc(crew.tag)}] members can see this</span></div>
  <div class="card cchat"><div class="ccmsgs" id="ccm">${msgsHTML()}</div>
    <div class="ccin"><textarea id="cct" maxlength="500" rows="1" placeholder="Message your crew"></textarea><button class="btn p" id="ccs">Send</button></div></div>`;
};
const markRead = c => { if(CC.list.length) ls.set('cc.'+c.id, CC.list.at(-1).at); };
const wireMsgs = root => {
  root.querySelectorAll('[data-ccd]').forEach(x => x.onclick = async () => { if(await M.ask('Delete this message?', '', 'Delete')) M.doc('crewchat/'+x.dataset.ccd).delete().catch(()=>{}); });
  root.querySelectorAll('[data-ccr]').forEach(x => x.oncontextmenu = e => { e.preventDefault(); const m = CC.list.find(y => y.id === x.dataset.ccr); if(m) M.report('cc', m.id, m.uid); });
};
function msgsHTML(){
  const ms = CC.list.slice(-80);
  return ms.length ? ms.map((m,i) => { const mine = m.uid === S.uid, same = i && ms[i-1].uid === m.uid && m.at - ms[i-1].at < 5*60e3, showT = !i || m.at - ms[i-1].at > 30*60e3;
      return `${showT?`<div class="cctime">${new Date(m.at).toLocaleString([], {weekday:'short',hour:'numeric',minute:'2-digit'})}</div>`:''}<div class="ccrow ${mine?'mine':''}">${!mine&&!same?M.av(m.uid,28):'<span class="ccsp"></span>'}<div>${!mine&&!same?`<div class="ccname">${esc(M.name(m.uid))}</div>`:''}<div class="ccb" ${mine?'':`data-ccr="${esc(m.id)}"`}>${esc(m.text)}</div></div>${mine?`<button class="ccdel" data-ccd="${esc(m.id)}" aria-label="Delete message">×</button>`:''}</div>`; }).join('')
    : `<div class="empty" style="margin:auto">No messages yet. Say what your crew is working on this week.</div>`;
}
M.crewChatWire = (v, crew) => {
  const box = v.querySelector('#ccm'); if(!box) return;
  box.scrollTop = box.scrollHeight;
  markRead(crew); wireMsgs(box);
  const t = v.querySelector('#cct'), b = v.querySelector('#ccs');
  const send = async () => {
    const text = t.value.trim().slice(0, 500); if(!text || b.disabled) return;
    const last = CC.list.at(-1); b.disabled = true;
    try{
      await M.col('crewchat').add({crew:crew.id, uid:S.uid, text, at:Date.now()});
      t.value = '';
      // ping the crew only when the chat was quiet, so a busy chat doesn't spam everyone
      if(!last || Date.now() - last.at > 20*60e3) M.crewMembers(crew).filter(u => u !== S.uid).forEach(u => M.notify(u, `💬 ${S.me.username} in [${crew.tag}]: ${text.slice(0,80)}`, 'crews'));
    }catch(e){ M.toast('Couldn\'t send: ' + esc(e.message||'try again')); }
    b.disabled = false; t.focus();
  };
  b.onclick = send;
  t.onkeydown = e => { if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); send(); } };
};

/* ---------- 3. weekly glow-up report ----------
   The first time you open MOGGED in a new week, last week's numbers are frozen into your profile (wk/lastWk),
   and Home shows the report until you've seen it. */
const wkStats = (from, to) => {
  const inR = t => t >= from && t < to;
  const pr = S.priv || [];
  const an = pr.filter(x => x.kind==='analysis').sort((a,b) => a.at-b.at);
  const anW = an.filter(x => inR(x.at)), before = an.filter(x => x.at < from).at(-1);
  const startScore = before?.overall ?? anW[0]?.overall, endScore = anW.at(-1)?.overall;
  const bt = (S.data.battles||[]).filter(b => (b.p1===S.uid||b.p2===S.uid) && b.status==='done' && inR(b.judgedAt||b.at||0));
  const won = bt.filter(b => b.result?.winner === (b.p1===S.uid?'p1':'p2')).length;
  const wlog = (pr.find(x => x.id==='workouts')?.log||[]).filter(l => inR(l.at));
  return {
    checkins: pr.filter(x => x.kind==='checkin' && inR(x.at)).length,
    scans: anW.length, score: endScore ?? null, scoreDelta: endScore!=null && startScore!=null && anW.length && (before || anW.length>1) ? Math.round((endScore-startScore)*10)/10 : null,
    battles: bt.length, won,
    workouts: wlog.length, mins: wlog.reduce((n,l) => n+(l.mins||0), 0),
    shorts: (S.data.videos||[]).filter(x => x.uid===S.uid && inR(x.at)).length,
    followers: (S.follows||[]).filter(f => f.b===S.uid && inR(f.at||0)).length
  };
};
const mondayOf = (d=new Date()) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay()+6)%7)); return x.getTime(); };
M.weekRollover = () => {
  if(!S.me?.username) return;
  const start = mondayOf(), wk = S.me.wk;
  if(wk?.start === start) return;
  const patch = {wk:{start, xp:S.me.xp||0, coins:S.me.earned||0, mmr:S.me.mmr||1000, streak:S.me.loginStreak||0}};
  if(wk?.start && start - wk.start <= 7*DAY + 3600e3){ // only report a week we actually saw begin
    const st = wkStats(wk.start, start);
    patch.lastWk = {start:wk.start, xp:Math.max(0,(S.me.xp||0)-(wk.xp||0)), coins:Math.max(0,(S.me.earned||0)-(wk.coins||0)), mmr:(S.me.mmr||1000)-(wk.mmr||1000), streak:S.me.loginStreak||0, ...st, seen:false};
  }
  M.saveMe(patch);
};
const grade = r => { const pts = Math.min(r.checkins,3)*2 + Math.min(r.workouts,5)*2 + Math.min(r.scans,2) + Math.min(r.battles,5) + (r.streak>=7?3:r.streak>=3?1:0) + (r.xp>=300?2:r.xp>=100?1:0);
  return pts>=16?['S','Locked in. That was a mogger week.']:pts>=11?['A','Strong week. Keep the streak alive.']:pts>=6?['B','Solid start. One more check-in next week moves you up.']:pts>=2?['C','A slow week. Pick one habit and hit it every day.']:['D','You were barely here. This week is a fresh start.']; };
M.weekCard = () => {
  const r = S.me?.lastWk; if(!r || r.seen || Date.now() - mondayOf() > 4*DAY) return '';
  const [g] = grade(r);
  return `<button class="card wkcard" id="wkopen"><div class="wkg g${g}">${g}</div><div style="flex:1;text-align:left"><b>Your weekly glow-up report</b><div class="small muted">${M.int(r.xp)} XP · ${r.checkins} check-in${r.checkins===1?'':'s'} · ${r.won}/${r.battles} battles won</div></div><span class="pill red">New</span></button>`;
};
M.weekReport = () => {
  const r = S.me?.lastWk; if(!r) return M.toast('Your first weekly report shows up next Monday.');
  const [g, line] = grade(r), end = new Date(r.start + 6*DAY);
  const fmt = d => d.toLocaleDateString([], {month:'short', day:'numeric'});
  const tile = (n, l, hi) => `<div class="wkt${hi?' hi':''}"><b>${n}</b><span>${l}</span></div>`;
  const tips = [];
  if(!r.checkins) tips.push(['Do one check-in', 'Same spot, same light. It\'s how your timelapse gets made.', 'checkin']);
  if(r.workouts < 3) tips.push(['Hit 3 workouts', 'Your blueprint has a plan ready.', 'workouts']);
  if(!r.battles) tips.push(['Win a Mog Battle', 'Ranked battles move your rating and your crew.', 'battles']);
  if(r.streak < 3) tips.push(['Build a 3-day streak', 'Open MOGGED once a day for daily rewards.', 'home']);
  const box = M.modal(`<div class="wkrep"><span class="small muted">${fmt(new Date(r.start))} – ${fmt(end)}</span><h2 style="margin:4px 0 14px">Your week in MOGGED<span class="red">.</span></h2>
    <div class="row" style="gap:16px;align-items:center;flex-wrap:nowrap"><div class="wkg big g${g}">${g}</div><p style="margin:0">${esc(line)}</p></div>
    <div class="wkgrid">${tile('+'+M.int(r.xp), 'XP earned', r.xp>=200)}${tile(r.checkins, 'check-ins', r.checkins>0)}${tile(r.workouts, 'workouts'+(r.mins?` · ${r.mins} min`:''), r.workouts>=3)}
      ${tile(`${r.won}/${r.battles}`, 'battles won', r.won>0)}${tile((r.mmr>=0?'+':'')+r.mmr, 'ranked rating', r.mmr>0)}${tile('🔥 '+r.streak, 'day streak', r.streak>=7)}
      ${r.score!=null?tile(r.score.toFixed(1)+(r.scoreDelta?` <small class="${r.scoreDelta>0?'ok':'red'}">${r.scoreDelta>0?'+':''}${r.scoreDelta}</small>`:''), 'latest face score', r.scoreDelta>0):tile(r.scans,'face scans')}
      ${tile('+'+M.int(r.coins), 'coins earned')}${tile('+'+r.followers, 'new followers', r.followers>0)}</div>
    ${tips.length?`<h3 style="margin:16px 0 8px">This week's moves</h3><div class="list">${tips.slice(0,3).map(([t,d,l])=>`<a class="li" href="#${l}" data-close><div style="flex:1"><b>${t}</b><div class="small muted">${d}</div></div><span>→</span></a>`).join('')}</div>`:`<p class="ok" style="margin-top:14px">You hit everything. Do it again.</p>`}
    <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn p" data-close>Let's go</button></div></div>`);
  if(!r.seen) M.saveMe({lastWk:{...r, seen:true}});
  return box;
};
document.addEventListener('click', e => { if(e.target.closest('#wkopen')){ e.preventDefault(); M.weekReport(); } });
}

/* ---------- 4. Today: one checklist built from your own plan ----------
   Tap a row to tick it. It writes the same habit log as Glow-Up › Habits and counts toward daily challenges. */
{
const S = M.S, esc = M.esc;
const brief = arr => (arr||[]).slice(0,3).map(x => String(x).split(/[.(:—–-]/)[0].trim()).filter(Boolean).join(' · ');
M.todayList = () => {
  const b = S.priv?.find(x => x.id==='blueprint'), r = b?.routine || {};
  const due = M.ciDue?.(), h = M.habitsDoc ? M.habitsDoc() : {log:{}}, done = new Set(h.log?.[M.today()]||[]);
  const hr = new Date().getHours();
  const items = [
    ['am', '☀️', 'Morning routine', brief(r.am) || 'Cleanser · moisturizer · SPF'],
    ['train', '💪', 'Workout', (b?.programs?.length && M.prog?.(b.programs[0])?.name) || 'Any session from your plan', 'workouts'],
    ['water', '💧', 'Drink 2L of water', ''],
    ['pm', '🌙', 'Night routine', brief(r.pm) || 'Cleanser · moisturizer'],
    ['sleep', '😴', '7+ hours of sleep', hr < 12 ? 'Did you get it last night?' : ''],
  ];
  // night routine first after 6pm
  if(hr >= 18) items.splice(0, 0, items.splice(3, 1)[0]);
  const n = items.filter(i => done.has(i[0])).length;
  return `<section class="card today"><div class="row between" style="flex-wrap:nowrap"><div><h3 style="margin:0">Today</h3><div class="small muted">${n===items.length?'All done. Nice.':`${n} of ${items.length} done · tap to tick`}</div></div><span class="ring2" style="--p:${n/items.length*100}%">${n}/${items.length}</span></div>
    ${due?.due && !due.first ? `<a class="trow due" href="#glowup/add"><span class="tck">📸</span><div><b>Progress check-in</b><div class="small muted">Due today · keeps your streak</div></div><span class="pill red">Due</span></a>` : ''}
    ${items.map(([id, ic, l, sub, link]) => `<button class="trow ${done.has(id)?'on':''}" data-td="${id}"><span class="tck">${done.has(id)?M.ic('check'):ic}</span><div><b>${esc(l)}</b>${sub?`<div class="small muted">${esc(sub)}</div>`:''}</div>${link&&!done.has(id)?`<span class="small red" data-tdgo="${link}">Start →</span>`:''}</button>`).join('')}
  </section>`;
};
document.addEventListener('click', e => {
  const go = e.target.closest('[data-tdgo]'); if(go){ e.preventDefault(); e.stopPropagation(); M.go(go.dataset.tdgo); return; }
  const r = e.target.closest('[data-td]'); if(!r) return;
  r.classList.toggle('on'); M.toggleHabit(r.dataset.td);
});
}
