import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { bed, blocks, reset, setDay } from './store'
import { before, settleLate, stolen, ways } from './thief'

const k = '2027-01-19', next = '2027-01-20', day = '6:30-7:00 Wake up\n9:00-17:00 Work\n19:00-20:00 Dinner\n21:00-22:00 TV'
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); vi.setSystemTime(new Date(2027, 0, 19, 10)); reset({ plan: { weekday: day, weekend: day, from: '2027-01-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const at = (t: string, d = k) => blocks(d).find(b => b.t === t)

test('counts the sleep that goes missing', () => {
  expect(bed(k)).toBe(1350); expect(stolen(k, 1350)).toBeNull(); expect(stolen(k, 1410)).toMatchObject({ lost: 60, left: 420, nights: 8, up: 1830 }); expect(stolen(k, 3000)).toMatchObject({ lost: 480, left: 0, nights: 1 })
})
test('finds the last free place before bedtime', () => {
  expect(before(k, 30)).toBe(1320); expect(before(k, 60)).toBe(1200); expect(before(k, 60, at('TV')!.id)).toBe(1290); expect(before(k, 600)).toBeNull()
  vi.setSystemTime(new Date(2027, 0, 19, 22, 10)); expect(before(k, 30)).toBeNull(); expect(before('2027-01-18', 30)).toBeNull()
})
test('a new thing can go earlier, to tomorrow, or stop at bedtime; a daily one stays on its day', () => {
  expect(ways({ k, t: 'Film', a: 1320, z: 1440 })).toEqual({ early: 1020, next: { k: next, a: 1020 }, stop: 1350 })
  expect(ways({ k, t: 'TV', a: 1380, z: 1440, id: at('TV')!.id })).toEqual({ early: 1290, next: null, stop: null })
})
test('puts it where you choose, never past midnight', () => {
  settleLate({ k, t: 'Film', a: 1380, z: 1500 }, k, 1380, 1500); expect(at('Film')).toMatchObject({ a: 1380, z: 1440, n: 1 }); expect(bed(k)).toBe(1350)
  const id = at('Film')!.id; settleLate({ k, t: 'Film', a: 1380, z: 1440, id }, next, 1260, 1320); expect(at('Film')).toBeUndefined(); expect(at('Film', next)).toMatchObject({ id, a: 1260 })
})
test('moving something keeps its marks, and what is in the way moves along', () => {
  setDay(k, blocks(k).map(b => b.t === 'TV' ? { ...b, d: true } : b)); const id = at('TV')!.id; settleLate({ k, t: 'Series', a: 1380, z: 1440, id }, k, 1380, 1440); expect(at('Series')).toMatchObject({ id, d: true })
  settleLate({ k, t: 'Call', a: 1140, z: 1170 }, k, 1140, 1170); expect(at('Dinner')).toMatchObject({ a: 1170, z: 1230 })
})
