import { carve, JOB } from './engine'
import { sort, uid, type Block } from './time'

/* The usual day, built and edited as blocks. */
export type Basics = { wake: number; start: number; end: number; lunch: number; commute: number }
export const BASICS: Basics = { wake: 390, start: 540, end: 1080, lunch: 780, commute: 45 }
export const DAY = 960 // 24 hours less 8 of sleep
export const rid = () => 'r' + uid()
const mk = (t: string, a: number, m: number): Block => ({ id: rid(), t, a, z: a + m })

/** A whole work day from five answers. Extras go in only where they fit. */
export function fromBasics({ wake, start, end, lunch, commute }: Basics): Block[] {
  const lim = Math.min(1440, wake + DAY), leave = start - commute, b: Block[] = []
  const ready = Math.min(30, leave - wake)
  if (ready >= 5) b.push(mk('Wake up and get ready', wake, ready))
  let cur = wake + Math.max(0, ready)
  if (leave - cur >= 75) { b.push(mk('Workout', cur, 45)); cur += 45 }
  if (leave - cur >= 15) b.push(mk('Breakfast', Math.max(cur, leave - 30), Math.min(30, leave - cur)))
  if (commute) b.push(mk('Commute', leave, commute))
  if (lunch > start && lunch + 60 < end) b.push(mk('Work', start, lunch - start), mk('Lunch', lunch, 60), mk('Work', lunch + 60, end - lunch - 60))
  else b.push(mk('Work', start, end - start))
  if (commute) b.push(mk('Commute', end, commute))
  cur = end + commute + 15
  for (const [t, m] of [['Cook dinner', 45], ['Dinner', 30], ['TV', 60]] as const) if (cur + m <= lim) { b.push(mk(t, cur, m)); cur += m }
  if (lim - 45 >= cur) b.push(mk('Read', lim - 45, 30))
  return sort(b.filter(x => x.z <= 1440))
}

/** Puts a block at a..z. Dropped inside work it splits work, like lunch does; otherwise it trims what it lands on and slides the rest later. */
export function place(all: Block[], me: Block): Block[] {
  let b = sort(all.filter(o => o.id !== me.id).map(o => ({ ...o })))
  const host = b.find(o => o.a < me.a && o.z > me.a)
  if (host && JOB.test(host.t) && !JOB.test(me.t)) b = sort(carve(b, me.a, me.z))
  else if (host) { if (me.a - host.a >= 10) host.z = me.a; else { const m = me.z - me.a; me = { ...me, a: host.z, z: host.z + m } } }
  let cur = me.z
  for (const o of b) { if (o.a < me.a) continue; if (o.a >= cur) break; const by = cur - o.a; o.a += by; o.z += by; cur = o.z }
  return sort([...b, me])
}

/** Start of the free gap nearest to `near` that holds m minutes, or null. */
export function gap(b: Block[], m: number, near: number, lo: number, hi: number): number | null {
  let best: number | null = null, end = lo
  for (const x of [...b, { a: hi, z: hi }]) {
    if (x.a - end >= m) { const a = Math.min(Math.max(near, end), x.a - m); if (best == null || Math.abs(a - near) < Math.abs(best - near)) best = a }
    end = Math.max(end, x.z)
  }
  return best
}

/** Brings an evening that runs past bedtime back in: slides things into earlier gaps, then shortens or drops the last ones. */
export function fit(all: Block[], lim: number): { b: Block[]; dropped: string[] } {
  const b = sort(all.map(o => ({ ...o }))), dropped: string[] = []
  for (let guard = 0; guard < 50 && b.some(o => o.z > lim); guard++) {
    const firm = b.reduce((m, o) => JOB.test(o.t) || /commut/i.test(o.t) ? Math.max(m, o.z) : m, 0)
    const eve = b.filter(o => o.a >= firm), need = eve.reduce((s, o) => s + o.z - o.a, 0)
    if (!eve.length) { b.forEach(o => { o.z = Math.min(o.z, lim) }); return { b: b.filter(o => o.z - o.a >= 5), dropped } }
    if (need <= lim - firm) { let cur = lim; for (const o of eve.reverse()) { const m = o.z - o.a; if (o.z <= cur) { cur = o.a; continue } o.z = cur; o.a = cur - m; cur = o.a } break }
    const x = eve[eve.length - 1], over = need - (lim - firm), m = x.z - x.a
    if (m - over >= 15) x.z -= over
    else { b.splice(b.indexOf(x), 1); dropped.push(x.t) }
  }
  return { b: sort(b), dropped }
}
