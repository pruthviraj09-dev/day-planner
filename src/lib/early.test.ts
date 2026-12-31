import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { early, isEarly, moveUp, pullUp } from './early'
import { change, EXAMPLE, blocks, reset, setDay, setLater, setUI, undo } from './store'
import { upcoming } from './ring'
import type { Block } from './time'

const k = '2027-01-09', b = (t: string, a: number, z: number, x: Partial<Block> = {}): Block => ({ id: t, t, a, z, ...x })
const DAY = () => [b('Study', 1080, 1140, { d: true }), b('Laundry', 1140, 1170), b('Read', 1170, 1200), b('Dinner', 1200, 1230), b('TV', 1230, 1290)]
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); vi.setSystemTime(new Date(2027, 0, 9, 18, 20)); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }); setDay(k, DAY()); setUI({ early: null, run: null }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('what follows moves up until the next meal', () => {
  const u = pullUp(DAY(), 'Study', 1100, 1350)!; expect(u).toMatchObject({ by: 40, free: 40 }); expect(u.then!.t).toBe('Dinner')
  expect(u.b.map(o => [o.t, o.a, o.z])).toEqual([['Study', 1080, 1100], ['Laundry', 1100, 1130], ['Read', 1130, 1160], ['Dinner', 1200, 1230], ['TV', 1230, 1290]])
})
test('fixed things, meals and what is already done never move', () => {
  expect(pullUp([b('Study', 1080, 1140, { d: true }), b('Dinner', 1140, 1170)], 'Study', 1100, 1350)).toBeNull(); expect(pullUp([b('Study', 1080, 1140, { d: true }), b('Commute', 1140, 1170)], 'Study', 1100, 1350)).toBeNull()
  expect(pullUp([b('Study', 1080, 1140, { d: true }), b('Walk', 1110, 1130, { d: true }), b('Laundry', 1140, 1170)], 'Study', 1100, 1350)).toBeNull(); expect(pullUp([b('Study', 1080, 1140, { d: true })], 'Study', 1100, 1350)).toBeNull()
  expect(pullUp([b('Study', 480, 540, { d: true }), b('Bank', 545, 575)], 'Study', 500, 1350)).toBeNull()
})
test('a long pause was left free on purpose, and a quick finish keeps five minutes', () => {
  const u = pullUp([b('Study', 1080, 1140, { d: true }), b('Laundry', 1150, 1170), b('Read', 1260, 1290)], 'Study', 1081, 1350)!; expect(u.moved.map(o => [o.t, o.a])).toEqual([['Laundry', 1085]]); expect(u.free).toBe(155); expect(u.b[0].z).toBe(1085)
})
test('asks only for the thing of right now, with time to spare', () => {
  const o = DAY()[0]; expect([1079, 1080, 1130, 1131, 1200].map(n => isEarly(o, n))).toEqual([false, true, true, false, false]); expect(isEarly(b('Work', 540, 1080), 900)).toBe(false)
  expect(early()).toBeNull(); setUI({ early: { k, id: 'Study' } }); expect(early()).toMatchObject({ spare: 40, gap: 40, pick: { from: 'grow' } }); setLater([{ id: 'l', t: 'Fix the lamp', m: 30 }]); expect(early()!.pick).toMatchObject({ t: 'Fix the lamp', m: 30 })
  vi.setSystemTime(new Date(2027, 0, 9, 18, 51)); expect(early()).toBeNull(); vi.setSystemTime(new Date(2027, 0, 9, 18, 20)); setDay(k, DAY().map(x => ({ ...x, d: false }))); expect(early()).toBeNull()
})
test('reminders follow, and undo puts everything back', () => {
  const at = () => upcoming().find(r => /^Laundry in/.test(r.title))?.at; setUI({ early: { k, id: 'Study' } }); const was = blocks(k), before = at(); expect(before).toBeTruthy()
  vi.setSystemTime(new Date(2027, 0, 9, 18, 5)); const u = early()!.up!; change(() => moveUp(u), 'x'); expect(blocks(k).find(o => o.t === 'Laundry')!.a).toBe(1085); undo(); expect(blocks(k)).toEqual(was); expect(at()).toBe(before)
})
