import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

/* MOGGED phone notifications (Web Push).
   - GET  ?key=1              -> the public signing key browsers subscribe with
   - POST {to, kind}          -> push for a notification or a message the caller just created (verified in the database)
   - POST {cron:true}         -> hourly reminders: streak ending tonight (7 pm local) and check-in due (noon local), once a day each
   The signing keys are created on first run and kept in the push_keys table, which only this function can read. */
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SITE = Deno.env.get("SITE_URL") ?? "https://moggedapp.github.io/";

let keys: { public_key: string; private_key: string } | null = null;
async function vapid() {
  if (keys) return keys;
  let { data } = await admin.from("push_keys").select("public_key, private_key").eq("id", 1).maybeSingle();
  if (!data) {
    const k = webpush.generateVAPIDKeys();
    await admin.from("push_keys").insert({ id: 1, public_key: k.publicKey, private_key: k.privateKey });   // a second racer's insert fails; re-read below
    ({ data } = await admin.from("push_keys").select("public_key, private_key").eq("id", 1).maybeSingle());
  }
  keys = data!;
  webpush.setVapidDetails("mailto:mogged@users.noreply.github.com", keys.public_key, keys.private_key);
  return keys;
}
// claim a once-only key (dedupe + rate limit). true = first time
async function once(id: string) { const { error } = await admin.from("push_sent").insert({ id }); return !error; }

async function sendTo(uid: string, title: string, body: string, url: string, tag: string) {
  const { data } = await admin.from("docs").select("data").eq("path", `data/users/${uid}/push`).maybeSingle();
  const subs: any[] = data?.data?.subs ?? [];
  if (!subs.length) return 0;
  await vapid();
  const payload = JSON.stringify({ title, body, url: SITE + (url ? "#" + url : ""), tag });
  let sent = 0; const alive: any[] = [];
  for (const s of subs) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 3600 }); sent++; alive.push(s); }
    catch (e: any) { if (e?.statusCode !== 404 && e?.statusCode !== 410) alive.push(s); }   // drop dead subscriptions
  }
  if (alive.length !== subs.length) await admin.from("docs").update({ data: { ...data!.data, subs: alive } }).eq("path", `data/users/${uid}/push`);
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (req.method === "GET") return json({ publicKey: (await vapid()).public_key });
    const body = await req.json().catch(() => ({}));

    if (body.cron) return json(await reminders());

    const auth = req.headers.get("Authorization") ?? "";
    const user = (await createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } }).auth.getUser()).data.user;
    if (!user) return json({ error: "Log in first." }, 401);
    const to = String(body.to ?? ""); if (!/^[0-9a-f-]{36}$/.test(to) || to === user.id) return json({ error: "bad recipient" }, 400);
    const since = Date.now() - 2 * 60e3;
    const { data: me } = await admin.from("docs").select("data").eq("path", `profiles/${user.id}`).maybeSingle();
    const name = me?.data?.username ?? "Someone";
    // blocked or banned senders never reach the recipient
    const { data: them } = await admin.from("docs").select("data").eq("path", `profiles/${to}`).maybeSingle();
    if ((them?.data?.blocked ?? []).includes(user.id)) return json({ sent: 0 });
    const { data: ban } = await admin.from("docs").select("path").eq("path", `bans/${user.id}`).maybeSingle();
    if (ban) return json({ sent: 0 });

    if (body.kind === "dm") {
      const { data: rows } = await admin.from("docs").select("path, data").eq("col", "dms").eq("owner", user.id).filter("data->>to", "eq", to).order("updated_at", { ascending: false }).limit(1);
      const m = rows?.[0]; if (!m || (m.data.at ?? 0) < since) return json({ sent: 0 });
      if (!(await once(`dm:${user.id}:${to}:${Math.floor(Date.now() / 60e3)}`))) return json({ sent: 0 });   // at most one push a minute per chat
      return json({ sent: await sendTo(to, `@${name}`, "sent you a message", "messages", `dm-${user.id}`) });
    }
    // any other notification: it must exist, be from the caller, and be recent; the text comes from the database
    const { data: rows } = await admin.from("docs").select("path, data").eq("col", "notifications").eq("owner", user.id).filter("data->>to", "eq", to).order("updated_at", { ascending: false }).limit(3);
    const n = (rows ?? []).find((r: any) => (r.data.at ?? 0) >= since); if (!n) return json({ sent: 0 });
    if (!(await once(`n:${n.path}`))) return json({ sent: 0 });
    return json({ sent: await sendTo(to, "MOGGED.", String(n.data.text).slice(0, 180), String(n.data.link ?? ""), `n-${user.id}`) });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});

/* hourly: everyone with notifications on gets at most one streak and one check-in reminder a day, at their local time */
async function reminders() {
  const { data: subs } = await admin.from("docs").select("path, data").like("path", "data/users/%/push").limit(5000);
  let streak = 0, checkin = 0;
  for (const row of subs ?? []) {
    const uid = row.path.split("/")[2], tz = Number(row.data?.tz ?? 0);          // minutes offset like getTimezoneOffset()
    if (!(row.data?.subs ?? []).length || row.data?.remind === false) continue;
    const local = new Date(Date.now() - tz * 60e3), hour = local.getUTCHours();
    const day = local.toISOString().slice(0, 10);
    const { data: p } = await admin.from("docs").select("data").eq("path", `profiles/${uid}`).maybeSingle();
    const prof = p?.data; if (!prof) continue;
    if (hour === 19 && (prof.loginStreak ?? 0) >= 2 && prof.loginDay !== day && await once(`streak:${uid}:${day}`)) {
      streak += await sendTo(uid, `🔥 ${prof.loginStreak}-day streak`, "Your streak ends at midnight. Open MOGGED to keep it.", "home", "streak");
    }
    if (hour === 12) {
      const every = (prof.checkinDays ?? 7) * 864e5;
      const { data: last } = await admin.from("docs").select("data").eq("col", `data/users/${uid}`).filter("data->>kind", "eq", "checkin").order("updated_at", { ascending: false }).limit(1);
      const at = Number(last?.[0]?.data?.at ?? 0);
      if (at && Date.now() - at >= every && await once(`checkin:${uid}:${day}`)) checkin += await sendTo(uid, "Check-in time 📸", "Take this week's photos so you can see your progress.", "glowup/add", "checkin");
    }
  }
  return { streak, checkin };
}
