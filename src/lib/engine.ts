import { known } from './known'
import { add, date, nowMin, pieces, sort, span, today, uid, type Block, type Task } from './time'
import { bed, blocks, day, holidays, isOff, prefs, wake } from './store'

export const FIXED = /\b(work|office|shift|meeting|commute|stand-?up|class|school|doctor|dentist|appointment|interview|flight|wake)\b/i
export const JOB = /\b(work|office|shift)\b/i
export const EASY = /\b(tv|netflix|relax|free|chill|scroll\w*|phone|gam(e|es|ing)|youtube|hobby|read|reading|rest|nap|me time|unwind|series|movie)\b/i
const OFFICE = /\b(bank|post office|call|doctor|dentist|pharmacy|appointment|insurance|passport)\b/i
export const DAYTIME = /\b(bank|post office|doctor|dentist|pharmacy|passport|insurance|haircut|clinic|salon)\b/i // only open in the day
const HARD = /\b(study|learn\w*|report|cod(e|ing)|project|presentation|writ(e|ing)|exam|course|gym|workout|run)\b/i
export const APPT = /\b(meeting|stand-?up|class|school|doctor|dentist|appointment|interview|flight)\b/i

export type Kind = 'at' | 'free' | 'lunch' | 'ease' | 'swap' | 'shift'
export type Option = { k: string; a: number; why: string; score: number; kind: Kind; b: Block[]; off?: boolean; replaces?: boolean; source?: Block[] }
type Moved = [string, number][]

export const CATS = {
  work: ['Work', '#9dd6fa'], travel: ['Commute', '#cfdde8'], food: ['Food', '#ffd66e'], health: ['Health', '#8fe3b4'],
  chill: ['Me time', '#d2bcff'], home: ['Home', '#ffbf98'], other: ['Everything else', '#ffb0c8'],
} as const
export type Cat = keyof typeof CATS
export const cat = (t: string): Cat =>
  JOB.test(t) || /\bmeeting\b/i.test(t) ? 'work' : /commut|travel|\bdrive\b|\btrain\b/i.test(t) && !/\blearn/i.test(t) ? 'travel' : /lunch|dinner|breakfast|cook|snack|\btea\b|coffee/i.test(t) ? 'food'
    : /gym|workout|walk|run\b|yoga|exercise|stretch|meditat|doctor|dentist|swim|water/i.test(t) ? 'health' : EASY.test(t) ? 'chill'
      : /clean|laundry|chore|grocer|dishes|\bshop|wake|ready|\brent|\bbill/i.test(t) ? 'home' : known(t)?.cat ?? 'other'

export const protectedBlock = (o: Block) => !!(o.id.startsWith('rest-') || o.d || o.x || o.n || /^[ph]/.test(o.id) || FIXED.test(o.t))

const names = (a: string[]) => a.length < 3 ? a.join(' and ') : `${a[0]}, ${a[1]} and ${a.length - 2} more`
export const carve = (b: Block[], a: number, z: number) => {
  const ids = new Set(b.map(o => o.id)) // the second half of a split block needs an id nobody else has
  return b.flatMap(o => o.a < z && o.z > a ? pieces(o, a, z).map(p => { if (p.id === o.id) return p; let id = p.id; while (ids.has(id)) id += 'b'; ids.add(id); return { ...p, id } }).filter(p => p.z - p.a >= 5) : [o])
}

/** Puts m minutes in at s and slides what follows until a gap absorbs it. Never moves fixed things or passes lim (bedtime). */
export function shove(b: Block[], s: number, m: number, lim: number): { b: Block[]; moved: Moved } | null {
  let cur = s + m
  const moved: Moved = [], out: Block[] = []
  if (cur > lim || b.some(o => o.a < s && o.z > s)) return null
  for (const o of b) {
    if (o.a < s || o.a >= cur) { out.push(o); continue }
    const by = cur - o.a
    if (o.id.startsWith('rest-') || FIXED.test(o.t) || o.d || o.x || o.z + by > lim) return null
    out.push({ ...o, a: cur, z: o.z + by }); moved.push([o.t, by]); cur = o.z + by
  }
  return { b: out, moved }
}
const movedText = (mv: Moved) => { const n = names(mv.map(x => x[0])); return mv.every(x => x[1] === mv[0][1]) ? `${n} ${mv.length > 1 ? 'move' : 'moves'} ${span(mv[0][1])} later.` : `${n} move a little later.` }

