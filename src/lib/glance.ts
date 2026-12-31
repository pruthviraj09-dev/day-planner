import { add, date, today } from './time'
import { blocks, day, plan, sleepLength, stored } from './store'
import { cat, good, type Cat } from './engine'
import { hasWeek, monday, report } from './report'

const back = (n: number) => Array.from({ length: n }, (_, i) => add(today(), i - n + 1)).filter(k => k >= (plan()?.from ?? ''))

/* ---------- the day ring: what an average day is made of ---------- */
/** Minutes a day over the last `n` days that have something ticked. Today is not over, so it only counts when there is nothing else. */
export function ring(n: number) {
  const all = back(n).filter(k => blocks(k).some(o => o.d)), past = all.filter(k => k < today()), l = past.length ? past : all; if (!l.length) return null
  const by = new Map<Cat, number>(); let sleep = 0, known = 0
  for (const k of l) {
    const s = day(k).slept; if (s) known++
    sleep += s ? s[1] - s[0] : sleepLength(add(k, -1))
    for (const o of blocks(k)) if (o.d) by.set(cat(o.t), (by.get(cat(o.t)) ?? 0) + o.z - o.a)
  }
  const cats = [...by].map(([c, m]) => ({ c, m: Math.round(m / l.length) })).filter(x => x.m > 0).sort((a, b) => b.m - a.m), asleep = Math.round(sleep / l.length)
  return { days: l.length, sleep: asleep, /** nights that were noted; the others go by the plan */ known, cats, rest: Math.max(0, 1440 - asleep - cats.reduce((s, x) => s + x.m, 0)) }
}

/* ---------- moods ---------- */
/** How the last `n` days felt, from 1 to 4, and whether good days feel different from the others. */
export function moods(n: number) {
  const l = back(n).map(k => ({ k, mood: day(k).mood ?? null, good: good(blocks(k)) })), known = l.filter(x => x.mood), avg = (x: typeof l) => x.reduce((s, d) => s + d.mood!, 0) / x.length
  const yes = known.filter(x => x.good), no = known.filter(x => !x.good), up = known.filter(x => x.mood! > 2).length
  return { days: l, n: known.length, avg: known.length ? avg(known) : null, up, /** how much better good days feel; null until there are three of each */ lift: yes.length >= 3 && no.length >= 3 ? avg(yes) - avg(no) : null }
}

/* ---------- a week in three cards ---------- */
/** This week once it has three days behind it, or else the one before. */
export function weekStory() {
  const cur = monday(today()), early = (date(today()).getDay() + 6) % 7 < 2, m = hasWeek(cur) && !(early && hasWeek(add(cur, -7))) ? cur : add(cur, -7); if (!hasWeek(m)) return null
  const r = report(m), kept = [...r.habits].filter(h => h.done).sort((a, b) => b.done / b.due - a.done / a.due || b.done - a.done)[0] ?? null, slip = r.slips[0] ?? null
  return { m, now: m === cur, done: r.done, missed: r.missed, best: r.best ? { k: r.best.k, done: r.best.done, of: r.best.b.length } : null, kept, slip, tip: r.tip }
}
export const goodDays = () => stored().filter(k => k <= today() && good(blocks(k))).length
