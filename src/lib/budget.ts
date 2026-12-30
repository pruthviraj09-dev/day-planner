import { add, nowMin, today } from './time'
import { day, patchDay, put, saved } from './store'
import { inMonth, lastDay, monthOf, total } from './buy'
import { bills, budgetOf, month, spends, unpaid } from './money'
import { aside } from './piggy'
import { entries, monthBefore, type Entry } from './review'

/* ---------- safe to spend ---------- */
/** What today can still take. Bills and the buying list are set aside first, and the rest is shared over the days left. Only daily expenses use up today's share. */
export function safe() {
  const s = month(), used = spends().filter(x => x.k === today()).reduce((n, x) => n + x.p, 0), pig = aside(), share = Math.max(0, Math.floor((s.left + used - pig) / s.days))
  return { ...s, used, share, /** already in the piggy bank, see piggy.ts */ pig, now: share - used, /** a day, from tomorrow on; null on the last day */ later: s.days > 1 ? Math.max(0, Math.floor((s.left - pig) / (s.days - 1))) : null }
}

/** Four fifths of today's share is gone for the first time today: the phone says so in a few minutes, once. Call it after noting an expense. True when it was this one. */
export function watchToday(): boolean {
  const s = safe(), k = today(); if (!s.budget || !s.share || day(k).near != null || s.used < s.share * .8) return false
  patchDay(k, { near: nowMin() + 5 }); return true
}

/* ---------- forecast ---------- */
export type Point = { k: string; p: number; ahead?: boolean }
/** Where the month ends if daily expenses go on like lately. Bills and the buying list come on top, once. Null until there are 3 days to go by. */
export function forecast() {
  const s = month(), t = today(), m = monthOf(t), end = lastDay(m), first = spends().map(x => x.k).sort()[0]
  if (!first) return null
  // early in the month a few days say little, so look back at least two weeks
  const two = add(t, -13), from = [first, `${m}-01` < two ? `${m}-01` : two].sort()[1], n = days(from, t); if (n < 3) return null
  const l = spends().filter(x => x.k >= from && x.k <= t), sum = l.reduce((a, x) => a + x.p, 0), top = [...l].sort((a, b) => b.p - a.p)[0]
  // one thing that cost more than all the others together will not come back every two weeks
  const once = l.length >= 5 && top.p > sum / 2 ? top : null, pace = (sum - (once?.p ?? 0)) / n
  const path: Point[] = [], done = entries(m), open = bills().flatMap(b => unpaid(b, end))
  for (let k = `${m}-01`; k <= t; k = add(k, 1)) path.push({ k, p: done.filter(e => e.d <= k).reduce((a, e) => a + e.p, 0) })
  for (let k = add(t, 1), i = 1; k <= end; k = add(k, 1), i++) path.push({ k, ahead: true, p: s.spent + pace * i + open.filter(c => c.k <= k).reduce((a, c) => a + c.p, 0) + (k === end ? s.wish : 0) })
  const ends = s.spent + s.due + s.wish + pace * (s.days - 1)
  return { path, total: ends, pace, once, budget: s.budget, over: s.budget ? ends - s.budget : 0, /** the day the budget is passed */ passed: s.budget ? path.find(x => x.p > s.budget)?.k ?? null : null, spent: s.spent, left: s.left }
}
const days = (a: string, b: string) => { let n = 1; for (let k = a; k < b; k = add(k, 1)) n++; return n }

/** The same month with one more purchase of `p`, made today. Without enough notes there is no line, only the sum of what is known. */
export function whatIf(p: number) {
  const s = month(), f = forecast(), was = f?.total ?? s.spent + s.due + s.wish, end = was + p, over = s.budget ? end - s.budget : 0
  const passed = !s.budget || over < 1 ? null : s.spent + p > s.budget ? today() : f?.path.find(x => x.ahead && x.p + p > s.budget)?.k ?? lastDay(monthOf(today()))
  return { was, end, over, passed, budget: s.budget, guess: !!f, /** 0 fine, 1 close, 2 over, 3 far over */ level: !s.budget ? 0 : over >= 1 ? over > s.budget * .1 ? 3 : 2 : end > s.budget * .9 ? 1 : 0 }
}

