import { add, today } from './time'
import { put, saved } from './store'
import { lastDay, monthOf, nextMonth } from './buy'
import { bills, perMonth, unpaid } from './money'
import { catOf, forecast, type Cat } from './budget'
import { entries, monthBefore, type Entry } from './review'
import { splitOf } from './payday'
import { piggy } from './piggy'
import { since } from './free'

/* The emergency fund: how long your savings would carry you if no salary came. It goes by what you really spend, without trips and festivals. */
type Fund = { p?: number; /** months to aim for */ goal?: number; /** counts the piggy bank too */ pig?: boolean }
const raw = (): Fund => saved<Fund>('fund') ?? {}
export const setFund = (p: Partial<Fund>) => put('fund', { items: { ...raw(), ...p } })
/** What you would still pay for when money is tight. */
export const NEED: Cat[] = ['food', 'travel', 'health', 'home']

const sum = (l: Entry[]) => l.reduce((s, e) => s + e.p, 0), needs = (l: Entry[]) => sum(l.filter(e => NEED.includes(catOf(e.t, e.kind))))
/** What a month costs you: the last three full months, or else where this one is heading, or else only the bills. */
export function living(): { all: number; need: number; from: 'months' | 'guess' | 'bills'; n: number } | null {
  const cur = monthOf(today()), start = since(), past: Entry[][] = []
  // a month you began noting halfway would look far too cheap
  for (let m = monthBefore(cur); past.length < 3 && start <= m + '-03'; m = monthBefore(m)) { const l = entries(m); if (l.some(e => e.kind === 'Daily expenses')) past.push(l) }
  if (past.length) return { all: Math.round(past.reduce((s, l) => s + sum(l), 0) / past.length), need: Math.round(past.reduce((s, l) => s + needs(l), 0) / past.length), from: 'months', n: past.length }
  const f = forecast(), come: Entry[] = bills().flatMap(b => unpaid(b, lastDay(cur))).map(c => ({ t: c.b.t, p: c.p, d: c.k, kind: c.b.sub ? 'Subscriptions' : 'Bills' })), known = [...entries(cur), ...come]
  if (f && f.total > 0) { const all = Math.max(f.total, sum(known)), daily = known.filter(e => e.kind === 'Daily expenses'), rest = known.filter(e => e.kind !== 'Daily expenses'), part = sum(daily) ? needs(daily) / sum(daily) : 1; return { all: Math.round(all), need: Math.round(Math.min(all, needs(rest) + Math.max(0, all - sum(rest)) * part)), from: 'guess', n: 0 } }
  const on = bills().filter(b => !b.off && b.every), all = Math.round(perMonth(on)); return all ? { all, need: Math.round(perMonth(on.filter(b => NEED.includes(catOf(b.t, b.sub ? 'Subscriptions' : 'Bills'))))), from: 'bills', n: 0 } : null
}
export function fund() {
  const { p = 0, goal = 6, pig = false } = raw(), inPig = piggy().sum, have = p + (pig ? inPig : 0), l = living(), cur = monthOf(today())
  const months = l && l.all ? have / l.all : null, tight = l && l.need ? have / l.need : null, short = l ? Math.max(0, goal * l.all - have) : 0
  const a = splitOf(nextMonth(cur)) ?? splitOf(cur), save = a?.save ?? 0, days = months == null ? 0 : Math.floor(months * 30.4)
  return { p, goal, pig, inPig, have, living: l, months, tight, short, save, /** paydays until the goal, with the savings of your payday plan */ wait: short && save ? Math.ceil(short / save) : null, until: days > 0 && days < 3650 ? add(today(), days) : null }
}
