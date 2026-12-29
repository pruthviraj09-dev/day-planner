import { add, fmt, SLEEP, span, today } from './time'
import { blocks, day, habitDone, habits, plan, prefs, stored } from './store'
import { good } from './engine'
import { planned } from './slipped'
import { money } from './money'
import { clean, quits } from './quit'
import { yearOf } from './review'
import type { Pose } from './me'

export type Card = { id: string; pose: Pose; small: string; big: string; line: string; list?: [string, string][]; bg: string; ink: string; /** about money, so never shared without asking */ money?: boolean }
const DARK = '#1b1a1f', PALE = '#fffaf0'
const nice = (n: number) => n.toLocaleString('en'), many = (n: number, one: string, more = one + 's') => `${nice(n)} ${n === 1 ? one : more}`, hours = (m: number) => m < 600 ? span(Math.round(m)) : `${nice(Math.round(m / 60))} hours`

/** Everything one year adds up to. */
export function yearFacts(y: number) {
  const t = today(), ks = stored().filter(k => +k.slice(0, 4) === y && k <= t && blocks(k).some(b => b.d || b.x)).sort(), did = new Map<string, { t: string; n: number; m: number }>(), months = new Map<string, number>()
  let done = 0, missed = 0, focus = 0, longest = 0, slips = 0, run = 0, best = 0, before = ''
  const first = { early: 0, late: 0 }
  for (const k of ks) {
    const b = blocks(k), d = day(k)
    for (const o of b) { if (o.x) missed++; if (!o.d) continue; done++; const q = o.t.toLowerCase(), x = did.get(q); did.set(q, { t: x?.t ?? o.t, n: (x?.n ?? 0) + 1, m: (x?.m ?? 0) + o.z - o.a }); months.set(k.slice(0, 7), (months.get(k.slice(0, 7)) ?? 0) + 1); if (o.a < 540) first.early++; else if (o.a >= 1140) first.late++ }
    for (const [, m] of d.focus ?? []) { focus += m; longest = Math.max(longest, m) }
    slips += d.slip?.length ?? 0
    if (good(b)) { run = before === add(k, -1) ? run + 1 : 1; before = k; best = Math.max(best, run) }
  }
  const slept = stored().filter(k => +k.slice(0, 4) === y && day(k).slept).map(k => ({ k, m: day(k).slept![1] - day(k).slept![0], on: day(k).slept![0] <= planned(k)[0] + 15 }))
  const kept = habits().map(h => ({ t: h.t, n: stored().filter(k => +k.slice(0, 4) === y && habitDone(h.id, k)).length })).filter(h => h.n).sort((a, b) => b.n - a.n)
  // the everyday things everybody does say little about a year
  const top = [...did.values()].filter(x => !/^(work|commute|lunch|dinner|breakfast|wake)/i.test(x.t)).sort((a, b) => b.n - a.n || b.m - a.m).slice(0, 5)
  return { y, days: ks.length, done, missed, focus, longest, slips, streak: best, top, kept, busiest: [...months].sort((a, b) => b[1] - a[1])[0] ?? null, first, sleep: slept.length ? { n: slept.length, avg: Math.round(slept.reduce((s, x) => s + x.m, 0) / slept.length), full: slept.filter(x => x.m >= SLEEP - 15).length, on: slept.filter(x => x.on).length } : null, spent: yearOf(y) }
}
export type Facts = ReturnType<typeof yearFacts>
/** Who you were this year, in two words. */
export function nature(f: Facts): { t: string; line: string; pose: Pose } {
  if (f.sleep && f.sleep.n >= 14 && f.sleep.full / f.sleep.n >= .7) return { t: 'The Sleep Champion', line: 'Eight hours, night after night. Everyone else is just tired.', pose: 'bed' }
  if (f.streak >= 14) return { t: 'The Unstoppable', line: `${f.streak} good days in a row do not happen by accident.`, pose: 'party' }
  if (f.focus >= 1200) return { t: 'The Deep Diver', line: 'When you focus, the world gets quiet.', pose: 'study' }
  if (f.slips >= 5 && f.done > f.missed) return { t: 'The Comeback Kid', line: 'You drifted off, and you came back every time.', pose: 'love' }
  if (f.first.early > f.first.late * 1.5) return { t: 'The Early Bird', line: 'Half your day was done before others had coffee.', pose: 'wake' }
  if (f.first.late > f.first.early * 1.2) return { t: 'The Night Spark', line: 'Your best hours come when the city slows down.', pose: 'music' }
  return { t: 'The Steady Builder', line: 'One small thing after another. That is how big things get made.', pose: 'work' }
}
export const hasStory = (y: number) => !!plan() && yearFacts(y).done > 0
export function story(y: number): Card[] {
  const f = yearFacts(y), n = nature(f), s = f.spent, over = `${y}-12-31` < today(), out: Card[] = []
  const add2 = (c: Card | false | null | 0 | undefined) => { if (c) out.push(c) }
  add2({ id: 'hi', pose: 'hi', small: over ? 'That was your' : 'This was your', big: `${y}`, line: `${many(f.days, 'day')} planned together. I kept notes on all of them.`, bg: '#8accf3', ink: DARK })
  add2({ id: 'done', pose: 'trophy', small: 'You got', big: many(f.done, 'thing'), line: `done this year.${f.busiest ? ` ${fmt(f.busiest[0] + '-01', { month: 'long' })} was your biggest month, with ${nice(f.busiest[1])}.` : ''}`, bg: '#ffc22e', ink: DARK })
  add2(f.top.length > 0 && { id: 'top', pose: 'laughing', small: 'You kept coming back to', big: f.top[0].t, line: `${many(f.top[0].n, 'time')}, ${hours(f.top[0].m)} in total.`, list: f.top.map(x => [x.t, many(x.n, 'time')]), bg: '#1f7349', ink: PALE })
  add2(f.streak > 1 && { id: 'streak', pose: 'party', small: 'Your best streak', big: `${f.streak} good days`, line: 'in a row. Nobody could stop you, not even Monday.', bg: '#cf3512', ink: PALE })
  add2(f.kept.length > 0 && { id: 'habits', pose: 'plant', small: 'The habit that stuck', big: f.kept[0].t, line: `You did it on ${many(f.kept[0].n, 'day')}.`, list: f.kept.length > 1 ? f.kept.slice(0, 5).map(x => [x.t, many(x.n, 'day')]) : undefined, bg: '#b39af0', ink: DARK })
  add2(f.sleep && { id: 'sleep', pose: 'bed', small: 'On an average night you slept', big: span(f.sleep.avg), line: `${many(f.sleep.full, 'night')} with your full 8 hours, and in bed on time ${many(f.sleep.on, 'time')}.`, bg: '#12304a', ink: PALE })
  add2(f.focus >= 10 && { id: 'focus', pose: 'study', small: 'You were deep in focus for', big: hours(f.focus), line: `Your longest session was ${span(f.longest)}.`, bg: '#0b67ae', ink: PALE })
  add2(f.slips > 0 && { id: 'back', pose: 'love', small: 'You drifted off', big: many(f.slips, 'time'), line: 'And you told me the truth about it. That takes some courage.', bg: '#f09ad0', ink: DARK })
  const q = quits().map(x => ({ t: x.t, n: clean(x).best })).sort((a, b) => b.n - a.n)[0]
  add2(q && q.n >= 3 && { id: 'quit', pose: 'gym', small: q.t, big: `${q.n} days clean`, line: 'in a row. You are stronger than it.', bg: '#1f7349', ink: PALE })
  add2(s.total > 0 && { id: 'money', pose: 'money', small: 'Your money', big: money(s.total), line: `spent and noted.${s.free ? ` On ${many(s.free, 'day')} you spent nothing at all.` : ''}`, list: s.top ? [['Most expensive month', fmt(s.top + '-01', { month: 'long' })]] : undefined, bg: '#ff9d6e', ink: DARK, money: true })
  add2({ id: 'you', pose: n.pose, small: `In ${y} you were`, big: n.t, line: n.line, bg: '#1b1a1f', ink: PALE })
  add2({ id: 'sum', pose: 'adore', small: 'See you next year', big: `My ${y}`, line: '', list: summary(f), bg: '#8accf3', ink: DARK })
  return out
}
export const summary = (f: Facts, withMoney = false): [string, string][] => [['Things done', nice(f.done)], ...(f.streak > 1 ? [['Best streak', many(f.streak, 'day')]] : []), ...(f.top[0] ? [['Favourite', f.top[0].t]] : []), ...(f.kept[0] ? [['Top habit', f.kept[0].t]] : []), ...(f.sleep ? [['Average sleep', span(f.sleep.avg)]] : []), ...(f.focus >= 10 ? [['Focus time', hours(f.focus)]] : []), ...(withMoney && f.spent.total ? [['Spent', money(f.spent.total)]] : []), ['I was', nature(f).t]] as [string, string][]
/** The year whose story is out: from 20 December until the end of January. */
export const storyYear = () => { const t = today(), y = +t.slice(0, 4), d = t.slice(5); return d >= '12-20' ? y : d <= '01-31' ? y - 1 : null }
export const storyWaiting = () => { const y = storyYear(); return y && prefs().story !== y && hasStory(y) ? y : null }
