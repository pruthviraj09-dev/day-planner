import { date, fmt, key, today, uid } from './time'
import { blocks, day, later, patchDay, prefs, put, saved, setLater, stored } from './store'

/** Something to buy in a month. `m` is that month (2026-12), `p` a rough price, `d` the day it was bought. */
export type Buy = { id: string; t: string; m: string; p?: number; d?: string }
export const monthOf = (k: string) => k.slice(0, 7)
export const nextMonth = (m: string) => monthOf(key(new Date(+m.slice(0, 4), +m.slice(5), 1)))
export const lastDay = (m: string) => key(new Date(+m.slice(0, 4), +m.slice(5), 0))
export const buys = (): Buy[] => saved<Buy[]>('buy') ?? []
const set = (items: Buy[]) => put('buy', { items })

/** Where a thing belongs: the month it was bought in, or its own month. Whatever was not bought in time moves along to this month. */
const place = (b: Buy) => { const cur = monthOf(today()); return b.d ? monthOf(b.d) : b.m < cur ? cur : b.m }
export const inMonth = (m: string) => buys().filter(b => place(b) === m).sort((a, b) => +!!a.d - +!!b.d)
export const total = (l: Buy[]) => l.reduce((s, b) => s + (b.p ?? 0), 0)

export const addBuy = (t: string, m: string, p?: number) => set([...buys(), { id: uid(), t: t.trim(), m, ...(p && p > 0 ? { p } : {}) }])
export const patchBuy = (id: string, p: Partial<Buy>) => set(buys().map(b => b.id === id ? { ...b, ...p } : b))
/** A new name, also for the time that was planned to buy it. */
export function renameBuy(id: string, t: string) {
  const was = buys().find(b => b.id === id); if (!was) return
  const old = `buy ${was.t}`.toLowerCase(), fit = (x: { t: string }) => x.t.toLowerCase() === old; patchBuy(id, { t: t.trim() })
  for (const k of stored()) if (k >= today() && day(k).b?.some(fit)) patchDay(k, { b: blocks(k).map(o => fit(o) ? { ...o, t: `Buy ${t.trim()}` } : o) })
  if (later().some(fit)) setLater(later().map(l => fit(l) ? { ...l, t: `Buy ${t.trim()}` } : l))
}
export const dropBuy = (id: string) => set(buys().filter(b => b.id !== id))
/** "Buy shoes" done or undone in the schedule also counts on the list. */
export function buyDone(title: string, k: string, done: boolean) {
  const t = title.match(/^buy (.+)$/i)?.[1].toLowerCase(), b = t && buys().find(x => x.t.toLowerCase() === t && (done ? !x.d : x.d === k))
  if (b) patchBuy(b.id, { d: done ? k : undefined })
}
/** Just ticked off in the schedule, and nobody knows what it cost. */
export const unpriced = (title: string, k: string) => { const t = title.match(/^buy (.+)$/i)?.[1].toLowerCase(); return t ? buys().find(x => x.t.toLowerCase() === t && x.d === k && !x.p) : undefined }
/** The reminder: what is still open once the month is nearly over. Null when there is nothing to say today. */
export function buyReminder(): { left: number; items: Buy[]; month: string } | null {
  const k = today(), m = monthOf(k), left = date(lastDay(m)).getDate() - date(k).getDate(), items = inMonth(m).filter(b => !b.d)
  return !items.length || left >= (prefs().buyDays ?? 7) || day(k).buySeen ? null : { left, items, month: fmt(k, { month: 'long' }) }
}
