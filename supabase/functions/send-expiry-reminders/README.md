# send-expiry-reminders

Daily Web Push reminder for items about to expire. Runs as a Supabase Edge Function
(Deno), triggered by a `pg_cron` job. Free on Supabase's free tier.

## How it works

1. `pg_cron` calls this function once a day (see [cron.sql](cron.sql)).
2. The function uses the **service-role key** to find, for every user, inventory items
   expiring within `EXPIRY_WINDOW_DAYS` (default 3).
3. For each such user it sends a Web Push to every device in `push_subscriptions`.
4. Subscriptions that return 404/410 (gone) are pruned automatically.

Access is gated by a shared secret (`x-cron-secret` header) rather than a Supabase JWT,
so the function is deployed with `--no-verify-jwt`.

## One-time setup

You need the [Supabase CLI](https://supabase.com/docs/guides/cli) and a linked project
(`supabase link --project-ref <PROJECT_REF>`).

### 1. Generate VAPID keys (if you haven't already)
```bash
npx web-push generate-vapid-keys
```
- **Public** key → the app's `.env.local` as `VITE_VAPID_PUBLIC_KEY` (rebuild/redeploy the app).
- **Private** key → a function secret (below). Never put the private key in the frontend.

### 2. Set the function secrets
```bash
supabase secrets set \
  VAPID_PUBLIC_KEY="<public-key>" \
  VAPID_PRIVATE_KEY="<private-key>" \
  VAPID_SUBJECT="mailto:you@example.com" \
  CRON_SECRET="$(openssl rand -hex 24)"
```
> `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically — do not set them.
> Optional: `EXPIRY_WINDOW_DAYS` (default `3`).

Note the `CRON_SECRET` value — you'll paste it into `cron.sql`.

### 3. Deploy the function
```bash
supabase functions deploy send-expiry-reminders --no-verify-jwt
```

### 4. Schedule it
Edit [cron.sql](cron.sql), replace `<PROJECT_REF>` and `<CRON_SECRET>`, then run it in the
Supabase **SQL editor**.

## Test it manually
```bash
curl -i -X POST \
  "https://<PROJECT_REF>.supabase.co/functions/v1/send-expiry-reminders" \
  -H "x-cron-secret: <CRON_SECRET>"
```
Expected: `200` with `{"users":N,"subscriptions":N,"sent":N,"pruned":N}`. (You'll only
receive a notification if you enabled push in the app's Settings on this device **and**
you have an item expiring within the window.)

## Local run (optional)
```bash
supabase functions serve send-expiry-reminders --no-verify-jwt --env-file ./supabase/.env.local
# then curl http://localhost:54321/functions/v1/send-expiry-reminders -H "x-cron-secret: ..."
```
