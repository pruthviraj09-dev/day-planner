import { nowMin, sort, today, uid, type Block } from './time'
import { bed, blocks, day, patchDay, plan, put, routine, saved, usual, wake, withHabits } from './store'
import { carve, JOB } from './engine'
import { canWait } from './quick'
import { fit } from './routine'
import { isRep } from './repeat'

/** A kind of day to switch to. `rest` means habits take a break as well. */
export type Kind = { id: string; t: string; e?: string; rest?: boolean; b: Block[] }
const MEET = /\b(meeting|stand-?up|commut\w*)\b/i
/** Three to start with, worked out from your own work day. Saving one under the same name replaces it. */
export function readyMade(): Kind[] {
  const p = plan(); if (!p) return []
  const w = routine(p.weekday), home = w.filter(o => !/\bcommut/i.test(o.t)), calm = home.filter(o => !MEET.test(o.t) && !canWait(w, -1).some(x => x.id === o.id)); let packed = false
  const travel = calm.flatMap((o): Block[] => { if (!JOB.test(o.t)) return [o]; if (packed || o.z - o.a < 90) return [{ ...o, t: 'Travel' }]; packed = true; return [{ ...o, id: o.id + 'k', t: 'Pack bags', z: o.a + 45 }, { ...o, t: 'Travel', a: o.a + 45 }] })
  return [{ id: 'wfh', t: 'Work from home', e: '🏠', b: home }, { id: 'travel', t: 'Travel day', e: '✈️', rest: true, b: travel }, { id: 'sick', t: 'Sick day', e: '🤒', rest: true, b: calm.map(o => JOB.test(o.t) ? { ...o, t: 'Rest' } : o) }]
}
export const mine = () => saved<Kind[]>('kinds') ?? []
const low = (t: string) => t.trim().toLowerCase()
export const kinds = (): Kind[] => { const m = mine(), r = readyMade(); return [...r.map(k => { const own = m.find(x => low(x.t) === low(k.t)); return own ? { ...own, e: k.e, rest: k.rest } : k }), ...m.filter(x => !r.some(k => low(k.t) === low(x.t)))] }
/** Keeps a day under a name. Marks, habits and repeating things are left out, because they come by themselves. */
export const keepable = (b: Block[]) => b.filter(o => o.id[0] !== 'h' && !isRep(o.id))
export function saveKind(t: string, b: Block[]) { const n = { id: mine().find(x => low(x.t) === low(t))?.id ?? uid(), t: t.trim(), b: sort(b.map(o => ({ id: 'k' + uid(), t: o.t, a: o.a, z: o.z }))) }; put('kinds', { items: [...mine().filter(x => x.id !== n.id), n] }) }
export const dropKind = (id: string) => put('kinds', { items: mine().filter(x => x.id !== id) })

/** Switches a day to another kind, or back to the usual one with null. What is over, marked or added by you stays; only the rest changes. */
export function switchTo(k: string, to: Kind | null) {
  const now = k === today() ? nowMin() : -1, old = blocks(k), keep = old.filter(o => o.n || o.d || o.x || o.z <= now || o.id.startsWith('rest-'))
  let base: Block[] = (to ? to.b.map(o => ({ id: 'k' + uid(), t: o.t, a: o.a, z: o.z })) : usual(k)).filter(o => o.z > now && !keep.some(x => x.id === o.id || x.t === o.t && x.a === o.a))
  for (const cur of old) if (!keep.includes(cur) && cur.a <= now && cur.z > now) { // what is on now goes on if the new day has it too, and ends here if not
    const twin = base.find(o => o.a <= now && low(o.t) === low(cur.t))
    if (twin) { keep.push({ ...cur, z: twin.z }); base = base.filter(o => o !== twin) } else if (now - cur.a >= 5) keep.push({ ...cur, z: now })
  }
  const soon = Math.ceil((now + 1) / 5) * 5, floor = day(k).wakeAt != null ? Math.max(now, wake(k)) : now; base = base.map(o => o.a < floor ? { ...o, a: Math.max(soon, floor) } : o).filter(o => o.z - o.a >= 10)
  base = fit(base, Math.min(1440, bed(k))).b; for (const o of keep) base = carve(base, o.a, o.z)
  const all = sort([...base, ...keep]), b = to?.rest ? all : withHabits(k, all, Math.max(0, now))
  patchDay(k, { b, low: undefined, energyApplied: undefined, energyDeferred: undefined, tpl: to ? { id: to.id, t: to.t, ...(to.rest ? { rest: true } : {}), b: keepable(b).filter(o => !o.n) } : undefined })
}
export const kindOf = (k: string) => day(k).tpl ?? null
