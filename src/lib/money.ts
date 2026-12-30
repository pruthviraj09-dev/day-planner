import { add, date, key, timeZone, today, uid } from './time'
import { day, prefs, put, saved } from './store'
import { buys, inMonth, lastDay, monthOf, nextMonth, total } from './buy'

/** A bill or a subscription. It falls on day `due` of every `every`th month counted from `from` (0 means once). `auto` is charged by itself. */
export type Bill = { id: string; t: string; p: number; due: number; every: number; from: string; sub?: boolean; auto?: boolean; /** the day it was stopped */ off?: string; /** by month: the day it was paid, and how much */ paid?: Record<string, Paid> }
/** The day it was paid, how much, and the day it was due. */
export type Paid = { d: string; p: number; k?: string }
export type Charge = { b: Bill; m: string; k: string; p: number }
export type Spend = { id: string; t: string; p: number; k: string; /** the trip or festival it belongs to, see trips.ts */ trip?: string }
export const EVERY: [number, string][] = [[1, 'Every month'], [2, 'Every 2 months'], [3, 'Every 3 months'], [6, 'Every 6 months'], [12, 'Every year'], [0, 'Just once']]

export const bills = (): Bill[] => saved<Bill[]>('bills') ?? []
/** Everything noted by hand, trips included. */
export const allSpends = (): Spend[] => saved<Spend[]>('spent') ?? []
/** The normal month only. Budget, forecast, limits and the piggy bank go by this, so a trip never touches them. */
export const spends = () => allSpends().filter(x => !x.trip)
const set = (items: Bill[]) => put('bills', { items })
const gap = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5) - +a.slice(5)

/** The day it falls on in a month; the 31st becomes the last day of a shorter month. */
export const dueDay = (b: Bill, m: string) => { const z = lastDay(m); return `${m}-${String(Math.min(b.due, +z.slice(8))).padStart(2, '0')}` }
const falls = (b: Bill, m: string) => { const n = gap(b.from, m); return n >= 0 && (b.every ? n % b.every === 0 : n === 0) }
/** Every charge up to a day that is not settled yet, oldest first. */
export function unpaid(b: Bill, until: string): Charge[] {
  const out: Charge[] = []; if (b.off) return out
  for (let m = b.from; m <= monthOf(until); m = nextMonth(m)) { const k = dueDay(b, m); if (falls(b, m) && k <= until && !b.paid?.[m] && !(b.auto && k <= today())) out.push({ b, m, k, p: b.p }) }
  return out
}
/** The next charge: the oldest one still open. Null when nothing more will come. */
export const next = (b: Bill): Charge | null => unpaid(b, add(today(), 800))[0] ?? null
/** What was really paid, with the day. Automatic ones count from the day they were due. */
export function settled(b: Bill): (Paid & { m: string })[] {
  const out = Object.entries(b.paid ?? {}).map(([m, x]) => ({ m, ...x }))
  if (b.auto && !b.off) for (let m = b.from; m <= monthOf(today()); m = nextMonth(m)) if (falls(b, m) && !b.paid?.[m] && dueDay(b, m) <= today()) out.push({ m, d: dueDay(b, m), p: b.p, k: dueDay(b, m) })
  return out
}
export const lastPaid = (b: Bill) => settled(b).sort((x, y) => y.d.localeCompare(x.d) || y.m.localeCompare(x.m))[0] ?? null
/** Writes the automatic charges down, so a new price, date or stop never changes the past. */
const keep = (b: Bill): Bill => ({ ...b, paid: Object.fromEntries(settled(b).map(({ m, d, p, k }) => [m, { d, p, k: k ?? dueDay(b, m) }])) })

export type Form = { t: string; p: number; k: string; every: number; auto?: boolean; sub?: boolean }
const plan = (f: Form) => ({ t: f.t.trim(), p: f.p, due: +f.k.slice(8), from: monthOf(f.k), every: f.every, auto: f.auto || undefined, sub: f.sub || undefined })
export const addBill = (f: Form) => set([...bills(), { id: uid(), ...plan(f) }])
export const editBill = (id: string, f: Form) => set(bills().map(b => {
  if (b.id !== id) return b
  const old = keep(b), n = next(b), same = n?.k === f.k && b.every === f.every
  return { ...old, ...plan(f), ...(same ? { due: b.due, from: b.from } : {}) }
}))
export function pay(c: Charge, p = c.p): boolean {
  const items = bills(), bill = items.find(b => b.id === c.b.id)
  const charge = bill && next(bill)
  // A repeated submission or a stale dialog must never record a different instalment.
  if (!bill || !charge || charge.m !== c.m || charge.k !== c.k || !Number.isFinite(p) || p <= 0) return false
  set(items.map(b => b.id === bill.id ? { ...b, paid: { ...b.paid, [charge.m]: { d: today(), p, k: charge.k } } } : b))
  return true
}

