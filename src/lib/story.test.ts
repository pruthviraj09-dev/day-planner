import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { add } from './time'
import { blocks, EXAMPLE, patchDay, reset, setDay, setPrefs } from './store'
import { addSpend } from './money'
import { nature, story, storyWaiting, summary, yearFacts } from './story'

const at = (m: number, d: number, y = 2026) => vi.setSystemTime(new Date(y, m - 1, d, 12))
beforeEach(() => { vi.useFakeTimers(); at(12, 29); reset({ plan: { ...EXAMPLE, from: '2026-12-01' } }) })
afterEach(() => { vi.useRealTimers() })
const all = (k: string) => setDay(k, blocks(k).map(b => ({ ...b, d: true })))

test('nothing to tell without anything done', () => { expect(storyWaiting()).toBe(null) })
test('streaks, favourites, sleep and focus come from the days of that year only', () => {
  for (let i = 0; i < 3; i++) all(add('2026-12-07', i)); all('2026-12-12'); patchDay('2026-12-08', { slept: [-90, 390], focus: [[600, 50], [700, 25]], slip: [{ m: 1, id: 'x', t: 'Work', w: 'Videos' }] })
  const f = yearFacts(2026); expect(f).toMatchObject({ days: 4, streak: 3, focus: 75, longest: 50, slips: 1 }); expect(f.sleep).toMatchObject({ avg: 480, full: 1, on: 1 }); expect(yearFacts(2025).done).toBe(0)
  expect(f.top.some(x => /^(work|commute)/i.test(x.t))).toBe(false); expect(nature(f).t).toBe('The Steady Builder')
})
test('money has its own card, and stays off the one that is shared', () => {
  all('2026-12-07'); addSpend('Lunch', 250, '2026-12-07'); const c = story(2026)
  expect(c.filter(x => x.money)).toHaveLength(1); expect(JSON.stringify(c.at(-1))).not.toContain('250'); expect(JSON.stringify(summary(yearFacts(2026), true))).toContain('250')
  for (const id of ['focus', 'sleep', 'habits', 'streak', 'back']) expect(c.some(x => x.id === id)).toBe(false)
})
test('it is out from 20 December to the end of January, until it was seen', () => {
  all('2026-12-07'); expect(storyWaiting()).toBe(2026); at(12, 19); expect(storyWaiting()).toBe(null); at(1, 20, 2027); expect(storyWaiting()).toBe(2026); setPrefs({ story: 2026 }); expect(storyWaiting()).toBe(null)
})
