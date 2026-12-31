import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addBuy } from './buy'
import { setLimit } from './budget'
import { addBill, addSpend, bills, next, pay as payBill, setBudget } from './money'
import { planPay } from './payday'
import { river, road, story } from './flow'
import { EXAMPLE, reset } from './store'

const at = (m: number, d: number) => vi.setSystemTime(new Date(2027, m - 1, d, 9))
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(1, 5); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const rent = (k = '2027-01-10') => addBill({ t: 'Rent', p: 15000, k, every: 1 })
const part = () => Object.fromEntries(river().streams.map(s => [s.id, s.p]))

test('the streams of the river add up to the money that flows in', () => {
  setBudget(40000); rent(); addSpend('Lunch', 300, '2027-01-03'); addBuy('Shoes', '2027-01', 2000)
  expect(river()).toMatchObject({ from: 'budget', source: 40000, over: 0, total: 40000 }); expect(part()).toEqual({ daily: 300, come: 17000, left: 22700 })
  payBill(next(bills()[0])!); expect(part()).toEqual({ bills: 15000, daily: 300, come: 2000, left: 22700 })
})
test('with a payday plan it starts at the salary, and not once the budget was changed by hand', () => {
  rent(); planPay('2027-01', 5, false, 60000, 12000, 6000); expect(river()).toMatchObject({ from: 'salary', source: 60000, total: 60000 }); expect(part()).toEqual({ come: 15000, save: 12000, invest: 6000, left: 27000 })
  setBudget(30000); expect(river()).toMatchObject({ from: 'budget', source: 30000, total: 30000 })
})
test('says how far the river runs over, and stays quiet without a budget', () => {
  addSpend('Phone', 900, '2027-01-04'); expect(river()).toMatchObject({ from: null, over: 0, total: 900 }); setBudget(500); expect(river()).toMatchObject({ over: 400, total: 900 })
})
test('the road ends on payday, late bills stand on today, and the balance goes down', () => {
  rent('2027-01-03'); addBill({ t: 'Power', p: 2000, k: '2027-01-12', every: 1 }); planPay('2027-01', 20, false, 40000, 0, 0)
  const r = road(); expect([r.end, r.payday, r.stops.length, r.due, r.n]).toEqual(['2027-01-20', true, 16, 17000, 2])
  expect(r.stops[0]).toMatchObject({ k: '2027-01-05', p: 25000 }); expect(r.stops[7]).toMatchObject({ k: '2027-01-12', p: 23000 }); expect(r.short).toBeNull()
})
test('warns when bills land before the salary, though the next month has a budget', () => {
  planPay('2027-01', 5, false, 20000, 0, 0); at(1, 28); rent('2027-02-01'); addSpend('Bike', 10000, '2027-01-28')
  const r = road(); expect(r.end).toBe('2027-02-05'); expect(r.short).toMatchObject({ k: '2027-02-01', p: -5000 })
})
test('a salary that came late in the month already pays for the next one', () => {
  setBudget(20000); at(1, 29); planPay('2027-02', 28, true, 30000, 0, 0); rent('2027-02-01')
  const r = road(); expect(r.end).toBe('2027-02-28'); expect(r.stops[3]).toMatchObject({ k: '2027-02-01', p: 15000 }); expect(r.short).toBeNull()
})
test('without a payday it looks two weeks ahead at least, and has no balance without a budget', () => {
  expect(road().end).toBe('2027-01-31'); at(1, 30); rent('2027-02-01'); const r = road(); expect([r.end, r.low, r.n]).toEqual(['2027-02-12', null, 1])
})
test('the story picks something you chose over rent, and one thing to change', () => {
  expect(story()).toBeNull(); rent('2027-01-02'); payBill(next(bills()[0])!); addSpend('Pizza', 900, '2027-01-04'); addSpend('Tea', 20, '2027-01-04'); setLimit('food', 500)
  expect(story()).toMatchObject({ m: '2027-01', last: false, big: { t: 'Pizza', p: 900 }, change: { c: 'food', by: 420, limit: true } })
  at(2, 1); setBudget(20000, '2027-01'); expect(story()).toMatchObject({ m: '2027-01', last: true, kept: 20000 - 15920 })
})
