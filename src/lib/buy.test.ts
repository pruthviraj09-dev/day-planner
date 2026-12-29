import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addBuy, buyDone, buyReminder, buys, inMonth, lastDay, monthOf, nextMonth, patchBuy, total } from './buy'
import { change, EXAMPLE, patchDay, reset, setPrefs, undo } from './store'

const at = (y: number, m: number, d: number) => vi.setSystemTime(new Date(y, m - 1, d, 10))
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(2026, 12, 10); reset({ plan: { ...EXAMPLE, from: '2026-12-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('months step over the new year and know their last day', () => { expect(nextMonth('2026-12')).toBe('2027-01'); expect(lastDay('2026-12')).toBe('2026-12-31'); expect(lastDay('2028-02')).toBe('2028-02-29') })
test('the reminder starts in the last week, up to the last day, and can rest until tomorrow', () => {
  addBuy(' Shoes ', '2026-12', 3000); expect(buyReminder()).toBeNull()
  at(2026, 12, 24); expect(buyReminder()).toBeNull()
  at(2026, 12, 25); expect(buyReminder()).toMatchObject({ left: 6, month: 'December', items: [{ t: 'Shoes', p: 3000 }] })
  patchDay('2026-12-25', { buySeen: true }); expect(buyReminder()).toBeNull()
  at(2026, 12, 31); expect(buyReminder()!.left).toBe(0)
  setPrefs({ buyDays: 0 }); expect(buyReminder()).toBeNull()
})
test('what was not bought moves on to the next month, what was bought stays', () => {
  addBuy('Shoes', '2026-12', 3000); addBuy('Lamp', '2026-12', 500); addBuy('Bag', '2027-02')
  patchBuy(buys()[1].id, { d: '2026-12-12' }); at(2027, 1, 2)
  expect(inMonth('2027-01').map(b => b.t)).toEqual(['Shoes']); expect(inMonth('2026-12').map(b => b.t)).toEqual(['Lamp']); expect(inMonth('2027-02').map(b => b.t)).toEqual(['Bag'])
  expect(total(inMonth('2027-01'))).toBe(3000); expect(monthOf('2027-01-02')).toBe('2027-01')
})
test('doing it in the schedule ticks it off, and unticking brings it back', () => {
  addBuy('Shoes', '2026-12'); buyDone('Buy shoes', '2026-12-10', true); expect(buys()[0].d).toBe('2026-12-10')
  buyDone('Buy shoes', '2026-12-10', false); expect(buys()[0].d).toBeUndefined(); buyDone('Work', '2026-12-10', true); expect(buys()[0].d).toBeUndefined()
})
test('adding can be undone', () => { change(() => addBuy('Shoes', '2026-12'), ''); expect(buys()).toHaveLength(1); undo(); expect(buys()).toHaveLength(0) })
