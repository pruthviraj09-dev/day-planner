import { add, date, today, uid } from './time'
import { day, patchDay, put, saved } from './store'

/** Something to stop doing. A slip is written on its day, so the clean days count themselves. */
export type Quit = { id: string; t: string; from: string }
export type Bad = { /** the habit */ id: string; n: number; /** what set it off */ w?: string }
export const quits = () => saved<Quit[]>('quit') ?? []
export const bads = (k: string): Bad[] => day(k).bad ?? []
export const slipOn = (id: string, k: string) => bads(k).find(b => b.id === id && b.n > 0)
export const addQuit = (t: string) => put('quit', { items: [...quits(), { id: uid(), t: t.trim(), from: today() }] })
export const dropQuit = (id: string) => put('quit', { items: quits().filter(q => q.id !== id) })
/** One more time on that day. A day before the start moves the start back. */
export function slipQuit(id: string, k: string, w?: string) {
  const was = bads(k).find(b => b.id === id); patchDay(k, { bad: [...bads(k).filter(b => b.id !== id), { id, n: (was?.n ?? 0) + 1, ...(w?.trim() || was?.w ? { w: w?.trim() || was!.w } : {}) }] })
  if (quits().some(q => q.id === id && q.from > k)) put('quit', { items: quits().map(q => q.id === id ? { ...q, from: k } : q) })
}
export const clearSlip = (id: string, k: string) => patchDay(k, { bad: bads(k).filter(b => b.id !== id) })

/** Days in a row without it, today included as long as it stays clean, and the best run so far. */
export function clean(q: Quit): { now: number; best: number } {
  let now = 0, best = 0; for (let k = q.from; k <= today(); k = add(k, 1)) { now = slipOn(q.id, k) ? 0 : now + 1; best = Math.max(best, now) }
  return { now, best }
}
export const GOALS = [3, 7, 14, 30, 60, 100, 200, 365]
export const goal = (n: number) => GOALS.find(g => g > n) ?? (Math.floor(n / 365) + 1) * 365
/** What set it off most, your own words first in the list to tap. */
export function triggers(): string[] { const c = new Map<string, number>(); for (let i = 0, k = today(); i < 90; i++, k = add(k, -1)) for (const b of bads(k)) if (b.w) c.set(b.w, (c.get(b.w) ?? 0) + 1); return [...new Set([...[...c].sort((a, b) => b[1] - a[1]).map(x => x[0]), 'Stress', 'Bored', 'Tired', 'With friends', 'Late at night'])].slice(0, 6) }

/** How it went over some days, next to the same number of days before. */
export function quitReport(from: string, n: number) {
  const span = (q: Quit, a: string) => { const ks = Array.from({ length: n }, (_, i) => add(a, i)).filter(k => k >= q.from && k <= today()), hit = ks.filter(k => slipOn(q.id, k)); return { days: ks.length, hit, times: hit.reduce((s, k) => s + slipOn(q.id, k)!.n, 0) } }
  return quits().map(q => {
    const a = span(q, from), z = span(q, add(from, -n)), why = new Map<string, number>(), wd = new Map<number, number>()
    for (const k of a.hit) { const w = slipOn(q.id, k)!.w; if (w) why.set(w, (why.get(w) ?? 0) + 1); wd.set(date(k).getDay(), (wd.get(date(k).getDay()) ?? 0) + 1) }
    const top = <T,>(m: Map<T, number>) => [...m].sort((x, y) => y[1] - x[1])[0]
    return { q, days: a.days, clean: a.days - a.hit.length, hit: a.hit, times: a.times, /** null when there is nothing to compare with */ was: z.days === n && a.days === n ? z.times : null, why: top(why)?.[0] ?? null, weekday: (top(wd)?.[1] ?? 0) > 1 ? top(wd)[0] : null }
  }).filter(x => x.days > 0)
}
