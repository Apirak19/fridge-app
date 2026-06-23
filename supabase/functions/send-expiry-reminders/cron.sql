-- ============================================================================
-- Schedule the daily expiry-reminder push.
-- Run this in the Supabase SQL editor ONCE, AFTER deploying the Edge Function.
-- Requires pg_cron + pg_net (both available on Supabase).
--
-- Replace the placeholders first:
--   <PROJECT_REF>   Project Settings -> General -> Reference ID
--   <CRON_SECRET>   the same value you set via:
--                     supabase secrets set CRON_SECRET=...
-- ============================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Re-running is safe: drop any previous schedule with this name first.
select cron.unschedule('send-expiry-reminders-daily')
where exists (select 1 from cron.job where jobname = 'send-expiry-reminders-daily');

-- '0 8 * * *' = every day at 08:00 UTC. Adjust for your timezone.
select cron.schedule(
  'send-expiry-reminders-daily',
  '0 8 * * *',
  $$
  select net.http_post(
    url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-expiry-reminders',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'x-cron-secret', '<CRON_SECRET>'
    ),
    body    := '{}'::jsonb
  );
  $$
);

-- Inspect / manage:
--   select jobid, jobname, schedule from cron.job;
--   select * from cron.job_run_details order by start_time desc limit 10;
--   select cron.unschedule('send-expiry-reminders-daily');
