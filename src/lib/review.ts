import { add, date, today } from './time'
import { plan, prefs } from './store'
import { buys, monthOf, nextMonth } from './buy'
import { allSpends, bills, budgetOf, dueDay, money, perMonth, settled, spends, unpaid, type Charge } from './money'

export const monthBefore = (m: string) => { const y = +m.slice(0, 4), n = +m.slice(5); return n === 1 ? `${y - 1}-12` : `${y}-${String(n - 1).padStart(2, '0')}` }
export type Entry = { t: string; p: number; d: string; kind: 'Bills' | 'Subscriptions' | 'Buying list' | 'Daily expenses' | 'Trips and festivals'; late?: boolean; sub?: boolean; /** set for things noted by hand, which can be removed */ id?: string }
/** Every payment ever made, in one list. */
function every(): Entry[] {
  return [...bills().flatMap(b => settled(b).map(x => ({ t: b.t, p: x.p, d: x.d, kind: b.sub ? 'Subscriptions' as const : 'Bills' as const, sub: b.sub, late: x.d > (x.k ?? dueDay(b, x.m)) }))),
    ...buys().filter(b => b.d && b.p).map(b => ({ t: b.t, p: b.p!, d: b.d!, kind: 'Buying list' as const })), ...spends().map(x => ({ t: x.t, p: x.p, d: x.k, kind: 'Daily expenses' as const, id: x.id }))]
}
export const entries = (m: string) => every().filter(x => monthOf(x.d) === m)
export const hasMonth = (m: string) => entries(m).length > 0
/** The review that is ready but not read yet: last month's, from the 1st on. */
export const moneyWaiting = () => { const m = monthBefore(monthOf(today())); return plan() && prefs().review !== m && hasMonth(m) ? m : null }

const KINDS = ['Bills', 'Subscriptions', 'Buying list', 'Daily expenses'] as const
export type Review = ReturnType<typeof review>
export function review(m: string) {
  const l = entries(m), was = entries(monthBefore(m)), sum = (x: Entry[], k?: string) => x.reduce((s, e) => s + (!k || e.kind === k ? e.p : 0), 0)
  const spent = sum(l), before = was.length ? sum(was) : null, budget = budgetOf(m), over = m < monthOf(today())
  const kinds = KINDS.map(k => ({ k, p: sum(l, k), was: was.length ? sum(was, k) : null })).filter(x => x.p || x.was)
  const same = new Map<string, { t: string; p: number; n: number; sub?: boolean; bill: boolean }>()
  for (const e of l) { const k = e.t.toLowerCase(), s = same.get(k); same.set(k, { t: s?.t ?? e.t, p: (s?.p ?? 0) + e.p, n: (s?.n ?? 0) + 1, sub: e.sub, bill: e.kind === 'Bills' }) }
  const top = [...same.values()].sort((a, b) => b.p - a.p).slice(0, 5), late = l.filter(e => e.late).map(e => e.t)
  const cut = bills().filter(b => b.sub && b.off && monthOf(b.off) === m), saved = perMonth(cut) * 12, got = buys().filter(b => b.d && monthOf(b.d) === m).length
  const past: { m: string; p: number; budget: number }[] = []; for (let x = m, i = 0; i < 6; i++, x = monthBefore(x)) past.unshift({ m: x, p: sum(entries(x)), budget: budgetOf(x) })
  return { m, over, spent, before, budget, left: budget - spent, kinds, top, late, got, cut: cut.map(b => b.t), saved, past: past.slice(past.findIndex(x => x.p > 0) < 0 ? 5 : past.findIndex(x => x.p > 0)), tip: tip({ spent, budget, kinds, top, late, over }) }
}
/** One thing to do next month, the most useful first. */
function tip(r: { spent: number; budget: number; over: boolean; late: string[]; top: { t: string; p: number }[]; kinds: { k: string; p: number; was: number | null }[] }): string {
  const grew = r.kinds.filter(x => x.was != null && x.k !== 'Bills').map(x => ({ ...x, by: x.p - x.was! })).sort((a, b) => b.by - a.by)[0], small = r.kinds.find(x => x.k === 'Daily expenses')?.p ?? 0, subs = r.kinds.find(x => x.k === 'Subscriptions')?.p ?? 0
  if (!r.budget) return `You spent ${money(r.spent)}. Set that as your budget and try to stay just under it.`
  if (r.spent > r.budget) return grew && grew.by > 0 ? `${grew.k} grew by ${money(grew.by)}. Start there next month.` : small >= (r.spent - r.budget) ? `Small things came to ${money(small)}. Halving them saves ${money(small / 2)}.` : `${r.top[0].t} was the biggest part. If it stays, the budget may need to be ${money(r.spent)}.`
  if (r.late.length) return `${r.late[0]} was paid late. Ask your bank to pay it by itself, or let me remind you a week before.`
  if (subs > r.budget * .15) return `Subscriptions take ${Math.round(subs / r.budget * 100)}% of your budget. Cancel the one you used least.`
  return r.over ? `You kept ${money(r.budget - r.spent)}. Move it to savings on the first day, before it disappears.` : `${money(r.budget - r.spent)} is still there. Keep it that way until the month ends.`
}
/** A whole year, day by day: what was spent and which bills are still coming. Shades go by rank, so one big rent does not make every other day look empty. */
export function yearOf(y: number) {
  const t = today(), all: Entry[] = [...every(), ...allSpends().filter(x => x.trip).map(x => ({ t: x.t, p: x.p, d: x.k, kind: 'Trips and festivals' as const, id: x.id }))], days = new Map<string, Entry[]>(), ahead = new Map<string, Charge[]>(), months = Array<number>(12).fill(0)
  for (const e of all) if (+e.d.slice(0, 4) === y) { days.set(e.d, [...(days.get(e.d) ?? []), e]); months[+e.d.slice(5, 7) - 1] += e.p }
  for (const c of bills().flatMap(b => unpaid(b, `${y}-12-31`))) if (+c.k.slice(0, 4) === y) ahead.set(c.k, [...(ahead.get(c.k) ?? []), c])
  const sums = [...days.values()].map(l => l.reduce((s, x) => s + x.p, 0)).sort((a, b) => a - b), start = all.map(e => e.d).sort()[0], total = months.reduce((s, x) => s + x, 0)
  let free = 0; if (start) for (let k = start > `${y}-01-01` ? start : `${y}-01-01`; k < t && +k.slice(0, 4) === y; k = add(k, 1)) if (!days.has(k)) free++
  const level = (p: number) => !p ? 0 : Math.min(4, 1 + Math.floor(sums.filter(x => x < p).length / Math.max(1, sums.length - 1) * 3.999))
  return { days, ahead, months, total, free, level, coming: [...ahead.values()].flat().reduce((s, c) => s + c.p, 0), top: total ? `${y}-${String(months.indexOf(Math.max(...months)) + 1).padStart(2, '0')}` : null, first: Math.min(+t.slice(0, 4), +(start ?? t).slice(0, 4)) }
}
export const nextReview = () => nextMonth(monthOf(today())) + '-01'