/* ---------- categories ---------- */
export const CATS = [['food', '🍽️', 'Food'], ['travel', '🚕', 'Travel'], ['fun', '🎉', 'Fun'], ['shop', '🛍️', 'Shopping'], ['health', '🩺', 'Health'], ['home', '🏠', 'Home and bills'], ['other', '🧾', 'Other']] as const
export type Cat = typeof CATS[number][0]
export const catName = (c: Cat) => CATS.find(x => x[0] === c)![2]
export const catFace = (c: Cat) => CATS.find(x => x[0] === c)![1]
const w = (s: string) => new RegExp(`\\b(?:${s})(?:s|es)?\\b`, 'i')
/* First match wins, so "movie ticket" is fun before "ticket" is travel, and "phone recharge" is home before "phone" is shopping. */
const FIND: [RegExp, Cat][] = [
  [w('rent|electric(?:ity)?|(?:water|gas|phone|power|light|mobile|credit card) bill|gas cylinder|internet|wi-?fi|broadband|recharge|insurance|maid|laundry|dry clean(?:ing)?|repair|plumber|electrician|emi|loan|tax|fee|tuition|school|maintenance|cloud storage|icloud|domain'), 'home'],
  [w('movie|cinema|netflix|spotify|prime|hotstar|disney|youtube|music|gam(?:e|ing)|playstation|xbox|steam|concert|party|parties|pub|club|bowling|museum|book|magazine|hobby|hobbies|toy|show|match'), 'fun'],
  [w('doctor|dentist|medicine|medical|pharmacy|pharmacies|hospital|clinic|health|gym|fitness|yoga|therapy|vitamin|protein|haircut|salon|glasses'), 'health'],
  [w('food|lunch|dinner|breakfast|brunch|supper|snack|coffee|tea|chai|caf[eé]|restaurant|grocer(?:y|ies)|groceries|supermarket|vegetable|veg|fruit|milk|bread|egg|meat|chicken|fish|rice|pizza|burger|sandwich|biryani|dosa|thali|tiffin|meal|takeaway|swiggy|zomato|blinkit|zepto|instamart|bakery|cake|ice cream|chocolate|juice|drink|beer|wine|water'), 'food'],
  [w('taxi|cab|uber|ola|rapido|lyft|auto|rickshaw|bus|train|metro|tram|flight|fuel|petrol|diesel|gas|parking|toll|ticket|hotel|trip|travel|car|bike|scooter'), 'travel'],
  [w('clothes|clothing|shirt|t-shirt|jeans|trouser|dress|shoe|sneaker|jacket|bag|watch|headphone|earphone|charger|phone|laptop|gift|present|furniture|lamp|amazon|flipkart|myntra|shopping|perfume|makeup'), 'shop'],
]
const mine = () => saved<Record<string, Cat>>('cats') ?? {}
const id = (t: string) => t.trim().toLowerCase()
/** Where a payment belongs: what you said last time, or else a guess from its name. */
export function catOf(t: string, kind: Entry['kind'] = 'Daily expenses'): Cat {
  const own = mine()[id(t)]; if (own) return own
  if (kind === 'Bills' && w('gas|water|phone').test(t)) return 'home'
  return FIND.find(([r]) => r.test(t))?.[1] ?? (kind === 'Buying list' ? 'shop' : kind === 'Daily expenses' ? 'other' : 'home')
}
/** Everything with this name goes there from now on, also what was noted before. */
export const setCat = (t: string, c: Cat) => put('cats', { items: { ...mine(), [id(t)]: c } })

type Limits = Partial<Record<Cat, number>>
const all = () => saved<Record<string, Limits>>('limits') ?? {}
/** Each month keeps the limits it had, like the budget. */
export const limitsOf = (m: string): Limits => { const k = Object.keys(all()).filter(x => x <= m).sort().pop(); return k ? all()[k] : {} }
export const setLimit = (c: Cat, n: number) => { const m = monthOf(today()); put('limits', { items: { ...all(), [m]: { ...limitsOf(m), [c]: n } } }) }

/** Every category this month: what went there, its limit, and what it usually takes. */
export function categories(m = monthOf(today())) {
  const lim = limitsOf(m), now = entries(m), past: Entry[][] = []
  for (let x = monthBefore(m), i = 0; i < 3; i++, x = monthBefore(x)) { const l = entries(x); if (l.length) past.push(l) }
  const sum = (l: Entry[], c: Cat) => l.reduce((s, e) => s + (catOf(e.t, e.kind) === c ? e.p : 0), 0)
  return CATS.map(([c]) => ({ c, limit: lim[c] ?? 0, spent: sum(now, c), usual: past.length ? Math.round(past.reduce((s, l) => s + sum(l, c), 0) / past.length) : 0, items: now.filter(e => catOf(e.t, e.kind) === c).sort((a, b) => b.d.localeCompare(a.d)) }))
}
export type Row = ReturnType<typeof categories>[number]
/** What is left in the category this would go to, or null when it has no limit. */
export const room = (t: string) => { const r = categories().find(x => x.c === catOf(t))!; return r.limit ? r.limit - r.spent : null }

/* ---------- too big for the month ---------- */
/** How a purchase of `p` sits in month `m`: 0 fits, 1 takes most of what is left, 2 goes over, 3 goes far over. `had` means it is already counted. Small things never set it off. */
export function fit(p: number, m = monthOf(today()), had = false) {
  const s = safe(), cur = m === monthOf(today()), budget = budgetOf(m), end = lastDay(m), days = cur ? s.days : +end.slice(8)
  const free = cur ? s.left : budget - total(inMonth(m).filter(b => !b.d)) - bills().flatMap(b => unpaid(b, end)).filter(c => monthOf(c.k) === m).reduce((n, c) => n + c.p, 0)
  const left = free + (had ? p : 0), over = p - left, daily = (n: number) => Math.max(0, Math.floor((n - (cur ? s.pig : 0)) / days))
  const level = !budget || p < budget * .05 ? 0 : over >= 1 ? left <= 0 || p > left * 2 ? 3 : 2 : p > left / 2 && p >= budget * .1 ? 1 : 0
  return { level, budget, left, over, before: daily(left), after: daily(left - p) }
}
