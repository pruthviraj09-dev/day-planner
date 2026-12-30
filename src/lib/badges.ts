import { add, date, nowMin, SLEEP, today } from './time'
import { blocks, day, edition, habitDone, habitDue, habits, later, patchDay, plan, prefs, setPrefs, stored } from './store'
import { good } from './engine'
import { monday } from './report'
import { nextMonth, monthOf } from './buy'
import { allSpends, budgetOf, month } from './money'
import { clean, quits } from './quit'
import { beaten } from './boss'
import { bestFree, bestMonth } from './free'
import { planned } from './slipped'
import { find, goalsOf } from './week'
import { litres } from './water'

export type Badge = { id: string; e: string; t: string; how: string; need: number; c: string; /** how far you are */ get: () => number }
const days = () => stored().filter(k => k <= today() && k >= (plan()?.from ?? '')).sort()
/** The longest run of days in a row for which something is true. */
function run(ok: (k: string) => boolean): number { let best = 0, n = 0, was = ''; for (const k of days()) { n = ok(k) ? (was && add(was, 1) === k ? n + 1 : 1) : 0; was = k; best = Math.max(best, n) } return best }
const slept = (k: string) => { const s = day(k).slept; return !!s && s[1] - s[0] >= SLEEP - 15 }
/** Saturday and Sunday without a single thing noted, once you note your spending at all. A quiet one counts if you said so, or noted something around it. */
function noSpend(): number {
  const l = allSpends(); if (!l.length) return 0; const first = l.reduce((a, s) => s.k < a ? s.k : a, l[0].k), on = new Set(l.map(s => s.k)); let n = 0
  for (let m = monday(first); add(m, 6) < today(); m = add(m, 7)) { const a = add(m, 5), z = add(m, 6); if (a < first || on.has(a) || on.has(z)) continue; if (day(a).noSpend && day(z).noSpend || [0, 1, 2, 3, 4].some(i => on.has(add(m, i))) && [7, 8, 9, 10, 11].some(i => on.has(add(m, i)))) n++ }
  return n
}
const onBudget = () => { let n = 0; const f = plan()?.from; if (f) for (let m = monthOf(f); m < monthOf(today()); m = nextMonth(m)) if (budgetOf(m) > 0 && month(m).spent > 0 && month(m).spent <= budgetOf(m)) n++; return n }
const allGoals = () => { let n = 0; const f = plan()?.from; if (f) for (let m = monday(f); m <= today(); m = add(m, 7)) { const g = goalsOf(m); if (g.length >= 3 && g.every(x => find(m, x.b)?.o.d)) n++ } return n }
const habitRun = () => Math.max(0, ...habits().map(h => { let n = 0, best = 0; for (const k of days()) if (habitDue(h, k)) { if (habitDone(h.id, k)) best = Math.max(best, ++n); else if (k < today()) n = 0 } return best }))
const back = () => days().filter(k => day(k).slip?.some(s => blocks(k).some(o => o.id === s.id && o.d))).length

export const BADGES: Badge[] = [
  { id: 'early', e: '🌅', t: '7 early mornings', how: 'Get up on time 7 times', need: 7, c: '#ffbf98', get: () => days().filter(k => { const s = day(k).slept; return !!s && s[1] <= planned(k)[1] + 10 }).length },
  { id: 'nospend', e: '🐷', t: 'No-spend weekend', how: 'A Saturday and Sunday without spending', need: 1, c: '#ffb0c8', get: noSpend },
  { id: 'free3', e: '🍃', t: 'Three quiet days', how: '3 days in a row without spending', need: 3, c: '#a9dfb4', get: bestFree },
  { id: 'free7', e: '🏝️', t: 'Quiet week', how: '7 days in a row without spending', need: 7, c: '#8adcd2', get: bestFree },
  { id: 'free10', e: '🗓️', t: 'Ten in a month', how: '10 days without spending in one month', need: 10, c: '#ffd66e', get: bestMonth },
  { id: 'friday', e: '📭', t: 'Inbox zero Friday', how: 'End a Friday with everything marked and nothing waiting', need: 1, c: '#9dd6fa', get: () => days().filter(k => day(k).zero).length },
  { id: 'week', e: '🌟', t: 'Golden week', how: '7 good days in a row', need: 7, c: '#ffd66e', get: () => run(k => good(blocks(k))) },
  { id: 'sleep', e: '🔋', t: 'Fully charged', how: '5 full nights in a row', need: 5, c: '#c3cbf7', get: () => run(slept) },
  { id: 'boss', e: '⚔️', t: 'Monster hunter', how: 'Beat your first weekly boss', need: 1, c: '#d2bcff', get: () => beaten().length },
  { id: 'boss5', e: '🐉', t: 'Dragon tamer', how: 'Beat 5 weekly bosses', need: 5, c: '#8fe3b4', get: () => beaten().length },
  { id: 'goals', e: '🎯', t: 'Three for three', how: 'Finish all three main goals of a week', need: 1, c: '#ff9d6e', get: allGoals },
  { id: 'habit', e: '🌳', t: 'It is a habit now', how: 'Keep one habit 21 times in a row', need: 21, c: '#7ccf9a', get: habitRun },
  { id: 'focus', e: '🎧', t: 'Deep diver', how: '10 hours of focus', need: 10, c: '#9dd6fa', get: () => Math.floor(days().reduce((s, k) => s + (day(k).focus ?? []).reduce((a, f) => a + f[1], 0), 0) / 60) },
  { id: 'water', e: '💧', t: 'Well watered', how: 'Reach your water goal 7 days in a row', need: 7, c: '#8accf3', get: () => run(k => litres(day(k)) >= (prefs().bottles ?? 5)) },
  { id: 'budget', e: '💰', t: 'On the money', how: 'End a month within your budget', need: 1, c: '#ffc22e', get: onBudget },
  { id: 'clean', e: '🕊️', t: '30 days clean', how: '30 days without one bad habit', need: 30, c: '#cfe9d8', get: () => Math.max(0, ...quits().map(q => clean(q).best)) },
  { id: 'back', e: '🪃', t: 'The comeback', how: 'Drift off, come back and finish it, 5 times', need: 5, c: '#ffbf98', get: back }]
let kept = { v: -1, t: '', n: {} as Record<string, number> }
export function progress(): Record<string, number> { const v = edition(), t = today(); if (kept.v !== v || kept.t !== t) kept = { v, t, n: Object.fromEntries(BADGES.map(b => [b.id, Math.min(b.need, b.get())])) }; return kept.n }
/** An earned badge stays, whatever happens to the days behind it. */
export const earned = () => prefs().badges ?? {}
export function award() {
  const k = today(), b = blocks(k), left = b.some(o => !o.d && !o.x)
  if (date(k).getDay() === 5 && !day(k).zero && b.length >= 3 && !left && !later().length && nowMin() >= 720) patchDay(k, { zero: true })
  const p = progress(), got = BADGES.filter(x => p[x.id] >= x.need && !earned()[x.id]); if (got.length) setPrefs({ badges: { ...earned(), ...Object.fromEntries(got.map(x => [x.id, k])) } })
}
export const fresh = () => BADGES.filter(b => earned()[b.id] && !prefs().badgesSeen?.includes(b.id))
export const seen = () => setPrefs({ badgesSeen: Object.keys(earned()) })
