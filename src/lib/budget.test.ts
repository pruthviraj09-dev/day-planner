import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { catOf, categories, fit, forecast, limitsOf, room, safe, setCat, setLimit } from './budget'
import { addBuy, buys, patchBuy } from './buy'
import { addBill, addSpend, bills, next, pay, setBudget } from './money'
import { change, EXAMPLE, reset, undo } from './store'

const at = (m: number, d: number) => vi.setSystemTime(new Date(2027, m - 1, d, 10))
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(1, 22); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('safe to spend keeps bills and the buying list aside, and holds still during the day', () => {
  setBudget(20000); addBill({ t: 'Rent', p: 9000, k: '2027-01-31', every: 1 }); addBuy('Shoes', '2027-01', 1000)
  expect(safe()).toMatchObject({ days: 10, share: 1000, now: 1000 })
  addSpend('Lunch', 300); expect(safe()).toMatchObject({ share: 1000, used: 300, now: 700, later: 1077 })
  pay(next(bills()[0])!); patchBuy(buys()[0].id, { d: '2027-01-22' }); expect(safe().now).toBe(700)
  addSpend('Dinner', 900); expect(safe()).toMatchObject({ now: -200, later: 977 })
})
test('safe to spend never offers money that is gone, and works on the last day', () => {
  setBudget(1000); addSpend('TV', 1500, '2027-01-20'); expect(safe()).toMatchObject({ share: 0, now: 0, later: 0 })
  at(1, 31); setBudget(2000); expect(safe()).toMatchObject({ days: 1, share: 500, later: null })
})
test('the forecast needs a few days', () => { expect(forecast()).toBeNull(); addSpend('Lunch', 100, '2027-01-21'); expect(forecast()).toBeNull(); at(1, 23); expect(forecast()).not.toBeNull() })
test('the forecast carries the pace on and adds what is known once', () => {
  setBudget(5000); addSpend('Lunch', 1100, '2027-01-01'); addSpend('Lunch', 1100, '2027-01-12'); addBill({ t: 'Rent', p: 2000, k: '2027-01-25', every: 1 }); addBuy('Shoes', '2027-01', 500)
  const f = forecast()!; expect(f.pace).toBe(100); expect(f.total).toBe(5600); expect(f.over).toBe(600); expect(f.passed).toBe('2027-01-31') // exactly on budget the day before
  expect(f.path).toHaveLength(31); expect(f.path[21]).toEqual({ k: '2027-01-22', p: 2200 }); expect(f.path[24].p).toBe(4500); expect(f.path[30].p).toBe(5600)
})
test('early in the month it looks back two weeks', () => {
  at(2, 2); addSpend('Lunch', 700, '2027-01-10'); addSpend('Lunch', 700, '2027-01-21'); addSpend('Lunch', 700, '2027-02-01')
  const f = forecast()!; expect(f.pace).toBe(100); expect(f.spent).toBe(700); expect(f.total).toBe(3300)
})
test('one big thing is not repeated', () => {
  for (const d of ['01', '05', '10', '15']) addSpend('Lunch', 220, '2027-01-' + d); addSpend('Sofa', 9000, '2027-01-16')
  const f = forecast()!; expect(f.once?.t).toBe('Sofa'); expect(f.pace).toBe(40); expect(f.total).toBe(9880 + 360)
})
test('on the last day the forecast ends where the month does', () => { at(1, 31); addSpend('Lunch', 310, '2027-01-01'); expect(forecast()!.total).toBe(310); expect(forecast()!.path).toHaveLength(31) })
test.each([['Lunch at work', 'food'], ['Groceries', 'food'], ['Uber to airport', 'travel'], ['movie tickets', 'fun'], ['train ticket', 'travel'], ['Phone recharge', 'home'], ['Phone', 'shop'], ['New shoes', 'shop'], ['Medicines', 'health'], ['Gym', 'health'], ['Steak night', 'other'], ['Team thing', 'other'], ['Something', 'other']])('%s is %s', (t, c) => expect(catOf(t)).toBe(c))
test('bills and the buying list have their own fallback', () => { expect(catOf('Water', 'Bills')).toBe('home'); expect(catOf('Water')).toBe('food'); expect(catOf('Acme', 'Bills')).toBe('home'); expect(catOf('Gizmo', 'Buying list')).toBe('shop'); expect(catOf('Netflix', 'Subscriptions')).toBe('fun') })
test('a corrected category is remembered, for old ones too, and can be undone', () => {
  addSpend('Decathlon', 500); change(() => setCat('Decathlon', 'health'), ''); expect(catOf(' decathlon ')).toBe('health'); expect(categories().find(x => x.c === 'health')!.spent).toBe(500)
  undo(); expect(catOf('Decathlon')).toBe('other')
})
test('limits carry over to new months and leave old ones alone', () => {
  setLimit('food', 6000); setLimit('fun', 2000); addSpend('Lunch', 4000); expect(room('Dinner')).toBe(2000); expect(room('Taxi')).toBeNull()
  at(2, 10); expect(limitsOf('2027-02')).toEqual({ food: 6000, fun: 2000 }); setLimit('food', 5000); expect(limitsOf('2027-01').food).toBe(6000); expect(room('Lunch')).toBe(5000)
  expect(categories().find(x => x.c === 'food')).toMatchObject({ limit: 5000, spent: 0, usual: 4000 })
})
test('the categories add up to everything spent', () => {
  addSpend('Lunch', 300); addSpend('Thing', 50); addBill({ t: 'Netflix', p: 600, k: '2027-01-15', every: 1, auto: true, sub: true }); addBuy('Lamp', '2027-01', 900); patchBuy(buys()[0].id, { d: '2027-01-20' })
  expect(categories().reduce((s, x) => s + x.spent, 0)).toBe(safe().spent); expect(safe().spent).toBe(1850)
})
test('a purchase is too big when the month cannot take it', () => {
  expect(fit(20000).level).toBe(0) // no budget, nothing to say
  setBudget(20000); addBill({ t: 'Rent', p: 9000, k: '2027-01-31', every: 1 }); addSpend('Lunch', 1000)
  expect(fit(900).level).toBe(0); expect(fit(4000).level).toBe(0); expect(fit(6000)).toMatchObject({ level: 1, left: 10000 }); expect(fit(10000).level).toBe(1)
  expect(fit(12000)).toMatchObject({ level: 2, over: 2000, before: 1000, after: 0 }); expect(fit(30000).level).toBe(3)
})
test('something already on the list is not counted twice', () => { setBudget(10000); addBuy('Shoes', '2027-01', 20000); expect(fit(20000, '2027-01', true)).toMatchObject({ level: 2, left: 10000, over: 10000 }) })
test('small things stay quiet even when the budget is gone, and next month has its own money', () => {
  setBudget(10000); addSpend('TV', 12000); expect(fit(400).level).toBe(0); expect(fit(600).level).toBe(3)
  addBill({ t: 'Rent', p: 4000, k: '2027-01-31', every: 1 }); addBuy('Lamp', '2027-02', 1000); expect(fit(2000, '2027-02')).toMatchObject({ level: 0, left: 5000 })
})
