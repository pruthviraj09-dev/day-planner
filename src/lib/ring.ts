import { add, clock, date, span, today } from './time'
import { bed, blocks, plan, prefs, wake } from './store'
import { cat, JOB } from './engine'
import { briefText } from './brief'
import { bills, money, unpaid } from './money'

export type Ring = { id: string; at: string; title: string; body: string; url: string }
export const RINGS: [string, string, string][] = [['brief', 'Morning brief', 'When you wake up'], ['tasks', 'Before an activity', 'Not for meals, travel and free time'], ['bills', 'Bills', 'At 10 am on the day they are due'], ['bed', 'Bedtime', '30 minutes before'], ['week', 'Sunday planning', 'Sundays at 5 pm']]
export const rings = () => prefs().ring ?? RINGS.map(r => r[0])
export const lead = () => prefs().lead ?? 5
export const AHEAD = 7
/** What the phone should say in the next days. Worked out here and kept in the account, because the database does not know your plan. */
export function upcoming(now = Date.now()): Ring[] {
  const p = plan(), on = rings(), out: Ring[] = []; if (!p) return out
  const cut = (s: string, n: number) => s.length > n ? s.slice(0, n - 1) + '…' : s
  for (let i = 0; i < AHEAD; i++) {
    const k = add(today(), i), d = date(k), push = (id: string, m: number, title: string, body: string, url = '/') => { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m); if (+t > now) out.push({ id: `${k}:${id}:${m}`, at: t.toISOString(), title: cut(title, 110), body: cut(body, 300), url }) }
    if (on.includes('brief')) push('brief', wake(k), 'Good morning! ☀️', briefText(k))
    if (on.includes('tasks')) { let job = false; for (const o of blocks(k)) {
      const work = JOB.test(o.t), skip = o.d || o.x || /^wake/i.test(o.t) || !o.n && ['food', 'travel', 'chill'].includes(cat(o.t)) || work && job; job ||= work // the work day starts once
      if (!skip) push('t' + o.id.slice(0, 40), o.a - lead(), lead() ? `${o.t} in ${span(lead())}` : `Time for ${o.t}`, `${clock(o.a)} to ${clock(o.z)}. You planned this, so let’s do it.`)
    } }
    if (on.includes('bills')) { const l = bills().flatMap(b => unpaid(b, k)).filter(c => c.k === k); if (l.length) push('bills', 600, l.length === 1 ? `${l[0].b.t} is due today` : `${l.length} bills are due today`, l.map(c => `${c.b.t} ${money(c.p)}${c.b.auto ? ' (automatic)' : ''}`).join(', '), '/money') }
    if (on.includes('bed')) push('bed', bed(k) - 30, 'Half an hour until bed 🌙', `Bed at ${clock(bed(k))} gives you your full 8 hours.`)
    if (on.includes('week') && d.getDay() === 0 && prefs().planned !== add(k, 1)) push('week', 1020, 'Shall we plan next week?', 'Five minutes, you and me.')
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(0, 150)
}
