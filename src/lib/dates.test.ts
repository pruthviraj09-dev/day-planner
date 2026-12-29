import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { readTask } from './time'
import { blocks, EXAMPLE, later, reset, setDay, setHolidays } from './store'
import { addTo, comingUp, monthFacts, moveDay } from './dates'

const mon = '2027-01-04', wed = '2027-01-06'
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 4, 6)); reset({ plan: { ...EXAMPLE, from: mon } }) })
afterEach(() => { vi.useRealTimers() })

test('a month counts work days, days off and the longest break', () => {
  setHolidays({ '2027-01-26': 'Republic Day', '2027-01-29': 'Local holiday' })
  expect(monthFacts(mon)).toEqual({ work: 19, off: 12, holidays: 2, best: { n: 3, from: '2027-01-29' } })
})
test('adding to a day keeps its time, or finds a gap, or waits', () => {
  expect(addTo(wed, readTask('haircut 7pm 15 min'), '')!.a).toBe(1140); expect(addTo(wed, readTask('sort photos 10 min'), '')!.k).toBe(wed)
  expect(addTo(wed, readTask('party 11:30pm 2 hours'), 'party')).toBeNull(); expect(later()).toHaveLength(1)
})
test('moving to another day keeps the time when it is free, and never goes to the past', () => {
  const o = { id: 'x', a: 1125, z: 1135, t: 'Pay rent', n: 1 as const }; setDay(mon, [...blocks(mon), o])
  setDay(wed, blocks(wed)); const s = moveDay({ ...o, a: 1290, z: 1300 }, mon, wed)!
  expect(s.k).toBe(wed); expect(blocks(mon).some(b => b.id === 'x')).toBe(false); expect(blocks(wed).filter(b => b.t === 'Pay rent')).toHaveLength(1)
  expect(comingUp().map(c => c.t)).toEqual(['Pay rent']); expect(moveDay(o, wed, '2027-01-03')).toBeNull()
})
test('moving to a full day makes room instead of refusing', () => {
  const o = { id: 'y', a: 1140, z: 1170, t: 'Haircut', n: 1 as const }; setDay(mon, [...blocks(mon), o])
  const s = moveDay(o, mon, wed)!; expect(s).not.toBeNull(); const b = blocks(wed); expect(b.filter(x => x.t === 'Haircut')).toHaveLength(1)
  b.slice(1).forEach((x, i) => expect(x.a).toBeGreaterThanOrEqual(b[i].z))
})
