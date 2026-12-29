import { add, date, fmt, span, today, type Block } from './time'
import { blocks, day, plan, prefs, stored } from './store'
import { cat, good } from './engine'
import { beaten, nameOf } from './boss'
import { lastDay, monthOf } from './buy'
import { monthBefore } from './review'
import { poseFor, type Pose } from './me'

/* A month in four panels. Everything in it comes from the days themselves. */
export type Panel = { id: 'best' | 'worst' | 'miss' | 'win'; tag: string; big: string; /** what the character says */ say: string; /** the caption */ line: string; pose: Pose; bg: string }
type D = { k: string; b: Block[]; done: number; miss: number; share: number; score: number }
const theDay = (k: string) => `${fmt(k, { weekday: 'long' })} ${+k.slice(8)}`, cut = (s: string, n: number) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s
function lived(m: string): D[] {
  const from = plan()?.from ?? '9999'
  return stored().filter(k => monthOf(k) === m && k >= from && k <= today()).sort().map(k => { const b = blocks(k), done = b.filter(o => o.d).length, miss = b.filter(o => o.x).length, share = b.length ? done / b.length : 0; return { k, b, done, miss, share, score: share + ((day(k).mood ?? 2.5) - 2.5) * .08 } }).filter(d => d.done + d.miss >= 3)
}
export const NEEDS = 3
export const comicDays = (m: string) => lived(m).length
export const hasComic = (m: string) => comicDays(m) >= NEEDS
/** Things nobody should joke about. */
const GRAVE = /\b(sick|ill|hospital|doctor|dentist|medicine|meds|pills?|funeral|accident|died|death|emergency|pain|fever|migraine|headache|cry|crying|cried|sad|grie\w*|family|therapy|clinic|breakup|fight|police)\b/i
const FUNNY = /scroll|phone|netflix|\btv\b|youtube|reels|insta|slept|sleep|nap|snooz|gam(e|ing)|snack|pizza|ate |couch|sofa|bed|nothing|meme|shop/i

