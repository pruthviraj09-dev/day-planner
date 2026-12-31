import { add, atMinute, clock, date, span, today } from './time'
import { bed, sleepLength, blocks, day, plan, prefs, setPrefs, stored, wake } from './store'
import { cat, JOB } from './engine'
import { briefText } from './brief'
import { allSpends, bills, currency, money, unpaid } from './money'
import { safe } from './budget'
import { letters } from './letters'
import { holdings, waterDay, worth } from './invest'
import { monthOf } from './buy'
import { monthFor, pay, payday, splitOf } from './payday'
import { shelf, until, WAIT } from './shelf'

export type Ring = { id: string; at: string; title: string; body: string; url: string }
export const RINGS: [string, string, string][] = [['brief', 'Morning brief', 'When you wake up'], ['tasks', 'Before an activity', 'Not for meals, travel and free time'], ['bills', 'Bills', 'At 10 am on the day they are due'], ['bed', 'Bedtime', '30 minutes before'], ['week', 'Sunday planning', 'Sundays at 5 pm'],
  ['nap', 'Nap wake-up', 'When a nap ends'], ['after', 'Did you do it?', 'When an activity is over'], ['spent', 'Evening money check', 'At 9 pm, when nothing is noted'], ['near', 'Spending warning', 'When today’s money is nearly gone'], ['mail', 'Letters and the shelf', 'When one is due'], ['grow', 'Investments', 'On your monthly day, and before one ends'], ['pay', 'Payday', 'At 10 am on the day your salary lands']]