/** A recorded payment can be removed unless the current automatic schedule would immediately count it again. */
export const canUnpay = (b: Bill, m: string) => !!b.paid?.[m] &&
  !(b.auto && !b.off && falls(b, m) && dueDay(b, m) <= today())

export function unpay(id: string, m: string): boolean {
  const items = bills(), bill = items.find(b => b.id === id)
  if (!bill || !canUnpay(bill, m)) return false
  const paid = { ...bill.paid }
  delete paid[m]
  set(items.map(b => b.id === id ? { ...b, paid } : b))
  return true
}
/** Puts the paid amount right afterwards. */
export const repay = (id: string, m: string, p: number) => set(bills().map(b => { if (b.id !== id) return b; const x = keep(b); return x.paid?.[m] ? { ...x, paid: { ...x.paid, [m]: { ...x.paid[m], p } } } : b }))
/** Different every month, so it is worth asking how much it was: by its name, or because it was before. */
export const varies = (b: Bill) => /electric|power|water|\bgas\b|credit|\bcard\b|utilit/i.test(b.t) || new Set(Object.values(b.paid ?? {}).map(x => x.p)).size > 1
export const stopBill = (id: string) => set(bills().map(b => b.id === id ? { ...keep(b), off: today() } : b))
/** Still running: not stopped, and not a one-time bill that is paid. */
export const running = (sub: boolean) => bills().filter(b => !b.off && !!b.sub === sub && next(b)).sort((a, b) => next(a)!.k.localeCompare(next(b)!.k))
export const perMonth = (l: Bill[]) => l.reduce((s, b) => s + (b.every ? b.p / b.every : 0), 0)

export const addSpend = (t: string, p: number, k = today(), trip?: string) => put('spent', { items: [...allSpends(), { id: uid(), t: t.trim(), p, k, ...(trip ? { trip } : {}) }] })
/** Corrects a note. `trip` null means the normal month. */
export const editSpend = (id: string, f: { t: string; p: number; k: string; trip: string | null }) => put('spent', { items: allSpends().map(x => x.id === id ? { id, t: f.t.trim() || x.t, p: f.p, k: f.k, ...(f.trip ? { trip: f.trip } : {}) } : x) })
export type Usual = { t: string; /** the usual price, once it was noted twice */ p?: number }
/** The price noted most often lately. When they all differ, the middle one, or the newest of two. */
function usualPrice(all: number[]): number | undefined {
  const l = all.slice(-5); if (l.length < 2) return
  const often = (p: number) => l.filter(x => x === p).length, top = l.reduce((a, p) => often(p) >= often(a) ? p : a)
  return often(top) > 1 || l.length === 2 ? top : [...l].sort((a, b) => a - b)[l.length >> 1]
}
/** What to tap: your own most common ones of the last 90 days first, with what they usually cost. */
export function usualSpends(): Usual[] {
  const n = new Map<string, { t: string; l: number[] }>(), from = add(today(), -90)
  for (const x of spends().filter(x => x.k >= from && x.t !== 'Something').sort((a, b) => a.k.localeCompare(b.k))) { const i = x.t.toLowerCase(); n.set(i, { t: x.t, l: [...(n.get(i)?.l ?? []), x.p] }) }
  const mine = [...n.values()].sort((a, b) => b.l.length - a.l.length).map(({ t, l }): Usual => ({ t, p: usualPrice(l) }))
  return [...mine, ...['Lunch', 'Coffee', 'Taxi', 'Groceries', 'Snacks'].filter(t => !n.has(t.toLowerCase())).map((t): Usual => ({ t }))].slice(0, 5)
}
export const dropSpend = (id: string) => put('spent', { items: allSpends().filter(x => x.id !== id) })

/** Each month keeps the budget it had; a new one starts from the month it was set in. */
const budgets = () => saved<Record<string, number>>('budget') ?? {}
export const budgetOf = (m: string) => { const k = Object.keys(budgets()).filter(x => x <= m).sort().pop(); return k ? budgets()[k] : 0 }
export const setBudget = (n: number, m = monthOf(today())) => put('budget', { items: { ...budgets(), [m]: n } })

