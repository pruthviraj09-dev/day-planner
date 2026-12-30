import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { progress } from './badges'
import { categories, forecast, safe } from './budget'
import { addBuy, buyDone } from './buy'
import { bestFree, bestMonth, freeMonth, markFree, streak } from './free'
import { fund, living, setFund } from './fund'
import { addBill, addSpend, allSpends, dropSpend, month, setBudget, spends } from './money'
import { planPay } from './payday'
import { piggy } from './piggy'
import { review, yearOf } from './review'
import { EXAMPLE, day, reset } from './store'
import { addTrip, back, dropTrip, open, patchTrip, spendOn, trips, tripNow, tripView, wrapTrip } from './trips'

const at = (m: number, d: number) => vi.setSystemTime(new Date(2027, m - 1, d, 9))
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(1, 5); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const goa = () => addTrip({ t: ' Goa ', from: '2027-01-10', to: '2027-01-14', p: 10000 })

test('a trip has its own money and leaves the month alone', () => {
  setBudget(30000); for (const d of ['02', '03', '04']) addSpend('Lunch', 200, `2027-01-${d}`); const id = goa(), was = JSON.stringify([safe(), forecast(), categories(), review('2027-01').spent])
  expect(tripNow()).toBeUndefined(); spendOn(id, 'Hotel', 4000); expect(JSON.stringify([safe(), forecast(), categories(), review('2027-01').spent])).toBe(was)
  expect(tripView(trips()[0])).toMatchObject({ spent: 4000, left: 6000, days: 5, wait: 5, on: false, day: 1200 }); expect(month().spent).toBe(600); expect(yearOf(2027).total).toBe(4600)
  at(1, 11); expect(tripNow()!.t).toBe('Goa'); spendOn(id, 'Dinner', 500); expect(tripView(trips()[0])).toMatchObject({ on: true, n: 2, left: 5500, day: 1000 }); patchTrip(id, { off: true }); expect(tripNow()).toBeUndefined()
})
test('it says once when the trip goes over, and removing one thing keeps the rest', () => {
  const id = goa(); addSpend('Lunch', 200); expect(spendOn(id, 'Hotel', 9000)).toBe(false); expect(spendOn(id, 'Boat', 2000)).toBe(true); expect(spendOn(id, 'Tea', 50)).toBe(false)
  dropSpend(spends()[0].id); expect(allSpends()).toHaveLength(3); dropTrip(id); expect(trips()).toEqual([]); expect(month().spent).toBe(11050)
})
test('after the trip, what is left goes into the pig once', () => {
  const id = goa(); spendOn(id, 'Hotel', 9000); at(1, 15); expect(back()!.id).toBe(id); expect(open()).toHaveLength(1); at(1, 18); expect(open()).toEqual([]); wrapTrip(id, true); expect(piggy().sum).toBe(1000); expect(back()).toBeUndefined()
  const b = addTrip({ t: 'Diwali', from: '2027-01-18', to: '2027-01-18', p: 100 }); spendOn(b, 'Lights', 500); wrapTrip(b, true); expect(piggy().sum).toBe(1000)
})
test('the streak only counts days you confirmed, and a trip pauses it', () => {
  at(1, 9); for (const d of ['07', '08']) markFree(`2027-01-${d}`, true); expect(streak()).toBe(2); addBill({ t: 'Rent', p: 5000, k: '2027-01-09', every: 1 }); expect(streak()).toBe(2)
  const id = goa(); at(1, 12); markFree('2027-01-09', true); spendOn(id, 'Tea', 50); expect(streak()).toBe(3); expect(bestFree()).toBe(3); expect(progress().free3).toBe(3); expect(progress().free7).toBe(3)
  at(1, 17); expect(streak()).toBe(0); markFree('2027-01-15', true); markFree('2027-01-16', true); expect(streak()).toBe(5); addSpend('Tea', 20); expect(streak()).toBe(0); expect(bestFree()).toBe(5); expect(bestMonth()).toBe(5)
  const m = freeMonth('2027-01'); expect(m).toMatchObject({ free: 5, lead: 4 }); expect(m.days[10].x).toBe('away'); expect(m.days[16].x).toBe('spent'); expect(m.days[20].can).toBe(false)
})
test('spending later the same day takes the free day back, also from the buying list', () => {
  markFree('2027-01-05', true); expect(streak()).toBe(1); addBuy('Shoes', '2027-01', 900); buyDone('Buy Shoes', '2027-01-05', true); expect(day('2027-01-05').noSpend).toBe(true); expect(streak()).toBe(0); expect(bestFree()).toBe(0)
})
test('the fund goes by full months, without trips', () => {
  expect(fund()).toMatchObject({ months: null, have: 0, goal: 6 }); const t = goa()
  for (const m of ['01', '02']) { addSpend('Groceries', 6000, `2027-${m}-02`); addSpend('Movie', 4000, `2027-${m}-12`) } spendOn(t, 'Hotel', 9999, '2027-01-12'); at(3, 5); addSpend('Tea', 20)
  setFund({ p: 30000 }); expect(living()).toEqual({ all: 10000, need: 6000, from: 'months', n: 2 }); expect(fund()).toMatchObject({ months: 3, tight: 5, short: 30000, wait: null, until: '2027-06-04' })
  planPay('2027-03', 1, false, 50000, 8000, 0); expect(fund().wait).toBe(4); setFund({ goal: 3 }); expect(fund()).toMatchObject({ short: 0, wait: null })
})
test('the fund without a full month: a guess, or only the bills', () => {
  addBill({ t: 'Rent', p: 9000, k: '2027-01-20', every: 1 }); addBill({ t: 'Netflix', p: 1000, k: '2027-01-21', every: 1, sub: true }); expect(living()).toEqual({ all: 10000, need: 9000, from: 'bills', n: 0 })
  for (const d of ['01', '02', '03', '04', '05']) addSpend(d === '01' ? 'Movie' : 'Lunch', 100, `2027-01-${d}`); expect(living()).toMatchObject({ all: 13100, from: 'guess' }); expect(living()!.need).toBe(11480)
})