const PEAK = { morning: [0, 720], afternoon: [720, 1080], evening: [1080, 1440] }
export function onDay(task: Task, k: string, opt: { skip?: string; from?: Block[]; anytime?: boolean; id?: string } = {}): Option[] {
  const source = opt.from ?? blocks(k), b = sort(source.filter(o => o.id !== opt.skip)), out: Option[] = [], m = task.m
  const lim = Math.min(1440, bed(k)), up = wake(k), pk = PEAK[prefs().peak], hard = HARD.test(task.t)
  const push = (kind: Kind, a: number, why: string, score: number, nb: Block[], off = false) => {
    const fresh = hard && kind !== 'at' && a >= pk[0] && a < pk[1]
    out.push({ k, a, kind, off, source: opt.from ? undefined : source, replaces: kind === 'at' && score === 900, why: why + (fresh ? ` It is also your fresh time of day.` : ''), score: score + (fresh ? 16 : 0), b: sort([...nb, { id: opt.id ?? uid(), a, z: a + m, t: task.t, ...(task.taskId ? { taskId: task.taskId } : {}), ...(opt.id ? {} : { n: 1 as const }) }]) })
  }
  const open = DAYTIME.test(task.t)
  let lo = Math.max(up, task.lo, open ? 540 : 0)
  const hi = Math.min(lim, task.hi, open ? 1140 : 1440), live = !opt.anytime && k === today()
  if (live) lo = Math.max(lo, Math.ceil((nowMin() + 1) / 5) * 5)
  const s = task.start
  if (s != null && (!live || s >= nowMin()) && s >= up && s + m <= lim) {
    const hit = b.filter(x => x.a < s + m && x.z > s)
    if (!hit.length) push('at', s, 'You are free then.', 1000, b)
    else {
      const sh = shove(b, s, m, lim), job = hit.some(x => JOB.test(x.t))
      if (sh) push('at', s, movedText(sh.moved), 950, sh.b)
      if (hit.every(o => !protectedBlock(o) || JOB.test(o.t) && !APPT.test(o.t) && !o.d && !o.x && !o.n && !/^[ph]/.test(o.id))) push('at', s, job ? 'This is inside your work hours, so you would need time off.' : `${names([...new Set(hit.map(x => x.t))])} ${hit.length > 1 ? 'give' : 'gives'} up that time.`, 900, carve(b, s, s + m), job)
    }
  }
  // 1. time that is already free
  let end = lo, prev: Block | undefined = b.filter(x => x.a <= lo && x.z >= lo - 60).pop()
  for (const x of [...b.filter(x => x.z > lo), { id: '', a: hi, z: hi, t: '' }]) {
    const z = Math.min(x.a, hi)
    if (z - end >= m) {
      push('free', end, prev ? `Free time after ${prev.t}. Nothing else changes.` : 'Free time. Nothing else changes.', 100 - (end - lo) / 45, b)
      // a wide gap can also hold hard work in the fresh hours
      const f = Math.max(end, pk[0]); if (hard && f > end + 30 && f + m <= z) push('free', f, 'Free time. Nothing else changes.', 98 - (f - lo) / 45, b)
    }
    if (x.z > end) { end = x.z; prev = x }
  }
  for (const x of b) {
    if (protectedBlock(x) || x.a < lo || x.z > hi) continue
    const len = x.z - x.a
    // 2. a short errand in the lunch break
    if (/\blunch\b/i.test(x.t) && m <= 30 && len >= m * 2) push('lunch', x.z - m, `In your lunch break. You still get ${span(len - m)} to eat.`, OFFICE.test(task.t) ? 125 : 78, carve(b, x.z - m, x.z))
    // 3. shorten something easy
    else if (EASY.test(x.t)) {
      if (len - m >= 15) push('ease', x.a, `${x.t} gets shorter: ${span(len - m)} instead of ${span(len)}.`, 74, carve(b, x.a, x.a + m))
      else if (len >= m) push('swap', x.a, `Takes the place of ${x.t} this time.`, 45, carve(b, x.a, x.z))
    }
  }
  // 4. right after work, sliding the evening
  const work = b.filter(x => /\b(work|office|shift|commute)\b/i.test(x.t)).pop(), at = b.find(x => x.a >= Math.max(lo, work?.z ?? lo) && !FIXED.test(x.t))
  if (at && at.a + m <= hi) { const sh = shove(b, at.a, m, lim); if (sh?.moved.length) push('shift', at.a, movedText(sh.moved), 60, sh.b) }
  return out.sort((x, y) => y.score - x.score)
}

