import { nowMin, sort, today, uid, type Block } from './time'
import { bed, blocks, day, later, setDay, setLater, ui } from './store'
import { APPT, cat, EASY, FIXED, JOB, runLate } from './engine'
import { canWait } from './quick'
import { isRep } from './repeat'

/* The day started late, work ran over, or something is still open: lays the rest out again from a given minute. It only proposes. */
export type Laid = { b: Block[]; /** new times */ moved: Block[]; shorter: string[]; dropped: Block[] }
const open = (o: Block) => !o.d && !o.x, len = (o: Block) => o.z - o.a
/** Compares with the day as it was. Null when nothing changes, or when it would sit on top of something. */
function result(all: Block[], aside: Block[], put: Block[], shorter: string[], dropped: Block[]): Laid | null {
  if (put.some(p => aside.some(o => open(o) && o.a < p.z && o.z > p.a))) return null
  const moved = put.filter(p => { const o = all.find(x => x.id === p.id); return !o || o.a !== p.a || o.z !== p.z })
  return moved.length || dropped.length ? { b: sort([...aside, ...put]), moved: sort(moved), shorter, dropped } : null
}
/** What was planned from `from` on starts at `at` at the earliest. Gaps take up the delay, meetings stay, bedtime stays. */
export function layFrom(all: Block[], from: number, at: number, lim: number, skip: (o: Block) => boolean = () => false): Laid | null {
  const mine = sort(all.filter(o => open(o) && o.a >= from && !skip(o) && !(JOB.test(o.t) && o.z - at < 5) && !(APPT.test(o.t) && o.a < at))), ids = new Set(mine.map(o => o.id)); if (!mine.length) return null
  const r = runLate(mine.map(o => o.a >= at ? o : JOB.test(o.t) ? { ...o, a: at } : { ...o, a: at, z: at + len(o) }), at - 1, 1, lim)
  return result(all, all.filter(o => !ids.has(o.id)), r.b, r.shorter, r.dropped)
}
/** Up late: getting ready, food and the way to work come first. What does not fit before that is left out. */
export function wakeLate(all: Block[], from: number, at: number, lim: number): Laid | null {
  const mine = sort(all.filter(o => open(o) && o.a >= from)), end = mine.findIndex(o => FIXED.test(o.t) && !/^wake/i.test(o.t)), stop = mine[end]?.a ?? 0, room = stop - at
  if (end < 1 || room < 20) return layFrom(all, from, at, lim)
  const must = (o: Block) => /\b(wake|ready)\b/i.test(o.t) || cat(o.t) === 'food', sum = (l: Block[]) => l.reduce((s, o) => s + len(o), 0), dropped: Block[] = [], shorter: string[] = []
  let l = mine.slice(0, end)
  while (sum(l) > room) { const soft = l.filter(o => !must(o)), x = soft.filter(o => EASY.test(o.t)).pop() ?? soft.pop(); if (!x) break; dropped.push(x); l = l.filter(o => o !== x) }
  if (sum(l) > room) { const part = room / sum(l); l = l.map(o => { shorter.push(o.t); return { ...o, z: o.a + Math.max(5, Math.floor(len(o) * part / 5) * 5) } }); if (sum(l) > room) return layFrom(all, from, at, lim) }
  const lay = (wait: boolean) => { let cur = at; return l.map(o => { const a = wait ? Math.max(cur, o.a) : cur; cur = a + len(o); return { ...o, a, z: cur } }) }
  let put = lay(true); if (put.length && put[put.length - 1].z > stop) put = lay(false)
  const ids = new Set(mine.slice(0, end).map(o => o.id)); return result(all, all.filter(o => !ids.has(o.id)), put, shorter, dropped)
}
/** What should have begun by now and has no mark, starting now. Meals and the way home are left alone: they probably just were not ticked. */
export function catchUp(all: Block[], now: number, lim: number): (Laid & { first: Block }) | null {
  const go = day(today()).go ?? {}, was = (o: Block) => o.a < now && (o.a > now - 10 || o.a < now - 180 || cat(o.t) === 'food' || FIXED.test(o.t) || !!go[o.id])
  if (all.some(o => JOB.test(o.t) && open(o) && o.a <= now && o.z > now)) return null
  const due = sort(all.filter(o => open(o) && o.a < now && !was(o))); if (!due.length) return null
  const r = layFrom(all, due[0].a, Math.ceil(now / 5) * 5, lim, was); return r && { ...r, first: due[0] }
}
/** Saves it. One-off things without a place go to the waiting list. */
export function lay(r: Laid, k = today()) {
  const mine = r.dropped.filter(o => o.n || isRep(o.id)); setDay(k, r.b)
  if (mine.length) setLater([...later(), ...mine.map(o => ({ id: uid(), taskId: o.taskId ?? (o.n ? o.id : `${k}:${o.id}`), t: o.t, m: len(o) }))])
}
export type Shift = { k: string; why: 'work' | 'wake'; from: number; at: number }
/** The offer to move things, while it still helps. */
export function shift(now = nowMin()) {
  const s = ui.shift; if (!s || s.k !== today()) return null
  let all = blocks(s.k); const lim = Math.min(1440, bed(s.k)), job = all.filter(o => JOB.test(o.t) && !o.x).pop()
  // work really ended then, so the day should show it
  if (s.why === 'work' && job && job.z < s.at) all = all.map(o => o.id === job.id ? { ...o, z: s.at } : o)
  const r = s.why === 'wake' ? wakeLate(all, s.from, s.at, lim) : layFrom(all, s.from, s.at, lim)
  return r && (r.dropped.length || r.moved.some(o => o.z > now)) ? { ...s, r } : null
}
/** After a short night: what could wait today. */
export function tired() { const t = ui.tired; if (!t || t.k !== today() || day(t.k).low) return null; const l = canWait(blocks(t.k), nowMin()); return l.length ? { m: t.m, l } : null }
