import { add, sort, today, type Block } from './time'
import { blocks, day, habits, patchDay, plan, prefs, put, rebuild, routine, setHabits, setPrefs, stored, type Routines } from './store'
import { cat, FIXED, JOB, shove } from './engine'

/* Learns how long things really take: from the timer, and from a tap when something is done. */
const low = (t: string) => t.trim().toLowerCase(), five = (n: number) => Math.max(5, Math.round(n / 5) * 5)
/** Work ends when it ends, and nobody should race through free time. */
export const learnable = (t: string) => !JOB.test(t) && cat(t) !== 'chill'
export const setReal = (k: string, id: string, m: number) => patchDay(k, { real: { ...day(k).real, [id]: Math.max(1, Math.round(m)) } })
export const NEED = 3, BACK = 60
export const median = (l: number[]) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 }

/** Everything measured in the last two months, by name. */
function samples() {
  const by = new Map<string, { t: string; l: number[] }>(), from = add(today(), -BACK)
  for (const k of stored().sort()) { const re = day(k).real; if (!re || k < from || k > today()) continue
    for (const o of blocks(k)) if (re[o.id] && learnable(o.t)) { const x = by.get(low(o.t)) ?? { t: o.t, l: [] }; x.l.push(re[o.id]); by.set(low(o.t), x) } }
  return by
}
/** How long it usually takes, once that is known. Used when you plan it again. */
export const learned = (t: string) => { const x = samples().get(low(t)); return x && x.l.length >= NEED ? five(median(x.l)) : undefined }

const usuals = (): Routines => ({ weekday: routine(plan()?.weekday ?? []), weekend: routine(plan()?.weekend ?? []) })
/** The length it has in the usual day, or as a habit. */
function planned(t: string): number | null {
  const u = usuals(), b = [...u.weekday, ...u.weekend].find(o => low(o.t) === t); if (b) return b.z - b.a
  return habits().find(h => low(h.t) === t)?.m ?? null
}
export type Truth = { t: string; plan: number; real: number; n: number; /** worth changing */ off: boolean }
export function truths(): Truth[] {
  return [...samples()].flatMap(([id, x]) => { const p = planned(id); if (!p || x.l.length < NEED) return []
    const real = five(median(x.l)), gap = Math.abs(real - p), no = prefs().honestNo?.[id]
    return [{ t: x.t, plan: p, real, n: x.l.length, off: gap >= Math.max(10, p * .2) && (no == null || Math.abs(no - real) >= 10) }] }).sort((a, b) => Math.abs(b.real - b.plan) - Math.abs(a.real - a.plan))
}
export const refuse = (x: Truth) => setPrefs({ honestNo: { ...prefs().honestNo, [low(x.t)]: x.real } })

/** Gives one block another length. What follows slides, or, if something fixed comes next, what is before it starts earlier. Null if there is no room. */
export function resize(all: Block[], id: string, m: number, lim: number): Block[] | null {
  const o = all.find(b => b.id === id)!, rest = sort(all.filter(b => b.id !== id)), next = rest.find(b => b.a >= o.z), firm = !!next && next.a - o.z < 5 && FIXED.test(next.t), free = (a: number, z: number) => !rest.some(b => b.a < z && b.z > a)
  const put = (b: Block[], a: number) => sort([...b, { ...o, a, z: a + m }])
  if (m <= o.z - o.a) return put(rest, firm ? o.z - m : o.a)
  if (free(o.a, o.a + m) && o.a + m <= lim) return put(rest, o.a)
  const s = shove(rest, o.a, m, lim); if (s) return put(s.b, o.a)
  let cur = o.z - m; const out: Block[] = [] // earlier: push the ones before it back until a gap takes it up
  for (const b of [...rest].reverse()) { if (b.a >= o.z || b.z <= cur) { out.push(b); continue }
    if (JOB.test(b.t) || FIXED.test(b.t) && !/^wake/i.test(b.t)) return null
    const by = b.z - cur; out.push({ ...b, a: b.a - by, z: cur }); cur = b.a - by }
  return cur >= 240 ? put(out, o.z - m) : null
}
/** The usual days with the honest length in them. Null if a day has no room for it. */
export function fitted(x: Truth): { r: Routines; wake: number | null } | null {
  const r = usuals(), was = r.weekday[0]?.a
  for (const w of ['weekday', 'weekend'] as const) for (const o of r[w].filter(b => low(b.t) === low(x.t))) { const b = resize(r[w], o.id, x.real, 1440); if (!b) return null; r[w] = b }
  // 8 hours of sleep still have to fit before the next morning
  const up = Math.min(r.weekday[0]?.a ?? 420, r.weekend[0]?.a ?? 420) + 960, wk = (r.weekday[0]?.a ?? 420) + 960
  if ((r.weekend.at(-1)?.z ?? 0) > Math.min(1440, up) || (r.weekday.at(-1)?.z ?? 0) > Math.min(1440, wk)) return null
  return { r, wake: r.weekday[0] && r.weekday[0].a !== was ? r.weekday[0].a : null }
}
export function accept(x: Truth): boolean {
  if (habits().some(h => low(h.t) === low(x.t))) setHabits(habits().map(h => low(h.t) === low(x.t) ? { ...h, m: x.real } : h))
  const f = fitted(x); if (!f) return false
  put('plan', { ...plan(), ...f.r }); stored().filter(k => k > today()).forEach(rebuild); return true
}

/** Something just finished that was not timed. At most two questions a day, and none once it is known. */
export function askTime(k: string, now: number): Block | null {
  if (k !== today() || prefs().honest === false || (day(k).timed ?? []).length >= 2) return null
  const s = samples()
  return blocks(k).filter(o => o.d && !day(k).real?.[o.id] && !day(k).timed?.includes(o.id) && o.z - o.a >= 10 && now >= o.a && now - o.z < 240 && learnable(o.t) && !/^wake/i.test(o.t) && planned(low(o.t)) && (s.get(low(o.t))?.l.length ?? 0) < 5).pop() ?? null
}
export const choices = (m: number) => [...new Set([.5, .75, 1.25, 1.5, 2].map(f => five(m * f)).filter(x => x !== m))].slice(0, 5)
export const answer = (k: string, id: string, m: number | null) => patchDay(k, { timed: [...(day(k).timed ?? []), id], ...(m ? { real: { ...day(k).real, [id]: m } } : {}) })
