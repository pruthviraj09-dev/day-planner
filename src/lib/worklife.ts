import { add, date, nowMin, today, type Block } from './time'
import { blocks, day, patchDay, plan, prefs, setPrefs, usual } from './store'
import { JOB } from './engine'
import { monday } from './report'

/* How often work eats the evening. It knows from the question after work, from work that was made longer,
   and from "worked late" written next to something that was missed. */
export const LATE = 30
const SAID = /\b(work(ed|ing)?|office|meeting|client|deadline)\b.*\b(late|over|longer|extra)\b|\b(late|overtime|stuck|stayed)\b.*\b(work|office|meeting)\b|\bovertime\b/i
const last = (b: Block[]) => { const j = b.filter(o => JOB.test(o.t)); return j.length ? Math.max(...j.map(o => o.z)) : null }
/** When work should end that day, or null on a day without work. */
export const workEnd = (k: string) => plan() && k >= plan()!.from ? last(day(k).tpl?.b ?? usual(k)) : null
/** Minutes worked past the end. Null when nothing is known, or on a day without work. */
export function lateBy(k: string): number | null {
  const end = workEnd(k); if (end == null) return null
  const d = day(k); if (d.left != null) return Math.max(0, d.left - end)
  const b = d.b ?? [], long = b.filter(o => JOB.test(o.t) && o.d && o.z > end), said = b.filter(o => o.x && o.i && o.a >= end && SAID.test(o.i))
  if (long.length || said.length) return Math.max(...long.map(o => o.z), ...said.map(o => o.z)) - end
  return b.some(o => JOB.test(o.t) && o.d) ? 0 : null
}
/** Work done on a day that should have none, in minutes. */
export const offWork = (k: string) => workEnd(k) != null ? 0 : blocks(k).filter(o => o.d && JOB.test(o.t)).reduce((s, o) => s + o.z - o.a, 0)

/** Whom to ask about: today once work is over, or yesterday in the morning when it was not answered. */
export function askLeft(now = nowMin()): { k: string; end: number } | null {
  if (prefs().leaving === false) return null
  const t = today(), end = workEnd(t), y = add(t, -1), was = workEnd(y)
  if (end != null && now >= Math.max(end, last(blocks(t)) ?? 0) + 5) return day(t).left == null && now >= (day(t).leftAsk ?? 0) ? { k: t, end } : null
  return was != null && now >= 180 && now < 720 && day(y).left == null && (day(y).leftAsk ?? 0) < 9000 && !lateBy(y) ? { k: y, end: was } : null
}
export const setLeft = (k: string, m: number) => patchDay(k, { left: m })
export const stillAtIt = (k: string) => patchDay(k, { leftAsk: nowMin() + 45 })
export const skipLeft = (k: string) => patchDay(k, { leftAsk: 9999 })

export type State = 'new' | 'good' | 'watch' | 'habit'
export function meter() {
  const t = today(), known: { k: string; by: number }[] = [], free: string[] = []
  for (let i = 27; i >= 0; i--) { const k = add(t, -i), by = lateBy(k); if (by != null) known.push({ k, by }); else if (offWork(k) >= LATE) free.push(k) }
  const late = known.filter(x => x.by >= LATE), n = (m: number) => known.slice(-m).filter(x => x.by >= LATE).length, five = n(5), ten = n(10)
  const state: State = known.length < 3 ? 'new' : five >= 3 || ten >= 5 ? 'habit' : five >= 2 || ten >= 3 ? 'watch' : 'good'
  const wd = new Map<number, number>(); for (const x of late) { const d = date(x.k).getDay(); wd.set(d, (wd.get(d) ?? 0) + 1) }
  const top = [...wd].sort((a, b) => b[1] - a[1])[0], lost = new Map<string, number>()
  for (const x of late) for (const o of day(x.k).b ?? []) if (o.x && o.a >= workEnd(x.k)!) lost.set(o.t, (lost.get(o.t) ?? 0) + 1)
  return { state, known, late: late.length, five, of: Math.min(5, known.length), extra: known.reduce((s, x) => s + x.by, 0), /** the weekday it nearly always is */ on: top && top[1] >= 3 && top[1] * 2 >= late.length ? top[0] : null,
    lost: [...lost].sort((a, b) => b[1] - a[1]).slice(0, 3), free, /** 0 to 1, for the needle */ level: known.length < 3 ? 0 : Math.min(1, Math.max(five / 5, ten / 8)) }
}
/** Said once a week, and only when it has become a habit. */
export const warn = () => prefs().wl !== monday(today()) && meter().state === 'habit'
export const warned = () => setPrefs({ wl: monday(today()) })
/** Late evenings of one week, for the weekly report. */
export function lateWeek(m: string) { const l = Array.from({ length: 7 }, (_, i) => lateBy(add(m, i))).filter((x): x is number => x != null); return { known: l.length, late: l.filter(x => x >= LATE).length, extra: l.reduce((a, b) => a + b, 0) } }
