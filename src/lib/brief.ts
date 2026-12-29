import { add, clock, SLEEP, span, today, type Block } from './time'
import { blocks, day, holidays, wake } from './store'
import { cat } from './engine'
import { bills, inDays, money, unpaid, type Charge } from './money'
import { monday } from './report'
import { find, goalsOf } from './week'

/** Everything worth knowing in the morning, for any day. */
export function brief(k: string) {
  const b = blocks(k), first = b.find(o => !o.d && !o.x && !/^wake/i.test(o.t)) ?? null, d = day(k), m = monday(k)
  const goals = goalsOf(m).map(g => ({ t: g.t, x: find(m, g.b) })).filter(g => g.x && !g.x.o.d), mine = goals.find(g => g.x!.k === k)
  const goal = d.big ? { t: d.big, when: 'today' } : mine ? { t: mine.t, when: `today at ${clock(mine.x!.o.a)}` } : null
  const due: Charge[] = bills().flatMap(x => unpaid(x, add(k, 2))).sort((a, z) => a.k.localeCompare(z.k))
  return { first, goal, due, slept: d.slept ? d.slept[1] - d.slept[0] : null, holiday: holidays()[k] ?? null, extra: b.filter(o => o.n && !o.d && !o.x && o !== first && o.t !== goal?.t) }
}
export const briefTime = (k: string, now: number) => k === today() && now >= wake(k) - 30 && now < Math.min(780, wake(k) + 300) && !day(k).brief
export const sleepLine = (m: number) => m >= SLEEP - 15 ? `${span(m)}, a full night` : m >= SLEEP - 60 ? `${span(m)}, nearly there` : `Only ${span(m)}, so go easy today`
export const billLine = (l: Charge[]) => l.length === 1 ? `${l[0].b.t}, ${money(l[0].p)}, ${inDays(l[0].k)}` : `${l.length} bills, ${money(l.reduce((s, c) => s + c.p, 0))}`
/** The same in one line, for the phone. */
export function briefText(k: string): string {
  const x = brief(k), day0 = (c: Charge) => c.k < k ? 'late' : c.k === k ? 'today' : 'soon'
  return [x.holiday && `${x.holiday}, no work today.`, x.first && `First: ${x.first.t} at ${clock(x.first.a)}.`, x.goal && x.goal.t !== x.first?.t && `Main goal: ${x.goal.t}.`, x.due.length && `${x.due.length === 1 ? 'Bill' : 'Bills'}: ${x.due.slice(0, 2).map(c => `${c.b.t} ${day0(c)}`).join(', ')}${x.due.length > 2 ? ` and ${x.due.length - 2} more` : ''}.`].filter(Boolean).join(' ') || 'Nothing planned yet. A quiet day!'
}
/** Outside for most of it, so rain matters. */
export const outside = (b: Block[]) => b.some(o => cat(o.t) === 'travel' || /walk|run\b|outside|garden|groc/i.test(o.t))
