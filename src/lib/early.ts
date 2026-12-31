import { nowMin, sort, today, type Block } from './time'
import { bed, blocks, setDay, ui } from './store'
import { cat, DAYTIME, FIXED, JOB } from './engine'
import { picks, type Pick } from './quick'

/* Finished before the planned end: the minutes that are left can be used, saved up, or simply enjoyed. Nothing moves by itself. */
/** Fewer minutes than this are not worth a question. */
export const SPARE = 10
/** A pause longer than this ends the chain: it was left free on purpose. */
const PAUSE = 15
/** Was this the thing for right now, with time to spare? The working day has its own question. */
export const isEarly = (o: Block, now = nowMin()) => o.a <= now && o.z - now >= SPARE && !JOB.test(o.t)
/** Fixed things, meals and anything done or missed keep their time. */
const stays = (o: Block) => !!o.d || !!o.x || FIXED.test(o.t) || cat(o.t) === 'food'

export type Up = { b: Block[]; /** what moves, at its new time */ moved: Block[]; by: number; /** what comes after it, and the free minutes before that */ then?: Block; free: number }
/** Starts the next thing now, and what follows it directly comes along. Null when the next thing cannot move. */
export function pullUp(all: Block[], id: string, now: number, night: number): Up | null {
  const o = all.find(b => b.id === id); if (!o) return null
  const start = Math.max(now, o.a + 5), after = sort(all.filter(b => b.id !== id && b.a >= start && !b.d && !b.x)), first = after[0]
  if (!first || stays(first) || first.a - start < SPARE) return null
  const by = first.a - start, moved: Block[] = []; let end = first.a
  for (const b of after) { if (stays(b) || b.a - end > PAUSE || DAYTIME.test(b.t) && b.a - by < 540) break; moved.push({ ...b, a: b.a - by, z: b.z - by }); end = b.z }
  if (!moved.length) return null
  const ids = new Set(moved.map(b => b.id)), rest = all.filter(b => !ids.has(b.id)).map(b => b.id === id ? { ...b, z: start } : b)
  if (moved.some(m => rest.some(b => b.a < m.z && b.z > m.a))) return null // something in between is in the way
  const done = moved[moved.length - 1].z, then = after[moved.length]
  return { b: sort([...rest, ...moved]), moved, by, then, free: Math.max(0, (then?.a ?? night) - done) }
}
/** From the waiting list first, then from the growth list. */
function pickFor(gap: number): Pick | undefined { const l = picks(gap).list; return l.find(p => p.from === 'list') ?? l.find(p => p.from === 'grow') }
/** The question that is open right now, with its answers worked out. It goes away when the time is used up. */
export function early() {
  const e = ui.early, now = nowMin(), k = today(); if (!e || e.k !== k || ui.run) return null
  const b = blocks(k), o = b.find(x => x.id === e.id); if (!o?.d || o.z - now < SPARE || b.some(x => x.id !== o.id && !x.d && !x.x && x.a <= now && x.z > now)) return null
  const next = sort(b.filter(x => x.a > now && !x.d && !x.x))[0], gap = Math.min(next?.a ?? bed(k), bed(k)) - now; if (gap < SPARE) return null
  return { o, next, gap, spare: o.z - now, up: pullUp(b, o.id, now, bed(k)), pick: pickFor(gap) }
}
export const moveUp = (u: Up) => setDay(today(), u.b)