/** Where this month's money went, what is still to come, and what is left of the budget. */
export function month(m = monthOf(today())) {
  const got = (sub: boolean) => bills().filter(b => !!b.sub === sub).flatMap(settled).filter(x => monthOf(x.d) === m).reduce((s, x) => s + x.p, 0)
  const bill = got(false), subs = got(true), shop = buys().filter(b => b.d && monthOf(b.d) === m).reduce((s, b) => s + (b.p ?? 0), 0), other = spends().filter(x => monthOf(x.k) === m).reduce((s, x) => s + x.p, 0)
  const due = bills().flatMap(b => unpaid(b, lastDay(m))).reduce((s, c) => s + c.p, 0), wish = total(inMonth(m).filter(b => !b.d))
  const spent = bill + subs + shop + other, budget = budgetOf(m), left = budget - spent - due - wish, days = date(lastDay(m)).getDate() - date(today()).getDate() + 1
  return { bill, subs, shop, other, due, wish, spent, budget, left, days, daily: Math.max(0, Math.floor(left / days)) }
}
/** Bills to pay soon or already late, and subscriptions about to renew. Null when there is nothing to say today. */
export function billReminder(): { pay: Charge[]; renew: Charge[] } | null {
  const n = prefs().billDays ?? 3, k = today(); if (n < 0 || day(k).billSeen) return null
  const all = bills().flatMap(b => unpaid(b, add(k, n))).sort((a, b) => a.k.localeCompare(b.k)), out = { pay: all.filter(c => !c.b.auto), renew: all.filter(c => c.b.auto) }
  return all.length ? out : null
}
/** What falls on one day, for the calendar. */
export const dueOn = (k: string) => k < today() ? [] : bills().flatMap(b => unpaid(b, k)).filter(c => c.k === k)
export const inDays = (k: string) => { const n = Math.round((+date(k) - +date(today())) / 864e5); return !n ? 'today' : n === 1 ? 'tomorrow' : n > 0 ? `in ${n} days` : n === -1 ? 'yesterday' : `${-n} days ago` }

const home = () => { try { return /Calcutta|Kolkata/.test(timeZone()) ? '₹' : '' } catch { return '' } }
export const currency = () => prefs().cur ?? home()
export const money = (n: number) => prefs().privateMoney ? '••••' : `${n < 0 ? '-' : ''}${currency()}${Math.abs(Math.round(n)).toLocaleString(currency() === '₹' ? 'en-IN' : 'en')}`

/** Short enough to stand above a narrow bar. */
export const brief = (n: number) => prefs().privateMoney ? '••••' : n < 10000 ? money(n) : `${currency()}${+(n / 1000).toFixed(n < 1e5 ? 1 : 0)}k`

const PIC: [RegExp, string][] = [[/\btaxi\b/i, '🚕'], [/grocer|supermarket/i, '🛒'], [/rent|home|house|maintenance/i, '🏠'], [/electric|power|light/i, '💡'], [/water/i, '🚿'], [/\bgas\b|fuel|petrol/i, '⛽'], [/internet|wi-?fi|broadband|domain/i, '🌐'], [/phone|mobile|recharge/i, '📱'], [/insur/i, '🛡️'], [/card|loan|\bemi\b|credit/i, '💳'], [/\btax/i, '🏛️'], [/school|college|course|fees/i, '🎓'], [/gym|fitness/i, '🏋️'], [/tv|prime|netflix|hotstar|disney|youtube|movie|stream/i, '🍿'], [/music|spotify/i, '🎵'], [/cloud|storage|drive/i, '☁️'], [/game|xbox|playstation/i, '🎮'], [/news|magazine/i, '📰'], [/coffee|\btea\b/i, '☕'], [/food|lunch|dinner|snack|restaurant/i, '🍽️'], [/\b(taxi|cab)\b|bus|train|metro/i, '🚕'], [/doctor|medicine|health/i, '🩺']]
export const pic = (t: string, sub?: boolean, other = '🧾') => PIC.find(([r]) => r.test(t))?.[1] ?? (sub ? '🔁' : other)
/** For things you bought or noted yourself. */
export const bag = (t: string) => pic(t, false, '🛍️')
/** For a date field: the first day of this month, so nothing starts years ago. */
export const earliest = () => key(new Date(date(today()).getFullYear(), date(today()).getMonth(), 1))
