import { opened } from '@/lib/remind'
import { readSnapshot } from '@/lib/store'
import { inCalendarZone } from '@/lib/time'
import { validDocument } from '@/lib/backup'
import { upcoming } from '@/lib/ring'

export const maxDuration = 30
/** Only the database may request an account's background queue calculation. */
export async function POST(req: Request) {
  const secret = process.env.REMIND_SECRET
  if (!secret || secret.length < 32) return Response.json({ error: 'Reminders are not configured' }, { status: 503 })
  const raw = await req.text(); if (raw.length > 3_000_000) return Response.json({ error: 'too much' }, { status: 413 })
  let body: unknown; try { body = JSON.parse(raw) } catch { return Response.json({ error: 'not JSON' }, { status: 400 }) }
  const jobs = opened(body, secret) as unknown as { zone: string; docs: Record<string, unknown> }[] | null
  if (!jobs || jobs.length !== 1) return Response.json({ error: 'wrong signature or payload' }, { status: 401 })
  const job = jobs[0]
  if (typeof job?.zone !== 'string' || !job.docs || typeof job.docs !== 'object' || Array.isArray(job.docs)) return Response.json({ error: 'invalid snapshot' }, { status: 400 })
  if (!Object.entries(job.docs).every(([id, doc]) => validDocument(id, doc))) return Response.json({ error: 'invalid planner data' }, { status: 422 })
  try {
    // The calculation is synchronous. No request can interleave while the snapshot is installed.
    new Intl.DateTimeFormat('en', { timeZone: job.zone }).format()
    const list = inCalendarZone(job.zone, () => readSnapshot(job.docs, () => upcoming()))
    return Response.json({ planner_refill: list })
  } catch { return Response.json({ error: 'cannot calculate this schedule' }, { status: 422 }) }
}
