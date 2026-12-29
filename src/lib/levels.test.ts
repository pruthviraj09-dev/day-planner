import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { blocks, EXAMPLE, patchDay, prefs, reset, setDay, setPrefs } from './store'
import { celebrated, dayPoints, has, level, levelUp, points, wear, wearing } from './levels'
import { add } from './time'

const mon = '2027-01-04'
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 20, 12)); reset({ plan: { ...EXAMPLE, from: mon } }) })
afterEach(() => { vi.useRealTimers() })
const all = (k: string, d = true) => setDay(k, blocks(k).map(b => ({ ...b, d })))

test('points come from what was done, and go when it is taken back', () => {
  expect(points()).toBe(0); all(mon); const n = blocks(mon).length; expect(dayPoints(mon)).toBe(n * 10 + 30); patchDay(mon, { slept: [-90, 390], focus: [[600, 50]] }); expect(dayPoints(mon)).toBe(n * 10 + 55); all(mon, false); expect(points()).toBe(25)
})
test('a new level brings a new look, once, and stays when points drop', () => {
  expect(level().n).toBe(1); expect(levelUp()).toBe(false); for (let i = 0; i < 5; i++) all(add(mon, i)); expect(level().n).toBe(3); expect(levelUp()).toBe(true); expect(wearing()).toBe('glasses')
  celebrated(false); expect(levelUp()).toBe(false); for (let i = 0; i < 5; i++) all(add(mon, i), false); expect(level().n).toBe(3); expect(wearing()).toBe('glasses')
})
test('only looks that were earned can be worn, and any older one can be kept', () => {
  for (let i = 0; i < 5; i++) all(add(mon, i)); setPrefs({ wear: 'crown' }); expect(has('crown')).toBe(false); expect(wearing()).toBe('glasses'); wear('pin'); expect(wearing()).toBe('pin'); wear(''); expect(wearing()).toBe(''); wear('glasses'); expect(prefs().wear).toBeUndefined()
  celebrated(true); expect(wearing()).toBe('')
})
