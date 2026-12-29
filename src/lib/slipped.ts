import { add, clock, date, span, today, SLEEP } from './time'
import { blocks, day, patchDay, plan, wake } from './store'
import { FIXED } from './engine'
import { slips } from './track'

/* ---------- sleep: asked in the morning, counted from midnight, so 11 pm is -60 ---------- */
export const planned = (k: string): [number, number] => [wake(k) - SLEEP, wake(k)]
export const askSleep = (k: string, now: number) => k === today() && !!plan() && plan()!.from < k && now >= 240 && now < 840 && !day(k).slept && !day(k).sleepSeen
/** From clock times. Null if that is not a night. */
export function night(bed: number, up: number): [number, number] | null { const a = bed >= 720 ? bed - 1440 : bed, n = up - a; return n >= 30 && n <= 960 ? [a, up] : null }
export const setSleep = (k: string, v: [number, number]) => patchDay(k, { slept: v })
const LATE = 20, SHORT = SLEEP - 45
const time = (m: number) => clock((m + 1440) % 1440), mean = (l: number[]) => Math.round(l.reduce((a, b) => a + b, 0) / l.length), near = (m: number) => Math.round(m / 5) * 5
const times = (n: number) => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`, nights = (n: number) => `${n} ${n === 1 ? 'night' : 'nights'}`

export function sleepWeek(m: string, size = 7) {
  const l = Array.from({ length: size }, (_, i) => add(m, i)).map(k => ({ k, s: day(k).slept, p: planned(k) })), on = l.filter((x): x is typeof x & { s: [number, number] } => !!x.s)
  if (!on.length) return null
  const bed = on.map(x => x.s[0] - x.p[0]).filter(x => x >= LATE), up = on.map(x => x.s[1] - x.p[1]).filter(x => x >= LATE), len = on.map(x => x.s[1] - x.s[0]), short = len.filter(x => x < SHORT)
  return { days: l.map(x => ({ k: x.k, m: x.s ? x.s[1] - x.s[0] : null })), n: on.length, avg: mean(len), bed: { n: bed.length, by: bed.length ? near(mean(bed)) : 0 }, up: { n: up.length, by: up.length ? near(mean(up)) : 0 }, short: short.length, least: Math.min(...len), debt: len.reduce((s, x) => s + Math.max(0, SLEEP - x), 0) }
}
export type Fault = { t: string; line: string; tip: string }
/** What did not go well with sleep, and one thing to do about it. */
export function sleepFaults(m: string, size = 7): Fault[] {
  const s = sleepWeek(m, size), out: Fault[] = []; if (!s) return out
  if (s.short) out.push({ t: 'Too little sleep', line: `${nights(s.short)} under ${span(SHORT)}. The shortest was ${span(s.least)}.`, tip: s.bed.n ? 'Bed is where the hours go. Fix bedtime first.' : 'You went to bed on time, so keep the morning free and do not get up earlier.' })
  if (s.bed.n) out.push({ t: 'Late to bed', line: `${times(s.bed.n)[0].toUpperCase() + times(s.bed.n).slice(1)}, about ${span(s.bed.by)} after your bedtime.`, tip: `Screens off at ${time(planned(add(m, size))[0] - 30)} from now on.` })
  if (s.up.n) out.push({ t: 'Slept in', line: `${times(s.up.n)[0].toUpperCase() + times(s.up.n).slice(1)}, about ${span(s.up.by)} past your wake-up time.`, tip: s.bed.n ? 'This follows the late nights. An earlier bedtime solves both.' : 'Put the alarm where you have to stand up to stop it.' })
  return out
}
/* ---------- everything else ---------- */
/** The same for activities: missed, started late, stopped early or drifted away from. The worst first. */
export function taskFaults(m: string, size = 7): (Fault & { n: number })[] {
  const by = new Map<string, { t: string; days: number; miss: number; late: number[]; short: number[]; off: number; a: number; m: number }>()
  for (let i = 0; i < size; i++) {
    const k = add(m, i), d = day(k); if (k > today() || !d.b && k === today()) continue
    for (const o of d.b ?? []) {
      const x = by.get(o.t) ?? { t: o.t, days: 0, miss: 0, late: [], short: [], off: 0, a: o.a, m: o.z - o.a }, go = d.go?.[o.id], len = o.z - o.a; by.set(o.t, x); x.days++
      if (o.x) x.miss++
      if (go && go[0] - o.a >= 10) x.late.push(go[0] - o.a)
      if (go && go[1] > 0 && !o.d && !o.x && go[1] < len * .6 && k < today()) x.short.push(go[1])
      x.off += slips(k).filter(s => s.id === o.id).length
    }
  }
  return [...by.values()].map(x => {
    const n = x.miss * 2 + x.late.length + x.short.length + x.off, says = [x.miss && `missed ${times(x.miss)}`, x.late.length && `started about ${span(near(mean(x.late)) || 5)} late ${times(x.late.length)}`, x.short.length && `stopped after ${span(near(mean(x.short)) || 5)} ${times(x.short.length)}`, x.off && `drifted off ${times(x.off)}`].filter(Boolean) as string[]
    const line = says.length ? says.join(', ') + '.' : '', worst = Math.max(x.miss, x.late.length, x.short.length, x.off)
    const tip = x.miss === worst && !FIXED.test(x.t) ? x.m >= 40 ? `Try ${span(Math.max(10, near(x.m / 2)))} instead of ${span(x.m)}. Small and done beats big and missed.` : `${clock(x.a)} may be the wrong time for it. Move it and see.`
      : x.late.length === worst && x.late.length ? `Keep the 10 minutes before ${clock(x.a)} empty, or plan it a little later.` : x.short.length === worst && x.short.length ? 'Plan it shorter, so you can finish it.' : x.off ? 'Phone in another room while you do this one.' : 'Life happens. Protect that time next week.'
    return { t: x.t, n, line: line[0]?.toUpperCase() + line.slice(1), tip }
  }).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 5)
}
export const weekdayShort = (k: string) => date(k).toLocaleDateString('en', { weekday: 'short' })
