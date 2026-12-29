import { add, date, today } from './time'
import { blocks, day, habits, plan, put, saved } from './store'
import { cat, JOB, type Cat } from './engine'
import { monday } from './report'

/** The task you skip most turns into a monster for a week. Doing it three times beats it. */
export type Boss = { t: string; m: number; /** how often it was skipped */ n: number }
export const LIVES = 3, PRIZE = 50
const low = (t: string) => t.trim().toLowerCase()
export const bosses = () => saved<Record<string, Boss>>('boss') ?? {}
/** The most skipped thing of the two weeks before, if it is still part of your days. */
export function pick(m: string): Boss | null {
  const by = new Map<string, Boss & { last: string }>(), p = plan(); if (!p) return null
  for (let i = 1; i <= 14; i++) { const k = add(m, -i); for (const o of day(k).b ?? []) if (o.x && !JOB.test(o.t) && !['food', 'travel'].includes(cat(o.t)) && !/^wake/i.test(o.t)) { const x = by.get(low(o.t)); by.set(low(o.t), { t: x?.t ?? o.t, m: x?.m ?? o.z - o.a, n: (x?.n ?? 0) + 1, last: x?.last ?? k }) } }
  const live = new Set([...Array.from({ length: 7 }, (_, i) => blocks(add(m, i))).flat().map(o => low(o.t)), ...habits().map(h => low(h.t))]), last = bosses()[add(m, -7)]
  const x = [...by.values()].filter(b => b.n >= 2 && live.has(low(b.t))).sort((a, b) => b.n - a.n || +(low(a.t) === low(last?.t ?? '')) - +(low(b.t) === low(last?.t ?? '')) || a.t.localeCompare(b.t))[0]
  return x ? { t: x.t, m: x.m, n: x.n } : null
}
/** Settles who this week's monster is, once, so it does not change halfway. */
export function wakeBoss() { const m = monday(today()); if (!plan() || bosses()[m] || add(m, 6) < plan()!.from) return; const b = pick(m); if (b) put('boss', { items: { ...bosses(), [m]: b } }) }
export function hits(m: string, b: Boss): number { return Array.from({ length: 7 }, (_, i) => add(m, i)).reduce((s, k) => s + blocks(k).filter(o => o.d && low(o.t) === low(b.t)).length + habits().filter(h => low(h.t) === low(b.t) && day(k).h?.includes(h.id) && !blocks(k).some(o => o.id === 'h' + h.id && o.d)).length, 0) }
export const beaten = () => Object.entries(bosses()).filter(([m, b]) => hits(m, b) >= LIVES).map(([m, b]) => ({ m, b })).sort((a, z) => z.m.localeCompare(a.m))
export function boss() { const m = monday(today()), b = bosses()[m]; if (!b) return null; const h = Math.min(LIVES, hits(m, b)); return { m, b, h, left: LIVES - h, days: 7 - (date(today()).getDay() + 6) % 7 } }
export const isBoss = (t: string) => { const x = bosses()[monday(today())]; return !!x && low(x.t) === low(t) }
/** Each kind of task grows its own monster. */
const NAMES: Partial<Record<Cat, string[]>> = { health: ['Couchzilla', 'Sir Sofa'], home: ['Dust Goblin', 'Count Clutter'], chill: ['Grumblepuff', 'Moody Blob'] }
export const nameOf = (b: Boss) => { const l = NAMES[cat(b.t)] ?? ['Captain Later', 'Professor Tomorrow']; return l[[...low(b.t)].reduce((s, c) => s + c.charCodeAt(0), 0) % l.length] }
export const shape = (b: Boss) => { const i = ['health', 'home', 'chill'].indexOf(cat(b.t)); return i < 0 ? 3 : i }
