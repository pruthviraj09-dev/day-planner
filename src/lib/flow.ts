import { add, today } from './time'
import { inMonth, lastDay, monthOf, nextMonth } from './buy'
import { bills, budgetOf, month, unpaid, type Charge } from './money'
import { categories, forecast, type Cat } from './budget'
import { pay, payday, splitOf } from './payday'
import { entries, monthBefore, type Entry } from './review'
import { freeMonth } from './free'

/* ---------- the river: where this month's money goes ---------- */
export type Stream = { id: 'bills' | 'daily' | 'shop' | 'come' | 'save' | 'invest' | 'left'; p: number; items: { t: string; p: number; d?: string }[] }
/** This month's money and the streams it splits into. It starts at the salary when there is a payday plan that still matches the budget, or else at the budget. */
export function river() {
  const m = monthOf(today()), s = month(), plan = splitOf(m), paid = !!plan && s.budget > 0 && plan.salary - plan.save - plan.invest === s.budget, l = entries(m).sort((a, b) => b.d.localeCompare(a.d))
  const pick = (...kinds: Entry['kind'][]) => l.filter(e => kinds.includes(e.kind)).map(e => ({ t: e.t, p: e.p, d: e.d }))
  const come = [...bills().flatMap(b => unpaid(b, lastDay(m))).sort((a, b) => a.k.localeCompare(b.k)).map(c => ({ t: c.b.t, p: c.p, d: c.k })), ...inMonth(m).filter(b => !b.d && b.p).map(b => ({ t: b.t, p: b.p! }))]
  const all: Stream[] = [
    { id: 'bills', p: s.bill + s.subs, items: pick('Bills', 'Subscriptions') }, { id: 'daily', p: s.other, items: pick('Daily expenses') }, { id: 'shop', p: s.shop, items: pick('Buying list') },
    { id: 'come', p: s.due + s.wish, items: come }, { id: 'save', p: paid ? plan.save : 0, items: [] }, { id: 'invest', p: paid ? plan.invest : 0, items: [] }, { id: 'left', p: s.budget ? Math.max(0, s.left) : 0, items: [] }]
  const streams = all.filter(x => x.p > 0)
  return { from: paid ? 'salary' as const : s.budget ? 'budget' as const : null, source: paid ? plan.salary : s.budget, over: s.budget ? Math.max(0, -s.left) : 0, total: streams.reduce((n, x) => n + x.p, 0), streams }
}

/* ---------- the road: from today to the next salary ---------- */
export type Stop = { k: string; charges: Charge[]; /** what is left of the budget at the end of the day; null without a budget */ p: number | null }
/** Every day until the next payday, or until the month ends when no payday is known, with what falls due and what is left. Late bills stand on today. */
export function road() {
  const t = today(), m = monthOf(t), p = pay(), s = month(), known = !!p.day, two = add(t, 13)
  const end = known ? payday(m) > t ? payday(m) : payday(nextMonth(m)) : lastDay(m) > two ? lastDay(m) : two
  // a salary that is still to come cannot pay for the first days of its own month
  const refill = !known || (p.ahead ?? p.day! >= 20), pace = forecast()?.pace ?? 0, all = bills().flatMap(b => unpaid(b, end)).sort((a, b) => a.k.localeCompare(b.k))
  const stops: Stop[] = []; let left = s.budget - s.spent
  for (let k = t; k <= end; k = add(k, 1)) {
    const charges = all.filter(c => k === t ? c.k <= t : c.k === k)
    if (k > t && k.endsWith('-01') && refill) left += budgetOf(monthOf(k)) - Math.max(0, left) // what one month leaves over is not the budget of the next
    left -= charges.reduce((n, c) => n + c.p, 0) + (k > t ? pace : 0) + (k === lastDay(m) ? s.wish : 0)
    stops.push({ k, charges, p: s.budget ? left : null })
  }
  const low = s.budget ? stops.reduce((a, b) => b.p! < a.p! ? b : a) : null
  return { stops, end, payday: known, due: all.reduce((n, c) => n + c.p, 0), n: all.length, low, /** the first day there is not enough */ short: stops.find(x => x.p != null && x.p < 0) ?? null }
}

/* ---------- the story of a month, in three cards ---------- */
export type Story = { m: string; /** this month has hardly started, so it is about the one before */ last: boolean; big: { t: string; p: number; d: string } | null; free: number; kept: number; change: { c: Cat; by: number; limit: boolean } | null }
export function story(): Story | null {
  const cur = monthOf(today()), before = monthBefore(cur), now = entries(cur), last = now.length < 3 && entries(before).length > now.length, m = last ? before : cur, l = last ? entries(before) : now
  if (!l.length) return null
  // rent is the biggest every month, so something you chose comes first
  const chosen = l.filter(e => e.kind === 'Daily expenses' || e.kind === 'Buying list'), top = [...(chosen.length ? chosen : l)].sort((a, b) => b.p - a.p)[0]
  const rows = categories(m), over = rows.filter(r => r.limit && r.spent > r.limit).map(r => ({ c: r.c, by: r.spent - r.limit, limit: true })).sort((a, b) => b.by - a.by)[0]
  const more = rows.filter(r => r.c !== 'home' && r.usual && r.spent > r.usual * 1.2).map(r => ({ c: r.c, by: r.spent - r.usual, limit: false })).sort((a, b) => b.by - a.by)[0]
  const budget = budgetOf(m), spent = l.reduce((n, e) => n + e.p, 0)
  return { m, last, big: { t: top.t, p: top.p, d: top.d }, free: freeMonth(m).free, kept: last && budget > spent ? budget - spent : 0, change: over ?? more ?? null }
}
