import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { add } from './time'
import { blocks, day, EXAMPLE, later, reset, roll, setDay, setMissed, settle, tickHabit, setHabits, habitDone, insteads, setInstead } from './store'
import { latest, report, waiting } from './report'

// Monday 4 January 2027
const mon = '2027-01-04', at = (k: string, h: number) => vi.setSystemTime(new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8), h))
beforeEach(() => { vi.useFakeTimers(); at(mon, 12); reset({ plan: { ...EXAMPLE, from: mon } }) })
afterEach(() => { vi.useRealTimers() })
const id = (k: string, t: string) => blocks(k).find(b => b.t === t)!.id
const mark = (k: string, t: string, d: boolean) => setDay(k, blocks(k).map(b => b.t === t ? { ...b, d, x: !d } : b))

test('missing something clears its tick, also for a habit', () => {
  setHabits([{ id: 'q', t: 'Stretch', m: 10, days: [1, 2, 3, 4, 5], when: 'any' }])
  tickHabit('q', mon); expect(habitDone('q', mon)).toBe(true)
  setMissed(mon, 'hq', true); expect(habitDone('q', mon)).toBe(false)
  tickHabit('q', mon); expect(blocks(mon).find(b => b.id === 'hq')!.x).toBe(false)
})
test('the report is ready on Sunday at 5 pm and waits until it is read', () => {
  mark(mon, 'Workout', true)
  at(add(mon, 6), 16); expect(waiting()).toBe(null)
  at(add(mon, 6), 17); expect(latest()).toBe(mon); expect(waiting()).toBe(mon)
  at(add(mon, 9), 9); expect(waiting()).toBe(mon)
})
test('it counts done, missed and unmarked, and gives a tip about what slipped', () => {
  mark(mon, 'Workout', true); mark(mon, 'Read', false); mark(add(mon, 1), 'Read', false)
  at(add(mon, 6), 17)
  const r = report(mon)
  expect([r.done, r.missed]).toEqual([1, 2]); expect(r.open).toBeGreaterThan(20)
  expect(r.slips[0]).toMatchObject({ t: 'Read', n: 2 }); expect(r.best?.k).toBe(mon); expect(r.tip).toMatch(/^Read was missed 2 times/)
})
test('a missed task with a new time does not come back to the waiting list', () => {
  setDay(mon, [...blocks(mon), { id: 'a', a: 1290, z: 1300, t: 'Pay rent', n: 1 }, { id: 'b', a: 1300, z: 1310, t: 'Post letter', n: 1 }])
  setMissed(mon, 'a', true); settle(mon, 'a'); at(add(mon, 1), 9); roll()
  expect(later().map(x => x.t)).toEqual(['Post letter']); expect(day(mon).b!.find(b => b.id === 'a')!.x).toBe(true); expect(id(mon, 'Work')).toBeTruthy()
})
test('what was done instead is kept, added up and cleared with the mark', () => {
  mark(mon, 'Read', false); setInstead(mon, id(mon, 'Read'), ' Watched cricket '); const tue = add(mon, 1); mark(tue, 'Read', false); setInstead(tue, id(tue, 'Read'), 'watched cricket')
  const o = blocks(mon).find(b => b.t === 'Read')!; expect(o.i).toBe('Watched cricket'); expect(insteads()[0].toLowerCase()).toBe('watched cricket'); expect(insteads()).toHaveLength(6)
  at(add(mon, 6), 17); expect(report(mon).instead).toEqual([{ t: 'Watched cricket', n: 2, m: 2 * (o.z - o.a) }])
  setMissed(mon, o.id, false); expect(blocks(mon).find(b => b.id === o.id)!.i).toBeUndefined()
})
