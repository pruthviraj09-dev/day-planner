import { add, date, today, uid } from './time'
import { put, saved } from './store'
import { lastDay, monthOf } from './buy'
import { money } from './money'
import type { Pose } from './me'

/* What you invested, where and when. It only keeps count: what it is worth today is what you typed yourself. */
export const KINDS = { stock: ['📈', 'Stocks'], fund: ['🧺', 'Mutual funds'], gold: ['🪙', 'Gold'], fd: ['🏦', 'Fixed deposit'], pension: ['🌅', 'PPF, EPF, NPS'], home: ['🏠', 'Property'], crypto: ['₿', 'Crypto'], other: ['📦', 'Something else'] } as const
export type Kind = keyof typeof KINDS
/** Money put in, or taken out when it is below zero. */
export type Move = { id: string; p: number; k: string }
export type Holding = { id: string; t: string; kind: Kind; moves: Move[]; /** what you want to put in each month, and on which day */ monthly?: { day: number; p: number }; /** the day it ends, for a fixed deposit */ end?: string; /** no monthly question before this day */ quiet?: string; /** the value you noted, on which day, and which moves were in it by then */ v?: { p: number; k: string; ids: string[] } }

export const holdings = (): Holding[] => saved<Holding[]>('invest') ?? []
const set = (items: Holding[]) => put('invest', { items })
const edit = (id: string, f: (h: Holding) => Holding) => set(holdings().map(h => h.id === id ? f(h) : h))
const sum = (l: Move[]) => l.reduce((s, m) => s + m.p, 0)

export const putIn = (h: Holding) => sum(h.moves.filter(m => m.p > 0))
export const takenOut = (h: Holding) => -sum(h.moves.filter(m => m.p < 0))
/** The noted value plus what went in or out since then. Without one it counts for what it cost. */
export const worth = (h: Holding) => Math.max(0, h.v ? h.v.p + sum(h.moves.filter(m => !h.v!.ids.includes(m.id))) : sum(h.moves))
/** Up or down over its whole life. Null as long as no value was noted. */
export const gain = (h: Holding) => h.v ? worth(h) + takenOut(h) - putIn(h) : null

/** The same name of the same kind is one investment, so a monthly amount adds up. */
export function invest(t: string, kind: Kind, p: number, k = today()) {
  const m = { id: uid(), p, k }, old = holdings().find(h => h.kind === kind && h.t.toLowerCase() === t.trim().toLowerCase())
  if (old) edit(old.id, h => ({ ...h, moves: [...h.moves, m] })); else set([...holdings(), { id: uid(), t: t.trim(), kind, moves: [m] }])
}
export const move = (id: string, p: number, k = today()) => edit(id, h => ({ ...h, moves: [...h.moves, { id: uid(), p, k }] }))
export const value = (id: string, p: number) => edit(id, h => ({ ...h, v: { p, k: today(), ids: h.moves.map(m => m.id) } }))
export const dropHolding = (id: string) => set(holdings().filter(h => h.id !== id))
/** Takes back one entry. The last one takes the investment with it. */
export const dropMove = (id: string, m: string) => holdings().find(h => h.id === id)?.moves.length === 1 ? dropHolding(id) : edit(id, h => ({ ...h, moves: h.moves.filter(x => x.id !== m) }))

export function invested() {
  const l = holdings(), known = l.filter(h => h.v), now = l.reduce((s, h) => s + worth(h), 0), m = monthOf(today())
  const by = (Object.keys(KINDS) as Kind[]).map(kind => ({ kind, p: l.filter(h => h.kind === kind).reduce((s, h) => s + worth(h), 0) })).filter(x => x.p > 0).sort((a, b) => b.p - a.p)
  return { put: l.reduce((s, h) => s + putIn(h), 0), now, month: l.reduce((s, h) => s + sum(h.moves.filter(x => x.p > 0 && monthOf(x.k) === m)), 0), gain: known.length ? known.reduce((s, h) => s + gain(h)!, 0) : null, /** how many have no value yet */ open: l.length - known.length, by }
}

/* ---------- what the character keeps an eye on ---------- */
export const setHabit = (id: string, monthly?: { day: number; p: number }) => edit(id, h => ({ ...h, monthly }))
export const setEnd = (id: string, end?: string) => edit(id, h => ({ ...h, end }))
export const snooze = (id: string, until: string) => edit(id, h => ({ ...h, quiet: until }))
/** The day of the monthly amount in a month; the 31st becomes the last day of a shorter one. */
export const waterDay = (h: Holding, m: string) => { const z = lastDay(m); return `${m}-${String(Math.min(h.monthly!.day, +z.slice(8))).padStart(2, '0')}` }
const watered = (h: Holding, m: string) => h.moves.some(x => x.p > 0 && monthOf(x.k) === m)
/** Monthly ones whose day has come and that got nothing this month. */
export const thirsty = (k = today()) => holdings().filter(h => h.monthly && waterDay(h, monthOf(k)) <= k && !watered(h, monthOf(k)) && !(h.quiet && h.quiet > k))
const days = (a: string, b: string) => Math.round((+date(b) - +date(a)) / 864e5)

