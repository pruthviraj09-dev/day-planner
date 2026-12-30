import { add, date, today } from './time'
import { day, patchDay, plan, stored } from './store'
import { buys, lastDay, monthOf } from './buy'
import { allSpends } from './money'
import { trips } from './trips'

/* Days without spending. Bills do not count, because nobody can skip the rent. A day only counts when you said so: an empty day may just be a forgotten one. */
export type Kind = 'free' | 'spent' | 'away' | 'open'
function look() {
  const l = allSpends(), out = new Set([...l.filter(x => !x.trip).map(x => x.k), ...buys().flatMap(b => b.d ? [b.d] : [])]), trip = new Set(l.filter(x => x.trip).map(x => x.k)), all = trips()
  const on = (k: string) => all.some(x => x.from <= k && k <= x.to)
  return (k: string): Kind => out.has(k) ? 'spent' : trip.has(k) ? on(k) ? 'away' : 'spent' : day(k).noSpend ? 'free' : on(k) ? 'away' : 'open'
}
/** The first day there is anything to know about. */
export const since = () => [plan()?.from ?? today(), ...allSpends().map(x => x.k)].sort()[0]
export const markFree = (k: string, on: boolean) => patchDay(k, { noSpend: on })

/** The run up to now. Today may still be open, and days on a trip are skipped: they neither help nor hurt. */
export function streak(): number {
  const at = look(), t = today(), from = since(); let n = 0
  for (let k = at(t) === 'open' ? add(t, -1) : t; k >= from; k = add(k, -1)) { const x = at(k); if (x === 'away') continue; if (x !== 'free') break; n++ }
  return n
}
const marked = () => stored().filter(k => k <= today() && day(k).noSpend).sort()
export function bestFree(): number {
  const l = marked(); if (!l.length) return 0; const at = look(); let best = 0, n = 0
  for (let k = l[0]; k <= l[l.length - 1]; k = add(k, 1)) { const x = at(k); if (x === 'away') continue; n = x === 'free' ? n + 1 : 0; best = Math.max(best, n) }
  return best
}
export function bestMonth(): number { const at = look(), n = new Map<string, number>(); for (const k of marked()) if (at(k) === 'free') n.set(monthOf(k), (n.get(monthOf(k)) ?? 0) + 1); return Math.max(0, ...n.values()) }
export function freeMonth(m: string) {
  const at = look(), t = today(), from = since(), days = Array.from({ length: +lastDay(m).slice(8) }, (_, i) => { const k = add(m + '-01', i); return { k, x: at(k), can: k >= from && k <= t } })
  return { days, lead: (date(m + '-01').getDay() + 6) % 7, free: days.filter(d => d.can && d.x === 'free').length, open: days.filter(d => d.can && d.k < t && d.x === 'open').length }
}
