import { add, clock, nowMin, sort, span, today, uid, type Block } from './time'
import { bed, blocks, day, later, patchDay, setDay, setLater, stored, ui, wake, type Later } from './store'
import { isRep } from './repeat'
import { fitting, growKey } from './grow'
import { APPT, carve, cat, DAYTIME, EASY, FIXED, JOB, onDay, protectedBlock, shove } from './engine'

/* ---------- low energy day: keep the essentials, let the rest wait ---------- */
const CARE = /\b(wake|ready|kids?|baby|school|medicine|meds|pills?|pick ?up|feed)\b/i
/** What could wait today. Work, travel, meals, appointments, rest and anything started or marked all stay. */
export const canWait = (b: Block[], now: number) => b.filter(o => !o.id.startsWith('rest-') && o.a > now && !o.d && !o.x && !FIXED.test(o.t) && !APPT.test(o.t) && !DAYTIME.test(o.t) && !CARE.test(o.t) && !EASY.test(o.t) && cat(o.t) !== 'food')
/** Takes these out of today. One-off tasks get free time in the coming week; daily things simply skip a day. */
export function lighten(out: Block[]): { moved: Block[]; skipped: Block[] } {
  const k = today(), gone = blocks(k).filter(b => out.some(o => o.id === b.id)), moved = gone.filter(b => b.n || isRep(b.id)), skipped = gone.filter(b => !moved.includes(b))
  setDay(k, blocks(k).filter(b => !gone.some(o => o.id === b.id))); patchDay(k, { low: [...(day(k).low ?? []), ...skipped] })
  for (const o of moved) {
    const task = { t: o.t, taskId: o.taskId ?? (o.n ? o.id : `${k}:${o.id}`), m: o.z - o.a, k: null, start: null, lo: 0, hi: 1440 }
    let spot; for (let i = 1; i <= 7 && !spot; i++) spot = onDay(task, add(k, i)).find(x => x.kind === 'free')
    if (spot) setDay(spot.k, spot.b); else setLater([...later(), { id: uid(), taskId: task.taskId, t: o.t, m: task.m }])
  }
  return { moved, skipped }
}
/** Puts back the daily things that still have their time free. */
export function restore() {
  const k = today(), b = blocks(k), now = nowMin(), low = day(k).low ?? []
  const back: Block[] = []
  for (const o of sort([...low])) if (o.a > now && o.a >= wake(k) && o.z <= Math.min(1440, bed(k)) && ![...b, ...back].some(x => x.id === o.id || x.a < o.z && x.z > o.a)) back.push(o)
  const remaining = low.filter(o => !back.includes(o))
  patchDay(k, { b: sort([...b, ...back]), low: remaining.length ? remaining : undefined, energyApplied: back.length ? undefined : day(k).energyApplied, energyDeferred: day(k).energyDeferred?.filter(id => !back.some(o => o.id === id)) })
  return back
}

