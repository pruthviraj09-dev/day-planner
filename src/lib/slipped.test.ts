import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { add, clock } from './time'
import { blocks, day, EXAMPLE, patchDay, reset, setDay, setMissed } from './store'
import { askSleep, night, planned, setSleep, sleepFaults, sleepWeek, taskFaults } from './slipped'

const mon = '2027-01-04'
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 11, 9)); reset({ plan: { ...EXAMPLE, from: mon } }) })
afterEach(() => { vi.useRealTimers() })

test('a night runs over midnight, and nonsense is refused', () => {
  expect(night(23 * 60, 390)).toEqual([-60, 390]); expect(night(90, 420)).toEqual([90, 420]); expect(night(420, 420)).toBe(null); expect(night(13 * 60, 900)).toBe(null)
  expect(planned(mon)).toEqual([-90, 390])
})
test('sleep is asked in the morning, once', () => {
  const k = '2027-01-11'; expect(askSleep(k, 540)).toBe(true); expect(askSleep(k, 900)).toBe(false); expect(askSleep(add(k, -1), 540)).toBe(false); setSleep(k, [-90, 390]); expect(askSleep(k, 540)).toBe(false)
})
test('late nights, slept in and short sleep are named; a good week has nothing to say', () => {
  expect(sleepWeek(mon)).toBe(null); setSleep(mon, [-90, 390]); expect(sleepFaults(mon)).toEqual([])
  setSleep(add(mon, 1), [30, 390]); setSleep(add(mon, 2), [30, 450])
  expect(sleepWeek(mon)).toMatchObject({ n: 3, avg: 420, short: 2, least: 360, bed: { n: 2, by: 120 }, up: { n: 1, by: 60 } })
  expect(sleepFaults(mon).map(f => f.t)).toEqual(['Too little sleep', 'Late to bed', 'Slept in']); expect(sleepFaults(mon)[1].tip).toContain(clock(22 * 60))
})
test('activities: missed, late, cut short and drifted, the worst first', () => {
  const o = (k: string, t: string) => blocks(k).find(b => b.t === t)!, tue = add(mon, 1)
  setDay(mon, blocks(mon)); setDay(tue, blocks(tue)); setMissed(mon, o(mon, 'Workout').id, true); setMissed(tue, o(tue, 'Workout').id, true)
  const r = o(mon, 'Read'); patchDay(mon, { ...day(mon), go: { [r.id]: [r.a + 20, 10] }, slip: [{ m: 600, id: o(mon, 'Work').id, t: 'Work', w: 'Videos' }] })
  const f = taskFaults(mon); expect(f.map(x => x.t)).toEqual(['Workout', 'Read', 'Work'])
  expect(f[0].line).toBe('Missed twice.'); expect(f[1].line).toBe('Started about 20 min late once, stopped after 10 min once.'); expect(f[2].line).toBe('Drifted off once.')
})
