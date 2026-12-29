import { beforeEach, expect, test } from 'vitest'
import { add, date, key, readDay, readHoliday, readTask, today, type Block } from './time'
import { bed, blocks, EXAMPLE, isOff, reset, setHabits, setHolidays, setDay, wake, habitDone, tickHabit } from './store'
import { JOB, move, runLate, stretch, suggest } from './engine'

let mon = add(today(), 7); while (date(mon).getDay() !== 1) mon = add(mon, 1)
beforeEach(() => reset({ plan: { ...EXAMPLE, from: '2020-01-01' } }))
const clean = (k: string, b: Block[]) => { b.forEach((x, i) => { expect(x.z).toBeLessThanOrEqual(Math.min(1440, bed(k))); expect(x.a).toBeGreaterThanOrEqual(wake(k)); if (i) expect(x.a).toBeGreaterThanOrEqual(b[i - 1].z) }) }

test('work is 9 hours with lunch inside, and every night is 8 hours', () => {
  const w = blocks(mon).filter(b => JOB.test(b.t))
  expect([w[0].a, w[1].z]).toEqual([540, 1080])
  for (let i = 0; i < 9; i++) expect(wake(add(mon, i + 1)) + 1440 - bed(add(mon, i))).toBe(480)
})
test('suggestions never overlap anything or cut into sleep', () => {
  for (const t of ['pay rent 10 min', 'call bank', '2 hrs study', 'dentist 3pm 1h', 'gym at 7', 'party 11pm 2 hours', 'walk 6am', 'report after 8pm', 'clean 90 min'])
    for (let i = 0; i < 7; i++) for (const o of suggest(readTask(t), undefined, add(mon, i))) clean(o.k, o.b)
})
test('a company holiday uses the day-off routine and draws long tasks', () => {
  const wed = add(mon, 2); setDay(wed, blocks(wed))
  setHolidays({ [wed]: 'Founders day' })
  expect(isOff(wed)).toBe(true)
  expect(blocks(wed).some(b => JOB.test(b.t))).toBe(false)
  expect(suggest(readTask('2 hrs study'), undefined, mon).some(o => o.k === wed)).toBe(true)
  setHolidays({}); expect(blocks(wed).some(b => JOB.test(b.t))).toBe(true)
})
test('a dentist is never suggested at night, and work time is flagged', () => {
  const o = suggest(readTask('dentist 4pm 1h'), undefined, mon)
  expect(o.find(x => x.a === 960)?.off).toBe(true)
  expect(o.some(x => isOff(x.k))).toBe(true)
  o.forEach(x => expect(x.a + 60).toBeLessThanOrEqual(1140))
})
test('long weekends', () => {
  setHolidays({ [add(mon, 4)]: 'Fri' }); expect(stretch(add(mon, 4))).toContain('3 days off')
  setHolidays({ [add(mon, 3)]: 'Thu' }); expect(stretch(add(mon, 3))).toContain('4 days in a row')
})
test('holiday list lines', () => {
  expect(readHoliday('26 Jan 2027 Republic Day')).toEqual({ k: '2027-01-26', t: 'Republic Day' })
  expect(readHoliday('Friday, Dec 25, 2026 - Christmas')).toEqual({ k: '2026-12-25', t: 'Christmas' })
  expect(readHoliday('15/08/2027 Independence Day')?.k).toBe('2027-08-15')
  expect(readHoliday('31 Feb Nope')).toBeNull(); expect(readHoliday('hello')).toBeNull()
})
test('running late keeps sleep, work end and every task accounted for', () => {
  const lim = bed(mon)
  for (const now of [400, 500, 700, 800, 1070, 1100, 1150, 1260]) for (const by of [15, 30, 60, 120]) {
    const all = [...blocks(mon)], r = runLate(all, now, by, lim)
    r.b.forEach((x, i) => { expect(x.z).toBeLessThanOrEqual(lim); if (i) expect(x.a).toBeGreaterThanOrEqual(r.b[i - 1].z) })
  }
  expect(runLate(blocks(mon), 1070, 30, lim).b.filter(b => JOB.test(b.t)).pop()!.z).toBe(1110)
})
test('habits are placed, ticked and kept out of days they skip', () => {
  setHabits([{ id: 'x', t: 'Meditate', m: 10, days: [1], when: 'any' }])
  expect(blocks(mon).some(b => b.id === 'hx')).toBe(true); expect(blocks(add(mon, 1)).some(b => b.id === 'hx')).toBe(false)
  clean(mon, blocks(mon)); tickHabit('x', mon); expect(habitDone('x', mon)).toBe(true); tickHabit('x', mon); expect(habitDone('x', mon)).toBe(false)
})
test('dragging', () => {
  const tv = blocks(mon).find(b => b.t === 'TV')!
  expect(move(mon, tv.id, 600, 660)).toBeNull(); expect(move(mon, tv.id, 1330, 1390)).toBeNull()
  clean(mon, move(mon, tv.id, 1140, 1200)!)
})
test('typed schedules', () => {
  expect(readDay('9-5 Work\n12:30 lunch 30 min\n6-7 Gym').b.map(b => [b.a, b.z])).toEqual([[540, 750], [750, 780], [780, 1020], [1080, 1140]])
  expect(readDay('call mom').loose.length).toBe(1); expect(key(new Date())).toBe(today())
})
