/* MOGGED arena: daily streaks + streak freezes, live online count, weekly 8-player tournaments, and the public battle feed with crowd votes. */
{
const S = M.S, esc = M.esc;
const DAY = 864e5;

/* ---------- streaks ---------- */
const FREEZE_PRICE = 120, FREEZE_MAX = 3;
const STREAK_MILES = [[7, 100, ''], [30, 500, 't-unstoppable'], [100, 2000, 'fr-inferno']];
// called by the daily reward: a freeze covers missed days so the streak survives
M.streakAfterGap = (lastDay, prevStreak) => {
  const days = Math.round((new Date(M.today()) - new Date(lastDay)) / DAY);
  if(days <= 1) return {streak: prevStreak + 1, used: 0};
  const missed = days - 1, have = S.me.freezes || 0;
  return missed <= have ? {streak: prevStreak + 1, used: missed} : {streak: 1, used: 0};
};
M.streakMilestone = streak => {
  const hit = STREAK_MILES.find(([n]) => n === streak); if(!hit) return;
  const [n, coins, item] = hit, inv = S.me.inventory || [];
  if(item && !inv.includes(item)) M.saveMe({inventory: [...inv, item]});
  setTimeout(() => { M.grant(50, coins, `${n}-day streak`); if(item) M.toast(`Unlocked: <b>${esc(M.item(item)?.name||'')}</b>`, 'ok'); }, 1200);
};
M.streakChip = () => {
  const s = S.me?.loginStreak || 0; if(!s) return '';
  return `<button class="streakchip" data-streak title="Daily streak"><span class="fire">${M.ic('fire')}</span>${s}</button>`;
};
M.openStreak = () => {
  const s = S.me.loginStreak || 0, f = S.me.freezes || 0, next = STREAK_MILES.find(([n]) => n > s);
  const box = M.modal(`<div style="text-align:center"><div class="bigfire">${M.ic('fire')}</div><h1 style="margin:6px 0 0">${s}-day streak</h1>
    <p class="muted">Open MOGGED every day to keep it. Best: ${S.me.bestLogin||s} days.</p>
    ${next?`<p class="small">Next reward at <b>${next[0]} days</b>: <span class="coin">${next[1]}</span>${next[2]?` + <b>${esc(M.item(next[2])?.name||'')}</b>`:''}</p>`:''}
    <div class="card" style="text-align:left;margin:14px 0"><div class="row between"><div><b>Streak freezes: ${f}/${FREEZE_MAX}</b><div class="small muted">Each one saves your streak for a missed day.</div></div>
      <button class="btn p sm" id="buyfz" ${f>=FREEZE_MAX||(S.me.coins||0)<FREEZE_PRICE?'disabled':''}>Buy <span class="coin">${FREEZE_PRICE}</span></button></div></div>
    <button class="btn" data-close>Close</button></div>`);
  box.querySelector('#buyfz').onclick = async () => { if(await M.spend(FREEZE_PRICE, 'Streak freeze')){ M.saveMe({freezes: Math.min(FREEZE_MAX, (S.me.freezes||0) + 1)}); M.close(); M.toast('Streak freeze ready', 'ok'); } };
};

/* ---------- who's online ---------- */
M.onlineNow = () => {
  const now = Date.now();
  const online = Object.entries(S.profiles||{}).filter(([id,p]) => p.username && now - (p.lastSeen||0) < 5*60e3 && !M.banned?.(id)).length;
  const searching = (S.data.battles||[]).filter(b => b.status === 'open' && now - b.at < 30*60e3).length;
  return {online: Math.max(online, S.uid ? 1 : 0), searching};
};
M.onlineBar = () => {
  if(S.local) return '';
  const {online, searching} = M.onlineNow();
  return `<a class="onlinebar" href="#battles"><span class="dot"></span><b>${M.int(online)}</b> online now${searching?` · <b>${searching}</b> looking for a battle`:''}<span class="red" style="margin-left:auto">Battle →</span></a>`;
};

/* ---------- weekly tournaments ---------- */
// every week, players who join are grouped 8 at a time (first come, first served). Each bracket plays
// quarterfinals, semis and a final as normal battles. Everything is worked out from the join list and the
// battle results, so every device shows the same bracket.
const weekId = (d=new Date()) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay()||7; t.setUTCDate(t.getUTCDate()+4-day); const y0 = new Date(Date.UTC(t.getUTCFullYear(),0,1)); return `${t.getUTCFullYear()}w${String(Math.ceil(((t-y0)/DAY+1)/7)).padStart(2,'0')}`; };
M.weekId = weekId;
const ROUND_HOURS = 24, PRIZE = {coins: 600, xp: 200, item: 't-weekly'};
const entries = wk => (S.data.tentries||[]).filter(e => e.wk === wk && !M.banned?.(e.uid)).sort((a,b) => a.at - b.at || (a.uid < b.uid ? -1 : 1));
const brackets = wk => { const es = entries(wk), out = []; for(let i=0; i+8 <= es.length; i+=8) out.push(es.slice(i, i+8)); return {full: out, waiting: es.slice(out.length*8)}; };
const matchId = (wk, k, r, m) => `t-${wk}-${k}-r${r}-m${m}`;
const battleOf = id => (S.data.battles||[]).find(b => b.id === id);
// who advances from one match
function decide(pair, id, openedAt){
  const [a, b] = pair; if(!a || !b) return {winner: a || b || null, done: !!(a || b)};
  const bt = battleOf(id), seedWin = a.at <= b.at ? a.uid : b.uid;
  if(bt?.status === 'done'){ const w = bt.result?.winner; if(w === 'draw'){ return {winner: seedWin, done:true, note:'draw, higher seed advances'}; } return {winner: bt[w] || seedWin, done:true}; }
  if(bt?.status === 'void'){ const ra = bt.result?.a, rb = bt.result?.b; const okA = ra?.eligible && ra.quality >= 4.5, okB = rb?.eligible && rb.quality >= 4.5;
    return {winner: okA && !okB ? bt.p1 : okB && !okA ? bt.p2 : seedWin, done:true, note:'photo rule'}; }
  if(openedAt && Date.now() - openedAt > ROUND_HOURS*36e5){   // time's up: whoever showed up advances
    if(bt?.p1Photo) return {winner: bt.p1, done:true, note:'opponent didn\'t play'};
    return {winner: seedWin, done:true, note:'nobody played, higher seed advances'};
  }
  return {winner:null, done:false, battle:bt};
}
M.bracket = (wk, k, players) => {
  const rounds = []; let field = players.map(p => p), opened = players[players.length-1].at;
  for(let r = 0; r < 3; r++){
    const matches = []; let allDone = true, lastEnd = opened;
    for(let m = 0; m < field.length/2; m++){
      const pair = [field[m*2], field[m*2+1]], id = matchId(wk, k, r, m), d = decide(pair, id, opened);
      const bt = battleOf(id); if(bt?.judgedAt) lastEnd = Math.max(lastEnd, bt.judgedAt);
      matches.push({pair, id, ...d}); if(!d.done) allDone = false;
    }
    rounds.push({matches, opened});
    if(!allDone) break;
    field = matches.map(x => (field.find(p => p?.uid === x.winner)) || null);
    opened = Math.max(lastEnd, opened); if(field.length === 1) break;
  }
  const final = rounds[2]?.matches[0];
  return {rounds, champion: final?.done ? final.winner : null};
};
async function joinTourney(){
  if(!S.me.adult || !S.me.battleOptIn) return M.go('battles');
  const wk = weekId(); if(entries(wk).some(e => e.uid === S.uid)) return;
  await M.write(() => M.doc(`tentries/${wk}__${S.uid}`).set({wk, uid:S.uid, at:Date.now()}), 'join the tournament');
  M.toast('You\'re in this week\'s tournament. Matches start when 8 players join.', 'ok');
}
async function playMatch(id, pair){
  const bt = battleOf(id), me = S.uid, opp = pair.find(p => p.uid !== me)?.uid;
  if(!bt){   // first player to show up creates the match with their photo
    const photo = await M._bt.submitPhoto('Your tournament photo'); if(!photo) return;
    await M.write(() => M.doc('battles/' + id).set({mode:'casual', kind:'tourney', status:'challenge', p1:me, target:opp, p1Photo:photo.id, at:Date.now(), claimed:{}}), 'enter your match');
    M.notify(opp, `${S.me.username} is waiting for you in the tournament`, 'battles'); M.toast('Photo in. Your opponent has 24 hours to answer.', 'ok');
  } else if(bt.status === 'challenge' && bt.target === me){ await M._bt.accept(bt); }
  else if(bt.status === 'judging'){ await M._bt.judge(id); }
}
M.claimTourney = () => {
  if(S.local || !S.me) return;
  const got = new Set(S.me.tourneyWins || []);
  for(const wk of [...new Set((S.data.tentries||[]).map(e => e.wk))]){
    brackets(wk).full.forEach((pl, k) => { const key = `${wk}-${k}`; if(got.has(key)) return; const br = M.bracket(wk, k, pl);
      if(br.champion === S.uid){ got.add(key); const inv = S.me.inventory || []; M.saveMe({tourneyWins:[...got], inventory: inv.includes(PRIZE.item) ? inv : [...inv, PRIZE.item]}); M.grant(PRIZE.xp, PRIZE.coins, 'Tournament champion'); M.toast('You won the weekly tournament. <b>Weekly Champion</b> title unlocked.', 'ok'); } });
  }
};
M.tourneyCard = () => {
  if(S.local || !S.me?.adult || !S.me.battleOptIn) return '';
  const wk = weekId(), {full, waiting} = brackets(wk), mineK = full.findIndex(pl => pl.some(p => p.uid === S.uid));
  const inWaiting = waiting.some(e => e.uid === S.uid);
  const nm = p => p ? `${M.av(p.uid, 26)}<span class="${p.uid===S.uid?'red':''}">${esc(M.name(p.uid))}</span>` : '<span class="muted">TBD</span>';
  let body = '';
  if(mineK >= 0){
    const br = M.bracket(wk, mineK, full[mineK]), names = ['Quarterfinals','Semifinals','Final'];
    body = `<div class="bracket">${br.rounds.map((r, ri) => `<div><div class="small muted" style="margin-bottom:6px">${names[ri]}</div>${r.matches.map(x => { const mine = x.pair.some(p => p?.uid === S.uid), bt = battleOf(x.id);
      const can = mine && !x.done && (!bt || (bt.status==='challenge' && bt.target===S.uid) || bt.status==='judging');
      return `<div class="bm ${mine?'mine':''}">${x.pair.map(p => `<div class="row ${x.done && x.winner===p?.uid?'win':''}" style="gap:6px">${nm(p)}</div>`).join('')}
        ${x.done ? (bt ? `<a class="small" href="#battles" data-b="${esc(x.id)}">${x.note?esc(x.note):'View battle'}</a>` : `<span class="small muted">${esc(x.note||'')}</span>`) : can ? `<button class="btn p sm" data-tplay="${esc(x.id)}">${bt?'Answer':'Play'} your match</button>` : mine && bt ? '<span class="small muted">Waiting for opponent…</span>' : ''}</div>`; }).join('')}</div>`).join('')}</div>
      ${br.champion?`<div class="note ok" style="margin-top:10px">Champion: <b>${esc(M.name(br.champion))}</b></div>`:''}`;
  } else if(inWaiting){
    body = `<p class="small">You're in. <b>${waiting.length}/8</b> players joined, and the bracket starts when it fills.</p><div class="row">${waiting.map(e=>M.av(e.uid,30)).join('')}</div>`;
  } else {
    body = `<p class="small muted">8 players, 3 rounds, one champion every week. Winner gets <span class="coin">${PRIZE.coins}</span> and the <b>Weekly Champion</b> title. ${waiting.length?`${waiting.length}/8 joined so far.`:''}</p><button class="btn p" data-tjoin>Join this week's tournament</button>`;
  }
  return `<section class="card glow" style="margin-top:14px"><div class="row between"><h3 style="margin:0">${M.ic('trophy')} Weekly tournament</h3><span class="pill">${full.length} bracket${full.length===1?'':'s'} live</span></div>${body}</section>`;
};

