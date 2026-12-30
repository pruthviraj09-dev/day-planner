import { add, date, SLEEP, span, today } from './time'
import { blocks, day, habitDone, habitDue, habits, isOff, plan, prefs } from './store'
import { cat } from './engine'
import { planned } from './slipped'
import { quits, slipOn } from './quit'
import { allSpends, money, spends } from './money'
import { litres } from './water'

/* Looks for things that go together. A link is only told when it is clear enough that luck is an unlikely reason,
   and when it still holds with work days on their own, because weekends differ in nearly everything. */
export const LOOK = 90, EACH = 5
type Fact = { k: string; off: boolean; sleep?: number; late?: boolean; mood?: number; spend?: number; done?: number; move?: boolean; water?: boolean; focus?: boolean; drift?: boolean; habit: Record<string, boolean>; bad: Record<string, boolean> }
export function facts(): Fact[] {
  const p = plan(); if (!p) return []
  const first = spends().reduce((a, s) => s.k < a ? s.k : a, '9999'), out: Fact[] = []
  for (let i = LOOK; i >= 0; i--) {
    const k = add(today(), -i); if (k < p.from) continue
    const d = day(k), b = blocks(k), marked = b.filter(o => o.d || o.x), last = i === 0, f: Fact = { k, off: isOff(k), habit: {}, bad: {} }
    if (d.slept) { f.sleep = d.slept[1] - d.slept[0]; f.late = d.slept[0] - planned(k)[0] >= 30 }
    if (d.mood) f.mood = d.mood
    if (!last) { // today is not over, so its totals would be wrong
      if (k >= first && !allSpends().some(s => s.trip && s.k === k)) f.spend = spends().filter(s => s.k === k).reduce((s, x) => s + x.p, 0)
      if (marked.length >= 3) { f.done = marked.filter(o => o.d).length / marked.length; f.move = b.some(o => o.d && cat(o.t) === 'health'); f.drift = !!d.slip?.length }
      if (d.litres != null) f.water = litres(d) >= (prefs().bottles ?? 5)
      if (marked.length >= 3) f.focus = (d.focus ?? []).reduce((s, x) => s + x[1], 0) >= 25
    }
    for (const h of habits()) if (habitDue(h, k) && !last) f.habit[h.id] = habitDone(h.id, k)
    for (const q of quits()) if (q.from <= k && !last) f.bad[q.id] = !!slipOn(q.id, k)
    out.push(f)
  }
  return out
}

/** How surprising the difference between two groups is, by rank, so one expensive day cannot decide it. */
export function surprise(a: number[], b: number[]): number {
  const all = [...a.map(v => ({ v, g: 0 })), ...b.map(v => ({ v, g: 1 }))].sort((x, y) => x.v - y.v), n = all.length; let ra = 0, ties = 0
  for (let i = 0; i < n;) { let j = i; while (j < n && all[j].v === all[i].v) j++; const t = j - i, rank = (i + j + 1) / 2; for (let x = i; x < j; x++) if (!all[x].g) ra += rank; ties += t ** 3 - t; i = j }
  const u = ra - a.length * (a.length + 1) / 2, sd = Math.sqrt(a.length * b.length / 12 * (n + 1 - ties / (n * (n - 1)))); return sd ? (u - a.length * b.length / 2) / sd : 0
}
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
/** The average without letting the odd big day count for more than the usual high ones. */
const fair = (l: number[]) => { const s = [...l].sort((a, b) => a - b), top = s[Math.floor((s.length - 1) * .9)]; return mean(l.map(x => Math.min(x, top))) }