function best(l: D[]): Panel {
  const d = [...l].sort((a, b) => b.score - a.score || b.done - a.done)[0], note = day(d.k).note
  return { id: 'best', tag: 'Best day', big: theDay(d.k), say: d.done === d.b.length ? 'Everything done. EVERYTHING!' : d.share >= .8 ? 'I was unstoppable!' : 'Now that was a day!', line: `${d.done} of ${d.b.length} things done.${note ? ` “${cut(note, 70)}”` : ''}`, pose: 'party', bg: '#ffc22e' }
}
function worst(l: D[], not: string): Panel {
  const d = l.filter(x => x.k !== not && (x.share < .6 || day(x.k).mood === 1)).sort((a, b) => a.score - b.score)[0]
  if (!d) return { id: 'worst', tag: 'Worst day', big: 'Not found', say: 'I looked everywhere!', line: 'There was no bad day this month.', pose: 'smirk', bg: '#7ccf9a' }
  if (day(d.k).tpl?.id === 'sick') return { id: 'worst', tag: 'Worst day', big: theDay(d.k), say: 'Soup. Blanket. Done.', line: 'A sick day. Resting was the whole plan.', pose: 'bed', bg: '#b9c6d6' }
  return { id: 'worst', tag: 'Worst day', big: theDay(d.k), say: d.done ? 'We do not talk about it.' : 'Let us skip this page.', line: d.miss ? `${d.done} done, ${d.miss} missed. And still, the next day came.` : `${d.done} of ${d.b.length} done. And still, the next day came.`, pose: day(d.k).mood === 1 ? 'sad' : 'sleepy', bg: '#b9c6d6' }
}
function miss(l: D[]): Panel {
  const usual = new Set(['rested', 'worked late', 'family time']), all = l.flatMap(d => d.b.filter(o => o.x).map(o => ({ k: d.k, o }))).filter(x => !GRAVE.test(x.o.t) && !GRAVE.test(x.o.i ?? ''))
  const fun = all.filter(x => x.o.i && !usual.has(x.o.i.toLowerCase())).map(x => ({ ...x, s: (FUNNY.test(x.o.i!) ? 3 : 0) + (['health', 'home'].includes(cat(x.o.t)) || /study|read|learn/i.test(x.o.t) ? 2 : 0) + Math.min(2, x.o.i!.length / 20) })).sort((a, b) => b.s - a.s || a.k.localeCompare(b.k))[0]
  const base = { id: 'miss' as const, tag: 'Funniest miss', bg: '#ff9d6e' }
  if (fun) return { ...base, big: cut(fun.o.t, 30), say: `${cut(fun.o.i!, 44)}!`, line: `Not quite the plan for ${theDay(fun.k)}.`, pose: FUNNY.test(fun.o.i!) && /slept|sleep|nap|bed|snooz/i.test(fun.o.i!) ? 'bed' : poseFor(fun.o.i!) === 'ok' ? 'shocked' : poseFor(fun.o.i!) }
  const n = new Map<string, number>(); for (const x of all) n.set(x.o.t, (n.get(x.o.t) ?? 0) + 1); const top = [...n].sort((a, b) => b[1] - a[1])[0]
  if (top) return { ...base, big: cut(top[0], 30), say: top[1] > 1 ? 'Tomorrow. I promise.' : 'Oops. That one ran away.', line: top[1] > 1 ? `“Tomorrow”, said ${top[1]} times.` : 'Missed once, and never mentioned again.', pose: top[1] > 1 ? 'wink' : 'shocked' }
  return { ...base, big: 'Nothing!', say: 'Not even a funny one?', line: 'Nothing silly was missed this month.', pose: 'laughing' }
}
function win(l: D[], m: string): Panel {
  const base = { id: 'win' as const, tag: 'Biggest win', bg: '#b39af0' }, foe = beaten().find(x => monthOf(add(x.m, 3)) === m)
  if (foe) return { ...base, big: cut(nameOf(foe.b), 30), say: 'Down it goes!', line: `The monster of “${cut(foe.b.t, 30)}” was beaten.`, pose: 'trophy' }
  let run = 0, top = 0, end = '', was = ''; for (const d of l) { run = good(d.b) ? (was && add(was, 1) === d.k ? run + 1 : 1) : 0; was = d.k; if (run > top) { top = run; end = d.k } }
  if (top >= 4) return { ...base, big: `${top} good days`, say: 'In a row. No big deal.', line: `${fmt(add(end, 1 - top), { day: 'numeric', month: 'long' })} to ${+end.slice(8)}, one after the other.`, pose: 'trophy' }
  const main = [...l].reverse().find(d => day(d.k).big && day(d.k).bigD); if (main) return { ...base, big: cut(day(main.k).big!, 34), say: 'Told you I would do it.', line: `The most important thing of ${theDay(main.k)}. Done.`, pose: 'trophy' }
  const focus = l.reduce((s, d) => s + (day(d.k).focus ?? []).reduce((a, f) => a + f[1], 0), 0); if (focus >= 120) return { ...base, big: `${span(Math.floor(focus / 30) * 30)} of focus`, say: 'Shh. Genius at work.', line: 'No phone, no noise, just the work.', pose: 'study' }
  const n = l.reduce((s, d) => s + d.done, 0); return { ...base, big: `${n} ${n === 1 ? 'thing' : 'things'} done`, say: 'One tick at a time.', line: `That is what ${l.length} days of showing up look like.`, pose: 'trophy' }
}
export function comic(m: string): Panel[] | null {
  const l = lived(m); if (l.length < NEEDS) return null
  const a = best(l); return [a, worst(l, [...l].sort((x, y) => y.score - x.score || y.done - x.done)[0].k), miss(l), win(l, m)]
}
/** The month that just ended, for its first week, until it was read. */
export function comicWaiting(): string | null { const m = monthBefore(monthOf(today())); return date(today()).getDate() <= 7 && !!plan() && lastDay(m) >= plan()!.from && prefs().comic !== m && hasComic(m) ? m : null }
