import { add, nowMin, today, type Block } from './time'
import { bed, blocks, day, setDay, ui } from './store'
import { buyDone } from './buy'

/** What is over and has no mark yet. The thing the timer runs on is left alone. */
export const open = (k: string, now = nowMin()) => blocks(k).filter(o => !o.d && !o.x && (k < today() || o.z <= now) && !(ui.run?.k === k && ui.run.id === o.id))
/** The evening of today, or yesterday until noon when it was never finished. One open thing is asked about on its own. */
export function toTidy(now = nowMin()): string | null {
  const t = today(), y = add(t, -1)
  if (now >= bed(t) - 150 && !day(t).tidy && open(t, now).length > 1) return t
  return now < 720 && !day(y).tidy && blocks(y).some(o => o.d || o.x) && open(y, now).length > 1 ? y : null
}
/** By block: missed, and what was done instead. Everything else in `list` went as planned. */
export type Fix = Record<string, string>
export function tidy(k: string, list: Block[], fix: Fix) {
  const ids = new Set(list.map(o => o.id))
  setDay(k, blocks(k).map(o => !ids.has(o.id) ? o : o.id in fix ? { ...o, x: true, d: false, ...(fix[o.id].trim() ? { i: fix[o.id].trim() } : {}) } : { ...o, d: true, x: false }))
  for (const o of list) if (!(o.id in fix)) buyDone(o.t, k, true)
}
