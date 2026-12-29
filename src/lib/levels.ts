import { today, SLEEP } from './time'
import { blocks, day, edition, habitDone, habits, prefs, setPrefs, stored } from './store'
import { good } from './engine'
import { quits, slipOn } from './quit'
import { beaten, PRIZE } from './boss'
import type { Look } from './me'

export type Level = { n: number; name: string; at: number; look: Look; gift: string }
export const LEVELS: Level[] = [
  { n: 1, name: 'Fresh start', at: 0, look: '', gift: 'Just him' }, { n: 2, name: 'Getting going', at: 150, look: 'pin', gift: 'Star pins' }, { n: 3, name: 'Clear eyes', at: 500, look: 'glasses', gift: 'Round glasses' },
  { n: 4, name: 'Warmed up', at: 1200, look: 'scarf', gift: 'A striped scarf' }, { n: 5, name: 'Medal winner', at: 2500, look: 'medal', gift: 'A gold medal' }, { n: 6, name: 'Everyday hero', at: 5000, look: 'cape', gift: 'A hero cape' }, { n: 7, name: 'King of the day', at: 9000, look: 'crown', gift: 'The crown' }]
export const RULES: [string, number][] = [['Something done', 10], ['A habit kept', 10], ['A good day', 30], ['8 hours of sleep', 15], ['A day clean of a bad habit', 5], ['25 minutes of focus', 5], ['A weekly boss beaten', PRIZE]]

/** Points of one day. Counted from what is saved, so a tick taken back gives its points back. */
export function dayPoints(k: string): number {
  const b = blocks(k), d = day(k), done = b.filter(x => x.d && x.id[0] !== 'h').length // a habit in the schedule counts once, as a habit
  return (done + (d.did?.length ?? 0)) * 10 + habits().filter(h => habitDone(h.id, k)).length * 10 + (good(b) ? 30 : 0) + (d.slept && d.slept[1] - d.slept[0] >= SLEEP - 15 ? 15 : 0)
    + (done ? quits().filter(q => q.from <= k && !slipOn(q.id, k)).length * 5 : 0) + Math.floor((d.focus ?? []).reduce((s, f) => s + f[1], 0) / 25) * 5
}
let kept = { v: -1, t: '', n: 0 }
export function points(): number {
  const v = edition(), t = today(); if (kept.v !== v || kept.t !== t) kept = { v, t, n: stored().filter(k => k <= t).reduce((s, k) => s + dayPoints(k), 0) + beaten().length * PRIZE }
  return kept.n
}
/** A level once reached stays, also when something is unticked later. */
export const level = (): Level => LEVELS[Math.max(LEVELS.findLastIndex(l => points() >= l.at), Math.min(LEVELS.length, prefs().lvl ?? 1) - 1)]
export const nextLevel = () => LEVELS[level().n] ?? null
export const levelUp = () => level().n > (prefs().lvl ?? 1)
export const has = (l: Look) => LEVELS.findIndex(x => x.look === l) < level().n
export const wearing = (): Look => { const w = prefs().wear as Look | undefined; return w != null && LEVELS.some(l => l.look === w) && has(w) ? w : level().look }
export const wear = (l: Look) => setPrefs({ wear: l === level().look ? undefined : l })
export const celebrated = (keep: boolean) => { const was = wearing(), old = LEVELS[(prefs().lvl ?? 1) - 1].look; setPrefs({ lvl: level().n, wear: keep ? was === level().look ? old : was : undefined }) }
