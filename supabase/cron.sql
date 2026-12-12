-- MOGGED: hourly reminders (streak ending tonight, check-in due). Run once in the SQL Editor.
-- Replace YOUR_PROJECT and YOUR_ANON_KEY (the public anon key from config.js).
insert into public.app_config(key, value) values ('anon_key', 'YOUR_ANON_KEY') on conflict (key) do update set value = excluded.value;
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule(jobid) from cron.job where jobname = 'mogged-reminders';
select cron.schedule('mogged-reminders', '2 * * * *', $job$
  select net.http_post(
    url := 'https://YOUR_PROJECT.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select value from public.app_config where key = 'anon_key')),
    body := '{"cron":true}'::jsonb)
$job$);
