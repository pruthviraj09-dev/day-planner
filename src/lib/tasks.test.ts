import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addTask, board, doneEarly, doneLater, doneLately, editLater, freshSteps, further, notDone, placeOn, renameSteps, setSteps, stamps, steps, toList, trays } from './tasks'
import { blocks, change, day, EXAMPLE, later, patchDay, reset, setDay, undo } from './store'
import { addRep } from './repeat'
import { points } from './levels'
import { addBuy, buys } from './buy'
import { mergeDoc } from './merge'

const mon = '2027-01-04', tue = '2027-01-05', get = (k: string, t: string) => blocks(k).find(b => b.t === t)
const clean = (k: string) => { const b = blocks(k); for (let i = 1; i < b.length; i++) expect(b[i].a).toBeGreaterThanOrEqual(b[i - 1].z) }
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); vi.setSystemTime(new Date(2027, 0, 4, 6)); reset({ plan: { ...EXAMPLE, from: '2026-12-01' } }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('a task waits, unless its text says when and that time is free', () => {
  expect(addTask('Plan the trip 1 hour')).toBeNull(); expect(later()).toMatchObject([{ t: 'Plan the trip', m: 60 }])
  expect(addTask('Dentist tomorrow 9:15pm 30 min')).toMatchObject({ k: tue, a: 1275 }); expect(addTask('Call mom tomorrow')).toMatchObject({ k: tue }); expect(later()).toHaveLength(1); clean(tue)
  // 7pm is dinner: nothing is pushed aside, it waits with its time remembered
  expect(addTask('Haircut tomorrow 7pm')).toBeNull(); expect(later()[1]).toMatchObject({ t: 'Haircut', timing: { k: tue, start: 1140 } }); expect(get(tue, 'Cook dinner')).toMatchObject({ a: 1140 }); clean(tue)
})
test('put on a day, moved back to the list, and undone in one step', () => {
  addTask('Plan the trip 30 min'); const i = later()[0]; let o: any; change(() => { o = placeOn(i, tue) }, ''); expect(o.k).toBe(tue); expect(later()).toHaveLength(0); expect(get(tue, 'Plan the trip')).toMatchObject({ n: 1 }); clean(tue)
  toList(tue, get(tue, 'Plan the trip')!); expect(later()).toMatchObject([{ t: 'Plan the trip', m: 30 }]); expect(get(tue, 'Plan the trip')).toBeUndefined()
  change(() => { placeOn(later()[0], tue) }, ''); undo(); expect(later()).toHaveLength(1); expect(placeOn(later()[0], '2027-01-03')).toBeNull()
})
test('no room: it stays on the list', () => { addTask('Huge thing'); editLater(later()[0].id, { m: 1200 }); expect(placeOn(later()[0], tue)).toBeNull(); expect(later()).toHaveLength(1) })
test('steps belong to the task, through a new name and onto its day, and start open the next time', () => {
  addTask('Plan trip'); const id = later()[0].taskId ?? later()[0].id; setSteps('Plan trip', [{ id: 'a', t: 'Book train', d: true }, { id: 'b', t: 'Pack' }], id); editLater(later()[0].id, { t: 'Goa trip' }); expect(later()[0].t).toBe('Goa trip'); expect(steps('Goa trip', id)).toHaveLength(2); expect(steps('Goa trip')).toEqual([])
  placeOn(later()[0], tue); const o = get(tue, 'Goa trip')!; expect(steps(o.t, o.taskId).filter(s => s.d)).toHaveLength(1)
  setSteps('Goa trip', [{ id: 'a', t: 'Book train', d: true }]); freshSteps('Goa trip'); expect(steps('Goa trip')).toEqual([{ id: 'a', t: 'Book train' }])
  setSteps('Other', [{ id: 'c', t: 'x' }]); renameSteps('Goa trip', 'Other'); expect(steps('Other')).toMatchObject([{ t: 'x' }]); setSteps('Other', []); expect(steps('Other')).toEqual([])
})
test('done from the list and done early count, and can be opened again', () => {
  addBuy('shoes', '2027-01'); addTask('Buy shoes'); const p = points(); doneLater(later()[0]); expect(buys()[0].d).toBe(mon); expect(points()).toBe(p + 10); expect(doneLately()).toMatchObject([{ k: mon, t: 'Buy shoes' }])
  notDone(doneLately()[0]); expect(later()).toMatchObject([{ t: 'Buy shoes' }]); expect(buys()[0].d).toBeUndefined(); expect(points()).toBe(p)
  placeOn(later()[0], tue); doneEarly(tue, get(tue, 'Buy shoes')!); expect(get(tue, 'Buy shoes')).toBeUndefined(); expect(doneLately()[0]).toMatchObject({ k: mon })
  addTask('Read mail'); placeOn(later()[0], mon); setDay(mon, blocks(mon).map(b => b.t === 'Read mail' ? { ...b, d: true } : b)); expect(doneLately().map(x => x.t).sort()).toEqual(['Buy shoes', 'Read mail']); notDone(doneLately().find(x => x.b)!); expect(get(mon, 'Read mail')!.d).toBe(false)
})
test('the week shows added and repeating things, and the room that is left', () => {
  addRep({ t: 'Clean the fan', m: 30, every: 1, unit: 'week', days: [3], from: mon }); addTask('Dentist tomorrow 7pm 30 min'); const b = board(); expect(b).toHaveLength(7); expect(b.map(d => d.l.map(o => o.t))).toEqual([[], ['Dentist'], ['Clean the fan'], [], [], [], []])
  const f = board()[3].free; expect(f).toBeGreaterThan(0); setDay(b[3].k, [...blocks(b[3].k)].slice(1)); expect(board()[3].free).toBeGreaterThanOrEqual(f)
  patchDay('2027-01-20', { b: [{ id: 'x', t: 'Party', a: 1140, z: 1200, n: 1 }] }); expect(further()).toMatchObject([{ k: '2027-01-20' }]); vi.setSystemTime(new Date(2027, 0, 4, 23, 50)); expect(board()[0].free).toBe(0)
})
test('steps and finished tasks from two devices come together', () => {
  const base = { items: { trip: [{ id: 'a', t: 'Train' }] } }, m = mergeDoc('steps', base, { items: { trip: [{ id: 'a', t: 'Train', d: true }] } }, { items: { trip: [{ id: 'a', t: 'Train' }, { id: 'b', t: 'Hotel' }], move: [{ id: 'c', t: 'Boxes' }] } })
  expect(m.items.trip).toEqual([{ id: 'a', t: 'Train', d: true }, { id: 'b', t: 'Hotel' }]); expect(m.items.move).toHaveLength(1)
  expect(mergeDoc('d-' + mon, {}, { did: [{ id: '1', t: 'A', m: 5 }] }, { did: [{ id: '2', t: 'B', m: 5 }] }).did).toHaveLength(2); expect(day(mon).did).toBeUndefined()
})
test('waiting tasks are sorted into trays by length, leftovers first, and empty trays are left out', () => {
  const l = [{ id: 'a', t: 'A', m: 60 }, { id: 'b', t: 'B', m: 15 }, { id: 'c', t: 'C', m: 10, from: mon }] as Parameters<typeof trays>[0]
  expect(trays(l).map(x => [x.id, x.m, x.l!.map(i => i.id)])).toEqual([['quick', 25, ['c', 'b']], ['big', 60, ['a']]]); expect(trays([])).toEqual([])
})
test('the stamp card counts what was done on each day', () => {
  addTask('Plan the trip 1 hour'); addTask('Call mom 10 min'); later().slice().forEach(doneLater)
  const s = stamps(); expect(s).toHaveLength(7); expect(s[6]).toEqual({ k: mon, n: 2 }); expect(s.slice(0, 6).every(x => !x.n)).toBe(true)
})