/* ---------- "I have 20 minutes" ---------- */
export type Pick = { from: 'list' | 'day' | 'idea' | 'grow'; t: string; m: number; why: string; id?: string; left?: number }
// Work may contain a short, explicitly selected desk break; a just-completed activity can release its unused tail.
const guarded = (o: Block, k: string, released = ui.early?.k === k ? ui.early.id : undefined) => protectedBlock(o) && !(JOB.test(o.t) && !APPT.test(o.t) && !o.d && !o.x && !o.n) && !(o.d && released === o.id)
const IDEAS: [string, number][] = [['Short walk', 15], ['Tidy one corner', 10], ['Call someone you miss', 15], ['Read', 20], ['Stretch', 5]], DESK: [string, number][] = [['Clear your inbox', 15], ['Plan tomorrow', 10], ['Short walk', 10], ['Stretch', 5]]
export function picks(mins: number): { room: number; next?: Block; list: Pick[] } {
  const k = today(), now = nowMin(), b = blocks(k), next = b.find(o => o.a > now && protectedBlock(o)), room = Math.min(mins, bed(k) - now, 1440 - now, next ? next.a - now : 1440)
  if (room < 5) return { room, next, list: [] }
  const occupied = b.some(o => o.a <= now && o.z > now && guarded(o, k)); if (occupied) return { room: 0, next, list: [] }
  const desk = b.some(o => o.a <= now && o.z > now && JOB.test(o.t)), can = (t: string) => (!DAYTIME.test(t) || now >= 540 && now + 10 <= 1140) && !(desk && ['home', 'health', 'chill'].includes(cat(t)) && !DAYTIME.test(t))
  const mine = later().filter(i => { const t = i.timing; return can(i.t) && t?.start == null && (!t?.k || t.k === k) })
  const fit = mine.filter(i => i.m <= room).sort((x, y) => +!!y.from - +!!x.from || y.m - x.m)
  const soon = b.filter(o => o.a > now && !o.d && !o.x && o.z - o.a <= room && can(o.t) && !FIXED.test(o.t) && !EASY.test(o.t) && !o.id.startsWith('rest-') && cat(o.t) !== 'food')
  const big = room >= 10 ? mine.filter(i => i.m > room) : []
  return { room, next, list: [
    ...fit.map((i): Pick => ({ from: 'list', id: i.id, t: i.t, m: i.m, why: i.from ? 'Left over from an earlier day. It fits now.' : 'From your waiting list. It fits now.' })),
    ...soon.map((o): Pick => ({ from: 'day', id: o.id, t: o.t, m: o.z - o.a, why: `Planned for ${clock(o.a)}. Do it now and have that time free.` })),
    ...big.map((i): Pick => ({ from: 'list', id: i.id, t: i.t, m: room, left: i.m - room, why: `A start on it. ${span(i.m - room)} stays on your list.` })),
    ...(desk || day(k).low ? [] : fitting(room)).map((x): Pick => ({ from: 'grow', id: x.id, t: x.t, m: x.now, why: x.next ? `First step: ${x.next}.` : 'It moves you forward, a little at a time.' })),
    ...(desk ? DESK : IDEAS).filter(([t]) => !b.some(o => o.t === t && !o.d)).map(([t, m]): Pick => ({ from: 'idea', t, m: Math.min(m, room), why: 'Not on your list, just a good use of a short gap.' }))] }
}
/** Puts the pick on today's schedule from this minute and returns its block. */
export function startPick(p: Pick, released?: string): Block | null {
  if (stored().some(k => !!day(k).nap)) return null
  const k = today(), now = nowMin(), z = now + p.m, all = blocks(k), was = p.from === 'day' ? all.find(o => o.id === p.id) : undefined
  if (all.some(o => o !== was && o.a < z && o.z > now && guarded(o, k, released))) return null
  // what is on now makes room; what follows slides later if it can, or gets shorter
  if (p.from === 'day' && !was || p.from === 'list' && !later().some(i => i.id === p.id) || z > Math.min(1440, bed(k))) return null
  const rest = all.filter(o => o !== was).flatMap(o => o.a < now && o.z > now ? o.d || o.x ? [{ ...o, z: now }] : carve([o], now, z) : [o])
  const mine: Block = was ? { ...was, a: now, z } : { id: uid(), taskId: p.from === 'list' ? later().find(i => i.id === p.id)?.taskId ?? p.id : p.from === 'grow' && p.id ? growKey(p.id) : undefined, a: now, z, t: p.t, n: 1 }
  setDay(k, unique([...(shove(rest, now, p.m, Math.min(1440, bed(k)))?.b ?? carve(rest, now, z)), mine]))
  if (p.from === 'list') setLater(later().flatMap((i): Later[] => i.id !== p.id ? [i] : p.left ? [{ ...i, m: p.left }] : []))
  return mine
}
const unique = (b: Block[]) => { const seen = new Set<string>(); return b.map(o => { let id = o.id; while (seen.has(id)) id += 'b'; seen.add(id); return { ...o, id } }) }
