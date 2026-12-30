import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { safe, whatIf } from './budget'
import { addBuy } from './buy'
import { invest, holdings, setHabit } from './invest'
import { addBill, addSpend, budgetOf, pay as payBill, next, bills, setBudget } from './money'
import { landed, monthFor, moved, owed, payday, planPay, split, splitOf, start, step } from './payday'
import { piggy, smashPig } from './piggy'
import { upcoming } from './ring'
import { EXAMPLE, reset } from './store'

const at = (m: number, d: number) => vi.setSystemTime(new Date(2027, m - 1, d, 9))
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(1, 5); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('bills first, the rest becomes the budget, and a day matches safe to spend', () => {
  addBill({ t: 'Rent', p: 15000, k: '2027-01-10', every: 1 }); addBill({ t: 'Netflix', p: 500, k: '2027-01-12', every: 1, sub: true, auto: true }); addSpend('Lunch', 300, '2027-01-03'); addBuy('Shoes', '2027-01', 2000)
  const x = split(60000, '2027-01', 12000, 6000); expect(x).toMatchObject({ bills: 15500, save: 12000, invest: 6000, life: 26500, budget: 42000, short: 0 })
  planPay('2027-01', 5, false, 60000, 12000, 6000); expect(budgetOf('2027-01')).toBe(42000); expect(safe().share).toBe(x.day)
  payBill(next(bills()[0])!); expect(owed('2027-01')).toBe(15500)
})
test('never plans more than there is', () => {
  addBill({ t: 'Rent', p: 15000, k: '2027-01-10', every: 1 }); expect(split(20000, '2027-01', 4000, 9000)).toMatchObject({ save: 4000, invest: 1000, life: 0, budget: 15000 })
  expect(split(10000, '2027-01', 4000, 9000)).toMatchObject({ save: 0, invest: 0, life: 0, short: 5000, budget: 10000, day: 0 })
})
test('a late salary pays for the next month and leaves this budget alone', () => {
  setBudget(30000); at(1, 28); addBill({ t: 'Rent', p: 15000, k: '2027-01-31', every: 1 }); expect(monthFor('2027-01-28')).toBe('2027-02'); expect(owed('2027-02')).toBe(15000)
  planPay('2027-02', 28, true, 60000, 10000, 0); expect([budgetOf('2027-01'), budgetOf('2027-02')]).toEqual([30000, 50000]); expect(landed()).toBeNull()
  at(2, 27); expect(landed()).toBeNull(); at(2, 28); expect(landed()).toBe('2027-03'); at(3, 3); expect(landed()).toBe('2027-03')
})
test('asks from payday on, and the phone says so once', () => {
  expect(landed()).toBeNull(); planPay('2027-01', 31, false, 60000, 0, 0); at(2, 25); expect(payday('2027-02')).toBe('2027-02-28'); expect(landed()).toBeNull()
  const l = upcoming().filter(r => r.id.includes(':pay:')); expect(l).toHaveLength(1); expect(l[0].id).toMatch(/^2027-02-28/); at(2, 28); expect(landed()).toBe('2027-02')
  planPay('2027-02', 31, false, 60000, 0, 0); expect(upcoming().filter(r => r.id.includes(':pay:'))).toEqual([])
})
test('savings reach the piggy bank once you moved them', () => {
  planPay('2027-01', 5, false, 60000, 12000, 6000); expect(piggy().sum).toBe(0); moved('2027-01', 'save', true); expect(piggy()).toMatchObject({ on: true, sum: 12000, given: 12000 }); const share = safe().share
  planPay('2027-01', 5, false, 60000, 10000, 6000); expect(piggy().sum).toBe(10000); expect(splitOf('2027-01')!.moved).toEqual({ save: true }); expect(safe().share).toBeGreaterThan(share)
  moved('2027-01', 'save', false); expect(piggy().sum).toBe(0); moved('2027-01', 'save', true); expect(smashPig().p).toBe(10000); expect(piggy().sum).toBe(0)
})
test('the sliders start from your own numbers', () => {
  expect([step(60000), step(5000), step(100)]).toEqual([500, 50, 1]); expect(start(60000)).toEqual({ save: 12000, invest: 6000 }); invest('Fund', 'fund', 100); setHabit(holdings()[0].id, { day: 5, p: 4000 }); expect(start(60000).invest).toBe(4000)
  planPay('2027-01', 5, false, 60000, 9000, 1000); expect(start(70000)).toEqual({ save: 9000, invest: 1000 })
})
test('what if: the end of the month with one more purchase', () => {
  expect(whatIf(500)).toMatchObject({ end: 500, over: 0, level: 0, guess: false }); setBudget(10000); for (const d of ['01', '02', '03', '04', '05']) addSpend('Food', 200, `2027-01-${d}`)
  const w = whatIf(0); expect(w).toMatchObject({ was: 6200, end: 6200, guess: true, passed: null, level: 0 }); expect(whatIf(3000)).toMatchObject({ end: 9200, level: 1, passed: null })
  expect(whatIf(4500)).toMatchObject({ over: 700, level: 2, passed: '2027-01-28' }); expect(whatIf(9500)).toMatchObject({ level: 3, passed: '2027-01-05' })
})
