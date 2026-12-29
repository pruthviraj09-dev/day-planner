import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addBuy, buys, patchBuy } from './buy'
import { addBill, addSpend, bills, budgetOf, next, pay, setBudget, stopBill } from './money'
import { hasMonth, monthBefore, moneyWaiting, review, yearOf } from './review'
import { EXAMPLE, reset, setPrefs } from './store'

const at = (y: number, m: number, d: number) => vi.setSystemTime(new Date(y, m - 1, d, 10))
beforeEach(() => { vi.useFakeTimers(); at(2026, 12, 5); reset({ plan: { ...EXAMPLE, from: '2026-12-01' } }); setPrefs({ cur: '$' }) })
afterEach(() => { vi.useRealTimers() })

test('the review waits from the 1st until it is read, and only when there is something in it', () => {
  at(2027, 1, 1); expect(moneyWaiting()).toBeNull(); addSpend('Lunch', 10, '2026-12-20'); expect(moneyWaiting()).toBe('2026-12'); setPrefs({ review: '2026-12' }); expect(moneyWaiting()).toBeNull()
  expect(monthBefore('2027-01')).toBe('2026-12'); expect(hasMonth('2026-11')).toBe(false)
})
test('each month keeps its own budget', () => { setBudget(1000); at(2027, 2, 3); expect(budgetOf('2027-02')).toBe(1000); setBudget(1500); expect(budgetOf('2026-12')).toBe(1000); expect(budgetOf('2027-01')).toBe(1000); expect(budgetOf('2027-02')).toBe(1500); expect(budgetOf('2026-11')).toBe(0) })
test('it adds up every kind, finds late bills and compares with the month before', () => {
  setBudget(1000); addBill({ t: 'Rent', p: 500, k: '2026-12-10', every: 1 }); addBill({ t: 'TV', p: 20, k: '2026-12-06', every: 1, auto: true, sub: true }); addBuy('Lamp', '2026-12', 80); addSpend('Lunch', 30); addSpend('lunch', 20)
  at(2026, 12, 12); pay(next(bills()[0])!); patchBuy(buys()[0].id, { d: '2026-12-12' })
  let r = review('2026-12'); expect(r).toMatchObject({ spent: 650, left: 350, before: null, late: ['Rent'], got: 1, over: false }); expect(r.top.slice(0, 3).map(x => [x.t, x.p, x.n])).toEqual([['Rent', 500, 1], ['Lamp', 80, 1], ['Lunch', 50, 2]]); expect(r.tip).toMatch('Rent was paid late')
  at(2027, 1, 9); pay(next(bills()[0])!); addSpend('Party', 900); stopBill(bills()[1].id)
  r = review('2027-01'); expect(r).toMatchObject({ spent: 1420, before: 650, left: -420, late: [], cut: ['TV'], saved: 240 }); expect(r.tip).toBe('Daily expenses grew by $850. Start there next month.'); expect(r.past.map(x => x.p)).toEqual([650, 1420])
})
test('the year adds up days and months, shades by rank and shows coming bills', () => {
  at(2027, 3, 10); addSpend('Coffee', 5, '2027-03-01'); addSpend('Lunch', 20, '2027-03-02'); addSpend('Shoes', 100, '2027-03-04'); addSpend('Old', 7, '2026-12-31'); addBill({ t: 'Rent', p: 500, k: '2027-03-31', every: 1 })
  let y = yearOf(2027); expect(y).toMatchObject({ total: 125, top: '2027-03', first: 2026, coming: 5000 }); expect(y.months[2]).toBe(125); expect(y.ahead.get('2027-04-30')).toHaveLength(1); expect([0, 5, 20, 100].map(y.level)).toEqual([0, 1, 2, 4]); expect(y.free).toBe(65) // 68 days before today, 3 of them with spending
  y = yearOf(2026); expect(y).toMatchObject({ total: 7, coming: 0, free: 0 })
})
