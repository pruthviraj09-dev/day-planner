import { add, nowMin, readTask, today, uid, type Block, type Task } from './time'
import { bed, blocks, day, later, patchDay, put, saved, setDay, setLater, wake, type Later } from './store'
import { suggest, type Option } from './engine'
import { addTo } from './dates'
import { buyDone } from './buy'
import { isRep } from './repeat'
import { learned } from './honest'

/* ---------- small steps ----------
   Kept by a stable instance key, independent of title. Recurring definitions are shared but completion is per occurrence. */
export type Step = { id: string; t: string; d?: boolean }
const low = (t: string) => t.trim().toLowerCase(), all = () => saved<Record<string, Step[]>>('steps') ?? {}
export const taskKey = (o: Block, k: string) => o.taskId ?? (o.n ? o.id : `${k}:${o.id}`)
const scoped = (id: string) => `@${id}`
const template = (id: string) => /^\d{4}-\d\d-\d\d:(p.+)$/.exec(id)?.[1]
export const steps = (t: string, id?: string): Step[] => { const l = all(); if (!id) return l[low(t)] ?? []; const rep = template(id); return l[scoped(id)] ?? (rep && l[scoped(rep)] ? l[scoped(rep)].map(({ id, t }) => ({ id, t })) : []) }
export function setSteps(t: string, l: Step[], id?: string) { const key = id ? scoped(id) : low(t), { [key]: _, ...rest } = all(), rep = id && template(id); put('steps', { ...(id ? { schema: 2 } : {}), items: { ...rest, ...(id || l.length ? { [key]: l } : {}), ...(rep ? { [scoped(rep)]: l.map(({ id, t }) => ({ id, t })) } : {}) } }) }
/** A task that starts again starts with open steps, so a packing list can be used every time. */
export const freshSteps = (t: string) => { if (steps(t).some(s => s.d)) setSteps(t, steps(t).map(({ id, t }) => ({ id, t }))) }
/** The steps go along when a task gets another name. */
export function renameSteps(was: string, now: string) { if (low(was) === low(now) || !steps(was).length) return; const l = steps(was); setSteps(was, []); if (!steps(now).length) setSteps(now, l) }

/* ---------- waiting for a time ---------- */
export const taskOf = (i: Later): Task => ({ k: null, start: null, lo: 0, hi: 1440, ...i.timing, t: i.t, m: i.m, taskId: i.taskId ?? i.id })
/** One thing as it was typed. With a day or a time in it, it goes straight there; otherwise it waits. */
export function addTask(text: string): Option | null {
  const t = readTask(text, learned)
  if (t.k || t.start != null) return addTo(today(), t, text)
  setLater([...later(), { id: uid(), text, t: t.t, m: t.m, timing: t }]); return null
}
/** Puts a waiting task on a day: at its own time if it has one that is free, otherwise where there is room. */
export function placeOn(i: Later, k: string): Option | null {
  if (k < today()) return null
  const t = { ...taskOf(i), k }, here = (x: Option) => x.k === k && !x.off, room = (x: Option) => here(x) && x.kind !== 'at' && x.kind !== 'swap'
  const o = (t.start != null ? suggest(t, undefined, k).find(x => here(x) && x.kind === 'at' && !x.replaces) : undefined) ?? suggest({ ...t, start: null }, undefined, k).find(room) ?? suggest({ ...t, start: null, lo: 0, hi: 1440 }, undefined, k).find(room)
  if (!o) return null
  setDay(k, o.b); setLater(later().filter(x => x.id !== i.id)); return o
}
export function editLater(id: string, p: { t?: string; m?: number }) {
  setLater(later().map(i => { if (i.id !== id) return i; const t = p.t?.trim(); if (!t || t === i.t) return { ...i, ...(p.m ? { m: p.m } : {}) }; const { text: _, ...x } = i; return { ...x, t, m: p.m ?? i.m } }))
}
/** Takes something off its day again. It keeps its length and waits for a new time. */
export function toList(k: string, o: Block) { setDay(k, blocks(k).filter(b => b.id !== o.id)); setLater([...later(), { id: uid(), taskId: taskKey(o, k), t: o.t, m: o.z - o.a }]) }

