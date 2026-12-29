import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { add } from './time'
import { bed, blocks, day, EXAMPLE, later, reset, setDay, setLater } from './store'
import { fromBasics, BASICS } from './routine'
import { bestIn, find, goalsOf, leftovers, nextWeek, planWaiting, planWeek } from './week'

const mon = '2027-01-04', sun = add(mon, 6), next = add(mon, 7)
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 10, 18)); reset({ plan: { ...EXAMPLE, weekday: fromBasics(BASICS), from: mon } }) })
afterEach(() => { vi.useRealTimers() })

test('Sunday asks for the week that starts tomorrow, once', () => { expect(nextWeek()).toBe(next); expect(planWaiting()).toBe(true); planWeek(next, [], [], []); expect(planWaiting()).toBe(false) })
test('goals get free time on different days, never over work or sleep', () => {
  const { got, none } = planWeek(next, [{ t: 'Write the report', m: 60 }, { t: 'Call the bank', m: 30 }, { t: 'Plan the trip', m: 60 }], [], []); expect(none).toEqual([]); expect(goalsOf(next)).toHaveLength(3)
  const at = got.map(g => find(next, g.b)!); expect(new Set(at.map(x => x.k)).size).toBe(3)
  for (const { k, o } of at) { expect(o.n).toBe(1); expect(o.z).toBeLessThanOrEqual(bed(k)); const b = blocks(k); b.forEach((x, i) => { if (i) expect(x.a).toBeGreaterThanOrEqual(b[i - 1].z) }) }
})
test('leftovers: missed extras and waiting things, taken along or let go', () => {
  setDay(mon, [...blocks(mon).map(b => ({ ...b, x: true })), { id: 'z1', t: 'Dentist call', a: 1290, z: 1310, n: 1, x: true }]); setLater([{ id: 'l1', t: 'Fix bike', m: 45 }, { id: 'l2', t: 'Old idea', m: 30 }])
  const l = leftovers(next); expect(l.map(x => x.t)).toEqual(['Fix bike', 'Old idea', 'Dentist call'])
  planWeek(next, [], [l[0], l[2]], [l[1]]); expect(later()).toEqual([]); expect(Array.from({ length: 7 }, (_, i) => day(add(next, i)).b ?? []).flat().filter(b => b.n).map(b => b.t).sort()).toEqual(['Dentist call', 'Fix bike'])
})
test('what does not fit waits in the list', () => { expect(bestIn(next, 'Huge', 1200)).toBe(null); expect(planWeek(next, [{ t: 'Huge', m: 1200 }], [], []).none).toEqual(['Huge']); expect(later().map(l => l.t)).toEqual(['Huge']) })
