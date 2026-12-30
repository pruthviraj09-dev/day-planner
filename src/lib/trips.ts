import { add, date, today, uid } from './time'
import { put, saved } from './store'
import { addSpend, allSpends, editSpend } from './money'
import { gift, giftOf } from './piggy'

/* Festival and trip mode: a small budget of its own. What is spent on it never counts in the normal month. */
export type Trip = { id: string; t: string; from: string; to: string; p: number; /** new expenses go to the normal month, though it is on */ off?: boolean; /** wrapped up, and what was left */ done?: string }
/** After the last day there is still a little time to note what was forgotten. */
export const LATE = 3
export const trips = (): Trip[] => saved<Trip[]>('trips') ?? []
const set = (l: Trip[]) => put('trips', { items: l })
export const addTrip = (f: Omit<Trip, 'id'>) => { const id = uid(); set([...trips(), { ...f, t: f.t.trim(), id }]); return id }
export const patchTrip = (id: string, p: Partial<Trip>) => set(trips().map(x => x.id === id ? { ...x, ...p } : x))
/** Its expenses go back to the normal month, so nothing you paid disappears. */
export function dropTrip(id: string) { set(trips().filter(x => x.id !== id)); put('spent', { items: allSpends().map(x => { if (x.trip !== id) return x; const { trip: _, ...rest } = x; return rest }) }) }

export const isOn = (x: Trip, k = today()) => !x.done && x.from <= k && k <= x.to
/** Can still take an expense: planned, going on, or only just over. */
export const open = (k = today()) => trips().filter(x => !x.done && k <= add(x.to, LATE)).sort((a, b) => +isOn(b, k) - +isOn(a, k) || a.from.localeCompare(b.from))
/** Where a new expense goes unless you say otherwise: the trip you are on. */
export const tripNow = (k = today()) => trips().find(x => isOn(x, k) && !x.off)
/** Over, and not wrapped up yet. */
export const back = (k = today()) => trips().find(x => !x.done && x.to < k)

const gap = (a: string, b: string) => Math.round((+date(b) - +date(a)) / 864e5)
export function tripView(x: Trip, k = today()) {
  const items = allSpends().filter(s => s.trip === x.id).sort((a, b) => b.k.localeCompare(a.k)), spent = items.reduce((n, s) => n + s.p, 0), left = x.p - spent, days = gap(x.from, x.to) + 1
  const used = items.filter(s => s.k === k).reduce((n, s) => n + s.p, 0), togo = k < x.from ? days : Math.max(0, gap(k, x.to) + 1), on = isOn(x, k)
  return { items, spent, left, days, on, /** the day you are on, from 1 */ n: gap(x.from, k) + 1, wait: gap(k, x.from), /** what today can still take, or each day before it starts */ day: togo ? Math.max(0, Math.floor((left + (on ? used : 0)) / togo) - (on ? used : 0)) : 0, part: x.p ? Math.min(1, spent / x.p) : 0 }
}
/** Notes an expense on a trip. True when this one took it over its budget. */
export function spendOn(id: string, t: string, p: number, k = today()): boolean {
  const x = trips().find(y => y.id === id); addSpend(t, p, k, id); if (!x) return false; const v = tripView(x, k); return v.left < 0 && v.left + p >= 0
}
/** Corrects an expense. When that changes a trip that is wrapped up, what it left in the piggy bank changes too. */
export function fixSpend(id: string, f: { t: string; p: number; k: string; trip: string | null }) {
  const was = allSpends().find(s => s.id === id)?.trip; editSpend(id, f)
  for (const x of trips()) if (x.done && (x.id === was || x.id === f.trip) && giftOf('trip-' + x.id)) gift('trip-' + x.id, tripView(x).left)
}
/** Closes a trip. What is left can go into the piggy bank. */
export function wrapTrip(id: string, pig: boolean) { const x = trips().find(y => y.id === id); if (!x) return; if (pig) gift('trip-' + id, tripView(x).left); patchTrip(id, { done: today() }) }
