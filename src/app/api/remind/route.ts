import { sendNotification } from 'web-push'
import { allowed, opened } from '@/lib/remind'

export const maxDuration = 30
/** Called every minute by the database when something is due (see supabase/migrations). Answers which devices no longer exist. */
export async function POST(req: Request) {
  const secret = process.env.REMIND_SECRET, publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey = process.env.VAPID_PRIVATE_KEY
  if (!secret || secret.length < 32 || !publicKey || !privateKey) return Response.json({ error: 'Reminders are not set up. See the README.' }, { status: 503 })
  const text = await req.text(); if (text.length > 400_000) return Response.json({ error: 'too much' }, { status: 413 })
  let body: unknown; try { body = JSON.parse(text) } catch { return Response.json({ error: 'not JSON' }, { status: 400 }) }
  const jobs = opened(body, secret); if (!jobs) return Response.json({ error: 'wrong signature' }, { status: 401 })
  const gone: string[] = [], delivered: string[] = [], vapidDetails = { subject: new URL(req.url).protocol === 'https:' ? new URL(req.url).origin : 'https://example.com', publicKey, privateKey }
  await Promise.all(jobs.slice(0, 50).map(async j => {
    if (!allowed(j.endpoint)) return void gone.push(j.id)
    try { await sendNotification({ endpoint: j.endpoint, keys: { p256dh: j.p256dh, auth: j.auth } }, JSON.stringify({ title: j.title, body: j.body, tag: j.tag, url: j.url, token: j.token }), { vapidDetails, TTL: 900, urgency: 'high', timeout: 10_000 }); if (j.delivery) delivered.push(j.delivery) }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) gone.push(j.id); else console.error('reminder not sent', e?.statusCode ?? e?.message) }
  }))
  return Response.json({ planner_gone: gone, planner_delivered: delivered })
}
