// MOGGED AI function. Deploy in Supabase → Edge Functions → "Deploy a new function" → name it "ai" → paste this.
// Then add ONE secret in Edge Functions → Secrets:
//   GEMINI_API_KEY    = free key from https://aistudio.google.com/apikey   (free tier, no card)
//   (optional later)  ANTHROPIC_API_KEY = Claude key from console.anthropic.com (paid) — used instead of Gemini when set
// Optional secrets: GEMINI_MODEL (default below), ANTHROPIC_MODEL, AI_DAILY_LIMIT (default 40 per person per day)
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return json({ error: "Log in to use AI features." }, 401);

    const limit = Number(Deno.env.get("AI_DAILY_LIMIT") ?? 40);
    const { data: used } = await sb.rpc("bump_ai");
    if ((used ?? 0) > limit) return json({ error: `You've used today's ${limit} AI requests. Come back tomorrow.` }, 429);

    const { prompt, images = [] } = await req.json();
    if (typeof prompt !== "string" || prompt.length > 20000) return json({ error: "Bad request" }, 400);
    const imgs = (images as { mime: string; data: string }[]).slice(0, 3);

    const claudeKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (claudeKey) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": claudeKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({
          model: Deno.env.get("ANTHROPIC_MODEL") ?? "claude-haiku-5-5",
          max_tokens: 4000,
          messages: [{ role: "user", content: [
            ...imgs.map((i) => ({ type: "image", source: { type: "base64", media_type: i.mime, data: i.data } })),
            { type: "text", text: prompt },
          ] }],
        }),
      });
      const j = await r.json();
      if (!r.ok) return json({ error: j?.error?.message ?? "AI error" }, r.status === 429 ? 429 : 502);
      return json({ text: (j.content ?? []).map((c: { text?: string }) => c.text ?? "").join("") });
    }

    const key = Deno.env.get("GEMINI_API_KEY");
    if (!key) return json({ error: "AI isn't set up on this site yet (missing GEMINI_API_KEY)." }, 503);
    const model = Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [...imgs.map((i) => ({ inline_data: { mime_type: i.mime, data: i.data } })), { text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
      }),
    });
    const j = await r.json();
    if (!r.ok) return json({ error: j?.error?.message ?? "AI error" }, r.status === 429 ? 429 : 502);
    const text = (j.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
    if (!text) return json({ error: "The AI didn't answer (it may have been blocked by safety filters). Try another photo." }, 502);
    return json({ text });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
