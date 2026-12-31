import { add, nowMin, today, uid } from './time'
import { bed, blocks, day, patchDay, prefs, put, saved, stored, ui, wake } from './store'

/** Something that moves you forward, for when time is free. `m` is a good length, `next` the small step to begin with. */
export type Grow = { id: string; t: string; m: number; next?: string }
/** There until you change the list. */
export const START: Grow[] = [
  { id: 'resume', t: 'Refine resume', m: 30 }, { id: 'portfolio', t: 'Improve portfolio', m: 45 },
  { id: 'project', t: 'Build project', m: 60 }, { id: 'ai', t: 'Study applied AI', m: 45 }]
export const MORE: Omit<Grow, 'id'>[] = [
  { t: 'Practise interview questions', m: 30 }, { t: 'Solve a coding problem', m: 30 }, { t: 'Update LinkedIn', m: 20 }, { t: 'Read a tech article', m: 20 }, { t: 'Practise English', m: 20 }, { t: 'Write a blog post', m: 45 }]
export const ROOM = 20, ENOUGH = 120
export const growth = (): Grow[] => saved<Grow[]>('grow') ?? START
const set = (items: Grow[]) => put('grow', { items })
export const addGrow = (t: string, m = 30) => set([...growth(), { id: uid(), t: t.trim(), m }])
export const patchGrow = (id: string, p: Partial<Omit<Grow, 'id'>>) => set(growth().map(x => { if (x.id !== id) return x; const y = { ...x, ...p }; if (!y.next?.trim()) delete y.next; return y }))
export const dropGrow = (id: string) => set(growth().filter(x => x.id !== id))

/** How it is kept on a block, so its time is counted whatever the block is called. */
export const growKey = (id: string) => 'grow-' + id
/** Minutes done by thing, in the last days up to `k`. */
export function put7(k = today(), n = 7): Record<string, number> {
  const out: Record<string, number> = {}
  for (let i = 0; i < n; i++) { const d = day(add(k, -i))
    for (const x of [...(d.b ?? []).filter(o => o.d).map(o => ({ id: o.taskId, m: o.z - o.a })), ...(d.did ?? []).map(o => ({ id: o.taskId, m: o.m }))]) if (x.id?.startsWith('grow-')) out[x.id.slice(5)] = (out[x.id.slice(5)] ?? 0) + x.m }
  return out
}
export type Fit = Grow & { /** minutes that fit now */ now: number; /** minutes in the last 7 days */ week: number }
/** What fits into `room` minutes, the most neglected first. Nothing that is still planned for today. */
export function fitting(room: number): Fit[] {
  const week = put7(), planned = new Set(blocks(today()).filter(o => !o.d && !o.x).map(o => o.taskId))
  return growth().filter(x => !planned.has(growKey(x.id)) && !blocks(today()).some(o => !o.d && !o.x && o.t === x.t))
    .map((x, i) => ({ ...x, now: Math.min(x.m, Math.floor(room / 5) * 5), week: week[x.id] ?? 0, i }))
    .filter(x => x.now >= 15).sort((a, b) => a.week - b.week || +(b.now === b.m) - +(a.now === a.m) || a.i - b.i).map(({ i: _, ...x }) => x)
}
/** The free time right now, with a few good uses for it. Null when it is better to leave you alone. */
export function growAsk(now = nowMin()): { room: number; until: number; next?: string; list: Fit[] } | null {
  const k = today(), d = day(k), b = blocks(k); if (prefs().grow === false || ui.run || !b.length && !stored().length) return null
  // a hard day, a sick day or a nap is for rest, and so is the last hour before bed
  if (d.low || d.tpl?.rest || d.nap || (d.energy ?? 3) <= 1 || (d.growNo ?? 0) > now) return null
  if (now < wake(k) || b.some(o => o.a <= now && o.z > now && !o.d && !o.x)) return null
  const after = b.filter(o => o.a > now && !o.d && !o.x).sort((x, y) => x.a - y.a)[0], until = Math.min(after?.a ?? 1440, bed(k) - 60), room = until - now
  if (room < ROOM || Object.values(put7(k, 1)).reduce((s, m) => s + m, 0) >= ENOUGH) return null
  const list = fitting(room).slice(0, 3); return list.length ? { room, until, next: after?.a === until ? after.t : undefined, list } : null
}
/** Rest it is: stays quiet for two hours. */
export const restNow = () => patchDay(today(), { growNo: nowMin() + 120 })
