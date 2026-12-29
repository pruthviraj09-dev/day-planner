import { add, date, fmt, today } from './time'
import { holidays, isOff, leaves, prefs, put, relay, saved } from './store'

/** Paid leave: how many days a year, the month the leave year starts in, and which days are taken or planned. */
export type Leave = { total: number; start: number; /** by leave year: days used before they were noted here */ before?: Record<string, number>; days: Record<string, 1> }
export const leave = (): Leave | null => saved<Leave>('leave') ?? null
export const setLeave = (p: Partial<Leave>) => {
  const was = leaves(); put('leave', { items: { total: 0, start: 1, days: {}, ...leave(), ...p } }); const now = leaves()
  relay(k => (k in was) !== (k in now))
}
export const takeLeave = (ks: string[], on = true) => { const d = { ...leaves() }; for (const k of ks) if (on) d[k] = 1; else delete d[k]; setLeave({ days: d }) }
/** A normal working day, apart from any leave. Only these cost a day. */
export const costs = (k: string) => prefs().work.includes(date(k).getDay()) && !(k in holidays())

/** The leave year a day is in: its first and last day. */
export function leaveYear(k = today()): { from: string; to: string } {
  const m = leave()?.start ?? 1, y = +k.slice(0, 4) - (+k.slice(5, 7) < m ? 1 : 0), at = (y: number) => `${y}-${String(m).padStart(2, '0')}-01`
  return { from: at(y), to: add(at(y + 1), -1) }
}
export function balance(k = today()) {
  const l = leave(), { from, to } = leaveYear(k), ks = Object.keys(leaves()).filter(x => x >= from && x <= to && costs(x)), before = l?.before?.[from] ?? 0, planned = ks.filter(x => x > today()).length, taken = ks.length - planned + before
  return { from, to, total: l?.total ?? 0, before, taken, planned, left: (l?.total ?? 0) - taken - planned }
}

/** Leave that joins days off together: `cost` days of leave for `n` days in a row. */
export type Idea = { from: string; to: string; n: number; cost: number; take: string[]; hol: string[]; /** the same holiday with more leave */ more?: Idea }
const LOOK = 370, MOST = 5
export function ideas(): Idea[] {
  const t = today(), ks = Array.from({ length: LOOK }, (_, i) => add(t, i)), off = ks.map(isOff), hol = holidays(), all: Idea[] = []
  for (let i = 1; i < LOOK - 20; i++) {
    if (off[i - 1]) continue // it would really start earlier
    for (let j = i, cost = 0; j < Math.min(LOOK - 1, i + 18); j++) {
      if (!off[j]) cost++
      if (cost > MOST) break
      if (!cost || off[j + 1]) continue
      const n = j - i + 1, span = ks.slice(i, j + 1), hs = span.filter(k => k in hol && prefs().work.includes(date(k).getDay()))
      const plain = cost >= 5 ? cost + 4 : cost + 2 // what the same leave gives in a week without a holiday
      if (hs.length && n >= 4 && n > plain) all.push({ from: ks[i], to: ks[j], n, cost, take: span.filter((_, x) => !off[i + x]), hol: hs })
    }
  }
  const can = (x: Idea) => { const b = balance(x.take[0]), by = b.left; return x.cost <= by }
  const ok = all.filter(can).sort((a, b) => (b.n - b.cost - 2) / b.cost - (a.n - a.cost - 2) / a.cost || a.cost - b.cost || a.from.localeCompare(b.from)), out: Idea[] = []
  for (const x of ok) if (!out.some(o => o.from <= x.to && o.to >= x.from || o.hol.some(h => x.hol.includes(h)))) out.push(x)
  return out.sort((a, b) => a.from.localeCompare(b.from)).map(x => ({ ...x, more: ok.filter(y => y.cost > x.cost && y.n >= x.n + 3 && y.from <= x.from && y.to >= x.to).sort((a, b) => (b.n - b.cost) / b.cost - (a.n - a.cost) / a.cost || b.n - a.n)[0] }))
}
/** "Friday, January 15", or "Thu 14 and Fri 15 January" for more. */
export function says(ks: string[]): string {
  if (ks.length === 1) return fmt(ks[0], { weekday: 'long', day: 'numeric', month: 'long' })
  const p = ks.map((k, i) => `${fmt(k, { weekday: 'short' })} ${+k.slice(8)}${ks[i + 1]?.slice(0, 7) === k.slice(0, 7) ? '' : ' ' + fmt(k, { month: 'long' })}`)
  return `${p.slice(0, -1).join(', ')} and ${p.at(-1)}`
}
