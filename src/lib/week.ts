import { add, date, sort, today, type Block, type Task } from './time'
import { blocks, day, holidays, later, plan, prefs, put, saved, setDay, setLater, setPrefs, type Later } from './store'
import { onDay, type Option } from './engine'
import { monday } from './report'
import { bills, unpaid } from './money'

/** A main goal of a week. It lives as a block in the schedule; `b` is that block. */
export type Goal = { id: string; t: string; m: number; b: string }
export const goalsOf = (m: string): Goal[] => saved<Record<string, Goal[]>>('goals')?.[m] ?? []
const days = (m: string) => Array.from({ length: 7 }, (_, i) => add(m, i))
export const find = (m: string, id: string): { k: string; o: Block } | null => { for (const k of days(m)) { const o = blocks(k).find(b => b.id === id); if (o) return { k, o } } return null }
/** On a Sunday the week to plan is the one that starts tomorrow; on any other day it is also the next one. */
export const nextWeek = () => add(monday(today()), 7)
export const planWaiting = () => !!plan() && date(today()).getDay() === 0 && prefs().planned !== nextWeek()

const task = (t: string, m: number, k: string): Task => ({ t, m, k, start: null, lo: 0, hi: 1440 })
/** The best free time in the week, on days that are not used yet if possible. Work and sleep are never touched. */
export function bestIn(m: string, t: string, len: number, used: string[] = []): Option | null {
  const l = days(m).filter(k => k >= today()).flatMap(k => onDay(task(t, len, k), k, { anytime: true }).filter(o => !o.off && o.kind === 'free').map(o => ({ ...o, score: o.score - used.filter(u => u === k).length * 40 - (day(k).b ?? []).filter(b => b.n).length * 8 })))
  return l.sort((a, b) => b.score - a.score || a.k.localeCompare(b.k))[0] ?? null
}
function lay(m: string, t: string, len: number, used: string[], taskId?: string) {
  const o = bestIn(m, t, len, used); if (!o) return null
  const had = new Set(blocks(o.k).map(b => b.id)), nb = o.b.find(b => !had.has(b.id) && b.a === o.a && b.t === t)!; setDay(o.k, sort(o.b.map(b => b.id === nb.id && taskId ? { ...b, taskId } : b))); used.push(o.k); return { k: o.k, o: nb }
}
export type Left = { id: string; t: string; m: number; late?: Later; at?: { k: string; id: string } }
/** Missed this week or still waiting for a time. Meals and the commute are simply over. */
export function leftovers(m: string): Left[] {
  const wait = later().map(l => ({ id: l.id, t: l.t, m: l.m, late: l })), seen = new Set(wait.map(l => l.t.toLowerCase())), usual = new Set([...(plan() ? blocksOf() : [])]), out: Left[] = [...wait]
  for (const k of days(add(m, -7))) for (const o of day(k).b ?? []) if (o.x && !o.i && !usual.has(o.t.toLowerCase()) && !/breakfast|lunch|dinner|commute/i.test(o.t) && !seen.has(o.t.toLowerCase())) { seen.add(o.t.toLowerCase()); out.push({ id: k + o.id, t: o.t, m: o.z - o.a, at: { k, id: o.id } }) }
  return out.slice(0, 12)
}
const blocksOf = () => { const p = plan()!; return [p.weekday, p.weekend].flatMap(v => typeof v === 'string' ? [] : v.map(b => b.t.toLowerCase())) }
/** What the week already holds. */
export function ahead(m: string) {
  const z = add(m, 6)
  return { days: days(m).filter(k => k in holidays()).map(k => ({ k, t: holidays()[k] })), added: days(m).flatMap(k => (day(k).b ?? []).filter(b => b.n && !goalsOf(m).some(g => g.b === b.id)).map(b => ({ k, t: b.t, a: b.a }))), bills: bills().flatMap(b => unpaid(b, z)).filter(c => c.k >= today()).sort((a, b) => a.k.localeCompare(b.k)) }
}
export type Wish = { t: string; m: number }
/** Puts the goals and the leftovers into the week. What finds no room goes back on the waiting list. */
export function planWeek(m: string, goals: Wish[], take: Left[], drop: Left[]) {
  const used: string[] = [], got: Goal[] = [], none: string[] = [], gone = new Set([...take, ...drop].map(l => l.late?.id).filter(Boolean)); let wait = later().filter(l => !gone.has(l.id))
  for (const g of goals) { const x = lay(m, g.t, g.m, used); if (x) got.push({ id: x.o.id, t: g.t, m: g.m, b: x.o.id }); else none.push(g.t) }
  for (const l of take) if (!lay(m, l.t, l.m, used, l.late ? l.late.taskId ?? l.late.id : l.at ? (blocks(l.at.k).find(b => b.id === l.at!.id)?.taskId ?? l.at.id) : undefined)) { none.push(l.t); wait = [...wait, l.late ?? { id: 'w' + l.id, t: l.t, m: l.m }] }
  for (const t of none) { const g = goals.find(x => x.t === t); if (g) wait = [...wait, { id: 'g' + m + t, t, m: g.m }] }
  if (wait.length !== later().length || gone.size) setLater(wait)
  put('goals', { items: { ...saved<Record<string, Goal[]>>('goals'), [m]: [...goalsOf(m), ...got] } }); setPrefs({ planned: m }); return { got, none }
}