/* ---------- public battle feed + crowd votes ---------- */
const votesOf = id => (S.data.votes||[]).filter(v => v.b === id);
M.battleFeed = () => (S.data.battles||[]).filter(b => b.status === 'done' && b.p1 && b.p2 && !M.blocked(b.p1) && !M.blocked(b.p2)
  && [b.p1, b.p2].every(u => M.P(u).privacy?.battles !== 'private') && b.result?.a?.total).slice(0, 40);
M.voteCard = b => {
  const vs = votesOf(b.id), n = vs.length, p1 = vs.filter(v => v.pick === 'p1').length, mine = vs.find(v => v.uid === S.uid), ai = b.result.winner;
  const pct = n ? Math.round(p1/n*100) : 50, voted = !!mine || b.p1 === S.uid || b.p2 === S.uid;
  const side = k => { const uid = b[k], photo = b[k+'Photo'], tot = b.result[k==='p1'?'a':'b']?.total;
    return `<button class="vside ${voted && ai===k?'aiwin':''}" ${voted?'disabled':''} data-vote="${esc(b.id)}|${k}" aria-label="Vote ${esc(M.name(uid))}">
      ${photo?`<img src="${M.blob(photo)}" alt="" loading="lazy">`:''}<span class="vname">@${esc(M.name(uid))}</span>${voted?`<span class="vscore">${M.fmt(tot)}</span>`:''}</button>`; };
  return `<div class="card vcard"><div class="vgrid">${side('p1')}<b class="vs">VS</b>${side('p2')}</div>
    ${voted ? `<div class="vbar"><i style="width:${pct}%"></i></div><div class="row between small"><span>${pct}% crowd</span><span class="muted">${n} vote${n===1?'':'s'} · AI picked ${ai==='draw'?'a draw':'@'+esc(M.name(b[ai]))}</span><span>${100-pct}%</span></div>`
      : '<p class="small muted" style="text-align:center;margin:8px 0 0">Who mogged? Tap a photo, then see if the AI agreed.</p>'}</div>`;
};
async function vote(id, pick){
  if(S.local) return M.toast('Sign in to vote.');
  await M.write(() => M.doc(`votes/${id}__${S.uid}`).set({b:id, uid:S.uid, pick, at:Date.now()}), 'vote');
  const b = battleOf(id); const agree = b?.result?.winner === pick;
  M.toast(agree ? 'You agree with the AI.' : 'The AI saw it differently.', 'ok');
  if(M.capOk('vote', 20)) M.grant(3, 1, 'Voted on a battle');
}

