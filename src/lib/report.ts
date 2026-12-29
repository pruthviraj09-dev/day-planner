import { add, clock, date, nowMin, span, today, type Block } from './time'
import { blocks, day, habitDone, habits, plan, prefs, wake } from './store'
import { cat, FIXED, onDay, type Cat } from './engine'

export const monday = (k: string) => add(k, -((date(k).getDay() + 6) % 7))
/** The report is ready on Sunday from 5 pm; until then the newest one is last week's. */
export const latest = () => { const m = monday(today()); return add(m, 6) === today() && nowMin() >= 1020 ? m : add(m, -7) }
/** Weeks before the planner was set up have nothing to report. */
export const hasWeek = (m: string) => !!plan() && add(m, 6) >= plan()!.from && Array.from({ length: 7 }, (_, i) => blocks(add(m, i))).some(b => b.some(x => x.d || x.x))
export const waiting = () => { const m = latest(); return prefs().report !== m && hasWeek(m) ? m : null }

const over = (k: string, o: Block) => k < today() || k === today() && o.z <= nowMin()
export type Report = ReturnType<typeof report>
export function report(m: string) {
  const days = Array.from({ length: 7 }, (_, i) => add(m, i)).map(k => { const b = k > today() || k < (plan()?.from ?? '') ? [] : blocks(k); return { k, b, done: b.filter(x => x.d).length, missed: b.filter(x => x.x).length, open: b.filter(x => !x.d && !x.x && over(k, x)).length } })
  const sum = (f: (d: typeof days[number]) => number) => days.reduce((s, d) => s + f(d), 0)
  const hours = new Map<Cat, number>(), slip = new Map<string, { n: number; a: number; m: number; id: string }>()
  for (const d of days) for (const o of d.b) {
    if (o.d) hours.set(cat(o.t), (hours.get(cat(o.t)) ?? 0) + o.z - o.a)
    if (o.x) { const s = slip.get(o.t); slip.set(o.t, { n: (s?.n ?? 0) + 1, a: o.a, m: o.z - o.a, id: o.id }) }
  }
  const slips = [...slip].map(([t, v]) => ({ t, ...v })).sort((a, b) => b.n - a.n)
  const swap = new Map<string, { t: string; n: number; m: number }>()
  for (const o of days.flatMap(d => d.b)) if (o.x && o.i) { const l = o.i.toLowerCase(), s = swap.get(l); swap.set(l, { t: s?.t ?? o.i, n: (s?.n ?? 0) + 1, m: (s?.m ?? 0) + o.z - o.a }) }
  const instead = [...swap.values()].sort((a, b) => b.m - a.m)
  const best = [...days].filter(d => d.done).sort((a, b) => b.done / b.b.length - a.done / a.b.length)[0]
  const kept = habits().map(h => { const due = days.filter(d => d.b.length && h.days.includes(date(d.k).getDay())); return { t: h.t, due: due.length, done: due.filter(d => habitDone(h.id, d.k)).length } }).filter(h => h.due)
  const done = sum(d => d.done), missed = sum(d => d.missed), open = sum(d => d.open)
  return { m, days, done, missed, open, hours: [...hours].sort((a, b) => b[1] - a[1]), slips, instead, best, habits: kept, moods: days.map(d => day(d.k).mood).filter((x): x is number => !!x),
    notes: days.map(d => day(d.k).note).filter((x): x is string => !!x), big: days.filter(d => day(d.k).bigD).length, tip: tip(m, slips, done, missed, open) }
}

/** One suggestion for the week after, with a real free time in it where there is one. */
function tip(m: string, slips: { t: string; n: number; a: number; m: number }[], done: number, missed: number, open: number): string {
  const s = slips.find(x => x.n >= 2 && !FIXED.test(x.t)), next = add(m, 7)
  if (s) {
    const alt = onDay({ t: s.t, m: s.m, k: next, start: null, lo: wake(next), hi: 1440 }, next, { anytime: true }).find(o => o.kind === 'free' && Math.abs(o.a - s.a) >= 30)
    const half = Math.max(10, Math.round(s.m / 10) * 5)
    return `${s.t} was missed ${s.n} times around ${clock(s.a)}. ${alt ? `Try ${clock(alt.a)} instead, there is free time then.` : half < s.m ? `Try ${span(half)} of it instead of ${span(s.m)}.` : 'Try it on fewer days.'}`
  }
  if (open > done + missed) return 'Most activities were left unmarked. Take a minute each evening to mark them and the next report will tell you more.'
  if (missed > done) return 'More was missed than done, so the plan may be too full. Remove one thing from your usual day and leave that time free.'
  if (missed) return 'Only a few things slipped. Keep the same plan next week.'
  return 'Nothing was missed. Keep the same plan, or add one small habit.'
}

/** This week so far next to last week up to the same weekday and time, so it is a fair race. */
export function versus() {
  const t = today(), now = nowMin(), m = monday(t), n = (date(t).getDay() + 6) % 7
  const week = (from: string) => {
    const r = { done: 0, me: 0, missed: 0, habits: 0, focus: 0, any: false }
    for (let i = 0; i <= n; i++) {
      const k = add(from, i), last = i === n && k !== t, by = (z: number) => !last || z <= now
      if (k < (plan()?.from ?? '')) continue
      const b = blocks(k)
      for (const o of b) if (by(o.z)) { if (o.d) { r.done++; if (!['work', 'travel'].includes(cat(o.t))) r.me += o.z - o.a } if (o.x) r.missed++ }
      for (const h of habits()) if (habitDone(h.id, k) && by(b.find(o => o.id === 'h' + h.id)?.z ?? 0)) r.habits++
      for (const [at, len] of day(k).focus ?? []) if (by(at)) r.focus += len
      r.any ||= b.some(o => o.d || o.x) || !!day(k).focus?.length || habits().some(h => habitDone(h.id, k))
    }
    return r
  }
  const a = week(m), z = week(add(m, -7))
  return { any: z.any, rows: [{ name: 'Things done', now: a.done, was: z.done }, { name: 'Time outside work', now: a.me, was: z.me, time: true }, { name: 'Focus time', now: a.focus, was: z.focus, time: true }, { name: 'Habits kept', now: a.habits, was: z.habits }, { name: 'Missed', now: a.missed, was: z.missed, low: true }] as { name: string; now: number; was: number; time?: boolean; low?: boolean }[] }
}
