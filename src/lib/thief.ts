import { add, nowMin, sort, today, uid, type Block, type Task } from './time'
import { bed, blocks, setDay, sleepLength, wake } from './store'
import { carve, protectedBlock, shove } from './engine'

/** Something that wants a place after bedtime. `id` when it is in the day already. */
export type Late = { k: string; t: string; a: number; z: number; id?: string; /** what else changes with it */ i?: string }

/** What it takes from the night, or null when it ends in time. */
export function stolen(k: string, z: number) {
  const lim = bed(k), total = sleepLength(k), lost = Math.min(total, z - lim)
  return lost > 0 ? { bed: lim, up: lim + total, total, lost, left: total - lost, /** this many nights like it cost a whole one */ nights: Math.round(total / lost) } : null
}
/** The last free place before bedtime that is long enough. */
export function before(k: string, m: number, skip?: string): number | null {
  const lo = k === today() ? Math.max(wake(k), Math.ceil((nowMin() + 1) / 5) * 5) : wake(k)
  let end = Math.min(1440, bed(k))
  for (const o of sort(blocks(k).filter(b => b.id !== skip)).reverse()) { if (o.z <= end && end - o.z >= m) break; end = Math.min(end, o.a) }
  return k >= today() && end - m >= lo ? end - m : null
}
/** The ways out: earlier the same evening, the next day, or stopping at bedtime. Only one-off things can go to another day. */
export function ways(l: Late) {
  const m = l.z - l.a, next = add(l.k, 1), own = l.id ? blocks(l.k).find(b => b.id === l.id) : null, lim = bed(l.k), at = before(next, m)
  return { early: before(l.k, m, l.id), next: (!own || own.n) && at != null ? { k: next, a: at } : null, stop: lim - l.a >= 15 ? lim : null }
}
/** Puts it there. What is in the way moves along, or gives up the time when it cannot. Nothing goes past midnight. */
export function settleLate(l: Late, k: string, a: number, z: number) {
  const own = l.id ? blocks(l.k).find(b => b.id === l.id) : null, end = Math.min(1440, z), rest = blocks(k).filter(b => k !== l.k || b.id !== l.id)
  const me: Block = own ? { ...own, taskId: own.taskId ?? (own.n ? own.id : `${l.k}:${own.id}`), t: l.t, a, z: end, ...(l.i !== undefined ? { i: l.i || undefined } : {}) } : { id: uid(), t: l.t, a, z: end, n: 1 }
  if (a < 0 || end <= a) return false
  const hit = rest.filter(o => o.a < end && o.z > a), moved = hit.length ? shove(rest, a, end - a, 1440)?.b : rest
  if (!moved && hit.some(protectedBlock)) return false
  if (own && k !== l.k) setDay(l.k, blocks(l.k).filter(b => b.id !== l.id))
  setDay(k, sort([...(moved ?? carve(rest, a, end)), me])); return true
}
/** A typed time that runs into the night, ready for the bedtime thief. Null when it ends in time, is over already, or has no time. */
export function tooLate(t: Task, view = today()): Late | null {
  const k = t.k ?? (view < today() ? today() : view), a = t.start; if (a == null || k < today() || a < wake(k) || k === today() && a < nowMin()) return null
  return stolen(k, a + t.m) ? { k, t: t.t, a, z: a + t.m } : null
}
