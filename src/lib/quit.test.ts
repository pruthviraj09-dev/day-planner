import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { add } from './time'
import { EXAMPLE, reset } from './store'
import { addQuit, clean, clearSlip, goal, quitReport, quits, slipQuit, triggers } from './quit'

const mon = '2027-01-04', at = (k: string) => vi.setSystemTime(new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8), 12))
beforeEach(() => { vi.useFakeTimers(); at(mon); reset({ plan: { ...EXAMPLE, from: mon } }); addQuit('Smoking') })
afterEach(() => { vi.useRealTimers() })

test('clean days count up, a slip starts them again, and the best run stays', () => {
  const [q] = quits(); expect(clean(q)).toEqual({ now: 1, best: 1 }); at(add(mon, 5)); expect(clean(q)).toEqual({ now: 6, best: 6 })
  slipQuit(q.id, add(mon, 4), 'Stress'); expect(clean(q)).toEqual({ now: 1, best: 4 }); clearSlip(q.id, add(mon, 4)); expect(clean(q).now).toBe(6); expect(goal(6)).toBe(7); expect(goal(400)).toBe(730)
})
test('a slip from before the start counts too', () => { const [q] = quits(); slipQuit(q.id, add(mon, -2)); expect(quits()[0].from).toBe(add(mon, -2)); expect(clean(quits()[0])).toEqual({ now: 2, best: 2 }) })
test('the report counts days, times and what set it off, next to the week before', () => {
  const [q] = quits(); slipQuit(q.id, add(mon, 0)); slipQuit(q.id, mon); slipQuit(q.id, mon); at(add(mon, 13)); slipQuit(q.id, add(mon, 9), 'Bored'); slipQuit(q.id, add(mon, 9))
  expect(quitReport(add(mon, 7), 7)[0]).toMatchObject({ days: 7, clean: 6, times: 2, was: 3, why: 'Bored' }); expect(quitReport(mon, 7)[0].was).toBe(null); expect(quitReport(add(mon, -14), 7)).toEqual([]); expect(triggers()[0]).toBe('Bored')
})