const FIRST = ['brief', 'tasks', 'bills', 'bed', 'week']
/** What was switched on, and whatever came with an update after you chose. */
export const rings = () => { const all = RINGS.map(r => r[0]), { ring, ringKnown = FIRST } = prefs(); return ring ? all.filter(x => ring.includes(x) || !ringKnown.includes(x)) : all }
export const setRing = (id: string, on: boolean) => { const now = rings(), all = RINGS.map(r => r[0]); setPrefs({ ring: all.filter(x => x === id ? on : now.includes(x)), ringKnown: all }) }
export const lead = () => prefs().lead ?? 5
export const AHEAD = 30
/** What the phone should say in the next days. Worked out here and kept in the account, because the database does not know your plan. */
export function upcoming(now = Date.now()): Ring[] {
  const p = plan(), on = rings(), out: Ring[] = []; if (!p) return out
  const cares = allSpends().length > 0 || safe().budget > 0
  const cut = (s: string, n: number) => s.length > n ? s.slice(0, n - 1) + '…' : s
  if (on.includes('nap')) for (const k of stored().filter(key => key < today())) {
    const nap = day(k).nap
    if (nap && Number.isFinite(nap.end) && nap.end > now) out.push({ id: k + ':nap:' + nap.id, at: new Date(nap.end).toISOString(), title: 'Time to wake up', body: 'Your nap is over.', url: '/' })
  }
  // A bedtime belonging to yesterday may have its reminder after midnight today.
  const yesterday = add(today(), -1), lastBed = bed(yesterday), lastRing = atMinute(yesterday, lastBed - 30)
  if (on.includes('bed') && lastBed - 30 >= 1440 && +lastRing > now && day(today()).sleepStart == null) out.push({
    id: yesterday + ':bed:' + (lastBed - 30), at: lastRing.toISOString(), title: 'Half an hour until bed 🌙',
    body: 'Bed at ' + clock(lastBed) + ' leaves ' + span(sleepLength(yesterday)) + ' for sleep.', url: '/'
  })
  for (let i = 0; i < AHEAD; i++) {
    const k = add(today(), i), d = date(k), push = (id: string, m: number, title: string, body: string, url = '/') => { const t = atMinute(k, m); if (+t > now) out.push({ id: `${k}:${id}:${m}`, at: t.toISOString(), title: cut(title, 110), body: cut(body, 300), url }) }
    const nap = day(k).nap
    if (on.includes('nap') && nap && Number.isFinite(nap.end) && nap.end > now) out.push({ id: k + ':nap:' + nap.id, at: new Date(nap.end).toISOString(), title: 'Time to wake up', body: 'Your nap is over.', url: '/' })
    if (on.includes('nap')) for (const o of blocks(k)) if (o.id.startsWith('rest-nap-') && !o.d && !o.x && o.id !== nap?.id) {
      push('nap-' + o.id, o.a, 'Time for your planned nap', 'Start the nap timer when you are ready.')
    }
    if (on.includes('brief')) push('brief', wake(k), 'Good morning! ☀️', briefText(k))
    if (on.includes('tasks') || on.includes('after')) { let job = false; for (const o of blocks(k)) {
      const work = JOB.test(o.t), skip = o.d || o.x || o.id.startsWith('rest-nap-') || /^wake/i.test(o.t) || !o.n && ['food', 'travel', 'chill'].includes(cat(o.t)) || work && job; job ||= work // the work day starts once
      if (!skip && !work && on.includes('after')) push('e' + o.id.slice(0, 40), o.z, `Did you do it? ${o.t}`, 'Just tap the answer.')
      if (!skip && on.includes('tasks')) push('t' + o.id.slice(0, 40), o.a - lead(), lead() ? `${o.t} in ${span(lead())}` : `Time for ${o.t}`, `${clock(o.a)} to ${clock(o.z)}. You planned this, so let’s do it.`)
    } }
    if (on.includes('bills')) { const l = bills().flatMap(b => unpaid(b, k)).filter(c => c.k === k); if (l.length) push('bills', 600, l.length === 1 ? `${l[0].b.t} is due today` : `${l.length} bills are due today`, l.map(c => `${c.b.t} ${money(c.p)}${c.b.auto ? ' (automatic)' : ''}`).join(', '), '/money') }
    if (on.includes('bed') && day(add(k, 1)).sleepStart == null) push('bed', bed(k) - 30, 'Half an hour until bed 🌙', `Bed at ${clock(bed(k))} leaves ${span(sleepLength(k))} for sleep.`)
    if (on.includes('spent') && cares && !day(k).noSpend && !allSpends().some(x => x.k === k)) push('spent', Math.min(1260, bed(k) - 45), 'Spent anything today?', 'Lunch, a taxi, a coffee? Note it while you still know.', '/money')
    if (i === 0 && on.includes('near') && day(k).near != null) { const s = safe(); push('near', day(k).near!, s.now > 0 ? `${money(s.now)} left for today` : s.now < 0 ? `${money(-s.now)} over for today` : 'Today’s money is used up', `You planned ${money(s.share)} for today and used ${money(s.used)}.`, '/money') }
    if (on.includes('mail')) {
      if (letters().some(l => !l.read && l.k === k)) push('mail', Math.max(wake(k) + 60, 600), 'A letter for you 💌', 'From someone who knows you well: you.')
      for (const x of shelf()) if (until(x) === k) push('shelf' + x.id, 1080, `Still want it? ${x.t}`, `${money(x.p)}. You have slept on it for ${WAIT} nights.`, '/money')
    }
    if (on.includes('pay') && pay().day && payday(monthOf(k)) === k && !splitOf(monthFor(k))) push('pay', 600, 'Payday! 🎉', 'Give every rupee a job before it runs away. It takes a minute.'.replace('rupee', currency() === '₹' ? 'rupee' : 'bit'), '/money')
    if (on.includes('grow')) for (const h of holdings()) {
      if (h.monthly && waterDay(h, monthOf(k)) === k && !h.moves.some(m => m.p > 0 && monthOf(m.k) === monthOf(k))) push('water' + h.id, 630, `${h.t} is thirsty 🌱`, `Today is the day for your ${money(h.monthly.p)}. Your money tree is looking at you.`, '/money')
      if (h.end && worth(h) > 0 && (k === h.end || k === add(h.end, -7))) push('end' + h.id, 630, k === h.end ? `${h.t} ends today ⏰` : `${h.t} ends in a week ⏰`, `${money(worth(h))} is waking up. Where should it go next?`, '/money')
    }
    if (on.includes('week') && d.getDay() === 0 && prefs().planned !== add(k, 1)) push('week', 1020, 'Shall we plan next week?', 'Five minutes, you and me.')
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(0, 4000)
}
