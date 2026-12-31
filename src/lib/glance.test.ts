import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { add } from './time'
import { blocks, EXAMPLE, patchDay, reset, setDay } from './store'
import { goodDays, moods, ring, weekStory } from './glance'

// Monday 4 January 2027
const mon = '2027-01-04', at = (k: string, h = 12) => vi.setSystemTime(new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8), h))
beforeEach(() => { vi.useFakeTimers(); at(mon); reset({ plan: { ...EXAMPLE, from: mon } }) })
afterEach(() => { vi.useRealTimers() })
const mark = (k: string, t: string, d = true) => setDay(k, blocks(k).map(b => b.t === t ? { ...b, d, x: !d } : b)), all = (k: string) => setDay(k, blocks(k).map(b => ({ ...b, d: true })))
const len = (k: string, t: string) => { const b = blocks(k).find(x => x.t === t)!; return b.z - b.a }

test('the ring is an average day of 24 hours, and leaves out today and days without a tick', () => {
  expect(ring(7)).toBeNull(); mark(mon, 'Workout'); expect(ring(7)).toMatchObject({ days: 1 })
  patchDay(mon, { slept: [1380, 1800] }); at(add(mon, 3)); mark(add(mon, 3), 'Read')
  const r = ring(7)!; expect(r).toMatchObject({ days: 1, known: 1, sleep: 420, cats: [{ c: 'health', m: len(mon, 'Workout') }] }); expect(r.sleep + r.rest + r.cats.reduce((s, x) => s + x.m, 0)).toBe(1440)
})
test('moods say how good days compare, once there are three of each', () => {
  expect(moods(7)).toMatchObject({ n: 0, avg: null, lift: null }); at(add(mon, 5))
  for (let i = 0; i < 6; i++) { if (i < 3) all(add(mon, i)); patchDay(add(mon, i), { mood: i < 3 ? 4 : 2 }) }
  expect(moods(7)).toMatchObject({ n: 6, avg: 3, up: 3, lift: 2 }); expect(moods(7).days).toHaveLength(6); expect(goodDays()).toBe(3)
})
test('the week story is about last week until this one has got going', () => {
  expect(weekStory()).toBeNull(); all(mon); mark(add(mon, 1), 'Read', false); at(add(mon, 2)); expect(weekStory()).toMatchObject({ m: mon, now: true, best: { k: mon }, slip: { t: 'Read', n: 1 } })
  at(add(mon, 7)); mark(add(mon, 7), 'Workout'); expect(weekStory()).toMatchObject({ m: mon, now: false }); at(add(mon, 9)); expect(weekStory()).toMatchObject({ m: add(mon, 7), now: true })
})