document.addEventListener('click', e => {
  if(e.target.closest('[data-streak]')) M.openStreak();
  if(e.target.closest('[data-tjoin]')) joinTourney();
  const tp = e.target.closest('[data-tplay]'); if(tp){ const id = tp.dataset.tplay, wk = id.split('-')[1], k = +id.split('-')[2]; const pl = brackets(wk).full[k]; const br = M.bracket(wk, k, pl); const x = br.rounds.flatMap(r => r.matches).find(m => m.id === id); if(x) playMatch(id, x.pair.filter(Boolean)); }
  const vt = e.target.closest('[data-vote]'); if(vt && !vt.disabled){ const [id, pick] = vt.dataset.vote.split('|'); vote(id, pick); }
});

/* Watch & vote page */
const W = {n:10};
M.views.arena = v => {
  S.live = ['battles','votes','profiles'];
  if(M.needCloud(v, 'Watch & vote')) return;
  const feed = M.battleFeed(), open = feed.filter(b => !votesOf(b.id).some(x => x.uid === S.uid) && b.p1 !== S.uid && b.p2 !== S.uid);
  const list = [...open, ...feed.filter(b => !open.includes(b))].slice(0, W.n);
  const mine = (S.data.votes||[]).filter(x => x.uid === S.uid), agreed = mine.filter(x => battleOf(x.b)?.result?.winner === x.pick).length;
  v.innerHTML = M.head('Watch & vote', 'Recent public Mog Battles. Pick who mogged, then see how the crowd and the AI called it.') + `
    ${mine.length?`<div class="row" style="margin-bottom:12px"><span class="pill">${mine.length} votes</span><span class="pill ok">You agree with the AI ${Math.round(agreed/mine.length*100)}% of the time</span></div>`:''}
    ${list.length ? `<div class="vfeed">${list.map(M.voteCard).join('')}</div>${feed.length > W.n ? '<div style="text-align:center;margin-top:14px"><button class="btn" id="more">Load more</button></div>' : ''}`
      : '<div class="empty"><b>No public battles yet</b>Finished battles show up here for everyone to vote on.<div style="margin-top:12px"><a class="btn p" href="#battles">Start a battle</a></div></div>'}`;
  v.querySelector('#more')&&(v.querySelector('#more').onclick = () => { W.n += 10; M.render(); });
};
}
