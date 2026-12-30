import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { applyActs } from './acts'
import { safe, watchToday } from './budget'
import { cat } from './cat'
import { answer, openCase } from './detective'
import { arrived, letters, onTheWay, readIt, write } from './letters'
import { addBill, addSpend, setBudget, stopBill } from './money'
import { chance, rain } from './rain'
import { upcoming } from './ring'
import { cool, cooled, offShelf, shelf } from './shelf'
import { blocks, day, EXAMPLE, patchDay, reset, setDay, undo } from './store'
import { sort } from './time'

const k = '2027-01-19', next = '2027-01-20', at = (d: number, h = 10, m = 0) => vi.setSystemTime(new Date(2027, 0, d, h, m))
const get = (t: string, d = k) => blocks(d).find(b => b.t === t)!, mins = (s: string) => { const d = new Date(s); return d.getHours() * 60 + d.getMinutes() }
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); at(19); reset({ plan: { ...EXAMPLE, from: '2027-01-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('answers from the lock screen go in once, and can be undone', () => {
  const o = get('Workout'), id = `${k}:e${o.id}:465`; applyActs([{ id, act: 'done' }]); expect(get('Workout').d).toBe(true)
  expect(applyActs([{ id, act: 'skip' }])).toEqual([]); expect(get('Workout')).toMatchObject({ d: true }); undo(); expect(get('Workout').d).toBeFalsy()
  applyActs([{ id: `z:${k}:t${get('Read').id}:1`, act: 'skip' }, { id: `${k}:spent:1260`, act: 'none' }]); expect(get('Read').x).toBe(true); expect(day(k).noSpend).toBe(true)
  expect(applyActs([{ id: 'test', act: 'done' }, { id: `${k}:tgone:1`, act: 'done' }, { id: `${k}:bed:1`, act: 'done' }])).toEqual([])
})
test('"nothing today" does not win from an expense you noted', () => { addSpend('Lunch', 100); expect(applyActs([{ id: `${k}:spent:1260`, act: 'none' }])).toEqual([]) })
test('asks afterwards, and about money only when nothing is noted', () => {
  at(19, 7, 20); const of = (kind: string) => upcoming().filter(x => x.id.startsWith(`${k}:${kind}`)); expect(of('spent')).toHaveLength(0); expect(of('e').map(x => x.title)).toEqual(['Did you do it? Workout'])
  setBudget(12000); expect(mins(of('spent')[0].at)).toBe(1260); addSpend('Tea', 10); expect(of('spent')).toHaveLength(0)
  expect(upcoming().every(x => x.id.length <= 78 && /^\/[a-z]*$/.test(x.url))).toBe(true)
})
test('warns once when most of today is spent', () => {
  setBudget(13000); expect(safe().share).toBe(1000); addSpend('Lunch', 700); expect(watchToday()).toBe(false); addSpend('Taxi', 150); expect(watchToday()).toBe(true); expect(watchToday()).toBe(false)
  const r = upcoming().filter(x => x.id.includes(':near:')); expect(r).toHaveLength(1); expect(r[0].title).toMatch(/150 left for today/); expect(mins(r[0].at)).toBe(605)
})
test('the shelf holds a thing for three days', () => {
  cool('Shoes', 20000); expect(cooled()).toEqual([]); expect(upcoming().find(x => /Shoes/.test(x.title))).toMatchObject({ url: '/money' }); at(21); expect(cooled()).toEqual([]); at(22); expect(cooled()).toHaveLength(1); offShelf(shelf()[0].id); expect(shelf()).toEqual([])
})
test('the detective asks about one paid subscription a day, and again after a month', () => {
  addBill({ t: 'Later', p: 5, k: '2027-01-28', every: 1, sub: true, auto: true }); expect(openCase()).toBeNull()
  addBill({ t: 'Netflix', p: 649, k: '2027-01-05', every: 1, sub: true, auto: true }); addBill({ t: 'Gym', p: 900, k: '2027-01-10', every: 1, sub: true, auto: true })
  const a = openCase()!; expect(a.t).toBe('Netflix'); answer(a.id, false); expect(openCase()).toBeNull(); at(20); expect(openCase()!.t).toBe('Gym'); stopBill(openCase()!.id); expect(openCase()).toBeNull(); vi.setSystemTime(new Date(2027, 1, 19, 10)); expect(openCase()).not.toBeNull()
})
test('the cat counts short nights, and long ones pay back', () => {
  expect(cat().mood).toBe('new'); patchDay('2027-01-17', { slept: [60, 390] }); expect(cat()).toMatchObject({ debt: 150, mood: 'grumpy', nights: 1 })
  patchDay('2027-01-18', { slept: [0, 390] }); expect(cat()).toMatchObject({ debt: 240 }); patchDay(k, { slept: [-240, 480] }); expect(cat()).toMatchObject({ debt: 0, mood: 'purr' }); expect(cat('2027-01-10').mood).toBe('new')
})
test('finds a dry time for a walk, and leaves the rest alone', () => {
  setDay(k, sort([...blocks(k).filter(b => b.a < 1080), { id: 'w', t: 'Walk', a: 1200, z: 1230, n: 1 }])); const wet = Array.from({ length: 48 }, (_, h) => h >= 20 && h < 24 ? 80 : 10), s = { k, at: 0, p: 'x', code: 61, hi: 20, lo: 10, rain: 80, wet }
  expect(chance(wet, 1170, 1230)).toBe(80); expect(chance(undefined, 0, 60)).toBeNull(); expect(rain(s)).toMatchObject({ o: { id: 'w' }, p: 80, to: { k, a: 1170 } })
  expect(rain({ ...s, wet: wet.map((x, h) => h < 24 ? 90 : 0) })!.to).toMatchObject({ k: next }); expect(rain({ ...s, wet: wet.map(() => 90) })!.to).toBeNull()
  expect(rain({ ...s, k: next })).toBeNull(); expect(rain({ ...s, wet: wet.map(() => 0) })).toBeNull(); patchDay(k, { dry: ['w'] }); expect(rain(s)).toBeNull()
})
test('a letter arrives on its day and stays readable', () => {
  write(' Hello ', '2027-01-21'); expect(onTheWay()).toHaveLength(1); expect(upcoming().filter(x => /letter/.test(x.title))).toHaveLength(1); at(23); expect(arrived()[0]).toMatchObject({ t: 'Hello', from: k }); readIt(arrived()[0].id); expect(arrived()).toEqual([]); expect(letters()).toHaveLength(1)
})
