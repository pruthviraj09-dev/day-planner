import { add, today, uid } from './time'
import { day, put, saved } from './store'
import { lastDay, monthOf } from './buy'
import { allSpends, budgetOf, month, spends } from './money'

/** Something you wanted and did not buy. */
export type Skip = { id: string; t: string; p: number; k: string }
export type Won = { id: string; t: string; p: number; k: string }
type Pig = { /** the day it started counting */ from?: string; t?: string; goal?: number; /** by day: what could be spent, written down once the day is over */ shares?: Record<string, number>; skips?: Skip[]; /** savings put in on payday */ gifts?: { id: string; p: number; k: string }[]; won?: Won[]; /** the last day it said it was full */ seen?: string }

export const pig = (): Pig => saved<Pig>('piggy') ?? {}
const patch = (p: Partial<Pig>) => put('piggy', { items: { ...pig(), ...p } })
export const setGoal = (t: string, goal: number) => patch({ t: t.trim(), goal, from: pig().from ?? today() })
export const addSkip = (t: string, p: number) => patch({ from: pig().from ?? today(), skips: [...(pig().skips ?? []), { id: uid(), t: t.trim() || 'Something', p, k: today() }] })
export const dropSkip = (id: string) => patch({ skips: (pig().skips ?? []).filter(s => s.id !== id) })
/** Puts savings in, once for each id. Nothing takes them out again. */
export const gift = (id: string, p: number) => patch({ from: pig().from ?? today(), gifts: [...(pig().gifts ?? []).filter(g => g.id !== id), ...(p > 0 ? [{ id, p, k: today() }] : [])] })
export const giftOf = (id: string) => pig().gifts?.find(g => g.id === id)?.p ?? 0
export const sawFull = () => patch({ seen: today() })

const daily = (test: (k: string) => boolean) => spends().filter(x => test(x.k)).reduce((s, x) => s + x.p, 0)
/** Without a single note nobody knows what a day cost, so it only counts when something was noted, or "nothing today". */
export const noted = (k: string) => !!day(k).noSpend || allSpends().some(x => x.k === k)
const under = (k: string, share: number) => noted(k) ? Math.max(0, share - daily(x => x === k)) : 0
/** What stayed unspent of one day that is over. */
export const kept = (k: string) => under(k, pig().shares?.[k] ?? 0)

/** Writes down what each finished day could spend, so later bills and purchases never change what is in the pig. True when there was something to write. */
export function settlePig(): boolean {
  const { from, shares = {} } = pig(), t = today(); if (!from) return false
  const now = { ...shares }; let news = false
  for (let k = from; k < t; k = add(k, 1)) {
    if (k in now) continue
    const m = monthOf(k), s = month(m), first = `${m}-01`, left = +lastDay(m).slice(8) - +k.slice(8) + 1
    let put = 0; for (let x = from > first ? from : first; x < k; x = add(x, 1)) put += under(x, now[x] ?? 0)
    now[k] = budgetOf(m) ? Math.max(0, Math.floor((s.budget - s.bill - s.subs - s.shop - s.due - s.wish - daily(x => x >= first && x < k) - put) / left)) : 0; news = true
  }
  if (news) patch({ shares: now })
  return news
}
/** This month's unspent days are in the pig, so they are no longer there to spend. */
export const aside = () => { const m = monthOf(today()); return Object.keys(pig().shares ?? {}).filter(k => monthOf(k) === m && k < today()).reduce((s, k) => s + kept(k), 0) }

/** Everything in the pig. Skipping a coffee is also why a day cost less, so of the two only the bigger one counts for a day. */
export function piggy() {
  const { from, t = '', goal = 0, shares = {}, skips = [], gifts = [], won = [], seen } = pig(), by = new Map<string, number>()
  for (const s of skips) by.set(s.k, (by.get(s.k) ?? 0) + s.p)
  let days = 0, quiet = 0, passed = 0
  for (const k of Object.keys(shares)) { if (k >= today()) continue; const n = kept(k); if (n > (by.get(k) ?? 0)) { days += n; quiet++; passed += by.get(k) ?? 0 } }
  const skipped = skips.reduce((s, x) => s + x.p, 0) - passed, given = gifts.reduce((s, g) => s + g.p, 0), sum = days + skipped + given, y = add(today(), -1)
  return { on: !!from, t, goal, sum, days, quiet, skipped, given, skips, won, seen, full: goal > 0 && sum >= goal, part: goal ? Math.min(1, sum / goal) : 0, /** yesterday, when nothing was noted and it could still count */ ask: (shares[y] ?? 0) > 0 && !noted(y) ? y : null }
}
/** Breaks it open. What was in it is remembered, and a new one starts today. */
export function smashPig(): Won { const p = piggy(), w = { id: uid(), t: p.t, p: p.sum, k: today() }; put('piggy', { items: { won: [...p.won, w], from: today(), skips: [], gifts: [], shares: {}, t: '', goal: 0, seen: '' } }); return w }
