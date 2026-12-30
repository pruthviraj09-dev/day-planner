import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addBuy, buyDone, buys, unpriced } from './buy'
import { catchUp, layFrom, lay, shift, tired, wakeLate } from './late'
import { addBill, addSpend, allSpends, bills, month, next, pay, repay, varies } from './money'
import { blocks, EXAMPLE, editHabit, habitDone, habitDue, habits, later, reset, setDay, setHabits, setUI, tickHabit } from './store'
import { streak } from './streak'
import { add, today, type Block } from './time'
import { addTrip, fixSpend, spendOn, trips, tripView, wrapTrip } from './trips'
import { piggy } from './piggy'

const b = (t: string, a: number, z: number, x: Partial<Block> = {}): Block => ({ id: t, t, a, z, ...x }), show = (l: Block[]) => l.map(o => `${o.t} ${o.a}-${o.z}`)
const at = (d: number, h: number, m = 0) => vi.setSystemTime(new Date(2027, 0, d, h, m))
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(12, 20); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }); setUI({ shift: null, tired: null, run: null }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('work ran over: the evening starts later, gaps and bedtime hold', () => {
  const eve = [b('Work', 540, 1080, { d: true }), b('Commute', 1080, 1125), b('Dinner', 1140, 1170), b('TV', 1170, 1230), b('Read', 1290, 1320)]
  const r = layFrom(eve, 1080, 1140, 1350)!; expect(show(r.b)).toEqual(['Work 540-1080', 'Commute 1140-1185', 'Dinner 1185-1215', 'TV 1215-1275', 'Read 1290-1320']); expect(r.moved).toHaveLength(3)
  expect(layFrom(eve, 1080, 1290, 1350)!.b.every(o => o.z <= 1350)).toBe(true); expect(layFrom(eve, 1080, 1080, 1350)).toBeNull()
})
test('a meeting never moves, and what is ticked stays', () => {
  const r = layFrom([b('Walk', 1080, 1110), b('Snack', 1110, 1120, { d: true }), b('Doctor', 1150, 1180), b('Read', 1180, 1200)], 1080, 1140, 1350)!; expect(show(r.b)).toContain('Doctor 1150-1180'); expect(show(r.b)).toContain('Snack 1110-1120')
  for (const x of r.b) for (const y of r.b) if (x !== y && !x.d && !y.d) expect(x.a >= y.z || y.a >= x.z).toBe(true)
})
test('up late: the extras go first, then everything gets shorter, and work is on time', () => {
  const day = [b('Wake up and get ready', 390, 420), b('Workout', 420, 465), b('Breakfast', 465, 495), b('Commute', 495, 540), b('Work', 540, 1080)]
  const r = wakeLate(day, 390, 430, 1350)!; expect(show(r.b)).toEqual(['Wake up and get ready 430-460', 'Breakfast 465-495', 'Commute 495-540', 'Work 540-1080']); expect(r.dropped.map(o => o.t)).toEqual(['Workout'])
  const s = wakeLate(day, 390, 455, 1350)!; expect(s.shorter).toEqual(['Wake up and get ready', 'Breakfast']); expect(show(s.b).slice(0, 3)).toEqual(['Wake up and get ready 455-475', 'Breakfast 475-495', 'Commute 495-540'])
  const x = wakeLate(day, 390, 600, 1350)!; expect(x.b.find(o => o.t === 'Work')!.z).toBe(1080); expect(x.b.find(o => o.t === 'Work')!.a).toBeGreaterThan(600)
})
test('running late: starts what is still open now, but not old meals or during work', () => {
  const day = [b('Dinner', 1080, 1110), b('Laundry', 1110, 1140), b('Read', 1140, 1170), b('TV', 1200, 1260)], r = catchUp(day, 1163, 1350)!; expect(r.first.t).toBe('Laundry'); expect(show(r.b)).toEqual(['Dinner 1080-1110', 'Laundry 1165-1195', 'Read 1195-1225', 'TV 1225-1285'])
  expect(catchUp(day.map(o => ({ ...o, d: true })), 1163, 1350)).toBeNull(); expect(catchUp([...day, b('Work', 1150, 1300)], 1163, 1350)).toBeNull(); expect(catchUp([b('Laundry', 1158, 1190)], 1163, 1350)).toBeNull()
})
test('the offers: only today, only when it helps; one-off things are kept', () => {
  const k = today(); setDay(k, [b('Work', 540, 1080, { d: true }), b('Dinner', 1140, 1170), b('Fix lamp', 1170, 1230, { n: 1 }), b('Yoga', 1230, 1290)]); setUI({ shift: { k, why: 'work', from: 1080, at: 1200 } })
  const s = shift()!; expect(s.r.b.find(o => o.t === 'Work')!.z).toBe(1200); lay({ ...s.r, dropped: [b('Fix lamp', 1170, 1230, { n: 1 })] }); expect(later().map(l => l.t)).toEqual(['Fix lamp']); setUI({ shift: { k: '2027-01-11', why: 'work', from: 1080, at: 1200 } }); expect(shift()).toBeNull()
  at(12, 9); setDay(k, [b('Work', 540, 1080), b('Laundry', 1140, 1170)]); setUI({ tired: { k, m: 300 } }); expect(tired()!.l.map(o => o.t)).toEqual(['Laundry'])
})
test('an expense can move between a trip and the month, also after the trip', () => {
  const id = addTrip({ t: 'Goa', from: '2027-01-08', to: '2027-01-10', p: 1000 }); addSpend('Lunch', 200, '2027-01-09'); spendOn(id, 'Boat', 300, '2027-01-09'); const [l, bo] = allSpends()
  fixSpend(l.id, { t: 'Lunch', p: 250, k: '2027-01-10', trip: id }); expect(month().spent).toBe(0); expect(tripView(trips()[0]).left).toBe(450); wrapTrip(id, true); expect(piggy().sum).toBe(450)
  fixSpend(bo.id, { t: 'Boat', p: 300, k: '2027-01-09', trip: null }); expect(month().spent).toBe(300); expect(piggy().sum).toBe(750); expect(allSpends()[1].trip).toBeUndefined()
})
test('a bill can cost something else, and be put right later', () => {
  addBill({ t: 'Electricity', p: 1000, k: '2027-01-15', every: 1 }); addBill({ t: 'Rent', p: 9000, k: '2027-01-15', every: 1 }); expect(bills().map(varies)).toEqual([true, false])
  pay(next(bills()[0])!, 1340); expect(month().bill).toBe(1340); repay(bills()[0].id, '2027-01', 1430); expect(month().bill).toBe(1430); expect(bills()[0].p).toBe(1000)
})
test('ticked off in the schedule without a price', () => { addBuy('Shoes', '2027-01'); buyDone('Buy shoes', '2027-01-12', true); expect(unpriced('Buy shoes', '2027-01-12')!.id).toBe(buys()[0].id); expect(unpriced('Read', '2027-01-12')).toBeUndefined() })
test('changing a habit keeps the streak and makes new room', () => {
  setHabits([{ id: 'r', t: 'Stretch', m: 10, days: [1, 2, 3, 4, 5], when: 'evening' }]); for (const d of ['07', '08', '11']) tickHabit('r', `2027-01-${d}`); const t = add(today(), 1); setDay(t, blocks(t)); expect(blocks(t).find(o => o.id === 'hr')).toMatchObject({ t: 'Stretch' }); expect(streak(habits()[0])).toBe(3)
  editHabit('r', { t: 'Yoga', m: 25, days: [0, 1, 2, 3, 4, 5, 6], when: 'evening' }); const h = habits()[0], x = blocks(t).find(o => o.id === 'hr')!; expect([x.t, x.z - x.a]).toEqual(['Yoga', 25]); expect(streak(h)).toBe(3); expect(habitDue(h, '2027-01-10')).toBe(false); expect(habitDue(h, '2027-01-17')).toBe(true); expect(habitDone('r', '2027-01-11')).toBe(true)
  editHabit('r', { t: 'Yoga', m: 25, days: [1], when: 'evening' }); expect(habits()[0].was).toHaveLength(1); expect(blocks(t).some(o => o.id === 'hr')).toBe(false)
})