/* ---------- planned ---------- */
export const isTask = (o: Block) => !!o.n || isRep(o.id)
export type Planned = { k: string; free: number; l: Block[] }
/** The coming days with what you added to them, and the longest free stretch. */
export function board(n = 7): Planned[] {
  return Array.from({ length: n }, (_, i) => {
    const k = add(today(), i), b = blocks(k), z = Math.min(1440, bed(k)), a = Math.min(z, i ? wake(k) : Math.max(wake(k), nowMin()))
    let at = a, free = 0; for (const o of b) { free = Math.max(free, Math.min(o.a, z) - at); at = Math.max(at, Math.min(o.z, z)) } free = Math.max(free, z - at)
    return { k, free, l: b.filter(o => isTask(o) && !o.d && !o.x) }
  })
}
/** Things you added after those days. */
export const further = (n = 7, span = 90) => Array.from({ length: span - n }, (_, i) => add(today(), n + i)).flatMap(k => (day(k).b ?? []).filter(o => o.n && !o.d && !o.x).map(o => ({ k, o })))

/* ---------- done ---------- */
/** Ticked off without ever being planned, or before its day came. */
function note(t: string, m: number, taskId: string) { const k = today(); patchDay(k, { did: [...(day(k).did ?? []), { id: uid(), t, m, taskId }] }); buyDone(t, k, true) }
export function doneLater(i: Later) { setLater(later().filter(x => x.id !== i.id)); note(i.t, i.m, i.taskId ?? i.id) }
export function doneEarly(k: string, o: Block) { setDay(k, blocks(k).filter(b => b.id !== o.id)); note(o.t, o.z - o.a, taskKey(o, k)) }
export type Did = { k: string; id: string; t: string; m: number; taskId?: string; /** it had a place in the day */ b?: Block }
export const doneLately = (n = 7): Did[] => Array.from({ length: n }, (_, i) => add(today(), -i)).flatMap(k => [...(day(k).did ?? []).map(x => ({ k, ...x })), ...(day(k).b ?? []).filter(o => isTask(o) && o.d).map(b => ({ k, id: b.id, t: b.t, m: b.z - b.a, b }))].reverse())
export function notDone(x: Did) {
  buyDone(x.t, x.k, false)
  if (x.b) return setDay(x.k, blocks(x.k).map(o => o.id === x.id ? { ...o, d: false } : o))
  patchDay(x.k, { did: (day(x.k).did ?? []).filter(d => d.id !== x.id) }); setLater([...later(), { id: uid(), taskId: x.taskId ?? x.id, t: x.t, m: x.m }])
}

/* ---------- the page, sorted ---------- */
export type Tray = { id: 'quick' | 'mid' | 'big'; name: string; l: Later[]; m: number }
/** What waits, by how long it takes. What is left from an earlier day comes first in its tray. */
export function trays(l: Later[] = later()): Tray[] {
  const of = (i: Later): Tray['id'] => i.m <= 15 ? 'quick' : i.m < 60 ? 'mid' : 'big'
  return ([['quick', 'Quick wins'], ['mid', 'Under an hour'], ['big', 'Big ones']] as const).map(([id, name]) => { const x = l.filter(i => of(i) === id); return { id, name, l: [...x.filter(i => i.from), ...x.filter(i => !i.from)], m: x.reduce((s, i) => s + i.m, 0) } }).filter(x => x.l.length)
}
/** The last days as a card with stamps, oldest first. */
export const stamps = (n = 7) => { const l = doneLately(n); return Array.from({ length: n }, (_, i) => { const k = add(today(), i - n + 1); return { k, n: l.filter(x => x.k === k).length } }) }
