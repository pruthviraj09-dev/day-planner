import { date, today } from './time'
import { put, saved } from './store'
import { inMonth, lastDay, monthOf, nextMonth, total } from './buy'
import { bills, month, setBudget, unpaid } from './money'
import { safe } from './budget'
import { holdings } from './invest'
import { gift } from './piggy'

/* The payday plan: what a salary has to do in one month. Bills come from your list, you choose savings and investing, and the rest is for daily life. It moves no money itself. */
export type Split = { /** the day it was planned */ k: string; salary: number; bills: number; save: number; invest: number; /** transfers you said you made */ moved?: { save?: boolean; invest?: boolean } }
type Pay = { day?: number; /** the salary pays for the month after it lands */ ahead?: boolean; done?: Record<string, Split> }
export const pay = (): Pay => saved<Pay>('payday') ?? {}
const patch = (p: Partial<Pay>) => put('payday', { items: { ...pay(), ...p } })
export const splitOf = (m: string): Split | null => pay().done?.[m] ?? null
const last = () => { const d = pay().done ?? {}, m = Object.keys(d).sort().pop(); return m ? d[m] : null }

/** Bills and subscriptions of a month, paid or not. */
export function owed(m: string) {
  const s = month(); if (m === monthOf(today())) return s.bill + s.subs + s.due
  return bills().flatMap(b => unpaid(b, lastDay(m))).filter(c => monthOf(c.k) === m).reduce((n, c) => n + c.p, 0)
}
/** The day it lands in a month; the 31st becomes the last day of a shorter one. */
export const payday = (m: string) => `${m}-${String(Math.min(pay().day ?? 1, +lastDay(m).slice(8))).padStart(2, '0')}`
/** The month a salary that lands on this day pays for. Late in the month it is meant for the next one. */
export const monthFor = (k: string, ahead = pay().ahead ?? +k.slice(8) >= 20) => ahead ? nextMonth(monthOf(k)) : monthOf(k)
/** The month that has its salary by now, but no plan yet. */
export function landed(k = today()): string | null {
  const { day, ahead, done = {} } = pay(); if (!day) return null
  const cur = monthOf(k), here = payday(cur) <= k, m = ahead ? here ? nextMonth(cur) : cur : here ? cur : null
  return m && !Object.keys(done).some(x => x >= m) ? m : null
}
/** A round step for the sliders: 500 on 60,000 and 50 on 5,000. */
export const step = (n: number) => n < 200 ? 1 : 5 * 10 ** (Math.floor(Math.log10(n)) - 2)
/** Where the sliders start: what you chose last time, or else a fifth to save and your own monthly amounts to invest. */
export function start(salary: number) {
  const l = last(), r = (n: number) => Math.round(n / step(salary)) * step(salary), own = holdings().reduce((s, h) => s + (h.monthly?.p ?? 0), 0)
  return l ? { save: l.save, invest: l.invest } : { save: r(salary * .2), invest: own || r(salary * .1) }
}
/** Bills first, then savings, then investing. What is left is for daily life. */
export function split(salary: number, m: string, wantSave: number, wantInvest: number) {
  const b = owed(m), free = Math.max(0, salary - b), save = Math.min(wantSave, free), invest = Math.min(wantInvest, free - save), budget = salary - save - invest
  const s = safe(), cur = m === monthOf(today()), days = cur ? s.days : date(lastDay(m)).getDate()
  const room = cur ? budget - s.spent + s.used - s.due - s.wish - s.pig : budget - b - total(inMonth(m).filter(x => !x.d))
  return { bills: b, free, save, invest, life: free - save - invest, budget, short: Math.max(0, b - salary), /** what a day can take, the same sum as "safe to spend" */ day: Math.max(0, Math.floor(room / days)) }
}
export function planPay(m: string, day: number, ahead: boolean, salary: number, save: number, invest: number) {
  const x = split(salary, m, save, invest), old = splitOf(m)
  patch({ day, ahead, done: { ...pay().done, [m]: { k: today(), salary, bills: x.bills, save: x.save, invest: x.invest, ...(old?.moved ? { moved: old.moved } : {}) } } })
  setBudget(x.budget, m); if (old?.moved?.save) gift('pay-' + m, x.save)
}
/** You made the transfer. Savings go into the piggy bank. */
export function moved(m: string, what: 'save' | 'invest', on: boolean) {
  const s = splitOf(m); if (!s) return
  patch({ done: { ...pay().done, [m]: { ...s, moved: { ...s.moved, [what]: on } } } }); if (what === 'save') gift('pay-' + m, on ? s.save : 0)
}
