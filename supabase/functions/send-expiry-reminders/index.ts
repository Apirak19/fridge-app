// ============================================================================
// Edge Function: send-expiry-reminders   (Deno runtime)
//
// Runs on a daily pg_cron schedule (see cron.sql). For every user who has
// inventory items expiring within EXPIRY_WINDOW_DAYS, it sends a Web Push
// notification to each of that user's registered devices.
//
// Uses the service-role key (injected automatically) to read across all users,
// which is why this runs server-side and never in the browser.
//
// Secured by a shared secret: callers must send `x-cron-secret`. Deploy with
// `--no-verify-jwt` so the daily cron job doesn't need a Supabase JWT — the
// shared secret is what gates access. See README.md.
// ============================================================================

import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY')
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY')
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com'
const CRON_SECRET = Deno.env.get('CRON_SECRET')
const EXPIRY_WINDOW_DAYS = Number(Deno.env.get('EXPIRY_WINDOW_DAYS') ?? '3')

interface PushSub {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth_key: string
}

interface ExpiringItem {
  user_id: string
  name: string
  expiry_date: string
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  // --- auth: shared-secret gate -------------------------------------------
  if (!CRON_SECRET) {
    return json({ error: 'CRON_SECRET is not configured on the function.' }, 500)
  }
  if (req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return json({ error: 'Unauthorized' }, 401)
  }

  // --- config check --------------------------------------------------------
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    return json({ error: 'Missing required env (Supabase URL/key or VAPID keys).' }, 500)
  }
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

  // --- 1) items expiring within the window (today .. today + N) ------------
  const now = new Date()
  const start = now.toISOString().slice(0, 10)
  const endDate = new Date(now)
  endDate.setUTCDate(endDate.getUTCDate() + EXPIRY_WINDOW_DAYS)
  const end = endDate.toISOString().slice(0, 10)

  const { data: items, error: itemsErr } = await supabase
    .from('inventory_items')
    .select('user_id, name, expiry_date')
    .gte('expiry_date', start)
    .lte('expiry_date', end)
    .order('expiry_date', { ascending: true })

  if (itemsErr) return json({ error: itemsErr.message }, 500)

  const byUser = new Map<string, ExpiringItem[]>()
  for (const it of (items ?? []) as ExpiringItem[]) {
    const arr = byUser.get(it.user_id) ?? []
    arr.push(it)
    byUser.set(it.user_id, arr)
  }

  if (byUser.size === 0) return json({ users: 0, sent: 0 })

  // --- 2) push subscriptions for those users -------------------------------
  const { data: subs, error: subsErr } = await supabase
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth_key')
    .in('user_id', [...byUser.keys()])

  if (subsErr) return json({ error: subsErr.message }, 500)

  // --- 3) send, pruning subscriptions that are gone ------------------------
  let sent = 0
  const staleIds: string[] = []

  for (const sub of (subs ?? []) as PushSub[]) {
    const userItems = byUser.get(sub.user_id) ?? []
    if (userItems.length === 0) continue

    const names = userItems.slice(0, 3).map((i) => i.name)
    const extra = userItems.length - names.length
    const list = names.join(', ') + (extra > 0 ? ` +${extra} more` : '')
    const payload = JSON.stringify({
      title: `${userItems.length} item${userItems.length === 1 ? '' : 's'} expiring soon`,
      body: `Use them up: ${list}`,
      url: '/',
    })

    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth_key } },
        payload,
      )
      sent++
    } catch (err) {
      const statusCode = (err as { statusCode?: number }).statusCode
      // 404 / 410 => the push subscription has expired or been revoked.
      if (statusCode === 404 || statusCode === 410) {
        staleIds.push(sub.id)
      } else {
        console.error('push failed', sub.endpoint, statusCode, (err as Error).message)
      }
    }
  }

  if (staleIds.length) {
    await supabase.from('push_subscriptions').delete().in('id', staleIds)
  }

  return json({
    users: byUser.size,
    subscriptions: subs?.length ?? 0,
    sent,
    pruned: staleIds.length,
  })
})
