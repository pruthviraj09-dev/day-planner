import { add, clock, nowMin, today, type Block } from './time'
import { bed, blocks, day, isOff, patchDay, prefs, ui, wake } from './store'
import { cat } from './engine'
import type { Pose } from './me'

/** 0 never asks, 1 only asks kindly, 2 gets stricter when ignored, 3 is quick and does not let go. */
export type Strict = 0 | 1 | 2 | 3
export const strict = (): Strict => (prefs().strict ?? 2) as Strict
const WAIT = [0, 20, 10, 5], AGAIN = [0, 999, 120, 60], STEP = [0, 999, 8, 5], SNOOZE = 5
export type Slip = { m: number; id: string; t: string; /** what it was instead */ w: string }
export type Nudge = { id: string; o?: Block; level: 1 | 2 | 3; title: string; line: string; pose: Pose }
export const slips = (k: string): Slip[] => day(k).slip ?? []

/** What to ask about right now, without how strict: a block that started some time ago with no sign from you, or being up after bedtime. */
function open(now: number): { id: string; o?: Block } | null {
  const k = today(), s = strict(), d = day(k), night = bed(k)
  if (!s || d.hold && now < d.hold) return null
  if (ui.run && (!ui.run.rest || ui.run.end > Date.now())) return null // a timer is running, so you are on it
  if (now >= night + 10 && now < Math.min(1440, night + 120)) return d.ok?.bed ? null : { id: 'bed' }
  if (now < wake(k) || now >= night) return null
  const o = blocks(k).filter(x => x.a <= now && x.z > now).pop()
  if (!o || o.d || o.x || o.z - o.a < 15 || o.z - now < 5 || ['food', 'chill', 'travel'].includes(cat(o.t)) || /^wake/i.test(o.t)) return null // meals, breaks and the ride need no guard
  const said = d.ok?.[o.id]
  return now >= (said != null ? said + AGAIN[s] : o.a + WAIT[s]) ? { id: o.id, o } : null
}
/** The question to show. `since` is the minute it was first asked; being ignored and drifting off before make it stricter. */
export function nudge(since: { id: string; at: number } | null, now = nowMin()): Nudge | null {
  const q = open(now); if (!q) return null
  const k = today(), s = strict(), n = slips(k).length, soft = s === 1 || !!day(k).low || !!day(k).tpl?.rest || isOff(k) && !!q.o
  const level = (soft ? 1 : Math.min(3, 1 + Math.floor((since?.id === q.id ? now - since.at : 0) / STEP[s]) + (n >= 2 ? 1 : 0))) as 1 | 2 | 3
  if (!q.o) return { id: 'bed', level, ...([
    { title: 'Bedtime was ' + clock(bed(k)) + '.', line: 'Come on, the pillow is already warm.', pose: 'sleepy' },
    { title: 'Hey. Why are we still up?', line: 'Every minute here comes off your 8 hours.', pose: 'smirk' },
    { title: 'Bed. Now.', line: 'Phone away, lights off. Tomorrow’s you is watching.', pose: 'angry' }] as const)[level - 1] }
  const t = q.o.t, ago = now - q.o.a
  return { id: q.id, o: q.o, level, ...([
    { title: `Are you on “${t}”?`, line: day(k).ok?.[q.id] != null ? 'Just checking that we are still on it.' : `It started ${ago} min ago. I am only asking.`, pose: 'smirk' },
    { title: `Hello? “${t}” is waiting.`, line: n ? `You already drifted off ${n} ${n === 1 ? 'time' : 'times'} today. Come back, please.` : 'You are ignoring me. I can see that, you know.', pose: 'shocked' },
    { title: `Stop. Is this “${t}”?`, line: n >= 2 ? `That would be slip number ${n + 1} today. Not on my watch.` : 'No random things now. You made this plan, so we keep it.', pose: 'angry' }] as const)[level - 1] }
}
export const onIt = (id: string) => { const k = today(); patchDay(k, { ok: { ...day(k).ok, [id]: nowMin() } }) }
export const hold = () => patchDay(today(), { hold: nowMin() + SNOOZE })
export const slipped = (o: Block, w: string) => { const k = today(); patchDay(k, { slip: [...slips(k), { m: nowMin(), id: o.id, t: o.t, w }], ok: { ...day(k).ok, [o.id]: nowMin() } }) }
/* ---------- and when it goes well ---------- */
/** How many things in a row were done, up to the last marked one. A missed one starts it again. */
export function inRow(b: Block[]) { let n = 0; for (const o of b) if (o.x) n = 0; else if (o.d) n++; return n }
const ROW: [number, (n: number) => string, Pose][] = [[8, n => `${n} in a row. Who even are you? 🤯`, 'trophy'], [6, n => `${n} in a row! Nothing can stop you today. 🚀`, 'party'], [5, () => 'Five in a row! You are on fire. 🔥', 'party'], [4, () => 'Four in a row. I am honestly proud of you. 💙', 'love'], [3, () => 'Three in a row, so cool! 😎', 'holiday'], [2, () => 'Two in a row. Go on, keep it rolling! 💪', 'laughing']]
export const rowCheer = (b: Block[]): [string, Pose] | null => { const n = inRow(b), x = ROW.find(y => n >= y[0]); return x ? [x[1](n), x[2]] : null }
export type Praise = { key: string; title: string; line: string; pose: Pose }
/** A cheer in the middle of something you said you are on: halfway, and just before the end. Each comes once. */
export function praise(now = nowMin()): Praise | null {
  const k = today(), d = day(k), o = blocks(k).filter(x => x.a <= now && x.z > now).pop()
  if (!o || o.d || o.x || o.z - o.a < 40 || ['food', 'chill', 'travel'].includes(cat(o.t)) || d.ok?.[o.id] == null && ui.run?.id !== o.id) return null
  const back = slips(k).some(s => s.id === o.id), half = Math.round((o.a + o.z) / 2), left = o.z - now, n = inRow(blocks(k))
  const p: Praise | null = left <= 10 && left > 1 ? { key: o.id + ':end', title: `Only ${left} min left. Go on!`, line: `You are about to finish “${o.t}”. Finish it like a champion.`, pose: 'party' }
    : now >= half && now < half + 15 ? { key: o.id + ':half', ...(back ? { title: 'You came back, and you stayed.', line: `Halfway through “${o.t}”. Coming back is the hardest part, and you did it.`, pose: 'love' as const } : { title: 'Halfway! Keep going, keep going!', line: n >= 2 ? `${n} things done in a row and still on track. So cool.` : `You are really doing it. “${o.t}” has no chance against you.`, pose: 'laughing' as const }) } : null
  return p && !d.yay?.includes(p.key) ? p : null
}
export const praised = (key: string) => { const k = today(); patchDay(k, { yay: [...(day(k).yay ?? []), key] }) }
/** What pulls you away: how often in a week, by what, and around when. */
export function drift(m: string) {
  const l = Array.from({ length: 7 }, (_, i) => slips(add(m, i))).flat(), top = <T,>(a: T[]) => { const c = new Map<T, number>(); a.forEach(x => c.set(x, (c.get(x) ?? 0) + 1)); return [...c].sort((x, y) => y[1] - x[1])[0]?.[0] }
  const hour = top(l.map(x => Math.floor(x.m / 60)))
  return l.length ? { n: l.length, w: top(l.map(x => x.w))!, hour: hour! * 60 } : null
}
