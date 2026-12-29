import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { safe } from './budget'
import { addBuy } from './buy'
import { addSpend, dropSpend, setBudget, spends } from './money'
import { addSkip, aside, dropSkip, piggy, setGoal, settlePig, smashPig } from './piggy'
import { change, EXAMPLE, patchDay, reset, undo } from './store'

const at = (m: number, d: number) => vi.setSystemTime(new Date(2027, m - 1, d, 10))
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(1, 22); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('a skipped thing goes in at once and can be taken out again', () => {
  expect(piggy()).toMatchObject({ on: false, sum: 0 }); addSkip('Shoes', 2000); expect(piggy()).toMatchObject({ on: true, sum: 2000, full: false })
  change(() => addSkip('Coffee', 200), ''); undo(); expect(piggy().sum).toBe(2000); dropSkip(piggy().skips[0].id); expect(piggy().sum).toBe(0)
})
test('an unspent day goes in when it is over, and safe to spend stays steady', () => {
  setBudget(10000); setGoal('Trip', 1500); expect(safe().share).toBe(1000); addSpend('Lunch', 400); expect(settlePig()).toBe(false); expect(piggy().sum).toBe(0)
  at(1, 23); expect(settlePig()).toBe(true); expect(settlePig()).toBe(false); expect(piggy()).toMatchObject({ sum: 600, quiet: 1, part: .4 }); expect(aside()).toBe(600); expect(safe()).toMatchObject({ share: 1000, pig: 600 })
})
test('a day without any note does not count until you say so', () => {
  setBudget(10000); setGoal('Trip', 1500); at(1, 23); settlePig(); expect(piggy()).toMatchObject({ sum: 0, ask: '2027-01-22' })
  patchDay('2027-01-22', { noSpend: true }); expect(piggy()).toMatchObject({ sum: 1000, ask: null })
})
test('the pig never holds more than what was left of the budget', () => {
  setBudget(10000); setGoal('Trip', 99999); for (let d = 22; d <= 31; d++) patchDay(`2027-01-${d}`, { noSpend: true })
  at(2, 1); settlePig(); expect(piggy().sum).toBe(10000); expect(aside()).toBe(0)
})
test('later purchases do not empty it, but a forgotten expense does count', () => {
  setBudget(10000); setGoal('Trip', 1500); addSpend('Lunch', 400); at(1, 23); settlePig(); addBuy('TV', '2027-01', 9000); expect(piggy().sum).toBe(600)
  addSpend('Taxi', 100, '2027-01-22'); expect(piggy().sum).toBe(500); dropSpend(spends()[1].id); expect(piggy().sum).toBe(600)
})
test('skipping and the cheaper day it made are not counted twice', () => {
  setBudget(10000); addSkip('Pizza', 300); addSpend('Lunch', 400); at(1, 23); settlePig(); expect(piggy()).toMatchObject({ sum: 600, days: 600, skipped: 0 })
  addSkip('Shoes', 5000); at(1, 24); settlePig(); expect(piggy().sum).toBe(5600)
})
test('without a budget only skipped things fill it', () => { setGoal('Trip', 100); addSpend('Lunch', 40); at(1, 23); settlePig(); expect(piggy()).toMatchObject({ sum: 0, ask: null }) })
test('it breaks when it is full and starts again from zero', () => {
  setBudget(10000); setGoal('Trip', 1500); patchDay('2027-01-22', { noSpend: true }); at(1, 23); settlePig(); addSkip('Bag', 500); expect(piggy().full).toBe(true)
  expect(smashPig()).toMatchObject({ t: 'Trip', p: 1500 }); expect(piggy()).toMatchObject({ on: true, sum: 0, goal: 0, full: false }); expect(piggy().won).toHaveLength(1); expect(aside()).toBe(0)
})