type Cause = { id: string; e: string; when: string; get: (f: Fact, was?: Fact) => boolean | undefined; tip: string; only?: string[] }
type Effect = { id: string; get: (f: Fact) => number | undefined; min: (a: number, b: number) => boolean; say: (a: number, b: number) => string; good: (a: number, b: number) => boolean }
const SHORT = SLEEP - 45, pct = (n: number) => Math.round(n * 100) + '%', WORD = ['', 'rough', 'okay', 'good', 'great']
export type Pattern = { id: string; e: string; title: string; detail: string; tip: string; good: boolean; power: number }
export function patterns(): Pattern[] {
  const f = facts(), by = new Map(f.map(x => [x.k, x]))
  const causes: Cause[] = [
    { id: 'short', e: '😴', when: `After a night under ${span(SHORT)}`, get: x => x.sleep == null ? undefined : x.sleep < SHORT, tip: 'The cheapest fix is tonight: bed on time.' },
    { id: 'late', e: '🌙', when: 'After going to bed late', get: x => x.late, tip: 'Try one week with the phone away 30 minutes before bed.' },
    { id: 'move', e: '🏃', when: 'On days you exercise', get: x => x.move, tip: 'On a hard day, even 10 minutes count.', only: ['mood', 'spend', 'bad'] },
    { id: 'water', e: '💧', when: 'On days you reach your water goal', get: x => x.water, tip: 'Keep the bottle where you can see it.', only: ['mood'] },
    { id: 'focus', e: '🎧', when: 'On days with a focus session', get: x => x.focus, tip: 'One session early in the day is enough.', only: ['mood', 'spend', 'bad'] },
    { id: 'drift', e: '🌀', when: 'On days you drift off', get: x => x.drift, tip: 'Put the phone in another room for the first task.', only: ['mood', 'spend'] },
    ...habits().map((h): Cause => ({ id: 'h' + h.id, e: '🌱', when: `On days with “${h.t}”`, get: x => x.habit[h.id], tip: 'So this habit is worth protecting.', only: ['mood', 'spend', 'bad'] })),
    ...quits().map((q): Cause => ({ id: 'q' + q.id, e: '🚫', when: `On days with “${q.t}”`, get: x => x.bad[q.id], tip: 'One more reason to leave it.', only: ['mood', 'spend', 'done'] })),
    ...quits().map((q): Cause => ({ id: 'y' + q.id, e: '🌃', when: `The night after “${q.t}”`, get: (_, was) => was?.bad[q.id], tip: 'One more reason to leave it.', only: ['sleep'] }))]
  const effects: Effect[] = [
    { id: 'mood', get: x => x.mood, min: (a, b) => Math.abs(a - b) >= .4, good: (a, b) => a > b, say: (a, b) => `your mood is ${a > b ? 'better' : 'lower'}: mostly ${WORD[Math.round(a)] === WORD[Math.round(b)] ? `${a.toFixed(1)} of 4 instead of ${b.toFixed(1)}` : `${WORD[Math.round(a)]} instead of ${WORD[Math.round(b)]}`}` },
    { id: 'spend', get: x => x.spend, min: (a, b) => Math.abs(a - b) >= Math.max(1, .25 * Math.max(a, b)), good: (a, b) => a < b, say: (a, b) => { const g = Math.abs(a - b), s = 10 ** Math.max(0, Math.floor(Math.log10(g)) - 1); return `you spend about ${money(Math.round(g / s) * s)} ${a > b ? 'more' : 'less'} a day` } },
    { id: 'done', get: x => x.done, min: (a, b) => Math.abs(a - b) >= .1, good: (a, b) => a > b, say: (a, b) => `you finish ${pct(a)} of your plan instead of ${pct(b)}` },
    { id: 'sleep', get: x => x.sleep, min: (a, b) => Math.abs(a - b) >= 20, good: (a, b) => a > b, say: (a, b) => `you sleep about ${span(Math.max(5, Math.round(Math.abs(a - b) / 5) * 5))} ${a > b ? 'longer' : 'less'}` },
    ...quits().map((q): Effect => ({ id: 'bad', get: x => q.id in x.bad ? +x.bad[q.id] : undefined, min: (a, b) => Math.abs(a - b) >= .2, good: (a, b) => a < b, say: (a, b) => `“${q.t}” happens on ${pct(a)} of days instead of ${pct(b)}` }))]
  const out: Pattern[] = []
  for (const c of causes) for (const e of effects) {
    if (c.only ? !c.only.includes(e.id) : e.id === 'sleep') continue
    const yes: { v: number; off: boolean }[] = [], no: typeof yes = []
    for (const x of f) { const on = c.get(x, by.get(add(x.k, -1))), v = e.get(x); if (on != null && v != null) (on ? yes : no).push({ v, off: x.off }) }
    if (yes.length < EACH || no.length < EACH) continue
    const val = (l: typeof yes) => l.map(x => x.v), a = fair(val(yes)), b = fair(val(no)), power = Math.abs(surprise(val(yes), val(no)))
    if (power < 2.6 || !e.min(a, b)) continue
    const ya = yes.filter(x => !x.off), na = no.filter(x => !x.off)
    if (ya.length >= 4 && na.length >= 4 ? Math.sign(mean(val(ya)) - mean(val(na))) !== Math.sign(a - b) : yes.some(x => x.off) !== no.some(x => x.off) || ya.length < 4 !== na.length < 4) continue
    out.push({ id: `${c.id}-${e.id}`, e: c.e, title: `${c.when}, ${e.say(a, b)}.`, detail: `From ${yes.length} such days and ${no.length} others.`, tip: e.good(a, b) === (c.id[0] === 'h' || ['move', 'water', 'focus'].includes(c.id)) ? c.tip : '', good: e.good(a, b), power })
  }
  // short and late nights are nearly the same nights, so keep the clearer one of each kind
  const seen = new Set<string>()
  return out.sort((x, y) => y.power - x.power).filter(p => { const s = p.id.replace(/^late-/, 'short-'); return seen.has(s) ? false : !!seen.add(s) }).slice(0, 6)
}
/** What is noted so far, for when nothing can be said yet. */
export function noted() { const f = facts(), n = (g: (x: Fact) => unknown) => f.filter(x => g(x) != null).length; return [['Nights of sleep', n(x => x.sleep)], ['Moods', n(x => x.mood)], ['Days with spending', new Set(spends().map(s => s.k)).size], ['Days marked', n(x => x.done)]] as [string, number][] }
export const WANT = 14