export type Alert = { id: string; face: Pose; t: string; line: string; h: Holding; act?: 'water' | 'end' | 'value' }
/** Only things your own numbers show, the most pressing first. No tips on what to buy or sell. */
export function alerts(): Alert[] {
  const k = today(), l = holdings(), all = l.reduce((s, h) => s + worth(h), 0), out: Alert[] = []
  for (const h of l) if (h.end && worth(h) > 0) { const n = days(k, h.end); if (n <= 14) out.push({ id: 'end' + h.id, face: 'coffee', h, act: 'end', t: n > 0 ? `${h.t} ends in ${n} ${n === 1 ? 'day' : 'days'}` : n === 0 ? `${h.t} ends today` : `${h.t} has ended`, line: `${money(worth(h))} wakes up soon. Decide where it goes next, before it renews by itself.`.replace('wakes up soon', n > 0 ? 'wakes up soon' : 'is awake') }) }
  for (const h of thirsty()) out.push({ id: 'water' + h.id, face: 'gardener', h, act: 'water', t: `${h.t} is thirsty`, line: `You wanted to put in ${money(h.monthly!.p)} on the ${nth(h.monthly!.day)}. Did you?` })
  for (const h of l) { const g = gain(h), p = putIn(h); if (g != null && worth(h) > 0 && g <= -p * .15) out.push({ id: 'low' + h.id, face: 'shocked', h, t: `${h.t} is down ${Math.round(-g / p * 100)}%`, line: `${money(-g)} less than you put in. Breathe first, then look at why. Together.` }) }
  const top = l.length > 1 ? l.reduce((a, h) => worth(h) > worth(a) ? h : a) : null
  if (top && all && worth(top) / all >= .6) out.push({ id: 'basket', face: 'smirk', h: top, t: `${Math.round(worth(top) / all * 100)}% of your eggs are in one basket`, line: `Most of your money is in ${top.t}. If that one trips, all of it feels it.` })
  for (const h of l) if (h.v && worth(h) > 0 && days(h.v.k, k) >= 60) out.push({ id: 'old' + h.id, face: 'read', h, act: 'value', t: `How is ${h.t} doing?`, line: `Its value is ${Math.floor(days(h.v.k, k) / 30)} months old. I would love a fresh number.` })
  return out
}
export const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')

/* ---------- the money tree ---------- */
const BRANCH = [1e3, 5e3, 1e4, 25e3, 5e4, 1e5, 25e4, 5e5, 1e6, 25e5, 5e6, 1e7, 5e7, 1e8]
const STAGES = ['An empty pot', 'A sprout', 'A little plant', 'A young tree', 'A strong tree', 'A golden tree']
/** It grows with the months you put something in, not with how much, so small amounts count just as well. */
export function tree() {
  const l = holdings(), months = new Set(l.flatMap(h => h.moves.filter(m => m.p > 0).map(m => monthOf(m.k)))), n = months.size, stage = n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : n < 12 ? 4 : 5
  const prev = (m: string) => monthOf(add(m + '-01', -1)); let m = monthOf(today()), streak = 0; if (!months.has(m)) m = prev(m); for (; months.has(m); m = prev(m)) streak++
  const total = l.reduce((s, h) => s + putIn(h), 0), to = BRANCH.find(x => x > total) ?? null, from = [...BRANCH].reverse().find(x => x <= total) ?? 0
  return { stage, name: STAGES[stage], months: n, grow: [1, 2, 4, 7, 12].find(x => x > n) ?? null, streak, dry: thirsty().length > 0, fruit: l.filter(h => worth(h) > 0).length, total, to, part: to ? (total - from) / (to - from) : 1 }
}
/** The next round number that was passed by putting in `p` more. */
export const passed = (before: number, p: number) => [...BRANCH].reverse().find(x => before < x && before + p >= x) ?? null
/** What it could become: `p` at the start of every month, at a yearly rate you choose. */
export function later(start: number, p: number, years: number, rate: number) {
  const r = (1 + rate / 100) ** (1 / 12); let v = start; for (let i = 0; i < years * 12; i++) v = (v + p) * r
  return { put: start + p * years * 12, v: Math.round(v) }
}
