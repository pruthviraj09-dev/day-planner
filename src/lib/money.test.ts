import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addBuy, buys, patchBuy } from './buy'
import { addBill, addSpend, billReminder, bills, dueOn, editBill, lastPaid, money, month, next, pay, perMonth, running, setBudget, stopBill, unpaid, usualSpends } from './money'
import { change, EXAMPLE, patchDay, reset, setPrefs, undo } from './store'

const at = (y: number, m: number, d: number) => vi.setSystemTime(new Date(y, m - 1, d, 10))
const rent = { t: 'Rent', p: 20000, k: '2027-01-31', every: 1 }, tv = { t: 'TV', p: 600, k: '2027-01-15', every: 1, auto: true, sub: true }
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(2027, 1, 10); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('the 31st becomes the last day of short months, and comes back', () => {
  addBill(rent); pay(next(bills()[0])!); expect(next(bills()[0])!.k).toBe('2027-02-28'); pay(next(bills()[0])!); expect(next(bills()[0])!.k).toBe('2027-03-31')
})
test('a bill stays open until it is paid', () => {
  addBill(rent); at(2027, 3, 2); expect(unpaid(bills()[0], '2027-03-02').map(c => c.k)).toEqual(['2027-01-31', '2027-02-28'])
  expect(billReminder()!.pay).toHaveLength(2); pay(next(bills()[0])!, 21000); expect(lastPaid(bills()[0])).toEqual({ m: '2027-01', d: '2027-03-02', p: 21000, k: '2027-01-31' }); expect(month().bill).toBe(21000)
})
test('other rhythms: yearly, and just once', () => {
  addBill({ ...rent, t: 'Insurance', p: 12000, every: 12 }); addBill({ ...rent, t: 'Deposit', every: 0 }); pay(next(bills()[0])!); pay(next(bills()[1])!)
  expect(next(bills()[0])!.k).toBe('2028-01-31'); expect(next(bills()[1])).toBeNull(); expect(running(false)).toHaveLength(1); expect(perMonth(bills())).toBe(1000)
})
test('a subscription is charged by itself, and a new price keeps the past', () => {
  addBill(tv); expect(month().subs).toBe(0); expect(month().due).toBe(600)
  at(2027, 1, 15); expect(month().subs).toBe(600); expect(month().due).toBe(0); expect(next(bills()[0])!.k).toBe('2027-02-15')
  at(2027, 2, 20); editBill(bills()[0].id, { ...tv, p: 900, k: '2027-03-15' }); expect(month().subs).toBe(600); at(2027, 3, 16); expect(month().subs).toBe(900); expect(month('2027-01').subs).toBe(600)
})
test('stopping ends the charges but not the record', () => { addBill(tv); at(2027, 1, 20); stopBill(bills()[0].id); expect(month().subs).toBe(600); expect(running(true)).toHaveLength(0); at(2027, 2, 20); expect(month().subs).toBe(0) })
test('moving the next due date', () => { addBill(rent); editBill(bills()[0].id, { ...rent, k: '2027-02-05' }); expect(next(bills()[0])!.k).toBe('2027-02-05'); pay(next(bills()[0])!); expect(next(bills()[0])!.k).toBe('2027-03-05') })
test('the budget counts bills, subscriptions, the buying list and small things', () => {
  setBudget(40000); addBill(rent); addBill(tv); addBuy('Shoes', '2027-01', 3000); addBuy('Lamp', '2027-01', 1000); patchBuy(buys()[1].id, { d: '2027-01-10' }); addSpend('Lunch', 400); addSpend('Old', 999, '2026-12-30')
  expect(month()).toMatchObject({ shop: 1000, other: 400, spent: 1400, due: 20600, wish: 3000, left: 15000, days: 22, daily: 681 })
})
test('reminders come 3 days before, can rest for a day, or be off', () => {
  addBill(tv); at(2027, 1, 11); expect(billReminder()).toBeNull(); at(2027, 1, 12); expect(billReminder()).toMatchObject({ pay: [], renew: [{ k: '2027-01-15' }] }); expect(dueOn('2027-01-15')).toHaveLength(1)
  patchDay('2027-01-12', { billSeen: true }); expect(billReminder()).toBeNull(); at(2027, 1, 13); expect(billReminder()).not.toBeNull(); setPrefs({ billDays: -1 }); expect(billReminder()).toBeNull()
})
test('undo and money text', () => { change(() => addBill(rent), ''); undo(); expect(bills()).toHaveLength(0); setPrefs({ cur: '₹' }); expect(money(123456)).toBe('₹1,23,456'); setPrefs({ cur: '$' }); expect(money(-1200)).toBe('-$1,200') })

test('usual spends learn their price', () => {
  const get = (t: string) => usualSpends().find(x => x.t === t)
  expect(usualSpends().map(x => x.t)).toEqual(['Lunch', 'Coffee', 'Taxi', 'Groceries', 'Snacks'])
  addSpend('Lunch', 180, '2027-01-04'); expect(get('Lunch')).toEqual({ t: 'Lunch', p: undefined }) // once is not usual
  addSpend('lunch', 180, '2027-01-05'); addSpend('Lunch', 950, '2027-01-06'); expect(usualSpends()[0]).toEqual({ t: 'Lunch', p: 180 }) // one feast changes nothing
  addSpend('Taxi', 250, '2027-01-08'); addSpend('Taxi', 200, '2027-01-03'); expect(get('Taxi')!.p).toBe(250) // of two, the newest day
  addSpend('Taxi', 900, '2027-01-09'); expect(get('Taxi')!.p).toBe(250) // all different: the middle one
  for (const d of [7, 8, 9]) addSpend('Lunch', 200, `2027-01-0${d}`); expect(get('Lunch')!.p).toBe(200) // a new price takes over
  addSpend('Something', 5); addSpend('Something', 5); expect(get('Something')).toBeUndefined(); expect(usualSpends()).toHaveLength(5)
  at(2027, 6, 1); expect(usualSpends().every(x => !x.p)).toBe(true) // long ago is forgotten
})