export function suggest(task: Task, skip?: string, view = today(), skipDay = view): Option[] {
  const base = task.k && task.k >= today() ? task.k : (view < today() ? today() : view)
  const o = onDay(task, base, { skip: base === skipDay ? skip : undefined })
  const few = o.length < 2 // late in the day: offer more from the next one
  const more = (k: string, less: number) => o.push(...onDay(task, k, { skip: k === skipDay ? skip : undefined }).slice(0, few ? 3 : 1).map(x => ({ ...x, score: x.score - less })))
  const away = DAYTIME.test(task.t)
  if (!task.k && (task.start == null || away && o.every(x => x.off))) {
    more(add(base, 1), 35)
    if ((task.m >= 90 || away && task.m > 30) && !isOff(base)) { // a long one suits the next day off, company holidays included
      for (let i = isOff(add(base, 1)) ? 2 : 1; i < 8; i++) if (isOff(add(base, i))) { more(add(base, i), task.start == null ? 40 : 200); break }
    }
  } else if (!o.length && !task.k) more(add(base, 1), 0)
  const seen = new Set<string>()
  return o.sort((x, y) => y.score - x.score).filter(x => { const id = x.k + x.a + (x.kind === 'at' ? x.why : ''); return !seen.has(id) && !!seen.add(id) }).slice(0, 4)
}

export const slot = (o: Option) => {
  if (o.k in holidays()) return ', your holiday'
  const w = blocks(o.k).filter(b => JOB.test(b.t))
  return !w.length ? '' : o.a < w[0].a ? ' before work' : o.a >= w[w.length - 1].z ? ' after work' : ''
}

/** Drag or resize: into free time, or pushing what follows; null when it would hit something fixed or sleep. */
export function move(k: string, id: string, a: number, z: number): Block[] | null {
  const all = blocks(k), me = all.find(b => b.id === id), rest = all.filter(b => b.id !== id), lim = Math.min(1440, bed(k))
  if (!me || me.id === day(k).nap?.id || !Number.isFinite(a) || !Number.isFinite(z) || z <= a || a < Math.min(wake(k), me.a) || z > lim) return null
  const nb = rest.some(o => o.a < z && o.z > a) ? shove(rest, a, z - a, lim)?.b : rest
  return nb ? sort([...nb, { ...me, a, z }]) : null
}

/** Where a dragged block would really land: right there, or before or after the thing it is held over, whichever is nearer. */
export function aim(k: string, id: string, a: number, z: number): { a: number; z: number; b: Block[] } | null {
  const here = move(k, id, a, z), all = blocks(k), me = all.find(b => b.id === id); if (here) return { a, z, b: here }
  const on = all.find(o => o.id !== id && o.a < a && o.z > a); if (!me || a === me.a || !on) return null
  for (const x of a - on.a <= on.z - a ? [on.a, on.z] : [on.z, on.a]) { if (Math.abs(x - a) > 60 || x === me.a) continue; const b = move(k, id, x, x + z - a); if (b) return { a: x, z: x + z - a, b } }
  return null
}

