import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { add, type Block } from './time'
import { blocks, day, EXAMPLE, later, patchDay, reset, setDay, setHabits, setLater } from './store'
import { carve } from './engine'
import { canWait, lighten, picks, restore, startPick } from './quick'
import { versus } from './report'

const mon = '2027-01-04', at = (k: string, h: number, m = 0) => vi.setSystemTime(new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8), h, m))
beforeEach(() => { vi.useFakeTimers(); at(mon, 6); reset({ plan: { ...EXAMPLE, from: mon } }) })
afterEach(() => { vi.useRealTimers() })
const names = (b: Block[]) => b.map(o => o.t), tidy = (b: Block[]) => { expect(new Set(b.map(o => o.id)).size).toBe(b.length); b.forEach((o, i) => { if (i) expect(o.a).toBeGreaterThanOrEqual(b[i - 1].z) }) }

test('a low energy day keeps the essentials, moves one-off tasks and skips daily ones', () => {
  setDay(mon, [...blocks(mon), { id: 'r', a: 1275, z: 1295, t: 'Sort photos', n: 1 }])
  const out = canWait(blocks(mon), 360); expect(names(out)).toEqual(['Workout', 'Sort photos'])
  lighten(out)
  expect(names(blocks(mon))).toEqual(['Wake up and get ready', 'Breakfast', 'Commute', 'Work', 'Lunch', 'Work', 'Commute', 'Cook dinner', 'Dinner', 'TV', 'Read'])
  expect(blocks(add(mon, 1)).some(o => o.t === 'Sort photos')).toBe(true); expect(blocks(add(mon, 1)).filter(o => o.t === 'Workout')).toHaveLength(1)
  setHabits([]); expect(names(blocks(mon))).not.toContain('Workout')
  restore(); expect(names(blocks(mon))).toContain('Workout'); expect(day(mon).low).toBeUndefined()
})
test('20 minutes picks what fits, and starting it keeps the day in order', () => {
  setLater([{ id: 'a', t: 'Big form', m: 50 }, { id: 'b', t: 'Pay rent', m: 10 }]); at(mon, 21, 20)
  const p = picks(20).list; expect(p.slice(0, 2).map(x => [x.t, x.m, x.left])).toEqual([['Pay rent', 10, undefined], ['Big form', 20, 30]])
  startPick(p[1]); expect(later().find(i => i.id === 'a')!.m).toBe(30); expect(blocks(mon).find(o => o.t === 'Big form')).toMatchObject({ a: 1280, z: 1300 }); tidy(blocks(mon))
})
test('during work it fits inside the work block, and it stops for what is next or for bed', () => {
  at(mon, 10); setLater([{ id: 'b', t: 'Pay rent', m: 10 }]); startPick(picks(20).list[0]); tidy(blocks(mon)); expect(names(blocks(mon)).filter(t => t === 'Work')).toHaveLength(3)
  at(mon, 8, 5); expect(picks(30).room).toBe(10); at(mon, 22, 28); expect(picks(20).list).toEqual([])
})
test('splitting a block never repeats an id', () => { tidy(carve([{ id: 'w', a: 0, z: 100, t: 'Work' }, { id: 'wb', a: 100, z: 200, t: 'Work' }], 40, 60)) })
test('last week only counts up to the same weekday and time', () => {
  const tick = (k: string) => setDay(k, blocks(k).map(o => ({ ...o, d: true })))
  tick(mon); tick(add(mon, 1)); tick(add(mon, 2)); patchDay(add(mon, 1), { focus: [[600, 25], [1200, 50]] })
  const tue = add(mon, 8); at(tue, 12); setDay(tue, blocks(tue).map(o => ({ ...o, d: o.z <= 540 })))
  const v = versus(), row = (n: string) => v.rows.find(r => r.name === n)!
  expect(v.any).toBe(true); expect(row('Things done').now).toBe(4); expect(row('Things done').was).toBe(blocks(mon).length + 4); expect(row('Focus time').was).toBe(25)
})