/* ---------- one week ---------- */
export const hasMoneyWeek = (m: string) => { const z = add(m, 6); return every().some(x => x.d >= m && x.d <= z) }
/** Monday to Sunday. A week that is still going is compared with the same days of the week before. */
export function moneyWeek(m: string) {
  const t = today(), over = add(m, 6) < t, n = over ? 7 : Math.min(7, Math.round((+date(t) - +date(m)) / 864e5) + 1), all = every(), from = (a: string) => all.filter(x => x.d >= a && x.d < add(a, n)), l = from(m), was = from(add(m, -7)), sum = (x: Entry[], k?: string) => x.reduce((s, e) => s + (!k || e.kind === k ? e.p : 0), 0)
  const start = all.map(e => e.d).sort()[0], before = start && start < m ? sum(was) : null, days = Array.from({ length: 7 }, (_, i) => add(m, i)).map(k => ({ k, p: sum(l.filter(e => e.d === k)) }))
  const same = new Map<string, { t: string; p: number; n: number; sub?: boolean; bill: boolean }>()
  for (const e of l) { const k = e.t.toLowerCase(), s = same.get(k); same.set(k, { t: s?.t ?? e.t, p: (s?.p ?? 0) + e.p, n: (s?.n ?? 0) + 1, sub: e.sub, bill: e.kind === 'Bills' }) }
  const top = [...same.values()].sort((a, b) => b.p - a.p).slice(0, 5), small = sum(l, 'Daily expenses'), smallWas = before == null ? null : sum(was, 'Daily expenses')
  const next = over ? add(m, 7) : add(t, 1), end = add(next, 6), coming = end < t ? [] : bills().flatMap(b => unpaid(b, end)).sort((a, b) => a.k.localeCompare(b.k)), due = coming.reduce((s, c) => s + c.p, 0)
  const often = top.filter(x => !x.bill && !x.sub && x.n >= 3)[0], high = [...days].sort((a, b) => b.p - a.p)[0]
  const tip = often ? `${often.t} came up ${often.n} times: ${money(often.p)}. One less next week keeps about ${money(often.p / often.n)}.` : smallWas != null && small > smallWas * 1.2 && small - smallWas >= 1 ? `Small things grew by ${money(small - smallWas)}. Try to come back to ${money(smallWas)}.`
    : due ? `${money(due)} in bills is on the way. Keep that aside first.` : !small ? 'No small spending at all. That is hard to beat.' : 'A calm week. Keep the same pace.'
  return { m, over, spent: sum(l), before, days, high: high.p ? high : null, top, small, coming, due, tip, free: days.filter(d => d.k < t && !d.p).length }
}