/** Running late: whatever is on now takes `by` more minutes and the rest of the day is laid out again. Easy things shrink first, then drop; tasks go to the waiting list. */
export function runLate(all: Block[], now: number, by: number, lim: number): { b: Block[]; shorter: string[]; dropped: Block[] } {
  const past = all.filter(b => b.z <= now || (b.d || b.x) && b.a <= now), rest = all.filter(b => !past.includes(b)), firm = rest.filter(b => b.id.startsWith('rest-') || (APPT.test(b.t) || b.d || b.x) && b.a > now)
  let line = rest.filter(b => !firm.includes(b))
  const shorter: string[] = [], dropped: Block[] = []
  const lay = () => {
    let cur = now + by
    const out: Block[] = []
    for (const o of line) {
      if (o.a <= now) { const end = JOB.test(o.t) && line.some(x => x !== o && JOB.test(x.t)) ? o.z + by : Math.max(o.z + by, now + by), z = Math.min(end, ...firm.filter(f => f.a >= o.z).map(f => f.a), lim); out.push({ ...o, z: Math.max(o.a + 1, z) }); cur = Math.max(cur, z); continue }
      let a = Math.max(o.a, cur), len = o.z - o.a
      if (JOB.test(o.t)) { if (o.z - a < 5) continue; len = o.z - a } // the working day still ends on time
      for (const f of firm) if (a < f.z && a + len > f.a) a = f.z
      out.push({ ...o, a, z: a + len }); cur = a + len
    }
    return out
  }
  let out = lay()
  const over = () => out.some(b => b.z > lim)
  if (over()) { line = line.map(o => { const l = o.z - o.a; if (o.a <= now || protectedBlock(o) || !EASY.test(o.t) || l <= 20) return o; shorter.push(o.t); return { ...o, z: o.a + Math.max(15, Math.round(l / 10) * 5) } }); out = lay() }
  while (over()) {
    const soft = line.filter(o => o.a > now && !JOB.test(o.t) && !/commut/i.test(o.t))
    const x = soft.filter(o => EASY.test(o.t)).pop() ?? soft.filter(o => o.n).pop() ?? soft.pop()
    if (!x) { out = out.map(b => ({ ...b, z: Math.min(b.z, lim) })).filter(b => b.z - b.a >= 5); break }
    dropped.push(x); line = line.filter(o => o !== x); out = lay()
  }
  return { b: sort([...past, ...firm, ...out]), shorter: shorter.filter(t => !dropped.some(d => d.t === t)), dropped }
}

/** How a day off joins up with the days around it, and whether one day of leave makes it better. */
export function stretch(k: string): string {
  if (!prefs().work.length) return 'No working days configured.'
  const run = (off: (x: string) => boolean) => { let a = k, z = k; for (let i = 0; i < 366 && off(add(a, -1)); i++) a = add(a, -1); for (let i = 0; i < 366 && off(add(z, 1)); i++) z = add(z, 1); return Math.round((+date(z) - +date(a)) / 864e5) + 1 }
  const n = run(isOff)
  for (const side of [-1, 1]) {
    let x = k; for (let i = 0; i < 366 && isOff(x); i++) x = add(x, side)
    if (isOff(x)) continue
    const w = run(y => y === x || isOff(y))
    if (w >= 4 && w - n >= 2) return `Take ${date(x).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'short' })} off too and you get ${w} days in a row.`
  }
  return n >= 3 ? `${n} days off in a row.` : ''
}

export const good = (b: Block[]) => b.length > 0 && b.filter(x => x.d).length / b.length >= .6
